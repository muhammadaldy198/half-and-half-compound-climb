# HALF & HALF — Finish the Compound, Climb 10 Rungs

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=badge&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/muhammadaldy198/half-and-half-compound-climb/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/muhammadaldy198/half-and-half-compound-climb/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A browser word game about compound words. You are shown the first half —
`SUN + ____` — and type a finish that makes a real compound: SUNFLOWER,
SUNSET and SUNDAY all count.

## How to play

- Climb **10 rungs**, with **20 seconds** per rung and **3 strikes** before
  the climb ends.
- Type the missing half in the amber slot and press **Enter** (or click
  **Lock it in**) to answer.
- The twist: every rung has **more than one right finish**, and one rarer
  finish per rung pays a **+75 bonus**. Speed adds up to +100, and a streak
  of correct finishes raises a multiplier up to ×2.
- Stuck? The **Hint** button reveals a starting letter for **−30 points**.
- After every answer you see the completed compound in tiles, the points
  breakdown, or the finishes that would have counted on a miss. Finish the
  climb for a grade from Letter Learner to Grand Wordsmith.

Add `?seed=123456` to the page address to replay the same ladder; the seed
of the current ladder is shown under it.

## Running it

Open `game/index.html` in a desktop browser — static files only, no network,
no build step. `node main.ts` packages `game/` and `screenshots/` into
`MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json`.

## Files

- `game/index.html` — the page: board, ladder, how-to-play, verdict.
- `game/style.css` — warm paper, ink outlines, teal and amber tiles.
- `game/compounds.js` — the compound word bank (prompts, finishes, rare finish).
- `game/engine.js` — pure rules: seeded shuffle, scoring, streaks, grades.
- `game/ui.js` — drawing, the clock, keyboard and mouse.
- `vendor/makefun-game.ts` — dossier builder used by `main.ts`.
- `screenshots/` — renders of real play at 1280×800.
