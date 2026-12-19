// Прогресс между забегами: кошелёк (тенге), прокачка бонусов и ежедневные задания.
// Всё хранится в localStorage телефона ('astanaRush.progress').
const KEY = 'astanaRush.progress';
import { t } from './i18n.js';
const fmt = (n) => Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ') + ' ₸';

// ---------- прокачка ----------
// value(lv) — сила бонуса на уровне lv; price(lv) — цена перехода с lv на lv+1
export const UPGRADES = {
  scooter: { icon: '🛴', name: 'Прокат', unit: 'с', max: 5, value: (lv) => 7 + 1.5 * lv, base: 15000, text: (v) => t('едет {0} с', v) },
  energy: { icon: '⚡', name: 'NOMAD ENERGY', unit: 'с', max: 5, value: (lv) => 9 + 1.5 * lv, base: 18000, text: (v) => t('высокий прыжок {0} с', v) },
  cashback: { icon: '💳', name: 'Карточка «Кэшбэк»', unit: 'с', max: 5, value: (lv) => 8 + 1.5 * lv, base: 15000, text: (v) => t('возвращает деньги {0} с', v) },
  baursak: { icon: '🥯', name: 'Бауырсақ', unit: 'с', max: 5, value: (lv) => 8 + 1.5 * lv, base: 12000, text: (v) => t('+{0} с ко времени', v) },
  guard: { icon: '🛡', name: 'Право на ошибку', unit: 'с', max: 4, value: (lv) => 15 - 2 * lv, base: 25000, text: (v) => t('восстанавливается за {0} с', v) },
};
const price = (u, lv) => Math.round(u.base * Math.pow(1.85, lv) / 500) * 500;

// ---------- задания ----------
// kind — что считаем; run: true — за один забег, иначе — за день
const POOL = [
  { id: 'deliv', run: true, goal: [3, 4, 5, 6], text: (n) => t(n < 5 ? 'Доставь {0} заказа за забег' : 'Доставь {0} заказов за забег', n), reward: 8000 },
  { id: 'dist', run: true, goal: [1500, 2000, 2500, 3200], text: (n) => t('Пробеги {0} м за забег', n), reward: 7000 },
  { id: 'earn', run: true, goal: [25000, 40000, 60000], text: (n) => t('Заработай {0} за забег', fmt(n)), reward: 9000 },
  { id: 'coins', run: false, goal: [150, 250, 400], text: (n) => t('Собери {0} монет за день', n), reward: 6000 },
  { id: 'scooter', run: false, goal: [2, 3], text: (n) => t('Прокатись на самокате или велосипеде {0} раза', n), reward: 6000 },
  { id: 'energy', run: false, goal: [2, 3], text: (n) => t('Выпей NOMAD ENERGY {0} раза', n), reward: 7000 },
  { id: 'cashback', run: false, goal: [2, 3], text: (n) => t('Подбери карточку «Кэшбэк» {0} раза', n), reward: 6000 },
  { id: 'roof', run: false, goal: [8, 15, 25], text: (n) => t('Запрыгни на крышу машины или автобуса {0} раз', n), reward: 8000 },
  { id: 'baursak', run: false, goal: [2, 4], text: (n) => t('Съешь {0} тарелки бауырсаков', n), reward: 5000 },
];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
// задания дня одинаковы весь день: случайность от даты
function seeded(seed) { let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function dayMissions(day) {
  const r = seeded(day), pool = [...POOL], out = [];
  while (out.length < 3) {
    const m = pool.splice(Math.floor(r() * pool.length), 1)[0];
    out.push({ id: m.id, goal: m.goal[Math.floor(r() * m.goal.length)], have: 0, done: false });
  }
  return out;
}

// ---------- хранение ----------
let S = { wallet: 0, up: {}, day: '', missions: [], totalEarned: 0, outfits: ['courier'], outfit: 'courier' };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* */ }
// старый магнит превратился в карточку «Кэшбэк»: уровни и задания переносим
if (S.up.magnet) { S.up.cashback = (S.up.cashback || 0) + S.up.magnet; delete S.up.magnet; }
for (const m of S.missions || []) if (m.id === 'magnet') m.id = 'cashback';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* */ } };
function checkDay() { if (S.day !== today()) { S.day = today(); S.missions = dayMissions(S.day); save(); } }
checkDay();

const listeners = [];
export const progress = {
  fmt,
  get wallet() { return S.wallet; },
  get dailyStreak() { return S.dailyStreak || 0; },
  get dailyClaimed() { return S.lastPlayedDay === today(); },
  get dailyReward() {
    if (this.dailyClaimed) return 0;
    const d=new Date(); d.setDate(d.getDate()-1);
    const yesterday=`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
    return 1000*Math.min(7,S.lastPlayedDay===yesterday ? this.dailyStreak+1 : 1);
  },
  level: (id) => S.up[id] || 0,
  value: (id) => UPGRADES[id].value(S.up[id] || 0),
  nextPrice(id) { const lv = S.up[id] || 0; return lv >= UPGRADES[id].max ? null : price(UPGRADES[id], lv); },
  buy(id) {
    const p = this.nextPrice(id);
    if (p === null || S.wallet < p) return false;
    S.wallet -= p; S.up[id] = (S.up[id] || 0) + 1; save(); listeners.forEach((f) => f());
    return true;
  },
  get courierLevel() { return 1 + Math.floor(Math.sqrt(Math.max(0, Number(S.totalEarned)||0)/25000)); },
  get courierNext() { return 25000*this.courierLevel**2; },
  addWallet(n) {
    if (!Number.isFinite(n)) return 0;
    const before=this.courierLevel;
    S.wallet += Math.max(0, Math.round(n));
    S.totalEarned = Math.max(0, Number(S.totalEarned)||0) + Math.max(0,n);
    const after=this.courierLevel;
    const reward=1000*(after-before)*(after+before+1)/2;
    S.wallet+=reward;
    save(); listeners.forEach((f) => f());
    return reward;
  },
  claimDaily() {
    const reward=this.dailyReward;
    if (!reward) return 0;
    S.dailyStreak=reward/1000;
    S.lastPlayedDay=today();
    S.wallet+=reward;
    save(); listeners.forEach(f=>f());
    return reward;
  },
  onChange(f) { listeners.push(f); },
  // ---- гардероб ----
  get outfit() { return S.outfit || 'courier'; },
  owns: (id) => id === 'courier' || (S.outfits || []).includes(id),
  buyOutfit(id, price) {
    if (this.owns(id) || S.wallet < price) return false;
    S.wallet -= price; (S.outfits ||= ['courier']).push(id); S.outfit = id; save(); listeners.forEach((f) => f());
    return true;
  },
  wear(id) { if (!this.owns(id)) return false; S.outfit = id; save(); listeners.forEach((f) => f()); return true; },
  // ---- задания ----
  get missions() { checkDay(); return S.missions.map((m) => { const p = POOL.find((q) => q.id === m.id); return { ...m, reward: p.reward, run: p.run, text: p.text(m.goal) }; }); },
  // начало забега: счётчики «за забег» с нуля
  runStart() { checkDay(); for (const m of S.missions) if (!m.done && POOL.find((p) => p.id === m.id).run) m.have = 0; save(); },
  // событие в забеге; для «за забег» передаём итоговое значение (set), для «за день» — прибавку
  report(id, n, set = false) {
    const done = [];
    for (const m of S.missions) {
      if (m.id !== id || m.done) continue;
      m.have = set ? Math.max(m.have, n) : m.have + n;
      if (m.have >= m.goal) {
        m.done = true; m.have = m.goal;
        const p = POOL.find((q) => q.id === m.id);
        S.wallet += p.reward;
        done.push({ text: p.text(m.goal), reward: p.reward });
      }
    }
    if (done.length && S.missions.length===3 && S.missions.every(m=>m.done) && S.dailyBonusDay!==S.day) {
      S.dailyBonusDay=S.day;
      S.wallet+=5000;
      done.push({text:'3/3 ✓',reward:5000});
    }
    if (done.length) { save(); listeners.forEach((f) => f()); }
    else if (!set) save();
    return done;
  },
};
