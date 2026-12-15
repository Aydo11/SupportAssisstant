# New support worker test: one visit on a phone

**Who I played:** a support worker in their second week. Little training, not confident with forms or computers, using a phone (375×812). I only did what the screens told me.
**Build:** `main` at 09ad172, demo AI (`--demo`, replies marked "[Mock]"), port 3182, signed in as `jo.bloggs`.
**Date of test:** Sun 13 Dec 2026, 23:39 to 23:55 on the clock.
**Screenshots:** `C:\Users\woody\AppData\Local\Temp\claude\s\212716667816\scratchpad\shots\` (file names are given below as `shots\NN-name.jpg`). This is a temporary folder, so copy anything you want to keep.

Ratings:
- **Blocker**: I couldn't carry on by tapping.
- **Confusing**: I got there slowly, or nearly did it wrong.
- **Small**: wording or polish.

Some areas are being changed by other sessions right now: the write-up parts list, word minimums and Elaborate, the AI model per job, and the session (3-question cap, one line for the focus step, small/stretch steps). Findings in those areas are marked *(may already be in progress)*.

---

## The big one first: on a phone, the "AI" button swallows taps

On phones, every answer box with a small **AI** pill beside it has an invisible tap area. That area covers the box itself, and sometimes the buttons below it too. When you tap the box to type, the tap goes to the AI button. The keyboard never opens.

This hit me on:
- every "Robin's answer" box in Check in (`shots\11-typed-text-lost.jpg`)
- the "What will happen?" next-step box
- the **safeguarding concern** box, and the **Send to my manager** button under it
- the main "Tell me about the visit" box
- the **Done / Not today / They said no** buttons, when the floating AI pill sat over them (`shots\10-ai-pill-over-done.jpg`). Tapping "Not today" did nothing.

The only way through was the keyboard Tab key, which a phone user doesn't have. **A real worker on a phone couldn't type answers or send a safeguarding concern.**

Cause, for whoever fixes it: `public/ai.css:248` sets `.ai-box-btn{position:static}` on phones. The bigger tap area, `.ai-box-btn::before{position:absolute;inset:-8px -6px}` at `ai.css:216`, then grows to fill the nearest positioned parent: the whole answer row, card or dialog. I measured it at 345×755 px over the safeguarding dialog. Adding `position:relative` to that phone rule should fix it. **Blocker.**

---

## Step by step

### 1. Sign in and the tour
- **Trying to:** sign in. **Expected:** a login screen. **Happened:** worked first time. The 3-step welcome tour is short and friendly (`shots\01-signin.jpg`, `shots\02-tour.jpg`). Stuck: 0 min.
- Worked well: "Forgot your password? Ask your manager" is plain and honest.

### 2. Finding who to see today
- **Trying to:** find who to visit. **Expected:** a list of people with a "start visit" button. **Happened:** "Who to see today" lists 4 people, all red **Overdue** (`shots\03-today.jpg`). Stuck: about 1 min.
- **Confusing:** each card has two different buttons. Robin has **Get ready**, but the other three have **Build plan**. I tapped Build plan on Alex (top of the list) and got "Build plan 1 … 4 / 8 / 12 weeks … Build roadmap" (`shots\04-build-plan.jpg`). I didn't know what a roadmap was or which number to pick, so I went back. A new worker can't tell why some residents can be visited and others can't.
- **Confusing:** **Record contact** sits next to it. Is that how I start a visit? (It isn't. It's a 16-item menu, see step 9.)
- **Small:** "FOCUS Thu 10 Dec, check the budget lasted the week." The focus date is already in the past.
- Worked well: overdue people are sorted first, and you can see the room and when they were last seen.

### 3. Get ready (stage 1)
- **Trying to:** prepare for Robin. **Expected:** who Robin is and what to do. **Happened:** mostly useful. "How to work with Robin" (afternoons, likes walking meetings), "What Robin wants" ("one step at a time"), today's steps and the questions to ask, plus a time guide ("about an hour: Check in about 10 min…") (`shots\05-get-ready.jpg`). Stuck: about 2 min of reading.
- **Confusing:** the stage bar already shows **"Get ready ✓ 3 of 3 done"** before I've done anything. Did I miss something?
- **Confusing:** the stage bar is only numbers (2 3 4 5 …). Nothing tells me what stages 2 to 8 are until I'm in them.
- **Jargon:** "Support plan (SD-11)", "Preferences" tags after every line, "(not checked yet)", "paper sheet 6", "Material ready: Letter template". Why a letter for "Keep the tenancy"?
- **Confusing:** "From Start session you have 1 h 30 for the session and the write-up, signed." This sounds like a deadline with a penalty. What happens at 1 h 31?
- **Small:** the floating **Ask AI** pill covers the "How to work with Robin" text.
- Worked well: **Show me how** is a clear animated walkthrough (`shots\06-show-me-how.jpg`).

### 4. Session: Check in (stage 2)
- **Trying to:** ask the first question and write Robin's answer. **Expected:** a box under the question. **Happened:** the screen opens on the stage bar, four capture buttons (Their words / Photo proof / Note / Worried?), then the stage card. The question and answer box are off-screen below (`shots\07-checkin-top.jpg`, `shots\08-answer-box.jpg`). Stuck: about 3 min.
- **Blocker:** tapping the answer box didn't open the keyboard (the AI-button problem above).
- **Confusing:** I tapped **Done** with an empty box. The warning "Write or say Robin's answer first" came with a **green tick** icon, so it looked like it had worked (`shots\09-empty-answer-green-tick.jpg`).
- **Confusing:** two counters disagree. The stage says "1 of 3 done" while the card says "Check in · 2 of 4". After answering two questions the stage still said 1 of 3.
- **Confusing:** the answer box is narrow (about 4 words per line), squeezed between the AI and microphone buttons.
- **Small:** "Today is about Keep the tenancy. What would make it useful for you?" and "What is happening with Keep the tenancy right now?" The goal title is pasted in as if it were a thing. It reads oddly out loud.
- **"Not today"** on question 3: it only worked after scrolling, because the AI pill sat over it. After that it moved on with "OK, not today" (`shots\12-not-today.jpg`). There's no prompt to say why, which is fine for a question.
- **Confusing:** item 4 ("[Mock] Ask what they want") says "Write their answer word for word, in quotes", but there's **no box to write in**. Just three tick boxes. I ticked "Write their answer word for word" without writing anything, and the app said "All done together. Nice." (`shots\13-write-answer-no-box.jpg`).
- **Confusing:** after the last item it moved on to Today's focus with "Asked what's gone well" still not done. There was no warning.
- **Content:** "What needs to happen before you can move on?" is a worrying question for someone whose goal is to *keep* their tenancy. *(Demo content; the 3-question cap and step wording may already be in progress.)*

### 5. Session: Today's focus (stage 3)
- **Trying to:** do the focus step. **Happened:** a scripted step, "Look at who can help: Citizens Advice", with a service card. Robin's real need (the arrears letter he'd just told me about) wasn't used. I tapped Done. Stuck: under 1 min.
- **Confusing:** the stage needs "The focus step has an outcome", but nothing asked me for an outcome. Done just moved on.
- **Jargon:** "Check before use", "How to refer: Self-referral".
- **Small:** the quote shows doubled quote marks: “Say: "Citizens Advice can help…"”.

### 6. Session: Agree what's next (stage 4)
- First it showed *another* focus step ("Do one thing together… start the application. Write down any reference number") inside this stage. There was nowhere to write the reference number.
- **Trying to:** add the next step. **Expected:** fill it in, tap Done. **Happened:** I typed "ring the council about the letter", picked Both / In a week / Agreed together, then tapped the big green **Done**. The app said **"Nice, that's done: Agree what's next"** but **the next step was not saved**, because I hadn't tapped the smaller **Add this step** button (`shots\14-next-step-add-this-step.jpg`). I only found out on the write-up page, where it asked for a next step again. **Confusing (nearly lost data).**

### 7. Session: How it felt and safeguarding (stage 5)
- **Trying to:** report a worry (a bruise, and Robin seemed scared of his mate). **Expected:** a clear button. **Happened:** **"Yes, I'm worried: raise a concern"** is clear, and the dialog is excellent: "If someone is in danger now, call 999", plus what happens next (`shots\15-safeguarding-dialog.jpg`). Stuck: about 3 min, all because of the Blocker below.
- **Blocker:** couldn't type in the concern box, and **Send to my manager** didn't respond to taps. Both were the AI-button problem.
- **Confusing:** after "Concern sent to your manager", the big buttons still say **No worries / Not today** (`shots\16-after-concern-no-worries-button.jpg`). A nervous worker could tap "No worries" right after reporting a worry. I tapped Next instead, which worked.
- **Wrong record:** the end-of-session summary listed **"Safeguarding check needed: No worries"** directly above "SAFEGUARDING: bruise on his arm… sent to your manager" (`shots\17-session-done.jpg`). The summary contradicts itself.
- **Confusing:** "The safeguarding procedure" is mentioned, but there's no link to it. A second-week worker won't know what it is.
- **Small:** "It cannot be deleted" may make an unsure worker hesitate to send.
- The faces (1 to 5) and "How did Robin seem?" chips are quick and clear. Picking them made the page jump back to the top.

### 8. Session done
- "Session done. Well done." Then three choices: Write it up now / Back to the session / Write it up later. Clear.
- **Confusing:** it says "Well done" even though stages 2, 3 and 4 still had things left to do, and no next step was saved. There was no "you missed these" list.
- **Small:** "Not a note yet… After 48 hours only a LATE ENTRY is allowed." The capitals feel like a telling-off, and "late entry" isn't explained.

### 9. Write-up: Tell me and fill the gaps (stage 6)
- **Trying to:** say what happened in a few lines. **Expected:** the app fills in the rest. **Happened:** this page is about 6,700 px tall on a phone. It asks **9 more things**, including things I'd already answered in the session (risk, goal, next step). Stuck: about 10 min.
- **Blocker:** couldn't tap into the "Tell me about the visit" box (the AI-button problem). The box is also narrow for the main writing box.
- **Confusing:** after **Fill in the boxes** the app said **"This sounds like no access. Use the short form instead?"** It guessed wrong, because I wrote that the council had "no answer" (`shots\19-sounds-like-no-access.jpg`). "Use the short form" is the green, first button. A worker could easily log a real visit as a missed one.
- **Confusing:** Fill in the boxes did nothing the first time; I had to tap it again after answering the prompt.
- **Wrong record:** **"What we did"** was already filled with the scripted steps I'd tapped Done on: "Asked what they want to change about housing and move-on. Looked at Citizens Advice together. Did one step together on housing and move-on." None of that happened (`shots\21-what-you-did-prefilled.jpg`). It went straight into the signed note.
- **Confusing:** "Add 27 more words of your own to What you did." The count only updates when you leave the box, and the box is already full of the scripted text. Later it said "Add 9 more words", and once done it showed the odd "Add 0 more words" crossed out. *(Word minimums may already be in progress.)*
- **Jargon:** "SUPPORT TYPE (AS IN RMS)", "MODE (AS IN RMS)", "Compliance", "TIME ON EACH PART: Activity 1/2/3", "What is SD-9?" / "What is SD-11?" (the **?** help is a good idea), "Presented as" (in the note).
- **Confusing:** "How it went ✓" shows a **green tick while it says "Not filled in yet"** (`shots\28-how-it-went-tick-empty.jpg`). That's where the "What came out of it" box is hidden, so I didn't open it. Later the sign page blocked me for the missing outcome, and I had to come back to find it.
- **Confusing:** the first time I tapped **Write the full note**, it jumped to the next-step card without saying why. It wanted me to tap **Looks right** on three "From what you said, check it" boxes first.
- **Small:** the suggested next step "+ Carry on together at the next session: - Asked what they want to change about housing and move-on" is nonsense.
- **Small:** "The minutes … add up to 45, but the session was 3 minutes" (this only happened because the test was quick) stayed on screen after I'd fixed the length.
- Worked well: the quick chips (Resident's room, Clean and tidy, Money and rent, No proof today), the list that ticks itself off, and Robin's words getting quote marks added automatically ("i just want to stay here" became “i just want to stay here”).

### 10. Check the note (stage 7)
- **Trying to:** read the note and fix it. **Happened:** a 350-word note, plus a list "What needs fixing 8 … 12/20 … 2 to do before you can sign" (`shots\23-check-note-top.jpg`). Stuck: about 8 min.
- **Jargon:** "ELABORATED 350 words aim 300 to 350 (200 needed to sign)", "Note check: AMBER", "12/20", "risk score 4", "Mental health is scored 5/10", "SD-9", "talk only". *(The Elaborate word targets may already be in progress.)*
- **Wrong record:** the note claims **"The worker followed the safeguarding procedure."** I only sent the concern to my manager. It also says we "looked at Citizens Advice together", and keeps the typos ("arears", "togther", "explaned", "him self") with no offer to fix the spelling in *my* words.
- **Blocker (demo AI, maybe live too):** the two safeguarding "must-fix" items ("scared": tell your manager / is the resident safe tonight) **would not clear**:
  - **Fix all I can with AI → Accept** ticked them, then they came straight back (`shots\24-ai-fix-scared.jpg`).
  - **Add the missing details yourself → Add and rewrite the note** showed a raw error, **"Cannot read properties of null (reading 'dataset')"**.
  - **Not needed** showed **"That flag is not on file."** (`shots\25-flag-not-on-file-error.jpg`).
  - The page says "Must-fix items stop it being signed", but in the end the sign page let me sign anyway (see 11). So the worker is told two opposite things.
- **Confusing:** the "What changed for Robin because of this?" box and its **Add it** button didn't save my outcome, twice. It only worked once I found the hidden box in "How it went" (step 9). The flag also quotes "Nothing yet", which I never typed.
- **Confusing:** the app already knows I raised a concern with my manager in the app, but it still asks me to "tell your manager today and record who you told".
- **Confusing:** "Check the note ✓ 2 of 2 done" in the stage bar sits next to "2 to do before you can sign".

### 11. Read back and sign (stage 8)
- **Trying to:** read it to Robin and sign. **Happened:** "SUMMARY FOR THE CRM" and then a short read-back card (`shots\26-sign-crm-summary.jpg`). The finger signature box works; "That's right / Change this…"; one tick; **Approve and sign**. Stuck: about 2 min (after the outcome detour).
- **Confusing:** the read-back card to Robin says "WHAT WE DID: Picked from the plan and risks (Their goal); Jo Bloggs kept it." That means nothing to a resident. "WHAT YOU DID" means Robin, but sits next to "Who: you and Jo Bloggs".
- **Jargon:** "CRM" here, then "RMS" on the next screen. Are they the same thing?
- **Small:** there's an **AI** button next to the signature's Clear button. AI on a signature is odd and a little alarming.
- **Small:** ticking the checkbox jumped the page back to the top.
- It signed even though the check page still listed 2 safeguarding must-fix items. The signed note includes "[Mock] [Mock] scared".

### 12. After signing: where did my note go?
- "Note saved. Plan updated: week 11 done (talk only)", then "Copy for RMS" with **10 separate Copy buttons** (Support Date, Support Type, Mode … Assign To, Full Details) (`shots\30-note-saved-rms.jpg`). **Confusing:** do I have to do this now? Where is RMS? There's "What is RMS?" help, but nothing says whether it's my job.
- **"Talk only"**, even though I'd written an outcome.
- Back on Today: **"Safeguarding: 3 concerns to act on"**. I raised one; the two leftover note flags turned into "concerns" (`shots\31-today-3-concerns.jpg`). **Confusing and alarming.** Tapping **Open →** just opens Robin's Sessions page. Nothing says what *I* should do.
- Robin dropped off "Who to see today", and there's no "seen today" list. **Residents** opens on a hidden "Folder: Overdue" filter. Searching "robin" there gives **"No residents match"** (`shots\32-residents-overdue-filter.jpg`). I thought Robin had been deleted. **Confusing**, stuck about 2 min.
- The top 🔍 search found Robin. Its notes list is **oldest first**, so today's note is at the bottom.
- On Robin's **Sessions** tab, today's note is there ("Signed 10 min after the start (on time)"), but below a wall of alerts, including "Likely copied or recycled outcome… marked achieved 6 times" (`shots\33-robin-sessions-alerts.jpg`). That's scary to a new worker who didn't write those notes.

### 13. Coming back to a half-finished session
- I left the write-up, went to Today, and saw **"Robin Placeholder: Draft in progress … Continue"** under "Still to write up". It took me straight back to where I was. **Worked well.**
- **Small:** while the draft was open, Robin still showed "Overdue · last seen 11 days ago", with a new **"Carry on with session"** button.

### 14. A missed visit ("they weren't in")
- **Trying to:** log that Alex wasn't in. **Expected:** a "Not in" button on Today or Get ready. **Happened:** there isn't one. I tapped **Record contact** and got 16 types (Support, Appointment, Finance, Housing Benefit, Safeguarding, Welfare Check, Room Check, Correspondence, Resident Charge, General, Incident, Warning, Complaint, Eviction, Relocate…) with "Counts as support for the audit and BCC" (`shots\34-record-contact-16-types.jpg`). "The visit did not happen? Record a missed visit" is the very last line. That link opens Alex's Sessions tab, where I had to find **Record missed visit** again. Stuck: about 2 min.
- **Jargon:** "BCC", "RMS", "audit". **Confusing:** "No Access: could not get in" vs "Absent: not there". To a new worker these are the same thing.
- The form itself is short and quick: date, name, mode, "What happened", Save (`shots\35-missed-visit-form.jpg`). It saved and showed "Missed" in the list. **Worked well, once found.**
- **Small:** after saving there's no advice on what to do next (try again, tell your manager after two misses, and so on).

---

## AI for people new to AI

I played the same worker again, but this time as someone who has never used an AI tool. They don't know what it can or can't do, and they don't know it can be wrong. Demo AI only: the wording of real AI replies will differ, but the buttons, labels and messages are the same.

Screenshots `36` to `43` are in the same `shots` folder.

### When do they even notice the AI?
- **Confusing.** The first AI thing on Today is a sparkle icon with no word on it. Tapping it showed nothing I could see. A newcomer wouldn't know it was AI at all.
- **Confusing.** On Get ready and the write-up, a small **"AI"** pill sits on every answer box, plus floating **"Ask AI"** and **"Stuck?"** buttons. They notice them, but only as "another button". On a phone the "AI" pill is also the thing that steals their taps (see "The big one first"), so their first meeting with AI is "the box won't let me type". (`38-getready-ai-pills.jpg`)
- **Small.** "Ask AI" floats over the text they're reading, including the Elaborate result. (`42`, `43`)

### Do they understand what each button will do before tapping?
- **Confusing: "AI" on a box.** It just says "AI". Nothing tells them it will write the answer for them. Screen readers get "Ask AI to write in [the question]", but on screen it's one word.
- **Confusing: the "Tell the AI what to write…" box.** Tapping AI on an empty box swaps the answer box for a new box, with Send and Cancel. The hint ("say we rang the GP and booked for Monday") helps, but someone new doesn't know they're now writing an instruction (a "prompt"), not the answer. (`39-tell-the-ai-box.jpg`)
- **Confusing: "Elaborate".** Most new workers won't know the word. Nothing says what it does until it has done it. It sits right under "0 / 50 of your own words", which reads like "press this to get more words". (`42`)
- **Confusing: "Fill in the boxes".** This one is clear enough, and the text above it is good: "The boxes below fill in as suggestions. Nothing is kept until you check it."
- **Confusing: "Ask AI" (the assistant).** It opens a full-screen "Robin's assistant". The chips ("What do I do here? / Tidy this box / What's overdue?") are helpful. But "Pick a box / Or click a box on the page. On a keyboard: Alt+Enter in a box" means nothing on a phone. (`36-assistant-panel.jpg`)
- **Small: "Fix all I can with AI (3)"** on Check the note. The "Before / After" card with "Check this. Accept only what is true" is clear.

### Do they trust it, or know they must check it?
- **Blocker (wrong record): Elaborate adds things the worker never said.** I typed "saw robin in his room about 40 min, we did his bank stuff and rang the job centre". Elaborate gave back a paragraph that also says "Today's focus was Rent paid on a set day", "This followed on from the step agreed last time: keep going with work and training" and "This links to the Money and rent risk (4/10)". It also says "Picked from the plan: This week on the plan (this week on the plan)". These come from the plan, not from the visit. A newcomer reads it as the AI knowing what happened and taps **Use this**. Now the note says they worked on rent and followed up last time's step, when they did neither. (`43-elaborate-adds-plan.jpg`) This is the demo AI; worth checking with the real one. Another agent is working on Elaborate, so this may already be in hand.
- **Confusing: the assistant quoted an old note as if it were new.** I asked "can you write the note for me, i saw robin and it went ok". It answered with a quote from a November 2025 note ("that went better than I thought"). It did show "Sources and records" and "Check this. AI can be wrong.", but a newcomer could paste that old quote into today's note as Robin's words. (`37-assistant-old-quote.jpg`)
- **Confusing: AI writes the resident's answers before the visit.** On Get ready, the AI pill on a question box happily wrote "He said fine got a interview friday." as Robin's answer, before I'd even seen Robin. That then showed up in the write-up as one of "Robin's words".
- **Confusing: five buttons after the AI writes.** "AI'S VERSION, NOT SAVED YET" then a follow-up question with **Add and rewrite / Skip**, then **Keep / Undo / Try again**. A newcomer taps the first green one. "Not saved yet" is good, but which button is the "check it" step isn't obvious. (`41-ai-version-5-buttons.jpg`)
- **Confusing: "0 / 50 of your own words"** stays at 0 after Fill in the boxes put my own sentence in What we did. To the worker those *are* their words. They don't know why it doesn't count, so they press Elaborate. (`42-own-words-0-of-50.jpg`)
- **Works well:** "From what you said, check it" with **Looks right / Clear** on each filled box. That's exactly the habit a newcomer needs.
- **Works well:** the footer of the assistant: "AI never signs, saves or changes a record". The "Speech may be sent to your browser's maker (Google in Chrome)" line will worry people without telling them what to do.

### Do they know their words must be real facts, and that the AI won't invent?
- **Works well:** when I typed "make it sound good", the AI refused and said: "Tell me what to write in "…", in your words." (`40-ai-refusal.jpg`) "AI rewrites this part using only what you typed" on the Elaborate area is also good.
- **Confusing:** nowhere says *once*, in plain words, what the AI is for. For example: "The AI only tidies what you tell it. It can get things wrong. You are signing it, so read every line." The rules are spread across small grey lines on different screens.
- **Confusing:** after "Try again" on the refusal, the box just resets to Send. No hint about *what* to type instead.
- **Small:** the signed note still had "[Mock] [Mock] scared" in it. That's demo-only, but it shows nothing checks for AI leftovers before signing.

### What do the words mean to them?
- **"AI-assisted"** (on the note and in Sessions: "AI-assisted, written from the worker's answers"): they'd guess "the computer helped". They won't know it means *they* are still responsible for every word. **Confusing.**
- **"Elaborate"**: unknown word for many. Suggest "Write it out in full". **Confusing.**
- **"Prompt"**: not used on screen, good. But the "Tell the AI what to write" box *is* a prompt, and nothing explains the difference from an answer. **Confusing.**
- **"ELABORATED 350 words aim 300 to 350 (200 needed to sign) Note check: AMBER"**: numbers and a colour code with no meaning to a newcomer. **Confusing.**

### What if the AI is busy, broken or offline?
- **Confusing: busy or broken.** I made the server return an error. The box showed the raw message ("The AI service is overloaded") and nothing else: no "try again in a minute", and no "you can type it yourself instead". A newcomer thinks they've broken it, or that they can't finish without the AI.
- **Works well: no signal.** With no connection it said: "Needs signal: your answers are safe, this runs when you're back online." That's the right tone. Use it for the busy case too.
- **Confusing: AI wrote something wrong.** There are **Undo**, **Keep mine** and **Clear** buttons, but nothing says "if it's wrong, tap Keep mine or edit it". The safeguarding "Fix with AI" loop in step 10 is the worst case: Accept looks like it worked, then the problem comes back.

---

## What worked well
- Sign-in, the short tour, and "Show me how" walkthroughs on each stage.
- Get ready's "How to work with Robin" and "What Robin wants" give a real person-centred start.
- "Say something like…" scripts and a time guide for each stage.
- The safeguarding dialog wording: 999 first, then what happens to the report.
- Quick chips on the write-up and the self-ticking "What's still needed" list.
- Robin's words automatically put in quote marks.
- "Draft in progress → Continue" on Today.
- The finger signature and a single "I have read this note" tick.
- The missed-visit form itself.

## How long it took on screen
- On my clock: **about 12 minutes** from sign-in (23:39) to signed (23:51), then 4 more minutes for the missed visit and finding the note. That's with me tapping as fast as possible, working round the blockers with a keyboard, and ignoring the real hour with the resident.
- For a real second-week worker on a phone, I'd expect **about 45 to 60 minutes of screen time after the visit**. That includes about 10 min on Tell me, about 10 to 15 min stuck in Check the note, and the detours for the next step and the outcome. Without the keyboard workaround they **could not finish at all**, because of the AI-button problem.

## Top 10 fixes (most important first)

| # | Fix | Fixed |
|---|---|---|
| 1 | Stop the phone "AI" button's invisible tap area covering answer boxes and buttons, including Send to my manager (`ai.css:248`, add `position:relative`). | Yes. The AI button sits above the box on phones and can't cover it (checked on a 375px phone). |
| 2 | Don't put the scripted steps I tapped "Done" on into "What we did". Only write what the worker actually said happened. | Yes. Only what the worker typed goes in. Bare Done taps add nothing (checked on a phone). |
| 3 | After a concern is raised, stop showing "No worries" as the main button and in the session summary, and don't write "followed the safeguarding procedure" in the note. | Yes. After a concern, No worries goes, the summary says Concern raised, and the note gives the concern as recorded, with who sent it and when (checked on a phone). |
| 4 | Make the safeguarding must-fix items clearable: count the concern already sent in the app, and fix the "dataset" and "flag is not on file" errors. | Yes. One must-fix per concern. Answer who you told and whether they're safe now, or tap "I sent a concern in the app at HH:MM". The dataset and flag errors are fixed. Not tried with the real AI. |
| 5 | **(AI)** Elaborate must only write out what the worker typed. Don't add the plan's focus, last time's step or risk scores as if they happened today. If plan context is useful, show it apart, as "From the plan, not from you". | Yes. The prompt forbids it and the code takes out sentences with new facts. The worker sees words added and lines taken out. Tested. |
| 6 | **(AI)** Explain the AI once, in plain words, the first time a worker meets it: "It only tidies what you tell it. It can be wrong. You sign it, so check every line." Label the buttons by what they do ("AI: write this for me", "Write it out in full" instead of "Elaborate"). Don't let the AI write a resident's answer on Get ready, before the visit. | Yes. A one-time explainer before the first AI use. Buttons say Write it out fully, Fix this, Help me write, Ask for help. No AI button on residents' answer boxes. |
| 7 | **(AI)** When the AI is busy or fails, say so kindly and give a way on: "The AI is busy. Your words are safe. Try again in a minute, or type it yourself." The no-signal message already does this. | Yes. AI busy or broken: a kind message with Try again and Type it yourself. No raw error text. |
| 8 | Big green "Done" on Agree what's next must save the typed next step (or "Add this step" must be the only button). | Yes. The big Done, Next, Back and Finish all save the typed step (checked on a phone). |
| 9 | Ask for the focus step's outcome on the session screen, and never show a green tick on an empty "How it went". | Yes. Focus Done asks "What happened?" on the session screen. An empty How it went shows Needed, not a tick. |
| 10 | Swap jargon for plain words or a one-tap explainer: SD-9/SD-11, RMS/CRM/BCC, AMBER, 12/20, "Presented as", "talk only", "Compliance", "AI-assisted", "Elaborated … Note check: AMBER". Make "Build plan" vs "Get ready" make sense on Today. | Yes. AI-assisted, Note check AMBER, 12/20 (now "Score 12 out of 20"), How they seemed, Record rule, RMS/CRM and the plan button are now plain words or explained. SD-9, BCC and "talk only" use the existing glossary. |

Next five, just outside the top 10:
- Don't offer "Use the short form (no access)" as the first button just because the text says "no answer". Ask "Did you see Robin today?" instead.
- Put a plain "They weren't in" button on Today and Get ready, going straight to the missed-visit form.
- Show one safeguarding concern as one concern on Today, and make "Open →" say what the worker needs to do.
- **(AI)** Count words that came from "Tell me about the visit" as the worker's own words, so "0 / 50 of your own words" doesn't push them to press Elaborate.
- **(AI)** Fixed: Make the assistant say clearly when it quotes an old note ("From a note in November 2025, not today"), and drop the keyboard-only "Alt+Enter" hint on phones.

Other notes:
- The server binds to all network interfaces (`0.0.0.0:3182`), not only 127.0.0.1, because `server.js:2145` calls `listen(port)` with no host. Fixed: it now listens on the address in the HOST setting, if one is set.
- I tested with the demo AI only. Some of the "scared" flag behaviour may differ with the real AI.
