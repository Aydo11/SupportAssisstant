// The guide page "How to give good support" (#/goodsupport): what SEA is, person-centred and outcome-based support, one
// visit step by step, a weak and a good note, and the rules with their official sources. Fixed text: no AI, no resident data.
// The research behind it is docs/person-centred-outcomes.md. All people and notes on the page are made up.
import { STAGES } from "./stages.js";
import { checkWarning } from "./guide.js";

// Every rule here was read on the official page on its lastChecked date. Read the page again before you change the date.
// kind: law (in force), guidance (advice from an official body), planned (not in force on the date checked).
export const SOURCES = [
  { kind: "law", name: "Housing Benefit rules on exempt accommodation", at: "Consequential Provisions Regulations 2006, Schedule 3, paragraph 4", url: "https://www.legislation.gov.uk/uksi/2006/217/schedule/3", lastChecked: "2026-12-22",
    says: "The home must come from a housing association, a charity, a voluntary organisation or a county council. They, or someone acting for them, must also give the person care, support or supervision." },
  { kind: "guidance", name: "Housing Benefit guidance for supported housing claims", at: "GOV.UK, for councils", url: "https://www.gov.uk/government/publications/housing-benefit-guidance-for-supported-housing-claims/housing-benefit-guidance-for-supported-housing-claims", lastChecked: "2026-12-22",
    says: "Support must be more than minimal. There is no set number of hours. Councils look at what is done, how long it takes and how it is given. They can ask to see needs assessments and support plans." },
  { kind: "law", name: "Supported Housing (Regulatory Oversight) Act 2023", at: "In force: it lets the government set standards and licensing", url: "https://www.legislation.gov.uk/ukpga/2023/26", lastChecked: "2026-12-22",
    says: "The government can publish national standards for supported housing, and make rules so that landlords need a licence." },
  { kind: "planned", name: "National Supported Housing Standards and licensing", at: "GOV.UK, the government's reply to its consultation", url: "https://www.gov.uk/government/consultations/supported-housing-regulation-consultation/outcome/supported-housing-regulation-consultation-government-response", lastChecked: "2026-12-22",
    says: "Planned standards include person-centred support, empowerment, and staff and safeguarding. The rules were still being written when we checked. Ask your manager if they have started." },
  { kind: "guidance", name: "Birmingham quality standards and Charter of Rights", at: "BVSC, with Birmingham City Council", url: "https://www.bvsc.org/quality-standards", lastChecked: "2026-12-22",
    says: "Residents have the right to feel safe, to live in decent conditions, to know what support they should get, to have their things kept safe, and to get advice and challenge us." },
  { kind: "law", name: "Care Act 2014, section 1", at: "Wellbeing", url: "https://www.legislation.gov.uk/ukpga/2014/23/section/1", lastChecked: "2026-12-22",
    says: "Councils must promote a person's wellbeing. That includes dignity, health, safety, a suitable home, and control over daily life. This duty is on the council, but it is a good guide for us too." },
  { kind: "law", name: "Care Act 2014, section 42", at: "Safeguarding", url: "https://www.legislation.gov.uk/ukpga/2014/23/section/42", lastChecked: "2026-12-22",
    says: "The council must look into it when an adult with care and support needs may be at risk of abuse or neglect, and cannot protect themselves because of those needs. Taking someone's money can be abuse." },
  { kind: "law", name: "Mental Capacity Act 2005, section 1", at: "Making choices", url: "https://www.legislation.gov.uk/ukpga/2005/9/section/1", lastChecked: "2026-12-22",
    says: "Start by believing the person can decide for themselves. Give them all the help you can to decide. A choice you think is unwise does not mean they can't choose." },
  { kind: "law", name: "Equality Act 2010, section 4", at: "Fair treatment", url: "https://www.legislation.gov.uk/ukpga/2010/15/section/4", lastChecked: "2026-12-22",
    says: "The law protects people because of age, disability, gender reassignment, marriage or civil partnership, pregnancy and maternity, race, religion or belief, sex, and sexual orientation." },
  { kind: "guidance", name: "Data protection principles", at: "The ICO, which looks after data rights", url: "https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-protection-principles/a-guide-to-the-data-protection-principles/", lastChecked: "2026-12-22",
    says: "Write only what is needed. Keep it right, up to date and safe." },
  { kind: "guidance", name: "Strengths-based approaches", at: "SCIE, on the Care Act", url: "https://www.scie.org.uk/strengths-based-approaches/guidance/", lastChecked: "2026-12-22",
    says: "Work with the person as a partner. Build on what they can do, the people they know and what is near them." },
];
const KIND = { law: "Law", guidance: "Guidance", planned: "Planned, not law yet" };

// One line to do and one to say for each stage of a visit, in the order Pathway shows them (stages.js).
export const VISIT = {
  ready: ["Read the last next step and what matters to them. Pick one thing to work on.", "Last time you wanted to sort the letter. Is that still the main thing?"],
  checkin: ["Ask how the last next step went. Ask what went well, not only what went wrong.", "What's gone well since I saw you?"],
  focus: ["Do one real thing together. Let them hold the phone, the pen or the letter.", "Do you want to do this bit, or shall we do it together?"],
  next: ["Agree one small step. Say who will do it, and by what day.", "What feels like a step you could do this week?"],
  felt: ["Ask how it felt, and if they feel safe. Write their own words.", "How was today for you? Is there anything worrying you?"],
  tell: ["Say what happened while it is fresh. Leave out what you don't know.", "I'm going to write down what we did. Tell me if I miss anything."],
  check: ["Read every line. Fix anything that is not true. Add the proof.", "Is this how it happened?"],
  sign: ["Read it back to them, then sign. Do it the same day.", "This is what I've written. Is it right? Do you want to add anything?"],
};

// The same visit, from the need to the next step.
const CHAIN = [
  ["Need", "Why are we doing this?", "Sam is behind with the rent. The risk score for money is 6."],
  ["What we did", "What did you do together?", "We opened the rent letter and made a weekly budget."],
  ["What it made", "What is there now that wasn't before?", "A payment plan: £5 a week from Fri 22 Jan."],
  ["What changed", "What is different for them?", "Sam said: \"I opened it myself. Last month I'd have binned it.\""],
  ["Proof", "How could someone check?", "A photo of the letter, and the budget, saved to Proofs."],
  ["Next step", "Who does what, by when?", "Sam sets up the payment by Fri 22 Jan. Jo texts Sam the day before."],
];

const SAY = [
  ["What matters most to you right now?", "We need to do your support plan."],
  ["Shall we ring them together?", "I'll sort it for you."],
  ["You didn't make the appointment. What got in the way?", "You failed to engage."],
  ["That's your choice. Can I tell you what might happen?", "You can't do that."],
];

const ul = (items) => `<ul>${items.map((x) => `<li>${x}</li>`).join("")}</ul>`;
const niceDate = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const PARTS = [
  ["sea", "What SEA is"], ["person", "Person-centred support"], ["outcome", "Outcome-based support"], ["visit", "One visit, step by step"],
  ["notes", "A weak note and a good note"], ["hard", "When it is hard"], ["rules", "The rules and where they come from"],
];

export function goodSupportHtml(today) {
  const body = {
    sea: `<p><b>SEA</b> is short for <b>supported exempt accommodation</b>. It is housing where people get support as well as a room. It is for people who need help to live well and keep a home.</p>
      <p>Housing Benefit has special rules for this housing <b>because support comes with it</b>. So the support has to be real, regular and written down.</p>
      <p>The support must be <b>more than minimal</b>. That means more than a tiny amount. There is no set number of hours. What counts is what you do, how often, and if it helps the person.</p>
      <div class="gs-two"><div class="card"><h3>This is support</h3>${ul(["Regular time with the person, one to one", "Help with rent, budgets, benefits and bills", "Help to see a GP, or a drug, alcohol or mental health service", "Learning to cook, clean, travel or keep to the house rules", "Getting ready to move on"])}</div>
      <div class="card"><h3>Not enough on its own</h3>${ul(["A quick \"you OK?\" at the door", "A room check or a repair", "Being on call for emergencies", "A leaflet or phone number, with no help to use it", "Doing it all for them"])}</div></div>`,
    person: `<p>Start with the person, not the form. Find out what matters to them. Then work on it <b>with</b> them, not <b>for</b> them.</p>
      ${ul(["<b>They choose.</b> Ask what they want to work on. Your plan can wait.", "<b>Look for strengths.</b> What can they do already? Who helps them?", "<b>Go at their pace.</b> Small steps are fine. Setbacks are normal.", "<b>No is an answer.</b> Write down that they said no, and why if they tell you. Try again another day.", "<b>Use their words.</b> Write what they said, just as they said it."])}
      <p><b>A quick test:</b> put another person's name in your note. If it still makes sense, it is not about this person yet.</p>
      <div class="gs-two"><div class="card"><h3>Try saying</h3>${ul(SAY.map(([a]) => `"${a}"`))}</div><div class="card"><h3>Try not to say</h3>${ul(SAY.map(([, b]) => `"${b}"`))}</div></div>`,
    outcome: `<p>An <b>outcome</b> is what changed for the person. It is not the same as what you did. "We filled in a form" is what you did. "Sam now has money for food each week" is an outcome.</p>
      <p>Keep asking: <b>"...and then what happened?"</b></p>
      <dl class="card gs-chain">${CHAIN.map(([k, q, eg]) => `<div><dt>${k}<span class="muted">${q}</span></dt><dd>${eg}</dd></div>`).join("")}</dl>
      <p>Keeping things steady is an outcome too. Holding on to a home in a hard month counts. If nothing changed today, say so. Then agree a next step that could change something.</p>`,
    visit: `<p>Pathway takes you through these ${STAGES.length} steps in order. You can speak or type.</p>
      <ol class="gs-steps">${STAGES.map((s) => `<li class="card"><p class="muted">${s.group} the visit</p><h3>${s.title}</h3><p>${VISIT[s.key][0]}</p><p><b>You could say:</b> "${VISIT[s.key][1]}"</p></li>`).join("")}</ol>`,
    notes: `<p>Sam and Jo are made up. Both notes are about the same visit.</p>
      <div class="gs-two"><div class="card"><h3>Weak note</h3><p>Visited Sam. Discussed rent arrears. Advised Sam to engage with the plan. All fine. Will chase next week.</p>
      <h4>Why it is weak</h4>${ul(["It could be about anyone.", "It does not say what came out of it.", "None of Sam's words are there.", "\"Will chase\" does not say who, what or when."])}</div>
      <div class="card"><h3>Good note</h3><p>Thu 14 Jan, 10:00 to 11:00, in person at Sam's home.</p>
      <p><b>Goal and risk:</b> Money (goal 1, risk score 6). Sam chose this.</p><p><b>What we did:</b> We opened the rent letter together and made a weekly budget.</p>
      <p><b>What Sam did:</b> Rang the rent team and asked for a payment plan, with Jo sitting beside them.</p><p><b>What came out of it:</b> Payment plan agreed: £5 a week from Fri 22 Jan. Letter and budget saved to Proofs.</p>
      <p><b>What changed:</b> Sam said: "I opened it myself. Last month I'd have binned it."</p><p><b>Safe:</b> Jo asked. Sam said they feel safe at home.</p>
      <p><b>Next step:</b> Sam sets up the payment by Fri 22 Jan. Jo texts Sam on Thu 21 Jan.</p>
      <h4>Why it is good</h4>${ul(["You can see what Sam did, not only the worker.", "Someone else could check it.", "It has Sam's own words.", "The next step has a name and a day."])}</div></div>`,
    hard: `<div class="card"><h3>You are worried about them</h3><p>If someone is in danger now, call <a href="tel:999"><b>999</b></a>. Then tell your manager or on-call straight away. On the session screen, tap <b>Worried?</b> to send it to your manager.</p>
      <p>Don't promise to keep it secret. Don't ask lots of questions. Write what you saw and heard, in their words.</p></div>
      <div class="card"><h3>They say no</h3><p>That is their choice. Ask if there is something smaller, or a better day. Write down what you offered and what they said.</p></div>
      <div class="card"><h3>They don't answer</h3><p>On the session screen, tap <b>Didn't happen?</b> Pathway asks what you tried and tells you what to do next. A missed visit is never written up as a visit.</p></div>
      <div class="card"><h3>You got something wrong</h3><p>Tell your manager. Never change or backdate a signed note. Add a late entry with today's date.</p></div>`,
    rules: `<p>This is plain-English help, not legal advice. If you are not sure, ask your manager.</p>
      <ul class="gs-src">${SOURCES.map((s) => { const old = checkWarning(s, today); return `<li class="card"><p><span class="pill">${KIND[s.kind]}</span></p><h3>${s.name}</h3><p class="muted">${s.at}</p><p>${s.says}</p>
        <p><a href="${s.url}" target="_blank" rel="noopener noreferrer">Read the official page<span class="sr"> about ${s.name} (opens in a new tab)</span></a></p><p class="muted">We last checked this on ${niceDate(s.lastChecked)}.${old ? ` <b>${old}.</b>` : ""}</p></li>`; }).join("")}</ul>`,
  };
  return `<div class="gs-page"><div class="tk-hhead"><p class="au-k">Guide for support workers</p><h1>How to give good support</h1><p class="muted">What SEA is, how to put the person first, and how to show what changed. It takes about 10 minutes to read.</p></div>
    <nav class="card no-print" aria-label="On this page"><ol class="gs-toc">${PARTS.map(([k, t]) => `<li><button type="button" class="link-btn" data-gs="${k}">${t}</button></li>`).join("")}</ol></nav>
    ${PARTS.map(([k, t]) => `<section id="gs-${k}" aria-labelledby="gs-h-${k}"><h2 id="gs-h-${k}" tabindex="-1">${t}</h2>${body[k]}</section>`).join("")}
    <div class="row no-print"><button type="button" class="btn ghost" id="gs-print">Print this guide</button><a class="btn ghost" href="#/help">Back to Help</a></div></div>`;
}

export function goodSupportPage(app, { today }) {
  app.innerHTML = goodSupportHtml(today);
  // Buttons, not #links: the address after # is the app's own page address.
  app.querySelectorAll("[data-gs]").forEach((b) => (b.onclick = () => { const h = app.querySelector(`#gs-h-${b.dataset.gs}`); h.scrollIntoView(); h.focus({ preventScroll: true }); }));
  app.querySelector("#gs-print").onclick = () => print();
}
