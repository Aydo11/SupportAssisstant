// Guided risk assessment: screening → deeper questions → AI draft of the risk assessment, needs and support plan → the worker checks, edits and signs.
// Works when adding a tenant (#/guided, then property, room and save as in Add resident) and for anyone already on file (#/guided/<id>, e.g. at review).
// Progress is saved as a draft on the server as the worker goes. The questions are fixed data (riskq.js); only the signed forms count.
import { ask } from "/ask.js";
import { workingHtml } from "/working.js";
import { AREAS, FOLLOW_UPS, OLD_FOLLOW_UPS, deeperOf, depthOf, concern, flagged, unrated, answerList, answersText, signProblems, NOT_ASKED, unquote } from "/riskq.js";
import { formLabel } from "/formtypes.js";
import { intakePage } from "/intake.js";
import { ago } from "/drafts.js";

// Each risk area's icon (shell.js) and accent colour. Decorative only: risk levels keep the RAG colours, always with words.
const LOOK = { mental: ["mind", "sky"], physical: ["heart", "pink"], drugs: ["glass", "violet"], money: ["coin", "teal"], benefits: ["receipt", "indigo"],
  housing: ["key", "sky"], offending: ["scales", "violet"], safeguarding: ["shield", "indigo"], selfharm: ["lifebuoy", "pink"], isolation: ["staff", "teal"],
  work: ["briefcase", "indigo"], living: ["pot", "sky"], immigration: ["globe", "violet"] };
// The same bands as the risk export (exportlog.js): 7+ high, 5-6 medium, below 5 low. RAG colours, so a colour scheme never changes what they mean.
const band = (n) => (n >= 7 ? ["RED", "high"] : n >= 5 ? ["AMBER", "medium"] : n > 1 ? ["GREEN", "low"] : [n ? "GREEN" : "", n ? "no risk" : "no score"]);

export async function guidedPage(app, ctx, id) {
  const { api, esc, icon, toast, user, loadProps, residents, today, elBtn, wireElaborate } = ctx;
  const r = id ? residents.find((x) => x.id === id) : null;
  if (id && !r) throw Object.assign(new Error("You don't have access to this tenant's file."), { status: 403 });
  const props = r ? [] : await loadProps();
  const STEPS = r ? ["Screening", "Deeper questions", "Check and sign"] : ["About them", "Screening", "Deeper questions", "Check and sign"];
  const st = { draftId: null, at: null, d: null, busy: false, err: "" };
  let timer;
  const d = () => st.d, step = () => STEPS[d().step];
  const set = () => (r ? r.formSet : props.find((p) => p.id === d().about.prop)?.formSet);
  const label = (t) => formLabel(t, set());
  const first = () => (r ? r.name : d().about.name || "them").split(" ")[0];
  const answers = () => ({ screen: d().screen, deep: d().deep });

  // ---------- saving the draft ----------
  const status = (text, bad) => { const el = app.querySelector("#gq-saved"); if (el) { el.textContent = text; el.classList.toggle("bad", !!bad); } };
  const save = async () => {
    clearTimeout(timer);
    try { const x = await api("/api/guided/save", { ...(r && { id }), draftId: st.draftId, label: r ? "" : d().about.name || "New resident", data: d() }); st.draftId = x.draftId; st.at = x.at; status("Draft saved"); }
    catch (e) { status(`Not saved: ${e.message}`, true); }
  };
  const later = () => { clearTimeout(timer); status("Saving…"); timer = setTimeout(save, 1200); };

  // ---------- shared bits ----------
  const head = () => `<div class="alert">Fictional residents only. Do not enter real tenant details until the data protection check (DPIA) is signed off.</div>
    <div class="ik-head"><a class="back" href="${r ? `#/residents/${esc(r.id)}/files` : "#/add"}">${icon("back", 20)} ${r ? esc(r.name) : "Add resident"}</a>
    <div class="label">Guided risk assessment · step ${d().step + 1} of ${STEPS.length}</div><h1 tabindex="-1">${esc(step())}</h1>
    <div class="ik-prog" role="progressbar" aria-label="Guided risk assessment" aria-valuemin="1" aria-valuemax="${STEPS.length}" aria-valuenow="${d().step + 1}"><i style="transform:scaleX(${(d().step + 1) / STEPS.length})"></i></div>
    ${step() === "Signed" ? "" : `<div class="row between"><span id="gq-saved" class="muted" role="status">${st.at ? `Draft saved ${esc(ago(st.at))}` : ""}</span><button type="button" class="link-btn" id="gq-stop">Save and stop</button></div>`}</div>`;
  // A small shape beside the common answers, so they can be found at a glance. The words are always there too.
  const glyph = (o) => (/^yes/i.test(o) ? "check" : /^no$/i.test(o) ? "close" : /not sure|maybe/i.test(o) ? "help" : /^(sometimes|a bit|a little|some|with help|rarely)$/i.test(o) ? "half" : "");
  const radio = (name, v, text, on, cls = "", extra = "") => `<label class="rq-opt${cls}"><input type="radio" name="${esc(name)}" value="${v}"${on ? " checked" : ""}><span>${glyph(text) ? icon(glyph(text), 16) : ""}${esc(text)}${extra}<i class="tk" aria-hidden="true">${icon("check", 12)}</i></span></label>`;
  const done = (a) => +d().screen[a.id]?.rating >= 1;
  const ico = (id, n = 20) => `<span class="rq-ico" aria-hidden="true">${icon(LOOK[id]?.[0] ?? "flag", n)}</span>`;
  const ac = (id) => ` ac-${LOOK[id]?.[1] ?? "teal"}`;
  // Rating 1 to 10 as a row of circles: calm for low, amber for medium, red only for high, always with the word.
  const scale = (a, s) => `<fieldset class="rq-q"><legend>Your rating: 1 = no risk, 10 = very high</legend><div class="rq-opts rq-scale">${Array.from({ length: 10 }, (_, i) => { const [c, w] = band(i + 1); return radio(`${a.id}.rating`, i + 1, String(i + 1), +s.rating === i + 1, ` rq-n ${c}`, `<span class="sr"> (${w})</span>`); }).join("")}</div>
    <div class="rq-key" aria-hidden="true"><span class="GREEN">1 no risk</span><span class="GREEN">2 to 4 low</span><span class="AMBER">5 to 6 medium</span><span class="RED">7 to 10 high</span></div></fieldset>`;
  const dots = () => AREAS.map((a) => `<button type="button" class="rq-dot${ac(a.id)}${done(a) ? " on" : ""}" data-go="${a.id}" title="${esc(a.name)}" aria-label="${esc(a.name)}: ${done(a) ? "done" : "not done yet"}">${ico(a.id, 16)}</button>`).join("");
  const count = () => { const n = AREAS.findIndex((a) => !done(a)); return n < 0 ? `All ${AREAS.length} areas done` : `Area ${n + 1} of ${AREAS.length}: ${AREAS[n].name}`; };
  const clear =(a) => { const s = d().screen[a.id] ?? {}; return +s.rating === 1 && !concern(a, s); }; // "No concerns here" shows green
  const chip = (a) => { const s = d().screen[a.id] ?? {}; return s.rating ? `Rated ${s.rating}${concern(a, s) ? " · follow up" : clear(a) ? " · no concerns" : ""}` : "Not done"; };
  const short = (s, n = 140) => (s.length > n ? `${s.slice(0, n)}…` : s);
  const blockers = (p) => (p.length ? `<div class="label">Before you can sign</div>${p.map((x) => `<div>• ${esc(x)}</div>`).join("")}` : "");
  const nav = (next, back) => `<div class="actions">${next}${back ? `<button type="button" class="btn ghost" data-step="${d().step - 1}">Back</button>` : ""}</div>`;

  // ---------- the steps ----------
  const views = {
    "About them": () => { const a = d().about; const f = (k, text, attrs = "") => `<div><label for="ab-${k}">${text}</label><input id="ab-${k}" data-ab="${k}" value="${esc(a[k] ?? "")}" ${attrs}></div>`;
      return `<div class="muted">Start with who they are and where they are moving in. Then you go through the risk questions together.</div>
      <form id="gq-about" class="card stack" novalidate>${f("name", "Full name", 'required maxlength="80" autocomplete="off"')}
        <div class="grid">${f("age", "Age", 'type="number" min="16" max="120" required')}${f("moveIn", "Move-in date", `type="date" required max="${today}"`)}</div>
        <div class="grid"><div><label for="ab-worker">Key worker</label><input id="ab-worker" data-ab="worker" list="gq-workers" required maxlength="80" value="${esc(a.worker ?? user().name)}"><datalist id="gq-workers">${[...new Set(residents.map((x) => x.worker))].map((w) => `<option value="${esc(w)}">`).join("")}</datalist></div>
          ${f("licenceSigned", "Licence signed", `type="date" max="${today}"`)}</div>
        <div><label for="ab-prop">Property</label><div class="muted">Sets whose form names are used. Full properties can't be picked.</div><select id="ab-prop" data-ab="prop" required><option value="">Pick a property</option>${[...props].sort((x, y) => x.name.localeCompare(y.name)).map((p) => `<option value="${esc(p.id)}"${p.free.length ? "" : " disabled"}${p.id === a.prop ? " selected" : ""}>${esc(p.name)}${p.free.length ? "" : " (full)"}</option>`).join("")}</select></div>
        ${nav(`<button class="btn">Next: screening</button>`)}</form>`; },
    Screening: () => `<div class="muted">Go through each area with ${esc(first())}. Pick an answer for each question and give a rating from 1 (no risk) to 10 (very high). If they say yes, or the rating is above 1, write down what they say in their own words.</div>
      <div class="card rq-prog"><div class="rq-dots" role="group" aria-label="Areas: pick one to go to it">${dots()}</div><div class="rq-count" role="status">${count()}</div></div>
      ${AREAS.map((a) => { const s = d().screen[a.id] ?? {}; return `<details class="card rq-area${ac(a.id)}${done(a) ? " is-done" : ""}" data-area="${a.id}"><summary>${ico(a.id)}<span>${esc(a.name)}</span><span class="rq-chip${clear(a) ? " ok" : ""}">${chip(a)}</span></summary><div class="stack">
        <button type="button" class="btn ghost rq-none" data-none="${a.id}">${icon("check", 18)} No concerns here</button>
        ${a.questions.map((x) => `<fieldset class="rq-q"><legend>${esc(x.text)}</legend><div class="rq-opts">${x.options.map((o, i) => radio(`${a.id}.${x.id}`, i, o, s.q?.[x.id] === i)).join("")}</div></fieldset>`).join("")}
        ${scale(a, s)}
        <div class="rq-words rq-box"${concern(a, s) ? "" : " hidden"}><label for="w-${a.id}">In their own words</label><div class="muted">Write exactly what they say. It is kept word for word.</div><textarea id="w-${a.id}" data-words="${a.id}" rows="3" maxlength="2000">${esc(s.words ?? "")}</textarea></div></div></details>`; }).join("")}
      ${nav(`<button type="button" class="btn" id="gq-next">Next: deeper questions</button>`, !r)}`,
    "Deeper questions": () => { const list = flagged(answers());
      return `<div class="muted">${list.length ? `More detail on the ${list.length} area${list.length > 1 ? "s" : ""} flagged at screening: the most for risks rated 5 or more or happening now, less for the rest. Short notes are fine: press Elaborate to write them out. Leave a box empty if you didn't ask it: it shows as "${NOT_ASKED}".` : "No area was flagged at screening, so there are no deeper questions."}</div>
      ${list.length ? `<div class="rq-flags" role="group" aria-label="Areas flagged at screening">${list.map((a) => `<button type="button" class="rq-flag${ac(a.id)}" data-go="${a.id}">${ico(a.id, 18)}<span>${esc(a.name)} <b>· rated ${+d().screen[a.id]?.rating}</b></span></button>`).join("")}</div>` : ""}
      ${st.busy ? `<div class="card busy" aria-busy="true">${workingHtml(["Finding extra questions from the screening answers…", "Checking each risk area…"])}</div>` : ""}
      ${st.err ? `<div class="alert" role="alert">${esc(st.err)} <button type="button" class="link-btn" id="gq-ask">Try again</button></div>` : ""}
      ${list.map((a) => { const dd = d().deep[a.id] ?? {}, depth = depthOf(a, d().screen[a.id], d().more?.[a.id]);
        // Answer boxes get Elaborate; their own words never do (kept exactly as said).
        const ta = (k, text, v, tag = "", words = false) => { const f = `dq-${k.replace(/\|/g, "-")}`; return `<div class="rq-box"><label for="${f}">${esc(text)}${tag}</label><textarea id="${f}" data-deep="${esc(k)}" rows="2" maxlength="2000">${esc(v ?? "")}</textarea>${words ? "" : elBtn(f, "risk", text)}</div>`; };
        const asked = depth === "full" ? deeperOf(a) : FOLLOW_UPS.slice(0, 1), old = OLD_FOLLOW_UPS.filter(([k]) => String(dd.a?.[k] ?? "").trim());
        const said = answerList(answers()).filter((x) => x.area === a.id && x.id !== `${a.id}.rating` && (x.words || a.questions.find((q) => `${a.id}.${q.id}` === x.id)?.options.indexOf(x.answer) > 0));
        return `<details class="card rq-area${ac(a.id)}" data-area="${a.id}" open><summary>${ico(a.id)}<span>${esc(a.name)}</span><span class="rq-chip${clear(a) ? " ok" : ""}">${chip(a)}</span></summary><div class="stack">
          ${said.length ? `<div class="rq-from">At screening: ${said.map((x) => `${esc(x.question)} <b>${esc(x.words ? `"${short(unquote(x.answer))}"` : x.answer)}</b>`).join("; ")}</div>` : ""}
          ${[...asked, ...old].map(([k, text]) => ta(`${a.id}|a|${k}`, text, dd.a?.[k])).join("")}
          ${depth === "full" ? (dd.extra ?? []).map((x, i) => ta(`${a.id}|x|${i}`, x.q, x.a, ` <span class="pill">Optional: suggested by the assistant</span>`)).join("") : ""}
          ${ta(`${a.id}|more`, "In their own words (kept word for word)", dd.words, "", true)}
          ${depth === "light" ? `<button type="button" class="link-btn" data-more="${a.id}">Ask more about ${esc(a.name.toLowerCase())}</button>` : ""}</div></details>`; }).join("")}
      ${nav(`<button type="button" class="btn" data-step="${d().step + 1}">Next: draft the forms</button>`, true)}`; },
    "Check and sign": () => {
      if (st.busy || !d().forms) return `${st.err ? `<div class="alert" role="alert">${esc(st.err)} <button type="button" class="link-btn" id="gq-draft">Try again</button></div>` : `<div class="card busy" aria-busy="true"><h2>Drafting the forms…</h2><div class="muted">From your answers only. You check and edit every line next.</div>${workingHtml(["Reading your answers…", "Drafting the risk assessment…", "Drafting the plan and goals…", "Checking nothing new was added…"])}</div>`}${nav("", true)}`;
      const f = d().forms, all = answerList(answers()), rating = (a) => +d().screen[a]?.rating || null;
      const src = (ids, added) => { const xs = (ids ?? []).map((i) => all.find((x) => x.id === i)).filter(Boolean);
        return xs.length ? `<div class="rq-from">From: ${xs.map((x) => `${esc(x.question)} <b>${esc(x.words ? `"${short(unquote(x.answer))}"` : short(x.answer))}</b>`).join("; ")}</div>` : `<div class="rq-from miss">${added ? "Added by you" : NOT_ASKED}</div>`; };
      const warn = (x) => (x.warn ? `<div class="rq-warn" role="note">${esc(x.warn)}</div>` : "");
      const rm = (sec, i) => `<button type="button" class="link-btn" data-rm="${sec}" data-i="${i}">Remove</button>`;
      const riskRow = (k, i) => `<div class="ik-row" id="rk-${k.area}"><div class="row between"><b class="rq-name">${ico(k.area, 18)}${esc(k.name)}</b>${+k.score !== rating(k.area) ? `<span class="pill RED">Changed from ${rating(k.area)} at screening</span>` : `<span class="muted">Your rating at screening</span>`}</div>${warn(k)}
        <div class="grid"><div><label for="rs${i}">Score (1 to 10)</label><input id="rs${i}" type="number" min="1" max="10" data-sec="risks" data-i="${i}" data-f="score" value="${esc(k.score ?? "")}"></div></div>
        <div class="rq-box"><label for="rw${i}">Why</label><textarea id="rw${i}" rows="2" maxlength="400" data-sec="risks" data-i="${i}" data-f="why">${esc(k.why)}</textarea>${src(k.from)}</div>
        ${+k.score >= 5 || k.plan ? `<div class="rq-box"><label for="rp${i}">Risk management plan${+k.score >= 5 ? " <span class=\"bad\">(needed: scored 5 or more)</span>" : ""}</label><textarea id="rp${i}" rows="4" maxlength="600" data-sec="risks" data-i="${i}" data-f="plan" placeholder="What will be done, by whom, and how often">${esc(k.plan)}</textarea>${k.plan ? src(k.planFrom, true) : ""}${+k.score >= 5 && k.missing?.length ? `<div class="rq-from miss">${NOT_ASKED} for this plan: ${esc(k.missing.join("; "))}</div>` : ""}</div>` : ""}</div>`;
      const order = f.risks.map((k, i) => [k, i]).sort(([a], [b]) => (+b.score || 0) - (+a.score || 0)), quiet = order.filter(([k]) => +k.score <= 1 && k.why === "No concerns at screening.");
      const addRow = (sec, what) => `<div class="row rq-add"><label class="sr" for="add-${sec}">Area for the new ${what}</label><select id="add-${sec}">${AREAS.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join("")}</select><button type="button" class="btn ghost" data-add="${sec}">Add a ${what}</button></div>`;
      const problems = signProblems(f);
      const ring = (k) => { const n = +k.score || 0, [c, w] = band(n); return `<li class="rq-card${ac(k.area)}">${ico(k.area)}<span class="rq-cname">${esc(k.name)}</span><span class="rq-ring ${c}" style="--p:${n * 10}%"><span><span class="sr">score </span>${n || "?"}</span></span><span class="rq-word ${c}">${w}</span></li>`; };
      return `<div class="muted">Drafted from your answers. Check every line with ${esc(first())}, change anything that is wrong, then sign. Each line shows the answer it came from. Nothing counts until you sign.</div>
        ${d().stale ? `<div class="card warn" role="note">You changed answers after this draft was made. <button type="button" class="link-btn" id="gq-draft">Draft again from the answers</button> (your edits here will be replaced).</div>` : ""}
        <div class="card stack"><h2>At a glance</h2><div class="muted">Each area's score, highest first.</div><ul class="rq-cards">${order.map(([k]) => ring(k)).join("")}</ul></div>
        <div class="card stack"><h2>${esc(label("risk"))}</h2><div class="muted">Each area scored 1 to 10. Any risk of 5 or more needs its own plan, reviewed at least every 12 months.</div>
          ${order.filter((x) => !quiet.includes(x)).map(([k, i]) => riskRow(k, i)).join("")}
          ${quiet.length ? `<details class="fold"><summary>No concerns at screening (${quiet.length})</summary>${quiet.map(([k, i]) => riskRow(k, i)).join("")}</details>` : ""}</div>
        <div class="card stack"><h2>${esc(label("needs"))}</h2>${f.needs.map((n, i) => `<div class="ik-row rq-box"><b class="rq-name">${ico(n.area, 18)}${esc(n.name)}</b>${warn(n)}<label class="sr" for="nn${i}">Need</label><textarea id="nn${i}" rows="2" maxlength="400" data-sec="needs" data-i="${i}" data-f="text">${esc(n.text)}</textarea>${src(n.from, n.added)}${rm("needs", i)}</div>`).join("") || `<div class="muted">No needs: nothing was flagged.</div>`}${addRow("needs", "need")}</div>
        <div class="card stack"><h2>${esc(label("plan"))}: goals</h2><div class="muted">Highest risks first. Their own words are kept exactly as they said them.</div>
          ${f.goals.map((g, i) => `<div class="ik-row rq-box"><b class="rq-name">${ico(g.area, 18)}${esc(g.name)}</b>${warn(g)}${g.words ? `<blockquote class="rq-quote">"${esc(unquote(g.words))}"</blockquote>` : ""}<label for="gt${i}">Goal</label><input id="gt${i}" maxlength="300" data-sec="goals" data-i="${i}" data-f="text" value="${esc(g.text)}">${src(g.from, g.added)}${rm("goals", i)}</div>`).join("") || `<div class="muted">${NOT_ASKED}: add a goal with ${esc(first())}.</div>`}${addRow("goals", "goal")}</div>
        <div class="card stack"><h2>Sign and date</h2><div id="gq-problems" class="stack">${blockers(problems)}</div>
          <label class="rq-opt rq-check"><input type="checkbox" id="gq-ok"><span>I have checked every line with ${esc(first())}. These are my forms.</span></label>
          <div class="muted">Signed by ${esc(user().name)} on ${esc(new Date(`${today}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }))}.</div>
          ${nav(`<button type="button" class="btn" id="gq-sign"${problems.length ? " disabled" : ""}>Sign and date</button>`, true)}</div>`;
    },
    Signed: () => `<div class="card ok-card"><h2>${icon("check", 20)} Signed</h2><div>${esc(label("risk"))}, ${esc(label("needs"))} and ${esc(label("plan"))} are on ${esc(first())}'s file. A new plan starts from them.</div></div>
      <div class="actions"><a class="btn" href="#/roadmap/${esc(id)}">Build the roadmap</a><a class="btn ghost" href="#/residents/${esc(id)}/files">Open ${esc(first())}'s forms</a></div>`,
  };

  // ---------- AI calls ----------
  async function askExtra() {
    st.busy = true; st.err = ""; draw(true);
    try {
      const { questions } = await api("/api/guided/questions", { ...(r && { id }), answers: answers() });
      for (const q of questions) { const dd = (d().deep[q.area] ??= {}); (dd.extra ??= []).push({ q: q.text, a: "" }); }
      d().asked = true; save();
    } catch (e) { st.err = `Extra questions could not be found: ${e.message}. The set questions are all here.`; }
    st.busy = false; draw(true);
  }
  async function makeDraft() {
    st.busy = true; st.err = ""; draw(true);
    try { const forms = await api("/api/guided/draft", { ...(r && { id }), answers: answers() }); Object.assign(d(), { forms, stale: false }); save(); }
    catch (e) { st.err = `The forms could not be drafted: ${e.message}`; }
    st.busy = false; draw();
  }

  // ---------- wiring ----------
  const alertIn = (el, msg) => { app.querySelector(".gq-err")?.remove(); el.insertAdjacentHTML("beforebegin", `<div class="alert gq-err" role="alert">${esc(msg)}</div>`); el.scrollIntoView({ block: "center" }); };
  const goStep = (n) => { d().step = n; save(); draw(); };
  const changed = () => { if (d().forms) d().stale = true; later(); };
  function wire() {
    const $ = (s) => app.querySelector(s);
    if ($("#gq-stop")) $("#gq-stop").onclick = async () => { await save(); toast("Draft saved: carry on any time"); location.hash = r ? `#/residents/${r.id}/files` : "#/residents"; };
    app.querySelectorAll("[data-step]").forEach((b) => (b.onclick = () => goStep(+b.dataset.step)));
    // The area icons and chips at the top: open that area and go to it.
    $(".rq-dots, .rq-flags")?.addEventListener("click", (e) => {
      const box = app.querySelector(`[data-area="${e.target.closest("[data-go]")?.dataset.go}"]`);
      if (!box) return;
      box.open = true; box.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); box.querySelector("summary").focus({ preventScroll: true });
    });
    const k = step();
    if (k === "About them") {
      app.oninput = app.onchange = (e) => { if (e.target.dataset.ab) { d().about[e.target.dataset.ab] = e.target.value.trim(); later(); } };
      $("#gq-about").onsubmit = (e) => {
        e.preventDefault();
        app.querySelectorAll("[data-ab]").forEach((x) => (d().about[x.dataset.ab] = x.value.trim())); // includes the pre-filled key worker
        const a = d().about, need = [["name", "full name"], ["age", "age"], ["moveIn", "move-in date"], ["worker", "key worker"], ["prop", "property"]].find(([x]) => !a[x]);
        if (need) return alertIn($("#gq-about"), `Add the ${need[1]}.`), $(`#ab-${need[0]}`).focus();
        if (!(+a.age >= 16 && +a.age <= 120)) return alertIn($("#gq-about"), "Give an age from 16 to 120."), $("#ab-age").focus();
        goStep(d().step + 1);
      };
    }
    if (k === "Screening") {
      app.onchange = (e) => {
        const t = e.target;
        if (t.type !== "radio") return;
        const [area, q] = t.name.split("."), s = (d().screen[area] ??= {});
        const a = AREAS.find((x) => x.id === area), was = done(a);
        if (q === "rating") s.rating = +t.value; else (s.q ??= {})[q] = +t.value;
        refresh(a, was);
      };
      app.oninput = (e) => { const w = e.target.dataset.words; if (w) { (d().screen[w] ??= {}).words = e.target.value; changed(); } };
      // Chip, their-words box and the area icons at the top follow every answer. Finishing an area gets a small tick.
      const refresh = (a, was) => {
        const box = app.querySelector(`[data-area="${a.id}"]`), c = box.querySelector(".rq-chip");
        c.textContent = chip(a); c.classList.toggle("ok", clear(a)); box.classList.toggle("is-done", done(a));
        box.querySelector(".rq-words").hidden = !concern(a, d().screen[a.id]);
        $(".rq-dots").innerHTML = dots(); $(".rq-count").textContent = count();
        if (!was && done(a)) { box.classList.add("rq-yay"); $(`.rq-dot[data-go="${a.id}"]`).classList.add("rq-yay"); setTimeout(() => box.classList.remove("rq-yay"), 900); }
        changed();
      };
      app.onclick = (e) => { // one tap: every answer "no concern" (always the first option) and a rating of 1
        const id = e.target.closest("[data-none]")?.dataset.none;
        if (!id) return;
        const a = AREAS.find((x) => x.id === id), box = app.querySelector(`[data-area="${id}"]`), s = (d().screen[id] ??= {}), was = done(a);
        s.q = Object.fromEntries(a.questions.map((x) => [x.id, 0])); s.rating = 1;
        box.querySelectorAll('input[type="radio"]').forEach((r) => (r.checked = r.value === (r.name.endsWith(".rating") ? "1" : "0")));
        refresh(a, was);
        box.open = false; box.nextElementSibling?.matches?.(".rq-area") && (box.nextElementSibling.open = true);
      };
      $("#gq-next").onclick = () => {
        const left = unrated(answers());
        if (!left.length) return goStep(d().step + 1);
        const box = app.querySelector(`[data-area="${left[0].id}"]`);
        box.open = true;
        alertIn(box, `Give a rating from 1 to 10 for: ${left.map((a) => a.name).join(", ")}.`);
      };
    }
    if (k === "Deeper questions") {
      app.oninput = (e) => {
        const key = e.target.dataset.deep;
        if (!key) return;
        const [area, kind, x] = key.split("|"), dd = (d().deep[area] ??= {});
        if (kind === "a") (dd.a ??= {})[x] = e.target.value; else if (kind === "x") dd.extra[+x].a = e.target.value; else dd.words = e.target.value;
        changed();
      };
      $("#gq-ask")?.addEventListener("click", askExtra);
      app.querySelectorAll("[data-more]").forEach((b) => (b.onclick = () => { (d().more ??= {})[b.dataset.more] = true; later(); draw(true); }));
      const saved = (d().elab ??= {}); // what was typed before Elaborate, kept for the record
      saved.store = later;
      wireElaborate(app, id ?? "", saved, () => answersText(answers())); // its own answers are the facts Elaborate may use
      if (!d().asked && !st.busy && !st.err && flagged(answers()).length) askExtra();
    }
    if (k === "Check and sign") {
      $("#gq-draft")?.addEventListener("click", makeDraft);
      if (!d().forms && !st.busy && !st.err) return makeDraft();
      if (!d().forms) return;
      app.oninput = (e) => {
        const { sec, i, f } = e.target.dataset;
        if (!sec) return;
        d().forms[sec][+i][f] = f === "score" ? (e.target.value === "" ? "" : +e.target.value) : e.target.value;
        const p = signProblems(d().forms);
        $("#gq-problems").innerHTML = blockers(p);
        $("#gq-sign").disabled = p.length > 0;
        later();
      };
      app.onchange = (e) => { if (e.target.dataset.f === "score") draw(true); };
      app.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { d().forms[b.dataset.rm].splice(+b.dataset.i, 1); later(); draw(true); }));
      app.querySelectorAll("[data-add]").forEach((b) => (b.onclick = () => {
        const sec = b.dataset.add, a = AREAS.find((x) => x.id === $(`#add-${sec}`).value);
        d().forms[sec].push({ area: a.id, name: a.name, text: "", from: [], added: true });
        later(); draw(true);
      }));
      $("#gq-sign").onclick = async (e) => {
        if (!$("#gq-ok").checked) return alertIn($("#gq-ok").closest("label"), "Tick to confirm you have checked every line.");
        e.target.disabled = true;
        await save();
        const guided = { draftId: st.draftId, forms: d().forms, answers: answers() };
        if (r) {
          try { await api("/api/guided/sign", { id, ...guided }); toast("Signed"); d().step = STEPS.length; STEPS.push("Signed"); draw(); }
          catch (err) { e.target.disabled = false; alertIn(e.target, err.message); }
          return;
        }
        // A new tenant: property, room and save carry on in Add resident, which files these signed forms instead of uploads.
        const a = d().about;
        intakePage(app, ctx, { prop: a.prop, guided, form: { name: a.name, age: a.age, moveIn: a.moveIn, worker: a.worker, licenceSigned: a.licenceSigned ?? "", summary: "", needs: "",
          risks: d().forms.risks.map((x) => ({ name: x.name, score: +x.score, plan: x.plan })), goals: d().forms.goals.filter((g) => g.text.trim()).map((g) => ({ text: g.text, risk: g.name })) } });
      };
    }
  }

  function draw(keep) {
    const y = scrollY;
    app.innerHTML = `<div class="intake guided stack">${head()}<div class="ik-body stack">${views[step()]()}</div></div>`;
    app.oninput = app.onchange = null;
    wire();
    if (keep) window.scrollTo(0, y);
    else { window.scrollTo(0, 0); app.querySelector(".ik-head h1").focus({ preventScroll: true }); }
  }

  // ---------- start: carry on a saved draft, or begin ----------
  const begin = (x) => { st.draftId = x?.draftId ?? null; st.at = x?.at ?? null; st.d = x?.data ?? { about: {}, screen: {}, deep: {}, step: 0 }; st.d.step = Math.min(st.d.step ?? 0, STEPS.length - 1); draw(); };
  const mine = await api("/api/guided/list", r ? { id } : {});
  if (!mine.length) return begin();
  app.innerHTML = `<div class="intake stack"><div class="ik-head"><a class="back" href="${r ? `#/residents/${esc(r.id)}/files` : "#/add"}">${icon("back", 20)} Back</a><h1 tabindex="-1">Guided risk assessment</h1></div>
    <div class="card stack"><h2>Carry on where you stopped</h2>${mine.map((x, i) => `<div class="row between"><span><b>${esc(r ? r.name : x.label)}</b> <span class="muted">· saved ${esc(ago(x.at))}</span></span><span class="row"><button type="button" class="btn" data-open="${i}">Carry on</button><button type="button" class="link-btn" data-drop="${i}">Delete draft</button></span></div>`).join("")}</div>
    <div class="actions"><button type="button" class="btn ghost" id="gq-new">Start a new one</button></div></div>`;
  app.querySelector("#gq-new").onclick = () => begin();
  app.querySelectorAll("[data-open]").forEach((b) => (b.onclick = () => begin(mine[+b.dataset.open])));
  app.querySelectorAll("[data-drop]").forEach((b) => (b.onclick = async () => {
    if (!(await ask({ title: "Delete this draft?", text: "Its answers will be gone.", ok: "Delete draft", cancel: "Keep it", danger: true }))) return;
    await api("/api/guided/discard", { draftId: mine[+b.dataset.drop].draftId });
    guidedPage(app, ctx, id);
  }));
}
