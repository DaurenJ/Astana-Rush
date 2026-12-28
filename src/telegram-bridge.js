// Telegram integration is optional. No login, secrets, network requests or SDK on an ordinary visit.
(() => {
  const marker = 'astanaRush.telegramLaunch';
  const launch = /(?:^|[?#&])tgWebApp(?:Data|Version|Platform)=/.test(location.hash + '&' + location.search);
  let saved = false;
  try {
    if (launch) sessionStorage.setItem(marker, '1');
    saved = sessionStorage.getItem(marker) === '1';
  } catch { /* private / restricted WebView */ }
  const existing = window.Telegram?.WebApp;
  const candidate = launch || saved || !!existing?.initData;
  if (!candidate) return;

  const connect = app => {
    if (!app || (!app.initData && !launch && !saved)) return;
    const call = (name, ...args) => {
      try {
        if (typeof app[name] !== 'function') return false;
        app[name](...args);
        return true;
      } catch { return false; } // Older or restricted clients must never break game startup.
    };
    const supports = (version, name) => {
      try { return typeof app[name] === 'function' && !!app.isVersionAtLeast?.(version); }
      catch { return false; }
    };
    const listen = (event, fn) => call('onEvent', event, fn);
    const doc = document.documentElement;
    let lastLayout = '', scheduled = false, isPlaying = false, requested = false;
    let foreground = app.isActive !== false;
    const callbacks = new Set();
    const px = n => Number.isFinite(n) ? Math.max(0, n) : 0;
    function viewport() {
      const width = Math.max(1, window.innerWidth);
      const height = Math.max(1, px(app.viewportStableHeight) || window.innerHeight);
      // OS and Telegram content insets are separate; reserve room for both.
      const inset = edge => px(app.safeAreaInset?.[edge]) + px(app.contentSafeAreaInset?.[edge]);
      const left = Math.min(inset('left'), width / 4), right = Math.min(inset('right'), width / 4);
      const top = Math.min(inset('top'), height / 4), bottom = Math.min(inset('bottom'), height / 4);
      return { width: Math.max(1, Math.floor(width - left - right)), height: Math.max(1, Math.floor(height - top - bottom)), top, bottom, left, right, outer: height };
    }
    function layout(notify = true) {
      const v = viewport();
      const key = JSON.stringify(v);
      if (key === lastLayout) return;
      lastLayout = key;
      for (const edge of ['top', 'bottom', 'left', 'right']) doc.style.setProperty('--ar-tg-' + edge, v[edge] + 'px');
      doc.style.setProperty('--ar-tg-height', v.outer + 'px');
      if (notify) window.dispatchEvent(new Event('astana:tg-resize'));
    }
    function queueLayout() {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; layout(); });
    }
    function setPlaying(on) {
      on = !!on && foreground;
      if (on === isPlaying) return;
      isPlaying = on;
      const swipe = on ? 'disableVerticalSwipes' : 'enableVerticalSwipes';
      if (supports('7.7', swipe)) call(swipe);
      const confirm = on ? 'enableClosingConfirmation' : 'disableClosingConfirmation';
      if (supports('6.2', confirm)) call(confirm);
    }
    function changedActivity(on) {
      if (foreground === on) return;
      foreground = on;
      if (!on) setPlaying(false);
      for (const fn of callbacks) fn(on);
    }
    const bridge = {
      active: true,
      get foreground() { return foreground; },
      get language() { return app.initDataUnsafe?.user?.language_code || ''; }, // UX only, not authentication.
      get startParam() { return app.initDataUnsafe?.start_param || ''; },
      get fullscreenAvailable() { return supports('8.0', 'requestFullscreen'); },
      get fullscreen() { return !!app.isFullscreen; },
      setFullscreen(on) {
        if (on) requested = true;
        if (bridge.fullscreenAvailable && !!on !== bridge.fullscreen)
          return call(on ? 'requestFullscreen' : 'exitFullscreen');
        if (on && !bridge.fullscreenAvailable) call('expand');
        return false;
      },
      enterGame() {
        if (!requested) { requested = true; bridge.setFullscreen(true); }
      },
      viewport, layout, setPlaying,
      onActivity(fn) { callbacks.add(fn); return () => callbacks.delete(fn); },
      share(text, link = 'https://t.me/AstanaRushBot') {
        const url = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text);
        return call('openTelegramLink', url);
      },
    };
    window.__astanaTelegram = bridge;
    doc.classList.add('telegram-mini-app');
    layout(false);
    // Show the built-in game loader immediately and expand rather than waiting for 3D assets.
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => call('ready'), { once:true });
    else call('ready');
    call('expand');
    if (supports('6.1', 'setHeaderColor')) call('setHeaderColor', app.isVersionAtLeast('6.9') ? '#0f1a2a' : 'bg_color');
    if (supports('6.1', 'setBackgroundColor')) call('setBackgroundColor', '#0f1a2a');
    if (supports('7.10', 'setBottomBarColor')) call('setBottomBarColor', '#0f1a2a');
    listen('viewportChanged', e => { if (e?.isStateStable !== false) queueLayout(); });
    for (const name of ['safeAreaChanged', 'contentSafeAreaChanged']) listen(name, queueLayout);
    for (const name of ['fullscreenChanged', 'fullscreenFailed']) listen(name, () => {
      queueLayout();
      window.dispatchEvent(new Event('astana:tg-fullscreen'));
    });
    listen('deactivated', () => changedActivity(false));
    listen('activated', () => { changedActivity(true); queueLayout(); });
    window.addEventListener('resize', queueLayout);
  };
  window.__astanaTelegramReady = new Promise(resolve => {
    if (existing) { try { connect(existing); } catch { /* optional integration */ } resolve(); return; }
    const sdk = document.createElement('script');
    sdk.src = 'https://telegram.org/js/telegram-web-app.js';
    sdk.async = true;
    let done = false;
    function finish(ok) {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      if (ok) { try { connect(window.Telegram?.WebApp); } catch { /* optional integration */ } }
      else sdk.remove();
      resolve();
    }
    const timeout = setTimeout(() => finish(false), 2400);
    sdk.onload = () => finish(true);
    sdk.onerror = () => finish(false);
    document.head.appendChild(sdk);
  });
})();
