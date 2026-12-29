// Все настройки игры в одном месте.
export const CFG = {
  // дорога
  laneWidth: 2.2,          // расстояние между центрами полос, м
  lanes: [-1, 0, 1, 2],    // индексы полос: три по дороге и 2 — тротуар у домов
  roadHalf: 3.5,           // половина ширины проезжей части, м
  curbHeight: 0.20,
  sidewalk: 5.0,           // ширина правого тротуара, м
  walkOffset: 1.1,         // от края проезжей части до центра беговой полосы
  get walkLaneX() { return this.roadHalf + this.walkOffset; },
  viewDistance: 140,       // как далеко видно, м
  // проспект: слева от нашей проезжей части — разделитель и встречная сторона
  median: 6,               // ширина зелёного разделителя, м
  farRoad: 7,              // ширина второй проезжей части, м
  farWalk: 4,              // тротуар за ней, м
  crossEvery: 320,         // перекрёсток с «зеброй» и светофорами — раз в столько метров

  // бег: скорость плавно растёт от speedStart к speedMax
  speedStart: 12,          // м/с на старте
  speedMax: 24,            // м/с — предел
  speedRamp: 2900,         // за сколько метров набирается ~2/3 прироста

  // движения
  laneTime: 0.145,          // за сколько секунд перебегает на соседнюю полосу
  jumpHeight: 2.05,        // высота прыжка, м (над прохожим и мусоркой)
  jumpTime: 0.66,          // длительность прыжка, с
  slideTime: 0.8,          // длительность подката, с
  fastDrop: 3.5,           // во сколько раз быстрее падает, если в прыжке свайп вниз

  // камера
  camHeight: 3.7,          // высота над землёй
  camBack: 4.6,            // расстояние позади персонажа
  camLookAhead: 8,         // куда смотрит: на сколько метров впереди
  camLookHeight: 0.9,
  camFollowX: 0.92,        // насколько камера повторяет смещение по полосам (0..1)
  hfov: 57,                // желаемый горизонтальный угол обзора, градусы
  menuNarrow: 8,           // в меню обзор уже на столько градусов: курьер крупный
  camTilt: 3,              // взгляд чуть выше, чтобы внизу не было пустого асфальта, градусы

  // таймер и доставки
  timeStart: 55,           // секунд на старте
  coinTime: 0.3,           // + секунд за монету
  deliveryTime: 40,        // максимум секунд за доставку
  deliveryFirst: 520,      // где первая точка доставки, м
  deliveryEvery: 700,      // через сколько метров следующие (заказы реже, путь длиннее)
  deliverySlow: 0.32,      // во сколько раз замедляется у точки
  deliveryClearBefore: 90, // тротуар без препятствий за столько метров до прилавка
  deliveryRoadClear: 50,   // дорога без препятствий за столько метров до прилавка
  missPenalty: 7,         // − секунд, если пробежал мимо прилавка
  deliveryClearAfter: 25,  // …и после

  // управление
  swipeMin: 21,            // верхняя граница порога свайпа в CSS-пикселях
  glideFall: 2.4,          // крылья: скорость плавного спуска на крыльях, м/с
  airJump: 1.12,           // крылья: сила второго прыжка относительно обычного
  jumpBuffer: 0.16,        // запоминаем прыжок перед приземлением
  edgeGrace: 0.10,        // допуск после схода с крыши
};

// Сложность растёт постепенно: первые 700 м — знакомство, к 8 км — предел.
// Предел прежний (раньше его достигали к 12 км), поэтому выход из ряда остаётся всегда.
export const HARD_FROM=700, HARD_FULL=8000;
export function latePressure(d){
  return Math.max(0,Math.min(1,(d-HARD_FROM)/(HARD_FULL-HARD_FROM)));
}
// ступени, о которых игра сообщает игроку
export const HARD_STAGES=[1500,3000,5000,8000];
export const hardStage=d=>HARD_STAGES.filter(s=>d>=s).length;
export const ONCOMING=7000;                 // отсюда навстречу едет почти каждая машина
export const lateSpeedBoost=d=>{
  const u=Math.max(0,Math.min(1,(d-3500)/5000));
  return 3.5*u*u*(3-2*u);
};
export const guardRecoveryTime=(base,d)=>base+Math.round(18*latePressure(d));
export const mistakePenalty=(base,d,extra=10)=>base+Math.round(extra*latePressure(d));
export const coinTimeAt=d=>CFG.coinTime*(1-.20*latePressure(d));

// x центра полосы: 3 полосы дороги через laneWidth, полоса 2 — тротуар
export const avenue = { mode: 'classic',
  get wide() { return this.mode === 'wide'; },
  get park() { return this.mode === 'park'; },
  get yard() { return this.mode === 'yard' || this.park; },
  get classic() { return this.mode === 'classic'; },
  get leftWalk(){return this.classic?-7:this.wide?-3:-1;},
  yardLeft: -1.5, yardCenter: 1, width: 2.8, left: -7.7, center: -2.1 };
// Двор: два тротуара и две полосы по 2,5 м.
export const laneX = (l,s) => avenue.yard
  ? (l < 0 ? avenue.yardLeft - CFG.walkOffset : l >= 2 ? CFG.walkLaneX : avenue.yardCenter + (l - 0.5)*2.5)
  : avenue.wide
  ? (l === -3 ? avenue.left - CFG.walkOffset - bayOffset(-1,s) : l === 2 ? CFG.walkLaneX + bayOffset(1,s) : CFG.roadHalf + (l - 1.5) * avenue.width)
  // -7 тротуар, -6…-4 вторая проезжая часть, -3 и -2 по краям разделителя.
  : l===-7 ? -(CFG.roadHalf+CFG.median+CFG.farRoad+CFG.walkOffset)
  : l<=-4 ? -(CFG.roadHalf+CFG.median+CFG.farRoad/2)+(l+5)*CFG.laneWidth
  : l===-3 || l===-2 ? -(CFG.roadHalf+CFG.median/2)+(l===-3?-1.55:1.55)
  : (l >= 2 ? CFG.walkLaneX + bayOffset(1,s) : l * CFG.laneWidth);

// Единая граница асфальта для бордюра, автобуса и беговой дорожки.
export const BAY={width:2.9, flat:12, end:28, right:Infinity, left:Infinity};
export function bayWidth(delta){
  const t=Math.min(1,Math.max(0,(BAY.end-Math.abs(delta))/(BAY.end-BAY.flat)));
  return BAY.width*t*t*(3-2*t);
}
export function bayOffset(side,s){
  if(avenue.yard || s===undefined)return 0;
  return bayWidth(s-(side>0?BAY.right:BAY.left));
}


