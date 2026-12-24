/* Arranque: navegación, rutas con # y estados de carga. */
(function (A) {
  'use strict';
  const h = A.h, ui = A.ui, $ = A.$;
  const NAV = [['panel', 'Panel', '🏠'], ['registrar', 'Registrar', '✍️'], ['movimientos', 'Movimientos', '🧾'], ['estadisticas', 'Estadísticas', '📊'], ['ajustes', 'Ajustes', '⚙️']];
  const main = $('main'), rail = $('rail'), scrim = $('scrim'), app = document.querySelector('.app');
  let hadLogin = false, hadCfg = null, shown = false;

  A.router = {
    go(r) { if (location.hash === '#' + r) render(); else location.hash = '#' + r; },
    refresh() { render(); }
  };

  const routeOf = () => { const m = /^#([a-z]+)/.exec(location.hash); return m ? m[1] : ''; };

  /* ---------- Menú en pantallas angostas ---------- */
  let menuBtn = null;
  function openMenu() { rail.classList.add('open'); scrim.classList.add('open'); const a = rail.querySelector('a'); a && a.focus(); }
  function closeMenu(restore) { rail.classList.remove('open'); scrim.classList.remove('open'); if (restore && menuBtn) menuBtn.focus(); }
  scrim.addEventListener('click', () => closeMenu(true));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && rail.classList.contains('open')) closeMenu(true); });

  function buildChrome() {
    rail.replaceChildren(
      h('div', { class: 'brand' }, h('span', { class: 'logo', 'aria-hidden': 'true' }, '💸'), h('span', null, 'Presupuesto personal', h('small', null, 'Tus datos son privados'))),
      h('nav', { class: 'nav', 'aria-label': 'Principal' }, NAV.map(n => h('a', { href: '#' + n[0], 'data-r': n[0], onclick: () => closeMenu(false) }, h('span', { class: 'ni', 'aria-hidden': 'true' }, n[2]), n[1]))),
      h('div', { class: 'rail-foot meta', id: 'rail-foot' }));
    const top = $('topbar');
    const btn = ui.iconBtn('Abrir menú', 'menu', openMenu);
    menuBtn = btn.firstChild;
    top.replaceChildren(btn, h('span', { class: 't', id: 'top-title' }, ''));
  }

  function setChrome(r) {
    const onboarding = r === 'inicio' || r === 'login';
    rail.hidden = onboarding;
    $('topbar').hidden = onboarding;
    rail.querySelectorAll('a').forEach(a => { if (a.dataset.r === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const p = A.pages[r];
    $('top-title').textContent = p ? p.title : '';
    document.title = (p ? p.title + ' · ' : '') + 'Presupuesto personal';
    const foot = $('rail-foot');
    foot.replaceChildren(h('div', null, A.state.mode === 'local' ? 'Guardado solo en este navegador.' : 'Guardado en tu cuenta.'),
      ...(A.state.mode === 'firebase' ? [h('button', { type: 'button', class: 'btn quiet', onclick: () => A.store.signOut() }, 'Cerrar sesión')] : []));
    app.style.gridTemplateColumns = onboarding ? 'minmax(0,1fr)' : '';
  }

  function showSkeleton() {
    main.replaceChildren(h('div', { class: 'page', 'aria-busy': 'true', 'aria-label': 'Cargando tus datos' },
      h('div', { class: 'skel', style: 'height:48px;max-width:360px' }),
      h('div', { class: 'kpis' }, Array.from({ length: 5 }, () => h('div', { class: 'skel', style: 'height:104px' }))),
      h('div', { class: 'skel', style: 'height:300px' })));
  }
  function showError() {
    const ref = 'ref-' + Date.now().toString(36);
    main.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'frame' }, ui.empty({
      title: 'No pudimos leer tus datos',
      body: 'Revisa tu conexión y recarga la página. Si sigue pasando, copia los detalles para pedir ayuda.' + (A.state.errorInfo ? ' Código: ' + A.state.errorInfo : ''),
      actions: [ui.btn('Recargar página', { onclick: () => location.reload() }),
        ui.btn('Copiar detalles del error', { kind: 'secondary', onclick: async () => { (await ui.copy(JSON.stringify({ ref, modo: A.state.mode, codigo: A.state.errorInfo || null, hora: new Date().toISOString() }))) && ui.toast('Detalles copiados.'); } })]
    }))));
  }

  function render() {
    if (A.state.error) { showError(); return; }
    if (!A.state.loaded) { showSkeleton(); return; }
    let r = routeOf();
    if (A.state.needLogin) r = 'login';
    else if (!A.state.cfg) r = 'inicio';
    else if (r === 'inicio' || r === 'login' || !A.pages[r]) r = 'panel';
    if (location.hash !== '#' + r) history.replaceState(null, '', '#' + r);
    const changed = A.current !== r;
    A.current = r;
    setChrome(r);
    A.pages[r].mount(main);
    if (changed && shown) main.focus({ preventScroll: true });
    shown = true;
  }

  A.on('data', () => {
    if (!A.state.loaded) { if (A.state.mode === 'firebase' && !A.state.needLogin && !A.state.error) showSkeleton(); return; }
    const has = !!A.state.cfg;
    if (hadCfg === null || has !== hadCfg || !!A.state.needLogin !== hadLogin) { hadCfg = has; hadLogin = !!A.state.needLogin; render(); return; }
    const p = A.pages[A.current];
    if (p && p.onData) p.onData();
  });
  A.on('error', render);
  window.addEventListener('hashchange', render);

  $('skip').addEventListener('click', () => main.focus());
  buildChrome();
  showSkeleton();
  A.store.init().catch(() => { A.state.error = true; render(); });
})(window.App);
