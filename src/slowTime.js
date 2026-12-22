// Бауырсақ: замедление времени. Мир (бег, машины, часы забега) идёт медленнее,
// а смена полосы остаётся быстрой — на реакцию больше времени.
// Здесь только расчёт множителя и золотая дымка по краям; действие подключает main.js.
const SLOW = 0.55;
export function createSlowTime(root) {
  const el = document.createElement('div');
  el.id = 'slowTime'; el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;visibility:hidden;' +
    'background:radial-gradient(ellipse 72% 58% at 50% 56%,rgba(255,196,64,0) 52%,rgba(255,176,40,.20) 82%,rgba(210,120,16,.44) 100%)';
  const view = root.querySelector('canvas');        // под панелями интерфейса
  if (view?.after) view.after(el); else root.append(el);
  let left = 0, k = 1, shown = -1;
  function paint() {
    // последние 1,5 с дымка мигает: эффект вот-вот закончится
    const pulse = left > 0 && left < 1.5 ? .6 + .4 * Math.sin(left * 14) : 1;
    const v = Math.round((1 - k) / (1 - SLOW) * pulse * 50) / 50;
    if (v === shown) return;
    shown = v; el.style.opacity = v; el.style.visibility = v ? 'visible' : 'hidden';
  }
  return {
    start(sec) { left = Math.max(left, sec); return Math.ceil(left); },
    reset() { left = 0; k = 1; paint(); },
    // dt — настоящее время кадра; возвращает множитель времени игры. ended — эффект только что закончился
    tick(dt, running) {
      this.ended = false;
      if (running && left > 0) { left = Math.max(0, left - dt); this.ended = left === 0; }
      const to = running && left > 0 ? SLOW : 1;
      k += (to - k) * (1 - Math.exp(-dt * (to < k ? 9 : 5)));
      if (Math.abs(k - to) < .004) k = to;
      paint();
      return k;
    },
    ended: false,
    get left() { return left; },
    get k() { return k; },
  };
}
