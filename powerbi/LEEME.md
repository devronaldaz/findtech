# Kit de Power BI: Presupuesto personal

Aquí hay todo lo necesario para presentar tus números en Power BI Desktop (gratuito, solo Windows).

## Qué contiene

| Archivo | Para qué sirve |
|---|---|
| `fact_movimiento.csv`, `dim_categoria.csv`, `dim_fecha.csv`, `ingreso_plan.csv` | Datos de **ejemplo** (usuario ficticio). Los tuyos se copian desde la app, sección Power BI. |
| `transformaciones.pq` | Power Query (M) para cargar cada CSV con sus tipos. |
| `medidas.dax` | Medidas DAX: caja, tasa de ahorro, uso del presupuesto, proyección, días de caja y más. |
| `tema-powerbi.json` | Colores y tipografía iguales a los de la app. |

## Pasos (unos 15 minutos)

1. Guarda los cuatro CSV en una carpeta, por ejemplo `C:\Presupuesto\`.
2. Abre Power BI Desktop. En **Transformar datos > Administrar parámetros** crea `RutaCarpeta` (texto) con esa carpeta terminada en `\`.
3. Crea una consulta en blanco por tabla y pega el bloque que corresponde de `transformaciones.pq`. Cierra y aplica.
4. En la vista **Modelo** crea dos relaciones, muchos a uno:
   - `fact_movimiento[fecha]` hacia `dim_fecha[fecha]`
   - `fact_movimiento[clave_categoria]` hacia `dim_categoria[clave]`
5. En `dim_fecha`: marca la tabla como tabla de fechas y ordena `nombre_mes` por `mes`.
6. Pega las medidas de `medidas.dax` (Entrar datos > tabla `Medidas`, luego Nueva medida).
7. **Ver > Temas > Examinar temas** y elige `tema-powerbi.json`.

## Informe sugerido (una página)

- Tarjetas: **Caja acumulada**, **Gastos**, **Tasa de ahorro**, **Días de caja**.
- Líneas: **Gastos** por `dim_fecha[fecha]` con `Presupuesto` como referencia.
- Barras horizontales: **Gastos** y **Presupuesto** por `dim_categoria[nombre]`, formato condicional con **Estado del presupuesto**.
- Columnas: **Gastos** por `dim_fecha[nombre_dia]` para ver en qué día de la semana gastas más.
- Segmentación: `dim_fecha[anio_mes]` y `dim_categoria[grupo]`.

## Para compartir el informe

Publica el informe en Power BI Service y pega el enlace en la app (Ajustes, Power BI). La app no puede mostrar Power BI dentro de su página, así que abre el informe en una pestaña aparte.

## Base de datos

`../database/presupuesto.db` es un archivo SQLite con el mismo modelo. Se abre con DB Browser for SQLite, o desde Power BI con el conector ODBC de SQLite. Las vistas `vw_movimiento_bi`, `vw_resumen_mensual`, `vw_presupuesto_vs_real` y `vw_caja` ya traen los cálculos principales.
