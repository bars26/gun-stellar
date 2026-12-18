// Gün fee sponsor (Vercel serverless function), compatible with Smart Account
// Kit's `relayerUrl`. The kit POSTs {func, auth} (base64 XDR); we wrap them in
// a transaction whose source is our sponsor account (SPONSOR_SECRET, a
// testnet key kept in the Vercel project), simulate, sign, submit, and answer
// {success: true, data: {hash}}. The kit then polls RPC for the result.
//
// Spending is bounded by: the policy in _policy.ts (only Gün calls, USDC
// transfers and passkey-wallet deployments), a resource-fee cap, and a small
// per-IP rate limit. Testnet only.
import { Keypair, Networks, Operation, TransactionBuilder, rpc, xdr } from "@stellar/stellar-sdk";
import { check } from "./_policy.js";

const RPC_URL = process.env.RPC_URL ?? "https://soroban-testnet.stellar.org";
const POLICY = {
  gunContract: process.env.GUN_CONTRACT ?? "CCLWBMDM4CZYR2ZOUZTJEAJICUGGUZGPDZVKFGFMWSG7PDBBVKH6XA6B",
  usdcContract: process.env.USDC_CONTRACT ?? "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
  accountWasmHash: process.env.ACCOUNT_WASM_HASH ?? "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
};
const MAX_RESOURCE_FEE = BigInt(process.env.MAX_RESOURCE_FEE_STROOPS ?? "50000000"); // 5 XLM
const ORIGINS = (process.env.ALLOWED_ORIGINS ?? "http://localhost:5195").split(",").map((s) => s.trim());
const PER_MINUTE = Number(process.env.RATE_LIMIT_PER_IP ?? "20");

export const config = { runtime: "nodejs" };

const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > PER_MINUTE;
}

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  return ORIGINS.includes(origin)
    ? { "access-control-allow-origin": origin, "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type", vary: "origin" }
    : {};
}

function json(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...cors(req) } });
}

async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return json(req, 405, { success: false, error: "POST only" });
  const secret = process.env.SPONSOR_SECRET;
  if (!secret) return json(req, 503, { success: false, error: "sponsor not configured" });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return json(req, 429, { success: false, error: "too many requests, try again in a minute" });

  let func: string, auth: string[];
  try {
    const body = (await req.json()) as { func?: unknown; auth?: unknown };
    func = String(body.func ?? "");
    auth = Array.isArray(body.auth) ? body.auth.map(String) : [];
    if (auth.length > 4) throw new Error();
  } catch {
    return json(req, 400, { success: false, error: "expected {func, auth[]}" });
  }
  const verdict = check(func, POLICY);
  if (!verdict.ok) return json(req, 403, { success: false, error: verdict.reason });

  const server = new rpc.Server(RPC_URL);
  const sponsor = Keypair.fromSecret(secret);
  const op = Operation.invokeHostFunction({
    func: xdr.HostFunction.fromXDR(func, "base64"),
    auth: auth.map((a) => xdr.SorobanAuthorizationEntry.fromXDR(a, "base64")),
  });
  const tx = new TransactionBuilder(await server.getAccount(sponsor.publicKey()), {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(op)
    .setTimeout(60)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    return json(req, 400, { success: false, error: `simulation failed: ${sim.error.slice(0, 300)}` });
  }
  if (BigInt(sim.minResourceFee) > MAX_RESOURCE_FEE) {
    return json(req, 400, { success: false, error: "resource fee above the sponsor's cap" });
  }
  const prepared = rpc.assembleTransaction(tx, sim).build();
  prepared.sign(sponsor);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR") {
    return json(req, 502, { success: false, error: "submission rejected", hash: sent.hash });
  }
  return json(req, 200, { success: true, data: { hash: sent.hash, status: sent.status, kind: verdict.kind } });
}

// Vercel Node.js runtime: Web-standard handlers per HTTP method.
export const GET = handler;
export const POST = handler;
export const OPTIONS = handler;
