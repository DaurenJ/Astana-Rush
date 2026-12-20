// Loading screen leaderboard: starts in parallel with game modules, no auth,
// and never delays loading even when Firestore or the connection is unavailable.
import {cachedTop5,loadTop5} from './leaderboard.js';
import {t} from './i18n.js';

export async function showLoadingTop(root=document.getElementById('loadingTop')){
  if(!root)return;
  const title=root.querySelector('h2'),list=root.querySelector('ol'),status=root.querySelector('p');
  title.textContent='🏆 '+t('Топ-5 · Дистанция');
  const setStatus=text=>{status.textContent=text;status.hidden=!text;};
  function paint(rows,cached=false){
    if(!root.isConnected)return;
    list.replaceChildren();
    for(const [i,row] of rows.entries()){
      const li=document.createElement('li'),rank=document.createElement('span'),name=document.createElement('b'),distance=document.createElement('span');
      rank.textContent=String(i+1);name.textContent=row.name;
      distance.textContent=row.dist.toLocaleString('ru-RU')+' '+t('м');
      li.append(rank,name,distance);list.append(li);
    }
    setStatus(rows.length?(cached?t('Последний сохранённый рейтинг'):''):t('Пока нет результатов'));
  }
  const saved=cachedTop5();
  if(saved)paint(saved,true);else setStatus(t('Рейтинг загружается…'));
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),4500);
  try{
    const rows=await loadTop5(controller.signal);
    paint(rows);
  }catch{
    if(!saved && root.isConnected)setStatus(t('Рейтинг пока недоступен'));
  }finally{clearTimeout(timeout);}
}
