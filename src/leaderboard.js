import { platform } from './platform.js';
import { t } from './i18n.js';
const KEY='astanaRush.yg.lb';
let S={};try{S=JSON.parse(platform.readSave(KEY)||'{}');}catch{}
const count=n=>Number.isFinite(n)?Math.max(0,Math.floor(n)):0;
export function weekId(d = new Date()) {
  const x = new Date(d.getTime() + 5 * 3600e3);
  const day = (x.getUTCDay() + 6) % 7;
  x.setUTCDate(x.getUTCDate() - day + 3);
  const y = x.getUTCFullYear(), jan4 = new Date(Date.UTC(y, 0, 4));
  const w = 1 + Math.round(((x - jan4) / 864e5 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}


const nameFor=k=>k==='earn'?'earnings':'distance';
let submitted={};
export const leaderboard={
  get uid(){return platform.uid;},
  record(d,e){const w=weekId();S.dist=Math.max(count(S.dist),count(d));S.earn=Math.max(count(S.earn),count(e));if(S.week!==w){S.week=w;S.weekDist=0;}S.weekDist=Math.max(count(S.weekDist),count(d));platform.writeSave(KEY,JSON.stringify(S));},
  async submit(){
    if(!platform.authorized||!platform.sdk?.leaderboards)return;
    const lb=platform.sdk.leaderboards;
    for(const k of ['dist','earn']){const n=count(S[k]);if(n>count(submitted[k]))try{await lb.setScore(nameFor(k),n);submitted[k]=n;}catch{}}
    try{return (await lb.getPlayerEntry('distance'))?.rank;}catch{}
  },
  async top(k){
    const field=k==='earn'?'earn':'dist', n=k==='week'?(S.week===weekId()?count(S.weekDist):0):count(S[field]);
    const local=()=>({rows:n?[{uid:platform.uid,name:t('Твой рекорд'),[field]:n}]:[],field,local:true});
    if(k==='week'||!platform.sdk?.leaderboards)return local();
    try{
      const res=await platform.sdk.leaderboards.getEntries(nameFor(k),{quantityTop:10,includeUser:platform.authorized,quantityAround:1});
      const rows=(res.entries||[]).map(e=>({rank:e.rank,uid:e.player?.uniqueID||'',name:e.player?.publicName||t('Игрок'),[field]:count(e.score)}));
      return {rows,field,local:false};
    }catch{return local();}
  }
};
