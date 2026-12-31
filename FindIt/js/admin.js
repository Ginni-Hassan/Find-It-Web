/* Admin dashboard */
document.addEventListener('DOMContentLoaded', () => {
  const me = requireLogin(true); if (!me) return;
  const STATUSES = ['Pending','Approved','Rejected','Claimed','Returned'];
  const table = (head, rows) => rows.length ? `<div class="scroll"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.join('')}</table></div>` : '<p class="muted">Nothing to show.</p>';
  const bars = data => { const max = Math.max(1, ...data.map(d => d[1])); return data.map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><i style="width:${v / max * 55}%"></i><b>${v}</b></div>`).join(''); };
  const btn = (act, id, label, cls = '') => `<button class="btn small ${cls}" data-act="${act}" data-id="${esc(id)}">${label}</button>`;

  function draw() {
    const items = getItems(), users = load('users', []), claims = load('claims', []), cats = load('categories', []);
    $('#adminStats').innerHTML = stat('users','Registered users', users.filter(u => u.role === 'user').length,'#users') + stat('circle-question','Lost items', items.filter(i => i.type === 'lost').length,'#reports') +
      stat('box','Found items', items.filter(i => i.type === 'found').length,'#reports') + stat('circle-check','Returned', items.filter(i => i.status === 'Returned').length,'#reports');
    $('#reportsBox').innerHTML = table(['Item','Type','Reporter','Status','Actions'], [...items].sort((a, b) => (b.status === 'Pending') - (a.status === 'Pending') || b.created - a.created).map(i =>
      `<tr><td><a href="item-details.html?id=${esc(i.id)}">${esc(i.name)}</a></td><td>${esc(i.type)}</td><td>${esc(users.find(u => u.id === i.userId)?.name || '-')}</td>
      <td><select data-status="${esc(i.id)}" aria-label="Status">${STATUSES.map(s => `<option ${s === i.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
      <td>${i.status === 'Pending' ? btn('approve', i.id, 'Approve', 'teal') + btn('reject', i.id, 'Reject', 'ghost') : ''}${btn('remove', i.id, 'Remove', 'danger')}</td></tr>`));
    $('#claimsBox').innerHTML = table(['Item','Claimant','Proof','Status','Actions'], [...claims].reverse().map(c =>
      `<tr><td>${esc(items.find(i => i.id === c.itemId)?.name)}</td><td>${esc(users.find(u => u.id === c.userId)?.name)}</td><td>${esc(c.proof)}</td><td>${badge(c.status)}</td>
      <td>${c.status === 'Pending' ? btn('claimYes', c.id, 'Approve', 'teal') + btn('claimNo', c.id, 'Reject', 'danger') : ''}</td></tr>`));
    $('#usersBox').innerHTML = table(['Name','Email','Joined','State','Actions'], users.filter(u => u.role === 'user').map(u =>
      `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.joined)}</td><td>${u.active ? 'Active' : 'Blocked'}</td><td>${btn('block', u.id, u.active ? 'Block' : 'Unblock', 'ghost')}${btn('delUser', u.id, 'Delete', 'danger')}</td></tr>`));
    $('#catsBox').innerHTML = cats.map(c => `<span class="chip">${esc(c)} ${c !== 'Other' ? `<button data-act="delCat" data-id="${esc(c)}" aria-label="Delete ${esc(c)}">&times;</button>` : ''}</span>`).join('');
    $('#activityBox').innerHTML = load('activity', []).slice(0, 10).map(a => `<li>${esc(a.text)} <small class="muted">${new Date(a.time).toLocaleString()}</small></li>`).join('');
    $('#statsBox').innerHTML = '<h3>Reports by status</h3>' + bars(STATUSES.map(s => [s, items.filter(i => i.status === s).length])) +
      '<h3>Reports by category</h3>' + bars(cats.map(c => [c, items.filter(i => i.category === c).length]).filter(x => x[1])) +
      '<h3>Most searched categories</h3>' + bars(Object.entries(load('stats', {})).sort((a, b) => b[1] - a[1]).slice(0, 5));
  }

  function setStatus(id, status) {
    const item = getItems().find(i => i.id === id);
    updateItem(id, {status}); log(`Admin set "${item.name}" to ${status}`);
    notify(item.userId, `Your report "${item.name}" is now ${status}.`, 'item-details.html?id=' + id);
    if (status === 'Approved') matches({...item, status}).forEach(x => {
      notify(item.userId, `Possible match for "${item.name}": ${x.o.name}`, 'item-details.html?id=' + x.o.id);
      notify(x.o.userId, `Possible match for "${x.o.name}": ${item.name}`, 'item-details.html?id=' + id);
    });
  }

  function decide(id, ok) {
    const claims = load('claims', []), c = claims.find(x => x.id === id), item = getItems().find(i => i.id === c.itemId);
    c.status = ok ? 'Approved' : 'Rejected';
    notify(c.userId, `Your claim for "${item.name}" was ${c.status.toLowerCase()}.`, 'item-details.html?id=' + item.id);
    if (ok) {
      claims.filter(x => x.itemId === item.id && x.status === 'Pending').forEach(x => { x.status = 'Rejected'; notify(x.userId, `Your claim for "${item.name}" was rejected.`); });
      updateItem(item.id, {status: 'Claimed'}); notify(item.userId, `"${item.name}" has been claimed.`, 'item-details.html?id=' + item.id);
    }
    save('claims', claims); log(`Claim for "${item.name}" ${c.status.toLowerCase()}`);
  }

  document.addEventListener('change', e => { if (e.target.dataset.status) { setStatus(e.target.dataset.status, e.target.value); toast('Status updated.'); draw(); } });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const {act, id} = b.dataset, done = m => { toast(m); draw(); };
    if (act === 'approve') { setStatus(id, 'Approved'); done('Report approved.'); }
    if (act === 'reject') { setStatus(id, 'Rejected'); done('Report rejected.'); }
    if (act === 'claimYes') { decide(id, true); done('Claim approved.'); }
    if (act === 'claimNo') { decide(id, false); done('Claim rejected.'); }
    if (act === 'remove') confirmBox('Remove this report permanently?', () => { deleteItem(id); log('Admin removed a report'); done('Report removed.'); });
    if (act === 'block') { const users = load('users', []), u = users.find(x => x.id === id); u.active = !u.active; save('users', users); done(u.active ? 'User unblocked.' : 'User blocked.'); }
    if (act === 'delUser') confirmBox('Delete this user and all of their reports?', () => {
      getItems().filter(i => i.userId === id).forEach(i => deleteItem(i.id));
      save('claims', load('claims', []).filter(c => c.userId !== id));
      save('users', load('users', []).filter(u => u.id !== id)); log('Admin deleted a user'); done('User deleted.'); });
    if (act === 'delCat') confirmBox(`Delete category "${id}"? Its items move to "Other".`, () => {
      save('categories', load('categories', []).filter(c => c !== id));
      save('items', getItems().map(i => i.category === id ? {...i, category: 'Other'} : i)); done('Category deleted.'); });
  });
  $('#catForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = clean(e.target.elements.cat.value), cats = load('categories', []);
    if (name.length < 2) return toast('Enter a category name.', 'error');
    if (cats.some(c => c.toLowerCase() === name.toLowerCase())) return toast('That category already exists.', 'error');
    cats.push(name); save('categories', cats); e.target.reset(); toast('Category added.'); draw();
  });
  draw();
});
