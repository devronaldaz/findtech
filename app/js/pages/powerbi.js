/* Power BI. Patrón: Analytics / Reporting. El informe se ve en esta misma página (iframe de Power BI);
   los datos llegan a Power BI directo desde la base Postgres, sin archivos CSV. */
(function (A) {
  'use strict';
  const h = A.h, ui = A.ui;

  const copyBtn = (label, text, okMsg, kind) => ui.btn(label, { kind: kind || 'secondary', onclick: async () => {
    (await ui.copy(typeof text === 'function' ? text() : text)) ? ui.toast(okMsg) : ui.toast('No pudimos copiar. Selecciona el texto y cópialo.', { error: true });
  } });

  const PQ = [
    '// Crea una consulta en blanco llamada Leer y pega esto:',
    '(tabla as text) as table =>',
    'let',
    '    Origen = Json.Document(Web.Contents("https://TU-APP.vercel.app", [RelativePath = "api/bi", Query = [tabla = tabla], Headers = [#"x-bi-key" = "TU-BI_KEY"]])),',
    '    Tabla = Table.FromRecords(Origen)',
    'in',
    '    Tabla',
    '',
    '// Luego crea cuatro consultas en blanco con estos nombres y una línea cada una:',
    '// fact_movimiento:  = Leer("fact_movimiento")',
    '// dim_categoria:    = Leer("dim_categoria")',
    '// dim_fecha:        = Leer("dim_fecha")',
    '// ingreso_plan:     = Leer("ingreso_plan")'
  ].join('\n');

  // El enlace de Power BI debe ser https y de Microsoft; solo así se incrusta.
  const okUrl = v => { try { const u = new URL(v); return u.protocol === 'https:' && /(^|\.)powerbi\.com$|(^|\.)powerbigov\.us$/i.test(u.hostname); } catch (e) { return false; } };

  A.pages.powerbi = {
    title: 'Power BI',
    mount(root) {
      const cfg = A.state.cfg, kit = A.kit || { dax: '', tema: '' };
      const saved = cfg.powerbi.url || '';
      const url = ui.field({ id: 'b-url', label: 'Enlace para insertar el informe', optional: true, type: 'url', value: saved, placeholder: 'https://app.powerbi.com/view?r=…',
        hint: 'En Power BI Service: Archivo > Insertar informe > Publicar en la Web, o "Sitio web o portal". Pega el enlace que empieza con https://app.powerbi.com',
        rules: [v => (okUrl(v) ? null : 'Pega un enlace https que empiece con app.powerbi.com.')] });
      const saveUrl = ui.btn('Guardar enlace', { onclick: async e => {
        if (url.get().trim() && !url.validate()) { url.input.focus(); return; }
        try {
          await ui.busy(e.currentTarget, 'Guardando…', async () => { const next = A.clone(A.state.cfg); next.powerbi.url = url.get().trim(); await A.store.saveCfg(next); });
          ui.toast(url.get().trim() ? 'Enlace guardado.' : 'Enlace quitado.'); A.router.refresh();
        } catch (err) { ui.toast('No pudimos guardar el enlace. Revisa tu conexión y vuelve a intentar.', { error: true }); }
      } });

      const viewer = okUrl(saved)
        ? h('div', { class: 'frame pbi' }, h('iframe', { src: saved, title: 'Informe de Power BI', allowfullscreen: true, referrerpolicy: 'no-referrer' }),
            h('div', { class: 'meta', style: 'padding:8px 16px' }, 'Si no carga aquí, ', h('a', { href: saved, target: '_blank', rel: 'noopener noreferrer' }, 'ábrelo en Power BI'), '.'))
        : h('div', { class: 'frame' }, ui.empty({ title: 'Aún no hay un informe conectado', body: 'Arma tu informe en Power BI con los datos de tu app y pega abajo su enlace para verlo aquí mismo.', actions: [] }));

      const steps = [
        'En Vercel agrega las variables FIREBASE_SERVICE_ACCOUNT, BI_KEY y BI_EMAIL (el README explica cada una).',
        'En Power BI Desktop abre Transformar datos > Nueva consulta en blanco > Editor avanzado y pega la consulta de arriba. Cambia la dirección y la clave por las tuyas.',
        'Al pedir credenciales elige "Anónimo": la clave viaja en la cabecera, no en la dirección.',
        'Relaciona fact_movimiento[fecha] con dim_fecha[fecha] y fact_movimiento[clave_categoria] con dim_categoria[clave].',
        'Pega las medidas DAX y aplica el tema de colores.',
        'Publica el informe en Power BI Service, copia el enlace de insertar y guárdalo aquí arriba. Programa la actualización de datos para que se refresque solo.'
      ];

      root.replaceChildren(h('div', { class: 'page' },
        h('div', { class: 'page-head' }, h('div', { class: 'txt' }, h('h1', null, 'Power BI'), h('p', { class: 'desc' }, 'Tu informe, dentro de la app. Los datos salen directo de tu base por una API, sin archivos.')),
          saved && okUrl(saved) ? h('a', { class: 'btn secondary', href: saved, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir en Power BI') : null),
        viewer,
        h('section', { class: 'frame panel', 'aria-labelledby': 'h-url' }, h('h2', { id: 'h-url' }, 'Enlace del informe'), url.el, h('div', null, saveUrl)),
        h('section', { class: 'rows', 'aria-labelledby': 'h-con' }, h('h2', { id: 'h-con' }, 'Conectar los datos'),
          h('div', { class: 'frame' },
            h('div', { class: 'kit-row' }, h('div', null, h('div', { class: 'n' }, 'Consulta de Power Query'), h('div', { class: 'meta' }, 'Cambia la dirección y la clave por las tuyas.')), copyBtn('Copiar consulta', PQ, 'Consulta copiada.')),
            h('div', { class: 'kit-row' }, h('div', null, h('div', { class: 'n' }, 'Medidas DAX'), h('div', { class: 'meta' }, 'Caja acumulada, tasa de ahorro, uso del presupuesto, proyección y más.')), copyBtn('Copiar medidas', kit.dax, 'Medidas DAX copiadas.')),
            h('div', { class: 'kit-row' }, h('div', null, h('div', { class: 'n' }, 'Tema de colores'), h('div', { class: 'meta' }, 'Guárdalo como tema.json e impórtalo en Power BI.')), copyBtn('Copiar tema', kit.tema, 'Tema copiado.')))),
        h('section', { 'aria-labelledby': 'h-pasos', class: 'rows' }, h('h2', { id: 'h-pasos' }, 'Cómo armarlo'), h('ol', { class: 'how' }, steps.map(s => h('li', null, s)))),
        A.state.mode === 'firebase' ? null : h('div', { class: 'notice warn', role: 'status' }, 'Esta copia guarda los datos en tu navegador o en claude.ai, así que Power BI no puede leerlos. Para conectarlo, despliega la app con Firebase como indica el README.'))); 
    }
  };
})(window.App);
