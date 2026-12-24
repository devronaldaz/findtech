/* Movimientos. Patrón: List / Index (búsqueda, un solo panel de filtros, tabla enmarcada, paginación siempre visible). */
(function (A) {
  'use strict';
  const h = A.h, ui = A.ui;
  const PER = 15;
  const TIPOS = { gasto: 'Gasto', ingreso: 'Ingreso', ahorro: 'Ahorro', retiro: 'Retiro' };
  const view = { q: '', tipo: '', cat: '', desde: '', hasta: '', sort: 'fecha', dir: 'desc', page: 0 };
  let els = null;

  const filtered = () => {
    const q = A.norm(view.q.trim());
    const list = A.state.movs.filter(m => {
      if (view.tipo && m.tipo !== view.tipo) return false;
      if (view.cat && m.categoria !== view.cat) return false;
      if (view.desde && m.fecha < view.desde) return false;
      if (view.hasta && m.fecha > view.hasta) return false;
      if (q) {
        const txt = A.norm([A.catLabel(m.categoria, m.tipo), m.nota || '', TIPOS[m.tipo], m.fecha, String(m.monto)].join(' '));
        if (!txt.includes(q)) return false;
      }
      return true;
    });
    const dir = view.dir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const c = view.sort === 'monto' ? a.monto - b.monto : a.fecha.localeCompare(b.fecha);
      return (c || a.ts - b.ts) * dir;
    });
    return list;
  };
  const activeFilters = () => {
    const f = [];
    if (view.tipo) f.push({ k: 'tipo', t: 'Tipo: ' + TIPOS[view.tipo] });
    if (view.cat) f.push({ k: 'cat', t: 'Categoría: ' + (A.state.cfg.cats.find(c => c.k === view.cat) || { n: A.cap1(view.cat) }).n });
    if (view.desde) f.push({ k: 'desde', t: 'Desde ' + A.fechaCorta(view.desde) });
    if (view.hasta) f.push({ k: 'hasta', t: 'Hasta ' + A.fechaCorta(view.hasta) });
    return f;
  };
  const clearFilters = () => { view.tipo = view.cat = view.desde = view.hasta = ''; view.q = ''; view.page = 0; if (els) els.q.set(''); renderAll(); };

  function renderChips() {
    const f = activeFilters();
    els.chips.replaceChildren(...f.map(x => h('button', { type: 'button', class: 'chip', 'aria-label': 'Quitar filtro ' + x.t, onclick: () => { view[x.k] = ''; view.page = 0; syncPopover(); renderAll(); } }, x.t, ' ×')));
    if (f.length || view.q) els.chips.append(h('button', { type: 'button', class: 'btn quiet', onclick: clearFilters }, 'Limpiar filtros'));
  }
  function renderTable() {
    const all = A.state.movs.length, list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / PER));
    if (view.page >= pages) view.page = pages - 1;
    const rows = list.slice(view.page * PER, view.page * PER + PER);
    els.body.replaceChildren();
    if (!rows.length) {
      const first = all === 0;
      els.body.append(h('tr', null, h('td', { colspan: 6 }, ui.empty(first
        ? { emoji: '🪙', title: 'Aún no hay movimientos', body: 'Anota tu primer gasto o ingreso para ver tu caja y tus topes.', actions: [ui.btn('Registrar movimiento', { href: '#registrar' })] }
        : { emoji: '🔎', title: 'Ningún movimiento coincide', body: 'Prueba con otras palabras o quita los filtros.', actions: [ui.btn('Limpiar filtros', { onclick: clearFilters }), ui.btn('Registrar movimiento', { kind: 'secondary', href: '#registrar' })] }))));
    }
    rows.forEach(m => {
      const label = A.catLabel(m.categoria, m.tipo);
      const sign = m.tipo === 'gasto' ? '−' : m.tipo === 'ahorro' ? '→' : '+';
      const cls = m.tipo === 'ingreso' || m.tipo === 'retiro' ? 'in' : m.tipo === 'ahorro' ? 'sv' : '';
      const del = h('button', { type: 'button', class: 'btn quiet', 'aria-label': 'Borrar movimiento de ' + label + ' por ' + A.money(m.monto) + ' del ' + A.fechaCorta(m.fecha) }, 'Borrar');
      del.addEventListener('click', () => ui.confirm({
        title: '¿Borrar movimiento "' + label + ' · ' + A.money(m.monto) + ' · ' + A.fechaCorta(m.fecha) + '"?',
        body: 'Se quita de tus registros y de tus totales. No se puede deshacer.',
        confirmLabel: 'Borrar movimiento',
        onconfirm: async () => { await A.store.delMov(m.id); ui.toast('Movimiento borrado.'); }
      }));
      els.body.append(h('tr', null,
        h('td', { class: 'num' }, A.fechaCorta(m.fecha)), h('td', null, h('span', { class: 'te', 'aria-hidden': 'true' }, A.emoji(m.categoria)), ' ', label), h('td', { class: 'nota' }, m.nota || ''),
        h('td', null, TIPOS[m.tipo]), h('td', { class: 'r num ' + cls }, sign + ' ' + A.money(m.monto, false)), h('td', { class: 'r' }, del)));
    });
    els.info.textContent = list.length + (list.length === 1 ? ' movimiento' : ' movimientos') + ' · Página ' + (view.page + 1) + ' de ' + pages;
    els.prev.disabled = view.page === 0; els.next.disabled = view.page >= pages - 1;
    ['fecha', 'monto'].forEach(k => {
      const th = els.th[k]; th.setAttribute('aria-sort', view.sort === k ? (view.dir === 'asc' ? 'ascending' : 'descending') : 'none');
      th.firstChild.textContent = (k === 'fecha' ? 'Fecha' : 'Monto') + (view.sort === k ? (view.dir === 'asc' ? ' ▲' : ' ▼') : '');
    });
  }
  function renderAll() { renderChips(); renderTable(); }

  let syncPopover = () => {};
  A.pages.movimientos = {
    title: 'Movimientos',
    onData() { if (els) { renderTable(); } },
    mount(root) {
      const q = ui.field({ id: 'm-q', label: 'Buscar', type: 'search', placeholder: 'comida, café, alquiler', hint: '' });
      q.input.setAttribute('aria-keyshortcuts', '/');
      q.set(view.q);
      q.input.addEventListener('input', () => { view.q = q.get(); view.page = 0; renderAll(); });

      // Panel de filtros (un solo control para todas las dimensiones).
      const fTipo = ui.field({ id: 'm-f-tipo', label: 'Tipo', options: [{ value: '', label: 'Todos' }].concat(Object.keys(TIPOS).map(k => ({ value: k, label: TIPOS[k] }))) });
      const catOpts = () => [{ value: '', label: 'Todas' }].concat(A.state.cfg.cats.map(c => ({ value: c.k, label: c.n })));
      const fCat = ui.field({ id: 'm-f-cat', label: 'Categoría', options: catOpts() });
      const fDesde = ui.field({ id: 'm-f-desde', label: 'Desde', type: 'date' });
      const fHasta = ui.field({ id: 'm-f-hasta', label: 'Hasta', type: 'date' });
      syncPopover = () => { fTipo.set(view.tipo); fCat.set(view.cat); fDesde.set(view.desde); fHasta.set(view.hasta); };
      const pop = h('div', { class: 'popover', role: 'dialog', 'aria-label': 'Filtros', hidden: true },
        fTipo.el, fCat.el, h('div', { class: 'row2' }, fDesde.el, fHasta.el),
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
          ui.btn('Aplicar filtros', { onclick: () => { view.tipo = fTipo.get(); view.cat = fCat.get(); view.desde = fDesde.get(); view.hasta = fHasta.get(); view.page = 0; closePop(); renderAll(); } }),
          ui.btn('Limpiar filtros', { kind: 'secondary', onclick: () => { clearFilters(); syncPopover(); closePop(); } })));
      const fbtn = ui.btn('Filtros', { kind: 'secondary', onclick: () => (pop.hidden ? openPop() : closePop()) });
      fbtn.setAttribute('aria-expanded', 'false'); fbtn.setAttribute('aria-haspopup', 'dialog');
      function openPop() { syncPopover(); pop.hidden = false; fbtn.setAttribute('aria-expanded', 'true'); fTipo.input.focus(); }
      function closePop() { pop.hidden = true; fbtn.setAttribute('aria-expanded', 'false'); }
      pop.addEventListener('keydown', e => { if (e.key === 'Escape') { closePop(); fbtn.focus(); } });
      document.addEventListener('pointerdown', function away(e) {
        if (!document.body.contains(pop)) { document.removeEventListener('pointerdown', away); return; }
        if (!pop.hidden && !pop.parentNode.contains(e.target)) closePop();
      });
      const exportBtn = ui.iconBtn('Copiar CSV', 'copy', async () => {
        const list = filtered();
        const text = A.csv(['fecha', 'tipo', 'categoria', 'monto', 'nota'], list.map(m => ({ fecha: m.fecha, tipo: m.tipo, categoria: m.categoria, monto: m.monto, nota: m.nota || '' })));
        (await ui.copy(text)) ? ui.toast('CSV copiado: ' + list.length + ' movimientos.') : ui.toast('No pudimos copiar el CSV. Vuelve a intentar.', { error: true });
      });

      const prev = ui.btn('Anterior', { kind: 'secondary', onclick: () => { view.page--; renderTable(); } });
      const next = ui.btn('Siguiente', { kind: 'secondary', onclick: () => { view.page++; renderTable(); } });
      const info = h('span', { class: 'secondary muted', 'aria-live': 'polite' });
      const sortBtn = k => h('button', { type: 'button', onclick: () => { if (view.sort === k) view.dir = view.dir === 'asc' ? 'desc' : 'asc'; else { view.sort = k; view.dir = 'desc'; } view.page = 0; renderTable(); } }, k === 'fecha' ? 'Fecha' : 'Monto');
      const th = { fecha: h('th', { scope: 'col', 'aria-sort': 'descending' }, sortBtn('fecha')), monto: h('th', { scope: 'col', class: 'r', 'aria-sort': 'none' }, sortBtn('monto')) };
      const body = h('tbody');
      const chips = h('div', { class: 'chips' });
      els = { q, chips, body, info, prev, next, th };

      root.replaceChildren(h('div', { class: 'page' },
        h('div', { class: 'page-head' },
          h('div', { class: 'txt' }, h('h1', null, '🧾 Movimientos'), h('p', { class: 'desc' }, 'Todo lo que anotaste. Busca, filtra y borra lo que no corresponda.')),
          ui.btn('Registrar movimiento', { href: '#registrar' })),
        h('div', { class: 'toolbar' }, q.el, h('div', { class: 'pop-anchor' }, fbtn, pop), exportBtn),
        chips,
        h('div', { class: 'frame' },
          h('div', { class: 'tbl-scroll' }, h('table', null,
            h('thead', null, h('tr', null, th.fecha, h('th', { scope: 'col' }, 'Categoría'), h('th', { scope: 'col' }, 'Nota'), h('th', { scope: 'col' }, 'Tipo'), th.monto, h('th', { scope: 'col' }, h('span', { class: 'sr' }, 'Acciones')))),
            body)),
          h('div', { class: 'pager' }, info, h('div', { class: 'btns' }, prev, next)))));
      renderAll();
    }
  };
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
    if (!typing && els && A.$('m-q')) { e.preventDefault(); A.$('m-q').focus(); }
  });
})(window.App);
