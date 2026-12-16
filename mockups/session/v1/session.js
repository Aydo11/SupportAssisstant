// Session screen redesign mockup: 3 directions x phone/laptop x 4 screens, clickable. Fictional data only. Not app code.
// URL: ?d=A|B|C &dev=phone|laptop|both &s=checkin|focus|felt|finish &ask=1 &theme=dark &sheet=didnt|tools|agenda &solo=1 (one frame, for screenshots)
const q = new URLSearchParams(location.search);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const I = (d) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  back: I('<path d="M15 18l-6-6 6-6"/>'), more: I('<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'),
  warn: I('<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/>'), mic: I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  spark: I('<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  grid: I('<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>'),
  quote: I('<path d="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6"/>'), cam: I('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  note: I('<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>'), list: I('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>'),
  person: I('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6"/>'), book: I('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>'),
  play: I('<path d="M7 4l13 8-13 8z"/>'), sheet: I('<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h6M9 16h6"/>'), eye: I('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  next: I('<path d="M5 12h14M13 6l6 6-6 6"/>'), close: I('<path d="M6 6l12 12M18 6L6 18"/>'), chev: I('<path d="M6 9l6 6 6-6"/>'), cmd: I('<path d="M4 17l6-6-6-6M12 19h8"/>'), send: I('<path d="M4 12l16-8-6 16-2-7z"/>'),
};
const P = { first: "Alex", me: "Sam", focus: "Join a local group once a week", room: "Room 2, 10 Example Street" };
// The 90 minutes: 4 visit stages (55 min) + write-up and sign (35 min). From stages.js (10/30/10/5) and the 1.5-hour sign clock.
const SEG = [["checkin", "Check in", 10], ["focus", "Today's focus", 30], ["next", "Agree next", 10], ["felt", "How it felt", 5], ["wu", "Write-up", 35]];
const SCREENS = [["checkin", "Check in"], ["focus", "Today's focus"], ["felt", "How it felt"], ["finish", "Finishing"]];
const AT = { checkin: { mins: 6, seg: 0 }, focus: { mins: 24, seg: 1 }, felt: { mins: 57, seg: 3 }, finish: { mins: 61, seg: 4 } };
const TASKS = [
  ["checkin", "Last time's steps"], ["checkin", "What's gone well"], ["checkin", "Ask: How has your week been?"],
  ["focus", "Look at 2 local groups together"], ["focus", "Choose one to try"],
  ["next", "Agree what's next"],
  ["felt", "Any safeguarding worries?"], ["felt", "How did today feel?"],
];
const CUR = { checkin: 1, focus: 3, felt: 7, finish: 99 };
const state = (s, k) => (s === "finish" ? (k === 4 ? "not" : "done") : k < CUR[s] ? "done" : k === CUR[s] ? "here" : "");
const stageOf = { checkin: "checkin", focus: "focus", felt: "felt", finish: "wu" };

// ---------- shared parts ----------
const timeLine = (s, compact) => {
  const m = AT[s].mins; let start = 0;
  const segs = SEG.map(([k, , len], n) => { const f = Math.max(0, Math.min(1, (m - start) / len)); start += len;
    return `<div class="seg ${k === "wu" ? "wu" : ""} ${n === AT[s].seg ? "here" : ""}" style="flex:${len}"><i style="width:${Math.round(f * 100)}%"></i></div>`; }).join("");
  const names = SEG.map(([k, w, len], n) => `<span class="${n === AT[s].seg ? "here" : n < AT[s].seg ? "ok" : ""}" style="flex:${len}">${compact && n !== AT[s].seg ? "" : esc(w)}</span>`).join("");
  const late = s === "felt" ? "2 min behind" : "On time";
  return `<div class="tl" role="group" aria-label="Time guide: 90 minutes for the session and write-up"><div class="row"><span><b>${m} min in</b>${compact ? ` · ${SEG[AT[s].seg][1]}` : ""} · ${late}</span><span>${90 - m} min left of 90</span></div>
    <div class="bar" aria-hidden="true">${segs}<span class="now" style="left:${(m / 90) * 100}%"></span></div>${compact ? "" : `<div class="names">${names}</div>`}</div>`;
};
const header = (d, dev, extra = "") => `<header class="hd"><button class="iconbtn" aria-label="Back to Get ready">${IC.back}</button>
  <div class="who-b"><b>${P.first} Sample</b><span>${esc(P.focus)}${dev === "laptop" ? ` · ${P.room} · Saved` : " · Saved"}</span></div>${extra}
  <button class="btn worry" data-sheet="worry">${IC.warn}<span>Worried?</span></button>
  <button class="iconbtn" aria-label="More: About ${P.first}, guide, voice commands, skip to write-up" data-sheet="tools">${IC.more}</button></header>`;
const mic = (id, on) => `<button type="button" class="mic${on ? " on" : ""}" data-mic="${id}" aria-pressed="${!!on}">${on ? `<span class="dot"></span><span>Stop · 0:04</span>` : `${IC.mic}<span>Say it</span>`}</button>`;
// The answer box: voice inside it. t = tenant's words (green edge), w = worker's view (blue edge). No separate voice bar.
const ans = (st, id, kind, label, val, ph, note) => `<label class="lbl2" for="${id}">${label}<span class="who ${kind}">${kind === "t" ? `${P.first}'s words` : "Your view"}</span></label>
  <div class="ans ${kind}"><textarea id="${id}" rows="2" placeholder="${esc(ph)}">${esc(val)}</textarea>${st.mic === id ? `<div class="prov">…and I bought bread and milk</div>` : ""}
  <div class="bar"><small>${note}</small>${mic(id, st.mic === id)}</div></div>`;
const faces = (st) => `<div class="faces" role="group" aria-label="How today felt, 1 to 5">${[["😞", "Really bad"], ["🙁", "Not great"], ["😐", "OK"], ["🙂", "Good"], ["😀", "Really good"]].map(([f, w], n) => `<button class="face" data-felt="${n}" aria-pressed="${st.felt === n}"><span aria-hidden="true">${f}</span><span>${n + 1} · ${w}</span></button>`).join("")}</div>`;
const SEEM = ["Settled", "Positive", "Low mood", "Anxious", "Tired", "Unwell", "Angry or upset", "Seemed under the influence"];
const seem = (st) => `<div class="lbl2" id="seem-l">How did ${P.first} seem?<span class="who w">Your view</span></div><div class="chips" role="group" aria-labelledby="seem-l">${SEEM.map((x) => `<button class="chip" data-seem="${x}" aria-pressed="${st.seemed.includes(x)}">${x}</button>`).join("")}</div>`;
const HOW = ["Done together", "Did it alone", "Tried", "Blocked", "Declined", "Not discussed"];
const how = (st) => `<div class="lbl2" id="how-l">How did it go?</div><div class="chips" role="group" aria-labelledby="how-l">${HOW.map((x) => `<button class="chip" data-how="${x}" aria-pressed="${st.how === x}">${x}</button>`).join("")}</div>`;
const TOG = ["Open the Groups near you sheet", "Read what 2 groups do", `Ask which one feels OK to ${P.first}`];
const together = (st) => `<div class="lbl2">Do together <span class="muted" style="font-weight:500">· ${st.tog.filter(Boolean).length} of 3 done</span></div><ul class="todo">${TOG.map((x, k) => `<li><button data-tog="${k}" aria-pressed="${!!st.tog[k]}"><span class="box" aria-hidden="true">${st.tog[k] ? "✓" : ""}</span>${x}</button></li>`).join("")}</ul>`;
const mats = () => `<div class="stack"><button class="matbtn">${IC.sheet}<span>Groups near you<span class="muted">Sheet made on Get ready · fill it in together</span></span></button>
  <button class="matbtn">${IC.play}<span>Watch and try: Going to a group<span class="muted">Optional clip, 3 min, then do it for real</span></span></button>
  <button class="matbtn">${IC.eye}<span>Show ${P.first}<span class="muted">This step in big, plain words</span></span></button></div>`;
const guideMore = (k) => `<details class="more"><summary>Guide for this step: why, tips, if they say no</summary><div class="hint">${k === "checkin" ? "Start with something good: it helps them relax and shows what is working. Write their words exactly." : k === "focus" ? `Let ${P.first} lead. If they say no, ask what would make it easier. Never push.` : "Their view and yours go side by side in the note."}</div></details>`;

// The card for each screen (A and B share it; C re-words it as a conversation).
const CARD = {
  checkin: (st) => `<p class="eyebrow">Check in · 2 of 3</p><h1 class="h1" tabindex="-1">What's gone well since last time?</h1>
    <div class="say"><div class="lbl">Ask ${P.first}</div><p>“What's gone well for you since we last met?”</p></div>
    ${ans(st, "well", "t", `${P.first}'s answer`, st.mic === "well" ? "I went to the shop on my own on Tuesday" : st.filled ? "I went to the shop on my own on Tuesday." : "", `Exactly as ${P.first} says it`, "Goes in the note word for word")}
    ${guideMore("checkin")}`,
  focus: (st) => `<p class="eyebrow">Today's focus · 1 of 2</p><h1 class="h1" tabindex="-1">Look at 2 local groups together</h1>
    <div class="say"><div class="lbl">Say something like</div><p>“Shall we look at two groups near you and pick one to try?”</p></div>
    ${together(st)}<div class="lbl2">Use with ${P.first}</div>${mats()}${how(st)}
    ${ans(st, "rdid", "w", `What ${P.first} did themselves`, "Read both group leaflets out loud and asked about times.", "e.g. Made the call", "Optional · your words")}
    ${guideMore("focus")}`,
  felt: (st) => `<p class="eyebrow">How it felt · 2 of 2 · last one</p><h1 class="h1" tabindex="-1">How did today feel for ${P.first}?</h1>
    <div class="say"><div class="lbl">Ask ${P.first}</div><p>“How did today feel for you?”</p></div>${faces(st)}
    ${ans(st, "feltw", "t", "In their own words", "", "e.g. Better than I thought it would be", "Optional")}${seem(st)}`,
};
const finishCard = (st, dev) => `<div class="fin-ok" aria-hidden="true">✓</div><h1 class="h1" tabindex="-1">Session done. Well done.</h1>
  <div class="muted">10:02 to 11:03 · 61 minutes · In person</div>
  ${st.leftDone ? "" : `<div class="left" role="group" aria-label="1 thing not done"><b>1 thing not done: Choose one to try</b><div class="hint" style="color:inherit">Go back to it, or say why it wasn't done today.</div>
    <label class="lbl2" for="lf">Why not today? <span class="muted">(needed: it's today's focus)</span></label><input id="lf" value="${esc(st.why)}" placeholder="e.g. Alex wants to visit one first">
    <div class="chips" style="margin-top:8px"><button class="chip" data-leftok>Mark not today</button><button class="chip" data-go="focus">Go back to it</button></div></div>`}
  <ul class="sumlist">${TASKS.map(([, t], k) => { const s = st.leftDone || k !== 4 ? (k === 4 ? "not" : "done") : "not"; return `<li class="${s}"><span class="m">${s === "done" ? "✓" : "–"}</span>${esc(t)}<span class="muted" style="margin-left:auto">${s === "done" ? (k === 6 ? "No worries" : "Done") : st.leftDone ? "Not today" : "Not done yet"}</span></li>`; }).join("")}</ul>
  <div><div class="lbl2">Their words</div><blockquote class="tq">“I went to the shop on my own on Tuesday.”</blockquote></div>
  <div class="hint">You have about 29 minutes to write it up and sign inside the 90. After 48 hours only a late entry is allowed.</div>`;

const assistant = (s) => `<aside class="ai-pane" aria-label="Assistant"><div class="ai-hd">${IC.spark}<b>Assistant</b><button class="iconbtn" data-ask aria-label="Close the assistant">${IC.close}</button></div>
  <div class="ai-body"><div class="ctx">Looking at: ${esc(s === "focus" ? "Look at 2 local groups together" : s === "felt" ? "How did today feel?" : s === "finish" ? "Session summary" : "What's gone well")}. It helps you; it never writes ${P.first}'s answers.</div>
  <div class="bub me">${P.first} seems nervous about groups. What can I say?</div>
  <div class="bub ai">Try: “We're only looking today. You don't have to go.” You could offer to walk there together the first time, or ring the group first.<small>From the guide for this step. Check it fits ${P.first}.</small></div>
  <div class="sugg"><button>Say this step more simply</button><button>What if they say no?</button><button>Translate the question</button></div></div>
  <div class="ai-in"><input aria-label="Ask the assistant" placeholder="Ask about this step"><button class="mic">${IC.mic}<span>Say it</span></button></div></aside>`;

const primaryOf = (s, st) => s === "felt" ? ["Finish session", "finish"] : s === "finish" ? ["Write it up now", ""] : s === "checkin" ? ["Save answer · next", "focus"] : ["Save and next", "felt"];
const nextUp = { checkin: "Ask: How has your week been?", focus: "Choose one to try", felt: "Finish and check" };

// ---------- sheets ----------
const SHEETS = {
  didnt: (s) => `<h2>Didn't happen?</h2><div class="hint">Say what happened instead. ${s === "focus" ? "Today's focus needs a reason." : "A reason helps the write-up."}</div>
    <div class="chips" style="margin:12px 0" role="group" aria-label="What happened"><button class="chip" aria-pressed="true">Not today</button><button class="chip">They said no</button></div>
    <div class="ans w"><textarea rows="2" aria-label="Why">Alex wants to visit one first</textarea><div class="bar"><small>One line is enough</small>${mic("why")}</div></div>
    <div style="display:flex;gap:8px;margin-top:12px"><button class="btn ghost" data-close>Cancel</button><button class="btn" style="flex:1" data-close>Save</button></div>`,
  tools: () => `<h2>Tools</h2><div class="hint">Everything here is saved with this step.</div><div class="tools" style="margin-top:12px">
    ${[[IC.quote, "Their words"], [IC.cam, "Photo proof"], [IC.note, "Note"], [IC.sheet, "Material (2)"], [IC.play, "Watch and try"], [IC.person, `About ${P.first}`], [IC.book, "Guide"], [IC.list, "All tasks"], [IC.cmd, "Voice command"]].map(([i, w]) => `<button class="tool">${i}<span>${w}</span></button>`).join("")}</div>
    <button class="btn link" style="margin-top:10px">Skip to write-up</button>`,
  worry: () => `<h2 style="color:var(--red-ink)">Safeguarding concern: ${P.first}</h2><div class="left" style="border-color:var(--red-line);background:var(--red-soft);color:var(--red-ink)">If someone is in danger now, call <b>999</b>. Then tell your manager or on-call: <b>0121 000 0000</b>.</div>
    <label class="lbl2" for="sg">What is the concern? Say what you saw or heard.</label><div class="ans w"><textarea id="sg" rows="3"></textarea><div class="bar"><small>Goes to your manager straight away</small>${mic("sg")}</div></div>
    <div style="display:flex;gap:8px;margin-top:12px"><button class="btn ghost" data-close>Cancel</button><button class="btn" style="flex:1;background:var(--red);color:#fff" data-close>Send to my manager</button></div>`,
  agenda: (s) => `<h2>Today's plan</h2>${agenda(s)}`,
};
const sheet = (st, s) => (st.sheet ? `<div class="sheet-wrap" data-close-bg><div class="sheet" role="dialog" aria-modal="true" aria-label="${st.sheet}"><div class="grab"></div>${SHEETS[st.sheet](s)}</div></div>` : "");

// ---------- B: the agenda ----------
const agenda = (s) => { const m = AT[s].mins;
  const took = { checkin: s === "checkin" ? `${m} min so far` : "took 9 min", focus: s === "focus" ? `${m - 9} of 30 min` : s === "checkin" ? "about 30 min" : "took 31 min", next: ["felt", "finish"].includes(s) ? "took 9 min" : "about 10 min", felt: s === "felt" ? "about 5 min" : s === "finish" ? "took 4 min" : "about 5 min" };
  return `<div class="clock"><div class="ring" style="--p:${Math.round((m / 90) * 100)}" data-m="${m}"></div><div><b>${m} min in</b><br><span>${s === "felt" ? "2 min behind" : "On time"} · ${90 - m} min left of 90 for the visit and write-up</span></div></div>
  ${SEG.slice(0, 4).map(([k, w]) => `<div class="stg${stageOf[s] === k ? " here" : ""}"><div class="sh">${w}<span class="t">${took[k]}</span></div><ul>${TASKS.map(([kk, t], n) => [kk, t, n]).filter(([kk]) => kk === k).map(([, t, n]) => { const x = state(s, n); return `<li class="${x}"><span class="m" aria-hidden="true">${x === "done" ? "✓" : x === "not" ? "–" : ""}</span>${esc(t)}${x === "done" ? '<span class="sr"> (done)</span>' : x === "here" ? '<span class="sr"> (now)</span>' : ""}</li>`; }).join("")}</ul></div>`).join("")}
  <div class="stg${s === "finish" ? " here" : ""}"><div class="sh">Write-up and sign<span class="t">about 35 min</span></div></div>`; };

// ---------- renderers ----------
const R = {
  A(s, dev, st) {
    const [pl, to] = primaryOf(s, st), main = s === "finish" ? finishCard(st, dev) : CARD[s](st);
    const tip = { checkin: "Start with something good. It helps them relax.", focus: `Let ${P.first} lead. You help.`, felt: "Ask, then let them pick. Your view goes beside theirs.", finish: "Check what's left, then write it up while it's fresh." }[s];
    const rail = dev === "laptop" && !st.ask ? `<aside class="rail"><div><h3>Today's plan</h3><ol class="plan">${SEG.map(([k, w, len], n) => `<li class="${n < AT[s].seg ? "ok" : n === AT[s].seg ? "here" : ""}"><span class="n">${n < AT[s].seg ? "✓" : n + 1}</span>${w}<span class="t">${n < AT[s].seg ? "done" : `${len} min`}</span></li>`).join("")}</ol></div>
      <div><h3>Tools for this step</h3><div class="tools">${[[IC.quote, "Their words"], [IC.cam, "Photo"], [IC.note, "Note"], [IC.person, `About ${P.first}`], [IC.list, "All tasks"], [IC.cmd, "Voice command"]].map(([i, w]) => `<button class="tool">${i}<span>${w}</span></button>`).join("")}</div></div></aside>` : "";
    return `${header("A", dev, dev === "laptop" ? `<button class="btn ask" data-ask aria-pressed="${!!st.ask}">${IC.spark}<span>Ask</span></button>` : "")}${timeLine(s, dev === "phone")}
      <div class="body"><div class="scroll"><main class="main">${s !== "finish" ? `<div class="guide-tip">${IC.book}<span><b>Now:</b> ${tip}</span></div>` : ""}<article class="card">${main}</article>
      ${nextUp[s] ? `<div class="next">Next: <b>${esc(nextUp[s])}</b></div>` : ""}</main></div>${rail}${dev === "laptop" && st.ask ? assistant(s) : ""}</div>
      <div class="act"><div class="act-in" style="${dev === "phone" ? "display:contents" : ""}">${dev === "phone" ? `<button class="side" data-sheet="tools">${IC.grid}<span>Tools</span></button><button class="side ai" data-ask>${IC.spark}<span>Ask</span></button>` : ""}
      ${s === "finish" ? `<button class="btn link" data-go="felt">Back to the session</button>` : `<button class="btn link" data-sheet="didnt">Didn't happen?</button>`}
      <button class="btn" ${to ? `data-go="${to}"` : ""}>${pl} ${IC.next}</button></div></div>
      ${dev === "phone" && st.ask ? `<div class="sheet-wrap" data-close-bg><div class="sheet" style="padding:0;height:78%;display:flex">${assistant(s)}</div></div>` : ""}`;
  },
  B(s, dev, st) {
    const [pl, to] = primaryOf(s, st), main = s === "finish" ? finishCard(st, dev) : CARD[s](st);
    const cap = s === "finish" ? "" : `<div class="capture"><span class="lbl">Add to this step:</span><button class="chip">${IC.quote}Their words</button><button class="chip">${IC.cam}Photo</button><button class="chip">${IC.note}Note</button></div>`;
    const stg = SEG[AT[s].seg][1], ofs = { checkin: "2 of 3", focus: "1 of 2", felt: "2 of 2", finish: "" }[s];
    return `${header("B", dev)}
      <div class="body">${dev === "laptop" ? `<nav class="agenda" aria-label="Today's plan">${agenda(s)}</nav>` : ""}
      <div class="work">${dev === "phone" ? `<button class="stagebtn" data-sheet="agenda"><span class="ring" style="--p:${Math.round((AT[s].mins / 90) * 100)};width:44px;height:44px" data-m="${AT[s].mins}"></span><span class="grow">${stg}${ofs ? ` · ${ofs}` : ""}<small>${s === "felt" ? "2 min behind" : "On time"} · ${90 - AT[s].mins} min left of 90 · tap for the plan</small></span>${IC.chev}</button>` : ""}
      <article class="card">${main}${cap}</article></div>${dev === "laptop" && st.ask ? assistant(s) : ""}</div>
      <div class="act"><div class="act-in" style="${dev === "phone" ? "display:contents" : ""}"><button class="${dev === "phone" ? "side ai" : "btn ask"}" data-ask aria-pressed="${!!st.ask}">${IC.spark}<span>Ask</span></button>
      ${s === "finish" ? `<button class="btn link" data-go="felt">Back</button>` : `<button class="btn link" data-sheet="didnt">Didn't happen?</button>`}<button class="btn" ${to ? `data-go="${to}"` : ""}>${pl} ${IC.next}</button></div></div>
      ${dev === "phone" && st.ask ? `<div class="sheet-wrap" data-close-bg><div class="sheet" style="padding:0;height:78%;display:flex">${assistant(s)}</div></div>` : ""}`;
  },
  C(s, dev, st) {
    const [pl, to] = primaryOf(s, st), m = AT[s].mins;
    const ring = `<div class="ring2" style="--p:${Math.round((m / 90) * 100)}" role="img" aria-label="${m} minutes of 90"><i></i><span>${m}′</span></div>`;
    const past = (t, w) => `<div class="past"><span class="tick" aria-hidden="true">✓</span><span><b>${t}</b>${w ? `<q>${w}</q>` : ""}</span></div>`;
    const reply = (kind, label, id, val) => `<div class="reply ${kind}"><div class="rl">${label}</div>
      <button class="bigmic${st.mic === id ? " on" : ""}" data-mic="${id}" aria-pressed="${st.mic === id}">${st.mic === id ? `<span class="dot" style="width:12px;height:12px;border-radius:50%;background:#fff"></span>Listening · tap to stop` : `${IC.mic}Tap and let ${kind === "w" ? "yourself" : P.first} speak`}</button>
      ${st.mic === id ? `<div class="said">I went to the shop on my own <em>…on Tuesday</em></div>` : val ? `<div class="said">${esc(val)}</div>` : ""}<div class="typeit"><button class="btn link">Type instead</button></div></div>`;
    let feed = "";
    if (s === "checkin") feed = `<div class="divider">Check in · about 10 min</div>${past("Last time's steps", "")}
      <div class="q"><p class="eyebrow">Ask ${P.first} · 2 of 3</p><p class="big">“What's gone well for you since we last met?”</p><p class="why">Start with something good. Their words go in the note exactly.</p></div>${reply("t", `${P.first}'s answer`, "well", st.filled ? "I went to the shop on my own on Tuesday." : "")}`;
    if (s === "focus") feed = `${past("What's gone well", "I went to the shop on my own on Tuesday.")}${past("How has your week been?", "Quiet. A bit lonely.")}<div class="divider">Today's focus · about 30 min</div>
      <div class="q"><p class="eyebrow">Do together · 1 of 2</p><p class="big">Look at 2 local groups together</p><p class="why">Say: “Shall we look at two groups near you and pick one to try?”</p><div style="margin-top:12px">${together(st)}</div><div class="lbl2">Use with ${P.first}</div>${mats()}</div>
      <div class="reply w"><div class="rl">How did it go? · your view</div><div class="chips">${HOW.map((x) => `<button class="chip" data-how="${x}" aria-pressed="${st.how === x}">${x}</button>`).join("")}</div></div>`;
    if (s === "felt") feed = `${past("Look at 2 local groups together", "")}${past("Agree what's next: Visit Tuesday Walking Group · Alex · by Tue 22 Dec", "")}${past("Any safeguarding worries? No worries", "")}<div class="divider">How it felt · about 5 min · last one</div>
      <div class="q"><p class="eyebrow">Ask ${P.first}</p><p class="big">“How did today feel for you?”</p></div><div class="reply"><div class="rl">${P.first}'s answer</div>${faces(st)}<div class="typeit"><button class="btn link" data-mic="feltw">${IC.mic} Add their words</button></div></div>
      <div class="reply w"><div class="rl">How did ${P.first} seem? · your view</div><div class="chips">${SEEM.map((x) => `<button class="chip" data-seem="${x}" aria-pressed="${st.seemed.includes(x)}">${x}</button>`).join("")}</div></div>`;
    if (s === "finish") feed = `<div class="card stack">${finishCard(st, dev)}</div>`;
    const side = dev === "laptop" ? `<aside class="side3"><div style="display:flex;gap:12px;align-items:center">${ring.replace('class="ring2"', 'class="ring2" style="width:84px;height:84px;font-size:18px;--p:' + Math.round((m / 90) * 100) + '"')}<div><b style="font-size:20px">${m} min in</b><div class="muted">${s === "felt" ? "2 min behind" : "On time"} · ${90 - m} left of 90</div></div></div>
      ${SEG.map(([k, w, len], n) => `<div class="st${n === AT[s].seg ? " here" : ""}"><i style="background:var(--st${n + 1})"></i>${n < AT[s].seg ? "✓ " : ""}${w}<span class="t">${len} min</span></div>`).join("")}
      <div class="tools" style="grid-template-columns:1fr 1fr">${[[IC.quote, "Their words"], [IC.cam, "Photo"], [IC.note, "Note"], [IC.person, `About ${P.first}`]].map(([i, w]) => `<button class="tool">${i}<span>${w}</span></button>`).join("")}</div></aside>` : "";
    return `${header("C", dev, dev === "phone" ? ring : `<button class="btn ask" data-ask aria-pressed="${!!st.ask}">${IC.spark}<span>Ask</span></button>`)}
      <div class="body">${side}<div class="talk" aria-live="polite">${feed}</div>${dev === "laptop" && st.ask ? assistant(s) : ""}</div>
      <div class="act"><div class="act-in" style="${dev === "phone" ? "display:contents" : "display:flex;gap:10px;width:100%;max-width:700px;margin:0 auto"}">${dev === "phone" ? `<button class="side" data-sheet="tools">${IC.grid}<span>Tools</span></button><button class="side ai" data-ask>${IC.spark}<span>Ask</span></button>` : ""}
      ${s === "finish" ? "" : `<button class="btn link" data-sheet="didnt">Didn't happen?</button>`}<button class="btn" style="${dev === "laptop" ? "margin-left:auto;flex:none;min-width:240px" : ""}" ${to ? `data-go="${to}"` : ""}>${s === "checkin" ? "Next question" : pl} ${IC.next}</button></div></div>
      ${dev === "phone" && st.ask ? `<div class="sheet-wrap" data-close-bg><div class="sheet" style="padding:0;height:78%;display:flex">${assistant(s)}</div></div>` : ""}`;
  },
};

// ---------- frames ----------
function frame(host, d, dev, s0) {
  const st = { s: s0, ask: q.get("ask") === "1", sheet: q.get("sheet") || "", mic: q.get("mic") || "", felt: s0 === "felt" ? 3 : -1, seemed: ["Settled", "Positive"], how: "Done together", tog: [true, true, false], filled: true, why: "", leftDone: false };
  const el = document.createElement("div"); el.className = `dev ${dev} ${d}`; el.id = `f-${d}-${dev}`; el.dataset.theme = theme;
  const draw = () => { el.innerHTML = R[d](st.s, dev, st) + sheet(st, st.s); };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button,[data-close-bg]"); if (!b) return;
    if (b.matches("[data-close-bg]") && e.target !== b) return;
    if (b.dataset.go !== undefined) { st.s = b.dataset.go; st.sheet = ""; st.mic = ""; if (st.s === "felt" && st.felt < 0) st.felt = -1; }
    else if (b.dataset.sheet) st.sheet = b.dataset.sheet;
    else if (b.matches("[data-close],[data-close-bg]")) { st.sheet = ""; if (st.ask && dev === "phone") st.ask = false; }
    else if (b.dataset.ask !== undefined) st.ask = !st.ask;
    else if (b.dataset.mic) st.mic = st.mic === b.dataset.mic ? "" : b.dataset.mic;
    else if (b.dataset.felt) st.felt = st.felt === +b.dataset.felt ? -1 : +b.dataset.felt;
    else if (b.dataset.seem) st.seemed = st.seemed.includes(b.dataset.seem) ? st.seemed.filter((x) => x !== b.dataset.seem) : [...st.seemed, b.dataset.seem];
    else if (b.dataset.how) st.how = b.dataset.how;
    else if (b.dataset.tog) st.tog[+b.dataset.tog] = !st.tog[+b.dataset.tog];
    else if (b.matches("[data-leftok]")) { st.leftDone = true; }
    else return;
    draw(); el.querySelector(".h1")?.focus({ preventScroll: true });
  });
  draw(); host.append(el);
}
let theme = q.get("theme") === "dark" ? "dark" : "light";
const D = q.get("d") || "A", DEV = q.get("dev") || "both", S = q.get("s") || "checkin";
if (q.get("solo")) document.documentElement.classList.add("solo");
const DIRS = { A: ["One clear step", "A single column with one big action at the bottom. The 90-minute guide is one thin bar under the header. A plan and the tools sit in a side rail on laptop; on a phone they fold into Tools."],
  B: ["Plan on the side", "The whole visit as a checklist you can see: stages, tasks and minutes on the left (a tap-to-open plan on a phone). The work area in the middle, with Their words, Photo and Note inside each step."],
  C: ["Talk it through", "The visit reads like a conversation: the question in a big bubble, the answer by voice with one large microphone, finished items stack up above. Voice first, typing second."] };
function render() {
  const top = document.querySelector(".mk-top");
  const btn = (k, v, w) => `<button data-k="${k}" data-v="${v}" aria-pressed="${({ d: D, dev: DEV, s: S, theme })[k] === v}">${w}</button>`;
  top.innerHTML = `<b>Session screen redesign</b>${Object.entries(DIRS).map(([k, [w]]) => btn("d", k, `${k} · ${w}`)).join("")}<span class="sep"></span>
    ${SCREENS.map(([k, w]) => btn("s", k, w)).join("")}<span class="sep"></span>${btn("dev", "both", "Phone + laptop")}${btn("dev", "phone", "Phone")}${btn("dev", "laptop", "Laptop")}<span class="sep"></span>${btn("theme", "light", "Light")}${btn("theme", "dark", "Dark")}`;
  top.onclick = (e) => { const b = e.target.closest("[data-k]"); if (!b) return; q.set(b.dataset.k, b.dataset.v); location.search = q.toString(); };
  document.querySelector("#dir-name").textContent = `Direction ${D}: ${DIRS[D][0]}`;
  document.querySelector("#dir-lede").textContent = DIRS[D][1];
  const row = document.querySelector(".mk-frames .mk-row");
  ["phone", "laptop"].filter((x) => DEV === "both" || DEV === x).forEach((dev) => { const w = document.createElement("div"); w.innerHTML = `<p class="mk-cap">${dev === "phone" ? "Phone (375–430px)" : "Laptop (1280px)"} · tap anything: the big button moves you on</p>`; row.append(w); frame(w, D, dev, S); });
}
render();
