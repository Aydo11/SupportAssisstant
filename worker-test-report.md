# Worker test on a phone: report

Tested 10 Dec 2026 as **Jo Bloggs, Support worker**, at phone size (375×812), then iPad size (768×1024).
Demo mode (mock AI), fictional residents only (Alex, Sam, Robin; this demo has no Jamie).

## Rough timings (what a real worker would spend)

| Task | Time | Notes |
|---|---|---|
| Alex: full session (Get ready, Questions, Write it up, Check and sign) | 12–15 min | Most of it is the 50-word "What you did" box and the six write-up parts. |
| Robin: welfare call | about 1 min | Three answers, one tap to sign. The best flow in the app. |
| Sam: pick up a session Tom started | 8–10 min | Same as a full write-up, but with no hint that Tom had started it. |
| Handout on Get ready | under 1 min | Works; the page is long, so it's far down. |
| Add proof from the Actions tab | under 1 min | Works. |
| Mark an action done | 1 tap | Works. No undo, but it stays on record. |

## Friction points, worst first

1. **Broken: the ‹ back arrow on "Write it up" did nothing.** Pressing it (or the phone's Back) changed the address but stayed on Write it up. You couldn't get back to Questions. **Fixed.**
2. **Broken: "Next steps" never ticked itself off.** Even with a step, a date and who filled in, it still said "Optional: tap Suggest", so the progress line never reached 6 of 6. **Fixed.**
3. **Broken: taking a proof photo didn't tick off "Proof".** The photo saved ("✓ saved to Proofs"), but the part still said "Talk only" until you typed something somewhere else. **Fixed.**
4. **On Check and sign, the button said "Accept or remove the suggestions first" with no way to find them.** The page is about 6,400px tall on a phone (around 8 screens), and the suggestions sat 4 screens down. **Fixed:** a "Show the suggestions" button now jumps straight to them.
5. **Wrong: the Actions tab said "Mental health: no session yet" after a session that worked on Mental health.** It only counted the first risk you ticked. The alert on the resident's page counted all of them, so the two places disagreed. **Fixed (with a test).**
6. **Picking up someone else's session gave no warning.** Jo opened Sam's session and the answer boxes were empty: nothing said that Tom had started it, or that Tom's typing stays on Tom's phone. **Fixed:** a "Picking up" card now says who started it and when.
7. **Buttons were too small to tap.** "Elaborate", "Use this", "Keep mine" and "Suggest next steps" were 32px tall on phones, because a later stylesheet undid the phone size. **Fixed:** they're now 44px on phones and touch screens.
8. **"Elaborate all" redid answers you'd already accepted,** so you had to tap "Use this" again for each one. **Fixed:** it now skips answers you've already elaborated and kept.
9. **Today said "All done for today ✓" right above "Due today 1".** That banner is about notes, not visits. **Fixed:** it now says "No notes waiting ✓".
10. **The name on proof uploads was filled in with the key worker, not you.** If Jo added proof on Sam's file it said "Tom Hart". Signing had the same fallback on a new device. **Fixed:** both now use the signed-in worker.

## Left as they are (why)

- **The pages are long on a phone:** Get ready is about 4 screens and Check and sign about 8. It needs a design decision about what to fold away, which is bigger than a small fix.
- **"Write my note" shows one missing thing at a time.** Each part's header already says "To do", so it's workable.
- **Get ready asks "Did it happen?" about last week's step before the visit.** It works, but it might fit better on Questions. That's a flow change for the team to decide.
- **"Anything that got in the way" is optional on Write it up, but shows as a gap on the Check page.** It's minor, and it doesn't block signing.
- **The welfare call's "Next session" step comes back as a question next time** ("Did 'Next session' happen?"). This looks like a joined-sessions design choice; I didn't change it.
- **Mock-only oddities:** Sam's questions mention Alex, and Elaborate only adds capitals. The mock AI always returns Alex's prep. It isn't a real-model issue.
- **Small things:** handout lines show both "•" and "1."; "Make handout" stays next to "Make again"; an agreed step whose text includes "Thu 10 Dec" is still labelled "no date"; question boxes are named by their placeholder for screen readers, not by the question.
- **The journey map labels "Today" on the move-in stop.** That's the map's area, not this test's.
