// Watch and try: short practice clips for the live session (watchview.js plays them). Pure data and rules, shared by the page and tests.
// Fictional people and letters only. Precise dates, prices and labels live in the overlay text (captions, items, feedback),
// never in the video itself, so a clip never goes out of date and the prompts (for making the clips) hold no numbers.
// Watching or finishing a clip never changes a support outcome, risk rating, referral, booking, application or progress count.
//
// Clips are about 10 seconds each (setup, then reveal); captions end by 12 s.
// To add a video: add an entry (the schema below) to MORE_VIDEOS in videolib-more.js, put its files in public/videos/
// (<id>-setup.mp4, <id>-reveal.mp4, <id>.jpg; any can be missing: the player shows a calm card and the captions as text),
// then run `node --test`: checkVideo lists anything wrong.
//
// { id, title, topic: <guide TOPICS id>, then: { flow?: <activity FLOWS id>, material?: <material kind>, label }, minutes, private,
//   clips: { setup, reveal, poster }, captions: { setup: [[startSec, endSec, "text"], ...], reveal: [...] }, transcript,
//   decision: { kind: "tap"|"order"|"choose"|"predict", prompt, items: [{ id, label, x?, y? }], answer: [ids] (empty = no right answer),
//     hint, feedback: { right, notQuite, any } }, worker, safety, prompts: { setup, reveal } }
import { TOPICS } from "./guide.js";
import { FLOWS } from "./activity.js";
import { MORE_VIDEOS, VIDEO_STYLE } from "./videolib-more.js";

const clips = (id) => ({ setup: `/videos/${id}-setup.mp4`, reveal: `/videos/${id}-reveal.mp4`, poster: `/videos/${id}.jpg` });

export const VIDEOS = [
  { id: "post-sort", title: "Opening and sorting post", topic: "id", then: { flow: "post", label: "Sort your letters" }, minutes: 1, private: false, clips: clips("post-sort"),
    captions: {
      setup: [[0, 3.5, "Sam has a pile of post on the table."], [3.5, 7, "This one is about a repair in the flat."], [7, 10, "Some letters need an answer by a date. Where is it?"]],
      reveal: [[0, 3.5, "The reply date is near the top: Tuesday 9 June."], [3.5, 7, "Today is Monday 8 June. That is tomorrow."], [7, 10, "Sam puts it on the Needs action pile."]] },
    transcript: "Sam has a pile of post on the table. This one is about a repair in the flat. Some letters need an answer by a date. Where is it? The reply date is near the top: Tuesday 9 June. Today is Monday 8 June. That is tomorrow. Sam puts it on the Needs action pile.",
    decision: { kind: "tap", prompt: "Tap where it says when to reply.", hint: "Look for the words Please reply by.",
      items: [{ id: "from", label: "From: Repairs team", x: 32, y: 14 }, { id: "date", label: "Please reply by Tuesday 9 June", x: 64, y: 30 }, { id: "ref", label: "Our ref: PRACTICE-104", x: 30, y: 58 }, { id: "sign", label: "Yours sincerely", x: 40, y: 84 }],
      answer: ["date"],
      feedback: { right: "The reply date is here: Tuesday 9 June. Want to try another letter or look at yours?", notQuite: "That part tells you something else. The reply date is here, after Please reply by. Want to see it again?", any: "" } },
    worker: "Use the practice letter first, then their own post. Do not record what is in their letters, only what was sorted and any reply dates you both checked.",
    safety: "If a letter is about court, eviction or money owed, put it on Ask for help and deal with it today. Practice letters are not real.",
    prompts: { setup: `${VIDEO_STYLE} Scene: A calm adult at a kitchen table opens a small pile of envelopes one at a time and reads a letter, soft daylight, no readable text.`,
      reveal: `${VIDEO_STYLE} Scene: The same adult points to the top of a letter, nods, and places it on a separate small pile marked with a coloured sticky note, no readable text.` } },

  { id: "budget-week", title: "Budgeting for the week", topic: "money", then: { flow: "budget", material: "budget", label: "Open the budget sheet" }, minutes: 1, private: false, clips: clips("budget-week"),
    captions: {
      setup: [[0, 3.5, "Jo gets £84 for the week after rent."], [3.5, 7, "On Monday Jo spends £40 on a takeaway and a top-up."], [7, 10, "What do you think happens by Friday?"]],
      reveal: [[0, 3.5, "By Thursday there is £6 left."], [3.5, 7, "Jo writes the week down: money in, money out."], [7, 10, "Next week Jo pays gas and food first."]] },
    transcript: "Jo gets £84 for the week after rent. On Monday Jo spends £40 on a takeaway and a top-up. What do you think happens by Friday? By Thursday there is £6 left. Jo writes the week down: money in, money out. Next week Jo pays gas and food first.",
    decision: { kind: "predict", prompt: "What do you think happens by Friday?", hint: "£84 take away £40. Is the rest enough for food, gas and the bus?",
      items: [{ id: "fine", label: "Jo has plenty left" }, { id: "short", label: "Jo runs short before Friday" }, { id: "unsure", label: "Not sure" }],
      answer: ["short"],
      feedback: { right: "Yes. £44 is left for food, gas and the bus, and it runs out. Want to try your own week?", notQuite: "Let's see. After Monday, £44 is left for food, gas and the bus. Here is what happens.", any: "" } },
    worker: "Do the real numbers on the budget sheet together. Record the budget, not how they spent money before.",
    safety: "Not financial advice. If they are short on rent, gas or food, use the Services directory for money help.",
    prompts: { setup: `${VIDEO_STYLE} Scene: An adult in a small flat counts coins and looks at a shopping bag and a takeaway box on the counter, calm, no readable numbers.`,
      reveal: `${VIDEO_STYLE} Scene: The same adult writes in a notebook with two columns at a table, then puts the notebook on the fridge, calm, no readable numbers.` } },

  { id: "job-fit", title: "Finding a suitable job", topic: "work", then: { flow: "job", material: "cv", label: "Open the vacancy shortlist" }, minutes: 1, private: false, clips: clips("job-fit"),
    captions: {
      setup: [[0, 3.5, "Priya wants work in the daytime, near home."], [3.5, 7, "Priya compares three job adverts."], [7, 10, "Which one fits what Priya wants?"]],
      reveal: [[0, 3.5, "Kitchen porter: days, 15 minutes on the bus."], [3.5, 7, "Priya puts it on the shortlist."], [7, 10, "The others are nights or too far."]] },
    transcript: "Priya wants work in the daytime, near home. Priya compares three job adverts. Which one fits what Priya wants? Kitchen porter: days, 15 minutes on the bus. Priya puts it on the shortlist. The others are nights or too far.",
    decision: { kind: "choose", prompt: "Which job fits daytime hours, near home?", hint: "Check the hours first, then the travel.",
      items: [{ id: "warehouse", label: "Warehouse: nights, 20 minutes away" }, { id: "porter", label: "Kitchen porter: 8am to 2pm, 15 minutes by bus" }, { id: "driver", label: "Delivery driver: days, needs a car" }],
      answer: ["porter"],
      feedback: { right: "Yes. Days, and close by bus. Want to try another or look at real jobs?", notQuite: "That one has nights or needs a car. The kitchen porter job is days and 15 minutes away.", any: "" } },
    worker: "Use real adverts they found. Their reasons go in their own words. A shortlist is not an application.",
    safety: "Never ask for bank or ID details for an advert. If a job sounds too good or wants money up front, check it together.",
    prompts: { setup: `${VIDEO_STYLE} Scene: An adult on a sofa scrolls job adverts on a phone and frowns thoughtfully, then looks out of a window at a bus stop, no readable text.`,
      reveal: `${VIDEO_STYLE} Scene: The same adult smiles slightly and taps the phone screen, then writes a short note on paper, no readable text.` } },

  { id: "appointment-call", title: "Making an appointment call", topic: "physical", then: { flow: "call", material: "appt", label: "Plan your call" }, minutes: 1, private: false, clips: clips("appointment-call"),
    captions: {
      setup: [[0, 3.5, "Lee needs to book a doctor's appointment."], [3.5, 7, "A call goes better in the right order."], [7, 10, "What comes first, and what comes last?"]],
      reveal: [[0, 3.5, "Name and date of birth, then why you are calling."], [3.5, 7, "Lee writes down the time: Thursday 11 June, 10:20."], [7, 10, "Lee says it back to check it is right."]] },
    transcript: "Lee needs to book a doctor's appointment. A call goes better in the right order. What comes first, and what comes last? Name and date of birth, then why you are calling. Lee writes down the time: Thursday 11 June, 10:20. Lee says it back to check it is right.",
    decision: { kind: "order", prompt: "Put the call in order.", hint: "You say who you are before you say what you need.",
      items: [{ id: "name", label: "Say your name and date of birth" }, { id: "why", label: "Say why you are calling" }, { id: "write", label: "Write down the date and time" }, { id: "check", label: "Say it back to check" }],
      answer: ["name", "why", "write", "check"],
      feedback: { right: "That's the order. Want to try another or plan your own call?", notQuite: "Close. Who you are comes first, and checking comes last. Here it is in order.", any: "" } },
    worker: "Plan the real call together. The tenant makes the call if they want to. A plan is not a booking: only record a booking once it is really made.",
    safety: "Support, not treatment: no medical advice. For urgent health worries call 111, or 999 in an emergency.",
    prompts: { setup: `${VIDEO_STYLE} Scene: An adult sits by a window with a phone, a letter and a pen, takes a breath and dials, calm, no readable text.`,
      reveal: `${VIDEO_STYLE} Scene: The same adult speaks on the phone, writes on a notepad, then nods and repeats something back, calm, no readable text.` } },

  { id: "recovery-appointment", title: "Preparing for a drug or alcohol support appointment", topic: "drugs", then: { flow: "drugs", material: "appt", label: "Get ready for your appointment" }, minutes: 1, private: true, clips: clips("recovery-appointment"),
    captions: {
      setup: [[0, 3.5, "Alex has a first appointment with a support service."], [3.5, 7, "Alex writes down what matters to them."], [7, 10, "What would you want to say first?"]],
      reveal: [[0, 3.5, "There is no wrong answer. Alex says it in their own words."], [3.5, 7, "The worker at the service listens and asks what would help."], [7, 10, "Alex leaves with a date for next time."]] },
    transcript: "Alex has a first appointment with a support service. Alex writes down what matters to them. What would you want to say first? There is no wrong answer. Alex says it in their own words. The worker at the service listens and asks what would help. Alex leaves with a date for next time.",
    decision: { kind: "choose", prompt: "What would you want to say first?", hint: "Pick the one that feels most like you. You can change it.",
      items: [{ id: "help", label: "I want some help, but I'm not sure what" }, { id: "goal", label: "I want to cut down" }, { id: "nervous", label: "I'm nervous about being here" }, { id: "later", label: "I'd rather not say yet" }],
      answer: [],
      feedback: { right: "", notQuite: "", any: "That's a good way to start. It's your choice what you share. Want to try another or get ready for yours?" } },
    worker: "Private and optional. Record only what they choose to share, in their words. No clinical advice, doses, detox or diagnosis.",
    safety: "Support, not treatment. If they seem very unwell, very drunk or high, or may have overdosed, call 999. Follow safeguarding if you are worried.",
    prompts: { setup: `${VIDEO_STYLE} Scene: An adult sits in a calm waiting room holding a folded note, looking a little nervous, soft light, no readable text.`,
      reveal: `${VIDEO_STYLE} Scene: The same adult talks with a friendly support worker across a small table, both relaxed, the adult leaves with a small card, no readable text.` } },

  { id: "home-routine", title: "Building a manageable home routine", topic: "home", then: { flow: "routine", label: "Build your routine" }, minutes: 1, private: false, clips: clips("home-routine"),
    captions: {
      setup: [[0, 3.5, "Chris wants mornings to feel easier."], [3.5, 7, "Chris picks a few small things, not everything."], [7, 10, "What order would work for you?"]],
      reveal: [[0, 3.5, "Chris tries it for a week."], [3.5, 7, "Some days it works, some days it doesn't. That's normal."], [7, 10, "Chris keeps the steps that help."]] },
    transcript: "Chris wants mornings to feel easier. Chris picks a few small things, not everything. What order would work for you? Chris tries it for a week. Some days it works, some days it doesn't. That's normal. Chris keeps the steps that help.",
    decision: { kind: "order", prompt: "Put these in an order that would work for you.", hint: "There is no right order. Start with the easiest.",
      items: [{ id: "up", label: "Get up at the same time" }, { id: "wash", label: "Wash and get dressed" }, { id: "eat", label: "Eat something" }, { id: "tidy", label: "Tidy one small thing" }],
      answer: [],
      feedback: { right: "", notQuite: "", any: "That order works. Want to try another or build your own routine?" } },
    worker: "Their routine, their order. Record the steps they chose, not how they live now.",
    safety: "If they mention not eating, not sleeping or not coping, ask how they are and follow the mental health guide.",
    prompts: { setup: `${VIDEO_STYLE} Scene: An adult in a tidy small bedroom opens curtains in the morning, stretches, and looks at a short handwritten list, calm.`,
      reveal: `${VIDEO_STYLE} Scene: The same adult makes a simple breakfast, wipes a counter, and ticks a short list on the fridge, calm, warm light.` } },
];

export const ALL_VIDEOS = [...VIDEOS, ...MORE_VIDEOS];
const KINDS = ["tap", "order", "choose", "predict"];

// Problems with one entry, in plain words ([] = fine).
export function checkVideo(v = {}) {
  const p = [], str = (x) => typeof x === "string" && x.trim().length > 0, id = v.id;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id ?? "")) p.push("id: lower-case words joined by -");
  for (const k of ["title", "transcript", "worker", "safety"]) if (!str(v[k])) p.push(`${k}: missing`);
  if (!TOPICS.some((t) => t.id === v.topic)) p.push(`topic: "${v.topic}" is not a guide topic`);
  if (!str(v.then?.label)) p.push("then.label: missing");
  if (v.then?.flow && !FLOWS[v.then.flow]) p.push(`then.flow: "${v.then.flow}" is not an activity flow`);
  if (!(v.minutes > 0 && v.minutes <= 5)) p.push("minutes: 1 to 5");
  if (typeof v.private !== "boolean") p.push("private: true or false");
  const c = clips(id);
  for (const k of ["setup", "reveal", "poster"]) if (v.clips?.[k] !== c[k]) p.push(`clips.${k}: should be ${c[k]}`);
  for (const k of ["setup", "reveal"]) {
    const cs = v.captions?.[k];
    if (!Array.isArray(cs) || !cs.length) { p.push(`captions.${k}: missing`); continue; }
    if (cs.at(-1)[1] > 12) p.push(`captions.${k}: clips are about 10 seconds, so captions end by 12`);
    cs.forEach(([a, b, t], i) => { if (!(a >= 0 && b > a && (i === 0 || a >= cs[i - 1][1])) || !str(t)) p.push(`captions.${k}[${i}]: needs start < end, in order, and text`); });
  }
  const d = v.decision ?? {}, ids = (d.items ?? []).map((x) => x.id);
  if (!KINDS.includes(d.kind)) p.push(`decision.kind: one of ${KINDS.join(", ")}`);
  if (!str(d.prompt) || !str(d.hint)) p.push("decision: prompt and hint needed");
  if (ids.length < 2 || new Set(ids).size !== ids.length || (d.items ?? []).some((x) => !str(x.id) || !str(x.label))) p.push("decision.items: 2 or more, each with its own id and a label");
  if (d.kind === "tap" && (d.items ?? []).some((x) => !(x.x >= 0 && x.x <= 100 && x.y >= 0 && x.y <= 100))) p.push("decision.items: tap items need x and y from 0 to 100");
  if (!Array.isArray(d.answer) || d.answer.some((a) => !ids.includes(a))) p.push("decision.answer: ids from items");
  else if (d.kind === "order" && d.answer.length && d.answer.length !== ids.length) p.push("decision.answer: an order needs every item, or none");
  else if (d.answer.length ? !str(d.feedback?.right) || !str(d.feedback?.notQuite) : !str(d.feedback?.any)) p.push(d.answer?.length ? "decision.feedback: right and notQuite needed" : "decision.feedback: any needed (no right answer)");
  for (const k of ["setup", "reveal"]) if (!str(v.prompts?.[k])) p.push(`prompts.${k}: missing`); else if (/[0-9£]/.test(v.prompts[k].replace(VIDEO_STYLE, ""))) p.push(`prompts.${k}: no numbers or prices in the video (put them in the overlay text)`);
  return p;
}

// Clips for today: those whose topic or follow-on flow is one of the keys (guide topic ids or activity flow ids).
export const videosFor = (keys, list = ALL_VIDEOS) => { const k = [keys].flat().filter(Boolean); return list.filter((v) => k.includes(v.topic) || k.includes(v.then?.flow)); };
export const videoById = (id, list = ALL_VIDEOS) => list.find((v) => v.id === id) ?? null;

// How their answer went: "right", "notQuite" or "any" (no right answer). picked: ids (one for tap/choose/predict, all in order for order).
export function judge(v, picked = []) {
  const a = v.decision.answer;
  if (!a.length) return "any";
  return v.decision.kind === "order" ? (a.every((x, i) => picked[i] === x) ? "right" : "notQuite") : a.includes(picked[0]) ? "right" : "notQuite";
}
// The caption showing at second t (or "").
export const captionAt = (cs = [], t = 0) => cs.find(([a, b]) => t >= a && t < b)?.[2] ?? "";
