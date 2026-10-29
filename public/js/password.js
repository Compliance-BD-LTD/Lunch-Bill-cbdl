(() => {
  const eye = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const eyeOff = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m3 3 18 18M10.6 5.1 12 5c6.5 0 10 7 10 7a19 19 0 0 1-3.1 4M6.2 6.2A22 22 0 0 0 2 12s3.5 7 10 7c1.8 0 3.5-.5 5-1.3M10 10a3 3 0 0 0 4 4"/></svg>';
  function refresh(root = document) {
    root.querySelectorAll('[data-toggle-password]').forEach((button) => {
      const visible = document.getElementById(button.dataset.togglePassword)?.type === 'text';
      button.innerHTML = visible ? eyeOff : eye;
      button.setAttribute('aria-pressed', String(visible));
      button.dataset.i18nAriaLabel = visible ? 'hidePassword' : 'showPassword';
      button.setAttribute('aria-label', window.LunchBillI18n.t(button.dataset.i18nAriaLabel));
    });
  }
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-toggle-password]');
    if (!button) return;
    const input = document.getElementById(button.dataset.togglePassword);
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    refresh();
  });
  window.addEventListener('languagechange', () => refresh());
  window.refreshPasswordToggles = refresh;
  refresh();
})();
