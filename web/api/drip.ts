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
import { DEFAULT_DRIP, isInsufficientBalance, refusal } from "./_drip.js";

const RPC_URL = process.env.RPC_URL ?? "https://soroban-testnet.stellar.org";
const USDC = process.env.USDC_CONTRACT ?? "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const AMOUNT = process.env.DRIP_AMOUNT ? BigInt(process.env.DRIP_AMOUNT) : DEFAULT_DRIP;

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

  const balanceOf = async (addr: string): Promise<bigint> => {
    const tx = new TransactionBuilder(source, { fee: "100", networkPassphrase: Networks.TESTNET })
      .addOperation(usdc.call("balance", new Address(addr).toScVal()))
      .setTimeout(30)
      .build();
    const sim = await server.simulateTransaction(tx);
    // A classic account without a USDC trustline makes the call fail: no balance.
    return rpc.Api.isSimulationSuccess(sim) && sim.result ? BigInt(scValToNative(sim.result.retval)) : 0n;
  };
  const no = refusal(await balanceOf(to), await balanceOf(kp.publicKey()), AMOUNT);
  if (no === "has-enough") return json(429, { code: no, error: "this address already has test USDC" });
  if (no === "empty") return json(503, { code: no, error: "the drip is out of test USDC" });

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
    // Two requests can race for the last of the balance.
    if (isInsufficientBalance(String((e as Error).message ?? e))) {
      return json(503, { code: "empty", error: "the drip is out of test USDC" });
    }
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
