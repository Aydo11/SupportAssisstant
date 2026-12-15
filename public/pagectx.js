// Page-aware help for the assistant: what the current screen is for, what is still missing and what is blocked.
// Pure (no DOM, no network), so the browser builds the page context with it, the server reads the same words, and tests run it.
// The page context is small on purpose: page and step names, box labels and counts. Never a note or a resident's name.

// Each session step: its short name, why it matters and what to do. {name} is the resident's first name on screen.
export const STEP_INFO = {
  did: { short: "what you did", name: "What did you do together?", why: "This is the main part of the note: what the support actually was.", todo: "Tap what you did, then add the details: who you rang, which form, any reference numbers. Write it as it happened." },
  rdid: { short: "what they did", name: "What did they do themselves?", why: "Shows {name} doing things for themselves, not just being helped.", todo: "Note anything {name} did on their own or with a little help, like making a call or filling in part of a form." },
  how: { short: "how it went", name: "How did it go?", why: "This is the outcome: what changed because of the session.", todo: "Write something you could check later, like \"Appointment booked for Mon\". If nothing changed yet, say what's still waiting." },
  say: { short: "their words", name: "What did they say?", why: "{name}'s own words make the note person-centred. Auditors look for them.", todo: "Write their answer to each question. Put anything they said word for word in quotes. Leave a question blank if you didn't ask it." },
  seem: { short: "how they seemed", name: "How did they seem?", why: "Tracks {name}'s wellbeing from visit to visit.", todo: "Pick how they came across today. Add a line if something was different from usual." },
  safe: { short: "safeguarding", name: "Any safeguarding worries?", why: "Every session must answer this, even when the answer is no.", todo: "Pick No if there were no worries. If there was a worry, say what it is and follow the safeguarding procedure straight away." },
  proof: { short: "proof", name: "Any proof?", why: "Proof turns talk into a result. Without it, the session counts as talk only.", todo: "Take a photo of a letter, screenshot or certificate, or say where the proof is. Tap No proof today if there isn't any." },
  next: { short: "next steps", name: "What happens next?", why: "Next steps show on Get ready next time, so whoever visits can check they happened.", todo: "Agree 1 to 3 next steps. Each one says what will happen, who does it and by when." },
  check: { short: "about the visit", name: "About the visit", why: "Times, length, mode, place and the risks worked on: the facts a reviewer checks first.", todo: "Check what is filled in, change anything that is wrong, then press Write the full note at the bottom." },
  sign: { short: "signing", name: "Check and sign", why: "You and {name} agree the note is right. Once signed it is never changed.", todo: "Fix anything in the list at the top, let them sign, tick the box, then tap Approve and sign." },
};
export const stepInfo = (k, first = "the resident") => STEP_INFO[k] && Object.fromEntries(Object.entries(STEP_INFO[k]).map(([f, t]) => [f, t.replaceAll("{name}", first)]));

// Other pages: a name and one line on what the page is for. Only pages that exist (the router in app.js).
export const PAGES = {
  today: ["Today", "Who to see today, drafts you have started, and what needs your attention."],
  dashboard: ["Dashboard", "The overview: properties, note quality and what needs doing."],
  residents: ["Residents", "A resident's file: overview, sessions, plan, actions and files."],
  prep: ["Get ready", "Get ready for the session: the plan, the questions to ask and last time's next steps."],
  session: ["Write up and sign", "One page: what's still needed at the top, each part of the note filled in from the session, then the full note, Check and sign."],
  check: ["Check and sign", "Check the note, fix anything listed, then sign it."],
  visit: ["A signed note", "A signed note. It is never changed: add a late entry to correct it."],
  welfare: ["Welfare check", "A quick check on how someone is, logged in a line."],
  record: ["Record contact", "Log a contact, a missed visit or a concern."],
  roadmap: ["Build plan", "The support plan and roadmap for this resident."],
  guided: ["Risk assessment", "The guided risk assessment, one question at a time."],
  live: ["In the session", "The full-screen screen used with the resident during the session: one step of the Session guide at a time."],
  help: ["Help", "Short guides for each task, and walkthroughs you can watch."],
  settings: ["Settings", "Your own settings: look, help tips and password."],
  weekly: ["Weekly report", "Last week's figures and what needs doing this week."],
  digest: ["Due this week", "What needs doing this week across residents."],
  governance: ["Governance", "Audits, flags, requests and reports for the homes you oversee."],
  audits: ["Audits", "Audit a resident's records and see the results."],
  dayaudit: ["Today's audit", "Check the notes written today against the rules."],
  files: ["Files", "Upload forms and let the AI sort them."],
  staff: ["Staff", "Staff profiles and who works with whom."],
  requests: ["Record requests", "Requests for records and their answers."],
  plan: ["My plan", "Your own action plan."],
};
export const OVERSIGHT = ["agent", "rsl"]; // page help only: no resident details

const cut = (s, n = 90) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const arr = (a) => (Array.isArray(a) ? a : []);
const list = (a, n = 6, len = 90) => arr(a).slice(0, n).map((x) => cut(x, len)).filter(Boolean);

// The page context sent with every assistant question. hash: location.hash. state: what the page itself reports
// (app.pageState()), or nothing. Box ids are kept so the reply can offer "Go to the missing box".
export function pageContext({ hash = "", state = null } = {}) {
  const [, page = "", , tab = ""] = String(hash).split("?")[0].split("/");
  const [name, about] = PAGES[page] ?? [page || "Home", ""];
  const out = { page, name, ...(tab && !STEP_INFO[tab] && { tab: tab.split("#")[0] }), about };
  if (!state) return out;
  const s = stepInfo(state.step);
  return { ...out, ...(s && { step: state.step, stepName: s.name, why: s.why, todo: s.todo }),
    filled: list(state.filled), empty: list(state.empty),
    leftCount: arr(state.left).length,
    left: [...arr(state.left)].sort((a, b) => (b?.step === state.step) - (a?.step === state.step)).slice(0, 6).map((x) => ({ ask: cut(x?.ask, 140), step: x?.step, ...(x?.box && { box: x.box }) })), // this step's first
    blocked: arr(state.blocked).slice(0, 4).map((x) => ({ button: cut(x?.button, 40), why: list(x?.why, 4, 140) })),
    ...(state.rag && { rag: state.rag }), ...(state.fixes != null && { fixes: +state.fixes || 0 }),
    // The Session guide on this page: the first step not ticked yet, and how many are ticked.
    ...(state.guide && { guide: { next: cut(state.guide.next?.title, 100), say: cut(state.guide.next?.say || state.guide.next?.do, 200), n: Math.min(Math.max(0, Math.floor(+state.guide.n) || 0), 6), done: Math.min(Math.max(0, Math.floor(+state.guide.done) || 0), 6), total: Math.min(Math.max(0, Math.floor(+state.guide.total) || 0), 6) } }) };
}

// Server side: the page context as sent, trusted for nothing. Known pages and steps only; strings cut; ids safe for a selector.
const ID = /^[\w-]{1,40}$/;
export function cleanPage(p) {
  if (!p || typeof p !== "object") return { page: "", name: "" };
  const page = PAGES[p.page] ? p.page : "", step = STEP_INFO[p.step] ? p.step : "";
  const ctx = pageContext({ hash: `#/${page}`, state: step || p.left || p.blocked || p.guide ? { ...p, step, guide: p.guide && { next: { title: p.guide.next, say: p.guide.say }, n: p.guide.n, done: p.guide.done, total: p.guide.total } } : null });
  ctx.left = (ctx.left ?? []).map((x) => ({ ask: x.ask, ...(STEP_INFO[x.step] && { step: x.step }), ...(ID.test(x.box ?? "") && { box: x.box }) }));
  if (ctx.leftCount != null) ctx.leftCount = Math.max(ctx.leftCount, Math.min(Math.floor(+p.leftCount) || 0, 99)); // the browser sends 6 at most, and the real count
  if (!["RED", "AMBER", "GREEN"].includes(ctx.rag)) delete ctx.rag;
  return ctx;
}
// One line for the AI router and the AI log: the page and step, no text from the page.
export const pageLabel = (p) => [p?.name || "Unknown page", p?.stepName].filter(Boolean).join(" / ");

// The answer to "What do I do here?", "Why can't I sign?" and the rest, as 2 to 4 short lines from facts code knows.
// draft: { rag, score, must: [what], signProblem, noProof } worked out by the server from the real draft, or null.
export function helpLines({ topic = "here", page = {}, draft = null, lateHours = 48, ragWords = "" }) {
  const missing = (page.left ?? []).filter((x) => !page.step || x.step === page.step).map((x) => x.ask);
  const allLeft = (page.left ?? []).map((x) => x.ask), blocked = (page.blocked ?? []).flatMap((b) => b.why);
  if (topic === "sign") {
    const why = [...(draft?.rag === "RED" ? [`The note scored RED${draft.score != null ? ` (${draft.score}/20)` : ""}, so it can't be signed until the RED items are fixed.`] : []),
      ...(draft?.must ?? []).map((m) => `Fix: ${m}`), ...blocked, ...(draft?.signProblem ? [draft.signProblem] : []), ...(!draft ? allLeft : [])];
    const all = [...new Set(why)], more = (!draft && page.leftCount > all.length ? page.leftCount : all.length) - 2;
    if (!all.length) return ["Nothing is blocking you. Read the note, tick the box, then tap Approve and sign."];
    return [page.page === "check" ? "Approve and sign stays grey until these are done:" : "You can't sign yet. Still to do:", ...all.slice(0, 2), ...(more > 0 ? [`…and ${more} more in "Left before you can sign".`] : [])];
  }
  if (topic === "red") {
    const head = ragWords || "Every note gets a score out of 20: GREEN 15-20 is good, AMBER 10-14 could be stronger, RED 0-9 must be fixed before signing.";
    if (!draft?.rag) return [head, "Open Check and sign to see this note's score and what to fix."];
    return [`This note is ${draft.rag}${draft.score != null ? ` (${draft.score}/20)` : ""}.`, ...(draft.must ?? []).slice(0, 2).map((m) => `Fix: ${m}`), draft.rag === "RED" ? "Tap Show what needs fixing, then Fix with AI or Add it for each one." : head].slice(0, 4);
  }
  if (topic === "proof") return ["Proof is a letter, screenshot, certificate or form that shows the result.", "Without proof the session counts as talk only. It still counts, but it is weaker.",
    draft?.noProof ? "This note has no proof yet: take a photo on the Proof step, or say where the proof is saved." : "Take a photo on the Proof step, or say where the proof is saved."];
  if (topic === "late") return ["A signed note is never changed. To add to it or correct it, you write a LATE ENTRY.", "It is dated today, in your name, with the reason.", `More than ${lateHours} hours after a session, the whole note can only be saved as a late entry.`];
  // "here": what this step is for, what is missing, the next thing to do.
  const lines = [page.why ? `This step: ${page.why}` : page.about ? `This page: ${page.about}` : `You are on ${page.name || "this page"}.`];
  const g = page.guide;
  if (g?.total) lines.push(g.next ? `Session guide, step ${g.n} of ${g.total}: ${g.next}.${g.say ? ` ${g.say}` : ""}` : `You have ticked every step in the Session guide (${g.total} of ${g.total}).`);
  if (missing.length) lines.push(`Still missing: ${missing.slice(0, 2).join(" ")}`);
  else if (page.step && allLeft.length) lines.push(`Nothing missing here. Still to do before signing: ${allLeft.length}.`);
  lines.push(missing.length || !page.todo ? (page.todo ? `What to do: ${page.todo}` : "Ask me \"How do I…?\" for the steps.") : `What to do: ${page.todo}${page.step && page.step !== "check" && page.step !== "sign" ? " Then the next part." : ""}`);
  return lines.slice(0, 4);
}
// The first thing to fill: on this step first, then anywhere in the session (its box, or just its step when it is a choice).
export const missingBox = (page) => (page.left ?? []).find((x) => x.step && x.step === page.step) ?? (page.left ?? []).find((x) => x.step) ?? null;

// The "Need a hand?" bubble: about 2 minutes on one step without typing, or the same button refused twice.
// Never while typing, only once per step per visit, and never when Help tips are off in Settings.
export const NUDGE_MS = 120000;
export const nudgeDue = ({ on = true, typing = false, idleMs = 0, refused = 0, key = "", shown = [] }) =>
  !!on && !!key && !typing && !shown.includes(key) && (idleMs >= NUDGE_MS || refused >= 2);

// Session coach: one optional hint line. A question to ask about the risk being worked on, or last time's agreed step;
// before signing, what is still missing. It only suggests: it never fills a box.
export function coachHint({ step, risk = "", questions = [], carried = [], left = [] }) {
  if (step === "check") return left.length ? `Still missing before you can sign: ${left.slice(0, 3).map((x) => x.ask.replace(/\.$/, "")).join("; ")}.` : "";
  if (step === "say") {
    const q = questions.find((x) => risk && x.forRisk === risk) ?? questions[0];
    return q ? `You could ask: "${cut(q.text, 140)}"` : "";
  }
  if (step === "did" || step === "how") {
    const c = carried[0];
    return c ? `Last time you agreed: "${cut(c.text, 120)}". Did it happen?` : "";
  }
  return "";
}

// ---------- Pick the boxes the AI writes in ----------
// At most this many boxes in one request, so it stays small.
export const MAX_BOXES = 6;
// Which boxes the assistant may write in: a textarea or a plain text box on the page (not in the assistant itself),
// not read-only or switched off (signed notes are never boxes), and not a score. x: { tag, type, readOnly, disabled, name, id, inAssistant }.
// The resident's own words (their answers to the questions, Their words, what's going well, how today felt, a read-back
// change) are theirs: no AI writes in them, before or during the visit. Only what the worker types from what they said.
export const RESIDENT_BOX = /^(lv-)?(well|feltw|q|why)$|^q\d+$|^words$|^rb-change$/; // lv-why: what happened, or why not, in the worker's few words
export const canTarget = (x) => !!x && !x.inAssistant && !x.readOnly && !x.disabled && !RESIDENT_BOX.test(x.id ?? "")
  && (x.tag === "TEXTAREA" || (x.tag === "INPUT" && (x.type || "text") === "text" && !/score|rating/i.test(`${x.name ?? ""} ${x.id ?? ""}`)));
// Before Apply writes into a box: it must still be on the page, holding what it held when asked. "" when fine.
export const boxProblem = (box, before) => !box?.connected ? "That box is no longer on screen. Open it, tap in it and ask again."
  : String(box.value ?? "").trim() !== String(before ?? "").trim() ? "The box has changed since you asked. Ask again." : "";
// Apply all: each box edit checked on its own. A box that fails is skipped with its reason; the others still apply.
// edits: [{ j, before, box }] (box = its place in boxes). boxes: [{ connected, value }] as they are now.
export const planApply = (edits, boxes) => edits.map((e) => ({ ...e, problem: boxes[e.box] ? boxProblem(boxes[e.box], e.before) : "Open the page with that box, choose it and ask again." }));

// ---------- The assistant beside the page (assistant.js) ----------
// Session pages (steps, Get ready, Check and sign, a note, risk assessment): the assistant opens by itself there.
export const SESSION_PAGES = ["session", "prep", "check", "visit", "guided", "risk"];
// Widths in px: the assistant's narrowest, widest and starting width, and the narrowest the page beside it may get.
export const ASST_MIN = 340;
export const ASST_MAX = 640;
export const ASST_W = 420;
export const MAIN_MIN = 480;
// Open by itself? Only where it can sit beside the page (dock), never on a phone. pref: this device's last choice for
// this kind of page ("open", "closed" or nothing). Session pages start open; other pages start closed.
// vw: on a laptop under SESSION_WIDE px a session page starts with it folded to its side tab, so the stage is not squeezed.
export const SESSION_WIDE = 1280;
export const asstAutoOpen = ({ page, dock, pref, vw = Infinity }) => !!dock && page !== "live" && ( // In the session: kept out of the way (its button brings it back)
  SESSION_PAGES.includes(page) ? (vw < SESSION_WIDE ? pref === "open" : pref !== "closed") : pref === "open");
// Side by side with the page: the icon rail (72), the residents list (240, if shown) and at least MAIN_MIN for the page.
// The profile panel (300) stays only if there is room for it too; the residents list becomes a drawer before the
// assistant falls back to sliding over the page (null: under 900px, or no room even then).
export function asstDock({ vw, want = ASST_W, side = true }) {
  if (vw < 900) return null;
  const w = Math.min(Math.max(+want || ASST_W, ASST_MIN), ASST_MAX);
  for (const s of side ? [true, false] : [false]) {
    const room = vw - 72 - (s ? 240 : 0) - MAIN_MIN;
    if (room >= ASST_MIN) return { width: Math.min(w, room), max: Math.min(ASST_MAX, room), side: s, panel: room - 300 >= w };
  }
  return null;
}

// ---------- The AI button on a box (public/boxai.js) ----------
// Which boxes get it: a box the assistant may write in (canTarget), on a session page. Never on a signed or read-only note.
export const aiButtonFor = ({ page, box }) => [...SESSION_PAGES, "live"].includes(page) && canTarget(box);
// The facts in a prompt, without the instruction words: "say we rang the GP" → "we rang the GP".
// "" when it is only an instruction ("make it shorter"): then the box's own text is all there is to work with.
export const promptFacts = (p) => {
  const s = String(p ?? "").trim();
  if (/^(please\s+)?(tidy|rewrite|elaborate|shorten|fix|improve|correct|check|make (it|this|that))\b/i.test(s)) return "";
  return s.replace(/^(please\s+)?(say|write|add|put|mention|note|include)\s+(that\s+)?/i, "").trim();
};
