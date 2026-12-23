/* Ajustes. Patrón: Settings (navegación de secciones, campos agrupados con "Guardar cambios", zona de peligro al final). */
(function (A) {
  'use strict';
  const h = A.h, ui = A.ui;
  const SECS = [
    { id: 'perfil', n: 'Perfil', d: 'Tu nombre, el tipo de ingreso y la moneda.' },
    { id: 'ingresos', n: 'Ingresos', d: 'Cuánto recibes y en qué meses. Con eso calculamos tu ingreso mensual de presupuesto.' },
    { id: 'categorias', n: 'Categorías y topes', d: 'Cuánto te permites gastar en cada categoría.' },
    { id: 'metas', n: 'Metas de ahorro', d: 'Cuánto quieres reunir en tu reserva y en tu fondo de emergencia.' },
    { id: 'datos', n: 'Tus datos', d: 'Tus datos son privados. Solo tú los ves.' }
  ];
  let current = 'perfil';

  A.pages.ajustes = {
    title: 'Ajustes',
    mount(root) {
      const body = h('div', { id: 'sec-body' });
      const nav = h('nav', { class: 'snav', 'aria-label': 'Secciones de ajustes' });
      const sel = ui.field({ id: 's-sel', label: 'Sección', value: current, options: SECS.map(s => ({ value: s.id, label: s.n })) });
      sel.el.classList.add('snav-select');
      sel.input.addEventListener('change', () => { current = sel.get(); draw(); });

      function draw() {
        nav.replaceChildren(...SECS.map(s => h('button', { type: 'button', 'aria-current': s.id === current ? 'true' : 'false', onclick: () => { current = s.id; sel.set(current); draw(); } }, s.n)));
        const sec = SECS.find(s => s.id === current);
        const head = h('div', { class: 'head' }, h('h2', null, sec.n), h('p', null, sec.d));
        if (current === 'datos') { body.replaceChildren(h('div', { class: 'section' }, head, dataSection())); return; }
        const draft = A.clone(A.state.cfg);
        const part = current === 'perfil' ? A.sections.perfil(draft) : current === 'ingresos' ? A.sections.ingresos(draft) : current === 'categorias' ? A.sections.categorias(draft) : A.sections.metas(draft);
        const save = ui.btn('Guardar cambios', { type: 'submit' });
        const form = h('form', { class: 'form', novalidate: true }, part.el, h('div', { class: 'actions' }, save));
        form.addEventListener('submit', async e => {
          e.preventDefault();
          if (!part.validate()) return;
          try { await ui.busy(save, 'Guardando…', () => A.store.saveCfg(draft)); ui.toast('Cambios guardados.'); }
          catch (err) { ui.toast('No pudimos guardar los cambios. Revisa tu conexión y vuelve a intentar.', { error: true, action: 'Reintentar', onaction: () => form.requestSubmit() }); }
        });
        body.replaceChildren(h('div', { class: 'section' }, head, form));
      }

      function dataSection() {
        return h('div', { class: 'form' },
          h('div', { class: 'notice' }, 'Guardamos ' + A.state.movs.length + ' movimientos. Para llevarlos a Excel o Power BI, usa la pantalla Power BI o el botón de copiar CSV en Movimientos.'),
          h('div', { class: 'danger-zone' }, h('h3', null, 'Zona de peligro'),
            h('p', { class: 'secondary muted' }, 'Borra tu perfil, tus topes y todos tus movimientos. No se puede deshacer.'),
            h('div', null, ui.btn('Borrar todos mis datos', { kind: 'danger', onclick: () => ui.confirm({
              title: '¿Borrar todos tus datos de Presupuesto personal?',
              body: 'Se borran tu perfil, tus topes y los ' + A.state.movs.length + ' movimientos que anotaste. No se puede deshacer.',
              confirmLabel: 'Borrar todos mis datos',
              onconfirm: async () => { await A.store.wipe(); ui.toast('Tus datos se borraron.'); A.router.go('inicio'); }
            }) }))));
      }

      root.replaceChildren(h('div', { class: 'page' },
        h('div', { class: 'page-head' }, h('div', { class: 'txt' }, h('h1', null, 'Ajustes'), h('p', { class: 'desc' }, 'Cambia cómo funciona tu presupuesto.'))),
        h('div', { class: 'settings' }, nav, h('div', null, sel.el, body))));
      draw();
    }
  };
})(window.App);
