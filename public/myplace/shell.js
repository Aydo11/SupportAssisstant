// My Place: the page that joins the parts. The flat, the practice week (engine.js + week.js) and the way into My real plan,
// the support cards, the kitchen and sign-in. Anyone can open it and practise with no sign-in. Practice choices stay on this
// phone (localStorage) and are never sent anywhere: the only calls are the ones in API below.
import { week, withFigures, draftFor } from "/myplace/week.js";
import { replay, options, lines, fill, facts, fits, compare, pounds } from "/myplace/engine.js";
import { mountFlat, small, SPOTS, LAMPS, PRINTS } from "/myplace/flat.js";
import { openWorld } from "/myplace/world.js";

const API = { home: "/api/my/home", prefs: "/api/my/prefs", plan: "/api/my/plan", out: "/api/logout", links: "/api/support-links" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const $ = (q) => document.querySelector(q);
const main = $("#mp-main"), wide = matchMedia("(min-width: 900px)"), dark = matchMedia("(prefers-color-scheme: dark)");
const say = (text) => { const el = $("#mp-say"); el.textContent = ""; setTimeout(() => { el.textContent = text; }, 60); };

// Light or dark: what they picked in Pathway on this device, or what the phone is set to.
const paintTheme = () => { let t = ""; try { t = localStorage.getItem("theme"); } catch { /* use the phone's */ } document.documentElement.dataset.theme = t || (dark.matches ? "dark" : "light"); };
paintTheme(); dark.addEventListener("change", paintTheme);

const ICONS = { tick: "m5 13 4 4L19 7", back: "m14 6-6 6 6 6", go: "m9 5 7 7-7 7", rewind: "M4 5v5h5M5 10a8 8 0 1 1-1 5", change: "M4 8h15l-3-3M20 16H5l3 3", clue: "M9.5 18h5M10.5 21h3M8 14a6 6 0 1 1 8 0c-.8.7-1 1.300-1 2H9c0-.7-.2-1.300-1-2z", keep: "M6 3h12v18l-6-4-6 4z", note: "M12 11v6M12 7.500v.1M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0z", pencil: "M4 20l1-4L16 5l3 3L8 19z" };
const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`;
// kind: "main" (one in view), "quiet", "go" (a full-width way on), or a plain button.
const btn = (act, label, { v = "", kind = "", i = "" } = {}) => `<button type="button" class="${kind === "quiet" ? "mp-quiet" : `mp-btn${kind ? ` mp-${kind}` : ""}`}" data-do="${act}" data-v="${esc(v)}">${i ? icon(i) : ""}<span>${esc(label)}</span>${kind === "go" ? icon("go") : ""}</button>`;
const list = (items) => (items.length ? `<ul class="mp-lines">${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "");

// ---------- What is kept on this phone ----------
const KEY = "my-place";
let me = {};
try { me = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { /* blocked or broken: start fresh */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); return true; } catch { return false; } };

// ---------- The server: only for someone signed in, and the public support links ----------
let home = null; // the answer of /api/my/home, or null for a visitor
async function post(path, body) {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "That didn't save. Try again."), { status: res.status });
  return data;
}
const goal = () => (home ? home.goal : me.goal) || "";
const matters = () => (home ? home.prefs?.matters : me.matters) || [];
async function saveGoal(text, likes = matters()) {
  if (!home) { me.goal = text; me.matters = likes; keep(); return; }
  const prefs = { ...home.prefs, matters: likes };
  try { await post(API.prefs, { prefs, goal: text }); Object.assign(home, { prefs, goal: text }); } catch (e) { say(e.message); throw e; }
}
let linkRows = null;
const links = async () => (linkRows ??= (await (await fetch(API.links)).json()).links);
const ukDay = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso ?? "") ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "not known");
const web = (url) => (/^https:\/\//.test(url ?? "") ? url : "");
// "Where this comes from": filled from the support links list when it is opened (or at once, for an official page to go to).
const sources = (ids, open = false) => (ids?.length ? `<details class="mp-from" data-src="${esc(ids.join(" "))}"${open ? " open" : ""}><summary>${open ? "The official page" : "Where this comes from"}</summary><div class="mp-from-in"><p>Loading…</p></div></details>` : "");
async function fillSources(d) {
  if (d.dataset.done || !d.open) return;
  const into = d.querySelector(".mp-from-in");
  try {
    const all = await links(), rows = d.dataset.src.split(" ").map((id) => all.find((l) => l.id === id)).filter((l) => l && web(l.url));
    if (!rows.length) throw new Error("none");
    into.innerHTML = `<ul>${rows.map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.title)}<span class="mp-sr"> (opens a new tab)</span></a><span>${esc(l.publisher)}</span><span>For ${esc((l.nations ?? []).join(", ") || "the UK")}</span><span>Checked ${esc(ukDay(l.checked))}</span></li>`).join("")}</ul>`;
    d.dataset.done = "1";
  } catch { linkRows = null; into.innerHTML = '<p>Sources can\'t be shown right now. Everything else still works. <a href="/support.html">Support and trusted information</a> may have them.</p>'; }
}
main.addEventListener("toggle", (e) => { if (e.target.matches?.(".mp-from")) fillSources(e.target); }, true);

// ---------- The practice week ----------
let sc = week, copied = false; // copied: practising with a copy of their own figures (kept in memory only, never on the phone)
let run = null, state = null, tried = {}, split = null, twist = "", clue = false; // run: { surprise, picks }
const ORDER = ["Tuesday", "Wednesday", "Thursday", "Friday"];
const compute = () => { state = replay(sc, run.surprise, run.picks); };
const store = () => { if (copied) return; me.week = run; keep(); };
const load = () => { try { run = me.week ?? null; if (run) compute(); else state = null; } catch { run = state = null; delete me.week; } };
load();
const step = () => sc.steps[state.step];
const playing = () => !!run && state.step !== "end";
function startWeek(next = false) {
  const names = Object.keys(sc.surprises);
  if (next) me.plays = (me.plays ?? 0) + 1;
  run = { surprise: names[(me.plays ?? 0) % names.length], picks: [] }; tried = {}; split = null; twist = ""; clue = false; compute(); store();
}
function choose(pick) {
  run.picks.push(pick);
  try { compute(); } catch (e) { run.picks.pop(); compute(); throw e; }
  split = null; twist = ""; clue = false; store();
}
// Rewind: drop that choice and everything after it. What was tried is remembered only to compare the two.
function rewindTo(i) {
  state.log.slice(i).forEach((e) => { if (!e.moved) tried[e.step] = e; });
  run.picks = run.picks.slice(0, i); compute(); split = null; twist = ""; clue = false; store();
}
const was = (id) => tried[id] ?? (sc.steps[id].compareTo && state.log.find((e) => e.step === sc.steps[id].compareTo)) ?? null;

// ---------- The scene ----------
const stage = document.createElement("div"), scene = document.createElement("div"), panel = document.createElement("div"), markers = document.createElement("div");
stage.className = "mp mp-stage"; scene.className = "mp-scene"; panel.className = "mp mp-panel"; markers.className = "mp-marks";
stage.append(scene); main.append(stage, panel);
const flat = mountFlat(scene); scene.append(markers);
const PLACES = [["kitchen", "Kitchen cupboard", "See what's in, and cook", "Kitchen"], ["calendar", "Calendar", "Practise a week"], ["wallet", "Wallet and notebook", "My real plan", "Wallet"], ["phone", "Phone", "Practise a call, or keep a question"], ["door", "Front door", "Plan a journey"], ["noticeboard", "Noticeboard", "My goal and next step"]];
function look(place = "", { map = false, asStep = false, extra = {} } = {}) {
  const inWeek = !!state && view.name !== "flat" || playing(), st = playing() ? step() : null, day = st ? ORDER.indexOf(st.day) : inWeek ? 3 : 0, hour = new Date().getHours(), f = state?.flags ?? {};
  const s = { day, evening: st ? !!st.evening : hour >= 18 || hour < 6, rain: inWeek && run.surprise === "bus" && day >= 1, food: inWeek && day >= 1, phone: st?.place === "phone", ticket: inWeek && !!f.ticket, lamp: me.lamp, print: me.print, ...extra };
  flat.show({ ...s, bus: !(s.rain && f.busOff) }, place, asStep && !wide.matches ? { w: 150, h: 84 } : null);
  stage.dataset.light = s.evening ? "evening" : s.rain ? "rain" : "day";
  scene.classList.toggle("is-map", map); stage.hidden = !!me.list && map;
  const now = playing() ? step().place : "";
  markers.innerHTML = map ? PLACES.map(([k, name, , tag = name]) => `<button type="button" class="mp-tag${k === now ? " is-next" : ""}" data-do="place" data-v="${k}" style="left:${SPOTS[k].at[0]}%;top:${SPOTS[k].at[1]}%"><span>${tag}</span>${k === now ? '<i class="mp-sr"> (next in your practice week)</i>' : ""}</button>`).join("") : "";
}

// ---------- Drawing ----------
let view = { name: "start" }, part = null;
const title = (text) => `<h1 class="mp-h" id="mp-h" tabindex="-1">${esc(text)}</h1>`;
const back = (label = "Back to the flat", act = "home") => `<button type="button" class="mp-back" data-do="${act}">${icon("back")}${label}</button>`;
const chip = (day = "") => `<p class="mp-where"><span class="mp-label mp-is-practice">${icon("pencil")}Practice</span> ${esc(day || (copied ? "A copy of your figures. Your real plan won't change." : "Everything here is made up."))}</p>`;
const toGame = () => btn("game", "Play this in the flat", { kind: "quiet" });
const about = () => esc(lines(sc.about, replay(sc, Object.keys(sc.surprises)[0], [])).join(" "));

const STARTS = [["money", "Make my money last until I'm next paid", "wallet", "Open My real plan"], ["cook", "Shop and cook something I'll enjoy", "kitchen", "Open the kitchen cupboard"], ["appt", "Get to an appointment", "calendar", "Practise a week with an appointment in it"], ["confident", "Feel more confident doing something myself", "calendar", "Practise a week first"]];
const MATTERS = ["Visiting family", "Seeing friends", "The gym", "Cooking food I know", "Time on my own"];
const firstStep = () => { const s = STARTS.find(([, w]) => w === goal()); return s ? btn("place", s[3], { v: s[2], kind: "main" }) : btn("card", "Write one thing to try", { kind: "main" }); };

const V = {
  start: () => `${title("What would make this week easier?")}<p class="mp-lead">Pick one, write your own, or skip. You can change it any time.</p>
    <div class="mp-starts">${STARTS.map(([k, w]) => btn("start", w, { v: k, kind: "go" })).join("")}</div>
    <form class="mp-own" data-form="own"><label class="mp-field">Or write my own goal<input id="mp-own" maxlength="120" autocomplete="off" enterkeyhint="done"></label><button class="mp-btn">Use this</button></form>
    ${btn("skip", "Skip and explore", { kind: "quiet" })}`,

  flat: () => `${title(home?.first ? `${home.first}'s place` : "Welcome to the flat")}
      ${playing() ? `<section class="mp-card mp-pencil">${chip()}<h2>${esc(sc.title)}</h2><p>It's ${esc(step().day)}. Next: ${esc(fill(step().title, state))}.</p>${btn("game", "Carry on playing", { kind: "main" })}${btn("carry", "Carry on in words")}</section>`
        : goal() ? `<section class="mp-card"><h2>My goal</h2><p class="mp-goal">${esc(goal())}</p>${firstStep()}</section>`
          : `<section class="mp-card mp-pencil">${chip()}<h2>${esc(sc.title)}</h2><p>${about()}</p>${btn("game", "Play this week", { kind: "main" })}${btn("intro", "Do it in words")}</section>`}
      <section class="mp-kept" aria-labelledby="mp-things"><div class="mp-side"><h2 id="mp-things">Things to do</h2><button type="button" class="mp-switch" role="switch" aria-checked="${!me.list}" data-do="list"><span>Show the picture</span><i aria-hidden="true"></i></button></div>
      <ul class="mp-list">${PLACES.map(([k, name, does]) => `<li><button type="button" class="mp-row" data-do="place" data-v="${k}"><i data-small="${k}"></i><span><b>${name}</b><small>${playing() && step().place === k ? "Next in your practice week" : does}</small></span>${icon("go")}</button></li>`).join("")}</ul></section>
      <section class="mp-kept" aria-labelledby="mp-path"><h2 id="mp-path">One week, step by step</h2><p>Start anywhere. Skip any of it.</p>
      <ol class="mp-path">${[["plan", "Plan my week"], [playing() ? "carry" : "intro", "Rehearse a decision"], ["card", "Take one action"], ["cards", "Review what happened"], ["board", "Decide what would help next"]].map(([a, w]) => `<li>${btn(a, w, { kind: "go" })}</li>`).join("")}</ol></section>
      ${me.saved ? `<section class="mp-kept" aria-labelledby="mp-kept"><h2 id="mp-kept">Kept on this phone</h2>${paper(me.saved)}<div class="mp-side">${btn("paper", "Print it")}${btn("unsave", "Delete it", { kind: "quiet" })}</div></section>` : ""}
      <details class="mp-more" id="mp-yours"><summary>Make the flat yours</summary><div>${picks("lamp", "Lamp colour", LAMPS, me.lamp ?? "amber")}${picks("print", "Picture on the wall", PRINTS, me.print ?? "hills")}</div></details>
      <section class="mp-kept"><h2>Coming next</h2><ul class="mp-soon"><li><b>The heating's gone off</b> Practise reporting a repair.</li><li><b>Two letters, one deadline</b> Find the dates that matter and decide what to do.</li></ul></section>
      <p class="mp-foot">What you do in practice stays on this phone. It isn't sent to your worker or anyone else.</p>${btn("clear", "Clear my progress", { kind: "quiet" })}`,

  board: () => { const likes = matters();
    return `${back("Back to the flat", view.game ? "game" : "home")}${title("Noticeboard")}<section class="mp-card"><h2>My goal</h2><p class="mp-goal">${esc(goal() || "Nothing chosen yet, and that's fine.")}</p>${goal() ? `<h3>One next step</h3>${firstStep()}` : ""}</section>
      <form class="mp-own" data-form="goal"><label class="mp-field">${goal() ? "Change my goal" : "Write a goal, in my own words"}<input id="mp-goal" maxlength="120" autocomplete="off" value="${esc(goal())}" enterkeyhint="done"></label><button class="mp-btn">Keep it</button></form>
      ${picks("matter", "What do you want to make room for this week? Pick any, or none.", MATTERS.map((w) => [w, w]), likes)}
      ${btn("cards", "My support cards")}`; },

  phone: () => `${back()}${title("Phone")}${playing() ? list(lines(sc.places.phone, state)) : ""}<p class="mp-lead">What would you like to do?</p>${btn(playing() ? "carry" : "intro", "Practise a call to change an appointment", { kind: "go" })}<p class="mp-small">The call is part of the practice week.</p>${btn("ask", "Write down a question for my support worker", { kind: "go" })}`,
  door: () => `${back()}${title("The street")}${playing() ? list(lines(sc.places.door, state)) : "<p>The bus stop is across the road, next to the shop.</p>"}${btn(playing() ? "carry" : "intro", "Practise planning a journey", { kind: "go" })}<p class="mp-small">You compare the bus, a taxi and walking in the practice week.</p>`,
  peek: () => `${back()}${title(PLACES.find(([k]) => k === view.place)[1])}${chip()}${list(lines(sc.places[view.place], state))}${btn("carry", "Carry on with the week", { kind: "main" })}${view.place === "wallet" ? btn("plan", "Open My real plan instead") : ""}`,

  intro: () => `${back()}${chip()}${title(sc.title)}<p class="mp-lead">${about()}</p>${list(["There's no right answer and no timer.", "You can go back to any choice and try it another way.", "Nobody sees what you choose."])}${btn("game", "Play it in the flat", { kind: "main" })}${btn("begin", run && !copied ? "Start the week again, in words" : "Start the week, in words")}`,

  calendar: () => `${back()}${chip()}${title("The week so far")}<ol class="mp-days">${sc.days.map((d) => { const at = ORDER.indexOf(d.day), now = ORDER.indexOf(step().day); return `<li class="${at === now ? "is-now" : ""}"><b>${d.day}</b><span>${lines(d.lines, state).map(esc).join(" ")}</span><em>${at < now ? "Done" : at === now ? "Today" : ""}</em></li>`; }).join("")}</ol>${purse()}<div class="mp-side">${btn("carry", "Carry on with the week", { kind: "main" })}${state.log.length ? btn("rewind", "Rewind to a decision", { i: "rewind" }) : ""}</div>`,

  step: () => { const st = step(), tw = st.twist && fits(st.twist.if, facts(state)) && twist !== "open" ? st.twist : null, kept = me.saved?.kind === "backup";
    return `${back()}${chip(st.day)}${toGame()}${title(fill(st.title, state))}${lines(st.message, state).map((t) => `<p class="mp-text">${esc(t)}</p>`).join("")}
      ${tw ? `<section class="mp-notice" aria-labelledby="mp-tw">${icon("note")}<div><h2 id="mp-tw">${esc(tw.title)}</h2>${lines(tw.affects, state).map((t) => `<p>${esc(t)}</p>`).join("")}</div></section>
        ${clue ? `<div class="mp-clue" id="mp-clue" tabindex="-1"><b>A clue</b>${lines(tw.clue, state).map((t) => `<p>${esc(t)}</p>`).join("")}</div>` : ""}
        <div class="mp-four">${btn("twist", "Try a different choice", { kind: "main", i: "change" })}${btn("clue", "Ask for a clue", { i: "clue" })}${btn("back-to", "Rewind to the decision", { v: tw.rewindTo, i: "rewind" })}${btn("backup", "Keep this as my backup plan", { i: kept ? "tick" : "keep" })}</div>
        <p class="mp-small">${kept ? "Your backup plan is kept on this phone. It's in the flat, under Kept on this phone." : "A backup plan is a short list you can use in real life."}</p>${purse()}`
      : `<p class="mp-lead">${esc(fill(st.ask, state))}</p>${list(lines(st.note, state))}${st.choices[0].kind === "split" ? splitter(st) : `<div class="mp-choices">${options(sc, state).map(choice).join("")}</div>${purse()}${mover()}`}
        ${sources(st.sources)}${state.log.length ? btn("rewind", "Rewind to a decision", { kind: "quiet", i: "rewind" }) : ""}`}`; },

  told: () => { const e = state.log.at(-1), prev = view.was, line = prev && prev.label !== e.label && compare(prev, e);
    return `${chip(e.day)}${toGame()}${title("What changed")}<p class="mp-chose">You chose: ${esc(e.label)}</p>${changes(e)}${e.say.map((t) => `<p>${esc(t)}</p>`).join("")}
      ${line ? `<section class="mp-card"><p>${esc(line)}</p>${e.route ? `<table class="mp-vs"><thead><tr><td></td><th scope="col">Before</th><th scope="col">Now</th></tr></thead><tbody>${[["Way", prev.label, e.label], ["Cost", exact(prev.after.route), exact(e.after.route)], ["Journey", `${prev.after.trip} min`, `${e.after.trip} min`]].map(([n, a, b]) => `<tr><th scope="row">${n}</th><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join("")}</tbody></table>` : `<p class="mp-small">Compared with: ${esc(prev.label)}</p>`}</section>` : ""}
      ${sources(e.sources)}${sources(e.official && [e.official], true)}
      <div class="mp-side">${btn("carry", state.step === "end" ? "See how the week went" : "Carry on", { kind: "main" })}${btn("undo", "Rewind and try another way", { i: "rewind" })}</div>${purse(e)}`; },

  rewind: () => `${back("Back", "carry")}${title("Go back to which decision?")}<p class="mp-lead">Money, time and food go back to how they were. Later choices are cleared.</p>
    <ol class="mp-log">${state.log.map((e, i) => `<li><button type="button" data-do="to" data-v="${i}">${icon("rewind")}<span><small>${esc(e.day)}: ${esc(e.title)}</small><b>${esc(e.label)}</b></span></button></li>`).join("")}</ol>
    ${btn("again", "Start a new week, with a different change of plan")}`,

  end: () => { const all = takeaways(), pick = all[view.take ?? 0];
    return `${chip()}${toGame()}${title(sc.end.title)}<h2>What was covered</h2><ul class="mp-ticks">${sc.end.covered.filter((x) => fits(x.if, facts(state))).map((x) => `<li>${icon(x.open ? "note" : "tick")}<span>${esc(fill(x.text ?? x, state))}</span></li>`).join("")}</ul>
      <h2>To take away</h2>${list(lines(sc.end.learned, state).slice(0, 2))}
      <section class="mp-kept" aria-labelledby="mp-take-h"><h2 id="mp-take-h">One thing for real life</h2>
      ${picks("take", "Which one is useful to you?", all.map((t, i) => [`${i}`, t.title]), `${all.indexOf(pick)}`)}${paper(pick)}
      ${me.saved?.title === pick.title ? `<p class="mp-live">${icon("tick")}<span>Saved on this phone. You'll find it in the flat.</span></p>${btn("paper", "Print it")}` : ""}</section>
      <div class="mp-ends">${btn("save", "Save my plan", { kind: "main", i: "keep" })}${btn("share", "Share this takeaway with my support worker")}${btn("rewind", "Try another route", { i: "rewind" })}${btn("plan", "Make my own weekly plan", { kind: "quiet" })}</div>
      <p class="mp-small">Sharing shows you the words first. You choose what goes, and nothing is sent until you say so.</p>
      <h2>Sources</h2>${sources([...new Set(Object.values(sc.steps).flatMap((s) => [...(s.sources ?? []), ...s.choices.flatMap((c) => [...(c.sources ?? []), c.official])]).filter(Boolean))])}<p class="mp-small">The person, prices, messages and places in this week are made up.</p>`; },
};
function choice(c) {
  const prev = was(state.step), line = prev && c.kind !== "kitchen" && !c.short ? against(prev, c) : "";
  return `<button type="button" class="mp-choice${c.speech ? " is-speech" : ""}" data-do="${c.short ? "short" : "choose"}" data-v="${esc(c.id)}"${c.short ? ' aria-disabled="true"' : ""}><b>${c.speech ? `“${esc(c.label)}”` : esc(c.label)}</b>${c.cost ? `<span>${esc(c.cost)}</span>` : ""}${line ? `<span class="mp-cmp">${esc(line)}</span>` : ""}${c.short ? `<span class="mp-need">You need ${pounds(c.short)} more for this. You can move money.</span>` : ""}</button>`;
}
// What this choice would change next to the one made before (or the plan it replaces), worked out by playing it.
function against(prev, c) { const e = replay(sc, run.surprise, [...run.picks, { choice: c.id }]).log.at(-1); return e.label === prev.label ? "You chose this before." : compare(prev, e); }
// name is also what happens on change (H[name]). on: the chosen value, or a list of them (then they are tick boxes).
const picks = (name, legend, all, on) => `<fieldset class="mp-chips"><legend>${legend}</legend>${all.map(([v, w]) => `<label class="mp-chip"><input type="${Array.isArray(on) ? "checkbox" : "radio"}" name="${name}" value="${esc(v)}"${(Array.isArray(on) ? on.includes(v) : on === v) ? " checked" : ""}>${icon("tick")}${esc(w)}</label>`).join("")}</fieldset>`;
// all: the whole thing (for print). On screen a long one, like a recipe, starts folded so the buttons under it are easy to reach.
const paper = (t, all) => { const li = (l) => `<li>${esc(l)}</li>`, cut = !all && t.lines.length > 7 ? 4 : t.lines.length;
  return `<article class="mp-paper"><h3>${esc(t.title)}</h3><ul>${t.lines.slice(0, cut).map(li).join("")}</ul>${cut < t.lines.length ? `<details class="mp-more"><summary>Show the rest</summary><ul>${t.lines.slice(cut).map(li).join("")}</ul></details>` : ""}</article>`; };
const takeaways = () => [...state.takeaway, ...sc.takeaways];
const exact = (p) => `£${(p / 100).toLocaleString("en-GB", { minimumFractionDigits: 2 })}`; // two decimals wherever amounts sit in a list
const pots = () => Object.entries(sc.pots).filter(([k]) => k !== "charge" || state.due);
// Money, meals and time, always as words. e: a log entry, to mark what it changed.
const purse = (e) => { const f = facts(state), d = (k) => (e ? f[k] - e.before.purse[k] : 0);
  return `<section class="mp-purse" aria-label="Where things stand"><dl>${pots().map(([k, name]) => `<div class="${d(k) ? "is-new" : ""}"><dt>${name}</dt><dd>${exact(f[k])}</dd></div>`).join("")}
    <div><dt>Meals planned</dt><dd>${Math.min(state.meals, sc.mealsNeeded)} of ${sc.mealsNeeded}</dd></div><div><dt>Spare time Friday</dt><dd>${f.spare} min</dd></div></dl></section>`; };
function changes(e) {
  const rows = pots().map(([k, name]) => [name, e.before.purse[k], e.after.purse[k]]).filter(([, a, b]) => a !== b).map(([n, a, b]) => [n, exact(a), exact(b)]);
  if (e.before.meals !== e.after.meals) rows.push(["Meals planned", e.before.meals, e.after.meals]);
  if (e.before.spare !== e.after.spare) rows.push(["Spare time Friday", `${e.before.spare} min`, `${e.after.spare} min`]);
  if (e.before.have.length !== e.after.have.length) rows.push(["Things in the cupboard", e.before.have.length, e.after.have.length]);
  return rows.length ? `<table class="mp-changes"><caption class="mp-sr">What changed</caption><thead class="mp-sr"><tr><th>What</th><th>Before</th><th>Now</th></tr></thead><tbody>${rows.map(([n, a, b]) => `<tr><th scope="row">${n}</th><td>${a}</td><td><span aria-hidden="true">→ </span><b>${b}</b></td></tr>`).join("")}</tbody></table>` : `<p class="mp-small">Your money, meals and time stay the same.</p>`;
}
const left = () => state.purse.left - Object.values(split).reduce((a, b) => a + b, 0);
function splitter(st) {
  split ??= Object.fromEntries(pots().filter(([k]) => k !== "left").map(([k]) => [k, 0]));
  const off = (no) => (no ? ' aria-disabled="true"' : "");
  return `<div class="mp-split">${Object.keys(split).map((k) => { const by = (n) => `<button type="button" data-do="put" data-k="${k}" data-v="${n}" aria-label="${n > 0 ? "Add" : "Take"} ${pounds(Math.abs(n))} ${n > 0 ? "to" : "from"} ${sc.pots[k]}"${off(n > 0 ? left() <= 0 : !split[k])}>${n > 0 ? "+" : "−"}${pounds(Math.abs(n))}</button>`;
    return `<div class="mp-pot" role="group" aria-label="${sc.pots[k]}"><div><b>${sc.pots[k]}</b><span class="mp-sum">${exact(split[k])}</span></div><p>${esc(fill(st.tips[k], state))}</p><div class="mp-put">${by(-500)}${by(-100)}${by(100)}${by(500)}${k === "charge" ? `<button type="button" class="mp-exact" data-do="put" data-k="charge" data-v="due"${off(left() + split.charge < state.due)}>Put in ${pounds(state.due)}</button>` : ""}</div></div>`; }).join("")}
    <p class="mp-left"><span>Spare, not in a pot</span> <b>${exact(left())}</b></p>${btn("split", "That's my plan", { kind: "main" })}</div>`;
}
const mover = () => { const all = pots(), opt = (k, on) => `<option value="${k}"${on ? " selected" : ""}>${sc.pots[k]} (${pounds(state.purse[k])})</option>`, from = all.filter(([k]) => state.purse[k]);
  return from.length ? `<details class="mp-more" id="mp-mover"><summary>Move money between pots</summary><form data-form="move"><label class="mp-field">From<select id="mv-from">${from.map(([k]) => opt(k)).join("")}</select></label><label class="mp-field">To<select id="mv-to">${all.map(([k]) => opt(k, k === "food")).join("")}</select></label><label class="mp-field">How much? (pounds)<input id="mv-p" inputmode="decimal" autocomplete="off" aria-describedby="mv-err"></label><p class="mp-err" id="mv-err" hidden></p><button class="mp-btn">Move it</button></form></details>` : ""; };

const signState = () => { const b = $(".mp-sign"); b.dataset.do = home ? "signout" : "signin"; b.textContent = home ? "Sign out" : "Sign in"; };
// name: which view. focus: a selector to go back to (a redraw in place), or nothing = a new view, so its heading gets focus.
function draw(name = view.name, more = {}, focus = "") {
  view = { ...(name === view.name ? view : {}), ...more, name }; part = null;
  const at = name === "told" ? sc.steps[state.log.at(-1).step] : name === "step" ? step() : null, close = { asStep: true };
  main.dataset.view = name; stage.hidden = false;
  if (at) look(at.place === "door" ? "street" : at.place, { asStep: true, extra: { day: ORDER.indexOf(at.day), evening: !!at.evening, cooking: !!at.evening && name === "told", phone: at.place === "phone" && name === "step", rain: run.surprise === "bus" && ORDER.indexOf(at.day) >= 1 } });
  else look(...({ flat: ["", { map: true }], board: ["noticeboard", close], phone: ["phone", close], door: ["street", close], peek: [view.place, close], intro: ["calendar", close], calendar: ["calendar", close], rewind: ["calendar", close] }[name] ?? [""]));
  panel.className = "mp mp-panel"; panel.innerHTML = V[name](); panel.querySelectorAll("[data-small]").forEach((i) => i.replaceWith(small(i.dataset.small)));
  panel.querySelectorAll(".mp-from[open]").forEach(fillSources);
  signState();
  if (focus) return panel.querySelector(focus)?.focus({ preventScroll: true });
  if (tapped) panel.classList.add("is-opening");
  scrollTo(0, 0); $("#mp-h").focus({ preventScroll: true });
}
const carry = () => (!run ? draw("intro") : draw(state.step === "end" ? "end" : "step"));
function told(prev) { const e = state.log.at(-1); draw("told", { was: prev }); say(`${e.label.replace(/\.$/, "")}. ${pots().map(([k, n]) => `${n} ${pounds(state.purse[k])}`).join(", ")}.`); }

// ---------- The game: the same week, played in the flat and the street (world.js) ----------
// Both ways of playing use the run, the state and the choices above, so anyone can switch in the middle and nothing is lost.
const place = $("#mp-world");
let world = null;
const host = {
  get sc() { return sc; }, get state() { return state; }, get run() { return run; }, get me() { return me; }, keep, say,
  choose(pick) { const prev = was(state.step); choose(pick); const e = { ...state.log.at(-1), id: pick.choice }; return { e, line: prev && prev.label !== e.label ? compare(prev, e) : "" }; },
  back(i) { rewindTo(i); host.wasBack = true; }, again: () => startWeek(true),
  keepTake: (t) => { me.saved = t; return keep(); }, share: (take) => { shut(); openCards(draftFor(takeaways()[take], goal()), game); },
  sources: (el, ids) => { el.innerHTML = sources(ids, true); el.querySelectorAll(".mp-from").forEach(fillSources); },
  words: () => { shut(); me.words = true; keep(); twist = "open"; carry(); say("The same week, in words."); }, leave: () => { shut(); H.home(); }, plan: () => { shut(); openPlan(game); }, board: () => { shut(); draw("board", { game: true }); },
};
const shut = () => { world?.close(); world = null; document.body.classList.remove("in-world"); };
function game() { if (!run) startWeek(); if (me.words) { delete me.words; keep(); } me.seen = true; keep(); shut(); document.body.classList.add("in-world"); part = null; view = { name: "world" }; panel.replaceChildren(); world = openWorld(place, host); }

// ---------- The other parts ----------
const LOAD = { openPlan: () => import("/myplace/plan.js"), openCards: () => import("/myplace/cards.js"), openSignIn: () => import("/myplace/signin.js"), openKitchen: () => import("/myplace/kitchen.js") };
// Opens a part in the panel, on its own (no scene). A part that is missing or can't load says so and offers the way back.
async function open(name, args) {
  const mine = part = { back: args.onBack };
  view = { name: "part" }; main.dataset.view = "part"; stage.hidden = true;
  panel.className = "mp-panel mp-part"; panel.innerHTML = '<p class="mp-lead" role="status">Opening…</p>'; scrollTo(0, 0);
  const mod = await LOAD[name]().catch(() => null);
  if (part !== mine) return; // they went somewhere else while it loaded
  if (typeof mod?.[name] !== "function") { panel.className = "mp mp-panel"; panel.innerHTML = `${title("This part isn't ready yet")}<p class="mp-lead">Nothing you did is lost. If your signal is weak, go back and try again.</p>${btn("part-back", "Go back", { kind: "main" })}`; return $("#mp-h").focus(); }
  const root = document.createElement("div"); panel.replaceChildren(root); // a fresh root each time, so a part's listeners go with it
  mod[name](root, args);
}
const toFlat = () => draw("flat");
const openPlan = (onBack = toFlat) => open("openPlan", { home, onBack,
  onSave: async (plan) => { await post(API.plan, { op: "save", plan }); if (home) home.plan = plan; }, onDelete: async () => { await post(API.plan, { op: "delete" }); if (home) home.plan = null; },
  onRehearse: (figures) => { sc = withFigures(week, figures); copied = true; startWeek(); draw("intro"); } });
const openCards = (draft, onBack = toFlat) => open("openCards", { home, draft, onBack, onChange: (cards) => { if (home) home.cards = cards; } });
const own = (want = "") => ({ want, tryIt: "", help: "", when: "", from: "own" });

// ---------- What each button does ----------
const H = {
  game: () => game(),
  home: () => { if (copied) { sc = week; copied = false; tried = {}; load(); } draw("flat"); }, // the copy of their figures is gone
  start: async (k) => { await saveGoal(STARTS.find(([id]) => id === k)[1]); me.seen = true; keep(); draw("flat"); },
  skip: () => { me.seen = true; keep(); draw("flat"); },
  list: () => { me.list = !me.list; keep(); draw("flat", {}, ".mp-switch"); },
  place: (k) => {
    if (playing() && step().place === k) return draw("step");
    if (k === "noticeboard") return draw("board");
    if (k === "calendar") return draw(playing() ? "calendar" : "intro");
    if (k === "phone" || k === "door") return draw(k);
    if (playing()) return draw("peek", { place: k });
    if (k === "wallet") return openPlan();
    // The kitchen on its own, with a made-up £12 to spend. The recipe or list that comes out is kept on this phone.
    open("openKitchen", { words: !!me.words, light: stage.dataset.light, pot: 1200, have: [...week.cupboard], out: null, onBack: toFlat, onDone: ({ takeaway = [] }) => { const [t] = takeaway; if (t) { me.saved = t; keep(); } draw("flat"); if (t) say(`${t.title} is kept on this phone.`); } });
  },
  intro: () => draw("intro"), board: () => draw("board"), carry, begin: () => { startWeek(!!run && !playing()); draw("step"); },
  plan: () => { const from = view.name; openPlan(from === "end" ? () => draw("end") : toFlat); },
  signout: async () => { const gone = () => { try { localStorage.removeItem(KEY); } catch { /* nothing was kept */ } location.reload(); }; try { await post(API.out, {}); gone(); } catch (e) { if (e.status === 401) return gone(); say("That didn't work, so you are still signed in. Try again."); $(".mp-sign").textContent = "Try to sign out again"; } }, // a shared phone: nothing of theirs is left on the screen or kept on the phone
  signin: () => open("openSignIn", { onBack: toFlat, onDone: (h) => { home = h; draw("flat"); say("You're signed in."); } }),
  card: () => openCards(own(goal())), cards: () => { const from = view.name; openCards(null, from === "board" ? () => draw("board") : toFlat); }, ask: () => openCards(own(), () => draw("phone")),
  lamp: (v) => { me.lamp = v; keep(); look("", { map: true }); }, print: (v) => { me.print = v; keep(); look("", { map: true }); },
  matter: async (v) => { const now = matters(); await saveGoal(goal(), now.includes(v) ? now.filter((x) => x !== v) : [...now, v]).catch(() => draw("board", {}, `[value="${CSS.escape(v)}"]`)); },
  clear: () => { me = {}; try { localStorage.removeItem(KEY); } catch { /* nothing was kept */ } sc = week; copied = false; run = state = null; tried = {}; draw("start"); say("Cleared from this phone."); },
  unsave: () => { delete me.saved; keep(); draw("flat"); say("Deleted from this phone."); },
  // The week
  put: (v, b) => { if (b.ariaDisabled) return; const k = b.dataset.k; split[k] = v === "due" ? state.due : Math.max(0, Math.min(split[k] + left(), split[k] + Number(v))); draw("step", {}, `[data-do=put][data-k=${k}][data-v="${v}"]`); say(`${sc.pots[k]} ${pounds(split[k])}. Spare ${pounds(left())}.`); },
  split: () => { const prev = was(state.step), all = { ...split }; choose({ choice: options(sc, state)[0].id, split: all }); told(prev); },
  choose: (id) => { const c = options(sc, state).find((x) => x.id === id), prev = was(state.step), again = () => { twist = "open"; draw("step"); };
    if (c.kind !== "kitchen") { choose({ choice: id }); return told(prev); }
    open("openKitchen", { words: true, light: stage.dataset.light, pot: state.purse.food, have: [...state.have], out: state.flags.out ?? null, onBack: again,
      onDone: ({ spent, meals, portions, have, takeaway }) => { try { choose({ choice: id, made: { spent, meals, portions, have, takeaway } }); } catch { again(); return say("That didn't add up, so nothing was spent. Try again."); } told(prev); } });
  },
  short: () => { const d = $("#mp-mover"); if (!d) return say("There's no money left to move. One of the other choices costs nothing."); d.open = true; d.querySelector("select").focus(); },
  twist: () => { twist = "open"; draw("step"); }, clue: () => { clue = true; draw("step", {}, "#mp-clue"); $("#mp-clue").scrollIntoView({ block: "nearest" }); },
  backup: () => { [me.saved] = sc.takeaways; const ok = keep(); draw("step", {}, "[data-do=backup]"); say(ok ? "Kept on this phone. You'll find it in the flat." : "This phone won't let us keep it. You can print it at the end of the week."); },
  "back-to": (id) => H.to(state.log.findIndex((e) => e.step === id)),
  undo: () => H.to(state.log.length - 1),
  rewind: () => draw("rewind"), to: (i) => { rewindTo(Number(i)); draw("step"); say("Back at the decision. Your money, time and food are as they were."); }, again: () => { startWeek(true); draw("step"); },
  take: (i) => draw("end", { take: Number(i) }, `[name=take][value="${i}"]`),
  save: () => { me.saved = takeaways()[view.take ?? 0]; const ok = keep(); draw("end", {}, "[data-do=save]"); say(ok ? "Saved on this phone." : "This phone won't let us save it. Print it instead."); },
  share: () => { const take = view.take ?? 0; openCards(draftFor(takeaways()[take], goal()), () => draw("end", { take })); },
  paper: () => { $("#mp-paper").innerHTML = paper(me.saved, true); print(); },
  "part-back": () => part.back(),
};
let tapped = false; // a panel fades in after a tap, never after a key press or on load
document.addEventListener("click", (e) => { tapped = e.detail > 0; const b = e.target.closest("[data-do]"); if (b?.closest(".mp-top, .mp-marks, .mp-panel")) H[b.dataset.do]?.(b.dataset.v, b); });
main.addEventListener("change", (e) => { if (e.target.closest(".mp-chip")) H[e.target.name]?.(e.target.value); });
main.addEventListener("submit", async (e) => {
  const f = e.target.closest("[data-form]"); if (!f) return; e.preventDefault();
  if (f.dataset.form === "move") {
    const m = /^£?\s*(\d{1,5})(?:\.(\d{1,2}))?$/.exec(f.querySelector("#mv-p").value.trim()), p = m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : 0, from = f.querySelector("#mv-from").value, to = f.querySelector("#mv-to").value;
    const err = !p ? "Type an amount, like 3 or 3.50." : from === to ? "Pick two different pots." : p > state.purse[from] ? `${sc.pots[from]} only has ${pounds(state.purse[from])}.` : "";
    if (err) { const el = f.querySelector(".mp-err"), at = f.querySelector(p && from === to ? "#mv-to" : "#mv-p"); el.innerHTML = `${icon("note")}<span>${esc(err)}</span>`; el.hidden = false; f.querySelectorAll("[aria-invalid]").forEach((x) => x.removeAttribute("aria-invalid")); at.setAttribute("aria-invalid", "true"); say(err); return at.focus(); }
    choose({ move: p, from, to }); twist = "open"; draw("step"); return say(`Moved ${pounds(p)}. ${sc.pots[from]} ${pounds(state.purse[from])}, ${sc.pots[to]} ${pounds(state.purse[to])}.`);
  }
  const text = f.querySelector("input").value.trim(), first = f.dataset.form === "own"; if (!text && first) return f.querySelector("input").focus();
  try { await saveGoal(text); } catch { return; } // saveGoal said why; what they typed is still there
  me.seen = true; keep(); draw(first ? "flat" : "board"); say(text ? "That's on your noticeboard." : "Goal cleared.");
});
wide.addEventListener("change", () => { if (view.name !== "part" && !world) draw(view.name, {}, "#mp-h"); });

if (me.words) draw(me.seen ? "flat" : "start"); else game();
// Signed in? Then their name, goal and plan. A visitor (401), or no such route: everything in practice still works.
fetch(API.home).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((h) => { home = h; if (h && ["flat", "start"].includes(view.name)) draw(h.goal ? "flat" : view.name); else signState(); });
