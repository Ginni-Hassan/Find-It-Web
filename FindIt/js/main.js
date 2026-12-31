/* FindIt - storage, sample data, shared layout and helpers */
const CAT_IMG = {Electronics:'headphones','Mobile Phones':'phone',Laptops:'laptop',Wallets:'wallet',Bags:'bag',Keys:'keys',Documents:'doc',Jewelry:'jewelry',Clothing:'shirt',Books:'book',Accessories:'watch',Other:'other'};
const ROOT = location.pathname.includes('/pages/') ? '../' : '';
const url = p => ROOT + (p === 'index.html' ? p : 'pages/' + p);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

function load(key, fallback) {
  try { const v = localStorage.getItem('findit_' + key); return v ? JSON.parse(v) : fallback; }
  catch (e) { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem('findit_' + key, JSON.stringify(value)); return true; }
  catch (e) { toast('Browser storage is full or blocked. Try a smaller image.', 'error'); return false; }
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
/* Escape every user value before it goes into HTML */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean = s => String(s ?? '').replace(/<[^>]*>/g, '').trim();
/* Simple hash so demo passwords are not stored as plain text. NOT real security. */
const hash = s => { let h = 5381; for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h.toString(16); };
const today = (offset = 0) => { const d = new Date(Date.now() - offset * 864e5); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
const imgSrc = item => item.image && item.image.startsWith('data:image/') ? item.image : ROOT + 'assets/images/' + (CAT_IMG[item.category] || 'other') + '.svg';

function seed() {
  if (load('seeded', false)) return;
  const user = (id, name, email, pass, role) => ({id, name, email, password: hash(pass), role, phone: '+252 63 000 0000', city: 'Hargeisa', active: true, joined: today(30)});
  save('users', [
    user('admin', 'System Admin', 'admin@findit.com', 'admin123', 'admin'),
    user('u1', 'Amina Yusuf', 'amina@findit.com', 'user123', 'user'),
    user('u2', 'Hassan Ali', 'hassan@findit.com', 'user123', 'user')]);
  const item = (id, name, type, category, location, days, status, userId, description) =>
    ({id, name, type, category, location, date: today(days), status, userId, description, contact: userId === 'u1' ? 'amina@findit.com' : 'hassan@findit.com', extra: '', image: '', created: Date.now() - days * 864e5});
  save('items', [
    item('i1','Black Samsung Phone','lost','Mobile Phones','Central Library',3,'Approved','u1','Black Samsung Galaxy with a clear case and a small crack on one corner.'),
    item('i2','Samsung Galaxy Phone','found','Mobile Phones','Central Library',2,'Approved','u2','Black phone found on a reading table.'),
    item('i3','Brown Leather Wallet','lost','Wallets','Student Cafeteria',6,'Approved','u2','Brown wallet with a student card inside.'),
    item('i4','Set of Keys','found','Keys','Main Parking',4,'Approved','u1','Three keys on a blue keyring.'),
    item('i5','Dell Laptop','lost','Laptops','Computer Lab 2',8,'Approved','u1','Silver Dell laptop with stickers on the lid.'),
    item('i6','Blue Backpack','found','Bags','Lecture Hall A',5,'Approved','u2','Blue backpack containing notebooks.'),
    item('i7','Gold Ring','found','Jewelry','Sports Ground',12,'Claimed','u1','Plain gold ring.'),
    item('i8','Mathematics Textbook','found','Books','Room 14',15,'Returned','u2','Calculus textbook with notes in the margins.'),
    item('i9','Wireless Headphones','lost','Electronics','Bus Stop',1,'Pending','u2','White over-ear headphones.'),
    item('i10','Student ID Card','found','Documents','Registrar Office',0,'Pending','u1','Student ID card found near the counter.')]);
  save('categories', Object.keys(CAT_IMG));
  save('claims', []); save('notes', []); save('activity', [{text: 'Sample data loaded', time: Date.now()}]);
  save('stats', {'Mobile Phones': 5, Wallets: 3, Laptops: 2, Keys: 1});
  save('seeded', true);
}

const currentUser = () => load('users', []).find(u => u.id === load('session', null) && u.active) || null;
function log(text) { const a = load('activity', []); a.unshift({text, time: Date.now()}); save('activity', a.slice(0, 50)); }
function notify(userId, text, link) { const n = load('notes', []); n.unshift({id: uid(), userId, text, link: link || '', read: false, time: Date.now()}); save('notes', n); }
function requireLogin(admin) {
  const u = currentUser();
  if (!u) { location.replace(url('login.html') + '?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); return null; }
  if (admin && u.role !== 'admin') { $('main').innerHTML = '<div class="container empty"><i class="fa-solid fa-lock"></i><h2>Access denied</h2><p>This page is for administrators only.</p></div>'; return null; }
  return u;
}

function toast(message, type = 'success') {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); document.body.append(box); }
  const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = message; box.append(t);
  setTimeout(() => t.remove(), 3500);
}
/* Show a message on the next page */
const go = (page, message) => { if (message) sessionStorage.setItem('flash', message); location.href = page; };

function modal(title, body, onSubmit, okText = 'Confirm') {
  const d = document.createElement('dialog');
  d.innerHTML = `<form method="dialog"><h3>${esc(title)}</h3>${body}<div class="row end"><button value="no" class="btn ghost" formnovalidate>Cancel</button><button value="ok" class="btn">${esc(okText)}</button></div></form>`;
  document.body.append(d);
  d.addEventListener('close', () => { if (d.returnValue === 'ok') onSubmit(new FormData($('form', d))); d.remove(); });
  d.showModal();
}
const confirmBox = (text, fn) => modal('Please confirm', `<p>${esc(text)}</p>`, fn, 'Yes, continue');

/* Returns true when every field is valid, and marks the bad ones */
function validate(form) {
  let ok = true;
  $$('input,select,textarea', form).forEach(el => {
    el.parentElement.querySelector('.err')?.remove();
    let msg = '';
    if (el.required && !el.value.trim()) msg = 'This field is required.';
    else if (el.value && !el.checkValidity()) msg = el.validationMessage;
    else if (el.minLength > 0 && el.value && el.value.trim().length < el.minLength) msg = `Use at least ${el.minLength} characters.`;
    el.classList.toggle('bad', !!msg);
    if (msg) { ok = false; const s = document.createElement('small'); s.className = 'err'; s.textContent = msg; el.after(s); }
  });
  if (!ok) toast('Please fix the highlighted fields.', 'error');
  return ok;
}

function layout() {
  const u = currentUser(), page = location.pathname.split('/').pop() || 'index.html';
  const a = (file, label) => `<a href="${url(file)}" class="${page === file ? 'active' : ''}">${label}</a>`;
  const unread = u ? load('notes', []).filter(n => n.userId === u.id && !n.read).length : 0;
  $('header').innerHTML = `<nav class="container nav">
    <a class="logo" href="${url('index.html')}"><i class="fa-solid fa-magnifying-glass-location"></i> FindIt</a>
    <div class="links">${a('index.html','Home')}${a('browse.html','Browse Items')}${a('lost-items.html','Lost')}${a('found-items.html','Found')}${a('report-item.html','Report Item')}
    ${u ? a(u.role === 'admin' ? 'admin.html' : 'dashboard.html', u.role === 'admin' ? 'Admin' : 'Dashboard') +
      `<a href="${url('notifications.html')}" aria-label="Notifications"><i class="fa-solid fa-bell"></i>${unread ? `<b class="count">${unread}</b>` : ''}</a>` +
      a('profile.html', '<i class="fa-solid fa-user"></i> ' + esc(u.name.split(' ')[0])) + '<button class="btn small ghost" id="logout">Logout</button>'
    : a('login.html','Login') + `<a class="btn small" href="${url('register.html')}">Register</a>`}
    </div><div class="tools"><button class="icon" id="theme" aria-label="Toggle dark mode"><i class="fa-solid fa-circle-half-stroke"></i></button>
    <button class="icon" id="menu" aria-label="Menu"><i class="fa-solid fa-bars"></i></button></div></nav>`;
  $('footer').innerHTML = `<div class="container cols">
    <div><h4>About FindIt</h4><p>Lost Something? Find It. Found Something? Return It.</p></div>
    <div><h4>Contact</h4><p><a href="mailto:support@findit.com">support@findit.com</a><br>Hargeisa, Somaliland</p></div>
    <div><h4>Useful links</h4><p><a href="${url('browse.html')}">Browse items</a><br><a href="${url('report-item.html')}">Report an item</a><br><a href="${url('my-reports.html')}">My reports</a></p></div></div>
    <p class="copy">&copy; ${new Date().getFullYear()} FindIt</p>`;
  $('#menu').onclick = () => $('.links').classList.toggle('open');
  $('#theme').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; save('theme', t); };
  $('#logout')?.addEventListener('click', () => { save('session', null); go(url('index.html'), 'You have logged out.'); });
}

seed();
document.documentElement.dataset.theme = load('theme', 'light');
document.addEventListener('DOMContentLoaded', () => {
  layout();
  const f = sessionStorage.getItem('flash'); if (f) { toast(f); sessionStorage.removeItem('flash'); }
});
