import { describe, expect, it } from "vitest";
import { scValToNative, xdr } from "@stellar/stellar-sdk";
import { collateralByTurn, decodeCircle, encodeConfig, fmtUsdc, isAddress, parseUsdc } from "./chain";

const A = "GAA7F7HKXDHZGFV4LY3RM3TBRJYTW6NDSE6E3FWQWYSQE7EQPFJLTA3W";
const B = "GBDOHTAJPJZ7BLAHQ4BLHOCSMI7I4ULPURS25KWL3GAH5ZJZMZIZO75G";
const C = "CDDNR3WXSQV2N34GEQGW5ZDCNVPI3YY2OX2WWBLG4DJJK7ZZT2XOFIDW";

describe("USDC amounts", () => {
  it("formats 7-decimal amounts", () => {
    expect(fmtUsdc(10_000_000n)).toBe("1");
    expect(fmtUsdc(12_500_000n)).toBe("1.25");
    expect(fmtUsdc(1n)).toBe("0.0000001");
    expect(fmtUsdc(-30_000_000n)).toBe("-3");
  });
  it("parses user input", () => {
    expect(parseUsdc("1")).toBe(10_000_000n);
    expect(parseUsdc("2,5")).toBe(25_000_000n);
    expect(parseUsdc("0.0000001")).toBe(1n);
    expect(parseUsdc("1.00000001")).toBeNull();
    expect(parseUsdc("abc")).toBeNull();
    expect(parseUsdc("")).toBeNull();
  });
});

describe("addresses", () => {
  it("accepts G and C addresses", () => {
    expect(isAddress(A)).toBe(true);
    expect(isAddress(C)).toBe(true);
    expect(isAddress("GABC")).toBe(false);
  });
});

describe("collateral preview", () => {
  it("tiered locks what is still owed after the pot", () => {
    expect(collateralByTurn(4, { kind: "Tiered" }, 10n)).toEqual([30n, 20n, 10n, 0n]);
  });
  it("flat locks the same for everyone", () => {
    expect(collateralByTurn(3, { kind: "Flat", rounds: 1 }, 10n)).toEqual([10n, 10n, 10n]);
  });
});

describe("contract encoding", () => {
  it("encodes Config as a key-sorted struct with enum vectors", () => {
    const v = encodeConfig({
      name: "Kadıköy",
      localName: "gün",
      contribution: 10_000_000n,
      period: 604800,
      joinWindow: 86400,
      members: [A, B, C],
      order: "Draw",
      collateral: { kind: "Flat", rounds: 2 },
    });
    const entries = (v as xdr.ScValMap).map ?? [];
    const keys = entries.map((e) => String((e.key as xdr.ScValSymbol).sym));
    expect(keys).toEqual([...keys].sort());
    const n = scValToNative(v);
    expect(n.order).toEqual(["Draw"]);
    expect(n.collateral).toEqual(["Flat", 2]);
    expect(n.contribution).toBe(10_000_000n);
    expect(n.members).toEqual([A, B, C]);
  });

  it("decodes a circle from scValToNative output", () => {
    const c = decodeCircle({
      id: 3,
      organizer: A,
      cfg: {
        name: "x",
        local_name: "susu",
        contribution: 1n,
        period: 60n,
        join_window: 60n,
        members: [A, B, C],
        order: ["Set"],
        collateral: ["Tiered"],
      },
      status: ["Active"],
      created_at: 1n,
      join_by: 2n,
      started_at: 3n,
      due_at: 4n,
      ended_at: 0n,
      round: 1,
      turns: [0, 1, 2],
      members: [A, B, C].map((addr) => ({
        addr,
        joined: true,
        collateral: 0n,
        paid_in: 0n,
        received: 0n,
        returned: 0n,
        late: 0,
        covered: 0,
        defaulted: false,
      })),
      marks: [0, 1, 2],
      history: [{ recipient: A, pot: 3n, relocked: 1n, closed_at: 5n, marks: [1, 1, 3] }],
    });
    expect(c.status).toBe("Active");
    expect(c.cfg.order).toBe("Set");
    expect(c.cfg.collateral).toEqual({ kind: "Tiered" });
    expect(c.history[0].marks).toEqual([1, 1, 3]);
    expect(c.history[0].relocked).toBe(1n);
  });
});
