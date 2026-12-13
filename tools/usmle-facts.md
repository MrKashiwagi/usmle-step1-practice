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
- The bank is planned for 400 questions, spread by the system weights below with at least 20 per system. `bank_tool.py plan` works toward that, and `bank_tool.py stats` shows how many are done.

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

## What each system covers

Source: the USMLE Content Outline (2026), https://www.usmle.org/sites/default/files/2022-01/USMLE_Content_Outline_0.pdf, checked on 2026-11-28 along with the content page above. The summaries are in this project's own words.

- The outline serves all the Step exams, and each stresses different parts of it. Its examples are only examples, so a question can use a disease it doesn't name.
- It has 18 areas. The content page doesn't say how they combine into the 11 systems, so the grouping here follows their names.
- The organ areas mostly list diseases. The content page says the organ systems also include the foundational science and drug mechanisms behind those diseases, and that normal processes are usually tested through a disease.
- Most organ areas list infections, immune or inflammatory disorders, tumors, injuries, birth defects and drug side effects for their own organs.

Systems:

- **Human Development** (`hdev`): normal findings and care of the well patient, from infancy through older age. It covers normal body changes, developmental stages, guidance for patients and families, nutrition, exercise, prevention, vaccines, coping and adherence. It has no lists of disorders.
- **Blood & Lymphoreticular/Immune Systems** (`blood`): immune deficiencies, HIV/AIDS, hypersensitivity (allergic) reactions, transplant rejection and drugs that act on the immune system. Also anemias and other abnormal blood counts, bleeding and clotting disorders, blood and lymph cancers, transfusion reactions, blood and lymph node infections, and the spleen.
- **Behavioral Health & Nervous Systems/Special Senses** (`neuro`): psychiatric disorders (including those that start in childhood), stress and grief reactions, sexual disorders and gender dysphoria, and substance use. Also the brain, spinal cord and nerves (including stroke, dementia, headache, seizures and sleep), the eye and the ear.
- **Musculoskeletal, Skin & Subcutaneous Tissue** (`msk`): skin, hair, nail, gland and mouth-lining problems, burns and pressure sores. Also bone, joint, muscle and soft tissue disease, including degenerative and metabolic disorders.
- **Cardiovascular System** (`cardio`): rhythm problems, heart failure, coronary disease, the heart muscle, pericardium and valves, high and low blood pressure, lipid disorders, and diseases of arteries and veins.
- **Respiratory & Renal/Urinary Systems** (`resp`): the nose, throat, airways, lungs and pleura, including obstructive and restrictive disease, respiratory failure, lung blood vessels and gas exchange. Also the kidneys and urinary tract, including glomerular and tubular disease, kidney failure, stones, kidney blood vessels, blockage and incontinence.
- **Gastrointestinal System** (`gi`): the mouth, salivary glands and esophagus; the stomach and bowel, including malabsorption; the liver (including viral hepatitis), gallbladder and bile ducts; the pancreas and peritoneum; hernias and surgical complications.
- **Reproductive & Endocrine Systems** (`repro`): prenatal care, pregnancy complications, childbirth, the weeks after delivery and newborns up to 4 weeks old. Also female, male and transgender reproductive health and the breast, including fertility, menstruation, menopause and sexual dysfunction, and the endocrine glands, including diabetes.
- **Multisystem Processes & Disorders** (`multi`): body-wide infections and immune or inflammatory diseases (including vasculitis); paraneoplastic and inherited cancer syndromes; symptoms with no diagnosis yet; nutrition; poisoning, chemical and environmental harm, and venomous bites and stings; fluid, electrolyte and acid-base disorders; abuse and multiple trauma; shock and sepsis; and genetic, metabolic and developmental disorders.
- **Biostatistics & Epidemiology/Population Health** (`biostat`): measures of disease and health, outbreaks and prevention, study design, measures of risk, statistics, screening and diagnostic tests, bias, applying evidence to patients, and research ethics.
- **Social Sciences: Communication and Interpersonal Skills** (`social`): the outline's area covers talking with patients and families (including through interpreters), medical ethics and law (such as consent, end-of-life care and reporting abuse), patient safety, quality improvement, health systems, and health policy and economics. Step 1's row is named for communication and interpersonal skills, and the content page doesn't say which of the other parts Step 1 tests.

### Borderline topics

These follow where the outline lists things. Use them to pick a question's `d`.

- **Listed twice:** when two areas name the same topic, go by what the question hinges on.
- **Drug side effects:** most are listed with the organ system they harm. Drug-caused electrolyte and acid-base disorders are under Multisystem.
- **Poisoning:** its general principles, and chemical and environmental exposures, are under Multisystem.
- **Nutrition:** vitamin and mineral deficiencies and toxicities are under Multisystem, even when the signs are mainly in one organ. Malabsorption as a bowel disorder is under Gastrointestinal.
- **Immune disease:** Multisystem names many body-wide autoimmune diseases, including vasculitis. Some autoimmune diseases are named under the organ they mainly affect instead, and so is an organ's own form of a body-wide one. Immune deficiencies, general hypersensitivity reactions and transplant rejection are under Blood & Lymphoreticular/Immune.
- **Genetic and metabolic disease:** Multisystem names inborn errors of metabolism, storage diseases and several other inherited disorders, including some that mainly show up in one organ. A disorder that only an organ area names goes with that system.
- **Infections:** many infections that spread through the body, plus sepsis and shock, are under Multisystem. An infection of one organ goes with that organ's system.
- **Birth defects and newborns:** a birth defect of one organ goes with that organ's system. For a syndrome that affects several organs, go where the outline names it; several are under Multisystem. The newborn period, including its disorders, is listed with pregnancy, so it falls under Reproductive & Endocrine, not Human Development.
- **Age:** a change that comes with age but is named among an organ area's disorders goes with that system, not Human Development.
- **Not settled:** the outline gives no rule for a disease in one system whose signs show up in another. The content page only says foundational science is spread across the systems by disease process or diagnosis.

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
