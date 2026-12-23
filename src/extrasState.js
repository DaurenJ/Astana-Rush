// Общие данные кадра для украшений города (праздники, флажки, пёс, паспорт).
// Их записывают weather.js (dt) и lighting.js (st — состояние курьера), только для чтения.
export const frame = { dt: 1 / 60, speed: 0, st: null };

const params = new URLSearchParams(location.search);
export const param = (k) => params.get(k);

// Свой генератор: украшения не сдвигают Math.random игры (трафик, препятствия).
let seed = (Date.now() ^ 0x5bd1e995) >>> 0;
export const rnd = (a = 0, b = 1) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return a + (seed >>> 8) / 16777216 * (b - a);
};

// Короткое сообщение внизу кадра. Не занимает место подсказок доставки и бонусов.
// Сообщения идут по очереди; urgent — показать сразу (буран).
let node = null, timer = 0, busy = false;
const waiting = [];
export function toast(text, html = '', urgent = false) {
  if (urgent) { clearTimeout(timer); busy = false; waiting.unshift([text, html]); }
  else if (waiting.length < 3) waiting.push([text, html]);
  if (!busy) next();
}
export function clearToasts() { waiting.length = 0; clearTimeout(timer); busy = false; node?.classList.remove('on'); }
function next() {
  const m = waiting.shift();
  busy = !!m;
  if (m) show(...m);
}
function show(text, html) {
  if (!node) {
    const st = document.createElement('style');
    st.textContent = `#xToast{position:absolute;left:50%;bottom:calc(98px + env(safe-area-inset-bottom));z-index:4;display:flex;align-items:center;gap:10px;width:max-content;max-width:88%;
      box-sizing:border-box;padding:9px 16px 9px 11px;border-radius:18px;background:rgba(8,30,54,.86);color:#fff;font-weight:800;font-size:15px;line-height:1.25;
      opacity:0;transform:translate(-50%,16px);transition:opacity .25s,transform .25s;pointer-events:none}
      #xToast.on{opacity:1;transform:translate(-50%,0)} #xToast:not(:has(svg)){padding-left:16px}
      #xToast svg{flex:none;width:46px;height:46px} #game.menu #xToast{display:none}
      @media(prefers-reduced-motion:reduce){#xToast{transition:none}}`;
    document.head.append(st);
    node = document.createElement('div'); node.id = 'xToast'; node.setAttribute('role', 'status');
    document.getElementById('game').append(node);
  }
  node.innerHTML = html;
  const s = document.createElement('span'); s.textContent = text; node.append(s);
  node.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => { node.classList.remove('on'); timer = setTimeout(next, 320); }, waiting.length ? 1900 : 2600);
}
