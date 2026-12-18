// What the Gün fee sponsor agrees to pay for. Kept separate from the HTTP
// handler so it can be unit-tested.
import { Address, xdr } from "@stellar/stellar-sdk";

export interface Policy {
  gunContract: string;
  usdcContract: string;
  accountWasmHash: string; // hex
}

export type Verdict = { ok: true; kind: "gun" | "usdc-transfer" | "deploy-wallet"; fn?: string } | { ok: false; reason: string };

function hex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

/**
 * Sponsor only:
 *  - any call to the Gün contract (members' create/join/pay/settle/cancel),
 *  - a USDC `transfer` (sending test USDC between members),
 *  - deploying a passkey smart wallet with the approved account build.
 */
export function check(funcB64: string, p: Policy): Verdict {
  let hf: xdr.HostFunction;
  try {
    hf = xdr.HostFunction.fromXDR(funcB64, "base64");
  } catch {
    return { ok: false, reason: "invalid host function" };
  }
  if (hf instanceof xdr.HostFunctionInvokeContract) {
    const args = hf.invokeContract;
    const target = Address.fromScAddress(args.contractAddress).toString();
    const fn = String(args.functionName);
    if (target === p.gunContract) return { ok: true, kind: "gun", fn };
    if (target === p.usdcContract && fn === "transfer") return { ok: true, kind: "usdc-transfer", fn };
    return { ok: false, reason: `contract ${target} is not sponsored` };
  }
  if (hf instanceof xdr.HostFunctionCreateContractV2) {
    const exe = hf.createContractV2.executable;
    if (exe instanceof xdr.ContractExecutableWasm && hex(exe.wasmHash as unknown as Uint8Array) === p.accountWasmHash) {
      return { ok: true, kind: "deploy-wallet" };
    }
    return { ok: false, reason: "only the approved smart-account build can be deployed" };
  }
  return { ok: false, reason: "host function type not sponsored" };
}
