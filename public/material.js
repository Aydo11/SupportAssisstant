// Session material: ready-to-use sheets the worker uses WITH the resident (a budget sheet, a GP checklist, a coping plan…).
// Made on Get ready with the Session guide and kept with it (prep.guide.material), so the session screen has them with no signal.
// Every kind has a built-in template that works with no AI. The AI (the HANDOUT task, with a KIND) only rewords it;
// checkMaterial keeps the template's shape and takes out any phone number or web address that is not in the Services directory.
// Pure: no files, no network. Used by the server, the page and the tests.
import { cleanText } from "./guide.js";
import { homeBills, ownEnergy } from "./housing.js";
import { personalise, howTo } from "./personal.js";

export const BLOCK_TYPES = ["checklist", "table", "lines", "bring", "questions", "service", "means"];
const C = (heading, items) => ({ type: "checklist", heading, items });
const T = (heading, cols, rows) => ({ type: "table", heading, cols, rows }); // "" in a row is an empty cell to fill in
const Ln = (heading, items, values = []) => ({ type: "lines", heading, items, values }); // fill-in lines: a label each, maybe prefilled from the file
const B = (heading, items) => ({ type: "bring", heading, items });
const Q = (heading, items) => ({ type: "questions", heading, items });
const M = (heading, text) => ({ type: "means", heading, text });
const S = (serviceId = "") => ({ type: "service", heading: "Who can help", serviceId });
const empty = (n, cols) => Array.from({ length: n }, () => Array(cols).fill(""));
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// What the file says about money: the names of income and bills it mentions, and an amount only where the file gives one.
const INCOME = [["Universal Credit", /universal credit|\buc\b/i], ["Housing Benefit", /housing benefit/i], ["PIP", /\bpip\b/i], ["ESA", /\besa\b/i], ["Child Benefit", /child benefit/i], ["Pension", /pension/i], ["Wages", /\b(wages|salary|part-time job|full-time job)\b/i]];
const BILLS = [["Phone", /./], ["Food", /./], ["Travel", /./], ["Rent arrears", /arrear/i], ["Debts and loans", /\b(debts?|loans?|owes?)\b/i]];
// The home comes first, by the provider's own name for it (housing.js), and energy only when they pay it themselves.
const billRows = () => [...homeBills().map((n) => [n, /./]), ...BILLS];
const amount = (text, name) => text.match(new RegExp(`${name.split(" ")[0]}[^.£]{0,40}(£\\s?\\d+(?:\\.\\d\\d)?(?:\\s?(?:a|per|each)\\s(?:week|month|fortnight))?)`, "i"))?.[1] ?? "";
// asked: the worker's own request ("a budget using his UC and rent"). It may add a row's name, never an amount: amounts only from the file.
export function moneyFromFile(text = "", asked = "") {
  const t = String(text), a = String(asked), has = (re) => re.test(t) || re.test(a);
  return { income: INCOME.filter(([, re]) => has(re)).map(([n]) => [n, amount(t, n)]), bills: billRows().filter(([, re]) => has(re)).map(([n]) => [n, amount(t, n)]) };
}

// Each kind: its name and its template. f: { first, goal, last, file, serviceId }.
export const KINDS = {
  budget: { name: "Budget sheet", make: (f) => { const m = moneyFromFile(f.file, f.asked);
    return { title: `${f.first}'s weekly budget`, intro: "Write down the money that comes in and the money that goes out. Check with letters or the bank app.",
      blocks: [T("Money in", ["What", "How much"], [...m.income, ...empty(m.income.length ? 1 : 3, 2)]), T("Money out", ["What", "How much"], [...m.bills, ...empty(2, 2)]),
        Ln("Totals", ["Money in each week: £", "Money out each week: £", "Left over each week: £"]),
        M("What this means", `If more goes out than comes in, pay the most important bills first: ${[...homeBills(), "Council tax"].map((x) => x.toLowerCase()).join(", ")}. Then we look for help together.`)] }; } },
  bills: { name: "Bill priority list", make: (f) => ({ title: "Which bills to pay first", intro: "Some bills matter more than others. Pay these first, even if it is a small amount.",
    blocks: [M("What this means", `If you don't pay the first ones, you could lose your home${ownEnergy() ? `, your ${ownEnergy().toLowerCase()},` : ""} or have to go to court.`),
      T("Pay these first", ["Bill", "Who to", "How much I owe", "Paid?"], [...homeBills(), "Council tax", "Court fines"].map((n) => [n, "", "", ""])),
      T("Then these", ["Bill", "Who to", "How much I owe", "Paid?"], [["Phone and internet", "", "", ""], ["Credit cards and catalogues", "", "", ""], ["Money owed to friends or family", "", "", ""]]),
      Q("Questions to ask", ["Can I pay a smaller amount each week?", "Can you stop extra charges while I get help?"]), S(f.serviceId)] }) },
  gpReg: { name: "GP registration checklist", make: (f) => ({ title: "Register with a GP", intro: "A GP is your local doctor. Anyone can register with one.",
    blocks: [C("Steps", ["Find a GP surgery near where you live", "Ask if they take new patients", "Fill in the registration form (online or on paper)", "Wait for a text or letter to say you are registered"]),
      B("What to bring, if you have it", ["Something with your address on it", "Photo ID", "Your NHS number", "A list of any medicine you take"]),
      M("What this means", "You do not need ID or proof of address to register. If the surgery says no, ask them to tell you why."),
      Ln("Write it down", ["Surgery name:", "Date I registered:", "My NHS number:"]), S(f.serviceId)] }) },
  gpAppt: { name: "Appointment prep card", make: () => ({ title: "Ready for my appointment", intro: "Take this card with you. Show it to the doctor or nurse if that helps.",
    blocks: [Ln("My appointment", ["Date and time:", "Doctor or nurse:", "Where:"]), Ln("What I want to talk about", ["1.", "2.", "3."]),
      Q("Questions for the GP", ["What is wrong, in simple words?", "What happens next?", "Do I need a test or new medicine?", "When should I come back?"]),
      B("What to bring", ["This card", "Your medicine, or the boxes", "Someone with you, if you want"])] }) },
  meds: { name: "Medication reminder chart", make: () => ({ title: "My medicine this week", intro: "Tick each day you take your medicine.",
    blocks: [T("My medicine", ["Medicine", "When", ...DAYS], empty(4, 9)), C("Tips", ["Keep your medicine in the same place", "Set an alarm on your phone", "Ask the chemist about a weekly pill box"]),
      M("What this means", "If you miss some, tell your GP or chemist. Don't stop taking medicine without asking them first.")] }) },
  coping: { name: "Coping plan card", make: (f) => ({ title: `${f.first}'s coping plan`, intro: "What helps when things get hard. Keep it on your phone or by your bed.",
    blocks: [Ln("Signs I'm struggling", ["1.", "2."]), Ln("Things that help me", ["1.", "2.", "3."]), Ln("People I can talk to", ["Name:", "Name:"]), S(f.serviceId),
      M("If you feel unsafe", "If you think you might hurt yourself, call 999 or go to A&E now.")] }) },
  goodBad: { name: "Good days and bad days", make: () => ({ title: "Good days and bad days", intro: "Each day, write how it went. We look at it together next time.",
    blocks: [T("This week", ["Day", "Good, OK or bad?", "What happened?"], DAYS.map((d) => [d, "", ""])), Ln("What made the good days good?", ["", ""]), Ln("What could help on bad days?", ["", ""])] }) },
  course: { name: "Course search worksheet", make: (f) => ({ title: "Find a course", intro: "Look for courses together. Write down the ones you like.",
    blocks: [Ln("What I want to learn", ["Subject:", "Why I want to learn it:"]), T("Courses we found", ["Course", "Where", "Start date", "Cost", "Next step"], empty(3, 5)),
      C("Before you apply", ["Check the start date", "Ask if it is free on benefits", "Ask about help with English or maths"]), S(f.serviceId)] }) },
  cv: { name: "Simple CV", make: () => ({ title: "My CV", intro: "A CV is one or two pages about you, for jobs. Keep it short and true.",
    blocks: [Ln("About me", ["Name:", "Phone or email:", "A few words about me:"]), T("Work and volunteering", ["When", "Where", "What I did"], empty(3, 3)),
      T("School and training", ["When", "Where", "What I learned"], empty(2, 3)), Ln("Things I am good at", ["1.", "2.", "3."])] }) },
  interview: { name: "Interview prep card", make: () => ({ title: "Ready for my interview", intro: "Practise the answers out loud before the day.",
    blocks: [Ln("The interview", ["Job:", "Date and time:", "Where:", "Who with:"]), Q("Questions they may ask", ["Tell us about yourself.", "Why do you want this job?", "What are you good at?", "When can you start?"]),
      Ln("My short answers", ["About me:", "Why this job:", "I'm good at:"]), B("What to bring", ["ID", "Your CV", "This card"]), Q("Questions I can ask them", ["What hours would I work?", "What training is there?"])] }) },
  letter: { name: "Letter template", make: () => ({ title: "Letter to the council or Housing Benefit", intro: "Fill in the gaps together. Keep a copy and write down the day you sent it.",
    blocks: [Ln("The letter", ["To:", "My name:", "My address:", "My reference number:", "Date:", "I am writing about:", "What happened:", "What I am asking for:", "Signed:"]),
      B("Send it with", ["Copies (not the originals) of any letters about this"]), M("What this means", "Writing it down means there is a record. Ask them to reply in writing.")] }) },
  // One letter at a time, for someone who finds a pile of post too much.
  oneLetter: { name: "One-letter practice sheet", make: (f) => ({ title: "One letter at a time", intro: "Just one letter today. Take your time. You can stop any time.",
    blocks: [C("Steps", ["Pick one letter", "Open it", "Find who it is from", "Find what they want", "Find any date or deadline", "Put it in a pile: do now, do later or keep"]),
      Ln("This letter", ["Who it is from:", "What they want:", "Date or deadline:", "Which pile:"]),
      M("What this means", "A letter with a deadline goes in Do now. If it feels too much, stop and ask your worker."), S(f.serviceId)] }) },
  letterMeans: { name: "What this letter means", make: (f) => ({ title: "What this letter means", intro: "Read the letter together, then fill this in.",
    blocks: [Ln("The letter", ["Who sent it:", "Date on it:", "Reference number:"]), Ln("In plain words", ["What it says:", "What they want me to do:", "By when:"]),
      C("What we will do", ["Read it together", "Put the deadline in my phone", "Reply or ring before the deadline", "Keep the letter safe"]), S(f.serviceId)] }) },
  firstAppt: { name: "What happens at your first appointment", make: (f) => ({ title: "Your first appointment", intro: "What usually happens, so there are no surprises.",
    blocks: [M("What happens", "The first meeting is to get to know you. They ask about what you use, your health and what you want. You don't have to stop to get help."),
      Q("They may ask", ["What do you use, and how much?", "How long have you used it?", "What would you like to change?"]),
      Ln("My appointment", ["Date and time:", "Where:", "Who with:"]), B("What to bring", ["Any letters from the service or GP", "A list of any medicine you take"]), S(f.serviceId)] }) },
  goalsCard: { name: "Goals card", make: (f) => ({ title: `${f.first}'s goals`, intro: "Small steps count. Look at this card every week.",
    blocks: [Ln("What I want to change", ["", ""]), Ln("Last time we agreed", [""], [f.last]), Ln("One small step this week", ["Step:", "By when:"]), Ln("How I'll know it's working", [""])] }) },
  safetyPlan: { name: "Personal safety plan", make: (f) => ({ title: "My safety plan", intro: "Keep this where only you can see it.",
    blocks: [Ln("Places I feel safe", ["1.", "2."]), Ln("People I can call", ["Name:", "Name:"]), C("If I feel unsafe", ["Go to a safe place", "Call someone I trust", "If I am in danger now, call 999"]),
      B("Things to keep ready", ["Phone, charged", "Keys", "ID and bank card", "Any medicine"]), S(f.serviceId)] }) },
  tryThings: { name: "Things I'd like to try", make: () => ({ title: "Things I'd like to try", intro: "Tick anything you'd like to try. Then we plan one together.",
    blocks: [C("Ideas", ["A sport or exercise group", "A walk with someone", "A class or course", "Volunteering", "A faith or community group", "A hobby group"]),
      T("My plan", ["What", "Where", "When", "Who could come with me"], empty(2, 4)), Ln("What would make it easier?", [""])] }) },
  contactPlan: { name: "Keeping in touch plan", make: (f) => ({ title: `${f.first}'s people`, intro: "The people who matter to you, and how you want to keep in touch. You decide.",
    blocks: [T("My people", ["Who", "How we keep in touch", "How often", "How it feels"], empty(3, 4)), Ln("One small step to get back in touch", ["Who:", "How (text, call, letter):", "When:"]),
      Ln("Before a call home", ["What I want to say:", "What I will do if it goes badly:"]), Ln("My boundaries", ["I am OK with:", "I am not OK with:"]),
      M("What this means", "It is your choice who you see and talk to. You can say no to contact that makes you feel unsafe or unwell."), S(f.serviceId)] }) },
  onlineSafe: { name: "Phone and online skills sheet", make: () => ({ title: "Staying safe online", intro: "One thing at a time. You press the buttons.",
    blocks: [C("Things I can do", ["Open and send an email", "Download an app", "Fill in an online form", "Make a strong password", "Spot a scam text"]),
      Q("Is this text a scam? Ask:", ["Does it say it is urgent?", "Does it ask me to click a link?", "Does it ask for money, a password or a PIN?", "Do I know who sent it?"]),
      Ln("My details", ["My email address:", "Where I keep my passwords safe (never the password itself):"]),
      M("What this means", "Your bank, the council and the jobcentre never ask for a password or PIN by text. If you are not sure, don't click: ask your worker.")] }) },
  homeRota: { name: "Home jobs for the week", make: () => ({ title: "My home jobs this week", intro: "Small jobs often are easier than one big clean. Tick each one when it's done.",
    blocks: [T("This week", ["Job", ...DAYS], [["Tidy my room", ...Array(7).fill("")], ["Washing (laundry)", ...Array(7).fill("")], ["Clean my things in the kitchen", ...Array(7).fill("")], ["Cook a meal", ...Array(7).fill("")], ["", ...Array(7).fill("")]]),
      C("House rules to remember", ["Keep shared spaces clean after I use them", "Tell staff about repairs", "Quiet at night"]), Ln("One meal I want to learn to cook", [""])] }) },
  journeyPlan: { name: "Journey plan", make: () => ({ title: "My journey plan", intro: "Plan it before the day. Keep a photo of this on your phone.",
    blocks: [Ln("Where and when", ["From:", "To:", "Date:", "I need to be there by:", "Time to leave:"]), T("The journey", ["Bus or train", "Get on at", "Get off at", "Time"], empty(2, 4)),
      B("Take with me", ["Bus pass or money for the fare", "Phone, charged", "The address of where I am going", "Any letter about the appointment"]),
      M("If I get lost", "Stay calm. Ask the driver or someone at the stop. Ring your worker or the place you are going to say you will be late.")] }) },
  readBill: { name: "Reading a bill", make: (f) => ({ title: "What this bill says", intro: "Read the bill together, then fill this in.",
    blocks: [Ln("The bill", ["Who it is from:", "Account number:", "How much:", "Pay by:", "Is it an estimate? (yes or no)"]),
      C("Ask about a cheaper bill", ["Council tax reduction (on a low income or benefits)", "Single person discount (if I live alone)", "A payment plan I can afford", "A cheaper tariff or help scheme from the supplier"]),
      M("What this means", "Council tax is a priority bill. So are gas and electric, if you pay for those yourself. If you can't pay, tell them early and ask for a payment plan. Look at your budget too."), S(f.serviceId)] }) },
  enrol: { name: "Ready to enrol", make: (f) => ({ title: "Ready to start my course", intro: "What to sort out before you enrol.",
    blocks: [Ln("My course", ["Course:", "Where:", "Start date:", "Enrolment day:"]), B("What to bring to enrol", ["ID", "Proof of address", "Benefit letter (the course may be free)", "Any certificates"]),
      C("Before the start date", ["Plan the journey", "Ask about a maths and English check", "Ask about help with costs (books, travel)"]), Q("Questions to ask the college", ["Is it free for me?", "What days and times is it?", "Is there help if I find reading or writing hard?"]), S(f.serviceId)] }) },
  review: { name: "Review sheet", make: (f) => ({ title: `${f.first}'s review`, intro: "We look at each area together. Your view goes in your own words.",
    blocks: [T("Area by area", ["Area", "My view (my words)", "What changed", "Score now"], empty(4, 4)), T("New targets", ["What", "Who", "By when"], empty(3, 3)),
      Ln("Signed", ["Resident:", "Worker:", "Date:"]), M("What this means", "The full plan and risk assessment are on the plan screen. This sheet is what we agreed today.")] }) },
  appt: { name: "Appointment: before, during, after", make: (f) => ({ title: "My appointment", intro: "Fill in before, during and after. Keep the letter safe.",
    blocks: [Ln("Before", ["Date and time:", "Where:", "Who with:", "Time to leave:"]), B("What to bring", ["The appointment letter", "ID", "A list of any medicine", "Bus pass or fare"]),
      Ln("Questions I want to ask", ["1.", "2.", "3."]), Ln("During", ["Who I saw (name and job):", "What they said:"]), Ln("After", ["What was agreed:", "Next date:", "How I felt:"]),
      C("Proof to keep", ["Photo of the appointment letter", "Outcome letter, prescription or next appointment card"]), S(f.serviceId)] }) },
  general: { name: "My goal and next steps", make: (f) => ({ title: "My goal and next steps", intro: "What we are working on, and what happens next.",
    blocks: [Ln("My goal", [""], [f.goal]), Ln("Last time we agreed", [""], [f.last]), Ln("Next steps", ["1.", "2.", "3."]), Ln("Who does what, by when", [""]), S(f.serviceId)] }) },
};

// The risk areas (SD-9 and the focus words) to kinds. Order matters: "Mental health" before "health", "Money and rent" before "housing".
const BY_AREA = [
  [/^review session\b/i, ["review"]], // a session type (server: typeArea) comes first, before any topic words
  [/^accompanied appointment\b/i, ["appt", "journeyPlan"]],
  [/council tax|\bgas\b|electric|energy (bill|supplier|company)|utilit|water bill|\bmeters?\b|^bills?\b/i, ["readBill", "bills"]],
  [/money|debt|rent|arrear|budget|bill|loan|financ/i, ["budget", "bills"]],
  [/mental|mood|anxi|depress|wellbeing|stress|self.?harm|suicid/i, ["coping", "goodBad"]],
  [/\bletters?\b|\bpost\b|paperwork|\bmail\b/i, ["oneLetter", "letterMeans"]],
  [/benefit|universal credit|\buc\b|housing|tenan|evict|homeless|move.?on|licence|council/i, ["letter", "letterMeans"]],
  [/physical|health|\bgp\b|doctor|medic|dental|dentist/i, ["gpReg", "gpAppt", "meds"]],
  [/educat|college|course|\bclass(es)?\b|\blearn(?!ing (disab|diffic))|qualif|\bstud(y|ies|ying)\b|maths|universit|enrol/i, ["course", "enrol"]],
  [/work|job|employ|training|\bcv\b/i, ["course", "cv", "interview"]],
  [/drug|alcohol|drink|substance|addict|recovery/i, ["firstAppt", "goalsCard"]],
  [/safe|abuse|domestic|violence|exploit|harm|threat/i, ["safetyPlan"]],
  [/famil|relationship|partner|\bchild|\bkids?\b|\bsons?\b|daughter|\bmum\b|\bdad\b|\bparent|brother|sister|boundar|contact with|keep(ing)? in touch|calls? home/i, ["contactPlan"]],
  [/isolat|social|lonel|friend|group|football|communit|activit|hobb|\bgym\b|sport|faith|church|mosque|temple|volunteer/i, ["tryThings"]],
  [/online|internet|e-?mail|\bapps?\b|password|scam|digital|smartphone|computer|laptop|wi-?fi|phone (and online )?skills/i, ["onlineSafe"]],
  [/daily living|\bclean|laundry|washing|cook|tidy|house rules|\broom\b|kitchen|hygiene|life skills/i, ["homeRota"]],
  [/travel|bus pass|\bbus(es)?\b|journey|transport|getting around|\btrains?\b|\btram\b/i, ["journeyPlan"]],
];
// The kind the worker asked for in their own words ("make a coping plan"): a kind's name first, then the topic words.
const NAME_KEY = (n) => n.toLowerCase().replace(/\b(card|sheet|list|chart|checklist|template|worksheet|practice)\b/g, "").replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ").trim();
export const pickKind = (text) => { const t = String(text ?? "").toLowerCase();
  return Object.entries(KINDS).find(([, k]) => NAME_KEY(k.name).length > 3 && t.includes(NAME_KEY(k.name)))?.[0] ?? kindsFor(t)[0]; };
export const kindsFor = (area) => BY_AREA.find(([re]) => re.test(String(area ?? "")))?.[1] ?? ["general"];

// Which guide step each sheet goes with: the main one on the "do it together" step, the others on the steps around it.
export function stepsFor(kinds, steps = []) {
  const n = steps.length, mid = n > 2 ? steps.map((_, i) => i).slice(1, -1) : steps.map((_, i) => i);
  const doIt = mid.find((i) => /together|chase|referral|do one/i.test(steps[i]?.title ?? "")) ?? mid.at(-1) ?? 0;
  const order = [doIt, ...mid.filter((i) => i !== doIt).reverse()];
  return kinds.map((_, k) => order[k % order.length] ?? 0);
}

// The template for one kind, from code only.
export function template(kind, f = {}) {
  const k = KINDS[kind] ?? KINDS.general;
  const f2 = { first: "My", goal: "", last: "", file: "", serviceId: "", ...f };
  return { kind: KINDS[kind] ? kind : "general", name: k.name, ...k.make(f2), howTo: howTo(KINDS[kind] ? kind : "general"), source: "template", translation: null, dropped: 0 };
}

// The AI's version, checked: the template's blocks in the template's order; only the words change. Tables keep the template's
// rows (prefilled by code from the file), so the AI never fills in figures. Services only from the directory, never from the AI.
const SCORE = /\b(?:risk|score)\w*\s*:?\s*\d+\s*\/\s*10\b|\b\d+\s*\/\s*10\b/gi;
export function checkMaterial(ai, tpl, services = [], language = "") {
  let dropped = 0;
  // An amount of money the AI wrote that is not already on the template (from the file) is taken out: "£" stays as a gap to fill in.
  const known = JSON.stringify(tpl), money = (t) => t.replace(/£\s?\d[\d,]*(?:\.\d\d)?/g, (x) => (known.includes(x) ? x : "£"));
  const c = (t, n = 200) => { const r = cleanText(money(String(t ?? "").replace(SCORE, "")), services, n); dropped += r.dropped; return r.text; };
  const list = (a, n = 8) => (Array.isArray(a) ? a : []).slice(0, n).map((x) => c(x, 160)).filter(Boolean);
  const block = (b, x, keep) => {
    if (!x || x.type !== b.type || b.type === "service") return keep ? b : null;
    const out = { ...b, heading: c(x.heading, 80) || b.heading };
    if (["checklist", "bring", "questions"].includes(b.type)) out.items = list(x.items).length ? list(x.items) : b.items;
    if (b.type === "lines") out.items = Array.isArray(x.items) && x.items.length === b.items.length ? x.items.map((s, i) => c(s, 80) || b.items[i]) : b.items;
    if (b.type === "table") out.cols = Array.isArray(x.cols) && x.cols.length === b.cols.length ? x.cols.map((s, i) => c(s, 40) || b.cols[i]) : b.cols;
    if (b.type === "means") out.text = c(x.text, 400) || b.text;
    return out;
  };
  if (!ai || !Array.isArray(ai.blocks)) return tpl;
  const en = { title: c(ai.title, 80) || tpl.title, intro: c(ai.intro, 300) || tpl.intro, blocks: tpl.blocks.map((b, i) => block(b, ai.blocks[i], true)) };
  const tr = ai.translation, lang = String(tr?.language ?? "").trim().slice(0, 30);
  const translation = language && lang && !/^english$/i.test(lang) && Array.isArray(tr.blocks)
    ? { language: lang, title: c(tr.title, 120), intro: c(tr.intro, 400), blocks: en.blocks.map((b, i) => block(b, tr.blocks[i], false)) } : null;
  return { ...tpl, ...en, source: "ai", translation, dropped };
}

// All the sheets for today's guide. Never throws: a failed or missing AI answer leaves the template.
// f: { area (focus and risk words), steps (the guide's), services (picked from the directory), first, goal, last, file, language,
// person (personal.js sheetFacts: what on their file makes the sheet fit them) }.
// askFn(kind, template) gives the AI's HANDOUT answer for that kind.
export async function makeMaterial(f, askFn = null) {
  // f.kinds: sheets picked by id (Write your own, checked against KINDS); otherwise the focus words pick them.
  const picked = (f.kinds ?? []).filter((k) => KINDS[k]), kinds = picked.length ? picked : [...new Set([...kindsFor(f.area), ...(f.also ? kindsFor(f.also).filter((k) => k !== "general").slice(0, 1) : [])])], at = stepsFor(kinds, f.steps), serviceId = f.services?.[0]?.id ?? "";
  return Promise.all(kinds.map(async (kind, i) => {
    const tpl = { ...template(kind, { ...f, serviceId }), id: `${kind}-${i}`, step: at[i] };
    if (!askFn) return personalise(tpl, f.person, i === 0);
    let m = tpl;
    try { m = checkMaterial(await askFn(kind, tpl), tpl, f.services ?? [], f.language ?? ""); } catch { /* the template stays */ }
    return personalise(m, f.person, i === 0);
  }));
}

// The label every sheet carries.
export const sourceLabel = (m) => (m.source === "ai" ? "AI-made, check before use" : "Pathway template");

// ---------- Drawing ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
// Where a filled-in value is kept: "b.r.c" for a table cell, "b.i" for a line or a tick.
export const cellKey = (b, r, c) => `${b}.${r}.${c}`;
// The value in a cell or line: what was filled in, else what the sheet already had.
const valueOf = (fill, key, given) => (fill && key in fill ? fill[key] : given ?? "");

// The sheet as HTML. mode: "view" (read), "fill" (empty cells and lines become inputs), "edit" (every text is a box).
// services: the directory entries the guide picked (the only source of a service's details). serviceHtml: how the page draws one.
// first: who it is for. icon(name, size): the page's icons (shell.js); none on the server.
const ICON = { lines: "note", table: "grid", checklist: "todo", bring: "briefcase", questions: "help", means: "info", service: "staff" };
const SAFE = /unsafe|danger|lost|hurt|999/i; // a "means" box about staying safe gets the lifebuoy and stands out
export function sheetHtml(m, { fill = {}, mode = "view", services = [], serviceHtml = null, idp = "mt", first = "", icon = () => "" } = {}) {
  const tr = m.translation, two = (en, other, tag = "span") => (other && other !== en ? `<${tag} class="mt-other" dir="auto">${esc(other)}</${tag}><${tag} class="mt-en" lang="en">${esc(en)}</${tag}>` : `<${tag}>${esc(en)}</${tag}>`);
  const ed = (path, v, label, rows = 1) => (rows > 1 ? `<textarea class="mt-edit" data-edit="${path}" rows="${rows}" aria-label="${esc(label)}">${esc(v)}</textarea>` : `<input class="mt-edit" data-edit="${path}" value="${esc(v)}" aria-label="${esc(label)}">`);
  const txt = (path, en, other, label, tag, rows) => (mode === "edit" ? ed(path, en, label, rows) : two(en, other, tag));
  const input = (key, v, label) => `<input class="mt-in" id="${idp}-${key.replace(/\./g, "-")}" data-fill="${key}" value="${esc(v)}" aria-label="${esc(label)}">`;
  const body = m.blocks.map((b, bi) => {
    const o = tr?.blocks?.[bi], safe = b.type === "means" && SAFE.test(`${b.heading} ${b.text}`);
    const ico = `<span class="mt-ico" aria-hidden="true">${icon(safe ? "lifebuoy" : ICON[b.type], 20)}</span>`;
    const h = b.type === "service" ? "" : `<h3>${ico}<span class="mt-h">${txt(`${bi}.heading`, b.heading, o?.heading, "Heading")}</span></h3>`;
    if (b.type === "service") {
      const s = services.find((x) => x.id === b.serviceId);
      return `<section class="mt-block mt-service"><h3>${ico}<span class="mt-h">${esc(b.heading)}</span></h3>${s ? `<div class="mt-svc">${serviceHtml ? serviceHtml(s) : `<div><b>${esc(s.name)}</b>${s.phone ? ` · ${esc(s.phone)}` : ""}${s.website ? ` · ${esc(s.website)}` : ""}</div>`}</div>` : `<p class="muted">Ask your worker. No service is in the directory for this yet.</p>`}</section>`;
    }
    if (b.type === "means") return `<section class="mt-block mt-means${safe ? " mt-safe" : ""}">${h}${mode === "edit" ? ed(`${bi}.text`, b.text, b.heading, 3) : two(b.text, o?.text, "p")}</section>`;
    if (b.type === "table") {
      const head = `<tr>${b.cols.map((c, ci) => `<th scope="col">${txt(`${bi}.cols.${ci}`, c, o?.cols?.[ci], "Column")}</th>`).join("")}</tr>`;
      const rows = b.rows.map((row, ri) => `<tr>${row.map((cell, ci) => { const k = cellKey(bi, ri, ci), v = valueOf(fill, k, cell);
        return `<td>${mode === "fill" && (!cell || k in fill || ci > 0) ? input(k, v, `${b.cols[ci]}${row[0] ? `, ${row[0]}` : `, row ${ri + 1}`}`) : v ? esc(v) : '<span class="mt-gap" aria-label="empty"></span>'}</td>`; }).join("")}</tr>`).join("");
      return `<section class="mt-block">${h}<div class="mt-scroll"><table class="mt-table"><thead>${head}</thead><tbody>${rows}</tbody></table></div></section>`;
    }
    if (b.type === "lines") return `<section class="mt-block mt-lineset">${h}<div class="mt-lines">${b.items.map((l, i) => { const k = `${bi}.${i}`, v = valueOf(fill, k, b.values?.[i]);
      return `<div class="mt-line${l ? "" : " mt-nolbl"}">${l || mode === "edit" ? `<span class="mt-lbl">${txt(`${bi}.items.${i}`, l, o?.items?.[i], "Line label")}</span>` : ""}${mode === "fill" ? input(k, v, l || b.heading) : `<span class="mt-val">${v ? esc(v) : ""}</span>`}</div>`; }).join("")}</div></section>`;
    const tick = b.type === "checklist";
    return `<section class="mt-block mt-${b.type}">${h}<ul class="mt-list${tick ? " mt-ticks" : ""}">${b.items.map((it, i) => { const k = `${bi}.${i}`;
      if (mode === "edit") return `<li>${ed(`${bi}.items.${i}`, it, "Item")}</li>`;
      if (tick && mode === "fill") return `<li><label><input type="checkbox" data-fill="${k}"${fill[k] ? " checked" : ""}> ${two(it, o?.items?.[i])}</label></li>`;
      return `<li>${tick ? `<span class="mt-box${fill[k] ? " on" : ""}" aria-label="${fill[k] ? "ticked" : "not ticked"}"></span>` : ""}${two(it, o?.items?.[i])}</li>`; }).join("")}</ul></section>`;
  }).join("");
  return `<article class="mt-sheet${m.bigPrint ? " mt-large" : ""}" aria-labelledby="${idp}-title">
    <header class="mt-head"><div class="mt-tags"><span class="mt-badge ${m.source === "ai" ? "ai" : ""}">${m.source === "ai" ? icon("warn", 16) : ""}${esc(sourceLabel(m))}${m.edited ? " · changed by the worker" : ""}</span>${first ? `<span class="mt-for">${icon("person", 16)}For ${esc(first)}</span>` : ""}</div>
    <h2 id="${idp}-title" tabindex="-1">${txt("title", m.title, tr?.title, "Title", "span")}</h2>
    ${tr ? `<div class="muted">${tr.machine ? `The key point in ${esc(tr.language)}, machine-translated: check it with the interpreter.` : `In ${esc(tr.language)}, with English underneath.`}</div>` : ""}
    <div class="mt-intro">${txt("intro", m.intro, tr?.intro, "Intro", "p", 2)}</div></header>${body}${m.howTo ? `<section class="mt-block mt-howto"><h3><span class="mt-ico" aria-hidden="true">${icon("person", 20)}</span><span class="mt-h">For the worker</span></h3><ul class="mt-list"><li><b>Say:</b> “${esc(m.howTo.say)}”</li><li><b>Try:</b> ${esc(m.howTo.try)}</li><li><b>If it's too much:</b> ${esc(m.howTo.easier)}</li><li><b>It helped if:</b> ${esc(m.howTo.sign)}</li></ul></section>` : ""}${m.about ? `<p class="muted mt-about">${esc(m.about)}</p>` : ""}</article>`;
}

// An edit from the page: "title", "intro", "2.heading", "2.items.1", "2.cols.0", "2.text". Returns a new sheet.
export function applyEdit(m, path, value) {
  const out = structuredClone(m), v = String(value ?? "").slice(0, 400), p = path.split(".");
  if (p.length === 1 && (p[0] === "title" || p[0] === "intro")) out[p[0]] = v;
  else if (out.blocks[+p[0]]) { const b = out.blocks[+p[0]]; if (p.length === 2 && ["heading", "text"].includes(p[1])) b[p[1]] = v; else if (p.length === 3 && Array.isArray(b[p[1]]) && +p[2] < b[p[1]].length) b[p[1]][+p[2]] = v; }
  out.edited = true;
  out.translation = null; // the other language no longer matches the worker's words
  return out;
}

// The sheet as PDF blocks (public/pdfwrite.js makePdf), in English, with what was filled in exactly as typed.
export function sheetBlocks(m, { fill = {}, services = [], first = "" } = {}) {
  const out = [{ h1: m.title }, { p: `${sourceLabel(m)}${first ? ` · For ${first}` : ""}`, muted: true }, { p: m.intro }];
  m.blocks.forEach((b, bi) => {
    if (b.type === "service") { const s = services.find((x) => x.id === b.serviceId); out.push({ h2: b.heading, band: "soft" }, { p: s ? [s.name, s.phone, s.website].filter(Boolean).join("  ·  ") : "Ask your worker." }); return; }
    out.push({ h2: b.heading, band: "soft" });
    if (b.type === "means") return out.push({ p: b.text, bold: SAFE.test(`${b.heading} ${b.text}`) });
    if (b.type === "table") return out.push({ table: [b.cols, ...b.rows.map((row, ri) => row.map((cell, ci) => valueOf(fill, cellKey(bi, ri, ci), cell) || " "))] });
    if (b.type === "lines") return b.items.forEach((l, i) => out.push({ p: `${l ? `${l} ` : ""}${valueOf(fill, `${bi}.${i}`, b.values?.[i]) || "______________________________"}` }));
    if (b.type === "checklist") return out.push({ table: [["", "Item"], ...b.items.map((it, i) => [fill[`${bi}.${i}`] ? "Yes" : { box: true }, it])], widths: [30, 469] });
    b.items.forEach((it) => out.push({ p: `- ${it}` }));
  });
  if (m.howTo) out.push({ h2: "For the worker", band: "soft" }, { p: `Say: "${m.howTo.say}"` }, { p: `Try: ${m.howTo.try}` }, { p: `If it's too much: ${m.howTo.easier}` }, { p: `It helped if: ${m.howTo.sign}` });
  if (m.about) out.push({ p: m.about, muted: true });
  return out;
}

// After the filled-in copy is saved to Proofs: what was typed is kept as typed, and that step's proof is ticked (live.proof by step).
export function keepFilled(saved, m, fill, proofName) {
  (saved.matFill ??= {})[m.id] = { ...fill };
  ((saved.live ??= { at: 0, out: {}, caps: [] }).proof ??= {})[m.step] = proofName;
  return saved;
}
