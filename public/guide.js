// Services directory and Session guide: the rules, shared by the server, the page and the tests. Pure: no files, no network.
// The directory is the only place a service, phone number or web address can come from. The AI (GUIDE) names services by id only.

import { askAbout } from "./voice.js";

export const AREAS = ["Birmingham", "West Midlands", "National"];
export const REFER = [["self", "Self-referral"], ["worker", "Worker referral"], ["gp", "Through the GP"]];
export const STALE_DAYS = 183; // about 6 months

// Each topic: what it is called, which risk or focus words point to it, and the standard steps used when the AI is off or fails.
// shortcut: risks are matched by words, so a risk named oddly gets the general guide; add words here if that happens.
export const TOPICS = [
  { id: "drugs", label: "Drugs and alcohol", words: /drug|alcohol|drink|substance|addict|recovery|cgl/i,
    ask: ["How are things with drink or drugs this week?", "What would you like to be different?"], act: "ring the drug and alcohol service together, or fill in their self-referral form",
    bring: ["Any letters from the drug and alcohol service or GP"], expect: ["Most drug and alcohol services take self-referrals. The first contact is often a phone call or a drop-in, then an assessment.", "There can be a wait for an assessment. Ask how long."],
    problems: ["They may not want to talk about it today. That's OK: ask again next time.", "No phone credit: use your work phone or the office phone with them."], proof: ["Referral confirmation email or text", "Appointment letter"],
    know: ["Support, not treatment: no medical advice, doses, detox or cutting-down plans, and no diagnosis. That is for the GP or the service.", "Drugs and alcohol share this guide: the same services usually help with both.", "Recovery is their own. Small changes count, and slips happen: no blame."],
    look: ["The local drug and alcohol service", "Mutual aid groups (for example AA, NA or SMART Recovery)", "Harm reduction services, like needle exchange or naloxone"] },
  { id: "money", label: "Money and debt", words: /money|debt|rent|arrear|budget|loan|finance/i, // bills are their own topic (below)
    ask: ["What money worries do you have right now?", "Which bill or debt worries you most?"], act: "look at the letters together and ring the debt advice service",
    bring: ["Bank statements and any letters about debts or bills"], expect: ["Free debt advice services will ask about income, bills and who is owed.", "Getting help can take a few weeks. Keep paying rent while you wait."],
    problems: ["Letters may be lost: ask the person who sent them for a copy.", "No bank account: note it as a next step."], proof: ["Payment screenshot or receipt", "Letter from the debt advice service"],
    know: ["Budgeting, rent and debt are all here. Gas, electric and council tax are under Bills and council tax.", "Rent and priority bills come first: they keep their home and heat on.", "Never borrow from a loan shark. If someone is pressuring them for money, that may be a safeguarding concern."],
    look: ["Free debt advice", "The council's rent or Housing Benefit team", "The bank, about a basic account"] },
  { id: "benefits", label: "Benefits", words: /benefit|universal credit|\buc\b|pip|esa|housing benefit|jobcentre|sanction/i,
    ask: ["Are your benefits paid on time?", "Has anything changed, like a letter or a missed appointment?"], act: "check the online account or ring the benefit office together",
    bring: ["Benefit letters, the online account login (they type it, not you)"], expect: ["Benefit calls can have long waits. Ring early in the day.", "A decision can take weeks. Write down any reference number."],
    problems: ["They may not know their login: use the reset on the website with them.", "No ID: see ID and documents."], proof: ["Screenshot of the claim or journal entry", "Award letter"],
    know: ["You help them get the facts, letters and questions ready. Only a benefits adviser gives advice on what to do.", "Write down dates, letters and reference numbers: an adviser needs them.", "Never guess what someone is entitled to."],
    look: ["A benefits adviser (for example Citizens Advice)", "The Jobcentre work coach", "The council's Housing Benefit team"] },
  { id: "mental", label: "Mental health", words: /mental|mood|anxi|depress|wellbeing|stress/i,
    ask: ["How has your mood been this week?", "What has helped, even a little?"], act: "look at the options together and, if they want, ring the GP or a talking therapy service",
    bring: ["GP details and any letters from mental health services"], expect: ["Talking therapies often take self-referrals. There can be a wait.", "The GP can also refer and review medicine."],
    problems: ["They may feel too low to talk. Keep it short and kind.", "Missed appointments: help them set a reminder."], proof: ["Appointment letter or text", "Referral confirmation"],
    know: ["Support, not treatment: no medical advice, doses, detox or cutting-down plans, and no diagnosis. That is for the GP or the service.", "If they talk about ending their life or hurting themselves, follow the safeguarding steps now.", "Listening and their own words matter more than fixing it today."],
    look: ["The GP", "Talking therapy (self-referral)", "Crisis lines", "Peer support and wellbeing groups"] },
  { id: "physical", label: "Physical health and GP", words: /physical|health|gp|doctor|medic|dental|dentist/i,
    ask: ["Are you registered with a GP?", "Is there a health problem you want help with?"], act: "register with a GP or book an appointment together",
    bring: ["Proof of address and any NHS letters"], expect: ["Anyone can register with a GP. You do not need ID or proof of address, though it can help.", "Booking can need a call at 8am."],
    problems: ["The surgery may say they are full: ask for the reason in writing.", "No phone credit: use the office phone."], proof: ["GP registration text or letter", "Appointment text"],
    know: ["Support, not treatment: no medical advice, doses, detox or cutting-down plans, and no diagnosis. That is for the GP or the service.", "Dental care is here too: an NHS dentist may have a waiting list.", "Help them get to the appointment and say what they want to say."],
    look: ["GP surgeries near your homes", "NHS dentists taking new patients", "The pharmacy, about medicine questions"] },
  { id: "immigration", label: "Immigration", words: /immigra|visa|asylum|home office|settled|status|right to/i,
    ask: ["Do you have the papers that show your status?", "Is there a date coming up, like a visa ending?"], act: "find a regulated immigration adviser and make contact together",
    bring: ["Home Office letters, BRP or eVisa details"], expect: ["Only a regulated adviser or solicitor can give immigration advice. Support workers must not.", "Free advice can have a waiting list."],
    problems: ["Papers may be lost: note it and tell the adviser.", "Language: ask for an interpreter."], proof: ["Letter or email from the adviser", "Appointment confirmation"],
    know: ["You help them get the facts, letters and questions ready. Only a regulated immigration adviser or solicitor gives advice on what to do.", "Help them write their questions down for the adviser, in their words.", "Never fill in Home Office forms or say what will happen."],
    look: ["Regulated immigration advisers", "Refugee and migrant support charities", "Law centres"] },
  { id: "housing", label: "Housing and move-on", words: /housing|tenan|move-on|move on|moving on|homeless|evict|licence/i,
    ask: ["Where would you like to live next?", "What needs to happen before you can move on?"], act: "look at the housing options together and start the application",
    bring: ["ID, proof of income and any housing letters"], expect: ["Council housing registers can take a long time.", "Keep the tenancy here going well: it helps any move-on."],
    problems: ["No ID: see ID and documents.", "Rent arrears can block an application: look at money first."], proof: ["Housing application reference", "Letter from the council"],
    know: ["You help them get the facts, letters and questions ready. Only a housing adviser gives advice on what to do.", "A good record here (rent paid, no warnings) helps any move-on.", "Any letter about ending the licence needs action that day: tell your manager."],
    look: ["The council housing options team", "A housing advice service", "Move-on and resettlement services"] },
  { id: "work", label: "Work and training", words: /work|job|employ|training|\bcv\b/i, // courses are Education; volunteering is Community
    ask: ["What kind of work or course would you like?", "What has worked for you before?"], act: "look for one course or job together and start the application",
    bring: ["CV if they have one, any certificates"], expect: ["Courses often start at set times of year. Ask about the next start date.", "Some courses are free for people on benefits."],
    problems: ["Reading or writing may be hard: offer help, not to do it for them.", "No email address: set one up together."], proof: ["Application confirmation", "Certificate or enrolment letter"],
    know: ["Volunteering can be a step into work: see Community and hobbies to find a place.", "A job they want lasts longer than one they are pushed into.", "Starting work can change benefits: help them check with an adviser first."],
    look: ["The Jobcentre work coach", "Employment support services", "A volunteering centre"] },
  { id: "id", label: "ID and documents", words: /\bid\b|identity|passport|birth certificate|document|driving licen|\bletters?\b|\bpost\b|paperwork|correspondence/i, // letters and post too
    ask: ["What ID do you have now?", "Which ID do you need first, and what for?"], act: "fill in the form for the missing ID together",
    bring: ["Any ID they have, even out of date"], expect: ["New ID usually costs money and takes weeks.", "Some services accept other papers while you wait."],
    problems: ["No money for the fee: ask your manager about help.", "No fixed address before: use this address."], proof: ["Copy of the application", "Payment receipt"],
    know: ["Letters and post are here too: one letter at a time.", "For legal or court letters, you help them get the facts, letters and questions ready. Only the right adviser gives advice on what to do.", "Keep copies, never originals, when sending papers."],
    look: ["The council (birth certificates, local letters)", "The passport or visa office", "An advice service, for letters they don't understand"] },
  { id: "safety", label: "Safety and domestic abuse", words: /safe|abuse|domestic|violence|exploit|harm|threat/i,
    ask: ["Do you feel safe here and when you go out?", "Is anyone making you feel scared?"], act: "talk through a safety plan and, if they want, ring the helpline together",
    bring: ["Nothing they would not want others to see"], expect: ["Helplines are free and can talk about options without pressure.", "They decide what happens next, unless someone is in danger."],
    problems: ["They may not be able to talk safely: agree a safe time and place.", "Never leave leaflets where someone could find them."], proof: ["A note of the call (no details that could put them at risk)"],
    know: ["They decide what happens next, unless someone is in danger now.", "If a child or another adult may be at risk, raise it: that is not their choice alone.", "Never leave anything written where someone who harms them could see it."],
    look: ["Domestic abuse services and helplines", "The police (999 in danger)", "Your safeguarding lead"] },
  { id: "food", label: "Food and essentials", words: /food|hungry|essential|clothes|furniture|voucher|bank\b/i,
    ask: ["Do you have enough food until your next payment?", "What do you need most right now?"], act: "arrange a referral for food or essentials together",
    bring: ["Proof of address or benefit letter if asked"], expect: ["Food banks usually need a referral voucher.", "Help is short-term: look at money too."],
    problems: ["Opening times change: check before you go.", "Travel costs: plan the route together."], proof: ["Voucher or referral reference"],
    know: ["Food help is short-term: look at money and benefits too.", "Ask about what they can cook with what they have.", "Many places need a referral or voucher first."],
    look: ["Food banks (referral)", "Community pantries and free meals", "Furniture and clothes schemes"] },
  { id: "language", label: "Language", words: /language|english|esol|interpret|translat/i,
    ask: ["Which language is easiest for you?", "Would you like English classes?"], act: "find an English class (ESOL) and sign up together",
    bring: ["ID and proof of address for enrolment"], expect: ["ESOL classes can have waiting lists and set start dates.", "Many are free for people on benefits."],
    problems: ["Use an interpreter for important things, not family or friends.", "Classes can be full: ask to go on the list."], proof: ["Enrolment letter or email"],
    know: ["Use a trained interpreter for anything important, never family or friends.", "ESOL classes are often free on benefits.", "Learning English takes time: celebrate small steps."],
    look: ["ESOL classes (colleges and community groups)", "Interpreting services", "Conversation clubs"] },
  // Added from a count of 445 real session notes: most sessions are about the person's life, not only risks.
  // know: general facts for "Good to know". look: the kinds of service to look for in Settings → Services (never a name, number or link).
  { id: "family", label: "Family and relationships", words: /famil|relationship|partner|\bchild|\bkids?\b|\bsons?\b|daughter|\bmum\b|\bdad\b|\bparent|brother|sister|boundar|contact with|keep(ing)? in touch|calls? home/i,
    ask: ["Who are the people who matter most to you right now?", "Is there anyone you would like more, or less, contact with?"], act: "make a small plan for one contact: who, how (call, text, letter, visit) and when",
    bring: ["Any letters about contact with children (court or social care), if they want to share them"], expect: ["Rebuilding contact usually takes small steps: a text or a letter first, then a call.", "Contact with children can have rules from a court or social care. Ask before planning a visit."],
    problems: ["Contact can bring back hard feelings. Check how they feel afterwards.", "Someone may not reply. Plan what they will do if that happens."], proof: ["A note of the plan agreed (who, how, when)", "A letter or message they chose to send, with their OK"],
    know: ["They decide who they want in their life. Your job is to support, not to push.", "Boundaries are OK: they can say no to contact that makes them unsafe or unwell.", "If a child may be at risk, that is a safeguarding concern: raise it."],
    look: ["A family mediation service", "A child contact centre", "Relationship or family counselling"] },
  { id: "community", label: "Community and hobbies", words: /communit|hobb|activit|\bgym\b|sport|football|\bgroups?\b|faith|church|mosque|temple|gurdwara|volunteer|isolat|lonel|social(i[sz]|ly| life| group)|\bfriend|try(ing)? (one|something|a) new/i,
    ask: ["What do you enjoy doing, or used to enjoy?", "Is there one new thing you would like to try this month?"], act: "find one group or activity they like and plan the first visit, with the day, time and how to get there",
    bring: ["Bus pass or fare, if the place is not close"], expect: ["Going the first time is the hardest part. Offer to go with them once.", "Many groups are free or cheap. Ask about the first session free."],
    problems: ["They may not go on the day. No blame: ask what got in the way and try again.", "Cost: look for free groups, or ask about cheap passes."], proof: ["Photo of the timetable or leaflet", "A note from them after they went, in their words"],
    know: ["Small things count: a walk, a library visit or a faith group they choose.", "Doing something they enjoy often helps mood too.", "Faith is their choice. Never push a group they did not ask for."],
    look: ["Local community centres and groups", "A volunteering centre", "Leisure centres (ask about free or cheap passes)", "Faith groups the person chooses"] },
  { id: "digital", label: "Phone and online skills", words: /online|internet|e-?mail|\bapps?\b|password|scam|digital|smartphone|computer|laptop|wi-?fi|phone (and online )?skills|using (a|their|my) phone/i,
    ask: ["What would you like to be able to do on your phone or online?", "Have you had any texts or calls that worried you?"], act: "do one online task together, like setting up an email, an app or a form, with them pressing the buttons",
    bring: ["Their phone, charged", "Any letter with a login or reference number (they type it, not you)"], expect: ["Practise one thing at a time. Do it again next week so it sticks.", "Online forms can time out. Have the details ready before you start."],
    problems: ["Never write down or keep their password. They type it themselves.", "No data or Wi-Fi: use the office Wi-Fi or a library."], proof: ["Screenshot of the email set up or form sent (no passwords in it)"],
    know: ["Banks, the council and the jobcentre never ask for a password or PIN by text.", "A scam text often says it is urgent, or asks them to click a link or pay.", "Let them press the buttons. Doing it themselves helps them remember."],
    look: ["Free digital skills sessions (libraries often run them)", "Free or cheap data and phone schemes"] },
  { id: "home", label: "Home and daily living", words: /daily living|routine|\bclean|laundry|washing|cook|tidy|house rules|\broom\b|kitchen|hygiene|independent living|life skills/i,
    ask: ["How is it going with your room and the shared spaces?", "Which job at home is hardest to keep on top of?"], act: "do one home task together, like a wash, cleaning one area or cooking a simple meal, and agree when they will do it next",
    bring: ["The house rules, if they want to look at them"], expect: ["A simple weekly plan (cleaning, washing, shopping) helps more than a big clean once.", "Learning to cook often starts with one easy meal."],
    problems: ["A messy room can be a sign they are struggling. Ask how they are, gently.", "Shared kitchen problems: talk to the housing team, not other residents."], proof: ["Photo of the room or task done (with their OK, nothing private)", "Their weekly plan"],
    know: ["House rules are part of their licence. Keeping them helps keep their home.", "A room check is not a test. It is a chance to help with what is hard.", "Repairs go to the housing team. Note any repair you see."],
    look: ["Your own housing team (repairs and house rules)", "Cooking or life-skills groups"] },
  { id: "travel", label: "Getting around", words: /travel|bus pass|\bbus(es)?\b|journey|transport|getting around|\btrains?\b|\btram\b|metro|route to/i,
    ask: ["Where do you need to get to, and how do you get there now?", "Would a bus pass or a journey plan help?"], act: "plan one journey together: where from, where to, which bus, the time to leave and what it costs",
    bring: ["The address of where they need to go", "Proof of benefits or disability, if applying for a cheaper or free pass"], expect: ["Some people can get a free or cheaper bus pass. Ask what they qualify for.", "Do the journey once together if they are worried."],
    problems: ["Buses change. Check the time on the day.", "No money for the fare: plan it into the budget, or ask about help for travel to appointments."], proof: ["Copy of the bus pass application", "The journey plan"],
    know: ["Leave extra time for the first journey.", "Write the plan down, or save a screenshot, in case the phone dies.", "Some appointments (like hospital) may help with travel costs. Ask them."],
    look: ["The local bus company or transport service (for passes)", "Community transport"] },
  { id: "bills", label: "Bills and council tax", words: /council tax|\bgas\b|electric|energy (bill|supplier|company)|utilit|water bill|\bmeters?\b|\bbills?\b/i,
    ask: ["Which bills come to you, and are any worrying you?", "Do you know how much each bill is and when to pay?"], act: "read one bill together: who it is from, how much, by when, and if a cheaper rate or reduction can be asked for",
    bring: ["The bill or letter", "Benefit letters (they can show you get a reduction)"], expect: ["Many people on benefits can get a council tax reduction. Ask the council.", "Energy suppliers must talk about a payment plan if you can't pay."],
    problems: ["Bills can be estimates: give a meter reading.", "If bills are behind, look at Money and debt too."], proof: ["Reduction or discount letter", "Payment plan letter", "Photo of the meter reading"],
    know: ["Council tax is a priority bill: pay it before others. So are gas and electric, if they pay for those themselves.", "Living alone can mean a smaller council tax bill. Ask about it.", "This links to Money and debt: a budget shows what they can pay."],
    look: ["Your local Citizens Advice", "The council's council tax team", "The energy supplier's support team", "An energy advice charity"] },
  // Education is its own topic: it is as common as work in real sessions (25% vs 21%), the services are different (colleges and
  // adult learning, not job support), and the sheets are different (finding and starting a course, not a CV).
  { id: "education", label: "Education and courses", words: /educat|college|course|\bclass(es)?\b|\blearn(?!ing (disab|diffic))|qualif|\bstud(y|ies|ying)\b|maths|universit|enrol/i,
    ask: ["What would you like to learn?", "What helped you learn before, and what made it hard?"], act: "find one course together and check the start date, cost and how to apply",
    bring: ["ID and proof of address for enrolment", "Benefit letter (many courses are free on benefits)", "Any certificates"], expect: ["Courses often start in September or January. Ask about the next start date.", "Many colleges do a short maths and English check before you start."],
    problems: ["Reading or writing may be hard: offer help, not to do it for them.", "Course full: ask to go on the list, or look at a shorter course now."], proof: ["Enrolment letter or email", "Certificate"],
    know: ["English and maths courses are often free for adults.", "A short course can be a good first step before a longer one.", "Learning English (ESOL) is under Language."],
    look: ["Local colleges and adult learning", "The careers service", "Free English and maths courses"] },
];
// Session types the worker can choose at Get ready. Same stages as any session; only the guide's steps change (typeSteps below).
// "support" is the usual session. link: "plan" on a step opens the resident's plan and risks screen (never copied into the guide).
export const SESSION_TYPES = {
  support: { label: "Support session", hint: "Work on today's focus together" },
  review: { label: "Review: support plan and risks", hint: "Go through the plan and risks area by area, set new targets, both sign", title: "Support plan and risk review" },
  appt: { label: "Accompanied appointment", hint: "Go with them: before, during and after", title: "Accompanied appointment" },
};
export const sessionType = (t) => (SESSION_TYPES[t] && t !== "support" ? t : "");
export const topicName = (id) => TOPICS.find((t) => t.id === id)?.label ?? "";
// The topic a focus or risk is about, or "" when none fits.
export const topicOf = (text) => TOPICS.find((t) => t.words.test(String(text ?? "")))?.id ?? "";

// National services only, and only names and main websites we are sure of. Every one says "Check before use" until someone checks it.
const seed = (id, name, topics, website, phone = "") => ({ id, name, topics, area: "National", phone, website, address: "", hours: "", refer: ["self"], bring: "", expect: "", languages: "", lastChecked: "", checkedBy: "", notes: "", seeded: true });
export const SEED = [
  seed("samaritans", "Samaritans", ["mental", "safety"], "https://www.samaritans.org", "116 123"),
  seed("frank", "FRANK", ["drugs"], "https://www.talktofrank.com"),
  seed("citizens-advice", "Citizens Advice", ["money", "benefits", "housing", "work", "bills"], "https://www.citizensadvice.org.uk"),
  seed("stepchange", "StepChange Debt Charity", ["money"], "https://www.stepchange.org"),
  seed("shelter", "Shelter", ["housing"], "https://www.shelter.org.uk"),
  seed("nhs-111", "NHS 111 (option 2 for mental health)", ["physical", "mental"], "https://111.nhs.uk", "111"),
  seed("nda-helpline", "National Domestic Abuse Helpline", ["safety"], "https://www.nationaldahelpline.org.uk"),
  seed("mind", "Mind", ["mental"], "https://www.mind.org.uk"),
];
// What to suggest when the directory has nothing local yet.
export const LOCAL_IDEAS = ["The local drug and alcohol service (for example CGL)", "Your local Citizens Advice", "The GP surgeries near your homes", "The council housing team", "Immigration advisers (regulated)"];

const fail = (m) => { throw Object.assign(new Error(m), { status: 400 }); };
const txt = (v, n = 300) => String(v ?? "").replace(/[\u0000-\u001F\u007F]+/g, " ").trim().slice(0, n);
// Short and whole: cut at the last full sentence that fits, else the last whole word, with "…". Never mid-word.
export const clip = (v, n) => { const s = txt(v, 100000); if (s.length <= n) return s; const cut = s.slice(0, n), end = cut.search(/[.!?]["”']?\s[^.!?]*$/); return end > n / 3 ? cut.slice(0, end + 1).trim() : `${cut.replace(/\s+\S*$/, "")}…`; };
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
// ---------- This person's facts ----------
// Short facts copied from the file (never reworded), each with where it came from, so every step can say why it is there.
const sentences = (t) => String(t ?? "").split(/(?<=[.!?])\s+|\s*\n\s*/).map((s) => s.trim()).filter(Boolean);
const codeOf = (t, fallback) => String(t ?? "").match(/^([A-Z]{1,4}-\d+[A-Z]?)\b/)?.[1] ?? fallback;
const day = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso ?? "") ? new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
const ACCESS = /interpreter|first language|speaks |english|translat|no (photo )?id\b|no passport|lost (their|his|her) id|without id|no phone|no credit|no mobile|read(s|ing)?\b|writ(e|ing)\b|literacy|hearing|deaf|sight|wheelchair|mobility|learning (disab|diffic)/i;
export const FLAG_RULES = {
  referred: /\breferr(al|ed)\b|appointment|waiting list|assessment (is )?booked|on (the|their) books|already (with|seeing|under)/i,
  refused: /refus|didn.?t want|did not want|not ready|declined|said no|wasn.?t ready/i,
  noId: /no (photo )?id\b|no passport|lost (their|his|her) id|without id|no identification/i,
  noPhone: /no phone|no credit|no mobile|phone (is )?(often )?(broken|lost|off)/i,
  literacy: /can.?t read|cannot read|read(s|ing)? (english )?(a little|with help|poorly)|literacy|hard to read|struggles? (to|with) read/i,
  interpreter: /interpreter/i,
};
// "How to work with them": language, interpreter, reading, phone, best time, likes and dislikes, copied word for word from
// the needs assessment and preferences, so it is never cut or reworded. Language and interpreter first.
const HOW = /interpreter|first language|speaks |translat|read(s|ing)?\b|writ(e|ten|ing)\b|literacy|hearing|deaf|sight|wheelchair|mobility|learning (disab|diffic)|no phone|no credit|no mobile|morning|afternoon|evening|prefer|likes?\b|doesn.?t like|dislikes?|avoid|trigger|calm|anxious in|female worker|male worker/i;
export function workWith(r = {}) {
  const docs = r.documents ?? {}, out = [];
  for (const [source, t] of [["Needs assessment", docs.needs], ["Preferences", r.preferences], ["Risk assessment", docs.risk]]) {
    for (const s of sentences(t)) if (HOW.test(s) && !/^[A-Z]{1,4}-\d+/.test(s) && !out.some((x) => x.text === s)) out.push({ source, text: s });
  }
  const first = (x) => (/interpreter|first language|speaks |translat/i.test(x.text) ? 0 : 1);
  return out.sort((a, b) => first(a) - first(b)).slice(0, 5);
}
// "What they want", in their own words: wishes from the needs assessment, then their latest quoted words from a signed note.
export function wantsOf(r = {}) {
  const out = sentences(r.documents?.needs).filter((s) => /\bwants?\b|would like|hopes?\b|wish|goal is|dreams?\b/i.test(s) && !/interpreter|translat/i.test(s)).map((text) => ({ source: "Needs assessment", text }));
  const n = [...(r.notes ?? [])].sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? ""))).find((x) => /[“"][^”"]{3,160}[”"]/.test(x.text ?? ""));
  if (n) out.push({ source: `Last session${n.date ? ` (${day(n.date)})` : ""}`, text: `They said ${n.text.match(/[“"][^”"]{3,160}[”"]/)[0]}` });
  return out.slice(0, 3);
}
// r: the resident ({ name, documents, preferences, notes, risks }). ctx: { topic, risk, goal, week, open: [{ text, status }] }.
// goalFrom: where the goal came from when it is not this week's plan (e.g. "Today's planned outcome").
export function personFacts(r = {}, { topic = "", risk = null, goal = "", week = null, open = [], goalFrom = "Support plan" } = {}) {
  const t = TOPICS.find((x) => x.id === topic), about = (s) => !!t && t.words.test(s), facts = [];
  const add = (source, text) => { const v = clip(text, 220); if (v && !facts.some((f) => f.text === v)) facts.push({ id: `F${facts.length + 1}`, source, text: v }); };
  const docs = r.documents ?? {}, needsCode = codeOf(docs.needs, "Needs assessment"), riskCode = codeOf(docs.risk, "Risk assessment");
  if (risk) add(`${riskCode} ${risk.name} ${risk.score}/10`, `${risk.name} scored ${risk.score}/10 on the risk assessment.`);
  sentences(docs.risk).filter((s) => about(s) && !/^[\w ]+:\s*\d+(\/10)?\.?$/.test(s)).slice(0, 2).forEach((s) => add(`${riskCode} risk`, s)); // "Drugs and alcohol: 7." is the score again
  sentences(docs.needs).filter((s) => about(s) || ACCESS.test(s)).slice(0, 4).forEach((s) => add(`${needsCode} needs`, s));
  sentences(docs.plan).filter(about).slice(0, 2).forEach((s) => add("Support plan", s));
  if (goal) add(week?.n ? `Plan week ${week.n}` : goalFrom, goal);
  const onTopic = (r.notes ?? []).filter((n) => about(`${n.goal ?? ""} ${n.title ?? ""} ${n.text ?? ""}`)).slice(-3);
  for (const n of onTopic) {
    const keep = sentences(n.text).filter((s) => !/^(presented as|outcome|proof|what changed)\b/i.test(s) && (FLAG_RULES.referred.test(s) || FLAG_RULES.refused.test(s) || /next step|said|agreed|rang|booked|sent/i.test(s))).slice(0, 1);
    const said = String(n.text ?? "").match(/[“"][^”"]{3,140}[”"]/)?.[0]; // their own words, exact
    add(`Session ${day(n.date)}`, `${String(n.title ?? "").length === 70 ? clip(`${n.title} x`, 70) : clip(n.title, 90)}${n.outcomeStatus ? ` (${n.outcomeStatus.toLowerCase()})` : ""}.${said ? ` They said ${said}.` : keep.length ? ` ${clip(keep[0], 110)}` : ""}`);
  }
  open.slice(0, 3).forEach((o) => add("Open next step", `${o.text}${o.status ? ` (${o.status})` : " (not checked yet)"}`));
  sentences(r.preferences).filter((s) => ACCESS.test(s) || /prefer|likes/i.test(s)).slice(0, 2).forEach((s) => add("Preferences", s));
  (r.notes ?? []).slice(-5).flatMap((n) => sentences(n.text).filter((s) => FLAG_RULES.noId.test(s) || FLAG_RULES.noPhone.test(s) || FLAG_RULES.interpreter.test(s)).map((s) => [n, s])).slice(0, 2).forEach(([n, s]) => add(`Session ${day(n.date)}`, s));
  // What the steps react to. Referral and refusal only count from this topic's sessions and open steps; the rest from anywhere.
  const find = (re, pool) => pool.find((f) => re.test(f.text))?.id ?? "";
  const topicFacts = facts.filter((f) => f.source.startsWith("Session") && onTopic.some((n) => f.source === `Session ${day(n.date)}`) || f.source === "Open next step");
  const lastTopic = facts.filter((f) => onTopic.length && f.source === `Session ${day(onTopic.at(-1).date)}`);
  const language = facts.map((f) => f.text.match(/[Ff]irst language (?:is )?([A-Z][a-z]+)|[Ss]peaks ([A-Z][a-z]+)|([A-Z][a-z]+) (?:is (?:their|his|her) first language|interpreter)/)).find(Boolean);
  const flags = {
    referred: find(FLAG_RULES.referred, topicFacts), refused: find(FLAG_RULES.refused, lastTopic),
    noId: find(FLAG_RULES.noId, facts), noPhone: find(FLAG_RULES.noPhone, facts), literacy: find(FLAG_RULES.literacy, facts), interpreter: find(FLAG_RULES.interpreter, facts),
  };
  const lang = language ? (language[1] || language[2] || language[3]) : "";
  return { first: String(r.name ?? "").split(" ")[0] || "the resident", facts: facts.slice(0, 14), flags, language: /^english$/i.test(lang) ? "" : lang };
}
const labels = (ids, person) => [...new Set((ids ?? []).map((id) => person?.facts.find((f) => f.id === id)?.source).filter(Boolean))];

// The AI's guide, checked: services only by directory id (from the ones it was given), no phone or link that is not theirs,
// 3 to 6 steps, and each step's "why" only from fact ids it was given. Anything missing comes from the standard guide.
// Safety and "What to know" are never the AI's: the page adds them from code.
export function checkGuide(ai, { services = [], fallback, person = null }) {
  let dropped = 0;
  const pick = (ai?.services ?? []).map((x) => ({ s: services.find((s) => s.id === x?.id), why: x?.why })).filter((x) => x.s).filter((x, i, all) => all.findIndex((y) => y.s.id === x.s.id) === i).slice(0, 3);
  const ids = pick.map((x) => x.s.id), allowed = pick.map((x) => x.s);
  const clean = (t, n) => { const c = cleanText(t, allowed, n); dropped += c.dropped; return c.text; };
  const list = (a, n = 6) => (Array.isArray(a) ? a : []).map((x) => clean(x, 200)).filter(Boolean).slice(0, n);
  const steps = (Array.isArray(ai?.steps) ? ai.steps : []).map((x) => {
    const from = labels((Array.isArray(x?.facts) ? x.facts : []).filter((id) => person?.facts.some((f) => f.id === id)), person);
    // A reason with no fact from the file behind it could be made up, so it is not shown.
    const doIt = clean(x?.do, 300), together = list(x?.together, 4);
    return { title: clean(x?.title, 100), say: clean(x?.say, 300), do: doIt, ifNo: clean(x?.ifNo, 300), done: clean(x?.done, 200), serviceId: ids.includes(x?.serviceId) ? x.serviceId : "",
      together: together.length ? together : [doIt].filter(Boolean), expect: clean(x?.expect, 200), tips: list(x?.tips, 3), show: clean(x?.show, 200), showOther: person?.language ? clean(x?.showOther, 300) : "",
      why: from.length ? clean(x?.why, 160) : "A usual step for this topic.", from, ...(["checkin", "focus", "next"].includes(x?.stage) && { stage: x.stage }) }; // Write your own keeps each step's stage
  }).filter((x) => x.title && (x.say || x.do)).slice(0, 6);
  const ok = steps.length >= 3, or = (k) => { const l = list(ai?.[k]); return l.length ? l : fallback[k]; };
  const out = { ...fallback, source: ok ? "ai" : "template", before: or("before"), bring: or("bring"), steps: ok ? steps.map((x) => ({ ...x, done: x.done || x.title })) : fallback.steps,
    questions: or("questions"), capture: clean(ai?.capture, 200) || fallback.capture, expect: or("expect"), problems: or("problems"), proof: or("proof"),
    services: pick.length ? pick.map((x) => ({ id: x.s.id, why: clean(x.why, 160) })) : fallback.services };
  return { ...out, dropped };
}

// The steps for a session type, in stage order: the first is the check-in, the one before last is today's focus (required),
// the last agrees what's next (stages.js taskStage, live.js focusStep). step: fallbackGuide's step(). link "plan": the plan screen.
const TYPE_GUIDE = {
  review: (step, name, interp) => ({
    steps: [
      step("Look back since the last review", `Say: "Today we look at your support plan and risks together. How do you feel things have gone since the last review?"`, "Open the plan and risks with them. Read the goals and the last scores together.", "That's OK. Start with the area they want to talk about.", "Looked back at the support plan and risks since the last review.", [], "",
        { together: ["Open the plan and risks screen.", "Read the goals out together.", "Ask how they feel it has gone overall."], expect: "About 10 minutes.", tips: ["Use their words, not the form's words.", interp], show: "How do you feel things have gone since the last review?", link: "plan" }),
      step("Go through each area together", `Ask, for each area: "How is this going for you now? What has changed?"`, "Go area by area. For each: their view in their own words (in quotes), what has changed since the last review, and the score now. Change the score on the plan and risks screen, not here.", "Skip an area they don't want to talk about today, and say why in the note.", "Went through the support plan and risks area by area, with their view in their own words.", [], "",
        { together: ["Read the area out.", "Ask their view and write it word for word, in quotes.", "Say what has changed, with dates.", "Agree the score together, then change it on the plan screen."], expect: "About 30 minutes: it is longer than a usual session.", tips: ["Go at their pace: a review can bring up a lot.", "If a score goes up to 5 or more, agree a plan for it today."], show: "How is this going for you now? What has changed?", link: "plan" }),
      step("Set new targets with dates", `Ask: "What do you want to get done before the next review?"`, "Agree 1 to 3 new targets. Each one says what, who does it and by when (a date). Add them to the plan.", "Agree one small target for now, and come back to the rest next session.", "Agreed new targets with dates.", [], "",
        { together: ["Agree what they want to get done.", "Agree who does each part.", "Agree a date for each one."], expect: "About 10 minutes.", tips: ["A target with a date can be checked: \"Register with a GP by 20 January\"."], show: "What do you want to get done before the next review?", link: "plan" }),
      step("Read back and both sign", `Say: "I'll read back what we changed. If you agree, we both sign."`, "Read the changes back. They sign and you sign the reviewed plan and risk assessment. Take a photo of the signed pages and save it as proof.", "If they don't want to sign today, write down why and agree when.", "Read the review back; we both signed it.", [], "",
        { together: ["Read each change back.", "Change anything they ask for.", "They sign, then you sign.", "Save a photo of the signed pages."], expect: "About 5 minutes.", tips: ["Turn the screen round so they can read it too."], show: "Is this right? If you agree, we both sign.", link: "plan" }),
    ],
    before: ["Open the support plan and risk assessment and read the last review.", "Check which areas scored 5 or more, and any review that is overdue.", "Allow longer than a usual session: a review takes about an hour."],
    bring: ["The support plan and risk assessment (on this phone or printed)", "A pen, if they will sign on paper"],
    questions: ["How do you feel things have gone since the last review?", "What has got better, and what has got harder?", "What do you want to get done before the next review?"],
    capture: `${name === "they" ? "Their" : `${name}'s`} view of each area, in their own words.`,
    proof: ["Photo of the signed support plan and risk assessment", "The new targets with their dates"],
    expect: ["A review covers every area, so it takes longer than a usual session.", "Scores can go down as well as up: both are fine if they are true."],
  }),
  appt: (step, name, interp) => ({
    steps: [
      step("Before: get ready to go", `Ask: "Have you got the letter? Let's check the time and what to bring."`, "Check the appointment letter together: date, time, place and who it is with. Pack what to bring.", "If they don't want to go today, ring together to change the date. Don't just miss it.", "Checked the appointment letter and what to bring.", [], "",
        { together: ["Read the appointment letter: date, time, place, who with.", "Pack the letter, ID and any medicine list.", "Check their phone is charged."], expect: "About 10 minutes.", tips: ["Take a photo of the appointment letter now: it is proof.", interp], show: "Have you got the letter? Let's check the time and what to bring." }),
      step("Before: the journey and questions", `Ask: "What do you want to ask when we get there?"`, "Plan the journey and the time to leave. Write 2 or 3 questions they want to ask, in their words.", "That's OK: you can think of questions on the way.", "Planned the journey and the questions to ask.", [], "",
        { together: ["Plan the route and the time to leave.", "Write 2 or 3 questions in their words.", "Agree what they want you to do: speak, or only listen."], expect: "About 10 minutes.", tips: ["Leave extra time for the first journey.", "Ask what help they want from you in the room."], show: "What do you want to ask when we get there?" }),
      step("During: at the appointment", `Say: "You lead. I'm here if you want me to help."`, "Support them to speak for themselves. Write down who they saw (name and job) and what was said and decided.", "If they want to leave, go with them. Ask the reception to rebook, and write down why.", "Went with them to the appointment; wrote down who they saw and what was said.", [], "",
        { together: ["Let them speak first.", "Help with their questions if they ask.", "Write down who they saw: name and job.", "Write down what was decided."], expect: "Appointments often run late. Wait with them.", tips: ["Ask for anything important in writing.", "Never answer for them unless they ask you to."], show: "You lead. I'm here if you want me to help." }),
      step("After: what was agreed", `Ask: "How did that feel for you? What happens next?"`, "Write down what was agreed, the next date, and how they felt, in their own words (in quotes). Take a photo of any outcome letter, prescription or next appointment card.", "If they don't want to talk now, agree to talk about it next session.", "Talked through what was agreed, the next date and how they felt.", [], "",
        { together: ["Say back what was agreed.", "Put the next date in their phone.", "Ask how it felt, and write it in their words.", "Save a photo of any outcome letter."], expect: "About 10 minutes.", tips: ["The outcome letter or next appointment card is the proof."], show: "How did that feel for you? What happens next?" }),
    ],
    before: ["Read the appointment letter: date, time, place, who it is with.", "Plan the journey and leave extra time.", "Tell a colleague where you are going and when you will be back (lone working)."],
    bring: ["The appointment letter", "ID and a list of any medicine, if needed", "Bus pass or fare for you both"],
    questions: ["What do you want to ask at the appointment?", "What help would you like from me while we are there?", "How did it feel for you?"],
    capture: "What was agreed, the next date, and how they felt, in their own words.",
    proof: ["Photo of the appointment letter", "Outcome letter, prescription or next appointment card"],
    expect: ["Appointments often run late. Plan for a wait.", "Some places only let one person in with them. Ask first."],
  }),
};

// A session type's fixed steps, fitted to this person: the same steps (signatures and evidence stay), with the file's facts
// as each step's reason and the changes those facts need. f: personFacts flags; ids: the fact ids for the risk, goal and open step.
function fitType(type, T, { fl, name, lang, riskId, goalId, openId }) {
  const add = (i, { facts = [], together = [], tips = [], say }) => { const x = T.steps[i];
    T.steps[i] = { ...x, ...(say && { say, show: say.replace(/^(Say|Ask): "?|"$/g, "") }), facts: [...x.facts, ...facts].filter(Boolean), together: [...x.together, ...together.filter(Boolean)], tips: [...x.tips, ...tips.filter(Boolean)] }; };
  const read = fl.literacy && "Read each part out with them; don't leave them to read it alone.", interp = (fl.interpreter || lang) && `Book an interpreter${lang ? ` (${lang})` : ""} before the day, or check one is coming.`;
  if (type === "review") {
    add(0, fl.refused ? { facts: [fl.refused], say: `Say: "Last time it wasn't the right time, and that's OK. Which part of your plan would you like to start with today?"`, tips: ["Start with the area they choose. Leave hard areas till last, or for another day."] }
      : { facts: [goalId, openId], together: [openId && "Check how last time's step went."] });
    add(1, { facts: [riskId, fl.literacy], tips: [read] });
    add(3, { facts: [fl.literacy, fl.interpreter], tips: [read && "Read the whole review out before they sign.", (fl.interpreter || lang) && "Read it back through the interpreter, a bit at a time."] });
  } else {
    add(0, { facts: [fl.referred, fl.noId, fl.noPhone], together: [fl.referred && "Check this is the appointment from the referral: the letter should match.", fl.noId && `${name} has no photo ID: ring the place first to ask what they accept.`],
      tips: [fl.noPhone && `${name} may have no phone or credit: take the letter on paper and your work phone.`] });
    add(1, { facts: [fl.literacy], tips: [fl.literacy && "You write the questions down; they say them in their words."] });
    add(2, { facts: [fl.interpreter], tips: [(fl.interpreter || lang) && "Talk to them, not the interpreter. Check they understood what was decided."] });
  }
  if (interp) T.before = [...T.before, interp];
  if (type === "appt" && fl.noId) T.before = [...T.before, "Ask the place what they accept instead of photo ID."];
  return T;
}

// The standard guide, from code only, shaped by this person's facts where the file has them.
// input: { topic, focus, score, goal, week, last: { text, status } }, services: the picked ones, person: personFacts().
export function fallbackGuide(input = {}, services = [], person = null) {
  const t = TOPICS.find((x) => x.id === input.topic), focus = txt(input.focus, 100) || t?.label || "today's focus", about = (t?.label ?? focus).toLowerCase(), svc = services[0];
  const p = person ?? { first: "they", facts: [], flags: {}, language: "" }, fl = p.flags, name = person ? p.first : "they";
  const fid = (re) => p.facts.find((f) => re.test(f.source))?.id;
  const riskId = fid(/\/10$/), goalId = fid(/^Plan week|^Support plan/), openId = fid(/^Open next step/);
  const last = input.last?.text ? txt(input.last.text, 160).replace(/[.!\s]+$/, "") : "";
  // more: { together: 2-4 short bullets, expect: how it usually goes, tips: 1-3, show: a large-text line to turn the phone round and show them }.
  const step = (title, say, d, ifNo, done, facts = [], serviceId = "", more = {}) => ({ title, say, do: d, ifNo, done, serviceId, facts: facts.filter(Boolean), together: [], expect: "", tips: [], show: "", ...more, tips: (more.tips ?? []).filter(Boolean) });
  const speaker = "Put the phone on speaker so you can both hear.", interp = fl.interpreter || p.language ? `Use the interpreter${p.language ? ` (${p.language})` : ""}: speak in short sentences and look at ${name}, not the interpreter.` : "";
  const steps = [];
  if (fl.refused) steps.push(step("Start gently", `Say: "Last time it wasn't the right time, and that's OK. How are things with ${about} now?"`, "Listen. Don't push. Let them lead.", "Leave it for today. Ask if you can bring it up next time.", `Checked in gently about ${about}.`, [fl.refused], "",
    { together: ["Sit where they feel comfortable.", "Listen more than you talk.", "Let them choose how much to say."], expect: "About 5 minutes. They may not want to talk about it today, and that's OK.", tips: ["Keep your voice calm and friendly.", interp], show: `We can talk about ${about} only if you want to. It's OK to say no.` }));
  else if (last) steps.push(step("Check last time's step", `Ask: "${askAbout(input.last, person ? p.first : "") || "How have things been for you since last time?"}"`, input.last.status === "done" ? "Say well done. Ask what helped." : "If it didn't happen, ask what got in the way. No blame.", "That's OK. Agree if it still matters, and when to try again.", `Checked last time's step: ${last}.`, [openId], "",
    { together: ["Ask how it went.", "Look at any letter or text about it together.", "Write down what happened, in their words."], expect: "About 5 minutes.", tips: ["If there is a letter or text, take a photo of it as proof.", interp], show: askAbout(input.last, person ? p.first : "") || "How have things been for you since last time?" }));
  else steps.push(step("Start with how they are", `Ask: "How are things with ${about} this week?"`, "Listen. Write down anything they say in their own words.", "That's OK. Ask what would make today useful for them.", `Talked about how things are with ${about}.`, [riskId], "",
    { together: ["Ask how their week has been.", "Listen, and let them lead.", "Write down anything important in their own words."], expect: "About 5 minutes.", tips: ["Use Their words at the top to save what they say exactly.", interp], show: `How are things with ${about} this week?` }));
  if (fl.noId && input.topic !== "id") steps.push(step("Sort out ID first", `Say: "Lots of services ask for ID. Shall we start getting yours?"`, "Do together: find out which ID they can get first and fill in the form. Many services still help without ID, so ask them too.", "Ask the service what they accept instead of ID.", "Started on getting ID.", [fl.noId], "",
    { together: ["Find out which ID they have now.", "Pick the easiest one to get first.", "Start the form together."], expect: "Getting ID can take a few weeks, and some kinds cost money.", tips: ["Ask each service what they accept instead of photo ID."], show: "Lots of services ask for ID. Let's start getting yours." }));
  steps.push(step("Ask what they want", `Ask: "${t?.ask[1] ?? "What would you like to be different?"}"`, "Write their answer in their own words, in quotes.", "If they are not ready, say that's fine and you can come back to it next time.", `Asked what they want to change about ${about}.`, [goalId ?? riskId], "",
    { together: ["Ask the question, then wait.", "Write their answer word for word, in quotes.", "Read it back to check you got it right."], expect: "About 5 minutes.", tips: ["Silence is OK: give them time to think.", interp], show: t?.ask[1] ?? "What would you like to be different?" }));
  const how = svc?.refer?.length ? ` (${svc.refer.map((k) => REFER.find((r) => r[0] === k)?.[1].toLowerCase()).filter(Boolean).join(" or ")})` : "";
  const svcExpect = svc?.expect || t?.expect?.[0] || "Things can take time. Small steps count.", have = svc?.bring || t?.bring?.[0] || "";
  if (fl.referred) steps.push(step("Chase the referral", `Ask: "Have you heard back about the referral or appointment?"`, `Do together: ring ${svc ? svc.name : "the service"} to ask for the appointment date. Write down any reference number. Don't start a new referral.`, "Offer to ring for them, with their OK.", "Chased the referral together.", [fl.referred], svc?.id ?? "",
    { together: ["Find the referral letter or reference number.", `Ring ${svc ? svc.name : "the service"} together.`, "Ask for the appointment date.", "Write down the date and who you spoke to."], expect: svcExpect, tips: [speaker, `Have ready: ${have || "the reference number and their date of birth"}.`, "Don't start a new referral."], show: "Let's ring and ask about your appointment together." }));
  else {
    steps.push(step("Look at who can help", svc ? `Say: "${svc.name} can help with this. Shall we look at it together?"` : "Say: \"Let's look at who could help with this.\"", svc ? `Show them the contact details on this step. Explain how to refer${how}.` : `Ask your manager which service to use. No service is in Settings → Services for this yet.${t?.look ? ` Look for: ${t.look.join("; ").toLowerCase()}.` : ""}`, "Leave the details with them, in case they change their mind.", svc ? `Looked at ${svc.name} together.` : "Talked about who could help.", [], svc?.id ?? "",
      { together: svc ? ["Show them the service card below.", `Explain how to refer${how}, in plain words.`, "Ask if they want to try it today."] : ["Tell them you will find the right service.", "Ask your manager which service to use.", "Agree when you will tell them."], expect: svcExpect, tips: [have && `Have ready: ${have}.`, "Leave the details with them, written down."], show: svc ? `${svc.name} can help with ${about}. Do you want to try?` : `Let's find someone who can help with ${about}.` }));
    steps.push(step("Do one thing together", `Ask: "Shall we do it now, while I'm here?"`, `Do together: ${t?.act ?? "one small step they choose"}. Let them do as much as they can.${fl.literacy ? " Read things out with them; don't leave them to fill in forms alone." : ""}`, "Agree a day to do it, and write it as a next step.", `Did one step together on ${about}.`, [fl.literacy], svc?.id ?? "",
      { together: [`${(t?.act ?? "do one small step they choose").replace(/^./, (c) => c.toUpperCase())}.`, "Let them do as much as they can.", fl.literacy ? "Read each part out with them." : "Help with the hard parts only.", "Write down any reference number."], expect: t?.expect?.[1] ?? svcExpect, tips: [speaker, t?.problems?.[1] ?? "", interp], show: "Shall we do it now, together, while I'm here?" }));
  }
  steps.push(step("Agree the next step", "Ask: \"What will you do next, and by when?\"", "Agree it together here, then tap Next to write it down: what, who and by when. Save any proof.", "Agree to talk about it again next session.", "Agreed the next step: what, who and by when.", [], "",
    { together: ["Agree what will happen.", "Agree who does it.", "Agree by when."], expect: "About 5 minutes.", tips: ["Write it so anyone could check it happened.", "Take a photo of any proof before you go."], show: "What will you do next, and by when?" }));
  const type = sessionType(input.type), T = type && fitType(type, TYPE_GUIDE[type](step, name, interp), { fl, name, lang: p.language, riskId, goalId, openId }), also = input.also !== input.topic && TOPICS.find((x) => x.id === input.also);
  const done = (T ? T.steps : steps).slice(0, 6).map((s) => ({ ...s, why: s.facts.length ? "From the file:" : T ? `A usual step for ${SESSION_TYPES[type].label.toLowerCase()}.` : "A usual step for this topic.", from: labels(s.facts, p) }));
  return {
    source: "template", first: p.first, language: p.language,
    know: p.facts.slice(0, 8).map((f) => ({ source: f.source, text: f.text })),
    before: [`${input.firstVisit ? "Read their file" : "Read last week's note"} and the ${about} part of the risk assessment${input.score ? ` (scored ${input.score}/10)` : ""}.`, ...(input.goal ? [`Check the plan goal: ${txt(input.goal, 160)}`] : []),
      ...(fl.interpreter || p.language ? [`Book an interpreter${p.language ? ` (${p.language})` : ""}, or check one is coming.`] : []), "Check the service details below are still right."],
    bring: [...(t?.bring ?? ["Any letters about this"]), fl.noPhone ? `Your work phone, charged, with credit: ${name} may have no phone or credit` : "Your work phone, charged, with credit"],
    steps: done, questions: [...(t?.ask ?? ["How are things this week?", "What would you like to work on?"]), ...(also ? [also.ask[0]] : [])],
    capture: `What ${person ? p.first : "they"} wants to change about ${about}, in their own words.`.replace(/^What they wants/, "What they want"),
    expect: t?.expect ?? ["Things can take time. Small steps count."], problems: t?.problems ?? ["No ID or no phone credit can slow things down. Note it as a next step."],
    proof: t?.proof ?? ["A letter, screenshot or text that shows the step happened"],
    good: [...(t?.know ?? []), ...(also ? [`This links to ${also.label.toLowerCase()}: ${also.know?.[0] ?? also.expect[0]}`] : [])], look: t?.look ?? [], type, ...(also && { also: also.id }),
    services: services.map((s) => ({ id: s.id, why: "" })), dropped: 0,
    ...(T && { before: T.before, bring: [...T.bring, fl.noPhone ? `Your work phone, charged, with credit: ${name} may have no phone or credit` : "Your work phone, charged, with credit"], questions: T.questions, capture: T.capture, proof: T.proof, expect: T.expect }),
  };
}

// Ask the AI for the guide; if it is off, fails or gives too little, the standard guide is used. Never throws.
export async function makeGuide(input, services, askFn, person = null) {
  const fallback = fallbackGuide(input, services, person);
  if (fallback.type) return fallback; // a review or an accompanied appointment keeps its fixed steps: signatures and evidence must not be dropped
  const forAi = services.map((s) => ({ id: s.id, name: s.name, area: s.area, topics: s.topics.map(topicName), refer: s.refer.map((k) => REFER.find((r) => r[0] === k)?.[1]), bring: s.bring, expect: s.expect, languages: s.languages }));
  try {
    const ai = await askFn("GUIDE", `INPUT: ${JSON.stringify({ topic: topicName(input.topic) || "General", related: topicName(input.also) || "", focus: input.focus, score: input.score ?? null, goal: input.goal ?? "", week: input.week ?? null, last: input.last ?? null })}
PERSON: ${JSON.stringify({ firstName: person?.first ?? "", language: person?.language ?? "", flags: Object.fromEntries(Object.entries(person?.flags ?? {}).filter(([, v]) => v)) })}
FACTS (the only facts about this person; cite them by id): ${JSON.stringify(person?.facts ?? [])}
SERVICES (the only ones you may name, by id): ${JSON.stringify(forAi)}`);
    return checkGuide(ai, { services, fallback, person });
  } catch { return fallback; }
}

// A template blank left to fill in: "[yes or no]", "[name]", "[date]", "[ask your worker]". Not "[NOT GIVEN]" (the note's own
// marker for a missing fact, handled by the note check), "[R]" or initials (redaction), or the demo AI's "[Mock]".
const BLANK = /\[(?!Mock\])[A-Za-z][a-z0-9 ,.'/-]{1,40}\]/g;
export const placeholders = (text) => [...new Set(String(text ?? "").match(BLANK) ?? [])];

// "What we did" starter: only the steps the worker ticked, in order. Nothing else is added, and never an unfilled blank:
// a step's "done" line with one falls back to its title, and a title with one is left out.
export const starterText = (steps = [], ticked = []) => steps.filter((_, i) => ticked.map(Number).includes(i))
  .map((s) => [s.done, s.title].find((t) => t && !placeholders(t).length)).filter(Boolean).map((t) => `- ${t}`).join("\n");

// Always on the guide, never from the AI.
export const SAFETY = ["They say someone is hurting them, threatening them or making them do things.", "They talk about ending their life or hurting themselves.", "A child or another adult may be at risk.", "They seem very unwell, very drunk or high, or may have overdosed."];
