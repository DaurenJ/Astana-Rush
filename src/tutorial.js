// Обучение для первого забега: пустая дорога, игра по шагам просит сделать движение
// и ждёт, пока игрок его выполнит. Таймер на это время стоит.
import { t } from './i18n.js';
const KEY = 'astanaRush.tutorialDone';
const touch = matchMedia('(pointer: coarse)').matches;

const STEPS = [
  { icon: '⬅️', text: touch ? 'Свайпни влево' : 'Нажми ←', sub: 'смена полосы', done: (st, s0) => st.lane < s0.lane },
  { icon: '➡️', text: touch ? 'Свайпни вправо' : 'Нажми →', sub: 'обратно', done: (st, s0) => st.lane > s0.lane },
  { icon: '⬆️', text: touch ? 'Свайпни вверх' : 'Нажми ↑', sub: 'прыжок — через барьеры и на крыши машин', done: (st) => st.air },
  { icon: '⬇️', text: touch ? 'Свайпни вниз' : 'Нажми ↓', sub: 'подкат — под шлагбаумы и вывески', done: (st) => st.slideT > 0 },
  { icon: '🪙', text: 'Собирай монеты', sub: 'каждая добавляет время — не дай таймеру дойти до нуля', wait: 3.2, coins: true },
  { icon: '📦', text: 'Отдай заказ у прилавка', sub: 'прилавки — справа, на тротуаре. За заказ платят тенге', wait: 3.2 },
  { icon: '🚗', text: 'Поехали! Берегись машин', sub: '', wait: 1.6 },
];

const css = `
#tut { position: absolute; left: 50%; top: 24%; transform: translateX(-50%); z-index: 6; width: min(86%, 340px);
  padding: 16px 14px 12px; border-radius: 20px; background: rgba(255,255,255,.94); color: #10233d; text-align: center;
  box-shadow: 0 8px 24px rgba(0,0,0,.25); pointer-events: none; transition: opacity .25s; }
#tut[hidden] { display: none; }
#tut .ic { font-size: 44px; line-height: 1; animation: tutBob 1s ease-in-out infinite; }
#tut b { display: block; margin-top: 8px; font-size: 22px; font-weight: 900; }
#tut small { display: block; margin-top: 4px; font-size: 14px; color: #4a5d75; min-height: 1em; }
#tut .dots { display: flex; justify-content: center; gap: 5px; margin-top: 10px; }
#tut .dots i { width: 7px; height: 7px; border-radius: 50%; background: #d4dce5; }
#tut .dots i.on { background: #19a6dc; }
#tut.ok { background: rgba(225,248,236,.96); }
#tutSkip { position: absolute; right: 14px; bottom: 5%; z-index: 6; border: 0; border-radius: 12px; padding: 9px 14px;
  background: rgba(16,35,61,.55); color: #fff; font: inherit; font-weight: 700; font-size: 14px; cursor: pointer; }
#tutSkip[hidden] { display: none; }
@keyframes tutBob { 50% { transform: translateY(-5px) scale(1.06); } }
@media (prefers-reduced-motion: reduce) { #tut .ic { animation: none; } }
`;

export function createTutorial(root, { onFinish, onCoins } = {}) {
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const box = document.createElement('div'); box.id = 'tut'; box.hidden = true;
  box.innerHTML = '<div class="ic"></div><b></b><small></small><div class="dots"></div>';
  const skip = document.createElement('button'); skip.id = 'tutSkip'; skip.type = 'button'; skip.hidden = true; skip.textContent = t('Пропустить ›');
  root.append(box, skip);

  let active = false, i = 0, stepT = 0, okT = 0, s0 = null;
  const forced = new URLSearchParams(location.search).has('tutorial');
  const seen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

  function show() {
    const s = STEPS[i];
    box.classList.remove('ok');
    box.querySelector('.ic').textContent = s.icon;
    box.querySelector('b').textContent = t(s.text);
    box.querySelector('small').textContent = s.sub ? t(s.sub) : '';
    box.querySelector('.dots').innerHTML = STEPS.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('');
  }
  function finish() {
    active = false; box.hidden = true; skip.hidden = true;
    try { localStorage.setItem(KEY, '1'); } catch { /* */ }
    onFinish?.();
  }
  skip.addEventListener('click', (e) => { e.stopPropagation(); if (active) finish(); });

  return {
    get active() { return active; },
    // в начале забега: только если обучение ещё не проходили
    start(st) {
      if (seen() && !forced) return false;
      active = true; i = 0; stepT = 0; okT = 0; s0 = { lane: st.lane };
      box.hidden = false; skip.hidden = false; show();
      return true;
    },
    reset() { try { localStorage.removeItem(KEY); } catch { /* */ } },
    stop() { if (active) { active = false; box.hidden = true; skip.hidden = true; } },
    // вызывать каждый кадр забега; возвращает true, когда шаг выполнен (для звука)
    update(dt, st) {
      if (!active) return false;
      const s = STEPS[i];
      stepT += dt;
      if (okT > 0) {                          // короткая пауза «✓» перед следующим шагом
        okT -= dt;
        if (okT <= 0) { i++; stepT = 0; s0 = { lane: st.lane }; if (i >= STEPS.length) finish(); else { show(); if (STEPS[i].coins) onCoins?.(st); } }
        return false;
      }
      const done = s.wait ? stepT >= s.wait : stepT > 0.3 && s.done(st, s0);
      if (!done) return false;
      if (s.wait) { okT = 0.01; return false; }
      box.classList.add('ok');
      box.querySelector('b').textContent = t('Отлично! ✓');
      okT = 0.7;
      return true;
    },
  };
}
