# USMLE Step 1 practice exams

Free practice exams for USMLE Step 1 that adapt to you. Each exam is built from a bank of reviewed questions: either a random exam with the official mix of topics, or one weighted toward your weak topics. After each exam, you see how you rank on all 11 topics.

**Take an exam:** <https://mrkashiwagi.github.io/usmle-step1-practice/>

> These are original practice questions, written and checked by AI. They may contain errors, and they're for education only, not medical advice. This project isn't affiliated with or endorsed by the USMLE program, the NBME or the FSMB.

## How it works

1. **Pick an exam:** 20 or 40 questions, timed (90 seconds a question, the real exam's pace) or in study mode, where you check each answer and read the explanation as you go.
   - **Random** gives each topic its official share.
   - **Focus on my weak topics** gives more questions to topics where you score under 70%.
2. **See where you stand.** After each exam, the 11 topics are ranked from weakest to strongest, with your score on this exam and over all your exams.
3. **Keep going.** Start a new random exam, or one on your weak topics. Before you start, you see how many questions each topic will get.

The bank has 375 questions, so by about your ninth random exam of 40, or your fifteenth of 20, some questions will be repeats, the ones you missed first.

How exams are built:

- A topic's score for the weak-topic rule uses its last 15 answers, plus 3 pretend answers at 70%, so one miss doesn't make a topic look very weak.
- Each topic starts at half its official share. The other half goes to topics under 70%, in proportion to how far below 70% they are, up to twice a topic's official share.
- Within a topic, you get questions you haven't seen first, then ones you missed, then the ones you've seen least recently.
- Every topic gets at least one question, so every topic's score keeps moving.
- The all-exams score on the results page counts only the first time you answered each question, so repeats don't inflate it.

## How the questions are made and checked

AI writes every question ahead of time, following USMLE's published content outline and a set of writing rules. Before a question reaches the site:

1. **A script checks its format and rules.** For example: five options and one answer, normal ranges for every lab value the answer depends on, no "EXCEPT" questions, a correct option that isn't the longest one too often, and no explanation that gives away another question's answer.
2. **Two AI reviewers check it on their own, on different models** (Claude Opus and Claude Sonnet), so they don't share blind spots. Each answers the question blind before seeing the key. One checks every fact. The other tries to break the question, looking for a second defensible answer, a wrong or missing fact, or a clue that gives the answer away.
3. **If either reviewer finds a problem,** the question is rewritten and goes to fresh reviewers. A question that fails twice is dropped.

No physician or educator has reviewed the questions. In the first pilot, on 40 questions that had already passed one AI review, the two reviewers found problems in 13. Most were facts stated more firmly than the evidence allows, or wording that hinted at the answer. None had a wrong answer key. 12 were fixed and 1 was dropped. Mistakes can still slip through, so please report any you find.

## Report a problem

Every question has a **Report a problem** link. It opens a GitHub issue form with the question's id filled in. If you don't have a GitHub account, **Copy report** copies the details so you can send them another way.

To give feedback on the whole exam, use the [feedback form](https://docs.google.com/forms/d/e/1FAIpQLSfRsXDN96vJXy42zhOAYjrJ5Y39S5VD6It6qfkK7FFRAMO-Qg/viewform) (Google Forms, no name or email asked).

Fixes go through the same two checks. When a question is corrected or removed, your earlier answers to it stop counting toward your topic scores, and the site tells you.

## Privacy

- Your progress stays in your browser. Nothing is sent anywhere. There are no accounts, no tracking, no ads and no requests to other sites.
- Use **Export progress** to keep a copy, or to move your progress to another browser or device, then **Import progress** there. Some browsers, such as Safari, can delete a site's saved data after 7 days without a visit, so export now and then.
- The answer keys are in `docs/bank.js`, which anyone can read. A site without a server can't hide them, so don't look if you want an honest score.

## How it differs from the real exam

- The real Step 1 is scored pass or fail, so a practice percentage doesn't convert to a result.
- These questions have no images, and each one gives normal ranges for its lab values instead of a separate lab values table.
- The facts about the exam, such as the topic weights, come from usmle.org. They're in `tools/usmle-facts.md`, with the date they were last checked.

## Run it yourself

Download or clone this repository and open `docs/index.html` in a browser. Or serve the folder and open <http://localhost:8765/docs/>:

```
python -m http.server 8765
```

## Contributing

To report or fix a question, or to change the code, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

- The code is under the [MIT License](LICENSE).
- The questions, answer keys and explanations are under [CC BY-NC-SA 4.0](bank/LICENSE.md). You may share and adapt them with credit, not for sale, under the same license.

USMLE is a registered trademark of the Federation of State Medical Boards (FSMB) and the National Board of Medical Examiners (NBME).
