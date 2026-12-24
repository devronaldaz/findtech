/* Registrar movimiento. Patrón: Form, pensado para tocar y escribir lo mínimo:
   monto grande, categorías como botones con lo que te queda, fecha en un toque y "Repetir" de los últimos. */
(function (A) {
  'use strict';
  const h = A.h, ui = A.ui;
  const DRAFT = 'presupuesto-borrador-registrar-v2';
  const LAST = t => 'presupuesto-ultima-categoria-' + t;
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } }, del: k => { try { localStorage.removeItem(k); } catch (e) { /* sin almacenamiento */ } } };
  const NOMBRES = { gasto: 'Gasto', ingreso: 'Ingreso', ahorro: 'Ahorro', retiro: 'Retiro' };
  const LINEA_HINT = 'Escribe como en un mensaje: monto, categoría y nota. Rellena todo de arriba.';

  A.pages.registrar = {
    title: 'Registrar',
    mount(root) {
      let tipo = 'gasto', catKey = '', fechaSel = 'hoy';
      const sym = A.sym();
      const today = () => A.ymd(new Date());

      const monto = ui.field({ id: 'f-monto', label: 'Monto (' + sym + ')', required: true, type: 'number', inputmode: 'decimal', min: '0', step: '0.01', placeholder: '0.00',
        requiredMsg: 'Escribe el monto, por ejemplo 10.50.', rules: [v => (parseFloat(v) > 0 ? null : 'Escribe un monto mayor que 0, por ejemplo 10.50.')] });
      monto.el.classList.add('big-amount');
      const nota = ui.field({ id: 'f-nota', label: 'Nota', optional: true, maxlength: 80, placeholder: 'Menú del día' });
      const nueva = ui.field({ id: 'f-nueva', label: 'Nombre de la categoría nueva', required: true, maxlength: 40, placeholder: 'Café con amigos',
        requiredMsg: 'Escribe el nombre de la categoría nueva.', rules: [v => (A.norm(v).replace(/[^a-z0-9]/g, '') ? null : 'El nombre necesita letras.')] });
      nueva.show(false);
      const otra = ui.field({ id: 'f-fecha', label: 'Fecha', required: true, type: 'date', value: today(), requiredMsg: 'Elige la fecha del movimiento.' });
      otra.show(false);
      const linea = ui.field({ id: 'f-linea', label: 'Línea rápida', optional: true, placeholder: '10 comida menú', hint: LINEA_HINT,
        rules: [v => { const p = A.parse(v); return p.ok ? null : p.error; }] });

      const tabs = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Tipo de movimiento' });
      const tiles = h('div', { class: 'tiles', role: 'radiogroup', 'aria-labelledby': 'cat-legend' });
      const dates = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Fecha' });
      const catLegend = h('div', { class: 'legend-lbl', id: 'cat-legend' }, 'Categoría');

      const options = () => {
        if (tipo === 'gasto') return A.state.cfg.cats.map(c => ({ k: c.k, n: c.n }));
        if (tipo === 'ingreso') return A.incomeCats().map(c => ({ k: c.k, n: c.n }));
        return [{ k: 'reserva', n: A.SAV.reserva }, { k: 'emergencia', n: A.SAV.emergencia }];
      };
      // Lo que queda en cada categoría, visible antes de elegirla.
      const left = k => {
        if (tipo !== 'gasto') return '';
        const c = A.state.cfg.cats.find(x => x.k === k), now = today();
        if (!c) return '';
        const gs = A.state.movs.filter(m => m.tipo === 'gasto' && m.categoria === k);
        if (c.daily > 0) { const r = c.daily - A.sum(gs.filter(m => m.fecha === now)); return r >= 0 ? 'Hoy quedan ' + A.money(r) : 'Hoy te pasas ' + A.money(-r); }
        if (c.cap > 0) { const r = c.cap - A.sum(gs.filter(m => m.fecha.slice(0, 7) === now.slice(0, 7))); return r >= 0 ? 'Mes: quedan ' + A.money(r) : 'Mes: te pasas ' + A.money(-r); }
        return '';
      };
      const drawTiles = () => {
        const opts = options();
        if (!opts.some(o => o.k === catKey) && catKey !== '__nueva') {
          const last = store.get(LAST(tipo));
          catKey = opts.some(o => o.k === last) ? last : (opts[0] ? opts[0].k : '');
        }
        catLegend.textContent = tipo === 'gasto' ? 'Categoría' : tipo === 'ingreso' ? 'Origen del ingreso' : 'Reserva';
        const btns = opts.map(o => tile(o.k, o.n, left(o.k)));
        if (tipo === 'gasto') btns.push(tile('__nueva', 'Nueva categoría', 'Crea una al vuelo', true));
        tiles.replaceChildren(...btns);
        nueva.show(catKey === '__nueva');
      };
      function tile(k, name, sub, plus) {
        const on = k === catKey;
        const b = h('button', { type: 'button', class: 'tile' + (on ? ' on' : '') + (plus ? ' plus' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false' },
          h('span', { class: 'te', 'aria-hidden': 'true' }, plus ? '➕' : A.emoji(k)), h('span', { class: 'tn' }, name), sub ? h('span', { class: 'ts' }, sub) : null);
        b.addEventListener('click', () => { catKey = k; drawTiles(); saveDraft(); if (k === '__nueva') nueva.input.focus(); else monto.input.focus(); });
        return b;
      }
      const drawTabs = () => tabs.replaceChildren(...Object.keys(NOMBRES).map(k => {
        const b = h('button', { type: 'button', role: 'radio', 'aria-checked': k === tipo ? 'true' : 'false', class: k === tipo ? 'on' : '' }, { gasto: '💸 ', ingreso: '💰 ', ahorro: '🐷 ', retiro: '🏧 ' }[k] + NOMBRES[k]);
        b.addEventListener('click', () => { tipo = k; catKey = ''; drawTabs(); drawTiles(); saveDraft(); monto.input.focus(); });
        return b;
      }));
      const drawDates = () => {
        const mk = (id, label) => {
          const b = h('button', { type: 'button', class: 'chip' + (fechaSel === id ? ' on' : ''), role: 'radio', 'aria-checked': fechaSel === id ? 'true' : 'false' }, label);
          b.addEventListener('click', () => { fechaSel = id; otra.show(id === 'otra'); if (id === 'otra') otra.input.focus(); drawDates(); saveDraft(); });
          return b;
        };
        dates.replaceChildren(mk('hoy', 'Hoy'), mk('ayer', 'Ayer'), mk('otra', 'Otra fecha'));
      };
      const fechaValor = () => fechaSel === 'hoy' ? today() : fechaSel === 'ayer' ? A.ymd(A.addDays(new Date(), -1)) : otra.get();

      // La línea rápida rellena los controles de arriba.
      linea.input.addEventListener('input', () => {
        const p = A.parse(linea.get());
        if (!linea.get().trim()) { linea.setHint(LINEA_HINT); return; }
        if (!p.ok) return;
        linea.setHint('Entendí: ' + A.describe(p));
        tipo = p.tipo; catKey = p.isNew ? '__nueva' : p.categoria;
        drawTabs(); drawTiles();
        if (p.isNew) nueva.set(A.cap1(p.categoria));
        monto.set(p.monto); nota.set(p.nota);
        const t = today(), y = A.ymd(A.addDays(new Date(), -1));
        fechaSel = p.fecha === t ? 'hoy' : p.fecha === y ? 'ayer' : 'otra'; otra.set(p.fecha); otra.show(fechaSel === 'otra'); drawDates();
        saveDraft();
      });

      const submit = ui.btn('Guardar movimiento', { type: 'submit' });
      submit.classList.add('big');
      const form = h('form', { class: 'form quick', novalidate: true },
        tabs, monto.el, h('div', { class: 'group' }, catLegend, tiles), nueva.el,
        h('div', { class: 'group' }, h('div', { class: 'legend-lbl' }, 'Fecha'), dates, otra.el), nota.el,
        h('div', { class: 'actions' }, submit, ui.btn('Limpiar campos', { kind: 'quiet', onclick: () => { resetFields(); store.del(DRAFT); monto.input.focus(); } })),
        h('details', { class: 'lineabox' }, h('summary', null, 'Prefiero escribir en una línea'), linea.el));

      function resetFields() {
        monto.set(''); monto.clear(); nota.set(''); nueva.set(''); nueva.clear(); linea.set(''); linea.clear(); linea.setHint(LINEA_HINT);
        fechaSel = 'hoy'; otra.set(today()); otra.show(false); drawDates();
        if (catKey === '__nueva') catKey = ''; drawTiles();
      }
      function saveDraft() { store.set(DRAFT, JSON.stringify({ tipo, catKey, fechaSel, monto: monto.get(), nueva: nueva.get(), otra: otra.get(), nota: nota.get() })); }
      form.addEventListener('input', saveDraft);

      form.addEventListener('submit', async e => {
        e.preventDefault();
        let bad = null;
        if (!monto.validate()) bad = monto;
        else if (!catKey) { ui.toast('Elige una categoría.', { error: true }); return; }
        else if (catKey === '__nueva' && !nueva.validate()) bad = nueva;
        else if (fechaSel === 'otra' && !otra.validate()) bad = otra;
        if (bad) { bad.input.focus(); return; }
        const isNew = catKey === '__nueva';
        const key = isNew ? A.norm(nueva.get()).replace(/[^a-z0-9]/g, '').slice(0, 20) : catKey;
        if (isNew && A.state.cfg.cats.some(c => c.k === key)) { nueva.input.focus(); ui.toast('Esa categoría ya existe. Elígela en los botones.', { error: true }); return; }
        const mov = { ts: Date.now(), fecha: fechaValor(), tipo, categoria: key, monto: Math.round(parseFloat(monto.get()) * 100) / 100, nota: nota.get().trim() };
        const label = isNew ? A.cap1(nueva.get().trim()) : A.catLabel(key, tipo);
        let context = '';
        if (tipo === 'gasto' && !isNew) {
          const c = A.state.cfg.cats.find(x => x.k === key);
          const prior = A.state.movs.filter(m => m.tipo === 'gasto' && m.categoria === key);
          if (c && c.daily > 0 && mov.fecha === today()) { const r = c.daily - A.sum(prior.filter(m => m.fecha === mov.fecha)) - mov.monto; context = r >= 0 ? ' Hoy te quedan ' + A.money(r) + ' en ' + c.n + '.' : ' Hoy te pasaste ' + A.money(-r) + ' en ' + c.n + '.'; }
          else if (c && c.cap > 0) { const r = c.cap - A.sum(prior.filter(m => m.fecha.slice(0, 7) === mov.fecha.slice(0, 7))) - mov.monto; context = r >= 0 ? ' Te quedan ' + A.money(r) + ' este mes en ' + c.n + '.' : ' Te pasaste ' + A.money(-r) + ' este mes en ' + c.n + '.'; }
        }
        try {
          let id;
          await ui.busy(submit, 'Guardando…', async () => {
            if (isNew) { const next = A.clone(A.state.cfg); next.cats.push({ k: key, n: label, t: 'variable', g: 'imprevistos', cap: 0, daily: 0 }); await A.store.saveCfg(next); }
            id = await A.store.addMov(mov);
          });
          store.set(LAST(tipo), key); store.del(DRAFT);
          ui.toast(NOMBRES[tipo] + ' guardado: ' + A.money(mov.monto) + ' en ' + label + '.' + context,
            { action: 'Deshacer', onaction: async () => { try { await A.store.delMov(id); ui.toast('Movimiento deshecho.'); } catch (err) { ui.toast('No pudimos deshacer. Bórralo desde Movimientos.', { error: true }); } } });
          catKey = key; resetFields(); drawRecent(); monto.input.focus();
        } catch (err) {
          ui.toast('No pudimos guardar el movimiento. Revisa tu conexión y vuelve a intentar.', { error: true, action: 'Reintentar', onaction: () => form.requestSubmit() });
        }
      });

      // Últimos movimientos: un toque los repite con la fecha de hoy.
      const recent = h('section', { class: 'frame panel', 'aria-labelledby': 'h-rep' });
      function drawRecent() {
        const seen = new Set(), items = [];
        A.state.movs.slice().sort((a, b) => b.ts - a.ts).forEach(m => { const k = m.tipo + m.categoria + m.monto; if (!seen.has(k) && items.length < 5) { seen.add(k); items.push(m); } });
        recent.hidden = !items.length;
        recent.replaceChildren(h('h2', { id: 'h-rep' }, 'Repetir uno reciente'), h('div', { class: 'chips' }, items.map(m => {
          const b = h('button', { type: 'button', class: 'chip' }, A.catLabel(m.categoria, m.tipo) + ' · ' + A.money(m.monto));
          b.addEventListener('click', () => {
            tipo = m.tipo; catKey = m.categoria; drawTabs(); drawTiles(); monto.set(m.monto); nota.set(m.nota || '');
            fechaSel = 'hoy'; otra.show(false); drawDates(); saveDraft(); submit.focus();
            ui.toast('Cargado. Toca "Guardar movimiento" para repetirlo hoy.');
          });
          return b;
        })));
      }

      root.replaceChildren(h('div', { class: 'page' },
        h('div', { class: 'page-head' }, h('div', { class: 'txt' }, h('h1', null, '✍️ Registrar movimiento'), h('p', { class: 'desc' }, 'Monto, un toque en la categoría y listo.'))),
        h('div', { class: 'col', id: 'col' }, form, recent)));

      // Restaurar borrador.
      try {
        const d = JSON.parse(store.get(DRAFT) || 'null');
        if (d && (d.monto || d.nota)) {
          tipo = d.tipo || 'gasto'; catKey = d.catKey || ''; fechaSel = d.fechaSel || 'hoy';
          monto.set(d.monto || ''); nota.set(d.nota || ''); nueva.set(d.nueva || ''); otra.set(d.otra || today()); otra.show(fechaSel === 'otra');
          const n = h('div', { class: 'notice', role: 'status' }, 'Recuperamos tu borrador. ',
            h('button', { type: 'button', class: 'btn quiet', onclick: () => { resetFields(); store.del(DRAFT); n.remove(); } }, 'Descartar borrador'));
          A.$('col').prepend(n);
        }
      } catch (e) { /* borrador dañado: se ignora */ }
      drawTabs(); drawTiles(); drawDates(); drawRecent();
      setTimeout(() => monto.input.focus(), 0);
    }
  };
})(window.App);
