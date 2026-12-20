// Rare, optional city moments. No meshes, physics changes, or penalty for ignoring them.
const titles = {
  wind:'💨 В Астане даже ветер спешит на работу!',
  works:'🚧 Два сезона: зима и ремонт дорог.',
  snow:'❄️ Свои приняли за школьника!',
  jam:'🚗 Пробка? Курьер быстрее!',
  winter:'🧣 Мама: «Шапку надел?»',
  rain:'☔ Зонт в Астане? Уже улетел!',
  walk:'🏙️ «Рядом» — это всего два района!',
  delivery:'📱 Клиент: «Я уже выхожу!»',
  weather:'🌤️ В Астане четыре сезона за один день.',
};
export function createCityHumor({render,reward,t=(s,...a)=>s.replace(/\{(\d)\}/g,(_,i)=>a[i]),random=Math.random}) {
  let active=null, nextAt=Infinity, lastSnow=null, pendingSnow=-Infinity, lastJump=false;
  let contextAt=Infinity, shown=0, completed=0, cachedTitle='', cachedDetail='';
  const used=new Set();
  function display(title='',detail=''){
    if(title===cachedTitle && detail===cachedDetail)return;
    cachedTitle=title;cachedDetail=detail;render(title,detail);
  }
  function reset(){
    active=null;nextAt=430+random()*230;contextAt=430;lastSnow=null;pendingSnow=-Infinity;lastJump=false;
    shown=completed=0;used.clear();display();
  }
  function stop(){active=null;display();}
  function finish(d){active=null;contextAt=d+480;nextAt=Math.max(nextAt,d+550+random()*350);display();}
  function start(kind,c){
    used.add(kind);shown++;
    const mode=kind==='winter'?'jump':kind==='jam'||kind==='walk'||kind==='rain'?'walk':kind==='delivery'?'delivery':'joke';
    active={kind,mode,left:mode==='delivery'?25:mode==='joke'?3.5:12,progress:0,deliveries:c.deliveries,amount:mode==='delivery'?700:500};
    if(kind==='snow')pendingSnow=-Infinity;
    lastJump=c.jumping;
  }
  function update(dt,c){
    if(!c.running){stop();return;}
    if(lastSnow!==null && c.snowHits>lastSnow)pendingSnow=c.d;
    lastSnow=c.snowHits;
    const jumped=c.jumping&&!lastJump;
    lastJump=c.jumping;
    if(!active){
      if(!c.canStart||c.d<Math.min(nextAt,contextAt))return;
      if(c.d<nextAt && !(c.d-pendingSnow<90&&!used.has('snow')||c.wind&&!used.has('wind')||c.works&&!used.has('works')||c.jam&&!used.has('jam')))return;
      const candidates=[];
      if(c.d-pendingSnow<90)candidates.push('snow');
      if(c.wind)candidates.push('wind');
      if(c.works)candidates.push('works');
      if(c.jam)candidates.push('jam');
      const contextual=candidates.filter(k=>!used.has(k));
      if(contextual.length)start(contextual[0],c);
      else {
        if(c.d<nextAt)return;
        if(c.winter)candidates.push('winter');
        if(c.rain)candidates.push('rain');
        if(c.deliveryGap>=100&&c.deliveryGap<=280)candidates.push('delivery');
        candidates.push('walk','weather');
        const available=candidates.filter(k=>!used.has(k));
        if(!available.length){nextAt=c.d+180;return;}
        start(available[Math.floor(random()*available.length)],c);
      }
    }
    const a=active;
    if(a.mode==='won'||a.mode==='joke'){
      a.left-=dt;
      if(a.left<=0){finish(c.d);return;}
      display(t(titles[a.kind]),a.mode==='won'?t('✓ Бонус +{0} ₸',a.amount):'');
      return;
    }
    a.left-=dt;
    if(a.mode==='jump'&&jumped)a.progress++;
    if(a.mode==='walk')a.progress=c.sidewalk?Math.min(3,a.progress+dt):0;
    const won=a.mode==='jump'?a.progress>=2:a.mode==='walk'?a.progress>=3:c.deliveries>a.deliveries;
    if(won){
      reward(a.amount);completed++;a.mode='won';a.left=2.2;
      display(t(titles[a.kind]),t('✓ Бонус +{0} ₸',a.amount));
      return;
    }
    if(a.left<=0){finish(c.d);return;}
    const time=Math.ceil(a.left);
    const detail=a.mode==='jump'?t('2 прыжка · {0}/2 · {1} с · +500 ₸',a.progress,time)
      :a.mode==='walk'?t('3 с по тротуару · {0}/3 · {1} с · +500 ₸',Math.floor(a.progress),time)
      :t('Доставь заказ · {0} с · +700 ₸',time);
    display(t(titles[a.kind]),detail);
  }
  reset();
  return {update,reset,stop,get stats(){return {shown,completed,active:active?.kind??null}}};
}
