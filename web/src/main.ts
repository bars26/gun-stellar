import "./polyfill";
import "./style.css";
import { CONFIG } from "./config";
import {
  type Circle,
  type CollateralChoice,
  type NewCircle,
  type Order,
  type TxResult,
  MARK,
  collateralByTurn,
  fmtUsdc,
  gun,
  isAddress,
  getKit,
  myAddress,
  parseUsdc,
  short,
  usdcBalance,
} from "./chain";
import { getLang, setLang, t, type Key } from "./i18n";
import { colorFor, esc, potOf, ringSvg } from "./ring";

const app = document.getElementById("app")!;
let me: string | null = null;

// ----------------------------------------------------------------- helpers

function h(html: string): void {
  app.innerHTML = html;
}

function $(sel: string): HTMLElement {
  return app.querySelector(sel) as HTMLElement;
}

function toast(msg: string, kind: "ok" | "err" = "ok", link?: string) {
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.innerHTML = esc(msg) + (link ? ` · <a href="${link}" target="_blank" rel="noopener">${esc(t("viewTx"))}</a>` : "");
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 7000);
}

function txLink(hash?: string) {
  return hash ? `${CONFIG.explorer}/tx/${hash}` : undefined;
}

async function runTx(btn: HTMLButtonElement, fn: () => Promise<TxResult>, after: () => void) {
  const label = btn.textContent;
  btn.disabled = true;
  btn.innerHTML = `<span class="spin"></span> ${esc(t("signingIn"))}`;
  try {
    const r = await fn();
    if (r.ok) {
      toast(t("txOk"), "ok", txLink(r.hash));
      after();
    } else {
      toast(`${t("txFail")}: ${r.error ?? ""}`, "err", txLink(r.hash));
    }
  } catch (e) {
    toast(`${t("txFail")}: ${String((e as Error)?.message ?? e)}`, "err");
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
}

function duration(s: number): string {
  const tr = getLang() === "tr";
  if (s >= 86400) return `${Math.floor(s / 86400)}${tr ? "g" : "d"} ${Math.floor((s % 86400) / 3600)}${tr ? "s" : "h"}`;
  if (s >= 3600) return `${Math.floor(s / 3600)}${tr ? "s" : "h"} ${Math.floor((s % 3600) / 60)}${tr ? "dk" : "m"}`;
  if (s >= 60) return `${Math.floor(s / 60)}${tr ? "dk" : "m"} ${s % 60}${tr ? "sn" : "s"}`;
  return `${s}${tr ? "sn" : "s"}`;
}

function now(): number {
  return Math.floor(Date.now() / 1000);
}

function statusText(c: Circle): string {
  switch (c.status) {
    case "Forming":
      return t("forming");
    case "Active":
      return t("active", { r: c.round + 1, n: c.members.length });
    case "Completed":
      return t("completed");
    case "Broken":
      return t("broken");
    default:
      return t("cancelled");
  }
}

function label(a: string): string {
  return a === me ? t("you") : short(a);
}

function avatar(a: string): string {
  return `<span class="av" style="background:${colorFor(a)}">${a === me ? "★" : esc(a.slice(1, 3))}</span>`;
}

function topbar(): string {
  return `<header class="top">
    <a href="#/" class="logo"><span class="sun">☀</span> Gün</a>
    <div class="top-r">
      <button class="chip" id="lang">${getLang() === "tr" ? "EN" : "TR"}</button>
      ${me ? `<button class="chip" id="signout">${esc(t("signOut"))}</button>` : ""}
    </div>
  </header>`;
}

function wireTop() {
  $("#lang")?.addEventListener("click", () => {
    setLang(getLang() === "tr" ? "en" : "tr");
    route();
  });
  $("#signout")?.addEventListener("click", async () => {
    await getKit().disconnect();
    me = null;
    location.hash = "#/";
    route();
  });
}

function footer(): string {
  return `<footer class="foot">${esc(t("inspired"))} · <a href="https://github.com/bars26/gun-stellar" target="_blank" rel="noopener">GitHub</a>
    · <a href="${CONFIG.explorer}/contract/${CONFIG.gunContract}" target="_blank" rel="noopener">${esc(short(CONFIG.gunContract))}</a></footer>`;
}

// ----------------------------------------------------------------- views

function viewLanding() {
  h(`${topbar()}
  <main class="wrap">
    <section class="hero">
      <div class="hero-ring" aria-hidden="true">${heroRing()}</div>
      <h1>Gün</h1>
      <p class="tag">${esc(t("tagline"))}</p>
      <p class="names">${esc(t("names"))}</p>
      <p class="lead">${esc(t("heroLead"))}</p>
      <button class="btn primary big" id="create">${esc(t("createAccount"))}</button>
      <button class="btn ghost" id="connect">${esc(t("haveAccount"))}</button>
    </section>
    <section class="how">
      ${(["1", "2", "3"] as const)
        .map(
          (i) => `<div class="card how-card"><div class="how-ico">${["🔑", "🛡️", "👀"][Number(i) - 1]}</div>
          <h3>${esc(t(`how${i}t` as Key))}</h3><p>${esc(t(`how${i}` as Key))}</p></div>`,
        )
        .join("")}
    </section>
  </main>${footer()}`);
  wireTop();
  $("#create").addEventListener("click", async (ev) => {
    const btn = ev.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    btn.innerHTML = `<span class="spin"></span> ${esc(t("signingIn"))}`;
    try {
      const name = `Gün ${new Date().toISOString().slice(0, 10)}`;
      const r = await getKit().createWallet(CONFIG.appName, name, { autoSubmit: true });
      if (r.submitResult && !r.submitResult.success) {
        throw new Error(r.submitResult.error?.message ?? "wallet deployment failed");
      }
      me = r.contractId;
      afterLogin();
    } catch (e) {
      toast(`${t("txFail")}: ${String((e as Error)?.message ?? e)}`, "err");
      btn.disabled = false;
      btn.textContent = t("createAccount");
    }
  });
  $("#connect").addEventListener("click", async () => {
    try {
      const r = await getKit().connectWallet({ prompt: true });
      if (r) {
        me = r.contractId;
        afterLogin();
      }
    } catch (e) {
      toast(`${t("txFail")}: ${String((e as Error)?.message ?? e)}`, "err");
    }
  });
}

function heroRing(): string {
  const n = 7;
  let s = `<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="70" fill="none" stroke="var(--ring)" stroke-width="6"/>`;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2;
    const fill = ["#e76f51", "#f4a261", "#2a9d8f", "#e9c46a", "#8d6cab", "#d1495b", "#3d88b8"][i];
    s += `<circle cx="${100 + 70 * Math.cos(a)}" cy="${100 + 70 * Math.sin(a)}" r="${i === 0 ? 17 : 13}" fill="${fill}" ${
      i === 0 ? 'stroke="var(--gold)" stroke-width="4" class="pulse"' : ""
    }/>`;
  }
  return s + `<text x="100" y="108" text-anchor="middle" font-size="26">☀</text></svg>`;
}

function afterLogin() {
  const pending = sessionStorage.getItem("gun.after");
  if (pending) {
    sessionStorage.removeItem("gun.after");
    location.hash = pending;
  } else if (!location.hash || location.hash === "#/") {
    route();
  } else {
    route();
  }
}

async function viewHome() {
  const addr = me!;
  h(`${topbar()}<main class="wrap">
    <section class="card me">
      <div class="me-row">${avatar(addr)}<div><div class="muted">${esc(t("myAddress"))}</div>
        <code class="addr">${esc(addr)}</code></div></div>
      <div class="me-row bal"><div><div class="muted">${esc(t("balance"))}</div><div class="num" id="bal">…</div></div>
        <button class="btn ghost small" id="drip">${esc(t("getTestUsdc"))}</button></div>
      <div class="notice" id="dripEmpty" role="status" hidden>
        <b>${esc(t("dripEmptyTitle"))}</b>
        <p>${esc(t("dripEmpty"))}</p>
        <button class="btn ghost small" id="copyForFaucet">${esc(t("copyAddress"))}</button>
        <a class="btn primary small" href="${CONFIG.faucetUrl}" target="_blank" rel="noopener">${esc(t("openFaucet"))}</a>
      </div>
      <button class="btn ghost small" id="copy">${esc(t("copyAddress"))}</button>
      <p class="hint">${esc(t("shareAddressHint"))}</p>
    </section>
    <a href="#/new" class="btn primary big">${esc(t("startCircle"))}</a>
    <h2>${esc(t("myCircles"))}</h2>
    <div id="list" class="list"><p class="muted">${esc(t("loading"))}</p></div>
  </main>${footer()}`);
  wireTop();
  const copyAddr = async () => {
    await navigator.clipboard.writeText(addr);
    toast(t("copied"));
  };
  $("#copy").addEventListener("click", copyAddr);
  $("#copyForFaucet").addEventListener("click", copyAddr);
  $("#drip").addEventListener("click", async (ev) => {
    const btn = ev.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    try {
      const r = await fetch(CONFIG.dripUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to: addr }),
      });
      const j = await r.json().catch(() => ({}));
      $("#dripEmpty").hidden = j.code !== "empty";
      if (r.ok) {
        toast(t("dripDone"), "ok", txLink(j.hash));
        setTimeout(refreshBal, 6000);
      } else if (j.code === "has-enough") toast(t("dripHasEnough"));
      else if (j.code !== "empty") toast(`${t("txFail")}: ${j.error ?? r.status}`, "err");
    } catch (e) {
      toast(`${t("txFail")}: ${String((e as Error)?.message ?? e)}`, "err");
    } finally {
      btn.disabled = false;
    }
  });
  const refreshBal = async () => {
    const b = await usdcBalance(addr);
    const el = document.getElementById("bal");
    if (el) el.textContent = `${fmtUsdc(b)} USDC`;
  };
  refreshBal();
  try {
    const ids = (await gun.circlesOf(addr)).reverse();
    if (!ids.length) {
      $("#list").innerHTML = `<p class="muted">${esc(t("noCircles"))}</p>`;
      return;
    }
    const circles = await Promise.all(ids.map((id) => gun.circle(id)));
    $("#list").innerHTML = circles
      .map(
        (c) => `<a class="card row-card" href="#/c/${c.id}">
        <div class="mini-ring">${c.members.map((m) => `<i style="background:${colorFor(m.addr)}"></i>`).join("")}</div>
        <div class="grow"><b>${esc(c.cfg.name)}</b> <span class="pill">${esc(c.cfg.local_name)}</span>
          <div class="muted">${esc(statusText(c))} · ${fmtUsdc(c.cfg.contribution)} USDC × ${c.members.length}</div></div>
        <span class="chev">›</span></a>`,
      )
      .join("");
  } catch (e) {
    $("#list").innerHTML = `<p class="err">${esc(String((e as Error).message ?? e))}</p>`;
  }
}

// ------------------------------------------------------------------ create

interface Draft {
  name: string;
  localName: string;
  amount: string;
  period: number;
  members: string[];
  order: Order;
  collateral: CollateralChoice;
}

function viewCreate() {
  const d: Draft = {
    name: "",
    localName: getLang() === "tr" ? "gün" : "tanda",
    amount: "1",
    period: 7 * 86400,
    members: [me!, "", ""],
    order: "Set",
    collateral: { kind: "Tiered" },
  };
  const locals = ["gün", "tanda", "susu", "chama", "hui", "tontine"];

  const render = () => {
    const contribution = parseUsdc(d.amount) ?? 0n;
    const valid = d.members.filter((m) => isAddress(m));
    const coll = collateralByTurn(d.members.length, d.collateral, contribution);
    // The contract relocks what a recipient used up before their turn, so
    // with the most flat collateral only the last member can break a circle,
    // in their own round and at their own cost.
    const full = d.collateral.kind === "Flat" && d.collateral.rounds >= d.members.length - 1;
    const covers =
      d.collateral.kind === "Tiered"
        ? t("tieredCovers")
        : full
          ? t("fullFlat")
          : d.collateral.rounds === 0
            ? t("noCollateral")
            : t("partlySecured", { k: d.collateral.rounds });
    h(`${topbar()}<main class="wrap">
      <a href="#/" class="back">‹ ${esc(t("back"))}</a>
      <h1 class="h1">${esc(t("newCircle"))}</h1>
      <section class="card form">
        <label>${esc(t("circleName"))}<input id="name" maxlength="48" placeholder="${esc(t("circleNamePh"))}" value="${esc(d.name)}"></label>
        <div class="lab">${esc(t("localName"))}</div>
        <div class="chips">${locals
          .map((l) => `<button class="chip ${d.localName === l ? "on" : ""}" data-local="${l}">${l}</button>`)
          .join("")}<input id="local" class="chip-input" maxlength="24" value="${esc(locals.includes(d.localName) ? "" : d.localName)}" placeholder="${esc(t("other"))}"></div>
        <label>${esc(t("amount"))}<input id="amount" inputmode="decimal" value="${esc(d.amount)}"></label>
        <div class="lab">${esc(t("period"))}</div>
        <div class="seg">
          ${[
            [7 * 86400, t("weekly")],
            [30 * 86400, t("monthly")],
            [120, t("demo")],
          ]
            .map(([v, l]) => `<button class="${d.period === v ? "on" : ""}" data-period="${v}">${esc(String(l))}</button>`)
            .join("")}
        </div>
      </section>

      <section class="card form">
        <div class="lab big">${esc(t("members"))} <span class="muted">(${d.members.length}/12)</span></div>
        <p class="hint">${esc(t("membersHint"))}</p>
        <ol class="members">${d.members
          .map(
            (m, i) => `<li>
            <span class="turn-no">${d.order === "Set" ? i + 1 : "?"}</span>
            ${i === 0 ? `<div class="grow me-line">${avatar(m)} <b>${esc(t("you"))}</b> <code>${esc(short(m))}</code></div>` : `<input class="grow mem ${m && !isAddress(m) ? "bad" : ""}" data-i="${i}" placeholder="${esc(t("memberPh"))}" value="${esc(m)}">`}
            ${
              d.order === "Set"
                ? `<button class="icon" data-up="${i}" ${i === 0 ? "disabled" : ""} aria-label="up">↑</button>
                   <button class="icon" data-down="${i}" ${i === d.members.length - 1 ? "disabled" : ""} aria-label="down">↓</button>`
                : ""
            }
            ${i > 0 && d.members.length > 3 ? `<button class="icon" data-del="${i}" aria-label="remove">✕</button>` : ""}
            ${contribution > 0n ? `<span class="locks">${fmtUsdc(coll[i])}</span>` : ""}
          </li>`,
          )
          .join("")}</ol>
        ${d.members.length < 12 ? `<button class="btn ghost small" id="add">+ ${esc(t("addMember"))}</button>` : ""}
      </section>

      <section class="card form">
        <div class="lab big">${esc(t("order"))}</div>
        <div class="opt ${d.order === "Set" ? "on" : ""}" data-order="Set"><b>${esc(t("orderSet"))}</b><span>${esc(t("orderSetHint"))}</span></div>
        <div class="opt ${d.order === "Draw" ? "on" : ""}" data-order="Draw"><b>🎲 ${esc(t("orderDraw"))}</b><span>${esc(t("orderDrawHint"))}</span></div>
        <div class="lab big">${esc(t("collateral"))}</div>
        <div class="opt ${d.collateral.kind === "Tiered" ? "on" : ""}" data-coll="Tiered"><b>📶 ${esc(t("tiered"))}</b><span>${esc(t("tieredHint"))}</span></div>
        <div class="opt ${d.collateral.kind === "Flat" ? "on" : ""}" data-coll="Flat"><b>⚖️ ${esc(t("flat"))}</b><span>${esc(t("flatHint"))}</span>
          ${
            d.collateral.kind === "Flat"
              ? `<div class="flat"><input type="range" id="flat" min="0" max="${d.members.length - 1}" value="${d.collateral.rounds}"> <b>${d.collateral.rounds}</b> ${esc(t("flatRounds"))}</div>`
              : ""
          }</div>
        <p class="covers ${full ? "ok" : ""}">${esc(covers)}</p>
        ${full ? "" : `<p class="hint">${esc(t("breakHint"))}</p>`}
      </section>

      <section class="card summary">
        <div><span class="muted">${esc(t("potEach"))}</span><b>${fmtUsdc(contribution * BigInt(d.members.length))} USDC</b></div>
        <div><span class="muted">${esc(t("rounds"))}</span><b>${d.members.length}</b></div>
        <p class="hint">${esc(t("joinWindow"))}${d.collateral.kind === "Tiered" && d.order === "Draw" ? " " + esc(t("tieredHint")) : ""}</p>
        <button class="btn primary big" id="go" ${valid.length === d.members.length && d.name.trim() && contribution > 0n ? "" : "disabled"}>${esc(t("create"))}</button>
      </section>
    </main>${footer()}`);
    wireTop();
    bind();
  };

  const bind = () => {
    const keep = (id: string, f: (v: string) => void) => {
      const el = app.querySelector(`#${id}`) as HTMLInputElement | null;
      el?.addEventListener("input", () => f(el.value));
      el?.addEventListener("change", render);
    };
    keep("name", (v) => (d.name = v));
    keep("amount", (v) => (d.amount = v));
    keep("local", (v) => (d.localName = v.trim() || d.localName));
    app.querySelectorAll<HTMLInputElement>("input.mem").forEach((el) => {
      el.addEventListener("input", () => (d.members[Number(el.dataset.i)] = el.value.trim()));
      el.addEventListener("change", render);
    });
    app.querySelectorAll<HTMLElement>("[data-local]").forEach((b) =>
      b.addEventListener("click", () => ((d.localName = b.dataset.local!), render())),
    );
    app.querySelectorAll<HTMLElement>("[data-period]").forEach((b) =>
      b.addEventListener("click", () => ((d.period = Number(b.dataset.period)), render())),
    );
    app.querySelectorAll<HTMLElement>("[data-order]").forEach((b) =>
      b.addEventListener("click", () => ((d.order = b.dataset.order as Order), render())),
    );
    app.querySelectorAll<HTMLElement>("[data-coll]").forEach((b) =>
      b.addEventListener("click", (ev) => {
        if ((ev.target as HTMLElement).id === "flat") return;
        const kind = b.dataset.coll;
        if (kind === d.collateral.kind) return;
        d.collateral = kind === "Tiered" ? { kind: "Tiered" } : { kind: "Flat", rounds: Math.min(1, d.members.length - 1) };
        render();
      }),
    );
    const flat = app.querySelector("#flat") as HTMLInputElement | null;
    flat?.addEventListener("input", () => {
      d.collateral = { kind: "Flat", rounds: Number(flat.value) };
      render();
    });
    const swap = (i: number, j: number) => {
      [d.members[i], d.members[j]] = [d.members[j], d.members[i]];
      render();
    };
    app.querySelectorAll<HTMLElement>("[data-up]").forEach((b) => b.addEventListener("click", () => swap(Number(b.dataset.up), Number(b.dataset.up) - 1)));
    app.querySelectorAll<HTMLElement>("[data-down]").forEach((b) => b.addEventListener("click", () => swap(Number(b.dataset.down), Number(b.dataset.down) + 1)));
    app.querySelectorAll<HTMLElement>("[data-del]").forEach((b) =>
      b.addEventListener("click", () => {
        d.members.splice(Number(b.dataset.del), 1);
        if (d.collateral.kind === "Flat") d.collateral.rounds = Math.min(d.collateral.rounds, d.members.length - 1);
        render();
      }),
    );
    app.querySelector("#add")?.addEventListener("click", () => {
      d.members.push("");
      render();
    });
    app.querySelector("#go")?.addEventListener("click", (ev) => {
      const cfg: NewCircle = {
        name: d.name.trim(),
        localName: d.localName.trim(),
        contribution: parseUsdc(d.amount)!,
        period: d.period,
        joinWindow: 86400,
        members: d.members,
        order: d.order,
        collateral: d.collateral,
      };
      runTx(ev.currentTarget as HTMLButtonElement, () => gun.create(me!, cfg), async () => {
        const ids = await gun.circlesOf(me!);
        location.hash = `#/c/${ids[ids.length - 1]}`;
      });
    });
  };
  render();
}

// ------------------------------------------------------------------ circle

let timer: number | undefined;

async function viewCircle(id: number) {
  h(`${topbar()}<main class="wrap"><p class="muted">${esc(t("loading"))}</p></main>`);
  wireTop();
  let c: Circle;
  try {
    c = await gun.circle(id);
  } catch (e) {
    h(`${topbar()}<main class="wrap"><a href="#/" class="back">‹ ${esc(t("back"))}</a><p class="err">${esc(String((e as Error).message ?? e))}</p></main>`);
    wireTop();
    return;
  }
  const n = c.members.length;
  const meIdx = me ? c.cfg.members.indexOf(me) : -1;
  const mine = meIdx >= 0 ? c.members[meIdx] : null;
  const due = Number(c.due_at);
  const recipientIdx = c.status === "Active" ? c.turns[c.round] : -1;
  const recipient = recipientIdx >= 0 ? c.members[recipientIdx].addr : null;
  const allPaid = c.marks.every((m) => m !== MARK.UNPAID);

  const clock = () => {
    if (c.status === "Active") {
      const left = due - now();
      return left >= 0 ? t("dueIn", { t: duration(left) }) : t("overdue", { t: duration(-left) });
    }
    if (c.status === "Forming") {
      const left = Number(c.join_by) - now();
      return left >= 0 ? t("dueIn", { t: duration(left) }) : t("overdue", { t: duration(-left) });
    }
    return "";
  };

  const ring = ringSvg(c, {
    me,
    label,
    center: {
      big: `${potOf(c)}`,
      small: `USDC ${t("pot")}`,
      tiny: statusText(c),
    },
  });

  let action = "";
  if (!me) {
    action = `<button class="btn primary big" id="signin">${esc(t("haveAccount"))}</button>`;
  } else if (!mine) {
    action = `<p class="muted">${esc(t("notMember"))}</p>`;
  } else if (c.status === "Forming" && !mine.joined) {
    const need = await gun.collateralDue(id, me);
    action = `<button class="btn primary big" id="join">${esc(need > 0n ? t("join", { x: fmtUsdc(need) }) : t("joinFree"))}</button>`;
  } else if (c.status === "Active") {
    action =
      c.marks[meIdx] === MARK.UNPAID
        ? `<button class="btn primary big" id="pay">${esc(t("pay", { x: fmtUsdc(c.cfg.contribution) }))}</button>`
        : `<p class="paid">✅ ${esc(t("paid"))}</p>`;
  }
  if (c.status === "Active" && me && (allPaid || now() > due)) {
    action += `<button class="btn gold big" id="settle">${esc(t("settle"))}</button><p class="hint">${esc(t("settleHint"))}</p>`;
  }
  if (c.status === "Forming" && me && (me === c.organizer || now() > Number(c.join_by))) {
    action += `<button class="btn ghost small" id="cancel">${esc(t("cancel"))}</button>`;
  }

  const markIco = (m: number) => ["·", "✅", "⏰", "🛡️", "❌"][m] ?? "·";
  const order = c.turns.length === n ? c.turns : c.members.map((_, i) => i);

  h(`${topbar()}<main class="wrap">
    <a href="#/" class="back">‹ ${esc(t("back"))}</a>
    <div class="title"><h1 class="h1">${esc(c.cfg.name)}</h1><span class="pill">${esc(c.cfg.local_name)}</span></div>
    <p class="muted sub">${fmtUsdc(c.cfg.contribution)} USDC × ${n} · ${esc(c.cfg.order === "Draw" ? "🎲 " + t("orderDraw") : t("orderSet"))} ·
      ${esc(c.cfg.collateral.kind === "Tiered" ? "📶 " + t("tiered") : `⚖️ ${t("flat")} (${c.cfg.collateral.rounds})`)}</p>
    <section class="ring-wrap">${ring}<div class="clock" id="clock">${esc(clock())}</div></section>
    ${recipient ? `<p class="recip">${esc(t("recipient"))} ${avatar(recipient)} <b>${esc(label(recipient))}</b></p>` : ""}
    <section class="actions">${action}</section>
    ${
      c.status === "Forming"
        ? `<section class="card"><button class="btn ghost small" id="invite">🔗 ${esc(t("invite"))}</button><p class="hint">${esc(t("inviteHint"))}</p></section>`
        : ""
    }
    <section class="card">
      <h2>${esc(t("books"))}</h2>
      <table class="books"><thead><tr><th>${esc(t("turn"))}</th><th></th><th>${esc(t("paidIn"))}</th><th>${esc(t("received"))}</th><th>${esc(t("collateralLocked"))}</th></tr></thead>
      <tbody>${order
        .map((mi, turn) => {
          const m = c.members[mi];
          const flags = m.defaulted ? " ❌" : `${m.late ? ` ⏰${m.late}` : ""}${m.covered ? ` 🛡️${m.covered}` : ""}`;
          const joined = c.status === "Forming" ? ` <span class="muted">${esc(m.joined ? t("joined") : t("notJoined"))}</span>` : "";
          return `<tr class="${turn === c.round && c.status === "Active" ? "now" : ""}"><td>${turn + 1}</td>
            <td>${avatar(m.addr)} ${esc(label(m.addr))}${flags}${joined}</td>
            <td>${fmtUsdc(m.paid_in)}</td><td>${fmtUsdc(m.received)}</td><td>${fmtUsdc(m.collateral)}</td></tr>`;
        })
        .join("")}</tbody></table>
    </section>
    ${
      c.history.length
        ? `<section class="card"><h2>${esc(t("history"))}</h2><p class="hint">${esc(t("marksLegend"))}</p>
      <ol class="hist">${c.history
        .map(
          (r, i) => `<li><b>${i + 1}.</b> ${avatar(r.recipient)} ${esc(label(r.recipient))} · <b>${r.pot > 0n ? fmtUsdc(r.pot) + " USDC" : "—"}</b>${r.relocked > 0n ? ` <span class="muted">🔒 ${esc(t("relocked", { x: fmtUsdc(r.relocked) }))}</span>` : ""}
          <span class="marks">${r.marks.map(markIco).join(" ")}</span></li>`,
        )
        .join("")}</ol></section>`
        : ""
    }
  </main>${footer()}`);
  wireTop();

  const reload = () => viewCircle(id);
  $("#signin")?.addEventListener("click", async () => {
    sessionStorage.setItem("gun.after", location.hash);
    location.hash = "#/";
  });
  $("#join")?.addEventListener("click", (ev) => runTx(ev.currentTarget as HTMLButtonElement, () => gun.join(id, me!), reload));
  $("#pay")?.addEventListener("click", (ev) => runTx(ev.currentTarget as HTMLButtonElement, () => gun.pay(id, me!), reload));
  $("#settle")?.addEventListener("click", (ev) => runTx(ev.currentTarget as HTMLButtonElement, () => gun.settle(id), reload));
  $("#cancel")?.addEventListener("click", (ev) => runTx(ev.currentTarget as HTMLButtonElement, () => gun.cancel(id), reload));
  $("#invite")?.addEventListener("click", async () => {
    const url = `${location.origin}${location.pathname}#/c/${id}`;
    if (navigator.share) await navigator.share({ title: c.cfg.name, url }).catch(() => {});
    else {
      await navigator.clipboard.writeText(url);
      toast(t("copied"));
    }
  });
  window.clearInterval(timer);
  timer = window.setInterval(() => {
    const el = document.getElementById("clock");
    if (!el) return window.clearInterval(timer);
    el.textContent = clock();
  }, 1000);
}

// ------------------------------------------------------------------ router

function route() {
  document.documentElement.lang = getLang();
  if (!CONFIG.gunContract) {
    h(`${topbar()}<main class="wrap"><p class="err">${esc(t("noContract"))}</p></main>`);
    return;
  }
  const hash = location.hash.replace(/^#/, "") || "/";
  const m = hash.match(/^\/c\/(\d+)$/);
  if (m) return void viewCircle(Number(m[1]));
  if (!me) {
    if (hash !== "/") sessionStorage.setItem("gun.after", location.hash);
    return viewLanding();
  }
  if (hash === "/new") return viewCreate();
  return void viewHome();
}

window.addEventListener("hashchange", route);

(async () => {
  try {
    const r = await getKit().connectWallet();
    if (r) me = r.contractId;
  } catch {
    /* no stored session */
  }
  me = me ?? myAddress();
  route();
})();
