// engine.js — pure game rules for HALF & HALF: seeded shuffle, scoring,
// streaks, strikes and grades. No DOM in here, so the rules can be
// tested on their own; ui.js draws whatever this engine decides.
(function () {
  "use strict";

  var RUNGS = 10; // rungs on the ladder
  var SECONDS_PER_RUNG = 20;
  var MAX_STRIKES = 3;
  var BASE_POINTS = 100;
  var SPEED_POINTS_PER_SECOND = 5; // up to +100 for an instant answer
  var RARE_BONUS = 75;
  var HINT_COST = 30;

  // Small deterministic random generator (mulberry32): the same seed
  // always deals the same ladder, so a seed can be shared and replayed.
  function makeRandom(seed) {
    var state = seed >>> 0;
    return function () {
      state = (state + 0x6d2b79f5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Fisher-Yates shuffle driven by the seeded generator; returns a copy.
  function shuffled(items, seed) {
    var copy = items.slice();
    var random = makeRandom(seed);
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1));
      var held = copy[i];
      copy[i] = copy[j];
      copy[j] = held;
    }
    return copy;
  }

  // A fresh game: ten prompts dealt from the bank, nothing scored yet.
  function newGame(compounds, seed) {
    return {
      seed: seed,
      prompts: shuffled(compounds, seed).slice(0, RUNGS),
      rung: 0, // index of the rung being played
      score: 0,
      streak: 0,
      bestStreak: 0,
      strikes: 0,
      solved: [], // { compound, rare } for every rung finished correctly
      missed: [], // first halves that were missed or timed out
      over: false,
    };
  }

  function currentPrompt(game) {
    return game.prompts[game.rung] || null;
  }

  // Every finish that counts for a prompt, rare one included.
  function acceptedFinishes(prompt) {
    var list = prompt.answers.slice();
    if (prompt.rare) list.push(prompt.rare);
    return list;
  }

  // Judge one typed finish. Returns null for a miss, otherwise the
  // points breakdown: base + speed (+ rare bonus), scaled by the
  // streak multiplier the answer earns.
  function judge(prompt, typed, secondsLeft, streakBefore) {
    var finish = String(typed || "").toUpperCase().replace(/[^A-Z]/g, "");
    if (!finish || acceptedFinishes(prompt).indexOf(finish) === -1) return null;
    var rare = finish === prompt.rare;
    var speed = Math.max(0, Math.min(SECONDS_PER_RUNG, Math.ceil(secondsLeft))) * SPEED_POINTS_PER_SECOND;
    var streak = streakBefore + 1;
    var multiplier = 1 + 0.25 * Math.min(streak - 1, 4); // x1 up to x2
    var subtotal = BASE_POINTS + speed + (rare ? RARE_BONUS : 0);
    return {
      finish: finish,
      compound: prompt.first + finish,
      rare: rare,
      base: BASE_POINTS,
      speed: speed,
      rareBonus: rare ? RARE_BONUS : 0,
      streak: streak,
      multiplier: multiplier,
      points: Math.round(subtotal * multiplier),
    };
  }

  // Apply a correct verdict to the game state.
  function applyCorrect(game, verdict) {
    game.score += verdict.points;
    game.streak = verdict.streak;
    if (game.streak > game.bestStreak) game.bestStreak = game.streak;
    game.solved.push({ compound: verdict.compound, rare: verdict.rare });
  }

  // Apply a miss or a timeout: streak resets, one strike is spent.
  function applyMiss(game, prompt) {
    game.streak = 0;
    game.strikes += 1;
    game.missed.push(prompt.first);
  }

  // A hint costs points immediately and never takes the score below 0.
  function applyHint(game) {
    var taken = Math.min(HINT_COST, game.score);
    game.score -= taken;
    return taken;
  }

  // Move to the next rung; the climb ends at the top or on strike three.
  function advance(game) {
    game.rung += 1;
    if (game.rung >= RUNGS || game.strikes >= MAX_STRIKES) game.over = true;
    return game.over;
  }

  // End-of-climb grade, from the final score.
  function gradeFor(score, solvedCount) {
    if (score >= 1800) return { title: "Grand Wordsmith", line: "A dictionary with reflexes — rare finishes and all." };
    if (score >= 1300) return { title: "Wordsmith", line: "Fast finishes and fine compounds — a proper climb." };
    if (score >= 900) return { title: "Compound Crafter", line: "Solid halves, joined with care. The top is close." };
    if (score >= 500) return { title: "Halfway Hero", line: "Half the ladder, all of the heart. Climb again." };
    if (solvedCount > 0) return { title: "Letter Learner", line: "Every compound you finished is one you now own." };
    return { title: "Blank Tile", line: "The ladder is patient. Type a finish and start again." };
  }

  window.HalfHalfEngine = {
    RUNGS: RUNGS,
    SECONDS_PER_RUNG: SECONDS_PER_RUNG,
    MAX_STRIKES: MAX_STRIKES,
    HINT_COST: HINT_COST,
    RARE_BONUS: RARE_BONUS,
    shuffled: shuffled,
    newGame: newGame,
    currentPrompt: currentPrompt,
    acceptedFinishes: acceptedFinishes,
    judge: judge,
    applyCorrect: applyCorrect,
    applyMiss: applyMiss,
    applyHint: applyHint,
    advance: advance,
    gradeFor: gradeFor,
  };
})();
