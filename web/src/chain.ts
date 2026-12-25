import {
  Address,
  Operation,
  contract,
  nativeToScVal,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { IndexedDBStorage, SmartAccountKit } from "smart-account-kit";
import { CONFIG } from "./config";

// ------------------------------------------------------------------ types

export type Order = "Set" | "Draw";
export type CollateralChoice = { kind: "Tiered" } | { kind: "Flat"; rounds: number };
export type Status = "Forming" | "Active" | "Completed" | "Broken" | "Cancelled";

export interface Member {
  addr: string;
  joined: boolean;
  collateral: bigint;
  paid_in: bigint;
  received: bigint;
  returned: bigint;
  late: number;
  covered: number;
  defaulted: boolean;
}

export interface RoundRecord {
  recipient: string;
  pot: bigint;
  /** Part of the pot locked again as the recipient's collateral. */
  relocked: bigint;
  closed_at: bigint;
  marks: number[];
}

export interface Circle {
  id: number;
  organizer: string;
  cfg: {
    name: string;
    local_name: string;
    contribution: bigint;
    period: bigint;
    join_window: bigint;
    members: string[];
    order: Order;
    collateral: CollateralChoice;
  };
  status: Status;
  created_at: bigint;
  join_by: bigint;
  started_at: bigint;
  due_at: bigint;
  ended_at: bigint;
  round: number;
  turns: number[];
  members: Member[];
  marks: number[];
  history: RoundRecord[];
}

export interface NewCircle {
  name: string;
  localName: string;
  contribution: bigint;
  period: number;
  joinWindow: number;
  members: string[];
  order: Order;
  collateral: CollateralChoice;
}

export const MARK = { UNPAID: 0, ON_TIME: 1, LATE: 2, COVERED: 3, MISSED: 4 } as const;

/** Contract error codes (see contracts/gun/src/lib.rs `Error`). */
export const ERRORS: Record<number, string> = {
  1: "BadName",
  2: "BadContribution",
  3: "BadPeriod",
  4: "BadJoinWindow",
  5: "BadMemberCount",
  6: "DuplicateMember",
  7: "BadCollateral",
  8: "OrganizerNotMember",
  9: "NotFound",
  10: "NotMember",
  11: "WrongStatus",
  12: "AlreadyJoined",
  13: "JoinClosed",
  14: "AlreadyPaid",
  15: "NotDue",
  16: "BadLocalName",
};

// ------------------------------------------------------------- encoding

const sym = (s: string) => xdr.ScVal.scvSymbol(s);
const u32 = (n: number) => xdr.ScVal.scvU32(n);
const u64 = (n: number | bigint) => nativeToScVal(BigInt(n), { type: "u64" });
const i128 = (n: bigint) => nativeToScVal(n, { type: "i128" });
const str = (s: string) => xdr.ScVal.scvString(s);
const addr = (a: string) => new Address(a).toScVal();

/** Soroban structs are maps with symbol keys, sorted by key. */
function struct(fields: Record<string, xdr.ScVal>): xdr.ScVal {
  const keys = Object.keys(fields).sort();
  return xdr.ScVal.scvMap(keys.map((k) => new xdr.ScMapEntry({ key: sym(k), val: fields[k] })));
}

export function encodeConfig(c: NewCircle): xdr.ScVal {
  const collateral =
    c.collateral.kind === "Tiered"
      ? xdr.ScVal.scvVec([sym("Tiered")])
      : xdr.ScVal.scvVec([sym("Flat"), u32(c.collateral.rounds)]);
  return struct({
    name: str(c.name),
    local_name: str(c.localName),
    contribution: i128(c.contribution),
    period: u64(c.period),
    join_window: u64(c.joinWindow),
    members: xdr.ScVal.scvVec(c.members.map(addr)),
    order: xdr.ScVal.scvVec([sym(c.order)]),
    collateral,
  });
}

/** scValToNative gives enums as arrays: ["Set"], ["Flat", 2]. */
export function decodeCircle(raw: any): Circle {
  const coll = raw.cfg.collateral as [string, number?];
  return {
    ...raw,
    id: Number(raw.id),
    round: Number(raw.round),
    status: raw.status[0],
    turns: raw.turns.map(Number),
    marks: raw.marks.map(Number),
    cfg: {
      ...raw.cfg,
      order: raw.cfg.order[0],
      collateral: coll[0] === "Tiered" ? { kind: "Tiered" } : { kind: "Flat", rounds: Number(coll[1]) },
    },
    members: raw.members.map((m: any) => ({ ...m, late: Number(m.late), covered: Number(m.covered) })),
    history: raw.history.map((h: any) => ({ ...h, marks: h.marks.map(Number) })),
  };
}

// ------------------------------------------------------------- the kit

let _kit: SmartAccountKit | null = null;

/** The passkey smart-account kit, created on first use (browser only). */
export function getKit(): SmartAccountKit {
  _kit ??= new SmartAccountKit({
    rpcUrl: CONFIG.rpcUrl,
    networkPassphrase: CONFIG.networkPassphrase,
    accountWasmHash: CONFIG.accountWasmHash,
    webauthnVerifierAddress: CONFIG.webauthnVerifier,
    relayerUrl: CONFIG.relayerUrl,
    storage: new IndexedDBStorage(),
  });
  return _kit;
}

export function myAddress(): string | null {
  return getKit().contractId ?? null;
}

// ------------------------------------------------------- reads & writes

async function build(contractId: string, method: string, args: xdr.ScVal[]) {
  return contract.AssembledTransaction.buildWithOp(
    Operation.invokeContractFunction({ contract: contractId, function: method, args }),
    {
      contractId,
      method,
      networkPassphrase: CONFIG.networkPassphrase,
      rpcUrl: CONFIG.rpcUrl,
      parseResultXdr: (v: xdr.ScVal) => scValToNative(v),
    },
  );
}

/** Turns "Error(Contract, #13)" in a simulation error into a name. */
export function contractError(e: unknown): string {
  const s = String((e as any)?.message ?? e);
  const m = s.match(/Error\(Contract, #(\d+)\)/);
  if (m) return ERRORS[Number(m[1])] ?? `Contract error ${m[1]}`;
  return s.length > 240 ? s.slice(0, 240) + "…" : s;
}

async function read<T>(method: string, args: xdr.ScVal[] = [], target = CONFIG.gunContract): Promise<T> {
  const tx = await build(target, method, args);
  const sim: any = tx.simulation;
  if (sim?.error) throw new Error(sim.error);
  return tx.result as T;
}

export interface TxResult {
  ok: boolean;
  hash?: string;
  error?: string;
}

async function write(method: string, args: xdr.ScVal[]): Promise<TxResult> {
  let tx;
  try {
    tx = await build(CONFIG.gunContract, method, args);
    const sim: any = tx.simulation;
    if (sim?.error) return { ok: false, error: contractError(sim.error) };
  } catch (e) {
    return { ok: false, error: contractError(e) };
  }
  const r: any = await getKit().signAndSubmit(tx as any);
  if (r.success) return { ok: true, hash: r.hash };
  return { ok: false, hash: r.hash, error: contractError(r.error?.message ?? r.error) };
}

export const gun = {
  count: () => read<number>("count").then(Number),
  circle: async (id: number) => decodeCircle(await read<any>("circle", [u32(id)])),
  circlesOf: async (a: string) => (await read<number[]>("circles_of", [addr(a)])).map(Number),
  collateralDue: async (id: number, a: string) => BigInt(await read<bigint>("collateral_due", [u32(id), addr(a)])),
  create: (organizer: string, c: NewCircle) => write("create", [addr(organizer), encodeConfig(c)]),
  join: (id: number, a: string) => write("join", [u32(id), addr(a)]),
  pay: (id: number, a: string) => write("pay", [u32(id), addr(a)]),
  settle: (id: number) => write("settle", [u32(id)]),
  cancel: (id: number) => write("cancel", [u32(id)]),
};

export async function usdcBalance(a: string): Promise<bigint> {
  try {
    return BigInt(await read<bigint>("balance", [addr(a)], CONFIG.usdcContract));
  } catch {
    return 0n;
  }
}

// ------------------------------------------------------------- formatting

const UNIT = 10n ** BigInt(CONFIG.usdcDecimals);

export function fmtUsdc(v: bigint): string {
  const neg = v < 0n;
  const a = neg ? -v : v;
  const whole = a / UNIT;
  const frac = (a % UNIT).toString().padStart(CONFIG.usdcDecimals, "0").replace(/0+$/, "");
  return (neg ? "-" : "") + whole.toString() + (frac ? "." + frac : "");
}

export function parseUsdc(s: string): bigint | null {
  const m = s.trim().replace(",", ".").match(/^(\d{1,7})(?:\.(\d{0,7}))?$/);
  if (!m) return null;
  return BigInt(m[1]) * UNIT + BigInt((m[2] ?? "").padEnd(CONFIG.usdcDecimals, "0"));
}

export function short(a: string): string {
  return a.length > 12 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a;
}

export function isAddress(a: string): boolean {
  try {
    new Address(a.trim());
    return true;
  } catch {
    return false;
  }
}

/** Collateral each member would lock, by turn (for the create preview). */
export function collateralByTurn(n: number, c: CollateralChoice, contribution: bigint): bigint[] {
  return Array.from({ length: n }, (_, t) =>
    contribution * BigInt(c.kind === "Tiered" ? n - 1 - t : c.rounds),
  );
}
