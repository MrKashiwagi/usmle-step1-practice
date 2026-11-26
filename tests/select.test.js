/* Tests for docs/select.js.
 *
 * Run them either way:
 *   node tests/select.test.js
 *   python -m http.server 8765, then open http://localhost:8765/tests/select.test.html
 *
 * The parity cases in tests/fixtures/select-parity.json come from tools/bank_tool.py
 * (python tests/make_select_fixture.py), so the app and the tool must give the same counts.
 */
(function (root) {
  "use strict";
  var inNode = typeof module === "object" && module.exports && typeof require === "function";
  var Select = inNode ? require("../docs/select.js") : root.Select;
  var results = [];

  function test(name, fn) {
    try { fn(); results.push({ name: name, ok: true }); }
    catch (e) { results.push({ name: name, ok: false, why: e && e.message ? e.message : String(e) }); }
  }
  function eq(actual, expected, label) {
    var a = JSON.stringify(actual), b = JSON.stringify(expected);
    if (a !== b) throw new Error((label ? label + ": " : "") + a + " is not " + b);
  }
  function ok(value, label) { if (!value) throw new Error(label || "expected true"); }

  /* A small bank: n questions per system, ids like "a-1". */
  function bankOf(perSystem) {
    var qs = [];
    Object.keys(perSystem).forEach(function (k) {
      for (var i = 1; i <= perSystem[k]; i++) {
        qs.push({ id: k + "-" + i, d: k, order: "shuffle", o: ["A", "B", "C", "D", "E"], a: [0] });
      }
    });
    return qs;
  }
  function sum(counts) { return Object.keys(counts).reduce(function (s, k) { return s + counts[k]; }, 0); }

  function run(fixture) {
    var systems = fixture.systems, keys = systems.map(function (s) { return s.key; });

    test("every parity case gives the same counts as tools/bank_tool.py (" + fixture.cases.length + " cases)", function () {
      fixture.cases.forEach(function (c, n) {
        var scores = null;
        if (c.scores) scores = c.scores;
        if (c.recent) {
          scores = {};
          keys.forEach(function (k) { scores[k] = Select.smoothed(c.recent[k][0], c.recent[k][1]); });
        }
        eq(Select.allocate(Select.weightedShares(systems, scores), c.size, keys), c.counts, "case " + (n + 1));
      });
    });

    test("the hand-checked weak-topic example", function () {
      var scores = { hdev: [1, 1], blood: [2, 4], neuro: [2, 5], msk: [4, 4], cardio: [3, 4], resp: [4, 5], gi: [1, 3],
        repro: [4, 5], multi: [3, 4], biostat: [2, 2], social: [3, 3] };
      eq(Select.allocate(Select.weightedShares(systems, scores), 40, keys),
        { hdev: 1, blood: 9, neuro: 9, msk: 2, cardio: 2, resp: 3, gi: 6, repro: 3, multi: 2, biostat: 1, social: 2 });
    });

    test("a topic's score uses its last 15 answers plus 3 pretend answers at 70%", function () {
      var answers = [];
      for (var i = 0; i < 5; i++) answers.push({ id: "old" + i, d: "blood", ok: false });
      for (var j = 0; j < 15; j++) answers.push({ id: "new" + j, d: "blood", ok: true });
      eq(Select.recentScores(answers, keys).blood, { right: 15, answered: 15 });
      eq(Select.weightingScores(answers, keys).blood, [1710, 1800]);
      eq(Select.weightingScores(answers, keys).gi, [210, 300], "no answers");
    });

    test("no answers counts as exactly 70%, which isn't weak", function () {
      var s = Select.smoothed(0, 0);
      ok(!(s[0] / s[1] < Select.WEAK), "a topic with no answers must not be weak");
      var miss = Select.smoothed(0, 1);
      eq(miss, [210, 400]);
      ok(miss[0] / miss[1] > 0.5, "one miss is 52.5%, not 0%");
    });

    test("a random exam follows the official counts and never repeats a question", function () {
      var per = {};
      keys.forEach(function (k) { per[k] = 10; });
      var p = Select.planExam({ systems: systems, questions: bankOf(per), answers: [], type: "random", size: 40, rng: Select.seeded(1) });
      eq(p.counts, Select.allocate(Select.officialShares(systems), 40, keys));
      eq(p.ids.length, 40);
      var seen = {};
      p.ids.forEach(function (id) { ok(!seen[id], id + " twice"); seen[id] = true; });
    });

    test("the exam is never larger than the bank", function () {
      var per = {};
      keys.forEach(function (k) { per[k] = 2; });
      var p = Select.planExam({ systems: systems, questions: bankOf(per), answers: [], type: "random", size: 40, rng: Select.seeded(2) });
      eq(p.ids.length, 22);
      eq(sum(p.counts), 22);
    });

    var two = [{ key: "a", weight: 1 }, { key: "b", weight: 1 }];

    test("unseen questions come first, then missed ones, then the least recently seen", function () {
      var questions = bankOf({ a: 4, b: 4 });
      var answers = [
        { id: "a-1", d: "a", ok: true },   // seen longest ago, right
        { id: "a-2", d: "a", ok: false },  // missed
        { id: "a-4", d: "a", ok: true }    // seen most recently, right
      ];
      var p = Select.planExam({ systems: two, questions: questions, answers: answers, type: "random", size: 2, rng: Select.seeded(3) });
      ok(p.ids.indexOf("a-3") >= 0, "the unseen a-3 first");
      p = Select.planExam({ systems: two, questions: questions, answers: answers, type: "random", size: 4, rng: Select.seeded(3) });
      ok(p.ids.indexOf("a-3") >= 0 && p.ids.indexOf("a-2") >= 0, "then the missed a-2");
      eq(p.repeats.a, 1);
      p = Select.planExam({ systems: two, questions: questions, answers: answers, type: "random", size: 6, rng: Select.seeded(3) });
      ok(p.ids.indexOf("a-1") >= 0 && p.ids.indexOf("a-4") < 0, "then a-1, seen longer ago than a-4");
    });

    test("a system with too few questions passes its places on", function () {
      var p = Select.planExam({ systems: two, questions: bankOf({ a: 1, b: 9 }), answers: [], type: "random", size: 6, rng: Select.seeded(4) });
      eq(p.counts, { a: 1, b: 5 });
      eq(p.planned, { a: 3, b: 3 });
    });

    test("a weak topic out of unseen questions takes unseen ones from other weak topics, then repeats", function () {
      var three = [{ key: "a", weight: 1 }, { key: "b", weight: 1 }, { key: "c", weight: 1 }];
      var questions = bankOf({ a: 6, b: 6, c: 6 });
      var answers = [];
      for (var i = 1; i <= 5; i++) answers.push({ id: "a-" + i, d: "a", ok: false });  // a: 5 of 6 seen, all missed
      answers.push({ id: "b-1", d: "b", ok: false });                                  // b: weak, 5 unseen left
      answers.push({ id: "c-1", d: "c", ok: true });                                   // c: strong
      var p = Select.planExam({ systems: three, questions: questions, answers: answers, type: "weak", size: 12, rng: Select.seeded(5) });
      eq(p.weak, ["a", "b"]);
      ok(p.moved.length > 0, "a should hand places to b");
      p.moved.forEach(function (m) { eq([m.from, m.to], ["a", "b"]); });
      eq(p.repeats.b, 0, "b's places are all unseen");
      eq(p.repeats.a, p.counts.a - 1, "a uses its one unseen question before repeating");
      ok(p.ids.indexOf("a-6") >= 0, "a's unseen question is in");
      eq(p.ids.length, 12);
    });

    test("a weak topic with no unseen questions keeps one place, filled by a repeat", function () {
      var three = [{ key: "a", weight: 1 }, { key: "b", weight: 1 }, { key: "c", weight: 1 }];
      var questions = bankOf({ a: 1, b: 9, c: 9 });
      var answers = [{ id: "a-1", d: "a", ok: false }, { id: "b-1", d: "b", ok: false }, { id: "c-1", d: "c", ok: true }];
      var p = Select.planExam({ systems: three, questions: questions, answers: answers, type: "weak", size: 9, rng: Select.seeded(7) });
      eq(p.counts.a, 1);
      eq(p.repeats.a, 1);
      ok(p.ids.indexOf("a-1") >= 0, "the missed a-1 comes back");
    });

    test("option order: shuffled unless fixed", function () {
      var q = { o: ["10%", "20%", "30%", "40%", "50%"], order: "fixed" };
      eq(Select.optionOrder(q, Select.seeded(6)), [0, 1, 2, 3, 4]);
      q.order = "shuffle";
      var order = Select.optionOrder(q, Select.seeded(6));
      eq(order.slice().sort(), [0, 1, 2, 3, 4]);
      eq(Select.optionOrder(q, Select.seeded(6)), order, "the same seed gives the same order");
    });

    var failed = results.filter(function (r) { return !r.ok; });
    var lines = results.map(function (r) { return (r.ok ? "ok    " : "FAIL  ") + r.name + (r.ok ? "" : "\n      " + r.why); });
    lines.push("", failed.length ? failed.length + " of " + results.length + " tests failed." : "All " + results.length + " tests passed.");
    return { failed: failed.length, text: lines.join("\n") };
  }

  if (inNode) {
    var fs = require("fs"), path = require("path");
    var fixture = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "select-parity.json"), "utf8"));
    var outcome = run(fixture);
    console.log(outcome.text);
    process.exitCode = outcome.failed ? 1 : 0;
  } else {
    fetch("fixtures/select-parity.json").then(function (r) { return r.json(); }).then(function (fixture) {
      var outcome = run(fixture);
      document.getElementById("out").textContent = outcome.text;
      document.title = outcome.failed ? "FAIL: select.js tests" : "PASS: select.js tests";
    }).catch(function (e) {
      document.getElementById("out").textContent = "Couldn't load the fixture: " + e + "\nServe the repository over http, such as python -m http.server 8765.";
      document.title = "FAIL: select.js tests";
    });
  }
})(this);
