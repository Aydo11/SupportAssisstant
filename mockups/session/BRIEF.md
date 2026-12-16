# Visit journey redesign: brief for every helper

The mockup of the whole visit, start to end, in 3 directions, phone and laptop, light and dark.
Open `index.html` (served at http://127.0.0.1:3207/session/index.html when the mockup server runs).
Fictional data only: tenant **Alex Sample** (Room 2, 10 Example Street), worker **Sam**, focus "Join a local group
once a week", visit Tue 15 Dec at 10:00, on-call 0121 000 0000. Mockup only: no app code.

## Files

| File | Who writes it | What |
|---|---|---|
| kit.css, kit.js | lead only | tokens for the 3 directions, all components, the progress bar, the floating chat, frames, the page |
| today.js | helper 1 | screens 1–3: Today (Up next), Get ready |
| live.js | helper 2 | screens 4–9: the visit itself |
| after.js | helper 3 | screens 10–14: finish + recap, check and sign, done + next week |
| notes-today.md / notes-live.md / notes-after.md | each helper | the "before → after" list for its stages, sources used, anything the lead must fix in the kit |

Do not edit kit.css, kit.js, index.html, BRIEF.md or any app file. If the kit is missing something, add a small
`<style>` from your own JS (`document.head.insertAdjacentHTML(...)`), with every selector starting `.x-today`,
`.x-live` or `.x-after` (put that class on your `<main>`), and write in your notes what you added.

## How a screen is written

```js
KIT.screen({ id: "checkin", order: 4, title: "Check in", at: "checkin", mins: 4,
  ask: "Check in: what's gone well",                 // what the floating chat says it is looking at
  sugg: ["…", "…"], chatDemo: [["question", "answer"]], // optional, for the chat
  init(st) { st.sel.seem = ["Settled"]; },          // default taps for the demo
  sheets: { name: (c) => `<h2>…</h2>…` },             // optional extra sheets (data-sheet="name")
  render(c) { const { K, dir, dev, st } = c;
    return `${K.header(c, { worry: true })}${K.progress(c)}
      <div class="scroll"><main class="main x-live">…</main></div>
      ${K.actions(c, { label: "Save and next", go: "focus", quiet: [{ label: "Didn't happen?", attrs: 'data-sheet="didnt"' }] })}`; } });
```

- `at` is one of today, ready, checkin, focus, next, felt, recap, sign, done. `mins` = minutes since Start visit
  (leave it out before the visit). `late: "2 min behind"` shows lateness.
- Built-in click behaviour (no code needed): `data-go="<screen id>"`, `data-sheet="worry|didnt|tools|<yours>"`,
  `data-close`, `data-chat="small|big|close"`, `data-mic="<id>"`, `data-pick="group|value"` (one choice),
  `data-multi="group|value"`, `data-tick="key|n"`. Read state from `c.st.sel`, `c.st.tick`, `c.st.mic`. Anything
  else: `on(btn, c)` returning true after changing `c.st.x`.
- Components: `K.header`, `K.progress`, `K.actions`, `K.ans` (answer box with Say it inside; who "t" = the
  tenant's words, "w" = your view), `K.chips`, `K.ticks`, `K.faces`, `K.pill(kind,text)` (done/not/no/todo/info),
  `K.IC.*` icons, `K.P` data. Classes: card, eyebrow, h1, h2, lbl, hint, say (.k + p), now, fold (details),
  opt (option card, aria-pressed), tbl (friendly table), tools/tool, row, stack, cols (2 columns on laptop:
  main + 320px side), main.wide (1080px on laptop), btn / btn ghost / btn quiet, mark.hl (marker highlight).
- The floating Ask chat, the sheets and dark mode are drawn by the kit. Keep the last child of the page the
  `K.actions` bar so the chat sits above it and never covers the main button.

## Rules (all screens)

- **One main action per screen** (the green button in `K.actions`). Everything else is quiet or inside the page.
- Plain English, reading age 9–11, short sentences, sentence case. Words as well as colour. 48px tap targets.
- Tenant's words (green edge, quoted exactly) never look like the worker's view (blue edge).
- AI-assisted, worker-authored: the AI drafts, the worker checks and signs; the AI never invents facts or writes the
  tenant's answers. Mark drafted things "Draft: check it".
- Keep every check: Worried? on every screen from Start visit until signed; 999 and on-call; the safeguarding
  question; today's focus and safeguarding need a reason if not done; who/when/whose idea on next steps; 48-hour
  sign rule and LATE ENTRY; offline drafts ("Saved on this phone"); photo proof; material, shared screen ("Show
  Alex"), Watch and try; the guide; About Alex; voice commands; the timer.
- No layout picker: one standard way.
- Fewer screens and steps is better, as long as every check survives. List what you merged or removed.
- Each direction must look like itself (below), not only change colour. Use `c.dir` to change layout where it helps.

## The three directions

The colours, type, shapes and the progress bar for each are already in kit.css and `K.progress`.

### A · Calm and focused: notion, superhuman, wise, cal
- **Feel:** white page, hairlines, lots of space, one thing at a time. Extra detail is folded away. No shadows on cards.
- **Tokens taken:** cal (radius md 8px buttons, lg 12px cards; hairline #e5e7eb family; white canvas, soft
  #fafaf8 (superhuman canvas-soft); 4px spacing base); notion (body 17px / 1.55, headings weight 600, negative
  tracking -0.02em on display); superhuman (one focused task, warm ink #292827, hairline #e8e4dd); wise (plain
  words, clear numbered steps, pale status pills).
- **Progress:** one thin line split by minutes (cal-like time slots), a "now" pin, names under it on laptop.
- **Layout:** one centred column (760px) on laptop; the time plan is the line. No side rail unless needed.

### B · Warm and friendly: airbnb, basecamp, todoist, airtable
- **Feel:** tinted paper that changes per stage (basecamp's rotating pastel canvas), white sheets with soft ring
  shadows (basecamp), big friendly rounded cards (airbnb, radius 20px), a yellow marker highlight on the words that
  matter (basecamp highlight), tick circles and crossed-off tasks (todoist), friendly tables for agreed steps and
  summaries (airtable).
- **Tokens taken:** airbnb (card radius 20, 24px card padding, modest heading weights, sticky side card that
  becomes a sticky bottom bar on phone); basecamp (pastel canvases #f5faf6 / #f5f9ff / #fff9f5 / #fcf7ff, marker
  #ffdc74, shadow rings not borders, plain-spoken copy); todoist (round ticks, 14px button radius, calm list
  rhythm); airtable (table header on soft surface, hairline rows, pill CTAs avoided: rounded rectangles).
- **Progress:** a 4-step stepper (Get ready, Visit, Write-up, Done) with tick circles, and the current step's
  parts as pills under it.
- **Layout:** on laptop use `cols` (main card + a warm side card: the checklist or what we agreed). On phone that
  side card folds into the page.

### C · Colourful with progress: monday, oura, miro, spotify
- **Feel:** a colour per stage (miro sticky-note tints, monday status colours), status pills with words (monday),
  rings for time and progress (oura), round pill buttons and circle controls, bold/regular weights only, bold dark
  mode near-black #121212 (spotify).
- **Tokens taken:** monday (status colours done #00c875, working #fdab3d, stuck-pink; 6px status pills; pastel
  callout cards #f0f3ff); oura (ring stat badge, calm wellbeing score for How it felt); miro (pastel tints mint,
  sky, yellow, rose, lilac per stage; 20px card radius); spotify (pill buttons 9999px, 700/400 weights, dark
  #121212 / #181818 / #242424 surface ladder).
- **Progress:** a time ring + coloured stage dots; the header band takes the stage's tint (`.stage-tint`, set by
  the kit from `at`).
- **Layout:** cards with a coloured top band (use `style="border-top:6px solid var(--s-<stage>)"` or `.stage-tint`
  blocks), rings for scores (How it felt, checklist done count), status pills everywhere a status shows.

## Screens (ids, order, owner)

| # | id | Title | at | Owner |
|---|---|---|---|---|
| 1 | today | Today: Up next | today | helper 1 |
| 2 | ready-focus | Get ready: choose the focus | ready | helper 1 |
| 3 | ready-go | Get ready: know before you go, questions, material, Start visit | ready | helper 1 |
| 4–9 | checkin, focus, share, agree, safe, felt (helper may merge/split, ids free inside 4–9) | The visit | checkin…felt | helper 2 |
| 10–14 | finish, check, sign, done (helper may merge, ids free inside 10–14) | After | recap, sign, done | helper 3 |

Joins: screen 3's main action goes to `checkin`; the last visit screen goes to `finish`; helper 3's first screen is
`finish` and its "Back to the visit" goes to `felt`; the done screen's "Next week's Get ready" goes to `ready-focus`.
