// The shared activity screen: full screen, used WITH the tenant in the session (opened from today's focus step).
// Choose (illustrated cards) → Do it (the topic's own workspace, its goal and the next useful step at the top, What we agreed
// beside it) → Read back (What we did, What you chose, What happens next; Change goes straight back to the entry).
// A small Hide button on every shared view (and Esc) hides it at once and goes back to the worker's screen. The worker's own
// part (confirming what really happened, what may be shown, observations) is staffHtml(), on the worker's screen only.
// Saved in the session draft (L.act). Rules: activity.js. Nothing is sent, booked or referred from here.
// Motion shows cause and effect (a topic opens, a date lands on the card, an action joins What we agreed), 150–250 ms;
// with reduced motion the same changes show at once, highlighted, and are said in words (the status line).
import { speak, stopSpeaking } from "/voicebar.js";
import { FLOWS, PRACTICE, WATCHED, STATUS, FORMAL, CONTACT, OWNERS, GROUPS, NEXT_STEPS, goalsFor, addCard, newId, pence, money, budgetTotals, moveMoney, billsByDay, readBack, statusWords, notConfirmed, intoNext, isOpen, chooseFlow, stateOf, nextUp, suggested, hasWork, noteLines } from "/activity.js";
import { ART, artFor } from "/art.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wide = () => matchMedia("(min-width: 700px)").matches;
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const chips = (group, list, on, label, id = "") => `<div class="chips tap" role="group" aria-label="${esc(label)}"${id ? ` id="${id}" tabindex="-1"` : ""}>${list.map(([v, w]) => `<button type="button" class="chip" data-act="${group}" data-v="${esc(v)}" aria-pressed="${Array.isArray(on) ? on.includes(v) : on === v}">${esc(w)}</button>`).join("")}</div>`;
const field = (id, label, value = "", extra = "") => `<div class="act-f"><label class="label" for="${id}">${esc(label)}</label><input id="${id}" value="${esc(value)}" autocomplete="off" ${extra}></div>`;
const area = (id, label, value = "", ph = "") => `<div class="act-f"><label class="label" for="${id}">${esc(label)}</label><textarea id="${id}" rows="2" data-live placeholder="${esc(ph)}">${esc(value)}</textarea></div>`;
const day = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) : "");

const GOALS = { drugs: ["Stop", "Cut down", "Stay stopped", "Use more safely", "Not sure yet"], alcohol: ["Cut down", "Stop", "Stay stopped", "Not sure yet"] };
const HELP_WITH = { drugs: ["Getting to an appointment", "Talking to a service", "A plan for a hard situation", "Telling someone I trust"], alcohol: ["Getting to an appointment", "Talking to a service", "A plan for a hard situation", "Cutting down", "Telling someone I trust"] };
const SITUATIONS = ["Evenings", "Weekends", "Payday", "When I'm on my own", "When I'm with certain people", "When I'm stressed"];
const APPT = ["I know how to get there", "I have the letter", "My questions are written down"];
const JOB_CHECK = ["CV ready", "Availability checked", "References", "ID ready", "Cover letter"];
const PREFS = ["Near home", "Daytime hours", "Part time", "Full time", "Weekends off"];
// Which job facts each preference is about, so choosing "Near home" lights up Where and Travel on every vacancy card.
const PREF_FACT = { "Near home": ["where", "travel"], "Daytime hours": ["hours"], "Part time": ["hours"], "Full time": ["hours"], "Weekends off": ["hours"] };
// Topic-specific examples: what to ask at the appointment, and how to start the conversation with a service.
const QUESTIONS = {
  drugs: ["What happens at the first appointment?", "Can someone come with me?", "Can I get help to cut down?", "Who do I call if I can't make it?"],
  alcohol: ["Is it safe for me to cut down on my own?", "Is there support in the evenings?", "Can someone come with me?", "Who do I call if I can't make it?"],
};
const SAY = {
  drugs: ["I'd like some support with my drug use.", "I was with your service before and want to come back.", "I'd like to make a plan to cut down."],
  alcohol: ["I'd like some support with my drinking.", "I want to cut down and I'd like some help with how.", "Can I come to a group?"],
};
const IF_NOT = ["Ask when to call back", "Ask for a name to ask for", "Ask if there's a drop-in"];
const PH = { budget: "e.g. Pay the gas bill on Friday", job: "e.g. Ask about the hours for the café job", drugs: "e.g. Go to the drop-in on Thursday", alcohol: "e.g. Ring the alcohol service on Monday", talk: "e.g. Ring the council about my bus pass", own: "e.g. Bring the letter next week" };
// The small picture on a money card, from its name.
const tileArt = (label) => ART[/rent|house|service charge|council tax/i.test(label) ? "houses" : /food|shop|grocer/i.test(label) ? "basket" : /phone|mobile|internet|wifi/i.test(label) ? "phone"
  : /gas|electric|water|bill|tv|licen/i.test(label) ? "envelope" : /debt|loan|arrear|fine/i.test(label) ? "note" : "wallet"];

// Watch and try (the watch-try branch): if /videolib.js and /watchview.js are there, a matching short clip is offered
// beside the step and closing it comes back to the same place. Without them this hook does nothing.
let watchKit;
const watchClips = () => (watchKit ??= fetch("/sw-files.json").then((r) => r.json())
  .then((files) => (files.includes("/videolib.js") && files.includes("/watchview.js") ? Promise.all([import("/videolib.js"), import("/watchview.js")]) : null))
  .then((m) => (m ? { videosFor: m[0].videosFor, openWatch: m[1].openWatch } : null)).catch(() => null));

// host: the session screen's root. ctx: { L, saved, first, me, r, toast, services, onClose }
export function openActivity(host, ctx) {
  const { L, saved, first, me, r, toast } = ctx, store = () => saved.store();
  const A = (L.act ??= { view: "choose", flows: [], data: {}, cards: [], by: "tenant" });
  A.cards ??= []; A.data ??= {}; A.flows ??= [];
  if (FLOWS[ctx.flow]) { A.flow = ctx.flow; A.passed = false; if (!A.flows.includes(ctx.flow)) A.flows.push(ctx.flow); A.view = "work"; } // from Watch and try
  const dlg = document.createElement("dialog");
  dlg.className = "act"; dlg.dataset.nokeep = ""; dlg.setAttribute("aria-labelledby", "act-h");
  host.append(dlg);
  const svcs = () => (ctx.services ?? []).filter((s) => s?.name);
  const D = (k) => stateOf(A, k);
  const by = () => A.by || "tenant";
  let flash = [], enter = false, adding = null; // what just changed (highlighted once), the topic just opened, the action editor's draft

  // ---------- Views ----------
  const top = () => `<header class="act-top"><nav class="act-steps" aria-label="Shared activity steps">${[["choose", "Choose"], ["work", "Do it"], ["back", "Read back"]].map(([k, w]) =>
    `<button type="button" data-act="view" data-v="${k}" aria-current="${A.view === k ? "step" : "false"}"${k !== "choose" && !A.flow ? " disabled" : ""}>${w}</button>`).join("")}</nav>
    <button type="button" class="act-exit" data-act="hide" aria-label="Hide this screen and go back to the worker's screen">Hide</button></header>
    <div class="sr" role="status" id="act-say"></div>`;

  const goalCard = (k, art, title, line, extra = "") => `<button type="button" class="act-goal" id="goal-${k}" data-act="${k === "own" ? "ownopen" : "flow"}" data-v="${k}"
      ${k === "own" ? `aria-expanded="${!!A.ownOpen}"` : `aria-pressed="${A.flow === k}"`}><span class="act-goal-art">${art}</span>
      <span class="act-goal-t"><b>${esc(title)}</b><span class="act-goal-line">${esc(line)}</span>${extra}</span></button>`;
  const choose = () => `<main class="act-main act-choose"><h1 id="act-h" tabindex="-1">What would make today useful?</h1>
    <p class="act-lead">Pick one. You can change it, or stop, at any time.</p>
    <div class="act-goals">${goalsFor(r.prep?.mainFocus ?? "", r.risks ?? []).map((g) => { const f = FLOWS[g.key];
      return goalCard(g.key, f.card?.art ?? artFor(g.key), g.title, f.card?.line ?? "", `<span class="act-goal-tags">${g.fits ? '<span class="pill soft">On your plan</span>' : ""}${f.private ? '<span class="act-tag">Private. Only if you want to.</span>' : ""}${hasWork(A, g.key) ? '<span class="act-tag">Started. Your work is kept.</span>' : ""}</span>`); }).join("")}
      ${goalCard("talk", artFor("talk"), "Talk it through", "No screen work. Just what we agree.")}
      ${goalCard("own", artFor("own"), "Something else", A.own ? `"${A.own}"` : "Say it in your own words")}</div>
    ${A.ownOpen ? `<div class="act-own" id="act-own-box">${field("act-own", "Something else, in your own words", A.own ?? "", 'maxlength="160" placeholder="e.g. Sort out my bus pass"')}<button type="button" class="btn" data-act="own">Use this</button></div>` : ""}
    <button type="button" class="btn ghost act-pass" data-act="pass">Not today</button></main>`;

  // ---------- What we agreed: a compact list beside the work on a tablet or computer, a panel to open on a phone ----------
  const pill = (c) => { const s = c.kind && c.status === "done" && !c.sent ? "drafted" : c.status; return `<span class="act-st st-${s}">${esc(c.kind ? statusWords(c) : STATUS[s])}</span>`; };
  const card = (c) => `<li class="act-card${isOpen(c) ? "" : " done"}" id="card-${esc(c.id)}" tabindex="-1"><div class="act-card-h"><b>${esc(c.text)}</b>
      <span class="act-card-m">${esc(OWNERS(first, me).find(([k]) => k === c.owner)?.[1] ?? "")}${c.due ? ` · by ${esc(day(c.due))}` : ""}${c.kind ? ` · ${esc(FORMAL[c.kind])}` : ""} ${pill(c)}</span></div>
    ${A.openCard === c.id ? `${chips(`status:${c.id}`, Object.entries(STATUS), c.status, `Where is "${c.text}" now?`)}
      ${c.kind && c.status === "done" && !c.sent ? `<div class="act-warn">Counts as ${esc(statusWords(c).toLowerCase())} until the worker confirms it.</div>` : ""}
      <button type="button" class="btn ghost sm" data-act="delcard" data-v="${esc(c.id)}" aria-label="Remove ${esc(c.text)}">Remove</button>` : ""}
    <button type="button" class="btn ghost sm act-card-upd" data-act="opencard" data-v="${esc(c.id)}" aria-expanded="${A.openCard === c.id}">${A.openCard === c.id ? "Done" : "Update"}<span class="sr"> ${esc(c.text)}</span></button></li>`;
  const editor = () => { const e = adding;
    return `<div class="act-editor" id="act-editor" role="group" aria-labelledby="act-ed-h"><h3 id="act-ed-h">${e.from ? "Check it, then add it" : "Add an action"}</h3>
      ${field("act-ctext", "What will happen?", e.text ?? "", `maxlength="200" placeholder="${esc(PH[A.flow] ?? "e.g. Bring the letter next week")}"`)}
      <div class="label">Who does it?</div>${chips("cowner", OWNERS(first, me), e.owner ?? "tenant", "Who does it?")}
      ${field("act-cdue", "By when? (optional)", e.due ?? "", 'type="date"')}
      <label class="label" for="act-ckind">Is it one of these? (optional)</label><select id="act-ckind"><option value="">No</option>${Object.entries(FORMAL).map(([k, w]) => `<option value="${k}"${e.kind === k ? " selected" : ""}>${esc(w)}</option>`).join("")}</select>
      <div class="row"><button type="button" class="btn" data-act="addcard">Add to What we agreed</button><button type="button" class="btn ghost" data-act="addcancel">Cancel</button></div>
      <div class="muted" role="status" id="act-cmsg"></div></div>`; };
  const side = () => { const mine = A.cards.filter((c) => c.flow === A.flow), todo = suggested(A).filter((s) => !s.added), big = wide();
    return `<details class="act-side" id="act-side"${big || A.sideOpen ? " open" : ""}><summary${big ? ' tabindex="-1"' : ""}><h2 id="act-side-h">What we agreed</h2><span class="act-count" aria-label="${mine.length} agreed">${mine.length}</span></summary>
    ${mine.length ? `<ol class="act-cards">${mine.map(card).join("")}</ol>` : '<p class="muted">Nothing yet. Add what you agree, as you go.</p>'}
    ${todo.length && !adding ? `<div class="act-sugg"><div class="label">From this activity</div><ul>${todo.map((s) => `<li><span>${esc(s.text)}${s.due ? ` · ${esc(day(s.due))}` : ""}</span><button type="button" class="btn ghost sm" data-act="suggest" data-v="${esc(s.key)}">Review and add</button></li>`).join("")}</ul></div>` : ""}
    ${adding ? editor() : '<button type="button" class="btn ghost act-addbtn" data-act="addopen">+ Add an action</button>'}</details>`; };
  // "Add to What we agreed" beside the entry it comes from: once it is there, it says so (and never adds it twice).
  const suggestBtn = (key) => { const s = suggested(A).find((x) => x.key === key); if (!s) return "";
    return s.added ? `<button type="button" class="act-added" data-act="seecard" data-v="${esc(s.added.id)}">✓ In What we agreed</button>`
      : `<button type="button" class="btn ghost sm act-tosugg" data-act="suggest" data-v="${esc(key)}">Add to What we agreed</button>`; };

  const WORK = {
    budget: () => { const d = D("budget"); d.income ??= []; d.spend ??= []; const t = budgetTotals(d), per = d.per ?? "month";
      const tile = (x, kind) => `<li class="act-tile" id="row-${esc(x.id)}" data-id="${esc(x.id)}"${kind === "spend" ? ' draggable="true"' : ""}><div class="act-tile-h"><span class="act-tile-art">${tileArt(x.label)}</span><b>${esc(x.label)}</b>${x.check || !Number.isInteger(x.p) ? ' <span class="pill warn">To check</span>' : ""}</div>
        <div class="act-tile-b">
          <div class="act-tile-amt"><label class="sr" for="amt-${esc(x.id)}">Amount for ${esc(x.label)}</label><span aria-hidden="true">£</span><input id="amt-${esc(x.id)}" class="act-amt" inputmode="decimal" data-amt="${esc(x.id)}" value="${Number.isInteger(x.p) ? (x.p / 100).toFixed(2) : ""}" placeholder="?">
            ${kind === "spend" ? `<button type="button" class="act-step" data-act="nudge" data-v="${esc(x.id)}" data-s="-500" aria-label="£5 less for ${esc(x.label)}">−£5</button><button type="button" class="act-step" data-act="nudge" data-v="${esc(x.id)}" data-s="500" aria-label="£5 more for ${esc(x.label)}">+£5</button>` : ""}</div>
          ${kind === "spend" ? `<label class="sr" for="day-${esc(x.id)}">Bill day for ${esc(x.label)}</label><select id="day-${esc(x.id)}" data-day="${esc(x.id)}"><option value="">No bill day</option>${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}"${x.day === i + 1 ? " selected" : ""}>Goes out on day ${i + 1}</option>`).join("")}</select>` : ""}
          <div class="row"><button type="button" class="btn ghost sm" data-act="check" data-v="${esc(x.id)}" aria-pressed="${!!x.check}">To check</button><button type="button" class="btn ghost sm" data-act="delrow" data-v="${esc(x.id)}" aria-label="Remove ${esc(x.label)}">Remove</button></div></div></li>`;
      const add = (kind, ph) => `<div class="act-addrow"><label class="sr" for="new-${kind}">New ${kind === "income" ? "money in" : "money out"} line</label><input id="new-${kind}" placeholder="${ph}" maxlength="40"><label class="sr" for="newp-${kind}">Amount</label><input id="newp-${kind}" class="act-amt" inputmode="decimal" placeholder="£ (blank = check)"><button type="button" class="btn ghost" data-act="addrow" data-v="${kind}">Add</button></div>`;
      const bills = billsByDay(d), used = t.inP > 0 ? Math.min(100, Math.round((t.outP / t.inP) * 100)) : 0;
      return `<div class="seg" role="group" aria-label="Money per">${["week", "month"].map((k) => `<button type="button" data-act="per" data-v="${k}" aria-pressed="${per === k}">Per ${k}</button>`).join("")}</div>
        <div class="act-money"><div class="act-balance${t.left < 0 ? " short" : ""}" id="act-bal" tabindex="-1"><span class="label">${t.left < 0 ? "Short by" : "Left"} this ${per}</span><b>${money(Math.abs(t.left))}</b>
          <div class="act-meter" aria-hidden="true"><i style="width:${t.left < 0 ? 100 : used}%"></i></div><span>In ${money(t.inP)} · Out ${money(t.outP)}</span>${A.delta ? `<span class="act-delta">${esc(A.delta)}</span>` : ""}</div>
        <div class="act-money-b"><h2>Money in</h2><ul class="act-tiles">${d.income.map((x) => tile(x, "income")).join("")}</ul>${add("income", "e.g. Universal Credit")}
        <h2>Bills and spending</h2>${d.spend.length > 1 ? '<p class="muted act-small">Use −£5 and +£5, type an amount, or drag one card onto another to move money.</p>' : ""}<ul class="act-tiles" id="act-spend" tabindex="-1">${d.spend.map((x) => tile(x, "spend")).join("")}</ul>${add("spend", "e.g. Food, phone, gas")}</div></div>
        ${d.spend.length > 1 ? `<h2>Move money</h2><div class="act-move">
          <label class="sr" for="mv-from">From</label><select id="mv-from">${d.spend.map((x) => `<option value="${esc(x.id)}"${A.mv?.from === x.id ? " selected" : ""}>From ${esc(x.label)}</option>`).join("")}</select>
          <label class="sr" for="mv-to">To</label><select id="mv-to">${d.spend.map((x) => `<option value="${esc(x.id)}"${(A.mv?.to ?? d.spend[1]?.id) === x.id ? " selected" : ""}>To ${esc(x.label)}</option>`).join("")}</select>
          <label class="sr" for="mv-p">Amount to move</label><input id="mv-p" class="act-amt" inputmode="decimal" placeholder="£"><button type="button" class="btn ghost" data-act="move">Move</button></div><div role="status" class="muted" id="mv-msg"></div>` : ""}
        ${bills.length ? `<h2>Bill days</h2><ol class="act-cal" aria-label="Bills by day of the month">${Array.from({ length: 31 }, (_, i) => { const b = bills.filter((x) => x.day === i + 1); return `<li class="${b.length ? "on" : ""}"${b.length ? "" : ' aria-hidden="true"'}><span>${i + 1}</span>${b.map((x) => `<i>${esc(x.label)}</i>`).join("")}</li>`; }).join("")}</ol>` : ""}`; },

    job: () => { const d = D("job"); d.vacancies ??= []; d.examples ??= []; d.app ??= {}; d.check ??= {}; d.prefs ??= [];
      const vs = d.vacancies, short = vs.filter((v) => v.state === "short"), lit = new Set(d.prefs.flatMap((p) => PREF_FACT[p] ?? []));
      const FACTS = [["hours", "Hours"], ["where", "Where"], ["travel", "Travel"], ["pay", "Pay"]];
      const app = (v) => d.app.vac !== v.id || !d.app.status || d.app.status === "none" ? "" : d.app.status === "submitted"
        ? `<span class="act-app sub">${d.app.sent ? "Submitted ✓ (worker confirmed)" : "Submitted? The worker confirms it"}</span>` : '<span class="act-app draft">Drafted, not sent</span>';
      const vac = (v) => `<li class="act-vac ${v.state ?? ""}" id="vac-${esc(v.id)}" tabindex="-1"><div class="act-vac-h"><b>${esc(v.title)}</b><span class="muted">${esc(v.employer ?? "")}</span>
          ${v.state ? `<span class="act-st st-${v.state === "short" ? "done" : "later"}">${v.state === "short" ? "Shortlisted" : "Ruled out"}</span>` : ""}</div>
        <dl class="act-facts">${FACTS.map(([k, w]) => `<div class="${lit.has(k) ? "lit" : ""}"><dt>${w}</dt><dd>${esc(v[k] || "–")}</dd></div>`).join("")}</dl>
        ${d.prefs.length ? `<div class="act-fits" role="group" aria-label="Does ${esc(v.title)} have what matters?">${d.prefs.map((p) => `<button type="button" class="act-fit" data-act="fit" data-v="${esc(v.id)}" data-p="${esc(p)}" aria-pressed="${!!v.fits?.[p]}">${v.fits?.[p] ? "✓ " : ""}${esc(p)}</button>`).join("")}</div>` : ""}
        <div class="seg" role="group" aria-label="${esc(v.title)}">${[["short", "Shortlist"], ["out", "Rule out"]].map(([k, w]) => `<button type="button" data-act="vstate" data-v="${esc(v.id)}" data-s="${k}" aria-pressed="${v.state === k}">${w}</button>`).join("")}</div>
        ${v.state ? field(`why-${v.id}`, "Why? (your words)", v.why ?? "", `data-why="${esc(v.id)}" maxlength="120" placeholder="${v.state === "out" ? "e.g. Too far to travel" : "e.g. Close to home"}"`) : ""}
        ${v.state === "short" ? `<div class="label">What next for this job?</div>${chips(`vnext:${v.id}`, Object.entries(NEXT_STEPS), v.next ?? "", `Next step for ${v.title}`)}
          ${v.next ? `<div class="act-vac-next" id="vnext-${esc(v.id)}"><span>Next: <b>${esc(NEXT_STEPS[v.next])}</b></span>${app(v)}${suggestBtn(`vac-${v.id}`)}</div>` : app(v)}` : ""}</li>`;
      const comp = vs.filter((v) => v.state !== "out");
      return `<h2>What matters to you?</h2>${chips("pref", [...PREFS, ...d.prefs.filter((p) => !PREFS.includes(p))].map((p) => [p, p]), d.prefs, "What matters to you in a job")}
        ${vs.length ? `<ul class="act-vacs" id="jv-list" tabindex="-1">${vs.map(vac).join("")}</ul>` : ""}
        ${comp.length > 1 ? `<details class="act-add act-cmp"><summary>Compare side by side (${comp.length})</summary><div class="act-compare" role="region" aria-label="Jobs side by side" tabindex="0"><table><caption class="sr">Jobs side by side</caption><thead><tr><th scope="col">Job</th>${comp.map((v) => `<th scope="col">${esc(v.title)}</th>`).join("")}</tr></thead><tbody>
          ${FACTS.map(([k, w]) => `<tr class="${lit.has(k) ? "lit" : ""}"><th scope="row">${w}</th>${comp.map((v) => `<td>${esc(v[k] || "–")}</td>`).join("")}</tr>`).join("")}
          ${d.prefs.map((p) => `<tr><th scope="row">${esc(p)}?</th>${comp.map((v) => `<td>${v.fits?.[p] ? "✓ Yes" : "Not yet"}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>` : ""}
        ${vs.length < 3 ? `<details class="act-add"${vs.length ? "" : " open"}><summary>Add a job advert (${vs.length} of 3)</summary><div class="act-grid2">
          ${field("jv-title", "Job", "", 'maxlength="60" placeholder="e.g. Kitchen porter"')}${field("jv-employer", "Employer", "", 'maxlength="60"')}${field("jv-hours", "Hours", "", 'maxlength="40" placeholder="e.g. 16 a week, days"')}
          ${field("jv-where", "Where", "", 'maxlength="40"')}${field("jv-travel", "Travel", "", 'maxlength="40" placeholder="e.g. 15 min bus"')}${field("jv-pay", "Pay", "", 'maxlength="40"')}</div>
          <button type="button" class="btn" data-act="addjob">Add advert</button></details>` : ""}
        <h2>Your own examples</h2><p class="muted">What the advert asks for, and a time you did it.</p>
        ${d.examples.length ? `<ol class="act-ex">${d.examples.map((x, i) => `<li><b>"${esc(x.text)}"</b>${x.need ? `<span class="muted"> for: ${esc(x.need)}</span>` : ""} <span class="pill soft">${x.help === "prompt" ? "After a prompt" : "On their own"}</span> <button type="button" class="btn ghost sm" data-act="delex" data-v="${i}" aria-label="Remove example ${i + 1}">✕</button></li>`).join("")}</ol>` : ""}
        <div class="act-grid2">${field("ex-need", "The advert asks for", "", 'maxlength="80" placeholder="e.g. Reliable"')}${field("ex-text", "My example", "", 'maxlength="200" placeholder="e.g. I was on time for my volunteering every week"')}</div>
        ${chips("exhelp", [["alone", "On their own"], ["prompt", "After a prompt"]], A.exHelp ?? "alone", "How it came")}<button type="button" class="btn ghost" data-act="addex">Add example</button>
        ${short.length ? `<h2>The application</h2><label class="label" for="app-vac">Which job?</label><select id="app-vac">${short.map((v) => `<option value="${esc(v.id)}"${d.app.vac === v.id ? " selected" : ""}>${esc(v.title)}</option>`).join("")}</select>
          <div class="chips tap act-appst" role="group" aria-label="Application status">${[["none", "Not started"], ["drafted", "Drafted"], ["submitted", "Submitted"]].map(([v, w]) => `<button type="button" class="chip" data-act="appst" data-v="${v}" data-st="${v}" aria-pressed="${(d.app.status ?? "none") === v}">${w}</button>`).join("")}</div>
          ${d.app.status === "submitted" && !d.app.sent ? '<div class="act-warn">Counts as drafted until the worker confirms it was really submitted.</div>' : ""}
          ${field("app-deadline", "Next deadline (optional)", d.deadline ?? "", 'type="date"')}
          <div class="label">Checklist</div>${chips("jcheck", JOB_CHECK.map((x) => [x, x]), Object.keys(d.check).filter((k) => d.check[k]), "Application checklist")}` : ""}`; },

    drugs: () => recovery("drugs"), alcohol: () => recovery("alcohol"),
    talk: () => `<div class="act-hero"><span class="act-goal-art">${artFor("talk")}</span><p class="act-lead">Talk it through. Write down what you agree in What we agreed.</p></div>`,
    own: () => `<div class="act-hero"><span class="act-goal-art">${artFor("own")}</span><p class="act-lead">In your words: <b>"${esc(A.own)}"</b></p></div><p class="muted">Write down what you agree in What we agreed.</p>`,
  };
  for (const [k, f] of Object.entries(PRACTICE)) WORK[k] = () => f.view(D(k), { A, esc, field, area, chips, day }); // practice flows (public/flows/)

  // Recovery and alcohol: private, optional, support not treatment. Each thing that would help opens its own space.
  const step = (n, at, label, body) => (at >= n ? `<li class="act-stp" id="stp-${label.id}"><h3>${esc(label.t)}</h3>${body}</li>` : "");
  const recovery = (k) => { const d = D(k), alc = k === "alcohol";
    if (!d.ok) return `<div class="act-gate"><span class="act-goal-art">${FLOWS[k].card.art}</span><p class="act-lead">This part is private and optional. You choose what to share. We can stop any time.</p>
      <div class="row"><button type="button" class="btn" data-act="gate" data-v="yes">Yes, let's do it</button><button type="button" class="btn ghost" data-act="gate" data-v="no">Not today</button></div></div>`;
    if (d.optOut) return '<p class="act-lead">You chose not to do this today. That\'s fine.</p>';
    d.help ??= []; d.situations ??= []; d.contacts ??= []; d.check ??= {}; d.plan ??= {}; d.appt ??= {}; d.talk ??= {};
    const ap = d.appt, tp = d.talk, has = (h) => d.help.includes(h), list = svcs();
    const slot = (id, label, value) => `<div class="act-slot${value ? " on" : ""}" id="${id}"><dt>${label}</dt><dd>${value ? esc(value) : '<span class="muted">Not yet</span>'}</dd></div>`;
    const apAt = ap.step ?? 0, tpAt = tp.step ?? 0;
    const apptCard = has("Getting to an appointment") ? `<section class="act-space" id="sp-appt" aria-labelledby="sp-appt-h"><h2 id="sp-appt-h">Getting to the appointment</h2>
      <div class="act-split"><dl class="act-apcard" aria-label="Your appointment card"><div class="act-apcard-top" aria-hidden="true">${ART.appointment}</div>
          ${slot("ap-when-slot", "When", [ap.date && day(ap.date), ap.time].filter(Boolean).join(", ") + (ap.where ? ` · ${ap.where}` : ""))}${slot("ap-who-slot", "Who can help", ap.who === "on my own" ? "Going on my own" : ap.byWorker ? `${ap.who} (my worker)` : ap.who && ap.who[0].toUpperCase() + ap.who.slice(1))}
          ${slot("ap-q-slot", "Questions to ask", (ap.q ?? []).join(" · "))}<div class="act-apcard-f">${suggestBtn("appt")}</div></dl>
        <ol class="act-stps">${step(0, apAt, { id: "ap-1", t: "1. When is it?" }, `<div class="act-grid2">${field("ap-date", "Day", ap.date ?? "", 'type="date"')}${field("ap-time", "Time", ap.time ?? "", 'type="time"')}</div>
            ${field("ap-where", "Where?", ap.where ?? "", 'maxlength="80" placeholder="e.g. The drop-in on the high street"')}`)}
          ${step(1, apAt, { id: "ap-2", t: "2. Who can help you get there?" }, chips("apwho", [[me || "my worker", `${me || "My worker"} (my worker)`], ["a person I trust", "Someone I trust"], ["someone from the service", "Someone from the service"], ["on my own", "I'll go on my own"], ...list.map((s) => [s.name, s.name])], ap.who ?? "", "Who can help", "ap-who"))}
          ${step(2, apAt, { id: "ap-3", t: "3. Questions to ask" }, `${chips("apq", QUESTIONS[k].map((x) => [x, x]), ap.q ?? [], "Questions to ask", "ap-q")}
            <div class="act-addrow">${field("ap-ownq", "Your own question", "", 'maxlength="120" placeholder="e.g. Can I bring my sister?"')}<button type="button" class="btn ghost" data-act="apownq">Add</button></div>
            <div class="label">Ready?</div>${chips("rcheck", APPT.map((x) => [x, x]), Object.keys(d.check).filter((x) => d.check[x]), "Ready for the appointment", "rc-check")}`)}</ol></div>
        ${apAt < 2 ? `<button type="button" class="btn act-reveal" data-act="apnext">Next detail: ${apAt === 0 ? "who can help" : "questions to ask"}</button>` : ""}</section>` : "";
    const talkSpace = has("Talking to a service") || has("Talking to someone") ? `<section class="act-space" id="sp-talk" aria-labelledby="sp-talk-h"><h2 id="sp-talk-h">Getting ready to talk to a service</h2>
      <div class="act-split"><ol class="act-script" aria-label="What you'll say">${[["Who", tp.to], ["You say", tp.say], ["You ask", tp.ask], ["If they can't help today", tp.ifnot]].map(([w, v], i) => `<li class="${v ? "on" : ""}" id="tp-b${i}"><span>${w}</span><b>${v ? esc(v) : "…"}</b></li>`).join("")}<li class="act-script-f">${suggestBtn("talk")}</li></ol>
        <ol class="act-stps">${step(0, tpAt, { id: "tp-1", t: "1. Who will you talk to?" }, `${list.length ? chips("tpto", list.map((s) => [s.name, s.name]), tp.to ?? "", "Who you'll talk to", "tp-to") : ""}
            ${field(list.length ? "tp-other" : "tp-to", list.length ? "Someone else" : "Who will you talk to?", list.some((s) => s.name === tp.to) ? "" : tp.to ?? "", 'maxlength="60" placeholder="e.g. My GP surgery"')}`)}
          ${step(1, tpAt, { id: "tp-2", t: "2. What do you want to say?" }, `${chips("tpsay", SAY[k].map((x) => [x, x]), tp.say ?? "", "Ways to start", "tp-say-c")}${area("tp-say", "Or in your own words", tp.say ?? "", "")}`)}
          ${step(2, tpAt, { id: "tp-3", t: "3. What will you ask?" }, `${chips("tpask", QUESTIONS[k].map((x) => [x, x]), tp.ask ?? "", "What to ask", "tp-ask-c")}${area("tp-ask", "Or your own question", tp.ask ?? "", "")}`)}
          ${step(3, tpAt, { id: "tp-4", t: "4. If they can't help today" }, chips("tpifnot", IF_NOT.map((x) => [x, x]), tp.ifnot ?? "", "If they can't help today", "tp-ifnot"))}</ol></div>
        ${tpAt < 3 ? `<button type="button" class="btn act-reveal" data-act="tpnext">Show the next part</button>` : ""}
        ${list.length ? `<details class="act-add"><summary>Services from the directory</summary><p class="muted">Nothing is sent from here.</p><ul class="act-svcs" id="rc-svcs">${list.map((s) => { const c = d.contacts.find((x) => x.id === s.id);
          return `<li id="svc-${esc(s.id)}"><b>${esc(s.name)}</b>${s.phone ? ` <span class="muted">${esc(s.phone)}</span>` : ""}${chips(`contact:${s.id}`, [["", "Not now"], ...Object.entries(CONTACT)], c?.status ?? "", `${s.name}: contact`)}</li>`; }).join("")}</ul></details>`
          : '<p class="muted">No service for this in the Services directory yet. Your worker can ask a manager to add the local one.</p>'}</section>` : "";
    const hard = has("A plan for a hard situation") || has("Cutting down") || has("Telling someone I trust") ? `<section class="act-space" id="sp-plan" aria-labelledby="sp-plan-h"><h2 id="sp-plan-h">${has("Telling someone I trust") && !has("A plan for a hard situation") && !has("Cutting down") ? "Telling someone you trust" : "A plan for the harder times"}</h2>
      ${has("A plan for a hard situation") || has("Cutting down") ? `<div class="label">When do you want support?</div>${chips("sit", SITUATIONS.map((x) => [x, x]), d.situations, "When you want support", "rc-sit")}` : ""}
      <div class="act-grid2">${field("pl-what", "What will you do?", d.plan.what ?? "", `maxlength="120" placeholder="${alc ? "e.g. Have a drink-free evening on Friday" : "e.g. Go to the drop-in together"}"`)}${field("pl-date", "When?", d.plan.date ?? "", 'type="date"')}
        ${field("pl-person", "Who will support you?", d.plan.person ?? "", 'maxlength="60" placeholder="e.g. My sister, my worker"')}</div>
      <div class="label">How will you contact them?</div>${chips("plhow", [["phone", "Phone"], ["text", "Text"], ["in person", "In person"]], d.plan.how ?? "", "How to contact them")}
      ${has("Telling someone I trust") ? area("rc-msg", "A message to send later (optional, not sent from here)", d.message ?? "", "e.g. Hi, can we talk on Sunday?") : ""}
      <div class="act-plan-f">${suggestBtn("plan")}</div></section>` : "";
    return `<h2>${alc ? "What would you like help with?" : "What would help today?"}</h2>${chips("helpw", HELP_WITH[k].map((x) => [x, x]), d.help, "Help with", "rc-help")}
      <div class="label">Your goal (optional)</div>${chips("goal", GOALS[k].map((x) => [x, x]), d.goal ?? "", "Your goal", "rc-goal")}
      ${apptCard}${talkSpace}${hard}
      ${d.help.length ? `${area("rc-priority", "What matters most to you right now? (your words)", d.priority ?? "", "Their words")}
      <div class="label">Would you like support with this?</div>${chips("offer", [["yes", "Yes"], ["no", "Not now"]], d.offer ?? "", "Support offered", "rc-offer")}` : '<p class="muted">Pick what would help. Its space opens here.</p>'}
      <p class="muted act-small">This is not medical advice. For health worries, talk to a GP or the service.</p>`; };

  // A topic from /flows draws and wires itself (flows/index.js has the shape).
  const fctx = () => ({ esc, first, me, services: ctx.services ?? [], by, save: (msg) => save(msg),
    addAction: ({ what, who, when, status } = {}) => { const n = A.cards.length, c = addCard(A, { text: what, owner: OWNERS(first, me).some(([k]) => k === who) ? who : "tenant", due: when || "", status: STATUS[status] ? status : "discussed", by: by() });
      if (c && A.cards.length > n) flash.push(`card-${c.id}`); return c; } });

  const work = () => { const k = A.flow, f = FLOWS[k], t = f?.title ?? (k === "own" ? "Something else" : "Talk it through");
    return `<div class="act-who seg" role="group" aria-label="Who is using the screen">${[["tenant", first], ["worker", me || "Worker"]].map(([v, w]) => `<button type="button" data-act="by" data-v="${v}" aria-pressed="${by() === v}">${esc(w)} is typing</button>`).join("")}</div>
    <div class="act-grid${enter ? " act-enter" : ""}"><div class="act-goalbar"><span class="act-gb-art">${f?.card?.art ?? artFor(k)}</span><div class="act-gb-goal"><span class="act-k">Today's goal</span><h1 id="act-h" tabindex="-1">${esc(t)}</h1></div>
        <div class="act-gb-next" id="act-next"><span class="act-k">Next useful step</span><b>${esc(nextUp(A, k))}</b></div><div class="act-watch" id="act-watch"></div></div>
      <main class="act-work" aria-labelledby="act-h" id="act-work">${WORK[k] ? WORK[k]() : f?.view ? f.view(D(k), fctx()) : WORK.talk()}</main>${side()}</div>
    <footer class="act-bar"><button type="button" class="btn ghost" data-act="view" data-v="choose">Change topic</button><button type="button" class="btn" data-act="view" data-v="back">${A.ret ? "Back to Read back" : "Read it back"}</button></footer>`; };

  const back = () => { const list = readBack(A, first, me);
    const item = (s) => { const st = A.rb?.[s.id];
      return `<li id="rb-${esc(s.id)}" class="act-rbc ${st ?? ""}" tabindex="-1"><p>${esc(s.short ?? s.text)}</p>
        ${s.grp === "next" ? `<div class="act-rbm"><span>Agreed: ${esc(s.who)}</span>${s.due ? `<span>By ${esc(s.due)}</span>` : "<span>No date yet</span>"}<span class="act-st st-${s.status}">${s.status === "discussed" ? "Still to do" : esc(s.state)}</span></div>` : ""}
        <div class="row">${[["ok", "That's right"], ["change", "Change"], ["pass", "Pass"]].map(([k, w]) => `<button type="button" class="btn ghost sm" data-act="rb" data-v="${esc(s.id)}" data-s="${k}" aria-pressed="${st === k}"${k === "change" && s.ref ? ` aria-label="Change: go back to this part"` : ""}>${w}</button>`).join("")}</div>
        ${st === "change" && !s.ref ? `<label class="label" for="ch-${esc(s.id)}">What should it say?</label><input id="ch-${esc(s.id)}" data-change="${esc(s.id)}" value="${esc(A.changes?.[s.id] ?? "")}" maxlength="200">` : ""}
        ${A.changes?.[s.id] ? `<p class="act-ch">Change: "${esc(A.changes[s.id])}"</p>` : ""}</li>`; };
    return `<main class="act-main act-back"><h1 id="act-h" tabindex="-1">Read it back</h1><p class="act-lead">Is this right? You can change any part, or pass.</p>
    ${list.length && globalThis.speechSynthesis ? `<button type="button" class="btn ghost act-speak" data-act="speak" aria-pressed="${!!A.speaking}">${A.speaking ? "Stop reading" : "Read it aloud"}</button>` : ""}
    ${list.length ? `<div class="act-rbgs">${GROUPS.map(([g, w]) => { const mine = list.filter((s) => s.grp === g); return mine.length ? `<section class="act-rbg" aria-labelledby="rbg-${g}"><h2 id="rbg-${g}">${w}</h2><ol class="act-rb">${mine.map(item).join("")}</ol></section>` : ""; }).join("")}</div>` : '<p class="muted">Nothing to read back yet.</p>'}
    <footer class="act-bar"><button type="button" class="btn ghost" data-act="view" data-v="${A.flow ? "work" : "choose"}">Back</button><button type="button" class="btn" data-act="finish">We're done</button></footer></main>`; };

  // ---------- Draw, keeping focus where it was ----------
  const keyOf = (el) => (!el || el === document.body ? "" : el.id ? `#${CSS.escape(el.id)}` : el.dataset?.act ? ["act", "v", "s", "p"].filter((x) => el.dataset[x] != null).map((x) => `[data-${x}="${CSS.escape(el.dataset[x])}"]`).join("") : "");
  const draw = (focus = keyOf(document.activeElement)) => {
    const scroll = dlg.querySelector(".act-in")?.scrollTop ?? 0;
    const bar = dlg.querySelector(":scope > .vb"); // the voice bar (voicebar.js) stays, listening, through every redraw
    dlg.innerHTML = `<div class="act-in">${top()}${A.view === "work" && A.flow ? work() : A.view === "back" ? back() : choose()}</div>`;
    if (bar) dlg.append(bar);
    dlg.querySelector(".act-in").scrollTop = scroll;
    (focus ? dlg.querySelector(focus) : null)?.focus({ preventScroll: true });
    const root = dlg.querySelector("#act-work"), f = FLOWS[A.flow];
    if (A.view === "work" && root && !WORK[A.flow] && f?.wire) f.wire(root, D(A.flow), fctx());
    for (const id of flash) { const el = dlg.querySelector(`#${CSS.escape(id)}`); if (el) { el.classList.add("act-flash"); if (!reduced()) setTimeout(() => el.classList.remove("act-flash"), 900); } }
    flash = []; enter = false; A.delta = "";
    wireDrag(); offerClip(); PRACTICE[A.flow]?.wire?.(dlg, api);
  };
  const go = (view) => { A.view = view; store(); draw(""); dlg.querySelector(".act-in").scrollTop = 0; dlg.querySelector("#act-h")?.focus(); };
  const save = (msg) => { store(); draw(); if (msg) say(msg); };
  const say = (msg) => { const s = dlg.querySelector("#act-cmsg") ?? dlg.querySelector("#mv-msg"); toast(msg); if (s) s.textContent = msg; const l = dlg.querySelector("#act-say"); if (l) l.textContent = msg; };
  const hide = () => { if (dlg.open) dlg.close(); };
  dlg.addEventListener("cancel", (e) => { if (dlg.querySelector("dialog[open]")) return; e.preventDefault(); hide(); }); // Esc: the discreet exit
  dlg.addEventListener("close", () => { dlg.remove(); ctx.onClose?.(); });
  // Go to an entry (Read back's Change, a suggestion's card): open whatever hides it, bring it into view, focus it.
  const reach = (sel) => { const el = dlg.querySelector(sel); if (!el) return dlg.querySelector("#act-h")?.focus();
    el.closest("details:not([open])")?.setAttribute("open", ""); el.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" });
    (el.matches("input, select, textarea, button, [tabindex]") ? el : el.querySelector("input, select, textarea, button") ?? el).focus({ preventScroll: true }); };

  // Watch and try: a short clip beside the step, if there is one for this topic (no-op without /videolib.js).
  const offerClip = () => { if (A.view !== "work" || !FLOWS[A.flow]) return;
    watchClips().then((w) => { const slot = dlg.querySelector("#act-watch"), v = w?.videosFor?.([A.flow])?.[0]; if (!slot || !v) return;
      slot.innerHTML = `<button type="button" class="btn ghost sm" id="act-watch-b">▶ Watch and try: ${esc(v.title)}${v.minutes ? ` (${v.minutes} min)` : ""}</button>`;
      slot.querySelector("button").onclick = () => { const at = dlg.querySelector(".act-in").scrollTop;
        w.openWatch(dlg, { L, saved, first, list: [v], id: v.id, toast, onReal: () => {}, onClose: () => { dlg.querySelector(".act-in").scrollTop = at; dlg.querySelector("#act-watch-b")?.focus({ preventScroll: true }); } }); }; }); };

  const val = (id) => dlg.querySelector(`#${id}`)?.value.trim() ?? "";
  const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  // Keep what is typed in the action editor across redraws (a chip tap, a topic change), so nothing typed is lost.
  const keepEditor = () => { if (adding && dlg.querySelector("#act-ctext")) Object.assign(adding, { text: val("act-ctext"), due: val("act-cdue"), kind: val("act-ckind") }); };
  const pick = (v, b) => { chooseFlow(A, v); enter = true; store();
    if (reduced() || !b) return go("work");
    b.classList.add("act-picked"); dlg.querySelector(".act-main")?.classList.add("act-leaving"); setTimeout(() => go("work"), 160); };
  const H = {
    hide, view: (v) => { keepEditor(); if (v !== "work") A.ret = ""; go(v); },
    flow: (v, b) => { keepEditor(); adding = null; pick(v, b); },
    ownopen: () => { A.ownOpen = !A.ownOpen; draw(); if (A.ownOpen) dlg.querySelector("#act-own")?.focus(); },
    own: () => { const t = val("act-own"); if (!t) return say("Write it in a few words first."); A.own = t; adding = null; pick("own", dlg.querySelector("#goal-own")); },
    pass: () => { A.passed = !A.flows.length && !A.own; A.view = "choose"; store(); toast(A.passed ? `${first} chose not to do an activity today. That's fine.` : "Stopped here. That's fine."); hide(); }, // after some work: stop, keep what was done
    by: (v) => { A.by = v; save(); },
    // What we agreed
    addopen: () => { adding = { owner: "tenant" }; A.sideOpen = true; draw(); dlg.querySelector("#act-ctext")?.focus(); },
    addcancel: () => { adding = null; draw(); dlg.querySelector(".act-addbtn")?.focus(); },
    suggest: (key) => { const s = suggested(A).find((x) => x.key === key); if (!s) return;
      if (s.added) return H.seecard(s.added.id);
      adding = { text: s.text, owner: s.owner, due: s.due, kind: s.kind, from: s.key }; A.sideOpen = true; draw(); reach("#act-ctext"); say("Check it, then tap Add to What we agreed."); },
    seecard: (id) => { A.sideOpen = true; draw(); reach(`#card-${CSS.escape(id)}`); },
    cowner: (v) => { keepEditor(); adding.owner = v; draw(); },
    opencard: (v) => { A.openCard = A.openCard === v ? "" : v; draw(); },
    addcard: () => { keepEditor(); const n = A.cards.length, c = addCard(A, { text: adding.text, owner: adding.owner ?? "tenant", due: adding.due, kind: adding.kind, by: by(), ...(adding.from && { from: adding.from }) });
      if (!c) { dlg.querySelector("#act-cmsg").textContent = "Say what will happen first."; return dlg.querySelector("#act-ctext").focus(); }
      const isNew = A.cards.length > n; adding = null; if (isNew) flash.push(`card-${c.id}`);
      save(isNew ? `Added to What we agreed: ${c.text}` : `Already in What we agreed: ${c.text}`); dlg.querySelector(`#card-${CSS.escape(c.id)}`)?.focus(); },
    delcard: (v) => { A.cards = A.cards.filter((c) => c.id !== v); save("Removed."); dlg.querySelector("#act-side-h")?.focus(); },
    // Budget: every change shows on its card and on the balance at once
    per: (v) => { D("budget").per = v; save(); },
    addrow: (kind) => { const label = val(`new-${kind}`), raw = val(`newp-${kind}`), p = raw ? pence(raw) : null;
      if (!label) { say("Give the line a name first."); return dlg.querySelector(`#new-${kind}`).focus(); }
      if (raw && p === null) { say("Type an amount like 12.50, or leave it blank to check later."); return dlg.querySelector(`#newp-${kind}`).focus(); }
      const x = { id: newId("b"), label, p, check: p === null, by: by() }; (D("budget")[kind] ??= []).push(x); changed(x, p === null ? `${label} added, to check.` : `${label} added: ${money(p)}.`); dlg.querySelector(`#new-${kind}`)?.focus(); },
    nudge: (v, b) => { const x = rowOf(v), p = Math.max(0, (Number.isInteger(x.p) ? x.p : 0) + Number(b.dataset.s)); x.p = p; x.by ??= by(); changed(x, `${x.label}: ${money(p)}`); },
    check: (v) => { const x = rowOf(v); x.check = !x.check; save(); },
    delrow: (v) => { const b = D("budget"); b.income = b.income.filter((x) => x.id !== v); b.spend = b.spend.filter((x) => x.id !== v); flash.push("act-bal"); save("Removed."); },
    move: () => { A.mv = { from: val("mv-from"), to: val("mv-to") }; const res = moveMoney(D("budget"), A.mv.from, A.mv.to, pence(val("mv-p")));
      if (res.ok) { D("budget").moves.at(-1).by = by(); flash.push(`row-${A.mv.from}`, `row-${A.mv.to}`); } store(); draw(); say(res.msg); },
    // Job
    pref: (v) => { const d = D("job"); d.prefs = toggle(d.prefs, v); save(); },
    fit: (v, b) => { const x = D("job").vacancies.find((y) => y.id === v); (x.fits ??= {})[b.dataset.p] = !x.fits[b.dataset.p]; save(); },
    vstate: (v, b) => { const x = D("job").vacancies.find((y) => y.id === v); x.state = x.state === b.dataset.s ? "" : b.dataset.s; x.by = by();
      const d = D("job"); if (x.state !== "short" && d.app.vac === v) d.app = {}; if (x.state === "short" && !d.app.vac) d.app.vac = v; flash.push(`vac-${v}`); save(x.state === "out" ? `Ruled out ${x.title}.` : x.state ? `Shortlisted ${x.title}.` : ""); },
    addjob: () => { const t = val("jv-title"); if (!t) { say("Give the job a name first."); return dlg.querySelector("#jv-title").focus(); }
      const v = { id: newId("v"), title: t, employer: val("jv-employer"), hours: val("jv-hours"), where: val("jv-where"), travel: val("jv-travel"), pay: val("jv-pay"), by: by() }; D("job").vacancies.push(v); flash.push(`vac-${v.id}`); save(`Added ${t}.`); },
    exhelp: (v) => { A.exHelp = v; draw(); },
    addex: () => { const t = val("ex-text"); if (!t) { say("Write the example first."); return dlg.querySelector("#ex-text").focus(); }
      D("job").examples.push({ text: t, need: val("ex-need"), help: A.exHelp ?? "alone", by: by() }); save("Example added."); dlg.querySelector("#ex-need")?.focus(); },
    delex: (v) => { D("job").examples.splice(+v, 1); save("Removed."); },
    appst: (v) => { const d = D("job"); d.app.status = v; if (v !== "submitted") d.app.sent = false; if (d.app.vac) flash.push(`vac-${d.app.vac}`); save(); },
    jcheck: (v) => { const d = D("job"); d.check[v] = !d.check[v]; save(); },
    // Recovery and alcohol (the open flow)
    gate: (v) => { const d = D(A.flow); d.ok = true; d.optOut = v === "no"; save(v === "no" ? "That's fine. Nothing more is asked." : ""); dlg.querySelector("#act-h")?.focus(); },
    goal: (v) => { const d = D(A.flow); d.goal = d.goal === v ? "" : v; save(); },
    helpw: (v) => { const d = D(A.flow), on = !d.help.includes(v); d.help = toggle(d.help, v); const sp = { "Getting to an appointment": "sp-appt", "Talking to a service": "sp-talk", "Talking to someone": "sp-talk" }[v] ?? "sp-plan";
      if (on) flash.push(sp); save(on ? `${v}: its space is open below.` : ""); },
    sit: (v) => { const d = D(A.flow); d.situations = toggle(d.situations, v); save(); },
    plhow: (v) => { const p = D(A.flow).plan; p.how = p.how === v ? "" : v; save(); },
    offer: (v) => { const d = D(A.flow); d.offer = d.offer === v ? "" : v; save(); },
    rcheck: (v) => { const d = D(A.flow); d.check[v] = !d.check[v]; save(); },
    apnext: () => { const ap = D(A.flow).appt; ap.step = Math.min(2, (ap.step ?? 0) + 1); flash.push(`stp-ap-${ap.step + 1}`); save(); reach(ap.step === 1 ? "#ap-who" : "#ap-q"); },
    apwho: (v, b) => { const ap = D(A.flow).appt; ap.who = ap.who === v ? "" : v; ap.byWorker = !!ap.who && v === (me || "my worker"); landed("ap-who-slot", ap.who && `${b.textContent.replace("✓", "").trim()}: on your appointment card.`); },
    apq: (v) => { const ap = D(A.flow).appt; ap.q = toggle(ap.q ?? [], v); landed("ap-q-slot", ap.q.includes(v) && `Added to your questions: ${v}`); },
    apownq: () => { const t = val("ap-ownq"); if (!t) return say("Write the question first."); const ap = D(A.flow).appt; ap.q = [...new Set([...(ap.q ?? []), t])]; landed("ap-q-slot", `Added to your questions: ${t}`); dlg.querySelector("#ap-ownq")?.focus(); },
    tpnext: () => { const tp = D(A.flow).talk; tp.step = Math.min(3, (tp.step ?? 0) + 1); flash.push(`stp-tp-${tp.step + 1}`); save(); reach(`#stp-tp-${tp.step + 1}`); },
    tpto: (v) => { const tp = D(A.flow).talk; tp.to = tp.to === v ? "" : v; landed("tp-b0", tp.to && `You'll talk to ${tp.to}.`); },
    tpsay: (v) => { const tp = D(A.flow).talk; tp.say = v; landed("tp-b1", "Added: what you'll say."); },
    tpask: (v) => { const tp = D(A.flow).talk; tp.ask = v; landed("tp-b2", "Added: what you'll ask."); },
    tpifnot: (v) => { const tp = D(A.flow).talk; tp.ifnot = tp.ifnot === v ? "" : v; landed("tp-b3", tp.ifnot && "Added: what to do if they can't help today."); },
    // Read back: Change goes straight back to the entry; without one, say what it should say (kept as their words for the worker)
    rb: (v, b) => { const s = readBack(A, first, me).find((x) => x.id === v); (A.rb ??= {})[v] = b.dataset.s;
      if (b.dataset.s !== "change") { delete A.changes?.[v]; store(); return draw(); }
      if (!s?.ref) { (A.said ??= {})[v] = s?.text ?? ""; store(); draw(); return dlg.querySelector(`#ch-${CSS.escape(v)}`)?.focus(); }
      A.ret = v; const k = s.view === "choose" ? "" : s.sec || A.cards.find((c) => c.id === s.card)?.flow;
      if (k && FLOWS[k] && k !== A.flow) chooseFlow(A, k);
      if (/^ap-/.test(s.ref)) D(A.flow).appt.step = 2; if (/^tp-/.test(s.ref)) D(A.flow).talk.step = 3;
      if (s.card) A.sideOpen = true;
      go(s.view === "choose" ? "choose" : "work"); reach(`#${CSS.escape(s.ref)}`); say("Change it here, then go back to Read back."); },
    // Read it aloud (optional): the same lines as on screen; private parts not agreed and staff-only words are never said.
    speak: () => { if (A.speaking) { A.speaking = false; stopSpeaking(); return draw(); } A.speaking = true; draw(); speak(readBack(A, first, me), { onEnd: () => { A.speaking = false; if (dlg.open) draw(); } }); },
    finish: () => { A.view = A.flow ? "work" : "choose"; A.ret = ""; store(); toast("Thank you. The worker checks it before it goes in the note."); hide(); },
  };
  // A detail lands on its card: stored, redrawn, the card's slot highlighted and the change said in words.
  const landed = (slotId, msg) => { flash.push(slotId); save(msg || ""); };
  const changed = (x, msg) => { const t = budgetTotals(D("budget")); A.delta = `${t.left < 0 ? "Short by" : "Left"} ${money(Math.abs(t.left))} now`; flash.push(`row-${x.id}`, "act-bal"); save(`${msg}. ${A.delta}.`); };
  const rowOf = (id) => { const b = D("budget"); return [...b.income, ...b.spend].find((x) => x.id === id); };
  dlg.addEventListener("click", (e) => { const b = e.target.closest("[data-act]"); if (!b || b.disabled || !dlg.contains(b) || b.closest("dialog") !== dlg) return;
    const [name, id] = b.dataset.act.split(":");
    if (name === "status") { const c = A.cards.find((x) => x.id === id); c.status = b.dataset.v; flash.push(`card-${c.id}`); return save(`${c.text}: ${STATUS[c.status]}`); }
    if (name === "contact") { const d = D(A.flow); d.contacts = d.contacts.filter((x) => x.id !== id); const s = svcs().find((x) => x.id === id);
      if (b.dataset.v) d.contacts.push({ id, name: s?.name ?? id, status: b.dataset.v }); return save(); }
    if (name === "vnext") { const v = D("job").vacancies.find((y) => y.id === id); v.next = v.next === b.dataset.v ? "" : b.dataset.v; flash.push(`vnext-${id}`); return save(v.next ? `Next for ${v.title}: ${NEXT_STEPS[v.next]}` : ""); }
    (H[name] ?? PRACTICE[A.flow]?.on?.[name])?.(b.dataset.v, b, api);
    if (!reduced() && b.classList.contains("chip")) navigator.vibrate?.(10); });
  // Typed answers: saved as typed (no redraw, so typing is never interrupted); amounts and dates on change.
  dlg.addEventListener("input", (e) => { const t = e.target, d = A.flow && FLOWS[A.flow] && D(A.flow);
    if (PRACTICE[A.flow]?.input?.(t, d)) return store();
    if (t.id === "rc-priority") d.priority = t.value; else if (t.id === "rc-msg") d.message = t.value;
    else if (t.dataset.why) D("job").vacancies.find((v) => v.id === t.dataset.why).why = t.value;
    else if (t.dataset.change) (A.changes ??= {})[t.dataset.change] = t.value;
    else if (/^pl-(what|person)$/.test(t.id)) d.plan[t.id.slice(3)] = t.value;
    else if (t.id === "ap-where") d.appt.where = t.value;
    else if (t.id === "tp-say" || t.id === "tp-ask") d.talk[t.id.slice(3)] = t.value;
    else if (t.id === "tp-other" || t.id === "tp-to") d.talk.to = t.value;
    else return; store(); });
  dlg.addEventListener("change", (e) => { const t = e.target;
    if (t.dataset.amt) { const x = rowOf(t.dataset.amt), p = t.value.trim() ? pence(t.value) : null;
      if (t.value.trim() && p === null) { say("Type an amount like 12.50, or leave it blank to check later."); return t.focus(); }
      x.p = p; if (p === null) x.check = true; x.by ??= by(); return changed(x, `${x.label}: ${p === null ? "to check" : money(p)}`); }
    if (t.dataset.day) { rowOf(t.dataset.day).day = +t.value || 0; return save(); }
    if (t.id === "app-vac") { D("job").app.vac = t.value; return save(); }
    if (t.id === "app-deadline") { D("job").deadline = t.value; return save(); }
    if (t.id === "pl-date") { D(A.flow).plan.date = t.value; return save(t.value ? `Plan date: ${day(t.value)}` : ""); }
    if (t.id === "ap-date" || t.id === "ap-time") { D(A.flow).appt[t.id.slice(3)] = t.value; return landed("ap-when-slot", t.value && `${t.id === "ap-date" ? day(t.value) : t.value} is on your appointment card.`); }
    if (t.id === "ap-where" || t.id === "tp-say" || t.id === "tp-ask" || t.id === "tp-other" || t.id === "tp-to") return landed({ "ap-where": "ap-when-slot", "tp-say": "tp-b1", "tp-ask": "tp-b2" }[t.id] ?? "tp-b0", ""); });
  dlg.addEventListener("toggle", (e) => { if (e.target.id === "act-side" && !wide()) { A.sideOpen = e.target.open; store(); } }, true);
  // A phone keyboard: the bottom bar steps aside so it never covers the field being typed in.
  dlg.addEventListener("focusin", (e) => { if (e.target.matches("input:not([type=checkbox]), textarea, select")) dlg.classList.add("typing"); });
  dlg.addEventListener("focusout", () => setTimeout(() => { if (!dlg.querySelector(":focus")?.matches("input, textarea, select")) dlg.classList.remove("typing"); }, 50));
  // Optional drag in the budget: drop one money-out card on another to move money between them (the Move form, filled in).
  const wireDrag = () => dlg.querySelectorAll("#act-spend [draggable]").forEach((li) => {
    li.ondragstart = (e) => e.dataTransfer.setData("text/plain", li.dataset.id);
    li.ondragover = (e) => e.preventDefault();
    li.ondrop = (e) => { e.preventDefault(); const from = e.dataTransfer.getData("text/plain"); if (!from || from === li.dataset.id) return;
      A.mv = { from, to: li.dataset.id }; draw(); dlg.querySelector("#mv-p")?.focus(); say("Now type how much to move."); }; });
  // What a practice flow (public/flows/) gets to work with.
  const api = { A, D: () => D(A.flow), save: (m) => save(m), say: (m) => say(m), val: (id) => val(id), draw: () => draw(), dlg, by: () => by(), newId };

  if (A.view === "work" && !A.flow) A.view = "choose";
  // For the voice bar (voicebar.js): its commands press this screen's own controls. A spoken action opens the action
  // editor filled in, for the worker to correct and add; nothing is added, sent or booked by voice.
  dlg.voice = {
    view: () => A.view,
    next: () => dlg.querySelector('[data-k="step"]')?.click(),
    readBack: () => H.view("back"),
    choose: (k) => dlg.querySelector(`#goal-${CSS.escape(k)}`)?.click(),
    propose: (x) => { if (A.view !== "work" || !A.flow) return say("Pick a topic first, then add the action."); adding = { text: x.text, owner: x.owner || "tenant", due: x.due ?? "" }; A.sideOpen = true; draw(); reach("#act-ctext"); say("Check it, then tap Add to What we agreed."); },
  };
  draw(""); dlg.showModal(); dlg.querySelector("#act-h")?.focus();
  return dlg;
}

// ---------- The worker's part, on the worker's screen only ----------
// Confirm what really happened (only confirmed facts go in the note), what may show on the shared screen, the level of help,
// and that a referral, booking, application or contact was really made. Observations and worries: the screen's own Note and Worried? buttons.
// "What goes in the note" lists exactly the lines activityFill adds to the write-up boxes (noteLines), nothing else.
export function staffHtml(A, { first, me }) {
  const has = A && (A.flows?.length || A.cards?.length || A.own || A.passed || A.watched?.length);
  const open = `<button type="button" class="btn lv-act-open" data-act-open>${has ? "Open the shared screen" : `Do it together on screen with ${esc(first)}`}</button>`;
  if (!has) return `<div class="act-staff">${open}<p class="muted">Choose together, work on it on the screen, and read it back. You can hide it at any time.</p></div>`;
  const tick = (key, on, label) => `<label class="act-tick"><input type="checkbox" id="st-${esc(key.replace(/[^\w-]/g, "-"))}" data-st="${esc(key)}"${on ? " checked" : ""}> <span>${label}</span></label>`;
  const flows = (A.flows ?? []).filter((k) => FLOWS[k]), job = A.data?.job, note = noteLines(A, {}, { first, me });
  return `<div class="act-staff" role="group" aria-labelledby="act-st-h"><h3 id="act-st-h">Shared activity <span class="muted">(only you see this part)</span></h3>${open}
    ${A.passed ? `<p>${esc(first)} chose not to do an activity today.</p>` : ""}
    ${(A.watched ?? []).map((w) => `<div class="act-st-watch"><label class="label" for="wd-${esc(w.id)}">Watch and try: ${esc(w.title)}. What was practised?</label>
      <select id="wd-${esc(w.id)}" data-wdid="${esc(w.id)}">${Object.entries(WATCHED).map(([k, t]) => `<option value="${k}"${w.did === k ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>
      ${tick(`watch:${w.id}`, A.checked?.[`watch:${w.id}`], "I've checked this is what happened")}${w.private ? tick(`share:watch:${w.id}`, A.shareOk?.[`watch:${w.id}`], "OK to show it on the shared read-back") : ""}
      <p class="muted act-small">A practice record only. It never changes outcomes, risks or progress.</p></div>`).join("")}
    ${A.own ? tick("own", A.checked?.own, `I've checked: ${esc(first)} wanted to work on "${esc(A.own)}"`) : ""}
    ${flows.map((k) => `${tick(`flow:${k}`, A.checked?.[k], `I've checked the ${esc(FLOWS[k].short.toLowerCase())} facts are what happened`)}
      ${FLOWS[k].private ? tick(`share:${k}`, A.shareOk?.[k], "OK to show the private details on the shared read-back") : ""}`).join("")}
    ${job?.app?.status === "submitted" ? tick("appsent", job.app.sent, "The application was really submitted") : ""}
    ${["drugs", "alcohol"].flatMap((k) => (A.data?.[k]?.contacts ?? []).filter((c) => c.status === "confirmed").map((c) => tick(`csent:${k}:${c.id}`, c.sent, `Contact with ${esc(c.name)} was really made`))).join("")}
    ${(A.cards ?? []).length ? `<ul class="act-st-cards">${A.cards.map((c) => `<li><b>${esc(c.text)}</b> <span class="muted">· ${esc(statusWords(c))}</span>
      ${tick(`conf:${c.id}`, c.confirmed, "Confirmed: this is what happened")}
      ${c.kind && c.status === "done" ? tick(`sent:${c.id}`, c.sent, `The ${esc(FORMAL[c.kind].toLowerCase())} was really made`) : ""}
      ${c.private ? tick(`cshare:${c.id}`, c.shareOk, "OK to show on the shared screen") : ""}
      <label class="sr" for="help-${esc(c.id)}">Level of help for ${esc(c.text)}</label><select id="help-${esc(c.id)}" data-help="${esc(c.id)}"><option value="">Level of help (optional)</option>${[["alone", `${first} on their own`], ["prompt", "With a prompt"], ["together", "Together"], ["worker", `${me || "I"} did it`]].map(([k, w]) => `<option value="${k}"${c.help === k ? " selected" : ""}>${esc(w)}</option>`).join("")}</select></li>`).join("")}</ul>` : ""}
    ${Object.entries(A.changes ?? {}).filter(([, v]) => String(v).trim()).map(([k, v]) => `<p class="act-ch">${esc(first)} asked to change${A.said?.[k] ? ` "${esc(A.said[k])}"` : ""} to: "${esc(v)}". Fix the card or part it points to if they're right.</p>`).join("")}
    <div class="act-note" id="act-note"><h4>What goes in the note</h4>${note.length ? note.map((b) => `<div class="label">${esc(b.label)}</div><ul>${b.lines.map((l) => `<li>${esc(l.replace(/^- /, ""))}</li>`).join("")}</ul>`).join("")
      : '<p class="muted">Nothing yet. Tick what you\'ve checked above and it shows here, exactly as it will go in.</p>'}</div>
    ${notConfirmed(A).length ? `<p class="muted">Not confirmed yet, so not in the note: ${esc(notConfirmed(A).join("; "))}.</p>` : '<p class="good">All confirmed. It goes into the write-up when you tap Write it up.</p>'}
    <button type="button" class="btn ghost" id="act-to-next" data-act-next>Add agreed actions to next steps</button></div>`;
}
// Wire the worker's part. ctx: { L, saved, first, me, toast, open, redraw }
export function wireStaff(box, ctx) {
  const A = ctx.L.act, store = () => ctx.saved.store();
  box.querySelector("[data-act-open]")?.addEventListener("click", ctx.open);
  if (!A) return;
  box.querySelectorAll("[data-st]").forEach((i) => (i.onchange = () => { const [k, a, b] = i.dataset.st.split(":"), on = i.checked, card = A.cards?.find((c) => c.id === a);
    if (k === "own") (A.checked ??= {}).own = on;
    if (k === "watch") (A.checked ??= {})[`watch:${a}`] = on;
    if (k === "share" && a === "watch") { (A.shareOk ??= {})[`watch:${b}`] = on; store(); return ctx.redraw(); }
    if (k === "flow") (A.checked ??= {})[a] = on;
    if (k === "share") (A.shareOk ??= {})[a] = on;
    if (k === "appsent") A.data.job.app.sent = on;
    if (k === "csent") A.data[a].contacts.find((c) => c.id === b).sent = on;
    if (k === "conf") card.confirmed = on;
    if (k === "sent") card.sent = on;
    if (k === "cshare") card.shareOk = on;
    store(); ctx.redraw(); }));
  box.querySelectorAll("[data-wdid]").forEach((s) => (s.onchange = () => { A.watched.find((w) => w.id === s.dataset.wdid).did = s.value; store(); }));
  box.querySelectorAll("[data-help]").forEach((s) => (s.onchange = () => { A.cards.find((c) => c.id === s.dataset.help).help = s.value; store(); }));
  box.querySelector("[data-act-next]")?.addEventListener("click", () => { const n = intoNext(ctx.L, ctx.saved, A, { first: ctx.first, me: ctx.me }); store();
    ctx.toast(n.added ? `${n.added} agreed action${n.added > 1 ? "s" : ""} on next steps${n.left ? `; ${n.left} more didn't fit (3 is the most)` : ""}.` : "Nothing confirmed and still open to add."); ctx.redraw(); });
}
