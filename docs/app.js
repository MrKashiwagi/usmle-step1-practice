/* USMLE Step 1 practice exams: the page. It builds each exam from the bank in bank.js using the rules
 * in select.js, and keeps all progress in this browser (one localStorage key). Nothing is sent anywhere.
 */
(function () {
  "use strict";

  var app = document.getElementById("app");
  var BANK = window.USMLE_BANK;
  var SEL = window.Select;
  if (!app) return;
  if (!BANK || !SEL || !BANK.questions || !BANK.questions.length) {
    app.innerHTML = '<main class="wrap"><p class="empty">The question bank didn\'t load. Reload the page to try again.</p></main>';
    return;
  }

  /* ---------- settings ---------- */
  var REPO = "";  // the GitHub repository, such as "owner/name". Left empty, it's worked out on GitHub Pages.
  var LS_KEY = "usmle-step1-practice";
  var STORE_V = 1;
  var SECONDS_PER_QUESTION = 90;
  var SIZES = [20, 40];
  var LETTERS = "ABCDE";
  var WEAK = SEL.WEAK;

  var SYSTEMS = BANK.systems;
  var KEYS = SYSTEMS.map(function (s) { return s.key; });
  var SYS = {};
  SYSTEMS.forEach(function (s) { SYS[s.key] = s; });
  var SHORT = { hdev: "Development", blood: "Blood & immune", neuro: "Nervous & behavior", msk: "MSK & skin",
    cardio: "Cardiovascular", resp: "Respiratory & renal", gi: "GI", repro: "Reproductive & endocrine",
    multi: "Multisystem", biostat: "Biostatistics", social: "Communication" };
  var QS = BANK.questions;
  var QBY = {};
  QS.forEach(function (q) { QBY[q.id] = q; });

  var MODES = {
    timed: { name: "Timed exam", note: "90 seconds a question. Results at the end.", tag: "Timed", timed: true, study: false },
    study: { name: "Study mode", note: "No clock. Check each answer as you go.", tag: "Study mode", timed: false, study: true }
  };
  var TYPES = {
    random: { name: "Random", note: "Each topic gets its official share.", label: "Random" },
    weak: { name: "Focus on my weak topics", note: "More from topics where you score under 70%.", label: "Weak topics" }
  };

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pctExact(c, t) { return t ? (c / t) * 100 : 0; }
  function pct(c, t) { return Math.round(pctExact(c, t)); }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function shortName(k) { return SHORT[k] || SYS[k].name; }
  function deltaChip(diff) {
    var d = Math.round(diff);
    var cls = d > 0 ? "up" : d < 0 ? "down" : "";
    var txt = d > 0 ? "+" + d + " pts" : d < 0 ? "−" + Math.abs(d) + " pts" : "±0 pts";
    return '<span class="delta ' + cls + '">' + txt + "</span>";
  }
  function fmtClock(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    var m = Math.floor(s / 60), r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }
  function fmtSpent(ms) {
    var m = Math.round(ms / 60000);
    if (m < 1) return "under a minute";
    if (m < 60) return m + " min";
    return Math.floor(m / 60) + " h " + (m % 60) + " min";
  }
  function fmtDate(ms) {
    try { return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }); }
    catch (e) { return ""; }
  }
  function isInt(x, min) { return typeof x === "number" && x % 1 === 0 && x >= (min || 0); }
  function asObject(x) { return x && typeof x === "object" && !Array.isArray(x) ? x : {}; }
  var ICON = {
    flag: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 1.5v13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path class="cloth" d="M3.5 2.5h8.5l-1.9 3 1.9 3H3.5z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    grid: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2h4v4H2zM10 2h4v4h-4zM2 10h4v4H2zM10 10h4v4h-4z" fill="currentColor"/></svg>',
    clock: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.6V8l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    left: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    right: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  ICON.check = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor" opacity="0.18"/><path d="m7 12.5 3.4 3.4L17.2 9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  ICON.cross = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor" opacity="0.18"/><path d="m8.2 8.2 7.6 7.6M15.8 8.2l-7.6 7.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';

  /* One line drawing per topic, on a 24 by 24 grid */
  var TOPIC_ART = {
    hdev: '<circle cx="12" cy="12" r="9.4"/><circle cx="9" cy="9.2" r="3.1"/><circle cx="15.2" cy="9.4" r="3.1"/><circle cx="8.8" cy="15.2" r="3.1"/><circle cx="15" cy="15.4" r="3.1"/>',
    blood: '<path d="M12 3c3.6 4.2 6.2 7.6 6.2 11a6.2 6.2 0 0 1-12.4 0c0-3.4 2.6-6.8 6.2-11z"/><path d="M9 14.2a3 3 0 0 0 2.6 2.9"/>',
    neuro: '<circle cx="9" cy="9" r="3.2"/><path d="M9 5.8V2.6M5.8 9H2.6M6.7 6.7 4.2 4.2M11.4 6.7l2.4-2.4M6.7 11.4l-2.4 2.4M11.3 11.3l6.9 6.9M18.2 18.2l3.4-.6M18.2 18.2l-.6 3.4"/>',
    msk: '<path transform="rotate(-45 12 12)" d="M7 10.4h10a2.6 2.6 0 1 1 3 1.6 2.6 2.6 0 1 1-3 1.6H7a2.6 2.6 0 1 1-3-1.6 2.6 2.6 0 1 1 3-1.6z"/>',
    cardio: '<path d="M12 20.6S3.4 15.6 3.4 9.4A4.7 4.7 0 0 1 12 6.7a4.7 4.7 0 0 1 8.6 2.7c0 6.2-8.6 11.2-8.6 11.2z"/><path d="M7 12h2.3l1.4-2.9 2.2 4.9 1.3-2H17"/>',
    resp: '<path d="M12 3v6.6M12 9.6l-2.6 2.2M12 9.6l2.6 2.2"/><path d="M8.6 6.9c-3 .9-5.6 5.4-5.6 9.7 0 2.7 1 3.8 2.9 3.4 2.2-.4 3.6-1.4 3.6-3.7V7.8c0-.8-.3-1.1-.9-.9zM15.4 6.9c3 .9 5.6 5.4 5.6 9.7 0 2.7-1 3.8-2.9 3.4-2.2-.4-3.6-1.4-3.6-3.7V7.8c0-.8.3-1.1.9-.9z"/>',
    gi: '<path d="M8.6 3v5c0 3-1.1 4.8-5.2 5.3M12 3v2.5c1-1.1 2.2-1.7 3.6-1.7 3.1 0 5 2.8 5 6.8 0 6.1-4.1 10.2-9.9 10.2-2.9 0-4.9-.9-7.3-2.9"/>',
    repro: '<circle cx="10.6" cy="12.2" r="4.8"/><path d="m14.1 8.7 5.4-5.4M15.4 3.2h4.2v4.2M10.6 17v5M8.2 19.6H13"/>',
    multi: '<circle cx="12" cy="5.2" r="2.7"/><circle cx="5.2" cy="17.6" r="2.7"/><circle cx="18.8" cy="17.6" r="2.7"/><path d="m10.7 7.6-4.2 7.6M13.3 7.6l4.2 7.6M7.9 17.6h8.2"/>',
    biostat: '<path d="M3.6 3.6v16.8h16.8M8.4 16.4v-3.8M12.6 16.4V8.2M16.8 16.4v-6"/>',
    social: '<path d="M5.6 3.8h8.6a2.6 2.6 0 0 1 2.6 2.6v3.8a2.6 2.6 0 0 1-2.6 2.6H9.4L5.6 16v-3.2A2.6 2.6 0 0 1 3 10.2V6.4a2.6 2.6 0 0 1 2.6-2.6z"/><path d="M19.6 9.2A2.6 2.6 0 0 1 21 11.5V15a2.6 2.6 0 0 1-2.2 2.6v3l-3.6-2.9h-3.4"/>'
  };
  function topicIcon(k) {
    return '<svg class="tico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      (TOPIC_ART[k] || '<circle cx="12" cy="12" r="8"/>') + "</svg>";
  }
  var SLIDE = '<img class="field" src="cells.svg" alt="" width="400" height="400">';

  /* ---------- saved progress ---------- */
  function blank() {
    return { v: STORE_V, prefs: { size: SIZES[0], mode: "timed", type: "random" }, history: [], exam: null };
  }
  var storageOk = (function () {
    try { localStorage.setItem(LS_KEY + "-probe", "1"); localStorage.removeItem(LS_KEY + "-probe"); return true; }
    catch (e) { return false; }
  })();
  var readOnly = false, warnedFull = false;
  var notices = [];

  /* Saved progress from an older version is lifted one version at a time, so nothing is lost when the
     format changes. Version 1 is the first. When the format changes, raise STORE_V and add a step here,
     such as: if (raw.v === 1) raw = fromVersion1(raw); */
  function migrate(raw) {
    if (!raw || typeof raw !== "object" || typeof raw.v !== "number") return null;
    if (raw.v > STORE_V) return { newer: true };
    return raw;
  }

  function validOrder(order, n) {
    if (!Array.isArray(order) || order.length !== n) return false;
    var seen = {};
    return order.every(function (i) {
      if (!isInt(i) || i >= n || seen[i]) return false;
      seen[i] = true;
      return true;
    });
  }
  function cleanAnswer(a) {
    if (!a || typeof a.id !== "string" || !isInt(a.rev, 1) || typeof a.d !== "string") return null;
    return { id: a.id, rev: a.rev, d: a.d, ok: a.ok === true };
  }
  function cleanRecord(h) {
    if (!h || typeof h.id !== "string" || !TYPES[h.type] || !MODES[h.mode] || !isInt(h.at, 1) ||
        !isInt(h.c) || !isInt(h.t, 1) || h.c > h.t || !Array.isArray(h.answers)) return null;
    return { id: h.id, type: h.type, mode: h.mode, at: h.at, c: h.c, t: h.t, timeUp: h.timeUp === true,
      answers: h.answers.map(cleanAnswer).filter(Boolean) };
  }
  function cleanExam(e) {
    if (!e || typeof e.id !== "string" || !TYPES[e.type] || !MODES[e.mode] || !Array.isArray(e.qids)) return null;
    if (e.phase !== "exam" && e.phase !== "done") return null;
    var revs = asObject(e.revs), perm = asObject(e.perm), ans = asObject(e.ans), flag = asObject(e.flag),
      checked = asObject(e.checked);
    var ex = { id: e.id, type: e.type, mode: e.mode, phase: e.phase, qids: [], revs: {}, perm: {}, idx: 0, ans: {},
      flag: {}, checked: {}, limit: 0, remaining: 0, elapsed: Math.max(0, Number(e.elapsed) || 0),
      startedAt: Number(e.startedAt) || Date.now(), finishedAt: Number(e.finishedAt) || null, timeUp: e.timeUp === true };
    e.qids.forEach(function (id) {
      if (typeof id !== "string" || ex.revs[id] || !isInt(revs[id], 1)) return;
      var n = QBY[id] ? QBY[id].o.length : 5;
      ex.qids.push(id);
      ex.revs[id] = revs[id];
      ex.perm[id] = validOrder(perm[id], n) ? perm[id].slice() : n === 5 ? [0, 1, 2, 3, 4] : QBY[id].o.map(function (_, i) { return i; });
      if (isInt(ans[id]) && ans[id] < n) ex.ans[id] = ans[id];
      if (flag[id] === true) ex.flag[id] = true;
      if (checked[id] === true && id in ex.ans) ex.checked[id] = true;
    });
    if (!ex.qids.length) return null;
    ex.idx = Math.min(ex.qids.length - 1, Math.max(0, Math.floor(Number(e.idx) || 0)));
    ex.limit = isInt(e.limit, 1) ? e.limit : ex.qids.length * SECONDS_PER_QUESTION * 1000;
    var left = Number(e.remaining);
    ex.remaining = isFinite(left) ? Math.min(ex.limit, Math.max(0, left)) : ex.limit;
    return ex;
  }
  function cleanStore(raw) {
    var s = blank(), prefs = asObject(raw.prefs), seen = {};
    if (SIZES.indexOf(prefs.size) >= 0) s.prefs.size = prefs.size;
    if (MODES[prefs.mode]) s.prefs.mode = prefs.mode;
    if (TYPES[prefs.type]) s.prefs.type = prefs.type;
    (Array.isArray(raw.history) ? raw.history : []).forEach(function (h) {
      var r = cleanRecord(h);
      if (r && !seen[r.id]) { seen[r.id] = true; s.history.push(r); }
    });
    s.history.sort(function (a, b) { return a.at - b.at; });
    s.exam = cleanExam(raw.exam);
    return s;
  }

  function load() {
    if (!storageOk) {
      notices.push("This browser isn't letting the page save anything, so your progress will be lost when you close it. Use Export progress to keep a copy.");
      return blank();
    }
    var text = null, parsed = null;
    try { text = localStorage.getItem(LS_KEY); } catch (e) { text = null; }
    if (!text) return blank();
    try { parsed = JSON.parse(text); } catch (e) { parsed = null; }
    var lifted = migrate(parsed);
    if (lifted && lifted.newer) {
      readOnly = true;
      notices.push("Your progress was saved by a newer version of this page. Reload the page to get that version. Until then, nothing you do here is saved.");
      return blank();
    }
    if (!lifted) {
      try { localStorage.setItem(LS_KEY + "-unreadable", text); } catch (e) {}
      notices.push("Your saved progress couldn't be read, so the page started fresh. A copy of the old data was kept in this browser.");
      return blank();
    }
    return cleanStore(lifted);
  }
  function save() {
    if (!storageOk || readOnly) return;
    try { localStorage.setItem(LS_KEY, JSON.stringify(STORE)); }
    catch (e) {
      if (!warnedFull) {
        warnedFull = true;
        toast("Couldn't save your progress. The browser's storage may be full, so use Export progress to keep a copy.");
      }
    }
  }

  /* Answers to questions that were corrected (a new rev) or removed since they were answered don't count
     any more. Returns true if anything changed. */
  function isCurrent(id, rev) { var q = QBY[id]; return !!q && q.rev === rev; }
  function reconcile(store) {
    var changed = false, dropped = 0;
    store.history.forEach(function (h) {
      var keep = h.answers.filter(function (a) { return isCurrent(a.id, a.rev); });
      dropped += h.answers.length - keep.length;
      h.answers = keep;
    });
    if (dropped) {
      changed = true;
      notices.push(plural(dropped, "answer was", "answers were") + " dropped from your topic scores, because " +
        (dropped === 1 ? "its question was" : "those questions were") + " corrected or removed after you answered.");
    }
    var ex = store.exam;
    if (ex) {
      var gone = ex.qids.filter(function (id) { return !isCurrent(id, ex.revs[id]); });
      if (gone.length) {
        changed = true;
        var at = ex.qids[ex.idx];
        ex.qids = ex.qids.filter(function (id) { return isCurrent(id, ex.revs[id]); });
        gone.forEach(function (id) { delete ex.revs[id]; delete ex.perm[id]; delete ex.ans[id]; delete ex.flag[id]; delete ex.checked[id]; });
        notices.push(plural(gone.length, "question was", "questions were") + " taken out of your " +
          (ex.phase === "exam" ? "exam in progress" : "last exam") + ", because " + (gone.length === 1 ? "it was" : "they were") +
          " corrected or removed.");
        if (!ex.qids.length) store.exam = null;
        else ex.idx = ex.qids.indexOf(at) >= 0 ? ex.qids.indexOf(at) : Math.min(ex.idx, ex.qids.length - 1);
      }
    }
    return changed;
  }

  var STORE = load();
  if (reconcile(STORE)) save();

  /* ---------- what the history says ---------- */
  function answerLog() {
    var log = [];
    STORE.history.forEach(function (h) { h.answers.forEach(function (a) { log.push(a); }); });
    return log;
  }
  function hasAnswers() {
    return STORE.history.some(function (h) { return h.answers.length > 0; });
  }
  /* Each system's score over all exams, counting only the first time each question was answered. */
  function firstAttempts() {
    var seen = {}, per = {};
    KEYS.forEach(function (k) { per[k] = { c: 0, t: 0 }; });
    answerLog().forEach(function (a) {
      if (seen[a.id] || !per[a.d]) return;
      seen[a.id] = true;
      per[a.d].t += 1;
      if (a.ok) per[a.d].c += 1;
    });
    return per;
  }
  function sizes() {
    var list = SIZES.filter(function (n) { return n <= QS.length; });
    return list.length ? list : [QS.length];
  }
  function plan(type, size) {
    return SEL.planExam({ systems: SYSTEMS, questions: QS, answers: answerLog(), type: type, size: size });
  }
  function recordFor(id) {
    for (var i = STORE.history.length - 1; i >= 0; i--) if (STORE.history[i].id === id) return STORE.history[i];
    return null;
  }

  /* ---------- the exam in progress ---------- */
  function ex() { return STORE.exam; }
  function examQ(i) { return QBY[ex().qids[i]]; }
  function total() { return ex().qids.length; }
  function picked(q) { var a = ex().ans[q.id]; return typeof a === "number" ? a : -1; }
  function answered(q) { return picked(q) >= 0; }
  function correct(q) { return picked(q) === q.a[0]; }
  function tally() {
    var e = ex(), done = 0, flagged = 0;
    e.qids.forEach(function (id) { if (picked(QBY[id]) >= 0) done++; if (e.flag[id]) flagged++; });
    return { answered: done, flagged: flagged, open: e.qids.length - done };
  }

  var startSize = sizes();
  var ui = {
    view: STORE.exam && STORE.exam.phase === "exam" ? "exam" : "start",
    sheet: null, confirm: null, filter: "wrong", dom: "all",
    type: STORE.prefs.type === "weak" && hasAnswers() ? "weak" : "random",
    size: startSize.indexOf(STORE.prefs.size) >= 0 ? STORE.prefs.size : startSize[0],
    mode: STORE.prefs.mode
  };

  /* ---------- clock ---------- */
  var clock = null, last = 0, sinceSave = 0;
  function startClock() {
    stopClock();
    last = Date.now();
    clock = setInterval(tick, 1000);
  }
  function stopClock() { if (clock) { clearInterval(clock); clock = null; } }
  function tick() {
    var now = Date.now(), dt = now - last, e = ex();
    last = now;
    if (!e || e.phase !== "exam" || ui.view !== "exam" || document.hidden) return;
    if (dt > 5000 || dt < 0) dt = 1000;
    e.elapsed += dt;
    if (MODES[e.mode].timed) {
      e.remaining = Math.max(0, e.remaining - dt);
      paintClock();
      if (e.remaining <= 0) { finish(true); return; }
    }
    sinceSave += dt;
    if (sinceSave >= 5000) { sinceSave = 0; save(); }
  }
  function paintClock() {
    var el = document.getElementById("clock");
    if (!el) return;
    el.lastChild.textContent = fmtClock(ex().remaining);
    el.classList.toggle("low", ex().remaining < 5 * 60 * 1000);
  }
  document.addEventListener("visibilitychange", function () {
    last = Date.now();
    if (document.hidden) save();
  });
  window.addEventListener("pagehide", save);

  /* With the page open in two tabs, each tab takes up what the other saves, so a tab with an older copy
     never writes over newer progress when it's hidden or closed. */
  window.addEventListener("storage", function (ev) {
    if (ev.key !== LS_KEY || readOnly) return;
    var next = blank();
    if (ev.newValue) {
      var parsed = null;
      try { parsed = JSON.parse(ev.newValue); } catch (err) { parsed = null; }
      var lifted = migrate(parsed);
      if (!lifted || lifted.newer) return;
      next = cleanStore(lifted);
    }
    STORE = next;
    reconcile(STORE);
    var e = ex();
    if (!(e && e.phase === "exam")) stopClock();
    ui.sheet = null;
    ui.confirm = null;
    render(false);
  });

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg, ms) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, ms || 3200);
  }

  /* ---------- feedback form ---------- */
  var FEEDBACK_URL = "https://docs.google.com/forms/d/e/1FAIpQLSfRsXDN96vJXy42zhOAYjrJ5Y39S5VD6It6qfkK7FFRAMO-Qg/viewform";
  function feedbackLink(text, cls) {
    return '<a' + (cls ? ' class="' + cls + '"' : "") + ' href="' + esc(FEEDBACK_URL) + '" target="_blank" rel="noopener noreferrer">' + text + "</a>";
  }
  function feedbackPanel() {
    return '<section class="panel" aria-labelledby="fb-h"><h2 class="sec-title" id="fb-h">How realistic was this exam?</h2>' +
      '<p class="note">If you\'re a medical student, your feedback helps make these questions better. The form takes about 5 minutes and doesn\'t ask for your name or email. It opens in Google Forms, and this page doesn\'t send it your answers or scores.</p>' +
      '<div class="row-actions">' + feedbackLink("Give feedback", "btn") + "</div></section>";
  }

  /* ---------- reporting a problem ---------- */
  function repoName() {
    if (REPO) return REPO;
    var host = location.hostname;
    if (!/\.github\.io$/i.test(host)) return "";
    var owner = host.split(".")[0];
    var first = location.pathname.split("/")[1] || "";
    return owner + "/" + (first && first.indexOf(".") < 0 ? first : owner + ".github.io");
  }
  function reportText(q) {
    var start = q.q.length > 90 ? q.q.slice(0, 90).replace(/\s+\S*$/, "") + "…" : q.q;
    return "Question: " + q.id + " (rev " + q.rev + ")\n" +
      "Topic: " + SYS[q.d].name + "\n" +
      "It starts: \"" + start + "\"\n\n" +
      "What's wrong (please say why, and give a source if you can):\n";
  }
  /* Opens the issue form in .github/ISSUE_TEMPLATE/question-problem.yml with its first boxes filled in. */
  function issueUrl(q) {
    var repo = repoName();
    if (!repo) return "";
    var fields = { template: "question-problem.yml", title: "Problem with " + q.id + " (rev " + q.rev + ")",
      question: q.id, rev: String(q.rev), topic: SYS[q.d].name };
    return "https://github.com/" + repo + "/issues/new?" + Object.keys(fields).map(function (k) {
      return k + "=" + encodeURIComponent(fields[k]);
    }).join("&");
  }
  function reportRow(q) {
    var url = issueUrl(q);
    return '<p class="report">' +
      (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Report a problem with this question</a>'
           : "<span>Found a problem with this question?</span>") +
      '<button type="button" class="linkish" data-act="copy-report" data-id="' + esc(q.id) + '">Copy report</button></p>';
  }
  function copyText(text, done) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      done(ok);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    } else fallback();
  }

  /* ---------- views ---------- */
  function noticesHtml() {
    return notices.map(function (text, i) {
      return '<div class="notice" role="status"><p>' + esc(text) + '</p><button type="button" class="linkish" data-act="dismiss" data-i="' + i + '">Dismiss</button></div>';
    }).join("");
  }
  function choice(name, value, checked, title, note, disabled) {
    return '<label class="choice"><input type="radio" name="' + name + '" value="' + value + '"' + (checked ? " checked" : "") +
      (disabled ? " disabled" : "") + '><span class="choice-body"><span class="choice-name">' + esc(title) +
      '</span><span class="choice-note">' + esc(note) + "</span></span></label>";
  }
  function planNotes(p, wanted) {
    var out = [];
    if (p.size < wanted) out.push("The bank has " + QS.length + " questions, so this exam has " + p.size + ".");
    var from = {};
    p.moved.forEach(function (m) {
      from[m.from] = from[m.from] || {};
      from[m.from][m.to] = (from[m.from][m.to] || 0) + 1;
    });
    Object.keys(from).forEach(function (k) {
      var to = from[k], n = 0;
      Object.keys(to).forEach(function (j) { n += to[j]; });
      out.push(shortName(k) + " is running out of new questions, so " + plural(n, "of its places goes", "of its places go") +
        " to other weak topics: " + Object.keys(to).map(function (j) { return shortName(j) + " " + to[j]; }).join(", ") + ".");
    });
    var repeats = KEYS.filter(function (k) { return p.repeats[k] > 0; }), r = 0;
    repeats.forEach(function (k) { r += p.repeats[k]; });
    if (r) {
      var names = repeats.map(shortName);
      var list = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0];
      out.push(plural(r, "question is a repeat", "questions are repeats") + ", because " + list +
        (names.length === 1 ? " doesn't" : " don't") + " have enough new questions left. Questions you missed come back first.");
    }
    return out.length ? '<ul class="fineprint">' + out.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" : "";
  }
  function previewPanel(p) {
    var recent = ui.type === "weak" ? SEL.recentScores(answerLog(), KEYS) : null;
    var rows = KEYS.map(function (k) {
      var n = p.counts[k], weak = p.weak.indexOf(k) >= 0, sub, r = recent && recent[k];
      if (!recent) sub = '<span class="t-sub dots" aria-hidden="true">' + new Array(n + 1).join("<i></i>") + "</span>";
      else if (!r.answered) sub = '<span class="t-sub">no answers yet</span>';
      else {
        sub = '<span class="t-sub"><span class="bar" aria-hidden="true"><span data-w="' + pct(r.right, r.answered) + '"></span></span>' +
          pct(r.right, r.answered) + "% (" + r.right + "/" + r.answered + ")</span>";
      }
      return '<li class="topic' + (weak ? " weak" : "") + '" title="' + esc(SYS[k].name) + '">' + topicIcon(k) +
        '<span class="t-name">' + esc(shortName(k)) + (weak ? ' <span class="chip weak">Weak</span>' : "") + "</span>" + sub +
        '<span class="t-n">' + n + '<span class="sr-only"> ' + (n === 1 ? "question" : "questions") + "</span></span></li>";
    }).join("");
    return '<section class="panel" aria-labelledby="dom-h">' +
      '<div class="sec-head"><h2 class="sec-title" id="dom-h">Where the questions go</h2><span class="hint">' +
      (recent ? "recent score → questions" : "questions per topic") + "</span></div>" +
      '<ol class="topics">' + rows + "</ol>" +
      (recent ? '<p class="note">Recent scores use each topic\'s last ' + SEL.RECENT + " answers.</p>" : "") +
      planNotes(p, ui.size) + "</section>";
  }
  function chooser() {
    var canWeak = hasAnswers();
    var types = choice("type", "random", ui.type === "random", TYPES.random.name, TYPES.random.note) +
      choice("type", "weak", ui.type === "weak", TYPES.weak.name,
        canWeak ? TYPES.weak.note : "Take an exam first, so the page knows your weak topics.", !canWeak);
    var lengths = SIZES.map(function (n) {
      var ok = n <= QS.length;
      return choice("size", String(n), ui.size === n, n + " questions",
        ok ? (n * SECONDS_PER_QUESTION / 60) + " minutes when timed." : "The bank has " + QS.length + " questions.", !ok);
    }).join("");
    if (sizes()[0] < SIZES[0]) lengths = choice("size", String(QS.length), true, QS.length + " questions", "Every question in the bank.");
    var modes = Object.keys(MODES).map(function (k) { return choice("mode", k, ui.mode === k, MODES[k].name, MODES[k].note); }).join("");
    var p = plan(ui.type, ui.size);
    return '<section class="panel builder" aria-label="Build your exam"><div class="groups">' +
      '<fieldset class="choices"><legend>What kind of exam?</legend>' + types + "</fieldset>" +
      '<fieldset class="choices"><legend>How long?</legend>' + lengths + "</fieldset>" +
      '<fieldset class="choices"><legend>How do you want to take it?</legend>' + modes + "</fieldset></div>" +
      '<div class="start-bar"><p class="sum"><b>' + plural(p.size, "question", "questions") + "</b> " +
      (MODES[ui.mode].timed ? p.size * SECONDS_PER_QUESTION / 60 + " minutes" : "no clock") + " · " + esc(TYPES[ui.type].label.toLowerCase()) + "</p>" +
      '<button class="btn primary big" type="button" data-act="start">Start exam ' + ICON.right + "</button></div></section>" + previewPanel(p);
  }
  function resumePanel() {
    var e = ex(), t = tally();
    var timeLeft = MODES[e.mode].timed ? ", " + fmtClock(e.remaining) + " left" : "";
    var confirm = ui.confirm === "discard"
      ? '<div class="confirm danger"><p><b>Discard this exam?</b> Its answers won\'t be saved or scored.</p><div class="row-actions">' +
        '<button type="button" class="btn" data-act="cancel">Keep it</button><button type="button" class="btn danger" data-act="discard-now">Discard exam</button></div></div>'
      : '<div class="row-actions"><button type="button" class="btn primary" data-act="resume">Resume exam ' + ICON.right + "</button>" +
        '<button type="button" class="btn" data-act="ask-discard">Discard it</button></div>';
    return '<section class="panel resume" aria-labelledby="resume-h"><h2 class="sec-title" id="resume-h">You have an exam in progress</h2>' +
      '<p class="note">' + esc(TYPES[e.type].label) + " · " + esc(MODES[e.mode].name) + " · question " + (e.idx + 1) + " of " + total() +
      " · " + t.answered + " answered" + timeLeft + ".</p>" + confirm + "</section>";
  }
  function progressPanel() {
    var exams = STORE.history.length, answers = answerLog().length, first = firstAttempts();
    var seen = KEYS.reduce(function (n, k) { return n + first[k].t; }, 0);
    var confirm = ui.confirm === "clear"
      ? '<div class="confirm danger"><p><b>Delete all your progress?</b> Your exam history and topic scores will be gone from this browser. Export a copy first if you might want it.</p>' +
        '<div class="row-actions"><button type="button" class="btn" data-act="cancel">Keep it</button><button type="button" class="btn danger" data-act="clear-now">Delete progress</button></div></div>'
      : "";
    return '<section class="panel" aria-labelledby="prog-h"><div class="sec-head"><h2 class="sec-title" id="prog-h">Your progress</h2>' +
      '<span class="hint">' + plural(exams, "exam", "exams") + " · " + plural(answers, "answer", "answers") + "</span></div>" +
      (seen ? '<div class="seen"><span class="bar" aria-hidden="true"><span data-w="' + pct(seen, QS.length) + '"></span></span><span>' +
        seen + " of " + QS.length + " questions seen</span></div>" : "") +
      '<p class="note">Your progress stays in this browser and is never sent anywhere. Export it to keep a copy or to move it to another browser, then import it there. Some browsers clear saved data from sites you haven\'t visited for a while.</p>' +
      '<div class="row-actions"><button type="button" class="btn small" data-act="export">Export progress</button>' +
      '<label class="btn small" for="import-file">Import progress</label><input type="file" id="import-file" accept=".json,application/json" hidden>' +
      (exams ? '<button type="button" class="btn small" data-act="ask-clear">Delete my progress</button>' : "") + "</div>" + confirm + "</section>";
  }
  function aboutPanel() {
    return '<section class="panel" aria-labelledby="about-h"><h2 class="sec-title" id="about-h">About these questions</h2><ul class="fineprint">' +
      "<li>They're original practice questions, not real exam items.</li>" +
      "<li>AI wrote every question ahead of time, and two independent AI reviewers on different models checked each one. Errors are still possible, so please use the report link on any question that looks wrong.</li>" +
      "<li>They're for education only, not medical advice.</li>" +
      "<li>The real Step 1 is scored pass or fail, so a practice percentage doesn't convert to a result.</li>" +
      "<li>Unlike the real exam, there are no images, and each question gives the normal ranges for its lab values instead of a separate lab table.</li>" +
      "<li>On a keyboard: 1–5 or A–E picks an answer, the arrow keys move between questions, and F flags one.</li>" +
      "</ul></section>";
  }
  function footer() {
    return '<footer class="footer"><p>Not affiliated with or endorsed by the USMLE program, the NBME or the FSMB. USMLE is a registered trademark of the Federation of State Medical Boards (FSMB) and the National Board of Medical Examiners (NBME).</p>' +
      "<p>The questions are written and checked by AI, may contain errors, and are for education only, not medical advice.</p>" +
      "<p>" + feedbackLink("Give feedback on this site") + " (opens Google Forms)</p></footer>";
  }
  function viewStart() {
    var e = ex(), lastRec = e && e.phase === "done" ? recordFor(e.id) : null;
    var fact = function (text) { return "<li>" + ICON.check + text + "</li>"; };
    return '<div class="screen"><main class="wrap wide"><header class="hero">' + SLIDE + '<div class="hero-text">' +
      '<p class="eyebrow">Free practice for USMLE Step 1</p>' +
      '<h1 class="title">Step 1 practice exams</h1>' +
      '<p class="lead">Each exam is built for you from <b>' + QS.length + " reviewed questions</b>. Then you see how you rank on all " +
      KEYS.length + " topics, so you know what to study next.</p>" +
      '<ul class="facts">' + fact("No sign-up") + fact("No ads") + fact("No tracking") + "</ul></div></header>" + noticesHtml() +
      (lastRec ? '<p class="note"><button type="button" class="linkish" data-act="to-results">See your last results</button> (' +
        pct(lastRec.c, lastRec.t) + "% on " + esc(fmtDate(lastRec.at)) + ")</p>" : "") +
      (e && e.phase === "exam" ? resumePanel() : chooser()) +
      '<div class="cols">' + progressPanel() + aboutPanel() + "</div>" + footer() + "</main></div>";
  }

  /* One tick per question: answered, flagged, and in study mode right or wrong */
  function ticks() {
    var e = ex(), study = MODES[e.mode].study;
    return '<div class="ticks" aria-hidden="true">' + e.qids.map(function (id, i) {
      var q = QBY[id], cls = e.flag[id] ? "flg" : study && e.checked[id] ? (correct(q) ? "good" : "miss") : answered(q) ? "on" : "";
      return '<i class="' + cls + (i === e.idx ? " cur" : "") + '"></i>';
    }).join("") + "</div>";
  }
  function viewExam() {
    var e = ex(), q = examQ(e.idx), n = total(), mode = MODES[e.mode];
    var mine = picked(q), checked = mode.study && !!e.checked[q.id], flagged = !!e.flag[q.id];
    var opts = e.perm[q.id].map(function (orig, pos) {
      var on = mine === orig, cls = "opt" + (on ? " on" : "");
      if (checked) cls = orig === q.a[0] ? "opt right" : on ? "opt wrong" : "opt";
      return '<button type="button" class="' + cls + '" data-act="pick" data-i="' + pos + '" role="radio" aria-checked="' + on + '"' +
        (checked ? ' aria-disabled="true"' : "") + '><span class="opt-key">' + LETTERS[pos] + '</span><span class="opt-text">' +
        esc(q.o[orig]) + "</span></button>";
    }).join("");
    var lastQ = e.idx === n - 1, primary;
    if (mode.study && !checked) {
      primary = mine >= 0
        ? '<button type="button" class="btn primary" data-act="check">Check answer</button>'
        : '<button type="button" class="btn primary" data-act="next">' + (lastQ ? "Finish" : "Skip for now " + ICON.right) + "</button>";
    } else {
      primary = '<button type="button" class="btn primary" data-act="next">' + (lastQ ? "Finish" : "Next " + ICON.right) + "</button>";
    }
    var feedback = "";
    if (checked) {
      var ok = correct(q);
      feedback = '<section class="feedback ' + (ok ? "is-ok" : "is-bad") + '" aria-live="polite"><p class="fb-head">' +
        (ok ? ICON.check + "Correct" : ICON.cross + "Not quite. The answer is " + LETTERS[e.perm[q.id].indexOf(q.a[0])] + ".") + "</p>" +
        '<p class="fb-x">' + esc(q.x) + "</p>" +
        '<p class="obj">' + esc(q.obj) + " · " + esc(SYS[q.d].name) + "</p>" + reportRow(q) + "</section>";
    }
    var right = mode.timed
      ? '<div class="clock' + (e.remaining < 300000 ? " low" : "") + '" id="clock" role="timer" aria-label="Time remaining">' + ICON.clock +
        "<span>" + fmtClock(e.remaining) + "</span></div>"
      : '<span class="mode-tag">' + esc(mode.tag) + "</span>";
    return '<div class="screen"><header class="topbar"><div class="topbar-in">' +
      '<div class="qpos" aria-label="Question ' + (e.idx + 1) + " of " + n + '"><b>' + (e.idx + 1) + "</b><span>/ " + n + "</span></div>" + right +
      '<button type="button" class="btn small" data-act="overview" aria-haspopup="dialog">' + ICON.grid + "Questions</button>" +
      "</div>" + ticks() + "</header>" +
      '<main class="wrap"><h1 class="sr-only">Step 1 practice exam</h1>' +
      '<section class="q-card"><div class="q-meta"><span class="q-no">Question ' + (e.idx + 1) + "</span>" +
      '<button type="button" class="flag' + (flagged ? " on" : "") + '" data-act="flag" aria-pressed="' + flagged + '">' + ICON.flag +
      (flagged ? "Flagged" : "Flag for review") + "</button></div>" +
      '<h2 class="q-text" id="q-text" tabindex="-1">' + esc(q.q) + "</h2></section>" +
      '<div class="opts" role="radiogroup" aria-labelledby="q-text">' + opts + "</div>" + feedback +
      (checked ? "" : reportRow(q)) +
      '</main><nav class="dock" aria-label="Question navigation"><div class="dock-in">' +
      '<button type="button" class="btn" data-act="prev"' + (e.idx === 0 ? " disabled" : "") + ">" + ICON.left + "Back</button>" + primary +
      "</div></nav></div>";
  }

  function qgrid(where) {
    var e = ex(), study = MODES[e.mode].study;
    return '<div class="qgrid">' + e.qids.map(function (id, i) {
      var q = QBY[id], cls = "qcell", label;
      var showResult = where === "results" || (study && e.checked[id]);
      if (showResult) {
        if (correct(q)) { cls += " good"; label = "correct"; }
        else if (answered(q)) { cls += " miss"; label = "missed"; }
        else label = "unanswered";
      } else if (answered(q)) { cls += " ans"; label = "answered"; }
      else label = "unanswered";
      if (e.flag[id]) { cls += " flg"; label += ", flagged"; }
      if (where !== "results" && i === e.idx) cls += " cur";
      return '<button type="button" class="' + cls + '" data-act="jump" data-i="' + i + '" aria-label="Question ' + (i + 1) + ", " + label + '">' + (i + 1) + "</button>";
    }).join("") + "</div>";
  }
  function viewSheet() {
    var t = tally(), body;
    if (ui.sheet === "submit") {
      body = '<div class="confirm"><p><b>' + (t.open === 1 ? "1 question isn't" : t.open + " questions aren't") + " answered.</b> They'll be scored as incorrect.</p>" +
        '<div class="row-actions"><button type="button" class="btn" data-act="overview">Keep working</button>' +
        '<button type="button" class="btn primary" data-act="submit-now">Submit anyway</button></div></div>';
    } else if (ui.sheet === "quit") {
      body = '<div class="confirm danger"><p><b>Quit this exam?</b> Its answers won\'t be saved or scored.</p>' +
        '<div class="row-actions"><button type="button" class="btn" data-act="overview">Cancel</button>' +
        '<button type="button" class="btn danger" data-act="quit-now">Quit exam</button></div></div>';
    } else {
      body = '<div class="row-actions"><button type="button" class="btn" data-act="close-sheet">Back to question</button>' +
        '<button type="button" class="btn primary" data-act="submit">Submit exam</button></div>' +
        '<div><button type="button" class="linkish" data-act="ask-quit">Quit this exam</button></div>';
    }
    return '<div class="scrim" data-act="close-sheet"></div>' +
      '<section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-h"><div class="sheet-in">' +
      '<div class="sheet-head"><h2 id="sheet-h">Questions</h2><button type="button" class="btn small" data-act="close-sheet">Close</button></div>' +
      '<p class="stats"><span><i class="lg ans"></i>' + t.answered + ' answered</span><span><i class="lg flg"></i>' + t.flagged +
      ' flagged</span><span><i class="lg"></i>' + t.open + " to go</span></p>" + qgrid("exam") + body + "</div></section>";
  }

  function dial(p) {
    var r = 52, C = 2 * Math.PI * r, frac = Math.max(0, Math.min(1, p / 100));
    return '<svg class="dial" viewBox="0 0 120 120" role="img" aria-label="' + Math.round(p) + ' percent correct">' +
      '<circle class="track" cx="60" cy="60" r="' + r + '" stroke-width="12"/>' +
      (frac ? '<circle class="arc" cx="60" cy="60" r="' + r + '" stroke-width="12" stroke-dasharray="' + (C * frac).toFixed(2) + " " + C.toFixed(2) +
        '" transform="rotate(-90 60 60)"/>' : "") + '<text class="pct" x="60" y="71" text-anchor="middle">' + Math.round(p) + "%</text></svg>";
  }
  function rankingPanel(e) {
    var first = firstAttempts(), mine = {};
    KEYS.forEach(function (k) { mine[k] = { c: 0, t: 0 }; });
    e.qids.forEach(function (id) {
      var q = QBY[id];
      mine[q.d].t += 1;
      if (correct(q)) mine[q.d].c += 1;
    });
    var rows = KEYS.map(function (k, i) {
      return { k: k, i: i, all: first[k], cur: mine[k], p: first[k].t ? first[k].c / first[k].t : null };
    });
    rows.sort(function (a, b) {
      if (a.p === null || b.p === null) return a.p === null && b.p === null ? a.i - b.i : a.p === null ? 1 : -1;
      var ac = a.cur.t ? a.cur.c / a.cur.t : 1, bc = b.cur.t ? b.cur.c / b.cur.t : 1;
      return (a.p - b.p) || (ac - bc) || (a.i - b.i);
    });
    var html = rows.map(function (r, n) {
      var s = SYS[r.k], weak = r.p !== null && r.p < WEAK;
      var allP = r.p === null ? 0 : r.p * 100;
      var cur = r.cur.t ? r.cur.c + "/" + r.cur.t + " (" + pct(r.cur.c, r.cur.t) + "%)" : "none";
      return '<li class="rank-row' + (weak ? " weak" : "") + '">' + topicIcon(r.k) + '<div class="rank-main"><div class="rank-top">' +
        '<span class="rank-name">' + (n + 1) + ". " + esc(s.name) + (weak ? ' <span class="chip weak">Weak</span>' : "") + "</span>" +
        (r.p === null ? '<span class="rank-pct none">no answers yet</span>' : '<span class="rank-pct">' + Math.round(allP) + "%</span>") + "</div>" +
        '<div class="rank-bar" aria-hidden="true"><span class="fill" data-w="' + allP.toFixed(1) + '"></span><span class="line70"></span>' +
        (r.cur.t ? '<span class="mark" data-l="' + pctExact(r.cur.c, r.cur.t).toFixed(1) + '"></span>' : "") + "</div>" +
        '<p class="rank-sub"><span>This exam: ' + cur + "</span><span>All exams: " + r.all.c + "/" + r.all.t +
        (r.all.t === 1 ? " answer" : " answers") + "</span></p></div></li>";
    }).join("");
    return '<section class="panel" aria-labelledby="rank-h"><div class="sec-head"><h2 class="sec-title" id="rank-h">Your topics, weakest first</h2>' +
      '<span class="hint">first attempts only</span></div><ol class="rank-list">' + html + "</ol>" +
      '<p class="legend-row"><span><i class="lg-fill"></i>All exams</span><span><i class="lg-mark"></i>This exam</span><span><i class="lg-line"></i>70%</span></p>' +
      '<p class="note">"All exams" counts the first time you answered each question, so repeats don\'t inflate it. Topics under 70% are marked weak.</p></section>';
  }
  function historyPanel(e) {
    var list = STORE.history.slice().reverse(), shown = list.slice(0, 12);
    var rows = shown.map(function (h) {
      var p = pct(h.c, h.t);
      return '<li class="hist-row' + (h.id === e.id ? " this" : "") + '"><span class="hist-what"><span class="chip' + (h.type === "weak" ? " weak" : "") + '">' +
        esc(TYPES[h.type].label) + "</span><span>" + h.t + " questions</span>" + '<span class="hist-date">' + esc(fmtDate(h.at)) +
        (h.id === e.id ? " · this exam" : "") + "</span></span>" +
        '<span class="bar" aria-hidden="true"><span data-w="' + p + '"></span></span><span class="hist-pct">' + p + "%</span></li>";
    }).join("");
    return '<section class="panel" aria-labelledby="hist-h"><div class="sec-head"><h2 class="sec-title" id="hist-h">Score history</h2>' +
      '<span class="hint">' + plural(STORE.history.length, "exam", "exams") + "</span></div>" +
      '<ol class="hist-list">' + rows + "</ol>" +
      (list.length > shown.length ? '<p class="note">And ' + plural(list.length - shown.length, "earlier exam", "earlier exams") + ".</p>" : "") +
      '<p class="note">Weak-topic exams lean on your hardest topics, so they usually score lower than random ones.</p></section>';
  }
  function viewResults() {
    var e = ex(), rec = recordFor(e.id);
    var c = 0, t = total();
    e.qids.forEach(function (id) { if (correct(QBY[id])) c += 1; });
    if (rec) { c = rec.c; t = rec.t; }
    var thisP = pctExact(c, t), prev = null;
    if (rec) {
      for (var i = STORE.history.length - 1; i >= 0; i--) {
        var h = STORE.history[i];
        if (h.type === rec.type && h.at < rec.at) { prev = h; break; }
      }
    }
    var missed = e.qids.filter(function (id) { return !correct(QBY[id]); }).length;
    var weakPlan = hasAnswers() ? plan("weak", startSize.indexOf(STORE.prefs.size) >= 0 ? STORE.prefs.size : startSize[0]) : null;
    var weakSub = "";
    if (weakPlan) {
      weakSub = KEYS.slice().sort(function (a, b) { return (weakPlan.counts[b] - weakPlan.counts[a]) || (KEYS.indexOf(a) - KEYS.indexOf(b)); })
        .slice(0, 3).map(function (k) { return shortName(k) + " " + weakPlan.counts[k]; }).join(" · ") + " …";
    }
    return '<div class="screen"><main class="wrap wide"><header class="hero results">' + SLIDE + '<div class="hero-text"><p class="eyebrow">' +
      esc(TYPES[e.type].label) + " exam results</p>" +
      '<div class="score-row">' + dial(thisP) + '<div class="score-meta"><h1 class="score-big"><b>' + c + "</b> of " + t + " correct</h1>" +
      (prev ? '<p class="vs">Last ' + esc(TYPES[rec.type].label.toLowerCase()) + " exam: " + pct(prev.c, prev.t) + "% " + deltaChip(thisP - pctExact(prev.c, prev.t)) + "</p>" : "") +
      '<p class="meta">' + esc(MODES[e.mode].name) + " · " + fmtSpent(e.elapsed) + " used" + (e.timeUp ? " · time ran out" : "") + "</p>" +
      "</div></div></div></header>" + noticesHtml() +
      '<div class="row-actions">' +
      '<button type="button" class="btn primary" data-act="review" data-f="' + (missed ? "wrong" : "all") + '">Review answers' + (missed ? " (" + missed + " missed)" : "") + "</button>" +
      '<button type="button" class="btn" data-act="new" data-type="random">New random exam</button>' +
      (weakPlan ? '<button type="button" class="btn two" data-act="new" data-type="weak">Exam on my weak topics<span class="sub">' + esc(weakSub) + "</span></button>" : "") +
      '</div><div class="cols rank">' + rankingPanel(e) + '<div class="stack">' + historyPanel(e) +
      '<section class="panel" aria-labelledby="grid-h"><div class="sec-head"><h2 class="sec-title" id="grid-h">Every question</h2><span class="hint">tap one to review it</span></div>' +
      qgrid("results") + '<p class="legend"><span><i class="lg good"></i>correct</span><span><i class="lg miss"></i>missed</span><span><i class="lg"></i>unanswered</span><span><i class="lg flg"></i>flagged</span></p></section></div></div>' + feedbackPanel() +
      '<p class="note">The real Step 1 is scored pass or fail. Use your topic scores to decide what to study next, not as a pass prediction.</p>' +
      '<div><button type="button" class="linkish" data-act="home">Back to the start page</button></div>' + footer() + "</main></div>";
  }

  function viewReview() {
    var e = ex(), missedN = 0, flagN = 0, list = [];
    e.qids.forEach(function (id, i) {
      var q = QBY[id];
      if (!correct(q)) missedN++;
      if (e.flag[id]) flagN++;
      if (ui.dom !== "all" && q.d !== ui.dom) return;
      if (ui.filter === "wrong" && correct(q)) return;
      if (ui.filter === "flag" && !e.flag[id]) return;
      list.push({ q: q, i: i });
    });
    var cards = list.map(function (it) {
      var q = it.q, mine = picked(q), ok = correct(q);
      var status = ok ? '<span class="pill ok">Correct</span>' : mine >= 0 ? '<span class="pill bad">Missed</span>' : '<span class="pill skip">Unanswered</span>';
      var opts = e.perm[q.id].map(function (orig, pos) {
        var right = orig === q.a[0], chose = orig === mine;
        var cls = right ? "r-opt is-right" : chose ? "r-opt is-wrong" : "r-opt";
        var tag = right && chose ? "Correct · your answer" : right ? "Correct answer" : chose ? "Your answer" : "";
        return '<li class="' + cls + '"><span class="opt-key">' + LETTERS[pos] + '</span><span class="t">' + esc(q.o[orig]) +
          (tag ? '<span class="tag">' + tag + "</span>" : "") + "</span></li>";
      }).join("");
      return '<li class="rcard" id="r-' + (it.i + 1) + '"><div class="r-head"><span class="r-n">Q' + (it.i + 1) + "</span>" +
        '<span class="r-obj">' + esc(q.obj) + " · " + esc(SYS[q.d].name) + "</span>" + status +
        (e.flag[q.id] ? '<span class="pill warn">Flagged</span>' : "") + "</div>" +
        '<p class="r-q">' + esc(q.q) + '</p><ul class="r-opts">' + opts + '</ul><p class="r-x">' + esc(q.x) + "</p>" + reportRow(q) + "</li>";
    }).join("");
    var domOpts = '<option value="all">All topics</option>' + KEYS.map(function (k) {
      return '<option value="' + k + '"' + (ui.dom === k ? " selected" : "") + ">" + esc(SYS[k].num + " " + SYS[k].name) + "</option>";
    }).join("");
    function fb(key, label, n) {
      return '<button type="button" class="fbtn" data-act="filter" data-f="' + key + '" aria-pressed="' + (ui.filter === key) + '">' + label + ' <span class="n">' + n + "</span></button>";
    }
    return '<div class="screen"><header class="topbar"><div class="topbar-in">' +
      '<button type="button" class="btn small" data-act="to-results">' + ICON.left + "Results</button>" +
      '<span class="topbar-title">Answer review</span></div></header><main class="wrap">' +
      '<div class="filters" role="toolbar" aria-label="Filter questions">' + fb("wrong", "Missed", missedN) + fb("flag", "Flagged", flagN) + fb("all", "All", total()) +
      '<label class="sr-only" for="dom-filter">Topic</label><select id="dom-filter" class="dom-select">' + domOpts + "</select></div>" +
      (cards ? '<ol class="rlist">' + cards + "</ol>" : '<p class="empty">No questions match this filter.</p>') + "</main></div>";
  }

  /* ---------- render ---------- */
  var opened = false;
  function render(toTop) {
    var e = ex();
    if ((ui.view === "exam" && !(e && e.phase === "exam")) || ((ui.view === "results" || ui.view === "review") && !(e && e.phase === "done"))) {
      ui.view = "start";
    }
    var html = ui.view === "exam" ? viewExam() : ui.view === "results" ? viewResults() : ui.view === "review" ? viewReview() : viewStart();
    if (ui.view === "exam" && ui.sheet) html += viewSheet();
    app.className = toTop || !opened ? "enter" : "";  // plays the opening animations once, not on every small update
    opened = true;
    app.innerHTML = html;
    var sized = app.querySelectorAll("[data-w]");
    for (var i = 0; i < sized.length; i++) sized[i].style.width = sized[i].getAttribute("data-w") + "%";
    var placed = app.querySelectorAll("[data-l]");
    for (var j = 0; j < placed.length; j++) placed[j].style.left = placed[j].getAttribute("data-l") + "%";
    if (toTop) window.scrollTo(0, 0);
  }
  function refocus(selector) {
    var el = app.querySelector(selector);
    if (el) { try { el.focus({ preventScroll: true }); } catch (err) {} }
  }

  /* ---------- actions ---------- */
  function startExam() {
    var type = ui.type === "weak" && hasAnswers() ? "weak" : "random";
    var p = plan(type, ui.size), now = Date.now();
    if (!p.ids.length) { toast("There are no questions to build an exam from."); return; }
    var e = { id: "x" + now.toString(36) + Math.floor(Math.random() * 1e6).toString(36), type: type, mode: ui.mode, phase: "exam",
      qids: p.ids, revs: {}, perm: {}, idx: 0, ans: {}, flag: {}, checked: {}, limit: p.ids.length * SECONDS_PER_QUESTION * 1000,
      remaining: p.ids.length * SECONDS_PER_QUESTION * 1000, elapsed: 0, startedAt: now, finishedAt: null, timeUp: false };
    p.ids.forEach(function (id) { e.revs[id] = QBY[id].rev; e.perm[id] = SEL.optionOrder(QBY[id]); });
    STORE.exam = e;
    STORE.prefs = { size: ui.size, mode: ui.mode, type: type };
    ui.view = "exam";
    ui.sheet = null;
    ui.confirm = null;
    save();
    render(true);
    startClock();
    refocus("#q-text");
  }
  function goTo(i) {
    var e = ex();
    e.idx = Math.max(0, Math.min(total() - 1, i));
    ui.sheet = null;
    save();
    render(true);
    refocus("#q-text");
  }
  function pick(pos) {
    var e = ex(), q = examQ(e.idx);
    if (MODES[e.mode].study && e.checked[q.id]) return;
    var order = e.perm[q.id];
    if (pos < 0 || pos >= order.length) return;
    e.ans[q.id] = order[pos];
    save();
    render(false);
    refocus('.opt[data-i="' + pos + '"]');
  }
  function toggleFlag() {
    var e = ex(), q = examQ(e.idx);
    if (e.flag[q.id]) delete e.flag[q.id]; else e.flag[q.id] = true;
    save();
    render(false);
    refocus(".flag");
  }
  function next() {
    if (ex().idx < total() - 1) goTo(ex().idx + 1);
    else { ui.sheet = "overview"; render(false); }
  }
  function finish(timeUp) {
    stopClock();
    var e = ex(), now = Date.now();
    e.phase = "done";
    e.finishedAt = now;
    e.timeUp = !!timeUp;
    var answers = e.qids.map(function (id) {
      var q = QBY[id];
      return { id: id, rev: q.rev, d: q.d, ok: correct(q) };
    });
    var right = answers.filter(function (a) { return a.ok; }).length;
    STORE.history.push({ id: e.id, type: e.type, mode: e.mode, at: now, c: right, t: answers.length, timeUp: e.timeUp, answers: answers });
    ui.view = "results";
    ui.sheet = null;
    ui.confirm = null;
    save();
    render(true);
    if (timeUp) toast("Time's up. Your exam was submitted.");
  }
  function exportProgress() {
    var data = { app: LS_KEY, v: STORE_V, exported: new Date().toISOString(), prefs: STORE.prefs, history: STORE.history };
    var blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "usmle-step1-progress-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast("Saved your progress to a file.");
  }
  function importProgress(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var data = null;
      try { data = JSON.parse(String(reader.result)); } catch (err) { data = null; }
      if (!data || data.app !== LS_KEY) { toast("That file isn't a progress file from this page."); return; }
      var lifted = migrate(data);
      if (!lifted || lifted.newer) {
        toast(lifted ? "That file comes from a newer version of this page. Reload the page, then try again." : "That progress file couldn't be read.");
        return;
      }
      var have = {};
      STORE.history.forEach(function (h) { have[h.id] = true; });
      var added = cleanStore(lifted).history.filter(function (h) { return !have[h.id]; });
      if (!added.length) { toast("Nothing new in that file. Its exams are already here."); return; }
      STORE.history = STORE.history.concat(added).sort(function (a, b) { return a.at - b.at; });
      reconcile(STORE);
      save();
      render(false);
      toast("Added " + plural(added.length, "exam", "exams") + " from the file.");
    };
    reader.onerror = function () { toast("Couldn't read that file."); };
    reader.readAsText(file);
  }

  app.addEventListener("click", function (ev) {
    var el = ev.target.closest("[data-act]");
    if (!el || el.disabled || !app.contains(el)) return;
    var act = el.getAttribute("data-act"), e = ex();
    switch (act) {
      case "start": startExam(); break;
      case "resume": ui.view = "exam"; ui.confirm = null; render(true); startClock(); refocus("#q-text"); break;
      case "ask-discard": ui.confirm = "discard"; render(false); break;
      case "discard-now": stopClock(); STORE.exam = null; ui.confirm = null; save(); render(false); break;
      case "cancel": ui.confirm = null; render(false); break;
      case "pick": pick(Number(el.getAttribute("data-i"))); break;
      case "flag": toggleFlag(); break;
      case "check":
        if (answered(examQ(e.idx))) { e.checked[examQ(e.idx).id] = true; save(); render(false); refocus(".fb-head"); }
        break;
      case "next": next(); break;
      case "prev": if (e.idx > 0) goTo(e.idx - 1); break;
      case "overview": ui.sheet = "overview"; render(false); break;
      case "close-sheet": ui.sheet = null; render(false); break;
      case "jump":
        var i = Number(el.getAttribute("data-i"));
        if (ui.view === "results") {
          ui.view = "review"; ui.filter = "all"; ui.dom = "all";
          render(false);
          var card = document.getElementById("r-" + (i + 1));
          if (card) card.scrollIntoView({ block: "start" });
        } else goTo(i);
        break;
      case "submit": if (tally().open > 0) { ui.sheet = "submit"; render(false); } else finish(false); break;
      case "submit-now": finish(false); break;
      case "ask-quit": ui.sheet = "quit"; render(false); break;
      case "quit-now": stopClock(); STORE.exam = null; ui.sheet = null; ui.view = "start"; save(); render(true); break;
      case "review": ui.view = "review"; ui.filter = el.getAttribute("data-f") || "wrong"; ui.dom = "all"; render(true); break;
      case "to-results": ui.view = "results"; render(true); break;
      case "filter": ui.filter = el.getAttribute("data-f"); render(false); break;
      case "home": ui.view = "start"; ui.confirm = null; render(true); break;
      case "new":
        ui.type = el.getAttribute("data-type") === "weak" && hasAnswers() ? "weak" : "random";
        ui.view = "start"; ui.confirm = null;
        render(true);
        break;
      case "export": exportProgress(); break;
      case "ask-clear": ui.confirm = "clear"; render(false); break;
      case "clear-now":
        stopClock();
        STORE = blank();
        ui.confirm = null; ui.type = "random"; ui.view = "start";
        save(); render(false);
        toast("Your progress was deleted.");
        break;
      case "dismiss": notices.splice(Number(el.getAttribute("data-i")), 1); render(false); break;
      case "copy-report":
        var q = QBY[el.getAttribute("data-id")];
        if (q) copyText(reportText(q), function (ok) {
          toast(ok ? "Copied the report. Paste it into a GitHub issue or an email." : "Couldn't copy. The question's id is " + q.id + " (rev " + q.rev + ").");
        });
        break;
    }
  });
  app.addEventListener("change", function (ev) {
    var t = ev.target;
    if (t.name === "type" && TYPES[t.value]) ui.type = t.value;
    else if (t.name === "size") ui.size = Number(t.value);
    else if (t.name === "mode" && MODES[t.value]) ui.mode = t.value;
    else if (t.id === "dom-filter") { ui.dom = t.value; render(false); return; }
    else if (t.id === "import-file") {
      if (t.files && t.files[0]) importProgress(t.files[0]);
      t.value = "";
      return;
    } else return;
    render(false);
    refocus('input[name="' + t.name + '"][value="' + t.value + '"]');
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var tag = ev.target && ev.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    if (ui.view !== "exam" || !ex() || ex().phase !== "exam") return;
    if (ui.sheet) {
      if (ev.key === "Escape") { ui.sheet = null; render(false); ev.preventDefault(); }
      return;
    }
    var k = (ev.key || "").toLowerCase();
    var i = "12345".indexOf(k);
    if (i < 0 && k.length === 1) i = "abcde".indexOf(k);
    if (i >= 0 && k.length === 1) { pick(i); ev.preventDefault(); return; }
    if (ev.key === "ArrowRight") { next(); ev.preventDefault(); }
    else if (ev.key === "ArrowLeft") { if (ex().idx > 0) goTo(ex().idx - 1); ev.preventDefault(); }
    else if (k === "f") { toggleFlag(); ev.preventDefault(); }
  });

  /* ---------- start ---------- */
  render(false);
  if (ui.view === "exam") {
    startClock();
    if (notices.length) toast(notices.join(" "), 9000);  // the exam view has no room for notices
  }
})();
