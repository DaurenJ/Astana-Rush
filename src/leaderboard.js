// Общая таблица рекордов (Firebase: анонимный вход + Firestore через REST, без тяжёлой библиотеки).
// Игрок не регистрируется: один раз вводит имя, телефон запоминает его «пропуск».
// Таблицы: «Самый быстрый» (дистанция за забег), «Самый богатый» (заработок за забег),
// «Неделя» (дистанция за текущую неделю, с понедельника — заново).
import { t } from './i18n.js';

const API_KEY = 'AIzaSyCuCIPO6D45ocH8MBamVQ-xx6V4xqEb008';
const PROJECT = 'astana-rush-e2bc8';
const DOCS = `projects/${PROJECT}/databases/(default)/documents`;
const FS = `https://firestore.googleapis.com/v1/${DOCS}`;
const KEY = 'astanaRush.lb';
const PREVIEW_KEY='astanaRush.top5.v1';

let S = {};
try { S = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* */ } };

// неделя по времени Астаны (UTC+5), формат 2026-W51
export function weekId(d = new Date()) {
  const x = new Date(d.getTime() + 5 * 3600e3);
  const day = (x.getUTCDay() + 6) % 7;
  x.setUTCDate(x.getUTCDate() - day + 3);
  const y = x.getUTCFullYear(), jan4 = new Date(Date.UTC(y, 0, 4));
  const w = 1 + Math.round(((x - jan4) / 864e5 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}

// грубые слова в имени — не пускаем (корни, без учёта регистра)
const BAD = ['хуй', 'хуе', 'хуё', 'пизд', 'еба', 'ёба', 'ебл', 'бля', 'сука', 'мудак', 'пидор', 'пидар', 'гандон', 'шлюх', 'залуп',
  'сікт', 'сіг', 'аміңді', 'қотақ', 'fuck', 'shit', 'bitch', 'cunt', 'dick', 'nigg', 'whore', 'pussy'];
export function cleanName(raw) {
  const n = Array.from(String(raw || '').replace(/[<>\u0000-\u001f]/g, '').trim().replace(/\s+/g, ' ')).slice(0, 16).join('');
  if (!n) return { ok: false, why: 'empty' };
  const low = n.toLowerCase().replace(/[^a-zа-яёәғқңөұүһі]/g, '');
  if (BAD.some((w) => low.includes(w))) return { ok: false, why: 'bad' };
  return { ok: true, name: n };
}

// ---------- вход без регистрации ----------
let signing = null;
export function token() { return signing ||= signIn().finally(() => { signing = null; }); }
async function signIn() {
  const now = Date.now();
  if (S.idToken && S.exp > now + 60e3) return S.idToken;
  let r;
  if (S.refresh) {
    r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${API_KEY}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(S.refresh),
    });
    if (r.ok) {
      const j = await r.json();
      Object.assign(S, { idToken: j.id_token, refresh: j.refresh_token, uid: j.user_id, exp: now + (+j.expires_in || 3600) * 1000 });
      save(); return S.idToken;
    }
  }
  r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }),
  });
  if (!r.ok) throw new Error('auth ' + r.status);
  const j = await r.json();
  Object.assign(S, { idToken: j.idToken, refresh: j.refreshToken, uid: j.localId, exp: now + (+j.expiresIn || 3600) * 1000 });
  // новый игрок на сервере — прежних отправок нет
  S.sent = null; S.weekSent = null;
  save(); return S.idToken;
}

const int = (v) => ({ integerValue: String(Math.max(0, Math.round(v))) });
export function docWrite(path, d) {
  return {
    update: { name: `${DOCS}/${path}`, fields: { name: { stringValue: d.name }, dist: int(d.dist), earn: int(d.earn) } },
    updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }],
  };
}

async function query(parent, field, limit = 50, signal) {
  const r = await fetch(`${FS}${parent}:runQuery?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'scores' }], orderBy: [{ field: { fieldPath: field }, direction: 'DESCENDING' }], limit } }),
  });
  if (!r.ok) throw new Error('query ' + r.status);
  const rows = await r.json();
  return rows.filter((x) => x.document).map((x) => {
    const f = x.document.fields || {};
    return { uid: x.document.name.split('/').pop(), name: f.name?.stringValue || '?', dist: +(f.dist?.integerValue || 0), earn: +(f.earn?.integerValue || 0) };
  });
}
// Одно имя — одна строка: остаётся лучший результат. Строки уже отсортированы по убыванию.
// Русские и латинские буквы-двойники (К/K, а/a, о/o…) и невидимые знаки не делают имя другим.
const TWIN = { а: 'a', в: 'b', е: 'e', ё: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i' };
const nameKey = (n) => String(n || '').normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu, '').replace(/[авеёкмнорстухі]/g, (c) => TWIN[c]).replace(/\s+/g, ' ').trim();
const FETCH = 300, SHOWN = 50;                   // берём с запасом: часть строк — повторы имён
function uniqueNames(rows) {
  const seen = new Set();
  return rows.filter((r) => { const k = nameKey(r.name); if (seen.has(k)) return false; seen.add(k); return true; });
}
const isMine = (r) => !!S.uid && (r.uid === S.uid || (!!S.name && !S.declined && nameKey(r.name) === nameKey(S.name)));
async function rankOf(parent, field, value) {
  const r = await fetch(`${FS}${parent}:runAggregationQuery?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredAggregationQuery: {
      structuredQuery: { from: [{ collectionId: 'scores' }], where: { fieldFilter: { field: { fieldPath: field }, op: 'GREATER_THAN', value: int(value) } } },
      aggregations: [{ alias: 'n', count: {} }],
    } }),
  });
  if (!r.ok) throw new Error('rank ' + r.status);
  const j = await r.json();
  return 1 + +(j[0]?.result?.aggregateFields?.n?.integerValue || 0);
}

// Public, read-only preview for the boot screen. It neither signs in nor submits
// scores, and asks Firestore for a few dozen rows (names repeat). A recent cache works offline.
function previewRows(rows){
  return uniqueNames((Array.isArray(rows)?rows:[]).filter(r=>Number.isFinite(r?.dist)&&r.dist>=0))
    .slice(0,5).map(r=>({name:cleanName(r.name).name||'?',dist:Math.floor(r.dist)}));
}
export function cachedTop5(){
  try{
    const c=JSON.parse(localStorage.getItem(PREVIEW_KEY)||'null');
    if(c && Number.isFinite(c.at) && Date.now()-c.at<7*86400000 && Array.isArray(c.rows))return previewRows(c.rows);
  }catch{}
  return null;
}
export async function loadTop5(signal){
  const rows=previewRows(await query('', 'dist',60,signal));
  try{localStorage.setItem(PREVIEW_KEY,JSON.stringify({at:Date.now(),rows}));}catch{}
  return rows;
}

export async function commit(writes) {
  const tk = await token();
  return fetch(`${FS}:commit?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: JSON.stringify({ writes }),
  });
}
// сколько документов в таблице и сумма поля (для страницы статистики)
export async function totals(parent, field) {
  const r = await fetch(`${FS}${parent}:runAggregationQuery?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredAggregationQuery: {
      structuredQuery: { from: [{ collectionId: 'scores' }] },
      aggregations: [{ alias: 'n', count: {} }, { alias: 's', sum: { field: { fieldPath: field } } }],
    } }),
  });
  if (!r.ok) throw new Error('totals ' + r.status);
  const f = (await r.json())[0]?.result?.aggregateFields || {}, num = (v) => +(v?.integerValue ?? v?.doubleValue ?? 0);
  return { n: num(f.n), sum: num(f.s) };
}

export const leaderboard = {
  get name() { return S.name || ''; },
  get declined() { return !!S.declined; },
  get uid() { return S.uid || ''; },
  get best() { return S.best || { dist: 0, earn: 0 }; },
  setName(n) { S.name = n; S.declined = false; S.nameChanged = true; save(); },
  decline() { S.declined = true; save(); },
  // после забега: стоит ли спросить имя
  wantsName() { return !S.name && !S.declined; },
  // запомнить результат (локально) — отправим, когда будет имя и сеть
  record(dist, earn) {
    S.best = { dist: Math.max(S.best?.dist || 0, dist), earn: Math.max(S.best?.earn || 0, earn) };
    const w = weekId();
    if (S.week?.id !== w) S.week = { id: w, dist: 0, earn: 0 };
    S.week.dist = Math.max(S.week.dist, dist); S.week.earn = Math.max(S.week.earn, earn);
    save();
  },
  // отправить лучшие результаты; вернёт место в «Самом быстром» или null
  async submit() {
    if (!S.name || S.declined || !S.best) return null;
    const w = S.week;
    const needAll = !S.sent || S.best.dist > S.sent.dist || S.best.earn > S.sent.earn || (S.nameChanged && S.sent);
    const needWeek = w && (!S.weekSent || S.weekSent.id !== w.id || w.dist > S.weekSent.dist || w.earn > S.weekSent.earn || S.nameChanged);
    if (!needAll && !needWeek) return null;
    // сервер принимает не чаще раза в 20 с — иначе отправим после следующего забега
    if (S.lastSend && Date.now() - S.lastSend < 21000) return null;
    await token();
    const writes = [];
    if (needAll) writes.push(docWrite(`scores/${S.uid}`, { name: S.name, ...S.best }));
    if (needWeek) writes.push(docWrite(`weekly/${w.id}/scores/${S.uid}`, { name: S.name, dist: w.dist, earn: w.earn }));
    const r = await commit(writes);
    S.lastSend = Date.now();
    if (!r.ok) { save(); throw new Error('commit ' + r.status); }
    if (needAll) { S.sent = { ...S.best }; S.nameChanged = false; }
    if (needWeek) S.weekSent = { ...w };
    save();
    // место — по таблице без повторов имён, как её видит игрок
    try {
      const i = uniqueNames(await query('', 'dist', FETCH)).findIndex(isMine);
      return i >= 0 ? i + 1 : await rankOf('', 'dist', S.best.dist);
    } catch { return null; }
  },
  // таблица: 'dist' | 'earn' | 'week'
  async top(kind) {
    const parent = kind === 'week' ? `/weekly/${weekId()}` : '';
    const field = kind === 'earn' ? 'earn' : 'dist';
    const all = uniqueNames(await query(parent, field, FETCH));
    for (const r of all) r.mine = isMine(r);
    const rows = all.slice(0, SHOWN), at = all.findIndex((r) => r.mine);
    let me = null;
    const mine = kind === 'week' ? (S.weekSent?.id === weekId() ? S.weekSent : null) : S.sent;
    const sentMine = kind === 'week' ? S.weekSent?.id === weekId() : !!S.sent;
    if (at >= SHOWN) me = { ...all[at], rank: at + 1 };
    else if (at < 0 && S.uid && sentMine && mine) {
      me = { uid: S.uid, name: S.name, dist: mine.dist, earn: mine.earn, rank: await rankOf(parent, field, mine[field]).catch(() => null) };
    }
    return { rows, me, field, week: weekId() };
  },
};
