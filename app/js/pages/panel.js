/* Panel. Patrón: Dashboard / Overview (solo lectura, máximo 5 indicadores, un gráfico principal y listas de apoyo). */
(function (A) {
  'use strict';
  const h = A.h, ui = A.ui;
  let root = null;

  function render() {
    if (!root) return;
    const cfg = A.state.cfg, movs = A.state.movs, now = new Date();
    const today = A.ymd(now), mk = today.slice(0, 7), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), dayNow = now.getDate();
    const fijas = new Set(cfg.cats.filter(c => c.t === 'fijo').map(c => c.k));
    const gMes = movs.filter(m => m.tipo === 'gasto' && m.fecha.slice(0, 7) === mk);
    const tot = A.totals(movs), presup = A.presupuesto(cfg), suav = A.suavizado(cfg);
    const spentMes = A.sum(gMes);
    const dailyCap = A.sum(cfg.cats.filter(c => c.t === 'variable' && c.daily > 0), c => c.daily);
    const hoy = A.sum(movs.filter(m => m.tipo === 'gasto' && m.fecha === today && !fijas.has(m.categoria)));
    const metaTotal = (cfg.metas.reserva.obj || 0) + (cfg.metas.emergencia.obj || 0);
    const ahorrado = A.ahorrado(movs, 'reserva') + A.ahorrado(movs, 'emergencia');
    const dep = A.nextDeposit(cfg, now);
    const avg = dayNow > 0 ? spentMes / dayNow : 0;

    // Indicadores
    const pctMes = presup > 0 ? Math.round(spentMes / presup * 100) : 0;
    const k1 = ui.kpi({ label: 'Caja disponible', value: A.money(tot.caja), neg: tot.caja < 0,
      sub: tot.caja < 0 ? 'Gastaste más de lo que entró.' : (avg > 0 && tot.caja > 0 ? 'Alcanza para ' + Math.floor(tot.caja / avg) + ' días al ritmo de este mes.' : 'Ingresos menos gastos y ahorro.'), tone: tot.caja < 0 ? 'bad' : '' });
    const k2 = ui.kpi({ label: 'Gastado hoy', value: A.money(hoy),
      sub: dailyCap > 0 ? 'de ' + A.money(dailyCap) + ' de tope diario' : 'Sin tope diario definido', tone: dailyCap > 0 ? ui.state(hoy, dailyCap, false) : '' });
    const k3 = ui.kpi({ label: 'Gastos del mes', value: A.money(spentMes),
      sub: presup > 0 ? pctMes + ' % de ' + A.money(presup) + ' de presupuesto' : 'Sin topes definidos', tone: presup > 0 ? ui.state(spentMes, presup, false) : '' });
    const k4 = ui.kpi({ label: 'Ahorrado', value: A.money(ahorrado),
      sub: metaTotal > 0 ? Math.round(ahorrado / metaTotal * 100) + ' % de la meta de ' + A.money(metaTotal) : 'Sin meta de ahorro' });
    const k5 = dep
      ? ui.kpi({ label: 'Próximo depósito', value: dep.days > 0 ? 'En ' + dep.days + (dep.days === 1 ? ' día' : ' días') : 'Esta semana',
          sub: dep.start.getDate() + (dep.end.getDate() !== dep.start.getDate() ? ' al ' + dep.end.getDate() : '') + ' de ' + A.MESES[dep.start.getMonth()] + ' · ' + A.money(dep.monto) })
      : ui.kpi({ label: 'Próximo depósito', value: '—', sub: 'Configura tus ingresos en Ajustes' });

    // Gráfico principal: gasto acumulado contra el ritmo del presupuesto
    const real = []; let acc = 0;
    for (let d = 1; d <= dayNow; d++) { acc += A.sum(gMes.filter(m => +m.fecha.slice(8) === d)); real.push(Math.round(acc * 100) / 100); }
    const plan = Array.from({ length: dim }, (_, i) => presup * (i + 1) / dim);
    const max = Math.max(presup, acc * 1.1, 10);
    const chartBox = h('div', { class: 'chart' });
    const projection = avg * dim;
    const chartPanel = h('section', { class: 'frame panel', 'aria-labelledby': 'h-ritmo' },
      h('h2', { id: 'h-ritmo' }, 'Ritmo de gasto de ' + A.MESES[now.getMonth()]),
      gMes.length === 0
        ? ui.empty({ emoji: '🌱', title: 'Aún no hay gastos este mes', body: 'Anota tus gastos para ver si vas por debajo o por encima del ritmo de tu presupuesto.', actions: [ui.btn('Registrar movimiento', { href: '#registrar' })] })
        : [chartBox,
          h('div', { class: 'legend' }, h('span', null, 'Gasto acumulado'), h('span', { class: 'p' }, 'Ritmo del presupuesto')),
          h('p', { class: 'secondary' }, 'Llevas ' + A.money(acc) + (presup > 0 ? '; al ritmo de tu presupuesto deberías ir en ' + A.money(plan[dayNow - 1]) + '. ' : '. ')
            + 'Si sigues así, cerrarás el mes en ' + A.money(projection) + (presup > 0 ? (projection > presup ? ', ' + A.money(projection - presup) + ' sobre tu presupuesto.' : ', dentro de tu presupuesto.') : '.'))]);

    // Presupuesto por categoría y últimos movimientos
    const rows = cfg.cats.map(c => ({ c, s: A.sum(gMes.filter(m => m.categoria === c.k)) }))
      .filter(r => r.c.cap > 0 || r.s > 0)
      .sort((a, b) => (b.c.cap ? b.s / b.c.cap : 9) - (a.c.cap ? a.s / a.c.cap : 9)).slice(0, 6);
    const catPanel = h('section', { class: 'frame panel', 'aria-labelledby': 'h-cat' }, h('h2', { id: 'h-cat' }, 'Presupuesto por categoría'),
      rows.length ? h('div', { class: 'rows' }, rows.map(r => ui.meter(A.emoji(r.c.k) + ' ' + r.c.n, r.s, r.c.cap, r.c.t === 'fijo')))
        : h('p', { class: 'secondary muted' }, 'Define topes en Ajustes para ver cuánto te queda en cada categoría.'));
    const last = movs.slice().sort((a, b) => b.fecha.localeCompare(a.fecha) || b.ts - a.ts).slice(0, 5);
    const lastPanel = h('section', { class: 'frame panel', 'aria-labelledby': 'h-ult' }, h('h2', { id: 'h-ult' }, 'Últimos movimientos'),
      last.length ? h('div', { class: 'feed' }, last.map(m => {
        const cls = m.tipo === 'ingreso' || m.tipo === 'retiro' ? 'in' : m.tipo === 'ahorro' ? 'sv' : '';
        const sign = m.tipo === 'gasto' ? '−' : m.tipo === 'ahorro' ? '→' : '+';
        return h('div', { class: 'it' }, h('span', null, A.emoji(m.categoria) + ' ' + A.catLabel(m.categoria, m.tipo), h('small', null, A.fechaCorta(m.fecha) + (m.nota ? ' · ' + m.nota : ''))), h('span', { class: 'num ' + cls }, sign + ' ' + A.money(m.monto, false)));
      })) : h('p', { class: 'secondary muted' }, 'Todavía no hay movimientos.'),
      h('div', null, ui.btn('Ver todos los movimientos', { kind: 'quiet', href: '#movimientos' })));

    const warn = suav > 0 && presup > suav
      ? h('div', { class: 'notice warn', role: 'status' }, 'Tus topes suman ' + A.money(presup) + ', ' + A.money(presup - suav) + ' más que tu ingreso mensual de presupuesto (' + A.money(suav) + '). ',
        ui.btn('Revisar topes', { kind: 'quiet', href: '#ajustes' })) : null;

    const nombre = cfg.perfil.nombre, hora = now.getHours();
    const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
    const ritmo = presup > 0 ? presup * dayNow / dim : 0;
    const msg = !gMes.length ? 'Anota tu primer gasto del mes ✍️' : presup <= 0 ? 'Define tus topes en Ajustes para medir tu ritmo 🎯' : spentMes <= ritmo ? 'Vas dentro de tu ritmo este mes. ¡Sigue así! 🎉' : 'Vas por encima del ritmo, aún estás a tiempo de ajustar 💪';
    const hero = h('div', { class: 'hero' }, h('div', { class: 'ht' }, h('p', { class: 'hi' }, saludo + (nombre ? ', ' + nombre : '') + ' 👋'), h('p', { class: 'hm' }, msg)),
      h('div', { class: 'hart', 'aria-hidden': 'true' }, h('span', null, '💸'), h('span', null, '🪙'), h('span', null, '📈')));
    root.replaceChildren(h('div', { class: 'page' },
      h('div', { class: 'page-head' },
        h('div', { class: 'txt' }, h('h1', null, '🏠 Panel'), h('p', { class: 'desc' }, (nombre ? nombre + ', así' : 'Así') + ' vas en ' + A.MESES[now.getMonth()] + ' de ' + now.getFullYear() + '.')),
        ui.btn('Registrar movimiento', { href: '#registrar' })),
      hero,
      warn,
      h('div', { class: 'kpis' }, k1, k2, k3, k4, k5),
      chartPanel,
      h('div', { class: 'two' }, catPanel, lastPanel)));
    if (gMes.length) ui.lineChart(chartBox, { days: dim, real, plan, max, label: 'Gasto acumulado del mes contra el ritmo del presupuesto' });
  }

  A.pages.panel = { title: 'Panel', mount(r) { root = r; render(); }, onData: render };
})(window.App);
