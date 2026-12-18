import type { Circle } from "./chain";
import { MARK, fmtUsdc, short } from "./chain";

/** A stable, warm colour per address. */
export function colorFor(addr: string): string {
  let h = 0;
  for (let i = 0; i < addr.length; i++) h = (h * 31 + addr.charCodeAt(i)) >>> 0;
  const hues = [12, 28, 42, 160, 190, 220, 265, 310, 340, 95, 60, 0];
  return `hsl(${hues[h % hues.length]} 62% 52%)`;
}

export function initials(addr: string): string {
  return addr.slice(1, 3);
}

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

interface RingOpts {
  me: string | null;
  center: { big: string; small: string; tiny?: string };
  label: (addr: string) => string;
}

/**
 * Members sit on a ring in turn order, starting at the top and going
 * clockwise. The current recipient is highlighted with a gold halo; members
 * who already received the pot show a filled gold dot; this round's
 * payments show as a small badge.
 */
export function ringSvg(c: Circle, o: RingOpts): string {
  const n = c.members.length;
  const order = c.turns.length === n ? c.turns : c.members.map((_, i) => i);
  const size = 340;
  const cx = size / 2;
  const R = 128;
  const r = n > 9 ? 22 : 26;
  const active = c.status === "Active";
  const parts: string[] = [];

  parts.push(
    `<circle cx="${cx}" cy="${cx}" r="${R}" fill="none" stroke="var(--ring)" stroke-width="10" stroke-linecap="round"/>`,
  );
  // Progress arc: rounds done.
  const done = c.status === "Completed" ? n : c.round;
  if (done > 0) {
    const frac = done / n;
    const len = 2 * Math.PI * R;
    parts.push(
      `<circle cx="${cx}" cy="${cx}" r="${R}" fill="none" stroke="var(--gold)" stroke-width="10" stroke-linecap="round"
        stroke-dasharray="${(len * frac).toFixed(1)} ${len.toFixed(1)}" transform="rotate(-90 ${cx} ${cx})"/>`,
    );
  }

  order.forEach((mi, turn) => {
    const m = c.members[mi];
    const a = (turn / n) * 2 * Math.PI - Math.PI / 2;
    const x = cx + R * Math.cos(a);
    const y = cx + R * Math.sin(a);
    const isNow = active && turn === c.round;
    const got = turn < done;
    const mark = active ? c.marks[mi] : MARK.UNPAID;
    const dim = c.status === "Forming" && !m.joined;
    const mine = o.me === m.addr;
    if (isNow) {
      parts.push(`<circle cx="${x}" cy="${y}" r="${r + 9}" fill="var(--gold-soft)" class="pulse"/>`);
    }
    parts.push(
      `<g class="member${dim ? " dim" : ""}" data-addr="${esc(m.addr)}">
        <title>${esc(o.label(m.addr))} · #${turn + 1}</title>
        <circle cx="${x}" cy="${y}" r="${r}" fill="${colorFor(m.addr)}" stroke="${isNow || got ? "var(--gold)" : "var(--card)"}" stroke-width="${isNow ? 5 : 3}"/>
        <text x="${x}" y="${y + 5}" text-anchor="middle" class="ini">${esc(mine ? "★" : initials(m.addr))}</text>
        <text x="${x}" y="${y + r + 16}" text-anchor="middle" class="lbl">${esc(o.label(m.addr))}</text>
      </g>`,
    );
    const badge =
      mark === MARK.ON_TIME ? "✅" : mark === MARK.LATE ? "⏰" : mark === MARK.COVERED ? "🛡️" : m.defaulted ? "❌" : "";
    if (badge) {
      parts.push(`<text x="${x + r * 0.75}" y="${y - r * 0.55}" class="badge">${badge}</text>`);
    }
    const drawn = c.turns.length === n;
    parts.push(`<text x="${x - r * 0.95}" y="${y - r * 0.6}" class="turn">${drawn ? turn + 1 : "?"}</text>`);
  });

  parts.push(`<text x="${cx}" y="${cx - 8}" text-anchor="middle" class="big">${esc(o.center.big)}</text>`);
  parts.push(`<text x="${cx}" y="${cx + 18}" text-anchor="middle" class="small">${esc(o.center.small)}</text>`);
  if (o.center.tiny) {
    parts.push(`<text x="${cx}" y="${cx + 40}" text-anchor="middle" class="tiny">${esc(o.center.tiny)}</text>`);
  }
  return `<svg class="ring" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(o.center.small)}">${parts.join("")}</svg>`;
}

export function potOf(c: Circle): string {
  return fmtUsdc(c.cfg.contribution * BigInt(c.members.length));
}

export function defaultLabel(me: string | null, you: string) {
  return (a: string) => (a === me ? you : short(a));
}
