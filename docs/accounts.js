// The Accounts card: every outside account the app lives on, what it holds, its free limit
// and (where it can be read) how much is used. Limits as published by each provider.
const GiB = 1024 ** 3, MiB = 1024 ** 2;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const size = (b) => (b >= GiB ? (b / GiB).toFixed(2) + ' GiB' : b >= MiB ? (b / MiB).toFixed(1) + ' MiB' : Math.round(b / 1024) + ' KiB');
const box = document.getElementById('accounts');

// Private, so the page can't read it: checked by hand (date given).
const PRIVATE_APP_REPO = { bytes: 7183 * 1024, checked: '16 Dec 2026' };

function gauge(used, limit, note) {
  if (used == null) return `<div class="mute">${note || 'not readable from here'}</div>`;
  const share = used / limit;
  const cls = share > 0.8 ? 'bad' : share > 0.5 ? 'warn' : 'ok';
  const pct = share < 0.001 ? '<0.1' : (share * 100).toFixed(share < 0.1 ? 1 : 0);
  return `<div class="bar"><i class="${cls}" style="width:${Math.max(1, Math.min(100, share * 100))}%"></i></div>
    <div><b>${size(used)}</b> of ${size(limit)} · ${pct}%${note ? ` <span class="mute">· ${note}</span>` : ''}</div>`;
}

const state = { github: null, ghTree: null, app: null };

async function readGithub() {
  try {
    const repo = await (await fetch('https://api.github.com/repos/ShaharZuckerman/my-app-prices')).json();
    const tree = await (await fetch('https://api.github.com/repos/ShaharZuckerman/my-app-prices/git/trees/main?recursive=1')).json();
    state.github = repo.size * 1024;
    state.ghTree = (tree.tree || []).filter((f) => f.path.startsWith('docs/') && f.type === 'blob').reduce((n, f) => n + (f.size || 0), 0);
  } catch { state.github = null; }
  draw();
}

function firestore() {
  const d = state.app;
  if (!d) return { used: null, note: 'sign in under “Users and their lists” to measure it', reads: '' };
  const enc = new TextEncoder();
  let docs = 0, bytes = 0, photos = 0, photoBytes = 0;
  const add = (o, path) => { docs++; bytes += enc.encode(JSON.stringify(o)).length + path.length + 32; };
  d.users.forEach((u) => add(u, 'users/xxxxxxxxxxxxxxxxxxxxxxxxxxxx'));
  d.households.forEach((h) => {
    const { members, items, purchases, ...own } = h;
    add(own, 'households/xxxxxxxxxxxxxxxxxxxx');
    [['members', members], ['items', items], ['purchases', purchases]].forEach(([name, list]) =>
      list.forEach((x) => add(x, `households/xxxxxxxxxxxxxxxxxxxx/${name}/xxxxxxxxxxxxxxxxxxxx`)));
  });
  // Receipt photos: this page can't open them (members only), but each purchase says how
  // many it has and their size (older ones don't: about 0.2 MB each).
  d.households.forEach((h) => h.purchases.forEach((p) => {
    const n = p.photos?.length ?? 0;
    photos += n;
    photoBytes += p.photosSize ?? n * 200_000;
  }));
  return { used: bytes + photoBytes, docs,
    note: `${docs.toLocaleString()} documents and ${photos.toLocaleString()} receipt photos (${(photoBytes / 1e6).toFixed(1)} MB; deleted after a year), estimate`,
    reads: docs };
}

function draw() {
  const fs = firestore();
  const rows = [
    ['🔥', 'Firebase · Firestore', 'The data: users, households, lists, purchases, receipt photos, saved carts, recipes',
      gauge(fs.used, 1 * GiB, fs.note) + (fs.used == null ? '' : `<div class="mute">Free also allows 50,000 reads, 20,000 writes and 20,000 deletes a day. Opening the Users section just now read ${fs.reads.toLocaleString()} documents; today’s total is in the Firebase console → Usage.</div>`),
      'https://console.firebase.google.com/', 'Free (Spark): 1 GiB stored. Over it, writing stops until you upgrade.'],
    ['🔑', 'Firebase · Authentication', 'Sign-in accounts',
      state.app ? `<div><b>${state.app.users.length}</b> user${state.app.users.length === 1 ? '' : 's'}</div>` : '<div class="mute">sign in under “Users and their lists” to count them</div>',
      'https://console.firebase.google.com/', 'No stored data to fill; I did not verify a user cap for your sign-in method.'],
    ['🐙', 'GitHub · my-app-prices (public)', 'The price builder, the nightly prices (branch “data”) and this page',
      gauge(state.github, 5 * GiB, state.github == null ? 'GitHub did not answer' : 'the repository, including prices'),
      'https://github.com/ShaharZuckerman/my-app-prices', 'Recommended maximum 5 GiB per repository (1 GiB ideal). Nightly runs are free for public repositories.'],
    ['🐙', 'GitHub · my-app (private)', 'The app’s code',
      gauge(PRIVATE_APP_REPO.bytes, 5 * GiB, `checked by hand ${PRIVATE_APP_REPO.checked}`),
      'https://github.com/ShaharZuckerman/my-app', 'Same 5 GiB recommendation. Private repositories have a monthly Actions-minutes allowance, but this one runs none that I know of.'],
    ['🌐', 'GitHub Pages (this page)', 'The control page itself',
      gauge(state.ghTree, 1 * GiB, 'the “docs” folder'),
      'https://github.com/ShaharZuckerman/my-app-prices/settings/pages', 'Published site up to 1 GiB; about 100 GiB traffic a month (soft).'],
    ['📦', 'Expo · EAS Update', 'The over-the-air app updates (both channels)',
      '<div class="mute">Not readable from here; see the Expo page, “Usage”.</div>',
      'https://expo.dev/accounts/shaharzuckerman/settings/billing', 'Free: 1,000 active users a month, 100 GiB traffic and 20 GiB storage.'],
    ['🏗️', 'Expo · EAS Build', 'The installable app (APK)',
      '<div class="mute">Not readable from here; see the Expo page, “Usage”. Building on your own computer (npm run build:local) doesn’t count.</div>',
      'https://expo.dev/accounts/shaharzuckerman/settings/billing', 'Free: a fixed number of builds a month (30 at last count, fewer for iOS), then none until next month.'],
  ];
  box.innerHTML = rows.map(([icon, name, what, used, link, limit]) => `<div class="acct">
      <div class="acct-h"><span>${icon} <b>${esc(name)}</b></span><a href="${link}" target="_blank" rel="noopener">open ↗</a></div>
      <div class="mute">${esc(what)}</div>${used}<div class="mute small">${esc(limit)}</div></div>`).join('') +
    `<p class="mute small">Also used, with no account of yours: Open Food Facts (product data and photos), OpenStreetMap (map tiles), MyMemory (translation), and the stores’ own price servers. Limits are the providers’ published free ones and can change; the provider’s page is the final word.</p>`;
}

window.addEventListener('appdata', (e) => { state.app = e.detail; draw(); });
draw();
readGithub();
