// ui.js — draws HALF & HALF and wires up keyboard and mouse.
// All rules live in engine.js; this file only shows state, runs the
// 20-second clock, and turns typing and clicks into engine calls.
(function () {
  "use strict";

  var Engine = window.HalfHalfEngine;
  var COMPOUNDS = window.HALF_HALF_COMPOUNDS;

  function el(id) { return document.getElementById(id); }
  var scoreVal = el("scoreVal"), streakVal = el("streakVal");
  var strikesVal = el("strikesVal"), timerVal = el("timerVal");
  var timerFill = el("timerFill"), rungLabel = el("rungLabel"), rungNote = el("rungNote");
  var playArea = el("playArea"), promptTiles = el("promptTiles");
  var answerInput = el("answerInput"), hintNote = el("hintNote");
  var submitBtn = el("submitBtn"), hintBtn = el("hintBtn");
  var howtoPanel = el("howtoPanel"), startBtn = el("startBtn");
  var feedbackPanel = el("feedbackPanel"), feedbackTiles = el("feedbackTiles");
  var feedbackHeadline = el("feedbackHeadline"), feedbackDetail = el("feedbackDetail");
  var nextBtn = el("nextBtn");
  var verdictPanel = el("verdictPanel"), againBtn = el("againBtn");
  var ladderEl = el("ladder"), seedNote = el("seedNote");

  // A guide panel shown while a rung is live, so the scoring rules stay
  // on screen next to the prompt instead of vanishing after the cover.
  var guidePanel = document.createElement("div");
  guidePanel.className = "howto";
  guidePanel.innerHTML =
    '<div class="howto-grid">' +
    '<div class="howto-box"><h2>Points</h2>' +
    "<p><strong>100</strong> for the finish, plus up to <strong>+100</strong> for speed. " +
    "Every second left on the clock is worth 5.</p></div>" +
    '<div class="howto-box"><h2>Streaks</h2>' +
    "<p>Correct finishes in a row raise a multiplier, up to <strong>&times;2</strong>. " +
    "A miss or a timeout resets it and costs a strike.</p></div>" +
    '<div class="howto-box twist"><h2>Rare finish</h2>' +
    "<p>One finish per rung is rarer than the rest. Find it for a <strong>+75 bonus</strong> " +
    "before the multiplier.</p></div>" +
    "</div>";
  playArea.parentNode.insertBefore(guidePanel, verdictPanel);
  guidePanel.classList.add("hidden");

  var game = null;
  var results = []; // per rung: { word, state } once a rung is settled
  var phase = "cover"; // cover | playing | feedback | verdict
  var hintUsed = false;
  var deadline = 0;
  var clockTimer = null;

  function seedFromUrl() {
    var match = /[?&]seed=(\d+)/.exec(window.location.search);
    if (match) return parseInt(match[1], 10) % 1000000000;
    return Math.floor(Math.random() * 900000) + 100000;
  }

  function tilesHtml(first, finish) {
    var html = "";
    var i;
    for (i = 0; i < first.length; i++) html += '<span class="tile first">' + first[i] + "</span>";
    for (i = 0; i < finish.length; i++) html += '<span class="tile finish">' + finish[i] + "</span>";
    return html;
  }

  function renderStats() {
    scoreVal.textContent = game.score;
    streakVal.textContent = "\u00D7" + game.streak;
    var strikes = "";
    for (var i = 0; i < Engine.MAX_STRIKES; i++) strikes += i < game.strikes ? "\u25CF" : "\u25CB";
    strikesVal.textContent = strikes;
    strikesVal.style.color = game.strikes > 0 ? "#c0453e" : "";
  }

  function renderLadder() {
    var html = "";
    for (var rung = Engine.RUNGS - 1; rung >= 0; rung--) {
      var prompt = game.prompts[rung];
      var result = results[rung];
      var cls = "rung", word = "\u00B7 \u00B7 \u00B7", mark = "";
      if (result) {
        cls += result.state === "done" ? " done" : " missed";
        word = result.word;
        mark = result.state === "done" ? "\u2713" : "\u2717";
      } else if (rung === game.rung && phase !== "verdict") {
        cls += " current";
        word = prompt.first + " + ___";
        mark = "\u25B6";
      }
      html += '<li class="' + cls + '"><span class="rung-num">' + (rung + 1) +
        '</span><span class="rung-word">' + word + '</span><span class="rung-mark">' + mark + "</span></li>";
    }
    ladderEl.innerHTML = html;
  }

  function renderPrompt() {
    var prompt = Engine.currentPrompt(game);
    promptTiles.innerHTML = tilesHtml(prompt.first, "");
    rungLabel.textContent = "RUNG " + (game.rung + 1) + " OF " + Engine.RUNGS;
    rungNote.textContent = phase === "cover" ? "Press start when ready" : "20 seconds on the clock";
  }

  function setTimer(secondsLeft) {
    var shown = Math.max(0, Math.ceil(secondsLeft));
    timerVal.textContent = shown + "s";
    timerVal.className = "stat-value" + (shown <= 5 && phase === "playing" ? " low-time" : "");
    var pct = Math.max(0, Math.min(100, (secondsLeft / Engine.SECONDS_PER_RUNG) * 100));
    timerFill.style.width = pct + "%";
    timerFill.className = "timer-fill" + (shown <= 5 && phase === "playing" ? " low" : "");
  }

  function stopClock() {
    if (clockTimer !== null) { window.clearInterval(clockTimer); clockTimer = null; }
  }

  function startClock() {
    stopClock();
    deadline = Date.now() + Engine.SECONDS_PER_RUNG * 1000;
    setTimer(Engine.SECONDS_PER_RUNG);
    clockTimer = window.setInterval(function () {
      var left = (deadline - Date.now()) / 1000;
      setTimer(left);
      if (left <= 0) settleMiss(true);
    }, 100);
  }

  function secondsLeft() {
    return Math.max(0, (deadline - Date.now()) / 1000);
  }

  function showOnly(panel) {
    howtoPanel.classList.toggle("hidden", panel !== "howto");
    guidePanel.classList.toggle("hidden", panel !== "guide" && panel !== "feedback");
    feedbackPanel.classList.toggle("hidden", panel !== "feedback");
    verdictPanel.classList.toggle("hidden", panel !== "verdict");
    playArea.classList.toggle("hidden", panel === "feedback" || panel === "verdict");
  }

  function beginRung() {
    phase = "playing";
    hintUsed = false;
    answerInput.value = "";
    answerInput.disabled = false;
    submitBtn.disabled = false;
    hintBtn.disabled = false;
    hintNote.innerHTML = "&nbsp;";
    showOnly("guide");
    renderPrompt();
    renderStats();
    renderLadder();
    startClock();
    answerInput.focus();
  }

  function settleFeedback(headline, headlineClass, detailHtml, tiles) {
    phase = "feedback";
    stopClock();
    feedbackTiles.innerHTML = tiles;
    feedbackHeadline.textContent = headline;
    feedbackHeadline.className = "feedback-headline " + headlineClass;
    feedbackDetail.innerHTML = detailHtml;
    var lastRung = game.rung >= Engine.RUNGS - 1 || game.strikes >= Engine.MAX_STRIKES;
    nextBtn.innerHTML = lastRung ? "See your grade &#8594;" : "Next rung &#8594;";
    showOnly("feedback");
    renderStats();
    renderLadder();
    nextBtn.focus();
  }

  function optionsSentence(prompt) {
    var names = Engine.acceptedFinishes(prompt).map(function (finish) {
      return "<strong>" + prompt.first + finish + "</strong>" +
        (finish === prompt.rare ? " (rare, +75)" : "");
    });
    return names.join(", ");
  }

  function settleCorrect(verdict) {
    var prompt = Engine.currentPrompt(game);
    Engine.applyCorrect(game, verdict);
    results[game.rung] = { word: verdict.compound, state: "done" };
    var parts = ["Base " + verdict.base, "Speed +" + verdict.speed];
    if (verdict.rare) parts.push("Rare finish +" + verdict.rareBonus);
    var detail = "<strong>" + prompt.first + " + " + verdict.finish + " = " + verdict.compound + "</strong>" +
      (verdict.rare ? " &mdash; you found the rare finish!" : "") +
      "<br>" + parts.join(" &middot; ") +
      " &middot; Streak &times;" + verdict.multiplier.toFixed(2).replace(/0$/, "") +
      " (" + verdict.streak + " in a row)" +
      "<br>Also counted: " + optionsSentence(prompt) + ".";
    settleFeedback("+" + verdict.points + " points!", "good", detail,
      tilesHtml(prompt.first, verdict.finish));
  }

  function settleMiss(timedOut) {
    if (phase !== "playing") return;
    var prompt = Engine.currentPrompt(game);
    var typed = answerInput.value.trim().toUpperCase();
    Engine.applyMiss(game, prompt);
    results[game.rung] = { word: prompt.first + " + ___", state: "missed" };
    setTimer(0);
    var headline = timedOut ? "Time's up \u2014 strike " + game.strikes + " of 3"
      : "Not a compound \u2014 strike " + game.strikes + " of 3";
    var detail = (timedOut ? "The clock beat you. " :
        "<strong>" + prompt.first + typed + "</strong> is not a compound word. ") +
      "These would have counted: " + optionsSentence(prompt) + ".";
    settleFeedback(headline, "bad", detail, tilesHtml(prompt.first, prompt.answers[0]));
  }

  function submitAnswer() {
    if (phase !== "playing") return;
    var typed = answerInput.value.trim().toUpperCase();
    if (!typed) {
      hintNote.textContent = "Type a finish first \u2014 any real compound counts.";
      answerInput.focus();
      return;
    }
    var verdict = Engine.judge(Engine.currentPrompt(game), typed, secondsLeft(), game.streak);
    if (verdict) settleCorrect(verdict);
    else settleMiss(false);
  }

  function useHint() {
    if (phase !== "playing" || hintUsed) return;
    hintUsed = true;
    hintBtn.disabled = true;
    var taken = Engine.applyHint(game);
    var example = Engine.currentPrompt(game).answers[0];
    hintNote.textContent = "Hint: a " + example.length + "-letter finish starts with " +
      example[0] + "  (\u2212" + taken + " points)";
    renderStats();
    answerInput.focus();
  }

  function showVerdict() {
    phase = "verdict";
    stopClock();
    var grade = Engine.gradeFor(game.score, game.solved.length);
    rungLabel.textContent = game.strikes >= Engine.MAX_STRIKES ? "OUT OF STRIKES" : "CLIMB COMPLETE";
    rungNote.textContent = game.solved.length + " of " + Engine.RUNGS + " compounds finished";
    el("verdictKicker").textContent = game.solved.length === Engine.RUNGS
      ? "YOU REACHED THE TOP" : "THE CLIMB IS OVER";
    el("verdictGrade").textContent = grade.title;
    el("verdictLine").textContent = grade.line;
    el("finalScore").textContent = game.score;
    el("finalSolved").textContent = game.solved.length + " / " + Engine.RUNGS;
    el("finalStreak").textContent = game.bestStreak;
    var chips = game.solved.map(function (entry) {
      return '<span class="chip' + (entry.rare ? " rare" : "") + '">' + entry.compound +
        (entry.rare ? " \u2605" : "") + "</span>";
    });
    game.missed.forEach(function (first) {
      chips.push('<span class="chip missed">' + first + " + ___</span>");
    });
    el("verdictList").innerHTML = chips.length ? chips.join("") :
      '<span class="chip missed">No compounds finished</span>';
    showOnly("verdict");
    renderStats();
    renderLadder();
    againBtn.focus();
  }

  function nextRung() {
    if (phase !== "feedback") return;
    if (Engine.advance(game)) showVerdict();
    else beginRung();
  }

  function newClimb(seed) {
    game = Engine.newGame(COMPOUNDS, seed);
    results = [];
    phase = "cover";
    stopClock();
    answerInput.value = "";
    answerInput.disabled = true;
    submitBtn.disabled = true;
    hintBtn.disabled = true;
    hintNote.innerHTML = "&nbsp;";
    seedNote.textContent = "Seed " + seed + " \u00B7 add ?seed=" + seed + " to replay this ladder";
    showOnly("howto");
    renderPrompt();
    renderStats();
    renderLadder();
    setTimer(Engine.SECONDS_PER_RUNG);
    startBtn.focus();
  }

  answerInput.addEventListener("input", function () {
    answerInput.value = answerInput.value.toUpperCase().replace(/[^A-Z]/g, "");
  });
  answerInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") { event.preventDefault(); submitAnswer(); }
  });
  submitBtn.addEventListener("click", submitAnswer);
  hintBtn.addEventListener("click", useHint);
  startBtn.addEventListener("click", function () { if (phase === "cover") beginRung(); });
  nextBtn.addEventListener("click", nextRung);
  againBtn.addEventListener("click", function () {
    newClimb(Math.floor(Math.random() * 900000) + 100000);
  });

  newClimb(seedFromUrl());
})();
