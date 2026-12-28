// Окна таблицы рекордов: сама таблица (3 вкладки) и вопрос «Как тебя записать?»
import { t, th } from './i18n.js';
import { leaderboard, cleanName } from './leaderboard.js';
import { cities, TEAMS, teamName, teamNote } from './cities.js';
import { shareCity } from './share.js';

const css = `
#lb, #lbName, #cityPick { position: absolute; inset: 0; z-index: 9; display: grid; place-items: center; background: rgba(8, 24, 44, .62); }
#lb[hidden], #lbName[hidden], #cityPick[hidden] { display: none; }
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
#lb .tabs { gap: 2px; }
#lb .tabs button { flex: 1 1 auto; font-size: 12px; letter-spacing: -.02em; padding: 4px 3px; min-width: 0; white-space: nowrap; }
#lb .r b small { display: block; font-size: 12px; font-weight: 600; color: #6b7a8c; }
#lb .call { display: block; width: 100%; min-height: 44px; margin-top: 10px; border: 0; border-radius: 12px; background: #19a6dc; color: #fff; font: inherit; font-weight: 800; font-size: 14px; cursor: pointer; }
#lb .call[hidden] { display: none; }
#cityPick p { margin: 0 0 10px; color: #4a5d75; font-size: 14px; text-align: center; }
#cityPick .panel { touch-action: pan-y; overscroll-behavior: contain; }
#cityPick .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
#cityPick .grid button { min-height: 46px; padding: 4px; border: 2px solid #dbe4ec; border-radius: 12px; background: #f6f9fc; color: #10233d; font: inherit; font-weight: 800; font-size: 14px; line-height: 1.15; cursor: pointer; }
#cityPick .grid button.on { border-color: #f6c21c; background: #fff6cf; }
#cityPick .grid small { display: block; font-size: 11.5px; font-weight: 600; color: #6b7a8c; }
#cityPick .skip { display: block; margin: 8px auto 0; min-height: 44px; border: 0; background: none; color: #0b7fae; font: inherit; font-weight: 800; text-decoration: underline; cursor: pointer; }
#oRank { margin: 6px 0 0; font-weight: 800; font-size: 15px; color: #b37400; }
`;

export function createLeaderboardUI(root, { onOpen } = {}) {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };

  const lb = el(`<div id="lb" hidden><div class="panel"><h2>${th('Рекорды')}</h2>
    <div class="tabs"><button type="button" data-k="dist" class="on">${th('Дистанция')}</button><button type="button" data-k="earn">${th('Заработок')}</button><button type="button" data-k="week">${th('Неделя')}</button><button type="button" data-k="city">${th('Города')}</button></div><p class="raceInfo"></p><p class="raceInfo personal"></p>
    <div class="rows"></div><p class="who"></p><button class="call" type="button" hidden>${th('Позвать земляков')}</button><button class="close" type="button">${th('ГОТОВО')}</button></div></div>`);
  const nm = el(`<div id="lbName" hidden role="dialog" aria-modal="true" aria-labelledby="lbPrompt"><div class="panel"><h2 id="lbPrompt">${t('Как тебя записать в таблицу?')}</h2>
    <p>${t('Любое имя — без регистрации. Его увидят другие игроки.')}</p>
    <input aria-labelledby="lbPrompt" type="text" maxlength="16" autocomplete="nickname" enterkeyhint="done" placeholder="${t('Например, Astana_Boss')}">
    <div class="err" role="alert"></div><button class="close" type="button">${th('СОХРАНИТЬ')}</button><button class="skip" type="button">${t('Не участвовать')}</button></div></div>`);
  const pick = el(`<div id="cityPick" hidden role="dialog" aria-modal="true" aria-labelledby="cityPrompt"><div class="panel"><h2 id="cityPrompt">${th('Из какого ты города?')}</h2>
    <p>${t('Твои метры пойдут в счёт города. Кто победит на этой неделе?')}</p><div class="grid"></div><button class="skip" type="button">${t('Позже')}</button></div></div>`);
  for (const id of Object.keys(TEAMS)) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; b.textContent = teamName(id);
    if (teamNote(id)) { const s = document.createElement('small'); s.lang = 'ru'; s.textContent = teamNote(id); b.append(s); }
    b.onclick = () => {                                  // не держим игрока, если сеть медленная
      const sent = cities.choose(id).catch(() => {});
      pick.hidden = true;
      Promise.race([sent, new Promise((r) => setTimeout(r, 2500))]).then(() => closeCity(true));
    };
    pick.querySelector('.grid').append(b);
  }
  root.append(lb, nm, pick);
  for (const p of [lb, nm, pick]) p.addEventListener('pointerdown', (e) => e.stopPropagation());

  let kind = 'dist';
  const fmt = (r, field) => field === 'earn' ? r.earn.toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ₸' : r.dist.toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ' + t('м');
  const medal = (i) => ['🥇', '🥈', '🥉'][i] || String(i + 1);
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let requestId=0;
  function countdown(){
    const info=lb.querySelector('.raceInfo');
    if(kind!=='week' && kind!=='city'){info.textContent='';return;}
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
    lb.querySelector('.call').hidden = kind !== 'city' || !cities.id;
    if (kind === 'city') return renderCities(rows, who, req);
    who.innerHTML = leaderboard.name
      ? `${t('Ты в таблице как')} <b>${esc(leaderboard.name)}</b> · <button type="button" data-a="rename">${t('сменить имя')}</button>`
      : `<button type="button" data-a="rename">${t('Участвовать в таблице')}</button>`;
    const want = kind;
    try {
      const { rows: list, me, field } = await leaderboard.top(kind);
      if (want !== kind || req!==requestId) return;
      const index=list.findIndex(r=>r.mine);
      const rank=index>=0?index+1:me?.rank;
      lb.querySelector('.personal').textContent=rank?'👤 #'+rank:'';
      if (!list.length) { rows.innerHTML = `<div class="msg">${t('Пока пусто — стань первым!')}</div>`; return; }
      rows.innerHTML = list.map((r, i) => `<div class="r${i<3?' podium':''}${r.mine ? ' me' : ''}"><span class="n">${medal(i)}</span><b>${esc(r.name)}</b><span>${fmt(r, field)}</span></div>`).join('')
        + (me ? `<div class="gap">…</div><div class="r me"><span class="n">${me.rank ?? '—'}</span><b>${esc(me.name)}</b><span>${fmt(me, field)}</span></div>` : '');
    } catch {
      if (want === kind && req===requestId) rows.innerHTML = `<div class="msg">${t('Нет связи — таблица недоступна. Проверь интернет.')}</div>`;
    }
  }
  async function renderCities(rows, who, req) {
    who.innerHTML = cities.id
      ? `${t('Твой город')}: <b>${teamName(cities.id)}</b> · <button type="button" data-a="city">${t('сменить')}</button>`
      : `<button type="button" data-a="city">${t('Выбрать свой город')}</button>`;
    try {
      const list = (await cities.table()).filter((r) => r.dist > 0 || r.id === cities.id);
      if (req !== requestId) return;
      if (!list.length) { rows.innerHTML = `<div class="msg">${t('Неделя только началась — принеси городу первые метры!')}</div>`; return; }
      rows.innerHTML = list.map((r, i) => `<div class="r${i < 3 && r.dist ? ' podium' : ''}${r.id === cities.id ? ' me' : ''}"><span class="n">${r.dist ? medal(i) : '—'}</span><b>${teamName(r.id)}<small>${t('Игроков: {0}', r.players)}</small></b><span>${(r.dist / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} ${t('км')}</span></div>`).join('');
    } catch {
      if (req === requestId) rows.innerHTML = `<div class="msg">${t('Нет связи — таблица недоступна. Проверь интернет.')}</div>`;
    }
  }
  lb.querySelector('.call').onclick = () => { if (cities.id) shareCity(teamName(cities.id)); };
  // выбор города: промис true — выбран, false — позже
  let resolveCity = null;
  function askCity() {
    for (const b of pick.querySelectorAll('.grid button')) b.classList.toggle('on', b.dataset.id === cities.id);
    pick.hidden = false; pick.querySelector('.panel').scrollTop = 0;
    return new Promise((r) => { resolveCity = r; });
  }
  function closeCity(ok) { pick.hidden = true; resolveCity?.(ok); resolveCity = null; }
  pick.querySelector('.skip').onclick = () => { cities.skip(); closeCity(false); };
  for (const b of lb.querySelectorAll('.tabs button')) b.onclick = () => { kind = b.dataset.k; render(); };
  lb.querySelector('.close').onclick = () => { lb.hidden = true; };
  lb.querySelector('.who').addEventListener('click', (e) => { if (e.target.dataset.a === 'city') { askCity().then(render); return; } if (e.target.dataset.a === 'rename') askName().then((ok) => { if (ok) leaderboard.submit().catch(() => {}).then(render); else render(); }); });

  // вопрос имени: промис true — имя сохранено, false — отказ
  let resolveName = null;
  function askName() {
    const inp = nm.querySelector('input');
    inp.value = leaderboard.name; nm.querySelector('.err').textContent = '';
    nm.querySelector('.skip').textContent = leaderboard.name ? t('Отмена') : t('Не участвовать');
    nm.hidden = false;
    inp.focus();
    return new Promise((r) => { resolveName = r; });
  }
  function closeName(ok) { nm.querySelector('input').blur?.(); nm.hidden = true; resolveName?.(ok); resolveName = null; }
  nm.querySelector('.close').onclick = () => {
    const c = cleanName(nm.querySelector('input').value);
    if (!c.ok) { nm.querySelector('.err').textContent = c.why === 'bad' ? t('Это имя нельзя — выбери другое') : t('Впиши имя'); return; }
    leaderboard.setName(c.name); closeName(true);
  };
  nm.querySelector('input').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') nm.querySelector('.close').click(); });
  nm.querySelector('.skip').onclick = () => { if (!leaderboard.name) leaderboard.decline(); closeName(false); };

  return {
    open(k) { if (k) kind = k; onOpen?.(); lb.hidden = false; render(); },
    askName, askCity,
    get open_() { return !lb.hidden || !nm.hidden || !pick.hidden; },
  };
}
