// The review's progress, written to STATUS.md (and printed).
import fs from 'node:fs';
import { aisleIds, answers, file, progress, queue } from './common.mjs';

const p = progress();
const all = queue();
const done = p.rounds.filter((r) => r.end);
const names = done.reduce((s, r) => s + r.names, 0);
const changed = done.reduce((s, r) => s + r.changed, 0);
const unsure = done.reduce((s, r) => s + r.unsure, 0);
const activeMs = done.reduce((s, r) => s + (Date.parse(r.end) - Date.parse(r.start)), 0);
const hours = (ms) => (ms / 3600000).toFixed(1);
const letters = done.reduce((s, r) => s + (r.letters ?? 0), 0);
// Tokens: what the rounds' text comes to, and with the thinking and the work around it
// (about 3 times, from the test). Only an estimate: Claude's usage page has the real count.
const textTokens = Math.round(letters / 2.5);
const perRound = done.length ? (Date.now() - Date.parse(done[0].start)) : 0;
const left = all.length - names;
const msPerName = names ? activeMs / names : 0;
const tabs = aisleIds();
const a = answers();
const tabChanges = [...a.entries()].filter(([i, v]) => v.aisle && tabs.get(v.aisle) !== tabs.get(all[i].aisle)).length;
const moved = [...a.values()].filter((v) => v.aisle).length;
const unsureNow = [...a.values()].filter((v) => v.unsure !== undefined).length;
const lines = [
  '# Full review of the product sorting',
  '',
  `Updated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
  '',
  `| | |`,
  `|---|---|`,
  `| Names checked | ${names.toLocaleString()} (and 2,000 in the first test) of ${all.length.toLocaleString()} (${((100 * names) / all.length).toFixed(1)}%) |`,
  `| Rounds done | ${done.length} of ${Math.ceil(all.length / 200)} |`,
  `| Moved to another category | ${tabChanges.toLocaleString()} |`,
  `| Moved to another shelf, same category | ${(moved - tabChanges).toLocaleString()} |`,
  `| Unsure, kept for later | ${unsureNow.toLocaleString()} (unsure.tsv) |`,
  `| Working time | ${hours(activeMs)} hours |`,
  `| Since the start | ${hours(perRound)} hours (with breaks) |`,
  `| Time left at this pace | about ${hours(left * msPerName)} hours of work |`,
  `| Tokens, estimated | about ${(textTokens * 3).toLocaleString()} so far, ${(done.length ? Math.round((textTokens * 3) / done.length) : 0).toLocaleString()} a round |`,
  '',
  'Tokens are an estimate from the text of the rounds; the real use (with thinking) is on the Claude usage page.',
];
fs.writeFileSync(file('STATUS.md'), lines.join('\n') + '\n');
fs.writeFileSync(
  file('unsure.tsv'),
  [...a.entries()].filter(([, v]) => v.unsure !== undefined).map(([i, v]) => [i, all[i].aisle, all[i].name, v.unsure].join('\t')).join('\n') + '\n',
);
console.log(lines.slice(4).join('\n'));
