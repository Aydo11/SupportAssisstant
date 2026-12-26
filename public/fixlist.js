// "What needs fixing" on Check and sign: every problem with the draft note in one list, most important first, in plain words.
// Each has one button: Fix with AI (before/after, Accept / Edit / Skip), Add it (the worker gives the fact), or Accept / Remove
// for a suggested next step. On the page: the question and the buttons; why, and an example, open on a tap (say: always shown). Nothing is saved without the worker's OK; AI changes go through the same checks as Ask AI.
import { complianceChecklist, agreedSteps, signProblem, draftBlanks, dayWords, bankHoliday } from "./timeline.js";
import { aiWorking, aiTrouble } from "./working.js";
import { adviceFor } from "./advice.js";

// Outcome that cannot be checked: empty, or only says talk happened or might help.
export const vagueOutcome = (t = "") => !String(t).trim() || /\b(discuss(ed)?|explain(ed)?|encourag(ed|e)|could (help|improve)|might|talked|advised|signposted)\b/i.test(t) && !/\d/.test(t);
const ukDate = (t) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Europe/London" }), ukHm = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });
const short = (t, n = 70) => (t.length > n ? `${t.slice(0, n)}…` : t);

const plain = (t) => String(t ?? "").replace(/^\[Mock\]\s*/, "");
const reasons = (list) => `${[...new Set(list.map((m) => plain(m.reason)))].join(" ")} `;
// Every part is needed: who was told and when, is the resident safe, what is next, who checks, and do they know.
const whoTold = (name) => `Who did you tell, and when? Is ${name} safe now? What happens next, and who checks on them? Does ${name} know you told someone?`;

// The two questions Pathway asks itself before signing (live.js carryAsks): not from the AI.
const CARRY = {
  unfinished: () => ({ what: "Not finished. Try again next time?", why: "", fix: "" }),
  check: (x, name) => ({ what: `Check on ${name} soon?`, why: `${x.why || "There was a worry today"}.`, fix: "" }),
};

const DENIES = /\b(?:do not|don['’]?t|does not|doesn['’]?t|never|not|wouldn['’]?t|would not|no)\b(?:\s+\w+){0,4}?\s+(?:hurt|harm|kill|threat)\w*/i;
// The list, most important first. rank 0-1 must be done before signing; the rest make the note stronger.
export function gatherProblems(d, flags = [], name = "the resident") {
  const i = d.input ?? {}, out = [], add = (rank, x) => out.push({ rank, must: rank <= 1, ...x });
  const open = flags.filter((f) => f.noteId === "draft" && f.status === "open");
  const flagItem = (f) => (f.text
    ? { key: f.id, flagId: f.id, kind: `${f.type}|${f.rule ?? f.reason}`, act: "ai", what: `"${short(f.text)}"`, wrong: f.use && !f.use.startsWith("(") ? f.text : "", use: f.use, say: plain(f.reason), why: f.reason, fix: "", instruction: `Fix this flag: ${f.reason}`, fixText: f.text }
    : { key: f.id, flagId: f.id, act: "ask", answer: "did", what: f.reason, why: "A reviewer checks every high risk is followed up.", ask: "What did you do about it today, or why not?" });
  // Safeguarding: never "fixed" by AI rewording. The worker answers what it asks (who they told, when, is the resident safe);
  // a concern already sent in the app today can be counted with one tap.
  const today = d.input?.date || ukDate(new Date()), sent = flags.find((f) => f.source === "concern" && ukDate(f.at) === today);
  if (sent && d.input?.safeguarding === "none") add(0, { key: "sent-concern", act: "ask", answer: "safeguarding", worry: true, only: "concern", sent, kind: "", fix: "", what: `A concern about ${name} was sent today, but the note says no concerns.`,
    why: "The note and the manager's list must agree.", ask: whoTold(name), hint: 'e.g. "Told Sam Patel (team manager) by phone at 15:10. They are safe at home."' });
  // Flags on the same words (a pattern one and an AI one on "scared") are one item: one answer clears them all.
  // A wellbeing check (low mood, no sign of harm) asks what was done and about crisis numbers; any safeguarding flag on the same words asks who was told.
  const sgFlags = open.filter((f) => f.type === "safeguarding" || f.type === "wellbeing"), byText = [];
  // One line typed is one worry, shown whole. An AI flag on words inside that line joins it. Lines about not wanting to live are one
  // worry however often the note says it: one answer, with every line shown. Any other danger (someone hurting them) stays its own.
  const life = (f) => f.type === "safeguarding" && adviceFor(f.line || f.text)?.id === "self-harm";
  const low = (x) => String(x ?? "").toLowerCase(), hit = (g, f) => { const a = low(g.line || g.text || g.id), b = low(f.line || f.text || f.id); return a === b || (life(g) && life(f)) || (!f.line && !!f.text && !!g.line && (a.includes(b) || b.includes(a))); };
  // Already sent to the manager today: "No threats", "I don't think of hurting myself" were answers to the worker's own safety questions. They show with the worry and one answer covers them.
  const denies = (f) => !!sent && DENIES.test(f.line || f.text || "");
  for (const f of [...sgFlags].sort((a, b) => denies(a) - denies(b) || !!b.line - !!a.line)) { const g = byText.find((x) => hit(x[0], f)) ?? (denies(f) ? byText[0] : null); if (g) g.push(f); else byText.push([f]); }
  const also = ([f, ...rest]) => { const own = low(f.line || f.text), x = [...new Set(rest.filter((m) => life(m) || denies(m)).map((m) => m.line || m.text))].filter((s) => !own.includes(low(s))); return x.length ? ` Also in the note: ${x.map((s) => `"${short(s, 100)}"`).join(", ")}.` : ""; };
  for (const [f, ...more] of byText) { const worry = [f, ...more].some((m) => m.type === "safeguarding");
    add(0, { ...flagItem(f), ...(more.length && { members: [f, ...more].map((m) => ({ flagId: m.id })) }), act: "ask", answer: "safeguarding", kind: "", fix: "",
    what: f.text ? `"${short(f.line || f.text, 160)}"${also([f, ...more])}` : f.reason,
    ...(worry ? { say: "Tell your manager today.", why: `${reasons([f, ...more])}Every worry must say who was told, and when. Your answer goes into the note's Safeguarding part.`,
      worry: true, ask: whoTold(name), hint: 'e.g. "Told Sam Patel (team manager) by phone at 15:10. Sam said to visit tomorrow. They know I told Sam. They are at their sister\'s tonight. I will ring at 10am."', ...(sent && { sent }) }
      : { say: "", why: `${reasons([f, ...more])}The note should show how ${name}'s mood was checked. Your answer goes into the note's Safeguarding part.`,
        ask: `What did you do about how ${name} is feeling? Do they know the crisis numbers?`, hint: 'e.g. "Asked them to rate their mood: 4 out of 10. They have the Samaritans number (116 123) in their phone."' }) }); }
  // Two parts of the note that don't match (settled, but tired and low): fixed so the note says how the resident really was.
  for (const f of open.filter((f) => f.type === "accuracy")) { const say = `${plain(f.reason)}${/\b(seem\w*|settled|calm|tired|low|anxious|upset|mood)\b/i.test(`${f.text} ${f.reason}`) ? ` How did ${name} really seem?` : ""}`; add(1, { ...flagItem(f), say, why: say }); }
  (d.suggested ?? []).forEach((x, n) => x.status === "suggested" && add(1, { key: `sug${n}`, act: "suggest", i: n, sug: x, ...(CARRY[x.prompt]?.(x, name) ?? { what: "Next step suggested by AI. Add it?",
    why: "Every note needs a next step with a date and who does it. This one comes from your words only.", fix: x.who ? "" : "Say who does it." }) }));
  // A template blank ("[yes or no]") left in the worker's text or the note: must be filled in or taken out before signing.
  for (const b of draftBlanks(d)) add(1, String(i.summary ?? "").includes(b) // in the worker's own words: they change it there, then write the note again
    ? { key: `blank:${b}`, act: "add", step: "did", what: `Fill in or remove: ${b}`, say: "Write what happened, or take it out.", why: "" }
    : { key: `blank:${b}`, act: "ai", what: `Fill in or remove: ${b}`, say: "Write what happened, or take it out.", why: "", fix: "", instruction: `Take out the unfilled blank ${b} and the words that only make sense with it. Never guess what goes in it.`, fixText: b });
  const sp = !out.some((x) => x.act === "suggest") && signProblem(d);
  if (/^Fill in or remove:/.test(sp)) {} // listed just above, one row per blank
  else if (sp && /more about what you did \(/.test(sp)) add(1, { key: "sign", act: "ask", answer: "did", what: sp, why: "A reviewer needs enough detail to see real support was given.", ask: "What else did you do?" });
  else if (sp) add(1, { key: "sign", act: "add", step: complianceChecklist(i, agreedSteps(d)).find((x) => x.ask === sp)?.step ?? (/next step/i.test(sp) ? "next" : "did"), what: sp, why: "" });
  const vague = "safeguarding" in i && vagueOutcome(i.outcome), noProof = !String(i.proof ?? "").trim() && !(i.proofFiles ?? []).length;
  if (vague) add(2, { key: "outcome", act: "ask", answer: "outcome", what: "What came out of it isn't clear", why: `"${short(i.outcome || "Nothing yet")}" says a talk happened, not what changed. A reviewer needs a result.`,
    ask: `What changed for ${name}?`, hint: 'e.g. "Registered for the course; certificate by 31 Dec"' });
  if (noProof) add(3, { key: "proof", act: "ask", answer: "proof", upload: "proof", what: "No proof saved", why: "Without proof (a letter, screenshot or form) this session counts as talk only.",
    ask: "What proof is there, and where is it?", hint: 'e.g. "Screenshot of the rent account, saved to Proofs"' });
  for (const f of open.filter((f) => f.type === "compliance")) add(3, flagItem(f));
  // RED for a code check (d.rmsProblems): only what caused it must be fixed. RED for a low score: everything the check lists.
  const isRed = d.audit?.rag === "RED", causes = d.rmsProblems ?? [];
  for (const f of d.audit?.fixBeforeApproval ?? []) {
    const red = isRed && (!(d.audit.total >= 10) || !causes.length || causes.includes(f));
    if (!/same as an earlier note/i.test(f) && ((noProof && /proof/i.test(f)) || (vague && /came out of it|result/i.test(f)))) continue; // already in the list in plain words (a copied sentence never is, whatever it says)
    add(red ? 1 : 4, { key: `audit:${f}`, act: "ai", what: f, why: red ? "The note check scored this RED: it can't be signed until it's fixed." : "From the note check: this makes the note stronger.", fix: "", instruction: f });
  }
  for (const k of d.audit?.noPlan ?? []) add(2, { key: `plan:${k}`, act: "link", what: `No plan for ${k}`, say: "It is scored 5 or more, so it needs a plan. You can sign first.", why: "The note check can't score higher than AMBER until every high risk has a plan." });
  if ("safeguarding" in i) for (const x of complianceChecklist(i, agreedSteps(d))) if (!x.ok && !x.required && !["proof", "next", "result"].includes(x.key)) add(4, { key: `gap:${x.key}`, act: "add", step: x.step, what: `Missing: ${x.label.toLowerCase()}`, why: x.ask });
  for (const f of open.filter((f) => f.type === "tip")) add(5, flagItem(f));
  return out.sort((a, b) => a.rank - b.rank);
}

// The list as shown: the same kind of flag in several places is one row (members: the items it stands for), then every
// must-do item, the 3 most important others, and the rest folded away. Nothing is dropped: the fold holds the rest.
export function foldProblems(items, top = 3) {
  const rows = [], byKind = new Map();
  for (const x of items) {
    const same = x.kind && !x.must && byKind.get(x.kind);
    if (!same) { rows.push(x); if (x.kind && !x.must) byKind.set(x.kind, x); continue; }
    const i = rows.indexOf(same), all = [...(same.members ?? [same]), x], texts = all.map((m) => `"${short(m.fixText ?? "", 30)}"`);
    const why = [...new Set(all.map((m) => m.why))];
    rows[i] = { ...all[0], key: `group:${x.kind}`, members: all, wrong: "", what: `${all.length} places: ${texts.slice(0, 3).join(", ")}${all.length > 3 ? ", …" : ""}`, why: why.length > 1 ? `${why[0]} (and similar)` : why[0] };
    byKind.set(x.kind, rows[i]);
  }
  const must = rows.filter((x) => x.must), others = rows.filter((x) => !x.must);
  return { must, top: others.slice(0, top), rest: others.slice(top) };
}

// ---------- On the page ----------
const opened = new Set(); // residents whose "Would make it stronger" fold is open, so a refresh after a fix does not shut it
const needs = new Map(); // "resident|item" → what the AI said it needs, so that box is still open after a refresh
const typed = new Map(); // resident → { box id: words } half typed when the list was refreshed
const done = new Map(); // resident id → [{ key, what }] fixed while this page is open, shown ticked off
export function fixList(host, { r, d, flags, post, esc, diff, reload }) {
  const all = gatherProblems(d, flags, r.name.split(" ")[0]), ai = all.filter((x) => x.act === "ai"); // Fix all works on every item, folded or not
  const fold = foldProblems(all), items = [...fold.must, ...fold.top, ...fold.rest], must = fold.must.length;
  const ticked = (done.get(r.id) ?? []).filter((x) => !items.some((y) => y.key === x.key)).slice(-5);
  const { audit } = d;
  if (!items.length) {
    host.innerHTML = `<div class="card ok-card fixes" id="fixes"><div class="row"><div class="fix-tick" aria-hidden="true">✓</div><div><h2>Ready to sign</h2><div class="muted">Nothing left to fix. Note check: ${audit.total} out of 20, ${({ GREEN: "good", AMBER: "could be better", RED: "must be fixed" })[audit.rag] ?? audit.rag}. Read it through, then sign below.</div></div></div>
      ${ticked.length ? `<ul class="fix-list">${ticked.map((x) => `<li class="fix-row done">✓ ${esc(x.what)}</li>`).join("")}</ul>` : ""}</div>`;
    return;
  }
  const row = (x) => `<li class="fix-row${x.must ? " must" : ""}" data-k="${esc(x.key)}"${x.flagId ? ` data-chip="${esc(x.flagId)}"` : ""}>
    <div class="fix-what">${x.wrong ? `<s class="fl-wrong">${esc(x.wrong)}</s> → <b class="fl-use">${esc(x.use)}</b>` : `<b>${esc(x.what)}</b>`}</div>
    ${x.say || x.sug?.prompt === "check" ? `<div class="muted">${esc(x.say || x.why)}</div>` : ""}
    <div class="fix-do"${x.act === "suggest" ? " data-no-boxai" : ""}>${action(x)}</div>${x.act === "suggest" ? "" : x.act === "ai" ? own(x) : more(x)}</li>`;
  const more = (x) => (x.why || x.hint ? `<details class="fix-add"><summary>${x.hint ? "Why, and an example" : "Why?"}</summary>${[x.why, x.hint].filter(Boolean).map((t) => `<div class="muted">${esc(t)}</div>`).join("")}</details>` : "");
  // Their own words instead of the AI's. A must-fix has the note written again; anything else is added to What we did, so fixes already accepted stay.
  const own = (x) => { const n = esc(x.key), need = needs.get(`${r.id}|${x.key}`) ?? ""; return `<details class="fix-add" data-own${need ? " open" : ""}><summary>Write it yourself</summary>${x.why && x.why !== x.say && plain(x.why) !== x.say ? `<div class="muted">${esc(x.why)}</div>` : ""}<div class="fix-need" role="status">${esc(need)}</div>
      <label for="fx-${n}">What happened, in your words</label><textarea id="fx-${n}" rows="2" placeholder="e.g. Rang the GP at 10:15, booked for Mon 14 Dec"></textarea>
      ${x.must ? `<div class="muted">The whole note is written again, so earlier AI fixes may need doing again.</div>` : ""}<div class="row"><button type="button" class="btn" data-extra>${x.must ? "Add and rewrite the note" : "Add it"}</button></div></details>`; };
  const action = (x) => {
    if (x.act === "ai") return `<div class="row"><button type="button" class="btn" data-ai>Fix with AI</button>${x.flagId ? `<button type="button" class="btn ghost" data-resolve>Not needed</button>` : ""}</div>`;
    if (x.act === "link") return `<a class="btn ghost" href="#/residents/${r.id}/actions">Write a plan</a>`;
    if (x.act === "add") return `<a class="btn" href="#/session/${r.id}/${x.step === "check" ? "visit" : x.step}">Add it</a>`; // "check" is now the Check the note stage
    if (x.act === "ask") return `<label for="ans-${esc(x.key)}">${x.ask.split(/(?<=\?) /).map(esc).join("<br>")}</label><textarea id="ans-${esc(x.key)}" rows="2" placeholder="In your own words"></textarea>
      <div class="row">${x.worry ? `<button type="button" class="btn" data-answer="concern">I've told someone</button>${x.only ? "" : `<button type="button" class="btn ghost" data-answer="none">Not a concern</button>`}` : `<button type="button" class="btn" data-answer>Add it</button>`}${x.sent ? `<button type="button" class="btn ghost" data-sent>Sent in the app at ${esc(ukHm(x.sent.at))}</button>` : ""}${x.upload ? `<a class="btn ghost" href="#/session/${r.id}/${x.upload}">Upload a photo</a>` : ""}${x.flagId && x.answer !== "safeguarding" ? `<button type="button" class="btn ghost" data-resolve>Not needed</button>` : ""}</div>`;
    const s = x.sug;
    const boxes = `<label for="sg-t${x.i}">What</label><textarea id="sg-t${x.i}" rows="3">${esc(s.text)}</textarea>
      <div class="grid"><div><label for="sg-d${x.i}">Date${s.dateSuggested ? ' <b class="warn-text">suggested: confirm</b>' : ""}</label><input type="date" id="sg-d${x.i}" value="${esc(s.due)}"></div>
      <div><label for="sg-w${x.i}">Who does it</label><input id="sg-w${x.i}" value="${esc(s.who)}" placeholder="e.g. ${esc(r.name.split(" ")[0])}, or your name"></div></div>
      ${s.prompt === "unfinished" ? "" : `<div class="muted">Because: "${esc(s.basis)}"</div>`}`, buttons = `<div class="row"><button type="button" class="btn" data-sg="accept">Add it</button><button type="button" class="btn ghost" data-sg="remove">Not needed</button></div>`;
    // What, when and who on one line, two buttons, and the boxes only if something needs changing (or nobody is named yet).
    return s.who && s.due ? `<div class="fix-line"><b>${esc(s.prompt === "check" ? "Ring or visit" : s.prompt ? s.basis : s.text)}</b> · ${esc(dayWords(s.due).replace(/ \d{4}$/, ""))}${bankHoliday(s.due) ? ` <b class="warn-text">(${esc(bankHoliday(s.due))}: is anyone in?)</b>` : ""}${!s.prompt && s.dateSuggested ? ' <b class="warn-text">(check the date)</b>' : ""} · ${esc(s.who)}</div>${buttons}<details class="fix-add"><summary>Change</summary>${boxes}</details>` : `${boxes}${buttons}`;
  };
  // Fix all sits with the items it fixes: at the top when one of them blocks signing, else with the optional ones.
  const aiMust = ai.some((x) => x.must), allAi = `${ai.length > 1 ? `<button type="button" class="btn" id="fix-all">Fix all with AI (${ai.length})</button><div class="muted">It never adds facts. You check each change.</div>` : ""}<div id="fix-review" aria-live="polite"></div>`;
  host.innerHTML = `<div class="card fixes" id="fixes"><div class="row between"><h2>What needs fixing <span class="count">${items.length}</span></h2><span class="pill ${audit.rag}" id="fix-score" title="Note check score">Score ${audit.total} out of 20</span></div>
    <div class="muted">${must ? `<b>${must} to do before you can sign.</b>` : "Nothing here stops you signing."}</div>
    ${aiMust ? allAi : ""}
    <ul class="fix-list">${fold.must.map(row).join("")}${ticked.map((x) => `<li class="fix-row done">✓ ${esc(x.what)}</li>`).join("")}</ul>
    ${items.length - must ? `<details class="fix-fold"${opened.has(r.id) ? " open" : ""}><summary>Would make it stronger (${items.length - must})</summary>${aiMust ? "" : allAi}<ul class="fix-list">${[...fold.top, ...fold.rest].map(row).join("")}</ul></details>` : ""}</div>`; // only what blocks signing shows; the rest folds away
  const card = host.querySelector("#fixes"), find = (el) => items.find((x) => x.key === el.closest("[data-k]").dataset.k);
  const tick = (x) => { needs.delete(`${r.id}|${x.key}`); done.set(r.id, [...(done.get(r.id) ?? []), { key: x.key, what: x.what }]); const li = card.querySelector(`[data-k="${CSS.escape(x.key)}"]`); if (li) { li.className = "fix-row done"; li.innerHTML = `✓ ${esc(x.what)}`;
    if (!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) li.animate([{ opacity: 0.4, transform: "translateX(-6px)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "ease-out" }); } };
  const oops = (where, e) => { where.querySelector(".alert")?.remove(); where.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(aiTrouble(e))}</div>`); };

  // One item is done when the last of its changes is decided. The row in the list ticks then, or opens "Write it yourself" if the AI couldn't.
  const rowOf = (x) => items.find((y) => y === x || y.members?.includes(x));
  const needsYou = (row, why) => { needs.set(`${r.id}|${row.key}`, why); const li = card.querySelector(`[data-k="${CSS.escape(row.key)}"]`), box = li?.querySelector("[data-own]"); if (!box) return; li.closest(".fix-fold")?.setAttribute("open", ""); box.open = true;
    box.querySelector(".fix-need").textContent = why; return box; };
  // The whole note is checked once after the fixes, while the worker carries on. The list is redrawn when no fix is open and they aren't typing; words left in a box come back.
  let open = 0, stale = false, checking = false, redraw = false;
  const typing = () => card.contains(document.activeElement) && document.activeElement.matches("textarea, input");
  for (const [k, v] of Object.entries(typed.get(r.id) ?? {})) { const el = document.getElementById(k); if (el) { el.value = v; for (let p = el.closest("details"); p; p = p.parentElement.closest("details")) p.open = true; } }
  typed.delete(r.id);
  const settle = async () => {
    if (open || checking) return;
    if (stale) {
      stale = false; checking = redraw = true; const p = card.querySelector("#fix-score"); if (p) p.textContent = "Checking the note…";
      try { await post("/api/edit/recheck", { id: r.id }); } catch {} // the redraw tries once more, and offers Check again
      if (p) p.textContent = "Checked";
      checking = false;
      if (stale) return settle();
    }
    if (redraw && !open && !typing() && card.isConnected) { redraw = false; typed.set(r.id, Object.fromEntries([...card.querySelectorAll("textarea[id], input[id]")].filter((el) => el.value !== el.defaultValue).map((el) => [el.id, el.value]))); reload(); }
  };
  const refresh = () => { redraw = true; settle(); };
  card.addEventListener("focusout", () => setTimeout(settle, 600)); // done typing: a waiting redraw can go ahead, after the tap on the box's own button
  card.querySelector(".fix-fold")?.addEventListener("toggle", (e) => opened[e.target.open ? "add" : "delete"](r.id));

  // Ask AI for the changes for some items, then show them one at a time. Blocked changes are never offered.
  async function review(list, box) {
    const was = box.id === "fix-review" ? "" : box.innerHTML, rows = new Map(), first = r.name.split(" ")[0]; // a single item's own buttons come back if nothing changed
    for (const x of list) { const y = rowOf(x), t = rows.get(y) ?? { left: 0, fixed: 0, why: "" }; t.left++; rows.set(y, t); }
    let k = 0, queue = [], n = 0, pending = null, trouble = "";
    const settled = (x, { fixed = false, why = "" } = {}) => { const y = rowOf(x), t = rows.get(y); t.left--; if (fixed) t.fixed++; if (why) t.why ||= why; if (!t.left && t.fixed && !t.why) tick(y); };
    const fetchNext = async (quiet) => {
      while (k < list.length && !trouble) {
        const x = list[k++];
        if (!quiet) aiWorking(box, [`Writing the fix${list.length > 1 ? ` (${k} of ${list.length})` : ""}…`, "Checking nothing was added…"], { compact: true });
        try {
          const res = await post("/api/edit", { id: r.id, instruction: x.instruction, fix: x.fixText ?? "" }), ok = res.changes.filter((c) => c.ok);
          if (ok.length) return ok.map((c) => ({ x, c }));
          settled(x, { why: String(res.cannotDo ?? "").trim() ? `The AI needs this from you: ${plain(res.cannotDo).replace(/^[-•*]\s*/gm, "").replace(/\n+/g, " ")}` : res.changes.length ? `The AI's fix added facts or changed ${first}'s words, so it isn't offered.` : "The AI found nothing it could change." });
        } catch (e) { trouble = aiTrouble(e); } // the AI is down or there is no signal: stop here, the rest would fail too
      }
      return [];
    };
    const end = () => {
      open--; if (allBtn) allBtn.hidden = false;
      if (box.isConnected) { box.innerHTML = was; box.onclick = null; if (trouble) oops(box, { status: 400, message: trouble }); }
      let at = null; for (const [y, t] of rows) if (t.why) at ??= needsYou(y, t.why) ?? null;
      at?.scrollIntoView({ block: "center" });
      settle();
    };
    const next = async () => {
      if (n >= queue.length) {
        if (pending) box.innerHTML = `<div class="row muted" role="status"><div class="spin sm"></div>Getting the next fix…</div>`;
        queue = await (pending ?? fetchNext()); pending = null; n = 0;
        if (!queue.length) return end();
      }
      const { x, c } = queue[n], dd = diff(c.before, c.after);
      box.innerHTML = `<div class="fix-review chg">${list.length > 1 || queue.length > 1 ? `<div class="label">${[list.length > 1 && `Fix ${list.indexOf(x) + 1} of ${list.length}`, queue.length > 1 && `Change ${n + 1} of ${queue.length}`].filter(Boolean).join(" · ")}</div>` : ""}${box.id === "fix-review" ? `<b>${esc(x.what)}</b>` : ""}
        ${c.before ? `<div class="before"><span class="sr">Before: </span>${dd.before}</div>` : ""}<div class="after"><span class="sr">After: </span>${c.after ? dd.after : "Taken out"}</div>
        <div class="muted">Goes in ${esc(c.section)}. Accept only what is true.</div>
        <div class="row"><button type="button" class="btn" data-r="accept">Accept</button><button type="button" class="btn ghost" data-r="edit">Edit</button><button type="button" class="btn ghost" data-r="skip">Skip</button></div></div>`;
      box.querySelector(".fix-review").scrollIntoView({ block: "nearest" });
      box.querySelector('[data-r="accept"]').focus({ preventScroll: true });
      if (n === queue.length - 1 && k < list.length && !pending) pending = fetchNext(true); // ask for the next fix while this one is read
      box.onclick = async (e) => {
        const b = e.target.closest("[data-r]");
        if (!b) return;
        if (b.dataset.r === "edit") { box.querySelector(".after").outerHTML = `<label for="fix-edit">Your version</label><textarea id="fix-edit" rows="4">${esc(c.after)}</textarea>`; b.remove(); box.querySelector("#fix-edit").focus(); return; }
        let fixed = false;
        if (b.dataset.r === "accept") {
          const after = box.querySelector("#fix-edit")?.value.trim() ?? c.after; // emptied on purpose: the words come out
          for (const el of box.querySelectorAll("[data-r]")) el.disabled = true;
          b.textContent = "Saving…";
          try {
            await post("/api/edit/apply", { id: r.id, instruction: x.instruction, accepted: [{ section: c.section, before: c.before, after }], rejected: 0, recheck: false });
            stale = fixed = true;
            // Later changes to the same part of the note were written against the old wording: point them at the new wording.
            for (const q of queue.slice(n + 1)) if (q.c.section === c.section && c.before && q.c.before?.includes(c.before)) q.c = { ...q.c, before: q.c.before.replace(c.before, after) };
          } catch (err) {
            if (!/not in the note any more/.test(err.message)) { for (const el of box.querySelectorAll("[data-r]")) el.disabled = false; b.textContent = "Accept"; return oops(box.querySelector(".fix-review"), err); }
            fixed = true; // an earlier fix already rewrote these words: nothing left to do for this one
          }
        }
        queue[n].fixed = fixed; n++;
        if (n >= queue.length) { box.innerHTML = ""; settled(x, { fixed: queue.some((q) => q.fixed) }); } // the item ticks once its last change is decided
        next();
      };
    };
    open++; next();
  }
  const allBtn = card.querySelector("#fix-all");
  allBtn?.addEventListener("click", () => { allBtn.hidden = true; review(ai, card.querySelector("#fix-review")); });
  const keep = (text) => { try { const k = `sess-${r.id}`, s = JSON.parse(localStorage.getItem(k) || "{}"); s.sum = `${s.sum ?? ""}\n${text}`.trim(); localStorage.setItem(k, JSON.stringify(s)); } catch {} }; // words added here join What we did on the session screens too
  card.addEventListener("click", async (e) => {
    const add = e.target.closest("[data-extra]");
    if (add) {
      const li = add.closest("[data-k]"), x = find(add), ta = li.querySelector("[data-own] textarea"), text = ta.value.trim(), label = add.textContent;
      if (!text) return ta.focus();
      open++; add.disabled = true; add.textContent = x.must ? "Writing the note again: about half a minute…" : "Adding it and checking the note…";
      try {
        if (x.must) await post("/api/draft/extra", { id: r.id, text });
        else { await post("/api/draft/answer", { id: r.id, key: "did", text }); for (const m of x.members ?? [x]) if (m.flagId) await post("/api/flags/resolve", { id: r.id, flagId: m.flagId, note: "Answered on Check and sign" }); }
        open--; keep(text); tick(x); return refresh();
      } catch (err) { open--; add.disabled = false; add.textContent = label; return oops(li, err); }
    }
    const b = e.target.closest("[data-ai],[data-answer],[data-resolve],[data-sg],[data-sent]");
    if (!b || !b.closest("[data-k]")) return;
    const x = find(b), li = b.closest("[data-k]"), label = b.innerHTML;
    if (b.matches("[data-ai]")) return review(x.members ?? [x], li.querySelector(".fix-do"));
    if (b.matches("[data-answer]") && !li.querySelector("textarea").value.trim()) { oops(li.querySelector(".fix-do"), { status: 400, message: b.dataset.answer === "none" ? "Say why first." : "Type your answer first." }); return li.querySelector("textarea").focus(); }
    open++;
    try {
      if (b.matches("[data-resolve]")) { for (const m of x.members ?? [x]) await post("/api/flags/resolve", { id: r.id, flagId: m.flagId }); open--; tick(x); return refresh(); }
      if (b.matches("[data-sent]")) { b.disabled = true; for (const m of x.flagId ? x.members ?? [x] : []) await post("/api/flags/resolve", { id: r.id, flagId: m.flagId, note: `Concern sent to the manager in the app by ${x.sent.by} at ${ukHm(x.sent.at)}` });
        await post("/api/draft/answer", { id: r.id, key: "safeguarding", worry: "concern", text: `Concern sent to the manager in the app by ${x.sent.by} at ${ukHm(x.sent.at)}.` }); open--; tick(x); return refresh(); } // the note says so too, never "no concerns"
      if (b.matches("[data-answer]")) {
        const text = li.querySelector("textarea").value.trim();
        b.disabled = true; b.textContent = "Adding it and checking the note…";
        for (const m of x.flagId ? x.members ?? [x] : []) await post("/api/flags/resolve", { id: r.id, flagId: m.flagId, note: x.answer === "safeguarding" ? text : "Answered on Check and sign" }); // first: the answer re-makes pattern flags
        await post("/api/draft/answer", { id: r.id, key: x.answer, text, ...(b.dataset.answer && { worry: b.dataset.answer }) });
        if (x.answer === "did") keep(text);
        open--; tick(x); return refresh();
      }
      const v = (k) => li.querySelector(`#sg-${k}${x.i}`).value.trim();
      b.disabled = true;
      await post("/api/suggested", { id: r.id, i: x.i, action: b.dataset.sg, text: v("t"), due: v("d"), who: v("w"), dateConfirmed: true });
      open--; tick(x); refresh();
    } catch (err) { open--; b.disabled = false; b.innerHTML = label; oops(li, err); }
  });
}
