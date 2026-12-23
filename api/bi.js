// Vercel Function: entrega tus datos a Power BI como JSON (sin CSV).
// Variables de entorno (Vercel > Settings > Environment Variables):
//   FIREBASE_SERVICE_ACCOUNT  JSON completo de la cuenta de servicio (Firebase > Configuración > Cuentas de servicio)
//   BI_KEY                    clave larga que tú inventas; Power BI la manda en la cabecera x-bi-key
//   BI_EMAIL                  tu correo de Google (la cuenta cuyos datos se muestran)
import crypto from 'node:crypto';
import admin from 'firebase-admin';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

function app() {
  if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  return admin;
}
const igual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const semanaIso = d => {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn);
  const a = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - a) / 864e5 + 1) / 7);
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.BI_KEY || !igual(req.headers['x-bi-key'] || '', process.env.BI_KEY)) return res.status(401).json({ error: 'No autorizado' });
  const tabla = String(req.query.tabla || '');
  try {
    const a = app();
    const user = await a.auth().getUserByEmail(process.env.BI_EMAIL);
    const base = a.firestore().collection('users').doc(user.uid);

    if (tabla === 'dim_fecha') {
      const out = [];
      for (let t = Date.UTC(2025, 0, 1); t <= Date.UTC(2030, 11, 31); t += 864e5) {
        const d = new Date(t), dow = d.getUTCDay(), m = d.getUTCMonth() + 1;
        out.push({ fecha: d.toISOString().slice(0, 10), anio: d.getUTCFullYear(), mes: m, nombre_mes: MESES[m - 1], anio_mes: d.toISOString().slice(0, 7), dia: d.getUTCDate(),
          dia_semana_num: dow || 7, nombre_dia: DIAS[dow], semana_iso: semanaIso(d), trimestre: Math.ceil(m / 3), es_fin_de_semana: dow === 0 || dow === 6 ? 1 : 0 });
      }
      return res.status(200).json(out);
    }
    if (tabla === 'fact_movimiento') {
      const snap = await base.collection('movs').get();
      return res.status(200).json(snap.docs.map(d => { const m = d.data(); return {
        id: d.id, fecha: m.fecha, tipo: m.tipo, clave_categoria: m.categoria, monto: m.monto,
        monto_firmado: m.tipo === 'ingreso' || m.tipo === 'retiro' ? m.monto : -m.monto, nota: m.nota || '' }; }).sort((x, y) => x.fecha.localeCompare(y.fecha)));
    }
    const cfgSnap = await base.collection('meta').doc('config').get();
    const cfg = cfgSnap.exists ? cfgSnap.data() : { cats: [], ingreso: { monto: 0, meses: [] } };
    if (tabla === 'dim_categoria') return res.status(200).json((cfg.cats || []).map(c => ({ clave: c.k, nombre: c.n, tipo: c.t, grupo: c.g, tope_mensual: c.cap || 0, tope_diario: c.daily || null })));
    if (tabla === 'ingreso_plan') return res.status(200).json(Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, monto: cfg.ingreso && cfg.ingreso.meses && cfg.ingreso.meses[i] ? cfg.ingreso.monto || 0 : 0 })));
    return res.status(400).json({ error: 'tabla debe ser fact_movimiento, dim_categoria, dim_fecha o ingreso_plan' });
  } catch (e) {
    return res.status(500).json({ error: 'No se pudo leer la base' });
  }
}
