// Очередь коротких сообщений под верхней панелью: по одному, без наложений.
//  • обычные (погода, награды, чаевые) ждут своей очереди;
//  • срочные (опасность, штраф, подобранный бонус) показываются сразу;
//  • одинаковый key обновляет строку на месте (буквы слова);
//  • устаревшее не показываем: через 6 с сообщение уже ни к чему.
const MAX = 4, STALE = 6;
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
    push(text, { bad = false, now = false, key = '' } = {}) {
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
