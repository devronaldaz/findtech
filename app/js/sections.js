/* Secciones de configuración reutilizables: las usan el asistente inicial y Ajustes.
   Cada una edita un borrador (draft) y devuelve { el, validate() }. */
(function (A) {
  'use strict';
  const h = A.h, ui = A.ui;
  const S = A.sections = {};
  const num = v => (v === '' || v == null ? 0 : parseFloat(String(v).replace(',', '.')) || 0);
  const positive = v => (num(v) > 0 ? null : 'Escribe un monto mayor que 0, por ejemplo 920.');
  const day = v => (num(v) >= 1 && num(v) <= 31 ? null : 'Escribe un día del 1 al 31.');

  /* ---------- Perfil ---------- */
  S.perfil = draft => {
    const nombre = ui.field({ id: 'p-nombre', label: 'Nombre', optional: true, value: draft.perfil.nombre, autocomplete: 'given-name', maxlength: 40, hint: 'Solo para saludarte en el panel.' });
    const tipo = ui.field({ id: 'p-tipo', label: 'Tipo de ingreso', required: true, value: draft.perfil.tipo,
      options: Object.keys(A.TIPOS_INGRESO).map(k => ({ value: k, label: A.TIPOS_INGRESO[k] })), hint: 'Define cómo se llama tu ingreso en los registros.' });
    const mon = ui.field({ id: 'p-moneda', label: 'Moneda', required: true, value: draft.perfil.moneda,
      options: [{ value: 'PEN', label: 'Soles (S/)' }, { value: 'USD', label: 'Dólares ($)' }, { value: 'EUR', label: 'Euros (€)' }] });
    nombre.input.addEventListener('input', () => { draft.perfil.nombre = nombre.get().trim(); });
    tipo.input.addEventListener('change', () => { draft.perfil.tipo = tipo.get(); });
    mon.input.addEventListener('change', () => { draft.perfil.moneda = mon.get(); draft.perfil.simbolo = A.MONEDAS[mon.get()] || 'S/'; });
    return { el: h('div', { class: 'group' }, nombre.el, tipo.el, mon.el), validate: () => true };
  };

  /* ---------- Ingresos ---------- */
  S.ingresos = draft => {
    const ing = draft.ingreso;
    const monto = ui.field({ id: 'i-monto', label: 'Monto de cada depósito', required: true, type: 'number', inputmode: 'decimal', min: '0', step: '0.01',
      value: ing.monto || '', requiredMsg: 'Escribe cuánto recibes en un mes con ingreso, por ejemplo 920.', rules: [positive], hint: 'Lo que te llega en un mes con ingreso.' });
    const ini = ui.field({ id: 'i-ini', label: 'Día de depósito, desde', optional: true, type: 'number', inputmode: 'numeric', min: '1', max: '31', step: '1', value: ing.ini, rules: [day], placeholder: '8' });
    const fin = ui.field({ id: 'i-fin', label: 'Día de depósito, hasta', optional: true, type: 'number', inputmode: 'numeric', min: '1', max: '31', step: '1', value: ing.fin, rules: [day], placeholder: '15' });
    const readout = h('div', { class: 'notice', role: 'status' });
    const boxes = ing.meses.map((on, i) => {
      const cb = h('input', { type: 'checkbox', id: 'i-mes-' + i, checked: on });
      cb.addEventListener('change', () => { ing.meses[i] = cb.checked; update(); });
      return { cb, el: h('label', { for: 'i-mes-' + i }, cb, A.MESES_CORTO[i]) };
    });
    const setAll = fn => { boxes.forEach((b, i) => { ing.meses[i] = fn(i); b.cb.checked = ing.meses[i]; }); update(); };
    function update() {
      ing.monto = num(monto.get()); ing.ini = ini.get().trim(); ing.fin = fin.get().trim();
      const n = ing.meses.filter(Boolean).length, anual = ing.monto * n, mensual = anual / 12;
      readout.className = 'notice' + (n < 12 && n > 0 ? ' warn' : '');
      readout.textContent = n === 0 ? 'Marca al menos un mes con ingreso.'
        : 'Ingreso mensual de presupuesto: ' + A.money(mensual) + '. Recibes ' + n + ' de 12 meses (' + A.money(anual) + ' al año).'
          + (n < 12 ? ' Presupuesta con este monto y aparta la diferencia en cada mes con depósito para cubrir los meses sin ingreso.' : '');
    }
    [monto, ini, fin].forEach(f => f.input.addEventListener('input', update));
    update();
    const el = h('div', { class: 'group' }, monto.el,
      h('fieldset', null, h('legend', { class: 'legend' }, 'Meses en que recibes ingreso'),
        h('div', { class: 'months', style: 'margin-top:8px' }, boxes.map(b => b.el)),
        h('div', { class: 'chips', style: 'margin-top:8px' },
          h('button', { type: 'button', class: 'chip', onclick: () => setAll(() => true) }, 'Todo el año'),
          h('button', { type: 'button', class: 'chip', onclick: () => setAll(i => ![11, 0, 1].includes(i)) }, 'Sin diciembre, enero ni febrero'))),
      h('div', { class: 'row2' }, ini.el, fin.el), readout);
    return {
      el,
      validate() {
        const bad = [monto, ini, fin].filter(f => !f.validate())[0];
        if (bad) { bad.input.focus(); return false; }
        if (ing.meses.filter(Boolean).length === 0) { boxes[0].cb.focus(); return false; }
        update(); return true;
      }
    };
  };

  /* ---------- Categorías y topes ---------- */
  S.categorias = (draft, opts) => {
    opts = opts || {};
    const list = h('div', { class: 'cats' });
    const summary = h('div', { class: 'notice', role: 'status' });
    const wrap = h('div', { class: 'group' });
    const refreshSummary = () => {
      const tot = A.presupuesto(draft), ing = A.suavizado(draft);
      const pct = ing > 0 ? Math.round(tot / ing * 100) : 0;
      summary.className = 'notice' + (ing > 0 && tot > ing ? ' warn' : '');
      summary.textContent = 'Tus topes suman ' + A.money(tot) + (ing > 0 ? ' de ' + A.money(ing) + ' de ingreso mensual (' + pct + ' %).' : '.')
        + (ing > 0 && tot > ing ? ' Pasan tu ingreso en ' + A.money(tot - ing) + ': baja algún tope.' : '');
    };
    const draw = () => {
      list.replaceChildren(h('div', { class: 'cat-row h' }, h('span', { id: 'ch-n' }, 'Categoría'), h('span', { id: 'ch-m' }, 'Tope mensual'), h('span', { id: 'ch-d' }, 'Tope diario'), h('span')));
      draft.cats.forEach((c, i) => {
        const nid = 'cn-' + i;
        const m = h('input', { type: 'number', inputmode: 'decimal', min: '0', step: '1', value: c.cap || '', placeholder: '0', 'aria-labelledby': nid + ' ch-m' });
        m.addEventListener('input', () => { c.cap = num(m.value); refreshSummary(); });
        const d = c.t === 'variable'
          ? h('input', { type: 'number', inputmode: 'decimal', min: '0', step: '1', value: c.daily || '', placeholder: '0', 'aria-labelledby': nid + ' ch-d' })
          : h('span', { class: 'meta' }, 'No aplica');
        if (c.t === 'variable') d.addEventListener('input', () => { c.daily = num(d.value); });
        const rm = h('button', { type: 'button', class: 'btn quiet', 'aria-label': 'Quitar categoría ' + c.n, onclick: () => { draft.cats.splice(i, 1); draw(); } }, 'Quitar');
        list.append(h('div', { class: 'cat-row' }, h('div', { class: 'nm', id: nid }, c.n, h('small', null, c.t === 'fijo' ? 'Gasto fijo' : 'Gasto variable')), m, d, rm));
      });
      if (!draft.cats.length) list.append(h('p', { class: 'meta', style: 'padding:12px 0' }, 'No tienes categorías. Añade una abajo.'));
      refreshSummary();
    };
    const parts = [];
    if (opts.withTemplate) {
      const tpl = ui.field({ id: 'c-plantilla', label: 'Plantilla para empezar', value: 'estudiante',
        options: Object.keys(A.TEMPLATES).map(k => ({ value: k, label: A.TEMPLATES[k].n })), hint: A.TEMPLATES.estudiante.d });
      tpl.input.addEventListener('change', () => { draft.cats = A.templateCats(tpl.get()); tpl.setHint(A.TEMPLATES[tpl.get()].d); draw(); });
      parts.push(tpl.el);
    }
    const nn = ui.field({ id: 'c-nuevo', label: 'Nueva categoría', optional: true, placeholder: 'Café con amigos', maxlength: 40 });
    const nt = ui.field({ id: 'c-tipo', label: 'Tipo', value: 'variable', options: [{ value: 'variable', label: 'Variable' }, { value: 'fijo', label: 'Fijo' }] });
    const add = h('button', { type: 'button', class: 'btn secondary', onclick: () => {
      const name = nn.get().trim(), k = A.norm(name).replace(/[^a-z0-9]/g, '').slice(0, 20);
      if (!k) { nn.input.focus(); ui.toast('Escribe el nombre de la categoría.', { error: true }); return; }
      if (draft.cats.some(c => c.k === k)) { ui.toast('Esa categoría ya existe.', { error: true }); return; }
      draft.cats.push({ k, n: A.cap1(name), t: nt.get(), g: 'imprevistos', cap: 0, daily: 0 });
      nn.set(''); draw();
    } }, 'Añadir categoría');
    wrap.append(...parts, h('div', { class: 'frame', style: 'padding:8px 16px' }, list), summary,
      h('div', { class: 'row2' }, nn.el, nt.el), h('div', null, add));
    draw();
    return { el: wrap, validate: () => true, refresh: refreshSummary };
  };

  /* ---------- Metas de ahorro ---------- */
  S.metas = draft => {
    const sug = A.sugerencias(draft);
    const mk = (key, label, why) => {
      const f = ui.field({ id: 'm-' + key, label, type: 'number', inputmode: 'decimal', min: '0', step: '1', value: draft.metas[key].obj || sug[key] || '',
        hint: 'Sugerencia: ' + A.money(sug[key]) + '. ' + why });
      draft.metas[key].obj = num(f.get());
      f.input.addEventListener('input', () => { draft.metas[key].obj = num(f.get()); });
      const use = h('button', { type: 'button', class: 'btn quiet', onclick: () => { f.set(sug[key]); draft.metas[key].obj = sug[key]; } }, 'Usar sugerencia');
      return h('div', { class: 'group' }, f.el, h('div', null, use));
    };
    return { el: h('div', { class: 'group' },
      mk('reserva', 'Meta de la reserva para meses sin ingreso', A.mesesSinIngreso(draft) + ' meses sin ingreso × ' + A.money(A.suavizado(draft)) + ' de ingreso mensual de presupuesto.'),
      mk('emergencia', 'Meta del fondo de emergencia', 'Un mes de tus gastos esenciales.')), validate: () => true };
  };
})(window.App);
