// Talk and Note: the new look of the session screen (liveview.js, the first one people see; the older one is in Tools and Settings). The visit as a conversation,
// and the note filling in beside it. Pure: everything here is built from the taps and boxes the session already saves, so
// nothing is made up and nothing is stored twice. A concern's words are never shown here: the resident may see this screen.
import { stepResults, stepWords, resultLabel, focusStep, focusLine, OUTCOME } from "./live.js";
import { STAGES, stageAt, taskStage } from "./stages.js";
import { dayWords } from "./timeline.js";
import { FELT } from "./voice.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const t = (x) => String(x ?? "").trim(), q = (x) => `“${t(x)}”`;
const nextLine = (x) => `${t(x.text)} (${[t(x.who) || "who?", x.due ? dayWords(x.due) : "when?"].join(", ")})`;
// A concern: only whether it reached the manager, never what it is about: the resident may be looking. With no signal it did not.
const quiet = (caps) => caps.every((c) => c.sent) ? "Saved" : "Not sent yet: no signal. Phone your manager or on-call now.";
export const LOOK = "sessionLook"; // this device's choice: "steps" for the older screen, or nothing for Talk and Note
export const isTalk = () => globalThis.localStorage?.getItem(LOOK) !== "steps";
export const setTalk = (on) => (on ? localStorage.removeItem(LOOK) : localStorage.setItem(LOOK, "steps"));

// The note so far: what is ready and what is still missing. go: the task that fills it (an index), or "words" for Their words.
// ask: what to ask when it is missing. stage: the part of the visit it belongs to. ok: ready, by the same rules the write-up
// uses (writeUpFill). settled: tried, refused or not today. That is shown as it was tapped, never ticked and never asked for again.
export function noteParts({ steps = [], tasks = [], live = {}, draft = {}, first = "They", why = "", chosen = "" }) {
  const at = (f) => tasks.findIndex(f), out = live.out ?? {}, caps = live.caps ?? [];
  const some = (keep) => stepResults(steps, Object.fromEntries(Object.entries(out).filter(([, o]) => o?.s && keep(o)).map(([i, o]) => [i, { ...o, what: "" }])), first); // what came of it has its own part
  const did = [...some((o) => o.s === "done"), ...(t(draft.rdid) ? [`${first} did: ${t(draft.rdid)}`] : [])], undone = some((o) => o.s !== "done");
  const words = [...caps.filter((c) => c.k === "quote" && t(c.text)).map((c) => q(c.text)), ...tasks.filter((x) => x.kind === "ask" && t(draft[x.id])).map((x) => t(draft[x.id])),
    ...[live.well, live.felt?.words].filter((x) => t(x)).map(q)];
  const exact = caps.some((c) => c.k === "quote" && t(c.text)) || t(live.well) || t(live.felt?.words) || tasks.some((x) => x.kind === "ask" && /["“][^"“”]{3,}["”]/.test(draft[x.id] ?? ""));
  const unasked = tasks.map((x, i) => ({ ...x, i })).filter((x) => x.kind === "ask" && x.i < (live.at ?? 0) && !t(draft[x.id]) && !live.more?.[x.id]?.s); // gone past with no answer and no reason
  words.push(...tasks.filter((x) => x.kind === "ask" && !t(draft[x.id]) && live.more?.[x.id]?.s).map((x) => `${live.more[x.id].s === "no" ? "Didn't want to answer" : "Not asked today"}: ${x.title}`), ...unasked.map((x) => `Not asked yet: ${x.title}`));
  const f = out[focusStep(steps)], came = focusLine(steps, out), missed = f?.s && f.s !== "done" ? `${resultLabel(f)}${t(f.why) ? `: ${t(f.why)}` : ""}` : "";
  const next = (live.next ?? []).filter((x) => t(x.text)).map(nextLine), ag = tasks.find((x) => x.kind === "agree"), ao = ag && live.more?.[ag.id];
  const refused = !next.length && ["not", "no"].includes(ao?.s) ? `${OUTCOME[ao.s]}${t(ao.why) ? `: ${t(ao.why)}` : ""}` : "";
  const worry = caps.filter((c) => c.k === "worry"), sg = tasks.find((x) => x.kind === "safe"), so = sg && live.more?.[sg.id];
  const focus = at((x) => x.focus), fStage = focus >= 0 ? taskStage(tasks[focus], tasks) : "focus";
  return [
    { k: "why", title: "Why we met", lines: [t(why), t(chosen)].filter(Boolean), go: "focus", stage: "checkin", ask: "" },
    { k: "did", title: "What we did", lines: [...did, ...undone, ...stepWords(steps, live)], ok: did.length > 0, settled: undone.length > 0, go: focus, stage: fStage, ask: "Tap how today's steps went." },
    { k: "words", title: `What ${first} said`, lines: words, ok: !!exact && !unasked.length, hint: words.length && !exact ? "Add one thing in their exact words." : "", go: exact && unasked.length ? unasked[0].i : "words", stage: "focus", short: words.length && !exact ? `one thing in ${first}'s exact words` : "", exactOf: exact ? undefined : tasks.filter((x) => x.kind === "ask" && t(draft[x.id]) && !/["“”]/.test(draft[x.id])).map((x) => ({ id: x.id, text: t(draft[x.id]) })).at(-1), ask: exact && unasked.length ? `You went past: “${unasked[0].title}”` : `Ask, “How would you put it in your own words?”` },
    { k: "came", title: "What came out of it", lines: came ? [came] : missed ? [missed] : [], ok: !!came, settled: !!missed, go: focus, stage: fStage, ask: "Ask, “What came out of today for you?”" },
    { k: "next", title: "Next step", lines: refused ? [refused] : next, ok: next.length > 0, settled: !!refused, go: at((x) => x.kind === "agree"), stage: "next", ask: "Ask, “What would you like to do before we next meet?”" },
    { k: "safe", title: "Safeguarding", lines: worry.length ? [quiet(worry)] : so ? [so.s === "done" ? "No worries today" : `${OUTCOME[so.s]}${t(so.why) ? `: ${t(so.why)}` : ""}`] : [], go: at((x) => x.kind === "safe"), stage: "felt", ask: "" },
  ].map((p) => ({ ok: p.lines.length > 0, ...p }));
}
export const ready = (parts) => `${parts.filter((p) => p.ok).length} of ${parts.length}`;
// The first part the visit has gone past without filling. Never one of the stage on screen: that would only repeat it.
export const missing = (parts, stage, skipped = {}) => parts.find((p) => !p.ok && !p.settled && !skipped[p.k] && stageAt(p.stage) < stageAt(stage)) ?? null;

const TICK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>';
const RING = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3.500" aria-hidden="true"><circle cx="12" cy="12" r="8.500"/></svg>';
const SHOW = 4; // the latest lines of a part; the rest are counted, and all are in the write-up
// stage: where the visit is now. A part of a later stage is only waiting; a warning colour is for one the visit has reached.
export const noteHtml = (parts, id, stage = "felt") => `<h2 class="tk-h">Today's note <span>${ready(parts)} ready</span></h2>
  <ul class="tk-parts">${parts.map((p) => `<li class="${p.ok ? "ok" : p.settled || stageAt(p.stage) > stageAt(stage) ? "later" : "need"}"><span class="tk-i">${p.ok ? TICK : RING}</span><div><b>${esc(p.title)}</b>
    ${p.lines.length ? p.lines.slice(-SHOW).map((l) => `<p>${esc(l)}</p>`).join("") + (p.lines.length > SHOW ? `<p class="muted">and ${p.lines.length - SHOW} more</p>` : "") + (!p.ok && p.hint ? `<p class="tk-hint">${esc(p.hint)}</p>` : "") : `<p>${stageAt(p.stage) > stageAt(stage) ? "Comes later" : "Nothing yet"}</p>`}</div>
    ${p.go === "focus" ? `<a class="tk-go" href="#/prep/${esc(id)}/focus" aria-label="Change: ${esc(p.title)}">Change</a>` : p.go === -1 ? "" : `<button type="button" class="tk-go" data-tk-go="${p.k}" aria-label="${p.ok ? (p.k === "words" ? "Add to" : "Change") : "Add"}: ${esc(p.title)}">${p.ok && p.k !== "words" ? "Change" : "Add"}</button>`}</li>`).join("")}</ul>
  <p class="muted tk-foot">This is a draft from your taps and answers. You check every word before you sign.</p>`;
export const missHtml = (p) => p ? `<div class="tk-miss" role="note"><p><b>Still missing: ${esc(p.short || p.title[0].toLowerCase() + p.title.slice(1))}.</b> ${p.exactOf ? `You wrote: ${esc(p.exactOf.text)}` : esc(p.ask)}</p><div class="row">${p.exactOf ? `<button type="button" class="btn sm" data-tk-exact="${p.exactOf.id}">Yes, exactly what they said</button>` : ""}<button type="button" class="btn${p.exactOf ? " ghost" : ""} sm" data-tk-go="${p.k}">${p.exactOf ? "Add other words" : "Go to it"}</button><button type="button" class="btn ghost sm" data-tk-skip="${p.k}">Not now</button></div></div>` : "";

// The conversation so far, like any chat on a phone: the question on the left, what they said and what was attached on the
// right, each with its time, and a small line in the middle for what was done. A time is only shown when it was sent here.
// photo(c): the picture or file itself (liveview.js). now: only what was sent on the task on screen. help(k): what the worker asked the AI on that task, and its answer. wellQ: the going-well question, asked after the first one.
const hm = (at) => at ? new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";
export function threadHtml({ tasks = [], at = 0, live = {}, draft = {}, first = "They", out, photo = (c) => esc(c.text), wellQ = "", help = () => "", now = false }) {
  const change = (k, what, well = "") => `<button type="button" class="tk-go" data-tk-at="${k}"${well} aria-label="Change: ${esc(what)}">Change</button>`;
  const them = (html, time, extra = "") => `<div class="tk-m tk-them">${html}<span class="tk-meta">${extra}${time ? `<time>${time}</time>` : ""}${TICK}</span></div>`;
  const ask = (text) => `<div class="tk-m tk-ask">${esc(text)}</div>`, line = (html, extra = "") => `<div class="tk-ev"><span>${html}</span>${extra}</div>`;
  const caps = (k) => (live.caps ?? []).filter((c) => c.step === k).map((c) => c.k === "quote" ? them(esc(q(c.text)), hm(c.at)) : c.k === "photo" ? them(photo(c), hm(c.at)) : line(c.k === "worry" ? quiet([c]) : "Note for you saved")).join("");
  const row = (x, k) => {
    const o = out(x); if (!o || (x.kind === "agree" && o.s === "done" && !live.next?.length)) return caps(k); // a next step added, then taken off
    const why = t(o.what || o.why), res = `${OUTCOME[o.s]}${why ? `: ${why}` : ""}`;
    if (x.kind === "ask") return `${ask(x.title)}${t(draft[x.id]) ? them(esc(t(draft[x.id])), hm(live.saidAt?.[x.id]), change(k, x.title)) : line(esc(res), change(k, x.title))}${caps(k)}`;
    const text = x.kind === "agree" ? `Next step: ${(live.next ?? []).filter((y) => t(y.text)).map(nextLine).join("; ") || res}` : x.kind === "safe" ? (o.worry ? quiet((live.caps ?? []).filter((c) => c.k === "worry")) : o.s === "done" ? "Safeguarding check: no worries" : `Safeguarding check: ${res}`)
      : x.kind === "promise" && o.s === "done" ? "We went through what we said we would do" : x.kind === "felt" ? `How it felt: ${FELT[live.felt?.pick] ?? res}` : stepResults([x], { 0: o }, first)[0];
    return line(`${o.s === "done" ? TICK : ""}${esc(text)}`, change(k, x.title)) + caps(k);
  };
  const turn = !!live.wellTurn && at === 0; // the first question is answered and the going-well one is being asked now
  if (now) return turn ? "" : caps(at); // sent on the task on screen: shown under it, newest last
  let stage = "", html = "";
  const day = (k) => { const s = taskStage(tasks[k], tasks); if (s === stage) return ""; stage = s; return `<p class="tk-day"><span>${esc(STAGES[stageAt(s)].title)}</span></p>`; };
  tasks.slice(0, at + (turn ? 1 : 0)).forEach((x, k) => {
    const h = row(x, k) + (k < at ? help(k) : "") + (k === 0 && wellQ && !turn && t(live.well) ? ask(wellQ) + them(esc(q(live.well)), hm(live.saidAt?.well), change(0, wellQ, " data-tk-well")) : "");
    if (h) html += day(k) + h;
  });
  return html + (tasks[at] ? day(at) : "");
}
// "12 min in, 78 left · Check in, 1 of 3": the time first, so a narrow phone never cuts it off
export const whenLine = (task, tasks, mins) => { const k = taskStage(task, tasks), s = tasks.filter((x) => taskStage(x, tasks) === k);
  return `${STAGES[stageAt(k)].title}${s.length > 1 ? `, ${s.indexOf(task) + 1} of ${s.length}` : ""}${mins == null ? "" : ` · ${mins} min in`}`; }; // where you are first: a phone cuts the end off
