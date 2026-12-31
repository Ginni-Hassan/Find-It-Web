/* Home page and browse/search/filter */
document.addEventListener('DOMContentLoaded', () => {
  const pub = () => getItems().filter(i => PUBLIC.includes(i.status)).sort((a, b) => b.created - a.created);
  const bump = c => { if (!c) return; const s = load('stats', {}); s[c] = (s[c] || 0) + 1; save('stats', s); };

  if ($('#recent')) {
    const list = pub();
    $('#recent').innerHTML = grid(list.slice(0, 4));
    $('#sLost').textContent = list.filter(i => i.type === 'lost').length;
    $('#sFound').textContent = list.filter(i => i.type === 'found').length;
    $('#sReturned').textContent = list.filter(i => i.status === 'Returned').length;
    const stats = load('stats', {});
    $('#cats').innerHTML = load('categories', []).map(c => `<a class="card cat" href="pages/browse.html?category=${encodeURIComponent(c)}"><img src="${esc(imgSrc({category: c}))}" alt=""><b>${esc(c)}</b><small class="muted">${list.filter(i => i.category === c).length} items</small></a>`).join('');
    $('#popular').innerHTML = Object.entries(stats).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c]) => `<a class="chip" href="pages/browse.html?category=${encodeURIComponent(c)}">${esc(c)}</a>`).join('');
  }

  const f = $('#filters');
  if (!f) return;
  const fixed = document.body.dataset.type, q = new URLSearchParams(location.search);
  f.elements.category.innerHTML += load('categories', []).map(c => `<option>${esc(c)}</option>`).join('');
  f.elements.location.innerHTML += [...new Set(pub().map(i => i.location))].sort().map(l => `<option>${esc(l)}</option>`).join('');
  if (fixed) { f.elements.type.value = fixed; f.elements.type.closest('label').hidden = true; }
  ['q','category','type'].forEach(k => q.get(k) && (f.elements[k].value = q.get(k)));
  const draw = () => {
    const d = Object.fromEntries(new FormData(f)), terms = d.q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = pub().filter(i => {
      const text = (i.name + ' ' + i.description + ' ' + i.location + ' ' + i.category).toLowerCase();
      return terms.every(t => text.includes(t)) && (!d.type || i.type === d.type) && (!d.category || i.category === d.category) &&
        (!d.location || i.location === d.location) && (!d.status || i.status === d.status) && (!d.from || i.date >= d.from) && (!d.to || i.date <= d.to);
    });
    $('#results').innerHTML = grid(list, 'No items match your search.');
    $('#total').textContent = list.length + (list.length === 1 ? ' item' : ' items');
  };
  f.addEventListener('input', draw);
  f.addEventListener('submit', e => e.preventDefault());
  f.addEventListener('reset', () => setTimeout(() => { if (fixed) f.elements.type.value = fixed; draw(); }));
  f.elements.category.addEventListener('change', e => bump(e.target.value));
  bump(q.get('category'));
  draw();
});
