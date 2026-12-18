import { describe, expect, it } from "vitest";
import { DEFAULT_DRIP, isInsufficientBalance, refusal } from "../api/_drip";
import { collateralByTurn } from "./chain";

const usdc = (n: number) => BigInt(Math.round(n * 1e7));

describe("test USDC drip", () => {
  it("covers the most expensive seat in a 3-person, 1 USDC circle", () => {
    const worst = collateralByTurn(3, { kind: "Tiered" }, usdc(1))[0];
    expect(worst + usdc(1)).toBe(DEFAULT_DRIP);
  });
  it("tops up anyone below the amount, and only them", () => {
    expect(refusal(0n, usdc(12), DEFAULT_DRIP)).toBeNull();
    expect(refusal(usdc(2.9), usdc(12), DEFAULT_DRIP)).toBeNull();
    expect(refusal(usdc(3), usdc(12), DEFAULT_DRIP)).toBe("has-enough");
  });
  it("says it is empty instead of failing in simulation", () => {
    expect(refusal(0n, usdc(2), DEFAULT_DRIP)).toBe("empty");
    expect(refusal(0n, usdc(3), DEFAULT_DRIP)).toBeNull();
  });
  it("recognises the token's insufficient balance error only", () => {
    expect(isInsufficientBalance("HostError: Error(Contract, #10)")).toBe(true);
    expect(isInsufficientBalance("HostError: Error(Contract, #13)")).toBe(false);
  });
});
