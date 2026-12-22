/**
 * Every product's aisle, for the app (chains/<key>.json gets it as a 4th field, an
 * index into the file's `aisles`): what the app shows a product under when it's
 * picked from the stores' list, scanned, or read from a receipt.
 *
 * 1. The rules (rules.mjs, corrections.mjs), on the product's fullest name in any
 *    chain (some chains cut names at 20 letters).
 * 2. A product no rule knows: the aisle its words point to, learned from the ones
 *    the rules sort (each word's aisles; all the name's words together), only
 *    when nearly sure (VoteSure). The same when the rules went by a word that's often
 *    a taste, after a brand they don't know ("XYZ צ'דר"): the words' vote wins if
 *    it's nearly sure and in another tab.
 */
import fs from 'node:fs/promises';
import { aisleOf, productWord, weighedAisle, wordsOf } from './rules.mjs';
import { chooseSize, sizeCode, sizeInName } from '../pack-size.mjs';
import { reviewedAisles } from './reviewed/table.mjs';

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

  // (null: not a product, a coupon or a deposit: left unsorted.)
  const ruled = products.map(([name, weighted]) => aisleOf(name, !!weighted, tabOf));
  const weak = products.map(([name]) => productWord(name, tabOf)?.weak === true);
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

  // The aisle all the name's words point to, if nearly sure.
  const vote = (name) => {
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
    // Not fruit or vegetables when the name tells a taste or is a drink: they're the
    // flavor ("סן פלגרינו בטעם לימון", "XYZ תפוח 330 מ"ל").
    if (tabOf(aisles[best]) === 'produce' && /בטעם|טעם|בניחוח|ניחוח|במילוי|\d ?(מ"?ל|ליטר|ל')/.test(name)) return null;
    return 1 / total >= VoteSure ? aisles[best] : null;
  };

  // Checked one by one in the full review (reviewed/): that answer first.
  const reviewed = reviewedAisles();
  return products.map(([name, weighted], i) => {
    const checked = reviewed(name, weighted);
    if (checked) return checked;
    if (ruled[i] === null) return null;
    if (ruled[i] !== undefined && !weak[i]) return ruled[i];
    const voted = vote(name);
    const at = (aisle) => (weighted ? weighedAisle(aisle, name) : aisle);
    if (ruled[i] !== undefined) return voted && tabOf(voted) !== tabOf(ruled[i]) ? at(voted) : ruled[i];
    if (voted) return at(voted);
    // Still not known: a bottle of 750 ml is wine ("גוזף דרוהין, ברואי 750 מ"ל").
    return /(^|\D)750 ?מ/.test(name) ? 'wine' : null;
  });
}

// A store's own short code for loose produce (7290000000251): another thing in each
// chain (oranges at one, ham at another), so it's sorted per chain, by that chain's
// name. The same rule as the app's (ownCode in use-prices).
export function ownCode(code, weighted) {
  const bare = code.replace(/^0+/, '');
  return !!weighted && (bare.length < 8 || bare.startsWith('729000000'));
}

/**
 * Adds each product's aisle to every chains/<key>.json under `outDir`: its products
 * become [barcode, name, by weight, aisle (index into `aisles`, -1: not known), package size
 * ("700g", "1000ml", "6u"; "": not known)].
 * A barcode is sorted once, by its fullest name in any chain (a store's own code:
 * once in each chain).
 */
export async function writeAisles(outDir, framework) {
  const dir = new URL('./chains/', outDir);
  const files = (await fs.readdir(dir)).filter((file) => file.endsWith('.json'));
  const chains = await Promise.all(files.map(async (file) => [file, JSON.parse(await fs.readFile(new URL(file, dir), 'utf8'))]));
  const keyOf = (file, code, weighted) => (ownCode(code, weighted) ? `${file}:${code}` : code);
  const fullest = new Map();
  for (const [file, { products }] of chains) {
    for (const [code, name, weighted] of products) {
      const key = keyOf(file, code, weighted);
      const known = fullest.get(key);
      const trimmed = (name ?? '').trim();
      if (!known || trimmed.length > known[0].length) fullest.set(key, [trimmed, weighted || known?.[1] || 0]);
      else if (weighted) known[1] = 1;
    }
  }
  const codes = [...fullest.keys()];
  const found = classifyAll(codes.map((code) => fullest.get(code)), framework);
  const aisles = framework.tabs.flatMap((tab) => tab.aisles.map((aisle) => aisle.id));
  const tabs = framework.tabs.flatMap((tab) => tab.aisles.map(() => tab.id));
  const place = new Map(aisles.map((id, i) => [id, i]));
  const byCode = new Map(codes.map((code, i) => [code, found[i] ? place.get(found[i]) : -1]));
  // Each barcode's package size: from any chain's price file, checked against the
  // size in its fullest name (see pack-size.mjs). A product with neither has "".
  const fileSizes = new Map();
  for (const [file, { products }] of chains) {
    for (const [code, , weighted, , size] of products) {
      const key = keyOf(file, code, weighted);
      if (size && !fileSizes.has(key)) fileSizes.set(key, size);
    }
  }
  const decode = (text) => {
    const match = /^([\d.]+)(g|ml|u)$/.exec(text ?? '');
    return match ? { amount: Number(match[1]), kind: match[2] } : null;
  };
  // How many barcodes got their size from where (reported in report.json).
  const sizeReport = { file: 0, name: 0, 'name-over-file': 0, none: 0 };
  const sizeOf = new Map();
  for (const code of codes) {
    const { size, source } = chooseSize(decode(fileSizes.get(code)), sizeInName(fullest.get(code)[0]));
    sizeReport[source]++;
    sizeOf.set(code, sizeCode(size));
  }
  for (const [file, data] of chains) {
    data.aisles = aisles;
    data.tabs = tabs;
    data.products = data.products.map(([code, name, weighted]) => [
      code,
      name,
      weighted,
      byCode.get(keyOf(file, code, weighted)) ?? -1,
      sizeOf.get(keyOf(file, code, weighted)) ?? '',
    ]);
    await fs.writeFile(new URL(file, dir), JSON.stringify(data));
  }
  const known = found.filter(Boolean).length;
  return {
    products: codes.length,
    sorted: known,
    share: Math.round((1000 * known) / codes.length) / 10,
    sizes: sizeReport,
  };
}
