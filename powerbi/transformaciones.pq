// Power Query (lenguaje M). Cómo usarlo:
// 1) En Power BI Desktop: Inicio > Transformar datos > Administrar parámetros > Nuevo parámetro.
//    Nombre: RutaCarpeta. Tipo: Texto. Valor: la carpeta con los CSV terminada en barra, por ejemplo C:\Presupuesto\
// 2) Inicio > Nuevo origen > Consulta en blanco. Abre el Editor avanzado, pega UN bloque y ponle el nombre de la tabla.
// Los CSV usan punto decimal y UTF-8, por eso la cultura es en-US.

// ===== fact_movimiento =====
let
    Fuente = Csv.Document ( File.Contents ( RutaCarpeta & "fact_movimiento.csv" ), [ Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv ] ),
    Encabezados = Table.PromoteHeaders ( Fuente, [ PromoteAllScalars = true ] ),
    Tipos = Table.TransformColumnTypes (
        Encabezados,
        { { "id", type text }, { "fecha", type date }, { "tipo", type text }, { "clave_categoria", type text },
          { "monto", type number }, { "monto_firmado", type number }, { "nota", type text } },
        "en-US"
    )
in
    Tipos

// ===== dim_categoria =====
let
    Fuente = Csv.Document ( File.Contents ( RutaCarpeta & "dim_categoria.csv" ), [ Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv ] ),
    Encabezados = Table.PromoteHeaders ( Fuente, [ PromoteAllScalars = true ] ),
    Tipos = Table.TransformColumnTypes (
        Encabezados,
        { { "clave", type text }, { "nombre", type text }, { "tipo", type text }, { "grupo", type text },
          { "tope_mensual", type number }, { "tope_diario", type number } },
        "en-US"
    )
in
    Tipos

// ===== dim_fecha =====
let
    Fuente = Csv.Document ( File.Contents ( RutaCarpeta & "dim_fecha.csv" ), [ Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv ] ),
    Encabezados = Table.PromoteHeaders ( Fuente, [ PromoteAllScalars = true ] ),
    Tipos = Table.TransformColumnTypes (
        Encabezados,
        { { "fecha", type date }, { "anio", Int64.Type }, { "mes", Int64.Type }, { "nombre_mes", type text },
          { "anio_mes", type text }, { "dia", Int64.Type }, { "dia_semana_num", Int64.Type }, { "nombre_dia", type text },
          { "semana_iso", Int64.Type }, { "trimestre", Int64.Type }, { "es_fin_de_semana", Int64.Type } },
        "en-US"
    )
in
    Tipos
// Después: selecciona nombre_mes > Ordenar por columna > mes. Marca dim_fecha como tabla de fechas.

// ===== ingreso_plan =====
let
    Fuente = Csv.Document ( File.Contents ( RutaCarpeta & "ingreso_plan.csv" ), [ Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv ] ),
    Encabezados = Table.PromoteHeaders ( Fuente, [ PromoteAllScalars = true ] ),
    Tipos = Table.TransformColumnTypes ( Encabezados, { { "mes", Int64.Type }, { "monto", type number } }, "en-US" )
in
    Tipos
