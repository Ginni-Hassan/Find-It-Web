/* Item cards, matching, report form, details, claims, my reports */
const PUBLIC = ['Approved','Claimed','Returned'];
const getItems = () => load('items', []);
const badge = s => `<span class="badge ${esc(s).toLowerCase()}">${esc(s)}</span>`;
const card = (i, extra = '') => `<article class="card item">
  <a href="${url('item-details.html')}?id=${esc(i.id)}"><img src="${esc(imgSrc(i))}" alt="${esc(i.name)}"></a>
  <div class="pad"><div class="row"><span class="badge ${esc(i.type)}">${i.type === 'lost' ? 'Lost' : 'Found'}</span>${badge(i.status)}</div>
  <h3>${esc(i.name)}</h3><p class="muted"><i class="fa-solid fa-location-dot"></i> ${esc(i.location)}<br><i class="fa-solid fa-calendar"></i> ${esc(i.date)} &middot; ${esc(i.category)}</p>
  <a class="btn small" href="${url('item-details.html')}?id=${esc(i.id)}">View details</a>${extra}</div></article>`;
const grid = (list, empty = 'No items found.') => list.length ? list.map(i => card(i)).join('') : `<div class="empty"><i class="fa-solid fa-box-open"></i><p>${esc(empty)}</p></div>`;

const words = s => String(s).toLowerCase().split(/\W+/).filter(w => w.length > 2);
function score(a, b) {
  const shared = words(a.name + ' ' + a.description).filter(w => words(b.name + ' ' + b.description).includes(w)).length;
  let s = (a.category === b.category ? 40 : 0) + Math.min(new Set(words(a.name)).size && shared * 10, 40);
  if (words(a.location).some(w => words(b.location).includes(w))) s += 15;
  if (Math.abs(new Date(a.date) - new Date(b.date)) <= 7 * 864e5) s += 5;
  return s;
}
/* Opposite type, same or related item */
const matches = item => getItems().filter(o => o.type !== item.type && o.userId !== item.userId && o.status === 'Approved')
  .map(o => ({o, s: score(item, o)})).filter(x => x.s >= 50).sort((a, b) => b.s - a.s).slice(0, 4);
const similar = item => getItems().filter(o => o.id !== item.id && PUBLIC.includes(o.status) &&
  (o.category === item.category || words(o.name).some(w => words(item.name).includes(w)))).slice(0, 4);

function updateItem(id, changes) { const all = getItems(); Object.assign(all.find(i => i.id === id), changes); return save('items', all); }
function deleteItem(id) {
  save('items', getItems().filter(i => i.id !== id));
  save('claims', load('claims', []).filter(c => c.itemId !== id));
}
function markReturned(item) {
  updateItem(item.id, {status: 'Returned'}); log(item.name + ' marked as returned');
  notify(item.userId, `"${item.name}" is now marked as returned.`, 'item-details.html?id=' + item.id);
  load('claims', []).filter(c => c.itemId === item.id && c.status === 'Approved').forEach(c => notify(c.userId, `"${item.name}" was marked as returned.`));
}

/* Resize uploads so they fit in LocalStorage */
function readImage(file, done) {
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) return toast('Choose a PNG, JPG, WEBP or GIF image.', 'error');
  const r = new FileReader();
  r.onload = () => { const img = new Image();
    img.onload = () => { const k = Math.min(1, 700 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = img.width * k; c.height = img.height * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height); done(c.toDataURL('image/jpeg', .75)); };
    img.onerror = () => toast('That image could not be read.', 'error');
    img.src = r.result; };
  r.readAsDataURL(file);
}

function reportPage() {
  const me = requireLogin(), form = $('#reportForm'); if (!me) return;
  const q = new URLSearchParams(location.search), old = getItems().find(i => i.id === q.get('edit'));
  if (q.get('edit') && (!old || (old.userId !== me.id && me.role !== 'admin'))) { $('main').innerHTML = '<div class="empty"><h2>You cannot edit this report.</h2></div>'; return; }
  form.elements.category.innerHTML = '<option value="">Choose category</option>' + load('categories', []).map(c => `<option>${esc(c)}</option>`).join('');
  form.elements.date.max = today();
  let image = old?.image || '';
  const preview = $('#preview'), show = () => { preview.hidden = !image; if (image) preview.src = image; };
  if (old) { $('h1').textContent = 'Edit Report'; ['name','type','category','description','location','date','contact','extra'].forEach(k => form.elements[k].value = old[k]); show(); }
  else { form.elements.contact.value = me.email; if (['lost','found'].includes(q.get('type'))) form.elements.type.value = q.get('type'); }
  form.elements.image.onchange = e => { const f = e.target.files[0]; if (f) readImage(f, data => { image = data; show(); }); };
  form.onsubmit = e => {
    e.preventDefault(); if (!validate(form)) return;
    const d = {}; ['name','type','category','description','location','date','contact','extra'].forEach(k => d[k] = clean(form.elements[k].value));
    if (!d.name || !d.description || !d.location || !d.contact) return toast('Please fill in all required fields.', 'error');
    const all = getItems(), id = old?.id || uid();
    if (old) Object.assign(all.find(i => i.id === id), d, {image, status: me.role === 'admin' ? old.status : 'Pending'});
    else all.push({...d, id, image, status: 'Pending', userId: me.id, created: Date.now()});
    if (!save('items', all)) return;
    log(`${me.name} ${old ? 'edited' : 'reported'} ${d.type} item "${d.name}"`);
    notify('admin', `Report waiting for review: ${d.name}`, 'admin.html#reports');
    go('my-reports.html', old ? 'Report updated.' : 'Report submitted. It will be public after admin approval.');
  };
}

function detailsPage() {
  const box = $('#details'), me = currentUser(), item = getItems().find(i => i.id === new URLSearchParams(location.search).get('id'));
  const mine = me && item && item.userId === me.id, admin = me?.role === 'admin';
  const claims = load('claims', []);
  const myClaim = me && item && claims.find(c => c.itemId === item.id && c.userId === me.id);
  if (!item || (!PUBLIC.includes(item.status) && !mine && !admin)) { box.innerHTML = '<div class="empty"><h2>Item not found</h2><p><a href="browse.html">Back to browse</a></p></div>'; return; }
  const steps = item.status === 'Rejected' ? ['Pending','Rejected'] : ['Pending','Approved','Claimed','Returned'];
  const owner = load('users', []).find(u => u.id === item.userId);
  const sug = mine ? matches(item) : [];
  box.innerHTML = `<div class="two"><img class="card big" src="${esc(imgSrc(item))}" alt="${esc(item.name)}"><div>
    <div class="row"><span class="badge ${esc(item.type)}">${item.type === 'lost' ? 'Lost' : 'Found'}</span>${badge(item.status)}</div>
    <h1>${esc(item.name)}</h1><p>${esc(item.description)}</p>
    <ul class="info"><li><b>Category:</b> ${esc(item.category)}</li><li><b>Location:</b> ${esc(item.location)}</li><li><b>Date:</b> ${esc(item.date)}</li>
    <li><b>Reported by:</b> ${esc(owner?.name || 'Removed user')}</li><li><b>Contact:</b> ${me ? esc(item.contact) : '<a href="login.html">Log in</a> to see contact details'}</li>
    ${item.extra ? `<li><b>More:</b> ${esc(item.extra)}</li>` : ''}</ul>
    <ol class="track">${steps.map((s, n) => `<li class="${n <= steps.indexOf(item.status) ? 'done' : ''}">${s}</li>`).join('')}</ol>
    <div class="row">
    ${!mine && item.status !== 'Returned' ? `<button class="btn" id="contact"><i class="fa-solid fa-envelope"></i> Contact ${item.type === 'lost' ? 'owner' : 'finder'}</button>` : ''}
    ${!mine && !admin && item.type === 'found' && item.status === 'Approved' && !myClaim ? '<button class="btn teal" id="claim">Claim item</button>' : ''}
    ${myClaim ? `<span>Your claim: ${badge(myClaim.status)}</span>` : ''}
    ${(mine || admin) && ['Approved','Claimed'].includes(item.status) ? '<button class="btn teal" id="returned">Mark as returned</button>' : ''}
    ${mine || admin ? `<a class="btn ghost" href="report-item.html?edit=${esc(item.id)}">Edit</a><button class="btn danger" id="del">Delete</button>` : ''}
    </div></div></div>
    ${mine ? `<h2>Possible matches</h2><div class="grid">${sug.length ? sug.map(x => card(x.o, `<small class="muted"> ${x.s}% match</small>`)).join('') : '<p class="muted">No matches yet.</p>'}</div>` : ''}
    <h2>Similar items</h2><div class="grid">${grid(similar(item), 'No similar items.')}</div>`;

  const need = () => me || (location.href = 'login.html?next=' + encodeURIComponent('item-details.html?id=' + item.id), false);
  $('#contact')?.addEventListener('click', () => need() && modal('Send a message', '<label>Message<textarea name="msg" required minlength="5" maxlength="300"></textarea></label>', f => {
    const msg = clean(f.get('msg')); if (!msg) return toast('Message is empty.', 'error');
    notify(item.userId, `${me.name} (${me.email}) about "${item.name}": ${msg}`, 'item-details.html?id=' + item.id); toast('Message sent.');
  }, 'Send'));
  $('#claim')?.addEventListener('click', () => need() && modal('Claim this item', '<label>How can you prove it is yours?<textarea name="proof" required minlength="10" maxlength="400"></textarea></label>', f => {
    const proof = clean(f.get('proof')); if (proof.length < 10) return toast('Please give more detail.', 'error');
    const all = load('claims', []); all.push({id: uid(), itemId: item.id, userId: me.id, proof, status: 'Pending', time: Date.now()}); save('claims', all);
    notify(item.userId, `${me.name} submitted a claim for "${item.name}".`, 'item-details.html?id=' + item.id);
    notify('admin', `New claim for "${item.name}".`, 'admin.html#claims'); log(`${me.name} claimed "${item.name}"`);
    go(location.href, 'Claim submitted for admin review.');
  }, 'Submit claim'));
  $('#returned')?.addEventListener('click', () => confirmBox('Mark this item as returned to its owner?', () => { markReturned(item); go(location.href, 'Item marked as returned.'); }));
  $('#del')?.addEventListener('click', () => confirmBox('Delete this report permanently?', () => { deleteItem(item.id); log(`Report "${item.name}" deleted`); go(admin ? 'admin.html' : 'my-reports.html', 'Report deleted.'); }));
}

function myReportsPage() {
  const me = requireLogin(); if (!me) return;
  const draw = () => {
    const list = getItems().filter(i => i.userId === me.id).reverse();
    $('#mine').innerHTML = list.length ? list.map(i => card(i, ` <a class="btn small ghost" href="report-item.html?edit=${esc(i.id)}">Edit</a> <button class="btn small danger" data-del="${esc(i.id)}">Delete</button>${['Approved','Claimed'].includes(i.status) ? ` <button class="btn small teal" data-ret="${esc(i.id)}">Returned</button>` : ''}`)).join('') : grid([], 'You have not reported anything yet.');
    $$('[data-del]').forEach(b => b.onclick = () => confirmBox('Delete this report permanently?', () => { deleteItem(b.dataset.del); toast('Report deleted.'); draw(); }));
    $$('[data-ret]').forEach(b => b.onclick = () => confirmBox('Mark this item as returned?', () => { markReturned(getItems().find(i => i.id === b.dataset.ret)); toast('Marked as returned.'); draw(); }));
  };
  draw();
}

document.addEventListener('DOMContentLoaded', () => {
  if ($('#reportForm')) reportPage();
  if ($('#details')) detailsPage();
  if ($('#mine')) myReportsPage();
});
