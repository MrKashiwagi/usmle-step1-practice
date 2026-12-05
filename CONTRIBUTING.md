# Contributing

Thanks for helping. Accuracy matters most here: one wrong answer key teaches students something false.

## What you need

- **Python 3.10 or later.** The tools and tests use only the standard library. `pytest` is optional.
- **[Claude Code](https://claude.com/claude-code)**, to write and check questions. This repository's `CLAUDE.md` and the agents in `.claude/agents/` give Claude the exact steps.
- **Node.js** (optional), to run the `select.js` tests from the command line. Without it, serve the repository with `python -m http.server 8765` and open <http://localhost:8765/tests/select.test.html>.

## Report a problem with a question

Use the **Report a problem** link under the question, or open an issue with the **Problem with a question** form. Please say exactly what's wrong and why, and give a source if you can.

## Fix a question

1. Edit the question in its batch file in `bank/batches/`. Keep each question on its four lines. `python tools/bank_tool.py format <file>` puts a file back in that layout without changing its content.
2. Raise the question's `rev` by 1. Never change an id.
3. Run `python tools/bank_tool.py check <file>` and fix every error it lists.
4. In Claude Code, run the two independent checks on the question: usmle-checker on Opus and usmle-skeptic on Sonnet. Both must pass the new rev.
   - If either finds a problem, rewrite the question and send it to fresh agents.
   - Never argue an agent into agreement.
   - Drop the question after two failed rounds.
5. Record both passes in the batch file's `checks`, with the question's new rev.
6. Run `python tools/bank_tool.py build` to update `docs/bank.js`.

To remove a question, delete it from its batch file and add its id to `bank/retired.json`. Ids are never reused.

## How the questions were added

The bank ended at batch 4, with 147 questions, and no more batches are planned. Each batch of about 40 went through the steps in `CLAUDE.md` under "Making a batch". In short:

1. `python tools/bank_tool.py plan` works out how many questions each topic needs and saves a plan.
2. The usmle-writer agent writes the batch from the plan.
3. `python tools/bank_tool.py check bank/batches/batch-NNN.json` checks the format and the rules.
4. usmle-checker (Opus) and usmle-skeptic (Sonnet) check every question, about 6 questions per agent.
5. Failing questions are rewritten and checked again. The batch becomes `checked` only when both checks pass every question.
6. `python tools/bank_tool.py build` adds the checked batch to the site.

A batch of 40 took about 2 hours of agent running time and 2 to 3 million tokens.

Every question follows the rules in `tools/usmle-facts.md`. `tools/writing-checklist.md` lists the mistakes the reviewers have caught. Add each new kind of mistake to it. Questions must be original: never copy or closely paraphrase real exam items or questions from commercial question banks.

## Change the code

- The site is plain HTML, CSS and JavaScript in `docs/`, with no build step and no dependencies.
- `docs/select.js` and `tools/bank_tool.py` share the rules for how many questions each topic gets. If you change them, change both the same way, then run `python tests/make_select_fixture.py` and all the tests.
- Keep the site free of third-party requests and tracking.

## Checks

GitHub runs these on every push and pull request. Run them before you open a pull request:

```
python tools/bank_tool.py check --all
python tools/bank_tool.py build --verify
python -m unittest discover tests
node tests/select.test.js
```

## License

By contributing, you agree that your code is released under the MIT License, and your questions, answer keys and explanations under CC BY-NC-SA 4.0.
