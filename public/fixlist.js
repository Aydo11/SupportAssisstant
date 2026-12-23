// "What needs fixing" on Check and sign: every problem with the draft note in one list, most important first, in plain words.
// Each has one button: Fix with AI (before/after, Accept / Edit / Skip), Add it (the worker gives the fact), or Accept / Remove
// for a suggested next step. Nothing is saved without the worker's OK; AI changes go through the same checks as Ask AI.
import { complianceChecklist, agreedSteps, signProblem, draftBlanks, dayWords } from "./timeline.js";
import { aiWorking, aiTrouble } from "./working.js";
import { adviceFor } from "./advice.js";

// Outcome that cannot be checked: empty, or only says talk happened or might help.
export const vagueOutcome = (t = "") => !String(t).trim() || /\b(discuss(ed)?|explain(ed)?|encourag(ed|e)|could (help|improve)|might|talked|advised|signposted)\b/i.test(t) && !/\d/.test(t);
const ukDate = (t) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Europe/London" }), ukHm = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });
const short = (t, n = 70) => (t.length > n ? `${t.slice(0, n)}…` : t);
const AI_FIX = "AI rewrites this part using only what you typed. You see the change before anything is saved.";

// The two questions Pathway asks itself before signing (live.js carryAsks): not from the AI.
const CARRY = {
  unfinished: () => ({ what: "Not finished. Try again next time?", why: "", fix: "" }),
  check: (x, name) => ({ what: `Check on ${name} soon?`, why: `${x.why || "There was a worry today"}.`, fix: "" }),
};

// The list, most important first. rank 0-1 must be done before signing; the rest make the note stronger.
export function gatherProblems(d, flags = [], name = "the resident") {
  const i = d.input ?? {}, out = [], add = (rank, x) => out.push({ rank, must: rank <= 1, ...x });
  const open = flags.filter((f) => f.noteId === "draft" && f.status === "open");
  const flagItem = (f) => (f.text
    ? { key: f.id, flagId: f.id, kind: `${f.type}|${f.rule ?? f.reason}`, act: "ai", what: `"${short(f.text)}"`, wrong: f.use && !f.use.startsWith("(") ? f.text : "", use: f.use, why: f.reason, fix: AI_FIX, instruction: `Fix this flag: ${f.reason}`, fixText: f.text }
    : { key: f.id, flagId: f.id, act: "ask", answer: "did", what: f.reason, why: "A reviewer checks every high risk is followed up.", ask: "What did you do about it today, or why not? Your words go into What we did." });
  // Safeguarding: never "fixed" by AI rewording. The worker answers what it asks (who they told, when, is the resident safe);
  // a concern already sent in the app today can be counted with one tap.
  const today = d.input?.date || ukDate(new Date()), sent = flags.find((f) => f.source === "concern" && ukDate(f.at) === today);
  if (sent && d.input?.safeguarding === "none") add(0, { key: "sent-concern", act: "ask", answer: "safeguarding", worry: true, only: "concern", sent, kind: "", fix: "", what: `A concern about ${name} was sent to the manager on this visit, but the note says there were no concerns.`,
    why: "The note and the manager's list must agree.", ask: `Who have you told, and when? Is ${name} safe now? What happens next, who checks on them, and does ${name} know you told someone?`, hint: 'e.g. "Told Sam Patel (team manager) by phone at 15:10. They are safe at home."' });
  // Flags on the same words (a pattern one and an AI one on "scared") are one item: one answer clears them all.
  // A wellbeing check (low mood, no sign of harm) asks what was done and about crisis numbers; any safeguarding flag on the same words asks who was told.
  const sgFlags = open.filter((f) => f.type === "safeguarding" || f.type === "wellbeing"), byText = [];
  // One line typed is one worry, shown whole. An AI flag on words inside that line joins it. Lines about not wanting to live are one
  // worry however often the note says it: one answer, with every line shown. Any other danger (someone hurting them) stays its own.
  const life = (f) => f.type === "safeguarding" && adviceFor(f.line || f.text)?.id === "self-harm";
  const low = (x) => String(x ?? "").toLowerCase(), hit = (g, f) => { const a = low(g.line || g.text || g.id), b = low(f.line || f.text || f.id); return a === b || (life(g) && life(f)) || (!f.line && !!f.text && !!g.line && (a.includes(b) || b.includes(a))); };
  for (const f of [...sgFlags].sort((a, b) => !!b.line - !!a.line)) { const g = byText.find((x) => hit(x[0], f)); if (g) g.push(f); else byText.push([f]); }
  const also = ([f, ...rest]) => { const own = low(f.line || f.text), x = [...new Set(rest.filter(life).map((m) => m.line || m.text))].filter((s) => !own.includes(low(s))); return x.length ? ` Also in the note: ${x.map((s) => `"${short(s, 100)}"`).join(", ")}.` : ""; };
  for (const [f, ...more] of byText) { const worry = [f, ...more].some((m) => m.type === "safeguarding");
    add(0, { ...flagItem(f), ...(more.length && { members: [f, ...more].map((m) => ({ flagId: m.id })) }), act: "ask", answer: "safeguarding", kind: "", fix: "",
    what: f.text ? `"${short(f.line || f.text, 160)}": ${[...new Set([f, ...more].map((m) => m.reason.replace(/^\[Mock\]\s*/, "")))].join(" ")}${also([f, ...more])}` : f.reason,
    ...(worry ? { why: "Every worry must say who was told, and when. Your answer goes into the note's Safeguarding part.",
      worry: true, ask: `Who have you told, and when? Is ${name} safe now? What happens next, who checks on them, and does ${name} know you told someone? If it isn't a concern, say why.`, hint: 'e.g. "Told Sam Patel (team manager) by phone at 15:10. Sam said to visit tomorrow. They know I told Sam. They are at their sister\'s tonight. I will ring at 10am."', ...(sent && { sent }) }
      : { why: `The note should show how ${name}'s mood was checked. Your answer goes into the note's Safeguarding part.`,
        ask: `What did you do about how ${name} is feeling? Did you check they know the crisis numbers?`, hint: 'e.g. "Asked them to rate their mood: 4 out of 10. They have the Samaritans number (116 123) in their phone."' }) }); }
  // Two parts of the note that don't match (settled, but tired and low): fixed so the note says how the resident really was.
  for (const f of open.filter((f) => f.type === "accuracy")) add(1, { ...flagItem(f), why: `${f.reason.replace(/^\[Mock\]\s*/, "")}${/\b(seem\w*|settled|calm|tired|low|anxious|upset|mood)\b/i.test(`${f.text} ${f.reason}`) ? ` How did ${name} really seem?` : ""} Fix it so the note matches.` });
  (d.suggested ?? []).forEach((x, n) => x.status === "suggested" && add(1, { key: `sug${n}`, act: "suggest", i: n, sug: x, ...(CARRY[x.prompt]?.(x, name) ?? { what: "Next step suggested by AI",
    why: "Every note needs a next step with a date and who does it. This one comes from your words only.", fix: x.who ? "Check it, then accept or remove it." : "Say who does it, then accept, or remove it." }) }));
  // A template blank ("[yes or no]") left in the worker's text or the note: must be filled in or taken out before signing.
  for (const b of draftBlanks(d)) add(1, String(i.summary ?? "").includes(b) // in the worker's own words: they change it there, then write the note again
    ? { key: `blank:${b}`, act: "add", step: "did", what: `Fill in or remove: ${b}`, why: "A blank from a template is in What we did. Write what really happened, or take those words out, then write the note again." }
    : { key: `blank:${b}`, act: "ai", what: `Fill in or remove: ${b}`, why: "A blank from a template was left in. Write what really happened, or take those words out.",
      fix: AI_FIX, instruction: `Take out the unfilled blank ${b} and the words that only make sense with it. Never guess what goes in it.`, fixText: b });
  const sp = !out.some((x) => x.act === "suggest") && signProblem(d);
  if (/^Fill in or remove:/.test(sp)) {} // listed just above, one row per blank
  else if (sp && /more about what you did \(/.test(sp)) add(1, { key: "sign", act: "ask", answer: "did", what: sp, why: "A reviewer needs enough detail to see real support was given.", ask: "What else did you do in the session? A sentence or two, in your own words." });
  else if (sp) add(1, { key: "sign", act: "add", step: complianceChecklist(i, agreedSteps(d)).find((x) => x.ask === sp)?.step ?? (/next step/i.test(sp) ? "next" : "did"), what: sp, why: "The note can't be signed until this is done." });
  const vague = "safeguarding" in i && vagueOutcome(i.outcome), noProof = !String(i.proof ?? "").trim() && !(i.proofFiles ?? []).length;
  if (vague) add(2, { key: "outcome", act: "ask", answer: "outcome", what: "What came out of it is hard to check", why: `"${short(i.outcome || "Nothing yet")}" says a talk happened, not what changed. A reviewer needs a result.`,
    ask: `What changed for ${name} because of this?`, hint: 'e.g. "Registered for the course; certificate by 31 Dec"' });
  if (noProof) add(3, { key: "proof", act: "ask", answer: "proof", upload: "proof", what: "No proof saved", why: "Without proof (a letter, screenshot or form) this session counts as talk only.",
    ask: "What proof is there, and where is it saved?", hint: 'e.g. "Screenshot of the rent account, saved to Proofs"' });
  for (const f of open.filter((f) => f.type === "compliance")) add(3, flagItem(f));
  // RED for a code check (d.rmsProblems): only what caused it must be fixed. RED for a low score: everything the check lists.
  const isRed = d.audit?.rag === "RED", causes = d.rmsProblems ?? [];
  for (const f of d.audit?.fixBeforeApproval ?? []) {
    const red = isRed && (!(d.audit.total >= 10) || !causes.length || causes.includes(f));
    if (!/same as an earlier note/i.test(f) && ((noProof && /proof/i.test(f)) || (vague && /came out of it|result/i.test(f)))) continue; // already in the list in plain words (a copied sentence never is, whatever it says)
    add(red ? 1 : 4, { key: `audit:${f}`, act: "ai", what: f, why: red ? "The note check scored this RED: it can't be signed until it's fixed." : "From the note check: this makes the note stronger.", fix: AI_FIX, instruction: f });
  }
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

// The AI's reason as a short checklist: its "- " lines, or its sentences, at most 3 shown; anything longer is folded away.
const whyList = (why) => {
  const parts = String(why ?? "").split(/\n+|(?<=[.!?])\s+(?=[A-Z])/).map((x) => x.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
  if (!parts.length) return "";
  const li = (x) => `<li>${x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])}</li>`;
  return `<ul class="why-list">${parts.slice(0, 3).map(li).join("")}</ul>${parts.length > 3 ? `<details class="why-more"><summary>${parts.length - 3} more</summary><ul class="why-list">${parts.slice(3).map(li).join("")}</ul></details>` : ""}`;
};
// ---------- On the page ----------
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
  const row = (x) => { const n = items.indexOf(x); return `<li class="fix-row${x.must ? " must" : ""}" data-k="${esc(x.key)}"${x.flagId ? ` data-chip="${esc(x.flagId)}"` : ""}>
    <div class="fix-what">${x.wrong ? `<s class="fl-wrong">${esc(x.wrong)}</s> → <b class="fl-use">${esc(x.use)}</b>` : `<b>${esc(x.what)}</b>`}${x.must && !x.sug?.prompt ? ' <span class="pill RED">Before signing</span>' : ""}</div>
    ${x.why ? `<div class="muted">${esc(x.why)}</div>` : ""}${x.fix ? `<div class="fix-how">${esc(x.fix)}</div>` : ""}
    <div class="fix-do"${x.act === "suggest" ? " data-no-boxai" : ""}>${action(x)}</div>${x.act === "suggest" || x.act === "ask" ? "" : `<details class="fix-add"><summary>Add the missing details yourself</summary>
      <label for="fx-${n}">What's missing, in your own words</label><textarea id="fx-${n}" rows="2" placeholder="e.g. Rang the GP surgery at 10:15, appointment booked for Mon 14 Dec"></textarea>
      <div class="muted">It's added to what you did, then the whole note is written again and checked again.</div>
      <div class="row"><button type="button" class="btn" data-extra>Add and rewrite the note</button></div></details>`}</li>`; };
  const action = (x) => {
    if (x.act === "ai") return `<div class="row"><button type="button" class="btn" data-ai>Fix with AI</button>${x.flagId ? `<button type="button" class="btn ghost" data-resolve>Not needed</button>` : ""}</div>`;
    if (x.act === "add") return `<a class="btn" href="#/session/${r.id}/${x.step === "check" ? "visit" : x.step}">Add it</a>`; // "check" is now the Check the note stage
    if (x.act === "ask") return `<label for="ans-${esc(x.key)}">${esc(x.ask)}</label>${x.hint ? `<div class="muted">${esc(x.hint)}</div>` : ""}<textarea id="ans-${esc(x.key)}" rows="2"></textarea>
      <div class="row">${x.worry ? `<button type="button" class="btn" data-answer="concern">I've told someone: add it</button>${x.only ? "" : `<button type="button" class="btn ghost" data-answer="none">Not a concern: add why</button>`}` : `<button type="button" class="btn" data-answer>Add it</button>`}${x.sent ? `<button type="button" class="btn ghost" data-sent>I sent a concern in the app at ${esc(ukHm(x.sent.at))}</button>` : ""}${x.upload ? `<a class="btn ghost" href="#/session/${r.id}/${x.upload}">Upload a photo instead</a>` : ""}${x.flagId && x.answer !== "safeguarding" ? `<button type="button" class="btn ghost" data-resolve>Not needed</button>` : ""}</div>`;
    const s = x.sug;
    const boxes = `<label for="sg-t${x.i}">What</label><textarea id="sg-t${x.i}" rows="3">${esc(s.text)}</textarea>
      <div class="grid"><div><label for="sg-d${x.i}">Date${s.dateSuggested ? ' <b class="warn-text">suggested: confirm</b>' : ""}</label><input type="date" id="sg-d${x.i}" value="${esc(s.due)}"></div>
      <div><label for="sg-w${x.i}">Who does it</label><input id="sg-w${x.i}" value="${esc(s.who)}" placeholder="e.g. ${esc(r.name.split(" ")[0])}, or your name"></div></div>
      `, because = `<div class="muted">Because: "${esc(s.basis)}"</div>`, buttons = `<div class="row"><button type="button" class="btn" data-sg="accept">${s.prompt ? "Add it" : "Accept"}</button><button type="button" class="btn ghost" data-sg="remove">${s.prompt ? "Not needed" : "Remove"}</button></div>`;
    // Pathway's own two questions: what, when and who on one line, two buttons, and the boxes only if something needs changing.
    return s.prompt ? `<div class="fix-line"><b>${esc(s.prompt === "check" ? "Ring or visit" : s.basis)}</b> · ${esc(dayWords(s.due).replace(/ \d{4}$/, ""))} · ${esc(s.who)}</div>${buttons}<details class="fix-add"><summary>Change</summary>${boxes}${s.prompt === "check" ? because : ""}</details>` : `${boxes}${because}${buttons}`;
  };
  host.innerHTML = `<div class="card fixes" id="fixes"><div class="row between"><h2>What needs fixing <span class="count">${items.length}</span></h2><span class="pill ${audit.rag}" id="fix-score" title="Note check score">Score ${audit.total} out of 20</span></div>
    <div class="muted">${must ? `<b>${must} to do before you can sign.</b> ` : "Nothing here stops you signing. "}${items.length - must ? `${items.length - must} would make the note stronger.` : ""} Most important first.</div>
    ${ai.length > 1 ? `<button type="button" class="btn" id="fix-all">Fix all I can with AI (${ai.length})</button><div class="muted">AI only rewrites what you typed: it never adds facts and keeps ${esc(r.name.split(" ")[0])}'s words exactly. You check each change.</div>` : ""}
    <div id="fix-review" aria-live="polite"></div>
    <ul class="fix-list">${fold.must.map(row).join("")}${ticked.map((x) => `<li class="fix-row done">✓ ${esc(x.what)}</li>`).join("")}</ul>
    ${items.length - must ? `<details class="fix-fold"><summary>Would make it stronger (${items.length - must})</summary><ul class="fix-list">${[...fold.top, ...fold.rest].map(row).join("")}</ul></details>` : ""}</div>`; // only what blocks signing shows; the rest folds away
  const card = host.querySelector("#fixes"), find = (el) => items.find((x) => x.key === el.closest("[data-k]").dataset.k);
  const tick = (x) => { done.set(r.id, [...(done.get(r.id) ?? []), { key: x.key, what: x.what }]); const li = card.querySelector(`[data-k="${CSS.escape(x.key)}"]`); if (li) { li.className = "fix-row done"; li.innerHTML = `✓ ${esc(x.what)}`;
    if (!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) li.animate([{ opacity: 0.4, transform: "translateX(-6px)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "ease-out" }); } };
  const score = (dd) => { const s = card.querySelector("#fix-score"); if (s && dd?.audit) { s.textContent = `Score ${dd.audit.total} out of 20`; s.className = `pill ${dd.audit.rag}`; } };
  const oops = (where, e) => { where.querySelector(".alert")?.remove(); where.insertAdjacentHTML("afterbegin", `<div class="alert" role="alert">${esc(aiTrouble(e))}</div>`); };

  // Ask AI for the changes for some items, then show them one at a time. Blocked changes are never offered.
  async function review(list, box) {
    const cannot = [], was = box.id === "fix-review" ? "" : box.innerHTML; // a single item's own buttons come back if nothing changed
    let blocked = 0, k = 0, queue = [], n = 0, changed = false;
    // Ask for one item's changes only once the ones before it are settled, so each fix sees the note as it is now.
    let pending = null;
    const fetchNext = async (quiet) => {
      while (k < list.length) {
        const x = list[k++];
        if (!quiet) aiWorking(box, [`Asking AI for changes${list.length > 1 ? ` (${k} of ${list.length})` : ""}…`, "Using only what you already gave…", "Checking nothing new was added…"], { compact: true });
        try {
          const res = await post("/api/edit", { id: r.id, instruction: x.instruction, fix: x.fixText ?? "" }), ok = res.changes.filter((c) => c.ok);
          blocked += res.changes.length - ok.length;
          if (ok.length) return ok.map((c) => ({ x, c }));
          cannot.push({ x, why: res.cannotDo });
        } catch (e) { cannot.push({ x, why: aiTrouble(e) }); }
      }
      return [];
    };
    const next = async () => {
      if (n >= queue.length) {
        if (pending) box.innerHTML = `<div class="row muted"><div class="spin sm"></div>Getting the next fix…</div>`;
        queue = await (pending ?? fetchNext()); pending = null; n = 0;
      }
      if (!queue.length && changed) { // one full check of the note at the end, not after every Accept
        box.innerHTML = `<div class="fix-progress" role="status" aria-live="polite"><div class="fix-bar"><div></div></div><span>All fixes in. Checking the whole note once…</span></div>`;
        try { score(await post("/api/edit/recheck", { id: r.id })); } catch {} // if this fails, Check and sign checks it when the page reloads
      }
      if (!queue.length) {
        allBtn && (allBtn.hidden = false);
        const left = cannot.map(({ x, why }) => `<li><b>${esc(x.what)}</b><div class="muted">AI needs more from you to fix this.</div>${whyList(why)}<div class="muted">Then use <b>Add the missing details yourself</b> on this item in the list, or <a href="#/session/${r.id}/did">What you did</a>.</div></li>`).join("");
        box.innerHTML = changed || left || blocked ? `<div class="fix-review">${left ? `<div class="label">Needs you</div><ul class="fix-list">${left}</ul>` : ""}${blocked ? `<div class="muted">${blocked} change${blocked > 1 ? "s were" : " was"} not offered: ${blocked > 1 ? "they" : "it"} would have added facts or changed ${esc(r.name.split(" ")[0])}'s words.</div>` : ""}
          <button type="button" class="btn ghost" id="fix-done">Done</button></div>` : was;
        box.querySelector("#fix-done")?.addEventListener("click", () => (changed ? reload() : (box.innerHTML = was)));
        if (!left && changed) reload();
        return;
      }
      const { x, c } = queue[n], dd = diff(c.before, c.after);
      box.innerHTML = `<div class="fix-review chg"><div class="row between"><div class="label">${list.length > 1 ? `Fix ${k} of ${list.length}` : "AI fix"}${queue.length > 1 ? ` · change ${n + 1} of ${queue.length}` : ""} · ${esc(c.section)}</div></div><div class="muted">Fixes: ${esc(x.what)}</div>
        ${c.before ? `<div class="before"><span class="sr">Before: </span>${dd.before}</div>` : ""}<div class="after"><span class="sr">After: </span>${dd.after}</div><div class="muted">${esc(c.why)}</div>
        <div class="ai-check" role="note"><b>Check this.</b> Accept only what is true.</div>
        <div class="row"><button type="button" class="btn" data-r="accept">Accept</button><button type="button" class="btn ghost" data-r="edit">Edit</button><button type="button" class="btn ghost" data-r="skip">Skip</button></div></div>`;
      box.querySelector(".fix-review").scrollIntoView({ block: "nearest" });
      if (n === queue.length - 1 && k < list.length && !pending) pending = fetchNext(true); // ask for the next fix while this one is read
      box.onclick = async (e) => {
        const b = e.target.closest("[data-r]");
        if (!b) return;
        if (b.dataset.r === "edit") { box.querySelector(".after").outerHTML = `<label for="fix-edit">Your version</label><textarea id="fix-edit" rows="4">${esc(c.after)}</textarea>`; b.remove(); return; }
        if (b.dataset.r === "accept") {
          const after = box.querySelector("#fix-edit")?.value.trim() || c.after, row = b.parentElement;
          // Show it working, then that it worked, so the worker knows the fix went in before the next one appears.
          const was = row.innerHTML;
          row.outerHTML = `<div class="fix-progress" role="status" aria-live="polite"><div class="fix-bar"><div></div></div><span>Saving the fix…</span></div>`;
          const prog = box.querySelector(".fix-progress");
          try {
            await post("/api/edit/apply", { id: r.id, instruction: x.instruction, accepted: [{ section: c.section, before: c.before, after }], rejected: 0, recheck: false });
            changed = true; tick(x);
            // Later changes to the same part of the note were written against the old wording: point them at the new wording.
            for (const q of queue.slice(n + 1)) if (q.c.section === c.section && c.before && q.c.before?.includes(c.before)) q.c = { ...q.c, before: q.c.before.replace(c.before, after) };
            prog.classList.add("ok");
            prog.querySelector("span").textContent = "✓ Fix saved to the note. The score is checked once, after the last fix.";
            await new Promise((ok) => setTimeout(ok, 700));
          } catch (err) {
            if (/not in the note any more/.test(err.message)) { // an earlier fix already rewrote these words: nothing left to do for this one
              prog.querySelector("span").textContent = "Already covered: the fix you accepted just before changed these words. Moving on.";
              await new Promise((ok) => setTimeout(ok, 900));
            } else {
              prog.outerHTML = `<div class="row">${was}</div>`;
              return oops(box.querySelector(".fix-review"), err);
            }
          }
        }
        n++; next();
      };
    };
    next();
  }
  const allBtn = card.querySelector("#fix-all");
  allBtn?.addEventListener("click", () => { allBtn.hidden = true; review(ai, card.querySelector("#fix-review")); });
  card.addEventListener("click", async (e) => {
    const add = e.target.closest("[data-extra]");
    if (add) {
      const li = add.closest("[data-k]"), x = find(add), ta = li.querySelector(".fix-add textarea"), text = ta.value.trim();
      if (!text) return ta.focus();
      add.parentElement.outerHTML = `<div class="fix-progress" role="status" aria-live="polite"><div class="fix-bar"><div></div></div><span>Adding it and writing the note again… this takes about half a minute.</span></div>`;
      try {
        const dd = await post("/api/draft/extra", { id: r.id, text });
        try { const k = `sess-${r.id}`, s = JSON.parse(localStorage.getItem(k) || "{}"); s.sum = `${s.sum ?? ""}\n${text}`.trim(); localStorage.setItem(k, JSON.stringify(s)); } catch {} // keep the session screens in step
        score(dd); tick(x); return reload();
      } catch (err) { li.querySelector(".fix-progress")?.remove(); return oops(li, err); }
    }
    const b = e.target.closest("[data-ai],[data-answer],[data-resolve],[data-sg],[data-sent]");
    if (!b || !b.closest("[data-k]")) return;
    const x = find(b), li = b.closest("[data-k]"), label = b.innerHTML;
    try {
      if (b.matches("[data-ai]")) return review(x.members ?? [x], li.querySelector(".fix-do"));
      if (b.matches("[data-resolve]")) { for (const m of x.members ?? [x]) await post("/api/flags/resolve", { id: r.id, flagId: m.flagId }); tick(x); return reload(); }
      if (b.matches("[data-sent]")) { b.disabled = true; for (const m of x.flagId ? x.members ?? [x] : []) await post("/api/flags/resolve", { id: r.id, flagId: m.flagId, note: `Concern sent to the manager in the app by ${x.sent.by} at ${ukHm(x.sent.at)}` });
        await post("/api/draft/answer", { id: r.id, key: "safeguarding", worry: "concern", text: `Concern sent to the manager in the app by ${x.sent.by} at ${ukHm(x.sent.at)}.` }); tick(x); return reload(); } // the note says so too, never "no concerns"
      if (b.matches("[data-answer]")) {
        const text = li.querySelector("textarea").value.trim();
        if (!text) return li.querySelector("textarea").focus();
        b.disabled = true; b.textContent = "Adding it and checking the note…";
        for (const m of x.flagId ? x.members ?? [x] : []) await post("/api/flags/resolve", { id: r.id, flagId: m.flagId, note: x.answer === "safeguarding" ? text : "Answered on Check and sign" }); // first: the answer re-makes pattern flags
        await post("/api/draft/answer", { id: r.id, key: x.answer, text, ...(b.dataset.answer && { worry: b.dataset.answer }) });
        tick(x); return reload();
      }
      const v = (k) => li.querySelector(`#sg-${k}${x.i}`).value.trim();
      b.disabled = true;
      await post("/api/suggested", { id: r.id, i: x.i, action: b.dataset.sg, text: v("t"), due: v("d"), who: v("w"), dateConfirmed: true });
      tick(x); reload();
    } catch (err) { b.disabled = false; b.innerHTML = label; oops(li, err); }
  });
}
