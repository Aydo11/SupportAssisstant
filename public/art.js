// Small illustrations of everyday objects for the shared activity cards (and any flow in /flows). One style: 120×80,
// rounded shapes, 2.5px outlines, no text. Colours come from the theme through classes (styles.css, .art): p paper,
// a teal tint, b warm tint, c sky tint, i ink, o outline only. Decorative: always aria-hidden, the card's words carry the meaning.
const svg = (body) => `<svg class="art" viewBox="0 0 120 80" aria-hidden="true" focusable="false">${body}</svg>`;

export const ART = {
  // The shared activity's four areas (activityview.js Choose and the header). Each shows what the activity is for.
  // Money: a wallet, two bills and a small balance preview
  money: svg(`<rect class="p" x="14" y="8" width="38" height="24" rx="4" transform="rotate(-10 33 20)"/><path class="o" d="M22 18h18M22 24h12" transform="rotate(-10 33 20)"/>
    <rect class="b" x="30" y="10" width="38" height="24" rx="4" transform="rotate(5 49 22)"/><path class="o" d="M38 19h20M38 25h12" transform="rotate(5 49 22)"/>
    <rect class="a" x="10" y="32" width="64" height="40" rx="9"/><rect class="p" x="54" y="44" width="26" height="16" rx="6"/><circle class="i" cx="62" cy="52" r="3"/>
    <rect class="p" x="80" y="20" width="32" height="44" rx="7"/><path class="o" d="M87 32h18"/><rect class="c" x="87" y="40" width="18" height="6" rx="3"/><rect class="a" x="87" y="50" width="11" height="6" rx="3"/>`),
  // Two vacancy cards with hours (a clock) and travel (a bus) at a glance
  jobs: svg(`<rect class="p" x="8" y="12" width="50" height="60" rx="8"/><path class="o" d="M16 24h30M16 32h22"/><circle class="c" cx="22" cy="50" r="7"/><path class="o" d="M22 46v4l3 2"/><rect class="a" x="34" y="44" width="16" height="12" rx="3"/><path class="o" d="M34 52h16"/>
    <rect class="p" x="62" y="8" width="50" height="60" rx="8"/><path class="o" d="M70 20h30M70 28h22"/><circle class="c" cx="76" cy="46" r="7"/><path class="o" d="M76 42v4l3 2"/><rect class="a" x="88" y="40" width="16" height="12" rx="3"/><path class="o" d="M88 48h16"/><circle class="b" cx="104" cy="62" r="8"/><path class="o" d="M100 62l3 3 5-6"/>`),
  // A calendar, a question card and a checklist: get ready for an appointment
  plan: svg(`<rect class="p" x="8" y="14" width="42" height="40" rx="6"/><rect class="a" x="8" y="14" width="42" height="11" rx="6"/><path class="a" d="M8 20h42v5H8z"/><path class="o" d="M18 10v8M40 10v8"/><circle class="o" cx="29" cy="40" r="6"/>
    <rect class="c" x="44" y="34" width="36" height="34" rx="6"/><path class="o" d="M57 45a5 5 0 1 1 5 5v3"/><circle class="i" cx="62" cy="60" r="2.2"/>
    <rect class="p" x="78" y="10" width="34" height="48" rx="6"/><path class="o" d="M84 22l3 3 5-5M96 23h10M84 36l3 3 5-5M96 37h10"/><rect class="b" x="84" y="47" width="6" height="6" rx="1.5"/><path class="o" d="M96 50h8"/>`),
  // A quiet week: seven days, a few with space taken by something they chose
  week: svg(`<rect class="p" x="10" y="14" width="100" height="56" rx="8"/><path class="o" d="M10 28h100"/>
    <g><rect class="a" x="16" y="34" width="10" height="28" rx="4"/><rect class="o" x="29" y="34" width="10" height="28" rx="4"/><rect class="c" x="42" y="34" width="10" height="16" rx="4"/><rect class="o" x="55" y="34" width="10" height="28" rx="4"/>
    <rect class="o" x="68" y="34" width="10" height="28" rx="4"/><rect class="b" x="81" y="34" width="10" height="22" rx="4"/><rect class="o" x="94" y="34" width="10" height="28" rx="4"/></g><circle class="b" cx="98" cy="12" r="7"/>`),
  // Wallet with two bills: "Sort out my money"
  wallet: svg(`<rect class="p" x="30" y="10" width="42" height="28" rx="4" transform="rotate(-8 51 24)"/><rect class="b" x="44" y="12" width="42" height="28" rx="4" transform="rotate(6 65 26)"/>
    <path class="o" d="M52 22h22M52 29h14" transform="rotate(6 65 26)"/><rect class="a" x="22" y="30" width="76" height="42" rx="9"/><rect class="p" x="70" y="42" width="34" height="18" rx="6"/><circle class="i" cx="80" cy="51" r="3.5"/>`),
  // Two vacancy cards, one pinned: "Look for a job"
  vacancies: svg(`<rect class="p" x="18" y="16" width="46" height="54" rx="7" transform="rotate(-6 41 43)"/><path class="o" d="M27 32h24M27 41h28M27 50h18" transform="rotate(-6 41 43)"/>
    <rect class="c" x="56" y="10" width="46" height="56" rx="7"/><path class="o" d="M65 26h26M65 35h28M65 44h20"/><circle class="b" cx="94" cy="58" r="9"/><path class="o" d="M90 58l3 3 5-6"/>`),
  // Appointment card with a clock: recovery (discreet)
  appointment: svg(`<rect class="p" x="16" y="14" width="88" height="54" rx="8"/><rect class="a" x="16" y="14" width="88" height="14" rx="8"/><path class="a" d="M16 22h88v6H16z"/>
    <circle class="c" cx="38" cy="47" r="12"/><path class="o" d="M38 40v7l5 3"/><path class="o" d="M58 41h34M58 50h26M58 59h18"/>`),
  // Wall calendar with one day ringed: alcohol, routines (discreet)
  calendar: svg(`<rect class="p" x="24" y="14" width="72" height="56" rx="8"/><rect class="b" x="24" y="14" width="72" height="14" rx="8"/><path class="b" d="M24 22h72v6H24z"/>
    <path class="o" d="M40 10v10M80 10v10"/><g class="i"><circle cx="38" cy="40" r="2.6"/><circle cx="52" cy="40" r="2.6"/><circle cx="66" cy="40" r="2.6"/><circle cx="80" cy="40" r="2.6"/><circle cx="38" cy="54" r="2.6"/><circle cx="52" cy="54" r="2.6"/><circle cx="80" cy="54" r="2.6"/></g>
    <circle class="o" cx="66" cy="54" r="7"/>`),
  // Two speech bubbles: "Talk it through", talking to a service
  talk: svg(`<path class="a" d="M14 18a8 8 0 0 1 8-8h44a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H36l-12 10v-10h-2a8 8 0 0 1-8-8z"/><path class="o" d="M26 24h34M26 33h24"/>
    <path class="c" d="M106 38a8 8 0 0 0-8-8H60a8 8 0 0 0-8 8v18a8 8 0 0 0 8 8h22l12 9v-9h4a8 8 0 0 0 8-8z"/><circle class="i" cx="68" cy="47" r="2.6"/><circle class="i" cx="79" cy="47" r="2.6"/><circle class="i" cx="90" cy="47" r="2.6"/>`),
  // A note and a pencil: "Something else"
  note: svg(`<rect class="p" x="26" y="10" width="54" height="62" rx="6"/><path class="o" d="M36 26h34M36 36h34M36 46h22"/><g transform="rotate(35 86 46)"><rect class="b" x="80" y="18" width="12" height="44" rx="3"/><path class="i" d="M80 62h12l-6 10z"/></g>`),
  // Folder with a ticked list: documents
  docs: svg(`<path class="b" d="M16 22a6 6 0 0 1 6-6h22l8 8h46a6 6 0 0 1 6 6v36a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6z"/><rect class="p" x="36" y="30" width="48" height="36" rx="4"/>
    <path class="o" d="M42 40l3 3 5-5M56 41h22M42 54l3 3 5-5M56 55h16"/>`),
  // Two houses side by side: housing options
  houses: svg(`<path class="a" d="M14 44l22-20 22 20v26H14z"/><rect class="p" x="28" y="52" width="14" height="18" rx="2"/><path class="c" d="M62 40l22-20 22 20v30H62z"/><rect class="p" x="70" y="46" width="12" height="10" rx="2"/><rect class="p" x="88" y="46" width="12" height="10" rx="2"/><path class="o" d="M10 70h100"/>`),
  // A basket: food and essentials
  basket: svg(`<path class="o" d="M40 34l12-20M80 34L68 14"/><path class="b" d="M18 34h84l-8 36H26z"/><path class="o" d="M40 44v18M60 44v18M80 44v18"/><circle class="a" cx="50" cy="30" r="8"/><circle class="c" cx="68" cy="28" r="7"/>`),
  // A map pin on a path: community activities
  pin: svg(`<path class="a" d="M14 60c20-14 34 6 52-6s30-8 40 0v14H14z"/><path class="c" d="M60 10a16 16 0 0 1 16 16c0 12-16 28-16 28S44 38 44 26a16 16 0 0 1 16-16z"/><circle class="p" cx="60" cy="26" r="6"/>`),
  // An envelope and a letter: post and letters
  envelope: svg(`<rect class="p" x="34" y="8" width="52" height="40" rx="4"/><path class="o" d="M42 20h36M42 29h28"/><rect class="c" x="18" y="30" width="84" height="42" rx="7"/><path class="o" d="M20 33l40 24 40-24"/>`),
  // A phone with a speech dot: calls
  phone: svg(`<rect class="p" x="40" y="8" width="40" height="66" rx="8"/><rect class="c" x="45" y="16" width="30" height="46" rx="3"/><circle class="i" cx="60" cy="68" r="2.6"/><path class="a" d="M84 14a10 10 0 0 1 10-8h8a10 10 0 0 1 0 20h-6l-6 6v-7a10 10 0 0 1-6-11z"/>`),
  // A heart on a clipboard: physical health (discreet)
  clipboard: svg(`<rect class="p" x="30" y="12" width="60" height="62" rx="7"/><rect class="b" x="46" y="7" width="28" height="12" rx="4"/><path class="a" d="M60 58s-14-8-14-18a7 7 0 0 1 14-3 7 7 0 0 1 14 3c0 10-14 18-14 18z"/>`),
};
// The picture for a built-in or Choose card key.
export const artFor = (k) => ART[{ budget: "money", job: "jobs", drugs: "plan", alcohol: "calendar", wellbeing: "week", talk: "talk", own: "note" }[k] ?? k] ?? ART.note;
