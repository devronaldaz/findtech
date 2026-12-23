-- Plantillas de categorías. Los topes no vienen precargados: cada persona pone los suyos.

INSERT INTO plantilla (id, nombre, descripcion) VALUES
  ('estudiante', 'Estudiante', 'Para quien vive con beca o mesada: alquiler, comida, transporte y gastos académicos.'),
  ('trabajador', 'Con sueldo', 'Para quien cobra un sueldo mensual: vivienda, servicios, movilidad y ocio.'),
  ('en-blanco',  'En blanco',  'Solo comida, transporte e imprevistos. Agregas el resto a tu manera.');

INSERT INTO plantilla_categoria (plantilla_id, clave, nombre, tipo, grupo, orden) VALUES
  ('estudiante', 'alquiler',       'Alquiler',                         'fijo',     'esenciales', 1),
  ('estudiante', 'comida',         'Comida',                           'variable', 'esenciales', 2),
  ('estudiante', 'transporte',     'Transporte',                       'variable', 'esenciales', 3),
  ('estudiante', 'celular',        'Celular e internet',               'fijo',     'esenciales', 4),
  ('estudiante', 'academico',      'Académico (copias, proyectos)',    'variable', 'academico',  5),
  ('estudiante', 'suscripciones',  'Suscripciones',                    'fijo',     'estilo',     6),
  ('estudiante', 'ocio',           'Ocio y salidas',                   'variable', 'estilo',     7),
  ('estudiante', 'salud',          'Salud',                            'variable', 'imprevistos', 8),
  ('estudiante', 'hormiga',        'Gastos hormiga',                   'variable', 'hormiga',    9),
  ('estudiante', 'otros',          'Otros',                            'variable', 'imprevistos', 10),

  ('trabajador', 'vivienda',       'Vivienda',                         'fijo',     'esenciales', 1),
  ('trabajador', 'servicios',      'Servicios (luz, agua, internet)',  'fijo',     'esenciales', 2),
  ('trabajador', 'comida',         'Comida',                           'variable', 'esenciales', 3),
  ('trabajador', 'transporte',     'Transporte',                       'variable', 'esenciales', 4),
  ('trabajador', 'celular',        'Celular',                          'fijo',     'esenciales', 5),
  ('trabajador', 'suscripciones',  'Suscripciones',                    'fijo',     'estilo',     6),
  ('trabajador', 'ocio',           'Ocio y salidas',                   'variable', 'estilo',     7),
  ('trabajador', 'salud',          'Salud',                            'variable', 'imprevistos', 8),
  ('trabajador', 'hormiga',        'Gastos hormiga',                   'variable', 'hormiga',    9),
  ('trabajador', 'otros',          'Otros',                            'variable', 'imprevistos', 10),

  ('en-blanco',  'comida',         'Comida',                           'variable', 'esenciales', 1),
  ('en-blanco',  'transporte',     'Transporte',                       'variable', 'esenciales', 2),
  ('en-blanco',  'hormiga',        'Gastos hormiga',                   'variable', 'hormiga',    3),
  ('en-blanco',  'otros',          'Otros',                            'variable', 'imprevistos', 4);
