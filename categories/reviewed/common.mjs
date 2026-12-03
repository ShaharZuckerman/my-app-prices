// Shared by the full review's scripts (see README.md).
import fs from 'node:fs';

export const Here = new URL('./', import.meta.url);
export const RoundSize = 200;
export const file = (name) => new URL(name, Here);

/** A name as it's compared: lower case, letters and digits only. */
export const plain = (name) =>
  String(name ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** The queue: one line per distinct name: index, current aisle, chains, name. */
export function queue() {
  return fs
    .readFileSync(file('queue.tsv'), 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const [i, aisle, chains, name] = line.split('\t');
      return { i: +i, aisle, chains: +chains, name };
    });
}

export function progress() {
  try {
    return JSON.parse(fs.readFileSync(file('progress.json'), 'utf8'));
  } catch {
    return { rounds: [] };
  }
}

export function saveProgress(p) {
  fs.writeFileSync(file('progress.json'), JSON.stringify(p, null, 1));
}

/** Every answer so far: index → { aisle } or { unsure: note }. */
export function answers() {
  const all = new Map();
  const dir = file('results/');
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.tsv')).sort()) {
    for (const line of fs.readFileSync(new URL(f, dir), 'utf8').split(/\r?\n/).filter(Boolean)) {
      const [i, aisle, ...note] = line.split('\t');
      all.set(+i, aisle === '?' ? { unsure: note.join(' ') } : { aisle });
    }
  }
  return all;
}

export function aisleIds() {
  const fw = JSON.parse(fs.readFileSync(new URL('../framework.json', Here), 'utf8'));
  return new Map(fw.tabs.flatMap((t) => t.aisles.map((a) => [a.id, t.id])));
}
