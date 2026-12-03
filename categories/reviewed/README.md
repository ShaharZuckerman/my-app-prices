# Full review of the product sorting

Every distinct product name in the chains' price files (146,000) checked one by one by
Claude: which area of the store it is in. The nightly build uses these answers first
(table.mjs, in ../classify.mjs) and the rules only for names not checked yet.

## Files
- `queue.tsv`: every name: index, how the rules sorted it, in how many chains, name
  (`W ` = sold by weight). The ones the rules weren't sure of first, then the most sold.
  Made by `node prepare.mjs <chains dir>`; don't remake it mid-review (the indexes would change).
- `results/rNNNN.tsv`: each round's answers: `index aisle` (moved), `index ? note` (unsure).
  A name of the round not listed was checked and is right as the rules have it.
  `results/a-pilot.tsv`: the first test (2,000 products).
- `progress.json`: each round's start and end, sizes. `STATUS.md`: progress for people.
- `unsure.tsv`: the names left for later, with why.

## Many sessions at once
GUIDE.md is the full guide for a reviewer. Each session takes its own rounds by number:
`node round.mjs show N`, then `node round.mjs save N` (it writes only that round's files,
so sessions never collide). Afterwards `node collect.mjs` adds them to progress.json, then
`node status.mjs`, commit and push (one session does the git part).

## Continuing, one session (any session, any computer: clone the repo first)
1. `node categories/reviewed/next.mjs`: the next round's 200 names, with their aisle now.
2. Decide for each name where it is in a store (the aisles are in ../framework.json).
   Same products, same place: a store area, not what the product "is" (pesto spread is
   with the refrigerated salads; packed cheese in dairy, by weight at the cheese counter).
3. `node categories/reviewed/save.mjs` with the answers on stdin, one a line:
   `index aisle` for a name in the wrong place, `index ? why` when unsure.
4. Every few rounds: `node categories/reviewed/status.mjs`, then commit and push.

Model: Opus 5.5, medium effort. Started 2026-12-01.
