# Rubik's Cube solver

[![make.fun bounty](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![Rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/Trisna-ops/rubiks-cube-solver-20261206/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![Reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/Trisna-ops/rubiks-cube-solver-20261206/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)

Deterministic Kociemba two-phase 3×3 solver written in JavaScript modules with a `main.ts` entrypoint for make.fun's `program/v1` harness.

## Approach

The solver builds local move/pruning tables once, then searches in HTM. It uses a deterministic 6,000,000-node search budget per cube for shorter solutions and falls back to the first two-phase solution if the budget finds none. There are no runtime network calls or external npm dependencies.

## License and attribution

MIT. The cube model and two-phase implementation derive from cubejs 1.3.2; see `NOTICE` for its upstream copyright and license text.

## make.fun

[Build the best Rubik's Cube solver, 6 December 2026](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206).