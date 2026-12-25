// «Паспорт Астаны»: пробежал мимо достопримечательности — штамп остаётся в паспорте.
// Хранится отдельно от progress.js (localStorage 'astanaRush.passport'), кошелёк и задания не трогает.
// Награда за полный паспорт — у владельца механики: событие 'astana:passport' (detail: {id,count,total,complete}).
import { lang } from './i18n.js';
import { toast } from './extrasState.js';

const KEY = 'astanaRush.passport', en = lang === 'en';
// id — имя функции здания в landmarks.js; рисунок — силуэт в поле 60×60 (x 20…80, земля y=74)
const P = (d) => `<path d="${d}"/>`, S = (d, w = 3) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const C = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const LIST = [
  ['baiterek', 'Байтерек', 'Байтерек', 'Baiterek', S('M50 74V46M46 74L49 46M54 74L51 46M49 50L36 26M51 50L64 26M50 48L43 24M50 48L57 24M34 74H66') + C(50, 28, 8)],
  ['khanShatyr', 'Хан Шатыр', 'Хан Шатыр', 'Khan Shatyr', P('M20 74Q46 62 53 26L56 26Q62 62 80 74Z') + S('M55 27V18', 2.4)],
  ['akorda', 'Ақорда', 'Акорда', 'Akorda', P('M22 52H78V74H22ZM36 44H64V52H36ZM38 43A12 13 0 0 1 62 43Z') + S('M50 32V18', 2.4)],
  ['hazretSultan', 'Әзірет Сұлтан', 'Хазрет Султан', 'Hazret Sultan', P('M32 56H68V74H32ZM35 55A15 17 0 0 1 65 55Z') + S('M25 74V32M75 74V32M50 38V30', 4) + P('M22 33L25 22L28 33ZM72 33L75 22L78 33Z')],
  ['nurAlem', 'Нұр Әлем', 'Нур Алем', 'Nur Alem', `<circle cx="50" cy="47" r="25" fill="none" stroke="currentColor" stroke-width="3.4"/>` + S('M26 40H74M26 55H74M50 22V72M36 27Q26 47 36 68M64 27Q74 47 64 68', 2) + S('M34 75H66')],
  ['nationalMuseum', 'Ұлттық музей', 'Музей', 'National Museum', P('M20 74V56L38 48V38L62 30V46L80 54V74Z')],
  ['triumphArch', 'Мәңгілік Ел', 'Триумф. арка', 'Triumphal Arch', P('M26 26H74V74H61V56A11 11 0 0 0 39 56V74H26ZM23 22H77V26H23Z')],
  ['concertHall', 'Қазақстан залы', 'Концертный зал', 'Concert Hall', P('M20 74Q24 44 42 34Q38 54 40 74ZM42 74Q42 40 60 26Q56 50 60 74ZM62 74Q62 50 74 40Q80 58 80 74Z')],
  ['botanicalGarden', 'Ботаникалық бақ', 'Ботан. сад', 'Botanical Garden', S('M50 74V50M22 74H78') + P('M50 54Q26 52 26 30Q48 30 50 54ZM50 60Q74 58 76 38Q54 38 50 60ZM50 44Q42 30 50 18Q58 30 50 44Z')],
  ['pyramid', 'Пирамида', 'Пирамида', 'Pyramid', P('M50 24L78 74H22Z') + `<path d="M50 24L56 50L44 50ZM40 74L50 50L60 74" fill="none" stroke="var(--paper)" stroke-width="2"/>`],
  ['kazakhEli', 'Қазақ Елі', 'Казах Ели', 'Kazakh Eli', P('M46 74L48 30H52L54 74ZM34 74H66V78H34Z') + S('M50 28Q40 26 34 16M50 28Q60 26 66 16M50 28V22', 3.4)],
  ['abuDhabiPlaza', 'Абу-Даби Плаза', 'Абу-Даби Плаза', 'Abu Dhabi Plaza', P('M42 74V26L50 16L56 24V74ZM26 74V48L38 42V74ZM60 74V40L72 46V74Z')],
  ['northernLights', 'Солтүстік сәуле', 'Сев. сияние', 'Northern Lights', P('M24 74V42Q32 30 38 38V74ZM43 74V28Q50 16 57 26V74ZM62 74V44Q70 34 76 40V74Z')],
  ['kmgArch', 'ҚазМұнайГаз', 'КазМунайГаз', 'KazMunayGas', P('M22 74V38H36V30H64V38H78V74H62V56A12 12 0 0 0 38 56V74Z')],
  ['shabyt', 'Шабыт', 'Шабыт', 'Shabyt', P('M26 32Q50 46 74 32L68 74H32Z') + S('M26 30Q50 18 74 30', 3)],
  ['atlant', 'Атлант', 'ЖК «Атлант»', 'Atlant', P('M22 74V24H42V74ZM45 74V50H78V74Z') + S('M56 40H70V48H56ZM60 40V36H66V40', 2.6)],
  ['megaSilkWay', 'MEGA Silk Way', 'MEGA', 'MEGA Silk Way', S('M20 56Q30 34 42 48T62 44T80 52', 5) + P('M22 60H78V74H22Z')],
  ['keruen', 'Керуен', 'Керуен', 'Keruen', P('M20 74V46Q50 34 80 46V74Z') + S('M36 38V26H64V38', 3.4)],
  ['hotelKazakhstan', 'Қонақүй', 'Гост. Казахстан', 'Kazakhstan Hotel', P('M34 74V32H66V74ZM32 28L38 18L42 26L46 17L50 26L54 17L58 26L62 18L68 28Z')],
  ['tselinny', 'Астана залы', 'Зал «Астана»', 'Astana Hall', P('M20 46H80V52H20ZM24 54H29V74H24ZM36 54H41V74H36ZM59 54H64V74H59ZM71 54H76V74H71ZM30 38H70V44H30Z')],
  ['cathedral', 'Собор', 'Собор', 'Cathedral', P('M30 54H70V74H30ZM42 50Q38 38 50 28Q62 38 58 50V54H42ZM30 53Q26 45 34 39Q42 45 38 53ZM62 53Q58 45 66 39Q74 45 70 53Z') + S('M50 28V18M46 21H54', 2.4)],
  ['enu', 'ЕҰУ', 'ЕНУ', 'Gumilyov Univ.', P('M20 74V32H36V74ZM64 74V32H80V74ZM36 34H64V48H36ZM43 48H46V74H43ZM54 48H57V74H54Z') + S('M50 32V18L60 21L50 24', 2.4)],
  ['esil', 'Есіл көпірі', 'Мост Есиль', 'Esil Bridge', S('M20 62H80M22 62Q50 6 78 62M34 62V44M42 62V37M50 62V34M58 62V37M66 62V44', 3) + S('M22 72Q29 67 36 72T50 72T64 72T78 72', 2.4)],
];
const byId = new Map(LIST.map((r) => [r[0], r]));
const name = (r) => en ? r[3] : r[1];
let got = {};
try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); if (v && typeof v === 'object') got = v; } catch { /* приватный режим */ }

// Штамп: двойной круг, силуэт, лёгкий наклон — у каждого свой цвет чернил.
const INK = ['#a5283a', '#175c92', '#17705a', '#6b3a91', '#9a5a12'];
function stamp(r, i) {
  const n = r[0].length * 7 + i * 13;
  return `<svg viewBox="0 0 100 100" aria-hidden="true" style="color:${INK[i % INK.length]};--paper:#fff8e6;transform:rotate(${n % 17 - 8}deg)">
    <circle cx="50" cy="50" r="47" fill="#fff8e6"/><g fill="currentColor"><circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="3.4"/>
    <circle cx="50" cy="50" r="40.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3 3"/>
    <g transform="translate(50 50) scale(.92) translate(-50 -48)">${r[4]}</g></g></svg>`;
}
const css = `#pass{position:absolute;inset:0;z-index:9;display:grid;place-items:center;background:rgba(8,24,44,.62)}#pass[hidden]{display:none}
#pass .sum{margin:2px 0 12px;text-align:center;font-weight:700;font-size:15px;color:#45586f}
#pass .bar{height:8px;border-radius:4px;background:#e3eaf1;overflow:hidden;margin:0 0 14px}#pass .bar i{display:block;height:100%;background:#0e8fb8}
#pass .grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 8px}
#pass .grid div{display:grid;justify-items:center;align-content:start;gap:5px;text-align:center;font-size:12.5px;line-height:1.2;font-weight:700;color:#10233d}
#pass .grid svg{width:78px;height:78px}#pass .grid small{display:block;font-size:11.5px;font-weight:600;color:#52657b}
#pass .no{color:#5b6c80!important}#pass .no>i{box-sizing:border-box;width:78px;height:78px;border:2.5px dashed #b9c6d3;border-radius:50%;display:grid;place-items:center;font:800 26px system-ui;color:#8fa0b2}`;

export function createPassport() {
  const root = document.getElementById('game');
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const ui = document.createElement('div'); ui.id = 'pass'; ui.hidden = true;
  ui.setAttribute('role', 'dialog'); ui.setAttribute('aria-modal', 'true'); ui.setAttribute('aria-labelledby', 'passT');
  root.append(ui);
  ui.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target === ui) close(); });
  addEventListener('keydown', (e) => { if (ui.hidden) return; if (e.code === 'Escape') { e.stopImmediatePropagation(); close(); } }, true);
  const count = () => LIST.filter((r) => got[r[0]]).length;
  let opener = null;
  function close() { ui.hidden = true; opener?.focus({ preventScroll: true }); }
  function open(from) {
    opener = from || null;
    const n = count();
    ui.innerHTML = `<div class="panel"><h2 id="passT">${en ? 'Astana Passport' : 'Астана паспорты'}</h2>
      <p class="sum">${n} / ${LIST.length} · ${n === LIST.length ? (en ? 'All stamps collected!' : 'Барлығы жиналды! Все штампы собраны!') : en ? 'Run past a landmark to get its stamp' : 'Пробеги мимо места и получи штамп'}</p>
      <div class="bar"><i style="width:${n / LIST.length * 100}%"></i></div><div class="grid">${LIST.map((r, i) => {
        const label = en ? r[3] : r[1] === r[2] ? r[1] : `${r[1]}<small lang="ru">${r[2]}</small>`;
        return got[r[0]] ? `<div>${stamp(r, i)}<span>${label}</span></div>` : `<div class="no"><i>?</i><span>${label}</span></div>`;
      }).join('')}</div><button class="close" type="button">${en ? 'DONE' : 'ДАЙЫН'}</button></div>`;
    ui.hidden = false;
    const b = ui.querySelector('.close'); b.addEventListener('click', close); b.focus({ preventScroll: true });
  }
  // кнопка в меню рядом с магазином, заданиями и рекордами
  const after = document.getElementById('menuTop');
  if (after) {
    const b = document.createElement('button'); b.type = 'button'; b.id = 'menuPass';
    b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M5 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H5ZM8 18h7"/><circle cx="12" cy="10" r="4"/><path d="M8 10h8M12 6q-2.4 4 0 8M12 6q2.4 4 0 8"/></svg><span>${en ? 'Passport' : 'Паспорт'}</span>`;
    b.addEventListener('click', (e) => { e.stopPropagation(); open(b); });
    after.after(b);
  }
  let prev = -1, fresh = 0;
  function reset() { prev = -1; fresh = 0; }
  function visit(id) {
    const r = byId.get(id);
    if (!r || got[id]) return;
    got[id] = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(got)); } catch { /* */ }
    const n = count(); fresh++;
    // Показываем только самый первый штамп и последний: остальные — одной строкой в итогах забега.
    if (n === 1 || n === LIST.length) toast(`${name(r)} · ${en ? 'stamp' : 'мөр · штамп'} ${n}/${LIST.length}`, stamp(r, LIST.indexOf(r)));
    dispatchEvent(new CustomEvent('astana:passport', { detail: { id, count: n, total: LIST.length, complete: n === LIST.length } }));
  }
  // штамп — в момент, когда курьер поравнялся со зданием
  function update(d, plan, running) {
    if (running && prev >= 0 && d > prev && d - prev < 60)
      for (const it of plan) if (it.s > prev && it.s <= d) visit(it.river ? 'esil' : it.make?.name);
    prev = running ? d : -1;
  }
  return { reset, update, open, visit, get fresh() { return fresh; }, get count() { return count(); }, total: LIST.length };
}
