/* Acceso con Google (solo en el modo Firebase). Patrón: Form (auth), tarjeta centrada sin menú. */
(function (A) {
  'use strict';
  const h = A.h, ui = A.ui;
  const G = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.27c0-.82-.07-1.6-.21-2.36H12v4.47h6.45a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.27-2.09 3.57-5.17 3.57-8.73z"/><path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4-3.1z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l4 3.1C6.22 6.86 8.87 4.75 12 4.75z"/></svg>';

  A.pages.login = {
    title: 'Entrar',
    mount(root) {
      const g = h('span', { class: 'g' }); g.innerHTML = G;
      const label = h('span', null, 'Continuar con Google');
      const btn = h('button', { type: 'button', class: 'btn big google' }, g, label);
      btn.addEventListener('click', async () => {
        btn.disabled = true; label.textContent = 'Abriendo Google…';
        try { await A.store.signIn(); }
        catch (err) {
          ui.toast(err && err.code === 'auth/popup-closed-by-user' ? 'Cerraste la ventana. Toca el botón para intentar de nuevo.'
            : err && err.code === 'auth/unauthorized-domain' ? 'Este dominio aún no está autorizado en Firebase. Agrégalo en Authentication > Dominios autorizados.'
                 : 'No pudimos iniciar sesión (' + ((err && err.code) || 'error') + '). Revisa tu conexión y vuelve a intentar.', { error: true });
        }
        btn.disabled = false; label.textContent = 'Continuar con Google';
      });
      const mini = (cls, emo, name, pct) => h('div', { class: 'mini ' + cls }, h('div', { class: 'mt' }, h('span', null, emo), h('b', null, name)), h('div', { class: 'mb' }, h('i', { style: 'width:' + pct + '%' })));
      const art = h('div', { class: 'art', 'aria-hidden': 'true' },
        mini('m1', '🍽️', 'Comida', 62), mini('m2', '🚌', 'Transporte', 35), mini('m3', '🏠', 'Alquiler', 100),
        h('div', { class: 'wc' }, h('span', { class: 'wl' }, 'Caja disponible'), h('b', { class: 'wv' }, 'S/ 1,250.00'), h('span', { class: 'wd' }, '•••• •••• 2027')),
        h('span', { class: 'fl f1' }, '🪙'), h('span', { class: 'fl f2' }, '💸'), h('span', { class: 'fl f3' }, '📈'));
      const feat = (e, t) => h('li', null, h('span', { 'aria-hidden': 'true' }, e), t);
      root.replaceChildren(h('div', { class: 'login' }, h('div', { class: 'login-card' },
        art,
        h('h1', null, 'Presupuesto personal'),
        h('p', { class: 'tag' }, 'Anota tus gastos en segundos y mira a dónde se va tu plata.'),
        h('ul', { class: 'feats' }, feat('✍️', 'Registra en dos toques'), feat('📊', 'Estadísticas y estimaciones'), feat('🔒', 'Tus datos son solo tuyos')),
        btn,
        h('p', { class: 'meta' }, 'Entras con tu cuenta de Google. No guardamos contraseñas.'))));
    }
  };
})(window.App);
