// Подсказка управления: в начале первых забегов на пару секунд — полупрозрачные стрелки
// (↑ прыжок, ↓ подкат, ← → полоса). Игра не останавливается; подсказка исчезает сама
// или при первом движении. Кнопка «как играть» в меню показывает её снова.
import { t } from './i18n.js';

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
@keyframes hUp { 50% { transform: translateY(-10px); } }
@keyframes hDown { 50% { transform: translateY(10px); } }
@keyframes hLeft { 50% { transform: translateX(-10px); } }
@keyframes hRight { 50% { transform: translateX(10px); } }
@media (prefers-reduced-motion: reduce) { #ctlHint .a { animation: none; } }
`;

export function createTutorial(root) {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const box = document.createElement('div'); box.id = 'ctlHint';
  box.innerHTML = `<div class="a up">↑<small>${t('прыжок')}</small></div><div class="a down">↓<small>${t('подкат')}</small></div>`
    + `<div class="a left">←<small>${t('полоса')}</small></div><div class="a right">→<small>${t('полоса')}</small></div>`;
  root.appendChild(box);
  let timer = 0;
  const runs = () => { try { return +localStorage.getItem(KEY) || 0; } catch { return SHOW_RUNS; } };
  const hide = () => { clearTimeout(timer); box.classList.remove('on'); };
  // первое движение игрока — подсказка больше не нужна
  for (const ev of ['keydown', 'touchstart']) addEventListener(ev, () => { if (box.classList.contains('on')) setTimeout(hide, 250); }, { passive: true });
  return {
    active: false,                       // игра не ждёт подсказку
    start() {
      const n = runs();
      if (n < SHOW_RUNS) {
        try { localStorage.setItem(KEY, String(n + 1)); } catch { /* */ }
        box.classList.add('on');
        clearTimeout(timer); timer = setTimeout(hide, SHOW_TIME);
      }
      return false;                      // дорога обычная, сразу с машинами
    },
    stop: hide,
    update() { return false; },
    reset() { try { localStorage.setItem(KEY, String(SHOW_RUNS - 1)); } catch { /* */ } },   // «как играть» — показать снова
  };
}
