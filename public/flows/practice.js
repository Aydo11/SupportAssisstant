// Practice flows opened after a Watch and try clip (watchview.js): letter sort, call plan, routine. Each lives in its own
// file and plugs into the shared activity screen through activity.js (FLOWS, read-back, note) and activityview.js (screen).
// Off the "What would make today useful?" list (extra: true). Pure: no imports, the screen passes its helpers in.
//
// A practice flow: { title, short, words, lines(d, h) → [{ text, back, them? }], view(d, ui) → html,
//   on: { action: (v, button, api) }, input?(el, d) → true if it kept the typing, wire?(dlg, api) }
// h: { first, list, q, ukDay }. ui: { A, esc, field, area, chips, day }. api: { A, D (this flow's data), save, say, val, draw, dlg, by, newId }.
import post from "./post.js";
import { call, routine } from "./steps.js";

export const PRACTICE = { post, call, routine };
