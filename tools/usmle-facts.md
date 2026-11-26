# USMLE Step 1 facts and question rules

These facts come from USMLE's official pages. They were checked on 2026-11-24. USMLE changes them from time to time, so check again before relying on them, and update the date when you do.

- Format: https://www.usmle.org/step-exams/step-1
- Content: https://www.usmle.org/exam-resources/step-1-materials/step-1-content-outline-and-specifications
- Scoring: https://www.usmle.org/scores-transcripts/examination-results-and-scoring

## The real exam

- Since May 14, 2026, Step 1 is one 8-hour testing day of fourteen 30-minute blocks with up to 20 questions each, so up to 280 questions. Before that date it was seven 60-minute blocks of up to 40 questions.
- Results have been pass or fail only since January 26, 2022. USMLE states the passing standard as 196 on its three-digit scale.
- The content page shows no date and says its percentages can change at any time.

## How this project uses them

- Practice exams have 20 or 40 questions, at the real pace of 90 seconds per question (30 or 60 minutes).
- The bank aims for 400 questions at launch. They're spread by the system weights below, with at least 20 per system.

## Systems

USMLE groups questions by organ system. It doesn't number the systems, so `num` is just their order on the content page. `weight` is the middle of USMLE's range. The middles add up to 101.5, so scale them to 100 before working out counts.

There's no General Principles system anymore, because USMLE spread that content across the other systems by disease process or diagnosis. USMLE's content page says Human Development "includes Normal Age-Related Findings and Care of the Well Patient", so birth defects go under their organ system.

| key | num | name | range | weight |
|---|---|---|---|---|
| hdev | 1 | Human Development | 1-3% | 2% |
| blood | 2 | Blood & Lymphoreticular/Immune Systems | 9-13% | 11% |
| neuro | 3 | Behavioral Health & Nervous Systems/Special Senses | 10-14% | 12% |
| msk | 4 | Musculoskeletal, Skin & Subcutaneous Tissue | 8-12% | 10% |
| cardio | 5 | Cardiovascular System | 7-11% | 9% |
| resp | 6 | Respiratory & Renal/Urinary Systems | 11-15% | 13% |
| gi | 7 | Gastrointestinal System | 6-10% | 8% |
| repro | 8 | Reproductive & Endocrine Systems | 12-16% | 14% |
| multi | 9 | Multisystem Processes & Disorders | 8-12% | 10% |
| biostat | 10 | Biostatistics & Epidemiology/Population Health | 4-6% | 5% |
| social | 11 | Social Sciences: Communication and Interpersonal Skills | 6-9% | 7.5% |

## Disciplines and physician tasks

Disciplines (one question can count toward more than one, so these add up to more than 100%): Pathology 45-55%, Physiology 30-40%, Nutrition 15-20%, Gross Anatomy & Embryology 10-20%, Microbiology 10-20%, Pharmacology 10-20%, Behavioral Sciences 10-15%, Biochemistry 5-15%, Histology & Cell Biology 5-15%, Immunology 5-15%, Genetics 5-10%.

Physician tasks: Medical Knowledge: Applying Foundational Science Concepts 60-70%, Patient Care: Diagnosis 20-25%, Communication and Interpersonal Skills 6-9%, Practice-based Learning & Improvement 4-6%.

## Rules for questions in this bank

- **Original only.** Never reproduce or closely paraphrase real exam items or questions from commercial question banks.
- **Vignettes that test basic science.** Give the patient's age and sex, the problem, and the history, exam and lab findings that matter. Then write a lead-in that can be answered without seeing the options. Ask about a mechanism, cause, finding, drug action, adverse effect or diagnosis. Prefer two-step reasoning to simple recall.
- **Options.**
  - Each question has five options and exactly one correct answer. There are no "choose two" questions.
  - Keep all five options the same kind of thing, such as all diagnoses or all enzymes, and similar in length.
  - Don't use "all of the above" or "none of the above".
  - Don't write "EXCEPT" or "NOT" questions.
- **Option order.**
  - Put numeric options in ascending order and set `"order": "fixed"`.
  - Use `fixed` too for options that only make sense in a set order.
  - Everything else uses `"order": "shuffle"`, because the app shuffles options on every attempt.
- **`obj`** is the question's main discipline from the list above, such as `Pathology`. USMLE doesn't number its objectives.
- **`concept`** names the one fact the question hinges on, in a few words. It must be unique across the bank.
- **Mix.** Spread physician tasks and disciplines roughly in line with the ranges above. `obj` names only one discipline, so make sure each batch includes some Nutrition, such as vitamin deficiencies, and some questions whose main discipline is Physiology.
- **No images.** The app can't show images, so describe findings such as biopsies, smears and X-rays in words.
- **Lab values.** Give the normal range with any lab value the answer depends on, since the app has no lab values table.
- **Explanations** say why the right answer is right and why each wrong option is wrong. They refer to options by their content, never by letter or position.
- **Changing facts.** Avoid facts that change with guidelines or over time, such as drug of choice, screening intervals or vaccine schedules. If one is unavoidable, add `"as_of": "YYYY-MM"` to the question.
