// SAF-01 "Who's in my home?": sort made-up things about people in your home (cuckooing, exploitation) into OK / Not OK /
// Not sure, then the tenant's own plan. Private, with a hide-screen exit and a prompt to follow Valor's safeguarding procedure.
import { art } from "./kit.js";
import { sortFlow } from "./safety-kit.js";

export const whosHome = sortFlow({
  id: "whos-home",
  title: "Who's in my home?",
  short: "Who's in my home?",
  discreet: "A private check-in",
  card: { art: art(`<rect x="22" y="14" width="52" height="70" rx="2" fill="var(--c-teal-soft)"/><path d="M40 18l28-4v74l-28-4z" fill="var(--c-sky-soft)"/><circle cx="60" cy="52" r="3"/><path d="M14 84h68"/>`),
    line: "Check if anyone is using your home or making you feel unsafe." },
  words: /cuckoo|exploit|visitor|guest|someone (staying|using)|unsafe at home|county lines|taking over/i,
  topic: "safety",
  lead: "Here are some made-up things about people in your home. Is each one OK?",
  about: "about people in their home",
  examples: [
    { id: "h1", text: "A friend stays one night and leaves when you ask." },
    { id: "h2", text: "Someone keeps a bag at yours and says don't look in it." },
    { id: "h3", text: "People you don't know come and go at night." },
    { id: "h4", text: "Someone uses your phone or bank card." },
    { id: "h5", text: "A visitor says you owe them, so they can stay." },
    { id: "h6", text: "A mate asks to bring a friend round and takes no for an answer." },
    { id: "h7", text: "Someone gives you free things, then asks for a favour." },
  ],
  ask: "Is anything like this happening at your home?",
  plan: ["Tell my worker", "Say no at the door", "Ask staff to help someone leave", "Keep my door locked", "Call the police if I'm in danger"],
});
