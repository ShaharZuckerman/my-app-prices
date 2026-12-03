// Prints the next round to go over (and notes when it was started).
import { RoundSize, progress, queue, saveProgress } from './common.mjs';

const p = progress();
const all = queue();
// The first round not done (rounds can be done out of order by round.mjs).
const ended = new Set(p.rounds.filter((r) => r.end).map((r) => r.n));
let round = 0;
while (ended.has(round)) round++;
const from = round * RoundSize;
if (from >= all.length) {
  console.log('ALL DONE');
  process.exit(0);
}
const rows = all.slice(from, from + RoundSize);
const open = p.rounds.find((r) => r.n === round);
if (!open) p.rounds.push({ n: round, start: new Date().toISOString() });
saveProgress(p);
console.log(`ROUND ${round} (${from}-${from + rows.length - 1} of ${all.length})`);
for (const r of rows) console.log(`${r.i}\t${r.aisle}\t${r.name}`);
