/* Register, login, profile */
document.addEventListener('DOMContentLoaded', () => {
  const login = $('#loginForm'), reg = $('#registerForm'), prof = $('#profileForm');
  const next = () => { const n = new URLSearchParams(location.search).get('next'); return n && /^[a-z-]+\.html(\?[\w=&-]*)?$/.test(n) && n !== 'index.html' ? n : null; };

  login?.addEventListener('submit', e => {
    e.preventDefault(); if (!validate(login)) return;
    const d = Object.fromEntries(new FormData(login));
    const u = load('users', []).find(x => x.email === d.email.trim().toLowerCase() && x.password === hash(d.password));
    if (!u) return toast('Wrong email or password.', 'error');
    if (!u.active) return toast('This account has been blocked by the admin.', 'error');
    save('session', u.id);
    go(next() || (u.role === 'admin' ? 'admin.html' : 'dashboard.html'), 'Welcome back, ' + u.name + '!');
  });

  reg?.addEventListener('submit', e => {
    e.preventDefault(); if (!validate(reg)) return;
    const d = Object.fromEntries(new FormData(reg)), users = load('users', []), email = d.email.trim().toLowerCase();
    if (clean(d.name).length < 3) return toast('Enter your full name.', 'error');
    if (d.password !== d.confirm) return toast('Passwords do not match.', 'error');
    if (users.some(u => u.email === email)) return toast('That email is already registered.', 'error');
    const u = {id: uid(), name: clean(d.name), email, password: hash(d.password), role: 'user', phone: '', city: '', active: true, joined: today()};
    users.push(u); if (!save('users', users)) return;
    save('session', u.id); log(u.name + ' registered'); notify(u.id, 'Welcome to FindIt! Your account is ready.');
    go('dashboard.html', 'Account created successfully.');
  });

  if (prof) {
    const me = requireLogin(); if (!me) return;
    ['name','email','phone','city'].forEach(k => prof.elements[k].value = me[k] || '');
    prof.addEventListener('submit', e => {
      e.preventDefault(); if (!validate(prof)) return;
      const d = Object.fromEntries(new FormData(prof)), users = load('users', []), u = users.find(x => x.id === me.id), email = d.email.trim().toLowerCase();
      if (users.some(x => x.id !== me.id && x.email === email)) return toast('That email is already in use.', 'error');
      if (!clean(d.name)) return toast('Name cannot be empty.', 'error');
      Object.assign(u, {name: clean(d.name), email, phone: clean(d.phone), city: clean(d.city)});
      if (d.password) u.password = hash(d.password);
      if (save('users', users)) go('profile.html', 'Profile updated.');
    });
  }
});
