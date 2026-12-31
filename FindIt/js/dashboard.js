/* User dashboard and notifications */
const stat = (icon, label, n, href = '') => `<${href ? `a href="${href}"` : 'div'} class="card stat"><i class="fa-solid fa-${icon}"></i><div><b>${n}</b><span>${label}</span></div></${href ? 'a' : 'div'}>`;
const noteRow = n => `<li class="card pad ${n.read ? '' : 'unread'}"><p>${esc(n.text)}</p><small class="muted">${new Date(n.time).toLocaleString()}</small>${/^[a-z-]+\.html([?#][\w=&-]*)?$/.test(n.link) ? ` &middot; <a href="${n.link}">Open</a>` : ''}</li>`;

document.addEventListener('DOMContentLoaded', () => {
  if ($('#userStats')) {
    const me = requireLogin(); if (!me) return;
    const mine = getItems().filter(i => i.userId === me.id), claims = load('claims', []).filter(c => c.userId === me.id);
    $('#hello').textContent = 'Hello, ' + me.name;
    $('#userStats').innerHTML = stat('file-lines','My reports', mine.length,'my-reports.html') + stat('clock','Pending', mine.filter(i => i.status === 'Pending').length,'my-reports.html') +
      stat('circle-check','Returned', mine.filter(i => i.status === 'Returned').length,'my-reports.html') + stat('hand','My claims', claims.length,'#claims');
    const found = mine.filter(i => i.status === 'Approved').flatMap(i => matches(i).map(x => x.o));
    $('#matches').innerHTML = grid([...new Map(found.map(i => [i.id, i])).values()], 'No matches yet. They appear once your reports are approved.');
    $('#claims').innerHTML = claims.length ? claims.map(c => { const i = getItems().find(x => x.id === c.itemId); return i ? `<li class="card pad"><a href="item-details.html?id=${esc(i.id)}">${esc(i.name)}</a> ${badge(c.status)}</li>` : ''; }).join('') : '<li class="muted">No claims yet.</li>';
  }
  if ($('#notes')) {
    const me = requireLogin(); if (!me) return;
    const draw = () => { const list = load('notes', []).filter(n => n.userId === me.id); $('#notes').innerHTML = list.length ? list.map(noteRow).join('') : '<li class="muted">No notifications.</li>'; };
    const change = fn => { save('notes', fn(load('notes', []))); draw(); layout(); };
    draw();
    $('#readAll').onclick = () => change(all => all.map(n => n.userId === me.id ? {...n, read: true} : n));
    $('#clearAll').onclick = () => confirmBox('Delete all your notifications?', () => change(all => all.filter(n => n.userId !== me.id)));
  }
});
