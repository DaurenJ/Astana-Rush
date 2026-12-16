// Окно «Настройки»: язык, звук, качество графики.
import { t, lang, LANGS, setLang } from './i18n.js';
import { LEVELS } from './perf.js';

const css = `
#settings { position: absolute; inset: 0; z-index: 9; display: grid; place-items: center; background: rgba(8, 24, 44, .62); }
#settings[hidden] { display: none; }
#settings .row { padding: 10px 2px; border-top: 1px solid #e6ecf2; }
#settings .row > b { display: block; margin-bottom: 8px; font-size: 15px; }
#settings .seg { display: flex; flex-wrap: wrap; gap: 6px; }
#settings .seg button { flex: 1 1 auto; min-height: 42px; padding: 0 10px; border: 0; border-radius: 12px; background: #eef2f6; color: #0d3a63; font: inherit; font-weight: 800; font-size: 14px; cursor: pointer; }
#settings .seg button.on { background: #19a6dc; color: #fff; }
#settings small { display: block; margin-top: 6px; font-size: 12px; color: #6b7a8c; }
.gearBtn { position: absolute; top: 14px; left: 14px; z-index: 3; min-width: 44px; min-height: 40px; padding: 0 12px; border: 0; border-radius: 12px;
  background: rgba(13,58,99,.55); color: #fff; font: inherit; font-weight: 800; font-size: 14px; cursor: pointer; pointer-events: auto; }
`;

// во весь экран: Android и компьютер умеют, iPhone — нет (только через установку на главный экран)
const de = document.documentElement;
const fsOk = !!(de.requestFullscreen || de.webkitRequestFullscreen) && !/iPhone|iPod/.test(navigator.userAgent);
const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
async function setFs(on) {
  try {
    if (on && !isFs()) {
      await (de.requestFullscreen ? de.requestFullscreen({ navigationUI: 'hide' }) : de.webkitRequestFullscreen());
      try { await screen.orientation?.lock?.('portrait'); } catch { /* */ }
    } else if (!on && isFs()) await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen());
  } catch { /* */ }
}

export function createSettings(root, { audio, perf, onSound }) {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const box = document.createElement('div'); box.id = 'settings'; box.hidden = true;
  box.innerHTML = `<div class="panel"><h2>${t('⚙ Настройки')}</h2>
    <div class="row"><b>${t('Язык')}</b><div class="seg" data-k="lang">${LANGS.map(([id, n]) => `<button type="button" data-v="${id}">${n}</button>`).join('')}</div></div>
    <div class="row"><b>${t('Во весь экран')}</b>${fsOk
      ? `<div class="seg" data-k="fs"><button type="button" data-v="1">${t('вкл')}</button><button type="button" data-v="0">${t('выкл')}</button></div>`
      : `<small style="margin-top:0">${t('На iPhone: «Поделиться» → «На экран „Домой“» — игра откроется во весь экран.')}</small>`}</div>
    <div class="row"><b>${t('Звук')}</b><div class="seg" data-k="sound"><button type="button" data-v="1">${t('вкл')}</button><button type="button" data-v="0">${t('выкл')}</button></div></div>
    <div class="row"><b>${t('Качество графики')}</b><div class="seg" data-k="q"><button type="button" data-v="auto">${t('авто')}</button>${LEVELS.map((l, i) => `<button type="button" data-v="${i}">${t(l.name)}</button>`).join('')}</div>
      <small>${t('Авто снижает качество, если игра тормозит.')}</small></div>
    <button class="close" type="button">${t('ГОТОВО')}</button></div>`;
  root.appendChild(box);
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (!box.hidden) render(); });
  function render() {
    const cur = { lang, sound: audio.enabled ? '1' : '0', q: perf.manual ? String(perf.level) : 'auto', fs: isFs() ? '1' : '0' };
    for (const seg of box.querySelectorAll('.seg')) for (const b of seg.children) b.classList.toggle('on', b.dataset.v === cur[seg.dataset.k]);
  }
  box.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('.seg button'); if (!b) return;
    const k = b.parentElement.dataset.k, v = b.dataset.v;
    if (k === 'lang' && v !== lang) { setLang(v); return; }
    if (k === 'sound' && (v === '1') !== audio.enabled) onSound();
    if (k === 'q') perf.setQuality(v === 'auto' ? null : +v);
    if (k === 'fs') { setFs(v === '1').then(render); return; }
    render();
  });
  box.querySelector('.close').onclick = (e) => { e.stopPropagation(); box.hidden = true; };
  return {
    open() { render(); box.hidden = false; },
    get open_() { return !box.hidden; },
  };
}
