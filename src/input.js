// Управление: свайпы одним пальцем и клавиатура.
// Возвращает очередь действий: 'left' | 'right' | 'jump' | 'slide'.
import { CFG } from './config.js';

export function createInput(el) {
  const queue = [];
  const push = (a) => { if (queue.length < 3) queue.push(a); };

  // ---------- клавиатура ----------
  const KEYS = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
    ArrowDown: 'slide', KeyS: 'slide',
  };
  addEventListener('keydown', (e) => {
    const a = KEYS[e.code];
    if (!a) return;
    e.preventDefault();
    if (!e.repeat) push(a);
  });

  // ---------- свайпы ----------
  // Действие срабатывает сразу, как только палец прошёл swipeMin пикселей,
  // не дожидаясь отпускания — так управление ощущается без задержки.
  let sx = 0, sy = 0, id = null, fired = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;   // кнопки работают как обычно
    id = e.pointerId; sx = e.clientX; sy = e.clientY; fired = false;
    e.preventDefault();
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id || fired) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.hypot(dx, dy) < CFG.swipeMin) return;
    fired = true;
    if (Math.abs(dx) > Math.abs(dy)) push(dx < 0 ? 'left' : 'right');
    else push(dy < 0 ? 'jump' : 'slide');
  });
  const end = (e) => { if (e.pointerId === id) id = null; };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);

  return { next: () => queue.shift(), clear: () => { queue.length = 0; } };
}
