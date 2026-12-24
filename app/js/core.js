/* Núcleo: utilidades, estado, plantillas, cálculos, lectura de líneas escritas, almacenamiento y exportación. */
window.App = window.App || {};
(function (A) {
  'use strict';
  A.pages = A.pages || {};

  /* ---------- Utilidades ---------- */
  const pad = n => String(n).padStart(2, '0');
  A.ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  A.parseYmd = s => { const p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  A.addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  A.norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  A.cap1 = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  A.sum = (a, f) => a.reduce((t, x) => t + (+(f ? f(x) : x.monto) || 0), 0);
  A.$ = id => document.getElementById(id);
  A.MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
  A.MESES_CORTO = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic'];
  A.DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

  A.h = function h(tag, props) {
    const e = document.createElement(tag);
    if (props) for (const k in props) {
      const v = props[k];
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    for (const c of Array.prototype.slice.call(arguments, 2).flat(Infinity)) {
      if (c == null || c === false) continue;
      e.append(c.nodeType ? c : document.createTextNode(c));
    }
    return e;
  };

  const subs = {};
  A.on = (e, f) => { (subs[e] = subs[e] || []).push(f); };
  A.emit = (e, d) => (subs[e] || []).forEach(f => { try { f(d); } catch (err) { console.error(err); } });

  /* ---------- Estado y formato ---------- */
  A.state = { cfg: null, movs: [], mode: 'pending', cfgReady: false, movsReady: false };
  A.sym = () => (A.state.cfg && A.state.cfg.perfil && A.state.cfg.perfil.simbolo) || 'S/';
  A.money = (n, sym) => {
    const r = Math.round(Math.abs(n) * 100) / 100;
    const t = r.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (n < 0 && r > 0 ? '−' : '') + (sym === false ? '' : A.sym() + ' ') + t;
  };
  A.fechaCorta = s => A.parseYmd(s).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }).replace('.', '');

  /* ---------- Plantillas (reflejan database/seed.sql) ---------- */
  const C = (k, n, t, g) => ({ k, n, t, g, cap: 0, daily: 0 });
  A.TEMPLATES = {
    estudiante: { n: 'Estudiante', d: 'Alquiler, comida, transporte y gastos académicos.', cats: [
      C('alquiler', 'Alquiler', 'fijo', 'esenciales'), C('comida', 'Comida', 'variable', 'esenciales'),
      C('transporte', 'Transporte', 'variable', 'esenciales'), C('celular', 'Celular e internet', 'fijo', 'esenciales'),
      C('academico', 'Académico (copias, proyectos)', 'variable', 'academico'), C('suscripciones', 'Suscripciones', 'fijo', 'estilo'),
      C('ocio', 'Ocio y salidas', 'variable', 'estilo'), C('salud', 'Salud', 'variable', 'imprevistos'),
      C('hormiga', 'Gastos hormiga', 'variable', 'hormiga'), C('otros', 'Otros', 'variable', 'imprevistos')] },
    trabajador: { n: 'Con sueldo', d: 'Vivienda, servicios, movilidad y ocio.', cats: [
      C('vivienda', 'Vivienda', 'fijo', 'esenciales'), C('servicios', 'Servicios (luz, agua, internet)', 'fijo', 'esenciales'),
      C('comida', 'Comida', 'variable', 'esenciales'), C('transporte', 'Transporte', 'variable', 'esenciales'),
      C('celular', 'Celular', 'fijo', 'esenciales'), C('suscripciones', 'Suscripciones', 'fijo', 'estilo'),
      C('ocio', 'Ocio y salidas', 'variable', 'estilo'), C('salud', 'Salud', 'variable', 'imprevistos'),
      C('hormiga', 'Gastos hormiga', 'variable', 'hormiga'), C('otros', 'Otros', 'variable', 'imprevistos')] },
    'en-blanco': { n: 'En blanco', d: 'Solo lo básico. Agregas el resto.', cats: [
      C('comida', 'Comida', 'variable', 'esenciales'), C('transporte', 'Transporte', 'variable', 'esenciales'),
      C('hormiga', 'Gastos hormiga', 'variable', 'hormiga'), C('otros', 'Otros', 'variable', 'imprevistos')] }
  };
  A.templateCats = id => JSON.parse(JSON.stringify((A.TEMPLATES[id] || A.TEMPLATES.estudiante).cats));
  A.MONEDAS = { PEN: 'S/', USD: '$', EUR: '€' };
  A.TIPOS_INGRESO = { beca: 'Beca', mesada: 'Mesada', sueldo: 'Sueldo', otro: 'Otro ingreso' };
  A.SAV = { reserva: 'Reserva para meses sin ingreso', emergencia: 'Fondo de emergencia' };

  A.newCfg = tpl => ({
    v: 2,
    perfil: { nombre: '', tipo: 'beca', moneda: 'PEN', simbolo: 'S/' },
    ingreso: { monto: 0, meses: Array(12).fill(true), ini: '', fin: '' },
    cats: A.templateCats(tpl || 'estudiante'),
    metas: { reserva: { obj: 0 }, emergencia: { obj: 0 } },
    powerbi: { url: '' }
  });
  A.mergeCfg = d => {
    const b = A.newCfg('estudiante');
    d = d || {};
    return {
      v: 2,
      perfil: Object.assign(b.perfil, d.perfil),
      ingreso: Object.assign(b.ingreso, d.ingreso),
      cats: Array.isArray(d.cats) && d.cats.length ? d.cats : b.cats,
      metas: { reserva: Object.assign({ obj: 0 }, d.metas && d.metas.reserva), emergencia: Object.assign({ obj: 0 }, d.metas && d.metas.emergencia) },
      powerbi: Object.assign(b.powerbi, d.powerbi)
    };
  };
  const EMO = { alquiler: '🏠', vivienda: '🏠', comida: '🍽️', transporte: '🚌', celular: '📱', servicios: '💡', suscripciones: '✨', gym: '🏋️', casa: '👨‍👩‍👧', academico: '📚', hormiga: '🐜', ocio: '🎉', salud: '💊', otros: '📦', reserva: '🛟', emergencia: '🚨', beca: '🎓', sueldo: '💼', mesada: '🤝', otro: '💰', ahorro: '🐷' };
  A.emoji = k => EMO[k] || '🏷️';
  A.clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- Cálculos ---------- */
  A.plan = cfg => cfg.ingreso.meses.map(b => (b ? (+cfg.ingreso.monto || 0) : 0));
  A.suavizado = cfg => A.sum(A.plan(cfg), x => x) / 12;
  A.mesesSinIngreso = cfg => cfg.ingreso.meses.filter(b => !b).length;
  A.presupuesto = cfg => A.sum(cfg.cats, c => c.cap);
  A.esenciales = cfg => A.sum(cfg.cats.filter(c => c.g === 'esenciales'), c => c.cap);
  A.sugerencias = cfg => ({
    reserva: Math.round(A.mesesSinIngreso(cfg) * A.suavizado(cfg)),
    emergencia: Math.round(A.esenciales(cfg))
  });
  A.totals = movs => {
    const t = k => A.sum(movs.filter(m => m.tipo === k));
    const ingresos = t('ingreso'), gastos = t('gasto'), ahorro = t('ahorro'), retiro = t('retiro');
    return { ingresos, gastos, ahorro, retiro, caja: ingresos - gastos - ahorro + retiro, ahorrado: ahorro - retiro };
  };
  A.ahorrado = (movs, clave) => A.sum(movs.filter(m => m.tipo === 'ahorro' && m.categoria === clave)) - A.sum(movs.filter(m => m.tipo === 'retiro' && m.categoria === clave));
  A.nextDeposit = (cfg, now) => {
    const plan = A.plan(cfg);
    if (!plan.some(x => x > 0)) return null;
    const ini = +cfg.ingreso.ini || 1, fin = Math.max(+cfg.ingreso.fin || ini, ini);
    const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    for (let o = 0; o <= 12; o++) {
      const d0 = new Date(t0.getFullYear(), t0.getMonth() + o, 1), m = d0.getMonth();
      if (plan[m] > 0) {
        const a = new Date(d0.getFullYear(), m, ini), b = new Date(d0.getFullYear(), m, fin);
        if (b >= t0) return { start: a, end: b, days: Math.max(0, Math.round((a - t0) / 864e5)), monto: plan[m] };
      }
    }
    return null;
  };

  /* ---------- Leer una línea escrita como mensaje ---------- */
  const ALIAS = {
    comida: ['menu', 'almuerzo', 'desayuno', 'cena', 'pollo', 'huevo', 'huevos', 'atun', 'verdura', 'verduras', 'mercado', 'fruta', 'carne'],
    transporte: ['pasaje', 'bus', 'metro', 'taxi', 'combi', 'movilidad'],
    academico: ['copias', 'copia', 'impresion', 'impresiones', 'proyecto', 'material', 'libro'],
    hormiga: ['cafe', 'snack', 'gaseosa', 'golosina', 'dulce', 'chocolate', 'galleta', 'helado'],
    celular: ['datos', 'plan', 'recarga'],
    suscripciones: ['suscripcion', 'claude', 'netflix', 'spotify'],
    alquiler: ['cuarto', 'renta'],
    salud: ['medicina', 'farmacia'],
    otros: ['imprevisto', 'imprevistos']
  };
  const KW = { ingreso: ['ingreso', 'deposito'], ahorro: ['ahorro', 'ahorrar', 'guardar'], retiro: ['retiro', 'retirar', 'sacar'] };
  A.incomeCats = () => {
    const tipo = (A.state.cfg && A.state.cfg.perfil.tipo) || 'beca';
    const main = { k: tipo === 'otro' ? 'ingreso' : tipo, n: A.TIPOS_INGRESO[tipo] || 'Ingreso' };
    return [main, { k: 'extra', n: 'Otro ingreso' }];
  };
  A.findCat = tok => {
    const t = A.norm(tok), cats = A.state.cfg ? A.state.cfg.cats : [];
    for (const c of cats) if (A.norm(c.k) === t || A.norm(c.n) === t) return c;
    for (const c of cats) if ((ALIAS[c.k] || []).includes(t)) return c;
    return null;
  };
  A.catLabel = (k, tipo) => {
    if (tipo === 'ahorro' || tipo === 'retiro') return A.SAV[k] || A.cap1(k);
    if (tipo === 'ingreso') { const f = A.incomeCats().find(c => c.k === k); return f ? f.n : A.cap1(k); }
    const c = A.state.cfg && A.state.cfg.cats.find(x => x.k === k);
    return c ? c.n : A.cap1(k);
  };
  A.parse = text => {
    const raw = String(text || '').trim();
    if (!raw) return { ok: false, empty: true };
    const now = new Date();
    let fecha = A.ymd(now), tipo = 'gasto';
    const rest = [];
    for (const t of raw.replace(/\s+/g, ' ').split(' ')) {
      const n = A.norm(t);
      if (n === 'ayer') { fecha = A.ymd(A.addDays(now, -1)); continue; }
      if (n === 'anteayer') { fecha = A.ymd(A.addDays(now, -2)); continue; }
      if (n === 'hoy' || n === 's/' || n === 's/.' || n === 'soles') continue;
      const m = n.match(/^(\d{1,2})\/(\d{1,2})$/);
      if (m) { const d = new Date(now.getFullYear(), +m[2] - 1, +m[1]); if (d > now) d.setFullYear(d.getFullYear() - 1); fecha = A.ymd(d); continue; }
      rest.push(t);
    }
    const re = /^\+?(?:s\/\.?|\$|€)?(\d+(?:[.,]\d{1,2})?)$/i;
    const ai = rest.findIndex(t => re.test(t));
    if (ai < 0) return { ok: false, error: 'Falta el monto. Ejemplo: 10 comida menú' };
    const monto = parseFloat(rest[ai].match(re)[1].replace(',', '.'));
    if (rest[ai].startsWith('+')) tipo = 'ingreso';
    rest.splice(ai, 1);
    if (!(monto > 0)) return { ok: false, error: 'El monto debe ser mayor que 0.' };
    const words = []; let kw = null;
    for (const t of rest) {
      const n = A.norm(t); let k = null;
      for (const key in KW) if (KW[key].includes(n)) k = key;
      if (k && !kw) { kw = k; continue; }
      words.push(t);
    }
    if (kw) tipo = kw;
    let cat, isNew = false, nota;
    if (tipo === 'gasto') {
      const i = words.findIndex(w => A.findCat(w));
      if (i >= 0) { cat = A.findCat(words[i]).k; nota = words.filter((_, j) => j !== i).join(' '); }
      else if (words.length) {
        cat = A.norm(words[0]).replace(/[^a-z0-9]/g, '').slice(0, 20);
        if (!cat) return { ok: false, error: 'La categoría necesita letras. Ejemplo: 10 comida menú' };
        isNew = true; nota = words.slice(1).join(' ');
      } else return { ok: false, error: 'Falta la categoría. Ejemplo: ' + monto + ' comida menú' };
    } else if (tipo === 'ingreso') {
      const ic = A.incomeCats();
      const i = words.findIndex(w => ic.some(c => A.norm(c.n) === A.norm(w) || c.k === A.norm(w)));
      cat = i >= 0 ? ic.find(c => A.norm(c.n) === A.norm(words[i]) || c.k === A.norm(words[i])).k : ic[0].k;
      nota = words.filter((_, j) => j !== i).join(' ');
    } else {
      const i = words.findIndex(w => ['emergencia', 'reserva'].includes(A.norm(w)));
      cat = i >= 0 ? A.norm(words[i]) : 'reserva';
      nota = words.filter((_, j) => j !== i).join(' ');
    }
    return { ok: true, tipo, monto, categoria: cat, catLabel: A.catLabel(cat, tipo), isNew, nota: nota || '', fecha };
  };
  A.describe = p => {
    const t = { gasto: 'Gasto', ingreso: 'Ingreso', ahorro: 'Ahorro', retiro: 'Retiro de reserva' }[p.tipo];
    let s = t + ' · ' + A.money(p.monto) + ' · ' + p.catLabel;
    if (p.nota) s += ' · ' + p.nota;
    if (p.fecha !== A.ymd(new Date())) s += ' · ' + A.fechaCorta(p.fecha);
    if (p.isNew) s += ' · categoría nueva sin tope';
    return s;
  };

  /* ---------- Almacenamiento: base de datos privada de cada persona, o este navegador ---------- */
  let db = null, uid = null;
  const LS = 'presupuesto-local-v2';
  const pMov = id => 'data/users/' + uid + '/lists/movs/' + id;
  const pCfg = () => 'data/users/' + uid + '/config';
  const lsSave = () => { try { localStorage.setItem(LS, JSON.stringify({ cfg: A.state.cfg, movs: A.state.movs })); } catch (e) { /* sin almacenamiento */ } };
  const ready = () => { A.state.loaded = A.state.cfgReady && A.state.movsReady; A.emit('data'); };

  /* Modo Firebase (para Vercel): Firestore propio, acceso con Google.  */
  let fb = null, fdb = null, fUser = null, fUnsubs = [];
  const fbCfg = () => (window.PRESUPUESTO_CONFIG || {}).firebase || {};
  const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  const fCol = n => fdb.collection('users').doc(fUser.uid).collection(n);
  const fCfgDoc = () => fdb.collection('users').doc(fUser.uid).collection('meta').doc('config');
  async function initFb() {
    const V = 'https://www.gstatic.com/firebasejs/10.12.2/';
    await loadScript(V + 'firebase-app-compat.js');
    await Promise.all([loadScript(V + 'firebase-auth-compat.js'), loadScript(V + 'firebase-firestore-compat.js')]);
    fb = window.firebase; fb.initializeApp(fbCfg()); fdb = fb.firestore();
    A.state.mode = 'firebase';
    const fail = e => { A.state.error = true; A.state.errorInfo = (e && (e.code || e.message)) || 'desconocido'; A.emit('error'); };
    let wait = null;
    fb.auth().getRedirectResult().catch(fail);
    fb.auth().onAuthStateChanged(user => {
      clearTimeout(wait);
      fUnsubs.forEach(u => u()); fUnsubs = []; fUser = user;
      if (!user) { A.state.needLogin = true; A.state.cfg = null; A.state.movs = []; A.state.cfgReady = A.state.movsReady = true; ready(); return; }
      A.state.needLogin = false; A.state.loaded = false; A.state.cfgReady = A.state.movsReady = false;
      A.emit('data');
      wait = setTimeout(() => { if (!A.state.loaded) fail({ code: 'sin-respuesta-de-firestore' }); }, 12000);
      fUnsubs.push(fCol('movs').onSnapshot(snap => {
        A.state.movs = snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
        A.state.movsReady = true; ready();
      }, fail));
      fUnsubs.push(fCfgDoc().onSnapshot(s => {
        A.state.cfg = s.exists ? A.mergeCfg(s.data()) : null;
        A.state.cfgReady = true; ready();
      }, fail));
    }, fail);
  }

  A.store = {
    async init() {
      if (fbCfg().apiKey && fbCfg().projectId) { await initFb(); return; }
      let user = null;
      try { if (window.claude && claude.use) { user = await claude.use('user'); db = await claude.use('db'); } } catch (e) { db = null; }
      try { if (db && user) uid = await user.id(); } catch (e) { uid = null; }
      if (!db || !user || !uid) {
        A.state.mode = 'local';
        try { const d = JSON.parse(localStorage.getItem(LS) || 'null'); if (d) { A.state.cfg = d.cfg ? A.mergeCfg(d.cfg) : null; A.state.movs = d.movs || []; } } catch (e) { /* vacío */ }
        A.state.cfgReady = A.state.movsReady = true; ready(); return;
      }
      A.state.mode = 'db';
      const fail = () => { A.state.error = true; A.emit('error'); };
      db.collection('data/users/' + uid + '/lists/movs').onSnapshot(snap => {
        A.state.movs = snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
        A.state.movsReady = true; ready();
      }, fail);
      db.doc(pCfg()).onSnapshot(s => {
        A.state.cfg = s.exists ? A.mergeCfg(s.data()) : null;
        A.state.cfgReady = true; ready();
      }, fail);
    },
    async saveCfg(cfg) {
      if (A.state.mode === 'firebase') { await fCfgDoc().set(cfg); return; }
      A.state.cfg = cfg;
      if (A.state.mode === 'db') await db.doc(pCfg()).set(cfg); else { lsSave(); }
      A.emit('data');
    },
    async addMov(m) {
      const id = m.ts.toString(36) + Math.random().toString(36).slice(2, 6);
      if (A.state.mode === 'firebase') { await fCol('movs').doc(id).set(m); return id; }
      if (A.state.mode === 'db') await db.doc(pMov(id)).set(m);
      else { A.state.movs.push(Object.assign({ id }, m)); lsSave(); A.emit('data'); }
      return id;
    },
    async delMov(id) {
      if (A.state.mode === 'firebase') { await fCol('movs').doc(id).delete(); return; }
      if (A.state.mode === 'db') await db.doc(pMov(id)).delete();
      else { A.state.movs = A.state.movs.filter(m => m.id !== id); lsSave(); A.emit('data'); }
    },
    async signIn() {
      const p = new fb.auth.GoogleAuthProvider();
      p.setCustomParameters({ prompt: 'select_account' });
      try { return await fb.auth().signInWithPopup(p); }
      catch (e) {
        if (e && ['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/web-storage-unsupported'].includes(e.code)) { await fb.auth().signInWithRedirect(p); return null; }
        throw e;
      }
    },
    async signOut() { await fb.auth().signOut(); },
    async wipe() {
      const ids = A.state.movs.map(m => m.id);
      if (A.state.mode === 'firebase') {
        for (const id of ids) await fCol('movs').doc(id).delete();
        await fCfgDoc().delete(); return;
      }
      if (A.state.mode === 'db') {
        for (const id of ids) await db.doc(pMov(id)).delete();
        await db.doc(pCfg()).delete();
      } else { A.state.movs = []; A.state.cfg = null; lsSave(); A.emit('data'); }
    }
  };

  /* ---------- CSV (copiar movimientos) ---------- */
  const celda = v => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  A.csv = (cols, rows) => [cols.join(','), ...rows.map(r => cols.map(c => celda(r[c])).join(','))].join('\n') + '\n';
})(window.App);
