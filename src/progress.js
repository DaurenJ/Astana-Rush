// Прогресс между забегами: кошелёк (тенге), прокачка бонусов и ежедневные задания.
// Всё хранится в localStorage телефона ('astanaRush.progress').
const KEY = 'astanaRush.progress';
const fmt = (n) => Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ') + ' ₸';

// ---------- прокачка ----------
// value(lv) — сила бонуса на уровне lv; price(lv) — цена перехода с lv на lv+1
export const UPGRADES = {
  scooter: { icon: '🛴', name: 'Самокат', unit: 'с', max: 5, value: (lv) => 7 + 1.5 * lv, base: 15000, text: (v) => `едет ${v} с` },
  energy: { icon: '⚡', name: 'NOMAD ENERGY', unit: 'с', max: 5, value: (lv) => 9 + 1.5 * lv, base: 18000, text: (v) => `высокий прыжок ${v} с` },
  cashback: { icon: '💳', name: 'Карточка «Кэшбэк»', unit: 'с', max: 5, value: (lv) => 8 + 1.5 * lv, base: 15000, text: (v) => `возвращает деньги ${v} с` },
  baursak: { icon: '🥯', name: 'Бауырсақ', unit: 'с', max: 5, value: (lv) => 8 + 1.5 * lv, base: 12000, text: (v) => `+${v} с ко времени` },
  guard: { icon: '🛡', name: 'Право на ошибку', unit: 'с', max: 4, value: (lv) => 15 - 2 * lv, base: 25000, text: (v) => `восстанавливается за ${v} с` },
};
const price = (u, lv) => Math.round(u.base * Math.pow(1.85, lv) / 500) * 500;

// ---------- задания ----------
// kind — что считаем; run: true — за один забег, иначе — за день
const POOL = [
  { id: 'deliv', run: true, goal: [3, 4, 5, 6], text: (n) => `Доставь ${n} ${n < 5 ? 'заказа' : 'заказов'} за забег`, reward: 8000 },
  { id: 'dist', run: true, goal: [1500, 2000, 2500, 3200], text: (n) => `Пробеги ${n} м за забег`, reward: 7000 },
  { id: 'earn', run: true, goal: [25000, 40000, 60000], text: (n) => `Заработай ${fmt(n)} за забег`, reward: 9000 },
  { id: 'coins', run: false, goal: [150, 250, 400], text: (n) => `Собери ${n} монет за день`, reward: 6000 },
  { id: 'scooter', run: false, goal: [2, 3], text: (n) => `Прокатись на самокате ${n} раза`, reward: 6000 },
  { id: 'energy', run: false, goal: [2, 3], text: (n) => `Выпей NOMAD ENERGY ${n} раза`, reward: 7000 },
  { id: 'cashback', run: false, goal: [2, 3], text: (n) => `Подбери карточку «Кэшбэк» ${n} раза`, reward: 6000 },
  { id: 'roof', run: false, goal: [8, 15, 25], text: (n) => `Запрыгни на крышу машины или автобуса ${n} раз`, reward: 8000 },
  { id: 'baursak', run: false, goal: [2, 4], text: (n) => `Съешь ${n} тарелки бауырсаков`, reward: 5000 },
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
let S = { wallet: 0, up: {}, day: '', missions: [], totalEarned: 0 };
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
  level: (id) => S.up[id] || 0,
  value: (id) => UPGRADES[id].value(S.up[id] || 0),
  nextPrice(id) { const lv = S.up[id] || 0; return lv >= UPGRADES[id].max ? null : price(UPGRADES[id], lv); },
  buy(id) {
    const p = this.nextPrice(id);
    if (p === null || S.wallet < p) return false;
    S.wallet -= p; S.up[id] = (S.up[id] || 0) + 1; save(); listeners.forEach((f) => f());
    return true;
  },
  addWallet(n) { S.wallet += Math.max(0, Math.round(n)); S.totalEarned += Math.max(0, n); save(); listeners.forEach((f) => f()); },
  onChange(f) { listeners.push(f); },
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
    if (done.length) { save(); listeners.forEach((f) => f()); }
    else if (!set) save();
    return done;
  },
};
