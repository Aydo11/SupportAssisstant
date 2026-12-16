// Visit journey mockup, screens 10–13 (helper 3): finish + recap, check the note, read back and sign, done + next week.
// Fictional data. Not app code. Uses only KIT.screen and the K.* helpers, plus a small .x-after style block.
(() => {
const { K } = KIT, { P, IC, esc } = K;
document.head.insertAdjacentHTML("beforeend", `<style>
.x-after .x-sec{display:grid;gap:10px;align-content:start}
.dev[data-dir=A] .x-after .x-sec+.x-sec{border-top:1px solid var(--line);padding-top:22px}
.dev[data-dir=A] .x-after .x-sec{padding-bottom:4px}
.dev[data-dir=C] .x-after .card.band{border-top:6px solid var(--band,var(--s-write))}
.x-after .x-h{font-size:var(--label);font-weight:700;color:var(--muted);margin:0;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.dev[data-dir=C] .x-after .x-h{color:var(--strong)}
.x-after .x-p{margin:0}
.x-after .h2{margin:0}
.x-after .x-row{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.x-after .x-list{list-style:none;margin:0;padding:0;display:grid}
.x-after .x-list li{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 0;border-top:1px solid var(--line);flex-wrap:wrap}
.x-after .x-list li:first-child{border-top:0}
.x-after .x-list li>span:first-child{flex:1;min-width:0}
.x-after .x-list li{flex-wrap:nowrap}
.x-after .x-list li .pill{white-space:normal;text-align:right}
.x-after .x-gap{display:flex;width:100%;text-align:left;gap:10px;align-items:center;min-height:52px;border:1.5px dashed var(--amber-ink);background:var(--amber-soft);color:var(--amber-ink);border-radius:var(--r-in);padding:10px 14px;font:650 16px var(--font);cursor:pointer}
.x-after .x-gap.inline{display:inline-flex;width:auto;min-height:44px;padding:4px 12px;font-size:15px}
.x-after .x-draft{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:2px 10px;font-size:13px;font-weight:700;background:var(--ai-soft);color:var(--ai-ink);white-space:nowrap}
.x-after .x-draft svg{width:15px;height:15px}
.x-after .x-ok{min-height:44px;border-radius:var(--r-btn);border:1.5px solid var(--line2);background:var(--raised);color:var(--ink);font:650 15px var(--font);padding:0 14px;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.x-after .x-ok svg{width:18px;height:18px}
.x-after .x-line{display:grid;gap:6px}
.x-after .x-line.todo{background:var(--ai-soft);border-radius:var(--r-in);padding:10px 12px;margin:0 -4px}
.x-after .x-bigmic .mic{width:100%;justify-content:center;min-height:64px;font-size:19px}
.x-after .x-bigmic .mic svg{width:26px;height:26px}
.x-after .x-block{display:flex;gap:10px;align-items:flex-start;border-radius:var(--r-in);padding:12px 14px;background:var(--amber-soft);color:var(--amber-ink);font-weight:600}
.x-after .x-block.ok{background:var(--done-soft);color:var(--done-ink)}
.x-after .x-chk{list-style:none;margin:0;padding:0;display:grid;gap:2px}
.x-after .x-chk li{display:flex;gap:10px;align-items:flex-start;padding:8px 0;font-size:16px}
.x-after .x-chk .m{width:24px;height:24px;flex:none;border-radius:6px;border:2px solid var(--line2);display:grid;place-items:center;font-size:13px;font-weight:800;color:#fff;margin-top:1px}
.dev[data-dir=B] .x-after .x-chk .m,.dev[data-dir=C] .x-after .x-chk .m{border-radius:50%}
.x-after .x-chk .ok .m{background:var(--brand);border-color:var(--brand)}
.x-after .x-chk .ok .t{color:var(--muted)}
.dev[data-dir=B] .x-after .x-chk .ok .t{text-decoration:line-through;text-decoration-color:var(--line2)}
.x-after .x-chk .t{flex:1;min-width:0}
.x-after .x-chk .t small{display:block;color:var(--muted);font-size:14px}
.x-after .x-sig{height:120px;border:2px dashed var(--line2);border-radius:var(--r-in);background:var(--raised);display:grid;place-items:center;color:var(--muted);position:relative}
.x-after .x-sig svg{width:220px;height:70px;color:var(--strong)}
.x-after .x-sig span{position:absolute;left:12px;bottom:6px;font-size:13px}
.x-after .x-big{font-size:var(--h1);font-weight:var(--h1w);color:var(--strong);line-height:1.1}
.x-after .x-side{display:grid;gap:var(--gap)}
.laptop .x-after .x-side{position:sticky;top:0}
.x-after .x-ringrow{display:flex;gap:14px;align-items:center}
.x-after .tbl td .pill{white-space:normal}
.x-after .x-fin{width:56px;height:56px;border-radius:50%;display:grid;place-items:center;background:var(--done-soft);color:var(--done-ink)}
.x-after .x-fin svg{width:30px;height:30px}
.x-after .x-rb li{display:grid;gap:2px}
.x-after .x-rb b{font-size:14px;color:var(--muted)}
.x-after .x-next{display:grid;gap:8px}
.dev[data-dir=B] .x-after .x-nextcard{background:#f5f9ff}
.dev[data-dir=B][data-theme=dark] .x-after .x-nextcard{background:var(--card)}
</style>`);

// ---------- shared bits ----------
// A section: A = plain block with a hairline between; B = white card; C = card with a coloured top band.
const sec = (c, inner, { band = "", cls = "" } = {}) => c.dir === "A" ? `<section class="x-sec ${cls}">${inner}</section>`
  : `<section class="card x-sec ${c.dir === "C" ? "band" : ""} ${cls}" ${band ? `style="--band:var(${band})"` : ""}>${inner}</section>`;
const draft = `<span class="x-draft">${IC.spark}Draft: check it</span>`;
const quote = (t) => `<blockquote class="tq">“${esc(t)}”<span class="who t">${P.first}'s words</span></blockquote>`;
const due = "Thu 17 Dec, 10:00";
const RECAP = `Met ${P.first} in their room at 10. We looked at three local groups on the tablet and watched the video about the Thursday drop-in. ${P.first} said "I'd like to try the Thursday one first." We didn't choose one for sure: ${P.first} wants to visit one first. ${P.first} will go on Thursday. I'll ring the drop-in to check the times.`;
const QUOTE = "I'd like to try the Thursday one first.";
const ring = (c, n, of, w) => `<div class="ring big" style="--p:${Math.round((n / of) * 100)};--c:var(--s-${n === of ? "done" : "write"})" role="img" aria-label="${n} of ${of} ${w}"><span>${n}/${of}</span></div>`;
const chk = (items) => `<ul class="x-chk">${items.map((x) => `<li class="${x.ok ? "ok" : ""}"><span class="m" aria-hidden="true">${x.ok ? "✓" : ""}</span><span class="t">${esc(x.t)}${x.sub ? `<small>${esc(x.sub)}</small>` : ""}</span>${x.ok ? `<span class="sr">done</span>` : K.pill(x.soft ? "todo" : "not", x.need ?? "Needed")}</li>`).join("")}</ul>`;

// ---------- 10. Finish and recap ----------
KIT.screen({ id: "finish", order: 10, title: "Finish and recap", at: "recap", mins: 57,
  ask: "Finish: tell me about the visit",
  sugg: ["What should my recap say?", "How do I word the reason?", "Translate this"],
  chatDemo: [["What should my recap say?", `Say it like you'd tell your manager: what you did, what ${P.first} did, what changed and what was agreed. Put ${P.first}'s exact words in quotes. I'll sort it into the note; you check it.`]],
  init(st) { st.sel.why = "Not today"; },
  render(c) {
    const { dir, dev } = c, lap = dev === "laptop";
    const rows = [["Check in", "done", "Done"], ["Look at local groups together", "done", "Done"], ["Watch the drop-in video", "done", "Done"],
      ["Choose one to try (today's focus)", "not", "Not today"], ["Agree what's next", "done", "2 steps"], ["Safeguarding check", "done", "No worries"], ["How it felt", "done", "4 · Good"]];
    const how = dir === "B"
      ? `<table class="tbl"><thead><tr><th>Part</th><th>How it went</th></tr></thead><tbody>${rows.map(([t, k, w]) => `<tr><td>${esc(t)}</td><td>${K.pill(k, w)}</td></tr>`).join("")}</tbody></table>`
      : `<ul class="x-list">${rows.map(([t, k, w]) => `<li><span>${esc(t)}</span>${K.pill(k, w)}</li>`).join("")}</ul>`;
    const head = `<div class="x-row" style="justify-content:flex-start">${dir === "C" ? ring(c, 6, 7, "parts done") : `<span class="x-fin">${IC.check}</span>`}<div><p class="eyebrow">Visit done. Well done, ${P.me}.</p><h1 class="h1" tabindex="-1">Now tell me how it went</h1></div></div>
      <p class="x-p muted">10:00 to 10:57 · 57 minutes · In person · ${K.pill("done", "Saved on this phone")}</p>`;
    const notDone = sec(c, `<p class="x-h">Not done today ${K.pill("not", "Reason needed")}</p>
      <p class="x-p"><b>Choose one to try</b>: this was today's focus, so it needs a reason.</p>
      ${K.chips(c, "why", ["Not today", "They said no"])}
      ${K.ans(c, { id: "whyfocus", who: "w", ph: "Why not? One line is enough", note: "Goes in What got in the way", input: true })}`, { band: "--s-next" });
    const tell = sec(c, `<h2 class="h2">Tell me about the visit</h2>
      <p class="x-p muted">In your own words: what you did, what ${P.first} did, what changed, what was agreed. I'll draft the note from it. You check it.</p>
      <div class="x-bigmic">${K.mic(c, "tell")}</div>
      <label class="lbl" for="tell" style="margin-top:4px">What you said<span class="who w">Your account</span></label>
      <div class="ans w"><textarea id="tell" rows="${lap ? 4 : 6}">${esc(RECAP)}</textarea>${c.st.mic === "tell" ? `<div class="prov">…listening</div>` : ""}<div class="bar"><small>Works with no signal: kept on this phone. Put exact words in quotes.</small></div></div>`, { band: "--s-write" });
    const caught = sec(c, `<p class="x-h">What you captured in the visit</p>${quote(QUOTE)}
      <p class="x-p">${IC.note} <span style="vertical-align:5px">1 note · no photos</span></p>`, { band: "--s-checkin" });
    const rule = `<p class="hint">Not a note yet. Sign it by <b>${due}</b>. After 48 hours only a LATE ENTRY is allowed.</p>`;
    const howSec = sec(c, `<p class="x-h">How the visit went</p>${how}`, { band: "--s-felt" });
    const body = dir === "A" || !lap
      ? `<main class="main x-after">${head}${tell}${notDone}${dir === "A" ? `<details class="fold"><summary>How the visit went, and what you captured</summary><div class="stack">${how}${quote(QUOTE)}</div></details>` : `${howSec}${caught}`}${rule}</main>`
      : `<main class="main wide x-after">${head}<div class="cols"><div class="stack" style="gap:var(--gap)">${notDone}${tell}${rule}</div><div class="x-side">${howSec}${caught}</div></div></main>`;
    return `${K.header(c, { worry: true })}${K.progress(c)}<div class="scroll">${body}</div>
      ${K.actions(c, { label: "Write my note", go: "check", quiet: [{ label: "Back to the visit", attrs: 'data-go="felt"' }, { label: "Write it up later", attrs: 'data-go="today"' }] })}`;
  } });

// ---------- 11. Check the note ----------
const GAPS = { g1: { q: `What did ${P.first} do themselves?`, a: `${P.first} found the Thursday group on the tablet and read the times out.` }, g2: { q: "Ring the drop-in: by when?", a: "Wed 16 Dec" } };
const checksOf = (x) => [
  { t: "Told about the visit", ok: true }, { t: `${P.first}'s words, exactly, in quotes`, ok: true },
  { t: "Today's focus: outcome or reason", ok: true, sub: "Not today: wants to visit one first" }, { t: "Safeguarding question answered", ok: true },
  { t: `Gap: what ${P.first} did themselves`, ok: x.g1 }, { t: "Gap: next step by when", ok: x.g2 },
  { t: "Drafted lines checked", ok: x.d.every(Boolean), need: `${x.d.filter((v) => !v).length} to check` },
  { t: "No must-fix items", ok: true }, { t: "Photo proof, or No proof today", ok: true, sub: "No proof today: talk only" },
  { t: "Within 48 hours", ok: true, sub: `Sign by ${due}` }];
KIT.screen({ id: "check", order: 11, title: "Check the note", at: "sign", mins: 66,
  ask: "Check the note: the gaps",
  sugg: ["Help me word this gap", "Where did this line come from?", "Say this more simply"],
  chatDemo: [[`Help me word the gap: what ${P.first} did themselves`, `From your recap: "${P.first} found the Thursday group on the tablet." I can only use what you said. Use it, change it, or say more.`]],
  init(st) { st.x = { g1: false, g2: false, d: [true, true, false], open: "" }; st.sel.safe = "No worries today"; },
  on(b, c) {
    const v = b.dataset.x, x = c.st.x; if (!v) return false;
    if (v === "next") { const g = ["g1", "g2"].find((k) => !x[k]); if (g) x.open = g; else x.d = x.d.map(() => true); return true; }
    if (v.startsWith("open:")) x.open = v.slice(5); else if (v.startsWith("save:")) { x[v.slice(5)] = true; x.open = ""; } else if (v.startsWith("ok:")) x.d[+v.slice(3)] = true;
    return true;
  },
  render(c) {
    const { dir, dev, st } = c, x = st.x, lap = dev === "laptop", items = checksOf(x), n = items.filter((i) => i.ok).length, left = items.length - n;
    const gapsLeft = ["g1", "g2"].filter((k) => !x[k]).length, dLeft = x.d.filter((v) => !v).length;
    const gap = (k, inline) => x[k] ? `<b>${esc(GAPS[k].a)}</b> ${K.pill("done", "You filled this")}`
      : x.open === k ? `<div class="stack">${K.ans(c, { id: k, who: "w", label: GAPS[k].q, value: GAPS[k].a, rows: 2, input: inline, note: "Type or Say it" })}<div class="row"><button class="btn" data-x="save:${k}">Save</button><button class="btn quiet" data-chat="small">Help me word this</button></div></div>`
      : `<button class="x-gap${inline ? " inline" : ""}" data-x="open:${k}">${IC.pen}<span>Needed: ${esc(GAPS[k].q)} Tap to fill</span></button>`;
    const line = (i, text) => `<div class="x-line${x.d[i] ? "" : " todo"}"><p class="x-p">${text}</p><div class="row">${x.d[i] ? K.pill("done", "You checked it") : `${draft}<button class="x-ok" data-x="ok:${i}">${IC.check}Looks right</button>`}</div></div>`;
    const byWhen = x.g2 ? `<b>${GAPS.g2.a}</b>` : x.open === "g2" ? "" : `<button class="x-gap inline" data-x="open:g2">${IC.pen}Needed</button>`;
    const S = (title, inner, band) => sec(c, `<p class="x-h">${esc(title)}</p>${inner}`, { band });
    const note = [
      S("About the visit", `<p class="x-p">Tue 15 Dec, 10:00 to 10:57 (57 min), in person, in ${P.first}'s room. ${P.first} and ${P.me} were there. Worked on: feeling alone (isolation).</p><p class="hint">From the visit clock and the support plan.</p>`, "--s-checkin"),
      S("What we did together", line(0, `We looked at three local groups on the tablet. We watched the short video about the Thursday drop-in together.`), "--s-focus"),
      S(`What ${P.first} did themselves`, gap("g1"), "--s-focus"),
      S("What came out of it", line(1, `${P.first} chose the Thursday drop-in to try first. The focus step "Choose one to try" was not finished: ${P.first} wants to visit one first.`), "--s-focus"),
      S(`How ${P.first} felt it went`, `<p class="x-p">${K.pill("done", "4 · Good")} picked by ${P.first}</p>${quote(QUOTE)}`, "--s-felt"),
      S("What's going well", line(2, `${P.first} has been out for a walk most days this week.`), "--s-checkin"),
      S("Safeguarding", `<p class="x-p"><b>Any worries about ${P.first}'s safety, or anyone else's?</b></p>${K.chips(c, "safe", ["No worries today", "Yes, I'm worried"])}
        ${st.sel.safe === "Yes, I'm worried" ? `<div class="x-block">${IC.warn}<span>Tell your manager now: <button class="btn worry" data-sheet="worry">Worried?</button></span></div>` : ""}<p class="hint">This question must be answered before you can sign.</p>`, "--red"),
      S("Next steps", lap ? `<table class="tbl"><thead><tr><th>What</th><th>Who</th><th>By when</th><th>Whose idea</th></tr></thead><tbody>
        <tr><td>Go to the Thursday drop-in</td><td>${P.first}</td><td>Thu 17 Dec</td><td>${P.first}'s idea</td></tr>
        <tr><td>Ring the drop-in to check the times</td><td>${P.me}</td><td>${byWhen}</td><td>Agreed together</td></tr></tbody></table>
        ${x.open === "g2" ? gap("g2", true) : ""}`
        : `<ul class="x-list"><li style="display:grid;gap:2px"><b>Go to the Thursday drop-in</b><span class="muted">${P.first} · by Thu 17 Dec · ${P.first}'s idea</span></li>
        <li style="display:grid;gap:6px"><b>Ring the drop-in to check the times</b><span class="muted">${P.me} · Agreed together</span>${x.open === "g2" ? gap("g2", true) : `<span>By when: ${byWhen}</span>`}</li></ul>`, "--s-next"),
    ].join("");
    const block = left ? `<div class="x-block" role="status">${IC.warn}<span>${[gapsLeft && `${gapsLeft} gap${gapsLeft > 1 ? "s" : ""} to fill`, dLeft && `${dLeft} drafted line to check`].filter(Boolean).join(" and ")} before you can sign.</span></div>`
      : `<div class="x-block ok" role="status">${IC.check}<span>Everything is checked. Read it back to ${P.first}, then sign.</span></div>`;
    const top = `<p class="eyebrow">Drafted from what you said. Nothing added.</p><h1 class="h1" tabindex="-1">Check the note</h1>
      <p class="x-p muted">Fill the gaps, check each line marked ${draft}. Tap any line to see where it came from.</p>`;
    const side = dir === "C" ? `<div class="card band" style="--band:var(--s-write)"><div class="x-ringrow">${ring(c, n, items.length, "checks done")}<div><b>${n} of ${items.length} checks done</b><p class="hint">${left ? `${left} left before you can sign` : "Ready to read back"}</p></div></div>${chk(items)}</div>`
      : dir === "B" ? `<div class="card"><p class="x-h">Before you sign · ${n} of ${items.length}</p>${chk(items)}</div>`
      : `<section class="x-sec"><p class="x-h">Before you sign · ${n} of ${items.length} done</p>${chk(items)}</section>`;
    const phoneSide = dir === "A" ? `<details class="fold"><summary>Before you sign: ${n} of ${items.length} done</summary>${chk(items)}</details>`
      : dir === "C" ? `<div class="card band" style="--band:var(--s-write)"><div class="x-ringrow">${ring(c, n, items.length, "checks done")}<b>${n} of ${items.length} checks done</b></div><details class="fold"><summary>See the ${items.length} checks</summary>${chk(items)}</details></div>`
      : `<details class="card fold" style="margin:0;border-top:0"><summary>Before you sign: ${n} of ${items.length} checks done</summary>${chk(items)}</details>`;
    const body = lap ? `<main class="main wide x-after">${top}<div class="cols"><div class="stack" style="gap:var(--gap)">${note}</div><div class="x-side">${block}${side}</div></div></main>`
      : `<main class="main x-after">${top}${block}${phoneSide}${note}</main>`;
    return `${K.header(c, { worry: true })}${K.progress(c)}<div class="scroll">${body}</div>
      ${left ? K.actions(c, { label: gapsLeft ? `Fill the next gap (${left} left)` : `Check the last line`, attrs: 'data-x="next"' }) : K.actions(c, { label: "Read it back and sign", go: "sign" })}`;
  } });

// ---------- 12. Read back and sign ----------
KIT.screen({ id: "sign", order: 12, title: "Read back and sign", at: "sign", mins: 80,
  ask: `Read back to ${P.first} and sign`,
  sugg: [`Say this more simply for ${P.first}`, "Translate the read back", `What if ${P.first} won't sign?`],
  chatDemo: [[`What if ${P.first} won't sign?`, `That's OK. Tap "${P.first} did not sign" and write why, in one line. You can still sign the note yourself.`]],
  init(st) { st.sel.rb = "That's right"; st.tick.decl = []; st.x = {}; },
  on(b, c) {
    if (b.dataset.x !== "sign") return false;
    if (c.st.tick.decl?.[0]) { c.st.id = "done"; c.st.mic = ""; } else c.st.x.warn = true;
    return true;
  },
  render(c) {
    const { dir, dev, st } = c, lap = dev === "laptop", ok = !!st.tick.decl?.[0];
    const rb = [["What we did", "Looked at three local groups and watched the Thursday drop-in video."], ["What you did yourself", `Found the Thursday group and read the times out.`],
      ["What we agreed", `You go to the Thursday drop-in by Thu 17 Dec. ${P.me} rings to check the times by Wed 16 Dec.`], ["How you said it felt", "Good (4 of 5)."]];
    const back = sec(c, `<div class="x-row"><h2 class="h2">Read it back to ${P.first}</h2><button class="btn ghost" style="min-height:44px">${IC.share}Show ${P.first}</button></div>
      <p class="x-p muted">Read it out, or turn the screen round. Then ask: "Is that right?"</p>
      <ul class="x-list x-rb">${rb.map(([k, v]) => `<li><b>${esc(k)}</b><span>${esc(v)}</span></li>`).join("")}</ul>
      ${K.chips(c, "rb", ["That's right", "Change this…"], { label: `${P.first}'s answer` })}
      ${st.sel.rb === "Change this…" ? K.ans(c, { id: "rbchange", who: "t", label: `What does ${P.first} want changed? In their words`, note: "Change the note before you sign" }) : ""}`, { band: "--s-checkin" });
    const sig = sec(c, `<h2 class="h2">${P.first}'s signature</h2><div class="x-sig" aria-label="Signature box, signed"><svg viewBox="0 0 220 70" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M8 48c14-30 24-36 26-20s-6 26 4 18 16-30 22-24-4 26 6 22 14-18 22-14 2 14 12 10 18-12 30-10 30 4 52-2"/></svg><span>Signed by ${P.name}</span></div>
      <div class="row"><button class="btn ghost" style="min-height:44px">Clear</button></div>
      <details class="fold"><summary>${P.first} did not sign</summary>${K.ans(c, { id: "nosig", who: "w", ph: "Why not? e.g. Did not want to sign today", input: true })}</details>`, { band: "--s-felt" });
    const crm = `<details class="fold"><summary>Short summary for the records system</summary><p class="x-p">Cut from the same note, so it has the same facts. Check it too.</p></details>`;
    const decl = sec(c, `<p class="x-h">You sign</p>${K.ticks(c, "decl", ["I have read this note and the summary. They are accurate and only say what happened."])}
      ${st.x.warn && !ok ? `<div class="x-block" role="alert">${IC.warn}<span>Tick the box above to sign.</span></div>` : ""}
      <p class="hint">AI-assisted: drafted only from what you gave. You checked it and you sign it. Signing now is on time (by ${due}).</p>${crm}`, { band: "--s-done" });
    const sItems = [{ t: "10 checks on the note", ok: true }, { t: `Read back to ${P.first}`, ok: st.sel.rb === "That's right", need: "Asked to change" }, { t: `${P.first} signed, or why not`, ok: true }, { t: "You tick it's accurate", ok }];
    const sn = sItems.filter((i) => i.ok).length;
    const side = dir === "C" ? `<div class="card band" style="--band:var(--s-done)"><div class="x-ringrow">${ring(c, sn, 4, "sign checks done")}<b>${sn} of 4 to sign</b></div>${chk(sItems)}</div>`
      : dir === "B" ? `<div class="card"><p class="x-h">To sign · ${sn} of 4</p>${chk(sItems)}</div>` : `<section class="x-sec"><p class="x-h">To sign · ${sn} of 4 done</p>${chk(sItems)}</section>`;
    const top = `<p class="eyebrow">All checks done</p><h1 class="h1" tabindex="-1">Read it back, then sign</h1>`;
    const body = lap ? `<main class="main wide x-after">${top}<div class="cols"><div class="stack" style="gap:var(--gap)">${back}${sig}</div><div class="x-side">${side}${decl}</div></div></main>`
      : `<main class="main x-after">${top}${back}${sig}${decl}</main>`;
    return `${K.header(c, { worry: true })}${K.progress(c)}<div class="scroll">${body}</div>
      ${K.actions(c, { label: "Sign the note", attrs: 'data-x="sign"', quiet: [{ label: "Back to the note", attrs: 'data-go="check"' }] })}`;
  } });

// ---------- 13. Done and next week ----------
KIT.screen({ id: "done", order: 13, title: "Done and next week", at: "done",
  ask: "Done: what happens next",
  sugg: ["What does my manager see?", "How do I correct a signed note?", "What's in next week's Get ready?"],
  chatDemo: [["How do I correct a signed note?", "The signed note is never changed. Open it and add a LATE ENTRY: it's dated today, with your name and the reason."]],
  render(c) {
    const { dir, dev } = c, lap = dev === "laptop";
    const head = `<div class="x-row" style="justify-content:flex-start">${dir === "C" ? `<div class="ring big" style="--p:100;--c:var(--s-done)" role="img" aria-label="Signed"><span>✓</span></div>` : `<span class="x-fin">${IC.check}</span>`}
      <div><p class="eyebrow">Signed at 11:24 · on time · 84 min in all</p><h1 class="h1" tabindex="-1">Signed. Well done, ${P.me}.</h1></div></div>`;
    const rows = [["Your manager", "Sees the note today", "info"], [`${P.me}: ring the drop-in`, "Task made · by Wed 16 Dec", "todo"], [`${P.first}: go to the Thursday drop-in`, "Asked about next week", "todo"], ["Read back", `${P.first} agreed`, "done"]];
    const next = sec(c, `<p class="x-h">What happens next</p>${dir === "B"
      ? `<table class="tbl"><thead><tr><th>Who or what</th><th>What happens</th></tr></thead><tbody>${rows.map(([a, b, k]) => `<tr><td>${esc(a)}</td><td>${K.pill(k, b)}</td></tr>`).join("")}</tbody></table>`
      : `<ul class="x-list">${rows.map(([a, b, k]) => `<li><span>${esc(a)}</span>${K.pill(k, b)}</li>`).join("")}</ul>`}
      <p class="hint">Need to change something? The signed note is never changed: add a LATE ENTRY.</p>`, { band: "--s-done" });
    const prep = sec(c, `<div class="x-row"><p class="x-h">Next week's Get ready</p>${K.pill("done", "Next visit ready")}</div>
      <p class="x-p"><b>Tue 22 Dec, 10:00</b> · ${P.room}</p>
      <ul class="x-list"><li><span>Focus: ${esc(P.focus)}</span>${K.pill("info", "Carry on")}</li><li><span>Ask: did the Thursday drop-in go?</span>${K.pill("todo", "Question")}</li><li><span>${P.me}: ring the drop-in</span>${K.pill("todo", "Carried forward")}</li></ul>
      <p class="hint">Preparation draft, made from today's signed note. Change anything before you use it.</p>`, { band: "--s-ready", cls: "x-nextcard" });
    const body = lap && dir !== "A" ? `<main class="main wide x-after">${head}<div class="cols">${next}<div class="x-side">${prep}</div></div></main>` : `<main class="main x-after">${head}${next}${prep}</main>`;
    return `${K.header(c)}${K.progress(c)}<div class="scroll">${body}</div>
      ${K.actions(c, { label: "Next week's Get ready", go: "ready-focus", quiet: [{ label: "Back to Today", attrs: 'data-go="today"' }] })}`;
  } });
})();
