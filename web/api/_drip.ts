// The drip's decision, kept separate from the HTTP handler so it can be
// unit-tested without touching the network.

/** 3 USDC: the most a member needs up front in a 3-person, 1 USDC circle. */
export const DEFAULT_DRIP = 30_000_000n;

export type DripCode = "has-enough" | "empty";

/** Why the drip will not send, or null when it should. */
export function refusal(recipient: bigint, drip: bigint, amount: bigint): DripCode | null {
  if (recipient >= amount) return "has-enough";
  if (drip < amount) return "empty";
  return null;
}

/** The token contract's own "balance is not sufficient" error (SAC error 10). */
export function isInsufficientBalance(message: string): boolean {
  return /Error\(Contract, #10\)/.test(message);
}
