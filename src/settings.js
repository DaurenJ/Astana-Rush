// Окно «Настройки»: язык, звук, качество графики.
import { t, th, lang, LANGS, setLang } from './i18n.js';

const css = `
#settings { position: absolute; inset: 0; z-index: 9; display: grid; place-items: center; background: rgba(8, 24, 44, .62); }
#settings[hidden] { display: none; }
#settings .row, .setRows .row { padding: 10px 2px; border-top: 1px solid #e6ecf2; display: flex; align-items: center; gap: 12px; }
#settings .row, .setRows .row > b.ico { flex: 0 0 34px; margin: 0; font-size: 24px; display: grid; place-items: center; color: #0d3a63; }
#settings .row, .setRows .row > small { flex: 1; }
#settings .seg, .setRows .seg[data-k="fs"] button, #settings .seg, .setRows .seg[data-k="sound"] button { font-size: 20px; }
#settings h2 { font-size: 30px; }
#settings .close { font-size: 24px; }
#settings .row, .setRows .row > b { display: block; margin-bottom: 8px; font-size: 15px; }
#settings .seg, .setRows .seg { flex: 1; display: flex; flex-wrap: wrap; gap: 6px; }
#settings .seg, .setRows .seg button { flex: 1 1 auto; min-height: 42px; padding: 0 10px; border: 0; border-radius: 12px; background: #eef2f6; color: #0d3a63; font: inherit; font-weight: 800; font-size: 14px; cursor: pointer; }
#settings .seg, .setRows .seg button.on { background: #19a6dc; color: #fff; }
#settings small, .setRows small { display: block; margin-top: 6px; font-size: 12px; color: #6b7a8c; }
.gearBtn { position: absolute; top: 14px; left: 14px; z-index: 3; min-width: 44px; min-height: 40px; padding: 0 12px; border: 0; border-radius: 12px;
  background: rgba(13,58,99,.55); color: #fff; font: inherit; font-weight: 800; font-size: 14px; cursor: pointer; pointer-events: auto; }

.setRows { text-align: left; margin: 4px 0 6px; }
.setRows .row:first-child { border-top: 0; }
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

// строки настроек (значки вместо надписей: 🌐 язык, ⛶ весь экран, 🔊 звук; ✓/✕ — вкл/выкл)
function rowsHTML() {
  const fsIcon = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  const onOff = '<button type="button" data-v="1">✓</button><button type="button" data-v="0">✕</button>';
  return `<div class="row"><b class="ico" title="${t('Язык')}">🌐</b><div class="seg" data-k="lang">${LANGS.map(([id, n]) => `<button type="button" data-v="${id}">${n}</button>`).join('')}</div></div>
    <div class="row"><b class="ico" title="${t('Во весь экран')}">${fsIcon}</b>${fsOk
      ? `<div class="seg" data-k="fs">${onOff}</div>`
      : `<small style="margin-top:0">${t('На iPhone: «Поделиться» → «На экран „Домой“» — игра откроется во весь экран.')}</small>`}</div>
    <div class="row"><b class="ico" title="${t('Звук')}">🔊</b><div class="seg" data-k="sound">${onOff}</div></div>`;
}

export function createSettings(root, { audio, perf, onSound }) {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const box = document.createElement('div'); box.id = 'settings'; box.hidden = true;
  box.innerHTML = `<div class="panel"><h2 aria-label="${t('⚙ Настройки')}">⚙</h2>
    ${rowsHTML()}
    <button class="close" type="button" aria-label="${t('ГОТОВО')}">${th('ГОТОВО')}</button></div>`;
  root.appendChild(box);
  const blocks = [box];
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, render);
  function render() {
    const cur = { lang, sound: audio.enabled ? '1' : '0', fs: isFs() ? '1' : '0' };
    for (const el of blocks) for (const seg of el.querySelectorAll('.seg')) for (const b of seg.children) b.classList.toggle('on', b.dataset.v === cur[seg.dataset.k]);
  }
  function onClick(e) {
    e.stopPropagation();
    const b = e.target.closest('.seg button'); if (!b) return;
    const k = b.parentElement.dataset.k, v = b.dataset.v;
    if (k === 'lang' && v !== lang) { setLang(v); return; }
    if (k === 'sound' && (v === '1') !== audio.enabled) onSound();
    if (k === 'fs') { setFs(v === '1').then(render); return; }
    render();
  }
  box.addEventListener('click', onClick);
  box.querySelector('.close').onclick = (e) => { e.stopPropagation(); box.hidden = true; };
  return {
    open() { render(); box.hidden = false; },
    get open_() { return !box.hidden; },
    // те же настройки прямо в другом окне (пауза)
    mount(el) { el.classList.add('setRows'); el.innerHTML = rowsHTML(); el.addEventListener('click', onClick); blocks.push(el); render(); },
    render,
  };
}
