# Branchword — grow a word one letter at a time

[![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A word game people actually want to play: start from a 3-letter word and
grow it **one letter at a time**. Each round, type a real English word that
reuses every letter of the current word plus exactly one new letter —
`ART → RATE → GREAT → GARNET → GARNETS → GRANITES → MASTERING → MARKETINGS`.
How far can your branch grow?

- **Real wordplay, not luck:** any dictionary word that grows the current
  word counts, so every round has several good answers — and a few traps.
  A 1,300+ word dictionary ships with the game, no network needed.
- **Tension that fits a coffee break:** 7 rounds, 3 lives, 60 seconds per
  round. A wrong word or a timeout costs a life.
- **Scoring with stakes:** a valid growth scores length × 10 + time left +
  streak × 5. Hints reveal a possible next word for −15 points.
- **Fair and winnable:** every seeded start word is verified to have a
  full 7-growth chain to a 10-letter word, so the win is always reachable.
- **Deterministic:** `?seed=N` picks the start word;
  `?shot=start|play|end` stages a screenshot scene from the real rules.

## Controls

- **Keyboard:** type your word, Enter to grow it, H for a hint.
- **Mouse:** click Grow 🌱 to submit, 💡 Hint to reveal a word.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# out/ holds game/, screenshots/ and dossier.json
```

MIT licensed. Entry for the make.fun bounty
`u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01`
("Build a Word Game People Want to Play").
