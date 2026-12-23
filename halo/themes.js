/* Sets the saved theme before the page appears, then wires the theme picker. Load it in the head, without defer. */
(() => {
  const themes = ['standard', 'red-green', 'blue-yellow', 'high-contrast'];
  const root = document.documentElement;
  const valid = theme => themes.includes(theme);

  const readCookie = () => {
    try {
      const match = document.cookie.match(/(?:^|;\s*)rh-theme=([^;]+)/);
      return match ? decodeURIComponent(match[1]) : null;
    } catch { return null; }
  };

  const apply = theme => {
    const next = valid(theme) ? theme : 'standard';
    root.dataset.theme = next;
    return next;
  };

  const save = theme => {
    const host = location.hostname.toLowerCase();
    const parts = [`rh-theme=${encodeURIComponent(theme)}`, 'Max-Age=31536000', 'Path=/', 'SameSite=Lax'];
    if (host === 'refugelarp.org' || host.endsWith('.refugelarp.org')) parts.push('Domain=refugelarp.org');
    if (location.protocol === 'https:') parts.push('Secure');
    document.cookie = parts.join('; ');
  };

  const syncPicker = theme => {
    const picker = document.querySelector('.rh-themes');
    if (!picker) return;
    const current = picker.querySelector(`[value="${theme}"]`);
    if (current) current.checked = true;
  };

  apply(readCookie());

  window.addEventListener('pageshow', () => {
    syncPicker(apply(readCookie()));
  });

  document.addEventListener('DOMContentLoaded', () => {
    const picker = document.querySelector('.rh-themes');
    if (!picker) return;
    syncPicker(root.dataset.theme || 'standard');

    picker.addEventListener('change', event => {
      if (!valid(event.target.value)) return;
      apply(event.target.value);
      try { save(event.target.value); } catch { /* The choice lasts until the page closes. */ }
    });

    const menu = picker.closest('.rh-theme-menu');
    if (!menu) return;
    const summary = menu.querySelector('summary');
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !menu.open) return;
      menu.open = false;
      summary.focus();
      event.preventDefault();
    });
    menu.addEventListener('focusout', event => {
      if (!menu.open) return;
      const next = event.relatedTarget;
      if (next && !menu.contains(next)) menu.open = false;
    });
    menu.addEventListener('toggle', () => {
      if (!menu.open) return;
      const checked = picker.querySelector('input:checked') || picker.querySelector('input');
      if (checked) checked.focus();
    });
    document.addEventListener('click', event => {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    });
  });
})();
