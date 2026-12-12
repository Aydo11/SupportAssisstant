// Help and guides (#/help): a short demo video, a step-by-step walkthrough of the guided method
// (Get ready → Session → Check and sign, plus the guided risk assessment) and quick how-tos.
// The video and pictures are from the demo (fictional residents), made by scripts/record-guide.cjs.
import { esc } from "/aiui.js";

// One step of the walkthrough: a picture from the demo, what to do, and where to try it.
export const WALKTHROUGH = [
  { img: "today", title: "Start on Today", text: "Today lists notes still to sign, anything urgent, and a card for each resident you need to see. On the card of the person you are seeing, press Get ready. If they have no plan yet, press Build plan first.", try: "#/today" },
  { img: "get-ready", title: "Get ready", text: "Before you go in, read what happened last time and what you both agreed. Mark each agreed step Done, Partly or Not done. The questions to ask today are listed for you. Then press Start session." },
  { img: "did", title: "What you did together", text: "The session asks one short question at a time. Tap a chip to start a sentence, then add the details in your own words: calls, forms, reference numbers. Aim for at least 50 of your own words. You can talk instead of typing with the microphone on your keyboard." },
  { img: "say", title: "What they said", text: "Write the resident's answers to each question in quotes, in their own words. Pathway keeps their words exactly as you typed them." },
  { img: "safe", title: "How they seemed, and safeguarding", text: "Say how they presented and how their room was. Then answer the safeguarding question. If you are worried about them or anyone else, choose Yes and say why." },
  { img: "next", title: "Proof and the next step", text: "Take a photo of a letter, screenshot or form. If there is none, press No proof today and the session counts as talk only. Then tap a suggested next step: who does it and by when are filled in, and you can change them." },
  { img: "nearly", title: "Nearly done", text: "The list at the top shows anything still missing, such as the length, where it took place, the risk you worked on and the support plan goal. Fill each in, then press Elaborate into full note." },
  { img: "full-note", title: "Your full note", text: "Pathway writes the full note from your answers and the file, using only facts you gave. If it is short of facts it asks you questions instead of padding. Read it, then press Use this, or Keep mine." },
  { img: "check", title: "Check the note", text: "You get a score out of 20 and a list of what would make the note stronger, most important first. Add what you can, or press Fix with AI: it only rewrites what you typed and you check each change." },
  { img: "sign", title: "Sign it", text: "Read the summary to the resident and ask them to sign with a finger or the mouse, or say why they did not. Tick that the note is accurate, then press Approve and sign." },
  { img: "saved", title: "Saved", text: "The note is saved and the next session's questions are built from it, for whoever sees the resident next. Copy the summary, or each field for your CRM, with one button." },
  { img: "guided", title: "Guided risk assessment", text: "No signed forms yet, or a review is due? Open the resident, go to Files, open Signed forms and press Start a guided risk assessment. For someone new, use Add resident.", try: "#/add" },
  { img: "guided-area", title: "Screening, then deeper questions", text: "Go through each area with the resident: an answer for each question and a rating from 1 (no risk) to 10 (very high), with their own words where there is a concern. Deeper questions follow, then Pathway drafts the risk assessment, needs and support plan for you to check, change and sign." },
];

// Short how-tos for the jobs that sit outside a full session.
export const QUICK = [
  ["Record a quick contact", "On Today, press Record contact on the resident's card. Use it for a call, a text or a short chat that is not a full session."],
  ["A welfare call, missed visit or late entry", "Use Quick tools on Today: Welfare call, Record a missed visit, or Write a late entry. A note more than 48 hours old can only be added as a late entry, with the reason."],
  ["Add proof after the session", "Quick tools, Add proof, then take a photo or upload the file. Proofs are stamped with the time and never overwritten."],
  ["Raise a safeguarding concern", "Quick tools, Raise a safeguarding concern. Do this as soon as you can, and follow your organisation's safeguarding policy as well."],
  ["Ask the assistant", "The assistant on Today answers questions about anyone you can see, such as who has not been seen this week, and links to the record. It never signs or changes anything by itself."],
  ["Find anyone fast", "Press the search button, or Ctrl+K (Cmd+K on a Mac), and type a name, room or property."],
  ["Notes still to sign", "Still to do today on the Today page lists every note waiting to be signed. Finish them before you go home."],
  ["Dark mode and your password", "Open Settings (the sliders icon in the menu) to change your password, add your photo, or switch to dark mode."],
];

export function helpPage(app, { canWrite }) {
  let at = 0;
  app.innerHTML = `<div><h1>Help and guides</h1><div class="muted">How to use Pathway, from your first session to a signed note. The video and pictures use made-up residents.</div></div>
  <section class="card help-video"><div class="row between wrap"><h2>Watch: one session, start to signed note</h2><span class="muted">2 minutes, no sound</span></div>
    <video controls preload="metadata" playsinline poster="/guide/demo-poster.jpg" aria-describedby="hv-what"><source src="/guide/demo.mp4" type="video/mp4"></video>
    <div class="muted" id="hv-what">Today, Get ready, the session questions, the full note, Check and sign, then the guided risk assessment. The captions say what is happening at each step.</div></section>
  <section class="card help-walk" aria-labelledby="hw-h"><div class="row between wrap"><h2 id="hw-h">Walkthrough: the guided method</h2><span class="muted" id="hw-n" aria-live="polite"></span></div>
    <div class="hw-steps" role="tablist" aria-label="Steps">${WALKTHROUGH.map((s, i) => `<button type="button" role="tab" class="hw-dot" data-i="${i}" aria-label="Step ${i + 1}: ${esc(s.title)}"></button>`).join("")}</div>
    <div class="hw-body" role="tabpanel"></div>
    <div class="row between"><button type="button" class="btn ghost" id="hw-back">Back</button><button type="button" class="btn" id="hw-next">Next</button></div></section>
  <section class="card"><h2>Quick guides</h2><div class="help-quick">${QUICK.map(([q, a]) => `<details class="fold"><summary>${esc(q)}</summary><div>${esc(a)}</div></details>`).join("")}</div></section>
  <section class="card"><h2>Still stuck?</h2><div class="muted">Ask your manager or admin. Every AI-written note is checked and signed by you, so if something looks wrong, change it before you sign.</div></section>`;
  const body = app.querySelector(".hw-body"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const draw = (i, dir = 0) => {
    at = Math.max(0, Math.min(WALKTHROUGH.length - 1, i));
    const s = WALKTHROUGH[at], last = at === WALKTHROUGH.length - 1;
    body.innerHTML = `<figure class="hw-shot"><img src="/guide/${s.img}.webp" alt="${esc(s.title)}: the screen in the demo" width="968" height="800" ${at ? 'loading="lazy"' : ""}></figure>
      <div class="hw-text"><span class="pill soft">Step ${at + 1}</span><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>${s.try && canWrite ? `<a class="btn ghost sm" href="${s.try}">Try it now</a>` : ""}</div>`;
    app.querySelector("#hw-n").textContent = `Step ${at + 1} of ${WALKTHROUGH.length}`;
    app.querySelectorAll(".hw-dot").forEach((d, k) => { d.setAttribute("aria-selected", String(k === at)); d.classList.toggle("done", k < at); });
    app.querySelector("#hw-back").disabled = !at;
    app.querySelector("#hw-next").textContent = last ? "Start again" : "Next";
    if (dir && !calm) body.animate([{ opacity: 0, transform: `translateX(${dir * 24}px)` }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" });
    if (WALKTHROUGH[at + 1]) new Image().src = `/guide/${WALKTHROUGH[at + 1].img}.webp`; // the next picture is ready before Next
  };
  app.querySelector("#hw-back").onclick = () => draw(at - 1, -1);
  app.querySelector("#hw-next").onclick = () => draw(at === WALKTHROUGH.length - 1 ? 0 : at + 1, 1);
  app.querySelectorAll(".hw-dot").forEach((d) => (d.onclick = () => draw(+d.dataset.i, +d.dataset.i > at ? 1 : -1)));
  app.querySelector(".help-walk").addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") draw(at + 1, 1); else if (e.key === "ArrowLeft") draw(at - 1, -1);
  });
  draw(0);
}
