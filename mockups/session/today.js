// Visit journey mockup, screens 1–3 (helper 1): Today (Up next), Get ready: choose the focus, Get ready: know before you go.
// Uses only the kit (K.*) plus a small style scoped to .x-today. Fictional data. Not app code.
(() => {
const { K } = KIT, { P, IC, esc } = K;

// ---------- fictional data (from what the real Today and Get ready show) ----------
const RISKS = [
  { name: "Feeling alone", score: 7, lvl: ["no", "High"], plan: "Has a plan from 3 Nov" },
  { name: "Money", score: 5, lvl: ["not", "Medium"], plan: "No plan yet" },
];
const AGREED = [
  { what: "Look up one group near home", who: "Alex", by: "Fri 11 Dec", idea: "Alex's idea", st: ["todo", "Not heard yet"] },
  { what: "Bring a list of groups and bus times", who: "Sam", by: "Today", idea: "Sam's idea", st: ["not", "Due today"] },
];
const LATER = [
  { time: "13:30", name: "Jordan Example", where: "Flat 4, 22 Sample Road", focus: "Pay the gas bill on time", st: ["not", "Due today"] },
  { time: "15:00", name: "Riley Test", where: "Room 5, 10 Example Street", focus: "Keep the room safe and tidy", st: ["no", "Overdue 2 days"] },
];
const QS = ["How did looking up a group go since last week?", "What kind of group would you enjoy?", "What might make it hard to go, and what would help?"];
const QMORE = ["Would you like me to come the first time?", "Which day and time suit you best?"];
const FOCUS = [
  { t: P.focus, why: "Alex's own idea last week · Feeling alone 7/10", doing: "Look at 2 groups near Alex together and pick one to try this week.", icon: IC.person },
  { t: "Sort out the gas bill", why: "Money 5/10 · no plan yet · not worked on for 3 weeks", icon: IC.note },
  { t: "Another way: sleep better", why: "Last time's step (call the GP) didn't happen. Try a smaller way together.", icon: IC.clock },
];
const KINDS = ["Support session", "Review: plan and risks", "Accompanied appointment"];
const KIND_TIP = { "Review: plan and risks": "A review covers the whole plan: picking a focus is optional.", "Accompanied appointment": "Pick what the appointment is about, or type it under Something else." };

// ---------- small scoped style (kit has no row list, featured option, editable question list or band grid) ----------
document.head.insertAdjacentHTML("beforeend", `<style>
.x-today .li{display:flex;align-items:center;gap:12px;min-height:60px;padding:10px 0;border-top:1px solid var(--line)}
.x-today .li:first-child{border-top:0}
.x-today .li .grow,.x-today .opt .grow{flex:1;min-width:0}
.x-today .li .grow .pill{margin-top:4px}
.x-today .li b,.x-today .li .sub{display:block}.x-today .li .sub{color:var(--muted);font-size:15px}
.x-today .tm{font-weight:700;color:var(--strong);font-variant-numeric:tabular-nums;min-width:52px}
.x-today .kv{display:grid;gap:8px;margin:8px 0 0}.x-today .kv>div{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap}
.x-today .kv .k{font-weight:650;min-width:120px;color:var(--muted);font-size:15px}
.x-today .opt.feat{flex-direction:column;align-items:stretch;gap:6px;padding:16px 18px;min-height:0}
.x-today .opt.feat .ft{font-size:21px;font-weight:650;color:var(--strong);line-height:1.25}
.x-today .opt .rd{width:24px;height:24px;border-radius:50%;border:2px solid var(--line2);flex:none;display:grid;place-items:center}
.x-today .opt[aria-pressed=true] .rd{border-color:var(--brand);box-shadow:inset 0 0 0 5px var(--brand)}
.x-today .opt .ic{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--soft);flex:none}
.x-today .qs{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.x-today .qs li{display:flex;gap:10px;align-items:center}
.x-today .qs .n{width:28px;height:28px;border-radius:50%;background:var(--soft);display:grid;place-items:center;font-weight:700;font-size:14px;flex:none}
.x-today .qs textarea{field-sizing:content;resize:none;padding:12px;line-height:1.4;flex:1;min-width:0;min-height:48px;border:1.5px solid var(--line2);border-radius:var(--r-in);background:var(--raised);color:var(--ink);font:400 16px var(--font)}
.x-today .qs .iconbtn{min-width:44px}
.x-today .mat{display:flex;gap:12px;align-items:center;padding:12px;border:1.5px solid var(--line);border-radius:var(--r-in);background:var(--raised)}
.x-today .mat .art{width:56px;height:68px;border-radius:8px;background:var(--soft);display:grid;place-items:center;flex:none;color:var(--muted)}
.x-today .mat .art.v{background:var(--ai-soft);color:var(--ai-ink);width:68px;height:56px}
.x-today .btn.sm{min-height:44px;padding:0 14px;font-size:15px}
.x-today details>summary{list-style:none;gap:8px}.x-today details>summary::-webkit-details-marker{display:none}
.x-today details>summary::after{content:"";margin-left:auto;width:10px;height:10px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg) translate(-3px,-3px);flex:none}
.x-today details[open]>summary::after{transform:rotate(225deg)}
.x-today .card>details.fold{border-top:0;margin-top:-6px}.x-today .card>details.fold>summary{color:var(--strong);font-size:var(--h2)}
.x-today .n1{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--soft);color:var(--strong);font-size:14px;font-weight:700;flex:none}
.x-today .ringrow{display:flex;gap:16px;align-items:center}
.x-today .g2{display:grid;gap:var(--gap)}
.laptop .x-today .g2{grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);align-items:start}
.laptop .x-today .g3{grid-template-columns:repeat(3,minmax(0,1fr))}
.x-today .bigbtns{display:flex;flex-wrap:wrap;gap:8px}
.x-today .bigbtns .btn{flex:1 1 150px}
.dev[data-dir=C] .x-today .tint{background:var(--tint,var(--soft));border-radius:var(--r-card);padding:16px 18px}
.dev[data-dir=C] .x-today .opt .ic{background:var(--tint,var(--soft))}
</style>`);

// ---------- shared bits ----------
const band = (c, col) => (c.dir === "C" ? ` style="border-top:6px solid ${col}"` : "");
// Plain status pills: the kit's "– " mark on amber reads like a minus sign, and the words already say the status.
const pl = (x) => `<span class="pill ${x[0]}">${esc(x[1])}</span>`;
const riskRows = () => RISKS.map((k) => `<div class="li"><div class="grow"><b>${esc(k.name)}</b><span class="sub">Risk ${k.score} out of 10 · ${esc(k.plan)}</span></div>${pl(k.lvl)}</div>`).join("");
const agreedTbl = () => `<table class="tbl"><thead><tr><th>What</th><th>Who · by when</th><th>Now</th></tr></thead><tbody>${AGREED.map((a) => `<tr><td><b>${esc(a.what)}</b><div class="hint">${esc(a.idea)}</div></td><td>${esc(a.who)} · ${esc(a.by)}</td><td>${pl(a.st)}</td></tr>`).join("")}</tbody></table>`;
const agreedRows = () => AGREED.map((a) => `<div class="li"><div class="grow"><b>${esc(a.what)}</b><span class="sub">${esc(a.who)} · by ${esc(a.by)} · ${esc(a.idea)}</span>${pl(a.st)}</div></div>`).join("");
const laterRows = () => LATER.map((x) => `<button class="opt"><span class="tm">${x.time}</span><span class="grow">${esc(x.name)}<span class="sub">${esc(x.focus)}</span></span>${pl(x.st)}</button>`).join("");
const finishRow = () => `<button class="opt"><span class="grow">Sign your note for Casey Demo's visit<span class="sub">Mon 14 Dec · 21 hours left to sign. After 48 hours it needs a LATE ENTRY.</span></span>${pl(["not", "Not signed"])}</button>`;
const moreToday = (c) => `<details class="fold"${c.dir === "A" ? "" : ' style="border-top:0;margin-top:0"'}><summary>More for today</summary><div class="stack" style="padding-bottom:8px">
  <div class="li"><div class="grow"><b>Needs your attention</b><span class="sub">Urgent items for your tenants, safeguarding first</span></div>${pl(["done", "None"])}</div>
  <div class="li"><div class="grow"><b>Rest of the week</b><span class="sub">4 tenants not due today</span></div>${pl(["todo", "4"])}</div>
  <div class="li"><div class="grow"><b>Start a visit with someone else</b><span class="sub">Pick up a tenant from your team. Their key worker sees the note.</span></div></div>
  <div class="li"><div class="grow"><b>Weekly report</b></div></div></div></details>`;
const SHEETS = {
  missed: (c) => `<h2>Not today: record a missed visit</h2><p class="hint">It goes on ${P.first}'s timeline. Worried about ${P.first}? Call on-call: <b>${P.onCall}</b>. In danger now: <b>999</b>.</p>
    ${K.chips(c, "miss", ["Not in", "Alex cancelled", "Alex unwell", "I couldn't go", "Something else"], { label: "What happened?" })}
    ${K.ans(c, { id: "miss-why", who: "w", label: "Say a little more", note: "One line is enough", rows: 2 })}
    ${K.chips(c, "missnext", ["Tomorrow", "Thu 17 Dec", "Pick a day"], { label: "Try again" })}
    <div class="row" style="margin-top:12px"><button class="btn ghost" data-close>Cancel</button><button class="btn" style="flex:1" data-close>Save missed visit</button></div>`,
  call: (c) => `<h2>Record a call with ${P.first}</h2>${K.ans(c, { id: "call", who: "w", label: "What was said?", note: "Saved on this phone first if there's no signal", rows: 3 })}
    <div class="row" style="margin-top:12px"><button class="btn ghost" data-close>Cancel</button><button class="btn" style="flex:1" data-close>Save call</button></div>`,
  preview: () => `<h2>Groups near you</h2><p class="hint">Draft: check it. A one-page sheet in plain words. Show it on your phone or print it.</p>
    <table class="tbl" style="margin-top:10px"><thead><tr><th>Group</th><th>When</th><th>Where</th></tr></thead><tbody>
    <tr><td>Walking group</td><td>Wed 10:00</td><td>Example Park gate</td></tr><tr><td>Community café</td><td>Fri 11:00</td><td>Sample Hall</td></tr><tr><td>Board games night</td><td>Thu 18:30</td><td>Library</td></tr></tbody></table>
    <div class="row" style="margin-top:12px"><button class="btn ghost" data-close>Close</button><button class="btn" style="flex:1" data-close>${IC.share} Show Alex</button></div>`,
};
const quietToday = [{ label: "Record a call", attrs: 'data-sheet="call"' }, { label: "Not today", attrs: 'data-sheet="missed"' }];

// ---------- 1. Today ----------
const upNext = (c) => {
  const { dir } = c;
  const focus = dir === "B" ? `<mark class="hl">${esc(P.focus)}</mark>` : esc(P.focus);
  return `<section class="card"${band(c, "var(--s-ready)")} aria-labelledby="up-h">
    <div class="row" style="justify-content:space-between"><p class="eyebrow" id="up-h">Up next · ${P.time}</p>${pl(["not", "Due today"])}</div>
    <h1 class="h1" tabindex="-1">${esc(P.name)}</h1>
    <p class="hint" style="margin:2px 0 12px">${IC.map.replace('class="i"', 'class="i" style="width:16px;height:16px;vertical-align:-3px"')} ${esc(P.room)} · last seen Tue 8 Dec</p>
    <div class="say"><span class="k">Today's focus</span><p>${focus}</p></div>
    <p class="lbl">Agreed last week</p>${dir === "B" ? agreedTbl() : `<div>${agreedRows()}</div>`}
    <p class="lbl">Before you go</p><div class="row">${RISKS.map((k) => pl([k.lvl[0], `${k.name} · ${k.lvl[1]}${k.plan.startsWith("No") ? ", no plan yet" : ""}`])).join("")}</div>
    <div class="row" style="margin-top:10px"><button class="btn quiet" style="padding-left:0">Open ${P.first}'s page</button></div></section>`;
};
KIT.screen({ id: "today", order: 1, title: "Today: Up next", at: "today", ask: "Today: who you see and what's next",
  sugg: ["What should I bring for Alex?", "Remind me what we agreed", "Who is overdue?"],
  chatDemo: [["What do I need for Alex today?", "Bring the list of groups and bus times: you agreed that last week. Alex was going to look up one group: ask how it went."]],
  sheets: SHEETS,
  render(c) {
    const { dir, dev } = c, lap = dev === "laptop";
    const head = `${K.header(c, { title: "Today", sub: `${P.date} · ${P.me}` })}${K.progress(c)}`;
    const hint = `<p class="hint">Start visit opens Get ready. The 90-minute clock starts only when you start the visit there.</p>`;
    let body;
    if (dir === "A") {
      body = `<main class="main x-today"><div><p class="eyebrow">Tuesday 15 December</p><p class="h2" style="margin-top:2px">3 visits today · 1 note to sign</p></div>
        ${upNext(c)}${hint}
        <section><p class="lbl">Later today</p><div class="stack">${laterRows()}</div></section>
        <section><p class="lbl">Finish off</p>${finishRow()}</section>${moreToday(c)}</main>`;
    } else if (dir === "B") {
      const side = `<aside class="card stack"><p class="h2">Your day</p><div>${LATER.map((x) => `<div class="li"><span class="tm">${x.time}</span><div class="grow"><b>${esc(x.name)}</b><span class="sub">${esc(x.focus)}</span>${pl(x.st)}</div></div>`).join("")}</div>
        <p class="lbl" style="margin:4px 0 0">Finish off</p>${K.ticks(c, "fin", ["Sign Casey Demo's note: 21 hours left"])}<p class="hint">After 48 hours it needs a LATE ENTRY.</p>${moreToday(c)}</aside>`;
      body = `<main class="main x-today${lap ? " wide" : ""}"><p class="eyebrow">Good morning, ${P.me}. ${lap ? "Tuesday 15 December" : "Tue 15 Dec"}</p><div class="cols"><div class="stack">${upNext(c)}${hint}</div>${side}</div></main>`;
    } else {
      const day = `<div class="tint ringrow"><div class="ring big" style="--p:0;--c:var(--s-ready)"><span>0/3</span></div><div><p class="h2">Visits today</p><div class="row" style="margin-top:6px">${pl(["not", "2 due today"])}${pl(["no", "1 overdue"])}${pl(["info", "1 to sign"])}</div></div></div>`;
      const right = `<div class="stack">${LATER.map((x) => `<section class="card"${band(c, x.st[0] === "no" ? "var(--red)" : "var(--s-next)")}><div class="row" style="justify-content:space-between"><b class="tm">${x.time}</b>${pl(x.st)}</div><b style="display:block;margin-top:4px">${esc(x.name)}</b><span class="hint">${esc(x.focus)}</span></section>`).join("")}
        <section class="card"${band(c, "var(--s-write)")}><div class="row" style="justify-content:space-between"><b>Finish off</b>${pl(["not", "Not signed"])}</div><span class="hint">Casey Demo's note · 21 hours left to sign, then LATE ENTRY</span></section>${moreToday(c)}</div>`;
      body = `<main class="main x-today${lap ? " wide" : ""}">${day}<div class="g2"><div class="stack">${upNext(c)}${hint}</div>${right}</div></main>`;
    }
    return `${head}<div class="scroll">${body}</div>${K.actions(c, { label: "Start visit", go: "ready-focus", quiet: quietToday })}`;
  } });

// ---------- 2. Get ready: choose the focus ----------
const focusOpts = (c) => {
  const v = c.st.sel.focus, f = FOCUS[0];
  const feat = `<button class="opt feat" data-pick="focus|0" aria-pressed="${v === "0"}"><span class="row" style="justify-content:space-between">${K.pill("done", "Best fit")}<span class="rd" aria-hidden="true"></span></span>
    <span class="ft">${esc(f.t)}</span><span class="sub">${esc(f.why)}</span><span style="font-weight:500">What you'll do: ${esc(f.doing)}</span></button>`;
  const others = FOCUS.slice(1).map((o, i) => `<button class="opt" data-pick="focus|${i + 1}" aria-pressed="${v === String(i + 1)}"><span class="ic" aria-hidden="true">${o.icon}</span><span class="grow">${esc(o.t)}<span class="sub">${esc(o.why)}</span></span><span class="rd" aria-hidden="true"></span></button>`).join("");
  const elseOn = v === "else";
  const other = `<div class="bigbtns"><button class="btn ghost" data-pick="focus|else" aria-pressed="${elseOn}">${IC.pen} Something else</button><button class="btn ghost" data-chat="small">${IC.chat} Talk it through</button><button class="btn ghost" data-sheet="missed">${IC.clock} Not today</button></div>
    ${elseOn ? K.ans(c, { id: "fo-other", who: "t", label: `What would ${P.first} like to work on?`, ph: "e.g. Finding a cheap gym", note: `In ${P.first}'s words`, rows: 1, input: true }) : ""}`;
  return { feat, others, other };
};
const whoKind = (c) => `${K.chips(c, "by", [`${P.first} chose`, `${P.first} didn't mind, so I chose`], { label: "Who chose?" })}
  <details class="fold"><summary>Kind of visit: ${esc(c.st.sel.kind || "Support session")}</summary>${K.chips(c, "kind", KINDS)}${KIND_TIP[c.st.sel.kind] ? `<p class="hint">${KIND_TIP[c.st.sel.kind]}</p>` : ""}</details>`;
const mustNote = `<div class="now">${IC.warn}<span>Whatever ${P.first} picks, a quick check-in on <b>Money (5/10)</b> stays in: not worked on for 3 weeks.</span></div>`;
const askLine = `<div class="say"><span class="k">Ask ${P.first}</span><p>“Which of these would you like to focus on today?”</p></div>`;
KIT.screen({ id: "ready-focus", order: 2, title: "Get ready: choose the focus", at: "ready", ask: "Get ready: choosing today's focus with Alex",
  sugg: ["Alex can't choose", "Say this more simply", "Translate the question"],
  chatDemo: [["Alex isn't sure what to pick", "Ask what feels most important this week. If Alex still can't choose, pick one and tap “Alex didn't mind, so I chose”."]],
  init(st) { st.sel.focus = "0"; st.sel.by = `${P.first} chose`; st.sel.kind = "Support session"; },
  sheets: SHEETS,
  render(c) {
    const { dir, dev } = c, lap = dev === "laptop", o = focusOpts(c);
    const head = `${K.header(c, { sub: `Get ready · visit at ${P.time}` })}${K.progress(c)}`;
    const title = `<div><p class="eyebrow">Get ready · step 1 of 2</p><h1 class="h1" tabindex="-1">Choose today's focus</h1><p class="hint">Suggested from ${P.first}'s plan and last week. Check it with ${P.first} when you arrive.</p></div>`;
    let body;
    if (dir === "A") {
      const step = (n, t, inner) => `<section><p class="row" style="font-weight:650;margin:0 0 8px"><span class="n1">${n}</span>${t}</p>${inner}</section>`;
      body = `<main class="main x-today">${title}${step(1, `Ask ${P.first}`, askLine)}${step(2, "Pick one together", `<div class="stack">${o.feat}${o.others}${o.other}</div>`)}${step(3, "Say who chose", whoKind(c))}${mustNote}</main>`;
    } else if (dir === "B") {
      const why = `<p class="h2">What we agreed last week</p>${agreedTbl()}<p class="hint">Ask how each one went when you check in.</p>`;
      const side = lap ? `<aside class="card stack">${why}</aside>` : `<section class="card"><details class="fold"><summary>What we agreed last week</summary>${agreedTbl()}</details></section>`;
      body = `<main class="main x-today${lap ? " wide" : ""}">${title}<div class="cols"><div class="stack"><section class="card stack">${askLine}${o.feat}${o.others}${o.other}</section><section class="card">${whoKind(c)}</section>${mustNote}</div>${side}</div></main>`;
    } else {
      const feat = `<section class="card tint"${band(c, "var(--s-focus)")}><div class="ringrow" style="margin-bottom:10px"><div class="ring" style="--p:70;--c:var(--red)"><span>7</span></div><div><b>Feeling alone · 7 out of 10</b><div class="row" style="margin-top:4px">${pl(["no", "High"])}${pl(["done", "Has a plan"])}</div></div></div>${o.feat}</section>`;
      body = `<main class="main x-today${lap ? " wide" : ""}">${title}${askLine}<div class="g2">${feat}<div class="stack">${o.others}${o.other}</div></div>
        <div class="g2"><section class="card"${band(c, "var(--s-ready)")}>${whoKind(c)}</section>${mustNote}</div></main>`;
    }
    return `${head}<div class="scroll">${body}</div>${K.actions(c, { label: "Use this focus", go: "ready-go", quiet: [{ label: "Back to Today", attrs: 'data-go="today"' }] })}`;
  } });

// ---------- 3. Get ready: know before you go, questions, material, Start the visit ----------
const ready3 = [["Focus chosen", true], ["Questions ready", true], ["Material ready", true]];
const sec = {
  know: () => `${riskRows()}<div class="li"><div class="grow"><b>Safeguarding</b><span class="sub">Nothing open</span></div>${pl(["done", "None open"])}</div>
    <p class="lbl">Check before you go</p><ul style="margin:0;padding-left:20px"><li>No risk plan for Money (5/10) <span class="hint">· 2 Oct</span></li><li>Quarter 1 review due Mon 4 Jan</li></ul>
    <div class="now" style="margin-top:10px;background:var(--red-soft);color:var(--red-ink)">${IC.phone}<span>In danger: <b>999</b>. Worried? On-call <b>${P.onCall}</b>.</span></div>
    <button class="btn quiet" style="padding-left:0">See all 4 risks</button>`,
  last: (c) => `<div class="kv"><div><span class="k">We did</span><span>Talked about feeling alone in the evenings</span></div><div><span class="k">What came of it</span><span>Alex wants to try a group ${pl(["not", "talk only"])}</span></div>
    <div><span class="k">Seemed</span><span>Quiet at first, then chatty</span></div></div><blockquote class="tq" style="margin:10px 0">“I'd like to meet people, but not a big crowd.”</blockquote>
    <p class="lbl">Agreed steps</p>${c.dir === "B" ? agreedTbl() : agreedRows()}<p class="hint">Last visit Tue 8 Dec, Sam. Ask how each step went in Check in.</p>`,
  about: () => `<div class="kv"><div><span class="k">Call them</span><span>Alex</span></div><div><span class="k">Language</span><span>English is a second language. Short questions, speak slowly.</span></div>
    <div><span class="k">Likes</span><span>Mornings, the kitchen table, tea first</span></div><div><span class="k">Don't ask about</span><span>Family (Alex asked not to, 24 Nov)</span></div></div>`,
  qs: () => `<p class="hint" style="margin:0 0 8px">From today's guide. Change any of them. You ask them one at a time in the visit.</p>
    <ol class="qs">${QS.map((q, i) => `<li><span class="n" aria-hidden="true">${i + 1}</span><textarea rows="1" aria-label="Question ${i + 1}">${esc(q)}</textarea><button class="iconbtn" aria-label="Remove question ${i + 1}">${IC.close}</button></li>`).join("")}</ol>
    <div class="row" style="margin-top:8px"><button class="btn ghost sm">+ Add a question</button><button class="btn quiet">Answer now (optional)</button></div>
    <p class="lbl">Only if there's time</p><div class="row">${QMORE.map((q) => `<span class="pill todo" style="white-space:normal">${esc(q)}</span>`).join("")}</div>`,
  mat: (c) => `<div class="stack"><div class="mat"><span class="art" aria-hidden="true">${IC.sheet}</span><div class="grow"><b>Groups near you</b><div class="hint">A sheet for today's focus · Draft: check it</div>
      <div class="row" style="margin-top:6px"><button class="btn ghost sm" data-sheet="preview">${IC.eye} Preview</button><button class="btn ghost sm">${IC.share} Show ${P.first}</button></div></div></div>
    <div class="mat"><span class="art v" aria-hidden="true">${IC.play}</span><div class="grow"><b>Watch and try: joining a group</b><div class="hint">1 min clip, then try it together</div>
      <div class="row" style="margin-top:6px"><button class="btn ghost sm">${IC.play} Play</button></div></div></div>
    <div class="row"><input aria-label="Handout also in another language" placeholder="Also in… e.g. Portuguese" style="flex:1;min-width:0;min-height:48px;border:1.5px solid var(--line2);border-radius:var(--r-in);padding:0 12px;font:16px var(--font);background:var(--raised);color:var(--ink)"><button class="btn ghost sm">Make handout</button></div></div>
    <p class="lbl">Proof to collect today</p><p style="margin:0">${IC.cam.replace('class="i"', 'class="i" style="width:18px;height:18px;vertical-align:-3px"')} A photo of the group's timetable</p>
    <p class="lbl">What to bring</p>${K.ticks(c, "bring", ["List of groups and bus times", "Phone charged"])}`,
  more: () => `<p class="lbl" style="margin-top:4px">Today's steps (from the guide)</p><ol style="margin:0;padding-left:22px"><li>Check in: how was the week</li><li>Look at 2 groups together</li><li>Pick one and plan how to get there</li><li>Agree who does what, and by when</li></ol>
    <p class="lbl">No signal where you're going?</p><p style="margin:0">The visit works with no signal: it's saved on this phone. <button class="btn quiet" style="padding:0">Print a paper sheet</button></p>`,
};
const SECS = [["know", "Know before you go in", "var(--red)", true], ["last", "Last time and what we agreed", "var(--s-next)", false], ["about", `About ${P.first}`, "var(--s-felt)", false],
  ["qs", "Questions to ask", "var(--s-focus)", true], ["mat", "Made for today", "var(--s-checkin)", false], ["more", "Guide steps and no signal", "var(--s-ready)", false]];
const clockNote = `<div class="now">${IC.clock}<span><b>Start the visit starts the 90-minute clock:</b> about 55 min with ${P.first}, then 35 min to write up and sign. Sign within 48 hours or it needs a LATE ENTRY.</span></div>`;
const draftNote = `<p class="hint">Draft: check it. Made by itself on Tue 8 Dec from the signed note. Change anything before you use it.</p>`;
const focusLine = (c) => `<div class="say"><span class="k">Today's focus · ${esc(c.st.sel.by || `${P.first} chose`)} · ${esc(c.st.sel.kind || "Support session")}</span><p>${esc(P.focus)}</p></div>`;
KIT.screen({ id: "ready-go", order: 3, title: "Get ready: know before you go", at: "ready", ask: "Get ready: know before you go, questions and material",
  sugg: ["What should I watch for?", "Make the questions simpler", "Translate the sheet"],
  chatDemo: [["What should I watch for with Alex?", "Feeling alone is high (7/10) and has a plan from 3 Nov. Ask gently about the evenings. Alex asked not to talk about family. If anything worries you, use Worried? once the visit starts, or call on-call."]],
  init(st) { st.sel.by ||= `${P.first} chose`; st.sel.kind ||= "Support session"; st.tick.bring = [true, false]; st.tick.ready3 = [true, true, true]; },
  sheets: SHEETS,
  render(c) {
    const { dir, dev } = c, lap = dev === "laptop";
    const head = `${K.header(c, { sub: `Get ready · visit at ${P.time}` })}${K.progress(c)}`;
    const title = `<div><p class="eyebrow">Get ready · step 2 of 2</p><h1 class="h1" tabindex="-1">Know before you go</h1></div>`;
    const change = `<button class="btn quiet" data-go="ready-focus" style="padding-left:0;justify-self:start">Change the focus</button>`;
    let body;
    if (dir === "A") {
      const strip = `<p class="row" style="margin:0;color:var(--muted);font-size:15px">${ready3.map(([t]) => `<span>${IC.check.replace('class="i"', 'class="i" style="width:18px;height:18px;color:var(--done-ink)"')} ${t}</span>`).join("")}</p>`;
      const folds = SECS.map(([k, t, , open], i) => `<details class="fold"${open ? " open" : ""}><summary><span class="n1">${i + 1}</span>${esc(t)}</summary><div style="padding-bottom:12px">${sec[k](c)}</div></details>`).join("");
      body = `<main class="main x-today">${title}${strip}${focusLine(c)}${change}<div>${folds}</div>${clockNote}${draftNote}</main>`;
    } else if (dir === "B") {
      const card = (k, t, open) => `<section class="card"><details class="fold"${open ? " open" : ""}><summary>${esc(t)}</summary>${sec[k](c)}</details></section>`;
      const check = `<p class="h2">Before you go</p>${K.ticks(c, "ready3", ready3.map(([t]) => t))}<p class="hint">3 of 3 ready. You can start now.</p>`;
      const side = `<aside class="stack"><section class="card stack">${check}</section>${card("know", "Know before you go in", true)}${card("about", `About ${P.first}`, lap)}</aside>`;
      body = `<main class="main x-today${lap ? " wide" : ""}">${title}<div class="cols"><div class="stack"><section class="card stack">${focusLine(c)}${change}</section>
        ${card("qs", "Questions to ask", true)}${card("last", "Last time and what we agreed", lap)}${card("mat", "Made for today", false)}${card("more", "Guide steps and no signal", false)}${clockNote}${draftNote}</div>${side}</div></main>`;
    } else {
      const top = `<div class="tint ringrow"><div class="ring big" style="--p:100;--c:var(--s-done)"><span>3/3</span></div><div><p class="h2">Ready to start</p><div class="row" style="margin-top:6px">${ready3.map(([t]) => K.pill("done", t)).join("")}</div></div></div>`;
      const card = ([k, t, col, open]) => `<section class="card"${band(c, col)}><details class="fold"${open ? " open" : ""}><summary>${esc(t)}</summary>${sec[k](c)}</details></section>`;
      const cols = lap ? `<div class="g2"><div class="stack">${[SECS[0], SECS[1], SECS[2]].map(card).join("")}</div><div class="stack">${[SECS[3], SECS[4], SECS[5]].map(card).join("")}</div></div>` : SECS.map(card).join("");
      body = `<main class="main x-today${lap ? " wide" : ""}">${title}<div class="g2">${top}<div class="stack">${focusLine(c)}${change}</div></div>${cols}${clockNote}${draftNote}</main>`;
    }
    return `${head}<div class="scroll">${body}</div>${K.actions(c, { label: "Start the visit", go: "checkin", quiet: [{ label: "Back", attrs: 'data-go="ready-focus"' }] })}`;
  } });
})();
