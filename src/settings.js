// Окно «Настройки»: язык, звук, качество графики.
import { t, th, lang, LANGS, setLang } from './i18n.js';

const css = `
#settings { position: absolute; inset: 0; z-index: 9; display: grid; place-items: center; background: rgba(8, 24, 44, .62); }
#settings[hidden] { display: none; }
#game :is(#settings,.setRows) .row {
  display:grid;grid-template-columns:minmax(0, 1fr) minmax(0, 1.55fr);
  align-items:center;gap:9px;padding:12px 0;border-top:1px solid #dbe6ef;text-align:left;
}
#game :is(#settings,.setRows) .row > b {font-size:var(--body);line-height:1.2;overflow-wrap:anywhere}
#game :is(#settings,.setRows) .seg {
  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;
  padding:3px;border-radius:14px;background:#e6eff5;
}
#game :is(#settings,.setRows) .seg[data-k=lang] {grid-template-columns:repeat(3,minmax(0,1fr))}
#game :is(#settings,.setRows) .seg button {
  min-width:0;min-height:42px;padding:4px 1px;border:none;border-radius:11px;
  font-size:clamp(11px,3.15cqw,14px);font-weight:700;letter-spacing:-.01em;
  color:#38526a;background:none;cursor:pointer;
}
#game :is(#settings,.setRows) .seg button.on {background:#0b526f;color:white}
#game :is(#settings,.setRows) .row > small {font-size:var(--caption);line-height:1.4;color:#42596f}
#game #settings h2 {margin:0 0 14px}
#settings .credits {margin:10px 0;color:#38526a;text-align:left;font-size:12px;line-height:1.45}
#settings .credits summary {cursor:pointer;padding:6px 0;font-weight:750}
#settings .credits p {margin:6px 0;overflow-wrap:anywhere}
#game #pauseSet {margin:12px 0 4px}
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

// Одинаковые подписи и ширина переключателей на паузе и в меню.
function rowsHTML() {
  const onOff = '<button type="button" data-v="1">✓</button><button type="button" data-v="0">✕</button>';
  const row = (key,title,content) => `<div class="row"><b>${th(title)}</b><div class="seg" data-k="${key}" role="group" aria-label="${t(title)}">${content}</div></div>`;
  const languages = LANGS.map(([id,n]) => `<button type="button" data-v="${id}">${n}</button>`).join('');
  return row('lang','Язык',languages) + row('sound','Звук',onOff) +
    (fsOk ? row('fs','Во весь экран',onOff) : '');
}

export function createSettings(root, { audio, perf, onSound }) {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const box = document.createElement('div'); box.id = 'settings'; box.hidden = true;
  const creditText={
    ru:['Авторы и лицензии','Часть 3D-моделей создана с Meshy. Модели CC BY 4.0 адаптированы для игры. Звуки синтезированы в игре.'],
    kk:['Авторлар мен лицензиялар','3D-модельдердің бір бөлігі Meshy көмегімен жасалды. CC BY 4.0 модельдері ойынға бейімделді. Дыбыстар ойын ішінде синтезделеді.'],
    en:['Credits and licenses','Some 3D models were created with Meshy. CC BY 4.0 assets were adapted for the game. Sounds are synthesized in-game.']
  }[lang] || [];
  box.innerHTML = `<div class="panel"><h2>${th('Настройки')}</h2>
    ${rowsHTML()}
    <details class="credits"><summary>${creditText[0]}</summary>
      <p>${creditText[1]}</p><p>Meshy · CC BY 4.0 · creativecommons.org/licenses/by/4.0/</p>
      <p>Kenney · Quaternius (CC0) · Mixamo · Three.js (MIT)</p>
    </details>
    <button class="close" type="button" aria-label="${t('ГОТОВО')}">${th('ГОТОВО')}</button></div>`;
  root.appendChild(box);
  const blocks = [box];
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, render);
  function render() {
    const cur = { lang, sound: audio.enabled ? '1' : '0', fs: isFs() ? '1' : '0' };
    for (const el of blocks) for (const seg of el.querySelectorAll('.seg')) for (const b of seg.children) {
      const active = b.dataset.v === cur[seg.dataset.k];
      b.classList.toggle('on', active);
      b.setAttribute('aria-pressed', String(active));
      if (seg.dataset.k !== 'lang') b.setAttribute('aria-label', t(b.dataset.v === '1' ? 'Включить' : 'Выключить'));
    }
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
