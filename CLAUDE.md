# USMLE Step 1 practice exams

This is a free, public web app for practicing USMLE Step 1 questions. It builds each new exam by itself from a reviewed question bank: either a random exam with the official topic mix, or one weighted toward the user's weak topics. After each exam it shows how the user ranks on every topic.

**Accuracy matters most.** AI writes every question ahead of time, and two independent AI checks on different models review it, and the site says so. Nothing unchecked reaches users.

## Layout

```
docs/                        the app; GitHub Pages serves this folder
  index.html  app.css  app.js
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
5. **Disagreements:** if a blind answer differs from the key, or either agent reports an error, rewrite the question and send it to fresh checker and skeptic agents.
   - Never argue an agent into agreement.
   - Drop a question after two failed rounds, and put its id in `retired.json`.
   - Add each new kind of mistake to `tools/writing-checklist.md`.
6. **Gate:** when both checks pass every question, set `status` to `checked` and record the checks.
7. **Build:** `python tools/bank_tool.py build` writes `docs/bank.js` from checked batches only, and updates the `bank.js?v=` version in `docs/index.html`. It refuses if a checked batch has errors. `build --verify` checks that both are up to date.

Before starting a batch, tell the owner roughly how long it will take. Based on the pilot, a new batch of 40 takes about 45 to 60 minutes and 0.9 to 1.3 million tokens: the writer about 0.1 million, the first round of checks about 0.6 million, and re-checks of rewritten questions 0.2 to 0.35 million, plus the main session's own work. Opus checkers use about three quarters of the agent tokens.

## The app (`docs/`)

It's adapted from a single-file exam page that has start, question, results and review views, a timer, study and timed modes, flagging and keyboard shortcuts.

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

- **Done:** the repo is set up; the facts, the checklist and the agents; the pilot. batch-001 is `checked`, with 39 questions.
- **Done:** `tools/bank_tool.py` and 61 Python unit tests. All pass. They cover the weighting and allocation, including the hand-checked weak-topic example, and the planning, the checks, `build`, `format` and the `select.js` fixture. `docs/bank.js` is built from batch-001.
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
  - **Not tested yet:** opening `docs/index.html` straight from disk, because the browser pane shows local files only as static snapshots.
- **Done:** README, CONTRIBUTING, LICENSE (MIT for code), `bank/LICENSE.md` (CC BY-NC-SA 4.0 for questions), the CI workflow, the issue form and `.gitattributes` (2026-11-26).
  - Every CI step passes locally. The Node step ran in the browser pane instead.
  - The workflow and the issue form haven't run on GitHub yet, and PyYAML isn't installed to parse them here.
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
  1. **Owner's go-ahead** on the measured cost before batches 2 to 10.
  2. Add the official system descriptions to `tools/usmle-facts.md`. The checkers questioned which system fits acetaminophen poisoning (multi or gi), SLE (multi or msk) and an eye case that hinges on renal acid-base (neuro or resp).
  3. Batches 2 to 10.
  4. **Publish**, only with the owner's explicit go-ahead in that session:
     - Ask the owner for the copyright name, which replaces "The USMLE Step 1 Practice Exams contributors" in `LICENSE`, and for any contact address for reports from people without GitHub.
     - Put the site's address in README.md, where it says "goes here once it's published".
     - Check that the action versions in `check.yml` are current (checkout@v4, setup-python@v5, setup-node@v4).
     - Create the `question-problem` label the issue form uses.
     - Confirm the first CI run passes, the report link opens the form, and the site works when opened straight from disk.

Update this section as work gets done.

## Rules for working here

- Never create the GitHub repository, push, or turn on GitHub Pages without the owner's explicit go-ahead in that session.
- Commit only when the owner asks.
- Keep personal paths, names and email addresses out of committed files.
- Agents keep narrow tool lists. The writer gets Read, Glob, Grep and Write. The checkers are read-only.
