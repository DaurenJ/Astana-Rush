// Очередь коротких сообщений под верхней панелью: по одному, без наложений.
//  • обычные (погода, награды, чаевые) ждут своей очереди;
//  • срочные (опасность, штраф, подобранный бонус) показываются сразу;
//  • одинаковый key обновляет строку на месте (буквы слова);
//  • устаревшее не показываем: через 3 с сообщение уже ни к чему.
const MAX = 2, STALE = 3;
// Длинное объяснение игрок видит дважды, дальше — только суть: «🚂 Поезд! ↓ ↑», «−8 с».
const SEEN = 'astanaRush.seen';
let seen = {};
try { seen = JSON.parse(localStorage.getItem(SEEN)) || {}; } catch { /* приватный режим */ }
function known(text) {
  const k = text.replace(/[\d\s\u00a0\u202f]+/g, '').slice(0, 40), n = seen[k] || 0;
  if (n < 2) { seen[k] = n + 1; try { localStorage.setItem(SEEN, JSON.stringify(seen)); } catch { /* */ } }
  return n >= 2;
}
export function brief(text) {
  const m = /!\s|\s·\s/.exec(text); if (!m) return text;
  const head = text.slice(0, m.index) + (m[0][0] === '!' ? '!' : ''), rest = text.slice(m.index + m[0].length);
  const arrows = (rest.match(/[←→↑↓↖↗]/g) || []).filter((a) => !head.includes(a));      // куда бежать — оставляем
  const sums = rest.match(/[+−×]\s?\d[\d\s\u00a0\u202f]*(?:₸|с|s|%)?/g) || [];
  return [head, ...arrows, ...sums.map((v) => v.trim())].join(' ');
}
export function createNotices(node, replay) {
  let queue = [], cur = null, left = 0, age = 0;
  function show(m) {
    cur = m; age = 0;
    left = Math.min(2.6, Math.max(1.5, 1.1 + m.text.length * .024));
    if (queue.length) left = Math.max(1.3, left * .8);
    node.textContent = m.text;
    node.classList.toggle('bad', m.bad);
    node.style.animationDuration = left.toFixed(2) + 's';
    replay(node, 'pop');
  }
  function hide() { cur = null; node.classList.remove('pop'); }
  return {
    push(text, { bad = false, now = false, key = '', once = false } = {}) {
      if (known(text)) { if (once) return; text = brief(text); }
      const m = { text, bad, now: now || bad, key, wait: 0 };
      if (cur && cur.text === text) { if (m.now) show(m); return; }
      if (key) {
        queue = queue.filter((q) => q.key !== key);
        if (cur?.key === key) { show(m); return; }
      }
      if (queue.some((q) => q.text === text)) return;
      if (m.now) {
        // прерванное обычное сообщение, которое не успели прочитать, вернётся в очередь
        if (cur && !cur.now && age < .8) queue.unshift(cur);
        show(m); return;
      }
      if (!cur && !queue.length) { show(m); return; }
      queue.push(m);
      if (queue.length > MAX) queue.shift();
    },
    // hold — место занято (СМС штормового предупреждения): обычные ждут
    tick(dt, hold = false) {
      for (const q of queue) q.wait += dt;
      queue = queue.filter((q) => q.wait < STALE);
      if (cur) { age += dt; left -= dt; if (left <= 0) hide(); }
      if (!cur && !hold && queue.length) show(queue.shift());
    },
    clear() { queue = []; hide(); },
    get size() { return queue.length; },
    get current() { return cur?.text || ''; },
  };
}
