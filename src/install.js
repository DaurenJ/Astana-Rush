// Установка на главный экран: офлайн-кеш (sw.js) и кнопка «установить» в меню.
// Android/Chrome — системное окно установки; iPhone — подсказка, как добавить через «Поделиться».
export function setupInstall() {
  if ('serviceWorker' in navigator && isSecureContext) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  const btn = document.getElementById('menuInstall');
  const ios = document.getElementById('iosInstall');
  const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
  if (globalThis.__astanaTelegram?.active) { if (btn) btn.hidden = true; return; }
  if (!btn || standalone) return;
  let prompt = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; btn.hidden = false; });
  addEventListener('appinstalled', () => { btn.hidden = true; prompt = null; });
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) btn.hidden = false;
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (prompt) { prompt.prompt(); await prompt.userChoice.catch(() => {}); prompt = null; btn.hidden = true; }
    else if (isIOS) ios.hidden = false;
  });
  ios?.querySelector('button')?.addEventListener('click', () => { ios.hidden = true; });
}
