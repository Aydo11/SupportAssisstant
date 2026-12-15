---
version: idea
name: Pathway Allotment
description: A warm, hopeful, rounded Pathway. Sage paper, moss green and a touch of lime, round pill buttons and a friendly grotesque typeface. Feels like a community garden, a place where things grow. Built on the "Your day" concept.
colors:
  canvas: "#eef2ea"
  side: "#f4f7f1"
  card: "#fbfcf9"
  soft: "#e3eadd"
  hover: "#dbe4d4"
  line: "#d8e0d1"
  line-strong: "#b5c4ac"
  ink: "#1f2a1f"
  ink-strong: "#121a12"
  muted: "#4c5a4b"
  action: "#2f6b34"
  action-hover: "#255a2a"
  focus: "#3f8a46"
  accent-soft: "#dcecd8"
  accent-text: "#2a6130"
  band: "#28452b"
  lime: "#c4e38a"
  highlight: "#d9ef9f"
  dark-canvas: "#171c17"
  dark-card: "#212821"
  dark-ink: "#e3eadf"
  dark-muted: "#aab8a6"
  dark-accent-text: "#a6dba0"
typography:
  display: { fontFamily: Bricolage Grotesque, fontSize: 46px, fontWeight: 700, lineHeight: 1.05, letterSpacing: -0.035em }
  heading: { fontFamily: Bricolage Grotesque, fontSize: 22px, fontWeight: 700, lineHeight: 1.2 }
  quote: { fontFamily: Bricolage Grotesque, fontSize: 20px, fontWeight: 500, lineHeight: 1.4 }
  body: { fontFamily: Inter, fontSize: 16px, fontWeight: 400, lineHeight: 1.55 }
  label: { fontFamily: Inter, fontSize: 14px, fontWeight: 600 }
rounded: { sm: 14px, md: 22px, lg: 28px, button: 999px, pill: 999px }
spacing: { base: 4px, scale: [4, 8, 12, 16, 24, 32, 48, 64] }
---

## Overview

Allotment is the softest idea. Support work is about growth (rent paid, a GP found, a sister visited), so the app feels like a garden: sage paper, moss green actions, a little lime for progress, and nothing sharp. Cards are filled shapes with no borders. Buttons are round pills. Headings use Bricolage Grotesque, a friendly typeface with character that still reads clearly at size. Body text stays in Inter for easy reading.

Tenants see this look too, on the shared tablet. It should feel like their space, not an office.

## Colors

### Action and accent
- **Moss `#2f6b34`:** primary buttons. White on it is 6.4:1.
- **Lime `#c4e38a`:** progress fills, the ring around the portrait and the day bar. It is never used for text.
- **Highlight `#d9ef9f`:** marks the tenant's own key words in quotes.

### Surface
Sage canvas `#eef2ea` with near-white cards `#fbfcf9`. Cards have **no border**: the fill alone separates them. Wells and inactive tabs are `#e3eadd`.

### Text
Ink `#1f2a1f`, muted `#4c5a4b` (at least 4.5:1 on every surface, including hover).

### Semantic
These are the standard status colours, dot plus word. Green "On track" and moss actions are different greens on purpose: actions are deep and solid, statuses are pale pills.

### Dark mode
Forest night: canvas `#171c17`, card `#212821`, ink `#e3eadf`, links `#a6dba0`, band `#1f3622`.

## Typography
Bricolage Grotesque 700 for display and headings, tight (−0.035em). Quotes are in the same face, upright, at 20px. Everything else is Inter 16px.

## Layout
This is the same "Your day" structure: the person hero on the profile, a goal carousel on the phone, one timeline, the next-visit bar above the tabs, focus mode in sessions and one top bar on laptops.

## Elevation and depth
It is almost flat. The only shadow is on sheets and the next-visit card. Depth comes from sage-on-white contrast.

## Shapes
Very round. Cards 28px, inner wells 22px, buttons and tabs fully round (pill). Portraits are circles with a lime ring.

## Components
- **Buttons:** 48px pills. Primary is moss and secondary is outlined.
- **Goal card:** a progress ring in moss or amber, the step pips and the status word.
- **Tab switch:** a pill track with a white pill thumb.
- **Step bar:** circles joined by lines, with the current step in a pale green pill.

## Signature components
- **Garden cover:** soft leaf-shaped blobs in greens and lime on the profile cover.
- **Lime ring portrait:** the tenant's initials in a circle with a lime ring.

## Motion
Gentle: press 0.97, 100ms. Sheets slide 250ms. No bounces.

## Accessibility
WCAG 2.2 AA in light and dark (checked). 48px targets. 3px green focus ring. Words with colour.

## Do's and Don'ts
- **Do** keep it calm: one bright colour (lime), used sparingly.
- **Don't** use lime for text or buttons. It fails contrast.
- **Don't** add plant or garden clip art. The shapes suggest it, and that's enough.
