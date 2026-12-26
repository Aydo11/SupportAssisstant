// More shared-activity workspaces, one file each. The frame (activity.js / activityview.js) lists these after its own flows.
//
// The flow interface (shared with the frame; if the frame's copy differs at merge, reconcile there):
/**
 * @typedef {Object} FlowLine
 * @property {string} text   What happened, in plain words (staff record voice; the frame adds names).
 * @property {"tenant"|"worker"|"both"} who  Who did it or said it.
 * @property {string} [status]  e.g. "drafted" for a referral, booking, application or contact not yet confirmed by the worker.
 * @property {string} ref    Where it came from in the workspace ("<flow id>" or "<flow id>:<part>"), for "See it".
 *
 * @typedef {Object} FlowCtx
 * @property {() => void} save            Keep the state (session draft).
 * @property {(a: {what: string, who: "tenant"|"worker"|"both", when: string, status: string, kind?: string}) => void} addAction
 *           An action card. kind (referral|booking|application|contact) arrives with status "drafted": only the worker's
 *           separate confirmation in the frame makes it real.
 * @property {(s: any) => string} esc     HTML escape.
 * @property {string} first               The tenant's first name.
 * @property {string} me                  The worker's name.
 * @property {Array<Object>} [services]   The admin Services directory (used by essentials). Never anything else.
 * @property {() => "tenant"|"worker"} [by]  Who is typing now (used by bills, else "tenant").
 * @property {string[]} [goals]  The resident's support plan goals, as written on file (used by goal-steps). Never invented.
 * @property {(id: string) => string} [cardNote]  "Not approved by your organisation yet" and the like for an activity card, else "" (used by things-at-home).
 *
 * @typedef {Object} Flow
 * @property {string} id
 * @property {string} title       Shown on the Choose card.
 * @property {string} short       Short name for lists and the worker's screen.
 * @property {{art: string, line: string}} card  art: inline SVG of one everyday object (CSS variable colours, no text).
 * @property {RegExp} words       Matches a focus or risk this flow fits.
 * @property {boolean} [private]  Sensitive: read-back only when the worker says OK.
 * @property {() => Object} init
 * @property {(state: Object, ctx: FlowCtx) => string} view   The main workspace (HTML).
 * @property {(root: HTMLElement, state: Object, ctx: FlowCtx) => void} wire  Safe to call again on the same root.
 * @property {(state: Object) => FlowLine[]} lines
 * @property {(state: Object) => string} nextUp
 */
import { documents } from "./documents.js";
import { housing } from "./housing.js";
import { healthAppt } from "./health-appt.js";
import { essentials } from "./essentials.js";
import { community } from "./community.js";
import { bills } from "./bills.js";
import { wellbeing } from "./wellbeing.js";
import { digital } from "./digital.js";
import { rights } from "./rights.js";
import { feedback } from "./feedback.js";
import { decide } from "./decide.js";
import { share } from "./share.js";
import { people } from "./people.js";
import { debts } from "./debts.js";
import { benefitCheck } from "./benefit-check.js";
import { moneyStopped } from "./money-stopped.js";
import { arrears } from "./arrears.js";
import { warning } from "./warning.js";
import { warningSigns } from "./warning-signs.js";
import { safetyPlan } from "./safety-plan.js";
import { stayingSafer } from "./staying-safer.js";
import { triggers } from "./triggers.js";
import { bodyMap } from "./body-map.js";
import { isThisOk } from "./is-this-ok.js";
import { whosHome } from "./whos-home.js";
import { whereNow } from "./where-now.js";
import { hardDays } from "./hard-days.js";
import { moveOn } from "./move-on.js";
import { licence } from "./licence.js";
import { appointments } from "./appointments.js";
import { court } from "./court.js";
import { moneyTaken } from "./money-taken.js";
import { overdose } from "./overdose.js";
import { strengths } from "./strengths.js";
import { cv } from "./cv.js";
import { workPay } from "./work-pay.js";
import { mealWeek } from "./meal-week.js";
import { getThere } from "./get-there.js";
import { goalSteps } from "./goal-steps.js";
import { whatMatters } from "./what-matters.js";
import { weekWeather } from "./week-weather.js";
import { sortWorries } from "./sort-worries.js";
import { backInTouch } from "./back-in-touch.js";
import { billsSort, letterUrgent } from "./sort-game.js";
import { interview } from "./interview.js";

import { gpDentist } from "./gp-dentist.js";
import { myMedicines } from "./my-medicines.js";
import { fromHospital } from "./from-hospital.js";
import { repair } from "./repair.js";
import { homeSafe } from "./home-safe.js";
import { thingsAtHome } from "./things-at-home.js";
/** @type {Flow[]} */
export const MORE_FLOWS = [documents, housing, healthAppt, essentials, community, bills, wellbeing, digital, rights, feedback, decide, share, people, debts, benefitCheck, moneyStopped, arrears, warning, warningSigns, safetyPlan, stayingSafer, triggers, bodyMap, isThisOk, whosHome, whereNow, hardDays, moveOn, licence, appointments, court, moneyTaken, overdose, gpDentist, myMedicines, fromHospital, repair, homeSafe, thingsAtHome, strengths, cv, workPay, mealWeek, getThere, goalSteps, whatMatters, weekWeather, sortWorries, backInTouch, billsSort, letterUrgent, interview];
