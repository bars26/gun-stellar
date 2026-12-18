import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Address, Contract, Operation, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { check } from "../api/_policy";

const P = {
  gunContract: "CDDNR3WXSQV2N34GEQGW5ZDCNVPI3YY2OX2WWBLG4DJJK7ZZT2XOFIDW",
  usdcContract: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
  accountWasmHash: "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
};
const G = "GAA7F7HKXDHZGFV4LY3RM3TBRJYTW6NDSE6E3FWQWYSQE7EQPFJLTA3W";
const OTHER = "CD7N77UF7KC4PEWZH32VNXPC4WGKAFQOFTUD2ZSGKGTUJG5WLFRVCGSX";

function funcOf(contract: string, fn: string, ...args: xdr.ScVal[]): string {
  const op = Operation.fromXDRObject(new Contract(contract).call(fn, ...args)) as Operation.InvokeHostFunction;
  return op.func.toXDR("base64");
}

describe("fee sponsor policy", () => {
  it("sponsors any Gün call", () => {
    expect(check(funcOf(P.gunContract, "settle", xdr.ScVal.scvU32(1)), P)).toEqual({ ok: true, kind: "gun", fn: "settle" });
  });
  it("sponsors USDC transfers only", () => {
    const to = new Address(G).toScVal();
    expect(check(funcOf(P.usdcContract, "transfer", to, to, nativeToScVal(1n, { type: "i128" })), P).ok).toBe(true);
    expect(check(funcOf(P.usdcContract, "approve", to), P).ok).toBe(false);
  });
  it("refuses other contracts", () => {
    const v = check(funcOf(OTHER, "execute"), P);
    expect(v.ok).toBe(false);
  });
  it("refuses garbage", () => {
    expect(check("not-xdr", P)).toEqual({ ok: false, reason: "invalid host function" });
  });
  it("refuses wasm uploads", () => {
    const hf = xdr.HostFunction.hostFunctionTypeUploadContractWasm(new Uint8Array([0, 97, 115, 109]));
    expect(check(hf.toXDR("base64"), P).ok).toBe(false);
  });
});

describe("passkey wallet deployment", () => {
  // The exact createContractV2 host function Smart Account Kit 0.11 builds
  // for "Create my account" (captured with scripts/check-sponsor-deploy.mjs).
  const deployFunc = readFileSync(new URL("./fixtures/deploy-wallet-func.b64", import.meta.url), "utf8").trim();

  it("sponsors the approved smart-account build", () => {
    expect(check(deployFunc, P)).toEqual({ ok: true, kind: "deploy-wallet" });
  });
  it("refuses any other build", () => {
    const v = check(deployFunc, { ...P, accountWasmHash: "00".repeat(32) });
    expect(v.ok).toBe(false);
  });
});
