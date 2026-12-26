// "Find my match": the game inside Look for a job. It fills the screen (activityview.js draws it and hands it each tap).
// Three rounds, one picture: a river with the job on the far side. Round 1: lay down what matters most, up to three stones.
// Round 2: job cards come one at a time and each thing a job has lights its stone; Yes, Maybe or No, and saying what put them
// off changes which card comes next. Round 3: walk across on four steps to applying, with choices on the way.
// With their own jobs it works on the real shortlist: Yes is the shortlist, No is ruled out, and "sent" is still only drafted
// until the worker confirms it. Practice uses made-up jobs and calls, and never touches the shortlist. The note says which is which.
// Saved with the job tool: act.data.job.match = { on, as: "mine"|"practice", mine, practice }; a real job's steps are on the job itself.
import { esc, list, tap, taps } from "./kit.js";
import { tagLine, said } from "./payday.js";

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
// What put them off a job: [id, words, for the note, which cards then come first].
const HOURS = ["Daytime hours", "Part time", "Full time", "Weekends off"];
export const REASONS = [["far", "Too far", "too far", (v) => v.fits?.["Near home"] || v.fits?.includes?.("Near home")], ["hours", "The hours", "the hours", (v, p) => { const w = p.filter((x) => HOURS.includes(x)); return (w.length ? w : ["Daytime hours"]).every((x) => v.fits?.[x] || v.fits?.includes?.(x)); }],
  ["work", "The work", "the kind of work", null], ["just", "Just not for me", "", null]];
// Practice only: what happens after a step. [words, what is said back, "leave" = put the job back]
export const TWISTS = {
  hours: { what: "They text: can you start an hour earlier?", ways: [["Yes, that's fine", "Good. You told them what works."], ["Ask to keep the time", "They say that's OK."], ["It's not for me", "Fine. That's good to know early.", "leave"]] },
  msg: { what: "They ring back, and you miss it.", ways: [["Ring them back", "You get through. They want your details."], ["Send a text", "They text back. They want your details."], ["Ask my worker to help me ring", "You ring together. They want your details."]] },
  sent: { what: "They reply: can you come in for a chat?", ways: [["Say yes to a day", "That's a day agreed."], ["Ask what to bring", "Good question. They tell you."], ["Ask my worker to come along", "You plan it together."]] },
};
// The words for an agreed action about one job (activity.js uses the same ones for "What next for this job?").
export const NEXT_TEXT = { apply: (v) => `Apply for ${v.title}`, hours: (v) => `Ask ${v.employer || "them"} about the hours for ${v.title}`, journey: (v) => `Check the journey to ${v.employer || v.title}`, cv: (v) => `Get my CV ready for ${v.title}`, msg: (v) => `Write my message for ${v.title}` };

// ---------- The rules ----------
// Shortlist, rule out or clear a real job: the application follows the shortlist (the job tool uses this too).
export function setState(d, v, state) {
  v.state = state; d.app ??= {}; if (state !== "out") delete v.no;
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
  return { yes: by("yes"), maybe: by("maybe"), no: by("no"), left: deck(d, as, by("")), of: jobs.length };
}
// After a No, the cards that answer what put them off come first.
function deck(d, as, jobs) { const off = d.match?.[as]?.off, r = REASONS.find(([k]) => k === off)?.[3], p = d.prefs ?? []; return r ? [...jobs.filter((v) => r(v, p)), ...jobs.filter((v) => !r(v, p))] : jobs; }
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
    if (p.length >= 3) return "Three stones is plenty. Take one up first."; p.push(v); return `${v}: that's stone ${p.length} of 3.`; }
  if (k === "go" && ["matter", "sort", "piles"].includes(v)) { const s = sorted(d, as); g.step = v === "sort" && s.of && !s.left.length ? "piles" : v; g.fork = g.twist = ""; return true; }
  if (k === "add") return (g.step = "add"), true;
  if (k === "again" && as === "practice") return (G.practice = { step: "sort", got: {}, route: {} }), "The cards are back. Have another go.";
  const job = (id) => jobsOf(d, as).find((x) => x.id === id);
  if (k === "has" && as === "mine") { const [id, p] = v.split("|"), x = job(id); if (!x || !(d.prefs ?? []).includes(p)) return; (x.fits ??= {})[p] = !x.fits[p]; const f = fit(d, as, x); return `${x.fits[p] ? "Yes" : "Not"}: ${p.toLowerCase()}. It has ${f.n} of your ${f.of}.`; }
  if (k === "drop") { const [id, pile] = v.split("|"); if (g.step === "sort" && sorted(d, as).left[0]?.id === id) return on("pile", pile, d, { by, first }); if (g.step === "matter" && pile === "sign" && !d.prefs?.includes(id)) return on("matter", id, d); return; }
  // What put them off: it is on the note for a real job, and the next card answers it if one can.
  if (k === "why" && g.asked) { const r = REASONS.find(([id]) => id === v), x = job(g.asked); if (!r || !x) return; g.asked = "";
    if (as === "mine") x.no = r[2] && v; else (g.no ??= {})[x.id] = v;
    g.off = v; const s = sorted(d, as), n = s.left[0]; if (!n) g.step = "piles";
    return n && r[3]?.(n, d.prefs ?? []) ? (v === "far" ? "OK. A nearer one next." : "OK. One with better hours next.") : "OK. Good to know."; }
  if (k === "pile" && g.step === "sort" && !g.asked) { const x = sorted(d, as).left[0]; if (!x || !PILES.some(([p]) => p === v)) return;
    file(d, as, x, v, by); const f = fit(d, as, x); if (v === "no") { g.asked = x.id; return `Not ${x.title}. That helps too.`; } if (!sorted(d, as).left.length) g.step = "piles";
    return v === "yes" ? `${x.title} is a Yes.${f.n ? ` It has ${f.n} of your ${f.of}.` : ""}` : `${x.title} is a Maybe. You can come back to it.`; }
  if (k === "undo") { const x = job(v); if (!x || !pileOf(d, as, x)) return; file(d, as, x, "", by); g.step = "sort"; g.asked = ""; return `${x.title} is back on the cards.`; }
  if (k === "route") { const x = job(v); if (!x || pileOf(d, as, x) !== "yes") return; const got = doneSteps(d, as, x); g.job = v; g.fork = g.twist = ""; g.ask = STEPS.find(([s]) => !got.includes(s))?.[0] ?? ""; g.step = "route"; return `Off you go: ${x.title}.`; }
  const x = g.step === "route" && job(g.job); if (!x) return;
  const r = stepsOf(d, as, x), nextAsk = (s) => STEPS[STEPS.findIndex(([y]) => y === s) + 1]?.[0] ?? "";
  const leave = () => { file(d, as, x, "no", by); if (as === "mine") x.no = "hours"; else (g.no ??= {})[x.id] = "hours"; g.step = "piles"; g.fork = g.twist = ""; };
  if (k === "twist" && g.twist) { const w = TWISTS[g.twist].ways[v]; if (!w) return; const was = g.twist; g.twist = ""; if (w[2]) { leave(); return w[1]; } g.ask = nextAsk(was); return w[1]; }
  if (k === "ask" && STEPS.some(([s]) => s === v)) return (g.ask = v), (g.fork = g.twist = ""), true;
  // The hours don't work: ask about others (a step to agree), go for it anyway, or leave this job.
  if (k === "fork" && g.ask === "hours") { if (v === "open") return (g.fork = "hours"), "OK. What would you like to do?"; if (!g.fork) return; g.fork = "";
    if (v === "leave") { leave(); return `OK. ${x.title} goes in the No pile.`; } return v === "ask" ? on("later", "hours", d) && "Good idea. That stays on your list." : v === "keep" ? on("done", "hours", d) : undefined; }
  if ((k === "done" || k === "later") && STEPS.some(([s]) => s === v)) {
    r.steps = (r.steps ?? []).filter((s) => s !== v); r.later = (r.later ?? []).filter((s) => s !== v);
    (k === "done" ? r.steps : r.later).push(v); g.fork = "";
    if (as === "practice" && k === "done" && TWISTS[v]) g.twist = v; else g.ask = nextAsk(v);
    if (as === "mine") follow(d, x);
    const n = r.steps.length, w = STEPS.find(([s]) => s === v)[4]; return k === "later" ? "That's fine. It stays on your list." : `${as === "practice" && v === "sent" ? "Practice: nothing was sent" : w[0].toUpperCase() + w.slice(1)}. ${n} of ${STEPS.length} done.`;
  }
}
function file(d, as, x, pile, by) {
  const g = d.match[as];
  if (as === "practice") { if (pile) g.got[x.id] = pile; else delete g.got[x.id]; if (g.no) delete g.no[x.id]; return; }
  setState(d, x, { yes: "short", no: "out" }[pile] ?? ""); x.by = by;
  g.maybe = (g.maybe ?? []).filter((id) => id !== x.id); if (pile === "maybe") g.maybe.push(x.id);
}
export function input(d, id, value) {
  const g = goOf(d), x = id === "g-msg" && g && jobsOf(d, d.match.as).find((y) => y.id === g.job); if (!x) return false;
  stepsOf(d, d.match.as, x).msg = value; return true;
}
// A job advert was just added in the game: on to sorting it.
export const added = (d) => { const g = d.match?.on && goOf(d); if (g?.step === "add") g.step = "sort"; };
export const at = (d) => { const g = d.match?.on && goOf(d); return !g ? "board" : `${d.match.as}:${g.step}${g.step === "sort" ? (g.asked ? `no${g.asked}` : sorted(d, d.match.as).left[0]?.id ?? "none") : g.step === "route" ? `${g.job}${g.ask}${g.fork ?? ""}${g.twist ?? ""}` : ""}`; };
export const screen = at;
// Where they stand and which stones are lit just before a tap, so the picture moves from there.
export const before = (d) => { const g = d.match?.on && goOf(d); return g ? { as: d.match.as, step: g.step, n: (d.prefs ?? []).length, s: sorted(d, d.match.as), walk: g.step === "route" ? walkOf(d, d.match.as, g) : 0, job: g.job } : null; };

// ---------- The picture: a river, stepping stones, and the job on the far side ----------
const LEFT = 18, SPAN = 58; // the near bank and the water, as a share of the picture
const spot = (i, n) => (i < 0 ? LEFT - 3 : i >= n ? 88 : LEFT + (SPAN * (i + 0.5)) / n);
const lastDone = (got) => STEPS.reduce((t, [k], i) => (got.includes(k) ? i : t), -1);
function walkOf(d, as, g) { const v = jobsOf(d, as).find((x) => x.id === g.job), got = v ? doneSteps(d, as, v) : []; return spot(got.length === STEPS.length && !g.twist ? STEPS.length : lastDone(got), STEPS.length); }
// stones: [{ words, on, now, html }]. walk / from: where the person is and was (percent across). open: the door.
const river = (stones, { walk = spot(-1), from = walk, open = false, drop = "" } = {}) => `<div class="jb-river${open ? " open" : ""}"${drop ? ` data-gdrop="${drop}"` : ""}><div class="jb-water" aria-hidden="true">
    <svg class="art jb-home" viewBox="0 0 60 80"><path class="jb-bank" d="M-99 60H54l18 60H-99z"/><path class="p" d="M8 34h34v26H8z"/><path class="b" d="M3 36L25 14l22 22z"/><path class="o" d="M20 60V46h10v14"/></svg>
    <svg class="art jb-door" viewBox="0 0 70 80"><path class="jb-bank" d="M8 60h160v60H-10z"/><path class="p" d="M14 16h50v44H14z"/><path class="b" d="M10 8h58v10H10z"/><path class="c jb-way" d="M30 30h18v30H30z"/><path class="o" d="M20 28h5M54 28h5M20 40h5M54 40h5"/></svg>
    <span class="jb-walk" style="--to:${walk}%;--from:${from}%"><svg class="art" viewBox="0 0 30 52"><path class="i" d="M10 36h4v14h-4zM16 36h4v14h-4z"/><rect class="jb-coat" x="6" y="19" width="18" height="20" rx="8"/><circle class="b" cx="15" cy="10" r="7.500"/></svg></span></div>
  ${stones.length ? `<ol class="jb-stones" style="--n:${stones.length}">${stones.map((s) => `<li class="${s.on ? "on" : ""}${s.now ? " now" : ""}${s.fresh ? " fresh" : ""}">${s.html ?? `<i aria-hidden="true">${s.on ? "✓" : ""}</i><span>${s.words}${s.sr ? `<span class="sr">${s.sr}</span>` : ""}</span>`}</li>`).join("")}</ol>` : ""}</div>`;
const rounds = (n) => `<ol class="gm-road jb-rounds" aria-label="Rounds">${["What matters", "Sort the jobs", "Get ready"].map((w, i) => `<li class="${i < n ? "on" : ""}${i === n ? " here" : ""}"${i === n ? ' aria-current="step"' : ""}><i aria-hidden="true">${i < n ? "✓" : i + 1}</i><span>${w}</span></li>`).join("")}</ol>`;
const tagOf = (as) => (as === "practice" ? "Practice. The jobs and calls are made up." : "Your own jobs");
const topOf = (as, n) => `${tagLine(tagOf(as))}${rounds(n)}`;

export function start(d) {
  const G = d.match ?? {}, some = G.mine || G.practice;
  return `<section class="gm-start" id="act-game" tabindex="-1" aria-labelledby="gm-h"><span class="jb-deck" aria-hidden="true"><i></i><i></i><i>✓</i></span><div><h2 id="gm-h">Find my match</h2><p>A game in three rounds. Say what matters, sort the job cards, then cross the river to apply.</p></div>
    <div class="gm-go">${tap("open", "mine", G.mine ? "Carry on with my game" : "Play with my jobs", some ? "btn ghost" : "btn")}${tap("open", "practice", G.practice ? "Back to practice" : "Practise with made-up jobs")}</div></section>
    <h2 class="gm-or">Or use the job tool</h2>`;
}
export function view(d, ui) {
  const as = d.match.as, g = goOf(d), s = sorted(d, as), b = ui.fx?.before, fx = { msg: ui.fx?.msg, b: b?.as === as && b.step === g.step ? b : null };
  const body = g.step === "matter" ? matterView(d, as, fx) : g.step === "piles" ? pilesView(d, as, s, fx, ui) : g.step === "route" ? routeView(d, as, g, s, fx, ui) : g.asked && g.step === "sort" ? whyView(d, as, g, s, fx) : g.step === "add" || !s.left.length ? addView(d, as, s, fx, ui) : sortView(d, as, s, fx);
  return `<section class="gm gm-job" id="act-game" tabindex="-1" aria-label="Find my match">${body}</section>`;
}
function matterView(d, as, fx) {
  const p = d.prefs ?? [];
  return `${topOf(as, 0)}<div class="jb-scene">${river([0, 1, 2].map((i) => (p[i] ? { words: esc(p[i]), on: true, fresh: fx.b && i === p.length - 1 && p.length > fx.b.n } : { words: "" })), { drop: "sign" })}</div>${said(fx)}
    <div class="gm-table"><h2 tabindex="-1" data-focus>What matters most to you?</h2><p class="gm-hint">Pick up to 3. Each one is a stone to the right job.</p>
    <ul class="gm-hand two">${MATTERS.map((x) => `<li>${tap("matter", x, `<b>${esc(x)}</b>`, "gm-hold", ` aria-pressed="${p.includes(x)}" data-gdrag="${esc(x)}"`)}</li>`).join("")}</ul>
    <div class="gm-end">${tap("go", "sort", p.length ? "Show me the jobs" : "Skip this. Show me the jobs", "btn")}</div></div>`;
}
const facts = (v) => `<dl class="jb-facts">${[["Hours", v.hours], ["Where", v.where], ["Getting there", v.travel], ["Pay", v.pay]].filter(([, x]) => x).map(([w, x]) => `<div><dt>${w}</dt><dd>${esc(x)}</dd></div>`).join("") || "<div><dt>Details</dt><dd>To confirm</dd></div>"}</dl>`;
const piles = (s, live, b) => `<div class="jb-pick${live ? "" : " still"}"${live ? ` role="group" aria-label="${esc(s.left[0].title)}: yes, maybe or no?"` : ' role="group" aria-label="Sorted so far"'}>${[...PILES].reverse().map(([k, w, i]) => { const n = s[k].length, more = () => (b && n > b.s[k].length ? " fresh" : ""), in_ = `<span class="jb-stack n${Math.min(3, n)}" aria-hidden="true"><i></i><i></i><i>${n || i}</i></span><b>${w}</b><span class="sr">, ${n} so far</span>`; return live ? tap("pile", k, in_, `gm-place ${k}${more(k)}`, ` data-gdrop="${k}"`) : `<div class="gm-place ${k}${more(k)}">${in_}</div>`; }).join("")}</div>`;
const matchRiver = (d, as, v) => { const p = d.prefs ?? []; return river(p.map((x) => { const on = has(as, v, x); return as === "mine" ? { on, html: tap("has", `${v.id}|${x}`, `<i aria-hidden="true">${on ? "✓" : ""}</i><span>${esc(x)}</span>`, "jb-stone", ` aria-pressed="${on}"`) } : { words: esc(x), on, sr: on ? ": yes" : ": no" }; })); };
function sortView(d, as, s, fx) {
  const v = s.left[0], f = fit(d, as, v), n = s.of - s.left.length;
  return `${topOf(as, 1)}<div class="jb-scene">${matchRiver(d, as, v)}${f.of ? `<p class="jb-fit">${f.n || as === "practice" ? `<b>${f.n} of your ${f.of}</b>` : ""}${as === "mine" ? `${f.n ? " so far. " : ""}Tap a stone if this job has it.` : f.n === f.of ? ". All the way across!" : ""}</p>` : ""}</div>${said(fx)}
    <div class="gm-table"><div class="gm-card jb-card${s.left.length > 1 ? " more" : ""}" data-gdrag="${esc(v.id)}" data-key="${esc(v.id)}"><p class="jb-n">Job ${n + 1} of ${s.of}${as === "practice" ? " · made up" : ""}</p><h2 tabindex="-1" data-focus>${esc(v.title)}</h2>${v.employer ? `<p>${esc(v.employer)}</p>` : ""}${facts(v)}</div>
    ${piles(s, true, fx.b)}</div>`;
}
function whyView(d, as, g, s, fx) {
  const v = jobsOf(d, as).find((x) => x.id === g.asked);
  return `${topOf(as, 1)}<div class="jb-scene">${v ? matchRiver(d, "practice", as === "mine" ? { ...v, fits: Object.keys(v.fits ?? {}).filter((k) => v.fits[k]) } : v) : ""}</div>${said(fx)}
    <div class="gm-table"><div class="gm-card gm-turn"><h2 tabindex="-1" data-focus>What put you off?</h2><p class="gm-hint">It helps choose the next card.</p><div class="gm-ways">${REASONS.map(([k, w]) => tap("why", k, `<span>${w}</span>`, "gm-way")).join("")}</div></div>${piles(s, false, fx.b)}</div>`;
}
function addView(d, as, s, fx, ui) {
  return `${topOf(as, 1)}<div class="jb-scene">${river((d.prefs ?? []).map((x) => ({ words: esc(x) })))}</div>${said(fx)}<div class="gm-table"><h2 tabindex="-1" data-focus>${s.of ? "Add another job" : "Add a job you've seen"}</h2><p class="gm-hint">From a website, a shop window or a friend. It becomes a card.</p>${ui.addJob()}
    ${s.of ? `<div class="gm-row">${tap("go", "piles", "Back to my jobs")}</div>` : ""}</div>`;
}
function pilesView(d, as, s, fx, ui) {
  const say = s.yes.length ? `${s.yes.length} ${s.yes.length > 1 ? "jobs" : "job"} to go for` : s.maybe.length ? "Some maybes to think about" : "None of these. Good to know.";
  const top3 = as === "practice" && s.yes.length > 1 ? MATTERS.map((p) => [p, s.yes.filter((v) => v.fits.includes(p)).length]).filter(([, n]) => n === s.yes.length).slice(0, 3).map(([p]) => p.toLowerCase()) : [];
  const row = (v, k, i) => { const n = doneSteps(d, as, v).length, f = fit(d, as, v); return `<li class="${k}"><div><b>${esc(v.title)}</b>${(f.of && (f.n || as === "practice")) || n ? `<span class="jb-dots">${f.of && (f.n || as === "practice") ? `${f.n} of your ${f.of}` : ""}${n ? `${f.of && (f.n || as === "practice") ? " · " : ""}${n} of ${STEPS.length} steps done` : ""}</span>` : ""}</div>
      ${k === "yes" ? tap("route", v.id, n === STEPS.length ? "See the steps" : n ? "Carry on" : "Go for this one", i ? "btn ghost" : "btn", ` aria-label="${n === STEPS.length ? "See the steps for" : n ? "Carry on with" : "Go for"} ${esc(v.title)}"`) : ""}${tap("undo", v.id, "Think again", "btn ghost sm", ` aria-label="Think again about ${esc(v.title)}"`)}</li>`; };
  const group = (k, w) => (s[k].length ? `<h3>${w}</h3><ul class="jb-list">${s[k].map((v, i) => row(v, k, i)).join("")}</ul>` : "");
  return `${topOf(as, s.yes.length ? 2 : 1)}<div class="jb-scene">${piles(s, false, ui.fx?.before?.as === as ? ui.fx.before : null)}</div>${said(fx)}<div class="gm-table"><h2 tabindex="-1" data-focus>${esc(say)}</h2>${s.yes.length > 1 ? '<p class="gm-hint">Which one first?</p>' : ""}
    ${top3.length ? `<p class="gm-hint">Your Yes jobs all had: <b>${esc(list(top3))}</b>. Look for that in real adverts.</p>` : ""}
    ${group("yes", "Yes")}${group("maybe", "Maybe")}${group("no", "No")}
    <div class="gm-row">${as === "mine" ? `${s.of < 3 ? tap("add", "", "Add another job", s.yes.length ? "btn ghost" : "btn") : ""}${tap("skip", "", "Back to the job tool")}` : `${tap("open", "mine", "Now play with real jobs", s.yes.length ? "btn ghost" : "btn")}${tap("again", "", "Play again")}`}${tap("go", "matter", "Change what matters")}</div></div>`;
}
function routeView(d, as, g, s, fx, ui) {
  const v = jobsOf(d, as).find((x) => x.id === g.job); if (!v || pileOf(d, as, v) !== "yes") return pilesView(d, as, s, fx, ui);
  const got = doneSteps(d, as, v), r = as === "mine" ? v : d.match.practice.route?.[v.id] ?? {}, st = STEPS.find(([k]) => k === g.ask), todo = later(r), made = as === "practice", all = got.length === STEPS.length, tw = g.twist && TWISTS[g.twist];
  const walk = walkOf(d, as, g), from = fx.b?.job === g.job ? fx.b.walk : walk;
  const pic = river(STEPS.map(([k, w]) => ({ on: got.includes(k), now: k === g.ask && !tw, html: tap("ask", k, `<i aria-hidden="true">${got.includes(k) ? "✓" : ""}</i><span>${w}<span class="sr">${got.includes(k) ? ", done" : ", to do"}</span></span>`, "jb-stone", k === g.ask && !tw ? ' aria-current="step"' : "") })), { walk, from, open: all && !tw });
  const head = `${topOf(as, 2)}<div class="jb-scene"><p class="jb-job">${esc(v.title)}</p>${pic}${all && !tw ? '<i class="gm-spark" aria-hidden="true"></i><i class="gm-spark b" aria-hidden="true"></i>' : ""}</div>${said(fx)}`;
  if (tw) return `${head}<div class="gm-table"><div class="gm-card gm-turn"><span class="gm-pretend">Pretend</span><h2 tabindex="-1" data-focus>${esc(tw.what)}</h2><div class="gm-ways">${tw.ways.map(([w], i) => tap("twist", String(i), `<span>${esc(w)}</span>`, "gm-way")).join("")}</div></div></div>`;
  if (!st) { const f = fit(d, as, v), more = s.yes.find((x) => x.id !== v.id && doneSteps(d, as, x).length < STEPS.length);
    return `${head}<div class="gm-table"><div class="gm-finish${all ? "" : " part"}"><h2 tabindex="-1" data-focus>${all ? (made ? "You made it across" : "You've applied. Well done.") : `${got.length} of ${STEPS.length} done`}</h2><p>${all ? (made ? "That's all four steps. It was practice, so nothing was sent." : "Your worker will check it was sent.") : todo.length ? `Still to do: ${esc(list(todo.map((x) => x[5])))}.` : "Tap a stone to finish it."}</p>${f.n ? `<p class="act-small">This job had ${f.n} of the ${f.of} things you picked.</p>` : ""}</div>
      ${!made && todo.length ? `<h3>Steps you could agree</h3><ul class="gm-sugg">${suggestions(d).filter((x) => x.job === v.id).map((x) => `<li><span>${esc(x.text)}</span>${ui.suggestBtn(x.key)}</li>`).join("")}</ul>` : ""}
      <div class="gm-end">${made ? tap("open", "mine", "Now play with real jobs", "btn") : tap("go", "piles", "See all my jobs", "btn")}</div><div class="gm-row">${more ? tap("route", more.id, `Next: ${esc(more.title)}`) : ""}${made ? tap("go", "piles", "Back to the made-up jobs") : ""}</div></div>`; }
  const [k, , ask, yes] = st;
  if (g.fork) return `${head}<div class="gm-table"><div class="gm-card gm-turn"><h2 tabindex="-1" data-focus>The hours don't work. What now?</h2><div class="gm-ways">${[["ask", "Ask about other hours"], ["keep", "Go for it anyway"], ["leave", "Leave this job"]].map(([x, w]) => tap("fork", x, `<span>${w}</span>`, "gm-way")).join("")}</div></div></div>`;
  const extra = k === "hours" ? facts(v) : k === "cv" ? "<p>One page is fine.</p>" : k === "sent" ? `<p>${made ? "Practice: nothing is sent." : "Send it from your own phone, email or their website. Nothing is sent from here."}</p>`
    : `<label class="label" for="g-msg">Your message. Change any of it.</label><textarea id="g-msg" rows="4" maxlength="600">${esc(r.msg ?? starter(v, ui.first))}</textarea><div class="gm-row"><button type="button" class="btn ghost sm" data-act="gamecopy">Copy it</button></div>`;
  return `${head}<div class="gm-table"><div class="gm-card" data-key="${k}"><h2 tabindex="-1" data-focus>${esc(ask)}</h2>${extra}<div class="gm-end">${tap("done", k, esc(made && k === "sent" ? "Pretend to send it" : yes), "btn")}${tap("later", k, "Not yet")}${k === "hours" ? tap("fork", "open", "They don't work for me") : ""}</div></div><div class="gm-row gm-less">${tap("go", "piles", "Back to the piles", "btn ghost sm")}</div></div>`;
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
  const why = m.no.map((v) => [v.title, REASONS.find(([k]) => k === v.no)?.[2]]).filter(([, w]) => w);
  if (why.length) out.push({ them: true, text: `What put ${first} off: ${list(why.map(([t, w]) => `${t} (${w})`))}.`, back: `What put you off: ${list(why.map(([t, w]) => `${t} (${w})`))}.` });
  // "Sent" for the tracked application is said by its own line (drafted until the worker confirms it), so it is left out here.
  for (const v of m.yes) { const got = STEPS.filter(([k]) => v.steps?.includes(k) && !(k === "sent" && d.app?.vac === v.id)).map(([k, , , , w]) => (k === "sent" ? "they say it is sent (not confirmed by the worker)" : w)), todo = later(v).map((x) => x[5]);
    if (got.length || todo.length) out.push({ text: `Steps to apply for ${v.title}: ${[got.length && list(got), todo.length && `still to ${list(todo)}`].filter(Boolean).join("; ")}.`, back: `Steps to apply for ${v.title}: ${[got.length && list(got).replace("they say", "you say").replace(" (not confirmed by the worker)", ""), todo.length && `still to ${list(todo)}`].filter(Boolean).join("; ")}.` }); }
  return out;
}
export function nextUp(d) {
  const as = d.match.as, g = goOf(d), s = sorted(d, as);
  return g.asked && g.step === "sort" ? "Say what put you off" : g.step === "matter" ? "Pick what matters most, up to 3" : g.step === "route" ? STEPS.find(([k]) => k === g.ask)?.[2] ?? "See how many steps are done" : g.step === "piles" ? (s.yes.length ? `Get ready to apply for ${s.yes[0].title}` : "Think again about a job, or add another") : s.left.length ? `Yes, maybe or no: ${s.left[0].title}?` : "Add a job you've seen";
}
