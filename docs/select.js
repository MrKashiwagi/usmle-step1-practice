/* How the app builds an exam: how many questions each system gets, and which questions.
 *
 * weightedShares and allocate follow weighted_shares and allocate in tools/bank_tool.py step for
 * step, adding things up in the same order, so both give the same counts. tests/select.test.js checks
 * this against cases that tools/bank_tool.py works out (tests/fixtures/select-parity.json).
 *
 * It runs in the browser (as window.Select) and in Node (for the tests).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Select = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var WEAK = 0.7;    // systems under 70% are weak
  var RECENT = 15;   // a system's score for the weak-topic rule uses its last 15 answers...
  var PRETEND = 3;   // ...plus 3 pretend answers at 70%, so one miss doesn't make a topic look very weak

  function keysOf(systems) {
    return systems.map(function (s) { return s.key; });
  }

  /* Each system's official weight as a share of 1. */
  function officialShares(systems) {
    var total = 0, shares = {};
    systems.forEach(function (s) { total += s.weight; });
    systems.forEach(function (s) { shares[s.key] = s.weight / total; });
    return shares;
  }

  /* The weak-topic rule. Every system starts at half its official weight. The other half goes to
     systems under 70%, in proportion to how far below 70% each one is, without taking any system past
     twice its official weight. Anything left goes to the other systems by weight. scores maps each
     system to [correct, total]; without scores, the shares are the official weights. */
  function weightedShares(systems, scores) {
    var keys = keysOf(systems);
    var official = officialShares(systems);
    if (!scores) return official;
    var shares = {}, gaps = {}, room = {}, active = [];
    keys.forEach(function (k) { shares[k] = official[k] / 2; });
    keys.forEach(function (k) {
      var ratio = scores[k][0] / scores[k][1];
      if (ratio < WEAK) {
        gaps[k] = WEAK - ratio;
        room[k] = 2 * official[k] - shares[k];
        active.push(k);
      }
    });
    var pool = 0.5;
    while (pool > 1e-12 && active.length) {
      var totalGap = 0, spill = 0, still = [];
      active.forEach(function (k) { totalGap += gaps[k]; });
      active.forEach(function (k) {
        var give = pool * gaps[k] / totalGap;
        if (give >= room[k]) {  // this system reaches twice its weight; pass the rest on
          shares[k] += room[k];
          spill += give - room[k];
        } else {
          shares[k] += give;
          room[k] -= give;
          still.push(k);
        }
      });
      active = still;
      pool = spill;
    }
    if (pool > 1e-12) {
      var others = keys.filter(function (k) { return !(k in gaps); });
      if (!others.length) others = keys.slice();
      var weight = 0;
      others.forEach(function (k) { weight += official[k]; });
      others.forEach(function (k) { shares[k] += pool * official[k] / weight; });
    }
    return shares;
  }

  /* Whole numbers that add up to total: round every value down, then give the leftover one at a time
     to the largest fractions. Ties go to the system that comes first. */
  function largestRemainder(raw, total, keys) {
    var counts = {}, sum = 0;
    keys.forEach(function (k) { counts[k] = Math.floor(raw[k] + 1e-9); sum += counts[k]; });
    var order = keys.map(function (k, i) { return { k: k, i: i, r: raw[k] - counts[k] }; });
    order.sort(function (a, b) { return (b.r - a.r) || (a.i - b.i); });
    for (var n = 0; n < total - sum; n++) counts[order[n].k] += 1;
    return counts;
  }

  /* Questions per system for one exam. Every system gets at least one, taken from the system with the
     most (the first one, on a tie), so that its score on the results page means something. */
  function allocate(shares, total, keys) {
    var raw = {};
    keys.forEach(function (k) { raw[k] = shares[k] * total; });
    var counts = largestRemainder(raw, total, keys);
    if (total >= keys.length) {
      keys.forEach(function (k) {
        if (counts[k] === 0) {
          var donor = keys[0];
          keys.forEach(function (j) { if (counts[j] > counts[donor]) donor = j; });
          counts[donor] -= 1;
          counts[k] = 1;
        }
      });
    }
    return counts;
  }

  /* A system's score for the weak-topic rule, as whole numbers so exactly 70% stays exactly 70%.
     Same as smoothed_score in tools/bank_tool.py. */
  function smoothed(right, answered) {
    return [100 * right + 70 * PRETEND, 100 * (answered + PRETEND)];
  }

  /* Each system's last RECENT answers, from a list of answers oldest first ({d, ok}). */
  function recentScores(answers, keys) {
    var per = {}, out = {};
    keys.forEach(function (k) { per[k] = []; });
    answers.forEach(function (a) { if (per[a.d]) per[a.d].push(a.ok ? 1 : 0); });
    keys.forEach(function (k) {
      var recent = per[k].slice(-RECENT);
      var right = 0;
      recent.forEach(function (x) { right += x; });
      out[k] = { right: right, answered: recent.length };
    });
    return out;
  }

  function weightingScores(answers, keys) {
    var recent = recentScores(answers, keys), scores = {};
    keys.forEach(function (k) { scores[k] = smoothed(recent[k].right, recent[k].answered); });
    return scores;
  }

  /* A small seeded random number generator, for repeatable tests. */
  function seeded(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffled(list, rng) {
    var out = list.slice();
    rng = rng || Math.random;
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }

  /* The order to show a question's options in: shuffled, unless its order is "fixed". */
  function optionOrder(question, rng) {
    var order = question.o.map(function (_, i) { return i; });
    return question.order === "fixed" ? order : shuffled(order, rng);
  }

  /* Build an exam.
     input.systems    [{key, weight}] in order
     input.questions  the bank's questions [{id, d, ...}]
     input.answers    every earlier answer to a current question, oldest first [{id, d, ok}]
     input.type       "random" or "weak"
     input.size       questions wanted (capped at the size of the bank)
     input.rng        optional random number generator
     Returns the question ids in exam order, the questions per system, and what had to give. */
  function planExam(input) {
    var keys = keysOf(input.systems);
    var rng = input.rng || Math.random;
    var size = Math.min(input.size, input.questions.length);
    var weak = input.type === "weak";
    var scores = weak ? weightingScores(input.answers, keys) : null;
    var shares = weightedShares(input.systems, scores);
    var planned = allocate(shares, size, keys);
    var weakKeys = scores ? keys.filter(function (k) { return scores[k][0] / scores[k][1] < WEAK; }) : [];

    // The last answer to each question, with its place in time.
    var last = {};
    input.answers.forEach(function (a, i) { last[a.id] = { ok: a.ok, at: i }; });

    // Each system's questions, best first: unseen (in random order), then missed, then the rest,
    // least recently seen first.
    var pools = {}, unseen = {};
    keys.forEach(function (k) { pools[k] = []; });
    shuffled(input.questions, rng).forEach(function (q) { if (pools[q.d]) pools[q.d].push(q); });
    keys.forEach(function (k) {
      var fresh = [], missed = [], rest = [];
      pools[k].forEach(function (q) {
        var seen = last[q.id];
        if (!seen) fresh.push(q);
        else if (!seen.ok) missed.push(q);
        else rest.push(q);
      });
      var oldestFirst = function (a, b) { return last[a.id].at - last[b.id].at; };
      missed.sort(oldestFirst);
      rest.sort(oldestFirst);
      pools[k] = fresh.concat(missed, rest);
      unseen[k] = fresh.length;
    });

    // 1. A system can't give more questions than it has. Its extra places go to the systems furthest
    //    below their share.
    var counts = {}, short = 0;
    keys.forEach(function (k) {
      counts[k] = Math.min(planned[k], pools[k].length);
      short += planned[k] - counts[k];
    });
    while (short > 0) {
      var best = null, bestGap = -Infinity;
      keys.forEach(function (k) {
        if (counts[k] >= pools[k].length) return;
        var gap = shares[k] * size - counts[k];
        if (gap > bestGap) { best = k; bestGap = gap; }
      });
      if (!best) break;
      counts[best] += 1;
      short -= 1;
    }

    // 2. On a weak-topic exam, a weak system that has run out of unseen questions hands its extra places
    //    to other weak systems that still have unseen ones. Only after that do questions repeat. A system
    //    keeps at least one place, so its score still means something.
    var moved = [];
    if (weak) {
      weakKeys.forEach(function (k) {
        while (counts[k] > unseen[k] && counts[k] > 1) {
          var to = null, spare = 0;
          weakKeys.forEach(function (j) {
            var room = unseen[j] - counts[j];
            if (j !== k && room > spare) { to = j; spare = room; }
          });
          if (!to) break;
          counts[k] -= 1;
          counts[to] += 1;
          moved.push({ from: k, to: to });
        }
      });
    }

    // 3. Take each system's best questions, then mix them all.
    var picks = [], repeats = {};
    keys.forEach(function (k) {
      picks = picks.concat(pools[k].slice(0, counts[k]));
      repeats[k] = Math.max(0, counts[k] - unseen[k]);
    });
    return {
      type: weak ? "weak" : "random",
      size: picks.length,
      counts: counts,
      planned: planned,
      shares: shares,
      weak: weakKeys,
      unseen: unseen,
      repeats: repeats,
      moved: moved,
      ids: shuffled(picks, rng).map(function (q) { return q.id; })
    };
  }

  return {
    WEAK: WEAK,
    RECENT: RECENT,
    PRETEND: PRETEND,
    officialShares: officialShares,
    weightedShares: weightedShares,
    largestRemainder: largestRemainder,
    allocate: allocate,
    smoothed: smoothed,
    recentScores: recentScores,
    weightingScores: weightingScores,
    seeded: seeded,
    shuffled: shuffled,
    optionOrder: optionOrder,
    planExam: planExam
  };
});
