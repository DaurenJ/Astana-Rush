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
    active=null;nextAt=900+random()*500;contextAt=700;lastSnow=null;pendingSnow=-Infinity;lastJump=false;
    shown=completed=0;used.clear();display();
  }
  function stop(){active=null;display();}
  function finish(d){active=null;contextAt=d+1300;nextAt=Math.max(nextAt,d+1500+random()*700);display();}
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
// Говорят как в жизни: казахский и русский в одной фразе; әже в сценке — чисто по-казахски.
const chatter={
  // Третий элемент true — реплика по рации: 📻 в облачке и щелчок рации.
  rush:[
    ['Срочно керек!', 'Urgent!'],
    ['Планёрка бір минуттан кейін!', 'Site meeting in a minute!'],
    ['📻 Қайдасың, приём?', '📻 Where are you?', true],
    ['Тихо, прораб көрмесін!', 'Hope the boss doesn’t see me!'],
    ['📻 Пиндододан кран келді. Игрушечный!', '📻 The Pinduoduo crane came. It’s a toy!', true],
    ['📻 KFC', '📻 KFC', true],
    ['Мен объектіге! А ты куда?', 'Off to the site! You?'],
    ['📻 Принято!', '📻 Copy that!', true],
    ['Бетон келіп қалыпты, бегом!', 'Concrete is here already!']
  ],
  plans:[
    ['📻 Принято!', '📻 Copy that!', true],
    ['Кеше сдать керек пе? Как обычно!', 'Due yesterday? As usual!'],
    ['📻 KFC', '📻 KFC', true],
    ['Чертёж тағы өзгерді ме?!', 'New drawings again?'],
    ['Срочно керек!', 'Urgent!'],
    ['Осы жерде стена была ғой…', 'There was a wall here…'],
    ['📻 Қайдасың, приём?', '📻 Where are you?', true],
    ['Астана ұйықтайды, а я — жоқ!', 'Astana sleeps. I don’t!']
  ],
  walk:[
    ['Қара, куда он так бежит?', 'Where’s he off to?'],
    ['Пиндодо: дрон күттім, пришёл брелок!', 'Pinduoduo: ordered a drone, got a keychain!'],
    ['Ауру ма өзі?!', 'Is he for real?!'],
    ['Мынау что, EXPO-ға пешком?', 'All the way to EXPO?!'],
    ['Пиндододан ба? Ссылкасын скинь!', 'From Pinduoduo? Send me the link!'],
    ['Оны ветер қуып келе ме?', 'Is the wind chasing him?'],
    ['О, менің донерімді несёт!', 'That’s my doner!'],
    ['Куртка Пиндододан. Мысыққа как раз!', 'Pinduoduo jacket. Fits my cat!'],
    ['Ой, мынау вообще ұшты ғой!', 'Whoa, he’s flying!'],
    ['Қарашы, даже жел отстал!', 'Even the wind gave up!'],
    ['Карго қашан келеді вообще?!', 'When is my cargo coming?!'],
    ['Братан, асықпа, успеешь!', 'Easy there, bro!'],
    ['Давай, айналайын, жүгір!', 'Run, dear, run!'],
    ['Короче, кеттік кофеге!', 'Anyway, let’s get coffee!']
  ],
  car:[
    ['Шеф, Хан Шатырға подвезти?', 'Need a lift?'],
    ['Әй, жол бер, опаздываю!', 'Hey, make way!'],
    ['Мынау мені обогнал ма?!', 'Did he just pass me?!'],
    ['Чехлы Пиндододан. Тура кожа!', 'Pinduoduo seat covers. Almost leather!'],
    ['Бауырым, такси керек пе?', 'Need a taxi, bro?'],
    ['Мен тоже заказға барам!', 'I’m on delivery too!'],
    ['Пробка ғой, жаяу быстрее!', 'Faster on foot!'],
    ['Брат, счётчикпен барамыз ба?', 'Want the meter on?'],
    ['Мәссаған, вот это скорость!', 'Wow, he’s quick!']
  ]
};
// Сценка раз за забег: девушка спрашивает слово, следующие прохожие гадают, әже отвечает верно.
const FEMALE=['girl','woman','schoolgirl'];
const scene=[
  {who:FEMALE,line:['Кочерга қазақша қалай будет?','What’s “fire poker” in Kazakh?']},
  {line:['Күптерме, кажется?','Kupterme?']},
  {line:['Может, темір таяқ?','Iron stick?']},
  {line:['Без понятия, әжемнен сұра!','No idea, ask my granny!'],not:['elder']},
  {who:['elder'],line:['Көсеу ғой, айналайын!','It’s “köseu”, dear!'],spare:['Көсеу ғой!','It’s “köseu”!']}
];
const replies={
  pizza:[
    ['Кешіксең — уволен!', 'Late again? You’re fired!'],
    ['Пицца суымасын, давай бегом!', 'Keep that pizza hot!'],
    ['Кусочекке тиіспе. Я считал!', 'Hands off! I counted the slices!']
  ],
  doner:[
    ['Донер суыса — ты уволен!', 'Cold doner? You’re fired!'],
    ['Острый ма? Өзің жеп көрме!', 'Spicy? No taste tests!'],
    ['Соус пакетте. Надеюсь…', 'Sauce is in the bag. I hope…']
  ],
  seller:[
    ['Кешіксең — уволен!', 'Late again? You’re fired!'],
    ['Давай, желден де жылдам бол!', 'Outrun the wind!'],
    ['Шеф айтты: бегом. Буквально!', 'Boss said run. Literally!']
  ],
  client:[
    ['Ого, тез келдің, красавчик!', 'Wow, that was quick!'],
    ['Так быстро? Пиндододан емес қой!', 'So fast? Not from Pinduoduo, then!'],
    ['Рақмет, братан!', 'Thanks, bro!'],
    ['Думал, Қытайдан бір ай күтем!', 'Thought I’d wait a month, like from China!'],
    ['Ой, тапкимді ещё кимедім!', 'I’m still barefoot!'],
    ['Мәссаған, уже келдің бе?', 'You’re here already?!']
  ],
  express:[
    ['Сен что, ракетамен келдің бе?!', 'Did you take a rocket?!'],
    ['Қытайдан да так быстро келсе ғой!', 'If only China shipped this fast!'],
    ['Братан, желден де жылдамсың!', 'Faster than the wind!'],
    ['Жаңа ғана нажал «Заказать»!', 'I just hit “Order”!']
  ],
  late:[
    ['Вы что, Қытайдан әкелдіңіз бе?', 'Did you ship it from China?'],
    ['Екінші шайды уже допил!', 'Already finished my second tea!'],
    ['Қытайдан пешком келдің бе?', 'Did you walk here from China?'],
    ['Пиндодоның каргосы быстрее!', 'Pinduoduo cargo is faster!'],
    ['Хоргос арқылы везли ма?', 'Did it go through Khorgos customs?'],
    ['Қайда жүрсің, братан?', 'Where have you been, bro?'],
    ['Ты Алматы арқылы келдің бе?', 'Did you run via Almaty?']
  ],
  miss:[
    ['Әй, мен здесь!', 'Hey, I’m here!'],
    ['Заказ обратно Қытайға кетті ме?', 'Is my order going back to China?'],
    ['Әй, братан, қайда кеттің?!', 'Hey, where are you going?!'],
    ['А заказ өзі дойдёт, иә?', 'Is my order walking here?']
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
    stop();wait=2.8;tries=0;age=0;wantCar=false;said=stepAge=0;spoken.clear();
    // сценка про кочергу — раз в пять забегов: каждый раз одна и та же шутка надоедает
    let n=0;try{n=+localStorage.getItem('astanaRush.scene')||0;localStorage.setItem('astanaRush.scene',String(n+1));}catch{/* */}
    step=n%5?scene.length:0;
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
          wait=inScene&&step<scene.length?2.6:9+(cursor[kind]%4);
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
