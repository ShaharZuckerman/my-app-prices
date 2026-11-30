// Makes queue.tsv: every distinct product name in the chains' files (node prepare.mjs <chains dir>),
// with how the rules sort it now; the ones the rules aren't sure of first, then the most sold.
import fs from 'node:fs';
import { file, plain } from './common.mjs';

const dir = process.argv[2];
const { classifyAll } = await import('../classify.mjs');
const { aisleOf, productWord } = await import('../rules.mjs');
const fw = JSON.parse(fs.readFileSync(new URL('../framework.json', import.meta.url), 'utf8'));
const tabOfAisle = new Map(fw.tabs.flatMap((t) => t.aisles.map((a) => [a.id, t.id])));
const tabOf = (a) => tabOfAisle.get(a);
const fullest = new Map();
const chains = new Map();
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  for (const [code, name, w] of JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')).products) {
    const known = fullest.get(code);
    const trimmed = (name ?? '').replace(/\s+/g, ' ').trim();
    if (!known || trimmed.length > known[0].length) fullest.set(code, [trimmed, w || known?.[1] || 0]);
    else if (w) known[1] = 1;
    chains.set(code, (chains.get(code) ?? new Set()).add(f));
  }
}
const codes = [...fullest.keys()];
const items = codes.map((c) => fullest.get(c));
const found = classifyAll(items, fw);
// One line per name (by weight or not): its fullest form, in how many chains.
const byName = new Map();
codes.forEach((code, i) => {
  const [name, w] = items[i];
  if (!plain(name)) return;
  const key = `${w ? 'W' : '-'}${plain(name)}`;
  const ruled = aisleOf(name, !!w, tabOf);
  const sure = ruled !== undefined && ruled !== null && productWord(name, tabOf)?.weak !== true;
  const row = byName.get(key) ?? { name: (w ? 'W ' : '') + name, aisle: found[i] ?? '-', sure, chains: 0 };
  row.chains = Math.max(row.chains, chains.get(code).size);
  byName.set(key, row);
});
const rows = [...byName.values()].sort((a, b) => Number(a.sure) - Number(b.sure) || b.chains - a.chains);
fs.writeFileSync(
  file('queue.tsv'),
  rows.map((r, i) => [i, r.aisle, r.chains, r.name.replace(/[\t\n\r]+/g, ' ')].join('\t')).join('\n') + '\n',
);
console.log('names', rows.length, 'rules unsure', rows.filter((r) => !r.sure).length);
