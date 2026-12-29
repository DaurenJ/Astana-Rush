// Сохранение прогресса вне телефона. Сервера не нужно:
// • в Telegram — само, в облаке Telegram (CloudStorage): открыл бота на другом телефоне, и всё на месте;
// • в браузере — ссылкой: открыл её на новом телефоне и нажал «Восстановить».
// Этот файл не должен импортировать progress.js: облако читается раньше, чем игра разберёт хранилище.
import { URL_GAME } from './challenge.js';
const K = { p: 'astanaRush.progress', b: 'astanaRush.best', e: 'astanaRush.bestEarn', s: 'astanaRush.passport', h: 'astanaRush.story' };
const BACKUP = 'astanaRush.backup', MARK = '#save=';
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const parse = (s) => { try { const v = JSON.parse(s || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const num = (v, max = 1e9) => Number.isFinite(+v) ? Math.min(max, Math.max(0, Math.floor(+v))) : 0;
const word = (v) => typeof v === 'string' && /^[a-z0-9]{1,24}$/i.test(v);
const sum = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0; return h.toString(36); };

function snapshot() {
  const p = parse(read(K.p)); delete p.history;                          // история забегов остаётся на телефоне
  return { v: 1, p, b: num(read(K.b)), e: num(read(K.e)), s: Object.keys(parse(read(K.s))).filter(word), h: parse(read(K.h)) };
}
// Чужим данным не верим: берём только известные поля нужного вида.
function clean(d) {
  if (!d || d.v !== 1 || !d.p || typeof d.p !== 'object') return null;
  const o = d.p, p = {};
  for (const k of ['wallet', 'totalEarned', 'dailyStreak', 'kozhe']) if (k in o) p[k] = num(o[k]);
  for (const k of ['day', 'lastPlayedDay', 'dailyBonusDay']) if (typeof o[k] === 'string' && /^[\d-]{6,10}$/.test(o[k])) p[k] = o[k];
  if (o.nauryz === true) p.nauryz = true;
  p.up = {}; for (const k in o.up || {}) if (word(k)) p.up[k] = num(o.up[k], 5);
  p.outfits = [...new Set(['courier', ...(Array.isArray(o.outfits) ? o.outfits : []).filter(word)])];
  p.outfit = word(o.outfit) ? o.outfit : 'courier';
  p.career = {}; for (const k of ['runs', 'meters', 'deliveries', 'express', 'vip', 'chain']) p.career[k] = num(o.career?.[k]);
  const ids = ['deliv', 'dist', 'earn', 'coins', 'scooter', 'energy', 'cashback', 'roof', 'baursak'];
  if (p.day && Array.isArray(o.missions) && o.missions.length === 3 && o.missions.every((m) => ids.includes(m?.id)))
    p.missions = o.missions.map((m) => ({ id: m.id, goal: num(m.goal), have: num(m.have), done: m.done === true }));
  else delete p.day;
  const w = o.weekly;
  if (w && /^\d{4}-W\d\d$/.test(w.id)) { p.weekly = { id: w.id, extra: w.extra === true, paid: (Array.isArray(w.paid) ? w.paid : []).filter(word) }; for (const k of ['meters', 'express', 'vip', 'chain']) if (k in w) p.weekly[k] = num(w[k]); }
  const h = d.h && typeof d.h === 'object' ? { step: num(d.h.step, 5), have: num(d.h.have), seen: d.h.seen === true, choice: word(d.h.choice) ? d.h.choice : '', end: d.h.end === true, ch: num(d.h.ch, 2), boss: d.h.boss === true, brand: ['qyran', 'tulpar'].includes(d.h.brand) ? d.h.brand : '',
    scarf: ['plain', 'oyu'].includes(d.h.scarf) ? d.h.scarf : '', pl: (Array.isArray(d.h.pl) ? d.h.pl : []).filter((x) => typeof x === 'string' && /^[\p{L}\d ·.«»-]{2,40}$/u.test(x)).slice(0, 12) } : null;
  return { h, p, b: num(d.b, 1e6), e: num(d.e), s: (Array.isArray(d.s) ? d.s : []).filter(word).slice(0, 60) };
}
const about = (d) => ({ wallet: num(d.p.wallet), best: num(d.b), runs: num(d.p.career?.runs), earned: num(d.p.totalEarned) });
function apply(d) {
  write(BACKUP, JSON.stringify(snapshot()));
  const old = parse(read(K.s)), now = Date.now();
  for (const id of d.s) old[id] ||= now;                                 // штампы только прибавляются
  if (d.h) write(K.h, JSON.stringify(d.h));
  d.p.history = parse(read(K.p)).history || [];
  const ok = write(K.p, JSON.stringify(d.p));
  write(K.b, String(Math.max(d.b, num(read(K.b))))); write(K.e, String(Math.max(d.e, num(read(K.e))))); write(K.s, JSON.stringify(old));
  return ok;
}

// ---------- код для переноса ----------
const enc = (s) => { let r = ''; for (const c of new TextEncoder().encode(s)) r += String.fromCharCode(c); return btoa(r).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const dec = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
const pack = () => { const s = JSON.stringify(snapshot()); return sum(s) + '.' + enc(s); };
function unpack(text) {
  const m = String(text || '').match(/([0-9a-z]{1,8})\.([\w-]{40,20000})(?![\w-])/);
  if (!m) return null;
  try { const s = dec(m[2]); return sum(s) === m[1] ? clean(JSON.parse(s)) : null; } catch { return null; }
}
export const saves = {
  link: () => URL_GAME + MARK + pack(),
  open(text) { const d = unpack(String(text).split(MARK).pop().trim()); return d && { info: about(d), restore: () => apply(d) }; },
  get here() { return about(snapshot()); },
  // ссылка с прогрессом, по которой открыли игру
  incoming() {
    if (!location.hash.startsWith(MARK)) return null;
    const text = location.hash;
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* */ }
    return text;
  },
  get cloud() { return ready; },
};

// ---------- облако Telegram ----------
const CHUNK = 3800;                                                      // предел одного значения — 4096 знаков
const store = () => { const a = window.Telegram?.WebApp; try { return a?.initData && a.isVersionAtLeast?.('6.9') && a.CloudStorage || null; } catch { return null; } };
const ask = (name, ...args) => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error('timeout')), 2500);
  try { store()[name](...args, (err, v) => { clearTimeout(t); err ? no(new Error(String(err))) : ok(v); }); } catch (e) { clearTimeout(t); no(e); }
});
let ready = false, sent = '', timer = 0, busy = false;
async function load() {
  const meta = parse(await ask('getItem', 'save_meta'));
  if (!meta.n) return null;
  const keys = Array.from({ length: Math.min(9, num(meta.n)) }, (_, i) => `save_${meta.slot === 1 ? 'b' : 'a'}${i}`);
  const parts = await ask('getItems', keys), s = keys.map((k) => parts[k] || '').join('');
  return sum(s) === meta.sum ? { d: clean(parse(s)), slot: meta.slot } : { d: null, slot: meta.slot, broken: true };
}
let slot = 0;
// До запуска игры: в облаке больше забегов — берём его.
export async function pullCloud() {
  if (!store()) return;
  try {
    const got = await load();
    ready = true;
    if (!got) return;
    slot = got.slot === 1 ? 1 : 0;
    if (!got.d) return;
    const a = about(got.d), b = about(snapshot());
    if (a.runs > b.runs || a.runs === b.runs && a.earned > b.earned) apply(got.d);
  } catch { /* облако недоступно: играем с тем, что на телефоне, и ничего туда не пишем */ }
}
async function push() {
  if (!ready || busy) return;
  const s = JSON.stringify(snapshot()); if (s === sent) return;
  busy = true;
  try {
    // пишем во второй набор и лишь потом переключаемся: обрыв связи не испортит прошлое сохранение
    const next = slot ? 0 : 1, n = Math.ceil(s.length / CHUNK);
    if (n > 9) return;
    for (let i = 0; i < n; i++) await ask('setItem', `save_${next ? 'b' : 'a'}${i}`, s.slice(i * CHUNK, (i + 1) * CHUNK));
    await ask('setItem', 'save_meta', JSON.stringify({ n, slot: next, sum: sum(s) }));
    slot = next; sent = s;
  } catch { /* попробуем после следующего забега */ } finally { busy = false; }
}
export function saveSoon() { if (!ready) return; clearTimeout(timer); timer = setTimeout(push, 1200); }
// Браузер реже чистит хранилище, если его об этом попросить
export function keepStorage() { try { navigator.storage?.persist?.().catch(() => {}); } catch { /* */ } }
