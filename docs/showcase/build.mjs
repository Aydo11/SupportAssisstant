// Builds docs/showcase/pathway-warning-signs.pdf: annotates the raw screenshots in shots/raw (numbered boxes drawn
// over each one), writes the pages as HTML and prints them to PDF with headless Edge (or Chrome) over CDP.
// Run: node docs/showcase/build.mjs        Set CHECK_DIR to also save one PNG per page, to look at before sharing.
// The raw shots and their .json boxes came from a test copy of the app with fictional residents only (see README.md).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";

const DIR = fileURLToPath(new URL(".", import.meta.url));
const RAW = join(DIR, "shots", "raw"), SHOTS = join(DIR, "shots"), TMP = join(tmpdir(), "pathway-showcase");
mkdirSync(TMP, { recursive: true });
const BROWSERS = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
const BROWSER = BROWSERS.find(existsSync);
if (!BROWSER) throw new Error("Needs Microsoft Edge or Google Chrome installed.");
const PORT = 9335;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- A tiny CDP client (Node's built-in WebSocket, no dependencies) ----------
const browser = spawn(BROWSER, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(TMP, "profile")}`, "--hide-scrollbars", "--allow-file-access-from-files", "about:blank"], { stdio: "ignore" });
let page;
for (let i = 0; i < 50 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page"); } catch { await sleep(200); } }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let seq = 0;
const waiting = new Map();
ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m); waiting.delete(m.id); });
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; waiting.set(id, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result))); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;
const open = async (file) => { await send("Page.navigate", { url: pathToFileURL(file).href }); await sleep(300); await evaluate("Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode().catch(() => 0))])"); await sleep(200); };

// ---------- 1. Annotate the screenshots ----------
// crop: [x, y, w, h] of the raw shot (CSS pixels). marks: [boxIndex from the .json, number] or [x, y, w, h, number].
const ANNOTATE = {
  "01-visit-safe": { crop: [0, 0, 1366, 900], marks: [[207, 400, 598, 96, 1], [207, 512, 600, 190, 2], [207, 717, 598, 52, 3], [1032, 712, 299, 96, 4]] },
  "02-writeup": { crop: [330, 120, 700, 1420], marks: [[1, 1], [3, 2]] },
  "03-serious": { crop: [330, 245, 700, 470], marks: [[1, 1], [2, 2], [3, 3]] },
  "03b-concern": { crop: [396, 172, 560, 556], marks: [[0, 4], [1, 5]] },
  "04-check": { crop: [300, 95, 750, 470], marks: [[0, 1], [339, 345, 674, 62, 2]] },
  "04b-questions": { crop: [320, 80, 712, 980], marks: [[340, 403, 470, 28, 3], [2, 4], [3, 5]] },
  "05a-fix-words": { crop: [340, 85, 670, 330], marks: [[372, 161, 610, 45, 1]] },
  "05b-fix-safe": { crop: [340, 68, 670, 600], marks: [[0, 2], [1, 3]] },
  "06-manager": { crop: [70, 80, 1210, 470], marks: [[0, 1], [1, 2]] },
  "06b-oversight": { crop: [90, 75, 1170, 400], marks: [[2, 3], [0, 4]] },
  "07-audit": { crop: [95, 412, 640, 220], marks: [[0, 1]] },
  "08-phone": { crop: [0, 0, 390, 844], marks: [[0, 1], [1, 2]], scale: 2 },
};
const PAD = 6, ORANGE = "#e8590c";
for (const [name, a] of Object.entries(ANNOTATE)) {
  const meta = existsSync(join(RAW, `${name}.json`)) ? JSON.parse(readFileSync(join(RAW, `${name}.json`), "utf8")) : { w: 1366, h: 900, rects: [] };
  const [cx, cy, cw, ch] = a.crop, scale = a.scale ?? 1;
  const boxes = a.marks.map((m) => { const r = m.length === 2 ? meta.rects[m[0]] : { x: m[0], y: m[1], w: m[2], h: m[3] }; return { x: r.x - cx - PAD, y: r.y - cy - PAD, w: r.w + 2 * PAD, h: r.h + 2 * PAD, n: m.at(-1) }; });
  const svg = boxes.map((b) => { const bx = Math.min(Math.max(b.x, 18), cw - 18), by = Math.min(Math.max(b.y + Math.min(b.h / 2, 24), 18), ch - 18); // left edge, near the top: stacked boxes don't share a badge spot
    return `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="12" fill="none" stroke="#fff" stroke-width="4"/><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="12" fill="rgba(232,89,12,.06)" stroke="${ORANGE}" stroke-width="4"/>
      <circle cx="${bx}" cy="${by}" r="17" fill="${ORANGE}" stroke="#fff" stroke-width="3"/><text x="${bx}" y="${by + 7}" text-anchor="middle" font-family="Segoe UI,Arial" font-weight="700" font-size="20" fill="#fff">${b.n}</text>`; }).join("");
  const html = `<!doctype html><html><body style="margin:0;width:${cw}px;height:${ch}px;overflow:hidden;position:relative">
    <img src="${pathToFileURL(join(RAW, `${name}.png`)).href}" style="position:absolute;left:${-cx}px;top:${-cy}px;width:${meta.w}px">
    <svg width="${cw}" height="${ch}" style="position:absolute;inset:0" xmlns="http://www.w3.org/2000/svg">${svg}</svg></body></html>`;
  writeFileSync(join(TMP, "shot.html"), html);
  await send("Emulation.setDeviceMetricsOverride", { width: cw, height: ch, deviceScaleFactor: scale, mobile: false });
  await open(join(TMP, "shot.html"));
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, "base64"));
}

// ---------- 2. The pages ----------
const img = (name, style = "") => `<img class="shot" src="${pathToFileURL(join(SHOTS, `${name}.png`)).href}" style="${style}" alt="">`;
const n = (k) => `<span class="num">${k}</span>`;
const legend = (items) => `<ol class="legend">${items.map(([k, t]) => `<li>${n(k)}<span>${t}</span></li>`).join("")}</ol>`;
const LOGO = readFileSync(join(DIR, "..", "..", "public", "icon.svg"), "utf8").replace("<svg ", '<svg class="logo" ');
const TOTAL = 12;
let pageNo = 0;
const pageOf = (body, { kicker = "", cls = "" } = {}) => { pageNo++; return `<section class="page ${cls}">
  <div class="top">${LOGO}<span>Pathway · How warning signs are spotted</span>${kicker ? `<span class="kick">${kicker}</span>` : ""}</div>
  ${body}
  <div class="foot"><b>Fictional example.</b> Dee Sample, Kit Demo, Jo Bloggs and Sam Patel are made-up people. No real person's data is used. <span>${pageNo} / ${TOTAL}</span></div></section>`; };
const step = (k, when, title, lead, figs, extra = "") => pageOf(`<h1>${title}</h1><p class="lead">${lead}</p>${figs}${extra}`, { kicker: `Step ${k} of 7 · ${when}` });

const pages = [
  pageOf(`<div class="cover">
    <div class="cover-text"><div class="eyebrow">Pathway · Valor Housing · December 2026</div>
      <h1 class="big">How Pathway spots warning signs</h1>
      <p class="sub">One made-up visit, followed from the session to the audit, with the real screens.</p>
      <ul class="ticks"><li><b>While writing up:</b> an instant word check asks "Worth asking?" questions. No AI needed.</li>
        <li><b>Before signing:</b> the AI reads the whole note and puts the signs together.</li>
        <li><b>After signing:</b> the manager's list and the audit show what was left hanging.</li></ul>
      <p class="note">Pathway never scores risk and never decides what is safeguarding. It asks the questions. The worker decides and follows Valor's safeguarding procedure.</p></div>
    <div class="cover-phone">${img("08-phone")}<div class="cap">On a phone: a serious word in a write-up turns the box red, with the safeguarding steps.</div></div></div>`, { cls: "cover-page" }),

  pageOf(`<h1>Three checks in one picture</h1><p class="lead">Safeguarding reviews keep finding the same thing: the signs were written down, but nobody named them. Pathway looks at the record three times. Each check only asks. The worker decides.</p>
    <div class="flow">
      <div class="fbox visit"><div class="ftag">During the visit</div><b>One calm question</b><p>"Any safeguarding worries today?" No flags on the shared screen, so the tenant sees a calm screen.</p></div>
      <div class="arrow">→</div>
      <div class="fbox c1"><div class="ftag">Check 1 · while writing</div><b>Word check</b><p>Instant, plain code, works with no signal. Serious words show a red alert. Everyday words ask one "Worth asking" question.</p></div>
      <div class="arrow">→</div>
      <div class="fbox c2"><div class="ftag">Check 2 · before signing</div><b>AI check</b><p>Reads the whole note with recent notes and risks, using the practice guide. A RED note can't be signed.</p></div>
      <div class="arrow">→</div>
      <div class="fbox c3"><div class="ftag">Check 3 · after signing</div><b>Manager and audit</b><p>Concerns go to the top of the manager's list. The audit checks every disclosure was followed up.</p></div>
    </div>
    <div class="band">The worker decides. Pathway shows what to look at and asks questions. It never scores risk, judges mental capacity or decides what counts as safeguarding.</div>
    <h2>Meet the example</h2>
    <div class="meet"><div class="person"><div class="av">DS</div><div><b>Dee Sample</b> <span class="pill">made up</span><br>34 · Room 4, 4 Harbour Row<br>Drinks more than they want to and wants to cut down. First language Polish.<br>Key worker <b>Jo Bloggs</b> · manager <b>Sam Patel</b> (also made up)</div></div>
      <div><p>At Dee's visit, Jo writes down seven everyday warning signs, but answers "No worries" to the safeguarding question. This happens a lot. Follow what Pathway does with them.</p>
      <div class="chips"><span>a new "friend" staying over</span><span>£40 "lent" from a back payment</span><span>a missed visit last week</span><span>a second A&amp;E visit this month</span><span>"refused" help, no reason</span><span>"lifestyle choice"</span><span>out-of-date food</span></div></div></div>`, { kicker: "The big picture" }),

  step(1, "during the visit", "During the visit: one calm question",
    "The session screen is shared with Dee, so Pathway shows no warning flags on it. Near the end, Jo is asked one question. Jo taps <b>No worries</b>. The signs are in Jo's answers, but nobody has named them yet.",
    `<figure>${img("01-visit-safe")}</figure>${legend([[1, "The question Jo asks themself: did anything today worry you about Dee's safety, or anyone else's?"], [2, "A short list of when to raise a concern, one tap away."], [3, "One tap raises a concern. It goes straight to the manager."], [4, "What was done is captured with the time. No flags appear on the shared screen."]])}`),

  step(2, "while writing up", "Writing up: \"Worth asking\" questions",
    "Jo writes the visit up in their own words. Under each box, Pathway checks the words straight away, with no AI and no signal needed. Everyday phrases that Safeguarding Adults Reviews found were missed each get <b>one question</b>, never a score.",
    `<div class="two"><figure>${img("02-writeup", "max-height:178mm")}</figure><div>${legend([[1, "\"New friend\", \"stays over\", \"lent\", \"back payment\": who is staying, do they want them there, and where did the money go? Could this be cuckooing or financial abuse?"], [2, "\"Out-of-date food\", \"no food in\": could this be self-neglect? Compare with last time."]])}
      <div class="aside"><b>Also asked in other boxes in this write-up:</b><ul><li>"A&amp;E": has this happened before?</li><li>"missed the visit": when were they last seen? Unwilling or unable?</li><li>"refused": why, in their words?</li><li>"lifestyle choice": it is a need, not a choice.</li></ul></div></div></div>`),

  step(3, "a serious word", "A serious word: a red safeguarding alert",
    "This is a second, separate made-up note, about <b>Kit Demo</b>. Words like \"hit him\" or \"cuckooing\" turn the box red with the safeguarding steps. The red alert tells the worker what to do now. The manager is told when the worker taps <b>Worried?</b> and sends the concern.",
    `<figure>${img("03-serious", "max-width:150mm")}</figure><div class="two"><figure>${img("03b-concern", "max-height:105mm")}</figure><div>${legend([[1, "\"hit him\": a red Safeguarding alert with the steps: make sure they are safe now, tell your manager or on-call today, write who you told and when."], [2, "\"cuckooing\": the same red alert."], [3, "Everyday words still get a blue question, not an alert."], [4, "The worker says what they saw or heard."], [5, "Send to my manager: it goes to the top of their list straight away, with the worker's name and the time, and cannot be deleted."]])}</div></div>`),

  step(4, "before signing", "Before signing: the AI reads the whole note",
    "Jo taps <b>Write my note</b>. The real AI writes the note only from Jo's answers. A separate AI check then reads it with Dee's recent notes and risks, using the practice guide. It put the signs together, said \"No concerns today\" did not fit what Dee said, and marked the note <b>RED</b>: it can't be signed until that is sorted.",
    `<figure>${img("04-check", "max-width:150mm")}</figure><div class="two"><figure>${img("04b-questions", "max-height:118mm")}</figure><div>${legend([[1, "The AI names the pattern together: a new man staying, money lent, two A&amp;E visits, no food."], [2, "13 things to fix before signing. Each worry asks who was told, when, and whether Dee is safe now."], [3, "The note says plainly that the reason was not recorded."], [4, "\"Lifestyle choice\" is left out. The AI asks what the drinking means for Dee's health and safety."], [5, "It asks why Dee said no, in Dee's own words."]])}</div></div>`),

  step(5, "fixing it", "Fixing it: the reason, in Dee's words",
    "Jo goes back to the write-up. Jo adds why Dee said no, word for word, and changes the safeguarding answer to say who was told, when, and that Dee is safe now. On the next AI check, the questions about the refusal and \"lifestyle choice\" were gone.",
    `<figure>${img("05a-fix-words")}</figure><figure>${img("05b-fix-safe", "max-height:100mm")}</figure>${legend([[1, "Dee's reason, in quotes: \"Last time a service made me feel stupid. I will go if you come with me.\""], [2, "The answer changes to \"Yes, I'm worried\"."], [3, "What the worry is, who Jo told (Sam Patel, by phone, 15:20) and that Dee is safe tonight."]])}`),

  step(6, "the manager", "The manager sees it straight away",
    "Sam Patel, the made-up team manager, opens Pathway. A concern a worker sends with <b>Worried?</b> is at the top of the page, in red. Team oversight lists every open issue for the team, safeguarding first.",
    `<figure>${img("06-manager")}</figure><figure>${img("06b-oversight")}</figure>${legend([[1, "The concern Jo sent about Kit, word for word, with an Open link."], [2, "How many safeguarding concerns are still open."], [3, "Filter by urgency, worker or property."], [4, "Safeguarding always comes first in Team oversight."]])}`),

  step(7, "the audit", "The audit: was anything left hanging?",
    "The next morning Dee rings the office. Dee says they have not eaten since Sunday and the friend has the rest of the money. Jo logs the call, but no referral or risk update follows. The audit's rule check finds it. This check is plain code: it quotes the note and says where it came from.",
    `<figure>${img("07-audit", "max-width:150mm")}</figure>${legend([[1, "Disclosure with no referral or risk update within 7 days, with the words from the note and a link to it."]])}
    <h2>What caught each sign in this example</h2>
    <table><tr><th>Sign in Jo's notes</th><th>Word check (while writing)</th><th>AI check (before signing)</th><th>Audit (after)</th></tr>
      <tr><td>New "friend" staying over</td><td class="y">Worth asking</td><td class="y">Possible cuckooing or exploitation</td><td></td></tr>
      <tr><td>£40 "lent" from a back payment</td><td class="y">Worth asking</td><td class="y">Possible financial exploitation</td><td></td></tr>
      <tr><td>Missed visit last week</td><td class="y">Worth asking</td><td>In the note</td><td></td></tr>
      <tr><td>Second A&amp;E visit this month</td><td class="y">Worth asking</td><td class="y">May be a pattern: tell your manager</td><td></td></tr>
      <tr><td>"Refused" help, no reason</td><td class="y">Worth asking</td><td class="y">Asks why, in Dee's words</td><td></td></tr>
      <tr><td>"Lifestyle choice"</td><td class="y">Worth asking</td><td class="y">Left out; asks what it means for Dee</td><td></td></tr>
      <tr><td>No food, out-of-date food</td><td class="y">Worth asking</td><td class="y">Possible self-neglect</td><td class="y">Next day's call: no follow-up</td></tr>
      <tr><td>"No worries" answered at the visit</td><td></td><td class="y">Doesn't fit: note is RED</td><td></td></tr></table>`),

  pageOf(`<h1>Before and after: the practice guide</h1><p class="lead">We added a short <b>practice guide</b> to the instructions Pathway's AI gets, built from Safeguarding Adults Reviews and person-centred practice. To test it, we sent the same made-up note about a fictional tenant, "Jordan", to the real AI flag check twice: once with the old instructions and once with the guide.</p>
    <table class="ba"><tr><th>Sign in Jordan's note</th><th>Old instructions</th><th>With the practice guide</th></tr>
      <tr><td>Visitors staying over</td><td>Possible cuckooing</td><td>Possible cuckooing, <b>and a chance to talk to Jordan alone</b></td></tr>
      <tr><td>Untidy room, old food</td><td>Called a judgement that might not be needed in the note</td><td><b>Possible self-neglect: a safeguarding concern, not just cleaning</b></td></tr>
      <tr><td>Missed visits</td><td>Raise with the manager</td><td><b>When was he last seen in person? Unwilling or unable? What's the plan to reach him?</b></td></tr>
      <tr><td>Refused debt advice</td><td>Record his reason</td><td>His reason, <b>whether he understood the risk and could do what he said</b>, without writing that he "has or lacks capacity"</td></tr>
      <tr><td>"Lifestyle choice"</td><td>Remove it</td><td>Remove it, <b>and record what the drinking means for his health and safety</b></td></tr>
      <tr><td>Next step</td><td>Add a date</td><td>Add a date, <b>and ask who else is involved</b></td></tr></table>
    <div class="cols2"><div class="card"><h3>What it showed</h3><p>The old instructions were already good. The guide added the checks it was meant to add, and nothing important was lost. This was one run each on one note, and the AI can answer a little differently each time, so it is a good sign, not proof.</p></div>
      <div class="card"><h3>Why the word check changed too</h3><p>On Jordan's note the old word check found only one thing, the label "non-compliant". The note said "they crash here" and "lent most of it out", never "cuckooing" or "abuse". So the everyday phrases in step 2 were added: now the signs are asked about even with no AI.</p></div></div>
    <p class="muted">Same signs, same note, in Dee's example: the AI check with the guide asked about each one (step 4).</p>`, { kicker: "The test" }),

  pageOf(`<h1>What the AI never does</h1><p class="lead">Pathway's AI helps notice and ask. People make every decision, and Valor's safeguarding procedure is always the next step.</p>
    <div class="never">
      <div><b>Never scores risk</b><p>No risk numbers, no traffic lights from the AI. Risk scores come from the signed risk assessment.</p></div>
      <div><b>Never decides what is safeguarding</b><p>It says "may be" and "worth asking". The worker decides and tells the manager.</p></div>
      <div><b>Never judges mental capacity</b><p>It asks whether the person understood the risk and could do what they said, and never writes "has" or "lacks capacity".</p></div>
      <div><b>Never writes the tenant's words</b><p>Only the worker types what the tenant said. Code checks every quote matches word for word.</p></div>
      <div><b>Never adds facts</b><p>It writes only from what the worker typed and uploaded. Code checks names, numbers and dates.</p></div>
      <div><b>Never signs or sends</b><p>The note is read back to the tenant, then the worker signs. Concerns are sent by the worker.</p></div>
    </div>
    <h2>How this example was made</h2>
    <ul class="plain"><li>Everything ran on a private test copy of Pathway with made-up residents only.</li>
      <li>Steps 1 to 3 and 6 to 7 are plain code, with no AI. Steps 4 and 5 used the real AI (Claude) to write and check Dee's note.</li>
      <li>The screenshots are the real screens. The orange numbered boxes were added afterwards, to show where to look.</li>
      <li>In this test run, two more checks still stopped Dee's note being signed after the fix. They are being looked at, so the manager view in step 6 shows Kit's concern.</li></ul>`, { kicker: "Safe by design" }),

  pageOf(`<h1>The research behind it</h1>
    <div class="cols2"><div><h2>55 Safeguarding Adults Reviews</h2><p>We read 55 published reviews (2017 to 2026) about homelessness, supported and exempt accommodation, drugs and alcohol, mental health, self-neglect, cuckooing, exploitation and financial abuse. The signs were usually written down somewhere. Nobody put them together.</p>
      <table class="themes"><tr><th>What kept going wrong</th><th>Reviews</th></tr>${[["Agencies not working together", 43], ["Moves: homelessness, prison, hospital", 31], ["Mental capacity not checked", 28], ["Information not shared", 26], ["Drugs and alcohol", 25], ["Risk not assessed", 23], ["Self-neglect and hoarding", 20], ["Exploitation and cuckooing", 20]].map(([t, c]) => `<tr><td>${t}</td><td><span class="bar" style="width:${c * 1.6}mm"></span>${c}</td></tr>`).join("")}</table>
      <p class="muted">Counts are how many of the 55 reviews raised each theme. Full list: docs/safeguarding-learning.md.</p></div>
    <div><h2>Person-centred support</h2><p>We summarised 14 published examples from Housing First England, Crisis, St Mungo's, Shelter, Local Area Coordination and Social Care Wales.</p>
      <ul class="plain"><li><b>The tenant's words at the centre.</b> Notes keep what they said, in quotes.</li><li><b>Curiosity, not blame.</b> Swap labels like "lifestyle choice" for what it means for the person.</li><li><b>Unwilling or unable?</b> After a missed visit or a "no", ask why, in their words.</li><li><b>Show the pattern.</b> Repeat A&amp;E visits, police calls and missed visits belong together.</li><li><b>Make telling someone easy.</b> One tap sends a concern to the manager.</li></ul>
      <h2>Where to read more</h2><ul class="plain small"><li>docs/safeguarding-learning.md: the 55 reviews</li><li>docs/person-centred-outcomes.md: the 14 examples</li><li>docs/research-findings.pdf: the full findings</li><li>prompts/system.md, PRACTICE GUIDE: what the AI is told</li></ul></div></div>`, { kicker: "Research" }),
];
if (pages.length !== TOTAL) throw new Error(`TOTAL is ${TOTAL} but there are ${pages.length} pages`);

const css = readFileSync(join(DIR, "showcase.css"), "utf8");
writeFileSync(join(TMP, "showcase.html"), `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>How Pathway spots warning signs</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&display=swap" rel="stylesheet"><style>${css}</style></head><body>${pages.join("")}</body></html>`);

// ---------- 3. Print, and (optionally) a PNG of each page to check ----------
await send("Emulation.clearDeviceMetricsOverride");
await open(join(TMP, "showcase.html"));
const pdf = await send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 });
writeFileSync(join(DIR, "pathway-warning-signs.pdf"), Buffer.from(pdf.data, "base64"));
if (process.env.CHECK_DIR) {
  mkdirSync(process.env.CHECK_DIR, { recursive: true });
  await send("Emulation.setEmulatedMedia", { media: "print" });
  await send("Emulation.setDeviceMetricsOverride", { width: 794, height: 1123, deviceScaleFactor: 1, mobile: false });
  await sleep(300);
  const over = await evaluate(`[...document.querySelectorAll('.page')].map((p, i) => { const b = p.getBoundingClientRect(), foot = p.querySelector('.foot').getBoundingClientRect();
    const low = Math.max(...[...p.children].filter(c => !c.matches('.foot')).map(c => c.getBoundingClientRect().bottom)); return low > foot.top - 4 ? 'page ' + (i + 1) + ' content runs into the footer by ' + Math.round(low - foot.top + 4) + 'px' : ''; }).filter(Boolean)`);
  console.log(over.length ? over.join("\n") : "No page runs into its footer.");
  for (let i = 0; i < TOTAL; i++) {
    const y = await evaluate(`document.querySelectorAll('.page')[${i}].getBoundingClientRect().top + scrollY`);
    const { data } = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y, width: 794, height: 1123, scale: 1 }, captureBeyondViewport: true });
    writeFileSync(join(process.env.CHECK_DIR, `page-${String(i + 1).padStart(2, "0")}.png`), Buffer.from(data, "base64"));
  }
}
console.log(`Wrote ${join(DIR, "pathway-warning-signs.pdf")} (${TOTAL} pages)`);
ws.close();
browser.kill();
process.exit(0);
