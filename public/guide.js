// Services directory and Session guide: the rules, shared by the server, the page and the tests. Pure: no files, no network.
// The directory is the only place a service, phone number or web address can come from. The AI (GUIDE) names services by id only.

export const AREAS = ["Birmingham", "West Midlands", "National"];
export const REFER = [["self", "Self-referral"], ["worker", "Worker referral"], ["gp", "Through the GP"]];
export const STALE_DAYS = 183; // about 6 months

// Each topic: what it is called, which risk or focus words point to it, and the standard steps used when the AI is off or fails.
// shortcut: risks are matched by words, so a risk named oddly gets the general guide; add words here if that happens.
export const TOPICS = [
  { id: "drugs", label: "Drugs and alcohol", words: /drug|alcohol|drink|substance|addict|recovery|cgl/i,
    ask: ["How are things with drink or drugs this week?", "What would you like to be different?"], act: "ring the drug and alcohol service together, or fill in their self-referral form",
    bring: ["Any letters from the drug and alcohol service or GP"], expect: ["Most drug and alcohol services take self-referrals. The first contact is often a phone call or a drop-in, then an assessment.", "There can be a wait for an assessment. Ask how long."],
    problems: ["They may not want to talk about it today. That's OK: ask again next time.", "No phone credit: use your work phone or the office phone with them."], proof: ["Referral confirmation email or text", "Appointment letter"] },
  { id: "money", label: "Money and debt", words: /money|debt|rent|arrear|budget|bill|loan|finance/i,
    ask: ["What money worries do you have right now?", "Which bill or debt worries you most?"], act: "look at the letters together and ring the debt advice service",
    bring: ["Bank statements and any letters about debts or bills"], expect: ["Free debt advice services will ask about income, bills and who is owed.", "Getting help can take a few weeks. Keep paying rent while you wait."],
    problems: ["Letters may be lost: ask the person who sent them for a copy.", "No bank account: note it as a next step."], proof: ["Payment screenshot or receipt", "Letter from the debt advice service"] },
  { id: "benefits", label: "Benefits", words: /benefit|universal credit|\buc\b|pip|esa|housing benefit|jobcentre|sanction/i,
    ask: ["Are your benefits paid on time?", "Has anything changed, like a letter or a missed appointment?"], act: "check the online account or ring the benefit office together",
    bring: ["Benefit letters, the online account login (they type it, not you)"], expect: ["Benefit calls can have long waits. Ring early in the day.", "A decision can take weeks. Write down any reference number."],
    problems: ["They may not know their login: use the reset on the website with them.", "No ID: see ID and documents."], proof: ["Screenshot of the claim or journal entry", "Award letter"] },
  { id: "mental", label: "Mental health", words: /mental|mood|anxi|depress|wellbeing|stress/i,
    ask: ["How has your mood been this week?", "What has helped, even a little?"], act: "look at the options together and, if they want, ring the GP or a talking therapy service",
    bring: ["GP details and any letters from mental health services"], expect: ["Talking therapies often take self-referrals. There can be a wait.", "The GP can also refer and review medicine."],
    problems: ["They may feel too low to talk. Keep it short and kind.", "Missed appointments: help them set a reminder."], proof: ["Appointment letter or text", "Referral confirmation"] },
  { id: "physical", label: "Physical health and GP", words: /physical|health|gp|doctor|medic|dental|dentist/i,
    ask: ["Are you registered with a GP?", "Is there a health problem you want help with?"], act: "register with a GP or book an appointment together",
    bring: ["Proof of address and any NHS letters"], expect: ["Anyone can register with a GP. You do not need ID or proof of address, though it can help.", "Booking can need a call at 8am."],
    problems: ["The surgery may say they are full: ask for the reason in writing.", "No phone credit: use the office phone."], proof: ["GP registration text or letter", "Appointment text"] },
  { id: "immigration", label: "Immigration", words: /immigra|visa|asylum|home office|settled|status|right to/i,
    ask: ["Do you have the papers that show your status?", "Is there a date coming up, like a visa ending?"], act: "find a regulated immigration adviser and make contact together",
    bring: ["Home Office letters, BRP or eVisa details"], expect: ["Only a regulated adviser or solicitor can give immigration advice. Support workers must not.", "Free advice can have a waiting list."],
    problems: ["Papers may be lost: note it and tell the adviser.", "Language: ask for an interpreter."], proof: ["Letter or email from the adviser", "Appointment confirmation"] },
  { id: "housing", label: "Housing and move-on", words: /housing|tenan|move-on|move on|homeless|evict|licence/i,
    ask: ["Where would you like to live next?", "What needs to happen before you can move on?"], act: "look at the housing options together and start the application",
    bring: ["ID, proof of income and any housing letters"], expect: ["Council housing registers can take a long time.", "Keep the tenancy here going well: it helps any move-on."],
    problems: ["No ID: see ID and documents.", "Rent arrears can block an application: look at money first."], proof: ["Housing application reference", "Letter from the council"] },
  { id: "work", label: "Work and training", words: /work|job|employ|training|education|college|course|volunteer|cv/i,
    ask: ["What kind of work or course would you like?", "What has worked for you before?"], act: "look for one course or job together and start the application",
    bring: ["CV if they have one, any certificates"], expect: ["Courses often start at set times of year. Ask about the next start date.", "Some courses are free for people on benefits."],
    problems: ["Reading or writing may be hard: offer help, not to do it for them.", "No email address: set one up together."], proof: ["Application confirmation", "Certificate or enrolment letter"] },
  { id: "id", label: "ID and documents", words: /\bid\b|identity|passport|birth certificate|document|driving licen/i,
    ask: ["What ID do you have now?", "Which ID do you need first, and what for?"], act: "fill in the form for the missing ID together",
    bring: ["Any ID they have, even out of date"], expect: ["New ID usually costs money and takes weeks.", "Some services accept other papers while you wait."],
    problems: ["No money for the fee: ask your manager about help.", "No fixed address before: use this address."], proof: ["Copy of the application", "Payment receipt"] },
  { id: "safety", label: "Safety and domestic abuse", words: /safe|abuse|domestic|violence|exploit|harm|threat/i,
    ask: ["Do you feel safe here and when you go out?", "Is anyone making you feel scared?"], act: "talk through a safety plan and, if they want, ring the helpline together",
    bring: ["Nothing they would not want others to see"], expect: ["Helplines are free and can talk about options without pressure.", "They decide what happens next, unless someone is in danger."],
    problems: ["They may not be able to talk safely: agree a safe time and place.", "Never leave leaflets where someone could find them."], proof: ["A note of the call (no details that could put them at risk)"] },
  { id: "food", label: "Food and essentials", words: /food|hungry|essential|clothes|furniture|voucher|bank\b/i,
    ask: ["Do you have enough food until your next payment?", "What do you need most right now?"], act: "arrange a referral for food or essentials together",
    bring: ["Proof of address or benefit letter if asked"], expect: ["Food banks usually need a referral voucher.", "Help is short-term: look at money too."],
    problems: ["Opening times change: check before you go.", "Travel costs: plan the route together."], proof: ["Voucher or referral reference"] },
  { id: "language", label: "Language", words: /language|english|esol|interpret|translat/i,
    ask: ["Which language is easiest for you?", "Would you like English classes?"], act: "find an English class (ESOL) and sign up together",
    bring: ["ID and proof of address for enrolment"], expect: ["ESOL classes can have waiting lists and set start dates.", "Many are free for people on benefits."],
    problems: ["Use an interpreter for important things, not family or friends.", "Classes can be full: ask to go on the list."], proof: ["Enrolment letter or email"] },
];
export const topicName = (id) => TOPICS.find((t) => t.id === id)?.label ?? "";
// The topic a focus or risk is about, or "" when none fits.
export const topicOf = (text) => TOPICS.find((t) => t.words.test(String(text ?? "")))?.id ?? "";

// National services only, and only names and main websites we are sure of. Every one says "Check before use" until someone checks it.
const seed = (id, name, topics, website, phone = "") => ({ id, name, topics, area: "National", phone, website, address: "", hours: "", refer: ["self"], bring: "", expect: "", languages: "", lastChecked: "", checkedBy: "", notes: "", seeded: true });
export const SEED = [
  seed("samaritans", "Samaritans", ["mental", "safety"], "https://www.samaritans.org", "116 123"),
  seed("frank", "FRANK", ["drugs"], "https://www.talktofrank.com"),
  seed("citizens-advice", "Citizens Advice", ["money", "benefits", "housing", "work"], "https://www.citizensadvice.org.uk"),
  seed("stepchange", "StepChange Debt Charity", ["money"], "https://www.stepchange.org"),
  seed("shelter", "Shelter", ["housing"], "https://www.shelter.org.uk"),
  seed("nhs-111", "NHS 111", ["physical", "mental"], "https://111.nhs.uk", "111"),
  seed("nda-helpline", "National Domestic Abuse Helpline", ["safety"], "https://www.nationaldahelpline.org.uk"),
  seed("mind", "Mind", ["mental"], "https://www.mind.org.uk"),
];
// What to suggest when the directory has nothing local yet.
export const LOCAL_IDEAS = ["The local drug and alcohol service (for example CGL)", "Your local Citizens Advice", "The GP surgeries near your homes", "The council housing team", "Immigration advisers (regulated)"];

const fail = (m) => { throw Object.assign(new Error(m), { status: 400 }); };
const txt = (v, n = 300) => String(v ?? "").replace(/[\u0000-\u001F\u007F]+/g, " ").trim().slice(0, n);
const PHONE_OK = /^[0-9 +()-]{3,20}$/;
// One service as saved: checked and cut to size. Throws plain words when something is wrong.
export function cleanService(b = {}, { id, by = "", today = "" } = {}) {
  const name = txt(b.name, 120), topics = [...new Set((Array.isArray(b.topics) ? b.topics : String(b.topics ?? "").split(/[,;]/)).map((t) => String(t).trim()).map((t) => TOPICS.find((x) => x.id === t || x.label.toLowerCase() === t.toLowerCase())?.id).filter(Boolean))];
  const area = AREAS.find((a) => a.toLowerCase() === txt(b.area).toLowerCase()) ?? "", phone = txt(b.phone, 20);
  let website = txt(b.website, 200);
  if (!name) fail("Give the service a name.");
  if (!topics.length) fail(`Pick at least one topic for ${name}.`);
  if (!area) fail(`Say where ${name} works: Birmingham, West Midlands or National.`);
  if (phone && !PHONE_OK.test(phone)) fail(`The phone number for ${name} should only have numbers and spaces.`);
  if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;
  if (website && !/^https?:\/\/[\w-]+(\.[\w-]+)+([/?#][^\s<>"]*)?$/i.test(website)) fail(`The website for ${name} does not look right.`);
  const refer = (Array.isArray(b.refer) ? b.refer : String(b.refer ?? "").split(/[,;]/)).map((x) => String(x).trim().toLowerCase())
    .map((x) => REFER.find(([k, l]) => k === x || l.toLowerCase() === x || (k === "gp" && /gp/.test(x)) || (k === "self" && /self/.test(x)) || (k === "worker" && /worker|professional|agency/.test(x)))?.[0]).filter(Boolean);
  const checked = b.lastChecked && /^\d{4}-\d{2}-\d{2}$/.test(b.lastChecked) && (!today || b.lastChecked <= today) ? b.lastChecked : "";
  return { id: id || b.id || `svc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, name, topics, area, phone, website, address: txt(b.address, 200), hours: txt(b.hours, 200),
    refer: [...new Set(refer)], bring: txt(b.bring), expect: txt(b.expect, 500), languages: txt(b.languages, 200), lastChecked: checked, checkedBy: checked ? txt(b.checkedBy, 80) || by : "", notes: txt(b.notes, 500), seeded: !!b.seeded && !checked };
}
// The warning on a service, or "" when it was checked in the last 6 months.
export const checkWarning = (s, today) => (!s.lastChecked ? "Check before use" : (Date.parse(today) - Date.parse(s.lastChecked)) / 864e5 > STALE_DAYS ? "Check this is still right" : "");
// Up to n services for a topic, nearest first (the home's area, then West Midlands, then National).
export function pickServices(list, topic, area = "Birmingham", n = 3) {
  const rank = (s) => (s.area === area ? 0 : s.area === "West Midlands" ? 1 : s.area === "National" ? 2 : 9);
  return (topic ? list.filter((s) => s.topics.includes(topic) && rank(s) < 9) : []).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).slice(0, n);
}

// ---------- The guide ----------
// Phone numbers, web addresses and emails. In the AI's words each must be one from the picked services, or it is taken out.
const NUM = /(?:\+?\d[\d ()-]{1,}\d)/g, WEB = /\b(?:https?:\/\/|www\.)[^\s<>"]+|\b[\w.-]+@[\w-]+\.[\w.]+\b|\b[\w-]+\.(?:org|com|co|gov|nhs|net|uk)(?:\.uk)?\b[^\s<>"]*/gi;
const digits = (s) => String(s).replace(/\D/g, "");
export function cleanText(t, allowed = [], n = 300) {
  const phones = allowed.map((s) => digits(s.phone)).filter(Boolean), webs = allowed.map((s) => s.website.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")).filter(Boolean);
  let dropped = 0;
  const out = String(t ?? "").slice(0, n)
    .replace(WEB, (m) => (webs.some((w) => m.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/[/.,;:)]+$/, "") === w) ? m : (dropped++, "")))
    .replace(NUM, (m) => (digits(m).length < 3 || digits(m) === "999" || phones.includes(digits(m)) ? m : (dropped++, "")))
    .replace(/\(\s*\)|\s{2,}/g, " ").replace(/\s+([.,;:])/g, "$1").trim();
  return { text: out, dropped };
}
// The AI's guide, checked: services only by directory id (from the ones it was given), no phone or link that is not theirs,
// 3 to 6 steps. Anything missing comes from the standard template. Safety is never the AI's: the page always adds it from code.
export function checkGuide(ai, { services = [], fallback }) {
  let dropped = 0;
  const pick = (ai?.services ?? []).map((x) => ({ s: services.find((s) => s.id === x?.id), why: x?.why })).filter((x) => x.s).filter((x, i, all) => all.findIndex((y) => y.s.id === x.s.id) === i).slice(0, 3);
  const ids = pick.map((x) => x.s.id), allowed = pick.map((x) => x.s);
  const clean = (t, n) => { const c = cleanText(t, allowed, n); dropped += c.dropped; return c.text; };
  const list = (a, n = 6) => (Array.isArray(a) ? a : []).map((x) => clean(x, 200)).filter(Boolean).slice(0, n);
  const steps = (Array.isArray(ai?.steps) ? ai.steps : []).map((x) => ({ title: clean(x?.title, 100), say: clean(x?.say, 300), do: clean(x?.do, 300), ifNo: clean(x?.ifNo, 300), done: clean(x?.done, 200), serviceId: ids.includes(x?.serviceId) ? x.serviceId : "" }))
    .filter((x) => x.title && (x.say || x.do)).slice(0, 6);
  const ok = steps.length >= 3, or = (k) => { const l = list(ai?.[k]); return l.length ? l : fallback[k]; };
  const out = { source: ok ? "ai" : "template", before: or("before"), bring: or("bring"), steps: ok ? steps.map((x) => ({ ...x, done: x.done || x.title })) : fallback.steps,
    questions: or("questions"), capture: clean(ai?.capture, 200) || fallback.capture, expect: or("expect"), problems: or("problems"), proof: or("proof"),
    services: pick.length ? pick.map((x) => ({ id: x.s.id, why: clean(x.why, 160) })) : fallback.services };
  return { ...out, dropped };
}

// The standard guide, from code only. input: { topic, focus, score, goal, week, last: { text, status } }, services: the picked ones.
export function fallbackGuide(input = {}, services = []) {
  const t = TOPICS.find((x) => x.id === input.topic), focus = txt(input.focus, 100) || t?.label || "today's focus", about = (t?.label ?? focus).toLowerCase(), svc = services[0];
  const last = input.last?.text ? txt(input.last.text, 160).replace(/[.!\s]+$/, "") : "";
  const steps = [
    last ? { title: "Check last time's step", say: `Ask: "Last time we agreed: ${last}. How did it go?"`, do: input.last.status === "done" ? "Say well done. Ask what helped." : "If it didn't happen, ask what got in the way. No blame.", ifNo: "That's OK. Agree if it still matters, and when to try again.", done: `Checked last time's step: ${last}.`, serviceId: "" }
      : { title: "Start with how they are", say: `Ask: "How are things with ${about} this week?"`, do: "Listen. Write down anything they say in their own words.", ifNo: "That's OK. Ask what would make today useful for them.", done: `Talked about how things are with ${about}.`, serviceId: "" },
    { title: "Ask what they want", say: `Ask: "${t?.ask[1] ?? "What would you like to be different?"}"`, do: "Write their answer in their own words, in quotes.", ifNo: "If they are not ready, say that's fine and you can come back to it next time.", done: `Asked what they want to change about ${about}.`, serviceId: "" },
    { title: "Look at who can help", say: svc ? `Say: "${svc.name} can help with this. Shall we look at it together?"` : "Say: \"Let's look at who could help with this.\"", do: svc ? `Show them the details under Who to use. Explain how to refer${svc.refer?.length ? ` (${svc.refer.map((k) => REFER.find((r) => r[0] === k)?.[1].toLowerCase()).filter(Boolean).join(" or ")})` : ""}.` : "Ask your manager which service to use. No service is in Settings → Services for this yet.", ifNo: "Leave the details with them, in case they change their mind.", done: svc ? `Looked at ${svc.name} together.` : "Talked about who could help.", serviceId: svc?.id ?? "" },
    { title: "Do one thing together", say: `Ask: "Shall we do it now, while I'm here?"`, do: `Do together: ${t?.act ?? "one small step they choose"}. Let them do as much as they can.`, ifNo: "Agree a day to do it, and write it as a next step.", done: `Did one step together on ${about}.`, serviceId: svc?.id ?? "" },
    { title: "Agree the next step", say: "Ask: \"What will you do next, and by when?\"", do: "Write the next step: what, who and by when. Save any proof.", ifNo: "Agree to talk about it again next session.", done: "Agreed the next step: what, who and by when.", serviceId: "" },
  ];
  return {
    source: "template",
    before: [`Read last week's note and the ${about} part of the risk assessment${input.score ? ` (scored ${input.score}/10)` : ""}.`, ...(input.goal ? [`Check the plan goal: ${txt(input.goal, 160)}`] : []), "Check the service details below are still right."],
    bring: [...(t?.bring ?? ["Any letters about this"]), "Your work phone, charged, with credit"],
    steps, questions: t?.ask ?? ["How are things this week?", "What would you like to work on?"],
    capture: `What they want to change about ${about}, in their own words.`,
    expect: t?.expect ?? ["Things can take time. Small steps count."], problems: t?.problems ?? ["No ID or no phone credit can slow things down. Note it as a next step."],
    proof: t?.proof ?? ["A letter, screenshot or text that shows the step happened"],
    services: services.map((s) => ({ id: s.id, why: "" })), dropped: 0,
  };
}

// Ask the AI for the guide; if it is off, fails or gives too little, the standard guide is used. Never throws.
export async function makeGuide(input, services, askFn) {
  const fallback = fallbackGuide(input, services);
  const forAi = services.map((s) => ({ id: s.id, name: s.name, area: s.area, topics: s.topics.map(topicName), refer: s.refer.map((k) => REFER.find((r) => r[0] === k)?.[1]), bring: s.bring, expect: s.expect, languages: s.languages }));
  try {
    const ai = await askFn("GUIDE", `INPUT: ${JSON.stringify({ topic: topicName(input.topic) || "General", focus: input.focus, score: input.score ?? null, goal: input.goal ?? "", week: input.week ?? null, last: input.last ?? null })}\nSERVICES (the only ones you may name, by id): ${JSON.stringify(forAi)}`);
    return checkGuide(ai, { services, fallback });
  } catch { return fallback; }
}

// "What we did" starter: only the steps the worker ticked, in order. Nothing else is added.
export const starterText = (steps = [], ticked = []) => steps.filter((_, i) => ticked.map(Number).includes(i)).map((s) => `- ${s.done || s.title}`).join("\n");

// Always on the guide, never from the AI.
export const SAFETY = ["They say someone is hurting them, threatening them or making them do things.", "They talk about ending their life or hurting themselves.", "A child or another adult may be at risk.", "They seem very unwell, very drunk or high, or may have overdosed."];
