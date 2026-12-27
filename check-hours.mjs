// Which sources have the stores' opening hours? A check, run by hand on a computer in Israel:
//   node check-hours.mjs
// Reads the chains' own branch lists (the same ones build.mjs reads) and OpenStreetMap, and
// prints how many branches come with hours, with two examples of each. Changes nothing.

const Agent = 'my-app-prices (github.com/ShaharZuckerman/my-app-prices)';
const get = async (url, options = {}) => {
  const response = await fetch(url, {
    ...options,
    headers: { 'User-Agent': Agent },
    signal: AbortSignal.timeout(options.wait ?? 40_000),
  });
  if (!response.ok) throw new Error(`answer ${response.status}`);
  return response.text();
};

function arrayAfter(page, key) {
  const at = page.indexOf(`"${key}":`);
  if (at < 0) return [];
  const start = page.indexOf('[', at);
  let depth = 0;
  for (let i = start; i < page.length; i++) {
    if (page[i] === '[') depth++;
    else if (page[i] === ']' && --depth === 0) return JSON.parse(page.slice(start, i + 1));
  }
  return [];
}

/** Every field of a branch that looks like hours: by its name, or a time (08:30) in it. */
function hourFields(value, path = '') {
  if (value === null || value === undefined || value === '') return [];
  if (typeof value === 'object')
    return Object.entries(value).flatMap(([key, inner]) => hourFields(inner, `${path}.${key}`));
  const said = String(value);
  const last = path.split('.').pop();
  if (/creat|updat|delet|publish|modified/i.test(last)) return [];
  return /\b\d{1,2}:\d{2}\b/.test(said) || /hour|open|clos|שעות|פתיחה/i.test(path)
    ? [[path.slice(1), said.replace(/\s+/g, ' ').slice(0, 160)]]
    : [];
}

function show(name, branches) {
  const withTimes = branches.filter((branch) =>
    hourFields(branch).some(([, said]) => /\d{1,2}:\d{2}/.test(said)),
  );
  console.log(`\n${name}: ${branches.length} branches, ${withTimes.length} with hours`);
  console.log(`  fields: ${Object.keys(branches[0] ?? {}).join(', ').slice(0, 700)}`);
  for (const branch of (withTimes.length ? withTimes : branches).slice(0, 2)) {
    console.log('  example:');
    for (const [path, said] of hourFields(branch).slice(0, 16)) console.log(`    ${path} = ${said}`);
  }
}

const Sources = {
  async Shufersal() {
    const feed = await get('https://www.shufersal.co.il/feeds/rsssnifim.json');
    return JSON.parse(feed.replace(/^\uFEFF/, '')).BranchList ?? [];
  },
  async 'Rami Levy'() {
    return JSON.parse(await get('https://www.rami-levy.co.il/api/stores')).stores?.data ?? [];
  },
  async Carrefour() {
    return arrayAfter(await get('https://brand.carrefour.co.il/branches'), 'branchesArr');
  },
  async Victory() {
    const page = await get('https://www.victory.co.il/branches/');
    return [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(
      ([, json]) => {
        try {
          const place = JSON.parse(json);
          return place?.geo ? [place] : [];
        } catch {
          return [];
        }
      },
    );
  },
};

// The chains' names as OpenStreetMap writes them.
const Names = {
  shufersal: /shufersal|שופרסל/i,
  'super-pharm': /super-?\s?pharm|סופר-?\s?פארם/i,
  'paz-yellow': /yellow|ילו/i,
  carrefour: /carrefour|קרפור/i,
  'rami-levy': /rami lev|רמי לוי/i,
  victory: /victory|ויקטורי/i,
  'mahsanei-hashuk': /mahsan|מחסני השוק/i,
  'tiv-taam': /tiv ta|טיב טעם/i,
  yohananof: /yo[ck]?hananof|יוחננוף/i,
  freshmarket: /fresh ?market|פרש ?מרקט/i,
  'super-yuda': /yuda|יודה/i,
  keshet: /keshet|קשת טעמים/i,
  'osher-ad': /osher ad|אושר עד/i,
  'hazi-hinam': /hazi hinam|חצי חינם/i,
  'stop-market': /stop market|סטופ מרקט/i,
  politzer: /politzer|פוליצר/i,
  'salach-dabach': /dab+ah|דבאח/i,
};

async function openStreetMap() {
  const query =
    '[out:json][timeout:90];area["ISO3166-1"="IL"][admin_level=2]->.il;' +
    'nwr["shop"~"^(supermarket|convenience|chemist|deli)$"](area.il);out tags;' +
    'nwr["amenity"="pharmacy"](area.il);out tags;';
  const text = await get('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: new URLSearchParams({ data: query }),
    wait: 120_000,
  });
  const shops = JSON.parse(text).elements.map((element) => element.tags ?? {});
  console.log(`\nOpenStreetMap: ${shops.length} shops`);
  for (const [chain, name] of Object.entries(Names)) {
    const own = shops.filter((tags) =>
      name.test(['name', 'name:he', 'name:en', 'brand', 'brand:he', 'brand:en'].map((key) => tags[key]).join(' ')),
    );
    const open = own.filter((tags) => tags.opening_hours);
    console.log(`  ${chain}: ${own.length} on the map, ${open.length} with hours   ${open[0]?.opening_hours ?? ''}`);
  }
}

console.log('Checking which stores publish their opening hours (up to 2 minutes)...');
for (const [name, read] of Object.entries(Sources)) {
  try {
    show(name, await read());
  } catch (error) {
    console.log(`\n${name}: couldn't be read (${error.message})`);
  }
}
await openStreetMap().catch((error) => console.log(`\nOpenStreetMap: couldn't be read (${error.message})`));
console.log('\nDone. Copy everything above into the chat.');
