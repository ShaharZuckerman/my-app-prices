// What the review already decided for names with these words: to stay consistent with
// earlier rounds. A reference for judging, not a rule.
//   node past.mjs <word> [word...]   names with all the words, as whole words
//   --part   also inside longer words (e.g. with Hebrew prefixes: ה, ו, ב, ל, מ, ש)
//   --all    every name, not only the first 40
import fs from 'node:fs';
import { answers, plain, queue } from './common.mjs';

const flags = new Set(process.argv.slice(2).filter((a) => a.startsWith('--')));
const words = process.argv.slice(2).filter((a) => !a.startsWith('--')).map(plain).filter(Boolean);
const all = queue();
const a = answers();
const done = new Set(
  fs.readdirSync(new URL('results/', import.meta.url)).filter((f) => /^r\d{4}\.tsv$/.test(f)).map((f) => +f.slice(1, 5)),
);
const rows = [];
for (const r of all) {
  const answer = a.get(r.i);
  if (!answer && !done.has(Math.floor(r.i / 200))) continue;
  const name = ` ${plain(r.name)} `;
  if (!words.every((w) => name.includes(flags.has('--part') ? w : ` ${w} `))) continue;
  rows.push([answer?.aisle ?? (answer ? `?(${answer.unsure})` : r.aisle), r.name]);
}
const counts = new Map();
for (const [aisle] of rows) counts.set(aisle, (counts.get(aisle) ?? 0) + 1);
console.log([...counts].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k}: ${v}`).join(', ') || 'nothing yet');
for (const [aisle, name] of flags.has('--all') ? rows : rows.slice(0, 40)) console.log(`${aisle}\t${name}`);
