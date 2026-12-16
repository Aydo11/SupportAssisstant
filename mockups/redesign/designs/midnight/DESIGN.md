---
version: idea
name: Pathway Midnight
description: A calm, focused Pathway with a white day mode and a navy night mode. Deep navy surfaces, one violet action colour and a teal "it's recorded" accent, with a soft glow on whatever you are working on right now. Built from the user's dark live-session sketch and the "Your day" concept.
colors:
  canvas: "#0d1022"
  side: "#10142b"
  card: "#151a34"
  raised: "#1b2141"
  soft: "#1c2142"
  hover: "#242a4d"
  line: "#272d50"
  line-strong: "#3d4576"
  ink: "#e4e6f4"
  ink-strong: "#ffffff"
  muted: "#a6abc9"
  action: "#6a4cf5"
  action-hover: "#5a3de0"
  focus: "#8b6cff"
  accent-soft: "#28235a"
  accent-text: "#bcacff"
  recorded: "#2dd4bf"
  band: "#1d1650"
  danger-ink: "#ffa3b3"
  danger-soft: "#3a1d2b"
  warning-ink: "#f6c86a"
  warning-soft: "#3a301a"
  ok-ink: "#5eead4"
  ok-soft: "#11343a"
typography:
  family: Manrope
  display: { fontFamily: Manrope, fontSize: 46px, fontWeight: 800, lineHeight: 1.05, letterSpacing: -0.02em }
  title: { fontFamily: Manrope, fontSize: 34px, fontWeight: 800, lineHeight: 1.1 }
  heading: { fontFamily: Manrope, fontSize: 22px, fontWeight: 800, lineHeight: 1.2 }
  body: { fontFamily: Manrope, fontSize: 16px, fontWeight: 400, lineHeight: 1.55 }
  label: { fontFamily: Manrope, fontSize: 14px, fontWeight: 600 }
rounded: { sm: 10px, md: 14px, lg: 16px, button: 12px, pill: 999px }
spacing: { base: 4px, scale: [4, 8, 12, 16, 24, 32, 48, 64] }
---

## Overview

Midnight is for long visits and late shifts. The screen is dark navy, so it is easy on the eyes and tablet screens don't light up a tenant's room. There is one action colour, violet, and one "this is saved or recorded" colour, teal. Whatever you are doing right now (the current step, the playing clip, the open tab) gets a soft violet glow, so your eye always knows where it is.

It keeps the "Your day" structure: a person-first profile, one job per screen during a visit, a timeline for everything that happened, and the next visit always one tap away.

**Built from:** the user's dark live-session sketch (step bar, waveform, session timeline with clips). Ideas from the design files are borrowed as patterns only, never their colours or brand.

## Colors

### Action and accent
- **Action `#6a4cf5`:** primary buttons only, such as Continue, Start a visit and Get ready. White text on it is 5.3:1.
- **Focus `#8b6cff`:** the focus ring and the glow on the current item. Never used for text on dark.
- **Accent text `#bcacff`:** links and selected labels on dark surfaces.
- **Recorded `#2dd4bf`:** waveforms, "saved" dots and the timeline node for agreed steps. It is never the only signal: there is always a word as well.

### Surface
Canvas `#0d1022`, then card `#151a34`, then raised `#1b2141`. The top bar is a touch darker (`#0b0e1e`) so content floats above it. Borders are hairlines `#272d50`. Cards get a 1px inner highlight on the top edge, not a drop shadow.

### Text
Ink `#e4e6f4` for reading, white for headings, muted `#a6abc9` for secondary lines. All of these are at least 4.5:1 on every surface.

### Semantic
Status colours are pale inks on deep tinted backgrounds: danger `#ffa3b3` on `#3a1d2b`, warning `#f6c86a` on `#3a301a`, ok `#5eead4` on `#11343a`. Every status pill shows a dot **and** a word ("High · no plan yet").

### White mode (day) and dark mode (night)
Midnight has both. **White** is for daytime and shared tablets: paper `#f7f7fb`, white cards with a faint violet-grey shadow, ink `#1b1d2e`, muted `#555a73`, action `#5b3ee6` (white on it 6.4:1), links `#4f33d6`, teal `#14b8a6` for waveforms. **Dark** is the navy described above. Both keep the same violet glow on the current item, the same navy "Your day" band and the same layout. The worker picks it in Settings, or it follows the device.

## Typography
Manrope everywhere, so the whole app has one voice. Headings are 800 weight and tight (−0.02em). Body text is 16px at 1.55 line height. Nothing in the interface is smaller than 13px, and nothing is in capitals except names.

## Layout
- **Phone:** 5 tabs (Today, People, Start, Chats, Me) with Start raised in the middle. The next visit sits in a bar above the tabs.
- **Tablet, during a visit:** focus mode. No app menu, just the person, the step bar, one question on the left and the session panel on the right (clips, materials, notes).
- **Laptop:** one top bar (Today, People, Calendar, Chats, then search with Ctrl K, then Ask). There is no left rail. A page has at most one side column.

## Elevation and depth
Depth comes from lightness, not shadow: canvas, then card, then raised. Glow (`0 0 22px -6px` violet) marks only the current item and is never decoration. Sheets and dialogs use a deep shadow and a dark scrim.

## Shapes
Cards 16px, controls 12px, pills fully round. Avatars are circles.

## Components
- **Buttons:** 48px tall. Primary is violet with a soft violet under-glow. Ghost buttons have a hairline border. Danger buttons are an outline in the danger ink, never filled red, so they don't shout over the safeguarding question.
- **Step bar:** a circle with a tick for done, a ring with a dot for the current step (outlined and glowing), an empty ring for next. Lines join the steps. Every step has its name.
- **Session clip:** title, length chip, play button, waveform in teal, and a one-line quote. Selected clips glow.
- **Answer row:** a tinted ok row with a tick, the answer in words and a "Change" link.
- **Status pills:** dot and word, 26px tall. Pills are never buttons.
- **Chips:** 36px filter chips. The selected one is filled white with dark text.

## Signature components
- **Waveform header:** a dotted, flowing line (violet into teal) at the top of the session panel and on the profile cover. It is purely decorative and hidden from screen readers.
- **Glow focus:** the current step, clip or tab glows. It is the only use of glow.

## Motion
Press feedback scales to 0.97 in 100ms. Panels slide in 250ms with the drawer curve. The waveform does not move. Reduced motion turns all movement into short fades.

## Accessibility
- WCAG 2.2 AA in light and dark (checked).
- 48px touch targets.
- Focus ring 3px `#8b6cff`.
- Words as well as colour everywhere.
- Decorative waves are `aria-hidden`.

## Do's and Don'ts
- **Do** keep violet for actions and teal for "recorded". **Don't** add a third bright colour.
- **Do** glow only the current thing. **Don't** glow cards for decoration.
- **Don't** use pure black (`#000`): it smears on cheap phone screens.
- **Don't** put white text on the focus violet `#8b6cff`. It is 3.7:1, so use the action colour instead.
