/* Asistente inicial. Patrón: Form en modo wizard (lista de pasos, validación por paso, Atrás y Siguiente fijos). */
(function (A) {
  'use strict';
  const h = A.h, ui = A.ui;
  const STEPS = ['Tus ingresos', 'Tus topes', 'Tus metas'];

  A.pages.inicio = {
    title: 'Crear presupuesto',
    mount(root) {
      let step = 0;
      const draft = A.newCfg('estudiante');
      try { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; if (tz.startsWith('Europe/')) { draft.perfil.moneda = 'EUR'; draft.perfil.simbolo = '€'; } } catch (e) { /* se queda en soles */ }
      let part = null;
      const body = h('div', { class: 'col' });
      const stepsEl = h('ol', { class: 'steps', 'aria-label': 'Pasos' });
      const back = ui.btn('Atrás', { kind: 'secondary', onclick: () => { if (step > 0) { step--; draw(); } } });
      const nextBtn = ui.btn('Siguiente', { type: 'submit' });

      function draw() {
        stepsEl.replaceChildren(...STEPS.map((s, i) => h('li', { class: i < step ? 'done' : '', 'aria-current': i === step ? 'step' : null }, (i + 1) + '. ' + s)));
        const parts = step === 0 ? [A.sections.perfil(draft), A.sections.ingresos(draft)] : step === 1 ? [A.sections.categorias(draft, { withTemplate: true })] : [A.sections.metas(draft)];
        part = { validate: () => parts.every(p => p.validate()) };
        const intro = [
          'Cuéntanos cuánto recibes y cuándo. Con eso calculamos con cuánto puedes gastar cada mes.',
          'Pon un tope mensual a cada categoría. Puedes dejar en 0 las que no uses y ajustarlas después.',
          'Define cuánto quieres reunir. Ya calculamos una sugerencia a partir de tus datos.'
        ][step];
        body.replaceChildren(h('p', { class: 'desc muted' }, intro), ...parts.map(p => p.el));
        back.hidden = step === 0;
        nextBtn.textContent = step === STEPS.length - 1 ? 'Crear mi presupuesto' : 'Siguiente';
        window.scrollTo(0, 0);
      }

      const form = h('form', { class: 'form', novalidate: true }, body, h('div', { class: 'actions' }, back, nextBtn));
      form.addEventListener('submit', async e => {
        e.preventDefault();
        if (!part.validate()) return;
        if (step < STEPS.length - 1) { step++; draw(); return; }
        try {
          await ui.busy(nextBtn, 'Creando…', () => A.store.saveCfg(draft));
          ui.toast('Listo. Tu presupuesto está creado.');
          A.router.go('panel');
        } catch (err) { ui.toast('No pudimos crear tu presupuesto. Revisa tu conexión y vuelve a intentar.', { error: true, action: 'Reintentar', onaction: () => form.requestSubmit() }); }
      });

      root.replaceChildren(h('div', { class: 'page' },
        h('div', { class: 'page-head' }, h('div', { class: 'txt' }, h('h1', null, 'Crea tu presupuesto'), h('p', { class: 'desc' }, 'Tres pasos cortos. Tus datos son privados y solo tú los ves.'))),
        stepsEl, form));
      draw();
    }
  };
})(window.App);
