"""Unit tests for tools/bank_tool.py.

Run them from the repository folder with either of these:

    python -m pytest tests
    python -m unittest discover tests
"""

import collections
import contextlib
import io
import json
import pathlib
import random
import shutil
import sys
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

import bank_tool as bt  # noqa: E402

SYSTEMS, DISCIPLINES = bt.read_facts(ROOT / "tools" / "usmle-facts.md")
KEYS = [s["key"] for s in SYSTEMS]

# The hand-checked weak-topic example from the session that designed the rule.
FIXTURE_SCORES = ("hdev 1/1, blood 2/4, neuro 2/5, msk 4/4, cardio 3/4, resp 4/5, gi 1/3, repro 4/5, "
                  "multi 3/4, biostat 2/2, social 3/3")
FIXTURE_COUNTS = {"hdev": 1, "blood": 9, "neuro": 9, "msk": 2, "cardio": 2, "resp": 3, "gi": 6, "repro": 3,
                  "multi": 2, "biostat": 1, "social": 2}

WORDS = ("amber basil cedar delta ember fable garnet harbor indigo jasper kelp lumen maple nectar onyx "
         "pepper quartz raven sable thistle umber violet willow xenon yarrow zephyr").split()
EXPLANATION = ("The findings point to the keyed cause, which explains every part of the picture. The second "
               "cause would follow a different time course. The third would show other laboratory results. "
               "The fourth occurs in a different age group. The fifth would not explain the examination.")


def question(qid, d=None, **changes):
    """A valid question. Its stem is made of random words, so no two questions read alike."""
    rng = random.Random(qid)
    words = " ".join(rng.choice(WORDS) for _ in range(40))
    q = {"id": qid, "rev": 1, "d": d or qid.split("-")[1], "obj": "Pathology", "order": "shuffle",
         "q": f"A 45-year-old patient has {words}. Which of the following is the most likely cause?",
         "o": [f"First cause {qid}", f"Second cause {qid}", f"Third cause {qid}", f"Fourth cause {qid}",
               f"Fifth cause {qid}"],
         "a": [0], "concept": f"Concept of {qid}", "x": EXPLANATION}
    q.update(changes)
    return q


def sample(batch, count):
    """count valid questions for a batch, one system after another."""
    per_system = collections.Counter()
    questions = []
    for i in range(count):
        d = KEYS[i % len(KEYS)]
        per_system[d] += 1
        questions.append(question(f"b{batch:03d}-{d}-{per_system[d]:02d}"))
    return questions


def passes(questions, checker="opus", skeptic="sonnet", rev=None):
    """A checker pass and a skeptic pass on every question."""
    ids = {q["id"]: rev or q["rev"] for q in questions}
    return [{"agent": "usmle-checker", "model": checker, "ids": ids, "verdict": "PASS", "date": "2026-11-26"},
            {"agent": "usmle-skeptic", "model": skeptic, "ids": dict(ids), "verdict": "PASS", "date": "2026-11-26"}]


class TempBank(unittest.TestCase):
    """A throwaway copy of the repository's layout, with the real usmle-facts.md."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self.tmp.name)
        (self.root / "tools").mkdir()
        shutil.copy(ROOT / "tools" / "usmle-facts.md", self.root / "tools" / "usmle-facts.md")
        (self.root / "bank" / "batches").mkdir(parents=True)
        (self.root / "bank" / "retired.json").write_text("[]\n", encoding="utf-8")

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, batch, questions, status="draft", checks=None, raw=None):
        """Save a batch file in the four-line layout, or save raw text instead."""
        path = self.root / "bank" / "batches" / f"batch-{batch:03d}.json"
        data = {"batch": batch, "status": status, "checks": checks or [], "questions": questions}
        path.write_text(raw if raw is not None else bt.dump_batch(data), encoding="utf-8")
        return path

    def tool(self, *argv):
        """Run bank_tool on the temporary bank. Returns the exit code and what it printed."""
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = bt.main(["--root", str(self.root), *argv])
        return code, out.getvalue()

    def check(self, path):
        return self.tool("check", str(path))


# ---------------------------------------------------------------------------


class FactsTests(unittest.TestCase):
    def test_systems_table(self):
        self.assertEqual(KEYS, ["hdev", "blood", "neuro", "msk", "cardio", "resp", "gi", "repro", "multi",
                                "biostat", "social"])
        self.assertEqual([s["num"] for s in SYSTEMS], list(range(1, 12)))
        self.assertAlmostEqual(sum(s["weight"] for s in SYSTEMS), 101.5)

    def test_disciplines(self):
        names = [d["name"] for d in DISCIPLINES]
        self.assertEqual(len(names), 11)
        self.assertEqual((names[0], DISCIPLINES[0]["low"], DISCIPLINES[0]["high"]), ("Pathology", 45, 55))
        self.assertIn("Gross Anatomy & Embryology", names)
        self.assertIn("Histology & Cell Biology", names)


class WeightingTests(unittest.TestCase):
    def test_official_shares_add_up_to_one(self):
        self.assertAlmostEqual(sum(bt.official_shares(SYSTEMS).values()), 1.0)

    def test_weak_topic_example(self):
        scores = bt.parse_scores(FIXTURE_SCORES, SYSTEMS)
        self.assertEqual(bt.allocate(bt.weighted_shares(SYSTEMS, scores), 40), FIXTURE_COUNTS)

    def test_random_exam_of_40(self):
        expected = {"hdev": 1, "blood": 4, "neuro": 5, "msk": 4, "cardio": 4, "resp": 5, "gi": 3, "repro": 5,
                    "multi": 4, "biostat": 2, "social": 3}
        self.assertEqual(bt.allocate(bt.weighted_shares(SYSTEMS, None), 40), expected)

    def test_random_exam_of_20(self):
        # hdev rounds down to 0, so it takes one from resp, the first of the systems with the most.
        expected = {"hdev": 1, "blood": 2, "neuro": 2, "msk": 2, "cardio": 2, "resp": 2, "gi": 2, "repro": 3,
                    "multi": 2, "biostat": 1, "social": 1}
        self.assertEqual(bt.allocate(bt.weighted_shares(SYSTEMS, None), 20), expected)

    def test_a_weak_system_is_capped_at_twice_its_weight(self):
        scores = {key: (5, 5) for key in KEYS}
        scores["gi"] = (0, 5)
        shares = bt.weighted_shares(SYSTEMS, scores)
        official = bt.official_shares(SYSTEMS)
        self.assertAlmostEqual(shares["gi"], 2 * official["gi"])
        self.assertAlmostEqual(sum(shares.values()), 1.0)
        for key in KEYS:
            if key != "gi":
                self.assertGreater(shares[key], official[key] / 2)

    def test_many_weak_systems_never_pass_twice_their_weight(self):
        scores = {key: (0, 4) for key in KEYS}
        scores["repro"] = (4, 4)
        shares = bt.weighted_shares(SYSTEMS, scores)
        official = bt.official_shares(SYSTEMS)
        self.assertAlmostEqual(sum(shares.values()), 1.0)
        for key in KEYS:
            self.assertLessEqual(shares[key], 2 * official[key] + 1e-12)

    def test_no_weak_systems_gives_the_official_shares(self):
        shares = bt.weighted_shares(SYSTEMS, {key: (4, 5) for key in KEYS})
        for key, share in bt.official_shares(SYSTEMS).items():
            self.assertAlmostEqual(shares[key], share)

    def test_every_system_gets_at_least_one(self):
        shares = {key: 0.0 for key in KEYS}
        shares["neuro"] = 1.0
        counts = bt.allocate(shares, 20)
        self.assertEqual(sum(counts.values()), 20)
        self.assertTrue(all(n >= 1 for n in counts.values()))
        self.assertEqual(counts["neuro"], 10)

    def test_ties_go_to_the_first(self):
        self.assertEqual(bt.largest_remainder({"a": 0.5, "b": 0.5, "c": 1.0}, 2), {"a": 1, "b": 0, "c": 1})

    def test_parse_scores(self):
        self.assertEqual(bt.parse_scores(FIXTURE_SCORES, SYSTEMS)["gi"], (1, 3))
        self.assertEqual(bt.parse_scores(FIXTURE_SCORES.replace("gi 1/3", "gi 33%"), SYSTEMS)["gi"], (33, 100))
        for bad in ("hdev 1/1", FIXTURE_SCORES.replace("gi 1/3", "gi 4/3"), FIXTURE_SCORES.replace("gi", "liver")):
            with self.subTest(bad=bad), self.assertRaises(bt.Stop):
                bt.parse_scores(bad, SYSTEMS)


class PlanningTests(unittest.TestCase):
    def test_bank_targets(self):
        expected = {"hdev": 20, "blood": 42, "neuro": 46, "msk": 38, "cardio": 34, "resp": 50, "gi": 30,
                    "repro": 53, "multi": 38, "biostat": 20, "social": 29}
        self.assertEqual(bt.bank_targets(SYSTEMS), expected)

    def test_batch_counts_follow_the_gaps(self):
        gaps = {"a": 19, "b": 38, "c": 0, "d": 4}
        counts = bt.batch_counts(gaps, 40)
        self.assertEqual(counts, {"a": 12, "b": 25, "c": 0, "d": 3})

    def test_the_last_batch_takes_what_is_left(self):
        gaps = {"a": 3, "b": 0, "c": 2}
        self.assertEqual(bt.batch_counts(gaps, 40), gaps)

    def test_check_groups(self):
        self.assertEqual([len(g) for g in bt.check_groups(list(range(40)))], [6, 6, 6, 6, 6, 5, 5])
        self.assertEqual([len(g) for g in bt.check_groups(list(range(39)))], [6, 6, 6, 6, 5, 5, 5])
        self.assertEqual(bt.check_groups(["a", "b", "c"]), [["a", "b", "c"]])
        self.assertEqual(bt.check_groups([]), [])


class TextTests(unittest.TestCase):
    def test_numeric_options(self):
        cases = {"20 mm Hg": 20, "80%": 80, "150,000/mm3": 150000, "0.5": 0.5, "1 in 4": 0.25, "3/4": 0.75}
        for text, value in cases.items():
            self.assertEqual(bt.option_value(text), value, text)

    def test_options_that_only_start_with_a_digit(self):
        for text in ("21-hydroxylase", "22q11 deletion", "5-HT2A receptor", "Type I collagen", "HLA-DQ2"):
            self.assertIsNone(bt.option_value(text), text)

    def test_letter_references(self):
        for text in ("Option B is wrong.", "choice (C) fits", "(A) is incorrect", "the answer D"):
            self.assertTrue(bt.LETTER_RE.search(text), text)
        for text in ("Hemophilia A is factor VIII deficiency.", "Vitamin A", "hepatitis B surface antigen",
                     "an option based on", "the answer Could"):
            self.assertFalse(bt.LETTER_RE.search(text), text)

    def test_has_key_ignores_quoted_text(self):
        self.assertTrue(bt.has_key('   "a": [0], "concept": "c", "x": "e"}', "concept"))
        self.assertFalse(bt.has_key(r'   "q": "He said \"concept\": no?",', "concept"))


# ---------------------------------------------------------------------------


class LayoutTests(TempBank):
    def test_dump_round_trips(self):
        questions = sample(1, 3)
        data = {"batch": 1, "status": "checked", "source": "test", "checks": passes(questions),
                "questions": questions}
        self.assertEqual(json.loads(bt.dump_batch(data)), data)

    def test_format_lays_out_a_file(self):
        data = {"batch": 1, "status": "draft", "checks": [], "questions": sample(1, 2)}
        path = self.write(1, data["questions"], raw=json.dumps(data, indent=2))
        code, out = self.check(path)
        self.assertEqual(code, 1)
        self.assertIn("on its own line", out)
        code, out = self.tool("format", str(path))
        self.assertEqual(code, 0, out)
        self.assertEqual(json.loads(path.read_text(encoding="utf-8")), data)
        self.assertEqual(self.check(path)[0], 0)
        self.assertIn("already in the four-line layout", self.tool("format", str(path))[1])

    def test_format_refuses_to_drop_fields(self):
        questions = sample(1, 2)
        questions[0]["extra"] = "kept"
        data = {"batch": 1, "status": "draft", "checks": [], "questions": questions}
        path = self.write(1, questions, raw=json.dumps(data))
        code, out = self.tool("format", str(path))
        self.assertEqual(code, 1)
        self.assertIn("lose fields", out)

    def test_concept_on_the_id_line_is_an_error(self):
        questions = sample(1, 2)
        raw = bt.dump_batch({"batch": 1, "status": "draft", "checks": [], "questions": questions})
        for q in questions:  # the old layout: concept on line 1
            raw = raw.replace(f', "concept": "{q["concept"]}", "x":', ', "x":')
            raw = raw.replace(f'"id": "{q["id"]}", "rev": 1, "d": "{q["d"]}", "obj": "Pathology", "order": "shuffle",',
                              f'"id": "{q["id"]}", "rev": 1, "d": "{q["d"]}", "obj": "Pathology", "order": "shuffle", '
                              f'"concept": "{q["concept"]}",')
        code, out = self.check(self.write(1, questions, raw=raw))
        self.assertEqual(code, 1)
        self.assertIn("concept must be on the fourth line only", out)


class QuestionRuleTests(TempBank):
    BASE = question("b001-hdev-01")["q"]

    def run_with(self, raw=False, **changes):
        """Check a batch whose first question has the given changes."""
        questions = sample(1, 3)
        questions[0].update(changes)
        data = {"batch": 1, "status": "draft", "checks": [], "questions": questions}
        return self.check(self.write(1, questions, raw=json.dumps(data) if raw else None))

    def test_a_valid_batch_passes(self):
        code, out = self.check(self.write(1, sample(1, 11)))
        self.assertEqual(code, 0, out)
        self.assertIn("Passed.", out)
        self.assertIn("Group 1:", out)

    def test_rule_errors(self):
        numbers = ["10%", "20%", "30%", "40%", "50%"]
        cases = [
            ({"id": "b001-blood-01"}, "the id's system isn't its d"),
            ({"id": "b002-hdev-01"}, "the id's batch number isn't 001"),
            ({"id": "hdev-1"}, "the id should look like"),
            ({"rev": 0}, "rev must be a whole number"),
            ({"d": "heart", "id": "b001-heart-01"}, "is not a system key"),
            ({"obj": "Anatomy"}, "is not one of the disciplines"),
            ({"order": "random"}, 'order must be "shuffle" or "fixed"'),
            ({"as_of": "2026"}, "as_of must look like"),
            ({"concept": " "}, "concept is empty"),
            ({"q": "Which of the following is the most likely cause?"}, "under 150 characters"),
            ({"q": self.BASE.replace("?", ".")}, "no question mark"),
            ({"q": self.BASE.replace("Which of the following is", "All of the following are causes EXCEPT")},
             "EXCEPT, NOT or LEAST"),
            ({"o": ["One", "Two", "Three", "Four"]}, "it has 4 options"),
            ({"o": ["One", "Two", "Three", "Four", "one"]}, "two options have the same text"),
            ({"o": ["One", "Two", "Three", "Four", "None of the above"]}, "all of the above"),
            ({"a": [5]}, "a must be a one-item list"),
            ({"a": 0}, "a must be a one-item list"),
            ({"a": [0, 1]}, "a must be a one-item list"),
            ({"x": EXPLANATION + " Option B is wrong."}, "refers to an option by letter"),
            ({"x": EXPLANATION + " (C) is wrong."}, "refers to an option by letter"),
            ({"o": numbers}, 'numeric options need "order": "fixed"'),
            ({"o": list(reversed(numbers)), "order": "fixed"}, "ascending order"),
        ]
        for changes, expected in cases:
            with self.subTest(changes=changes):
                code, out = self.run_with(**changes)
                self.assertEqual(code, 1, out)
                self.assertIn(expected, out)

    def test_unknown_and_missing_fields(self):
        code, out = self.run_with(raw=True, extra=1)
        self.assertEqual(code, 1)
        self.assertIn("unknown field extra", out)
        questions = sample(1, 3)
        del questions[0]["concept"]
        data = {"batch": 1, "status": "draft", "checks": [], "questions": questions}
        code, out = self.check(self.write(1, questions, raw=json.dumps(data)))
        self.assertEqual(code, 1)
        self.assertIn("b001-hdev-01: missing concept", out)

    def test_rule_warnings(self):
        cases = [
            ({"order": "fixed"}, "Use fixed only if they need a set order"),
            ({"o": ["A much longer correct option that gives itself away", "Two", "Three", "Four", "Five"]},
             "much longer than the others"),
            ({"x": "Too short."}, "the explanation is short"),
            ({"concept": "x" * 95}, "the concept is long"),
        ]
        for changes, expected in cases:
            with self.subTest(changes=changes):
                code, out = self.run_with(**changes)
                self.assertEqual(code, 0, out)
                self.assertIn(expected, out)

    def test_fractions_in_order_pass(self):
        code, out = self.run_with(o=["1 in 8", "1 in 4", "1 in 2", "2 in 3", "3 in 4"], order="fixed")
        self.assertEqual(code, 0, out)

    def test_correct_option_longest_too_often(self):
        questions = sample(1, 10)
        for q in questions[:5]:
            q["o"][0] += " and more"
        code, out = self.check(self.write(1, questions))
        self.assertEqual(code, 1)
        self.assertIn("longest in 5 of 10", out)
        questions[4]["o"][0] = questions[4]["o"][0].replace(" and more", "")
        code, out = self.check(self.write(1, questions))
        self.assertEqual(code, 0, out)
        self.assertIn("longest in 4 of 10", out)

    def test_file_name_must_match_the_batch(self):
        path = self.root / "bank" / "batches" / "batch-005.json"
        path.write_text(bt.dump_batch({"batch": 1, "status": "draft", "checks": [], "questions": sample(1, 2)}),
                        encoding="utf-8")
        code, out = self.check(path)
        self.assertEqual(code, 1)
        self.assertIn("The file name says batch 5, but batch is 1", out)

    def test_invalid_json_shows_where(self):
        path = self.write(1, [], raw='{"batch": 1, "status": "draft",\n "checks": [] "questions": []}')
        code, out = self.check(path)
        self.assertEqual(code, 1)
        self.assertIn("is not valid JSON", out)
        self.assertIn("line 2", out)


class GateTests(TempBank):
    def test_a_checked_batch_with_both_passes(self):
        questions = sample(1, 11)
        code, out = self.check(self.write(1, questions, "checked", passes(questions)))
        self.assertEqual(code, 0, out)
        self.assertIn("11 of 11 with a checker pass and a skeptic pass", out)

    def test_a_missing_skeptic_pass(self):
        questions = sample(1, 3)
        code, out = self.check(self.write(1, questions, "checked", passes(questions)[:1]))
        self.assertEqual(code, 1)
        self.assertIn("lack a checker pass and a skeptic pass", out)

    def test_the_same_model_twice_is_not_independent(self):
        questions = sample(1, 3)
        code, out = self.check(self.write(1, questions, "checked", passes(questions, skeptic="opus")))
        self.assertEqual(code, 1)
        self.assertIn("same model", out)

    def test_a_pass_on_an_old_rev_does_not_count(self):
        questions = sample(1, 3)
        checks = passes(questions)
        questions[1]["rev"] = 2
        code, out = self.check(self.write(1, questions, "checked", checks))
        self.assertEqual(code, 1)
        self.assertIn("current rev: b001-blood-01.", out)

    def test_a_rev_ahead_of_the_question(self):
        questions = sample(1, 3)
        code, out = self.check(self.write(1, questions, "draft", passes(questions, rev=2)))
        self.assertEqual(code, 1)
        self.assertIn("at rev 2, but the question is at rev 1", out)

    def test_an_unknown_id_in_the_checks(self):
        questions = sample(1, 3)
        checks = passes(questions)
        checks[0]["ids"]["b001-gi-09"] = 1
        code, out = self.check(self.write(1, questions, "draft", checks))
        self.assertEqual(code, 1)
        self.assertIn("b001-gi-09, which isn't in this batch", out)

    def test_an_unexpected_model_is_a_warning(self):
        questions = sample(1, 3)
        code, out = self.check(self.write(1, questions, "checked", passes(questions, checker="haiku")))
        self.assertEqual(code, 0, out)
        self.assertIn('ran on "haiku"', out)

    def test_a_draft_needs_no_passes(self):
        code, out = self.check(self.write(1, sample(1, 3)))
        self.assertEqual(code, 0, out)
        self.assertIn("0 of 3 with a checker pass", out)


class AcrossTheBankTests(TempBank):
    def test_a_repeated_id(self):
        self.write(1, sample(1, 2))
        code, out = self.check(self.write(2, [question("b001-hdev-01", concept="Another concept")]))
        self.assertEqual(code, 1)
        self.assertIn("The id b001-hdev-01 is used more than once", out)

    def test_a_repeated_concept(self):
        self.write(1, sample(1, 2))
        code, out = self.check(self.write(2, [question("b002-hdev-01", concept="CONCEPT of b001-hdev-01")]))
        self.assertEqual(code, 1)
        self.assertIn("share the concept", out)

    def test_a_retired_id(self):
        (self.root / "bank" / "retired.json").write_text('["b001-blood-01"]', encoding="utf-8")
        code, out = self.check(self.write(1, sample(1, 2)))
        self.assertEqual(code, 1)
        self.assertIn("b001-blood-01 is retired", out)

    def test_an_answer_in_another_explanation(self):
        first = question("b001-hdev-01", o=["Cyproheptadine", "Dantrolene", "Bromocriptine", "Naloxone", "Flumazenil"])
        second = question("b001-blood-01", x=EXPLANATION + " Cyproheptadine treats serotonin syndrome.")
        code, out = self.check(self.write(1, [first, second]))
        self.assertEqual(code, 0, out)
        self.assertIn('b001-hdev-01\'s answer "Cyproheptadine" appears in b001-blood-01\'s explanation', out)

    def test_the_same_answer_twice(self):
        options = ["Bradykinin", "Histamine", "Angiotensin II", "Endothelin-1", "Aldosterone"]
        code, out = self.check(self.write(1, [question("b001-hdev-01", o=options),
                                              question("b001-blood-01", o=list(options))]))
        self.assertIn("have the same correct answer", out)

    def test_similar_question_text(self):
        first = question("b001-hdev-01")
        second = question("b001-blood-01", q=first["q"].replace("45-year-old", "46-year-old"))
        code, out = self.check(self.write(1, [first, second]))
        self.assertIn("very similar question text", out)

    def test_one_file_check_reports_only_its_own_problems(self):
        first = self.write(1, sample(1, 2))
        second = self.write(2, [question("b002-hdev-01", concept="Shared by batches 2 and 3")])
        self.write(3, [question("b003-hdev-01", concept="Shared by batches 2 and 3")])
        self.assertEqual(self.check(first)[0], 0)
        self.assertEqual(self.check(second)[0], 1)
        code, out = self.tool("check", "--all")
        self.assertEqual(code, 1)
        self.assertIn("share the concept", out)


class CommandTests(TempBank):
    def test_plan_saves_the_next_batch(self):
        questions = sample(1, 11)
        self.write(1, questions, "checked", passes(questions))
        code, out = self.tool("plan")
        self.assertEqual(code, 0, out)
        plan = json.loads((self.root / "plans" / "batch-002.plan.json").read_text(encoding="utf-8"))
        self.assertEqual((plan["batch"], plan["file"], plan["size"]), (2, "bank/batches/batch-002.json", 40))
        self.assertEqual(sum(plan["counts"].values()), 40)
        self.assertEqual(len(plan["existing"]), 11)
        self.assertIn("Concept of b001-hdev-01", [item["concept"] for item in plan["existing"]])
        self.assertIn("Write the batch described in plans/batch-002.plan.json", out)

    def test_plan_dry_run_saves_nothing(self):
        code, out = self.tool("plan", "--dry-run")
        self.assertEqual(code, 0, out)
        self.assertIn("Batch 1: 40 questions", out)
        self.assertFalse((self.root / "plans").exists())

    def test_counts_shows_the_weak_topic_example(self):
        code, out = self.tool("counts", "--count", "40", "--scores", FIXTURE_SCORES)
        self.assertEqual(code, 0, out)
        self.assertIn(", ".join(f"{k} {n}" for k, n in FIXTURE_COUNTS.items()), out)
        self.assertEqual(self.tool("counts", "--count", "5")[0], 1)

    def test_stats(self):
        questions = sample(1, 11)
        self.write(1, questions, "checked", passes(questions))
        self.write(2, sample(2, 2))
        code, out = self.tool("stats")
        self.assertEqual(code, 0, out)
        self.assertIn("13 questions in 2 batch file(s): 11 checked, 2 draft.", out)


class BuildTests(TempBank):
    def make(self):
        checked = sample(1, 11)
        self.write(1, checked, "checked", passes(checked))
        self.write(2, sample(2, 3))  # a draft, which build leaves out
        return checked

    def load_js(self):
        text = (self.root / "docs" / "bank.js").read_text(encoding="utf-8")
        self.assertTrue(text.startswith(bt.GENERATED_NOTE))
        return json.loads(text.split("window.USMLE_BANK = ", 1)[1].rstrip().rstrip(";"))

    def test_build_writes_only_checked_questions(self):
        checked = self.make()
        code, out = self.tool("build")
        self.assertEqual(code, 0, out)
        bank = self.load_js()
        self.assertEqual([q["id"] for q in bank["questions"]], [q["id"] for q in checked])
        self.assertEqual(set(bank["questions"][0]), set(bt.APP_KEYS))
        self.assertEqual([s["key"] for s in bank["systems"]], KEYS)
        self.assertEqual(bank["retired"], [])

    def test_build_is_repeatable_and_verify_spots_changes(self):
        self.make()
        self.tool("build")
        js = self.root / "docs" / "bank.js"
        first = js.read_text(encoding="utf-8")
        self.assertEqual(self.tool("build", "--verify")[0], 0)
        self.tool("build")
        self.assertEqual(js.read_text(encoding="utf-8"), first)
        js.write_text(first.replace("First cause", "Changed cause", 1), encoding="utf-8")
        code, out = self.tool("build", "--verify")
        self.assertEqual(code, 1)
        self.assertIn("out of date", out)

    def test_the_version_follows_the_content(self):
        checked = self.make()
        self.tool("build")
        before = self.load_js()["version"]
        checked[0]["x"] = EXPLANATION + " Changed."
        checked[0]["rev"] = 2
        self.write(1, checked, "checked", passes(checked))
        self.tool("build")
        self.assertNotEqual(self.load_js()["version"], before)

    def test_build_updates_index_html(self):
        self.make()
        (self.root / "docs").mkdir()
        index = self.root / "docs" / "index.html"
        index.write_text('<script src="bank.js?v=old"></script>', encoding="utf-8")
        self.tool("build")
        self.assertIn(f'bank.js?v={self.load_js()["version"]}', index.read_text(encoding="utf-8"))
        self.assertEqual(self.tool("build", "--verify")[0], 0)
        index.write_text('<script src="bank.js?v=old"></script>', encoding="utf-8")
        code, out = self.tool("build", "--verify")
        self.assertEqual(code, 1)
        self.assertIn("doesn't load bank.js", out)

    def test_build_refuses_a_checked_batch_with_errors(self):
        questions = sample(1, 3)
        self.write(1, questions, "checked", passes(questions)[:1])
        code, out = self.tool("build")
        self.assertEqual(code, 1)
        self.assertIn("wasn't built", out)
        self.assertFalse((self.root / "docs" / "bank.js").exists())

    def test_nothing_to_build(self):
        self.write(1, sample(1, 3))
        code, out = self.tool("build")
        self.assertEqual(code, 1)
        self.assertIn("nothing to build", out)


class SelectFixtureTests(unittest.TestCase):
    def test_the_select_fixture_is_current(self):
        """tests/select.test.js checks docs/select.js against this file, so it must match bank_tool.py."""
        sys.path.insert(0, str(ROOT / "tests"))
        import make_select_fixture
        current = (ROOT / "tests" / "fixtures" / "select-parity.json").read_text(encoding="utf-8")
        self.assertEqual(make_select_fixture.fixture_text(), current, "Run python tests/make_select_fixture.py")

    def test_smoothed_score_keeps_70_percent_exact(self):
        right, total = bt.smoothed_score(0, 0)
        self.assertFalse(right / total < bt.WEAK)
        right, total = bt.smoothed_score(7, 10)
        self.assertFalse(right / total < bt.WEAK)
        self.assertEqual(bt.smoothed_score(0, 1), (210, 400))


class RealBankTests(unittest.TestCase):
    """The repository's own bank must always pass."""

    def test_check_all_passes(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = bt.main(["check", "--all"])
        self.assertEqual(code, 0, out.getvalue())

    def test_batches_are_in_the_layout(self):
        for path in bt.Bank(ROOT).batch_files():
            raw = path.read_text(encoding="utf-8")
            self.assertEqual(bt.dump_batch(json.loads(raw)), raw,
                             f"Run python tools/bank_tool.py format {path.as_posix()}")


if __name__ == "__main__":
    unittest.main()
