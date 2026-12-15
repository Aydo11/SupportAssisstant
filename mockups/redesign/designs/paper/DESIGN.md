---
version: idea
name: Pathway Your day
description: The "Your day" concept look, and the main look on phones. Warm paper, a deep green band at the top of each day, a warm serif for names and titles, and plain Inter for everything you read. Colour always comes with a word.
colors:
  canvas: "#f6f3ee"
  side: "#fbf9f5"
  card: "#fffefc"
  soft: "#f1ede6"
  hover: "#ece7df"
  line: "#e8e2d9"
  line-strong: "#d2c9bc"
  ink: "#24221f"
  ink-strong: "#151412"
  muted: "#5d5850"
  action: "#17705a"
  action-hover: "#125a48"
  accent-soft: "#e4f3ee"
  accent-text: "#146650"
  band: "#123f33"
  band-text-2: "#bcd8cd"
  progress-fill: "#7fd6b4"
  dark-canvas: "#1c1b19"
  dark-card: "#262421"
  dark-ink: "#e8e4dd"
  dark-muted: "#b4ada2"
  dark-band: "#10372c"
  dark-accent-text: "#5fd0ad"
typography:
  display: { fontFamily: Fraunces, fontSize: 34px, fontWeight: 600, lineHeight: 1.1, letterSpacing: -0.02em }
  name: { fontFamily: Fraunces, fontSize: 26px, fontWeight: 600, lineHeight: 1.15 }
  heading: { fontFamily: Fraunces, fontSize: 22px, fontWeight: 600, lineHeight: 1.2 }
  body: { fontFamily: Inter, fontSize: 16px, fontWeight: 400, lineHeight: 1.55 }
  label: { fontFamily: Inter, fontSize: 14px, fontWeight: 600 }
rounded: { sm: 10px, md: 16px, lg: 20px, button: 14px, pill: 999px }
spacing: { base: 4px, scale: [4, 8, 12, 16, 24, 32, 48, 64] }
---

## Overview
"Your day" is the concept page the user picked (`docs/redesign-concept.html`). Pathway is built around the worker's day and the person in front of them, not around an office system. On a phone it is the main look: the mockup opens every phone screen in it. Tablets and laptops open in Allotment, and the picker can switch any screen to any design.

## Colors
Warm paper (`#f6f3ee`) with near-white cards. One deep green (`#123f33`) is used for the band at the top of the day and for the next-visit bar. One action green (`#17705a`; white text on it is 5.9:1) is used for the main button on each screen. Status always pairs a coloured dot with a word: red for overdue or urgent, amber for due today or stuck, green for on track. Dark mode keeps the same roles on a warm near-black (`#1c1b19`), with a darker band and lighter text greens.

## Typography
Fraunces, a warm serif, for greetings, names and section titles. Inter for everything you read or tap. Body text is 16px, and nothing is smaller than 13px. Use sentence case everywhere and no all-caps labels.

## Layout
- **Phone:** the green day band holds the greeting, the summary line ("4 people to see and 1 note to finish.") and "1 of 5 done" with a bar. The white Up next card overlaps the bottom of the band. Below it comes a short Later today list, then Finish off. There are five tabs, with a raised Start in the middle.
- **Laptop:** one top bar with a few words and a search box. No left rail.
- Pages are one scrolling column with an "On this page" list, not tabs inside tabs.

## Elevation
Cards are flat with a hairline border. The Up next card and the tab bar are the only things that float, using a soft shadow and, for the tab bar, a frosted background.

## Shapes
Cards have a 16px radius, the Up next card 20px, buttons 14px and status pills 999px. Avatars are round, with the person's initials on a soft area colour.

## Components
- **Day band:** date, greeting, summary sentence and progress in words and a bar.
- **Up next card:** status pill, avatar and name, the Today's focus box, a full-width Start visit button, then Record a call and Not today as two equal halves.
- **Later today list:** each row has an avatar, the name (which wraps), the time and what the visit is for, a status pill and a chevron.
- **Finish off:** a checklist of notes to sign or write, each with a status word and one button.
- **Tab bar:** Today, People, Start, Chats and Me. Start is a raised round button.

## Motion
Press feedback only, scaling to 0.97 over about 120ms. Sheets slide in over 250ms on a drawer curve. Nothing moves when the user has asked for reduced motion.

## Accessibility
Text passes WCAG 2.2 AA in white and dark. Every touch target is at least 48px. Names wrap and are never cut off. Help lives in the top bar or the Me tab, never as a floating button.

## Do's and Don'ts
- Do keep one green action per screen.
- Do say every status in words.
- Don't add a left rail on laptop.
- Don't use the deep green band for anything except the top of a day or the next-visit bar.
