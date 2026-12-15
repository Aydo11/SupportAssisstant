# Pathway DESIGN.md

How Pathway should look and feel. Coding agents read this before building or restyling any screen. The colour tokens live in
`public/styles.css` (`:root` for light, `[data-theme=dark]` for dark): use the variables, never hard-coded colours.
Format after the DESIGN.md convention (github.com/voltagent/awesome-design-md). Pathway's own design, not any brand's.

## Overview

Pathway is used by support workers in UK supported housing, often on a phone between visits, and on a tablet turned
towards the tenant during a session. Tenants are adults aged 18 to 60, with different confidence, reading levels and
first languages. The feeling: calm, warm, trustworthy, a tool two people use together. Never clinical, never childish,
never a game that hides what is being recorded.

The shared session is the heart of the product: one activity at a time, a clear next action, something the tenant
helped make and can take away, and a worker who can always see exactly what will go into the note.

## Colors

### Brand & Accent
- Primary action: deep green (`--btn`, hover `--btn-hover`, text on it `--on-brand`). One primary button per view.
- Brand green for links, selected states and focus rings (`--brand`, `--brand-soft`).
- Logo accent warm orange (`--logo-accent`): logo only.

### Surface
- Light: warm off-white page, white cards (`--bg`, `--card`, `--raised`). Shared-session screens may use a warmer
  off-white surface defined as a variable beside the others.
- Dark: neutral charcoal page, cards one step lighter. Never pure black.
- Lines are quiet (`--line`); use `--line-strong` only to separate groups.

### Text
- `--ink` body, `--ink-strong` headings, `--muted` secondary. Muted text is still 4.5:1 or better.

### Semantic
- RAG: `--green` / `--amber` / `--red` with their `-soft`, `-ink`, `-line`. Always paired with a word or icon.
- Who said or did it: `--resident` (tenant), `--worker`, `--both`. Tenant's answer and the worker's observation must
  never look the same.

### Area accents (muted, decorative)
- One accent per support area (`--c-teal`, `--c-sky`, `--c-indigo`, `--c-violet`, `--c-pink`, plus amber for money).
- Accents decorate: illustration, card edge, header tint. They never carry RAG, safeguarding or legal meaning.
- Sensitive areas (drugs, alcohol, mental health, wellbeing) use the quietest accent and a discreet illustration.

## Typography

### Font Family
- Geist for the shared session, loaded from Google Fonts like Inter is today. Fallback: `system-ui, "Segoe UI", sans-serif`.
- The rest of the app keeps Inter and Plus Jakarta Sans unless a change says otherwise.

### Hierarchy
- Shared-screen title: 28–34px, weight 700, tight line height (1.15).
- Card heading: 20–22px, weight 650.
- Body: 17–18px on shared screens (16px minimum elsewhere), line height 1.5.
- Labels: 15px, weight 600, sentence case, never all caps for anything over two words.

### Principles
- Plain English, reading age 9 to 11. Short sentences. One idea per line.
- Users can make text bigger (the text-size setting); layouts must reflow, not clip.

## Layout

### Spacing System
- 4px base: 4, 8, 12, 16, 24, 32, 48.
- Cards use 16px padding on phones, 20–24px on tablets.

### Grid & Container
- Phone (under 700px): one column. Secondary panels (What we agreed, worker tools) collapse to a compact button
  such as "Agreed actions (2)".
- Tablet (700px and up): the activity takes the main column; What we agreed sits beside it.
- Help, Pause, Talk it through and Hide stay in the same place on every shared view.

### Responsive Strategy
- Main controls stay reachable when the phone keyboard is open (sticky footer above the keyboard).

### Design choices (Settings > Design, public/designs.js)
- Look: Allotment or "Your day" on any device; by default Your day on phones (under 600px), Allotment above.
  Set as `html[data-skin=paper|allot]` before the page paints; the Your day colours sit under `:root:where([data-skin=paper])`.
- Session screen: Progress rail (default), Visit list, Classic, Route, Cards, Climb (livegame.js LAYOUTS, per worker).
  Progress rail and Visit list share `.live.lv-a` rules in redesign/visit.css; Visit list adds `.lv-b`.
- Profile layout: fit the screen, side panel (1024px and up) or one column (`html[data-look-profile]`).
- A choice only moves or recolours things. Never hide a field, button or check behind one.

## Elevation & Depth
- Flat by default. Cards use `--shadow`; dialogs and sheets use `--shadow-lg` over `--scrim`.
- Lift is for things you can pick up or that just changed, not decoration.

## Shapes

### Border Radius Scale
- 8px (`--radius-sm`) chips and inputs, 12px (`--radius`) cards, 16–20px featured cards and sheets, full round pills.

## Components

### Buttons
- Minimum 48px tall, 48px wide touch target. Label beside every icon.
- Primary: deep green fill. Secondary: ghost with `--line`. Destructive: red ink, never the default focus.
- Visible keyboard focus: 3px `--brand` ring with offset.

### Cards & Containers
- A card is one thing the tenant can act on, with its next action inside it.
- Unknown values read "To confirm", never blank.

### Inputs & Forms
- Label above, hint below, error in words. Every typed box can take voice beside typing.
- Voice states: "Listening" with a timer and a large Stop; provisional words shown apart from saved text.

### Navigation
- Shared session: Choose → Do it → Read back, shown as three steps at the top.

### Signature Components
- **Featured activity card** on Choose: the best fit for today, larger, with what they'll do in one line. Other
  choices beneath; Something else, Talk it through and Not today always visible.
- **Activity workspace**: area illustration in the header, today's goal, next useful step.
- **Guidance levels**: Show me / Do it together / I'll try, changeable at any time.
- **Read-back cards**: What we did, What changed, What happens next, each editable, with the tenant's takeaway beside
  them (their questions, budget or shortlist).
- **Worker-only panel**: marked "only you see this part", never on the shared screen.

## Motion
- Most transitions 150–250ms, ease-out. Stage changes may be a little more expressive (up to about 400ms).
- Motion explains cause and effect: the chosen illustration carries into the header; an edited amount and the
  balance highlight together; a shortlisted card moves into the shortlist with Undo; an agreed step lands in
  What we agreed with owner and date; an active mic pulses gently.
- `prefers-reduced-motion`: instant change, the same highlight and the same words (announced to screen readers).

## Accessibility
- WCAG 2.2 AA contrast in light and dark. Colour never carries meaning alone.
- Every drag has a tap alternative. Captions on all video; transcripts available; read-aloud for questions.
- Screen-reader announcements for changes made by taps, drags and voice.

## Do's and Don'ts

### Do
- Show one activity at a time, with one clear next action.
- Keep what the tenant said, what the worker saw, what was done and what is planned visibly separate.
- Mark drafted things as drafted until the worker confirms they were sent, booked or made.
- Let the worker control what private details show on the shared screen.

### Don't
- Don't copy another company's brand, logo, colours or illustrations.
- Don't use red or amber as decoration.
- Don't hide what goes into the note behind animation or game elements.
- Don't use jargon, codes or all-caps labels on shared screens.
- Don't put phone numbers, links or services on screen unless they come from the admin Services directory.
