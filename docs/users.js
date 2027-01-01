// The Users section: needs the manager's sign-in (an app account listed in `admins` in Firestore).
// Everything is read live and kept only in memory: nothing is saved in the browser but the sign-in.
import { isMedicine } from './medicine.js';

const CONFIG = {
  apiKey: 'AIzaSyDSWFkKCR_5fK1Lh6F3Qepxqb-rNu0Mm24',
  authDomain: 'my-app-a1267.firebaseapp.com',
  projectId: 'my-app-a1267',
};
const SDK = 'https://www.gstatic.com/firebasejs/11.0.2/';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const DAY = 864e5;
const when = (ms) => (ms ? new Date(ms).toLocaleDateString() : '–');
const rel = (ms) => { if (!ms) return '–'; const d = Math.floor((Date.now() - ms) / DAY);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };
const toMs = (v) => (v?.toMillis ? v.toMillis() : typeof v === 'number' ? v : 0);

const box = document.getElementById('users');
let fb = null;

function loginForm(message = '') {
  box.innerHTML = `<form id="login" class="login">
    <p class="mute" style="margin-top:0">Sign in with your own app account (the one listed as manager). Nothing is shown until you do.</p>
    <input name="email" type="email" placeholder="Email" autocomplete="username" required>
    <input name="password" type="password" placeholder="Password" autocomplete="current-password" required>
    <button type="submit">Sign in</button>
    <p class="err" id="loginError">${esc(message)}</p></form>`;
  document.getElementById('login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      const { auth, signInWithEmailAndPassword } = await sdk();
      await signInWithEmailAndPassword(auth, f.get('email'), f.get('password'));
    } catch (err) {
      document.getElementById('loginError').textContent = 'Could not sign in: ' + (err.code || err.message);
    }
  });
}

async function sdk() {
  if (fb) return fb;
  const [app, auth, store] = await Promise.all([
    import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js'),
  ]);
  const a = app.initializeApp(CONFIG);
  fb = { ...auth, ...store, auth: auth.getAuth(a), db: store.getFirestore(a) };
  return fb;
}

async function start() {
  if (new URLSearchParams(location.search).has('demo')) return show(demoData());
  box.innerHTML = '<p class="mute">Checking sign-in…</p>';
  let s;
  try { s = await sdk(); } catch { return loginForm('Could not load Firebase (offline?).'); }
  s.onAuthStateChanged(s.auth, async (user) => {
    if (!user) return loginForm();
    box.innerHTML = '<p class="mute">Signed in. Reading the data…</p>';
    try {
      const adminDoc = await s.getDoc(s.doc(s.db, 'admins', user.uid));
      if (!adminDoc.exists()) {
        box.innerHTML = `<p class="err">This account is not a manager yet.</p>
          <p class="mute">In the Firebase console → Firestore Database, create a collection <b>admins</b> with a document whose ID is
          <b>${esc(user.uid)}</b> (any field, e.g. role = admin). Also paste the latest <b>firestore.rules</b> there. Then reload.</p>
          <button id="out">Sign out</button>`;
        document.getElementById('out').onclick = () => s.signOut(s.auth);
        return;
      }
      show(await load(s));
    } catch (err) {
      box.innerHTML = `<p class="err">Could not read the data: ${esc(err.code || err.message)}</p>
        <p class="mute">If it says permission-denied, paste the latest <b>firestore.rules</b> in the Firebase console and publish.</p>
        <button id="out">Sign out</button>`;
      document.getElementById('out').onclick = () => s.signOut(s.auth);
    }
  });
}

async function load(s) {
  const all = (path) => s.getDocs(s.collection(s.db, ...path)).then((r) => r.docs.map((d) => ({ id: d.id, ...d.data() })));
  const [users, households] = await Promise.all([all(['users']), all(['households'])]);
  const detailed = await Promise.all(households.map(async (h) => {
    const [members, items, purchases] = await Promise.all([
      all(['households', h.id, 'members']), all(['households', h.id, 'items']), all(['households', h.id, 'purchases']),
    ]);
    return { ...h, members, items, purchases };
  }));
  return { users, households: detailed };
}

/**
 * Medicines and the like are private: taken out as soon as the data arrives, before anything is
 * counted, searched or shown (and the receipts' links, which open the whole receipt).
 */
function withoutPrivate(data) {
  const clean = (items, store) => (items || []).filter((i) => !isMedicine(String(i?.name ?? ''), store, i?.category));
  return { ...data, households: data.households.map((h) => ({
    ...h,
    items: clean(h.items),
    purchases: h.purchases.map(({ receiptLink, ...p }) => ({ ...p, digital: !!receiptLink, items: clean(p.items, p.store) })),
  })) };
}

/** A receipt (read from a link or a photo), or a list closed in the store. */
const isReceipt = (p) => !!(p.fromReceipt || p.digital || p.store);
const amount = (i) => (i.weightKg ? ` ${+i.weightKg.toFixed(3)} kg` : i.quantity > 1 ? ` ×${i.quantity}` : '');

/** One closed list or receipt: a line, which opens to everything that was on it. */
function purchaseRow(p, open) {
  const day = p.closedAt ? new Date(p.closedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '–';
  return `<details class="trip"${open ? ' open' : ''}><summary>${isReceipt(p) ? '🧾' : '🛒'} <b>${day}</b>
    <span class="mute"> · <bdi>${esc(isReceipt(p) ? p.store || 'receipt' : 'list')}</bdi> · ${p.items.length} item${p.items.length === 1 ? '' : 's'}${typeof p.total === 'number' ? ' · ₪' + p.total.toFixed(2) : ''}</span></summary>
    <ul>${p.items.map((i) => `<li><bdi>${esc(i.emoji || '')} ${esc(i.name)}${esc(amount(i))}</bdi>${typeof i.price === 'number' ? ` · ₪${i.price.toFixed(2)}` : ''} <span class="mute small">${esc(i.category || '')}</span></li>`).join('') || '<li class="mute">Nothing to show.</li>'}</ul></details>`;
}

function summarize(data) {
  const now = Date.now();
  const hs = data.households.map((h) => {
    const last = Math.max(0, ...h.purchases.map((p) => p.closedAt || 0));
    const inCart = h.items.filter((i) => i.inCart).length;
    return { ...h, last, inCart, createdMs: toMs(h.createdAt), recent: last > now - 30 * DAY };
  });
  const purchases = hs.reduce((n, h) => n + h.purchases.length, 0);
  const receipts = hs.reduce((n, h) => n + h.purchases.filter(isReceipt).length, 0);
  const recentPurchases = hs.reduce((n, h) => n + h.purchases.filter((p) => (p.closedAt || 0) > now - 30 * DAY).length, 0);
  const items = hs.reduce((n, h) => n + h.items.length, 0);
  const members = hs.reduce((n, h) => n + h.members.length, 0);
  const spent = hs.reduce((n, h) => n + h.purchases.reduce((m, p) => m + (typeof p.total === 'number' ? p.total : 0), 0), 0);
  const joined30 = data.users.length && hs.filter((h) => h.createdMs > now - 30 * DAY).length;
  return { hs, purchases, receipts, recentPurchases, items, members, spent, joined30,
    active: hs.filter((h) => h.recent).length };
}

function show(all) {
  const data = withoutPrivate(all);
  window.dispatchEvent(new CustomEvent('appdata', { detail: data }));
  const S = summarize(data);
  const tiles = [
    [data.users.length, 'users'], [S.hs.length, 'households'],
    [(S.members / Math.max(1, S.hs.length)).toFixed(1), 'members per household'],
    [S.active, 'active households (30 days)'], [S.purchases - S.receipts, 'closed lists'], [S.receipts, 'receipts'],
    [S.recentPurchases, 'lists and receipts in 30 days'], [S.items, 'items on lists now'],
    [(S.items / Math.max(1, S.hs.length)).toFixed(1), 'items per list'],
    [S.joined30, 'new households (30 days)'], ['₪' + Math.round(S.spent).toLocaleString(), 'receipt totals saved'],
  ];
  box.innerHTML = `<div class="tiles">${tiles.map(([v, l]) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
    <input id="find" class="find" type="search" placeholder="Search a household, member, store or item (also in past lists)…">
    <div class="chips" id="kinds"><button data-kind="all" class="on">All</button><button data-kind="lists">🛒 Closed lists</button><button data-kind="receipts">🧾 Receipts</button></div>
    <div id="households"></div>
    <p class="mute" style="font-size:12px"><button id="out">Sign out</button> Visible only to you, read live, not stored. Medicines and health products are left out everywhere here.</p>`;
  const list = document.getElementById('households');
  const find = document.getElementById('find');
  let kind = 'all';
  const draw = () => {
    const needle = find.value.trim().toLowerCase();
    const has = (...texts) => texts.some((x) => String(x ?? '').toLowerCase().includes(needle));
    const ofKind = (p) => kind === 'all' || (kind === 'receipts') === isReceipt(p);
    const rows = S.hs.map((h) => {
      const past = h.purchases.filter(ofKind).sort((a, b) => (b.closedAt || 0) - (a.closedAt || 0));
      // Searching: a household or member by name shows everything; an item or a store, only where it is.
      const whole = !needle || has(h.name, ...h.members.map((m) => m.name));
      const found = whole ? past : past.filter((p) => has(p.store, ...p.items.map((i) => i.name)));
      const now = whole ? h.items : h.items.filter((i) => has(i.name));
      return { h, past: found, now, searched: !whole, shown: whole || found.length > 0 || now.length > 0 };
    }).filter((r) => r.shown).sort((a, b) => b.h.last - a.h.last || b.h.createdMs - a.h.createdMs);
    // What's open stays open when the list is drawn again.
    const opened = new Set([...list.querySelectorAll('details.house[open]')].map((d) => d.dataset.id));
    list.innerHTML = rows.map(({ h, past, now, searched }) => `<details class="house" data-id="${esc(h.id)}"${searched || opened.has(h.id) ? ' open' : ''}>
      <summary><span class="dot ${h.last > Date.now() - 7 * DAY ? 'ok' : h.recent ? 'warn' : 'bad'}"></span><b><bdi>${esc(h.name || 'Household')}</bdi></b>
        <span class="mute"> · ${h.members.length} member${h.members.length === 1 ? '' : 's'} · ${h.items.length} on the list · ${h.purchases.filter((p) => !isReceipt(p)).length} closed · ${h.purchases.filter(isReceipt).length} receipts · last ${rel(h.last)}</span></summary>
      <div class="inner"><p class="mute">Created ${when(h.createdMs)} · Members: ${h.members.map((m) => esc(m.name || '?') + ` (joined ${when(toMs(m.joinedAt))})`).join(', ') || '–'}</p>
      <h3>List now (${now.length})</h3>
      ${now.length ? `<ul>${now.map((i) => `<li><bdi>${esc(i.emoji || '')} ${esc(i.name)}${esc(amount(i))}</bdi>${i.inCart ? ' <span class="pill">in cart</span>' : ''} <span class="mute small">${esc(i.category || '')}</span></li>`).join('')}</ul>` : '<p class="mute">Empty.</p>'}
      <h3>${{ all: 'Closed lists and receipts', lists: 'Closed lists', receipts: 'Receipts' }[kind]} (${past.length})</h3>
      ${past.map((p) => purchaseRow(p, searched && past.length <= 3)).join('') || '<p class="mute">None.</p>'}
      </div></details>`).join('') || '<p class="mute">No match.</p>';
  };
  draw();
  find.addEventListener('input', draw);
  document.getElementById('kinds').addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    kind = button.dataset.kind;
    for (const each of e.currentTarget.children) each.classList.toggle('on', each === button);
    draw();
  });
  document.getElementById('out').onclick = async () => { if (fb) await fb.signOut(fb.auth); else location.search = ''; };
}

function demoData() {
  const now = Date.now();
  const item = ([name, category, price, quantity = 1]) => ({ name, category, quantity, emoji: '🛒', ...(price && { price }) });
  const list = (d, ...items) => ({ closedAt: now - d * DAY, items: items.map(item) });
  const receipt = (d, store, total, ...items) => ({ ...list(d, ...items), store, total, fromReceipt: true });
  const mk = (name, ms, items, purchases) => ({ id: name, name, createdAt: now - 40 * DAY, members: ms.map((m) => ({ name: m, joinedAt: now - 30 * DAY })),
    items: items.map((each, i) => ({ id: String(i), ...item(each) })), purchases });
  return { users: [{}, {}, {}, {}], households: [
    mk('Demo household A', ['Dana', 'Lee'], [['חלב', 'Dairy & Eggs', 0, 2], ['טונה', 'Pantry'], ['אקמול', 'Personal Care']], [
      list(1, ['לחם אחיד', 'Bakery'], ['עגבניות', 'Fruits & Vegetables'], ['ביצים L', 'Dairy & Eggs', 0, 2]),
      receipt(1, 'שופרסל דיל', 41.3, ['לחם אחיד פרוס', 'Bakery', 7.9], ['ביצים L 12', 'Dairy & Eggs', 33.4, 2]),
      receipt(5, 'סופר-פארם', 60.8, ['שמפו פינוק 700 מל', 'Personal Care', 15.9], ['אקמול 500 מ"ג 20 קפליות', 'Personal Care', 22.9], ['נורופן', 'Other', 22]),
      list(12, ['קפה', 'Sweets & Hot Beverages']) ]),
    mk('Demo household B', ['Sam'], [['ביצים', 'Dairy & Eggs']], [list(40, ['אורז', 'Pantry'])]) ] };
}

start();
