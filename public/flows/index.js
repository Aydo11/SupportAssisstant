// More topic workspaces for the shared activity screen (activity.js / activityview.js). One file per topic in this folder,
// each exporting one flow object in the shape below; list it in MORE_FLOWS and it gets a Choose card, the goal strip,
// What we agreed, Read back, the worker's review, the write-up and next week's carry-over for free.
//
// /**
//  * @typedef {Object} Flow
//  * @property {string} id        Unique key, e.g. "docs". Also the key of its saved state (act.data[id]).
//  * @property {string} title     The Choose card's title, in the tenant's words: "Get my documents together".
//  * @property {string} short     Short name for the worker's panel: "Documents".
//  * @property {{art: string, line: string}} card  art: an inline <svg> string (use or add one in /art.js, theme colours via
//  *                              CSS variables, aria-hidden, no text in the art); line: a short concrete description.
//  * @property {RegExp} words     Matches today's focus / risks, so the card is offered first when it fits.
//  * @property {boolean} [private]  Sensitive topic: its lines stay off the shared read-back until the worker says OK.
//  * @property {() => Object} init  A fresh, JSON-safe state. Saved offline with the session draft, per resident.
//  * @property {(state: Object, ctx: Ctx) => string} view   The main workspace HTML. Escape every typed value with ctx.esc.
//  *                              Give each entry a stable id (e.g. "docs-id") so Read back's Change can return to it.
//  * @property {(root: HTMLElement, state: Object, ctx: Ctx) => void} wire  Listeners on root (the workspace element; it is
//  *                              redrawn after ctx.save()). Change state, then call ctx.save() to store and redraw.
//  * @property {(state: Object, ctx?: Ctx) => Line[]} lines  What it adds up to. Goes to Read back and, once the worker ticks
//  *                              "I've checked", the note. Plain facts, no advice. ctx (first, me) is passed for names.
//  * @property {(state: Object) => string} nextUp  The next useful action, shown beside the goal: "Tick what you already have".
//  *
//  * @typedef {Object} Line
//  * @property {string} text      One plain sentence about what happened or was chosen.
//  * @property {"tenant"|"worker"|"both"} who  Whose choice or work it was ("tenant" lines read as "What you chose").
//  * @property {string} [status]  Optional: "done", "pending", "drafted"... shown on the read-back card.
//  * @property {string} [ref]     The id of the entry in view(), for Read back's Change button.
//  *
//  * @typedef {Object} Ctx
//  * @property {(msg?: string) => void} save  Store (offline-safe) and redraw; msg is announced to screen readers.
//  * @property {(a: {what: string, who?: "tenant"|"worker"|"both", when?: string, status?: string}) => Object|null} addAction
//  *                              Adds a card to What we agreed (once: the same words on the same topic are never added twice).
//  *                              when: "YYYY-MM-DD" or "". status: a STATUS key, default "discussed".
//  * @property {(s: any) => string} esc   HTML-escape.
//  * @property {string} first     The tenant's first name.
//  * @property {string} me        The worker's first name.
//  */
//
// The four built-in topics (budget, job, drugs, alcohol) have the same shape in activity.js; their view and wire stay in
// activityview.js (WORK and its handlers) because they share its money, vacancy and recovery helpers.
// Nothing a flow does may send, book, refer or change outcomes or risk: formal actions are cards the worker confirms.

export const MORE_FLOWS = [];
