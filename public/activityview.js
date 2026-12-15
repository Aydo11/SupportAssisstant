// The shared activity screen: full screen, used WITH the tenant in the session (opened from today's focus step).
// Choose together → do the work → record as you go (action cards) → read it back. A small Hide button on every shared view
// (and Esc) hides it at once and goes back to the worker's screen. The worker's own part (confirming what really happened,
// what may be shown, observations) is staffHtml(), on the worker's screen only. Saved in the session draft (L.act).
// Rules: activity.js. Nothing is sent, booked or referred from here.
import { FLOWS, STATUS, FORMAL, CONTACT, OWNERS, BINS, PRACTICE_LETTERS, STEP_IDEAS, WATCHED, moveStep, goalsFor, addCard, newId, pence, money, budgetTotals, moveMoney, billsByDay, readBack, statusWords, notConfirmed, intoNext, isOpen } from "/activity.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const chips = (group, list, on, label) => `<div class="chips tap" role="group" aria-label="${esc(label)}">${list.map(([v, w]) => `<button type="button" class="chip" data-act="${group}" data-v="${esc(v)}" aria-pressed="${Array.isArray(on) ? on.includes(v) : on === v}">${esc(w)}</button>`).join("")}</div>`;
const field = (id, label, value = "", extra = "") => `<div class="act-f"><label class="label" for="${id}">${esc(label)}</label><input id="${id}" value="${esc(value)}" autocomplete="off" ${extra}></div>`;
const area = (id, label, value = "", ph = "") => `<div class="act-f"><label class="label" for="${id}">${esc(label)}</label><textarea id="${id}" rows="2" data-live placeholder="${esc(ph)}">${esc(value)}</textarea></div>`;
const day = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) : "");

const GOALS = { drugs: ["Stop", "Cut down", "Stay stopped", "Use more safely", "Not sure yet"], alcohol: ["Cut down", "Stop", "Stay stopped", "Not sure yet"] };
const HELP_WITH = { drugs: ["Getting to an appointment", "Talking to a service", "A plan for a hard situation", "Telling someone I trust"], alcohol: ["Getting to an appointment", "A plan for a hard situation", "Talking to someone", "Cutting down"] };
const SITUATIONS = ["Evenings", "Weekends", "Payday", "When I'm on my own", "When I'm with certain people", "When I'm stressed"];
const APPT = ["I know the date and time", "I know how to get there", "I have the letter", "Someone can go with me", "My questions are written down"];
const JOB_CHECK = ["CV ready", "Availability checked", "References", "ID ready", "Cover letter"];
const PREFS = ["Near home", "Daytime hours", "Part time", "Full time", "Weekends off"];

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
  const D = (k) => (A.data[k] ??= {});
  const by = () => A.by || "tenant";

  // ---------- Views ----------
  const top = () => `<header class="act-top"><nav class="act-steps" aria-label="Shared activity steps">${[["choose", "Choose"], ["work", "Do it"], ["back", "Read back"]].map(([k, w]) =>
    `<button type="button" data-act="view" data-v="${k}" aria-current="${A.view === k ? "step" : "false"}"${k !== "choose" && !A.flow ? " disabled" : ""}>${w}</button>`).join("")}</nav>
    <button type="button" class="act-exit" data-act="hide" aria-label="Hide this screen and go back to the worker's screen">Hide</button></header>`;
  const choose = () => `<main class="act-main act-choose"><h1 id="act-h" tabindex="-1">What would make today useful?</h1>
    <p class="act-lead">Pick one. You can change it, or stop, at any time.</p>
    <div class="act-goals">${goalsFor(r.prep?.mainFocus ?? "", r.risks ?? []).map((g) => `<button type="button" class="act-goal" data-act="flow" data-v="${g.key}"${A.flow === g.key ? ' aria-current="true"' : ""}><b>${esc(g.title)}</b>${g.fits ? '<span class="pill soft">On your plan</span>' : ""}${FLOWS[g.key].private ? '<span class="muted">Private. Only if you want to.</span>' : ""}</button>`).join("")}
      <button type="button" class="act-goal" data-act="flow" data-v="talk"><b>Talk it through</b><span class="muted">No screen work. Just what we agree.</span></button></div>
    <div class="act-own">${field("act-own", "Something else, in your own words", A.own ?? "", 'maxlength="160" placeholder="e.g. Sort out my bus pass"')}<button type="button" class="btn ghost" data-act="own">Use this</button></div>
    <button type="button" class="btn ghost act-pass" data-act="pass">Not today</button></main>`;

  const card = (c) => `<li class="act-card${isOpen(c) ? "" : " done"}" id="card-${esc(c.id)}" tabindex="-1"><div class="act-card-h"><b>${esc(c.text)}</b>
      <span class="muted">${esc(OWNERS(first, me).find(([k]) => k === c.owner)?.[1] ?? "")}${c.due ? ` · by ${esc(day(c.due))}` : ""}${c.kind ? ` · ${esc(FORMAL[c.kind])}` : ""}</span></div>
    ${chips(`status:${c.id}`, Object.entries(STATUS), c.status, `Where is "${c.text}" now?`)}
    ${c.kind && c.status === "done" && !c.sent ? `<div class="act-warn">Counts as ${esc(statusWords(c).toLowerCase())} until the worker confirms it.</div>` : ""}
    <button type="button" class="btn ghost sm" data-act="delcard" data-v="${esc(c.id)}" aria-label="Remove ${esc(c.text)}">Remove</button></li>`;
  const side = () => { const mine = A.cards.filter((c) => c.flow === A.flow);
    return `<aside class="act-side" aria-labelledby="act-side-h"><h2 id="act-side-h">What we agreed</h2>
    ${mine.length ? `<ol class="act-cards">${mine.map(card).join("")}</ol>` : '<p class="muted">Nothing yet. Add what you agree, as you go.</p>'}
    <details class="act-add"${mine.length ? "" : " open"}><summary>Add an action</summary>
      ${field("act-ctext", "What will happen?", "", 'maxlength="200" placeholder="e.g. Check my availability for the shifts"')}
      <div class="label" id="act-own-l">Who does it?</div>${chips("cowner", OWNERS(first, me), A.cOwner ?? "tenant", "Who does it?")}
      ${field("act-cdue", "By when? (optional)", "", 'type="date"')}
      <label class="label" for="act-ckind">Is it one of these? (optional)</label><select id="act-ckind"><option value="">No</option>${Object.entries(FORMAL).map(([k, w]) => `<option value="${k}">${esc(w)}</option>`).join("")}</select>
      <button type="button" class="btn" data-act="addcard">Add</button><div class="muted" role="status" id="act-cmsg"></div></details></aside>`; };

  const WORK = {
    budget: () => { const d = D("budget"); d.income ??= []; d.spend ??= []; const t = budgetTotals(d);
      const row = (x, kind) => `<li class="act-row" data-id="${esc(x.id)}"${kind === "spend" ? ' draggable="true"' : ""}><span class="grow"><b>${esc(x.label)}</b>${x.check || !Number.isInteger(x.p) ? ' <span class="pill warn">To check</span>' : ""}</span>
        <label class="sr" for="amt-${esc(x.id)}">Amount for ${esc(x.label)}</label><input id="amt-${esc(x.id)}" class="act-amt" inputmode="decimal" data-amt="${esc(x.id)}" value="${Number.isInteger(x.p) ? (x.p / 100).toFixed(2) : ""}" placeholder="?">
        ${kind === "spend" ? `<label class="sr" for="day-${esc(x.id)}">Bill day for ${esc(x.label)}</label><select id="day-${esc(x.id)}" data-day="${esc(x.id)}"><option value="">No bill day</option>${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}"${x.day === i + 1 ? " selected" : ""}>Day ${i + 1}</option>`).join("")}</select>` : ""}
        <button type="button" class="btn ghost sm" data-act="check" data-v="${esc(x.id)}" aria-pressed="${!!x.check}">To check</button><button type="button" class="btn ghost sm" data-act="delrow" data-v="${esc(x.id)}" aria-label="Remove ${esc(x.label)}">✕</button></li>`;
      const add = (kind, ph) => `<div class="act-addrow"><label class="sr" for="new-${kind}">New ${kind === "income" ? "money in" : "money out"} line</label><input id="new-${kind}" placeholder="${ph}" maxlength="40"><label class="sr" for="newp-${kind}">Amount</label><input id="newp-${kind}" class="act-amt" inputmode="decimal" placeholder="£ (blank = to check)"><button type="button" class="btn ghost" data-act="addrow" data-v="${kind}">Add</button></div>`;
      const bills = billsByDay(d);
      return `<div class="seg" role="group" aria-label="Money per">${["week", "month"].map((k) => `<button type="button" data-act="per" data-v="${k}" aria-pressed="${(d.per ?? "month") === k}">Per ${k}</button>`).join("")}</div>
        <div class="act-balance${t.left < 0 ? " short" : ""}" aria-live="polite"><span>In ${money(t.inP)} · Out ${money(t.outP)}</span><b>${t.left < 0 ? `Short by ${money(-t.left)}` : `Left ${money(t.left)}`}</b></div>
        <h2>Money in</h2><ul class="act-rows">${d.income.map((x) => row(x, "income")).join("")}</ul>${add("income", "e.g. Universal Credit")}
        <h2>Money out</h2><ul class="act-rows" id="act-spend">${d.spend.map((x) => row(x, "spend")).join("")}</ul>${add("spend", "e.g. Food, phone, gas")}
        ${d.spend.length > 1 ? `<h2>Move money</h2><p class="muted">Pick two lines, or drag one line onto another.</p><div class="act-move">
          <label class="sr" for="mv-from">From</label><select id="mv-from">${d.spend.map((x) => `<option value="${esc(x.id)}"${A.mv?.from === x.id ? " selected" : ""}>From ${esc(x.label)}</option>`).join("")}</select>
          <label class="sr" for="mv-to">To</label><select id="mv-to">${d.spend.map((x, i) => `<option value="${esc(x.id)}"${(A.mv?.to ?? d.spend[1]?.id) === x.id ? " selected" : ""}>To ${esc(x.label)}</option>`).join("")}</select>
          <label class="sr" for="mv-p">Amount to move</label><input id="mv-p" class="act-amt" inputmode="decimal" placeholder="£"><button type="button" class="btn ghost" data-act="move">Move</button></div><div role="status" class="muted" id="mv-msg"></div>` : ""}
        ${bills.length ? `<h2>Bill days</h2><ol class="act-cal" aria-label="Bills by day of the month">${Array.from({ length: 31 }, (_, i) => { const b = bills.filter((x) => x.day === i + 1); return `<li class="${b.length ? "on" : ""}"${b.length ? "" : ' aria-hidden="true"'}><span>${i + 1}</span>${b.map((x) => `<i>${esc(x.label)}</i>`).join("")}</li>`; }).join("")}</ol>` : ""}`; },

    job: () => { const d = D("job"); d.vacancies ??= []; d.examples ??= []; d.app ??= {}; d.check ??= {}; d.prefs ??= [];
      const vs = d.vacancies, short = vs.filter((v) => v.state === "short");
      const ROWS = [["hours", "Hours"], ["where", "Where"], ["travel", "Travel"], ["pay", "Pay"]];
      return `<h2>What matters to you?</h2>${chips("pref", [...PREFS, ...d.prefs.filter((p) => !PREFS.includes(p))].map((p) => [p, p]), d.prefs, "What matters to you in a job")}
        ${vs.length ? `<div class="act-compare" role="region" aria-label="Jobs side by side" tabindex="0"><table><caption class="sr">Jobs side by side</caption><thead><tr><th scope="col">Job</th>${vs.map((v) => `<th scope="col">${esc(v.title)}<div class="muted">${esc(v.employer ?? "")}</div></th>`).join("")}</tr></thead><tbody>
          ${ROWS.map(([k, w]) => `<tr><th scope="row">${w}</th>${vs.map((v) => `<td>${esc(v[k] || "–")}</td>`).join("")}</tr>`).join("")}
          ${d.prefs.map((p) => `<tr><th scope="row">${esc(p)}?</th>${vs.map((v) => `<td><button type="button" class="act-fit" data-act="fit" data-v="${esc(v.id)}" data-p="${esc(p)}" aria-pressed="${!!v.fits?.[p]}" aria-label="${esc(v.title)}: ${esc(p)}">${v.fits?.[p] ? "✓ Yes" : "No"}</button></td>`).join("")}</tr>`).join("")}
          <tr><th scope="row">Decide</th>${vs.map((v) => `<td class="act-decide"><div class="seg" role="group" aria-label="${esc(v.title)}">${[["short", "Shortlist"], ["out", "Rule out"]].map(([k, w]) => `<button type="button" data-act="vstate" data-v="${esc(v.id)}" data-s="${k}" aria-pressed="${v.state === k}">${w}</button>`).join("")}</div>
            ${v.state ? `<label class="label" for="why-${esc(v.id)}">Why? (your words)</label><input id="why-${esc(v.id)}" data-why="${esc(v.id)}" value="${esc(v.why ?? "")}" maxlength="120" placeholder="${v.state === "out" ? "e.g. Too far to travel" : "e.g. Close to home"}">` : ""}</td>`).join("")}</tr></tbody></table></div>` : ""}
        ${vs.length < 3 ? `<details class="act-add"${vs.length ? "" : " open"}><summary>Add a job advert (${vs.length} of 3)</summary><div class="act-grid2">
          ${field("jv-title", "Job", "", 'maxlength="60"')}${field("jv-employer", "Employer", "", 'maxlength="60"')}${field("jv-hours", "Hours", "", 'maxlength="40"')}
          ${field("jv-where", "Where", "", 'maxlength="40"')}${field("jv-travel", "Travel", "", 'maxlength="40" placeholder="e.g. 15 min bus"')}${field("jv-pay", "Pay", "", 'maxlength="40"')}</div>
          <button type="button" class="btn" data-act="addjob">Add advert</button></details>` : ""}
        <h2>Your own examples</h2><p class="muted">What the advert asks for, and a time you did it.</p>
        ${d.examples.length ? `<ol class="act-ex">${d.examples.map((x, i) => `<li><b>"${esc(x.text)}"</b>${x.need ? `<span class="muted"> for: ${esc(x.need)}</span>` : ""} <span class="pill soft">${x.help === "prompt" ? "After a prompt" : "On their own"}</span> <button type="button" class="btn ghost sm" data-act="delex" data-v="${i}" aria-label="Remove example ${i + 1}">✕</button></li>`).join("")}</ol>` : ""}
        <div class="act-grid2">${field("ex-need", "The advert asks for", "", 'maxlength="80" placeholder="e.g. Reliable"')}${field("ex-text", "My example", "", 'maxlength="200" placeholder="e.g. I was on time for my volunteering every week"')}</div>
        ${chips("exhelp", [["alone", "On their own"], ["prompt", "After a prompt"]], A.exHelp ?? "alone", "How it came")}<button type="button" class="btn ghost" data-act="addex">Add example</button>
        <h2>The application</h2>${short.length ? `<label class="label" for="app-vac">Which job?</label><select id="app-vac">${short.map((v) => `<option value="${esc(v.id)}"${d.app.vac === v.id ? " selected" : ""}>${esc(v.title)}</option>`).join("")}</select>
          ${chips("appst", [["none", "Not started"], ["drafted", "Drafted"], ["submitted", "Submitted"]], d.app.status ?? "none", "Application status")}
          ${d.app.status === "submitted" && !d.app.sent ? '<div class="act-warn">Counts as drafted until the worker confirms it was really submitted.</div>' : ""}
          ${field("app-deadline", "Next deadline (optional)", d.deadline ?? "", 'type="date"')}
          <div class="label" id="jc-l">Checklist</div>${chips("jcheck", JOB_CHECK.map((x) => [x, x]), Object.keys(d.check).filter((k) => d.check[k]), "Application checklist")}`
        : '<p class="muted">Shortlist a job first.</p>'}`; },

    // Letter sort: practice letters first (clearly labelled), then their own. Tap a pile, or drag a letter onto one.
    post: () => { const d = D("post"); d.letters ??= PRACTICE_LETTERS.map((x) => ({ ...x }));
      const letter = (x) => `<li class="act-letter${x.practice ? " practice" : ""}" data-id="${esc(x.id)}" draggable="true" id="lt-${esc(x.id)}" tabindex="-1">
        <div>${x.practice ? '<span class="pill soft">Practice letter</span> ' : ""}<b>${esc(x.what)}</b>${x.from ? `<span class="muted"> from ${esc(x.from)}</span>` : ""}</div>
        ${x.reply ? `<div class="muted">Reply by ${esc(x.practice ? x.reply : day(x.reply))}${x.practice ? "" : x.checked ? " · checked on the letter" : ' · <span class="pill warn">Check the date on the letter</span>'}</div>` : ""}
        <div class="seg" role="group" aria-label="Which pile for ${esc(x.what)}?">${Object.entries(BINS).map(([k, w]) => `<button type="button" data-act="bin" data-v="${k}" data-id="${esc(x.id)}" aria-pressed="${x.bin === k}">${w}</button>`).join("")}</div>
        ${!x.practice && x.reply ? `<button type="button" class="btn ghost sm" data-act="ltcheck" data-v="${esc(x.id)}" aria-pressed="${!!x.checked}">I checked the date on the letter</button>` : ""}
        ${x.practice ? "" : `<button type="button" class="btn ghost sm" data-act="ltdel" data-v="${esc(x.id)}" aria-label="Remove ${esc(x.what)}">✕</button>`}</li>`;
      const left = d.letters.filter((x) => !x.bin);
      return `<p class="act-lead">Put each letter on a pile. Tap a pile, or drag the letter onto it.</p>
        ${left.length ? `<h2>To sort (${left.length})</h2><ul class="act-letters">${left.map(letter).join("")}</ul>` : '<p class="good">All sorted.</p>'}
        <div class="act-bins">${Object.entries(BINS).map(([k, w]) => { const on = d.letters.filter((x) => x.bin === k);
          return `<section class="act-bin" data-bin="${k}" aria-labelledby="bin-${k}"><h2 id="bin-${k}">${w} (${on.length})</h2><ul class="act-letters">${on.map(letter).join("")}</ul></section>`; }).join("")}</div>
        <details class="act-add"><summary>Add one of your own letters</summary><p class="muted">Only what it is and who it's from. Don't type private details.</p><div class="act-grid2">
          ${field("lt-what", "What is it about?", "", 'maxlength="60" placeholder="e.g. Universal Credit appointment"')}${field("lt-from", "Who is it from?", "", 'maxlength="40"')}${field("lt-reply", "Reply by (if it says)", "", 'type="date"')}</div>
          <button type="button" class="btn" data-act="ltadd">Add letter</button></details>`; },
    // Call plan and routine: pick steps, put them in your order (tap one then tap where it goes, the arrows, or drag).
    call: () => steps("call"), routine: () => steps("routine"),
    drugs: () => recovery("drugs"), alcohol: () => recovery("alcohol"),
    talk: () => '<p class="act-lead">Talk it through. Use the cards to write down what you agree.</p>',
    own: () => `<p class="act-lead">In your words: <b>"${esc(A.own)}"</b></p><p class="muted">Use the cards to write down what you agree.</p>`,
  };
  const steps = (k) => { const d = D(k); d.steps ??= []; const pick = A.stepPick;
    const ideas = STEP_IDEAS[k].filter((x) => !d.steps.some((y) => y.text === x));
    return `${k === "call" ? `<div class="act-grid2">${field("call-who", "Who are you calling?", d.who ?? "", 'maxlength="60" placeholder="e.g. The GP surgery"')}</div>
        ${area("call-say", "What will you say first? (your words)", d.say ?? "", "e.g. Hello, my name is … I'm calling to book an appointment.")}`
      : `<div class="label">When?</div>${chips("rwhen", [["Morning", "Morning"], ["Evening", "Evening"]], d.when ?? "", "When is the routine")}`}
      <h2>Your steps, in order</h2>${d.steps.length ? `<p class="muted">${pick ? "Now tap where it should go." : "Tap a step, then tap where it should go. Or use the arrows, or drag."}</p>
      <ol class="act-steplist" id="act-steplist">${d.steps.map((x, i) => `<li draggable="true" data-i="${i}" class="${pick === x.id ? "picked" : ""}">
        <button type="button" class="act-stepb" id="stp-${esc(x.id)}" data-act="steptap" data-v="${esc(x.id)}" aria-pressed="${pick === x.id}">${i + 1}. ${esc(x.text)}</button>
        <button type="button" class="btn ghost sm" data-act="stepmv" data-v="${i}" data-s="-1" aria-label="Move ${esc(x.text)} up"${i ? "" : " disabled"}>↑</button>
        <button type="button" class="btn ghost sm" data-act="stepmv" data-v="${i}" data-s="1" aria-label="Move ${esc(x.text)} down"${i < d.steps.length - 1 ? "" : " disabled"}>↓</button>
        <button type="button" class="btn ghost sm" data-act="stepdel" data-v="${esc(x.id)}" aria-label="Remove ${esc(x.text)}">✕</button></li>`).join("")}</ol>` : '<p class="muted">Nothing yet. Pick from the ideas below, or write your own.</p>'}
      ${ideas.length ? `<div class="label">Ideas</div><div class="chips tap" role="group" aria-label="Step ideas">${ideas.map((x) => `<button type="button" class="chip" data-act="stepadd" data-v="${esc(x)}">+ ${esc(x)}</button>`).join("")}</div>` : ""}
      <div class="act-addrow">${field("step-own", "Your own step", "", 'maxlength="80"')}<button type="button" class="btn ghost" data-act="stepown">Add</button></div>
      ${k === "call" ? '<p class="muted act-small">This is a plan. Nothing is booked until the call is really made.</p>' : ""}`; };
  const recovery = (k) => { const d = D(k), alc = k === "alcohol";
    if (!d.ok) return `<div class="act-gate"><p class="act-lead">This part is private and optional. You choose what to share. We can stop any time.</p>
      <div class="row"><button type="button" class="btn" data-act="gate" data-v="yes">Yes, let's do it</button><button type="button" class="btn ghost" data-act="gate" data-v="no">Not today</button></div></div>`;
    d.help ??= []; d.situations ??= []; d.contacts ??= []; d.check ??= {}; d.plan ??= {};
    const list = svcs();
    return `${d.optOut ? "" : `<h2>${alc ? "What would you like help with?" : "What is your goal?"}</h2>
      ${alc ? chips("helpw", HELP_WITH.alcohol.map((x) => [x, x]), d.help, "Help with") : chips("goal", GOALS.drugs.map((x) => [x, x]), d.goal ?? "", "Your goal")}
      ${alc ? `<div class="label">Your goal (optional)</div>${chips("goal", GOALS.alcohol.map((x) => [x, x]), d.goal ?? "", "Your goal")}` : `<div class="label">What would help?</div>${chips("helpw", HELP_WITH.drugs.map((x) => [x, x]), d.help, "Help with")}`}
      ${area("rc-priority", "What matters most to you right now? (your words)", d.priority ?? "", "Their words")}
      <h2>When do you want support?</h2>${chips("sit", SITUATIONS.map((x) => [x, x]), d.situations, "When you want support")}
      <h2>A plan with a real date</h2><div class="act-grid2">${field("pl-what", "What will you do?", d.plan.what ?? "", 'maxlength="120" placeholder="e.g. Go to the drop-in together"')}${field("pl-date", "When?", d.plan.date ?? "", 'type="date"')}
        ${field("pl-person", "Who will support you?", d.plan.person ?? "", 'maxlength="60" placeholder="e.g. My sister, my worker"')}</div>
      <div class="label">How will you contact them?</div>${chips("plhow", [["phone", "Phone"], ["text", "Text"], ["in person", "In person"]], d.plan.how ?? "", "How to contact them")}
      <h2>People and services</h2>${list.length ? `<p class="muted">From the Services directory. Nothing is sent from here.</p><ul class="act-svcs">${list.map((s) => { const c = d.contacts.find((x) => x.id === s.id);
        return `<li><b>${esc(s.name)}</b>${s.phone ? ` <span class="muted">${esc(s.phone)}</span>` : ""}${chips(`contact:${s.id}`, [["", "Not now"], ...Object.entries(CONTACT)], c?.status ?? "", `${s.name}: contact`)}</li>`; }).join("")}</ul>`
        : '<p class="muted">No service for this in the Services directory yet. Your worker can ask a manager to add the local one.</p>'}
      <div class="label">Would you like support with this?</div>${chips("offer", [["yes", "Yes"], ["no", "Not now"]], d.offer ?? "", "Support offered")}
      ${area("rc-msg", "A message to send later (optional, not sent from here)", d.message ?? "", "e.g. Hi, I'd like to come to the drop-in on Thursday")}
      <div class="label">Ready for the appointment?</div>${chips("rcheck", APPT.map((x) => [x, x]), Object.keys(d.check).filter((x) => d.check[x]), "Appointment checklist")}
      <p class="muted act-small">This is not medical advice. For health worries, talk to a GP or the service.</p>`}
      ${d.optOut ? '<p class="act-lead">You chose not to do this today. That\'s fine.</p>' : ""}`; };

  const work = () => { const k = A.flow, t = FLOWS[k]?.title ?? (k === "own" ? "Your own goal" : "Talk it through");
    return `<div class="act-who seg" role="group" aria-label="Who is using the screen">${[["tenant", first], ["worker", me || "Worker"]].map(([v, w]) => `<button type="button" data-act="by" data-v="${v}" aria-pressed="${by() === v}">${esc(w)} is typing</button>`).join("")}</div>
    <div class="act-grid"><main class="act-work" aria-labelledby="act-h"><h1 id="act-h" tabindex="-1">${esc(t)}</h1>${(WORK[k] ?? WORK.talk)()}</main>${side()}</div>
    <footer class="act-bar"><button type="button" class="btn ghost" data-act="view" data-v="choose">Change topic</button><button type="button" class="btn" data-act="view" data-v="back">Read it back</button></footer>`; };

  const back = () => { const list = readBack(A, first, me);
    return `<main class="act-main act-back"><h1 id="act-h" tabindex="-1">Read it back</h1><p class="act-lead">Is this right? You can change any part, or pass.</p>
    <ol class="act-rb">${list.map((s) => { const st = A.rb?.[s.id];
      return `<li id="rb-${esc(s.id)}" class="${st ?? ""}"><p>${esc(s.text)}</p>${A.changes?.[s.id] ? `<p class="act-ch">Change: "${esc(A.changes[s.id])}"</p>` : ""}
        <div class="row">${[["ok", "That's right"], ["change", "Change"], ["pass", "Pass"]].map(([k, w]) => `<button type="button" class="btn ghost sm" data-act="rb" data-v="${esc(s.id)}" data-s="${k}" aria-pressed="${st === k}">${w}</button>`).join("")}
        ${s.card || s.sec ? `<button type="button" class="btn ghost sm" data-act="see" data-v="${esc(s.card ?? "")}" data-s="${esc(s.sec ?? "")}">See it</button>` : ""}</div>
        ${st === "change" ? `<label class="label" for="ch-${esc(s.id)}">What should it say?</label><input id="ch-${esc(s.id)}" data-change="${esc(s.id)}" value="${esc(A.changes?.[s.id] ?? "")}" maxlength="200">` : ""}</li>`; }).join("") || "<li>Nothing to read back yet.</li>"}</ol>
    <footer class="act-bar"><button type="button" class="btn ghost" data-act="view" data-v="${A.flow ? "work" : "choose"}">Back</button><button type="button" class="btn" data-act="finish">We're done</button></footer></main>`; };

  // ---------- Draw, keeping focus where it was ----------
  const draw = (focusId = document.activeElement?.id) => {
    const scroll = dlg.querySelector(".act-in")?.scrollTop ?? 0;
    dlg.innerHTML = `<div class="act-in">${top()}${A.view === "work" && A.flow ? work() : A.view === "back" ? back() : choose()}</div>`;
    dlg.querySelector(".act-in").scrollTop = scroll;
    (focusId ? dlg.querySelector(`#${CSS.escape(focusId)}`) : null)?.focus({ preventScroll: true });
    wireDrag();
  };
  const go = (view) => { A.view = view; store(); draw(""); dlg.querySelector("#act-h")?.focus(); dlg.querySelector(".act-in").scrollTop = 0; };
  const save = (msg) => { store(); draw(); if (msg) say(msg); };
  const say = (msg) => { const s = dlg.querySelector("#act-cmsg, #mv-msg"); toast(msg); if (s) s.textContent = msg; };
  const hide = () => { if (dlg.open) dlg.close(); };
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); hide(); }); // Esc: the discreet exit
  dlg.addEventListener("close", () => { dlg.remove(); ctx.onClose?.(); });

  const val = (id) => dlg.querySelector(`#${id}`)?.value.trim() ?? "";
  const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const H = {
    hide, view: (v) => go(v),
    flow: (v) => { A.flow = v; A.passed = false; if (FLOWS[v] && !A.flows.includes(v)) A.flows.push(v); go("work"); },
    own: () => { const t = val("act-own"); if (!t) return say("Write it in a few words first."); A.own = t; A.flow = "own"; A.passed = false; go("work"); },
    pass: () => { A.passed = !A.flows.length && !A.own; A.view = "choose"; store(); toast(A.passed ? `${first} chose not to do an activity today. That's fine.` : "Stopped here. That's fine."); hide(); }, // after some work: stop, keep what was done
    by: (v) => { A.by = v; save(); },
    cowner: (v) => { A.cOwner = v; draw(); },
    addcard: () => { const c = addCard(A, { text: val("act-ctext"), owner: A.cOwner ?? "tenant", due: val("act-cdue"), kind: val("act-ckind"), by: by() });
      if (!c) { dlg.querySelector("#act-cmsg").textContent = "Say what will happen first."; return dlg.querySelector("#act-ctext").focus(); }
      save(`Added: ${c.text}`); dlg.querySelector(`#card-${CSS.escape(c.id)}`)?.focus(); },
    delcard: (v) => { A.cards = A.cards.filter((c) => c.id !== v); save("Removed."); dlg.querySelector("#act-side-h")?.focus(); },
    // Budget
    per: (v) => { D("budget").per = v; save(); },
    addrow: (kind) => { const label = val(`new-${kind}`), raw = val(`newp-${kind}`), p = raw ? pence(raw) : null;
      if (!label) { say("Give the line a name first."); return dlg.querySelector(`#new-${kind}`).focus(); }
      if (raw && p === null) { say("Type an amount like 12.50, or leave it blank to check later."); return dlg.querySelector(`#newp-${kind}`).focus(); }
      (D("budget")[kind] ??= []).push({ id: newId("b"), label, p, check: p === null, by: by() }); save(p === null ? `${label} added, to check.` : `${label} added: ${money(p)}.`); dlg.querySelector(`#new-${kind}`)?.focus(); },
    check: (v) => { const x = rowOf(v); x.check = !x.check; save(); },
    delrow: (v) => { const b = D("budget"); b.income = b.income.filter((x) => x.id !== v); b.spend = b.spend.filter((x) => x.id !== v); save("Removed."); },
    move: () => { A.mv = { from: val("mv-from"), to: val("mv-to") }; const res = moveMoney(D("budget"), A.mv.from, A.mv.to, pence(val("mv-p"))); if (res.ok) D("budget").moves.at(-1).by = by(); store(); draw(); say(res.msg); },
    // Job
    pref: (v) => { const d = D("job"); d.prefs = toggle(d.prefs, v); save(); },
    fit: (v, b) => { const x = D("job").vacancies.find((y) => y.id === v); (x.fits ??= {})[b.dataset.p] = !x.fits[b.dataset.p]; save(); },
    vstate: (v, b) => { const x = D("job").vacancies.find((y) => y.id === v); x.state = x.state === b.dataset.s ? "" : b.dataset.s; x.by = by();
      const d = D("job"); if (x.state !== "short" && d.app.vac === v) d.app = {}; if (x.state === "short" && !d.app.vac) d.app.vac = v; save(x.state === "out" ? `Ruled out ${x.title}.` : x.state ? `Shortlisted ${x.title}.` : ""); },
    addjob: () => { const t = val("jv-title"); if (!t) { say("Give the job a name first."); return dlg.querySelector("#jv-title").focus(); }
      D("job").vacancies.push({ id: newId("v"), title: t, employer: val("jv-employer"), hours: val("jv-hours"), where: val("jv-where"), travel: val("jv-travel"), pay: val("jv-pay"), by: by() }); save(`Added ${t}.`); },
    exhelp: (v) => { A.exHelp = v; draw(); },
    addex: () => { const t = val("ex-text"); if (!t) { say("Write the example first."); return dlg.querySelector("#ex-text").focus(); }
      D("job").examples.push({ text: t, need: val("ex-need"), help: A.exHelp ?? "alone", by: by() }); save("Example added."); dlg.querySelector("#ex-need")?.focus(); },
    delex: (v) => { D("job").examples.splice(+v, 1); save("Removed."); },
    appst: (v) => { const d = D("job"); d.app.status = v; if (v !== "submitted") d.app.sent = false; save(); },
    jcheck: (v) => { const d = D("job"); d.check[v] = !d.check[v]; save(); },
    // Recovery and alcohol (the open flow)
    gate: (v) => { const d = D(A.flow); d.ok = true; d.optOut = v === "no"; save(v === "no" ? "That's fine. Nothing more is asked." : ""); dlg.querySelector("#act-h")?.focus(); },
    goal: (v) => { const d = D(A.flow); d.goal = d.goal === v ? "" : v; save(); },
    helpw: (v) => { const d = D(A.flow); d.help = toggle(d.help, v); save(); },
    sit: (v) => { const d = D(A.flow); d.situations = toggle(d.situations, v); save(); },
    plhow: (v) => { const p = D(A.flow).plan; p.how = p.how === v ? "" : v; save(); },
    offer: (v) => { const d = D(A.flow); d.offer = d.offer === v ? "" : v; save(); },
    rcheck: (v) => { const d = D(A.flow); d.check[v] = !d.check[v]; save(); },
    // Letter sort
    bin: (v, b) => { const x = D("post").letters.find((y) => y.id === b.dataset.id); x.bin = x.bin === v ? "" : v; x.by = by(); save(x.bin ? `${x.what}: ${BINS[v]}` : `${x.what}: back to sort`); dlg.querySelector(`#lt-${CSS.escape(x.id)} [data-v="${v}"]`)?.focus(); },
    ltcheck: (v) => { const x = D("post").letters.find((y) => y.id === v); x.checked = !x.checked; save(); },
    ltdel: (v) => { const d = D("post"); d.letters = d.letters.filter((x) => x.id !== v); save("Removed."); },
    ltadd: () => { const what = val("lt-what"); if (!what) { say("Say what the letter is about first."); return dlg.querySelector("#lt-what").focus(); }
      D("post").letters.push({ id: newId("l"), what, from: val("lt-from"), reply: val("lt-reply"), checked: false, by: by() }); save(`Added: ${what}. Now put it on a pile.`); },
    // Call plan and routine steps
    rwhen: (v) => { const d = D(A.flow); d.when = d.when === v ? "" : v; save(); },
    stepadd: (v) => { D(A.flow).steps.push({ id: newId("s"), text: v, by: by() }); save(`Added: ${v}`); },
    stepown: () => { const t = val("step-own"); if (!t) { say("Write the step first."); return dlg.querySelector("#step-own").focus(); } D(A.flow).steps.push({ id: newId("s"), text: t, by: by() }); save(`Added: ${t}`); dlg.querySelector("#step-own")?.focus(); },
    stepdel: (v) => { const d = D(A.flow); d.steps = d.steps.filter((x) => x.id !== v); A.stepPick = ""; save("Removed."); },
    stepmv: (v, b) => { const s = D(A.flow).steps, i = +v; moveStep(s, i, i + +b.dataset.s); save(`Moved to ${i + +b.dataset.s + 1}.`); dlg.querySelector(`#stp-${CSS.escape(s[i + +b.dataset.s].id)}`)?.focus(); },
    steptap: (v) => { const s = D(A.flow).steps; if (!A.stepPick || A.stepPick === v) { A.stepPick = A.stepPick === v ? "" : v; return draw(); }
      const from = s.findIndex((x) => x.id === A.stepPick), to = s.findIndex((x) => x.id === v); moveStep(s, from, to); A.stepPick = ""; save(`Moved to ${to + 1}.`); dlg.querySelector(`#stp-${CSS.escape(s[to].id)}`)?.focus(); },
    // Read back
    rb: (v, b) => { (A.rb ??= {})[v] = b.dataset.s; if (b.dataset.s !== "change") delete A.changes?.[v]; else (A.said ??= {})[v] = b.closest("li").querySelector("p").textContent; store(); draw(); if (b.dataset.s === "change") dlg.querySelector(`#ch-${CSS.escape(v)}`)?.focus(); },
    see: (v, b) => { const k = b.dataset.s || A.cards.find((c) => c.id === v)?.flow; if (k && k !== A.flow) A.flow = k; go("work"); (v ? dlg.querySelector(`#card-${CSS.escape(v)}`) : dlg.querySelector("#act-h"))?.focus(); },
    finish: () => { A.view = A.flow ? "work" : "choose"; store(); toast("Thank you. The worker checks it before it goes in the note."); hide(); },
  };
  const rowOf = (id) => { const b = D("budget"); return [...b.income, ...b.spend].find((x) => x.id === id); };
  dlg.addEventListener("click", (e) => { const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
    const [name, id] = b.dataset.act.split(":");
    if (name === "status") { const c = A.cards.find((x) => x.id === id); c.status = b.dataset.v; return save(`${c.text}: ${STATUS[c.status]}`); }
    if (name === "contact") { const d = D(A.flow); d.contacts = d.contacts.filter((x) => x.id !== id); const s = svcs().find((x) => x.id === id);
      if (b.dataset.v) d.contacts.push({ id, name: s?.name ?? id, status: b.dataset.v }); return save(); }
    H[name]?.(b.dataset.v, b);
    if (!reduced() && b.classList.contains("chip")) navigator.vibrate?.(10); });
  // Typed answers: saved as typed (no redraw, so typing is never interrupted); amounts and dates on change.
  dlg.addEventListener("input", (e) => { const t = e.target, d = A.flow && D(A.flow);
    if (t.id === "call-say") d.say = t.value; else if (t.id === "call-who") d.who = t.value;
    else if (t.id === "rc-priority") d.priority = t.value; else if (t.id === "rc-msg") d.message = t.value;
    else if (t.dataset.why) D("job").vacancies.find((v) => v.id === t.dataset.why).why = t.value;
    else if (t.dataset.change) (A.changes ??= {})[t.dataset.change] = t.value;
    else if (/^pl-(what|person)$/.test(t.id)) d.plan[t.id.slice(3)] = t.value;
    else return; store(); });
  dlg.addEventListener("change", (e) => { const t = e.target;
    if (t.dataset.amt) { const x = rowOf(t.dataset.amt), p = t.value.trim() ? pence(t.value) : null;
      if (t.value.trim() && p === null) { say("Type an amount like 12.50, or leave it blank to check later."); return t.focus(); }
      x.p = p; if (p === null) x.check = true; x.by ??= by(); return save(`${x.label}: ${p === null ? "to check" : money(p)}`); }
    if (t.dataset.day) { rowOf(t.dataset.day).day = +t.value || 0; return save(); }
    if (t.id === "app-vac") { D("job").app.vac = t.value; return save(); }
    if (t.id === "app-deadline") { D("job").deadline = t.value; return save(); }
    if (t.id === "pl-date") { D(A.flow).plan.date = t.value; return save(); } });
  // Optional drag in the budget: drop one money-out line on another to move money between them (the Move form, filled in).
  const wireDrag = () => { wireSortDrag(); dlg.querySelectorAll("#act-spend [draggable]").forEach((li) => {
    li.ondragstart = (e) => e.dataTransfer.setData("text/plain", li.dataset.id);
    li.ondragover = (e) => e.preventDefault();
    li.ondrop = (e) => { e.preventDefault(); const from = e.dataTransfer.getData("text/plain"); if (!from || from === li.dataset.id) return;
      A.mv = { from, to: li.dataset.id }; draw(); dlg.querySelector("#mv-p")?.focus(); say("Now type how much to move."); }; }); };
  // Optional drag for letters (onto a pile) and steps (onto another step). Tapping and the buttons do the same.
  const wireSortDrag = () => {
    dlg.querySelectorAll(".act-letter[draggable]").forEach((li) => (li.ondragstart = (e) => e.dataTransfer.setData("text/plain", li.dataset.id)));
    dlg.querySelectorAll(".act-bin").forEach((bin) => { bin.ondragover = (e) => e.preventDefault();
      bin.ondrop = (e) => { e.preventDefault(); const x = D("post").letters.find((y) => y.id === e.dataTransfer.getData("text/plain")); if (!x) return; x.bin = bin.dataset.bin; x.by = by(); save(`${x.what}: ${BINS[x.bin]}`); }; });
    dlg.querySelectorAll("#act-steplist [draggable]").forEach((li) => { li.ondragstart = (e) => e.dataTransfer.setData("text/plain", li.dataset.i); li.ondragover = (e) => e.preventDefault();
      li.ondrop = (e) => { e.preventDefault(); moveStep(D(A.flow).steps, +e.dataTransfer.getData("text/plain"), +li.dataset.i); save(`Moved to ${+li.dataset.i + 1}.`); }; }); };

  if (A.view === "work" && !A.flow) A.view = "choose";
  draw(""); dlg.showModal(); dlg.querySelector("#act-h")?.focus();
  return dlg;
}

// ---------- The worker's part, on the worker's screen only ----------
// Confirm what really happened (only confirmed facts go in the note), what may show on the shared screen, the level of help,
// and that a referral, booking, application or contact was really made. Observations and worries: the screen's own Note and Worried? buttons.
export function staffHtml(A, { first, me }) {
  const has = A && (A.flows?.length || A.cards?.length || A.own || A.passed || A.watched?.length);
  const open = `<button type="button" class="btn lv-act-open" data-act-open>${has ? "Open the shared screen" : `Do it together on screen with ${esc(first)}`}</button>`;
  if (!has) return `<div class="act-staff">${open}<p class="muted">Choose together, work on it on the screen, and read it back. You can hide it at any time.</p></div>`;
  const tick = (key, on, label) => `<label class="act-tick"><input type="checkbox" id="st-${esc(key.replace(/[^\w-]/g, "-"))}" data-st="${esc(key)}"${on ? " checked" : ""}> <span>${label}</span></label>`;
  const flows = (A.flows ?? []).filter((k) => FLOWS[k]), job = A.data?.job;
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
