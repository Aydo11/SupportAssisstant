// Advice as you go (the session screen, liveview.js): when the worker saves an answer, a quote or a note, one short card
// says why it matters, 1 or 2 things to ask or do now, and who can help (only from the Services directory). Plain code,
// no AI, works offline (online, an AI suggestion may follow under it: aiAdviceHtml). It only suggests: the worker decides, nothing is sent or written into the note by itself.
// The word checks are the existing ones (aicore.js patternFlags: safeguarding words and the "Worth asking" signs);
// ADVICE adds the topic words and plain-English advice. Pure functions: tested with node --test.
import { patternFlags, SAFE_STEPS, HOME_TAKEN } from "./aicore.js";
import { topicOf, cleanText, clip } from "./guide.js";
import { fitting } from "./flows/safety-kit.js";
import { esc } from "./flows/kit.js";

// One row per topic: words, why (one line), ask (a question for them), act (one thing to do now), topic (guide.js TOPICS id,
// for the directory). serious: a red card with the safeguarding steps. Serious rows go first so they win.
export const ADVICE = [
  { id: "self-harm", serious: true, topic: "mental", words: /\b(self[- ]harm\w*|suicid\w*|kill (?:my|him|her|them)sel(?:f|ves)|hurt(?:ing)? (?:my|him|her|them)sel(?:f|ves)|end (?:it all|my life)|overdos\w*)\b/i,
    why: "They may be thinking of hurting themselves. Their safety comes first.",
    ask: "Ask, calmly and straight: \"Are you having thoughts of ending your life, or of hurting yourself?\" If yes, ask if they have thought how.", act: "Stay with them if they are not safe. Tell your manager or on-call today." },
  { id: "domestic-abuse", serious: true, topic: "safety", words: /\b(domestic (?:abuse|violence)|hit (?:me|her|him)|(?:partner|boyfriend|girlfriend|husband|wife|ex) (?:hurt|hits?|threaten\w*|controls?)|abus(?:e|ed|ive|ing))\b/i,
    why: "Someone may be hurting them. They may not be safe where they live.",
    ask: "Find a time to talk alone. Ask: do you feel safe at home?", act: "Do not talk to the person who may be hurting them." },
  { id: "hate", serious: true, topic: "safety", words: /\b(racis[mt]\w*|racial(?:ly)? abus\w*|homophobi\w*|transphobi\w*|islamophobi\w*|hate (?:crimes?|incidents?)|go back to (?:your|his|her|their) (?:own )?country|(?:told|shout\w* at|said to) (?:me|him|her|them)[,:]?\s*["'“‘]\s*go (?:back )?home)/i,
    why: "Someone may be picking on them because of who they are. This is called a hate incident.",
    ask: "Ask: are you safe right now? What would you like to happen?", act: "Write down the exact words that were used. Ask before you speak to the other person. It can be reported to the police." },
  { id: "cuckooing", serious: true, topic: "safety", words: new RegExp(`\\b(cuckoo\\w*|county lines|${HOME_TAKEN.source})\\b`, "i"),
    why: "Other people may be using their home. This is called cuckooing. It is a kind of exploitation.",
    ask: "Ask who comes to the flat, and if they feel they can say no.", act: "Look for signs: lots of visitors, new locks, things going missing." },
  { id: "money-taken", topic: "money", words: /\b(money (?:went|goes|has gone|had gone|was|is) missing|(?:took|taken|takes|taking|stole|stolen|steals?|stealing|nicked|nicking) (?:my |his |her |their )?(?:money|cash|bank card|card)|(?:steal(?:s|ing)?|stole|stolen|nick(?:ed|ing)) from (?:me|him|her|them)|robb(?:ed|ing) (?:me|him|her|them)|lent|lend(?:s|ing)?|borrow(?:ed|s|ing)?|owes? (?:him|her|them|someone))\b/i,
    why: "Their money keeps them housed and fed. If someone is taking it, that can be abuse.",
    ask: "Ask where the money went, and if it was their choice.", act: "Look at the bank statement or app together, if they want to." },
  { id: "missed-medicine", topic: "physical", words: /\b(missed (?:(?:his|her|their|my|a|some) )?(?:meds|medication|medicines?|tablets|pills|doses?|injection)|forg(?:o|e)t\w* (?:to take )?(?:(?:his|her|their|my) )?(?:meds|medication|medicines?|tablets|pills)|stopped (?:taking )?(?:(?:his|her|their|my) )?(?:meds|medication|medicines?|tablets)|run out of (?:(?:his|her|their|my) )?(?:meds|medication|medicines?|tablets))\b/i,
    why: "Missing medicine can make them ill. Some medicines are very risky to miss.",
    ask: "Ask how often it gets missed, and what gets in the way.", act: "Offer to ring the GP or pharmacy together." },
  { id: "new-friends", topic: "safety", words: /\b(new (?:friends?|mates?)|(?:stay|sleep)(?:s|ed|ing)? over|people (?:coming and going|staying)|crash(?:es|ed|ing)? (?:here|at))\b/i,
    why: "New people staying over can be a sign someone is using them or their home.",
    ask: "Ask who is staying, and if they want them there.", act: "Check the visitor rules together, kindly, not as a warning." },
  { id: "not-eating", topic: "food", words: /\b(not eating|(?:hasn'?t|has not|haven'?t|have not) eaten|no food|skip(?:s|ped|ping)? meals|hungry|mouldy food|out[- ]of[- ]date food)\b/i,
    why: "Not eating can be a sign of money trouble, low mood or not coping.",
    ask: "Ask what they ate yesterday, and if there is food in now.", act: "Look at food help in the directory together." },
  { id: "arrears-letter", topic: "money", words: /\b(arrears|behind (?:on|with) (?:the |my |his |her |their )?rent|rent (?:letter|owed)|owe (?:the )?rent)\b/i,
    why: "Rent arrears can put their home at risk. Acting early helps.",
    ask: "Ask to see the letter. Note the date and the amount on it.", act: "Check their Housing Benefit or Universal Credit housing costs are being paid." },
  { id: "eviction", topic: "housing", words: /\b(evict\w*|notice to quit|section (?:21|8)|kicked out|lose (?:my|his|her|their|the) (?:flat|room|home|tenancy))\b/i,
    why: "They may lose their home. Dates on letters matter.",
    ask: "Ask for the notice or letter, and check the date on it.", act: "Tell your manager today. Eviction is a last resort, so the support offered must be clear." },
  { id: "lonely", topic: "community", words: /\b(lonely|loneliness|no one to talk to|nobody to talk to|on my own all|isolated|no friends)\b/i,
    why: "Feeling alone a lot can hurt their mood and health.",
    ask: "Ask what they enjoy, or used to enjoy.", act: "Look at a group or activity together, only if they want to." },
  { id: "drink-drugs", topic: "drugs", words: /\b(drinking|drunk|alcohol|using again|relaps\w*|drugs?|spice|heroin|cocaine)\b/i,
    why: "Drink or drugs can affect their health, money, safety and home. It is a need, not a 'lifestyle choice'.",
    ask: "Ask what has changed lately, with no blame.", act: "Ask if they would like help from a drug and alcohol service." },
  { id: "hospital", topic: "physical", words: /\b(discharged|out of hospital|left hospital|(?:came|come|back) (?:home )?from hospital|released from (?:hospital|prison|custody)|due out of (?:prison|hospital))\b/i,
    why: "The first days after hospital or prison are when things often go wrong.",
    ask: "Ask if they have their medicine and know their next appointment.", act: "Check who else needs to know, like the GP, and the plan for the first three days." },
];
// A safeguarding word (aicore.js) that no row above covers, and a "Worth asking" sign with no row.
const SERIOUS = { id: "safeguarding", serious: true, topic: "safety", why: "Something they said may mean they, or someone else, are not safe.",
  ask: "Ask, kindly: are you safe right now?", act: "Write down what they said, in their own words." };
const SIGN = { id: "warning-sign", why: "This can be an early warning sign. It is worth a gentle question." };

// text: what was just saved. services: the Services directory (/api/services), or the guide's own picks with no signal.
// watch: a warning sign or money being taken: not a red card, but never tucked away in Help (liveview.js).
// Returns null (nothing to say) or { id, serious, watch, why, todo: [1 or 2 lines], services: [from the list given], steps }.
export function adviceFor(text, services = []) {
  text = String(text ?? "").trim();
  if (!text) return null;
  const flags = patternFlags(text, { hasProof: true }), sg = flags.some((f) => f.rule === "safeguarding-word"), sign = flags.find((f) => f.rule === "warning-sign");
  const row = ADVICE.find((a) => a.words.test(text) || (a.id === "self-harm" && flags.some((f) => f.area === "Self-harm and suicide")));
  if (!row && !sg && !sign) return null;
  const a = sg && !row?.serious && row?.id !== "money-taken" /* its own questions fit better */ ? SERIOUS : row ?? SIGN, serious = !!(sg || a.serious);
  // The "Worth asking" question first when there is one (not on a red card: there the row's own words lead).
  const worth = sign && !serious ? `Ask: ${sign.reason.replace(/^Worth asking:\s*/, "")}` : "";
  const todo = [worth || a.ask, a.act].filter(Boolean).slice(0, 2);
  const topic = a.topic || topicOf(text);
  return { id: a.id, serious, watch: !!(serious || sign || a.id === "money-taken"), why: a.why, todo, services: topic ? fitting(services, topic).slice(0, 2) : [], steps: serious ? SAFE_STEPS : "" };
}

// The first serious worry in a long text, looked at in parts, or null.
export const seriousIn = (text, services = []) => (String(text ?? "").match(/[\s\S]{1,500}(\s|$)/g) ?? []).map((t) => adviceFor(t, services)).find((x) => x?.serious) ?? null;

// The short card inside the worry form: what to ask or do now and who can help. The form itself tells the manager.
export const helpHtml = (a) => (a ? `<div class="card soft"><div class="lv-lbl">Ask or do now</div><ul class="lv-adv-do">${a.todo.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${a.services.length ? `<div class="lv-lbl">Who can help</div><ul class="lv-adv-svc">${a.services.map(svcLi).join("")}</ul>` : ""}</div>` : "");
const svcLi = (s) => `<li><b>${esc(s.name)}</b>${s.phone ? ` · <a href="${esc(tel(s.phone))}">${esc(s.phone)}</a>` : ""}${s.website ? ` · <a href="${esc(web(s.website))}" target="_blank" rel="noopener">Website</a>` : ""}</li>`;
const tel = (p) => `tel:${String(p).replace(/[^\d+]/g, "")}`;
const web = (w) => (/^https?:\/\//i.test(w) ? w : `https://${w}`);
// The card. Words as well as colour: a red card says "Safeguarding" in its heading.
export function adviceHtml(a) {
  if (!a) return "";
  return `<section class="lv-adv${a.serious ? " red" : ""}" aria-labelledby="lv-adv-h">
    <h2 id="lv-adv-h" class="lv-adv-h">${a.serious ? "Safeguarding: this may need action now" : "Advice"} <span class="lv-adv-you">A suggestion. You decide.</span></h2>
    <p><b>Why this matters:</b> ${esc(a.why)}</p>
    <div class="lv-lbl">Ask or do now</div><ul class="lv-adv-do">${a.todo.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    ${a.steps ? `<p class="lv-adv-steps">${esc(a.steps)} If you are worried, tell your manager.</p>` : ""}
    <div class="lv-lbl">Who can help</div>${a.services.length ? `<ul class="lv-adv-svc">${a.services.map(svcLi).join("")}</ul>` : '<p class="muted">Nothing for this in the Services directory yet. Ask your manager to add the local one.</p>'}
    <div class="lv-adv-row">${a.serious || a.id === "money-taken" ? '<button type="button" class="btn lv-adv-worry" data-adv="worry">Worried? Tell my manager</button>' : ""}
      <button type="button" class="btn ghost" data-adv="more">Ask for more</button><button type="button" class="btn quiet" data-adv="ok">Got it</button></div></section>`;
}

// ---------- The AI part (POST /api/advise, mode ADVISE): under the instant card, only online ----------
// At least 4 words: shorter text gets the instant card only.
export const aiWorthAsking = (text) => String(text ?? "").trim().split(/\s+/).filter(Boolean).length >= 4;
// The AI's reply, checked in code: 1 or 2 of each, short, and any line naming a directory service, or holding a phone
// number, a link or an email, is dropped. Who can help comes only from the directory. Returns null if nothing is left.
export function cleanAiAdvice(out, names = [], max = 2) { // max: 3 when the worker asked for help
  const bad = (s) => cleanText(s, [], 1000).dropped > 0 || names.some((n) => n && s.toLowerCase().includes(String(n).toLowerCase()));
  const line = (x) => clip(x, 200);
  const lines = (a) => (Array.isArray(a) ? a : []).map(line).filter((x) => x && !bad(x)).slice(0, max);
  const why = line(out?.why), res = { why: why && !bad(why) ? why : "", askNow: lines(out?.askNow), doNow: lines(out?.doNow), safeguarding: out?.safeguarding === true }, ifNot = line(out?.ifNot);
  if (ifNot && !bad(ifNot)) res.ifNot = ifNot;
  return res.why || res.askNow.length || res.doNow.length || res.safeguarding ? res : null;
}
// ai: { loading } or { data } (cleanAiAdvice). serious: the instant card is already red. alone: no instant card above it,
// so it carries its own Ask for more and Got it. If the AI says safeguarding and the instant card did not: a red notice
// with the Worried? button. It never alerts by itself.
export function aiAdviceHtml(ai, { serious = false, alone = false } = {}) {
  if (!ai) return "";
  const head = `<h3 class="lv-adv-h">AI suggestion: check before use</h3>`;
  if (ai.loading) return `<section class="lv-adv lv-adv-ai" aria-busy="true">${head}<p class="lv-adv-wait"><span class="lv-adv-dots" aria-hidden="true"><i></i><i></i><i></i></span> Asking the AI…</p></section>`;
  const d = ai.data, red = d.safeguarding && !serious;
  return `<section class="lv-adv lv-adv-ai${red ? " red" : ""}">${head}
    ${red ? `<p class="lv-adv-steps"><b>Safeguarding:</b> the AI thinks this may be a safeguarding concern. You decide. ${esc(SAFE_STEPS)}</p>` : ""}
    ${d.why ? `<p><b>Why this matters:</b> ${esc(d.why)}</p>` : ""}
    ${d.askNow.length ? `<div class="lv-lbl">Ask now</div><ul class="lv-adv-do">${d.askNow.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    ${d.doNow.length ? `<div class="lv-lbl">Do now</div><ul class="lv-adv-do">${d.doNow.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    ${d.ifNot ? `<p><b>If that doesn't help:</b> ${esc(d.ifNot)}</p>` : ""}
    ${red || alone ? `<div class="lv-adv-row">${red ? '<button type="button" class="btn lv-adv-worry" data-adv="worry">Worried? Tell my manager</button>' : ""}${alone ? '<button type="button" class="btn ghost" data-adv="more">Ask for more</button><button type="button" class="btn quiet" data-adv="ok">Got it</button>' : ""}</div>` : ""}</section>`;
}
