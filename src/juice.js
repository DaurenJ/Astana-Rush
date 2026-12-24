// Приятные мелочи поверх игры: монеты летят в счётчик, цифры набегают, конфетти за рекорд.
// Только transform и opacity, элементы переиспользуются — на кадр игры это почти не влияет.
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

export function createCoinFly(root, box) {
  const target = box.querySelector('.coin') || box;
  const pool = Array.from({ length: 8 }, () => {
    const el = document.createElement('i'); el.className = 'flyCoin'; el.setAttribute('aria-hidden', 'true'); el.textContent = '₸';
    root.appendChild(el); return { el, busy: false };
  });
  let last = 0, aim = null, aimAt = -1e9;
  const pop = () => target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.38)' }, { transform: 'scale(1)' }], { duration: 170, easing: 'ease-out' });
  // x, y — точка на экране игры в CSS-пикселях
  return (x, y) => {
    const now = performance.now();
    if (calm.matches || !pool[0].el.animate || now - last < 85) return;
    const c = pool.find((q) => !q.busy); if (!c) return;
    last = now;
    if (now - aimAt > 2000) {            // место счётчика меняется редко: не мерим его на каждой монете
      const a = target.getBoundingClientRect(), b = root.getBoundingClientRect();
      aim = [a.left - b.left + a.width / 2, a.top - b.top + a.height / 2]; aimAt = now;
    }
    const [tx, ty] = aim, side = Math.random() < .5 ? -1 : 1, mx = x + (tx - x) * .28 + side * 34, my = y + (ty - y) * .3;
    const at = (px, py, s) => `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0) scale(${s})`;
    c.busy = true;
    const run = c.el.animate([
      { transform: at(x, y, .75), opacity: 0, easing: 'ease-out' },
      { transform: at(mx, my, 1.2), opacity: 1, offset: .34, easing: 'ease-in' },
      { transform: at(tx, ty, .62), opacity: .9 },
    ], { duration: 430 });
    run.onfinish = () => { c.busy = false; pop(); };
    run.oncancel = () => { c.busy = false; };
  };
}

// Число набегает от нуля. Возвращает функцию остановки.
export function countUp(el, to, format, ms = 850) {
  if (calm.matches || to <= 0) { el.textContent = format(to); return () => {}; }
  const start = performance.now(); let stop = false;
  const tick = (now) => {
    if (stop) return;
    const u = Math.min(1, Math.max(0, (now - start) / ms));
    el.textContent = format(Math.round(to * (1 - (1 - u) ** 3)));
    if (u < 1) requestAnimationFrame(tick);
  };
  el.textContent = format(0); requestAnimationFrame(tick);
  setTimeout(() => { if (!stop) { stop = true; el.textContent = format(to); } }, ms + 350);   // кадры могли остановиться — итог всё равно верный
  return () => { stop = true; el.textContent = format(to); };
}

const COLORS = ['#22e6dc', '#ffc931', '#ffffff', '#ff5d73', '#4aa8ff'];
export function confetti(root) {
  if (calm.matches) return;
  const cv = document.createElement('canvas'), W = cv.width = root.clientWidth, H = cv.height = root.clientHeight, c = cv.getContext('2d');
  if (!c) return;
  cv.className = 'confetti'; root.appendChild(cv);
  const bits = Array.from({ length: 90 }, (_, i) => { const s = i % 2 ? 1 : -1; return { x: s > 0 ? -6 : W + 6, y: H * (.42 + Math.random() * .16), vx: s * (90 + Math.random() * 330) * W / 390, vy: -(260 + Math.random() * 420), w: 5 + Math.random() * 6, h: 8 + Math.random() * 7, a: Math.random() * 6, va: (Math.random() - .5) * 12, f: Math.random() * 6, col: COLORS[i % COLORS.length] }; });
  let last = performance.now(), age = 0;
  const tick = (now) => {
    const dt = Math.min(.04, Math.max(0, (now - last) / 1000)); last = now; age += dt;
    if (age > 3.4 || !cv.isConnected) { cv.remove(); return; }
    c.clearRect(0, 0, W, H); c.globalAlpha = Math.min(1, (3.4 - age) / .7);
    for (const b of bits) {
      b.vx *= 1 - 1.3 * dt; b.vy = Math.min(210, b.vy + 620 * dt); b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; b.f += 9 * dt;
      c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.scale(1, Math.cos(b.f)); c.fillStyle = b.col; c.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); c.restore();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick); setTimeout(() => cv.remove(), 6000);
}
