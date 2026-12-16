// DA-01 "Is this OK?": sort made-up things a partner might do into OK / Not OK / Not sure, then a healthy-relationship
// signs card. Private, with a hide-screen exit and a prompt for the worker to follow Valor's safeguarding procedure.
import { art } from "./kit.js";
import { sortFlow } from "./safety-kit.js";

export const isThisOk = sortFlow({
  id: "is-this-ok",
  title: "Is this OK?",
  short: "Is this OK?",
  discreet: "A private check-in",
  card: { art: art(`<path d="M18 62c0-14 8-22 16-22h10v30H26c-5 0-8-3-8-8z" fill="var(--c-pink-soft)"/><path d="M34 40V24M42 40V20"/><path d="M78 62c0-14-8-22-16-22H52v30h18c5 0 8-3 8-8z" fill="var(--c-sky-soft)"/><path d="M58 40l4-10M66 42l6-8"/>`),
    line: "Look at things a partner might do and decide if they're OK." },
  words: /domestic|abuse|partner|relationship|coercive|controlling|violence/i,
  topic: "safety",
  lead: "Here are some made-up things a partner might do. Is each one OK?",
  about: "about relationships",
  examples: [
    { id: "d1", text: "Asks how your day was and listens." },
    { id: "d2", text: "Checks your phone without asking." },
    { id: "d3", text: "Says you can't see your friends." },
    { id: "d4", text: "Gets cross, then talks it through calmly." },
    { id: "d5", text: "Takes your money or bank card." },
    { id: "d6", text: "Is fine when you say no." },
    { id: "d7", text: "Makes you scared of what they might do." },
    { id: "d8", text: "Tells you what you can wear." },
  ],
  signs: { title: "Signs of a healthy relationship", items: ["You feel safe with them.", "You can say no.", "You can see your friends and family.", "Your money is yours.", "Your phone is private.", "You can disagree without being scared."] },
  ask: "Is anything like this happening to you?",
});
