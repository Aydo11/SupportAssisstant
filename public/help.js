// Help guides: short steps per task, worded as the buttons say. Pure data, so a test can check every link.
// group "any": shown with the reader's own role. go: where "Show me" opens. {r} becomes a resident the person can see. tryIt: demo-only practice (helpview.js).
export const ROLE_NAMES = { worker: "Support workers", manager: "Managers and auditors", admin: "Admins", oversight: "Managing agents and RSL" };
export const GROUP_OF = { worker: "worker", manager: "manager", auditor: "manager", admin: "admin", agent: "oversight", rsl: "oversight" };
const WRITERS = ["worker", "manager", "auditor", "admin"], CHECKERS = ["manager", "auditor", "admin"];

export const GUIDES = [
  // Support workers
  { group: "worker", roles: WRITERS, title: "Get ready and do a session", go: "#/today", walk: { screens: ["today", "prep", "live", "session"], steps: [
    { go: "#/today", at: '.today-card a[href="#/residents/{r}"], .today-card', why: "{name} is not due today. You can open them from Residents." },
    { go: "#/residents/{r}", at: ".rp-start" },
    { go: "#/prep/{r}", at: '.cta a[href^="#/session/"]', why: "This screen opens when you tap Get ready." },
    { go: "#/live/{r}", at: "#lv-next, .lv-step", why: "This screen opens when you tap Start session." },
    { go: "#/session/{r}", at: "#left, #go" },
    { go: "#/session/{r}/sign", at: "#approve, #go", why: "Check and sign shows under the note once you tap Write the full note." },
  ] },
    steps: [
    "Open Today. Find the resident under Due today.",
    "Tap Get ready. If there is no plan yet, tap Make a plan first.",
    "Check today's focus (tap Change to pick another), then tap Start session.",
    "Go through each task with them on the session screen, then tap Write it up now.",
    "On Write up and sign, answer what's still needed at the top, then tap Write the full note.",
    "Under the note, let them sign, tick the box, then tap Approve and sign.",
  ], tryIt: { resident: "Robin Placeholder", go: "#/residents/{r}", intro: "Robin already has a plan. Open Robin, tap Get ready, then Start session. Use these made-up answers:", answers: [
    ["What did you do together?", "Read a letter from the council together and made a phone call to the housing benefit team."],
    ["What did Robin do themselves?", "Robin made the call and gave their reference number."],
    ["How did it go?", "Appointment booked for next Tuesday. Still going."],
    ["How did Robin seem today?", "Calm and chatty. Room was tidy."],
    ["Any safeguarding worries today?", "No worries"],
    ["What happens next?", "Robin takes the letter to the appointment. Robin. Next Tuesday."],
  ] } },
  { group: "worker", roles: WRITERS, title: "Use Elaborate and get the full note", go: "#/today", walk: { want: "session", screens: ["session", "prep"], steps: [
    { go: "#/session/{r}/did", at: "#sum", type: ["#sum", "council letter. phoned HB. gave ref"] },
    { at: '[data-el="sum"]', press: '[data-el="sum"]' },
    { at: '#el-sum .chg, [data-el="sum"]' },
    { at: '#el-sum [data-acc], #el-sum [data-keep], [data-el="sum"]', why: "Use this shows up once Elaborate has written something." },
    { go: "#/session/{r}", at: "#go" },
    { at: "#full:not([hidden]), #go" },
  ] },
    steps: [
    "In a session, type a few short words in the box.",
    "Tap Write it out fully under the box.",
    "Read what it wrote. It only uses what you typed.",
    "Tap Use this, or Keep mine if yours is better.",
    "At the bottom of Write up and sign tap Write the full note.",
    "If it asks for more facts, answer and tap Write the full note again. Then check it and sign.",
  ] },
  { group: "worker", roles: WRITERS, title: "Fix a RED note", go: "#/residents/{r}/actions", walk: { want: "session", screens: ["session", "residents/actions", "residents/overview"], steps: [
    { go: "#/session/{r}/sign", at: "#to-sug, #fix-host", why: "Check and sign shows on Write up and sign once the full note is written." },
    { at: "#fixes [data-ai], #fixes [data-answer], #fixes a.btn, #fix-host", why: "Check and sign opens at the end of a session." },
    { at: "#fix-host", why: "Check and sign opens at the end of a session." },
    { go: "#/residents/{r}/actions", at: ".subtabs a[aria-current], .rp-tabs a[aria-current]" },
    { at: '[data-guide="todo-audit"] [data-act="late"]', why: "Nothing from an audit needs fixing for {name} right now." },
    { at: "#todo" },
  ] },
    steps: [
    "Before signing: under the full note, tap Show what needs fixing.",
    "For each item tap Fix with AI, or Add it to type it yourself.",
    "Tap Accept, Edit or Skip, then Done. When all is clear you see Ready to sign.",
    "After signing: open the resident, then Overview and To do.",
    "Under From the latest audit, tap Late entry, fill it in, then tap Add late entry.",
    "A signed note is never changed. The late entry is added next to it.",
  ] },
  { group: "worker", roles: WRITERS, title: "Add proof with the camera", go: "#/residents/{r}/files#upload", walk: { want: "session", screens: ["session/proof", "residents/files", "visit"], steps: [
    { go: "#/session/{r}/proof", at: ".cam", why: "This is in a session. Tap Get ready, then Start session." },
    { at: "#cam-list .proof, .cam", why: "This is in a session. Tap Get ready, then Start session." },
    { go: "#/residents/{r}", at: ".rp-more summary" },
    { go: "#/residents/{r}/files#upload", at: "#drop" },
    { at: "#pf-risk" },
  ] },
    steps: [
    "In a session, on Any proof? Take a photo, tap Take a photo.",
    "Take the photo. You see a tick and saved to Proofs.",
    "Later: open the resident, tap More actions, then Upload proof.",
    "In Add proof, tap the box to take or choose a photo.",
    "Pick what it Proves progress on, add Your name, then tap Upload.",
  ] },
  { group: "worker", roles: WRITERS, title: "Record a missed visit", go: "#/attempt/{r}", walk: { screens: ["attempt", "residents/sessions", "session"], steps: [
    { go: "#/attempt/{r}", at: '[data-step="1"]' },
    { at: "#av-go" },
    { at: ".av-tries", click: "#av-go" },
    { at: "#av-red, [data-step=\"3\"]", why: "The red card shows only when there may be a welfare concern." },
    { at: "#av-nextslot" },
    { at: "#av-note" },
  ] },
    steps: [
    "No answer at the door, they said no, or the visit was moved? Open the resident and tap Record missed visit (or Not today on Today).",
    "Step 1: tap what happened, then the time. No answer asks where you went. Declined and Moved ask only for the reason. Tap Next.",
    "Step 2 (No answer only): tick everything you tried: knocked, called, texted, asked staff. Each one gets a time.",
    "Step 3: any worries? If a red card says This may be a welfare concern, follow it: tell your manager, ask for a welfare check of the room with a second person, or call 999 if someone may be in danger.",
    "Step 4: book the next attempt: a date, and visit, call or text.",
    "Step 5: check the note, add a line if you want, then tap Save missed visit. It is signed with your name.",
  ] },
  { group: "worker", roles: WRITERS, title: "Do a welfare check", go: "#/welfare/{r}", steps: [
    "Open the resident, tap More actions, then Record contact. Tap Welfare Check.",
    "Pick the Mode, for example By Phone, and the Length.",
    "Answer How did they present? and the Safeguarding check.",
    "Answer Anything new? and when the next session is.",
    "Tap Write the line. Check the line, then tap Sign and save.",
  ] },
  { group: "worker", roles: WRITERS, title: "Write a late entry", go: "#/residents/{r}/sessions", walk: { want: "notes", screens: ["visit", "residents/sessions"], steps: [
    { go: "#/residents/{r}/sessions", at: '#sess-list a[href^="#/visit/"], #sess-list', why: "{name} has no notes yet." },
    { go: "#/visit/{r}/{n}", at: '[data-panel="late"]', why: "{name} has no signed notes yet." },
    { at: "#l-text", click: '[data-panel="late"]', type: ["#l-text", "Council reference number: HB-00000 (made up)."], why: "{name} has no signed notes yet." },
    { at: "#late button.btn:not(.ghost)", click: '[data-panel="late"]', type: ["#l-why", "Reference number added"], why: "{name} has no signed notes yet." },
    { go: "#/residents/{r}/sessions", at: "#sess-list" },
  ] },
    steps: [
    "Open the resident, go to Sessions and tap the note.",
    "Tap Correct this note. The signed note is kept as it is.",
    "Write what was missing, the Reason and Your name.",
    "Tap Add late entry. The first note stays the same.",
    "More than 48 hours after a session? The session page turns into Late entry. Fill it in and tap Save late entry.",
  ] },
  { group: "worker", roles: WRITERS, title: "Raise a safeguarding concern", go: "#/record/{r}", steps: [
    "In a session, on Any safeguarding worries today?, tap Yes, I'm worried and write the worry.",
    "Not in a session? Open the resident, tap More actions, then Record contact.",
    "Tap Safeguarding.",
    "Fill in What happened, Who you told and When you told them.",
    "Tap Save safeguarding. Your manager is told straight away.",
    "If someone is in danger now, call 999 first.",
  ] },
  { group: "worker", roles: WRITERS, title: "Use the assistant and the microphone", go: "#/residents/{r}/assistant", steps: [
    "Tap Open the assistant (the star button), or the Assistant tab on a resident.",
    "Tap a ready question, like What's overdue?, or type your own.",
    "To talk instead, tap the microphone and speak. Then tap Send.",
    "If it suggests a change, tap Apply or Not now.",
    "In a session, tap the microphone on your phone's keyboard to talk instead of typing.",
  ] },
  { group: "worker", roles: WRITERS, title: "Carry on a saved draft", go: "#/today", steps: [
    "Pathway saves what you type as you go.",
    "Open Today and look under Drafts in progress.",
    "Tap Continue. You go back to where you stopped.",
    "Or open the resident and tap Carry on with session.",
  ] },
  // The shared activity screen (activityview.js): one page per flow. Opened from today's focus in the session.
  { group: "worker", roles: WRITERS, title: "Shared screen: sort out money together", go: "#/today", steps: [
    "In the session, on today's focus, tap Do it together on screen. Turn the screen so you both see it. Pick Sort out my money.",
    "They put in only what they want to share. Tap who is typing first. Leave an amount blank if they don't know it: it shows To check.",
    "Move money between lines with Move, or drag one line onto another. The balance changes straight away.",
    "Add what you agree as a card, with who and when. Tap Read it back, and let them change or pass any line.",
    "Tap Hide (or Esc) at any time to go back to your screen. There, tick that the facts are right, and confirm each card. Only confirmed parts go in the note.",
  ] },
  { group: "worker", roles: WRITERS, title: "Shared screen: look for a job together", go: "#/today", steps: [
    "On today's focus, tap Do it together on screen, then Look for a job. Ask what matters to them and tap it.",
    "Add 2 or 3 adverts. They show side by side. They shortlist or rule out each one, with a reason in their words.",
    "Add their own examples for what the advert asks. Tap After a prompt if you prompted them. That is fine and it is recorded honestly.",
    "Drafted and Submitted are different. Submitted only counts once you tick that it was really submitted, on your screen.",
    "Add agreed actions as cards (who, when). Read it back, then Hide. Confirm on your screen: open actions go to next week, not done.",
  ] },
  { group: "worker", roles: WRITERS, title: "Shared screen: drug use and recovery", go: "#/today", steps: [
    "Only if they want to. On today's focus, tap Do it together on screen, then Drug use and recovery. It asks first: it is private and optional.",
    "They choose a goal, what would help, and when they want support. Their priority goes in their own words.",
    "Services come only from the Services directory. Talked about, Asked for and Made are different. Made only counts once you confirm it.",
    "Private details stay off the shared read-back unless you tick OK to show. No medical advice: for health worries, the GP or the service.",
    "If they tell you something worrying, Hide the screen and use Worried? as usual. Nothing on the shared screen is a safeguarding record.",
  ] },
  { group: "worker", roles: WRITERS, title: "Shared screen: a plan for alcohol", go: "#/today", steps: [
    "Only if they want to. On today's focus, tap Do it together on screen, then Alcohol. They can say Not today.",
    "They choose what they want help with, like getting to an appointment or a plan for a hard situation.",
    "Make the plan real: a date, a support person and how to contact them. Record whether they said yes or not now to support.",
    "An appointment or referral only counts once you confirm it was made. Read it back, then Hide and confirm on your screen.",
  ] },
  // Managers and auditors
  { group: "manager", roles: CHECKERS, title: "Run Today's audit", go: "#/dayaudit", steps: [
    "Open Audits, then tap Today's audit.",
    "Tap Run and save now.",
    "Look at each worker's row. Tap Sign, View or Open.",
    "Read New findings today.",
    "When all is signed you see Day closed.",
  ] },
  { group: "manager", roles: CHECKERS, title: "Audit one resident's records", go: "#/audits", steps: [
    "Open Audits. Find the resident and tap Run audit.",
    "Fill in Who asked for the records and the dates.",
    "Tap Run audit.",
    "Read the report. Tap Download PDF or Send to chat.",
  ] },
  { group: "manager", roles: CHECKERS, title: "Deal with a RED audit", go: "#/residents/{r}/actions", walk: { want: "red", screens: ["residents/actions", "residents/overview", "audits", "audit", "dayaudit"], steps: [
    { go: "#/residents/{r}/actions", at: ".subtabs a[aria-current], .rp-tabs a[aria-current]" },
    { at: '[data-act="task-all"], [data-guide="todo-audit"] [data-act="task"]', why: "Nothing from an audit for {name} right now." },
    { at: ".todo-f .btn:not(.ghost)", click: '[data-guide="todo-audit"] [data-act="task"]', type: ["#t-msg", "Please add a late entry with what they did themselves, and upload the letter as proof."], why: "Nothing from an audit for {name} right now." },
    { at: '[data-act="finish"], #todo' },
    { at: '[data-act="signoff"], #todo' },
    { at: "#todo" },
  ] },
    steps: [
    "Open the resident, then Overview and To do.",
    "Under From the latest audit, tap Set all as tasks for (the worker), or Set as task on one item.",
    "Check the Task, Worker and Due date. Add a Message to the worker. Tap Set task.",
    "The worker fixes it with a late entry and taps Mark done.",
    "Under Audit tasks waiting for sign-off, tap Sign off, or Send back to ask for more.",
    "You cannot sign off your own work. Someone else must.",
  ], tryIt: { resident: "Robin Placeholder", go: "#/audit/{r}", intro: "Run an audit on Robin, then set tasks from it. Use these made-up answers:", answers: [
    ["Who asked for the records", "Valor Housing compliance team"],
    ["Claim period", "The last 3 months"],
    ["Message to the worker", "Please add a late entry with what Robin did themselves at the last session, and upload the letter as proof."],
    ["What still needs doing? (if you Send back)", "The late entry does not say who made the phone call. Please add that."],
  ] } },
  { group: "manager", roles: CHECKERS, title: "Use the dashboard", go: "#/dashboard", steps: [
    "Open Dashboard.",
    "Look at Needs your attention first.",
    "Tap Urgent, Today or This week to filter. You can pick a Worker or Property too.",
    "Tap Open file on a row to see the resident.",
    "Under Support staff, tap Worker audit to check one person's work.",
  ] },
  { group: "manager", roles: CHECKERS, title: "Assign staff to tenants", go: "#/staff", steps: [
    "Open Staff and tap the person.",
    "Go to the Tenants tab and tap Assign tenants.",
    "Tick the tenants and write Why.",
    "Tap Check what will change, then Assign.",
    "Many at once: on Residents, tick the rows, tap Change key worker, then check and confirm.",
  ] },
  { group: "manager", roles: CHECKERS, title: "Record requests", go: "#/requests", steps: [
    "Open Record requests and tap Raise a request.",
    "Tick the tenants, then tap Records request.",
    "Fill in Who asked, Date they asked, Due date and What they want. Tap Raise request.",
    "On each tenant, tick the items, pick Assigned to, then tap Save.",
    "When it is sent, tap Mark submitted.",
  ] },
  { group: "any", roles: [...CHECKERS, "worker", "agent", "rsl"], title: "The weekly report", go: "#/weekly", steps: [
    "Open Weekly report.",
    "Use Week before or Week after to pick the week.",
    "Pick a Worker if you want one person.",
    "Tap Draft with AI for a short summary. Check it.",
    "Tap Download PDF or Download CSV.",
  ] },
  { group: "manager", roles: CHECKERS, title: "Quarterly review", go: "#/residents/{r}/plan", steps: [
    "Open the resident and go to Plan & risks.",
    "Under Quarterly reviews, tap the quarter that is due. This is the 3-monthly review form.",
    "Fill in the 6 parts, with the resident's own words in part 4.",
    "Tick that you went through it with them. Tap Sign and save the review.",
    "Then tap Sign off, Download PDF, or Build next plan from this review.",
  ] },
  // Admins
  { group: "admin", roles: CHECKERS, title: "Add a resident", go: "#/add", steps: [
    "Tap Add.",
    "Tap Add forms, choose the signed forms, then tap Read the forms.",
    "Check and correct what it read. Tap Next: property and room.",
    "Tap Next: check and save, then Save (their name).",
    "No forms yet? Tap No forms yet? Enter details by hand.",
  ] },
  { group: "admin", roles: CHECKERS, title: "Add a property", go: "#/property/new", steps: [
    "Open Dashboard or Residents and tap Add property.",
    "Fill in the Name, address and Postcode.",
    "Pick the Managing agent and Whose forms it uses.",
    "Add the Number of rooms and Room names.",
    "Tap Add property.",
  ] },
  { group: "admin", roles: WRITERS, title: "Upload forms and let the AI sort them", go: "#/files", steps: [
    "Open Files.",
    "Drop or choose the files in Drop any files here.",
    "Check each row: Resident, Folder and Save as. Change any that are wrong.",
    "Tap File (number) checked files.",
  ] },
  { group: "admin", roles: WRITERS, title: "Do the guided risk assessment", go: "#/guided/{r}", walk: { screens: ["guided", "residents/files"], steps: [
    { go: "#/residents/{r}/files", at: 'a[href="#/guided/{r}"]', click: 'details.fold:has(a[href="#/guided/{r}"]) > summary' },
    { go: "#/guided/{r}", at: ".rq-none, #gq-new, [data-open]", click: ".rq-area summary", why: "Screening is step 2. Fill in About them first." },
    { at: "#gq-next, .ik-head h1" },
    { at: ".ik-body .actions [data-step]:not(.ghost)", why: "Next: draft the forms is on the next screen, after the deeper questions." },
    { at: "#gq-sign", why: "Sign and date is on the last screen, once the forms are drafted. Build the roadmap comes after." },
  ] },
    steps: [
    "Open the resident, go to Files, then tap Start a guided risk assessment.",
    "Screening: answer each area. Tap No concerns here if there are none.",
    "Tap Next: deeper questions and answer them. Use their own words.",
    "Tap Next: draft the forms and read every part.",
    "Tap Sign and date. Then Build the roadmap.",
  ], tryIt: { resident: "Kit Demo", go: "#/guided/{r}", intro: "Practise on Kit Demo. Use these made-up answers for Money and debt:", answers: [
    ["Do they owe money (rent, bills, loans, fines)?", "Yes, now"],
    ["Do they run out of money before payday?", "Most weeks"],
    ["Do they have a bank account they can use?", "Yes"],
    ["Your rating", "7"],
    ["Who do they owe, and about how much?", "About £400 rent arrears and a £60 phone bill."],
    ["In their own words", "\"I get scared to open my post.\""],
  ] } },
  { group: "admin", roles: ["admin"], title: "Staff profiles and password resets", go: "#/staff", steps: [
    "Open Staff. To add someone, tap Add staff.",
    "Tick Make a sign-in now, then tap Add staff. Copy the temporary password and give it to them.",
    "To reset a password, open the person and go to the Sign-in tab.",
    "Tap Reset password, then Reset password again to confirm.",
    "Give them the new temporary password. They choose their own when they sign in.",
  ] },
  // Managing agents and RSL
  { group: "oversight", roles: ["rsl", "admin"], title: "Find a tenant's audit", go: "#/governance/tenants", steps: [
    "Open Tenants (audits).",
    "Search for the tenant's initials or reference.",
    "Tap the tenant to see their audit.",
    "Tap Download audit (PDF).",
  ] },
  { group: "oversight", roles: ["rsl", "admin"], title: "See the flags", go: "#/governance/flags", steps: [
    "Open Flags.",
    "Search, or use Previous and Next to move through the list.",
    "Tap a row to see more.",
  ] },
  { group: "oversight", roles: ["rsl", "admin"], title: "Download reports", go: "#/governance/reports", steps: [
    "Open Reports.",
    "Under Exports, pick the one you need, for example Governance report (PDF).",
    "Lists also have Export these to CSV.",
  ] },
  { group: "oversight", roles: ["agent"], title: "See audits and flags for your homes", go: "#/dashboard", steps: [
    "Open Dashboard.",
    "Look at Today's audit and tap Workers to see each worker's results.",
    "Look at the flags. Names are not shown, only figures.",
    "Under Requests from the RSL, tap Mark done when a request is finished.",
  ] },
];

// Puts a resident id into a guide's link. No resident to show: the residents list instead.
export const fill = (go, id) => (go.includes("{r}") ? (id ? go.replace("{r}", encodeURIComponent(id)) : "#/residents") : go);
// The page and id a link opens, as the router reads them (app.js route()).
export const pageOf = (href) => { const [, page = "", id] = href.split("?")[0].split("#")[1].split("/"); return { page, id }; };
// Guides for a role, keeping only links the role may open.
export const guidesFor = (role, canOpen) => GUIDES.filter((g) => g.roles.includes(role) && (({ page, id }) => canOpen(page, id))(pageOf(fill(g.go, "x"))));

// "How do I…?": the guide that best matches the question, among those for this role. Title words count most, then step words.
// null when nothing matches well enough, so the assistant says so instead of making up a screen.
const STOP = new Set("how do i can you a an the to of in on for my me it is what and with this that should where get use".split(" "));
const stem = (w) => w.replace(/(ing|ies|es|s|ed)$/, "");
const words = (t) => [...new Set(String(t).toLowerCase().split(/[^a-z0-9+]+/).filter((w) => w.length > 2 && !STOP.has(w)).map(stem))];
export function matchGuide(question, role) {
  const q = words(question);
  if (!q.length) return null;
  const score = (g) => { const t = words(g.title), s = words(g.steps.join(" ")); return q.reduce((n, w) => n + (t.includes(w) ? 3 : s.includes(w) ? 1 : 0), 0); };
  const best = GUIDES.filter((g) => g.roles.includes(role)).map((g) => ({ g, n: score(g) })).sort((a, b) => b.n - a.n)[0];
  return best && best.n >= 3 ? best.g : null;
}
