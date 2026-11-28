/**
 * Matching the rules' patterns against Hebrew names.
 *
 * Hebrew writes five letters differently at the end of a word (ך ם ן ף ץ): "מעושן",
 * but "מעושנת", "מעושנים". A pattern written with a final letter also finds the
 * word with an ending that closes it (ת, ים, ות, ה): /מעושן/ finds "מעושנת". It
 * still doesn't find the letter in the middle of another word: /חם/ (hot) finds "חם"
 * and "חמים", not "חמאה" (butter); /שלם/ (whole) finds "שלמים", not "ירושלמי".
 */

const Regular = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
// The endings of an inflected word, closing it: מעושנת, מעושנים, טחונות, קלויה.
const Ending = '(?=(?:ת|ים|ות|ה)(?![א-ת]))';

/** A pattern's source with each final letter (outside [...]) also as the letter before an ending. */
function withEndings(source) {
  let out = '';
  let inClass = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '\\') {
      out += c + (source[i + 1] ?? '');
      i++;
      continue;
    }
    if (c === '[') inClass = true;
    else if (c === ']') inClass = false;
    out += !inClass && Regular[c] ? `(?:${c}|${Regular[c]}${Ending})` : c;
  }
  return out;
}

const compiled = new WeakMap();

/** Whether `pattern` is found in `name`, a final letter also before an ending (see above). */
export function matches(pattern, name) {
  let re = compiled.get(pattern);
  if (!re) compiled.set(pattern, (re = new RegExp(withEndings(pattern.source), pattern.flags)));
  return re.test(name);
}
