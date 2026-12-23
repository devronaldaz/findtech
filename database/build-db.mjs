// Genera presupuesto.db (SQLite) con un usuario de ejemplo, solo para probar el esquema.
// Uso: node database/build-db.mjs   (Node 22.5 o superior, usa el módulo node:sqlite)
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, existsSync, rmSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const rutaDb = join(raiz, 'database', 'presupuesto.db');
if (existsSync(rutaDb)) rmSync(rutaDb);

const db = new DatabaseSync(rutaDb);
db.exec(readFileSync(join(raiz, 'database', 'schema.sql'), 'utf8'));
db.exec(readFileSync(join(raiz, 'database', 'seed.sql'), 'utf8'));

// ---------- Usuario de ejemplo (datos ficticios, solo para pruebas) ----------
const U = 'ejemplo';
db.prepare(`INSERT INTO usuario (id, nombre, moneda, simbolo, tipo_ingreso, dia_deposito_ini, dia_deposito_fin)
            VALUES (?, 'Usuario de ejemplo', 'PEN', 'S/', 'beca', 8, 15)`).run(U);

const plan = [0, 0, 900, 900, 900, 900, 900, 900, 900, 900, 900, 0]; // beca de marzo a noviembre
const insPlan = db.prepare('INSERT INTO ingreso_plan (usuario_id, mes, monto) VALUES (?, ?, ?)');
plan.forEach((m, i) => insPlan.run(U, i + 1, m));

const topes = { alquiler: [250, null], comida: [300, 10], transporte: [43, null], celular: [35, null],
  academico: [20, null], suscripciones: [26, null], ocio: [30, null], salud: [20, null], hormiga: [15, null], otros: [20, null] };
db.prepare(`INSERT INTO categoria (usuario_id, clave, nombre, tipo, grupo, tope_mensual, tope_diario, orden)
            SELECT ?, clave, nombre, tipo, grupo, 0, NULL, orden FROM plantilla_categoria WHERE plantilla_id = 'estudiante'`).run(U);
const setTope = db.prepare('UPDATE categoria SET tope_mensual = ?, tope_diario = ? WHERE usuario_id = ? AND clave = ?');
for (const [k, [m, d]] of Object.entries(topes)) setTope.run(m, d, U, k);

db.prepare('INSERT INTO meta_ahorro (usuario_id, clave, nombre, objetivo) VALUES (?, ?, ?, ?)').run(U, 'reserva', 'Reserva meses sin beca', 2025);
db.prepare('INSERT INTO meta_ahorro (usuario_id, clave, nombre, objetivo) VALUES (?, ?, ?, ?)').run(U, 'emergencia', 'Fondo de emergencia', 654);

// Generador pseudoaleatorio con semilla fija, para que el ejemplo sea siempre igual.
let semilla = 20260101;
const azar = () => { semilla = (semilla * 1664525 + 1013904223) % 4294967296; return semilla / 4294967296; };
const entre = (a, b) => Math.round((a + azar() * (b - a)) * 100) / 100;

const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const insMov = db.prepare(`INSERT INTO movimiento (id, usuario_id, fecha, tipo, clave_categoria, monto, nota, creado_ms)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
let n = 0;
const mov = (fecha, tipo, cat, monto, nota = '') => insMov.run('ej' + String(++n).padStart(4, '0'), U, fecha, tipo, cat, monto, nota, Date.parse(fecha + 'T12:00:00'));

const ini = new Date(2026, 8, 1), fin = new Date(2026, 11, 22);
for (let d = new Date(ini); d <= fin; d.setDate(d.getDate() + 1)) {
  const f = ymd(d), dia = d.getDate(), dow = d.getDay();
  if (dia === 1) mov(f, 'gasto', 'alquiler', 250, 'Cuarto');
  if (dia === 1 && d.getMonth() === 8) mov(f, 'ingreso', 'beca', 900, 'Saldo al empezar el ejemplo');
  if (dia === 5) mov(f, 'gasto', 'celular', 35, 'Plan de datos');
  if (dia === 6) mov(f, 'gasto', 'suscripciones', 26, 'Suscripción compartida');
  if (dia === 10 && d.getMonth() <= 10) { mov(f, 'ingreso', 'beca', 900, 'Depósito mensual'); mov(f, 'ahorro', 'reserva', 150, 'Parte del depósito'); }
  mov(f, 'gasto', 'comida', entre(8.5, 11.5), 'Menú del día');
  if (dow === 0) mov(f, 'gasto', 'transporte', 10, 'Ida y vuelta');
  if (azar() < 0.18) mov(f, 'gasto', 'hormiga', entre(2, 6), 'Snack');
  if (azar() < 0.07) mov(f, 'gasto', 'academico', entre(3, 12), 'Copias');
  if (azar() < 0.03) mov(f, 'gasto', 'ocio', entre(10, 25), 'Salida');
  if (azar() < 0.02) mov(f, 'gasto', 'salud', entre(8, 20), 'Farmacia');
}

// ---------- Calendario ----------
const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
const dias = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const semanaIso = d => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dn = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dn);
  const a = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - a) / 864e5 + 1) / 7);
};
const insF = db.prepare(`INSERT INTO dim_fecha (fecha, anio, mes, nombre_mes, anio_mes, dia, dia_semana_num, nombre_dia, semana_iso, trimestre, es_fin_de_semana)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
for (let d = new Date(2026, 0, 1); d <= new Date(2027, 11, 31); d.setDate(d.getDate() + 1)) {
  const dow = (d.getDay() + 6) % 7 + 1;
  insF.run(ymd(d), d.getFullYear(), d.getMonth() + 1, meses[d.getMonth()], ymd(d).slice(0, 7), d.getDate(), dow, dias[dow - 1],
    semanaIso(d), Math.floor(d.getMonth() / 3) + 1, dow >= 6 ? 1 : 0);
}

// ---------- Comprobaciones ----------
const cuenta = t => db.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get().c;
console.log({ movimientos: cuenta('movimiento'), categorias: cuenta('categoria'), fechas: cuenta('dim_fecha'), plantillas: cuenta('plantilla_categoria') });
console.log('resumen mensual', db.prepare('SELECT anio_mes, ROUND(ingresos,2) ingresos, ROUND(gastos,2) gastos, ahorro_neto, tasa_ahorro FROM vw_resumen_mensual WHERE usuario_id = ?').all(U));
console.log('caja', db.prepare('SELECT * FROM vw_caja WHERE usuario_id = ?').get(U));
console.log('ingreso suavizado', db.prepare('SELECT * FROM vw_ingreso_suavizado WHERE usuario_id = ?').get(U));
db.close();
