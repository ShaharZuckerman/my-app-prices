// A product's package size: from what its chain's price file says (quantity and
// unit, or the price per unit of measure), or else from its name ("יוגורט 3% 150 גרם").
// Written in chains/<key>.json as the 5th field of each product: "700g", "1000ml",
// "6u" (units), or "" when it isn't known. Used by the app's "Cheapest" mode to
// compare products by price per 100 g / 100 ml / unit (and per kg when weighed).

const Num = String.raw`(\d+(?:[.,]\d+)?)`;
const Quote = String.raw`["״'׳]?`;
const InName = [
  [new RegExp(`${Num}\\s*(?:ק${Quote}ג|קילו|קילוגרם)(?![א-ת])`), 'g', 1000],
  [new RegExp(`${Num}\\s*(?:גרם|גר|ג${Quote})(?![א-ת])`), 'g', 1],
  [new RegExp(`${Num}\\s*(?:ליטר|ל${Quote})(?![א-ת])`), 'ml', 1000],
  [new RegExp(`${Num}\\s*(?:מ${Quote}ל|מיליליטר|מ)(?![א-ת])`), 'ml', 1],
  [new RegExp(`${Num}\\s*(?:יח${Quote}|יחידות|יחידה|גלילים|גליל|רולים|שקיות|כוסות|צלחות|טבליות|קפסולות|מגבונים)(?![א-ת])`), 'u', 1],
];
const Times = new RegExp(`(\\d+)\\s*[*xX×]\\s*${Num}`);
const parse = (text) => Number(String(text).replace(',', '.'));

// An amount next to one of these is what's in the food ("חלבון 20 גרם": 20 g of protein), not the package.
const Nutrient = /(?:חלבון|סוכר|שומן|פחמימות|סיבים|נתרן|מלח|קלוריות)/;
const NutrientBefore = new RegExp(`${Nutrient.source}\\s*$`);
const NutrientAfter = new RegExp(`^\\s*${Nutrient.source}`);
const FoodAmountMax = 60;

/**
 * The size in a name: { kind: 'g'|'ml'|'u', amount }, or null. With several ("חלבון 20
 * גרם 200ג"), amounts of protein, sugar and the like are left out, and of the others
 * the biggest is the package.
 */
export function sizeInName(name) {
  const text = String(name ?? '');
  for (const [pattern, kind, factor] of InName) {
    let best = null;
    for (const found of text.matchAll(new RegExp(pattern.source, 'g'))) {
      let amount = parse(found[1]) * factor;
      const at = found.index ?? 0;
      const food =
        amount <= FoodAmountMax &&
        (NutrientBefore.test(text.slice(0, at)) || NutrientAfter.test(text.slice(at + found[0].length)));
      if (food) continue;
      const times = text.match(Times);
      // "4 * 100 גרם": 4 packs of 100 g.
      if (times && Math.abs(parse(times[2]) * factor - amount) < 0.001) amount *= Number(times[1]);
      // A few grams or millilitres is a misreading ("3ג" in "ענק3ג").
      if (amount > 0 && (kind === 'u' || amount >= 10) && (!best || amount > best.amount)) {
        best = { kind, amount };
      }
    }
    if (best) return best;
  }
  return null;
}

/** A unit as written in a price file ("גרם", 'ק"ג', "מ\"ל", "ליטר", "יחידה"): its kind and size in g / ml / units. */
function unitOf(text) {
  const t = String(text ?? '').replace(/["״'׳.\s]+/g, '').toLowerCase();
  if (!t) return null;
  if (/^(גרם|גר|ג|g|gr|gram|grams)$/.test(t)) return { kind: 'g', factor: 1 };
  if (/^(קג|קילו|קילוגרם|kg|kilo)$/.test(t)) return { kind: 'g', factor: 1000 };
  if (/^(מל|מיליליטר|ml)$/.test(t)) return { kind: 'ml', factor: 1 };
  if (/^(ליטר|ל|l|lt|liter|litre)$/.test(t)) return { kind: 'ml', factor: 1000 };
  if (/^(יחידה|יחידות|יח|unit|units)$/.test(t)) return { kind: 'u', factor: 1 };
  return null;
}

/** "100 גרם" / 'ק"ג' / "1 ליטר": the amount the unit price is for, { kind, amount }, or null. */
function referenceOf(text) {
  const found = String(text ?? '').trim().match(/^(\d+(?:[.,]\d+)?)?\s*(.*)$/);
  if (!found) return null;
  const unit = unitOf(found[2]);
  if (!unit || unit.kind === 'u') return null;
  return { kind: unit.kind, amount: (found[1] ? parse(found[1]) : 1) * unit.factor };
}

/**
 * The size from a price file's item: its quantity and unit when it's in grams or
 * millilitres; else worked out from the price per unit of measure (price 9.90 at
 * 2.475 per 100 g = 400 g). Null when it says nothing usable.
 */
export function sizeFromFile({ quantity, unit, unitOfMeasure, unitPrice, price, weighted }) {
  if (weighted) return { kind: 'g', amount: 1000 };
  const own = unitOf(unit);
  if (own && own.kind !== 'u' && quantity > 0) {
    const amount = quantity * own.factor;
    if (amount >= 10) return { kind: own.kind, amount };
  }
  const reference = referenceOf(unitOfMeasure) ?? referenceOf(unit);
  if (reference && unitPrice > 0 && price > 0) {
    const amount = (price / unitPrice) * reference.amount;
    // Prices are rounded, so the result is a little off: round to a likely size.
    if (amount >= 10 && amount <= 100000) {
      const step = amount < 100 ? 1 : amount < 1000 ? 5 : 10;
      return { kind: reference.kind, amount: Math.round(amount / step) * step };
    }
  }
  return null;
}

/** "700g", "1000ml", "6u": how a size is written in the chain files ("" for none). */
export function sizeCode(size) {
  return size ? `${Math.round(size.amount * 100) / 100}${size.kind}` : '';
}

/** The size a product gets: the file's, unless its name plainly says another size. */
export function chooseSize(fromFile, fromName) {
  if (!fromFile) return { size: fromName, source: fromName ? 'name' : 'none' };
  if (!fromName) return { size: fromFile, source: 'file' };
  if (fromFile.kind === fromName.kind && Math.abs(fromFile.amount - fromName.amount) <= 0.1 * fromName.amount) {
    return { size: fromFile, source: 'file' };
  }
  // The name is what's printed on the package; counted in the report.
  return { size: fromName, source: 'name-over-file' };
}
