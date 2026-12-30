// Подсказка управления: в начале первых забегов на пару секунд — полупрозрачные стрелки
// (↑ прыжок, ↓ подкат, ← → полоса). Игра не останавливается; подсказка исчезает сама
// или при первом движении. Кнопка «как играть» в меню показывает её снова.
import { t, th, onKeys } from './i18n.js';

const KEY = 'astanaRush.hintRuns';
const SHOW_RUNS = 3;          // столько первых забегов показываем
const SHOW_TIME = 4200;       // мс

const css = `
#ctlHint { position: absolute; inset: 0; z-index: 5; pointer-events: none; opacity: 0; transition: opacity .35s; }
#ctlHint.on { opacity: 1; }
#ctlHint .a { position: absolute; display: grid; place-items: center; width: 74px; height: 74px; margin: -37px 0 0 -37px;
  border-radius: 50%; background: rgba(255,255,255,.22); border: 2px solid rgba(255,255,255,.55); color: rgba(255,255,255,.9);
  font: 900 34px/1 system-ui, sans-serif; text-shadow: 0 1px 3px rgba(0,0,0,.35); box-shadow: 0 2px 10px rgba(0,0,0,.12); }
#ctlHint .a small { position: absolute; top: 80px; white-space: nowrap; font-size: 14px; font-weight: 800; color: rgba(255,255,255,.92); }
#ctlHint .up { left: 50%; top: 32%; animation: hUp 1.1s ease-in-out infinite; }
#ctlHint .down { left: 50%; top: 84%; animation: hDown 1.1s ease-in-out infinite; }
#ctlHint .left { left: 15%; top: 48%; animation: hLeft 1.1s ease-in-out infinite; }
#ctlHint .right { left: 85%; top: 48%; animation: hRight 1.1s ease-in-out infinite; }
#holdHint { position: absolute; left: 50%; top: 29%; z-index: 5; width: min(86%, 330px); transform: translate(-50%,-50%); display: grid; justify-items: center; gap: 8px; pointer-events: none; opacity: 0; transition: opacity .3s; }
#holdHint.on { opacity: 1; }
#holdHint i { position: relative; width: 64px; height: 64px; display: grid; place-items: center; border-radius: 50%; background: rgba(255,255,255,.22); border: 2px solid rgba(255,255,255,.7); font: normal 30px/1 system-ui, sans-serif; }
#holdHint i::after { content: ''; position: absolute; inset: -2px; border-radius: 50%; border: 3px solid #ffd23f; animation: hHold 1.5s ease-out infinite; }
#holdHint.ok i { background: #20a77a; border-color: #fff; color: #fff; } #holdHint.ok i::after { display: none; }
#holdHint p { margin: 0; padding: 9px 16px; border-radius: 14px; background: rgba(10,34,60,.86); color: #fff; font: 800 17px/1.25 system-ui, sans-serif; text-align: center; }
#holdHint .l1, #holdHint .l2 { display: block; } #holdHint .l2 { font-size: 13px; font-weight: 600; opacity: .85; }
@keyframes hHold { from { transform: scale(1); opacity: 1; } to { transform: scale(1.7); opacity: 0; } }
@keyframes hUp { 50% { transform: translateY(-10px); } }
@keyframes hDown { 50% { transform: translateY(10px); } }
@keyframes hLeft { 50% { transform: translateX(-10px); } }
@keyframes hRight { 50% { transform: translateX(10px); } }
@media (prefers-reduced-motion: reduce) { #ctlHint .a, #holdHint i::after { animation: none; } }
`;

export function createTutorial(root) {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const box = document.createElement('div'); box.id = 'ctlHint';
  box.innerHTML = `<div class="a up">↑<small>${t('прыжок')}</small></div><div class="a down">↓<small>${t('подкат')}</small></div>`
    + `<div class="a left">←<small>${t('полоса')}</small></div><div class="a right">→<small>${t('полоса')}</small></div>`;
  root.appendChild(box);
  // второй шаг: ускорение. Висит, пока игрок сам не попробует; не вышло — напомнит в следующих забегах.
  const hold = document.createElement('div'); hold.id = 'holdHint';
  root.appendChild(hold);
  const holdText = (icon, text) => { hold.innerHTML = `<i>${icon}</i><p>${th(text)}</p>`; };
  const SKEY = 'astanaRush.sprintHint';            // число показов; 9 — уже умеет
  let shown = 9; try { shown = +localStorage.getItem(SKEY) || 0; } catch { /* */ }
  const keep = (n) => { shown = n; try { localStorage.setItem(SKEY, String(n)); } catch { /* */ } };
  let step = 'wait', stepT = 0, held = 0;
  const holdOff = () => { hold.classList.remove('on'); step = 'end'; };
  let timer = 0;
  const runs = () => { try { return +localStorage.getItem(KEY) || 0; } catch { return SHOW_RUNS; } };
  const hide = () => { clearTimeout(timer); box.classList.remove('on'); };
  // первое движение игрока — подсказка больше не нужна
  for (const ev of ['keydown', 'touchstart']) addEventListener(ev, () => { if (box.classList.contains('on')) setTimeout(hide, 250); }, { passive: true });
  return {
    active: false,                       // игра не ждёт подсказку
    start() {
      hold.classList.remove('on', 'ok'); step = shown < SHOW_RUNS ? 'wait' : 'end'; stepT = held = 0;
      const n = runs();
      if (n < SHOW_RUNS) {
        try { localStorage.setItem(KEY, String(n + 1)); } catch { /* */ }
        box.classList.add('on');
        clearTimeout(timer); timer = setTimeout(hide, SHOW_TIME);
      }
      return false;                      // дорога обычная, сразу с машинами
    },
    stop() { hide(); holdOff(); },
    // каждый кадр забега; true — игрок только что освоил ускорение
    sprint(dt, d, sprinting, can) {
      if (step === 'end') return false;
      if (step === 'wait') {
        if (d < 70 || !can) return false;
        hide(); keep(shown + 1); holdText(onKeys ? '⇧' : '👆', 'Держи палец на экране — ускорение');
        hold.classList.add('on'); step = 'show';
      }
      stepT += dt;
      if (step === 'done') { if (stepT > 1.3) holdOff(); return false; }
      if (!can || stepT > 9) { holdOff(); return false; }
      held = sprinting ? held + dt : 0;
      if (held < .7) return false;
      keep(9); holdText('✓', 'Отлично! Так можно всегда'); hold.classList.add('ok'); step = 'done'; stepT = 0;
      return true;
    },
    update() { return false; },
    reset() { try { localStorage.setItem(KEY, String(SHOW_RUNS - 1)); keep(0); } catch { /* */ } },   // «как играть» — показать снова
  };
}
