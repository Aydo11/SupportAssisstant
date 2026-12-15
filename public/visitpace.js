import { signClock } from "./timeline.js";

// A suggestion only. Never feed these minutes into visit duration or evidence.
export function visitPace(start, now, target, stage) {
  const clock = signClock(start, now, target);
  if (!clock || !Number.isFinite(clock.left)) return null;
  const left = Math.max(0, clock.left);
  const admin = Math.min(left, 10);
  const closing = Math.min(left - admin, stage === "felt" ? 5 : 10);
  const activity = ["next", "felt"].includes(stage) ? 0 : left - admin - closing;
  const closingNow = !activity;
  const title = !left ? "Past target" : !closing ? "Review time" : closingNow ? "Wrap up together" : activity + " min for support";
  const hint = !left ? "Continue if needed. Record the actual time."
    : !closing ? "Finish safely, then check the note."
    : closingNow ? (stage === "felt" ? "Ask how it went." : "Agree a next step and ask how it went.") + " Keep 10 min for notes."
    : (activity <= 10 ? "Try one small step. " : "") + "Keep 10 min to wrap up and 10 for notes.";
  return { activity, closing, admin, title, hint, closingNow };
}
