// The list behind the tenants' "Get support" page (support.html) and its editor (supportview.js). Pure: no page, no network.
// Every row below was opened on the publisher's own page on its "checked" day. Staff change the live copy in Settings, never here.
export const NATIONS = ["England", "Scotland", "Wales", "Northern Ireland"];
export const SECTIONS = [["urgent", "Urgent mental health support"], ["money", "Money"], ["energy", "Gas and electric"], ["benefits", "Benefits"], ["housing", "Housing and repairs"],
  ["food", "Food safety"], ["health", "Health appointments and travel"], ["general", "Not sure who to ask?"]];
export const sectionName = (id) => SECTIONS.find((s) => s[0] === id)?.[1] ?? "";
// My Week shows these by id as its sources, so they can be changed but never removed.
export const KEEP_IDS = ["moneyhelper-budget", "energy-help", "benefits-help", "talk-to-us", "food-leftovers", "food-chilling", "food-cooking", "food-allergens", "gp-appointment", "travel-help"];
const STALE_DAYS = 183;

const UK = NATIONS, GB = ["England", "Scotland", "Wales"], NOT_SCOTLAND = ["England", "Wales", "Northern Ireland"], checked = "2026-12-26";
const row = (id, section, nations, publisher, title, url, about, phone = "", text = "") => ({ id, section, publisher, title, url, phone, text, nations: [...nations], checked, about });
export const SEED = [
  row("nhs-111-england", "urgent", ["England"], "NHS", "Where to get urgent help for mental health", "https://www.nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/", "Call 111 and pick the mental health option. You can also use 111 online.", "111"),
  row("nhs-24-scotland", "urgent", ["Scotland"], "NHS inform", "Get urgent mental health help", "https://www.nhsinform.scot/illnesses-and-conditions/mental-health/mental-health-support/get-urgent-mental-health-help/", "Is your GP practice open? Ask them first. If it is closed or can't help, call 111 and pick the mental health option. It is free.", "111"),
  row("nhs-111-wales", "urgent", ["Wales"], "Welsh Government", "NHS 111 Press 2", "https://www.gov.wales/nhs-111-press-2", "Call 111 and press 2 to talk to a mental health worker near you. Free, day and night, for all ages.", "111"),
  row("lifeline-ni", "urgent", ["Northern Ireland"], "Lifeline", "Lifeline is always here to help", "https://www.lifelinehelpline.info/", "Talk to a trained counsellor. Free, day and night.", "0808 808 8000"),
  row("samaritans", "urgent", UK, "Samaritans", "Contact a Samaritan", "https://www.samaritans.org/how-we-can-help/contact-samaritan/", "Talk to someone who will listen. Free, any time, day or night.", "116 123"),
  row("shout", "urgent", UK, "Shout", "Get help - free, 24/7, confidential mental health text support service", "https://giveusashout.org/get-help/", "Would you rather text? Text the word Shout to 85258. Free, day and night.", "", "85258"),
  row("breathing-space-scotland", "urgent", ["Scotland"], "Breathing Space", "Need help now?", "https://www.breathingspace.scot/need-help-now/", "Talk to someone if you feel low or worried. Free. Open 6pm to 2am Monday to Thursday, and all weekend from 6pm Friday to 6am Monday.", "0800 83 85 87"),
  row("call-wales", "urgent", ["Wales"], "C.A.L.L. Helpline", "We are the mental health helpline for Wales", "https://callhelpline.org.uk/", "Talk to someone, or ask what help is near you. Open day and night.", "0800 132 737"),
  row("crisis-ni", "urgent", ["Northern Ireland"], "nidirect", "Mental health emergency - if you're in crisis or despair", "https://www.nidirect.gov.uk/articles/mental-health-emergency-if-youre-crisis-or-despair", "Who to go to in Northern Ireland, such as your GP, the out of hours GP or the hospital."),

  row("moneyhelper-budget", "money", UK, "MoneyHelper", "Budget planner", "https://www.moneyhelper.org.uk/en/everyday-money/budgeting/budget-planner", "A free online tool. Add the money you get and spend, and see what is left."),
  row("emergency-money-england", "money", ["England"], "GOV.UK", "Get help with the cost of living from your local council", "https://www.gov.uk/cost-living-help-local-council", "If you can't pay for food, bills or things you need, your council may be able to help."),
  row("emergency-money-scotland", "money", ["Scotland"], "mygov.scot", "Scottish Welfare Fund - help with living costs", "https://www.mygov.scot/scottish-welfare-fund", "Grants for an emergency, or to help you live on your own. You don't pay them back. You ask your council."),
  row("emergency-money-wales", "money", ["Wales"], "Welsh Government", "Discretionary Assistance Fund (DAF)", "https://www.gov.wales/discretionary-assistance-fund-daf", "Grants for things like food, gas, electric or emergency travel. You don't pay them back."),
  row("emergency-money-ni", "money", ["Northern Ireland"], "nidirect", "Finance Support", "https://www.nidirect.gov.uk/campaigns/finance-support", "Short-term help with money. Lines are open 9am to 4pm, Monday to Friday.", "0800 587 2750"),

  row("energy-help", "energy", GB, "GOV.UK", "Help with your energy bills", "https://www.gov.uk/get-help-energy-bills", "What help you can get, and what to do if you can't top up your meter."),
  row("energy-supplier", "energy", GB, "Ofgem", "Get help with your home or business energy bills", "https://www.ofgem.gov.uk/your-energy-supply/your-energy-bill/get-help-your-home-or-business-energy-bills", "How to ask your energy company for a payment plan or other help."),
  row("energy-help-ni", "energy", ["Northern Ireland"], "nidirect", "Advice if you're struggling to pay your energy bills", "https://www.nidirect.gov.uk/articles/advice-if-youre-struggling-pay-your-energy-bills", "What to ask your energy company, and where to get free advice."),

  row("benefits-help", "benefits", GB, "GOV.UK", "Benefits calculators", "https://www.gov.uk/benefits-calculators", "Check what benefits you could get. It is free and you don't give your name."),
  row("benefits-help-scotland", "benefits", ["Scotland"], "mygov.scot", "Benefits", "https://www.mygov.scot/browse/benefits", "Benefits and grants in Scotland, and how to get help to apply."),
  row("benefits-help-ni", "benefits", ["Northern Ireland"], "nidirect", "Unclaimed benefits? Make the call", "https://www.nidirect.gov.uk/campaigns/unclaimed-benefits", "Call to check you get all the benefits and help you should. Your phone company may charge.", "0800 232 1271"),

  row("repairs-england", "housing", ["England"], "Shelter England", "Repairs and housing conditions", "https://england.shelter.org.uk/housing_advice/repairs", "How to report a repair, and what to do if it is not fixed."),
  row("housing-help-england", "housing", ["England"], "Shelter England", "Our emergency helpline", "https://england.shelter.org.uk/get_help/helpline", "Call if you are homeless, not safe at home, or could lose your home soon. Free. Open 8am to 5pm, Monday to Friday, not bank holidays.", "0808 800 4444"),
  row("repairs-scotland", "housing", ["Scotland"], "Shelter Scotland", "Repairs in your home", "https://scotland.shelter.org.uk/housing_advice/repairs", "How to get a repair done, and what to do if it is not fixed."),
  row("housing-help-scotland", "housing", ["Scotland"], "Shelter Scotland", "Get help with housing problems", "https://scotland.shelter.org.uk/get_help/", "How to talk to a housing adviser by phone or online chat, and emergency help from the council."),
  row("housing-help-wales", "housing", ["Wales"], "Welsh Government", "Homelessness, housing advice and support", "https://www.gov.wales/homelessness-housing-advice-and-support", "What to do about repairs or losing your home. The number is for Shelter Cymru, who give free housing advice.", "08000 495 495"),
  row("repairs-ni", "housing", ["Northern Ireland"], "Housing Rights", "Repairs and bad housing", "https://www.housingrights.org.uk/housing-advice/repairs-and-bad-housing", "Who fixes what, how to report a repair, and what to do if it is not fixed."),
  row("housing-help-ni", "housing", ["Northern Ireland"], "Housing Rights", "Get advice", "https://www.housingrights.org.uk/contact-us/get-advice", "Talk to a housing adviser by phone or online chat.", "028 9024 5640"),

  row("food-leftovers", "food", NOT_SCOTLAND, "Food Standards Agency", "Cooking your food", "https://www.gov.uk/government/publications/cooking-your-food/cooking-your-food#using-your-leftovers", "Leftovers: how long to keep them, and how to heat them up safely."),
  row("food-rice", "food", NOT_SCOTLAND, "Food Standards Agency", "Home food fact checker", "https://www.gov.uk/government/publications/home-food-fact-checker/home-food-fact-checker", "Is it still safe to eat? Rice, eggs, milk, potatoes, tins and more."),
  row("food-chilling", "food", NOT_SCOTLAND, "Food Standards Agency", "How to chill, freeze and defrost food safely", "https://www.gov.uk/government/publications/how-to-chill-freeze-and-defrost-food-safely/how-to-chill-freeze-and-defrost-food-safely", "How cold your fridge should be, and how to freeze and thaw food."),
  row("food-cooking", "food", NOT_SCOTLAND, "Food Standards Agency", "Cooking your food", "https://www.gov.uk/government/publications/cooking-your-food/cooking-your-food", "How to tell when food is cooked all the way through."),
  row("food-allergens", "food", NOT_SCOTLAND, "Food Standards Agency", "Food allergy and intolerance advice for consumers", "https://www.gov.uk/government/publications/food-allergy-and-intolerance-advice-for-consumers/food-allergy-and-intolerance-advice-for-consumers", "The 14 allergens, and how to find them on food labels."),
  row("food-leftovers-scotland", "food", ["Scotland"], "Food Standards Scotland", "Cooking food safely", "https://www.foodstandards.gov.scot/consumer-advice/food-safety/food-safety-in-the-kitchen/cooking#leftovers-2727", "Leftovers and rice: how long to keep them, and how to heat them up safely."),
  row("food-chilling-scotland", "food", ["Scotland"], "Food Standards Scotland", "Chilling food", "https://www.foodstandards.gov.scot/consumer-advice/food-safety/food-safety-in-the-kitchen/chilling", "How cold your fridge should be, and how to freeze and thaw food."),
  row("food-cooking-scotland", "food", ["Scotland"], "Food Standards Scotland", "Cooking food safely", "https://www.foodstandards.gov.scot/consumer-advice/food-safety/food-safety-in-the-kitchen/cooking", "How to tell when food is cooked all the way through."),
  row("food-allergens-scotland", "food", ["Scotland"], "Food Standards Scotland", "Cooking for people with allergies", "https://www.foodstandards.gov.scot/consumer-advice/food-safety/food-allergies/cooking-for-people-with-allergies", "How to cook safely for someone with a food allergy."),

  row("gp-appointment", "health", ["England"], "NHS", "Appointments and bookings at your GP surgery", "https://www.nhs.uk/nhs-services/gps/gp-appointments-and-bookings/", "How to book, change or cancel a GP appointment."),
  row("gp-appointment-scotland", "health", ["Scotland"], "NHS inform", "General practice services", "https://www.nhsinform.scot/care-support-and-rights/nhs-services/doctors/general-practice-services/", "What your GP practice can help with, and what they ask when you book."),
  row("gp-appointment-wales", "health", ["Wales"], "NHS Wales App", "GP practice appointments", "https://apphelp.nhs.wales/help/appointments/gp-practice-appointments/", "How to book in the NHS Wales App, if your practice uses it. If not, contact your practice."),
  row("gp-appointment-ni", "health", ["Northern Ireland"], "nidirect", "Your local doctor (GP)", "https://www.nidirect.gov.uk/articles/your-local-doctor-gp", "What your GP can help with, and what to expect when you book."),
  row("travel-help", "health", ["England"], "GOV.UK", "Apply for a disabled person's bus pass", "https://www.gov.uk/apply-for-disabled-bus-pass", "Find out who gives out bus passes for disabled people where you live."),
  row("travel-help-scotland", "health", ["Scotland"], "mygov.scot", "Transport help for older or disabled people", "https://www.mygov.scot/transport-help", "Free bus passes if you are over 60 or disabled, and how to apply."),
  row("travel-help-wales", "health", ["Wales"], "Welsh Government", "Apply for a bus pass", "https://www.gov.wales/apply-bus-pass", "Free bus travel if you are disabled or 60 or over. Cheaper travel if you are 16 to 21."),
  row("travel-help-ni", "health", ["Northern Ireland"], "nidirect", "Free and concessionary bus and rail travel", "https://www.nidirect.gov.uk/articles/free-and-concessionary-bus-and-rail-travel", "Free or half-price bus and train travel, and who can get it."),

  row("talk-to-us", "general", ["England"], "Citizens Advice", "Contact us", "https://www.citizensadvice.org.uk/about-us/contact-us/", "Free advice about most problems. Usually open 9am to 5pm, Monday to Friday, not bank holidays.", "0800 144 8848"),
  row("talk-to-us-scotland", "general", ["Scotland"], "Citizens Advice", "Contact an adviser in Scotland", "https://www.citizensadvice.org.uk/scotland/about-us/contact-us/", "Free advice about most problems. The number takes you to your local office.", "0800 028 1456"),
  row("talk-to-us-wales", "general", ["Wales"], "Citizens Advice", "Contact us", "https://www.citizensadvice.org.uk/wales/about-us/contact-us/", "Free advice about most problems. Open 8am to 7pm Monday to Friday and 9am to 1pm Saturday, not bank holidays.", "0800 702 2020"),
  row("talk-to-us-ni", "general", ["Northern Ireland"], "Advice NI", "Welcome to Advice NI", "https://www.adviceni.net/", "Free advice about benefits, money, debt and more.", "0800 915 4604"),
];

export const isUk = (l) => NATIONS.every((n) => l.nations.includes(n));
// "scotland", "northern-ireland" or "Northern Ireland" → the nation, else "".
export const nationOf = (v) => { const k = String(v ?? "").trim().toLowerCase().replace(/[\s_-]+/g, "-"); return NATIONS.find((n) => slug(n) === k) ?? ""; };
export const slug = (nation) => nation.toLowerCase().replace(/ /g, "-");
// What one person sees in a section. A nation: its own services first, then the UK-wide ones.
// No nation yet: UK-wide help, and for urgent help every nation's line too (each says which nation it is for).
export function linksFor(links, section, nation = "") {
  const list = links.filter((l) => l.section === section);
  if (nation) return list.filter((l) => l.nations.includes(nation)).sort((a, b) => isUk(a) - isUk(b));
  return list.filter((l) => isUk(l) || section === "urgent").sort((a, b) => isUk(b) - isUk(a));
}
export const isOld = (l, today) => (Date.parse(today) - Date.parse(l.checked)) / 864e5 > STALE_DAYS;
// The first nation left with no urgent number to call or text, or "" when every nation has one.
export const urgentGap = (links) => NATIONS.find((n) => !links.some((l) => l.section === "urgent" && (l.phone || l.text) && l.nations.includes(n))) ?? "";

const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const txt = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const PHONE_OK = /^(?=.*\d)[0-9 +()-]{3,20}$/;
const realDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
// One link as saved: checked and cut to size. Throws plain words when something is wrong. Only these fields are kept: the list is public.
export function cleanLink(b = {}, { id, today = new Date().toISOString().slice(0, 10) } = {}) {
  const publisher = txt(b.publisher, 80), title = txt(b.title, 160), about = txt(b.about, 240), phone = txt(b.phone, 20), text = txt(b.text, 20), day = String(b.checked ?? ""), address = String(b.url ?? "").trim();
  if (!sectionName(b.section)) fail("Pick a section.");
  if (!publisher) fail("Say who publishes the page.");
  if (!title) fail("Add the title of the page.");
  if (!about) fail("Say in one short line what it is for.");
  const url = address.length <= 500 && URL.canParse(address) ? new URL(address) : null;
  if (url?.protocol !== "https:" || url.username || url.password || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url.hostname) || /^[\d.]+$/.test(url.hostname)) fail("The web address must be a full one that starts with https://");
  if (phone && !PHONE_OK.test(phone)) fail("The phone number should only have numbers and spaces.");
  if (text && !PHONE_OK.test(text)) fail("The text number should only have numbers and spaces.");
  const asked = Array.isArray(b.nations) ? b.nations : [];
  if (!asked.length || asked.some((n) => !NATIONS.includes(n))) fail("Pick where it is for: England, Scotland, Wales or Northern Ireland.");
  if (!realDate(day) || day > today) fail("Open the page, check it, then tick “I have checked this today”.");
  return { id: id || `link-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, section: b.section, publisher, title, url: url.href, phone, text, nations: NATIONS.filter((n) => asked.includes(n)), checked: day, about };
}
// A change from the staff editor, on a copy of the list. Returns { links, said } or throws plain words.
export function editLinks(list, b = {}, today) {
  const old = list.find((x) => x.id === b.id);
  if ((b.id || b.op !== "save") && !old) fail("That link is not in the list any more.");
  let links, said;
  if (b.op === "save") {
    const now = cleanLink({ ...b.link, checked: b.checkedNow ? today : old?.checked }, { id: old?.id, today });
    if (old && !b.checkedNow && ["url", "phone", "text"].some((k) => now[k] !== (old[k] ?? ""))) fail("You changed the web address or number. Check it, then tick “I have checked this today”.");
    links = old ? list.map((x) => (x === old ? now : x)) : [...list, now];
    said = `${old ? "Changed" : "Added"} ${now.publisher}: ${now.title}`;
  } else if (b.op === "checked") {
    links = list.map((x) => (x === old ? { ...x, checked: today } : x)); said = `Checked ${old.publisher}: ${old.title}`;
  } else if (b.op === "delete") {
    if (KEEP_IDS.includes(old.id)) fail("My Week uses this one, so it can't be removed. You can change it.");
    links = list.filter((x) => x !== old); said = `Removed ${old.publisher}: ${old.title}`;
  } else fail("Unknown change.");
  const gap = urgentGap(links);
  if (gap) fail(`${gap} would have no urgent mental health number. Add another one first.`);
  return { links, said };
}

// ---------- Shared by the page, the editor and the menu ----------
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const digits = (p) => String(p).replace(/[^\d+]/g, "");
export const niceDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
// Copy: the browser's clipboard, else the older way (plain http, or permission refused), else the link in a box to copy by hand.
// say: puts words in the page's live message. The button's visible words are in its [data-l] part.
let copied = null; // "Copied" stays until the next copy: no timer to beat
export async function copyLink(btn, url, say = () => {}) {
  const box = Object.assign(document.createElement("input"), { value: url, readOnly: true, className: "copy-box" }), l = btn.querySelector("[data-l]");
  box.setAttribute("aria-label", "The link, to copy by hand");
  if (copied) copied.textContent = "Copy link";
  copied = null;
  try { await navigator.clipboard.writeText(url); }
  catch {
    btn.parentElement.querySelector(".copy-box")?.remove(); btn.after(box); box.select();
    if (!document.execCommand("copy")) return say("Copy did not work. The link is in the box, so you can copy it from there.");
    box.remove(); btn.focus();
  }
  l.textContent = "Copied"; copied = l; say("Copied the link.");
}
