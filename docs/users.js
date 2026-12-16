// The Users section: needs the manager's sign-in (an app account listed in `admins` in Firestore).
// Everything is read live and kept only in memory: nothing is saved in the browser but the sign-in.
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

function summarize(data) {
  const now = Date.now();
  const hs = data.households.map((h) => {
    const last = Math.max(0, ...h.purchases.map((p) => p.closedAt || 0));
    const inCart = h.items.filter((i) => i.inCart).length;
    return { ...h, last, inCart, createdMs: toMs(h.createdAt), recent: last > now - 30 * DAY };
  });
  const purchases = hs.reduce((n, h) => n + h.purchases.length, 0);
  const receipts = hs.reduce((n, h) => n + h.purchases.filter((p) => p.fromReceipt).length, 0);
  const recentPurchases = hs.reduce((n, h) => n + h.purchases.filter((p) => (p.closedAt || 0) > now - 30 * DAY).length, 0);
  const items = hs.reduce((n, h) => n + h.items.length, 0);
  const members = hs.reduce((n, h) => n + h.members.length, 0);
  const spent = hs.reduce((n, h) => n + h.purchases.reduce((m, p) => m + (typeof p.total === 'number' ? p.total : 0), 0), 0);
  const joined30 = data.users.length && hs.filter((h) => h.createdMs > now - 30 * DAY).length;
  return { hs, purchases, receipts, recentPurchases, items, members, spent, joined30,
    active: hs.filter((h) => h.recent).length };
}

function show(data) {
  window.dispatchEvent(new CustomEvent('appdata', { detail: data }));
  const S = summarize(data);
  const tiles = [
    [data.users.length, 'users'], [S.hs.length, 'households'],
    [(S.members / Math.max(1, S.hs.length)).toFixed(1), 'members per household'],
    [S.active, 'active households (30 days)'], [S.purchases, 'purchases saved'], [S.recentPurchases, 'purchases in 30 days'],
    [S.receipts, 'from receipts'], [S.items, 'items on lists now'],
    [(S.items / Math.max(1, S.hs.length)).toFixed(1), 'items per list'],
    [S.joined30, 'new households (30 days)'], ['₪' + Math.round(S.spent).toLocaleString(), 'receipt totals saved'],
  ];
  box.innerHTML = `<div class="tiles">${tiles.map(([v, l]) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
    <input id="find" class="find" type="search" placeholder="Search a household, member or item…">
    <div id="households"></div>
    <p class="mute" style="font-size:12px"><button id="out">Sign out</button> Visible only to you, read live, not stored.</p>`;
  const list = document.getElementById('households');
  const draw = (q) => {
    const needle = q.trim().toLowerCase();
    const rows = S.hs.filter((h) => !needle || JSON.stringify([h.name, h.members.map((m) => m.name), h.items.map((i) => i.name)]).toLowerCase().includes(needle))
      .sort((a, b) => b.last - a.last || b.createdMs - a.createdMs);
    list.innerHTML = rows.map((h) => `<details class="house">
      <summary><span class="dot ${h.last > Date.now() - 7 * DAY ? 'ok' : h.recent ? 'warn' : 'bad'}"></span><b>${esc(h.name || 'Household')}</b>
        <span class="mute"> · ${h.members.length} member${h.members.length === 1 ? '' : 's'} · ${h.items.length} on the list · ${h.purchases.length} purchase${h.purchases.length === 1 ? "" : "s"} · last ${rel(h.last)}</span></summary>
      <div class="inner"><p class="mute">Created ${when(h.createdMs)} · Members: ${h.members.map((m) => esc(m.name || '?') + ` (joined ${when(toMs(m.joinedAt))})`).join(', ') || '–'}</p>
      <h3>List now (${h.items.length})</h3>
      ${h.items.length ? `<ul>${h.items.map((i) => `<li>${esc(i.emoji || '')} ${esc(i.name)}${i.quantity > 1 ? ' ×' + i.quantity : ''}${i.inCart ? ' <span class="pill">in cart</span>' : ''} <span class="mute">${esc(i.category || '')}</span></li>`).join('')}</ul>` : '<p class="mute">Empty.</p>'}
      <h3>Last purchases</h3>
      ${h.purchases.length ? `<ul>${[...h.purchases].sort((a, b) => (b.closedAt || 0) - (a.closedAt || 0)).slice(0, 5).map((p) => `<li>${when(p.closedAt)} · ${esc(p.store || (p.fromReceipt ? 'receipt' : 'cart'))} · ${(p.items || []).length} items${typeof p.total === 'number' ? ' · ₪' + p.total.toFixed(2) : ''}</li>`).join('')}</ul>` : '<p class="mute">None yet.</p>'}
      </div></details>`).join('') || '<p class="mute">No match.</p>';
  };
  draw('');
  document.getElementById('find').addEventListener('input', (e) => draw(e.target.value));
  document.getElementById('out').onclick = async () => { if (fb) await fb.signOut(fb.auth); else location.search = ''; };
}

function demoData() {
  const now = Date.now();
  const mk = (name, ms, items, purchases) => ({ id: name, name, createdAt: now - 40 * DAY, members: ms.map((m) => ({ name: m, joinedAt: now - 30 * DAY })),
    items: items.map((n, i) => ({ id: String(i), name: n, emoji: '🛒', category: 'Pantry', quantity: 1 })),
    purchases: purchases.map((d) => ({ closedAt: now - d * DAY, items: [1, 2, 3], total: 120 + d, fromReceipt: d % 2 === 0, store: 'שופרסל' })) });
  return { users: [{}, {}, {}, {}], households: [mk('Demo household A', ['Dana', 'Lee'], ['Milk', 'Tuna', 'Bread'], [1, 5, 9]), mk('Demo household B', ['Sam'], ['Eggs'], [40]) ] };
}

start();
