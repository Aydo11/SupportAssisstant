---
version: idea
name: Pathway Bluebell
description: A bright, clear, confident Pathway. White and pale-blue surfaces, a royal blue top bar and buttons, arrow-shaped steps and small drawn pictures on materials. Built from the user's bright live-session sketch and the "Your day" concept.
colors:
  canvas: "#f4f7fe"
  side: "#f8faff"
  card: "#ffffff"
  soft: "#e8eefc"
  hover: "#dde6fb"
  line: "#d8e1f5"
  line-strong: "#b5c4e8"
  ink: "#14203d"
  ink-strong: "#0a1430"
  muted: "#47547a"
  action: "#1446d1"
  action-hover: "#0f379f"
  focus: "#1f5be0"
  accent-soft: "#e3ebfd"
  accent-text: "#1446d1"
  bar: "#1446d1"
  on-bar-muted: "#d5e0ff"
  fresh: "#a8f0c8"
  dark-canvas: "#0c1330"
  dark-card: "#131d42"
  dark-ink: "#e3e9fb"
  dark-muted: "#a9b5da"
  dark-accent-text: "#a9c1ff"
typography:
  family: Plus Jakarta Sans
  display: { fontFamily: Plus Jakarta Sans, fontSize: 46px, fontWeight: 800, lineHeight: 1.05, letterSpacing: -0.03em }
  title: { fontFamily: Plus Jakarta Sans, fontSize: 34px, fontWeight: 800, lineHeight: 1.1, letterSpacing: -0.03em }
  heading: { fontFamily: Plus Jakarta Sans, fontSize: 22px, fontWeight: 800, lineHeight: 1.2 }
  body: { fontFamily: Plus Jakarta Sans, fontSize: 16px, fontWeight: 400, lineHeight: 1.55 }
  label: { fontFamily: Plus Jakarta Sans, fontSize: 14px, fontWeight: 600 }
rounded: { sm: 10px, md: 14px, lg: 16px, button: 12px, portrait: 28px, pill: 999px }
spacing: { base: 4px, scale: [4, 8, 12, 16, 24, 32, 48, 64] }
---

## Overview

Bluebell is the "official but kind" Pathway. It looks like something a council or housing association would be proud to hand to a new worker on day one: bright, clear, obviously trustworthy, with big bold headings and nothing hidden. A solid blue bar at the top always tells you which app you are in. Arrow-shaped steps show a visit moving forward. Small drawn pictures make materials easy to spot for tenants and for workers whose first language isn't English.

It keeps the "Your day" structure: a person-first profile, focus mode during visits, one timeline, and the next visit always visible.

**Built from:** the user's bright live-session sketch (blue bar, arrow steps, picture cards for materials, solid tab switch). The plant-and-clipboard drawing style is our own: simple flat shapes in the action blue and a fresh mint.

## Colors

### Action and accent
- **Action `#1446d1`:** the top bar, primary buttons, the current step and the selected tab. White on it is 7.4:1.
- **Fresh `#a8f0c8`:** a second colour used only inside drawings and progress fills. Never used for text.
- **Accent text `#1446d1`:** links and selected labels.

### Surface
Canvas `#f4f7fe` (the faintest blue), with white cards. Pale blue `#e8eefc` is for wells, the step bar background and inactive steps. Cards have a hairline border plus a soft blue shadow.

### Text
Ink `#14203d`, headings `#0a1430`, muted `#47547a` (6.4:1 on the palest surface).

### Semantic
These are the same status colours as today's app (red, amber, green on soft tints), always with a dot and a word. On the blue bar the live dot is green with a soft ring.

### Dark mode
Night blue: canvas `#0c1330`, card `#131d42`, ink `#e3e9fb`, muted `#a9b5da`, links `#a9c1ff`. The top bar stays blue (`#1238a8`) so the app is still recognisable.

## Typography
Plus Jakarta Sans everywhere, which Pathway already loads today. Headings are ExtraBold (800) and tight (−0.03em), and they do most of the visual work. Body text is 16px. Labels are 14px semibold. There are no capitals-only labels.

## Layout
- **Phone:** 5 tabs with a raised Start button. The blue bar becomes a white header with a blue title, so the phone doesn't feel heavy.
- **Tablet, during a visit:** the blue bar shows "Live session with Dee" and Session tools only. Arrow steps sit across the top. The question is on the left, with materials, timeline and notes on the right.
- **Laptop:** a blue top bar with words (Today, People, Calendar, Chats), a search box (Ctrl K) and Ask. There is no left rail.

## Elevation and depth
Cards have a 1px border plus `0 6px 18px -10px` blue-tinted shadow. Sheets have a deep shadow and a dimmed scrim. The blue bar is flat.

## Shapes
Cards 16px, buttons 12px. Avatars on the profile are rounded squares (28px corners), so they read as a photo frame. Arrow steps use a chevron shape.

## Components
- **Buttons:** 48px. Primary is solid blue. Secondary is white with a blue-grey border. Danger is an outline in red ink with a pale red fill.
- **Arrow step bar:** chevron segments joined edge to edge. Done steps are pale blue with a blue tick. The current step is solid blue with white text. Next steps are pale with an empty ring. Each step has its name.
- **Tab switch:** a white track with a border, and a solid blue thumb for the selected tab.
- **Picture card (materials):** a drawing on pale blue on the left; title, one line and a Preview button on the right.
- **Answer row:** a pale green row with a tick, the answer in words and "Change".
- **Status pills:** dot and word. Pills are never buttons.

## Signature components
- **Blue bar:** always on top, even in focus mode. It is the app's signature.
- **Drawn materials:** every activity, checklist and leaflet gets a small flat drawing (clipboard, speech bubbles, calendar, plant). There are no photos and no stock art.

## Motion
Press 0.97 in 100ms. Steps slide their highlight to the next step in 200ms with ease-out. Reduced motion means a straight swap.

## Accessibility
- WCAG 2.2 AA in light and dark (checked).
- 48px targets.
- 3px blue focus ring with a 2px gap so it shows on the blue bar.
- Words as well as colour.
- Drawings are decorative (`aria-hidden`), and the card title says what it is.

## Do's and Don'ts
- **Do** keep blue for one meaning: "this is the way forward". **Don't** use blue for status.
- **Do** keep drawings simple: two colours and flat shapes. **Don't** use photos or clip art.
- **Don't** put muted text on the blue bar below `#d5e0ff`.
- **Don't** copy any council's or government's own blue or crest. This blue is Pathway's own.
