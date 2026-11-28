/**
 * Every product's aisle, for the app (chains/<key>.json gets it as a 4th field, an
 * index into the file's `aisles`): what the app shows a product under when it's
 * picked from the stores' list, scanned, or read from a receipt.
 *
 * 1. The rules (rules.mjs, corrections.mjs), on the product's fullest name in any
 *    chain (some chains cut names at 20 letters).
 * 2. A product no rule knows: the aisle its words point to, learned from the ones
 *    the rules sort (each word's aisles; all the name's words together), only
 *    when nearly sure (VoteSure).
 */
import fs from 'node:fs/promises';
import { aisleOf, wordsOf } from './rules.mjs';

// How sure the words must be to sort a product no rule knows.
const VoteSure = 0.95;
// Sizes and units: they say nothing about the product.
const Units = /^(גרם|גר|ג|קג|קילו|ליטר|מל|יח|יחידות|g|kg|ml|l|במשקל|ארוז|טרי)$/;

const features = (name) => [
  ...new Set(wordsOf(name).map((word) => word.toLowerCase()).filter((word) => word.length > 1 && !/\d/.test(word) && !Units.test(word))),
];

/**
 * The aisle of each product: `products` [name, by weight]; the result in the same
 * order (an aisle id, or null: not known). `framework`: framework.json.
 */
export function classifyAll(products, framework) {
  const aisles = framework.tabs.flatMap((tab) => tab.aisles.map((aisle) => aisle.id));
  const tabOfAisle = new Map(framework.tabs.flatMap((tab) => tab.aisles.map((aisle) => [aisle.id, tab.id])));
  const tabOf = (aisle) => tabOfAisle.get(aisle);
  const place = new Map(aisles.map((id, i) => [id, i]));
  const A = aisles.length;

  const ruled = products.map(([name, weighted]) => aisleOf(name, !!weighted, tabOf) ?? undefined);
  // Each word's count per aisle (the last slot: its total), from the sorted ones.
  const counts = new Map();
  const prior = new Float64Array(A);
  let sorted = 0;
  products.forEach(([name], i) => {
    if (!ruled[i]) return;
    const a = place.get(ruled[i]);
    prior[a]++;
    sorted++;
    for (const word of features(name)) {
      let c = counts.get(word);
      if (!c) counts.set(word, (c = new Float64Array(A + 1)));
      c[a]++;
      c[A]++;
    }
  });
  const logPrior = Array.from(prior, (n) => Math.log((n + 1) / (sorted + A)));

  return products.map(([name], i) => {
    if (ruled[i] !== undefined) return ruled[i];
    const score = logPrior.slice();
    let used = 0;
    for (const word of features(name)) {
      const c = counts.get(word);
      if (!c || c[A] < 2) continue;
      used++;
      for (let a = 0; a < A; a++) score[a] += Math.log((c[a] + 0.1) / (c[A] + 0.1 * A)) - logPrior[a];
    }
    if (used === 0) return null;
    const top = Math.max(...score);
    let total = 0;
    for (const s of score) total += Math.exp(s - top);
    const best = score.indexOf(top);
    return 1 / total >= VoteSure ? aisles[best] : null;
  });
}

/**
 * Adds each product's aisle to every chains/<key>.json under `outDir`: its products
 * become [barcode, name, by weight, aisle (index into `aisles`, -1: not known)].
 * A barcode is sorted once, by its fullest name in any chain.
 */
export async function writeAisles(outDir, framework) {
  const dir = new URL('./chains/', outDir);
  const files = (await fs.readdir(dir)).filter((file) => file.endsWith('.json'));
  const chains = await Promise.all(files.map(async (file) => [file, JSON.parse(await fs.readFile(new URL(file, dir), 'utf8'))]));
  const fullest = new Map();
  for (const [, { products }] of chains) {
    for (const [code, name, weighted] of products) {
      const known = fullest.get(code);
      const trimmed = (name ?? '').trim();
      if (!known || trimmed.length > known[0].length) fullest.set(code, [trimmed, weighted || known?.[1] || 0]);
      else if (weighted) known[1] = 1;
    }
  }
  const codes = [...fullest.keys()];
  const found = classifyAll(codes.map((code) => fullest.get(code)), framework);
  const aisles = framework.tabs.flatMap((tab) => tab.aisles.map((aisle) => aisle.id));
  const tabs = framework.tabs.flatMap((tab) => tab.aisles.map(() => tab.id));
  const place = new Map(aisles.map((id, i) => [id, i]));
  const byCode = new Map(codes.map((code, i) => [code, found[i] ? place.get(found[i]) : -1]));
  for (const [file, data] of chains) {
    data.aisles = aisles;
    data.tabs = tabs;
    data.products = data.products.map(([code, name, weighted]) => [code, name, weighted, byCode.get(code) ?? -1]);
    await fs.writeFile(new URL(file, dir), JSON.stringify(data));
  }
  const known = found.filter(Boolean).length;
  return { products: codes.length, sorted: known, share: Math.round((1000 * known) / codes.length) / 10 };
}
