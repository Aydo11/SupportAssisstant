// Add resident, starting from their signed forms: upload → read (AI) → check and correct → property and room → save → carry on.
// The AI only fills fields. The worker checks and edits everything; nothing is saved until step 5.
import { readFile } from "/files.js";
import { formLabel, typeOf } from "/formtypes.js";

const MAX = 6; // any provider's forms: the reader decides which is which from the content
const STEPS = ["Upload forms", "Read", "Check and correct", "Property and room", "Save", "Carry on"];
const MISSING = "Not found — please add";

// guided: a signed guided risk assessment (guided.js) stands in for the forms: it starts at "Property and room" and is filed when saved.
export function intakePage(app, { api, esc, icon, toast, user, loadProps, occ, residents, query, today }, guided = null) {
  const pre = guided?.prop ?? new URLSearchParams(query).get("prop") ?? "";
  const st = { step: guided ? 4 : 1, files: [], res: null, form: guided?.form ?? null, guided: guided?.guided ?? null, prop: pre, room: "", id: null, weeks: 12, built: false };
  let properties = [];

  const from = (text) => `<span class="ik-from${text === MISSING ? " miss" : ""}">${esc(text)}</span>`;
  const head = () => `<div class="alert">Fictional residents only. Do not enter real tenant details until the data protection check (DPIA) is signed off.</div>
    <div class="ik-head"><a class="back" href="#/residents">${icon("back", 20)} Residents</a><div class="label">Step ${st.step} of ${STEPS.length}</div><h1 tabindex="-1">${STEPS[st.step - 1]}</h1>
    <div class="ik-prog" role="progressbar" aria-label="Add resident" aria-valuemin="1" aria-valuemax="${STEPS.length}" aria-valuenow="${st.step}"><i style="transform:scaleX(${st.step / STEPS.length})"></i></div></div>`;
  // What the reader found each file to be, in the provider's own code when it saw one.
  const docOf = (x, i) => st.res?.documents?.find((d) => d.file === x.name) ?? st.res?.documents?.[i];
  const fileLabel = (x, i) => { const d = docOf(x, i); return d ? formLabel(typeOf(d.type) ?? "proof", null, d.code) : "Proofs"; };
  const docLabel = (t) => { const d = st.res?.documents?.find((x) => x.type === t); return formLabel(t, null, d?.code); };
  const blocked = () => (st.res?.problems ?? []).filter((p) => p.level === "block");

  const views = {
    1: () => `<div class="muted">Add the signed needs assessment, risk assessment and support plan, from any provider. You don't need to say which is which: the assistant works it out from what each form says. A PDF or a photo of each page works: on a phone you can use the camera.</div>
      <div class="ik-slots">${st.files.map((f, i) => `<div class="ik-slot done"><span class="ik-pick"><span class="ik-tick" aria-hidden="true">${icon("check", 18)}</span><span><b>${esc(f.name)}</b></span></span>
        <button type="button" class="link-btn" data-remove="${i}" aria-label="Remove ${esc(f.name)}">Remove</button></div>`).join("")}
        ${st.files.length < MAX ? `<div class="ik-slot"><label class="ik-pick"><span class="ik-tick" aria-hidden="true"></span><span><b>${st.files.length ? "Add another form" : "Add forms"}</b><br><span class="muted">Tap to add PDFs or photos (up to ${MAX})</span></span>
        <input type="file" class="sr" multiple accept="application/pdf,image/*" id="ik-add" aria-label="Add forms"></label></div>` : ""}</div>
      <div class="actions"><button class="btn" id="ik-read"${st.files.length ? "" : " disabled"}>Read the forms</button></div>
      <div class="card"><h2>No signed forms yet?</h2><div class="muted">Do a guided risk assessment with them instead. You answer set questions together, the assistant drafts the risk assessment, needs and support plan, and you check and sign them.</div><div class="actions"><a class="btn ghost" href="#/guided">Start a guided risk assessment</a></div></div>
      <a href="#/add?manual=1${pre ? `&prop=${encodeURIComponent(pre)}` : ""}">No forms yet? Enter details by hand</a>`,
    2: () => `<div class="card busy" aria-busy="true"><div class="row"><div class="spin"></div><div><h2 role="status">Reading the forms…</h2><div class="muted">Names, dates, risk scores, plans and goals. You check everything next.</div></div></div>
      ${[92, 70, 84].map((w) => `<div class="skel"><div class="bar" style="width:22%"></div><div class="bar" style="width:${w}%"></div><div class="bar" style="width:${w - 24}%"></div></div>`).join("")}</div>`,
    3: () => {
      const f = st.form, problems = st.res?.problems ?? [], text = (id, label, attrs = "") => `<div><label for="${id}">${label}</label>${f.from[id] ? from(f.from[id]) : ""}<input id="${id}" value="${esc(f[id])}" ${attrs}></div>`;
      return `${st.res?.error ? `<div class="alert" role="alert">${esc(st.res.error)}</div>` : `<div class="muted">Filled in from the forms. Check every field against them and correct anything that is wrong. Fields the forms don't give are left empty.</div>`}
      ${blocked().length ? `<div class="card ik-block" role="alert"><b>These forms can't be used together</b>${blocked().map((p) => `<div>${esc(p.text)}</div>`).join("")}<div class="actions"><button type="button" class="btn" data-go="1">Replace or remove a form</button></div></div>` : ""}
      ${problems.some((p) => p.level !== "block") ? `<div class="card warn"><div class="label">Check with the forms</div>${problems.filter((p) => p.level !== "block").map((p) => `<div>• ${esc(p.text)}</div>`).join("")}</div>` : ""}
      <form id="ik-form" class="stack" novalidate>
        <div class="card"><h2>Details</h2>${text("name", "Full name", 'required maxlength="80" autocomplete="off"')}
          <div class="grid">${text("age", "Age", 'type="number" min="16" max="120" required')}${text("moveIn", "Move-in date", `type="date" required max="${today}"`)}</div>
          <div class="grid"><div><label for="worker">Key worker</label><input id="worker" list="ik-workers" required maxlength="80" value="${esc(f.worker)}"><datalist id="ik-workers">${[...new Set(residents.map((r) => r.worker))].map((w) => `<option value="${esc(w)}">`).join("")}</datalist></div>
            <div><label for="licenceSigned">Licence signed</label><input id="licenceSigned" type="date" max="${today}" value="${esc(f.licenceSigned)}"></div></div></div>
        <div class="card"><h2>${esc(docLabel("risk"))}: risks</h2><div class="muted">Scored 1 to 10. A risk scored 5 or more needs its own plan. Scores on another scale were turned into 1 to 10; the form's own score is shown.</div>
          <div id="ik-risks" class="stack">${f.risks.map((k, i) => `<div class="ik-row" data-row="${i}">${from(k.from)}<div class="ik-risk"><div><label for="rn${i}">Risk area</label><input id="rn${i}" data-k="name" value="${esc(k.name)}" maxlength="60"></div><div><label for="rs${i}">Score${k.original ? ` <span class="muted">(form: ${esc(k.original)})</span>` : ""}</label><input id="rs${i}" data-k="score" type="number" min="1" max="10" value="${esc(k.score)}"></div></div>
            <div><label for="rp${i}">Plan</label><input id="rp${i}" data-k="plan" value="${esc(k.plan)}" maxlength="300" placeholder="${k.score >= 5 ? "Needed: a score of 5 or more needs a plan" : "None on the form"}"></div><button type="button" class="link-btn" data-del="risks" data-i="${i}">Remove ${esc(k.name || "this risk")}</button></div>`).join("") || `<div class="muted">${MISSING}</div>`}</div>
          <button type="button" class="btn ghost" data-add="risks">Add a risk</button></div>
        <div class="card"><h2>${esc(docLabel("plan"))}: goals</h2><div id="ik-goals" class="stack">${f.goals.map((g, i) => `<div class="ik-row" data-row="${i}">${from(g.from)}<div><label for="gt${i}">Goal</label><input id="gt${i}" data-k="text" value="${esc(g.text)}" maxlength="300"></div>
            <div><label for="gr${i}">Risk area it relates to</label><input id="gr${i}" data-k="risk" value="${esc(g.risk)}" maxlength="60"></div><button type="button" class="link-btn" data-del="goals" data-i="${i}">Remove this goal</button></div>`).join("") || `<div class="muted">${MISSING}</div>`}</div>
          <button type="button" class="btn ghost" data-add="goals">Add a goal</button></div>
        <div class="card"><h2>${esc(docLabel("needs"))}</h2><div><label for="needs">Needs assessment</label>${from(f.from.needs)}<textarea id="needs" rows="4" maxlength="2000">${esc(f.needs)}</textarea></div>
          <div><label for="summary">Summary</label>${from(f.from.summary)}<textarea id="summary" rows="3" maxlength="600">${esc(f.summary)}</textarea></div></div>
        <div class="actions"><button class="btn">Next: property and room</button><button type="button" class="btn ghost" data-go="1">Back to the forms</button></div>
      </form>`;
    },
    4: () => `<form id="ik-room" class="card stack" novalidate>
        <div><label for="ik-prop">Property</label><div class="muted">Full properties can't be picked.</div><select id="ik-prop" required><option value="">Pick a property</option>${[...properties].sort((a, b) => a.name.localeCompare(b.name)).map((p) => `<option value="${esc(p.id)}"${p.free.length ? "" : " disabled"}${p.id === st.prop ? " selected" : ""}>${esc(p.name)} (${occ(p)}${p.free.length ? "" : ", full"})</option>`).join("")}</select></div>
        <div><label for="ik-rm">Room</label><div class="muted">Free rooms only</div><select id="ik-rm" required></select></div>
        <div class="actions"><button class="btn">Next: check and save</button>${st.guided ? `<a class="btn ghost" href="#/guided">Back to the risk assessment</a>` : `<button type="button" class="btn ghost" data-go="3">Back</button>`}</div></form>`,
    5: () => {
      const f = st.form, p = properties.find((x) => x.id === st.prop), files = st.files;
      return `<div class="card"><h2>${esc(f.name)}</h2><dl class="dl"><dt>Age</dt><dd>${esc(f.age)}</dd><dt>Moved in</dt><dd>${esc(new Date(f.moveIn).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }))}</dd><dt>Room</dt><dd>${esc(st.room)}, ${esc(p?.name ?? "")}</dd><dt>Key worker</dt><dd>${esc(f.worker)}</dd>
        <dt>Risks</dt><dd>${f.risks.map((k) => `${esc(k.name)} ${esc(k.score)}/10`).join(", ") || "None"}</dd><dt>Goals</dt><dd>${f.goals.length}</dd></dl>
        <div class="label">Forms to file</div>${st.guided ? `<div>${icon("check", 16)} Guided risk assessment, signed by ${esc(user().name)}: ${["risk", "needs", "plan"].map((t) => esc(formLabel(t, p?.formSet))).join(", ")}</div>` : files.length ? files.map((x, i) => `<div>${icon("check", 16)} ${esc(x.name)} → <b>${esc(fileLabel(x, i))}</b> folder</div>`).join("") : `<div class="muted">No forms: entered by hand.</div>`}
        <div class="muted">The risk scores are kept as the move-in starting point.${st.guided ? " The signed answers and forms are kept on file with who signed them and when." : " Forms are never overwritten and each gets a SHA-256 fingerprint."}</div></div>
        ${blocked().length ? `<div class="alert" role="alert">Can't save yet: ${esc(blocked()[0].text)}</div>` : ""}
        <div class="actions"><button class="btn" id="ik-save"${blocked().length ? " disabled" : ""}>Save ${esc(f.name.split(" ")[0])}</button><button type="button" class="btn ghost" data-go="4">Back</button></div>`;
    },
    6: () => {
      const f = st.form, p = properties.find((x) => x.id === st.prop);
      return `<div class="card ok-card"><h2>${icon("check", 20)} ${esc(f.name)} is saved</h2><div>${esc(st.room)}, ${esc(p?.name ?? "")}. ${st.files.length ? `Forms filed under ${st.files.map(fileLabel).join(", ")}.` : ""}</div></div>
        <div class="card"><h2>Build the roadmap</h2>${st.built ? `<div>${icon("check", 18)} The ${st.weeks}-week roadmap is built.</div>` : `<div class="muted">Weekly stops from the risks and goals you just checked. You can do this later from ${esc(f.name.split(" ")[0])}'s page.</div>
          <div class="seg" role="group" aria-label="Plan length">${[4, 8, 12].map((n) => `<button type="button" data-n="${n}" aria-pressed="${n === st.weeks}">${n} weeks</button>`).join("")}</div>
          <div class="actions"><button class="btn" id="ik-plan">Build the roadmap</button></div>`}</div>
        <div class="card"><h2>Get ready for the first visit</h2><div class="muted">${st.built ? "Questions and a focus for the first session." : "Build the roadmap first, or skip and get ready later."}</div>
          <div class="actions">${st.built ? `<a class="btn" href="#/prep/${esc(st.id)}">Get ready for the first visit</a>` : ""}<a class="btn ghost" href="#/residents/${esc(st.id)}">Skip for now: open ${esc(f.name.split(" ")[0])}'s page</a></div></div>`;
    },
  };

  const alertIn = (el, msg) => { app.querySelector(".ik-err")?.remove(); el.insertAdjacentHTML("afterbegin", `<div class="alert ik-err" role="alert">${esc(msg)}</div>`); el.scrollIntoView({ block: "start" }); };
  const go = (n) => { st.step = n; draw(); };
  const emptyForm = () => ({ name: "", age: "", moveIn: "", worker: "", licenceSigned: "", needs: "", summary: "", risks: [], goals: [], from: { name: MISSING, age: MISSING, moveIn: MISSING, needs: MISSING, summary: MISSING } });
  const fromRead = (x) => ({ ...emptyForm(), name: x.name.value, age: x.age.value, moveIn: x.moveIn.value, needs: x.needs.value, summary: x.summary.value, risks: x.risks, goals: x.goals,
    from: { name: x.name.from, age: x.age.from, moveIn: x.moveIn.from, needs: x.needs.from, summary: x.summary.from } });
  // Reads what the worker typed back into st.form, so going back and forth keeps every edit.
  const collect = () => {
    const form = app.querySelector("#ik-form"), v = (id) => form.querySelector(`#${id}`).value.trim(), rows = (box) => [...form.querySelectorAll(`#${box} .ik-row`)].map((row) => Object.fromEntries([...row.querySelectorAll("[data-k]")].map((i) => [i.dataset.k, i.value.trim()])));
    const f = st.form;
    Object.assign(f, { name: v("name"), age: v("age"), moveIn: v("moveIn"), worker: v("worker"), licenceSigned: v("licenceSigned"), needs: v("needs"), summary: v("summary") });
    f.risks = rows("ik-risks").map((k, i) => ({ ...f.risks[i], ...k }));
    f.goals = rows("ik-goals").map((g, i) => ({ ...f.goals[i], ...g }));
  };

  async function read() {
    go(2);
    try {
      const files = st.files.map((f) => ({ kind: "", name: f.name, type: f.type, data: f.data }));
      st.res = await api("/api/intake/read", { files });
      st.form = st.res.fields ? fromRead(st.res.fields) : emptyForm(); // the AI failed: same form, empty, files kept
      go(3);
    } catch (e) { go(1); alertIn(app.querySelector(".ik-slots"), e.message); }
  }

  function wire() {
    const $ = (s) => app.querySelector(s);
    app.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => { if (st.step === 3) collect(); go(+b.dataset.go); }));
    if (st.step === 1) {
      const add = $("#ik-add");
      if (add) add.onchange = async () => {
        for (const f of [...add.files]) {
          if (st.files.length >= MAX) break;
          if (f.size > 10e6) return alertIn(app.querySelector(".ik-slots"), `${f.name} is over 10 MB.`);
          st.files.push({ name: f.name, type: f.type, data: await readFile(f) });
        }
        st.res = null; // changed forms are read again
        draw();
        ($("#ik-add") ?? $("#ik-read")).focus();
      };
      app.querySelectorAll("[data-remove]").forEach((b) => (b.onclick = () => { st.files.splice(+b.dataset.remove, 1); st.res = null; draw(); }));
      $("#ik-read").onclick = () => (st.res && st.form ? go(3) : read());
    }
    if (st.step === 3) {
      app.querySelectorAll("[data-add]").forEach((b) => (b.onclick = () => { collect(); st.form[b.dataset.add].push(b.dataset.add === "risks" ? { name: "", score: "", plan: "", from: "Added by you" } : { text: "", risk: "", from: "Added by you" }); draw(); }));
      app.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { collect(); st.form[b.dataset.del].splice(+b.dataset.i, 1); draw(); }));
      $("#ik-form").onsubmit = (e) => {
        e.preventDefault();
        collect();
        const f = st.form, need = [["name", "Full name"], ["age", "Age"], ["moveIn", "Move-in date"], ["worker", "Key worker"]].find(([k]) => !f[k]);
        if (need) return alertIn($("#ik-form"), `Add the ${need[1].toLowerCase()}.`), $(`#${need[0]}`).focus();
        const badRisk = f.risks.find((k) => !k.name || !(+k.score >= 1 && +k.score <= 10 && Number.isInteger(+k.score)));
        if (badRisk) return alertIn($("#ik-form"), `${badRisk.name || "A risk"} needs a name and a score from 1 to 10.`);
        go(4);
      };
    }
    if (st.step === 4) {
      const ps = $("#ik-prop"), rs = $("#ik-rm");
      const rooms = () => { const p = properties.find((x) => x.id === ps.value); rs.disabled = !p; rs.innerHTML = p ? p.free.map((x) => `<option${x === st.room ? " selected" : ""}>${esc(x)}</option>`).join("") : `<option value="">Pick a property first</option>`; };
      ps.onchange = rooms;
      rooms();
      $("#ik-room").onsubmit = (e) => { e.preventDefault(); if (!ps.value || !rs.value) return alertIn($("#ik-room"), "Pick a property and a free room."); st.prop = ps.value; st.room = rs.value; go(5); };
    }
    if (st.step === 5) $("#ik-save").onclick = async (e) => {
      const f = st.form;
      e.target.disabled = true;
      try {
        ({ id: st.id } = await api("/api/intake/save", { token: st.res?.token, guided: st.guided ?? undefined, propertyId: st.prop, room: st.room, name: f.name, age: +f.age, moveIn: f.moveIn, worker: f.worker, licenceSigned: f.licenceSigned,
          summary: f.summary, needs: f.needs, risks: f.risks.map((k) => ({ name: k.name, score: +k.score, original: k.original ?? "", plan: k.plan })), goals: f.goals }));
        toast("Saved");
        go(6);
      } catch (err) { e.target.disabled = false; alertIn(app.querySelector(".ik-head").nextElementSibling ?? app, err.message); }
    };
    if (st.step === 6 && !st.built) {
      app.querySelectorAll(".seg button").forEach((b) => (b.onclick = () => { st.weeks = +b.dataset.n; app.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
      $("#ik-plan").onclick = async (e) => {
        e.target.disabled = true;
        e.target.textContent = "Building the roadmap…";
        try { await api("/api/plan", { id: st.id, weeks: st.weeks }); st.built = true; draw(); } catch (err) { e.target.disabled = false; e.target.textContent = "Build the roadmap"; alertIn(e.target.closest(".card"), err.message); }
      };
    }
  }

  function draw() {
    app.innerHTML = `<div class="intake stack">${head()}<div class="ik-body stack">${views[st.step]()}</div></div>`;
    wire();
    window.scrollTo(0, 0);
    app.querySelector(".ik-head h1").focus({ preventScroll: true });
  }

  return loadProps().then((p) => { properties = p; draw(); });
}
