// Count each step at most once per page. No user ID, session ID, URL or form data.
(() => {
  const { tool, lang: locale } = document.currentScript.dataset;
  const choice = document.querySelector('#calc-opt-out');
  const optOut = 'disable-calculator-counts';
  if (location.origin !== 'https://lynnlee1229.github.io' || !choice) return;
  choice.checked = true;
  if (navigator.webdriver || navigator.doNotTrack === '1' || navigator.globalPrivacyControl ||
      /bot|crawler|spider|headless/i.test(navigator.userAgent)) return;
  try {
    if (new URLSearchParams(location.search).get('qa') === '1') sessionStorage.setItem('calc-qa', '1');
    if (sessionStorage.getItem('calc-qa')) return;
    choice.checked = !!localStorage.getItem(optOut);
    choice.disabled = false;
    choice.addEventListener('change', () => {
      try {
        if (choice.checked) localStorage.setItem(optOut, '1');
        else localStorage.removeItem(optOut);
      } catch { choice.checked = true; choice.disabled = true; }
    });
  } catch { return; }

  function source() {
    if (!document.referrer) return 'other';
    try {
      const ref = new URL(document.referrer);
      if (ref.origin === location.origin) return 'internal';
      const host = ref.hostname.toLowerCase().replace(/^www\./, '');
      if (/^google\.(?:[a-z]{2,3}|(?:co|com)\.[a-z]{2})$/.test(host) ||
          ['bing.com', 'cn.bing.com', 'duckduckgo.com', 'search.yahoo.com', 'baidu.com',
           'm.baidu.com', 'search.brave.com', 'ecosia.org', 'yandex.com', 'yandex.ru'].includes(host)) return 'search';
    } catch { /* Suppressed or unusable referrer. */ }
    return 'other';
  }
  const channel = source();
  const sent = new Set();
  function count(event) {
    if (sent.has(event) || document.visibilityState !== 'visible' || choice.checked) return;
    try {
      if (localStorage.getItem(optOut)) return;
      sent.add(event);
      fetch('https://timeweave-lynn.lynnzlli1229.chatgpt.site/api/calculator-activity', {
        method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool, locale, channel, event })
      }).catch(() => {});
    } catch { /* Privacy settings and network errors must never block a calculation. */ }
  }
  const view = () => count('view');
  document.addEventListener('visibilitychange', view);
  view();
  const main = document.querySelector('main');
  main.addEventListener('input', e => {
    if (!e.isTrusted || !e.target.matches('input, select, textarea')) return;
    view();
    if (sent.has('view')) count('edit');
  }, true);
  main.addEventListener('click', e => {
    if (e.isTrusted && e.target.closest('a[data-offline]')) count('save');
    if (e.isTrusted && sent.has('edit') && e.target.closest('[data-finish]:enabled')) count('output');
  }, true);
  main.addEventListener('submit', e => {
    if (e.isTrusted && e.target.matches('form[data-support]')) count('checkout');
  }, true);
})();
