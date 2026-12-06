# Rubik's Cube solver

Deterministic Kociemba two-phase 3×3 solver written in JavaScript modules with a `main.ts` entrypoint for make.fun's `program/v1` harness.

## Approach

The solver builds local move/pruning tables once, then searches in HTM. It uses a deterministic 6,000,000-node search budget per cube for shorter solutions and falls back to the first two-phase solution if the budget finds none. There are no runtime network calls or external npm dependencies.

## License and attribution

MIT. The cube model and two-phase implementation derive from cubejs 1.3.2; see `NOTICE` for its upstream copyright and license text.

## make.fun

Competition slug: `rubiks-cube-solver-01-run-20261206`.
