// For several sessions working at once (see README.md): any round by its number.
//   node round.mjs show N   the round's 200 names (index, aisle now, name)
//   node round.mjs save N   its answers on stdin, like save.mjs ("index aisle" / "index ? why")
// It writes only results/rNNNN.tsv and results/meta/rNNNN.json, so rounds never collide;
// node collect.mjs then adds them to progress.json.
import fs from 'node:fs';
import { RoundSize, aisleIds, file, queue } from './common.mjs';

const [what, n] = [process.argv[2], +process.argv[3]];
const all = queue();
const first = n * RoundSize;
const last = Math.min(all.length, first + RoundSize) - 1;
if (!(Number.isInteger(n) && first < all.length)) throw new Error(`no round ${process.argv[3]}`);
const tag = `r${String(n).padStart(4, '0')}`;
const metaFile = file(`results/meta/${tag}.json`);
const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : { n };

if (what === 'show') {
  meta.start ??= new Date().toISOString();
  fs.writeFileSync(metaFile, JSON.stringify(meta));
  if (fs.existsSync(file(`results/${tag}.tsv`))) console.log(`(round ${n} was already saved; saving again replaces it)`);
  console.log(`ROUND ${n} (${first}-${last} of ${all.length})`);
  for (const r of all.slice(first, last + 1)) console.log(`${r.i}\t${r.aisle}\t${r.name}`);
} else if (what === 'save') {
  const aisles = aisleIds();
  const input = fs.readFileSync(0, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const seen = new Set();
  const lines = input.map((line) => {
    const [i, aisle, ...note] = line.split(/\s+/);
    const at = +i;
    if (!(at >= first && at <= last)) throw new Error(`not in round ${n}: ${line}`);
    if (seen.has(at)) throw new Error(`twice: ${line}`);
    seen.add(at);
    if (aisle !== '?' && !aisles.has(aisle)) throw new Error(`no such aisle: ${line}`);
    if (aisle === all[at].aisle) throw new Error(`already there (leave it out): ${line}`);
    return [at, aisle, ...note].join('\t');
  });
  fs.writeFileSync(file(`results/${tag}.tsv`), lines.length ? lines.join('\n') + '\n' : '');
  Object.assign(meta, {
    start: meta.start ?? new Date().toISOString(),
    end: new Date().toISOString(),
    names: last - first + 1,
    changed: lines.filter((l) => l.split('\t')[1] !== '?').length,
    unsure: lines.filter((l) => l.split('\t')[1] === '?').length,
    letters: all.slice(first, last + 1).reduce((s, r) => s + r.name.length + 20, 0) + input.join('\n').length,
  });
  fs.writeFileSync(metaFile, JSON.stringify(meta));
  console.log(`round ${n} saved: ${meta.changed} changed, ${meta.unsure} unsure`);
} else throw new Error('use: node round.mjs show N | save N');
