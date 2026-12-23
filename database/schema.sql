-- Presupuesto personal: esquema de base de datos (SQLite; portable a PostgreSQL cambiando GLOB por regex).
-- Idea central: todo cuelga de usuario_id, así la misma app sirve a cualquier persona sin mezclar datos.
-- Los nombres de columnas coinciden con los CSV que usa Power BI (ver ../powerbi).

PRAGMA foreign_keys = ON;

-- Quién usa la app y cómo cobra.
CREATE TABLE usuario (
  id                TEXT PRIMARY KEY,
  nombre            TEXT NOT NULL DEFAULT '',
  moneda            TEXT NOT NULL DEFAULT 'PEN',
  simbolo           TEXT NOT NULL DEFAULT 'S/',
  tipo_ingreso      TEXT NOT NULL DEFAULT 'beca' CHECK (tipo_ingreso IN ('beca','mesada','sueldo','otro')),
  dia_deposito_ini  INTEGER CHECK (dia_deposito_ini BETWEEN 1 AND 31),
  dia_deposito_fin  INTEGER CHECK (dia_deposito_fin BETWEEN 1 AND 31),
  powerbi_url       TEXT NOT NULL DEFAULT '',
  creado_en         TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Cuánto entra cada mes del año. Un mes en 0 es un mes sin depósito.
CREATE TABLE ingreso_plan (
  usuario_id  TEXT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  mes         INTEGER NOT NULL CHECK (mes BETWEEN 1 AND 12),
  monto       REAL NOT NULL DEFAULT 0 CHECK (monto >= 0),
  PRIMARY KEY (usuario_id, mes)
);

-- Plantillas de categorías para empezar rápido (el usuario las copia a su propia tabla categoria).
CREATE TABLE plantilla (
  id           TEXT PRIMARY KEY,
  nombre       TEXT NOT NULL,
  descripcion  TEXT NOT NULL DEFAULT ''
);

CREATE TABLE plantilla_categoria (
  plantilla_id  TEXT NOT NULL REFERENCES plantilla(id) ON DELETE CASCADE,
  clave         TEXT NOT NULL,
  nombre        TEXT NOT NULL,
  tipo          TEXT NOT NULL CHECK (tipo IN ('fijo','variable')),
  grupo         TEXT NOT NULL CHECK (grupo IN ('esenciales','academico','estilo','hormiga','imprevistos')),
  orden         INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (plantilla_id, clave)
);

-- Categorías propias de cada usuario, con sus topes.
CREATE TABLE categoria (
  usuario_id    TEXT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  clave         TEXT NOT NULL,
  nombre        TEXT NOT NULL,
  tipo          TEXT NOT NULL CHECK (tipo IN ('fijo','variable')),
  grupo         TEXT NOT NULL CHECK (grupo IN ('esenciales','academico','estilo','hormiga','imprevistos')),
  tope_mensual  REAL NOT NULL DEFAULT 0 CHECK (tope_mensual >= 0),
  tope_diario   REAL CHECK (tope_diario IS NULL OR tope_diario >= 0),
  activa        INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0,1)),
  orden         INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (usuario_id, clave)
);

-- Metas de ahorro: reserva para meses sin ingreso y fondo de emergencia.
CREATE TABLE meta_ahorro (
  usuario_id  TEXT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  clave       TEXT NOT NULL CHECK (clave IN ('reserva','emergencia')),
  nombre      TEXT NOT NULL,
  objetivo    REAL NOT NULL DEFAULT 0 CHECK (objetivo >= 0),
  PRIMARY KEY (usuario_id, clave)
);

-- Cada anotación. tipo: gasto | ingreso | ahorro (aparta dinero) | retiro (saca de una reserva).
CREATE TABLE movimiento (
  id               TEXT PRIMARY KEY,
  usuario_id       TEXT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  fecha            TEXT NOT NULL CHECK (fecha GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  tipo             TEXT NOT NULL CHECK (tipo IN ('gasto','ingreso','ahorro','retiro')),
  clave_categoria  TEXT NOT NULL,
  monto            REAL NOT NULL CHECK (monto > 0),
  nota             TEXT NOT NULL DEFAULT '',
  creado_ms        INTEGER NOT NULL
);
CREATE INDEX ix_movimiento_usuario_fecha ON movimiento (usuario_id, fecha);
CREATE INDEX ix_movimiento_usuario_tipo_categoria ON movimiento (usuario_id, tipo, clave_categoria);

-- Calendario para Power BI (se llena con build-db.mjs).
CREATE TABLE dim_fecha (
  fecha             TEXT PRIMARY KEY,
  anio              INTEGER NOT NULL,
  mes               INTEGER NOT NULL,
  nombre_mes        TEXT NOT NULL,
  anio_mes          TEXT NOT NULL,
  dia               INTEGER NOT NULL,
  dia_semana_num    INTEGER NOT NULL,   -- 1 = lunes
  nombre_dia        TEXT NOT NULL,
  semana_iso        INTEGER NOT NULL,
  trimestre         INTEGER NOT NULL,
  es_fin_de_semana  INTEGER NOT NULL CHECK (es_fin_de_semana IN (0,1))
);

-- ---------- Vistas para reportes ----------

-- Movimiento con signo: ingreso y retiro suman a la caja; gasto y ahorro restan.
CREATE VIEW vw_movimiento_bi AS
SELECT
  m.id, m.usuario_id, m.fecha, m.tipo, m.clave_categoria, m.monto,
  CASE m.tipo WHEN 'ingreso' THEN m.monto WHEN 'retiro' THEN m.monto ELSE -m.monto END AS monto_firmado,
  m.nota
FROM movimiento m;

CREATE VIEW vw_resumen_mensual AS
SELECT
  usuario_id,
  substr(fecha, 1, 7) AS anio_mes,
  SUM(CASE WHEN tipo = 'ingreso' THEN monto ELSE 0 END) AS ingresos,
  SUM(CASE WHEN tipo = 'gasto'   THEN monto ELSE 0 END) AS gastos,
  SUM(CASE WHEN tipo = 'ahorro' THEN monto WHEN tipo = 'retiro' THEN -monto ELSE 0 END) AS ahorro_neto,
  ROUND(1.0 * SUM(CASE WHEN tipo = 'ahorro' THEN monto WHEN tipo = 'retiro' THEN -monto ELSE 0 END)
        / NULLIF(SUM(CASE WHEN tipo = 'ingreso' THEN monto ELSE 0 END), 0), 4) AS tasa_ahorro
FROM movimiento
GROUP BY usuario_id, substr(fecha, 1, 7);

CREATE VIEW vw_presupuesto_vs_real AS
SELECT
  c.usuario_id,
  substr(m.fecha, 1, 7) AS anio_mes,
  c.clave, c.nombre, c.grupo, c.tope_mensual,
  ROUND(SUM(m.monto), 2) AS gastado,
  ROUND(c.tope_mensual - SUM(m.monto), 2) AS saldo
FROM categoria c
JOIN movimiento m
  ON m.usuario_id = c.usuario_id AND m.clave_categoria = c.clave AND m.tipo = 'gasto'
GROUP BY c.usuario_id, substr(m.fecha, 1, 7), c.clave;

CREATE VIEW vw_caja AS
SELECT usuario_id, ROUND(SUM(monto_firmado), 2) AS caja
FROM vw_movimiento_bi
GROUP BY usuario_id;

-- Ingreso mensual de presupuesto: lo que cobras en el año repartido en 12 meses.
CREATE VIEW vw_ingreso_suavizado AS
SELECT usuario_id,
       ROUND(SUM(monto), 2) AS ingreso_anual,
       SUM(CASE WHEN monto > 0 THEN 1 ELSE 0 END) AS meses_con_ingreso,
       ROUND(SUM(monto) / 12.0, 2) AS ingreso_mensual_presupuesto
FROM ingreso_plan
GROUP BY usuario_id;
