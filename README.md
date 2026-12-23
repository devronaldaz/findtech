# Presupuesto personal

App web sin build (HTML + JS) para anotar gastos, ver un panel y mostrar un informe de **Power BI dentro de la misma página**.
Interfaz basada en la plantilla de Figma *Financy – Fintech App*. Datos en **Firebase** (plan Spark, gratis, no se apaga).

```
app/             sitio estático (lo que sirve Vercel)
api/bi.js        función de Vercel que entrega tus datos a Power BI (JSON, sin CSV)
firestore.rules  reglas: cada persona ve solo lo suyo
powerbi/         medidas DAX y tema de colores
database/        esquema SQLite y datos de ejemplo (solo para pruebas en local)
tools/           servidor local: npm run dev  ->  http://localhost:5173
```

## 1. Probar en local
`npm run dev`. Sin configuración la app guarda en el navegador.

## 2. Firebase (plan Spark, sin tarjeta)
1. console.firebase.google.com > *Agregar proyecto*.
2. *Compilación > Authentication > Comenzar* > proveedor **Google** > activar.
3. *Compilación > Firestore Database > Crear base de datos* (modo producción, región cercana). Pestaña *Reglas*: pega `firestore.rules` y publica.
4. *Configuración del proyecto > Tus apps > Web (`</>`)*: registra la app y copia el objeto `firebaseConfig` dentro de `app/config.js`.
   Esos valores son públicos por diseño; las reglas del paso 3 son las que protegen los datos.
5. Más tarde, cuando tengas la URL de Vercel: *Authentication > Configuración > Dominios autorizados* > agrega `TU-APP.vercel.app`.

## 3. GitHub y Vercel
```
git init
git add .
git commit -m "Presupuesto personal"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/presupuesto-personal.git
git push -u origin main
```
Crea antes el repositorio vacío en github.com/new (privado está bien). En vercel.com: *Add New > Project*, importa el repo (login con GitHub). No hay build: `vercel.json` sirve la carpeta `app/` y la función `api/bi.js`.

## 4. Power BI dentro de la app, sin CSV
Variables de entorno en Vercel (*Settings > Environment Variables*), y luego *Redeploy*:

| Variable | Qué es |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | Firebase > Configuración del proyecto > Cuentas de servicio > *Generar nueva clave privada*. Pega el JSON completo. |
| `BI_KEY` | Una clave larga que inventas (20+ caracteres). |
| `BI_EMAIL` | Tu correo de Google: la cuenta cuyos datos verá Power BI. |

Luego, en Power BI Desktop: *Obtener datos > Consulta en blanco* y usa la consulta M de la pantalla **Power BI** de la app (cambia la URL y la clave; credenciales *Anónimo*). Relaciones y medidas están en esa misma pantalla.
Publica el informe en Power BI Service, copia el enlace de insertar y pégalo en la pantalla **Power BI** de la app: se verá ahí mismo.

Avisos:
- *Publicar en la Web* hace el informe **público para cualquiera con el enlace**, con tus gastos dentro. Para algo privado usa *Sitio web o portal* (cada persona inicia sesión en Microsoft y necesita licencia).
- La API entrega los datos de **una sola cuenta** (`BI_EMAIL`).
- Nunca subas al repo el JSON de la cuenta de servicio ni `BI_KEY`: van solo en Vercel.
