---
version: idea
name: Pathway Marigold
description: A warm, sunny, uplifting Pathway. Cream paper, deep plum actions and marigold progress, soft shadows and a rounded typeface. Feels like a good morning. Built on the "Your day" concept.
colors:
  canvas: "#fdf6ec"
  side: "#fffaf3"
  card: "#ffffff"
  soft: "#f8ecdc"
  hover: "#f3e4d0"
  line: "#eedfcb"
  line-strong: "#d9c2a4"
  ink: "#2a1f24"
  ink-strong: "#1a1216"
  muted: "#64555b"
  action: "#7a3474"
  action-hover: "#652a60"
  focus: "#9b4a93"
  accent-soft: "#f6e6f3"
  accent-text: "#7a3474"
  band: "#3d1d3b"
  marigold: "#f5b83d"
  highlight: "#ffdf91"
  dark-canvas: "#1d1719"
  dark-card: "#271f22"
  dark-ink: "#efe4e7"
  dark-muted: "#bcaab0"
  dark-accent-text: "#f2b6e8"
typography:
  display: { fontFamily: Nunito, fontSize: 46px, fontWeight: 800, lineHeight: 1.05, letterSpacing: -0.02em }
  heading: { fontFamily: Nunito, fontSize: 22px, fontWeight: 800, lineHeight: 1.2 }
  quote: { fontFamily: Nunito, fontSize: 20px, fontWeight: 500, fontStyle: italic, lineHeight: 1.4 }
  body: { fontFamily: Inter, fontSize: 16px, fontWeight: 400, lineHeight: 1.55 }
  label: { fontFamily: Inter, fontSize: 14px, fontWeight: 600 }
rounded: { sm: 12px, md: 18px, lg: 24px, button: 16px, portrait: 36px, pill: 999px }
spacing: { base: 4px, scale: [4, 8, 12, 16, 24, 32, 48, 64] }
---

## Overview

Marigold is the most upbeat idea. A support worker's day can be heavy, so the app greets them with warmth: cream paper, a deep plum for actions, and marigold yellow for progress and "your day so far". White cards float on soft warm shadows. Headings use Nunito, a rounded typeface that feels kind without being childish.

## Colors

### Action and accent
- **Plum `#7a3474`:** primary buttons and links. White on it is 8.2:1.
- **Marigold `#f5b83d`:** progress rings, the day bar fill and the sun on the profile cover. It is never used for text, and it is never a status colour.
- **Highlight `#ffdf91`:** the tenant's own key words.

### Surface
Cream canvas `#fdf6ec`, white cards with no border and a warm shadow (`0 10px 28px -14px` brown-tinted). Wells are `#f8ecdc`.

### Text
Ink `#2a1f24`, muted `#64555b` (6.0:1 on the warmest well).

### Semantic
The standard red, amber and green status pills, dot plus word. Marigold progress and amber "Stuck" look close, so amber pills always carry their word and a dot, and rings never stand in for status.

### Dark mode
Plum night: canvas `#1d1719`, card `#271f22`, ink `#efe4e7`, links `#f2b6e8`, band `#2e1530`.

## Typography
Nunito 800 for display and headings, and Nunito italic for the tenant's quotes. Inter 16px for everything else.

## Layout
This is the same "Your day" structure as the concept: the person hero, goals, the timeline, the next visit, focus mode in sessions and one top bar on laptops.

## Elevation and depth
Soft shadows do the work: cards rest at one level and the next-visit card and sheets rise higher. There are no borders on cards.

## Shapes
Cards 24px, buttons 16px. Portraits are a soft "squircle" (36px corners).

## Components
- **Buttons:** 48px. Primary is plum and secondary is outlined.
- **Goal card:** a marigold progress ring, step pips and the status word.
- **Day band:** a deep plum band with a marigold progress bar: "1 of 5 done".

## Signature components
- **Sunrise cover:** a peach-to-lilac sky with a rising marigold sun on the profile cover.
- **Marigold rings:** all progress is marigold, so "how far along" always looks the same.

## Motion
Press 0.97, 100ms. Rings fill once on first view (300ms ease-out) and never loop. Reduced motion shows them already full.

## Accessibility
WCAG 2.2 AA in light and dark (checked). 48px targets. 3px plum focus ring. Words with colour.

## Do's and Don'ts
- **Do** keep marigold for progress only.
- **Don't** put text on marigold.
- **Don't** let shadows get heavy. If a card needs a border to be seen, the shadow is too faint.
