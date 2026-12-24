/* Componentes de interfaz compartidos: botones, campos con validación al salir, tooltips, avisos, diálogos, medidores y gráfico. */
(function (A) {
  'use strict';
  const h = A.h;
  const ui = A.ui = {};

  /* ---------- Íconos (trazo simple, un solo estilo) ---------- */
  const ICONS = {
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/>'
  };
  ui.icon = name => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONS[name] || '';
    return s;
  };

  /* ---------- Botones ---------- */
  ui.btn = (label, o) => {
    o = o || {};
    const b = h(o.href ? 'a' : 'button', { class: 'btn ' + (o.kind || ''), id: o.id, href: o.href, type: o.href ? null : (o.type || 'button') }, label);
    if (o.onclick) b.addEventListener('click', o.onclick);
    return b;
  };
  /* Estado de carga en el propio botón: aparece solo si la espera pasa de 100 ms. */
  ui.busy = async (btn, busyLabel, fn) => {
    const original = btn.textContent;
    btn.setAttribute('aria-busy', 'true');
    const t = setTimeout(() => { btn.textContent = ''; btn.append(h('span', { class: 'spin', 'aria-hidden': 'true' }), busyLabel); }, 100);
    try { return await fn(); }
    finally { clearTimeout(t); btn.removeAttribute('aria-busy'); btn.textContent = original; }
  };
  ui.iconBtn = (label, icon, onclick, shortcut) => {
    const id = 'tip-' + Math.random().toString(36).slice(2, 8);
    const b = h('button', { class: 'icon-btn', type: 'button', 'aria-label': label, 'aria-describedby': id }, ui.icon(icon));
    if (onclick) b.addEventListener('click', onclick);
    return h('span', { class: 'tip-wrap' }, b, h('span', { class: 'tip', role: 'tooltip', id }, label, shortcut ? h('kbd', null, shortcut) : null));
  };

  /* ---------- Campos: etiqueta visible, ayuda y error comparten el mismo espacio ---------- */
  ui.field = o => {
    const id = o.id, msgId = id + '-msg';
    let touched = false, invalid = false;
    const label = h('label', { for: id }, o.label, o.optional ? h('span', { class: 'opt' }, ' (opcional)') : null);
    let input;
    if (o.options) {
      input = h('select', { id, name: id });
      o.options.forEach(op => input.append(h('option', { value: op.value }, op.label)));
    } else {
      input = h('input', { id, name: id, type: o.type || 'text', inputmode: o.inputmode, placeholder: o.placeholder, min: o.min, max: o.max, step: o.step, autocomplete: o.autocomplete || 'off', maxlength: o.maxlength });
    }
    if (o.required) { input.setAttribute('required', ''); input.setAttribute('aria-required', 'true'); }
    input.setAttribute('aria-describedby', msgId);
    if (o.value != null) input.value = o.value;
    const msg = h('p', { class: 'msg', id: msgId }, o.hint || '');
    const wrap = h('div', { class: 'field' }, label, input, msg);
    const showHint = () => { msg.textContent = o.hint || ''; msg.className = 'msg'; msg.removeAttribute('role'); input.removeAttribute('aria-invalid'); invalid = false; };
    const api = {
      el: wrap, input, label,
      get: () => input.value,
      set: v => { input.value = v; },
      setHint: t => { o.hint = t; if (!invalid) msg.textContent = t || ''; },
      show: on => { wrap.hidden = !on; },
      validate() {
        touched = true;
        const v = input.value.trim();
        let err = null;
        if (o.required && !v) err = o.requiredMsg || 'Completa este campo.';
        else if (v && o.rules) for (const r of o.rules) { err = r(v); if (err) break; }
        if (err) { msg.textContent = err; msg.className = 'msg err'; msg.setAttribute('role', 'alert'); input.setAttribute('aria-invalid', 'true'); invalid = true; return false; }
        showHint(); return true;
      },
      clear: showHint
    };
    input.addEventListener('blur', () => { if (!wrap.hidden) api.validate(); });
    input.addEventListener('focus', () => { if (invalid) showHint(); });
    input.addEventListener('input', () => { if (invalid) showHint(); });
    return api;
  };

  /* ---------- Avisos breves ---------- */
  ui.toast = (text, o) => {
    o = o || {};
    const box = A.$('toasts');
    while (box.children.length > 2) box.firstChild.remove();
    const t = h('div', { class: 'toast' + (o.error ? ' err' : '') }, h('span', null, text));
    const close = () => t.remove();
    if (o.action) t.append(h('button', { type: 'button', onclick: () => { close(); o.onaction && o.onaction(); } }, o.action));
    box.append(t);
    setTimeout(close, o.error ? 9000 : 6000);
  };

  /* ---------- Diálogo de confirmación con nombre propio y foco en Cancelar ---------- */
  ui.confirm = o => {
    const dlg = A.$('dlg'), trigger = document.activeElement;
    const cancel = h('button', { class: 'btn secondary', type: 'button', onclick: () => dlg.close() }, 'Cancelar');
    const ok = h('button', { class: 'btn danger', type: 'button' }, o.confirmLabel);
    ok.addEventListener('click', async () => {
      ok.disabled = true;
      try { await o.onconfirm(); dlg.close(); } catch (e) { ok.disabled = false; ui.toast('No pudimos completar la acción. Intenta otra vez.', { error: true }); }
    });
    dlg.replaceChildren(h('h2', null, o.title), h('p', null, o.body), h('div', { class: 'btns' }, cancel, ok));
    dlg.onclose = () => { dlg.onclose = null; if (trigger && trigger.focus) trigger.focus(); };
    dlg.showModal();
    cancel.focus();
  };

  /* ---------- Estados vacíos dentro del marco ---------- */
  ui.empty = o => h('div', { class: 'empty' },
    o.emoji ? h('div', { class: 'empty-emoji', 'aria-hidden': 'true' }, o.emoji) : null,
    h('h2', null, o.title), h('p', null, o.body),
    h('div', { class: 'btns' }, o.actions || []));

  /* ---------- Indicadores ---------- */
  ui.kpi = o => h('div', { class: 'kpi frame' },
    h('span', { class: 'l' }, o.label),
    h('span', { class: 'v num' + (o.neg ? ' neg' : '') }, o.value),
    h('span', { class: 's ' + (o.tone || '') }, o.sub || ''));

  ui.state = (spent, cap, fixed) => {
    if (cap <= 0) return spent > 0 ? 'bad' : '';
    if (spent > cap + 0.001) return 'bad';
    if (fixed) return spent >= cap - 0.001 ? 'ok' : '';
    return spent >= cap * 0.8 ? 'warn' : 'ok';
  };
  ui.statusText = (spent, cap, fixed) => {
    if (cap <= 0) return spent > 0 ? 'Sin tope: llevas ' + A.money(spent) : 'Sin tope este mes';
    if (spent > cap + 0.001) return 'Pasado por ' + A.money(spent - cap);
    if (fixed) return spent >= cap - 0.001 ? 'Pagado' : 'Pendiente ' + A.money(cap - spent);
    return 'Quedan ' + A.money(cap - spent);
  };
  ui.meter = (label, spent, cap, fixed) => {
    const st = ui.state(spent, cap, fixed);
    const w = cap > 0 ? Math.min(spent / cap, 1) * 100 : (spent > 0 ? 100 : 0);
    return h('div', { class: 'meter' },
      h('div', { class: 'meter-top' }, h('span', null, label), h('span', { class: 'num' }, A.money(spent), h('span', { class: 'of' }, ' / ' + A.money(cap)))),
      h('div', { class: 'bar', role: 'img', 'aria-label': label + ': ' + ui.statusText(spent, cap, fixed) }, h('i', { class: st, style: 'width:' + w + '%' })),
      h('div', { class: 'meta' }, ui.statusText(spent, cap, fixed)));
  };
  ui.skeleton = (n, hgt) => h('div', { class: 'rows', 'aria-busy': 'true' }, Array.from({ length: n }, () => h('div', { class: 'skel', style: 'height:' + (hgt || 72) + 'px' })));

  ui.copy = async text => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
  };

  /* ---------- Gráfico de líneas en SVG, dibujado al ancho real del contenedor ---------- */
  ui.lineChart = (box, o) => {
    const draw = () => {
      const W = Math.max(box.clientWidth, 280), H = 240, m = { t: 12, r: 12, b: 28, l: 52 };
      const iw = W - m.l - m.r, ih = H - m.t - m.b, n = o.days;
      const x = d => m.l + (n <= 1 ? 0 : (d - 1) / (n - 1)) * iw;
      const y = v => m.t + ih - (o.max > 0 ? Math.min(v / o.max, 1) : 0) * ih;
      const ns = 'http://www.w3.org/2000/svg';
      const el = (t, a, txt) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
      const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': o.label });
      for (let i = 0; i <= 4; i++) {
        const v = o.max * i / 4, yy = y(v);
        svg.append(el('line', { class: 'grid', x1: m.l, x2: W - m.r, y1: yy, y2: yy }));
        svg.append(el('text', { class: 'ax', x: m.l - 8, y: yy + 4, 'text-anchor': 'end' }, Math.round(v)));
      }
      [1, Math.ceil(n / 2), n].forEach(d => svg.append(el('text', { class: 'ax', x: x(d), y: H - 8, 'text-anchor': d === 1 ? 'start' : d === n ? 'end' : 'middle' }, d)));
      const path = vals => vals.map((v, i) => (i ? 'L' : 'M') + x(i + 1).toFixed(1) + ' ' + y(v).toFixed(1)).join('');
      svg.append(el('path', { class: 'l-plan', d: path(o.plan) }));
      if (o.real.length) {
        svg.append(el('path', { class: 'l-real', d: path(o.real) }));
        svg.append(el('circle', { class: 'dot', cx: x(o.real.length), cy: y(o.real[o.real.length - 1]), r: 5 }));
      }
      box.replaceChildren(svg);
    };
    draw();
    if (window.ResizeObserver) {
      if (box._ro) box._ro.disconnect();
      let w = box.clientWidth;
      box._ro = new ResizeObserver(() => { if (Math.abs(box.clientWidth - w) > 2) { w = box.clientWidth; draw(); } });
      box._ro.observe(box);
    }
  };
})(window.App);
