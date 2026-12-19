// Окна таблицы рекордов: сама таблица (3 вкладки) и вопрос «Как тебя записать?»
import { t, th } from './i18n.js';
import { leaderboard } from './leaderboard.js';

const css = `
#lb, #lbName { position: absolute; inset: 0; z-index: 9; display: grid; place-items: center; background: rgba(8, 24, 44, .62); }
#lb[hidden], #lbName[hidden] { display: none; }
#lb .rows { min-height: 220px; }
#lb .raceInfo { text-align:center; font-size:13px; color:#4a5d75; margin:6px 0; }
#lb .r.podium { border-radius:10px; background:#f2f6fa; }
#lb .r.me { outline:1px solid #e5c65a; }
#lb .r { display: grid; grid-template-columns: 38px 1fr auto; gap: 8px; align-items: center; padding: 9px 6px; border-top: 1px solid #e6ecf2; font-size: 15px; }
#lb .r .n { font-weight: 900; text-align: center; color: #4a5d75; }
#lb .r b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#lb .r span:last-child { font-weight: 800; color: #0d3a63; font-variant-numeric: tabular-nums; }
#lb .r.me { background: #fff6cf; border-radius: 10px; }
#lb .gap { text-align: center; color: #9aa7b6; padding: 2px; }
#lb .msg { padding: 40px 10px; text-align: center; color: #6b7a8c; }
#lb .who { margin: 8px 0 0; font-size: 13px; color: #4a5d75; text-align: center; }
#lb .who button, #lbName .skip { border: 0; background: none; color: #19a6dc; font: inherit; font-weight: 800; text-decoration: underline; cursor: pointer; padding: 6px; }
#lbName input { width: 100%; box-sizing: border-box; min-height: 50px; margin: 6px 0 4px; padding: 0 14px; border: 2px solid #c9d3dd; border-radius: 14px; font: inherit; font-size: 18px; font-weight: 700; color: #10233d; }
#lbName input:focus { outline: none; border-color: #19a6dc; }
#lbName p { margin: 0 0 6px; color: #4a5d75; font-size: 14px; text-align: center; }
#lbName .err { min-height: 18px; color: #e0453a; font-size: 13px; font-weight: 700; text-align: center; }
#lbName .skip { display: block; margin: 6px auto 0; }
#oRank { margin: 6px 0 0; font-weight: 800; font-size: 15px; color: #b37400; }
`;

export function createLeaderboardUI(root, { onOpen } = {}) {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };

  const lb = el(`<div id="lb" hidden><div class="panel"><h2>${th('Рекорды')}</h2>
    <div class="tabs"><button type="button" data-k="dist" class="on">${th('Дистанция')}</button><button type="button" data-k="earn">${th('Заработок')}</button><button type="button" data-k="week">${th('Неделя')}</button></div><p class="raceInfo"></p><p class="raceInfo personal"></p>
    <div class="rows"></div><p class="who"></p><button class="close" type="button">${th('ГОТОВО')}</button></div></div>`);
  root.append(lb);
  lb.addEventListener('pointerdown', e=>e.stopPropagation());

  let kind = 'dist';
  const fmt = (r, field) => field === 'earn' ? r.earn.toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ₸' : r.dist.toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ' + t('м');
  const medal = (i) => ['🥇', '🥈', '🥉'][i] || String(i + 1);
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let requestId=0;
  function countdown(){
    const info=lb.querySelector('.raceInfo');
    if(kind!=='week'){info.textContent='';return;}
    const d=new Date(Date.now()+5*3600e3);
    const end=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+7-(d.getUTCDay()+6)%7);
    const mins=Math.max(0,Math.ceil((end-d.getTime())/60000));
    info.textContent='⏳ '+Math.floor(mins/1440)+'d '+Math.floor(mins%1440/60)+'h '+mins%60+'m';
  }
  setInterval(()=>{if(!lb.hidden)countdown();},30000);
  async function render() {
    const req=++requestId;
    countdown();
    lb.querySelector('.personal').textContent='';
    for (const b of lb.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.k === kind);
    const rows = lb.querySelector('.rows');
    rows.innerHTML = `<div class="msg">${t('Загрузка…')}</div>`;
    const who = lb.querySelector('.who');
    who.textContent='';
    const want = kind;
    try {
      const { rows: list, field, local } = await leaderboard.top(kind);
      if (want !== kind || req!==requestId) return;
      const player=list.find(r=>r.uid===leaderboard.uid);
      who.textContent=t(local?'Личные рекорды (на этом устройстве или в облаке)':'Таблица Яндекс Игр');
      lb.querySelector('.personal').textContent=player?.rank?'👤 #'+player.rank:'';
      if(!list.length){rows.innerHTML=`<div class="msg">${t('Пока нет рекордов')}</div>`;return;}
      rows.innerHTML=list.map(r=>`<div class="r${r.uid===leaderboard.uid?' me':''}"><span class="n">${r.rank?medal(r.rank-1):'—'}</span><b>${esc(r.name)}</b><span>${fmt(r,field)}</span></div>`).join('');
    } catch {
      if (want === kind && req===requestId) rows.innerHTML = `<div class="msg">${t('Нет связи — таблица недоступна. Проверь интернет.')}</div>`;
    }
  }
  for (const b of lb.querySelectorAll('.tabs button')) b.onclick = () => { kind = b.dataset.k; render(); };
  lb.querySelector('.close').onclick = () => { lb.hidden = true; };
  return {open(){onOpen?.();lb.hidden=false;render();},get open_(){return !lb.hidden;}};
}
