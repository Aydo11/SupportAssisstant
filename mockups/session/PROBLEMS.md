# Session screen (#/live): what is wrong today

From the screenshot (`today-before.webp`) and the code (public/liveview.js, livegame.js, stages.js, voicebar.js).

## Layout

1. **Five bars stacked at the top before any work**: header (name, focus, room, Saved, min in, Worried?, ...), the
   "Session and write-up" pill, the 4-stage bar, the voice bar, then (inside the page) All tasks + progress line +
   dots + the layout picker + the stage block (What to do now, Why it matters, Say something like, prompts, tip,
   checklist). On a phone the task starts below the fold.
2. **Two clocks that disagree in shape**: "8 min in" in the header and "1h 22 left" in a pill. Neither says
   whether you are on time for this stage.
3. **Three separate button groups** for one task: the outcome row (Done / Not today / They said no, or six
   step results), Back / Next, and a separate Finish session button, plus the tools bar underneath. Five to
   nine buttons compete; it is not clear which one moves you on.
4. **The card floats in empty space** on laptop: a 480px card in the middle of a 2000px screen, buttons
   floating far below it, nothing in the side space.
5. **The voice bar is always showing**, far from the box it types into. Its Tenant's answer / Worker's account
   toggle repeats what the box already knows. The **Dictate button is bent**: icon and word wrap onto two lines
   at different heights.
6. **Seven tools in the bottom bar** (Guide, About Alex, Their words, Photo, Note, All tasks, Assistant) plus
   Ask for help and Materials hidden again under "...". Two ways into the assistant.
7. **Four layouts** (Classic, Route, Cards, Climb), each with its own scene, dock and animations. Workers and
   managers see different screens; help guides and training can't match; 4x the testing.
8. The assistant opens over the page, so you can't see the task and the help together.

## Process

1. **Unclear what to do now.** "What to do now" is in the stage block, the task title is in the card, the
   "Next" preview is under the buttons. The one next action is not obvious.
2. **Done is not the same as moving on.** Done marks and moves after a pause; Next moves without marking;
   tapping Done again undoes. Easy to skip a task by accident or undo by mistake.
3. **Three outcomes on every card** even though "Not today" and "They said no" are the rare paths. A reason
   box then appears under the card, away from the button you pressed.
4. **Stage guidance only on the first task of a stage**, as a long block above the card; on later tasks it is gone.
5. **Finish is hidden until the last task**, then a pop-up lists what is left. Nothing earlier says "you are
   running late for the write-up".
6. **Time is not tied to the plan.** The 90 minutes (about 55 for the visit + time to write up and sign) is
   shown as a countdown, not as "where you should be by now".
7. **Captures are separate from the task.** Their words, Photo and Note open sheets that don't know which
   question they belong to, so the worker has to remember to link them in the write-up.

## What must stay

Every safeguarding question, Worried? on every screen, 999 and on-call, the reason rules (today's focus and the
safeguarding check can't be Not today without a reason), tenant's exact words kept apart from the worker's view,
voice (dictate and commands), photo proof, notes, material and Watch and try, the guide, About them, the assistant,
offline drafts and the timer.
