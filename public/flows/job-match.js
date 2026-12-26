// "Find my match": the game inside Look for a job (activityview.js draws it above the job tool and hands it each tap).
// Pick what matters most, sort job cards one at a time into Yes, Maybe or No, then walk each Yes along four steps to applying.
// With their own jobs it works on the real shortlist: Yes is the shortlist, No is ruled out, and "sent" is still only drafted
// until the worker confirms it. Practice uses made-up jobs and never touches the shortlist. The note says which is which.
// Saved with the job tool: act.data.job.match = { on, as: "mine"|"practice", mine, practice }; a real job's steps are on the job itself.
import { esc, list, tap, taps } from "./kit.js";
import { top, said } from "./payday.js";

export const MATTERS = ["Near home", "Daytime hours", "Part time", "Full time", "Weekends off", "Working with people", "Quiet work", "Training on the job"];
export const PILES = [["yes", "Yes", "✓"], ["maybe", "Maybe", "?"], ["no", "No", "✕"]];
// The four steps to applying: [id, on the path, the question, yes, what is done, what is still to do].
export const STEPS = [["cv", "CV", "Is your CV ready?", "Yes, it's ready", "CV ready", "get the CV ready"], ["hours", "Hours", "Do the hours work for you?", "Yes, I've checked", "hours checked", "check the hours"],
  ["msg", "Message", "Get your message ready", "My message is ready", "message ready", "write the message"], ["sent", "Sent", "Have you sent it?", "Yes, it's sent", "sent", "send it"]];
// Made up for practice. No pay, no real employers.
export const MADE_UP = [
  { id: "p1", title: "Kitchen helper", employer: "A small café", hours: "16 a week, weekday mornings", travel: "10 minutes on foot", fits: ["Near home", "Daytime hours", "Part time", "Weekends off", "Training on the job"] },
  { id: "p2", title: "Warehouse picker", employer: "A big warehouse", hours: "40 a week, nights and some Sundays", travel: "1 hour by bus", fits: ["Full time", "Quiet work"] },
  { id: "p3", title: "Shop assistant", employer: "A corner shop", hours: "20 a week, some Saturdays", travel: "40 minutes by bus", fits: ["Daytime hours", "Part time", "Working with people", "Training on the job"] },
  { id: "p4", title: "Gardener's helper", employer: "A gardening firm", hours: "37 a week, weekdays", travel: "15 minutes on foot", fits: ["Near home", "Daytime hours", "Full time", "Weekends off", "Quiet work", "Training on the job"] },
  { id: "p5", title: "Lunch helper", employer: "A care home", hours: "15 a week, every other weekend", travel: "10 minutes by bus", fits: ["Near home", "Daytime hours", "Part time", "Working with people"] },
  { id: "p6", title: "Evening cleaner", employer: "An office", hours: "12 a week, weekday evenings", travel: "5 minutes on foot", fits: ["Near home", "Part time", "Weekends off", "Quiet work"] },
];
// The words for an agreed action about one job (activity.js uses the same ones for "What next for this job?").
export const NEXT_TEXT = { apply: (v) => `Apply for ${v.title}`, hours: (v) => `Ask ${v.employer || "them"} about the hours for ${v.title}`, journey: (v) => `Check the journey to ${v.employer || v.title}`, cv: (v) => `Get my CV ready for ${v.title}`, msg: (v) => `Write my message for ${v.title}` };

// ---------- The rules ----------
// Shortlist, rule out or clear a real job: the application follows the shortlist (the job tool uses this too).
export function setState(d, v, state) {
  v.state = state; d.app ??= {};
  if (state !== "short" && d.app.vac === v.id) d.app = {};
  if (state === "short" && !d.app.vac) d.app.vac = v.id;
}
export const begun = (d) => !!(d.match?.mine || d.match?.practice);
const goOf = (d) => d?.match?.[d.match.as] ?? null;
const real = (d) => (d.vacancies ?? []).filter((v) => v.title);
const jobsOf = (d, as) => (as === "mine" ? real(d) : MADE_UP);
export const pileOf = (d, as, v) => { const g = d.match?.[as]; if (as === "practice") return g?.got?.[v.id] ?? "";
  return v.state === "short" ? "yes" : v.state === "out" ? "no" : g?.maybe?.includes(v.id) ? "maybe" : ""; };
export const has = (as, v, p) => (as === "mine" ? !!v.fits?.[p] : v.fits.includes(p));
export const fit = (d, as, v) => { const p = d.prefs ?? []; return { n: p.filter((x) => has(as, v, x)).length, of: p.length }; };
export function sorted(d, as) {
  const jobs = jobsOf(d, as), by = (k) => jobs.filter((v) => pileOf(d, as, v) === k);
  return { yes: by("yes"), maybe: by("maybe"), no: by("no"), left: by(""), of: jobs.length };
}
const stepsOf = (d, as, v) => (as === "mine" ? v : ((d.match.practice.route ??= {})[v.id] ??= {}));
export const doneSteps = (d, as, v) => { const r = as === "mine" ? v : d.match?.practice?.route?.[v.id]; return STEPS.filter(([k]) => r?.steps?.includes(k)).map(([k]) => k); };
// The one application the job tool tracks follows the steps, unless it is already busy with another job.
function follow(d, v) {
  const a = (d.app ??= {}); if (a.vac && a.vac !== v.id && a.status && a.status !== "none") return;
  const s = v.steps ?? [], status = s.includes("sent") ? "submitted" : s.includes("msg") ? "drafted" : "none";
  Object.assign(a, { vac: v.id, status, sent: status === "submitted" && a.vac === v.id && !!a.sent });
}
const starter = (v, first) => `Hello, I saw your advert for ${v.title}. Is the job still open? I would like to apply. Thank you, ${first || ""}`.trim();
const later = (r) => STEPS.filter(([k]) => r.later?.includes(k) && !r.steps?.includes(k));

// ---------- Taps ----------
export function on(k, v, d, { by = "tenant", first = "" } = {}) {
  const G = d.match ??= { on: false, as: "" }, g = goOf(d), as = G.as;
  if (k === "open") { if (!["mine", "practice"].includes(v)) return; G.as = v; G.on = true; G[v] ??= { step: "matter", ...(v === "mine" ? { maybe: [] } : { got: {}, route: {} }) }; return true; }
  if (k === "skip") return (G.on = false), "This is the job tool. Your game is kept.";
  if (!G.on || !g) return;
  if (k === "matter" && MATTERS.includes(v)) { const p = (d.prefs ??= []); if (p.includes(v)) return (d.prefs = p.filter((x) => x !== v)), true;
    if (p.length >= 3) return "Three is plenty. Take one off first."; p.push(v); return `${v} matters. ${p.length} of 3 picked.`; }
  if (k === "go" && ["matter", "sort", "piles"].includes(v)) { const s = sorted(d, as); g.step = v === "sort" && s.of && !s.left.length ? "piles" : v; return true; }
  if (k === "add") return (g.step = "add"), true;
  if (k === "again" && as === "practice") return (G.practice = { step: "sort", got: {}, route: {} }), "The cards are back. Have another go.";
  const job = (id) => jobsOf(d, as).find((x) => x.id === id);
  if (k === "has" && as === "mine") { const [id, p] = v.split("|"), x = job(id); if (!x || !(d.prefs ?? []).includes(p)) return; (x.fits ??= {})[p] = !x.fits[p]; const f = fit(d, as, x); return `${x.fits[p] ? "Yes" : "Not"}: ${p.toLowerCase()}. It has ${f.n} of your ${f.of}.`; }
  if (k === "drop") { const [id, pile] = v.split("|"); if (g.step === "sort" && sorted(d, as).left[0]?.id === id) return on("pile", pile, d, { by, first }); return; }
  if (k === "pile" && g.step === "sort") { const x = sorted(d, as).left[0]; if (!x || !PILES.some(([p]) => p === v)) return;
    file(d, as, x, v, by); const f = fit(d, as, x); if (!sorted(d, as).left.length) g.step = "piles";
    return v === "yes" ? `${x.title} is a Yes.${f.of ? ` It has ${f.n} of your ${f.of}.` : ""}` : v === "maybe" ? `${x.title} is a Maybe. You can come back to it.` : "Not that one. That helps too."; }
  if (k === "undo") { const x = job(v); if (!x || !pileOf(d, as, x)) return; file(d, as, x, "", by); g.step = "sort"; return `${x.title} is back on the cards.`; }
  if (k === "route") { const x = job(v); if (!x || pileOf(d, as, x) !== "yes") return; const got = doneSteps(d, as, x); g.job = v; g.ask = STEPS.find(([s]) => !got.includes(s))?.[0] ?? ""; g.step = "route"; return true; }
  const x = g.step === "route" && job(g.job); if (!x) return;
  const r = stepsOf(d, as, x);
  if (k === "ask" && STEPS.some(([s]) => s === v)) return (g.ask = v), true;
  if ((k === "done" || k === "later") && STEPS.some(([s]) => s === v)) {
    r.steps = (r.steps ?? []).filter((s) => s !== v); r.later = (r.later ?? []).filter((s) => s !== v);
    (k === "done" ? r.steps : r.later).push(v);
    g.ask = STEPS[STEPS.findIndex(([s]) => s === v) + 1]?.[0] ?? "";
    if (as === "mine") follow(d, x);
    const n = r.steps.length; return k === "later" ? "That's fine. It stays on your list." : `${as === "practice" && v === "sent" ? "Practice: nothing was sent" : STEPS.find(([s]) => s === v)[4][0].toUpperCase() + STEPS.find(([s]) => s === v)[4].slice(1)}. ${n} of ${STEPS.length} done.`;
  }
}
function file(d, as, x, pile, by) {
  const g = d.match[as];
  if (as === "practice") { if (pile) g.got[x.id] = pile; else delete g.got[x.id]; return; }
  setState(d, x, { yes: "short", no: "out" }[pile] ?? ""); x.by = by;
  g.maybe = (g.maybe ?? []).filter((id) => id !== x.id); if (pile === "maybe") g.maybe.push(x.id);
}
export function input(d, id, value) {
  const g = goOf(d), x = id === "g-msg" && g && jobsOf(d, d.match.as).find((y) => y.id === g.job); if (!x) return false;
  stepsOf(d, d.match.as, x).msg = value; return true;
}
// A job advert was just added in the game: on to sorting it.
export const added = (d) => { const g = d.match?.on && goOf(d); if (g?.step === "add") g.step = "sort"; };
export const at = (d) => { const g = d.match?.on && goOf(d); return !g ? "board" : `${d.match.as}:${g.step}${g.step === "sort" ? sorted(d, d.match.as).left[0]?.id ?? "none" : g.step === "route" ? `${g.job}${g.ask}` : ""}`; };

// ---------- The screens ----------
const tagOf = (as) => (as === "practice" ? "Practice. These jobs are made up." : "Your own jobs");
export function start(d) {
  const G = d.match ?? {}, some = G.mine || G.practice;
  return `<section class="gm-start" id="act-game" tabindex="-1" aria-labelledby="gm-h"><span class="jb-deck" aria-hidden="true"><i></i><i></i><i>✓</i></span><div><h2 id="gm-h">Find my match</h2><p>Pick what matters to you. Sort the jobs. Then get ready to apply, step by step.</p></div>
    <div class="gm-go">${tap("open", "mine", G.mine ? "Carry on with my jobs" : "Play with my jobs", some ? "btn ghost" : "btn")}${tap("open", "practice", G.practice ? "Back to practice" : "Practise with made-up jobs")}</div></section>
    <h2 class="gm-or">Or use the job tool</h2>`;
}
export function view(d, ui) {
  const as = d.match.as, g = goOf(d), fx = ui.fx ?? {}, s = sorted(d, as);
  const body = g.step === "matter" ? matterView(d, as) : g.step === "piles" ? pilesView(d, as, s, fx) : g.step === "route" ? routeView(d, as, g, fx, ui) : g.step === "add" || !s.left.length ? addView(d, as, s, fx, ui) : sortView(d, as, s, fx);
  return `<section class="gm gm-job" id="act-game" tabindex="-1" aria-label="Find my match">${body}</section>`;
}
function matterView(d, as) {
  const p = d.prefs ?? [], n = p.length;
  return `${top(tagOf(as), "What matters most to you?")}<p>Pick up to 3.</p>${taps("matter", MATTERS.map((x) => [x, x]), p, "What matters most to you?")}
    <p class="gm-count">${n ? `${n} picked` : "None picked yet. That's fine too."}</p><div class="gm-end">${tap("go", "sort", "Show me the jobs", "btn")}</div>`;
}
const count = (s) => `<ul class="jb-count" aria-label="Sorted so far">${PILES.map(([k, w, i]) => `<li class="${k}"><span aria-hidden="true">${i}</span> ${w} <b>${s[k].length}</b></li>`).join("")}</ul>`;
const facts = (v) => `<dl class="jb-facts">${[["Hours", v.hours], ["Where", v.where], ["Getting there", v.travel], ["Pay", v.pay]].filter(([, x]) => x).map(([w, x]) => `<div><dt>${w}</dt><dd>${esc(x)}</dd></div>`).join("") || "<div><dt>Details</dt><dd>To confirm</dd></div>"}</dl>`;
function sortView(d, as, s, fx) {
  const v = s.left[0], p = d.prefs ?? [], f = fit(d, as, v), n = s.of - s.left.length;
  const fits = !p.length ? "" : `<div class="jb-fit"><p><b>${f.n} of your ${f.of}</b>${as === "mine" ? " so far. Tap what this job has." : ""}</p>${as === "mine"
    ? `<div class="chips tap" role="group" aria-label="What does ${esc(v.title)} have?">${p.map((x) => tap("has", `${v.id}|${x}`, esc(x), "chip", ` aria-pressed="${has(as, v, x)}"`)).join("")}</div>`
    : `<ul>${p.map((x) => `<li class="${has(as, v, x) ? "on" : ""}"><span aria-hidden="true">${has(as, v, x) ? "✓" : "–"}</span> ${esc(x)}<span class="sr">: ${has(as, v, x) ? "yes" : "no"}</span></li>`).join("")}</ul>`}</div>`;
  return `${top(tagOf(as), "")}${count(s)}${said(fx)}
    <div class="gm-card jb-card${s.left.length > 1 ? " more" : ""}" draggable="true" data-gdrag="${esc(v.id)}" data-key="${esc(v.id)}"><p class="jb-n">Job ${n + 1} of ${s.of}${as === "practice" ? " · made up" : ""}</p><h2 tabindex="-1" data-focus>${esc(v.title)}</h2>${v.employer ? `<p>${esc(v.employer)}</p>` : ""}${facts(v)}${fits}</div>
    <div class="jb-pick" role="group" aria-label="${esc(v.title)}: yes, maybe or no?">${PILES.map(([k, w, i]) => tap("pile", k, `<span aria-hidden="true">${i}</span> ${w}`, `gm-way ${k}`, ` data-gdrop="${k}"`)).join("")}</div>`;
}
function addView(d, as, s, fx, ui) {
  return `${top(tagOf(as), s.of ? "Add another job" : "Add a job you've seen")}<p>From a website, a shop window or a friend.</p>${said(fx)}${ui.addJob()}
    ${s.of ? `<div class="gm-row">${tap("go", "piles", "Back to my jobs")}</div>` : ""}`;
}
function pilesView(d, as, s, fx) {
  const say = s.yes.length ? `${s.yes.length} ${s.yes.length > 1 ? "jobs" : "job"} to go for` : s.maybe.length ? "Some maybes to think about" : "None of these. Good to know.";
  const top3 = as === "practice" && s.yes.length ? MATTERS.map((p) => [p, s.yes.filter((v) => v.fits.includes(p)).length]).filter(([, n]) => n === s.yes.length).slice(0, 3).map(([p]) => p.toLowerCase()) : [];
  const row = (v, k, i) => { const n = doneSteps(d, as, v).length; return `<li class="${k}"><div><b>${esc(v.title)}</b>${k === "yes" ? path(d, as, v, "") : ""}</div>
      ${k === "yes" ? tap("route", v.id, n === STEPS.length ? "See the steps" : n ? "Carry on" : "Get ready to apply", i ? "btn ghost" : "btn", ` aria-label="${n === STEPS.length ? "See the steps for" : n ? "Carry on with" : "Get ready to apply for"} ${esc(v.title)}"`) : ""}${tap("undo", v.id, "Think again", "btn ghost sm", ` aria-label="Think again about ${esc(v.title)}"`)}</li>`; };
  const group = (k, w) => (s[k].length ? `<h3>${w}</h3><ul class="jb-list">${s[k].map((v, i) => row(v, k, i)).join("")}</ul>` : "");
  return `${top(tagOf(as), esc(say))}${said(fx)}${count(s)}
    ${top3.length ? `<p class="gm-say">Your Yes jobs all had: <b>${esc(list(top3))}</b>. Look for that in real adverts.</p>` : ""}
    ${group("yes", "Yes")}${group("maybe", "Maybe")}${group("no", "No")}
    <div class="gm-row">${as === "mine" ? `${s.of < 3 ? tap("add", "", "Add another job", s.yes.length ? "btn ghost" : "btn") : ""}${tap("skip", "", "Back to the job tool")}` : `${tap("open", "mine", "Now try real jobs", s.yes.length ? "btn ghost" : "btn")}${tap("again", "", "Sort them again")}`}${tap("go", "matter", "Change what matters")}</div>`;
}
// Four stones on the way to applying: done, still to do, or where they are now.
function path(d, as, v, now) {
  const got = doneSteps(d, as, v), live = now !== "";
  return `<ol class="jb-path${live ? " big" : ""}"${live ? "" : ` aria-label="${got.length} of ${STEPS.length} steps done"`}>${STEPS.map(([k, w]) => { const c = got.includes(k) ? "on" : k === now ? "now" : "", in_ = `<i aria-hidden="true">${got.includes(k) ? "✓" : ""}</i><span>${w}<span class="sr">${got.includes(k) ? ", done" : ", to do"}</span></span>`;
    return `<li class="${c}">${live ? tap("ask", k, in_, "jb-stone", k === now ? ' aria-current="step"' : "") : in_}</li>`; }).join("")}</ol>`;
}
function routeView(d, as, g, fx, ui) {
  const v = jobsOf(d, as).find((x) => x.id === g.job); if (!v || pileOf(d, as, v) !== "yes") return pilesView(d, as, sorted(d, as), fx);
  const got = doneSteps(d, as, v), r = as === "mine" ? v : d.match.practice.route?.[v.id] ?? {}, st = STEPS.find(([k]) => k === g.ask), todo = later(r), made = as === "practice";
  const head = `${top(tagOf(as), "")}<p class="jb-job">${esc(v.title)}</p>${path(d, as, v, g.ask || "end")}${said(fx)}`;
  if (!st) { const all = got.length === STEPS.length;
    return `${head}<div class="gm-finish"><span class="jb-big" aria-hidden="true">${all ? "✓" : got.length}</span><div><h2 tabindex="-1" data-focus>${all ? (made ? "That's all four steps" : "You've applied. Well done.") : `${got.length} of ${STEPS.length} done`}</h2><p>${all ? (made ? "It was practice, so nothing was sent." : "Your worker will check it was sent.") : todo.length ? `Still to do: ${esc(list(todo.map((x) => x[5])))}.` : "Tap a step to finish it."}</p></div>${all ? '<i class="gm-spark" aria-hidden="true"></i>' : ""}</div>
      ${!made && todo.length ? `<h3>Make it real</h3><ul class="gm-sugg">${suggestions(d).filter((s) => s.job === v.id).map((s) => `<li><span>${esc(s.text)}</span>${ui.suggestBtn(s.key)}</li>`).join("")}</ul>` : ""}
      <div class="gm-end">${made ? tap("open", "mine", "Now try real jobs", "btn") : tap("go", "piles", "See all my jobs", "btn")}</div>${made ? `<div class="gm-row">${tap("go", "piles", "Back to the made-up jobs")}</div>` : ""}`; }
  const [k, , ask, yes] = st, extra = k === "hours" ? facts(v) : k === "cv" ? "<p>One page is fine.</p>" : k === "sent" ? `<p>${made ? "Practice: nothing is sent." : "Send it from your own phone, email or their website. Nothing is sent from here."}</p>`
    : `<label class="label" for="g-msg">Your message. Change any of it.</label><textarea id="g-msg" rows="5" maxlength="600">${esc(r.msg ?? starter(v, ui.first))}</textarea><div class="gm-row"><button type="button" class="btn ghost sm" data-act="gamecopy">Copy it</button></div>`;
  return `${head}<div class="gm-card" data-key="${k}"><h2 tabindex="-1" data-focus>${esc(ask)}</h2>${extra}<div class="gm-end">${tap("done", k, esc(made && k === "sent" ? "Pretend to send it" : yes), "btn")}${tap("later", k, "Not yet")}</div></div><div class="gm-row">${tap("go", "piles", "Back to the piles", "btn ghost sm")}</div>`;
}

// ---------- What goes further ----------
export function suggestions(d) {
  if (!d.match?.mine) return [];
  return real(d).filter((v) => v.state === "short").flatMap((v) => later(v).map(([k]) => { const n = k === "sent" ? "apply" : k; return { key: `game-${v.id}-${k}`, job: v.id, text: NEXT_TEXT[n](v), owner: "tenant", due: n === "apply" ? d.deadline ?? "" : "", kind: n === "apply" ? "application" : "", at: "act-game" }; }));
}
export function lines(d, { first = "They" } = {}) {
  const out = [], G = d.match ?? {}, p = G.practice && sorted(d, "practice"), prefs = (d.prefs ?? []).map((x) => x.toLowerCase());
  if (p && p.left.length < p.of) { const n = MADE_UP.filter((v) => doneSteps(d, "practice", v).length).length, s = `Practised choosing between made-up jobs (practice, not real adverts): ${p.yes.length} yes, ${p.maybe.length} maybe, ${p.no.length} no.${n ? " Practised the steps to apply too. Nothing was sent." : ""}`; out.push({ text: s, back: s }); }
  if (prefs.length && (G.mine || out.length)) out.push({ them: true, text: `What matters most to ${first} in a job: ${list(prefs)}.`, back: `What matters most to you in a job: ${list(prefs)}.` });
  if (!G.mine) return out;
  const m = sorted(d, "mine");
  if (m.maybe.length) out.push({ them: true, text: `${first} put as maybe for now: ${list(m.maybe.map((v) => v.title))}.`, back: `Maybe for now: ${list(m.maybe.map((v) => v.title))}.` });
  // "Sent" for the tracked application is said by its own line (drafted until the worker confirms it), so it is left out here.
  for (const v of m.yes) { const got = STEPS.filter(([k]) => v.steps?.includes(k) && !(k === "sent" && d.app?.vac === v.id)).map(([k, , , , w]) => (k === "sent" ? "they say it is sent (not confirmed by the worker)" : w)), todo = later(v).map((x) => x[5]);
    if (got.length || todo.length) out.push({ text: `Steps to apply for ${v.title}: ${[got.length && list(got), todo.length && `still to ${list(todo)}`].filter(Boolean).join("; ")}.`, back: `Steps to apply for ${v.title}: ${[got.length && list(got).replace("they say", "you say").replace(" (not confirmed by the worker)", ""), todo.length && `still to ${list(todo)}`].filter(Boolean).join("; ")}.` }); }
  return out;
}
export function nextUp(d) {
  const as = d.match.as, g = goOf(d), s = sorted(d, as);
  return g.step === "matter" ? "Pick what matters most, up to 3" : g.step === "route" ? STEPS.find(([k]) => k === g.ask)?.[2] ?? "See how many steps are done" : g.step === "piles" ? (s.yes.length ? `Get ready to apply for ${s.yes[0].title}` : "Think again about a job, or add another") : s.left.length ? `Yes, maybe or no: ${s.left[0].title}?` : "Add a job you've seen";
}
