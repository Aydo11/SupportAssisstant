// Visit journey redesign mockup: the shared kit (data, components, progress, floating chat, frames, page).
// Stage files (today.js, live.js, after.js) only call KIT.screen({...}) and the K.* helpers. Fictional data. Not app code.
// URL: ?d=A|B|C &s=<screen id> &dev=both|phone|laptop &theme=light|dark &view=frames|strip &chat=small|big &sheet=<name> &mic=<id> &solo=1
(() => {
const q = new URLSearchParams(location.search);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const I = (d) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  back: I('<path d="M15 18l-6-6 6-6"/>'), more: I('<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'),
  warn: I('<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/>'), mic: I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  spark: I('<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  chat: I('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
  grid: I('<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>'),
  quote: I('<path d="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6"/>'), cam: I('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  note: I('<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>'), list: I('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>'),
  person: I('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6"/>'), book: I('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>'),
  play: I('<path d="M7 4l13 8-13 8z"/>'), sheet: I('<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h6M9 16h6"/>'), eye: I('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  next: I('<path d="M5 12h14M13 6l6 6-6 6"/>'), close: I('<path d="M6 6l12 12M18 6L6 18"/>'), chev: I('<path d="M6 9l6 6 6-6"/>'), cmd: I('<path d="M4 17l6-6-6-6M12 19h8"/>'),
  send: I('<path d="M4 12l16-8-6 16-2-7z"/>'), expand: I('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'), shrink: I('<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>'),
  check: I('<path d="M5 12l5 5L20 7"/>'), clock: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), phone: I('<path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
  map: I('<path d="M9 4l6 2 6-2v16l-6 2-6-2-6 2V6z"/><path d="M9 4v16M15 6v16"/>'), pen: I('<path d="M4 20l4-1 11-11-3-3L5 16z"/>'), home: I('<path d="M3 11l9-7 9 7v9H3z"/>'), share: I('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
};
// Fictional people and plan. Worker Sam visits Alex Sample at 10:00 on Tue 15 Dec.
const P = { first: "Alex", name: "Alex Sample", me: "Sam", focus: "Join a local group once a week", room: "Room 2, 10 Example Street", date: "Tue 15 Dec", time: "10:00", onCall: "0121 000 0000" };
// The journey. Minutes are counted from Start visit: the visit is about 55 min, the write-up about 35: 90 in all.
const PARTS = [
  { k: "checkin", t: "Check in", step: "visit", mins: 10 }, { k: "focus", t: "Today's focus", step: "visit", mins: 30 },
  { k: "next", t: "Agree next", step: "visit", mins: 10 }, { k: "felt", t: "How it felt", step: "visit", mins: 5 },
  { k: "recap", t: "Recap", step: "write", mins: 10 }, { k: "sign", t: "Check and sign", step: "write", mins: 25 },
];
const STEPS = [{ k: "ready", t: "Get ready" }, { k: "visit", t: "Visit" }, { k: "write", t: "Write-up" }, { k: "done", t: "Done" }];
const stepOf = (at) => (at === "today" || at === "ready" ? "ready" : at === "done" ? "done" : PARTS.find((p) => p.k === at)?.step ?? "ready");
const SCREENS = [];

// ---------- components (K) ----------
const K = {
  P, IC, esc, PARTS, STEPS,
  header(c, { title = P.name, sub = P.focus, back = "Back", worry = false, extra = "" } = {}) {
    return `<header class="hd"><button class="iconbtn" aria-label="${esc(back)}">${IC.back}</button><div class="t"><b>${esc(title)}</b><span>${esc(sub)}</span></div>${extra}
      ${worry ? `<button class="btn worry" data-sheet="worry">${IC.warn}<span>Worried?</span></button>` : ""}
      <button class="iconbtn" data-sheet="tools" aria-label="More tools">${IC.more}</button></header>`;
  },
  // The one progress indicator, drawn per direction. Uses the screen's `at` and `mins`.
  progress(c) {
    const { dir, dev, s } = c, at = s.at, m = s.mins, step = stepOf(at), phone = dev === "phone";
    const pi = PARTS.findIndex((p) => p.k === at), before = step === "ready", done = step === "done";
    const status = before ? `Visit at ${P.time} · about 90 min with the write-up` : done ? "Signed · 84 min in all" : `${m} min in${s.late ? ` · ${s.late}` : " · On time"}`;
    const left = before ? (at === "today" ? P.date : "Not started") : done ? "" : `${Math.max(0, 90 - m)} min left of 90`;
    if (dir === "A") {
      let start = 0;
      const segs = PARTS.map((p, n) => { const f = before ? 0 : done ? 1 : Math.max(0, Math.min(1, (m - start) / p.mins)); start += p.mins;
        return `<div class="seg${n === pi ? " here" : ""}" style="flex:${p.mins}"><i style="width:${Math.round(f * 100)}%"></i></div>`; }).join("");
      const names = PARTS.map((p, n) => `<span class="${n === pi ? "here" : (done || (pi >= 0 && n < pi)) ? "ok" : ""}" style="flex:${p.mins}">${esc(p.t)}</span>`).join("");
      const here = before ? STEPS[0].t : done ? "Done" : PARTS[pi]?.t;
      return `<div class="prog" role="group" aria-label="Progress: ${esc(here)}. ${esc(status)}"><div class="top"><span><b>${esc(here)}</b> · ${esc(status)}</span><span>${esc(left)}</span></div>
        <div class="pa" aria-hidden="true">${segs}${!before && !done ? `<span class="pin" style="left:${Math.min(100, (m / 90) * 100)}%"></span>` : ""}</div>${phone ? "" : `<div class="pa-names" aria-hidden="true">${names}</div>`}</div>`;
    }
    if (dir === "B") {
      const si = STEPS.findIndex((x) => x.k === step);
      const st = STEPS.map((x, n) => `${n ? `<span class="ln${n <= si ? " ok" : ""}"></span>` : ""}<span class="st${n < si ? " ok" : n === si ? " here" : ""}"><span class="c">${n < si ? "✓" : n + 1}</span>${phone && n !== si ? "" : esc(x.t)}</span>`).join("");
      const mine = PARTS.filter((p) => p.step === step);
      const sub = mine.length ? `<div class="pb-sub">${mine.map((p) => { const k = PARTS.indexOf(p); return `<span class="pill ${k < pi ? "done" : k === pi ? "info" : "todo"}">${k < pi ? "✓ " : ""}${esc(p.t)}${k === pi ? " · now" : ""}</span>`; }).join("")}</div>` : "";
      return `<div class="prog" role="group" aria-label="Progress: ${esc(STEPS[si].t)}. ${esc(status)}"><div class="pb">${st}</div>${sub}${before || done ? "" : `<div class="top" style="margin:8px 0 0"><span>${esc(status)}</span><span>${esc(left)}</span></div>`}</div>`;
    }
    // C: a time ring + coloured stage dots (visit parts, then write-up)
    const dots = [...PARTS.slice(0, 4), { k: "write", t: "Write-up" }].map((p, n) => { const ok = done || (step === "write" ? n < 4 : pi >= 0 && n < pi), here = p.k === at || (p.k === "write" && step === "write");
      return `<span class="dot${ok ? " ok" : ""}${here ? " here" : ""}" style="--c:var(--s-${p.k})"><i></i>${ok ? "✓ " : ""}${phone && !here ? "" : esc(p.t)}</span>`; }).join("");
    return `<div class="prog stage-tint" role="group" aria-label="Progress. ${esc(status)}"><div class="pc"><div class="ring" style="--p:${before ? 0 : done ? 100 : Math.round((m / 90) * 100)};--c:var(--s-${step === "write" ? "write" : at === "today" || at === "ready" ? "ready" : done ? "done" : at})"><span>${before ? "90" : done ? "✓" : m}${before || done ? "" : "′"}</span></div>
      <div style="flex:1;min-width:0"><div class="top" style="margin:0 0 6px"><span><b>${esc(before ? "Before the visit" : done ? "All done" : status)}</b></span><span>${esc(before ? status.replace(/^Visit at [^·]+· /, "") : left)}</span></div><div class="dots">${dots}</div></div></div></div>`;
  },
  // Bottom bar: ONE main action. quiet: [{ label, attrs }] (Didn't happen?, Back…). The floating chat sits above this bar.
  actions(c, { label, go = "", attrs = "", quiet = [] }) {
    return `<div class="act">${quiet.map((x) => `<button class="btn quiet" ${x.attrs ?? ""}>${esc(x.label)}</button>`).join("")}<button class="btn" ${go ? `data-go="${go}"` : ""} ${attrs}>${esc(label)} ${IC.next}</button></div>`;
  },
  mic: (c, id) => { const on = c.st.mic === id; return `<button type="button" class="mic${on ? " on" : ""}" data-mic="${id}" aria-pressed="${on}">${on ? `<span class="dot"></span><span>Stop · 0:04</span>` : `${IC.mic}<span>Say it</span>`}</button>`; },
  // who: "t" (the tenant's own words, green edge) or "w" (the worker's view, blue edge). Voice is built in.
  ans(c, { id, who = "t", label, value = "", ph = "", note = "", rows = 2, input = false, heard = "" }) {
    const field = input ? `<input id="${id}" value="${esc(value)}" placeholder="${esc(ph)}">` : `<textarea id="${id}" rows="${rows}" placeholder="${esc(ph)}">${esc(value)}</textarea>`;
    return `${label ? `<label class="lbl" for="${id}">${esc(label)}<span class="who ${who}">${who === "t" ? `${P.first}'s words` : "Your view"}</span></label>` : ""}
      <div class="ans ${who}">${field}${c.st.mic === id ? `<div class="prov">${esc(heard || "…listening")}</div>` : ""}<div class="bar"><small>${esc(note)}</small>${K.mic(c, id)}</div></div>`;
  },
  chips(c, group, list, { multi = false, label = "" } = {}) {
    const v = c.st.sel[group], on = (x) => (multi ? (v ?? []).includes(x) : v === x);
    return `${label ? `<div class="lbl" id="${group}-l">${label}</div>` : ""}<div class="chips" role="group" ${label ? `aria-labelledby="${group}-l"` : `aria-label="${esc(group)}"`}>${list.map((x) => `<button class="chip" data-${multi ? "multi" : "pick"}="${group}|${esc(x)}" aria-pressed="${on(x)}">${esc(x)}</button>`).join("")}</div>`;
  },
  ticks(c, key, list) {
    const t = c.st.tick[key] ?? [];
    return `<ul class="ticks">${list.map((x, n) => `<li><button data-tick="${key}|${n}" aria-pressed="${!!t[n]}"><span class="box" aria-hidden="true">${t[n] ? "✓" : ""}</span><span class="txt">${esc(x)}</span></button></li>`).join("")}</ul>`;
  },
  faces(c) {
    const F = [["😞", "Really bad"], ["🙁", "Not great"], ["😐", "OK"], ["🙂", "Good"], ["😀", "Really good"]];
    return `<div class="faces" role="group" aria-label="How today felt, 1 to 5">${F.map(([f, w], n) => `<button class="face" data-pick="felt|${n}" aria-pressed="${c.st.sel.felt === String(n)}"><span aria-hidden="true">${f}</span><span>${n + 1} · ${w}</span></button>`).join("")}</div>`;
  },
  pill: (kind, text) => `<span class="pill ${kind}">${{ done: "✓ ", not: "– ", no: "✕ ", todo: "", info: "" }[kind] ?? ""}${esc(text)}</span>`,
  sheetHtml: (title, body) => `<h2>${esc(title)}</h2>${body}`,
};

// Sheets every screen can open. A screen adds its own with `sheets: { name: (c) => html }`.
const SHEETS = {
  worry: (c) => `<h2 style="color:var(--red-ink)">Safeguarding concern: ${P.first}</h2>
    <div class="say" style="background:var(--red-soft);color:var(--red-ink)">If someone is in danger now, call <b>999</b>. Then tell your manager or on-call: <b>${P.onCall}</b>.</div>
    ${K.ans(c, { id: "sg", who: "w", label: "What is the concern? Say what you saw or heard.", rows: 3, note: "Goes to your manager straight away. It can't be deleted." })}
    <div class="row" style="margin-top:12px"><button class="btn ghost" data-close>Cancel</button><button class="btn danger" style="flex:1" data-close>Send to my manager</button></div>`,
  didnt: (c) => `<h2>Didn't happen?</h2><p class="hint">Say what happened instead. Today's focus and the safeguarding check need a reason.</p>
    ${K.chips(c, "didnt", ["Not today", "They said no"])}<div style="height:10px"></div>${K.ans(c, { id: "why", who: "w", value: "Alex wants to visit one first", note: "One line is enough", rows: 2 })}
    <div class="row" style="margin-top:12px"><button class="btn ghost" data-close>Cancel</button><button class="btn" style="flex:1" data-close>Save</button></div>`,
  tools: () => `<h2>Tools</h2><p class="hint">Anything you add here is saved with this step, on this phone first if there's no signal.</p><div class="tools" style="margin-top:12px">
    ${[[IC.quote, "Their words"], [IC.cam, "Photo proof"], [IC.note, "Note"], [IC.sheet, "Material"], [IC.play, "Watch and try"], [IC.person, `About ${P.first}`], [IC.book, "Guide"], [IC.list, "All tasks"], [IC.cmd, "Voice command"]].map(([i, w]) => `<button class="tool">${i}<span>${w}</span></button>`).join("")}</div>`,
};
const chatHtml = (c) => {
  const mode = c.st.chat, s = c.s, phone = c.dev === "phone";
  return `<aside class="chat ${phone ? "sheet" : mode}" aria-label="Assistant"><div class="c-hd">${IC.spark}<b>Ask for help</b>
    ${phone ? "" : `<button class="iconbtn" data-chat="${mode === "big" ? "small" : "big"}" aria-label="${mode === "big" ? "Make smaller" : "Make bigger, beside the page"}">${mode === "big" ? IC.shrink : IC.expand}</button>`}
    <button class="iconbtn" data-chat="close" aria-label="Close">${IC.close}</button></div>
    <div class="c-body"><div class="ctx">Looking at: ${esc(s.ask ?? s.title)}. It helps you; it never writes ${P.first}'s answers.</div>
    ${(s.chatDemo ?? [[`What should I say first?`, `Try a simple, friendly start: “How have you been since last week?” Then listen. You don't need to write yet.`]]).map(([me, ai]) => `<div class="bub me">${esc(me)}</div><div class="bub ai">${esc(ai)}<small>From the guide. Check it fits ${P.first}.</small></div>`).join("")}
    <div class="sugg">${(s.sugg ?? ["Say this more simply", "What if they say no?", "Translate the question"]).map((x) => `<button>${esc(x)}</button>`).join("")}</div></div>
    <div class="c-in"><input aria-label="Ask for help" placeholder="Ask about this step"><button class="mic">${IC.mic}<span>Say it</span></button></div></aside>`;
};

// ---------- frames ----------
function frame(host, dir, dev, id, theme) {
  const st = { id, chat: q.get("chat") ?? "", sheet: q.get("sheet") ?? "", mic: q.get("mic") ?? "", sel: {}, tick: {}, x: {} };
  const init = (s) => s.init?.(st);
  init(SCREENS.find((x) => x.id === id));
  const el = document.createElement("div"); el.className = `dev ${dev}`; el.dataset.dir = dir; el.dataset.theme = theme; el.id = `f-${dir}-${dev}`;
  const ctx = () => { const s = SCREENS.find((x) => x.id === st.id) ?? SCREENS[0]; return { dir, dev, st, s, K, go: (to) => { st.id = to; } }; };
  const draw = () => {
    const c = ctx(), s = c.s; el.dataset.tint = s.tint ?? (s.at === "recap" || s.at === "sign" ? "write" : s.at);
    const big = c.st.chat === "big" && dev === "laptop";
    const sh = c.st.sheet && (s.sheets?.[c.st.sheet] ?? SHEETS[c.st.sheet]);
    el.innerHTML = `<div class="page">${s.render(c)}${c.st.chat && !big ? chatHtml(c) : ""}${!c.st.chat && s.chat !== false ? `<button class="fab" data-chat="${dev === "phone" ? "small" : "small"}" aria-label="Ask for help">${IC.chat}<span>Ask</span></button>` : ""}</div>${big ? chatHtml(c) : ""}
      ${sh ? `<div class="sheet-wrap" data-close-bg><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(c.st.sheet)}"><div class="grab"></div>${sh(c)}</div></div>` : ""}`;
    const bar = el.querySelector(".page > .act"); el.querySelector(".page").style.setProperty("--barH", `${bar ? bar.offsetHeight : 0}px`);
  };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button,[data-close-bg],a"); if (!b) return;
    if (b.matches("[data-close-bg]") && e.target !== b) return;
    const c = ctx(), d = b.dataset;
    if (c.s.on?.(b, c)) {}
    else if (d.go) { st.id = d.go; st.sheet = ""; st.mic = ""; init(ctx().s); el.querySelector(".scroll")?.scrollTo?.(0, 0); }
    else if (d.chat) st.chat = d.chat === "close" ? "" : d.chat;
    else if (d.sheet) st.sheet = d.sheet;
    else if (b.matches("[data-close],[data-close-bg]")) st.sheet = "";
    else if (d.mic) st.mic = st.mic === d.mic ? "" : d.mic;
    else if (d.pick) { const [g, v] = d.pick.split("|"); st.sel[g] = st.sel[g] === v ? "" : v; }
    else if (d.multi) { const [g, v] = d.multi.split("|"), a = st.sel[g] ?? []; st.sel[g] = a.includes(v) ? a.filter((x) => x !== v) : [...a, v]; }
    else if (d.tick) { const [k, n] = d.tick.split("|"), t = (st.tick[k] ??= []); t[+n] = !t[+n]; }
    else return;
    e.preventDefault(); draw(); if (d.go) el.querySelector(".h1")?.focus({ preventScroll: true });
  });
  host.append(el); draw();
}

// ---------- page ----------
const DIRS = { A: "Calm and focused", B: "Warm and friendly", C: "Colourful with progress" };
function page() {
  SCREENS.sort((a, b) => a.order - b.order);
  const D = q.get("d") || "A", DEV = q.get("dev") || "both", S = q.get("s") || SCREENS[0]?.id, TH = q.get("theme") === "dark" ? "dark" : "light", VIEW = q.get("view") || "frames";
  if (q.get("solo")) document.documentElement.classList.add("solo");
  const top = document.querySelector(".mk-top");
  const btn = (k, v, w, cur) => `<button data-k="${k}" data-v="${v}" aria-pressed="${cur === v}">${esc(w)}</button>`;
  top.innerHTML = `<b>Visit journey</b>${Object.entries(DIRS).map(([k, w]) => btn("d", k, `${k} · ${w}`, D)).join("")}<span class="sep"></span>
    ${btn("view", "frames", "One screen", VIEW)}${btn("view", "strip", "Whole journey (phone)", VIEW)}<span class="sep"></span>${btn("dev", "both", "Phone + laptop", DEV)}${btn("dev", "phone", "Phone", DEV)}${btn("dev", "laptop", "Laptop", DEV)}<span class="sep"></span>${btn("theme", "light", "Light", TH)}${btn("theme", "dark", "Dark", TH)}
    <div style="flex-basis:100%;height:0"></div>${SCREENS.map((s) => btn("s", s.id, `${s.order}. ${s.title}`, S)).join("")}`;
  top.onclick = (e) => { const b = e.target.closest("[data-k]"); if (!b) return; q.set(b.dataset.k, b.dataset.v); location.search = q.toString(); };
  const nm = document.querySelector("#dir-name"); if (nm) nm.textContent = `Direction ${D}: ${DIRS[D]}`;
  const row = document.querySelector(".mk-frames .mk-row");
  if (VIEW === "strip") { document.documentElement.classList.add("strip");
    SCREENS.forEach((s) => { const w = document.createElement("div"); w.innerHTML = `<p class="mk-cap">${s.order}. ${esc(s.title)}</p>`; row.append(w); frame(w, D, "phone", s.id, TH); }); return; }
  ["phone", "laptop"].filter((x) => DEV === "both" || DEV === x).forEach((dev) => { const w = document.createElement("div"); w.innerHTML = `<p class="mk-cap">${dev === "phone" ? "Phone (375–430px)" : "Laptop (1280px)"} · tap anything: the big button moves you on</p>`; row.append(w); frame(w, D, dev, S, TH); });
}
// screen: { id, order, title, at ("today"|"ready"|"checkin"|"focus"|"next"|"felt"|"recap"|"sign"|"done"), mins, late, tint, ask, sugg, chatDemo, chat:false, init(st), on(btn, c), sheets, render(c) }
window.KIT = { screen: (s) => SCREENS.push(s), K, page, SCREENS };
addEventListener("DOMContentLoaded", page);
})();
