// Окно «Настройки»: язык, звук, качество графики.
import { t, th, lang, LANGS, setLang } from './i18n.js';
import { swipeSense, setSwipeSense } from './input.js';
import { saves } from './save.js';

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
#game :is(#settings,.setRows) .seg button {
  min-width:0;min-height:42px;padding:4px 1px;border:none;border-radius:11px;
  font-size:clamp(11px,3.15cqw,14px);font-weight:700;letter-spacing:-.01em;
  color:#38526a;background:none;cursor:pointer;
}
#game :is(#settings,.setRows) .seg button.on {background:#0b526f;color:white}
#game :is(#settings,.setRows) .row > small {font-size:var(--caption);line-height:1.4;color:#42596f}
#game :is(#settings,.setRows) .seg[data-k=swipe] {grid-template-columns:repeat(3,minmax(0,1fr))}
#game #settings h2 {margin:0 0 14px}
#game #pauseSet {margin:12px 0 4px}
.gearBtn { position: absolute; top: 14px; left: 14px; z-index: 3; min-width: 44px; min-height: 40px; padding: 0 12px; border: 0; border-radius: 12px;
  background: rgba(13,58,99,.55); color: #fff; font: inherit; font-weight: 800; font-size: 14px; cursor: pointer; pointer-events: auto; }

#game #settings .saveRow > small {grid-column:1/3}
#saveBox {position:absolute;inset:0;z-index:12;display:grid;place-items:center;background:rgba(8,24,44,.72)}
#saveBox[hidden] {display:none}
#game #saveBox p {margin:8px 0;font-size:var(--body);line-height:1.35;text-align:center;color:#143450}
#game #saveBox .l2 {display:block;font-size:var(--caption);opacity:.78}
#game #saveBox textarea {box-sizing:border-box;width:100%;padding:10px;border:1px solid #b9cbdb;border-radius:12px;font:16px/1.3 system-ui;color:#143450;background:#f4f8fb;resize:none;word-break:break-all;-webkit-user-select:text;user-select:text}
#game #saveBox button {display:block;width:100%;min-height:46px;margin-top:9px;border:0;border-radius:14px;background:#e3edf4;color:#0d3a63;font:800 15px/1.15 inherit;font-family:inherit;cursor:pointer}
#game #saveBox button.main {background:#f6c21c}

.setRows { text-align: left; margin: 4px 0 6px; }
.setRows .row:first-child { border-top: 0; }
`;

// во весь экран: Android и компьютер умеют, iPhone — нет (только через установку на главный экран)
const de = document.documentElement;
const tg = globalThis.__astanaTelegram;
const fsOk = tg?.active ? tg.fullscreenAvailable : !!(de.requestFullscreen || de.webkitRequestFullscreen) && !/iPhone|iPod/.test(navigator.userAgent);
const isFs = () => tg?.active ? tg.fullscreen : !!(document.fullscreenElement || document.webkitFullscreenElement);
async function setFs(on) {
  if (tg?.active) { tg.setFullscreen(on); return; }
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
  return row('lang','Язык',languages) + row('sound','Звук',onOff) + row('scarf','Мамин шарф',onOff) + row('brand','Своя сумка',onOff) +
    row('swipe','Свайп',[['low','слабо'],['mid','норма'],['high','резко']].map(([id,n]) => `<button type="button" data-v="${id}">${t('Свайп: '+n)}</button>`).join('')) +
    (fsOk ? row('fs','Во весь экран',onOff) : tg?.active ? '' : `<div class="row"><b>${th('Во весь экран')}</b><small>${t('На iPhone: «Поделиться» → «На экран „Домой“» — игра откроется во весь экран.')}</small></div>`);
}

export function createSettings(root, { audio, perf, onSound, scarf, brand }) {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const box = document.createElement('div'); box.id = 'settings'; box.hidden = true;
  box.innerHTML = `<div class="panel"><h2>${th('Настройки')}</h2>
    ${rowsHTML()}
    <div class="row saveRow"><b>${th('Мой прогресс')}</b><div class="seg"><button type="button" data-save="out">${th('Сохранить')}</button><button type="button" data-save="in">${th('Восстановить')}</button></div><small class="saveNote" role="status"></small></div>
    <button class="close" type="button" aria-label="${t('ГОТОВО')}">${th('ГОТОВО')}</button></div>`;
  root.appendChild(box);
  // ---------- перенос прогресса ----------
  const note = box.querySelector('.saveNote'), cash = (n) => n.toLocaleString('ru-RU') + ' ₸';
  const card = document.createElement('div'); card.id = 'saveBox'; card.hidden = true; root.appendChild(card);
  const shut = () => { card.hidden = true; card.replaceChildren(); };
  const btn = (text, fn, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = th(text); b.onclick = (e) => { e.stopPropagation(); fn(); }; return b; };
  function panel(title, ...nodes) {
    const p = document.createElement('div'); p.className = 'panel'; const h = document.createElement('h2'); h.innerHTML = th(title);
    p.append(h, ...nodes); card.replaceChildren(p); card.hidden = false;
  }
  const line = (html) => { const p = document.createElement('p'); p.innerHTML = html; return p; };
  const facts = (i) => `💰 ${cash(i.wallet)} · 🏆 ${i.best.toLocaleString('ru-RU')} ${t('м')} · 🏃 ${i.runs}`;
  function out() {
    const link = saves.link(), field = document.createElement('textarea'); field.readOnly = true; field.value = link; field.rows = 3; field.onfocus = () => field.select();
    const said = line(''); said.setAttribute('role', 'status');
    const copy = async () => {
      try { await navigator.clipboard.writeText(link); said.textContent = t('Скопировано. Отправь себе в WhatsApp или заметки'); }
      catch { field.focus(); field.select(); said.textContent = t('Выдели текст и скопируй'); }
    };
    const send = async () => { try { await navigator.share({ text: link }); } catch (e) { if (e?.name !== 'AbortError') copy(); } };
    panel('Мой прогресс', line(facts(saves.here)), line(th('Открой эту ссылку на новом телефоне. Другим её не показывай')), field,
      btn('Скопировать ссылку', copy, 'main'), ...(navigator.share && !tg?.active ? [btn('Отправить себе', send)] : []), said, btn('ГОТОВО', shut));
  }
  function confirm(text) {
    const d = saves.open(text);
    if (!d) return false;
    panel('Восстановить?', line('<b>' + th('Из ссылки') + '</b><br>' + facts(d.info)), line('<b>' + th('Сейчас на этом телефоне') + '</b><br>' + facts(saves.here)),
      line(th('Деньги, улучшения и одежда на этом телефоне заменятся')),
      btn('Восстановить', () => { if (d.restore()) location.reload(); else panel('Не получилось сохранить', btn('ГОТОВО', shut)); }, 'main'), btn('Отмена', shut));
    return true;
  }
  function ask() {
    const field = document.createElement('textarea'); field.rows = 4; field.placeholder = 'https://…#save=…';
    const said = line(''); said.setAttribute('role', 'status');
    panel('Восстановить прогресс', line(th('Вставь ссылку, которую сохранил на старом телефоне')), field,
      btn('Дальше', () => { if (!confirm(field.value)) said.textContent = t('Ссылка неполная или повреждена. Скопируй её целиком'); }, 'main'), said, btn('Отмена', shut));
  }
  for (const ev of ['pointerdown', 'touchstart', 'touchmove', 'touchend', 'keydown', 'click']) card.addEventListener(ev, (e) => e.stopPropagation());
  // почта и версия игры живут здесь, а не на главном экране
  const contact = document.querySelector('.menuContact'); if (contact) box.querySelector('.panel').append(contact);
  const blocks = [box];
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, render);
  if (tg?.active) window.addEventListener('astana:tg-fullscreen', render);
  function render() {
    const cur = { lang, sound: audio.enabled ? '1' : '0', fs: isFs() ? '1' : '0', swipe: swipeSense(), scarf: scarf?.on ? '1' : '0', brand: brand?.on ? '1' : '0' };
    note.innerHTML = th(saves.cloud ? 'Telegram сохраняет прогресс сам' : 'Сменил телефон или почистил браузер — вернёшь всё по ссылке');
    for (const el of blocks) for (const [k, it] of [['scarf', scarf], ['brand', brand]]) { const s = el.querySelector(`.seg[data-k=${k}]`); if (s) s.parentElement.style.display = it?.has ? '' : 'none'; }   // пока не подарен — строки нет
    for (const el of blocks) for (const seg of el.querySelectorAll('.seg[data-k]')) for (const b of seg.children) {
      const active = b.dataset.v === cur[seg.dataset.k];
      b.classList.toggle('on', active);
      b.setAttribute('aria-pressed', String(active));
      if (seg.dataset.k !== 'lang' && seg.dataset.k !== 'swipe') b.setAttribute('aria-label', t(b.dataset.v === '1' ? 'Включить' : 'Выключить'));
    }
  }
  function onClick(e) {
    e.stopPropagation();
    const b = e.target.closest('.seg button'); if (!b) return;
    if (b.dataset.save) { b.dataset.save === 'out' ? out() : ask(); return; }
    const k = b.parentElement.dataset.k, v = b.dataset.v;
    if (k === 'lang' && v !== lang) { setLang(v); return; }
    if (k === 'sound' && (v === '1') !== audio.enabled) onSound();
    if (k === 'swipe') setSwipeSense(v);
    if (k === 'scarf') scarf?.set(v === '1');
    if (k === 'brand') brand?.set(v === '1');
    if (k === 'fs') { setFs(v === '1').then(render); return; }
    render();
  }
  box.addEventListener('click', onClick);
  box.querySelector('.close').onclick = (e) => { e.stopPropagation(); box.hidden = true; };
  return {
    open() { render(); box.hidden = false; },
    get open_() { return !box.hidden || !card.hidden; },
    // игру открыли по ссылке с прогрессом
    restoreFrom(text) { if (!confirm(text)) panel('Ссылка неполная или повреждена. Скопируй её целиком', btn('ГОТОВО', shut)); },
    // те же настройки прямо в другом окне (пауза)
    mount(el) { el.classList.add('setRows'); el.innerHTML = rowsHTML(); el.addEventListener('click', onClick); blocks.push(el); render(); },
    render,
  };
}
