// Adds the rounds saved with round.mjs (results/meta/) to progress.json, in order.
import fs from 'node:fs';
import { file, progress, saveProgress } from './common.mjs';

const p = progress();
const dir = file('results/meta/');
let added = 0;
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const meta = JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'));
  if (!meta.end) continue;
  const at = p.rounds.findIndex((r) => r.n === meta.n);
  if (at >= 0) p.rounds[at] = meta;
  else p.rounds.push(meta);
  added++;
}
p.rounds.sort((a, b) => a.n - b.n);
saveProgress(p);
const done = new Set(p.rounds.filter((r) => r.end).map((r) => r.n));
let missing = [];
for (let n = 0; n <= Math.max(...done); n++) if (!done.has(n)) missing.push(n);
console.log(`${added} rounds from results/meta; ${done.size} done; not done yet below the last: ${missing.join(' ') || 'none'}`);
