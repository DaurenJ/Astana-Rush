// «Побей мой рекорд»: ссылка ?c=<метры>_<имя в base64url>. Друг видит в меню, кого обгонять,
// на трассе стоит флажок с именем, после забега — обогнал или сколько осталось.
import { cleanName } from './leaderboard.js';
import { t } from './i18n.js';

export const URL_GAME = 'https://daurenj.github.io/Astana-Rush/';
const KEY = 'astanaRush.challenge', LIFE = 14 * 864e5;
let S = {};
try { S = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* */ } };

const pack = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
function parse(raw) {
  const m = /^(\d{1,6})_([\w-]{0,120})$/.exec(raw || '');
  if (!m || !(+m[1] > 0)) return null;
  let name = '';
  try { name = cleanName(unpack(m[2])).name || ''; } catch { /* испорченная ссылка — без имени */ }
  return { raw, name, dist: +m[1], at: Date.now() };
}
{
  const p = new URLSearchParams(location.search), own = p.get('c');
  const raw = own || globalThis.__astanaTelegram?.startParam || '';
  const r = parse(raw);
  // по ссылке из адреса вызов принимаем всегда; параметр Telegram остаётся и после победы — его второй раз не берём
  if (r && (own || S.done !== raw)) { S.r = r; save(); }
  if (own !== null) { p.delete('c'); const q = p.toString(); try { history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch { /* */ } }
}
export const challenge = {
  get rival() { return S.r && Date.now() - S.r.at < LIFE ? { name: S.r.name || t('Друг'), dist: S.r.dist } : null; },
  // итог забега: null — вызова нет
  finish(dist) {
    const r = this.rival;
    if (!r) return null;
    if (dist <= r.dist) return { won: false, name: r.name, gap: r.dist - dist + 1 };
    S.done = S.r.raw; S.r = null; save();
    return { won: true, name: r.name, gap: dist - r.dist };
  },
  link: (name, dist) => `${URL_GAME}?c=${Math.floor(dist)}_${pack(name || '')}`,
};
