// What the Gün fee sponsor agrees to pay for. Kept separate from the HTTP
// handler so it can be unit-tested.
import { Address, xdr } from "@stellar/stellar-sdk";

export interface Policy {
  gunContract: string;
  usdcContract: string;
  accountWasmHash: string; // hex
}

export type Verdict =
  | { ok: true; kind: "gun" | "usdc-transfer" | "deploy-wallet"; fn?: string }
  | { ok: false; reason: string };

/** Hex of an XDR Hash (SDK 17 wraps it in a class) or raw bytes. */
function hashHex(h: unknown): string {
  const bytes: Uint8Array =
    h instanceof Uint8Array ? h : (h as { toXdrObject(): Uint8Array }).toXdrObject();
  return Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
}

/**
 * Sponsor only:
 *  - any call to the Gün contract (members' create/join/pay/settle/cancel),
 *  - a USDC `transfer` (sending test USDC between members),
 *  - deploying a passkey smart wallet with the approved account build.
 *
 * Variants are matched on the XDR `.type` names rather than `instanceof`, so
 * the check does not depend on which copy of the SDK decoded the value.
 */
export function check(funcB64: string, p: Policy): Verdict {
  let hf: xdr.HostFunction;
  try {
    hf = xdr.HostFunction.fromXDR(funcB64, "base64");
  } catch {
    return { ok: false, reason: "invalid host function" };
  }
  switch (hf.type) {
    case "hostFunctionTypeInvokeContract": {
      const args = (hf as xdr.HostFunctionInvokeContract).invokeContract;
      const target = Address.fromScAddress(args.contractAddress).toString();
      const fn = String(args.functionName);
      if (target === p.gunContract) return { ok: true, kind: "gun", fn };
      if (target === p.usdcContract && fn === "transfer") return { ok: true, kind: "usdc-transfer", fn };
      return { ok: false, reason: `contract ${target} is not sponsored` };
    }
    case "hostFunctionTypeCreateContractV2": {
      const exe = (hf as xdr.HostFunctionCreateContractV2).createContractV2.executable;
      if (exe.type !== "contractExecutableWasm") {
        return { ok: false, reason: "only wasm smart accounts can be deployed" };
      }
      const got = hashHex((exe as xdr.ContractExecutableWasm).wasmHash);
      if (got === p.accountWasmHash) return { ok: true, kind: "deploy-wallet" };
      return { ok: false, reason: `smart-account build ${got.slice(0, 8)}… is not the approved one` };
    }
    default:
      return { ok: false, reason: "host function type not sponsored" };
  }
}
