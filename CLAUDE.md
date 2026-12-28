# USMLE Step 1 practice exams

This is a free, public web app for practicing USMLE Step 1 questions. It builds each new exam by itself from a reviewed question bank: either a random exam with the official topic mix, or one weighted toward the user's weak topics. After each exam it shows how the user ranks on every topic.

**Accuracy matters most.** AI writes every question ahead of time, and two independent AI checks on different models review it, and the site says so. Nothing unchecked reaches users.

## Layout

```
docs/                        the app; GitHub Pages serves this folder
  index.html  app.css  app.js
  cells.svg                  the microscope slide on the start and results pages
  select.js                  how an exam is built (also loaded by the tests)
  bank.js                    generated from the checked batches; never edit by hand
bank/batches/batch-NNN.json  the source of truth, about 40 questions per file
bank/retired.json            ids of removed questions, never reused
bank/LICENSE.md              CC BY-NC-SA 4.0 for the questions (the code is MIT: LICENSE)
tools/bank_tool.py           plan / check / build / stats / counts / format (python tools/bank_tool.py -h)
tools/usmle-facts.md         official USMLE facts, systems, disciplines and the question rules
tools/writing-checklist.md   mistakes the checkers have caught
tests/                       unit tests (python -m pytest tests, or python -m unittest discover tests)
  select.test.js             select.js tests: node tests/select.test.js, or tests/select.test.html over http
  fixtures/select-parity.json  counts from bank_tool.py that select.js must match (make_select_fixture.py)
.claude/agents/              usmle-writer, usmle-checker, usmle-skeptic
.claude/launch.json          "site": python -m http.server 8765, for testing in the browser pane
.github/workflows/check.yml  CI: check --all, build --verify, pytest and node tests/select.test.js
.github/ISSUE_TEMPLATE/question-problem.yml  the form the app's report link opens
README.md  CONTRIBUTING.md  LICENSE  .gitattributes (LF line endings everywhere)
plans/                       working files from bank_tool.py plan (not committed)
```

## The question bank

- **Batch files** are the source of truth. The rules and the systems are in `tools/usmle-facts.md`, and the four-line question layout is in `.claude/agents/usmle-writer.md`.
- **Question fields:** `id`, `rev`, `d` (system key), `obj` (main discipline), `order` (`shuffle` or `fixed`), `concept` (the fact it hinges on, unique in the bank), `q`, `o` (5 options), `a` (a one-item list holding the correct position, counting from 0) and `x` (the explanation). `as_of` is optional. `concept` sits on the answer line with `a` and `x`, because it often names the answer.
- **`status`** is `draft` until both checks pass every question in the batch. Then it becomes `checked`, and `checks` records each passing run, with `ids` mapping each question to the `rev` that passed, for example `{"agent": "usmle-skeptic", "model": "sonnet", "round": 1, "ids": {"b001-hdev-01": 2}, "verdict": "PASS", "date": "YYYY-MM-DD"}`. Every question needs a checker pass and a skeptic pass on its current `rev`.
- **ids are never reused.** When a checked question changes, raise its `rev` and run both checks on it again. A removed question's id goes in `bank/retired.json`.

## Making a batch

1. **Plan:** `python tools/bank_tool.py plan` writes `plans/batch-NNN.plan.json`. It contains:
   - `batch` and `file`
   - `counts`: questions per system, filling gaps toward 400 by the system weights, with at least 20 per system
   - `disciplines`: guidance on the mix
   - `existing`: the id, `d` and `concept` of every question already in the bank
2. **Write:** run usmle-writer with the plan file's path.
3. **Mechanical check:** `python tools/bank_tool.py check bank/batches/batch-NNN.json`. Fix every error it lists, and look at every warning. When it passes on a draft, it prints the id groups for step 4.
   - It checks the fields, the four-line layout, the rules in `tools/usmle-facts.md`, how often the correct option is the longest, and the checks records.
   - Across the bank, it checks for repeated ids and concepts and retired ids. It also warns when one question's correct answer appears word for word in another question's stem or explanation.
   - Giveaways in other words still need the AI checkers.
   - After editing a batch by hand, `python tools/bank_tool.py format <file>` puts it back in the four-line layout without changing its content.
4. **Two checks:** run usmle-checker and usmle-skeptic at the same time, on the same ids, with about 6 question ids per agent (7 of each for 40 questions). An Opus checker takes 1 to 1.5 minutes per question, so smaller groups finish sooner for the same tokens.
   - Set each agent's model explicitly: opus for the checker, sonnet for the skeptic. The checks are independent only if the models differ.
   - If a plugin or router would override those models, turn it off for these runs. Tier Router leaves these agents alone: it routes only built-in agent types and keeps a model the Agent call names.
   - The blind step reads only the first 3 lines of each question (id, question, options). The Grep tool hides lines over about 500 characters, so a Grep-based blind step fails on long stems.
   - Keep anything that hints at an answer out of `CLAUDE.md`, including the writer's notes. Every agent gets a copy of `CLAUDE.md` before its blind step, and the copy is the one from when the main session started, so a later edit doesn't remove it. Give each group its notes in a file in `plans/`, to read only after its blind answers.
5. **Disagreements:** if a blind answer differs from the key, or either agent reports an error, rewrite the question and send it to fresh checker and skeptic agents.
   - Never argue an agent into agreement.
   - Drop a question after two failed rounds, and put its id in `retired.json`.
   - Add each new kind of mistake to `tools/writing-checklist.md`.
6. **Gate:** when both checks pass every question, set `status` to `checked` and record the checks.
7. **Build:** `python tools/bank_tool.py build` writes `docs/bank.js` from checked batches only, and updates the `bank.js?v=` version in `docs/index.html`. It refuses if a checked batch has errors. `build --verify` checks that both are up to date.

Before starting a batch, tell the owner roughly how long it will take. Based on batches 2 and 3, a new batch of 40 takes about 2 hours of agent running time and 1.9 to 2.3 million agent tokens: the writer about 0.3 million, the first round of checks about 1.0 to 1.1 million, and re-checks of rewritten questions 0.6 to 0.9 million, plus the main session's own work. Opus checkers use about three quarters of the agent tokens. On the Pro plan that's 25 to 30% of the weekly limit, spread over 2 to 3 five-hour windows, so a batch takes a day or more of wall time.

## The app (`docs/`)

It's adapted from a single-file exam page that has start, question, results and review views, a timer, study and timed modes, flagging and keyboard shortcuts.

- **The look** (2026-12-06): a microscope slide of thyroid follicles.
  - Light mode uses the colors of an H&E stain and dark mode those of fluorescence microscopy. `cells.svg` follows the device's light or dark setting by itself. The other colors are variables at the top of `app.css`.
  - Opening animations play once per page, through the `enter` class that `render()` sets.
  - The Content-Security-Policy blocks `style="..."` in the HTML, so bar widths are set from `data-w` in `render()`.
  - When `app.css` or `app.js` changes, raise its `?v=` in `index.html`, so nobody gets new code with an old stylesheet.
- **Loading and privacy:**
  - The bank loads from `bank.js`, cache-busted with `?v=<hash>`, so it works on GitHub Pages and when opened from disk.
  - There are no third-party requests and no tracking, and a Content-Security-Policy in `index.html` enforces that.
  - The fonts are each device's own for now. Bundling the template's fonts (IBM Plex Sans and Mono, Barlow Semi Condensed, all SIL OFL) is optional and needs the owner's OK to download them.
- **Start screen:** 20 or 40 questions (30 or 60 minutes), timed or study mode, and **Random** or **Focus on my weak topics**.
- **Building an exam** (`select.js`):
  - `weighted_shares` and `allocate` in `tools/bank_tool.py` are the reference, and `select.js` must give the same counts.
    - The unit tests pin down hand-checked examples, and `python tools/bank_tool.py counts --count 40 --scores "..."` prints the counts for any scores.
    - On ties, the leftover goes to the system that comes first, and a system that rounds to 0 takes one from the first system with the most. Values are rounded down after adding 1e-9.
  - **Random** uses the official system weights. Every system gets at least one question, and remainders go to the largest leftovers.
  - **Weak topics** applies the rule in `weighted_shares`:
    - Each system starts at half its official weight.
    - The other half goes to systems under 70%, in proportion to how far below 70% they are, capped at twice the official weight.
    - Anything left over goes to the other systems by weight.
    - A system's score comes from its last 15 answers plus 3 pretend answers at 70%.
  - **Picking questions:**
    - Within a system it takes unseen questions first, then missed ones, then the least recently seen.
    - A system with too few questions passes its extra places to the systems furthest below their share.
    - When a weak system runs out of unseen questions, it hands its extra places to other weak systems that still have unseen ones, then repeats. It always keeps at least one place.
    - The preview says what had to give.
  - **Options** are shuffled unless `order` is `fixed`, and the order is saved with the exam in progress.
  - The exam screen doesn't show the question's topic, because that can hint at the answer. Study-mode feedback and the review show it.
- **Results:**
  - The overall score, and the change since the last exam of the same type. The history labels each exam random or weak-topic.
  - **The topic ranking:** the 11 systems from weakest to strongest. Bars show this exam and all exams (first attempts only), with the number of answers, and systems under 70% are marked weak.
  - The score history.
  - Buttons: **New random exam**, **Exam on my weak topics** (with its per-system counts) and **Review answers**.
- **Report a problem:** each question has a link that opens a prefilled GitHub issue with the id and rev, plus a "Copy report" button.
  - The repository is worked out from the GitHub Pages address (`owner.github.io/repo`), or set with `REPO` at the top of `app.js`. Without one, only "Copy report" shows.
- **Feedback form:** the results page and the footer link to a Google Form (`FEEDBACK_URL` in `app.js`). It's a plain link, so the page itself still makes no third-party requests.
- **Progress:**
  - One localStorage key, with a version number and a `migrate()` step.
  - History stores id, rev, system and whether the answer was right.
  - Changed or retired questions are dropped with a notice.
  - Progress can be exported and imported. Import adds exams the browser doesn't have yet.
  - Progress saved by a newer version is left alone, and the page doesn't save until reloaded. Unreadable progress is kept under a backup key.
  - Two open tabs take up each other's saves, so a tab with an older copy never writes over newer progress.
- **Notes on the page:**
  - not affiliated with or endorsed by USMLE, NBME or FSMB
  - original questions, not real exam items
  - AI-written and AI-checked, so errors are possible
  - for education only, not medical advice
  - the real exam is scored pass/fail
  - no images, and lab ranges are given in the questions

## Status

- **Batches are back on** (the owner's decision, 2026-12-06). On 2026-12-04 the owner had ended the bank at batch 4. Batch 5 was written on 2026-12-06: usmle-writer on Opus took 50 minutes, ending about 11:17 AM ET (198,000 tokens, 51 tool uses). The writer and the new look together took a 5-hour window from 4% to 84% and the weekly limit from 39% to 49%. **Batch 5** was checked and published on 2026-12-13.
- **Batches 6 to 10 are checked** (2026-12-27 and 2026-12-28) and were published on 2026-12-28, with the owner's go-ahead. `docs/bank.js` holds 375 questions from 10 batches. With 375 questions, simulated back-to-back random exams of 40 first repeat questions on the ninth exam (8 of 40), and exams of 20 on the fifteenth. Weak-topic exams repeat sooner in the systems they focus on.
  - **Kept and dropped:** batch 6 has 38 questions, batch 7 has 37, batch 8 has 39, batch 9 has 39 and batch 10 has 36, so 189 of 200. The other 11 failed two rounds, so they were dropped and retired.
  - **Results:** round 1 of batches 9 and 10 found no wrong answer keys, and every blind answer matched its key. Most errors were cues, unsound reasons for wrong options, and hints at other questions' answers. The lessons are in the checklist, in general terms.
  - **Older questions changed:** six published questions got new explanations or wording, so they have a new `rev` and passed both checks again: b001-neuro-01, b001-repro-05, b002-blood-01, b002-hdev-01, b004-neuro-02 and b005-multi-01. Students' saved history for these six is dropped, with a notice.
  - **Speed:** a batch now takes about 25 to 45 minutes of running time and about 30 to 35% of a 5-hour window on the Pro plan, far less than batches 2 to 5. The estimate under "Making a batch" is from the older batches.
  - **Process:** the batch 9 writer kept editing its file after it looked finished, so wait for the writer's report before starting the checks.
  - **Left to reach 400:** 25 questions, spread over ten systems (`stats` lists them). Human Development has reached its target of 20.
  - **Tests** (2026-12-28): `check --all`, `build --verify`, the 61 unit tests and the 11 `select.js` tests pass. In the browser pane, a 20-question study-mode exam accepted the right answer and showed the explanation for every question.
- **Done:** the repo is set up; the facts, the checklist and the agents; the pilot. batch-001 is `checked`, with 38 questions, batch-002 with 38 (2026-11-27), batch-003 with 33 (2026-11-28), batch-004 with 38 (2026-12-04) and batch-005 with 39 (2026-12-13).
- **Done:** `tools/bank_tool.py` and 61 Python unit tests. All pass. They cover the weighting and allocation, including the hand-checked weak-topic example, and the planning, the checks, `build`, `format` and the `select.js` fixture. `docs/bank.js` is built from batches 1 to 5 (186 questions).
- **Done:** the app in `docs/` (2026-11-26).
  - `select.js` passes 11 tests, including 256 cases where it must give the same counts as `bank_tool.py`. Node isn't installed on the owner's machine, so they ran in the browser pane.
  - **Tested in the browser pane** (Chrome, over http):
    - a timed random exam and a weak-topic exam in study mode, with keyboard picking, flags, the overview sheet and submitting with an unanswered question
    - the weak-topic exam matched its preview, system by system, with its repeats as described and missed questions first
    - fixed-order options stayed in order
    - the results, the topic ranking, the score history, the change since the last exam of the same type, the review filters and "Copy report"
    - the timer running out
    - resuming after a reload
    - changed and retired questions dropped with a notice
    - progress from a newer version left alone, and unreadable progress backed up
    - import and export, and two tabs at once
    - a phone-sized screen in light mode
  - **Bugs found and fixed in testing:**
    - A weak system with no unseen questions handed away its only place.
    - A tab with an older copy could overwrite newer progress.
    - The exam screen showed the topic.
  - **Opened straight from disk** (2026-12-05): the browser pane shows local files only as static snapshots, so headless Edge loaded `docs/index.html` from disk instead. The scripts ran under the Content-Security-Policy, and the start screen showed 147 questions. Taking an exam from disk wasn't tried.
- **Done:** the new look (2026-12-06), tested in the browser pane in light and dark, at desktop and phone sizes: the start page, study and timed exams, the question sheet, the results, the weak-topic preview and the review. The 61 Python tests and the 11 `select.js` tests pass, and the start page works opened from disk. The owner gave the go-ahead to publish it the same day.
- **Not doing** (the owner's decision, 2026-12-06): an email sign-up wall. It was planned, and nothing was built.
- **Done:** README, CONTRIBUTING, LICENSE (MIT for code), `bank/LICENSE.md` (CC BY-NC-SA 4.0 for questions), the CI workflow, the issue form and `.gitattributes` (2026-11-26).
  - Every CI step passes locally. The Node step ran in the browser pane instead.
  - On GitHub (2026-12-05), the workflow's first run passed every step, and the issue form loads.
  - The report link was tested with a sample `REPO`. It opens the issue form with the question id, rev and topic filled in.
- **Pilot on batch-001** (2026-11-26, 12:50 to 13:28 ET):
  - **Time:** 38 minutes for 3 rounds of checks and fixes. Opus checkers took 4.5 to 15.5 minutes each (1 to 1.5 minutes per question). Sonnet skeptics took under 1.5 minutes each.
  - **Tokens:** 1.10 million agent tokens over 18 runs: Opus 0.81 million (74%) and Sonnet 0.29 million. Round 1 (40 questions) used 0.60 million, round 2 (24) 0.42 million and round 3 (3) 0.08 million. That's 11,000 to 13,000 per question for Opus and 4,000 to 5,000 for Sonnet. The main session's own tokens aren't counted.
  - **Results:** no wrong answer keys. 15 of the 39 questions were rewritten and are now rev 2. b001-msk-04 was rewritten too, but it failed two rounds, so it was dropped and retired.
  - **Errors found:**
    - Round 1 found errors in 10 questions: Opus in 8 and Sonnet in 3, with only 1 in common. 3 more were changed because the correct option was much the longest or a term was imprecise.
    - Round 2 found errors in 4 questions, all by Opus. Round 3 found none.
    - The kinds: overstated review-book facts (7), cues that give the answer away (3), giveaways of another question's answer (2), missing or false reasons for wrong options (2), timelines (2), an ambiguous sentence (1) and a wrong `order` (1). All are in the checklist now.
  - **Process flaws found and fixed:**
    - The Grep tool hides lines over about 500 characters, so the original blind step couldn't show 2 long stems, and agents read the answers along with them.
    - `concept` sat on the id line and often named the answer.
    - Now the blind step reads only the first 3 lines of each question, and `concept` is on the answer line. The passes from rounds 1 and 2 are recorded with a note that the concept was visible. Round 3 was fully blind.
  - **Projection for batches 2 to 10:** about 8 to 12 million tokens and 7 to 9 hours, over several sittings. That's about double the earlier estimate, mainly because the Opus checkers use 11,000 to 13,000 tokens per question.
- **Next:**
  1. **Owner's go-ahead** on the measured cost before batches 2 to 10: given on 2026-11-26, to start only after the 5-hour usage limit resets (6:00 PM ET that day). Check the usage limits before each batch, and pause and tell the owner if they're running low.
     - **Batch 2 is checked** (2026-11-27), with 38 questions. b002-cardio-01 and b002-resp-04 failed two rounds, so they were dropped and retired. `docs/bank.js` now holds 77 questions, and `check --all`, `build --verify` and the 61 unit tests pass.
       - **Times (ET):**
         - usmle-writer on Opus wrote it 6:03 to 6:53 PM on 2026-11-26 (306,000 tokens, 26 tool uses).
         - Round 1 ran 11:02 to 11:16 PM.
         - Rounds 2 and 3 ran 10:21 to 10:36 AM on 2026-11-27, after waiting for the 5-hour limit to reset.
       - **Tokens:** 1.64 million for the checks over 23 runs.
         - By model: Opus 1.24 million (76%), Sonnet 0.40 million.
         - By round: round 1 (40 questions) 1.03 million, round 2 (19) 0.55 million, round 3 (4, checker only) 0.06 million.
         - Per question: about 20,000 for Opus and 7,000 for Sonnet, up from 11,000 to 13,000 and 4,000 to 5,000 in the pilot.
         - With the writer, the batch used about 1.94 million agent tokens.
         - Opus checkers took 7 to 14 minutes each, and Sonnet skeptics under 70 seconds.
       - **Results:** no wrong answer keys, and every blind answer matched its key. 19 questions were rewritten after round 1. They stay rev 1, because no pass had been recorded on them.
       - **Errors found:**
         - Round 1 found errors in 15 questions, all by Opus. Sonnet found 3 of the same 15.
         - Round 2 found errors in 2, both by Opus, and those 2 were dropped. Round 3 found none.
         - The kinds: cues that give the answer away (5), overstated facts (5), false, mismatched or missing reasons for wrong options (4), imprecise terms (3), a sentence that's false on its own (1), an ambiguous sentence (1) and a missing normal range (1).
         - 4 more questions were changed for points a reviewer wasn't sure of, and resp-03 for wording both suggested.
         - All are in the checklist now.
       - **Process flaws found:**
         - Every agent gets a copy of `CLAUDE.md` before its blind step, and it's the copy from when the main session started. Batch 2's writer's notes were in it, and they named or hinted at the answers of neuro-01, gi-03, multi-01, social-03, resp-01, resp-03 and msk-04.
           - Those passes are recorded with that note.
           - A clean re-check of those 7 needs a fresh session, whose agents get the current `CLAUDE.md`.
           - The rule under "Making a batch" now keeps such notes out of `CLAUDE.md`.
         - A safety filter cut off a reply from both Opus checkers on the same group of questions. Both runs finished on Opus 5.
           - The first wrote its blind answers only after the answer lines, so a fresh checker re-checked that group in round 3, and it passed.
           - Opus 5 is still a different model from the Sonnet skeptic.
     - **Usage measured on the Pro plan:**
       - From 6:02 to 6:53 PM, the writer plus this long main session used 41% of a 5-hour window and 5% of the weekly limit.
       - Resuming a main session of about 760,000 tokens after a break cost about 14% of a window, because each step re-reads the whole conversation.
       - So run batches in fresh sessions. Expect each batch to need more than one 5-hour window and about 20 to 25% of the weekly limit, which puts batches 2 to 10 at 2 to 3 weeks.
       - Round 1 of batch 2 took the 5-hour window from 0% to 81% and the weekly limit from 22% to 33%. So a round of 40 questions uses most of a window, and a batch needs 2 to 3 windows.
       - Rounds 2 and 3 took a fresh window from 5% to 60% and the weekly limit from 34% to 41%.
       - Batch 2 as a whole took the weekly limit from about 16% to 41%. So the 8 batches left need at least 2 weekly limits, about 2 to 3 weeks.
     - **Batch 3 is checked** (2026-11-28), with 33 questions. 7 failed two rounds, so they were dropped and retired: b003-cardio-04, b003-gi-01, b003-msk-04, b003-multi-03, b003-multi-04, b003-repro-03 and b003-resp-02. `docs/bank.js` now holds 110 questions, and `check --all`, `build --verify` and the 61 unit tests pass.
       - **Times (ET):**
         - usmle-writer on Opus 5.5 wrote it 3:20 to 4:20 PM on 2026-11-27 (319,000 tokens, 24 tool uses).
         - Round 1 ran in two parts, with a wait for the 5-hour limit to reset between them: groups 1 and 2 from 4:23 to 4:36 PM, and groups 3 to 7 from 10:08 to 10:22 PM.
         - Round 2 ran 10:12 to 10:27 AM on 2026-11-28, and round 3 about 10:40 to 10:47 AM.
       - **Tokens:** 1.98 million for the checks over 26 runs.
         - By model: Opus 1.46 million (74%), Sonnet 0.52 million.
         - By round: round 1 (40 questions) 1.12 million, round 2 (26) 0.74 million, round 3 (2) 0.12 million.
         - Per question in round 1: about 21,000 for Opus and 7,000 for Sonnet, about the same as batch 2.
         - With the writer, the batch used about 2.30 million agent tokens.
         - Opus checkers took 6 to 15 minutes each, and Sonnet skeptics under 75 seconds.
       - **Results:** no wrong answer keys, and every blind answer matched its key in all 3 rounds. Every run said it answered blind before seeing any answer line, and named its model (Opus 5.5 or Sonnet 5.5).
         - 14 questions passed round 1 unchanged.
         - 26 were rewritten after round 1: 22 for reported errors and 4 for points a reviewer wasn't sure of. They stay rev 1, because no pass had been recorded on them.
         - In round 2, 17 passed, 7 failed for the second time and were dropped, and resp-01 and repro-04 failed for the first time. Those 2 were fixed and passed round 3.
       - **Errors found:**
         - Round 1 found errors in 22 questions: Opus in 20 and Sonnet in 4, with 2 in common. Sonnet alone caught 2.
         - Round 2 found errors in 9 of the 26: Opus in 6 and Sonnet in 3, with none in common. Round 3 found none.
         - The kinds in round 1: cues that give the answer away (10), false, mismatched or missing reasons for wrong options (10), overstated facts (5), imprecise facts (2), numbers and timelines (2), and a key that disagreed with its explanation (1).
         - 4 of round 2's failures came from the rewrites themselves: a reason that relied on facts the stem didn't give, a reworded cue that still pointed to one option, a fix that added one look-alike option without balancing the set, and a cue removed from the stem but left in the explanation. The rest were in text that round 1 had passed. So re-read the whole question after every fix.
         - All are in the checklist now.
       - **Process:**
         - The writer's notes went into one file per review group in `plans/`, read only after the blind answers, and nothing about batch 3 was in `CLAUDE.md`. So all of batch 3's passes are fully blind.
         - A safety filter cut off one reply from a round-2 Opus checker after its blind step. It finished from what it had already read, so its pass stands.
         - The optional blind re-check of the 7 batch-2 questions wasn't run. The owner didn't ask for it.
       - **Usage on the Pro plan:**
         - The writer, with a light main session, took a fresh 5-hour window from 0% to 44% and the weekly limit from 42% to 48%.
         - Round 1 cost about 2 to 2.6% of a window per question: 12 questions took it from 44% to 75%, and 28 took a fresh window from 0% to 58%.
         - Round 2 (26 questions) took a fresh window from 0% to 57%, and round 3 with the wrap-up took it to 68%.
         - Batch 3 took the weekly limit from 42% to 70%, about 28%. It used 3 windows over about 19.5 hours, mostly waiting for resets and the owner's go. This main session reached about 420,000 tokens.
         - With 33 to 38 questions kept per batch, the 290 still to go need about 8 more batches, at about 25 to 30% of the weekly limit each.
     - **Batch 4 is checked** (2026-12-04), with 38 questions. b004-blood-02 and b004-resp-02 failed two rounds, so they were dropped and retired. `docs/bank.js` now holds 147 questions, and `check --all`, `build --verify` and the 61 unit tests pass.
       - **The 9 moved questions** in `plans/system-review.md` got new ids and a new `d` on 2026-11-28, and their old ids were retired. 7 passed both checks in round 1, and b002-repro-06 passed round 2 after a rewrite. b001-multi-05 failed two rounds, so it was dropped and retired: its round-2 error came from its round-1 fix.
       - **b003-repro-05** is now rev 2. A sentence in its explanation hinted at a batch-4 question's answer, so it was changed. It passed both checks on rev 2 during batch 4's round 2, so batch 3 still has 33 checked questions.
       - **Times (ET):**
         - usmle-writer on Opus 5.5 wrote it 10:41 PM on 2026-11-28 to 12:12 AM on 2026-11-29 (366,000 tokens, 26 tool uses). A safety filter stopped one reply that held drug-toxicity drafts, so it replaced them, and the batch has only 1 Pharmacology question.
         - Round 1 ran in three waves: 12:52 to 1:06 AM on 2026-11-29 (the 9 moved questions and group 1), 8:00 to 8:14 PM on 2026-12-03 (groups 2 and 3) and 5:24 to 5:40 PM on 2026-12-04 (groups 4 to 7). Between them it waited for the weekly limit, which reached 95% and reset on 2026-12-03.
         - Round 2 started at 1:15 AM on 2026-11-29, but its Opus checker stalled without a verdict and was re-run at 8:00 PM on 2026-12-03. The rest ran 10:23 to 10:40 PM and 10:46 to 10:58 PM on 2026-12-04, and the second part included the only round 3.
       - **Tokens:** 2.81 million for the checks over 30 runs, plus the writer's 0.37 million: 3.18 million in all. The stalled checker isn't counted. That's more than batches 2 and 3 (1.9 and 2.3 million), because the 9 moved questions were checked too and Opus used more per question.
         - By model: Opus 2.16 million (77%), Sonnet 0.66 million.
         - Per question: Opus about 25,000 to 29,000 in round 1 and 22,000 in round 2; Sonnet about 9,000 and 6,000.
         - In round 2, Opus checkers took 10 to 16 minutes each, and Sonnet skeptics under a minute.
       - **Results:** no wrong answer keys, and every blind answer matched its key in every round. Every run said it answered blind before seeing any answer line.
         - Round 1 passed 7 of the 40 new questions unchanged. 29 were rewritten for errors and 4 for points a reviewer wasn't sure of. 2 of the 9 moved questions were rewritten for errors.
         - Round 2 passed all but 4 of its 36 questions. 3 of those had failed round 1 too and were dropped. The fourth, whose round 1 found no error, was fixed and passed round 3.
       - **Errors found:**
         - The kinds in round 1: cues that give the answer away (a stem word repeated in the key, the key as the only option of its kind or the only one tied to a stem finding, the key most like the others, a lead-in that fits only some options, every wrong option a number printed in the stem), overstated facts, false, missing or unsupported reasons for wrong options, hints at other questions' answers in explanations, numbers and timelines, and imprecise terms or definitions.
         - Round 2's 4 errors: 2 came from round-1 fixes themselves, and 2 were in sentences that round 1 had passed. So re-read the whole question, and check it against the bank, after every fix.
         - All are in the checklist now, in general terms.
       - **Process:**
         - The writer's notes went into one file per review group in `plans/`, read only after the blind answers, and nothing about batch 4 was in `CLAUDE.md`. So all of batch 4's passes are fully blind.
         - A safety filter cut off one round-1 Opus checker's reply after its blind step. It finished from what it had read, so its pass stands.
         - One round-2 Opus checker reported running on Opus 5, not Opus 5.5. That's still a different model from the Sonnet skeptic, and its records say so.
         - The checks ran in three main sessions. The second grew to about 270,000 tokens, which made each step costly, so the owner chose a fresh session for the rest.
       - **Usage on the Pro plan:**
         - The writer took a 5-hour window from 35% to 100% and the weekly limit from 77% to 86%.
         - Round 1's first wave (15 questions) took a fresh window from 0% to 41% and the weekly limit to 91%. By 2026-12-01 the weekly limit was at 95%, so the rest waited for its reset.
         - The second wave took a window from 7% to 63% and the weekly limit from 1% to 9%. The third (22 questions) took a fresh window from 0% to 59% and the weekly limit from 10% to 18%.
         - Round 2's last two parts (31 questions) took a fresh window from 5% to 73% and the weekly limit from 24% to 33%.
         - So batch 4 took the weekly limit from 77% to 95% in its first week, and from 0% to 33% in the next.
     - On 2026-12-04 the owner chose to stop at batch 4 and publish, then restarted the batches on 2026-12-06 (see the top of this section).
     - **Batch 5 is checked** (2026-12-13), with 39 questions. b005-msk-04 failed two rounds, so it was dropped and retired. `docs/bank.js` now holds 186 questions, and `check --all`, `build --verify` and the 61 unit tests pass.
       - **Times (ET):** round 1 ran 5:26 to 5:47 PM on 2026-12-08, all 7 groups in one 5-hour window. Round 2 started at 9:14 PM on 2026-12-12, but both Opus checkers stalled without a verdict (no progress for 10 minutes), so fresh ones re-ran 11:06 to 11:20 AM on 2026-12-13. Round 3 (msk-04 alone) ran about 11:25 to 11:31 AM.
       - **Tokens:** 1.76 million for the checks over 20 runs, not counting the two stalled checkers, plus the writer's 0.20 million: about 1.96 million in all.
         - By model: Opus 1.34 million (76%), Sonnet 0.43 million.
         - By round: round 1 (40 questions) 1.22 million, round 2 (13) 0.44 million, round 3 (1) 0.10 million.
         - Per question in round 1: about 23,000 for Opus and 7,600 for Sonnet. Opus checkers took 6 to 11 minutes in round 1 and about 14 in round 2, and Sonnet skeptics under 1.5 minutes.
       - **Results:** no wrong answer keys, and every blind answer matched its key in every round. Every run said it answered blind before seeing any answer line.
         - Round 1 passed 27 questions unchanged. It found errors in 6, 5 of them by Opus, and they were rewritten. 7 more were changed for points the Opus checker wasn't sure of.
         - Round 2 passed 12 of those 13. msk-04 had been changed only for a point a reviewer wasn't sure of, but it failed rounds 2 and 3, each time for a sentence that earlier rounds had passed.
       - **Errors found:** reasons that relied on facts the stem didn't give, false reasons for wrong options, a key that was the option most like the others, a key that was the only option tied to a stem's textbook phrase, a stem that showed a physician doing what another question's key says, a sentence that joined two forms of a disease, and overstated or disputed claims. All are in the checklist now, in general terms.
       - **Process:** the writer's notes went into one file per review group in `plans/`, read only after the blind answers, and nothing about batch 5 was in `CLAUDE.md`. So all of batch 5's passes are fully blind. Points a reviewer isn't sure of were fixed only where the text was imprecise, and those questions got both checks again.
       - **Usage on the Pro plan:** round 1 took a fresh 5-hour window from 2% to 76% and the weekly limit from 62% to 72%, about 1.85% of a window per question. The stalled first try at round 2 cost about 4% of the weekly limit. The re-run took a window from 6% to 36% and the weekly limit from 5% to 9%.
  2. **Done** (2026-11-28): `tools/usmle-facts.md` now says what each system covers, under "What each system covers", in the project's own words from the USMLE Content Outline (2026), with rules for borderline topics. `check --all`, `build --verify` and the 61 unit tests pass.
     - By those rules, 9 questions whose system the checkers had questioned belonged in another one, and they were moved during batch 4 (see item 1). The rest of the bank wasn't compared. The list is in `plans/system-review.md` (not committed). Don't give that file to checker agents.
  3. **Batch 5** is checked, built and published (2026-12-13, with the owner's go-ahead). Check the usage limits with the owner before each later batch.
  4. **Publish**, only with the owner's explicit go-ahead in that session. The owner gave it on 2026-12-04 for: committing, creating the public repository, pushing it as `main`, turning on Pages from `docs/`, creating the label and pushing the README address.
     - **Done** (2026-12-05): the owner chose the GitHub account MrKashiwagi, whose name is now in `LICENSE`, and the repository name `usmle-step1-practice`. There's no contact address, so people without GitHub can only use "Copy report".
     - **Done** (2026-12-05): commits in this repository show the name MrKashiwagi and GitHub's private noreply address, set in the repository's own git config. The first commit was changed to match before anything was pushed.
     - The GitHub CLI (`gh`) is installed and signed in as MrKashiwagi. Git's own credential helper would ask for a separate sign-in, so push with `gh auth git-credential` as the helper.
     - **Done** (2026-12-04): `check.yml` now uses the newest major versions, checkout@v7, setup-python@v7 and setup-node@v7 (they were v4, v5 and v4).
     - **Published** (2026-12-05, about 12:30 AM ET): the public repository https://github.com/MrKashiwagi/usmle-step1-practice, with `initial-build` pushed as `main`, the default branch. Pages serves `docs/` from `main` at https://mrkashiwagi.github.io/usmle-step1-practice/, and its first build passed.
     - **Done** (2026-12-05): the `question-problem` label exists, and README.md gives the site's address.
     - **Confirmed** (2026-12-05):
       - The first CI run passed every step: `check --all`, `build --verify`, 61 pytest tests and all 11 `select.js` tests under Node.
       - On the live site, a study-mode exam started and checked an answer. Its "Report a problem" link opened the issue form with the title, question id, rev and topic filled in. No issue was filed.
       - The site works opened straight from disk (see "Opened straight from disk" above).

Update this section as work gets done.

## Rules for working here

- The repository is public on GitHub. Never push, open pull requests or change its settings without the owner's explicit go-ahead in that session.
- Commit only when the owner asks.
- Keep personal paths, names and email addresses out of committed files.
- Agents keep narrow tool lists. The writer gets Read, Glob, Grep and Write. The checkers are read-only.
