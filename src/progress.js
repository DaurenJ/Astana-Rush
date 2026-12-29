// Прогресс между забегами: кошелёк (тенге), прокачка бонусов и ежедневные задания.
// Всё хранится в localStorage телефона ('astanaRush.progress').
const KEY = 'astanaRush.progress';
import { weekId } from './leaderboard.js';
import { t } from './i18n.js';
const fmt = (n) => Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ') + ' ₸';

// ---------- прокачка ----------
// value(lv) — сила бонуса на уровне lv; price(lv) — цена перехода с lv на lv+1
export const UPGRADES = {
  scooter: { icon: '🛴', name: 'Прокат', unit: 'с', max: 5, value: (lv) => 7 + 1.5 * lv, first: 5000, base: 15000, text: (v) => t('едет {0} с', v) },
  energy: { icon: '⚡', name: 'NOMAD ENERGY / Қымыз', unit: 'с', max: 5, value: (lv) => 9 + 1.5 * lv, base: 18000, text: (v) => t('высокий и двойной прыжок {0} с', v) },
  cashback: { icon: '💳', name: 'Карточка «Кэшбэк»', unit: 'с', max: 5, value: (lv) => 8 + 1.5 * lv, first: 8000, base: 15000, text: (v) => t('возвращает деньги {0} с', v) },
  baursak: { icon: '🥯', name: 'Бауырсақ', unit: 'с', max: 5, value: (lv) => 6 + lv, first: 3000, base: 12000, text: (v) => t('замедляет время на {0} с', v) },
  guard: { icon: '🛡', name: 'Право на ошибку', unit: 'с', max: 4, value: (lv) => 15 - 2 * lv, base: 25000, text: (v) => t('восстанавливается за {0} с', v) },
};
// первый уровень дешёвый: на него хватает после пары забегов
const price = (u, lv) => lv === 0 && u.first ? u.first : Math.round(u.base * Math.pow(1.85, lv) / 500) * 500;

// ---------- задания ----------
// kind — что считаем; run: true — за один забег, иначе — за день
const POOL = [
  { id: 'deliv', run: true, goal: [3, 4, 5, 6], text: (n) => t(n < 5 ? 'Доставь {0} заказа за забег' : 'Доставь {0} заказов за забег', n), reward: 8000 },
  { id: 'dist', run: true, goal: [1500, 2000, 2500, 3200], text: (n) => t('Пробеги {0} м за забег', n), reward: 7000 },
  { id: 'earn', run: true, goal: [25000, 40000, 60000], text: (n) => t('Заработай {0} за забег', fmt(n)), reward: 9000 },
  { id: 'coins', run: false, goal: [150, 250, 400], text: (n) => t('Собери {0} монет за день', n), reward: 6000 },
  { id: 'scooter', run: false, goal: [2, 3], text: (n) => t('Прокатись на самокате или велосипеде {0} раза', n), reward: 6000 },
  { id: 'energy', run: false, goal: [2, 3], text: (n) => t('Выпей энергетик или кумыс {0} раза', n), reward: 7000 },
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

// Старый заработок уже учтён в уровне. Не выдаём за него награду второй раз.
const count = n => Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
const C = S.career = {runs:0,meters:0,deliveries:0,express:0,vip:0,chain:0,...S.career};
for(const k of Object.keys(C)) C[k]=count(C[k]);
const titles = [[1,'Новичок'],[3,'Городской курьер'],[5,'Эксперт доставки'],[8,'Мастер маршрутов'],[10,'Легенда Астаны']];
const xp = () => Math.floor(count(S.totalEarned)/100)+Math.floor(C.meters/20)+50*C.deliveries;
const tier = () => 1+Math.floor(Math.sqrt(xp()/250));
let passportComplete = false;
const unlocks = {
  passport:()=>passportComplete,
  esil:()=>C.deliveries>=5,
  tulpar:()=>C.chain>=4,
  capital:()=>tier()>=10,
  nauryz:()=>S.nauryz===true
};
// Неделя совпадает с таблицей рекордов. Считаем только завершённые забеги.
const weeklyGoals = [
  ['meters','Пробеги {0} м',10000,12000],
  ['express','Срочные доставки вовремя',4,15000],
  ['vip','Выполни VIP-заказы',2,15000],
  ['chain','Доставь подряд за забег',3,10000]
];
const weeklyExtra=18000;
function currentWeek(){
  const id=weekId();
  if(S.weekly?.id!==id) S.weekly={id,paid:[],extra:false};
  return S.weekly;
}
let weeklyCredit=0;
function recordWeek(run){
  const w=currentWeek();
  for(const [key,,goal,reward] of weeklyGoals){
    const delta=count(run[key]);
    w[key]=Math.min(goal,key==='chain'?Math.max(count(w[key]),delta):count(w[key])+delta);
    if(w[key]===goal&&!w.paid.includes(key)){
      w.paid.push(key);
      weeklyCredit+=reward;
    }
  }
  if(!w.extra && weeklyGoals.every(([key])=>w.paid.includes(key))){
    w.extra=true;
    weeklyCredit+=weeklyExtra;
  }
  S.wallet+=weeklyCredit;
}
const medals=[
  ['📦','Первая доставка','deliveries',1],
  ['⚡','Экспресс','express',5],
  ['💎','Особый клиент','vip',5],
  ['🔥','Без промаха','chain',6],
  ['🏃','Марафонец','meters',42195],
  ['🏙️','Знаток столицы','deliveries',100]
];
if(!Array.isArray(S.history))S.history=[];
const listeners = [];
export const progress = {
  completePassport() {
    if (passportComplete) return;
    passportComplete = true;
    listeners.forEach(f => f());
  },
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
  // разовая трата (второй шанс)
  spend(sum) {
    if (!(sum >= 0) || S.wallet < sum) return false;
    S.wallet -= sum; save(); listeners.forEach((f) => f());
    return true;
  },
  get courierLevel() { return tier(); },
  get courierNext() { return 250*tier()**2; },
  get career() {
    const level=tier(), rank=titles.filter(([at])=>level>=at).length-1;
    return {...C,level,xp:xp(),start:250*(level-1)**2,next:this.courierNext,
      title:titles[rank][1],nextTitle:titles[rank+1],earned:count(S.totalEarned)};
  },
  get medals(){
    return medals.map(([icon,name,key,goal])=>({
      icon,name,key,goal,have:Math.min(C[key],goal),done:C[key]>=goal
    }));
  },
  get history(){
    return S.history.slice(0,10).map(x=>({
      date:count(x?.date),meters:count(x?.meters),deliveries:count(x?.deliveries),
      gain:count(x?.gain),record:x?.record===true
    }));
  },
  get weeklyCredit(){return weeklyCredit;},
  get weekly(){
    const w=currentWeek();
    return {id:w.id,extra:weeklyExtra,complete:w.extra,done:w.paid.length,
      goals:weeklyGoals.map(([key,label,goal,reward])=>({
        label,goal,reward,have:count(w[key]),done:w.paid.includes(key)
      }))};
  },
  addWallet(n,run) {
    weeklyCredit=0;
    if (!Number.isFinite(n)) return 0;
    const before=this.courierLevel;
    if(run && (count(run.meters)||count(run.deliveries))){
      recordWeek(run);
      S.history.unshift({date:Date.now(),meters:count(run.meters),deliveries:count(run.deliveries),
        gain:count(n),record:run.record===true});
      if(S.history.length>10)S.history.length=10;
      C.runs++;
      C.meters+=count(run.meters);
      C.deliveries+=count(run.deliveries);
      C.express+=count(run.express);
      C.vip+=count(run.vip);
      C.chain=Math.max(C.chain,count(run.chain));
    }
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
  owns: (id) => id === 'courier' || (S.outfits || []).includes(id) || (Object.hasOwn(unlocks,id) && unlocks[id]()),
  buyOutfit(id, price) {
    if (Object.hasOwn(unlocks,id) || !Number.isFinite(price) || price<0 || this.owns(id) || S.wallet < price) return false;
    S.wallet -= price; (S.outfits ||= ['courier']).push(id); S.outfit = id; save(); listeners.forEach((f) => f());
    return true;
  },
  wear(id) { if (!this.owns(id)) return false; S.outfit = id; save(); listeners.forEach((f) => f()); return true; },
  // Наурыз: семь продуктов көже по порядку; полный казан — награда, первый — ещё и образ «Наурыз»
  addKozhe() {
    const names=['су','ет','тұз','май','бидай','тары','сүт'];
    const n=count(S.kozhe)%7+1, full=n===7, first=full&&!S.nauryz, sum=full?20000:3000;
    S.kozhe=n%7; if(full)S.nauryz=true;
    save(); if(first)listeners.forEach(f=>f());
    return {n,name:names[n-1],full,first,sum};
  },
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
