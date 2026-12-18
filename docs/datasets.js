// The "Where is my data" card: every data set the app uses, which account and place holds it,
// how big it is (where the page can read it), and a link straight to that place.
const MiB = 1024 ** 2, GiB = 1024 ** 3;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const size = (b) => (b >= GiB ? (b / GiB).toFixed(2) + ' GiB' : b >= MiB ? (b / MiB).toFixed(1) + ' MiB' : Math.round(b / 1024) + ' KiB');
const box = document.getElementById('datasets');
const REPO = 'ShaharZuckerman/my-app-prices';
const sizes = {}; // branch -> { bytes, files, partial } | null

async function readBranch(name) {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/git/trees/${name}?recursive=1`);
    if (!r.ok) { sizes[name] = name === 'images' ? 'gone' : null; return; }
    const t = await r.json();
    const blobs = (t.tree || []).filter((f) => f.type === 'blob');
    sizes[name] = { bytes: blobs.reduce((n, f) => n + (f.size || 0), 0), files: blobs.length, partial: !!t.truncated };
  } catch { sizes[name] = null; }
}

function sizeText(name) {
  const s = sizes[name];
  if (s === undefined) return 'reading…';
  if (s === 'gone') return 'does not exist (deleted)';
  if (!s) return 'GitHub did not answer';
  return `${s.partial ? 'at least ' : ''}<b>${size(s.bytes)}</b> · ${s.files.toLocaleString()} files`;
}

let gallery = null; // null = closed, [] = loading, list of barcodes
async function openGallery() {
  gallery = [];
  draw();
  try {
    const t = await (await fetch(`https://api.github.com/repos/${REPO}/git/trees/images?recursive=1`)).json();
    gallery = (t.tree || []).filter((f) => /^p\/.+\.webp$/.test(f.path)).map((f) => f.path.slice(2, -5));
  } catch { gallery = null; }
  draw();
}
function galleryHtml() {
  if (gallery === null) return '<button class="gal" data-gal="open">👀 Show all the photos</button>';
  if (!gallery.length) return '<div class="mute">loading…</div>';
  return `<button class="gal" data-gal="close">Hide the photos</button>
    <div class="mute small">${gallery.length} photos. Tap one to open its Open Food Facts page.</div>
    <div class="photos">${gallery.map((c) => `<a href="https://world.openfoodfacts.org/product/${c}" target="_blank" rel="noopener"><img loading="lazy" alt="${c}" src="https://raw.githubusercontent.com/${REPO}/images/p/${c}.webp"></a>`).join('')}</div>`;
}

function draw() {
  const gh = (p) => `https://github.com/${REPO}${p}`;
  const rows = [
    ['💰', 'Store prices', 'GitHub · my-app-prices · branch “data”', 'Built every night. The app downloads it. Safe to leave; it is replaced daily.', sizeText('data'), gh('/tree/data'), null],
    ['🧮', 'Price builder and this page', 'GitHub · my-app-prices · branch “main”', 'The code that builds prices, plus this control page.', sizeText('main'), gh(''), null],
    ['📷', 'Product photos (test, idea dropped)', 'GitHub · my-app-prices · branch “images”', 'A test of 192 Open Food Facts photos. Nothing in the app reads it.', sizeText('images'), gh('/tree/images'),
      sizes.images === 'gone' ? null : 'To delete: open the link → click the branch menu → “View all branches” → bin icon next to “images”. (Works on a phone.)'],
    ['📱', 'The app’s code', 'GitHub · my-app (private) · branches “main” and “design-lab”', 'main = the app everyone has, design-lab = your test app.', 'private, not readable from this page', 'https://github.com/ShaharZuckerman/my-app', null],
    ['🔥', 'Households, lists, purchases, carts, recipes, users', 'Firebase · Firestore + Authentication', 'The live shared data. Sizes are in the Accounts card below.', 'see below', 'https://console.firebase.google.com/', null],
    ['📦', 'App updates (preview and staging)', 'Expo · EAS Update', 'Each publish is kept as a version you can roll back to.', 'not readable from here', 'https://expo.dev/accounts/shaharzuckerman/projects', null],
    ['🏗️', 'Installable app files (APK)', 'Expo · EAS Build, and your computer (Documents\\Grocery List versions)', 'Only needed when a new native build is made.', 'not readable from here', 'https://expo.dev/accounts/shaharzuckerman/projects', null],
  ];
  box.innerHTML = rows.map(([icon, name, where, what, sz, link, hint]) => `<div class="acct">
    <div class="acct-h"><span>${icon} <b>${esc(name)}</b></span><a href="${link}" target="_blank" rel="noopener">open ↗</a></div>
    <div class="mute">📍 ${esc(where)}</div><div class="mute">${esc(what)}</div><div>${sz}</div>
    ${hint ? `<div class="mute small">${esc(hint)}</div>` : ''}${name.startsWith('Product photos') && sizes.images !== 'gone' ? galleryHtml() : ''}</div>`).join('');
}

box.addEventListener('click', (e) => {
  const b = e.target.closest('[data-gal]');
  if (!b) return;
  if (b.dataset.gal === 'open') openGallery(); else { gallery = null; draw(); }
});
draw();
Promise.all(['data', 'main', 'images'].map(readBranch)).then(draw);
