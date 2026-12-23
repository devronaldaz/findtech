/* Acceso con Google (solo en el modo Firebase). Patrón: Form (auth), tarjeta centrada sin menú. */
(function (A) {
  'use strict';
  const h = A.h, ui = A.ui;
  A.pages.login = {
    title: 'Entrar',
    mount(root) {
      const btn = ui.btn('Continuar con Google', { type: 'button' });
      btn.classList.add('big');
      btn.classList.add('big');
      btn.addEventListener('click', async () => {
        try { await ui.busy(btn, 'Abriendo Google…', () => A.store.signIn()); }
        catch (err) { ui.toast(err && err.code === 'auth/popup-closed-by-user' ? 'Cerraste la ventana. Toca el botón para intentar de nuevo.' : 'No pudimos iniciar sesión. Revisa tu conexión y vuelve a intentar.', { error: true }); }
      });
      root.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'col' },
        h('div', { class: 'page-head' }, h('div', { class: 'txt' }, h('h1', null, 'Presupuesto personal'), h('p', { class: 'desc' }, 'Entra para ver y guardar tus movimientos. Tus datos son privados.'))),
        h('div', { class: 'frame panel' }, h('p', { class: 'secondary muted' }, 'Usa tu cuenta de Google. No guardamos contraseñas.'), h('div', { class: 'actions' }, btn)))));
    }
  };
})(window.App);
