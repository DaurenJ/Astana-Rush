// Сборка украшений города: праздники, салют, паспорт, флажки рекордов, тазы.
// Вызывается из landmarks.js (update/reset/clear), поэтому main.js менять не нужно.
import { createFestive, NAURYZ } from './festive.js';
import { createPassport } from './passport.js';
import { createRecordFlags } from './recordFlags.js';
import { createTazy } from './tazy.js';
import { frame } from './extrasState.js';

export function createCityExtras(scene) {
  const root = document.getElementById('game');
  const festive = createFestive(scene), passport = createPassport(), flags = createRecordFlags(scene), dog = createTazy(scene);
  if (NAURYZ) {
    const b = document.getElementById('nyBadge');
    if (b) { b.hidden = false; b.removeAttribute('data-t'); b.textContent = '🌷 Наурыз құтты болсын!'; }
  }
  let was = false;
  function reset() { festive.reset(); passport.reset(); flags.reset(); dog.reset(); }
  // площадка не ставится у реки и вплотную к зданию на той же стороне;
  // планируем не дальше, чем уже известен маршрут
  const plan2 = (to, plan) => festive.plan(Math.min(to, (plan.at(-1)?.s ?? 0) - 260),
    (s) => !plan.some((it) => it.river ? Math.abs(it.s - s) < 150 : it.x > 0 && Math.abs(it.s - s) < 52));
  function clear(side, kind, from, to, plan) { plan2(to + 160, plan); return festive.clear(side, kind, from, to); }
  function update(d, plan, nearRiver) {
    const running = !root.classList.contains('menu') && !!frame.st;
    if (running && !was) { flags.reset(); dog.reset(); }           // первый забег из меню идёт без reset()
    was = running;
    plan2(d + 500, plan);
    festive.update(d, plan.some((it) => it.river && Math.abs(it.s - d) < 330));
    passport.update(d, plan, running);
    flags.update(d, frame.dt, running);
    dog.update(d, running, (s) => !nearRiver(s));
  }
  return { reset, update, clear, festive, passport, flags, dog };
}
