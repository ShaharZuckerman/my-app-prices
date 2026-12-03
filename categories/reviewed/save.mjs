// Saves a round's answers (stdin: "index aisle" for a change, "index ? note" for unsure;
// every other name of the round stays as the rules have it) and closes the round.
import fs from 'node:fs';
import { RoundSize, aisleIds, file, progress, queue, saveProgress } from './common.mjs';

const p = progress();
// The first round not done (rounds can be done out of order by round.mjs).
const ended = new Set(p.rounds.filter((r) => r.end).map((r) => r.n));
let round = 0;
while (ended.has(round)) round++;
const all = queue();
const first = round * RoundSize;
const last = Math.min(all.length, first + RoundSize) - 1;
const aisles = aisleIds();
const input = fs.readFileSync(0, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
const lines = input.map((line) => {
  const [i, aisle, ...note] = line.split(/\s+/);
  const at = +i;
  if (!(at >= first && at <= last)) throw new Error(`not in round ${round}: ${line}`);
  if (aisle !== '?' && !aisles.has(aisle)) throw new Error(`no such aisle: ${line}`);
  return [at, aisle, ...note].join('\t');
});
fs.writeFileSync(file(`results/r${String(round).padStart(4, '0')}.tsv`), lines.join('\n') + '\n');
const entry = p.rounds.find((r) => r.n === round) ?? { n: round, start: new Date().toISOString() };
Object.assign(entry, {
  end: new Date().toISOString(),
  names: last - first + 1,
  changed: lines.filter((l) => l.split('\t')[1] !== '?').length,
  unsure: lines.filter((l) => l.split('\t')[1] === '?').length,
  // Roughly what the round took to read and answer (Hebrew: about 2.5 letters a token).
  letters: all.slice(first, last + 1).reduce((s, r) => s + r.name.length + 20, 0) + input.join('\n').length,
});
if (!p.rounds.includes(entry)) p.rounds.push(entry);
saveProgress(p);
console.log(`round ${round} saved: ${entry.changed} changed, ${entry.unsure} unsure`);
