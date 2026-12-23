# Presupuesto personal

App web sin build (HTML + JS) para anotar gastos, ver un panel y consultar **estadísticas, gráficos y estimaciones** calculados en la propia app.
Interfaz basada en la plantilla de Figma *Financy – Fintech App*. Datos en **Firebase** (plan Spark, gratis, no se apaga).

```
app/             sitio estático (lo que sirve Vercel)
firestore.rules  reglas: cada persona ve solo lo suyo
database/        esquema SQLite y datos de ejemplo (solo para pruebas en local)
tools/           servidor local: npm run dev  ->  http://localhost:5173
```

## Pantallas
Panel · Registrar · Movimientos · Estadísticas (métricas, gasto por mes, en qué gastas, estimaciones de cierre de mes, caja y metas) · Ajustes.

## Firebase
1. console.firebase.google.com: crea un proyecto, activa **Authentication > Google** y crea **Firestore** (modo producción).
2. En *Reglas* de Firestore pega `firestore.rules` y publica.
3. Registra una app web y pon su `firebaseConfig` en `app/config.js` (valores públicos por diseño).
4. En *Authentication > Configuración > Dominios autorizados* agrega tu dominio de Vercel.

## Vercel
Importa el repo en vercel.com. No hay build: `vercel.json` sirve la carpeta `app/`.

## Probar en local
`npm run dev`. Con `app/config.js` vacío guarda en el navegador.
