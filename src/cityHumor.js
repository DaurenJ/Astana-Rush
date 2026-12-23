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

// A single screen-space balloon follows an existing speaker. Independent
// phrase selection keeps dialogue from changing the generated route.
const chatter={
  // Третий элемент true — реплика по рации: 📻 в облачке и щелчок рации.
  rush:[
    ['Срочно!', 'Urgent!'],
    ['Планёрка через минуту!', 'Site meeting in a minute!'],
    ['📻 Ты где?', '📻 Where are you?', true],
    ['Прораб көрмесін!', 'Hope the boss doesn’t see me!'],
    ['📻 Кран с Пиндодо пришёл. Игрушечный!', '📻 The Pinduoduo crane came. It’s a toy!', true],
    ['📻 KFC', '📻 KFC', true],
    ['Я на объект! А ты куда?', 'Off to the site! You?'],
    ['📻 Принято!', '📻 Copy that!', true],
    ['Бетон келіп қалыпты!', 'Concrete is here already!']
  ],
  plans:[
    ['📻 Принято!', '📻 Copy that!', true],
    ['Сдать вчера? Как обычно!', 'Due yesterday? As usual!'],
    ['📻 KFC', '📻 KFC', true],
    ['Сызба тағы өзгерді ме?', 'New drawings again?'],
    ['Срочно!', 'Urgent!'],
    ['Тут же стена была…', 'There was a wall here…'],
    ['📻 Ты где?', '📻 Where are you?', true],
    ['Астана ұйықтайды, мен жоқ!', 'Astana sleeps. I don’t!']
  ],
  walk:[
    ['Куда он так бежит?', 'Where’s he off to?'],
    ['Пиндодо: ждал дрон, пришёл брелок!', 'Pinduoduo: ordered a drone, got a keychain!'],
    ['Ауру ма өзі?!', 'Is he for real?!'],
    ['Он что, пешком до EXPO?', 'All the way to EXPO?!'],
    ['Пиндододан ба? Сілтемесін таста!', 'From Pinduoduo? Send me the link!'],
    ['Жел қуып келе ме?', 'Is the wind chasing him?'],
    ['Мой донер несёт!', 'That’s my doner!'],
    ['Куртка с Пиндодо. Налезла на кота!', 'Pinduoduo jacket. Fits my cat!'],
    ['Ой, мынау ұшты ғой!', 'Whoa, he’s flying!'],
    ['Даже ветер отстал!', 'Even the wind gave up!'],
    ['Карго қашан келеді?!', 'When is my cargo coming?!'],
    ['Әй, бауырым, асықпа!', 'Easy there, bro!']
  ],
  car:[
    ['Шеф, до Хан Шатыра?', 'Need a lift?'],
    ['Әй, жол бер!', 'Hey, make way!'],
    ['Он меня обогнал?!', 'Did he just pass me?!'],
    ['Чехлы с Пиндодо. Как кожа!', 'Pinduoduo seat covers. Almost leather!'],
    ['Бауырым, такси керек пе?', 'Need a taxi, bro?'],
    ['Я тоже на заказ!', 'I’m on delivery too!'],
    ['Жаяу тезірек қой!', 'Faster on foot!'],
    ['Брат, по счётчику?', 'Want the meter on?'],
    ['Мәссаған, жүйрік екен!', 'Wow, he’s quick!']
  ]
};
// Сценка раз за забег: девушка спрашивает слово, следующие прохожие гадают, әже отвечает верно.
const FEMALE=['girl','woman','schoolgirl'];
const scene=[
  {who:FEMALE,line:['Как на казахском кочерга?','What’s “fire poker” in Kazakh?']},
  {line:['Күптерме?','Kupterme?']},
  {line:['Темір таяқ па?','Iron stick?']},
  {line:['Білмеймін, әжемнен сұра!','No idea, ask my granny!'],not:['elder']},
  {who:['elder'],line:['Көсеу ғой, айналайын!','It’s “köseu”, dear!'],spare:['Көсеу ғой!','It’s “köseu”!']}
];
const replies={
  pizza:[
    ['Опоздаешь — ты уволен!', 'Late again? You’re fired!'],
    ['Пицца суымасын!', 'Keep that pizza hot!'],
    ['Кусочек не трогай. Я считал!', 'Hands off! I counted the slices!']
  ],
  doner:[
    ['Донер остынет — ты уволен!', 'Cold doner? You’re fired!'],
    ['Ащы ма? Өзің жеп көрме!', 'Spicy? No taste tests!'],
    ['Соус в пакете. Надеюсь…', 'Sauce is in the bag. I hope…']
  ],
  seller:[
    ['Опоздаешь — ты уволен!', 'Late again? You’re fired!'],
    ['Желден де жылдам бол!', 'Outrun the wind!'],
    ['Шеф сказал бегом. Буквально!', 'Boss said run. Literally!']
  ],
  client:[
    ['Ого, как быстро!', 'Wow, that was quick!'],
    ['Так быстро? Точно не с Пиндодо!', 'So fast? Not from Pinduoduo, then!'],
    ['Рақмет, бауырым!', 'Thanks, bro!'],
    ['Думал, из Китая месяц ждать!', 'Thought I’d wait a month, like from China!'],
    ['Я ещё тапки не надел!', 'I’m still barefoot!'],
    ['Мәссаған, келіп қалдың ба?', 'You’re here already?!']
  ],
  express:[
    ['Ты что, на ракете?!', 'Did you take a rocket?!'],
    ['Қытайдан да осылай келсе ғой!', 'If only China shipped this fast!'],
    ['Желден де жылдамсың!', 'Faster than the wind!'],
    ['Я только нажал «Заказать»!', 'I just hit “Order”!']
  ],
  late:[
    ['Вы что, с Китая доставляли?', 'Did you ship it from China?'],
    ['Я уже второй чай допил!', 'Already finished my second tea!'],
    ['Қытайдан жаяу келдің бе?', 'Did you walk here from China?'],
    ['Карго с Пиндодо быстрее!', 'Pinduoduo cargo is faster!'],
    ['Через Хоргос везли?', 'Did it go through Khorgos customs?'],
    ['Қайда жүрсің, бауырым?', 'Where have you been, bro?'],
    ['Ты через Алматы бежал?', 'Did you run via Almaty?']
  ],
  miss:[
    ['Эй, я здесь!', 'Hey, I’m here!'],
    ['Заказ обратно в Китай поехал?', 'Is my order going back to China?'],
    ['Әй, қайда кеттің?!', 'Hey, where are you going?!'],
    ['А заказ сам дойдёт?', 'Is my order walking here?']
  ]
};
export function createStreetTalk(node,point,english,onRadio){
  let speaker=null,actor=null,age=0,wait=0,tries=0,wantCar=false;
  // Строитель встречается редко: начинаем со случайной фразы, иначе всегда звучала бы первая.
  const cursor={walk:0,car:1,rush:Math.floor(Math.random()*chatter.rush.length),plans:Math.floor(Math.random()*chatter.plans.length)};
  let reaction=null;
  let step=0,said=0,stepAge=0,spoken=new Set();     // ход сценки
  function stop(){node.hidden=true;speaker=actor=reaction=null;}
  function reply(kind,person,left){
    if(!person)return;
    stop();
    const lines=replies[kind],i=cursor[kind]||0;
    cursor[kind]=(i+1)%lines.length;
    node.textContent=lines[i][english?1:0];
    node.dataset.kind=kind;
    node.dataset.detached='no';
    reaction={person,left,kind};
    age=0;wait=3;
  }
  function reset(){
    stop();wait=2.8;tries=0;age=0;wantCar=false;step=said=stepAge=0;spoken.clear();
  }
  function project(obj,car,camera){
    point.copy(obj.position);point.y+=car?1.68:1.93;point.project(camera);
    return Math.abs(point.x)<.95 && point.z<1 && point.z>0 && point.y<.45 && point.y>-.22;
  }
  function update(dt,allowed,walkers,obstacles,camera,w,h,speed){
    if(reaction){
      age+=dt;
      if(age>=2.15){stop();return;}
      const {left,person}=reaction;
      camera.updateMatrixWorld();
      person.getWorldPosition(point);point.y+=1.98;point.project(camera);
      const attached=age<1 && person.visible && point.z>0 && point.z<1 && Math.abs(point.x)<1;
      const x=attached?(1+point.x)*.5:(left ? .21 : .79);
      const edge=Math.max(.025,Math.min(.595,x-.19));
      const y=attached?Math.max(.39,Math.min(.54,(1-point.y)*.5)):.43;
      node.hidden=false;
      node.dataset.detached=attached?'no':'yes';
      node.style.setProperty('--tip',Math.max(14,Math.min(86,(x-edge)*100/.38)).toFixed(1)+'%');
      node.style.transform='translate3d('+Math.round(edge*w)+'px,'+Math.round(y*h)+'px,0) translateY(-100%)';
      node.style.opacity=String(Math.min(1,age*10,(2.15-age)*6));
      return;
    }
    if(!allowed){stop();wait=Math.max(wait,1);return;}
    wait-=dt;
    // сценка начинается после двух обычных реплик; если нужный человек долго не встречается, не ждём
    const act=said>=2?scene[step]:null, waiting=!!act;
    if(waiting && (stepAge+=dt)>(step?40:16)){if(step)step=scene.length;else said=stepAge=0;return;}
    for(const w of walkers)if(w.obj.userData.spoke && !w.obj.visible)w.obj.userData.spoke=false;
    // строителю пауза между чужими репликами короче: его фразы короткие, а встреча редкая
    const site=!waiting && !speaker && wait>0 && wait<5.5 && walkers.some(w=>w.obj.visible && w.obj.userData.job && !w.obj.userData.spoke);
    if(!speaker && wait>0 && !site)return;
    camera.updateMatrixWorld();
    if(!speaker){
      if(!site){wait=.24;tries++;}
      for(let pass=-1;pass<(site?0:tries<5?1:2) && !speaker;pass++){
        const car=pass<0||waiting?false:pass===0?wantCar:!wantCar;
        for(const entry of car?obstacles:walkers){
          if(pass===-1 && (!entry.obj.userData.job || entry.obj.userData.spoke))continue;
          if(car && (entry.type!=='car'||!entry.k||entry.taxiWeave))continue;
          const obj=entry.obj,z=-obj.position.z;
          if(!obj.visible || z<(car && entry.k>0?40:25) || z>55 || !project(obj,car,camera))continue;
          if(Math.abs(point.x)<.13 || z<(obj.userData.job?speed*1.1+3:speed*(car?1+entry.k:1.1)*1.35+9))continue;
          const who=obj.userData.person;
          const free=!car && !obj.userData.job && who && !spoken.has(obj);
          const fits=act && free && (!act.who||act.who.includes(who)) && !act.not?.includes(who);
          const spare=act?.spare && free && stepAge>14;
          if(waiting && !fits && !spare)continue;
          tries=0;
          actor=entry;speaker=obj;age=0;wantCar=!car;
          const kind=car?'car':obj.userData.job||'walk',lines=chatter[kind];
          const line=fits?act.line:spare?act.spare:lines[cursor[kind]%lines.length];
          node.textContent=line[english?1:0];
          if(line[2])onRadio?.();
          if(obj.userData.job)obj.userData.spoke=true;       // одна реплика за встречу
          // Cycle through every line before repeating a punchline.
          const inScene=fits||spare;
          if(inScene){step++;stepAge=0;spoken.add(obj);}
          else{cursor[kind]++;said++;}
          node.dataset.detached="no";node.dataset.kind=kind;node.hidden=false;
          wait=inScene&&step<scene.length?2.6:6.5+(cursor[kind]%4)*.75;
          break;
        }
      }
    }
    if(!speaker)return;
    age+=dt;
    const car=node.dataset.kind==='car';
    if(age>2.15){stop();return;}
    if(node.dataset.detached==='yes' || actor.obj!==speaker || !speaker.visible || speaker.position.z>-4 ||
       (car && !obstacles.includes(actor)) || !project(speaker,car,camera)){
      node.dataset.detached='yes';
      node.style.opacity=String(Math.min(1,Math.max(0,(1.7-age)*6)));
      if(age>=1.7)stop();
      return;
    }
    const x=(1+point.x)*.5,y=(1-point.y)*.5;
    // облачко строителя шире (38% кадра против 32%) — не даём ему выйти за правый край
    const wide=speaker.userData.job?.38:.32;
    const left=x<.5,edge=left?Math.max(.01,Math.min(.15,x-.16)):Math.max(.53,Math.min(.99-wide,x-.16));
    node.style.setProperty('--tip',Math.max(14,Math.min(86,(x-edge)*100/wide)).toFixed(1)+'%');
    node.style.transform='translate3d('+Math.round(edge*w)+'px,'+Math.round(y*h-8)+'px,0) translateY(-100%)';
    node.style.opacity=String(Math.min(1,age*9,(2.15-age)*6));
  }
  reset();
  return {reset,stop,update,reply};
}
