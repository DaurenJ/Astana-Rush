// Битва городов: игрок выбирает свой город, метры всех его забегов за неделю идут в общий счёт города.
// Хранится там же, где счётчик игроков (tally.js), поэтому правила базы те же:
// plays/c-2026-W53-almaty/scores/{uid}: dist — метры игрока за неделю, earn — забеги, name — «-».
import { commit, docWrite, token, totals, weekId, leaderboard } from './leaderboard.js';
import { lang } from './i18n.js';

// id: [по-казахски, по-английски, по-русски]
export const CITY = {
  almaty: ['Алматы', 'Almaty'], shymkent: ['Шымкент', 'Shymkent'], karagandy: ['Қарағанды', 'Karaganda', 'Караганда'],
  taraz: ['Тараз', 'Taraz'], aktau: ['Ақтау', 'Aktau', 'Актау'], turkistan: ['Түркістан', 'Turkistan', 'Туркестан'],
  baikonyr: ['Байқоңыр', 'Baikonur', 'Байконур'], semey: ['Семей', 'Semey'], atyrau: ['Атырау', 'Atyrau'],
  aktobe: ['Ақтөбе', 'Aktobe', 'Актобе'], pavlodar: ['Павлодар', 'Pavlodar'], oskemen: ['Өскемен', 'Oskemen', 'Усть-Каменогорск'],
  kyzylorda: ['Қызылорда', 'Kyzylorda', 'Кызылорда'], ekibastuz: ['Екібастұз', 'Ekibastuz', 'Экибастуз'], kokshetau: ['Көкшетау', 'Kokshetau', 'Кокшетау'],
  petropavl: ['Петропавл', 'Petropavl', 'Петропавловск'], kostanay: ['Қостанай', 'Kostanay', 'Костанай'], oral: ['Орал', 'Oral', 'Уральск'],
  zhezkazgan: ['Жезқазған', 'Zhezkazgan', 'Жезказган'], taldykorgan: ['Талдықорған', 'Taldykorgan', 'Талдыкорган'], qonaev: ['Қонаев', 'Qonaev', 'Конаев'],
};
// в битве участвует и сама Астана, и гости из других стран
export const TEAMS = { astana: ['Астана', 'Astana'], ...CITY, abroad: ['Шетел', 'Other country', 'Другая страна'] };
export const teamName = (id) => TEAMS[id]?.[lang === 'en' ? 1 : 0] || '';
export const teamNote = (id) => lang === 'en' ? '' : TEAMS[id]?.[2] || '';

const KEY = 'astanaRush.city';
let S = {};
try { S = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* */ } };
const off = () => /^(localhost|127\.|\[::1\]|192\.168\.)/.test(location.hostname) || new URLSearchParams(location.search).get('debug') === '1';
const parent = (week, id) => `plays/c-${week}-${id}`;

// метры и забеги этой недели по городам; '' — набегал до выбора города
function week() {
  const id = weekId();
  if (S.week?.id !== id) S.week = { id, m: {}, runs: {} };
  return S.week;
}
let cache = null;
async function send() {
  const w = week(), id = S.id;
  if (off() || !id || !(w.m[id] > 0)) return;
  await token();
  const r = await commit([docWrite(`${parent(w.id, id)}/scores/${leaderboard.uid}`, { name: '-', dist: w.m[id], earn: w.runs[id] || 0 })]);
  if (!r.ok) throw new Error('city ' + r.status);      // сумма накопительная: уйдёт со следующим забегом
  cache = null;
}
export const cities = {
  get id() { return TEAMS[S.id] ? S.id : ''; },
  get asked() { return !!S.asked; },
  skip() { S.asked = true; save(); },
  get mine() { return week().m[this.id] || 0; },
  // выбор города: метры, набеганные до выбора, достаются ему; вклад в прежний город остаётся там
  choose(id) {
    if (!TEAMS[id]) return Promise.resolve();
    const w = week();
    S.id = id; S.asked = true;
    if (w.m['']) { w.m[id] = (w.m[id] || 0) + w.m['']; w.runs[id] = (w.runs[id] || 0) + (w.runs[''] || 0); delete w.m['']; delete w.runs['']; }
    save();
    return send();
  },
  add(dist) {
    if (!(dist > 0)) return Promise.resolve();
    const w = week(), id = this.id;
    w.m[id] = (w.m[id] || 0) + Math.floor(dist); w.runs[id] = (w.runs[id] || 0) + 1;
    save();
    return send();
  },
  // все города по сумме метров за неделю
  async table(age = 45e3) {
    const w = weekId();
    if (cache && cache.w === w && Date.now() - cache.at < age) return cache.rows;
    const rows = await Promise.all(Object.keys(TEAMS).map(async (id) => {
      const r = await totals('/' + parent(w, id), 'dist');
      return { id, players: r.n, dist: r.sum };
    }));
    rows.sort((a, b) => b.dist - a.dist);
    cache = { w, at: Date.now(), rows };
    return rows;
  },
  async rank() {
    const i = (await this.table()).findIndex((r) => r.id === this.id && r.dist > 0);
    return i < 0 ? null : i + 1;
  },
};
