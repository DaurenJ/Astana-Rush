// Второй шанс: один раз за забег можно продолжить за тенге.
// Здесь окно и отсчёт; списание денег и возврат на дорогу — в main.js.
import { lang } from './i18n.js';
const TIME = 6, en = lang === 'en';
const T = en ? { q: 'Second chance?', go: 'CONTINUE', no: 'Finish the run', best: (n) => `Only ${n} m to your record!`, dist: (n) => `You ran ${n} m`, money: 'You have', guard: 'Once per run' }
  : { q: 'Жалғастырасың ба?', sub: 'Продолжить забег?', go: 'ЖАЛҒАСТЫРУ', goSub: 'Продолжить', no: 'Завершить', best: (n) => `До рекорда всего ${n} м!`, dist: (n) => `Ты пробежал ${n} м`, money: 'У тебя', guard: 'Один раз за забег' };
export function createRevive(root, { onYes, onNo }) {
  const st = document.createElement('style');
  st.textContent = `#revive{position:absolute;inset:0;z-index:8;display:grid;place-items:center;padding:14px;box-sizing:border-box;background:linear-gradient(#061834b8,#06234088)}#revive[hidden]{display:none}
  #revive .box2{box-sizing:border-box;width:min(100%,350px);padding:20px 18px 12px;border-radius:24px;background:linear-gradient(#0c3758,#071e37);border:1px solid #9dd7fa52;color:#fff;text-align:center;outline:none}
  #revive h2{margin:12px 0 0;font-size:24px;line-height:1.15}#revive .s{margin:2px 0 0;font-size:15px;color:#cfe5f4}#revive .m{margin:12px 0 0;font-size:16px;font-weight:750;color:#78f6e5}
  #revive .ring{position:relative;width:76px;height:76px;margin:0 auto}#revive .ring svg{width:100%;height:100%;transform:rotate(-90deg)}#revive .ring b{position:absolute;inset:0;display:grid;place-items:center;font-size:30px;font-variant-numeric:tabular-nums}
  #game #revive .yes{display:grid;gap:2px;width:100%;margin:16px 0 0;min-height:60px;padding:8px;border:0;border-radius:17px;cursor:pointer;font-family:inherit;font-weight:900;font-size:20px;line-height:1.15;color:#0d3a63;background:linear-gradient(#ffe784,#ffc539);box-shadow:0 4px #c27617}
  #revive .yes small{font-size:15px;font-weight:750}#revive .yes:active{transform:translateY(3px);box-shadow:0 1px #c27617}
  #revive .w{margin:12px 0 0;font-size:14px;color:#cfe5f4}#game #revive .no{width:100%;margin:4px 0 0;min-height:46px;border:0;background:none;color:#cdf3ff;font-family:inherit;font-weight:700;font-size:16px;cursor:pointer}
  #revive button:focus-visible{outline:3px solid #65f3e0;outline-offset:2px}
  #game:has(#revive:not([hidden])) :is(#runNotices,#place,#cityMoment,#xToast,#streetTalk,#sms,#turnSign){visibility:hidden}`;
  document.head.append(st);
  const ui = document.createElement('div');
  ui.id = 'revive'; ui.hidden = true;
  ui.innerHTML = `<div class="box2" role="dialog" aria-modal="true" aria-labelledby="rvT" tabindex="-1">
    <div class="ring" aria-hidden="true"><svg viewBox="0 0 76 76"><circle cx="38" cy="38" r="33" fill="none" stroke="#ffffff24" stroke-width="7"/><circle id="rvC" cx="38" cy="38" r="33" fill="none" stroke="#ffc539" stroke-width="7" stroke-linecap="round" stroke-dasharray="207.4"/></svg><b id="rvN"></b></div>
    <h2 id="rvT">${T.q}</h2>${T.sub ? `<p class="s" lang="ru">${T.sub}</p>` : ''}<p class="m" id="rvM"></p>
    <button class="yes" id="rvYes" type="button"><span>${T.go} · <span id="rvP"></span></span>${T.goSub ? `<small lang="ru">${T.goSub}</small>` : ''}</button>
    <p class="w"><span id="rvW"></span> · ${T.guard}</p><button class="no" id="rvNo" type="button">${T.no}</button></div>`;
  root.append(ui);
  const $ = (id) => document.getElementById(id);
  let left = 0, armed = 0, shown = -1;
  const close = () => { ui.hidden = true; left = 0; };
  ui.addEventListener('pointerdown', (e) => e.stopPropagation());
  // первые полсекунды кнопки не нажимаются: палец ещё свайпает по дороге
  $('rvYes').addEventListener('click', (e) => { e.stopPropagation(); if (ui.hidden || armed > 0) return; close(); onYes(); });
  $('rvNo').addEventListener('click', (e) => { e.stopPropagation(); if (ui.hidden || armed > 0) return; close(); onNo(); });
  return {
    get open() { return !ui.hidden; },
    show({ price, wallet, dist, best }) {
      left = TIME; armed = .5; shown = -1;
      $('rvP').textContent = price; $('rvW').textContent = `${T.money} ${wallet}`;
      const gap = best - dist;
      $('rvM').textContent = gap > 0 && gap < Math.max(150, best * .25) ? T.best(gap + 1) : T.dist(dist);
      ui.hidden = false;
      ui.querySelector?.('.box2')?.focus?.({ preventScroll: true });
    },
    tick(dt) {
      if (ui.hidden) return;
      armed -= dt; left -= dt;
      $('rvC').style.strokeDashoffset = (207.4 * (1 - Math.max(0, left) / TIME)).toFixed(1);
      const n = Math.max(1, Math.ceil(left));
      if (n !== shown) { shown = n; $('rvN').textContent = n; }
      if (left <= 0) { close(); onNo(); }
    },
    close,
  };
}
