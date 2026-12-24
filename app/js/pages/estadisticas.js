/* Estadísticas. Patrón: Analytics / Reporting (periodo arriba, métricas, gráficos y estimaciones; todo calculado en la app). */
(function (A) {
  'use strict';
  const h = A.h, ui = A.ui;
  const PERIODOS = { mes: 'Este mes', tres: 'Últimos 3 meses', todo: 'Todo' };
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const GRUPOS = { esenciales: 'Esenciales', academico: 'Académico', estilo: 'Estilo de vida', hormiga: 'Gastos hormiga', imprevistos: 'Imprevistos y otros' };
  let periodo = 'mes', root = null;

  const mk = d => A.ymd(d).slice(0, 7);
  const firstDay = (y, m) => new Date(y, m, 1);
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k])); kids.forEach(c => c && e.append(c)); return e; };

  function barChart(data, budget) {
    const W = 640, H = 240, pl = 52, pr = 8, pt = 12, pb = 32;
    const max = Math.max(budget, ...data.map(d => d.v), 10) * 1.12;
    const y = v => pt + (H - pt - pb) * (1 - v / max), bw = (W - pl - pr) / data.length;
    const s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Gasto de cada mes contra tu presupuesto mensual', class: 'bars' });
    [0, .5, 1].forEach(t => {
      const v = max / 1.12 * t;
      s.append(svg('line', { x1: pl, x2: W - pr, y1: y(v), y2: y(v), class: 'grid' }));
      const tx = svg('text', { x: pl - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'ax' }); tx.textContent = Math.round(v); s.append(tx);
    });
    data.forEach((d, i) => {
      const x = pl + i * bw + bw * .2, w = bw * .6, over = budget > 0 && d.v > budget;
      if (d.v > 0) { const bh = Math.max(2, y(0) - y(d.v)); s.append(svg('rect', { x, y: y(0) - bh, width: w, height: bh, rx: Math.min(8, bh / 2), class: 'bar' + (over ? ' over' : '') + (d.now ? ' now' : '') })); }
      const t = svg('text', { x: x + w / 2, y: H - 10, 'text-anchor': 'middle', class: 'ax' }); t.textContent = d.label; s.append(t);
      if (d.v > 0) { const v = svg('text', { x: x + w / 2, y: y(d.v) - 6, 'text-anchor': 'middle', class: 'ax v' }); v.textContent = Math.round(d.v); s.append(v); }
    });
    if (budget > 0) s.append(svg('line', { x1: pl, x2: W - pr, y1: y(budget), y2: y(budget), class: 'budget' }));
    return s;
  }

  function render() {
    if (!root) return;
    const cfg = A.state.cfg, all = A.state.movs, now = new Date(), today = A.ymd(now), curMk = today.slice(0, 7);
    const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), dayNow = now.getDate();
    const presup = A.presupuesto(cfg);
    let desde = '0000-00-00';
    if (periodo === 'mes') desde = curMk + '-01';
    if (periodo === 'tres') desde = A.ymd(firstDay(now.getFullYear(), now.getMonth() - 2));
    const movs = all.filter(m => m.fecha >= desde && m.fecha <= today);
    const gastos = movs.filter(m => m.tipo === 'gasto');
    const ingresos = A.sum(movs.filter(m => m.tipo === 'ingreso'));
    const gastado = A.sum(gastos);
    const ahorroNeto = A.sum(movs.filter(m => m.tipo === 'ahorro')) - A.sum(movs.filter(m => m.tipo === 'retiro'));
    const primera = movs.length ? movs.map(m => m.fecha).sort()[0] : today;
    const diasPeriodo = Math.max(1, Math.round((A.parseYmd(today) - A.parseYmd(periodo === 'mes' ? desde : (primera > desde ? primera : desde))) / 864e5) + 1);
    const promDia = gastado / diasPeriodo;
    const tasa = ingresos > 0 ? Math.round(ahorroNeto / ingresos * 100) : null;

    const segs = h('div', { class: 'seg seg3', role: 'radiogroup', 'aria-label': 'Periodo' }, Object.keys(PERIODOS).map(k => {
      const b = h('button', { type: 'button', role: 'radio', 'aria-checked': k === periodo ? 'true' : 'false', class: k === periodo ? 'on' : '' }, PERIODOS[k]);
      b.addEventListener('click', () => { periodo = k; render(); });
      return b;
    }));

    const kpis = h('div', { class: 'kpis' },
      ui.kpi({ label: 'Ingresos', value: A.money(ingresos), sub: periodo === 'mes' ? 'Registrados este mes' : 'En el periodo' }),
      ui.kpi({ label: 'Gastos', value: A.money(gastado), sub: gastos.length + (gastos.length === 1 ? ' movimiento' : ' movimientos') }),
      ui.kpi({ label: 'Ahorro neto', value: A.money(ahorroNeto), sub: 'Aportes menos retiros' }),
      ui.kpi({ label: 'Tasa de ahorro', value: tasa == null ? '—' : tasa + ' %', sub: tasa == null ? 'Registra un ingreso para calcularla' : 'del ingreso del periodo' }),
      ui.kpi({ label: 'Gasto por día', value: A.money(promDia), sub: 'Promedio de ' + diasPeriodo + (diasPeriodo === 1 ? ' día' : ' días') }));

    // Gasto por mes (últimos 6)
    const meses = [];
    for (let i = 5; i >= 0; i--) { const d = firstDay(now.getFullYear(), now.getMonth() - i); const k = mk(d); meses.push({ k, label: A.MESES_CORTO[d.getMonth()], v: A.sum(all.filter(m => m.tipo === 'gasto' && m.fecha.slice(0, 7) === k)), now: k === curMk }); }
    const chartPanel = h('section', { class: 'frame panel', 'aria-labelledby': 'h-mes' }, h('h2', { id: 'h-mes' }, '📅 Gasto de los últimos 6 meses'),
      meses.some(m => m.v > 0) ? [barChart(meses, presup), h('div', { class: 'legend' }, h('span', null, 'Gasto del mes'), presup > 0 ? h('span', { class: 'p' }, 'Presupuesto mensual (' + A.money(presup) + ')') : null)]
        : ui.empty({ emoji: '📈', title: 'Aún no hay gastos', body: 'Registra tus gastos y aquí verás cómo cambian mes a mes.', actions: [ui.btn('Registrar movimiento', { href: '#registrar' })] }));

    // En qué gastas
    const porCat = cfg.cats.map(c => ({ c, v: A.sum(gastos.filter(m => m.categoria === c.k)) }));
    gastos.forEach(m => { if (!cfg.cats.some(c => c.k === m.categoria) && !porCat.some(r => r.c.k === m.categoria)) porCat.push({ c: { k: m.categoria, n: A.catLabel(m.categoria, 'gasto'), g: 'imprevistos' }, v: A.sum(gastos.filter(x => x.categoria === m.categoria)) }); });
    const filas = porCat.filter(r => r.v > 0).sort((a, b) => b.v - a.v);
    const catPanel = h('section', { class: 'frame panel', 'aria-labelledby': 'h-cat' }, h('h2', { id: 'h-cat' }, '🛒 En qué gastas'),
      filas.length ? h('div', { class: 'rows' }, filas.map(r => {
        const pct = gastado > 0 ? r.v / gastado * 100 : 0;
        return h('div', { class: 'share' }, h('div', { class: 'top' }, h('span', null, A.emoji(r.c.k) + ' ' + r.c.n), h('span', { class: 'num' }, A.money(r.v) + ' · ' + Math.round(pct) + ' %')),
          h('div', { class: 'track', role: 'img', 'aria-label': r.c.n + ': ' + Math.round(pct) + ' % de tus gastos' }, h('div', { class: 'fill', style: 'width:' + Math.max(2, pct) + '%' })));
      })) : h('p', { class: 'secondary muted' }, 'No hay gastos en este periodo.'));

    // Por tipo de gasto
    const porGrupo = Object.keys(GRUPOS).map(g => ({ g, v: A.sum(filas.filter(r => (r.c.g || 'imprevistos') === g), r => r.v) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
    const grupoPanel = h('section', { class: 'frame panel', 'aria-labelledby': 'h-gru' }, h('h2', { id: 'h-gru' }, '🧩 Por tipo de gasto'),
      porGrupo.length ? h('div', { class: 'rows' }, porGrupo.map(x => h('div', { class: 'share' }, h('div', { class: 'top' }, h('span', null, GRUPOS[x.g]), h('span', { class: 'num' }, A.money(x.v) + ' · ' + Math.round(x.v / gastado * 100) + ' %')),
        h('div', { class: 'track' }, h('div', { class: 'fill alt', style: 'width:' + Math.max(2, x.v / gastado * 100) + '%' })))))
        : h('p', { class: 'secondary muted' }, 'Sin datos todavía.'));

    // Día de la semana
    const dow = Array(7).fill(0); gastos.forEach(m => { dow[A.parseYmd(m.fecha).getDay()] += m.monto; });
    const topDow = dow.indexOf(Math.max(...dow));

    // Estimaciones
    const est = [];
    const gMes = all.filter(m => m.tipo === 'gasto' && m.fecha.slice(0, 7) === curMk);
    const sMes = A.sum(gMes), proy = sMes / dayNow * dim;
    if (gMes.length) est.push(['Cierre de ' + A.MESES[now.getMonth()], 'Con tu ritmo actual (' + A.money(sMes / dayNow) + ' por día) cerrarás en ' + A.money(proy) + (presup > 0 ? (proy > presup ? ', ' + A.money(proy - presup) + ' sobre tu presupuesto.' : ', ' + A.money(presup - proy) + ' por debajo de tu presupuesto.') : '.'), presup > 0 && proy > presup ? 'bad' : 'ok']);
    const caja = A.totals(all).caja;
    const ult30 = A.sum(all.filter(m => m.tipo === 'gasto' && m.fecha > A.ymd(A.addDays(now, -30)) && m.fecha <= today)) / 30;
    if (ult30 > 0) {
      const dias = Math.floor(Math.max(caja, 0) / ult30);
      est.push(['Cuánto te dura la caja', caja > 0 ? 'Con ' + A.money(caja) + ' y un gasto de ' + A.money(ult30) + ' por día (promedio de 30 días), te alcanza para unos ' + dias + ' días, hasta el ' + A.fechaCorta(A.ymd(A.addDays(now, dias))) + '.' : 'Tu caja está en ' + A.money(caja) + ': gastaste más de lo que entró.', caja > 0 && dias >= 30 ? 'ok' : 'bad']);
    }
    const riesgo = cfg.cats.filter(c => c.cap > 0).map(c => ({ c, p: A.sum(gMes.filter(m => m.categoria === c.k)) / dayNow * dim })).filter(r => r.p > r.c.cap * 1.05 && c0(r)).sort((a, b) => b.p / b.c.cap - a.p / a.c.cap);
    function c0(r) { return r.c.t === 'variable'; }
    if (gMes.length) est.push(['Categorías en riesgo', riesgo.length ? 'A este ritmo se pasarían de su tope: ' + riesgo.slice(0, 3).map(r => r.c.n + ' (' + A.money(r.p) + ' de ' + A.money(r.c.cap) + ')').join(', ') + '.' : 'Ninguna categoría variable se pasaría de su tope este mes.', riesgo.length ? 'warn' : 'ok']);
    const metaTot = (cfg.metas.reserva.obj || 0) + (cfg.metas.emergencia.obj || 0), ahorrado = A.ahorrado(all, 'reserva') + A.ahorrado(all, 'emergencia');
    if (metaTot > 0) {
      const ini = all.length ? A.parseYmd(all.map(m => m.fecha).sort()[0]) : now;
      const desde3 = firstDay(now.getFullYear(), now.getMonth() - 2), ref = ini > desde3 ? ini : desde3;
      const nMes = Math.max(1, (now.getFullYear() - ref.getFullYear()) * 12 + now.getMonth() - ref.getMonth() + 1);
      const ahorr = A.sum(all.filter(m => m.tipo === 'ahorro' && m.fecha >= A.ymd(ref))) - A.sum(all.filter(m => m.tipo === 'retiro' && m.fecha >= A.ymd(ref)));
      const prom = ahorr / nMes, falta = Math.max(0, metaTot - ahorrado);
      est.push(['Tus metas de ahorro', falta === 0 ? 'Ya alcanzaste tus metas (' + A.money(ahorrado) + ').' : prom > 0 ? 'Llevas ' + A.money(ahorrado) + ' de ' + A.money(metaTot) + '. Ahorrando ' + A.money(prom) + ' al mes (tu promedio reciente) llegarías en unos ' + Math.ceil(falta / prom) + ' meses, hacia ' + (function () { const d = new Date(now.getFullYear(), now.getMonth() + Math.ceil(falta / prom), 1); return A.MESES[d.getMonth()] + ' de ' + d.getFullYear(); })() + '.' : 'Llevas ' + A.money(ahorrado) + ' de ' + A.money(metaTot) + '. Aún no hay aportes recientes para estimar cuándo llegarás.', 'ok']);
    }
    if (gastos.length && dow[topDow] > 0) est.push(['Tu día más caro', 'Gastas más los ' + DIAS[topDow] + ': ' + Math.round(dow[topDow] / gastado * 100) + ' % de tus gastos del periodo.', 'ok']);
    const estPanel = h('section', { class: 'frame panel', 'aria-labelledby': 'h-est' }, h('h2', { id: 'h-est' }, '🔮 Estimaciones'),
      h('p', { class: 'meta' }, 'Son proyecciones simples con tu promedio. Cambian conforme registras, y no son una promesa.'),
      est.length ? h('div', { class: 'est' }, est.map(e => h('div', { class: 'it ' + e[2] }, h('div', { class: 'n' }, e[0]), h('p', { class: 'secondary' }, e[1]))))
        : ui.empty({ emoji: '🔮', title: 'Aún no hay con qué estimar', body: 'Con unos días de gastos registrados calculamos tu cierre de mes y cuánto te dura la caja.', actions: [ui.btn('Registrar movimiento', { href: '#registrar' })] }));

    const resumen = () => ['Resumen (' + PERIODOS[periodo] + ')', 'Ingresos: ' + A.money(ingresos), 'Gastos: ' + A.money(gastado), 'Ahorro neto: ' + A.money(ahorroNeto), 'Gasto por día: ' + A.money(promDia)]
      .concat(filas.slice(0, 5).map(r => '- ' + r.c.n + ': ' + A.money(r.v))).concat(est.map(e => e[0] + ': ' + e[1])).join('\n');

    root.replaceChildren(h('div', { class: 'page' },
      h('div', { class: 'page-head' }, h('div', { class: 'txt' }, h('h1', null, '📊 Estadísticas'), h('p', { class: 'desc' }, 'Métricas, gráficos y estimaciones calculados con tus propios movimientos.')),
        ui.btn('Copiar resumen', { kind: 'secondary', onclick: async () => { (await ui.copy(resumen())) ? ui.toast('Resumen copiado.') : ui.toast('No pudimos copiar el resumen.', { error: true }); } })),
      segs, kpis, chartPanel, estPanel, h('div', { class: 'two' }, catPanel, grupoPanel)));
  }

  A.pages.estadisticas = { title: 'Estadísticas', mount(r) { root = r; render(); }, onData: render };
})(window.App);
