// Экраны меню: магазин прокачки и ежедневные задания. Простые HTML-панели поверх игры.
import { progress, UPGRADES } from './progress.js';
import { t, th } from './i18n.js';
import { OUTFITS, swatch } from './outfits.js';

const css = `
#shop, #missions { position: absolute; inset: 0; z-index: 9; display: grid; place-items: center; background: rgba(8, 24, 44, .62); }
#shop[hidden], #missions[hidden] { display: none; }
.panel { width: min(92%, 380px); max-height: 88%; overflow: auto; padding: 18px 16px 14px; border-radius: 22px; background: #fff; color: #10233d;
  box-shadow: 0 10px 30px rgba(0,0,0,.3); font-family: inherit; }
.panel h2 { margin: 0 0 2px; font-size: 22px; font-weight: 900; text-align: center; }
.panel .wal { margin: 0 0 12px; text-align: center; font-weight: 800; color: #0d7a4a; font-size: 17px; }
.up { display: grid; grid-template-columns: 34px 1fr auto; gap: 4px 10px; align-items: center; padding: 10px 4px; border-top: 1px solid #e6ecf2; }
.up .ic { font-size: 26px; text-align: center; grid-row: span 2; }
.up b { font-size: 15px; }
.up small { font-size: 12.5px; color: #4a5d75; }
.up .lv { display: flex; gap: 3px; margin-top: 3px; }
.up .lv i { width: 14px; height: 6px; border-radius: 3px; background: #d9e1ea; }
.up .lv i.on { background: #f6c21c; }
.up button, .mis button, .panel .close { border: 0; border-radius: 12px; font: inherit; font-weight: 800; cursor: pointer; }
.up button { grid-row: span 2; min-width: 96px; padding: 9px 8px; background: #19a6dc; color: #fff; font-size: 13px; line-height: 1.15; }
.up button:disabled { background: #c9d3dd; color: #6b7a8c; }
.up button.max { background: #2fae68; }
.panel .close { display: block; width: 100%; margin-top: 12px; min-height: 46px; background: #f6c21c; color: #0d3a63; font-size: 16px; }
.mis { padding: 10px 4px; border-top: 1px solid #e6ecf2; }
.mis p { margin: 0 0 6px; font-weight: 700; font-size: 14.5px; }
.mis .bar { height: 9px; border-radius: 5px; background: #e3e9f0; overflow: hidden; }
.mis .bar i { display: block; height: 100%; background: #19a6dc; border-radius: 5px; }
.mis.done .bar i { background: #2fae68; }
.mis .row { display: flex; justify-content: space-between; margin-top: 4px; font-size: 12.5px; color: #4a5d75; }
.mis.done p::after { content: ' ✓'; color: #2fae68; }
.tabs { display: flex; gap: 6px; margin: 0 0 8px; padding: 4px; border-radius: 14px; background: #eef2f6; }
.tabs button { flex: 1; min-height: 40px; border: 0; border-radius: 11px; background: none; color: #4a5d75; font: inherit; font-weight: 800; font-size: 14px; cursor: pointer; }
.tabs button.on { background: #fff; color: #0d3a63; box-shadow: 0 1px 4px rgba(0,0,0,.12); }
.sw { display: flex; width: 34px; height: 34px; border-radius: 50%; overflow: hidden; grid-row: span 2; border: 2px solid #fff; box-shadow: 0 0 0 1px #c9d3dd; }
.sw i { flex: 1; }
.up button.wear { background: #2fae68; }
.up button.worn { background: #e6f6ec; color: #1f8a50; }
#menuWallet { margin: 8px 0 0; font-weight: 800; font-size: 16px; color: #ffe27a; text-shadow: 0 1px 2px rgba(0,0,0,.35); }
.menuBtns { display: flex; gap: 8px; width: min(92%, 380px); margin-bottom: 12px; pointer-events: auto; }
.menuBtns button { flex: 1; min-width: 0; min-height: 48px; padding: 4px 6px; border: 0; border-radius: 16px; background: rgba(255,255,255,.92); color: #0d3a63; font: inherit; font-weight: 800; font-size: 14px; line-height: 1.15; cursor: pointer; }
.menuBtns button .dot { display: inline-block; min-width: 18px; margin-left: 4px; padding: 0 5px; border-radius: 9px; background: #e0453a; color: #fff; font-size: 12px; }
#oWallet { margin: 10px 0 0; padding: 8px; border-radius: 12px; background: #eaf8f0; color: #0d7a4a; font-weight: 800; font-size: 15px; }
#oMissions { margin: 6px 0 0; font-size: 13px; color: #0d7a4a; font-weight: 700; }
:is(#shop,#missions) .careerHead {padding:13px 14px;background:linear-gradient(125deg,#07233e,#09516a);color:white;border-radius:16px;font-size:13px;line-height:1.55}
:is(#shop,#missions) .careerHead b {font-size:17px;color:#ffe078}
:is(#shop,#missions) .careerHead progress {display:block;width:100%;height:12px;accent-color:#00cdb2;margin:6px 0}
:is(#shop,#missions) .careerRow {display:flex;align-items:center;justify-content:space-between;gap:6px;border-bottom:1px solid #deebf3;padding:7px 2px;font-size:var(--body)}
:is(#shop,#missions) .careerRow :last-child {text-align:right}
:is(#shop,#missions) .careerRule {color:#395775;font-size:var(--caption);text-align:center}
#shop .careerSection {margin:7px 0;border:1px solid #d8e7f2;border-radius:12px;padding:0 10px}
#shop .careerSection summary {padding:13px 0;cursor:pointer;font-weight:800;color:#123957}
#shop .careerSection .careerRow {font-size:var(--caption)}
#toMenu { width: 100%; min-height: 46px; margin-top: 8px; border: 0; border-radius: 14px; background: #eef2f6; color: #0d3a63; font: inherit; font-weight: 800; font-size: 15px; cursor: pointer; }
`;

export function createShop(root, { onUpgrade, onWear } = {}) {
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };

  const shop = el(`<div id="shop" hidden><div class="panel"><h2>${th('Магазин')}</h2><p class="wal"></p><div class="tabs"><button type="button" data-tab="up" class="on">${th('⬆ Прокачка')}</button><button type="button" data-tab="wear">${th('👕 Гардероб')}</button><button type="button" data-tab="profile">${th('Профиль')}</button></div><div class="list"></div><button class="close" type="button">${th('ГОТОВО')}</button></div></div>`);
  const mis = el(`<div id="missions" hidden><div class="panel"><h2>${th('Задания')}</h2><p class="wal"></p><div class="tabs"><button type="button" data-period="day">${th('Сегодня')}</button><button type="button" data-period="week">${th('📅 Неделя')}</button></div><div class="list"></div><button class="close" type="button">${th('ПОНЯТНО')}</button></div></div>`);
  root.append(shop, mis);

  let tab = 'up';
  for (const b of shop.querySelectorAll('.tabs button')) b.onclick = () => { tab = b.dataset.tab; renderShop(); };
  function careerSections(list){
    const badges=progress.medals||[], runs=progress.history||[];
    const labels={meters:'Дистанция',deliveries:'Доставки',chain:'Лучшая серия',express:'Срочные',vip:'VIP'};
    const section=(title,count)=>{
      const d=el('<details class="careerSection"><summary>'+t(title)+' · '+count+'</summary></details>');
      list.appendChild(d);
      return d;
    };
    const award=section('Медали',badges.filter(b=>b.done).length+'/'+badges.length);
    for(const b of badges){
      const row=el('<div class="mis"><p>'+b.icon+' '+th(b.name)+'</p><div class="row"><span>'+t(labels[b.key])+'</span><b></b></div></div>');
      row.querySelector('b').textContent=(b.done?'✓ ':'')+b.have+' / '+b.goal+(b.key==='meters'?' '+t('м'):'');
      award.appendChild(row);
    }
    const history=section('История',runs.length+'/10');
    history.appendChild(el('<p class="careerRule">'+th(runs.length?'Дистанция · доставки · заработок без наград':'Заверши первый забег')+'</p>'));
    for(const r of runs){
      const date=new Date(r.date);
      const row=el('<div class="careerRow"><span></span><b></b></div>');
      row.firstChild.textContent=date.toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'})+' '+date.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
      row.lastChild.textContent=(r.record?'🏆 ':'')+r.meters+' '+t('м')+' · 📦 '+r.deliveries+' · '+progress.fmt(r.gain);
      history.appendChild(row);
    }
  }
  function renderCareer(list){
    const c=progress.career;
    const fmt=n=>n.toLocaleString('ru-RU');
    const pct=100*(c.xp-c.start)/(c.next-c.start);
    const head=el('<section class="careerHead"></section>');
    head.innerHTML='<b>LVL '+c.level+' · '+th(c.title)+'</b>'+
      '<progress max="100" value="'+pct+'"></progress>'+
      '<div>'+fmt(c.xp)+' / '+fmt(c.next)+' XP</div>'+
      '<div>LVL '+(c.level+1)+' · +'+progress.fmt(1000*(c.level+1))+'</div>'+
      (c.nextTitle?'<small>LVL '+c.nextTitle[0]+' → '+t(c.nextTitle[1])+'</small>':'');
    list.appendChild(head);
    careerSections(list);
    const rows=[
      ['Забеги',fmt(c.runs)],['Дистанция',fmt(c.meters)+' '+t('м')],
      ['Доставки',fmt(c.deliveries)],['Срочные',fmt(c.express)],['VIP',fmt(c.vip)],
      ['Лучшая серия',fmt(c.chain)],['Заработано',progress.fmt(c.earned)]
    ];
    for(const [key,value] of rows){
      const row=el('<div class="careerRow"><span>'+th(key)+'</span><b></b></div>');
      row.lastChild.textContent=value;
      list.appendChild(row);
    }
    list.appendChild(el('<p class="careerRule">'+th('20 м = 1 XP · доставка = 50 XP · 100 ₸ = 1 XP')+'</p>'));
    for(const o of OUTFITS.filter(o=>o.goal)){
      const row=el('<div class="careerRow"><b>'+t(o.name)+'</b><span>'+th(o.goal)+'</span></div>');
      row.firstChild.prepend(progress.owns(o.id)?'✓ ':'🔒 ');
      list.appendChild(row);
    }
  }
  function renderWardrobe(list) {
    for (const o of OUTFITS) {
      const own = progress.owns(o.id), worn = progress.outfit === o.id;
      const c = swatch(o);
      const row = el(`<div class="up"><span class="sw"><i style="background:${c[0]}"></i><i style="background:${c[1]}"></i><i style="background:${c[2]}"></i></span><b>${t(o.name)}</b><button type="button"></button><div><small>${o.goal ? th(o.goal) : o.price ? progress.fmt(o.price) : t('стандартная форма')}</small></div></div>`);
      const b = row.querySelector('button');
      if (worn) { b.textContent = t('Надето ✓'); b.className = 'worn'; b.disabled = true; }
      else if (own) { b.textContent = t('Надеть'); b.className = 'wear'; b.onclick = () => { if (progress.wear(o.id)) { onWear?.(o.id); renderShop(); } }; }
      else if(o.goal) { b.disabled=true; b.textContent='🔒'; b.setAttribute('aria-label',t(o.goal)); }
      else {
        b.innerHTML = t('Купить') + '<br>' + progress.fmt(o.price);
        b.disabled = progress.wallet < o.price;
        b.onclick = () => { if (progress.buyOutfit(o.id, o.price)) { onWear?.(o.id); renderShop(); } };
      }
      list.appendChild(row);
    }
    list.appendChild(el(`<p style="margin:10px 4px 0;font-size:12px;color:#6b7a8c">${t('Подбирай 👕 на дороге — переоденешься прямо на бегу до конца забега.')}</p>`));
  }
  function renderShop() {
    shop.querySelector('.wal').textContent = t('Кошелёк: {0}', progress.fmt(progress.wallet));
    for (const b of shop.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.tab === tab);
    const list = shop.querySelector('.list'); list.innerHTML = '';
    shop.querySelector('h2').innerHTML=th(tab==='profile'?'Профиль':'Магазин');
    if(tab==='profile'){renderCareer(list);return;}
    if (tab === 'wear') { renderWardrobe(list); return; }
    for (const [id, u] of Object.entries(UPGRADES)) {
      const lv = progress.level(id), p = progress.nextPrice(id);
      const row = el(`<div class="up"><div class="ic">${u.icon}</div><b>${t(u.name)}</b><button type="button"></button><div><small>${u.text(u.value(lv))}${p !== null ? ' → ' + u.value(lv + 1) + ' ' + t(u.unit) : ''}</small><div class="lv">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div></div></div>`);
      const b = row.querySelector('button');
      if (p === null) { b.textContent = t('МАКС.'); b.className = 'max'; b.disabled = true; }
      else {
        b.innerHTML = t('Улучшить') + '<br>' + progress.fmt(p);
        b.disabled = progress.wallet < p;
        b.onclick = () => { if (progress.buy(id)) { onUpgrade?.(id); renderShop(); } };
      }
      list.appendChild(row);
    }
  }
  let period='day';
  const periodButtons=mis.querySelectorAll('[data-period]');
  for(const b of periodButtons)b.onclick=()=>{
    period=b.dataset.period;
    renderMissions();
    mis.querySelector('.panel').scrollTop=0;
  };
  function renderWeekly(list){
    const w=progress.weekly;
    const head=el('<div class="careerHead"></div>');
    head.innerHTML='<b>'+w.done+'/'+w.goals.length+' · '+(w.complete?'✓ ':'+')+progress.fmt(w.extra)+'</b><div>'+th('Бонус за все цели недели')+'</div>';
    list.appendChild(head);
    for(const m of w.goals){
      const row=el('<div class="mis'+(m.done?' done':'')+'"><p>'+th(m.label,m.goal.toLocaleString('ru-RU'))+'</p><div class="bar"><i></i></div><div class="row"><span></span><span></span></div></div>');
      row.querySelector('i').style.width=100*m.have/m.goal+'%';
      row.querySelector('.row span').textContent=m.have.toLocaleString('ru-RU')+' / '+m.goal.toLocaleString('ru-RU');
      row.querySelector('.row span:last-child').textContent=(m.done?'✓ ':'+')+progress.fmt(m.reward);
      list.appendChild(row);
    }
    list.appendChild(el('<p class="careerRule">'+th('Награды после забега. Сброс в понедельник, 00:00 по Астане.')+'</p>'));
  }
  function renderMissions() {
    for(const b of periodButtons){
      const active=b.dataset.period===period;
      b.classList.toggle('on',active);
      b.setAttribute('aria-pressed',String(active));
    }
    mis.querySelector('.wal').textContent = t('Кошелёк: {0}', progress.fmt(progress.wallet));
    const list = mis.querySelector('.list'); list.innerHTML = '';
    if(period==='week'){renderWeekly(list);return;}
    const daily=el('<div class="mis"><p>🎁 Daily · 300 m</p><div class="row"><span>🔥 '+progress.dailyStreak+'/7</span><span></span></div></div>');
    daily.querySelector('.row span:last-child').textContent=progress.dailyClaimed ? '✓' : '+'+progress.fmt(progress.dailyReward);
    list.appendChild(daily);
    list.appendChild(el('<div class="mis"><p>3/3 ✓ · +5 000 ₸</p></div>'));
    for (const m of progress.missions) {
      const k = Math.min(1, m.have / m.goal);
      list.appendChild(el(`<div class="mis${m.done ? ' done' : ''}"><p>${m.text}</p><div class="bar"><i style="width:${(k * 100).toFixed(0)}%"></i></div><div class="row"><span>${m.done ? t('выполнено') : Math.floor(m.have).toLocaleString('ru-RU') + ' / ' + m.goal.toLocaleString('ru-RU')}</span><span>${t('награда {0}', progress.fmt(m.reward))}</span></div></div>`));
    }
    list.appendChild(el(`<p style="margin:10px 4px 0;font-size:12px;color:#6b7a8c">${t('Новые задания — каждый день. Награда сразу идёт в кошелёк.')}</p>`));
  }
  shop.querySelector('.close').onclick = () => { shop.hidden = true; };
  mis.querySelector('.close').onclick = () => { mis.hidden = true; };
  progress.onChange(() => { if (!shop.hidden) renderShop(); if (!mis.hidden) renderMissions(); });

  return {
    openShop(section) { tab=section || (tab==='profile'?'up':tab); renderShop(); shop.hidden = false; shop.querySelector('.panel').scrollTop=0; },
    openMissions() { renderMissions(); mis.hidden = false; mis.querySelector('.panel').scrollTop=0; },
    get open() { return !shop.hidden || !mis.hidden; },
  };
}
