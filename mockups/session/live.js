// Visit journey mockup, screens 4–8: the visit itself (check in, today's focus, agree next, safeguarding, how it felt).
// Helper 2. Uses only KIT.screen and K.* plus a small .x-live style block. Fictional data. Not app code.
(() => {
const { K } = KIT, { P, IC, esc } = K;

document.head.insertAdjacentHTML("beforeend", `<style>
.x-live .x-head .lede{margin:6px 0 0;color:var(--muted)}
.x-live .x-sec{display:grid;grid-template-columns:30px minmax(0,1fr);gap:14px;padding:20px 0 4px;border-top:1px solid var(--line)}
.x-live .x-num{width:28px;height:28px;border-radius:50%;border:1.5px solid var(--line2);display:grid;place-items:center;font-size:14px;font-weight:700;color:var(--muted)}
.x-live .x-sec.ok .x-num{background:var(--done-soft);border-color:var(--done-soft);color:var(--done-ink)}
.x-live .x-sec .h2,.x-live .card .h2{margin-bottom:8px}
.x-live .x-ch{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px}
.x-live .x-ch .h2{margin:0}
.x-live .x-q{padding:10px 0;border-top:1px solid var(--line)}.x-live .x-ch+.x-q{border-top:0;padding-top:0}
.x-live .x-q p{margin:0 0 8px;font-weight:550}
.x-live .x-ql{margin:16px 0 6px;font-weight:600}
.x-live .x-tools{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;align-items:center}
.x-live .x-tools .btn.ghost{min-height:44px;padding:0 14px;font-size:15px}
.x-live .x-circ{display:flex;gap:14px;margin-top:12px}
.x-live .x-circ button{display:flex;flex-direction:column;align-items:center;gap:4px;background:none;border:0;color:var(--ink);font:600 13px var(--font);cursor:pointer}
.x-live .x-circ button span:first-child{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:var(--soft)}
.x-live .opt{margin-top:8px}.x-live .opt svg{color:var(--brand-ink)}
.x-live .opt.x-red{border-color:var(--red-line);background:var(--red-soft);color:var(--red-ink)}.x-live .opt.x-red svg{color:var(--red-ink)}
.x-live .x-sos{background:var(--red-soft);color:var(--red-ink)}
.x-live .x-next{color:var(--muted);font-size:15px}
.x-live .x-agl{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.x-live .x-agl li{border:1px solid var(--line);border-radius:var(--r-in);padding:10px 12px;background:var(--raised)}
.x-live .x-agl b{display:block}.x-live .x-agl .row{margin-top:6px;gap:6px}
.x-live .x-form{border:1.5px dashed var(--line2);border-radius:var(--r-card);padding:14px 16px}
.x-live .x-form .lbl:first-child{margin-top:0}
/* B: the visit agenda (side card on laptop, folded card on phone) */
.x-live .x-ag h3{margin:0 0 2px;font-size:18px}
.x-live .x-ag .x-st{margin-top:12px}
.x-live .x-ag .x-sh{display:flex;justify-content:space-between;font-weight:700;font-size:15px;color:var(--strong)}
.x-live .x-ag .x-sh span{font-weight:500;color:var(--muted)}
.x-live .x-ag ul{list-style:none;margin:4px 0 0;padding:0}
.x-live .x-ag li{display:flex;gap:10px;align-items:center;min-height:34px;font-size:15px}
.x-live .x-ag li i{width:20px;height:20px;border-radius:50%;border:2px solid var(--line2);flex:none;display:grid;place-items:center;font-style:normal;font-size:11px;font-weight:800;color:#fff}
.x-live .x-ag li.ok{color:var(--muted)}.x-live .x-ag li.ok span{text-decoration:line-through;text-decoration-color:var(--line2)}
.x-live .x-ag li.ok i{background:var(--brand);border-color:var(--brand)}
.x-live .x-ag li.here{font-weight:700;color:var(--strong)}.x-live .x-ag li.here i{border-color:var(--brand);box-shadow:inset 0 0 0 4px var(--card),inset 0 0 0 10px var(--brand)}
.laptop .x-live .x-side{position:sticky;top:20px}
/* C: stage hero, coloured bands, grids */
.x-live .x-hero{border-radius:var(--r-card);padding:18px 20px;display:flex;gap:16px;align-items:center}
.x-live .x-hero .h1{margin:2px 0 0}
.x-live .x-ringrow{display:flex;gap:12px;align-items:center}
.x-live{container-type:inline-size}
.x-live .x-g2{display:grid;gap:var(--gap)}
/* two columns only when the page is wide enough (not when the big chat takes half the laptop) */
@container (min-width:900px){
.x-live .x-split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px;align-items:start}
.x-live .x-g2{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}.x-live .x-g2 .x-full{grid-column:1/-1}
.x-live .x-opts{display:grid;grid-template-columns:1fr 1fr;gap:12px}.x-live .x-opts .opt{margin:0;min-height:88px}}
@container (min-width:700px){.x-live .x-opts{display:grid;grid-template-columns:1fr 1fr;gap:12px}.x-live .x-opts .opt{margin:0;min-height:88px}}
</style>`);

// ---------- data ----------
const ST = { checkin: [0, 2], focus: [3, 4], agree: [5, 5], safe: [6, 6], felt: [7, 7] };
const PLAN = [["checkin", "Check in", 0, 10, ["Last time's steps", "What's gone well", "Today's questions"]],
  ["focus", "Today's focus", 10, 30, ["Look at 2 local groups together", "Choose one to try"]],
  ["next", "Agree what's next", 40, 10, ["Up to 3 next steps"]],
  ["felt", "Wrap up", 50, 5, ["Safeguarding check", "How it felt"]]];
const HOW = ["Done together", "Did it alone", "Tried", "Blocked", "Declined", "Not discussed"];
const HOWK = { "Done together": "done", "Did it alone": "done", Tried: "not", Blocked: "not", Declined: "no", "Not discussed": "not" };
const SEEM = ["Settled", "Positive", "Low mood", "Anxious", "Tired", "Unwell", "Angry or upset", "Seemed under the influence"];
const SAFETY = ["They say someone is hurting them, threatening them or making them do things.", "They talk about ending their life or hurting themselves.", "A child or another adult may be at risk.", "They seem very unwell, very drunk or high, or may have overdosed."];
const AGREED = [["Go to the Tuesday walking group", P.first, "Tue 22 Dec", `${P.first}'s idea`, "Small step"], ["Find the bus to the library", `${P.first} and ${P.me}`, "Next visit", "Agreed together", ""]];
const STEPS = {
  1: { t: "Look at 2 local groups together", say: "Shall we look at two groups near you and pick one to try?", tog: ["Open Groups near you together", "Read what 2 groups do", `Ask which one feels OK to ${P.first}`] },
  2: { t: "Choose one to try", say: "Which one feels OK to try first?", tog: ["Look again at the 2 groups", `${P.first} picks one`, "Find the day and the time"] },
};

// ---------- shared parts ----------
const lap = (c) => c.dev === "laptop";
const head = (c, eyebrow, title, lede = "") => `<div class="x-head"><p class="eyebrow">${eyebrow}</p><h1 class="h1" tabindex="-1">${esc(title)}</h1>${lede ? `<p class="lede">${lede}</p>` : ""}</div>`;
// One block of the screen, drawn per direction: A numbered hairline section, B soft card, C card with a stage band.
const sec = (c, { n, title, body, stage, pill = "", ok = false, cls = "" }) => {
  if (c.dir === "A") return `<section class="x-sec${ok ? " ok" : ""} ${cls}"><span class="x-num" aria-hidden="true">${ok ? "✓" : n}</span><div><div class="x-ch"><h2 class="h2">${title}</h2>${pill}</div>${body}</div></section>`;
  return `<section class="card ${cls}"${c.dir === "C" ? ` style="border-top:6px solid var(--s-${stage})"` : ""}><div class="x-ch"><h2 class="h2">${title}</h2>${pill}</div>${body}</section>`;
};
const say = (k, words) => `<div class="say"><div class="k">${k}</div><p>“${esc(words)}”</p></div>`;
// short: what shows inside the ring ("2/3"); txt: the words a screen reader hears ("2 of 3 done").
const ring = (p, txt, stage, big = false) => `<div class="ring${big ? " big" : ""}" style="--p:${p};--c:var(--s-${stage})" role="img" aria-label="${esc(txt)}"><span>${esc(txt.replace(/^(\S+) of (\S+).*/, "$1/$2"))}</span></div>`;
const fold = (sum, html) => `<details class="fold"><summary>${sum}</summary><div class="hint" style="padding-bottom:10px">${html}</div></details>`;
const bullets = (a) => `<ul style="margin:0;padding-left:20px">${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
// Tools surfaced inline: A quiet text buttons, B "Add to this step" chips, C round buttons. The rest stay under "…".
const tools = (c, list) => {
  const T = { words: [IC.quote, "Their words"], photo: [IC.cam, "Photo proof"], note: [IC.note, "Note"], about: [IC.person, `About ${P.first}`] };
  if (c.dir === "C") return `<div class="x-circ">${list.map((k) => `<button type="button"><span>${T[k][0]}</span><span>${T[k][1]}</span></button>`).join("")}</div>`;
  return `<div class="x-tools">${c.dir === "B" ? `<span class="hint" style="margin:0">Add to this step:</span>` : ""}${list.map((k) => `<button type="button" class="btn ${c.dir === "B" ? "ghost" : "quiet"}">${T[k][0]}${T[k][1]}</button>`).join("")}</div>`;
};

// B: the visit agenda with ticks and minutes. Side card on laptop; a folded card on phone.
const agenda = (c) => {
  const [a, b] = c.st.id === "focus" ? [2 + (c.st.x.step ?? 1), 2 + (c.st.x.step ?? 1)] : ST[c.st.id] ?? [0, 0], m = c.s.mins; let n = -1;
  const body = PLAN.map(([k, t, start, len, items]) => {
    const lis = items.map((x) => { n++; const s = n < a ? "ok" : n <= b ? "here" : ""; return `<li class="${s}"><i aria-hidden="true">${s === "ok" ? "✓" : ""}</i><span>${esc(x)}</span>${s ? `<span class="sr"> (${s === "ok" ? "done" : "now"})</span>` : ""}</li>`; }).join("");
    const t2 = m >= start + len ? "done" : m >= start ? `${m - start} of ${len} min` : `${len} min`;
    return `<div class="x-st"><div class="x-sh">${t}<span>${t2}</span></div><ul>${lis}</ul></div>`;
  }).join("");
  const done = a, all = 8;
  if (lap(c)) return `<aside class="card x-side x-ag" aria-label="Today's visit"><h3>Today's visit</h3><p class="hint">${done} of ${all} done · about 55 min</p>${body}
    <div class="x-st"><div class="x-sh">Write-up and sign<span>35 min</span></div></div>
    <button type="button" class="btn ghost" style="margin-top:14px;width:100%">${IC.person} About ${P.first}</button></aside>`;
  return `<div class="card x-ag" style="padding:6px 18px"><details class="fold" style="border:0;margin:0"><summary>Today's visit · ${done} of ${all} done</summary>${body}</details></div>`;
};

// The page shell per direction. B laptop: main card(s) + the side card. C: a stage-tinted hero then cards.
function shell(c, { hd, body, side = "", wide = false, label = "Save and next", go = "", attrs = "", didnt = true, sub = `${P.focus} · Saved` }) {
  const { dir } = c;
  let main;
  if (dir === "A") main = `<main class="main x-live${wide && lap(c) ? " wide" : ""}">${hd}${body}</main>`;
  else if (dir === "B") main = lap(c) ? `<main class="main wide x-live"><div class="cols"><div class="stack" style="gap:var(--gap)">${hd}${body}</div>${side || agenda(c)}</div></main>`
    : `<main class="main x-live">${hd}${body}${agenda(c)}</main>`;
  else main = `<main class="main wide x-live">${hd}<div class="x-g2">${body}</div></main>`;
  return `${K.header(c, { worry: true, sub })}${K.progress(c)}<div class="scroll">${main}</div>
    ${K.actions(c, { label, go, attrs, quiet: didnt ? [{ label: "Didn't happen?", attrs: 'data-sheet="didnt"' }] : [] })}`;
}
// C's hero: the stage tint, a ring, the title.
const hero = (c, stage, p, rtxt, eyebrow, title, lede) => c.dir === "C"
  ? `<div class="x-hero stage-tint">${ring(p, rtxt, stage, lap(c))}<div class="x-head" style="min-width:0"><p class="eyebrow">${eyebrow}</p><h1 class="h1" tabindex="-1">${esc(title)}</h1>${lede ? `<p class="lede" style="margin:6px 0 0">${lede}</p>` : ""}</div></div>`
  : head(c, eyebrow, title, lede);

// ---------- 4. Check in ----------
KIT.screen({ id: "checkin", order: 4, title: "Check in", at: "checkin", mins: 4,
  ask: "Check in: last time's steps, what's gone well, today's questions",
  sugg: ["Say this more simply", "What if they say nothing went well?", "Translate the question"],
  chatDemo: [["What if Alex says nothing went well?", "That's OK. Try something small: “Was there one good moment this week, even a small one?” Write their words exactly, even if it's “Nothing”."]],
  init(st) { st.sel.last0 = "Done"; },
  render(c) {
    const { dir } = c;
    const lastQ = [["Last time you were going to ring the Tuesday walking group. How did that go?", "last0"], ["Last time we were going to look up the bus to the library. How did that go?", "last1"]];
    const last = lastQ.map(([q, g]) => `<div class="x-q"><p>${esc(q)}</p>${K.chips(c, g, ["Done", "Not today", "They said no"])}</div>`).join("");
    const nLast = lastQ.filter(([, g]) => c.st.sel[g]).length;
    const b = [
      sec(c, { n: 1, stage: "checkin", title: "Last time's steps", pill: K.pill(nLast === 2 ? "done" : "todo", `${nLast} of 2 asked`), body: last }),
      sec(c, { n: 2, stage: "checkin", title: "What's gone well", pill: dir === "C" ? K.pill("info", "Strengths") : "",
        body: `${say(`Ask ${P.first}`, "What's gone well since last time?")}<div style="height:8px"></div>${K.ans(c, { id: "well", who: "t", label: `${P.first}'s answer`, value: "I went to the shop on my own on Tuesday.", heard: "…and I bought bread and milk", note: "Goes in the note word for word" })}` }),
      sec(c, { n: 3, stage: "checkin", title: "Today's questions", pill: `<span class="hint" style="margin:0">From Get ready</span>`, cls: dir === "C" ? "x-full" : "",
        body: `<p class="x-ql" style="margin-top:0">How has your week been?</p>${K.ans(c, { id: "q1", who: "t", value: "Quiet. A bit lonely.", note: "Their words" })}
          <p class="x-ql">Is there anything you want to talk about today?</p>${K.ans(c, { id: "q2", who: "t", ph: `Exactly as ${P.first} says it`, heard: "…I'd like to sort out my bus pass", note: "Their words" })}
          ${fold("More questions (optional)", `${bullets(["Have you been out this week?", "Is there anything worrying you?"])}Only if there's time. They are not tasks.`)}` }),
    ];
    const hd = hero(c, "checkin", 33, "1 of 3 done", "Check in · about 10 min", `How have things been, ${P.first}?`, "Start with last time's steps, then something good.");
    return shell(c, { hd, body: dir === "A" && lap(c) ? b.join("") : b.join(""), go: "focus", label: "Save and next" });
  } });

// ---------- 5. Today's focus (step 1 and step 2 on one screen) ----------
KIT.screen({ id: "focus", order: 5, title: "Today's focus", at: "focus", mins: 22,
  ask: "Today's focus: Look at 2 local groups together",
  sugg: ["What if they say no?", "Say this step more simply", "Translate for Alex"],
  chatDemo: [[`${P.first} seems nervous about groups. What can I say?`, `Try: “We're only looking today. You don't have to go.” You could offer to walk there together the first time, or ring the group first.`]],
  init(st) { st.tick.tog1 = [true, true, false]; st.sel.how = "Done together"; st.x.step = 1; },
  on(b, c) { if (b.dataset.step) { c.st.x.step = +b.dataset.step; c.st.sel.how = ""; c.st.tick.tog2 = []; return true; } },
  render(c) {
    const { dir, st } = c, n = st.x.step ?? 1, S = STEPS[n], t = st.tick[`tog${n}`] ?? [], nt = t.filter(Boolean).length, how = st.sel.how;
    const p = Math.round((nt / S.tog.length) * 100);
    const doIt = `${say("What to say", S.say)}`;
    const togTitle = dir === "C" ? `<span class="x-ringrow">${ring(p, `${nt} of ${S.tog.length} done together`, "focus")}Do together</span>` : "Do together";
    const tog = sec(c, { n: 1, stage: "focus", title: togTitle, pill: dir === "C" ? "" : K.pill(nt === S.tog.length ? "done" : "todo", `${nt} of ${S.tog.length} done`), body: `${doIt}<div style="height:10px"></div>${K.ticks(c, `tog${n}`, S.tog)}` });
    const use = sec(c, { n: 2, stage: "focus", title: `Use with ${P.first}`, body: `
      <button type="button" class="opt">${IC.sheet}<span class="grow">Material: Groups near you<span class="sub">Made on Get ready · fill it in together</span></span>${K.pill("done", "Ready")}</button>
      <button type="button" class="opt">${IC.play}<span class="grow">Watch and try: Going to a group<span class="sub">Optional 3 min clip, then do it for real</span></span></button>
      <button type="button" class="opt">${IC.share}<span class="grow">Show ${P.first}<span class="sub">This step on the shared screen, in big plain words. You choose what shows.</span></span></button>` });
    const went = sec(c, { n: 3, stage: "focus", title: "How did it go?", cls: dir === "C" ? "x-full" : "", pill: how ? K.pill(HOWK[how], how) : K.pill("todo", "Not marked yet"), body: `
      ${K.chips(c, "how", HOW)}
      <div style="height:6px"></div>${K.ans(c, { id: "rdid", who: "w", label: `What ${P.first} did themselves (optional)`, value: n === 1 ? "Read both leaflets out loud and asked about times." : "", ph: "e.g. Made the call", note: "Your words" })}
      ${tools(c, ["words", "photo", "note"])}
      ${fold("Guide for this step: what to expect, if they say no, tips", `<b>What to expect:</b> ${P.first} may feel unsure. Looking is enough today.<br><b>If ${P.first} says no:</b> that's their choice. Ask what would make it easier, then say why in one line.<br><b>Tip:</b> let ${P.first} hold the sheet and read it.<br><b>Why this step:</b> it's ${P.first}'s goal from the support plan.`)}
      ${n === 1 ? `<p class="x-next" style="margin:10px 0 0">Next in today's focus: <b>${esc(STEPS[2].t)}</b></p>` : `<p class="x-next" style="margin:10px 0 0">Last step of today's focus. Next: agree what's next.</p>`}` });
    const hd = hero(c, "focus", n * 50, `${n} of 2 steps`, `Today's focus · step ${n} of 2`, S.t, dir === "C" ? `Goal: ${esc(P.focus)}` : "");
    const body = dir === "A" && lap(c) ? `<div class="x-split"><div>${tog}${use}</div><div>${went}</div></div>` : `${tog}${use}${went}`;
    return shell(c, { hd, body, wide: true, sub: `No signal · saved on this phone`, label: n === 1 ? "Save and next step" : "Save and next", go: n === 1 ? "" : "agree", attrs: n === 1 ? 'data-step="2"' : "" });
  } });

// ---------- 6. Agree what's next ----------
KIT.screen({ id: "agree", order: 6, title: "Agree what's next", at: "next", mins: 44,
  ask: "Agree what's next: up to 3 steps, who, by when, whose idea",
  sugg: ["Help Alex choose a small step", "What if it's always my idea?", "Say this more simply"],
  chatDemo: [["How do I get Alex's own idea?", "Ask: “What would you like to do before I see you next?” Then wait. If they're stuck, offer two choices and let them pick. Tap Alex's idea if it came from them."]],
  init(st) { Object.assign(st.sel, { who: "Alex", when: "In a week", idea: "Alex's idea" }); },
  render(c) {
    const { dir } = c;
    const table = lap(c) && dir !== "C"
      ? `<table class="tbl"><thead><tr><th>Step</th><th>Who</th><th>By when</th><th>Whose idea</th></tr></thead><tbody>${AGREED.map(([w, who, d, i, z]) => `<tr><td><b>${esc(w)}</b>${z ? `<br><span class="hint">${z}</span>` : ""}</td><td>${esc(who)}</td><td>${esc(d)}</td><td>${esc(i)}</td></tr>`).join("")}</tbody></table>`
      : `<ul class="x-agl">${AGREED.map(([w, who, d, i, z]) => `<li><b>${esc(w)}</b><div class="row">${K.pill("info", who)}${K.pill("todo", `By ${d}`)}${K.pill(i.includes(P.first) ? "done" : "todo", i)}${z ? K.pill("todo", z) : ""}</div></li>`).join("")}</ul>`;
    const agreedSec = sec(c, { n: 1, stage: "next", title: "What we agreed", ok: true, cls: dir === "C" ? "x-full" : "", pill: K.pill("done", "2 of 3"), body: table });
    const form = sec(c, { n: 2, stage: "next", title: "Add a third step (optional)", cls: dir === "C" ? "x-full" : "", body: `
      <div class="${dir === "A" ? "" : "x-form"}"><label class="lbl" for="n3">What will happen?</label>${K.ans(c, { id: "n3", who: "w", input: true, value: "Ring the library about a bus pass", note: "Plain words" })}
      ${K.chips(c, "who", [P.first, P.me, "Both"], { label: "Who does it?" })}
      ${K.chips(c, "when", ["Tomorrow", "In a week", "Next visit", "Pick a date"], { label: "By when?" })}
      ${K.chips(c, "idea", [`${P.first}'s idea`, "Agreed together", "My idea"], { label: "Whose idea?" })}
      ${K.chips(c, "size", ["Small step", "Stretch step"], { label: `How big a step? <span class="muted" style="font-weight:400">(optional)</span>` })}
      <button type="button" class="btn ghost" style="margin-top:14px">Add step 3</button></div>
      <p class="hint" style="margin-top:10px">${P.first}'s own idea counts most. 3 steps at most.</p>` });
    const hd = hero(c, "next", 67, "2 of 3 steps", "Agree what's next · up to 3 steps", "What will happen before next time?", `Ask: “What would you like to do before we next meet, ${P.first}?”`);
    // B laptop: the side card becomes What we agreed (airtable table); the form is the main card.
    const side = dir === "B" && lap(c) ? `<aside class="card x-side"><h2 class="h2" style="margin-bottom:10px">What we agreed</h2><ul class="x-agl">${AGREED.map(([w, who, d, i]) => `<li><b>${esc(w)}</b><span class="hint">${esc(who)} · by ${esc(d)} · ${esc(i)}</span></li>`).join("")}</ul><div style="margin-top:16px">${agenda({ ...c, dev: "phone" })}</div></aside>` : "";
    const body = dir === "B" && lap(c) ? form : dir === "A" && lap(c) ? `<div class="x-split"><div>${agreedSec}</div><div>${form}</div></div>` : `${agreedSec}${form}`;
    return shell(c, { hd, body, side, wide: true, go: "safe" });
  } });

// ---------- 7. Safeguarding ----------
KIT.screen({ id: "safe", order: 7, title: "Safeguarding check", at: "felt", mins: 52,
  ask: "Safeguarding: any worries today?",
  sugg: ["When should I raise a concern?", "What if I'm not sure?", "Who is on call?"],
  chatDemo: [["What if I'm not sure it's a worry?", "If you're not sure, raise it. Your manager decides what happens next. If someone is in danger now, call 999 first."]],
  render(c) {
    const { dir } = c, v = c.st.sel.safe;
    const opts = `<div class="x-opts"><button type="button" class="opt" data-pick="safe|none" aria-pressed="${v === "none"}">${IC.check}<span class="grow">No worries today<span class="sub">You can still raise one later with Worried?</span></span></button>
      <button type="button" class="opt x-red" data-sheet="worry">${IC.warn}<span class="grow">Yes, I'm worried: raise a concern<span class="sub" style="color:inherit">Goes to your manager straight away</span></span></button></div>`;
    const body = sec(c, { n: 1, stage: "felt", title: "Ask yourself", cls: dir === "C" ? "x-full" : "", pill: v ? K.pill("done", "No worries") : K.pill("todo", "Needs an answer"), body: `
      ${say("Ask yourself", `Did anything today worry you about ${P.first}'s safety, or anyone else's?`)}${opts}
      <div class="now x-sos" style="margin-top:14px">${IC.phone}<span>In an emergency call <b>999</b>. Then your manager or on-call: <b>${P.onCall}</b>.</span></div>
      ${fold("When to raise a concern", bullets(SAFETY))}
      <p class="hint">Every visit needs an answer here. If it didn't happen, say why.</p>` });
    const hd = hero(c, "felt", 0, "0 of 2 done", "Wrap up · 1 of 2", "Any safeguarding worries today?", "");
    return shell(c, { hd, body, go: "felt", wide: dir !== "A" });
  } });

// ---------- 8. How it felt ----------
KIT.screen({ id: "felt", order: 8, title: "How it felt", at: "felt", mins: 56, late: "1 min behind",
  ask: "How it felt: Alex's view and yours",
  sugg: ["Explain the faces simply", "Translate the question", "What if they don't want to say?"],
  chatDemo: [["Alex won't pick a face. What now?", "That's fine. Ask “Was today OK, or not so good?” and tap the nearest one, or leave it. Never pick for them."]],
  init(st) { st.sel.felt = "3"; st.sel.seem = ["Settled", "Positive"]; },
  render(c) {
    const { dir } = c, f = c.st.sel.felt, score = f ? +f + 1 : 0;
    const theirs = sec(c, { n: 1, stage: "felt", title: `${P.first}'s view`, pill: `<span class="who t" style="margin:0">${P.first}'s words</span>`, body: `
      ${say(`Ask ${P.first}`, "How did today feel for you?")}<div style="height:10px"></div>
      ${dir === "C" ? `<div class="x-ringrow" style="margin-bottom:10px">${ring(score * 20, `${score || "–"} of 5`, "felt", true)}<span class="hint" style="margin:0">${score ? `${P.first} picked ${score} of 5` : "Not picked yet"}</span></div>` : ""}
      ${K.faces(c)}<div style="height:4px"></div>${K.ans(c, { id: "feltw", who: "t", label: "In their own words (optional)", value: "Better than I thought it would be.", note: "Word for word" })}` });
    const mine = sec(c, { n: 2, stage: "felt", title: `How did ${P.first} seem?`, pill: `<span class="who w" style="margin:0">Your view</span>`, body: `${K.chips(c, "seem", SEEM, { multi: true })}<p class="hint" style="margin-top:10px">Pick all that fit. It goes beside ${P.first}'s view, never instead of it.</p>` });
    const hd = hero(c, "felt", 50, "1 of 2 done", "Wrap up · 2 of 2 · last one", `How did today feel for ${P.first}?`, "");
    const body = dir === "A" && lap(c) ? `<div class="x-split"><div>${theirs}</div><div>${mine}</div></div>` : `${theirs}${mine}`;
    return shell(c, { hd, body, wide: true, label: "Finish session", go: "finish" });
  } });
})();
