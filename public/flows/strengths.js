// WRK-01 "What am I good at?": the tenant taps things they have already done, sees the skills those show, and keeps only
// the skills they agree with, with examples in their own words. No score, no test. Also holds the print and download
// helpers the other tools in this batch share (cv, work-pay, meal-week, get-there).
import { esc, list, chips, art, field, clean, REFUSED, wireFlow } from "./kit.js";
import { noteBox, lc } from "./safety-kit.js";

// ---------- Shared: print or save a card ----------
// The same print-to-PDF as actions.js printDoc and the same #export-print styles. Not imported from there: that file
// pulls in the whole resident page.
export function printOut(title, html) {
  if (typeof document === "undefined") return;
  const el = document.getElementById("export-print") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "export-print" }));
  el.innerHTML = html;
  const old = document.title;
  document.title = title;
  document.body.classList.add("export-print");
  addEventListener("afterprint", () => { document.title = old; document.body.classList.remove("export-print"); el.innerHTML = ""; }, { once: true });
  setTimeout(print, 100);
}
// A plain text file the tenant can keep, edit or email from their own phone. Made on the device: nothing is sent anywhere.
export function downloadText(name, text) {
  if (typeof document === "undefined") return;
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" })), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export const printRow = '<p class="muted fl-small">Print it, or choose "Save as PDF" on the printer screen to keep it on your phone.</p>';

// ---------- What am I good at? ----------
// [id, what they did, skills it can show]
export const DONE = [
  ["cared", "Looked after someone", ["Caring", "Patient", "Reliable"]],
  ["fixed", "Fixed or built things", ["Practical", "Good with my hands", "Solving problems"]],
  ["cooked", "Cooked for other people", ["Organised", "Good with food", "Working to time"]],
  ["stretch", "Made a small amount of money last", ["Planning", "Careful with money", "Organised"]],
  ["friend", "Helped a friend through a hard time", ["Good listener", "Kind", "Patient"]],
  ["team", "Played in a team or a group", ["Teamwork", "Reliable", "Keeping going"]],
  ["learned", "Taught myself something new", ["Quick learner", "Curious", "Keeping going"]],
  ["home", "Kept a home clean and tidy", ["Organised", "Careful", "Reliable"]],
  ["pet", "Looked after a pet", ["Caring", "Reliable", "Responsible"]],
  ["hard", "Got through a hard time", ["Keeping going", "Strong", "Coping with change"]],
  ["spoke", "Spoke up for myself or someone else", ["Confident", "Good at talking", "Fair"]],
  ["forms", "Sorted out forms or letters", ["Careful", "Solving problems", "Good with paperwork"]],
  ["langs", "Speak more than one language", ["Languages", "Good at talking"]],
  ["tech", "Used a phone or computer to sort something out", ["Good with phones and computers", "Solving problems"]],
  ["helped", "Helped out for free (volunteering)", ["Reliable", "Teamwork", "Kind"]],
];
export const SKILLS = [...new Set(DONE.flatMap(([, , k]) => k))];
const doneName = (id) => DONE.find(([d]) => d === id)?.[1] ?? "";
const mySkills = (s) => [...s.skills, ...s.own];

export const strengths = {
  id: "strengths",
  title: "What am I good at?",
  short: "What I'm good at",
  card: { art: art(`<rect x="12" y="40" width="72" height="38" rx="4" fill="var(--c-sky-soft)"/><path d="M36 40v-8a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v8M12 56h72"/><path d="M30 18l6 6M66 18l-6 6M48 12v8" stroke="var(--c-teal)"/>`),
    line: "Find your skills from things you've already done." },
  words: /skill|strength|good at|confidence|work|job|volunteer|cv\b/i,
  init: () => ({ done: [], skills: [], own: [], eg: {}, noticed: "", agree: "", printed: false }),

  view(s, ctx = {}) {
    const me = ctx.me || "your worker", has = mySkills(s);
    return `<div tabindex="-1" class="fl fl-strengths">
      <p class="fl-lead">Tap the things you have done. Any time in your life counts. Then keep the skills that sound like you.</p>
      <ul class="fl-tiles">${DONE.map(([id, w, k]) => { const on = s.done.includes(id);
        return `<li class="fl-tile${on ? " is-have" : ""}"><h3>${esc(w)}</h3>${chips("done", [[id, on ? "Yes, I've done this ✓" : "I've done this"]], on ? id : "", w)}
          ${on ? `<p class="muted fl-small">This can show you are:</p>${chips("skill", k.map((x) => [x, x]), s.skills, `Skills from: ${w}`)}
            ${field(`st-eg-${id}`, "An example, in your words (optional)", s.eg[id] ?? "", 'maxlength="120"')}` : ""}</li>`; }).join("")}</ul>
      <details class="fl-add"><summary>Add a skill in your words</summary>
        ${field("st-own", "A skill you have", "", 'maxlength="40" data-enter="addown" placeholder="e.g. Good with children"')}<button type="button" class="btn ghost" data-k="addown" data-v="">Add the skill</button></details>
      <section class="fl-next" aria-labelledby="st-w"><h2 id="st-w">Something ${esc(me)} has noticed</h2>
        ${field("st-noticed", `${me === "your worker" ? "Your worker" : me} writes a strength they have seen (optional)`, s.noticed, 'maxlength="120"')}
        ${s.noticed ? `<div class="label">Does that sound like you?</div>${chips("agree", [["yes", "Yes, that's me"], ["no", "Not really"]], s.agree, "Does that sound like you?")}` : ""}</section>
      ${has.length ? `<section class="fl-apptcard" aria-labelledby="st-card"><h2 id="st-card">My skills card</h2>
        <ul class="fl-list">${has.map((x) => `<li>${esc(x)}${s.own.includes(x) ? ` <button type="button" class="btn ghost sm" data-k="delown" data-v="${esc(x)}" aria-label="Remove ${esc(x)}">Remove</button>` : ""}</li>`).join("")}</ul>
        ${Object.keys(s.eg).filter((id) => s.eg[id] && s.done.includes(id)).map((id) => `<p><b>${esc(doneName(id))}:</b> "${esc(s.eg[id])}"</p>`).join("")}
        <div class="row fl-row"><button type="button" class="btn ghost" data-k="print" data-v="">Print or save my skills card</button></div>${printRow}</section>` : ""}
      ${noteBox(strengths.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx = {}, el, root) {
    if (k === "done" && DONE.some(([d]) => d === v)) {
      if (!s.done.includes(v)) return s.done.push(v), true;
      s.done = s.done.filter((d) => d !== v); delete s.eg[v];
      const still = new Set(DONE.filter(([d]) => s.done.includes(d)).flatMap(([, , x]) => x));
      return (s.skills = s.skills.filter((x) => still.has(x))), true;
    }
    if (k === "skill" && SKILLS.includes(v)) return (s.skills = s.skills.includes(v) ? s.skills.filter((x) => x !== v) : [...s.skills, v]), true;
    if (k.startsWith("st-eg-") && s.done.includes(k.slice(6))) { const t = clean(v, 120); if (t === null) { el.value = ""; return REFUSED; } return (s.eg[k.slice(6)] = t), true; }
    if (k === "addown") {
      const t = clean(root?.querySelector("#st-own")?.value, 40);
      if (t === null) return REFUSED;
      if (!t) return "Type the skill first.";
      if (!mySkills(s).some((x) => x.toLowerCase() === t.toLowerCase())) s.own.push(t);
      return `Added: ${t}.`;
    }
    if (k === "delown") return (s.own = s.own.filter((x) => x !== v)), "Removed.";
    if (k === "st-noticed") { const t = clean(v, 120); if (t === null) { el.value = ""; return REFUSED; } s.noticed = t; if (!t) s.agree = ""; return true; }
    if (k === "agree") return (s.agree = s.agree === v ? "" : v), true;
    if (k === "print") {
      const has = mySkills(s);
      printOut("My skills", `<h1>My skills</h1><ul>${has.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${s.done.filter((id) => s.eg[id]).map((id) => `<p><b>${esc(doneName(id))}:</b> "${esc(s.eg[id])}"</p>`).join("")}`);
      return (s.printed = true), "Printing. Choose Save as PDF to keep it on your phone.";
    }
  },
  wire(root, s, ctx) { wireFlow(root, strengths, s, ctx); },
  lines(s) {
    const out = [], ref = "strengths";
    if (s.done.length) out.push({ text: `Things they have done: ${list(s.done.map((id) => lc(doneName(id))))}.`, who: "tenant", ref });
    for (const id of s.done.filter((d) => s.eg[d])) out.push({ text: `Example of "${lc(doneName(id))}", in their words: "${s.eg[id]}"`, who: "tenant", ref: `${ref}:${id}` });
    if (mySkills(s).length) out.push({ text: `Skills they recognised in themselves: ${list(mySkills(s).map(lc))}.`, who: "tenant", ref });
    if (s.noticed) out.push({ text: `Worker noticed: "${s.noticed}"${s.agree === "yes" ? " They agreed." : s.agree === "no" ? " They said not really." : ""}`, who: "worker", ref });
    if (s.printed) out.push({ text: "Chose to print or save their skills card.", who: "tenant", ref });
    return out;
  },
  nextUp(s) {
    if (!s.done.length) return "Tap something they have done.";
    if (!mySkills(s).length) return "Pick the skills that sound like them.";
    return s.printed ? "Use the skills card for a CV or a job form." : "Print or save the skills card if they want it.";
  },
};
