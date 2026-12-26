// Activity cards for a visit and the organisation's own safeguarding guidance: the rules and the starting cards, shared by the
// server, the pages and the tests. Pure: no files, no network. Nothing here is approved until a manager names an owner and a review date.
import { TOPICS } from "./guide.js";
import { localIso } from "./timeline.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// field: which box the message is about, so the form can put it there.
const fail = (m, field = "") => { throw Object.assign(new Error(m), { status: 400, field }); };
const PHONE_OK = /^(?=(.*\d){3})[0-9 +()-]{3,20}$/;
export const longDate = (iso) => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "");

// [key, label, most characters]. adapt is one idea per line.
export const CARD_FIELDS = [["title", "Name", 80], ["helps", "What this helps with", 200], ["ask", "A question to start with", 200], ["doTogether", "One thing to do together", 500],
  ["adapt", "Ways to adapt it", 200], ["pause", "When to pause and get help", 400], ["output", "Something useful to keep", 200], ["followUp", "A question for next time", 200]];
// Where Pathway is used. The visit, actions and follow-up are the same everywhere; words, activities, guidance and who may see what are
// not. Only supported housing is built and checked, so the others stay locked: the server refuses them (POST /api/settings).
export const CARE_SETTINGS = [
  { id: "housing", name: "Supported housing", open: true },
  { id: "adult", name: "Adult social care", open: false, needs: ["Its own safeguarding procedure", "Mental capacity and best interests rules", "Who may speak for the person", "Medicines and care plan rules", "What is shared with the council and health"] },
  { id: "children", name: "Children and family services", open: false, needs: ["The local child protection procedure", "Who holds parental responsibility", "The child's own consent", "What each parent may see", "A new design for sign-in and sharing"] },
];
export const careProblem = (id) => { const c = CARE_SETTINGS.find((x) => x.id === id); return !c ? "Pick a care setting from the list." : c.open ? "" : `${c.name} is locked. It needs its own rules, built and approved locally, before anyone can turn it on.`; };
export const ADAPT_MAX = 6;
export const CONTACT_MAX = 5;
export const CARD_MAX = 60;
export const CARD_TOPICS = [["open", "Open"], ...TOPICS.map((t) => [t.id, t.label])];

// Too long is refused, never cut: half a safeguarding step is worse than none.
const words = (v, label, max, field) => {
  const s = String(v ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000B-\u001F\u007F]+/g, " ").trim();
  return s.length > max ? fail(`${label} is too long. Keep it under ${max} characters.`, field) : s;
};
const line = (...a) => words(...a).replace(/\s*\n\s*/g, " ");
// A date already saved may stay when something else is changed, even once it has passed: it keeps showing as out of date.
function reviewDate(v, old, today) {
  const d = String(v ?? "").trim();
  if (!d) return "";
  const at = new Date(`${d}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(+at) || at.toISOString().slice(0, 10) !== d) fail("That review date is not a real date.", "reviewBy");
  if (d <= today && d !== old) fail("The review date must be in the future.", "reviewBy");
  return d;
}

// One card as saved. old: the card being changed; by and at: who and when.
export function cleanCard(b = {}, { old, by = "", at = "", today = localIso() } = {}) {
  const card = { id: old?.id ?? `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}` };
  for (const [k, label, max] of CARD_FIELDS) {
    if (k === "adapt") {
      card.adapt = (Array.isArray(b.adapt) ? b.adapt : String(b.adapt ?? "").split("\n")).map((x) => line(x, "Each way to adapt it", max, k)).filter(Boolean);
      if (card.adapt.length > ADAPT_MAX) fail(`Give up to ${ADAPT_MAX} ways to adapt it.`, k);
    } else card[k] = line(b[k], label, max, k);
    if (!card[k].length) fail(`Fill in "${label}".`, k);
  }
  card.topic = CARD_TOPICS.find(([id]) => id === b.topic)?.[0] ?? fail("Pick a topic.", "topic");
  return { ...card, owner: line(b.owner, "Owner", 80, "owner"), reviewBy: reviewDate(b.reviewBy, old?.reviewBy, today), on: old ? old.on : true, changedBy: by, changedAt: at };
}

export const NO_GUIDANCE = { text: "", link: "", version: "", owner: "", reviewBy: "", contacts: [], outOfHoursName: "", changedBy: "", changedAt: "" };
// The out-of-hours number is the on-call number in Settings, so there is only ever one to keep right.
export function cleanGuidance(b = {}, { old, by = "", at = "", today = localIso() } = {}) {
  const contacts = (Array.isArray(b.contacts) ? b.contacts : []).map((c, i) => {
    const at1 = `contact-${i}`, row = { role: line(c?.role, "Job", 80, at1), name: line(c?.name, "Name", 80, at1), phone: line(c?.phone, "Phone", 20, at1), when: line(c?.when, "When to ring", 120, at1) };
    if (!Object.values(row).some(Boolean)) return null;
    if (!row.role && !row.name) fail(`Contact ${i + 1}: say who this is.`, at1);
    if (!PHONE_OK.test(row.phone)) fail(`Contact ${i + 1}: give a phone number, using only numbers and spaces.`, at1);
    return row;
  }).filter(Boolean);
  if (contacts.length > CONTACT_MAX) fail(`Give up to ${CONTACT_MAX} contacts.`);
  return { text: words(b.text, "The guidance", 6000, "text"), link: line(b.link, "Where the full procedure is", 300, "link"), version: line(b.version, "Version", 40, "version"), owner: line(b.owner, "Owner", 80, "owner"),
    reviewBy: reviewDate(b.reviewBy, old?.reviewBy, today), contacts, outOfHoursName: line(b.outOfHoursName, "Who answers out of hours", 80, "outOfHoursName"), changedBy: by, changedAt: at };
}

// What a manager still has to add, in plain words. A card needs only the last two.
export function stillNeeded(x = {}) {
  const g = Array.isArray(x.contacts), n = (x.contacts ?? []).filter((c) => c.phone).length;
  return [g && !x.text && !x.link && "the guidance, or where it is kept", g && !n && "who to contact first", g && n < 2 && "who to contact if they are not available", !x.owner && "an owner", !x.reviewBy && "a review date"].filter(Boolean);
}
// "missing": not all there, so nobody has approved it. The review date itself is still in date.
export const stateOf = (x, today = localIso()) => (stillNeeded(x ?? NO_GUIDANCE).length ? "missing" : x.reviewBy < today ? "outofdate" : "ok");
export const cardNote = (c, today) => ({ missing: "Not approved by your organisation yet", outofdate: "Out of date", ok: "" })[stateOf(c, today)];

// ---------- What a worker sees when they pause ----------
const callBtn = (p) => `<a class="btn" href="tel:${esc(String(p).replace(/[^\d+]/g, ""))}">Call ${esc(p)}</a>`;
const FALL_BACK = "Ring your supervisor or manager and use your organisation's own procedure.";
// g: guidance from GET /api/session-help, or null when it could not be opened. The state is worked out again here, because a copy
// kept on the phone can go out of date. today is only passed by tests.
export function guidanceHtml(g, today = localIso()) {
  const state = stateOf(g, today), contacts = g?.contacts ?? [], ooh = g?.outOfHours ?? {}, link = g?.link ?? "";
  const started = g && (g.text || link || contacts.length);
  const warn = !g ? "Your organisation's guidance could not be opened." : state === "outofdate" ? `This guidance was due a review on ${longDate(g.reviewBy)}. It may be out of date.`
    : state === "missing" ? (started ? "Your organisation has not finished this guidance yet." : "Your organisation has not added its safeguarding guidance yet.") : "";
  const who = contacts.map((c, i) => [i ? "If they are not available" : "Contact now", [c.role, c.name].filter(Boolean).join(": "), c.when, c.phone]);
  if (ooh.phone) who.push(["Out of hours", ooh.name || "On-call", "", ooh.phone]);
  return `<div class="sl-guide">
    <div class="alert">If someone is in danger now, call <a href="tel:999"><b>999</b></a></div>
    ${warn ? `<div class="sl-warn"><b>${esc(warn)}</b> ${FALL_BACK}</div>` : ""}
    ${who.length ? `<ul class="sl-who">${who.map(([k, name, when, phone]) => `<li><div><b>${k}</b><div>${esc(name)}</div>${when ? `<div class="muted">${esc(when)}</div>` : ""}</div>${phone ? callBtn(phone) : ""}</li>`).join("")}</ul>` : ""}
    ${g?.text ? `<div class="sl-text">${esc(g.text)}</div>` : ""}
    ${link ? `<div><b>Full procedure:</b> ${/^https?:\/\/\S+$/i.test(link) ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(link)}</a>` : esc(link)}</div>` : ""}
    ${started ? `<div class="muted">${[g.version && `Version ${esc(g.version)}`, g.owner && `Owner: ${esc(g.owner)}`, g.reviewBy && `Review by ${longDate(g.reviewBy)}`].filter(Boolean).join(" · ")}</div>` : ""}</div>`;
}

// ---------- The starting cards ----------
// Written for a manager to read, change and approve. No facts, services or numbers here: those come from the organisation.
const seed = (id, topic, title, helps, ask, doTogether, adapt, pause, output, followUp) => ({ id, title, topic, helps, ask, doTogether, adapt, pause, output, followUp, owner: "", reviewBy: "", on: true, changedBy: "", changedAt: "" });
export const SEED_CARDS = [
  seed("act-budget", "money", "Budgeting and service charges", "Seeing what comes in, what goes out and what is left.",
    "What would you like your money to cover this week?",
    "Write down what comes in. Take off the service charge first. It covers their room and the electricity, so electricity is not a separate bill. Then take off food, phone and travel. Look at what is left and choose one thing to try.",
    ["Use made-up amounts if they want to keep their own private.", "Use coins, cards or a drawing instead of a list.", "Plan one week, not the whole month."],
    "Pause if someone else may be taking or controlling their money, or they have no money for food. Open your safeguarding guidance. For debt or benefits advice, help them contact a qualified adviser.",
    "A simple plan for the week", "What happened with your plan, and what would you change?"),
  seed("act-cook", "food", "Cooking and shopping", "Planning a meal they like and buying what they need for it.",
    "What would you like to eat this week?",
    "Choose one meal. Ask about allergies and foods they don't eat. Check what food and equipment they have. Write a shopping list for the rest, with a rough price for each thing.",
    ["Start with a snack, or a meal that needs no cooking.", "Use pictures or food packets instead of words.", "Walk round the shop together.", "If the kitchen is hard to use, find out why. That may be a job for the service, not for them."],
    "Pause if they have no food, they have stopped eating, or something in the kitchen is not safe. Open your safeguarding guidance.",
    "A shopping list for one meal", "What happened with the meal, and what should we change?"),
  seed("act-appointment", "travel", "Getting to appointments", "Knowing when to leave, how to get there and what to take.",
    "What would make it easier to get there?",
    "Find the date, time and place. Work back from the appointment time: when to leave, how to travel and what it costs. Write down who to ring if they are running late.",
    ["Look at the route on a map, or try the trip before the day.", "Practise the phone call to change the time.", "Plan for the hardest part, such as the bus or the waiting room.", "Ask if they want someone to go with them."],
    "Pause if they are afraid of someone they may meet, or feel too unwell to go. Open your safeguarding guidance. Don't give medical advice.",
    "A travel plan with times and a number to ring", "How did the trip go, and what would help next time?"),
  seed("act-repair", "home", "Reporting a repair", "Saying clearly what is broken and getting it fixed.",
    "What in your home is not working as it should?",
    "Look at the problem together. Write down what is wrong, where it is, when it started and how it affects them. Agree who will report it, and by when.",
    ["Take a photo of the problem, if they are happy with that.", "Practise the call, then let them make it.", "Write the message together and read it out before it is sent.", "If they have reported it before, write down when, and what they were told."],
    "Pause if you smell gas, or see fire, flooding or bare wires, or an outside door won't lock. Use your organisation's emergency repair steps now. If they are not safe at home, open your safeguarding guidance.",
    "A clear repair message, ready to send", "Has the repair been done? If not, who needs to act next?"),
  seed("act-things", "home", "Things at home", "Knowing how to do small, everyday things in the home, and who to tell when something is wrong.",
    "Is there anything in your home you are not sure how to use?",
    "Open Things at home in the visit and pick one. Watch the moving picture together. Then go and find the real one, and let them try it if they want to.",
    ["Use the still pictures if they prefer them to the moving one.", "Let them show you how theirs works.", "Write down where it is, so they can find it again."],
    "Pause if you see fire, or smell gas or burning, or water is near anything electric. Get everyone out if there is danger, and call 999 for a fire. Then open your safeguarding guidance.",
    "They know where it is and who to tell if it goes wrong", "Has anything at home stopped working since last time?"),
  seed("act-letter", "id", "Reading a letter", "Finding out what a letter says and what to do about it.",
    "Is there a letter you would like us to look at together?",
    "Read it at their pace. Find who sent it, what they want and any date in it. Say it in plain words. Then agree one next step.",
    ["Practise with a made-up letter first.", "Let them cover any part they want to keep private.", "Read it out loud, or listen while they read it.", "Read one part at a time and take breaks."],
    "Pause if the letter threatens or scares them. Open your safeguarding guidance. If it is about court, eviction, immigration, debt or benefits, don't guess what it means. Help them ask someone qualified.",
    "One next step, with the date and who to ask", "What happened about the letter? Is there anything left to do?"),
  seed("act-wellbeing", "mental", "Asking for support with wellbeing", "Finding the words to ask for support, and choosing who to ask.",
    "What helps you on a hard day?",
    "Let them choose who they would like to talk to, such as a friend, their GP or a support service. Plan what they want to say. Practise it, or make the call together if they ask you to.",
    ["Write or draw it instead of saying it.", "Walk and talk, if that feels easier.", "Choose one small thing that helps, and plan when to do it.", "Stop or talk about something else whenever they want."],
    "Pause if they talk about hurting themselves or someone else, say they can't keep safe, or say someone is hurting them. Open your safeguarding guidance and get help now. If someone is in danger now, call 999.",
    "What they want to say, and who to", "Did you get the support you wanted? What would help now?"),
  seed("act-open", "open", "Open check-in", "Starting with what matters to them when there is no set plan.",
    "What would make this week easier?",
    "Listen first. Let them choose one thing to work on today. Do a small part of it together now.",
    ["Offer two or three choices if it is hard to know where to start.", "Look back at what you both agreed last time.", "Talk over a drink or on a walk.", "It is fine if they only want to talk."],
    "Pause if they tell you about harm, abuse or neglect, or you are worried that someone is not safe. Open your safeguarding guidance.",
    "One agreed action, with who and when", "What happened with the thing you chose, and what should we do next?"),
];

// Demo only (server.js --demo). Made-up people, and numbers Ofcom keeps for drama: 01632 960000 to 960999 and 07700 900000 to 900999
// (ofcom.org.uk/phones-and-broadband/phone-numbers/numbers-for-drama, checked 26 December 2026).
export const DEMO_ON_CALL = "01632 960103";
export const demoGuidance = (reviewBy) => ({ ...NO_GUIDANCE, version: "Example 1", owner: "Sam Patel (demo)", reviewBy, link: "Example only: the staff handbook in the office", outOfHoursName: "Example on-call manager",
  text: "This is an example for the demo. It is not a real procedure.\n\nYour organisation writes its own steps here: what to do first, who to tell, and what to write down.",
  contacts: [{ role: "Safeguarding lead", name: "Example Person One", phone: "01632 960101", when: "Monday to Friday, 9am to 5pm" }, { role: "Deputy safeguarding lead", name: "Example Person Two", phone: "07700 900102", when: "Monday to Friday, 9am to 5pm" }] });
