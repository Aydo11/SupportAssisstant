// WRK-02 "Build my CV": a one-page CV from the tenant's skills, jobs, learning and any time out of work, in kind words
// they choose. Only what they type or tap goes on it: nothing is made up. No phone numbers or emails are kept here: the CV
// has blank lines to write those on by hand. Print (or Save as PDF) or download as a text file.
import { esc, list, chips, pairs, art, field, clean, REFUSED, wireFlow } from "./kit.js";
import { noteBox, lc } from "./safety-kit.js";
import { SKILLS, printOut, downloadText, printRow } from "./strengths.js";

// Kind, short ways to say why there was time out of work. The tenant picks one, or writes their own.
export const GAPS = ["Caring for family", "Looking after my health", "Sorting out my housing", "Learning and training", "Volunteering", "Personal reasons"];
const LISTS = { job: ["cv-job-what", "cv-job-where", "cv-job-when", "cv-job-did"], learn: ["cv-learn-what", "cv-learn-when"], gap: ["cv-gap-when", "cv-gap-words"] };

const nameOf = (s, first) => s.name || first || "";
// The CV's parts as [heading, lines], in order. The same words on screen, in print and in the download.
export function cvParts(s, first = "") {
  const about = [s.skills.length ? `I am ${list(s.skills.map(lc))}.` : "", s.about].filter(Boolean).join(" ");
  return [
    ["About me", about ? [about] : []],
    ["Work and volunteering", s.jobs.map((j) => [[j.what, j.where].filter(Boolean).join(", "), j.when && `(${j.when})`, j.did && `– ${j.did}`].filter(Boolean).join(" "))],
    ["Learning and courses", s.learn.map((l) => [l.what, l.when && `(${l.when})`].filter(Boolean).join(" "))],
    ["Time out of work", s.gaps.map((g) => `${g.when ? `${g.when}: ` : ""}${g.words || g.why}`)],
    ["Interests", s.interests ? [s.interests] : []],
  ].filter(([, l]) => l.length);
}
export const cvText = (s, first = "") => [nameOf(s, first) || "Your name", "Phone: ______________   Email: ______________", "",
  ...cvParts(s, first).flatMap(([h, l]) => [h.toUpperCase(), ...l, ""])].join("\n");
const cvHtml = (s, first, h = "h3") => `<h2>${esc(nameOf(s, first) || "Your name")}</h2><p class="muted">Phone: ______________ &nbsp; Email: ______________</p>
  ${cvParts(s, first).map(([t, l]) => `<${h}>${esc(t)}</${h}>${l.map((x) => `<p>${esc(x)}</p>`).join("")}`).join("")}`;

export const cv = {
  id: "cv",
  title: "Build my CV",
  short: "My CV",
  card: { art: art(`<rect x="22" y="10" width="52" height="76" rx="3" fill="var(--card)"/><circle cx="36" cy="26" r="6" fill="var(--c-sky-soft)"/><path d="M48 24h18M48 30h12M32 44h34M32 52h34M32 60h26M32 68h30"/>`),
    line: "Make a simple one-page CV, one part at a time." },
  words: /\bcv\b|resume|job|work|apply|volunteer|employ/i,
  init: () => ({ name: "", skills: [], about: "", jobs: [], learn: [], gaps: [], gapWhy: "", interests: "", checked: false, printed: false }),

  view(s, ctx = {}) {
    const first = ctx.first ?? "", del = (k, i, w) => `<button type="button" class="btn ghost sm" data-k="del-${k}" data-v="${i}" aria-label="Remove ${esc(w)}">Remove</button>`;
    const rows = (k, items, words) => items.length ? `<ul class="fl-list">${items.map((x, i) => `<li>${esc(words(x))} ${del(k, i, words(x))}</li>`).join("")}</ul>` : "";
    return `<div tabindex="-1" class="fl fl-cv">
      <p class="fl-lead">Fill in the parts you want. Only put things that are true: that is what makes a CV strong.</p>
      <div class="fl-appt-grid"><section class="fl-appt-ask" aria-labelledby="cv-fill">
        <h2 id="cv-fill" class="sr">Fill in your CV</h2>
        <section class="fl-next" aria-labelledby="cv-1"><h2 id="cv-1">1. Your name</h2>${field("cv-name", "Name on the CV", nameOf(s, first), 'maxlength="60" autocomplete="name"')}
          <p class="muted fl-small">Write your phone number and email on by hand after you print it. We don't keep those here.</p></section>
        <section class="fl-next" aria-labelledby="cv-2"><h2 id="cv-2">2. About me</h2><p class="muted fl-small">Tap up to 4 skills that sound like you.</p>
          ${chips("skill", pairs(SKILLS), s.skills, "Skills for About me")}${field("cv-about", "A sentence in your words (optional)", s.about, 'maxlength="160" placeholder="e.g. I like being busy and helping people."')}</section>
        <section class="fl-next" aria-labelledby="cv-3"><h2 id="cv-3">3. Work and volunteering</h2><p class="muted fl-small">Paid jobs, helping out for free, or helping a family business all count.</p>
          ${rows("job", s.jobs, (j) => [j.what, j.where, j.when].filter(Boolean).join(", "))}
          <details class="fl-add"${s.jobs.length ? "" : " open"}><summary>Add a job or volunteering</summary>
            ${field("cv-job-what", "What was the job?", "", 'maxlength="60" placeholder="e.g. Kitchen helper"')}<div class="act-grid2">
            ${field("cv-job-where", "Where? (optional)", "", 'maxlength="60"')}${field("cv-job-when", "When? (optional)", "", 'maxlength="30" placeholder="e.g. 2019 to 2021"')}</div>
            ${field("cv-job-did", "What did you do there? (optional)", "", 'maxlength="120" placeholder="e.g. Washed up and got food ready"')}
            <button type="button" class="btn ghost" data-k="add-job" data-v="">Add to the CV</button></details></section>
        <section class="fl-next" aria-labelledby="cv-4"><h2 id="cv-4">4. Learning and courses (optional)</h2>
          ${rows("learn", s.learn, (l) => [l.what, l.when].filter(Boolean).join(", "))}
          <div class="act-grid2">${field("cv-learn-what", "What did you learn?", "", 'maxlength="60" placeholder="e.g. Food hygiene course"')}${field("cv-learn-when", "When? (optional)", "", 'maxlength="30"')}</div>
          <button type="button" class="btn ghost" data-k="add-learn" data-v="">Add to the CV</button></section>
        <section class="fl-next" aria-labelledby="cv-5"><h2 id="cv-5">5. Time out of work (optional)</h2>
          <p class="muted fl-small">You don't have to explain every gap. Short and true is best. You choose the words.</p>
          ${rows("gap", s.gaps, (g) => [g.when, g.words || g.why].filter(Boolean).join(": "))}
          ${chips("gapwhy", pairs(GAPS), s.gapWhy, "Why there was time out of work")}
          <div class="act-grid2">${field("cv-gap-when", "When? (optional)", "", 'maxlength="30" placeholder="e.g. 2021 to 2024"')}${field("cv-gap-words", "Or your own words (optional)", "", 'maxlength="80"')}</div>
          <button type="button" class="btn ghost" data-k="add-gap" data-v="">Add to the CV</button></section>
        <section class="fl-next" aria-labelledby="cv-6"><h2 id="cv-6">6. Interests (optional)</h2>${field("cv-interests", "Things you enjoy", s.interests, 'maxlength="100" placeholder="e.g. Football, cooking, music"')}</section>
      </section>
      <section class="fl-apptcard" aria-labelledby="cv-prev"><h2 id="cv-prev">My CV</h2><div class="fl-cvpage">${cvHtml(s, first)}</div>
        ${chips("checked", [["yes", "Worker: we checked it together and it is all true"]], s.checked ? "yes" : "", "Checked together")}
        <div class="row fl-row"><button type="button" class="btn" data-k="print" data-v="">Print or save as PDF</button><button type="button" class="btn ghost" data-k="download" data-v="">Download as text</button></div>${printRow}</section></div>
      ${noteBox(cv.lines(s))}
    </div>`;
  },
  on(k, v, s, ctx = {}, el, root) {
    const one = (id, max) => clean(root?.querySelector(`#${id}`)?.value, max);
    const saveText = (key, max) => { const t = clean(v, max); if (t === null) { el.value = ""; return REFUSED; } return (s[key] = t), (s.checked = false), true; };
    if (k === "cv-name") return saveText("name", 60);
    if (k === "cv-about") return saveText("about", 160);
    if (k === "cv-interests") return saveText("interests", 100);
    if (k === "skill" && SKILLS.includes(v)) { if (!s.skills.includes(v) && s.skills.length >= 4) return "4 at most. Take one off first."; s.skills = s.skills.includes(v) ? s.skills.filter((x) => x !== v) : [...s.skills, v]; return (s.checked = false), true; }
    if (k === "gapwhy" && GAPS.includes(v)) return (s.gapWhy = s.gapWhy === v ? "" : v), true;
    if (k.startsWith("add-") && LISTS[k.slice(4)]) {
      const what = k.slice(4), vals = LISTS[what].map((id) => one(id, id.endsWith("did") ? 120 : id.endsWith("words") ? 80 : 60));
      if (vals.includes(null)) return REFUSED;
      if (what === "job") { if (!vals[0]) return "Write what the job was first."; s.jobs.push({ what: vals[0], where: vals[1], when: vals[2], did: vals[3] }); }
      if (what === "learn") { if (!vals[0]) return "Write what you learned first."; s.learn.push({ what: vals[0], when: vals[1] }); }
      if (what === "gap") { if (!s.gapWhy && !vals[1]) return "Tap a reason or write your own words first."; s.gaps.push({ when: vals[0], why: s.gapWhy, words: vals[1] }); s.gapWhy = ""; }
      for (const id of LISTS[what]) { const f = root?.querySelector(`#${id}`); if (f) f.value = ""; }
      return (s.checked = false), "Added to the CV.";
    }
    if (k.startsWith("del-")) { const a = { job: s.jobs, learn: s.learn, gap: s.gaps }[k.slice(4)]; if (!a?.[v]) return; a.splice(Number(v), 1); return (s.checked = false), "Removed."; }
    if (k === "checked") return (s.checked = !s.checked), true;
    if (k === "print") { printOut(`CV: ${nameOf(s, ctx.first) || "my CV"}`, `<div class="fl-cvpage">${cvHtml(s, ctx.first, "h2")}</div>`); return (s.printed = true), "Printing. Choose Save as PDF to keep it on your phone."; }
    if (k === "download") { downloadText(`CV ${nameOf(s, ctx.first) || "mine"}.txt`.replace(/[\\/:*?"<>|]/g, ""), cvText(s, ctx.first)); return (s.printed = true), "Downloaded. Look in your Downloads."; }
  },
  wire(root, s, ctx) { wireFlow(root, cv, s, ctx); },
  // The note says what is on the CV, not the CV itself: the reasons for time out of work stay on the tenant's copy only.
  lines(s) {
    const out = [], ref = "cv", parts = cvParts(s).map(([h]) => lc(h));
    if (parts.length) out.push({ text: `Worked on a one-page CV. Parts filled in: ${list(parts)}.`, who: "both", ref });
    if (s.skills.length) out.push({ text: `Skills on the CV: ${list(s.skills.map(lc))}.`, who: "tenant", ref });
    if (s.jobs.length) out.push({ text: `Work and volunteering on the CV: ${list(s.jobs.map((j) => `${j.what}${j.when ? ` (${j.when})` : ""}`))}.`, who: "tenant", ref: `${ref}:jobs` });
    if (s.learn.length) out.push({ text: `Learning on the CV: ${list(s.learn.map((l) => l.what))}.`, who: "tenant", ref });
    if (s.gaps.length) out.push({ text: "Time out of work: explained on the CV in words they chose (kept on their copy only).", who: "tenant", ref });
    if (s.checked) out.push({ text: "Worker checked the CV with them: everything on it is true.", who: "worker", ref });
    if (s.printed) out.push({ text: "Chose to print, save or download the CV.", who: "tenant", ref });
    return out;
  },
  nextUp(s) {
    if (!s.skills.length && !s.about) return "Fill in About me.";
    if (!s.jobs.length && !s.learn.length) return "Add a job, volunteering or a course.";
    if (!s.checked) return "Worker: check the CV together.";
    return s.printed ? "Agree where to send the CV." : "Print or save the CV.";
  },
};
