// Test-USDC drip for the Gün testnet demo (Vercel serverless function).
//
// POST {"to": "C..." | "G..."} sends DRIP_AMOUNT testnet USDC from the drip
// account (DRIP_SECRET, a testnet key set in the Vercel project, never in
// the repo) to the address, so a new member can try a circle. It refuses
// addresses that already hold at least the drip amount, which keeps one
// person from draining it. Testnet only.
import {
  Address,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";

const RPC_URL = process.env.RPC_URL ?? "https://soroban-testnet.stellar.org";
const USDC = process.env.USDC_CONTRACT ?? "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const AMOUNT = BigInt(process.env.DRIP_AMOUNT ?? "100000000"); // 10 USDC

export const config = { runtime: "nodejs" };

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") return json(405, { error: "POST only" });
  const secret = process.env.DRIP_SECRET;
  if (!secret) return json(503, { error: "drip not configured" });

  let to: string;
  try {
    const body = (await req.json()) as { to?: unknown };
    to = String(body.to ?? "").trim();
    new Address(to); // validates G... or C...
  } catch {
    return json(400, { error: "invalid address" });
  }

  const server = new rpc.Server(RPC_URL);
  const kp = Keypair.fromSecret(secret);
  const usdc = new Contract(USDC);
  const source = await server.getAccount(kp.publicKey());

  const balTx = new TransactionBuilder(source, { fee: "100", networkPassphrase: Networks.TESTNET })
    .addOperation(usdc.call("balance", new Address(to).toScVal()))
    .setTimeout(30)
    .build();
  const balSim = await server.simulateTransaction(balTx);
  if (rpc.Api.isSimulationSuccess(balSim) && balSim.result) {
    const bal = BigInt(scValToNative(balSim.result.retval));
    if (bal >= AMOUNT) return json(429, { error: "this address already has test USDC" });
  }

  const tx = new TransactionBuilder(await server.getAccount(kp.publicKey()), {
    fee: "1000000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      usdc.call(
        "transfer",
        new Address(kp.publicKey()).toScVal(),
        new Address(to).toScVal(),
        nativeToScVal(AMOUNT, { type: "i128" }),
      ),
    )
    .setTimeout(60)
    .build();
  let prepared;
  try {
    prepared = await server.prepareTransaction(tx);
  } catch (e) {
    return json(502, { error: `simulation failed: ${String((e as Error).message ?? e).slice(0, 200)}` });
  }
  prepared.sign(kp);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR") return json(502, { error: "send failed" });
  return json(200, { hash: sent.hash });
}

// Vercel Node.js runtime: Web-standard handlers per HTTP method.
export const GET = handler;
export const POST = handler;
export const OPTIONS = handler;
