// Welfare check: quick optional taps and a few short boxes, then a short write-up from only what was tapped or typed.
// Shared by the form (app.js), the server's checks, the demo AI (ai.js), the assistant and the seed script. No imports: tests load it as is.

// [key, label, options, many?]. Every tap is optional; leaving a row empty means it was not asked or not seen.
export const WELFARE_TAPS = [
  ["mood", "Mood", ["Calm", "Cheerful", "Chatty", "Quiet", "Low", "Worried", "Irritable", "Tired"], true],
  ["look", "How they looked", ["Well kept", "OK", "Not well kept"]],
  ["home", "Their room", ["Clean and tidy", "OK", "Messy"]],
  ["eating", "Eating (what they told you)", ["Eating well", "Not eating much"]],
  ["sleep", "Sleep (what they told you)", ["Sleeping well", "Poor sleep"]],
  ["meds", "Medication, if they have any", ["Taken as prescribed", "Missed some"]],
  ["today", "What they're doing today", ["Staying in", "Seeing friends or family", "Appointment", "Group or activity", "Work or volunteering", "Shopping or errands"], true],
];
// Short typed boxes: [key, label, max length]. Their words are kept exactly as typed.
export const WELFARE_LINES = [["words", "Anything they said, word for word", 300], ["worry", "Any other worries (not safeguarding)", 200], ["agreed", "What you agreed", 200]];

// Only known taps and trimmed lines survive. Used by the server on every welfare save and draft.
export function cleanTaps(b = {}) {
  const out = {};
  for (const [k, , opts, many] of WELFARE_TAPS) {
    const v = many ? [].concat(b[k] ?? []).filter((x, i, a) => opts.includes(x) && a.indexOf(x) === i) : opts.includes(b[k]) ? b[k] : "";
    out[k] = v;
  }
  for (const [k, , max] of WELFARE_LINES) out[k] = String(b[k] ?? "").trim().slice(0, max);
  return out;
}

const DOING = { "Staying in": "stay in", "Seeing friends or family": "see friends or family", Appointment: "go to an appointment", "Group or activity": "go to a group or activity", "Work or volunteering": "go to work or volunteering", "Shopping or errands": "do some shopping or errands" };
const and = (list) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`);
const lc = (s) => (/^I\b/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
const dot = (s) => (/[.!?"]$/.test(s) ? s : `${s}.`);

// The answers as the AI gets them: one labelled line each, only for what was given.
export function welfareAnswers(w, name) {
  const lines = [
    ...(w.date ? [`Date: ${w.date}`] : []), `Contact: ${w.mode}${w.mins ? `, ${w.mins} minutes` : ""}`, `How ${name} presented: ${w.how}`,
    ...WELFARE_TAPS.map(([k, label]) => [label, [].concat(w[k] ?? []).join(", ")]).filter(([, v]) => v).map(([l, v]) => `${l}: ${v}`),
    w.news && w.newsLine ? `New since last time: ${w.newsLine}` : "Anything new: no",
    ...WELFARE_LINES.filter(([k]) => w[k]).map(([k, label]) => `${label}: ${k === "words" ? `"${w[k]}"` : w[k]}`),
    ...(w.workerLine ? [`Worker's own line: ${w.workerLine}`] : []),
  ];
  return lines.join("\n");
}
// Back from those lines (the demo AI reads the same text the real one gets).
export function readAnswers(text) {
  const get = (label) => text.match(new RegExp(`^${label.replace(/[()]/g, "\\$&")}: (.*)$`, "m"))?.[1] ?? "";
  const [mode, mins] = get("Contact").split(", ");
  const w = { date: get("Date"), mode, mins: parseInt(mins, 10) || 0, how: text.match(/^How \S+ presented: (.*)$/m)?.[1] ?? "", newsLine: get("New since last time"), news: !!get("New since last time"), workerLine: get("Worker's own line") };
  for (const [k, label, , many] of WELFARE_TAPS) w[k] = many ? get(label).split(", ").filter(Boolean) : get(label);
  for (const [k, label] of WELFARE_LINES) w[k] = k === "words" ? get(label).replace(/^"|"$/g, "") : get(label);
  return w;
}

// A plain paragraph from the answers, nothing else. pick chooses between ways of saying the same thing, so checks read differently.
// The note adds "Presented", the safeguarding check and the next session after it, so they are not repeated here.
export function welfareWriteUp(w, name, pick = (list) => list[0]) {
  const mins = w.mins ? ` of about ${w.mins} minutes` : "";
  const open = { "By Phone": [`I rang ${name} for a welfare check${mins}.`, `${name} and I spoke on the phone for a welfare check${mins}.`, `I called ${name} on the phone to check in${mins}.`],
    "In Person": [`I saw ${name} in person for a welfare check${mins}.`, `I called in at the house to see ${name}${mins ? ` for about ${w.mins} minutes` : ""}.`, `I met ${name} face to face for a quick check-in${mins}.`],
    "Text Message": [`I checked in with ${name} by text message.`, `${name} and I swapped text messages for a welfare check.`],
    Video: [`I spoke to ${name} on a video call for a welfare check${mins}.`, `${name} and I had a video call to check in${mins}.`] }[w.mode] ?? [`I checked in with ${name}${mins}.`];
  const how = { "Doing well": "to be doing well", OK: "OK", Struggling: "to be struggling", "Not well": "unwell" }[w.how] ?? "";
  const mood = and((w.mood ?? []).map((x) => x.toLowerCase()));
  const day = /^\d{4}-\d{2}-\d{2}$/.test(w.date ?? "") ? new Date(`${w.date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : "";
  const out = [day ? `On ${day}, ${pick(open)}` : pick(open)]; // every opening starts with "I" or their name
  if (how) out.push(mood ? pick([`${name} seemed ${how} and came across as ${mood}.`, `${name} came across as ${mood}, and seemed ${how} overall.`, `${name} was ${mood}, and overall seemed ${how}.`, `${name} sounded ${mood} and seemed ${how}.`])
    : pick([`${name} seemed ${how}.`, `Overall ${name} seemed ${how}.`, `${name} seemed ${how} when we spoke.`]));
  const look = { "Well kept": "looked well kept", OK: "looked OK", "Not well kept": "did not look well kept" }[w.look];
  const home = w.home && (w.home === "OK" ? "the room was OK" : `the room was ${lc(w.home)}`);
  if (look && home) out.push(pick([`${name} ${look}, and ${home}.`, `${name} ${look}; ${home}.`, `I noticed ${name} ${look} and ${home}.`]));
  else if (look) out.push(pick([`${name} ${look}.`, `On the call ${name} ${look}.`]));
  else if (home) out.push(`${home.replace(/^./, (c) => c.toUpperCase())}.`);
  const eat = { "Eating well": "eating well", "Not eating much": "not eating much" }[w.eating], sleep = { "Sleeping well": "sleeping well", "Poor sleep": "sleeping badly" }[w.sleep];
  const es = and([eat, sleep].filter(Boolean));
  if (es) out.push(pick([`${name} told me they were ${es}.`, `${name} said they were ${es} at the moment.`, `When I asked, ${name} said they were ${es}.`, `${name} told me they have been ${es} lately.`]));
  if (w.meds) out.push(w.meds === "Missed some" ? `${name} said they had missed some of their medication.` : `${name} said they had taken their medication as prescribed.`);
  if (w.news && w.newsLine) out.push(pick([`Something new since last time: ${dot(w.newsLine)}`, `New this time: ${dot(w.newsLine)}`]));
  if (w.words) out.push(pick([`${name} said: "${w.words}"`, `In ${name}'s words: "${w.words}"`]));
  if (w.workerLine) out.push(dot(w.workerLine));
  if (w.worry) out.push(pick([`${name} mentioned a worry: ${dot(w.worry)}`, `One worry came up: ${dot(w.worry)}`]));
  const doing = (w.today ?? []).map((x) => DOING[x]).filter(Boolean);
  if (doing.length) out.push(pick([`Today ${name} planned to ${and(doing)}.`, `${name}'s plan for today was to ${and(doing)}.`, `For the rest of the day ${name} was going to ${and(doing)}.`, `${name} said they would ${and(doing)} today.`]));
  if (w.agreed) out.push(pick([`We agreed: ${dot(w.agreed)}`, `What we agreed: ${dot(w.agreed)}`]));
  return out.join(" ");
}

// A 15-minute phone welfare check: the 3 questions worth asking, shown at the top of the one welfare screen.
export const CALL_QUESTIONS = (name = "them", next = "") => [
  `"How have you been since we last spoke?" Write what ${name} says in their own words.`,
  `"Is anything worrying you, or anything you need before our next session?" If it's urgent, deal with it now.`,
  `"Can we confirm your next session${next ? ` on ${next}` : ""}?"`,
];

// Phone checks are often logged as the same line every time. If today's answers match the most recent welfare check(s)
// exactly, a gentle word (never a block): how many in a row, or 0. notes: the file's notes; w: today's answers.
const SAME_KEYS = ["how", ...WELFARE_TAPS.map(([k]) => k), ...WELFARE_LINES.map(([k]) => k), "newsLine"];
const sig = (w) => SAME_KEYS.map((k) => [].concat(w?.[k] ?? "").join(",").toLowerCase().replace(/\s+/g, " ").trim()).join("|");
export function sameAsLast(w, notes = [], n = 3) {
  const last = notes.filter((x) => x.welfare).sort((a, b) => String(a.createdAt ?? a.date).localeCompare(String(b.createdAt ?? b.date))).slice(-n).reverse();
  const k = last.findIndex((x) => sig(x.welfare) !== sig(w));
  return k === -1 ? last.length : k;
}
export const sameLine = (k) => (k ? `These answers are the same as the last ${k === 1 ? "welfare check" : `${k} welfare checks`}. That's fine if nothing has changed, but ask how they've been in their own words and add what is different today.` : "");
