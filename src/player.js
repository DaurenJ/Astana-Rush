import {jersey,tailor,realGarment} from "./newRunner.js";
// Персонаж: временная модель из простых форм + состояние (полоса, прыжок, подкат)
// + анимации (бег, прыжок, подкат). Позже модель заменим на настоящую,
// а логику движения оставим.
import * as THREE from 'three';
import { CFG, laneX, avenue } from './config.js';
import { makeScooter, makeCityBike } from './props.js';
import { dressCourier, courierPack as makeBag, BAGS, setCourierBrand } from './courier.js';
import { prepareOutfits, applyOutfit, OUTFITS, makeScarf } from './outfits.js';

const COLORS = {
  hoodie: 0x18a7d8,   // голубая худи (цвет флага)
  hood: 0x1491bd,
  jeans: 0x2c3a57,
  skin: 0xd9a77e,
  hair: 0x1e1612,
  shoe: 0xf4f4f4,
  sole: 0xd94c3a,
  pack: 0xf2b632,     // жёлтый рюкзак (золото флага)
  packDark: 0xc98d16,
};

const ROLL_TIME = .62;
export const GIVE_TIME = 1.0, STUMBLE_TIME = 0.7, WALK_BELOW = 6.5; // с, с, м/с

const mat = (c, r = 0.75) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });

// Шарнир: пустая группа, к которой крепится часть тела, свисающая вниз
function limb(parent, x, y, z, radius, length, material) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 10), material);
  m.position.y = -length / 2 - radius * 0.3;
  m.castShadow = true;
  pivot.add(m);
  parent.add(pivot);
  return pivot;
}

function buildModel() {
  const M = Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, mat(v, k === 'shoe' ? 0.5 : 0.75)]));
  const root = new THREE.Group();       // стоит на земле
  const body = new THREE.Group();       // наклоны (подкат), подскоки
  root.add(body);
  const hips = new THREE.Group();
  hips.position.y = 0.98;
  body.add(hips);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.22), M.jeans);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // корпус в худи
  const torso = new THREE.Group();
  torso.position.y = 0.06;
  hips.add(torso);
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.3, 4, 12), M.hoodie);
  chest.scale.set(1.12, 1, 0.78);
  chest.position.y = 0.3;
  chest.castShadow = true;
  torso.add(chest);
  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.05, 6, 12), M.hood);
  hood.rotation.x = Math.PI / 2.4;
  hood.position.set(0, 0.6, 0.06);
  torso.add(hood);

  // голова
  const head = new THREE.Group();
  head.position.y = 0.68;
  torso.add(head);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), M.skin);
  head.add(neck);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), M.skin);
  skull.scale.set(0.92, 1.05, 1);
  skull.position.y = 0.15;
  skull.castShadow = true;
  head.add(skull);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.137, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), M.hair);
  hair.position.set(0, 0.17, 0.01);
  hair.rotation.x = 0.35;
  hair.scale.set(0.95, 1.05, 1.05);
  head.add(hair);
  for (const s of [-1, 1]) { // уши
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M.skin);
    ear.position.set(s * 0.12, 0.14, 0.01);
    head.add(ear);
  }

  // рюкзак на спине (спина смотрит на камеру, +Z)
  const pack = new THREE.Group();
  pack.position.set(0, 0.32, 0.2);
  torso.add(pack);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.16), M.pack);
  bag.castShadow = true;
  pack.add(bag);
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.06), M.packDark);
  pocket.position.set(0, -0.1, 0.1);
  pack.add(pocket);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.1, 0.18), M.packDark);
  flap.position.set(0, 0.2, 0.005);
  pack.add(flap);

  // руки
  const arm = (s) => {
    const sh = limb(torso, s * 0.27, 0.5, 0, 0.06, 0.22, M.hoodie);
    const el = limb(sh, 0, -0.31, 0, 0.052, 0.2, M.hoodie);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), M.skin);
    hand.position.y = -0.3;
    el.add(hand);
    return { sh, el };
  };
  // ноги
  const leg = (s) => {
    const th = limb(hips, s * 0.1, -0.06, 0, 0.085, 0.34, M.jeans);
    const kn = limb(th, 0, -0.45, 0, 0.07, 0.34, M.jeans);
    const ankle = new THREE.Group();
    ankle.position.y = -0.47;
    kn.add(ankle);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.27), M.shoe);
    shoe.position.set(0, -0.02, -0.05);
    shoe.castShadow = true;
    ankle.add(shoe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.035, 0.28), M.sole);
    sole.position.set(0, -0.08, -0.05);
    ankle.add(sole);
    return { th, kn, ankle };
  };

  return { root, body, hips, torso, head, pack, L: { ...arm(-1), ...leg(-1) }, R: { ...arm(1), ...leg(1) } };
}

// ---------- позы ----------
// Поза — набор углов суставов. Бег, прыжок и подкат смешиваются по весам.
const KEYS = ['lean', 'twist', 'hipY', 'bodyX', 'thL', 'thR', 'knL', 'knR', 'shL', 'shR', 'elL', 'elR', 'ftL', 'ftR'];

function runPose(ph) {
  const s = Math.sin(ph), c = Math.cos(ph);
  return {
    lean: -0.2, twist: 0.16 * s, hipY: 0.98 + 0.07 * Math.abs(c), bodyX: 0,
    thL: 0.95 * s, thR: -0.95 * s,
    knL: -0.25 - 1.25 * Math.max(0, c), knR: -0.25 - 1.25 * Math.max(0, -c),
    shL: -0.85 * s, shR: 0.85 * s,
    elL: 1.25 + 0.25 * s, elR: 1.25 - 0.25 * s,
    ftL: 0.3 * Math.max(0, -s), ftR: 0.3 * Math.max(0, s),
  };
}
function jumpPose(k) { // k: 0 — взлёт, 1 — приземление
  const tuck = Math.sin(Math.PI * k);
  return {
    lean: -0.12, twist: 0, hipY: 0.98, bodyX: 0,
    thL: 0.5 + 0.7 * tuck, thR: -0.2 + 0.9 * tuck,
    knL: -0.5 - 1.1 * tuck, knR: -0.9 - 0.8 * tuck,
    shL: 2.4 - 0.8 * k, shR: 2.2 - 0.9 * k,
    elL: 0.4, elR: 0.5,
    ftL: 0.2, ftR: 0.2,
  };
}
// подкат «ногами вперёд»: корпус откинут назад, передняя нога вытянута,
// задняя подогнута, одна рука скользит по земле
const SLIDE = {
  lean: -0.25, twist: 0.1, hipY: 0.5, bodyX: 0.82,
  thL: 0.75, thR: 0.2, knL: -0.15, knR: -1.75,
  shL: -0.5, shR: 0.9, elL: 0.2, elR: 1.2,
  ftL: -0.2, ftR: 0,
};

function mix(a, b, w) {
  if (w <= 0) return a;
  const o = {};
  for (const k of KEYS) o[k] = a[k] + (b[k] - a[k]) * w;
  return o;
}

export function createPlayer(scene) {
  const m = buildModel();
  scene.add(m.root);
  const rideFrame=new THREE.Group();
  m.root.add(rideFrame);
  const scooter=makeScooter(), bike=makeCityBike();
  rideFrame.add(m.body,scooter,bike);
  let ride, fork, leftGrip, rightGrip;
  function selectRide(cycling,blue=false){
    scooter.visible=bike.visible=false;
    st.cycling=cycling;
    ride=cycling?bike:scooter;
    if(!cycling)scooter.userData.setBlue(blue);
    fork=ride.getObjectByName('steeringFork');
    leftGrip=fork.getObjectByName('leftGrip');
    rightGrip=fork.getObjectByName('rightGrip');
    straighten();
  }
  const handL=new THREE.Vector3(), handR=new THREE.Vector3();
  function straighten(){
    rideFrame.rotation.set(0,0,0);
    fork.rotation.y=0;
  }

  const st = {
    lane: 0, x: 0, fromX: 0, laneT: 1,   // полосы
    y: 0, vy: 0, air: false, edgeTime: 0, dropping: false, slideAfterLand: false,
    slideT: 0,                           // > 0 — идёт подкат
    dead: false,
    giveT: 0, stumbleT: 0,               // идёт передача сумки / спотыкание
    menu: false, celebrate: false,       // стартовый экран (машет) / новый рекорд (радуется)
    tired: false,                        // время вышло — остановился
    ground: 0,                           // высота опоры под ногами (асфальт 0, крыша машины выше)
    phase: 0,
    wJump: 0, wSlide: 0,
    distance: 0, scooter: 0, energy: 0, superJump: false,
    // кумыс: wings — осталось секунд; airJump — второй прыжок потрачен; gliding — летит на крыльях;
    // flap — событие взмаха для звука; wingsHold — крылья сложены (передача заказа, поворот)
    wings: 0, airJump: false, gliding: false, flap: false, wingsHold: false,
    trick: null, trickDone: '', nearT: 0, nearSide: 1, storm: 0, danceT: 0, dance: '', rollT: 0, peak: 0,   // трюк в прыжке, уворот вплотную, сила бурана
  };
  const g = 8 * CFG.jumpHeight / (CFG.jumpTime * CFG.jumpTime);
  const v0 = 4 * CFG.jumpHeight / CFG.jumpTime;

  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const motion={};
  function resetMotion(){
    selectRide(false);
    Object.assign(motion,{stepScale:1,steer:0,shoulder:0,launch:v0,impact:0,age:1,giveSide:1,unloading:false,compression:0,sway:0,bob:0});
    st.footstep=false;
  }
  resetMotion();

  // Трюк — только картинка: траектория прыжка и столкновения прежние. С крыши — сальто,
  // на крыльях — подброс сумки. Успевает закончиться до приземления даже на соседнюю крышу.
  let trickTurn=0;
  function startTrick(){
    st.trick=null;
    if(st.railX!=null || st.scooter>0 || st.underDeck || reducedMotion.matches)return;
    const high=st.ground>1.05, winged=st.wings>0 || st.energy>0;
    if(!(high || winged) || Math.random()>(winged ? .4 : .7))return;
    const kind=winged ? 'bag' : ['flip','back','bag'][trickTurn++%3];
    st.trick={kind,t:0,dur:winged ? .8 : .5};
  }
  function tickTrick(dt){
    if(!st.trick)return;
    if(st.dead || st.stumbleT>0 || st.railX!=null){st.trick=null;return;}
    // приземлился или бросился вниз раньше — быстро докручиваем
    st.trick.t=Math.min(1,st.trick.t+dt/st.trick.dur*(!st.air||st.dropping ? 3.5 : 1));
    if(st.trick.t>=1 && !st.air){st.trickDone=st.trick.kind;st.trick=null;}
  }
  function act(a) {
    if (st.dead) return;
    if (a === 'left' || a === 'right') {
      const to = Math.max(avenue.leftWalk, Math.min(2, st.lane + (a === 'left' ? -1 : 1)));   // 2 — тротуар
      if (to !== st.lane) {
        // Обратный свайп до конца шага: отсчитываем путь от текущей позиции.
        const reverse=st.railX==null && st.laneT<1 && to===st.prevLane;
        motion.stepScale=1;
        if(reverse){
          const back=laneX(to,st.distance);
          const span=Math.abs(laneX(st.lane,st.distance)-back);
          motion.stepScale=THREE.MathUtils.clamp(Math.abs(st.x-back)/Math.max(.01,span),.45,1);
        }
        st.prevLane=st.lane; st.fromX=st.x; st.lane=to; st.laneT=0;
      }
    } else if (a === 'jump') {
      if (!st.air || st.edgeTime>0) {
        st.edgeTime=0;
        st.slideAfterLand=false;
        st.slideT = 0;
        // NOMAD ENERGY: очень высокий прыжок (×1.75 скорости ≈ ×3 высоты); обычный прыжок не меняется
        const hi = st.energy > 0;
        st.air = true; st.vy = v0 * (hi ? 1.58 : 1); st.dropping = false;   // высокий прыжок ≈ 5 м, как раньше
        gesture.variant=(gesture.variant+1)%3;
        motion.launch=st.vy;
        startTrick();
        if (hi) st.superJump = true;
        st.airJump = false;
      } else if (st.wings > 0 && !st.airJump && st.railX == null) {
        // второй прыжок в воздухе: взмах крыльев
        st.airJump = true; st.dropping = false; st.slideAfterLand = false;
        st.vy = Math.max(st.vy, v0 * CFG.airJump);
        motion.launch = st.vy; st.flap = true;
      }
    } else if (a === 'slide') {
      if (st.air) { // в воздухе — резко вниз и подкат сразу после приземления
        if(st.dropping)return;
        st.edgeTime=0;
        st.dropping = true;
        st.vy = Math.min(st.vy, -v0 * 0.8);
        st.slideAfterLand = true;
      } else if(st.slideT<=0) {
        st.slideT = CFG.slideTime;
      }
    }
  }

  function update(dt, speed) {
    st.distance += speed * dt;
    st.footstep=false;
    motion.age+=dt;
    if(st.air) motion.impact=0;
    ride.visible = st.scooter > 0 && !st.dead;
    if (st.dead) { straighten(); motion.steer=0; m.root.rotation.z=0; // падаем на землю, если врезались в воздухе
      if (st.y > st.ground) { st.vy -= g * dt; st.y = Math.max(st.ground, st.y + st.vy * dt); }
      m.root.position.set(st.x, st.y, 0);
      if (!hero) m.body.rotation.x = Math.min(1.4, m.body.rotation.x + dt * 5);
      return;
    }

    // смена полосы: плавное ускорение и торможение
    // На обоих въездах на разделитель шаг длиннее. Сохраняем скорость обычной смены полосы.
    const acrossCurb=avenue.classic && st.railX==null && Math.abs(st.prevLane-st.lane)===1 &&
      (Math.min(st.prevLane,st.lane)===-2 || Math.min(st.prevLane,st.lane)===-4);
    const laneTime=acrossCurb ? CFG.laneTime*Math.abs(laneX(st.prevLane)-laneX(st.lane))/CFG.laneWidth : CFG.laneTime;
    st.laneT = Math.min(1, st.laneT + dt / (st.railX!=null ? .29 : laneTime*motion.stepScale));
    if(st.laneT===1)motion.stepScale=1;
    const e = st.laneT * st.laneT * (3 - 2 * st.laneT);
    const target = st.railX ?? laneX(st.lane,st.distance);
    st.x = st.fromX + (target - st.fromX) * e;

    st.edgeTime=Math.max(0,st.edgeTime-dt);
    // опора: если под ногами стало ниже (сбежал с крыши) — падаем,
    // если чуть выше (с багажника на крышу) — заскакиваем сам
    if (!st.air) {
      if (st.ground < st.y - 0.2) { st.air = true; st.vy = 0; st.edgeTime=CFG.edgeGrace; motion.launch=v0; }   // с бордюра (0.15) просто сходит
      else st.y = st.ground;
    }
    // прыжок и падение
    if (st.air) st.peak = Math.max(st.peak, st.y); else st.peak = st.y;
    if (st.air) {
      // Точное смещение за кадр при постоянном ускорении.
      const gravity=g*(st.dropping ? CFG.fastDrop : 1);
      st.y += (st.vy - .5*gravity*dt)*dt;
      st.vy -= gravity*dt;
      // Крылья: спуск не быстрее glideFall. Свайп вниз (dropping) складывает их сразу.
      // Если кумыс закончился в полёте, курьер спокойно долетает до земли.
      const winged=(st.wings>0 || st.gliding) && !st.dropping && !st.wingsHold && st.railX==null && st.edgeTime<=0;
      st.gliding=winged;
      if(winged)st.vy=Math.max(st.vy,-CFG.glideFall);
      if(st.underDeck && st.vy>0 && st.y>4.45){
        st.y=4.45;
        st.vy=0;
      }
      if (st.y <= st.ground && st.vy <= 0) {
        motion.age=0;
        motion.impact=THREE.MathUtils.clamp(-st.vy/v0,.18,1.25);
        st.y = st.ground; st.vy = 0; st.air = false; st.edgeTime=0; st.dropping = false; st.gliding = st.airJump = false;
        // спрыгнул с высоты и бросился вниз — перекат вместо подката (хитбокс тот же, низкий)
        if (st.slideAfterLand) {
          if (st.peak - st.ground > 2.5 && st.scooter <= 0 && !reducedMotion.matches) { st.rollT = ROLL_TIME; st.trick = null; st.trickDone = 'roll'; }
          st.slideT = st.rollT > 0 ? ROLL_TIME + .02 : CFG.slideTime; st.slideAfterLand = false;
        }
      }
    }
    tickTrick(dt);
    st.nearT=Math.max(0,st.nearT-dt);
    st.danceT=Math.max(0,st.danceT-dt);
    st.rollT=st.air || st.slideT<=0 ? 0 : Math.max(0,st.rollT-dt);
    // подкат
    if (st.slideT > 0) st.slideT = Math.max(0, st.slideT - dt);
    if (st.giveT > 0) st.giveT = Math.max(0, st.giveT - dt);
    if (st.stumbleT > 0) st.stumbleT = Math.max(0, st.stumbleT - dt);

    // фаза бега: шагов в секунду растёт со скоростью
    st.phase += dt * speed * 0.42;

    // веса поз — плавные переходы
    const k = 1 - Math.exp(-dt * 18);
    st.wJump += ((st.air ? 1 : 0) - st.wJump) * k;
    st.wSlide += ((st.slideT > 0 ? 1 : 0) - st.wSlide) * k;

    const targetLean=st.laneT<1 ? Math.sign(target-st.fromX)*Math.sin(Math.PI*st.laneT)*Math.min(1,Math.abs(target-st.fromX)/CFG.laneWidth) : 0;
    // Смотрим вдоль изгиба тротуара с небольшим опережением.
    // На выходе из кармана уклон меняет знак, на прямом участке он нулевой.
    let bend=0, heading=0, curve=0;
    if ((st.lane===2 || (avenue.wide && st.lane===-3)) && !avenue.yard) {
      const ahead=st.distance+Math.min(1.4,speed*.065);
      const before=laneX(st.lane,ahead-2), after=laneX(st.lane,ahead+2);
      const angle=Math.atan((after-before)/4);
      if(ride.visible){
        // Дека следует касательной. Руль и наклон зависят от изменения
        // направления, поэтому к концу каждого изгиба колёса выравниваются.
        const weight=e*(1-Math.abs(targetLean));
        heading=angle*weight;
        const curvature=(after-2*laneX(st.lane,ahead)+before)/4;
        curve=THREE.MathUtils.clamp(curvature*16,-1,1)*weight;
      }else bend=THREE.MathUtils.clamp(angle*2.65,-.7,.7);
    }
    if(ride.visible){
      ride.userData.roll(speed*dt,dt);
      const k=1-Math.exp(-dt*22);
      rideFrame.rotation.y+=(-heading-rideFrame.rotation.y)*k;
      rideFrame.rotation.z+=(-curve*.135-rideFrame.rotation.z)*k;
      fork.rotation.y+=(-curve*.19-fork.rotation.y)*k;
    }else straighten();
    // При свайпе приоритет у перестроения, к концу шага следуем изгибу.
    const steerTarget=targetLean+bend*e*(1-Math.abs(targetLean));
    motion.steer+=(steerTarget-motion.steer)*(1-Math.exp(-dt*31));
    motion.shoulder+=(motion.steer-motion.shoulder)*(1-Math.exp(-dt*14));
    const u=Math.min(1,motion.age/(.19+.065*motion.impact));
    motion.compression=motion.impact*6.75*u*(1-u)*(1-u);
    pose();
  }

  function pose() {
    m.root.position.set(st.x, st.y, 0);
    // при смене полосы корпус слегка наклоняется в сторону движения
    const laneVel=motion.steer;
    m.root.rotation.z=-laneVel*(hero && !ride.visible ? .074 : .18);
    m.root.rotation.y=hero ? 0 : -laneVel*.15;
    if(hero) return;
    let p=runPose(st.phase);
    const jk=st.air ? THREE.MathUtils.clamp(.5-st.vy/(2*motion.launch),0,1) : 1;
    p=mix(p,jumpPose(jk),st.wJump);
    p=mix(p,SLIDE,st.wSlide);

    m.body.rotation.x = p.bodyX;
    m.hips.position.y = p.hipY;
    m.torso.rotation.x = p.lean;
    m.torso.rotation.y = p.twist;
    m.hips.rotation.y = -p.twist * 0.5;
    m.L.th.rotation.x = p.thL; m.R.th.rotation.x = p.thR;
    m.L.kn.rotation.x = p.knL; m.R.kn.rotation.x = p.knR;
    m.L.ankle.rotation.x = p.ftL; m.R.ankle.rotation.x = p.ftR;
    m.L.sh.rotation.x = p.shL; m.R.sh.rotation.x = p.shR;
    m.L.el.rotation.x = p.elL; m.R.el.rotation.x = p.elR;
    m.L.sh.rotation.z = -0.12; m.R.sh.rotation.z = 0.12;
    m.pack.rotation.x = 0.06 * Math.sin(st.phase * 2) * (1 - st.wSlide);
  }

  // габариты для будущих столкновений (этап 2)
  function hitbox() {
    const h = st.slideT > 0 ? 0.8 : 1.75;
    return { x: st.x, y: st.y, w: 0.6, h };
  }

  // ---------- настоящая модель из Mixamo (assets/hero.glb) ----------
  // Пока она не загрузилась — бегает временная модель из простых форм.
  // Анимации: run, jump, slide, fall; если какой-то нет — её место
  // временно занимает поза временной логики (подъём/наклон всей модели).
  let hero = null, heroDress = null;
  // одежда: образ можно сменить и до загрузки модели — применится, когда она появится
  let garment = null, wearSeason = 'autumn';
  const setSeason = (name) => { wearSeason = name; garment?.season(name); };
  let outfitRig = null, outfit = OUTFITS[0];
  let blinkLeft=0;
  function setOutfit(o,blink=false) {
    blinkLeft=blink && hero ? .065 : 0;
    if(hero)hero.holder.visible=!blinkLeft;
    outfit = o;
    applyOutfit(outfitRig, o.id === "courier" ? jersey : o);
    garment?.wear(o.id, !!o.hat);
  }
  // шарф от апам (глава 2): поверх любого образа
  let scarf = null, scarfKind = '';
  function setScarf(kind) { scarfKind = kind || ''; scarf?.root.removeFromParent(); scarf = scarfKind && outfitRig?.neck ? makeScarf(scarfKind, outfitRig) : null; }
  function placeBag(bag, sc = heroDress?.scale ?? 100) {
    const u = sc / 100;            // кости Mixamo в сантиметрах, у моделей из Meshy — в метрах
    bag.position.set(0, 2 * u, -(heroDress?.back ?? 20) * u);   // позади спины, на уровне лопаток
    bag.rotation.y = Math.PI;      // надписью наружу
  }
  // Отдать сумку (она переходит в мир с тем же положением) и надеть новую
  function swapBag(pal) {
    if (!heroDress) return null;
    motion.unloading=false;
    const old = heroDress.bag;
    scene.attach(old);
    const nb = makeBag(pal);
    placeBag(nb);
    nb.scale.setScalar(0.001);
    heroDress.spine.add(nb);
    heroDress.bag = nb;
    heroDress.pal = pal;
    heroDress.grow = 0;
    return old;
  }
  // своя служба доставки: сумка с выбранным знаком
  function setBrand(id) {
    setCourierBrand(id);
    if (!heroDress) return;
    const nb = makeBag();
    heroDress.bag.removeFromParent();
    placeBag(nb); nb.scale.setScalar(heroDress.scale);
    heroDress.spine.add(nb); heroDress.bag = nb; heroDress.grow = 1;
  }
  // ---------- поза на самокате: наклон корпуса и простая IK поверх анимации idle ----------
  // Кости ищем по именам Mixamo; цели — в координатах персонажа (смотрит в -Z, правая рука — +X).
  function findRig(model) {
    const names = ['Spine', 'Spine1', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand',
      'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
    const rig = {};
    model.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      for (const b of o.skeleton.bones) for (const n of names) if (b.name.endsWith(n) && !b.name.endsWith('Fore' + n) && !b.name.endsWith('Up' + n)) {
        (rig[n] ||= new Set()).add(b);
      }
    });
    for (const n in rig) rig[n] = [...rig[n]];
    return names.every((n) => rig[n]) ? rig : null;
  }
  const _v = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3());
  const _q = [0, 1, 2, 3].map(() => new THREE.Quaternion());
  // повернуть кость (в мировых координатах) на qWorld, смешать с исходной на w, разнести по копиям
  function applyWorld(list, qWorld, w) {
    const b = list[0];
    const bw = b.getWorldQuaternion(_q[1]);
    const pw = b.parent.getWorldQuaternion(_q[2]).invert();
    const local = _q[3].copy(pw).multiply(qWorld).multiply(bw);
    b.quaternion.slerp(local, w);
    for (let i = 1; i < list.length; i++) list[i].quaternion.copy(b.quaternion);
    b.updateMatrixWorld(true);
  }
  // направить кость так, чтобы её дочерняя оказалась в сторону target
  function aim(list, child, target, w) {
    const a = list[0].getWorldPosition(_v[0]);
    const c = child[0].getWorldPosition(_v[1]);
    const from = c.sub(a).normalize(), to = _v[2].copy(target).sub(a).normalize();
    applyWorld(list, _q[0].setFromUnitVectors(from, to), w);
  }
  // двухзвенная IK: plus pole — куда сгибается локоть/колено
  const ikStart=new THREE.Vector3(), ikDir=new THREE.Vector3(), ikPole=new THREE.Vector3(), ikJoint=new THREE.Vector3();
  function twoBone(up, mid, end, target, pole, w) {
    const A = up[0].getWorldPosition(ikStart);
    const l1 = A.distanceTo(mid[0].getWorldPosition(_v[3]));
    const l2 = _v[3].distanceTo(end[0].getWorldPosition(_v[4]));
    const dir = ikDir.copy(target).sub(A);
    const d = THREE.MathUtils.clamp(dir.length(), Math.abs(l1-l2)+1e-5, (l1+l2)*.999);
    dir.normalize();
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hgt = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const p = ikPole.copy(pole).addScaledVector(dir,-pole.dot(dir)).normalize();
    const B = ikJoint.copy(A).addScaledVector(dir, a).addScaledVector(p, hgt);
    aim(up, mid, B, w);
    aim(mid, end, A.addScaledVector(dir, d), w);
  }
  const RIDE = {
    feet: [[-0.07, 0.27, -0.16], [0.08, 0.27, 0.24]],     // щиколотки: левая нога впереди, правая сзади
  };
  const footBefore=new THREE.Quaternion(), footDelta=new THREE.Quaternion();
  const ankle=new THREE.Vector3();
  // crouch 0…1 — пригибается к рулю: спина ложится, колени сгибаются, голова смотрит вперёд
  let duck = 0;
  function ridePose(hero, w, crouch) {
    const r = hero.rig;
    if (!r) return;
    const root = rideFrame;
    root.updateWorldMatrix(true,true);
    const toW = (p) => root.localToWorld(new THREE.Vector3(...p));
    const axisX = new THREE.Vector3(1, 0, 0).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));
    // корпус вперёд к рулю (при подкате — ниже)
    applyWorld(r.Spine, new THREE.Quaternion().setFromAxisAngle(axisX, -(.28 + (st.cycling ? .5 : .4) * crouch)), w);
    applyWorld(r.Spine1, new THREE.Quaternion().setFromAxisAngle(axisX, -(.08 + (st.cycling ? .3 : .16) * crouch)), w);
    if (hero.head && crouch > .01) applyWorld([hero.head], new THREE.Quaternion().setFromAxisAngle(axisX, (st.cycling ? .62 : .42) * crouch), w);
    // руки на руль: локти вниз и в стороны
    twoBone(r.LeftArm, r.LeftForeArm, r.LeftHand, leftGrip.getWorldPosition(handL), toW([-1.2, 0.3, 0.6]).sub(toW([0, 1.2, 0])), w);
    twoBone(r.RightArm, r.RightForeArm, r.RightHand, rightGrip.getWorldPosition(handR), toW([1.2, 0.3, 0.6]).sub(toW([0, 1.2, 0])), w);
    // Для велосипеда цели IK следуют за педалями, подошва остаётся горизонтальной.
    for(let i=0;i<2;i++){
      const up=i?r.RightUpLeg:r.LeftUpLeg, leg=i?r.RightLeg:r.LeftLeg, foot=i?r.RightFoot:r.LeftFoot;
      if(st.cycling){
        bike.userData.pedals[i].localToWorld(ankle.set(0,.105,.046));
        foot[0].getWorldQuaternion(footBefore);
      }else root.localToWorld(ankle.fromArray(RIDE.feet[i]));
      twoBone(up,leg,foot,ankle,toW([i?.2:-.2,.5,-1]).sub(toW([0,.5,0])),w);
      if(st.cycling){
        foot[0].getWorldQuaternion(footDelta).invert().premultiply(footBefore);
        applyWorld(foot,footDelta,w);
      }
    }
  }

  function setHero(gltf) {
    const model = gltf.scene;
    model.rotation.y = Math.PI;               // модель смотрит на +Z, а бежим в -Z
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (gltf.real && /Body$/.test(o.name)) o.material.onBeforeCompile = () => {};   // лицо и волосы без контрового света
      o.castShadow = true;
      o.frustumCulled = false;                 // у анимированных мешей рамка не обновляется
      for (const mt of [].concat(o.material)) if (mt.transparent) { mt.alphaTest = 0.4; mt.depthWrite = true; }
    });
    // курьер: голубая форма и термосумка за спиной
    if (hero) { hero.holder.removeFromParent(); hero.mixer.stopAllAction(); }   // смена модели (образа)
    const dress = dressCourier(model);
    if (dress) {
      heroDress = { ...dress, grow: 1, pal: heroDress?.pal, back: gltf.bagBack ?? 20 };
      placeBag(dress.bag, dress.scale);
    }
    outfitRig = model.userData.outfitRig ||= prepareOutfits(model);
    setScarf(scarfKind);
    garment = !heroDress ? null : gltf.real ? realGarment(outfitRig) : tailor(outfitRig,heroDress.spine);
    garment?.season(wearSeason);
    setOutfit(outfit);
    const holder = new THREE.Group();
    holder.add(model);
    rideFrame.add(holder);
    m.body.visible = false;                    // прячем временную модель
    const mixer = new THREE.AnimationMixer(model);
    const actions = {};
    for (const c of gltf.animations) {
      const a = mixer.clipAction(c);
      if (['jump', 'slide', 'fall', 'give', 'stumble'].includes(c.name)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
      actions[c.name] = a;
    }
    const keep = hero?.current;
    if (actions.run) actions.run.play();
    hero = { holder, model, mixer, actions, current: 'run', rig: findRig(model), ride: 0 };
    hero.head=model.getObjectByName('mixamorig9Head');
    hero.layers=Object.entries(actions).map(([name,action])=>({
      name,action,weight:name==='run'?1:0,from:name==='run'?1:0
    }));
    hero.fadeTime=hero.fadeDuration=0;
    if (keep && keep !== 'run' && actions[keep]) playHero(keep, 0);
  }

  // Учитываем доли всех ещё активных поз, в том числе при быстром
  // переключении «прыжок → подкат → прыжок» без завершения перехода.
  function playHero(name, fade = .12) {
    const a=hero.actions[name];
    if (!a || hero.current===name) return;
    const previous=hero.actions[hero.current];
    const phase=previous ? previous.time/previous.getClip().duration : 0;
    const strideChange=(name==='walk' && hero.current==='run') || (name==='run' && hero.current==='walk');
    a.reset().setEffectiveWeight(0).play();
    if (strideChange) a.time=(phase%1)*a.getClip().duration;
    if (name==='jump') a.paused=true; // выбор кадра определяется траекторией
    if (name==='slide') {a.setDuration(CFG.slideTime);a.paused=true;}
    if (name==='give') a.setDuration(GIVE_TIME);
    if (name==='stumble') a.setDuration(contact?.duration ?? STUMBLE_TIME);
    if (name==='fall') a.setDuration(contact?.fallTime ?? 1.2);
    for (const item of hero.layers) item.from=item.weight;
    hero.fadeTime=0;
    hero.fadeDuration=fade;
    hero.current=name;
  }

  function blendActions(dt) {
    hero.fadeTime+=dt;
    const u=hero.fadeDuration ? THREE.MathUtils.smoothstep(hero.fadeTime,0,hero.fadeDuration) : 1;
    for(const layer of hero.layers){
      const w=layer.from*(1-u)+(layer.name===hero.current ? u : 0);
      if(w===0 && layer.weight>0 && layer.name!==hero.current) layer.action.stop();
      layer.action.setEffectiveWeight(w);
      layer.weight=w;
    }
  }

  // Колени сгибаются при ударе, стопы сохраняют точки опоры исходного клипа.
  const feet=[new THREE.Vector3(),new THREE.Vector3()];
  const poles=[new THREE.Vector3(-.15,0,-1),new THREE.Vector3(.15,0,-1)];
  function absorbLanding(amount) {
    const r=hero.rig;
    if(!r || amount<.001) return;
    r.LeftFoot[0].getWorldPosition(feet[0]);
    r.RightFoot[0].getWorldPosition(feet[1]);
    hero.holder.position.y-=amount*.085;
    twoBone(r.LeftUpLeg,r.LeftLeg,r.LeftFoot,feet[0],poles[0],1);
    twoBone(r.RightUpLeg,r.RightLeg,r.RightFoot,feet[1],poles[1],1);
  }

  const handPoint=new THREE.Vector3(), upright=new THREE.Quaternion();
  // Короб огибает правое плечо и к моменту передачи висит за ручку.
  function takeFromBack(bag,scale,elapsed){
    if(!hero.rig || !motion.unloading) return;
    const u=THREE.MathUtils.smoothstep(elapsed,0,.33);
    hero.rig.RightHand[0].getWorldPosition(handPoint);
    handPoint.y-=.275;
    heroDress.spine.worldToLocal(handPoint);
    bag.position.lerp(handPoint,u);
    bag.position.x-=Math.sin(Math.PI*u)*scale*.52;
    bag.position.y+=Math.sin(Math.PI*u)*scale*.075;
    heroDress.spine.getWorldQuaternion(upright).invert();
    bag.quaternion.slerp(upright,u);
  }

  // Отклоняем плечо в плоскости экрана относительно исходной позы клипа.
  // Возвращаем кость перед следующим шагом микшера, в том числе на паузе клипа.
  const balanceAxis=new THREE.Vector3(), parentQ=new THREE.Quaternion(), deltaQ=new THREE.Quaternion();
  const foreL=new THREE.Quaternion(),foreR=new THREE.Quaternion();
  const leftBase=new THREE.Quaternion(), rightBase=new THREE.Quaternion();
  function balanceArm(arm,base,angle){
    base.copy(arm.quaternion);
    arm.parent.getWorldQuaternion(parentQ);
    balanceAxis.set(0,0,1).applyQuaternion(parentQ.invert());
    arm.quaternion.premultiply(deltaQ.setFromAxisAngle(balanceAxis,angle));
  }
  function restoreArms(){
    if(!hero?.balanced)return;
    hero.rig.LeftArm[0].quaternion.copy(leftBase);
    hero.rig.RightArm[0].quaternion.copy(rightBase);
    hero.rig.LeftForeArm[0].quaternion.copy(foreL);
    hero.rig.RightForeArm[0].quaternion.copy(foreR);
    hero.balanced=false;
  }
  // Визуальные реакции не меняют положение игрока, опору и область столкновений.
  const gesture={};
  const restGesture={dance:0,danceAge:0,danceKind:'',storm:0,shield:0,stormAge:0,bus:0,dodge:0,wind:0,strap:0,quiet:0,strapAge:2,
      variant:0,vault:0,hoodY:0,hoodZ:0,hand:1,windAge:0};
  function clearGesture(){Object.assign(gesture,restGesture);}
  clearGesture();
  const smooth=THREE.MathUtils.smoothstep, clamp=THREE.MathUtils.clamp;
  function surroundings(dt,speed,objects,wind){
    const a=gesture;
    if(reducedMotion.matches || !objects || st.dead || st.menu || st.scooter>0 ||
       st.giveT>0 || st.stumbleT>0 || st.slideT>0 || st.railX!=null || st.celebrate || st.tired){
      const {variant,strapAge}=a;
      clearGesture();a.variant=variant;a.strapAge=Math.max(1,strapAge);return;
    }
    let roof=0,avoid=0,close=false,plant=0;
    for(const o of objects){
      if(o.type!=='bus' && o.type!=='car' && o.type!=='truck')continue;
      const p=o.p, front=o.s-st.distance-(o.k?o.k*speed:o.v||0)*dt;
      if(front>9 || front+p.len< -1)continue;
      const dx=o.x-st.x, gap=Math.abs(dx)-p.w*.5;
      if(gap<1.15)close=true;
      if(!st.air && o.type==='bus' && gap<.05 && front<=.25 && front+p.len>=-.25 && Math.abs(st.y-p.y1)<.15)roof=1;
      if(!st.air && st.y<.45 && gap>.2 && gap<1.06 && front<3 && front+p.len>0){
        const near=(1-smooth(gap,.38,1.06))*(1-smooth(front,0,3))*smooth(front+p.len,0,1.2);
        if(near>Math.abs(avoid))avoid=-Math.sign(dx)*near;
      }
      if(!st.air || st.dropping || o.type!=='car' || gap>-.24 || !p.top || p.top.length<3)continue;
      // Капот у встречных спереди по ходу забега, у попутных — на дальнем конце.
      const hood=p.top[Math.cos(o.obj.rotation.y)>0?0:p.top.length-1];
      const height=hood[2], dy=st.y-height;
      if(height>1.24 || dy<-.75 || dy>.8)continue;
      const z=front+(hood[0]+hood[1])*.5;
      const reach=(1-smooth(Math.abs(z-.36),.32,1.62))*(1-smooth(Math.abs(dy),.22,.8));
      if(reach>plant){
        plant=reach;
        if(a.vault<.1)a.hand=dx<-.05?-1:1;
        a.hoodY=height;
        a.hoodZ=clamp(-z,-.75,.08);
      }
    }
    const gain=1-Math.exp(-dt*15);
    a.bus+=(roof-a.bus)*gain;
    a.dodge+=((roof||st.air?0:avoid)-a.dodge)*(1-Math.exp(-dt*23));
    a.vault+= (plant-a.vault)*(1-Math.exp(-dt*(plant>a.vault?48:19)));
    if(!st.air || st.dropping)a.vault=0;
    const gust=wind?.phase==='gust';
    a.windAge=gust?wind.t:0;
    const calm=!st.air && !roof && !close && st.laneT===1 && speed>5 && !gust;
    a.quiet=calm?a.quiet+dt:0;
    a.strapAge+=dt;
    if(a.quiet>.75 && a.strapAge>14){a.strapAge=0;a.quiet=0;}
    if(!calm)a.strapAge=Math.max(a.strapAge,1);
    const adjust=smooth(a.strapAge,0,.25)*(1-smooth(a.strapAge,.55,.88));
    a.strap+=(adjust-a.strap)*gain;
    // Буран: идёт, наклонившись навстречу снегу, и время от времени закрывает лицо рукой.
    const blow=st.air || roof ? 0 : st.storm;
    a.storm+=(blow-a.storm)*(1-Math.exp(-dt*5));
    a.stormAge=blow>.2 ? a.stormAge+dt : 0;
    const cover=blow>.2 && !avoid && a.stormAge%5.2<3 ? 1 : 0;
    a.shield+=(cover-a.shield)*(1-Math.exp(-dt*9));
    const dancing=st.danceT>0 && !st.air && !avoid;
    if(st.danceT>0)a.danceKind=st.dance;
    a.dance+=((dancing?1:0)-a.dance)*(1-Math.exp(-dt*11));
    a.danceAge=a.dance>.02 ? a.danceAge+dt : 0;
    a.wind+=((gust && !st.air && !roof && !avoid && a.windAge<1.65?1:0)-a.wind)*gain;
  }

  const reachPoint=new THREE.Vector3(), elbow=new THREE.Vector3();
  function reachHand(r,side,weight){
    const key=side>0?'Right':'Left';
    elbow.set(side,-.55,.22);
    twoBone(r[key+'Arm'],r[key+'ForeArm'],r[key+'Hand'],reachPoint,elbow,weight);
  }
  // Прыжок: одна рука выносится вперёд и вверх с согнутым локтем, вторая уходит назад — как у барьериста.
  // К приземлению обе опускаются к корпусу. Ведущая рука чередуется от прыжка к прыжку.
  let leadArm=1, armsUp=false;
  function jumpArms(r,h,flight,w){
    const u=st.air ? clamp((1-flight)*.5,0,1) : 1;
    const up=smooth(u,-.12,.16)*(1-smooth(u,.5,.98)), open=smooth(u,.45,.95);
    h.updateWorldMatrix(true,true);
    h.getWorldQuaternion(tuckQ);
    for(let i=0;i<2;i++){
      const key=i?'Right':'Left', s=i?1:-1;
      if(s===leadArm){
        reachPoint.set(s*(.36+.12*open),1.16+.66*up,-.36-.12*up+.14*open);
        elbow.set(s*.75,-.25,-.35);
      }else{
        reachPoint.set(s*(.46+.06*open),1.02+.1*open,.4*(1-open)+.02);
        elbow.set(s*.7,.15,.9);
      }
      h.localToWorld(reachPoint);
      twoBone(r[key+'Arm'],r[key+'ForeArm'],r[key+'Hand'],reachPoint,elbow.applyQuaternion(tuckQ),w);
    }
    r.Spine1[0].rotateY(leadArm*.16*up*w);
  }
  function gesturePose(r,h,flight){
    const a=gesture;
    if(st.air!==armsUp){armsUp=st.air;if(st.air)leadArm=motion.steer>.2?1:motion.steer<-.2?-1:-leadArm;}
    // В сальто и у капота руки заняты другим.
    const leap=st.trick || st.rollT>0 ? 0 : st.wJump*(1-a.vault)*(1-a.bus)*(1-a.dance);
    const arc=st.air && !st.dropping ? st.wJump*(1-flight*flight)*(1-a.vault) : 0;
    const twist=(a.variant===1?1:a.variant===2?-1:0)*arc;
    // проскочил вплотную: плечо и корпус резко уходят от машины
    const near=st.nearT>0 ? Math.sin(Math.PI*Math.min(1,(.42-st.nearT)/.42)) : 0, dodge=a.dodge+st.nearSide*near*1.15;
    h.rotation.y+=twist*.21+dodge*.29;
    r.Spine[0].rotateZ(dodge*.24);
    if(a.storm>.01){
      r.Spine[0].rotateX(.2*a.storm);r.Spine1[0].rotateX(.1*a.storm);
      r.Spine[0].rotateZ(-.05*a.storm);
      if(hero.head)hero.head.rotateX(.12*a.storm);
    }
    r.Spine1[0].rotateY(twist*.16);
    const spread=.5*near+.23*(st.wJump-leap)*(1-Math.abs(flight))+.11*motion.compression+.12*st.wSlide+.85*a.bus;
    const side=.27*motion.steer+.09*motion.shoulder+twist*.32;
    if(spread+Math.abs(side)+a.wind+a.shield+a.dance+a.strap+a.vault+leap<.002)return;
    balanceArm(r.LeftArm[0],leftBase,-spread-Math.max(0,side));
    balanceArm(r.RightArm[0],rightBase,spread+Math.max(0,-side));
    foreL.copy(r.LeftForeArm[0].quaternion);foreR.copy(r.RightForeArm[0].quaternion);
    hero.balanced=true;
    if(leap>.01)jumpArms(r,h,flight,leap);
    if(a.vault>.015 && st.air){
      // Подбираем ноги, наклоняемся над капотом, оставляя физическую траекторию прыжка.
      const v=a.vault;
      r.LeftFoot[0].getWorldPosition(feet[0]);r.RightFoot[0].getWorldPosition(feet[1]);
      r.Spine[0].rotateX(.97*v);
      h.position.y-=v*clamp(st.y-a.hoodY+.64,.08,.92);
      for(let i=0;i<2;i++){
        const f=feet[i], key=i?'Right':'Left';
        f.y=Math.max(f.y,a.hoodY+.16);f.z+=v*.18;
        twoBone(r[key+'UpLeg'],r[key+'Leg'],r[key+'Foot'],f,poles[i],v);
      }
      reachPoint.set(st.x+.21*a.hand,a.hoodY+.065,a.hoodZ);
      reachHand(r,a.hand,v);
    }else if(a.dance>.02){
      dancePose(r,h);
    }else if(!st.air && Math.max(a.wind,a.shield)>.01 && hero.head){
      hero.head.getWorldPosition(reachPoint);
      reachPoint.x+=.085;reachPoint.y+=.18;reachPoint.z-=.115;
      reachHand(r,1,Math.max(a.wind,a.shield));
    }else if(!st.air && a.strap>.01){
      r.RightArm[0].getWorldPosition(reachPoint);
      reachPoint.x-=.07;reachPoint.y-=.1+.06*Math.sin(a.strapAge*8);reachPoint.z-=.14;
      reachHand(r,1,a.strap);
    }
  }

  // Сальто вокруг центра тела (≈1 м над стопами), колени подтянуты к груди.
  const tuckFoot=new THREE.Vector3(), tuckPole=new THREE.Vector3(), tuckQ=new THREE.Quaternion();
  function flipPose(r,h){
    const u=st.trick.t, turn=smooth(u,0,1)*Math.PI*2*(st.trick.kind==='back' ? 1 : -1), C=1.02;
    const tuck=smooth(u,.04,.28)*(1-smooth(u,.72,.97));
    h.rotation.x+=turn;
    h.position.y+=C-C*Math.cos(turn);h.position.z-=C*Math.sin(turn);
    h.updateWorldMatrix(true,true);
    if(tuck<.02)return;
    h.getWorldQuaternion(tuckQ);
    for(let i=0;i<2;i++){
      const key=i?'Right':'Left';
      h.localToWorld(tuckFoot.set(i?.13:-.13,.62,-.2));
      tuckPole.set(i?.15:-.15,.35,-1).applyQuaternion(tuckQ);
      twoBone(r[key+'UpLeg'],r[key+'Leg'],r[key+'Foot'],tuckFoot,tuckPole,tuck);
    }
  }

  // Перекат: тело сгруппировано и делает оборот у самой земли.
  function rollPose(r,h){
    const u=1-st.rollT/ROLL_TIME, turn=-smooth(u,.02,.9)*Math.PI*2, C=.92;
    const w=smooth(u,0,.16)*(1-smooth(u,.8,1)), low=C+(.58-C)*w;
    r.Spine[0].rotateX(.55*w);r.Spine1[0].rotateX(.4*w);
    if(hero.head)hero.head.rotateX(.45*w);
    h.rotation.x+=turn;
    h.position.y+=low-C*Math.cos(turn);h.position.z-=C*Math.sin(turn);
    h.updateWorldMatrix(true,true);
    if(w<.02)return;
    h.getWorldQuaternion(tuckQ);
    for(let i=0;i<2;i++){
      const key=i?'Right':'Left', s=i?1:-1;
      h.localToWorld(tuckFoot.set(s*.13,.62,-.3));
      tuckPole.set(s*.2,.4,-1).applyQuaternion(tuckQ);
      twoBone(r[key+'UpLeg'],r[key+'Leg'],r[key+'Foot'],tuckFoot,tuckPole,w);
      // руками обхватывает колени
      h.localToWorld(reachPoint.set(s*.2,.86,-.42));
      elbow.set(s,-.3,0).applyQuaternion(tuckQ);
      twoBone(r[key+'Arm'],r[key+'ForeArm'],r[key+'Hand'],reachPoint,elbow,w);
    }
  }
  // Танец на бегу: ноги бегут как бежали, работают плечи и руки.
  // zhorga — қара жорға: локти в стороны, плечи по очереди вверх, ладони ходят у груди;
  // toy — руки над головой, покачивание.
  function dancePose(r,h){
    const w=gesture.dance, b=gesture.danceAge*Math.PI*2*1.75, beat=Math.sin(b), hop=Math.abs(Math.sin(b));
    const zh=gesture.danceKind!=='toy';
    r.Spine[0].rotateZ((zh?.13:.1)*beat*w);r.Spine1[0].rotateY((zh?.3:.12)*beat*w);
    if(hero.head)hero.head.rotateZ(-.16*beat*w);
    h.position.y+=.035*hop*w;
    h.updateWorldMatrix(true,true);
    for(let i=0;i<2;i++){
      const key=i?'Right':'Left', s=i?1:-1, up=s*beat;           // −1…1: чьё плечо сейчас вверху
      if(zh){
        reachPoint.set(s*(.5+.13*up),1.2+.17*up,-.2-.12*Math.cos(b)*s);
        elbow.set(s*1.2,.55+.5*up,.25);
      }else{
        reachPoint.set(s*.3+.17*beat,1.98+.07*up,-.12);
        elbow.set(s*1.3,.2,.1);
      }
      h.localToWorld(reachPoint);
      twoBone(r[key+'Arm'],r[key+'ForeArm'],r[key+'Hand'],reachPoint,elbow,w);
    }
  }

  // Ускорение: бег как в «Наруто» — корпус вперёд, прямые руки назад.
  function sprintPose(r,h,w){
    r.Spine[0].rotateX(.34*w);r.Spine1[0].rotateX(.14*w);
    if(hero.head)hero.head.rotateX(-.34*w);
    h.updateWorldMatrix(true,true);
    h.getWorldQuaternion(tuckQ);
    for(let i=0;i<2;i++){
      const key=i?'Right':'Left', s=i?1:-1;
      h.localToWorld(reachPoint.set(s*.62,1.22,1));
      elbow.set(s*.6,1,0).applyQuaternion(tuckQ);
      twoBone(r[key+'Arm'],r[key+'ForeArm'],r[key+'Hand'],reachPoint,elbow,w);
    }
  }

  function followMotion(dt,speed) {
    const h=hero.holder, r=hero.rig;
    const active=['run','walk','jump'].includes(hero.current) && hero.ride<.01;
    const run=active && hero.current==='run';
    const steer=active ? motion.steer : 0;
    const pace=THREE.MathUtils.smoothstep(speed,6,24);
    const hit=active && !st.air ? motion.compression : 0;
    // Камера поворачивает корень на перекрёстках. Поворот тела задаём отдельно.
    const flight=active && st.air ? THREE.MathUtils.clamp(st.vy/motion.launch,-1,1) : 0;
    const trail=active ? motion.shoulder : 0;
    h.rotation.y=-steer*.19-trail*.065;
    const elapsed=GIVE_TIME-st.giveT;
    if(hero.current==='give') {
      const face=THREE.MathUtils.smoothstep(elapsed,0,.27)*THREE.MathUtils.smoothstep(st.giveT,0,.29);
      h.rotation.y=-motion.giveSide*1.43*face;
    }
    if(r && active){
      const spine=r.Spine[0];
      spine.rotateZ(steer*.10+trail*.065);
      spine.rotateX((run ? .025+.077*pace : 0)+hit*.155-flight*.065);
      r.Spine1[0].rotateY(-steer*.09);
      if(hero.head){
        hero.head.rotateZ(-trail*.095);
        hero.head.rotateY((steer-trail)*.18);
        hero.head.rotateX(-hit*.09-(run ? .05*pace : 0));
      }
      absorbLanding(hit);
      if(!reducedMotion.matches)gesturePose(r,h,flight);
      if(run && st.sprint>.02)sprintPose(r,h,smooth(st.sprint,0,.8)*(1-gesture.dance)*(1-gesture.vault));
    }
    if(r && st.trick && st.trick.kind!=='bag')flipPose(r,h);
    if(r && st.rollT>0)rollPose(r,h);
    scarf?.update(dt, run ? Math.min(1,speed/16) : 0, st.x);
    if(!heroDress) return;
    const bag=heroDress.bag, scale=heroDress.scale;
    const phase=hero.actions.run ? hero.actions.run.time/hero.actions.run.getClip().duration*2*Math.PI : 0;
    const rhythm=run ? Math.sin(phase) : 0;
    const lift=run ? Math.sin(phase*2-.55) : 0;
    const air=active && st.air ? THREE.MathUtils.clamp(st.vy/v0,-1,1) : 0;
    const f=1-Math.exp(-dt*22);
    motion.sway+=(-.026*trail+.012*rhythm-motion.sway)*f;
    motion.bob+=(.016*lift-.021*air-.036*hit-motion.bob)*f;
    bag.position.set(-motion.sway*scale,(.02+motion.bob)*scale,-heroDress.back*.01*scale);
    bag.rotation.set(.065*air-.10*hit-.026*lift,Math.PI+motion.sway*2.4,-motion.sway*4.1);
    if(st.trick?.kind==='bag'){
      // сумка взлетает над головой, делает оборот и возвращается на спину
      const u=st.trick.t, arc=Math.sin(Math.PI*u);
      bag.position.y+=arc*.95*scale;bag.position.z-=arc*.12*scale;
      bag.rotation.y+=smooth(u,.05,.95)*Math.PI*2;bag.rotation.z+=Math.sin(Math.PI*2*u)*.35;
    }
    if(hero.current==='give') takeFromBack(bag,scale,elapsed);
  }

  // Удар хранит только числа, без ссылок на машины, которые возвращаются в пул.
  let contact=null;
  function react(hit,speed,side=false){
    if(!hit){contact=null;return;}
    const heavy=['bus','truck','plow','sweeper','tow'].includes(hit.type);
    const kind=side?'side':heavy?'heavy':hit.type==='walker'||hit.type==='jay'?'walker':
      hit.p.top?'car':hit.p.y0>.55?'high':hit.p.block?'solid':'trip';
    const dir=Math.sign(st.x-hit.x)||Math.sign(st.fromX-hit.x)||(st.x>0?-1:1);
    const closing=Math.max(0,speed+(hit.k?hit.k*speed:hit.v||0));
    const force=.65+.35*THREE.MathUtils.smoothstep(closing,5,32);
    const trip=kind==='trip', brush=kind==='walker'||side;
    const duration=side ? .36 : brush ? .46 : trip ? .57 : heavy ? .72 : .6;
    contact={kind,dir,force,age:0,duration,
      fallTime:trip ? .96 : brush?1.22:heavy?1.16:1.04,
      // Скользим только при спотыкании или касании прохожего.
      coast:trip ? .25 : brush ? .12 : 0, drift:trip?Math.min(.88,speed*.058):brush ? .13 : 0,
      shake:(side ? .33 : brush ? .27 : trip ? .49 : heavy ? .85 : .63)*force,
      buzz:Math.round((brush?24:trip?38:heavy?85:54)*force)};
    return contact;
  }

  // Средняя скорость за кадр по кривой торможения с конечным путём.
  function coastSpeed(dt){
    if(!contact?.coast || contact.age>=contact.coast || dt<=0)return 0;
    const a=1-contact.age/contact.coast,b=Math.max(0,a-dt/contact.coast);
    return contact.drift*(a*a-b*b)/dt;
  }

  function contactPose(h){
    if(!contact || (hero.current!=='stumble' && hero.current!=='fall'))return;
    const {age,dir,force,kind,duration}=contact;
    const fatal=hero.current==='fall';
    const t=age/(fatal?contact.fallTime:duration);
    const weight=force*(reducedMotion.matches ? .32 : 1);
    const kick=weight*smooth(t,0,.14)*(1-smooth(t,.18,.64));
    const settle=weight*smooth(t,.12,.55)*(fatal?1:1-smooth(t,.55,1));
    const twist=dir*(kick+.64*settle);
    if(kind==='walker'||kind==='side'){
      // Уводим плечо от контакта и разворачиваемся в сторону отскока.
      h.position.x=dir*(.13*kick+.21*settle);
      h.rotation.z=-dir*.16*kick;
      h.rotation.y-=twist*(kind==='side' ? .49 : .78);
    }else if(kind==='trip'){
      // Нога задержалась, центр тяжести продолжает двигаться вперёд.
      h.rotation.x-=.24*kick;
      h.rotation.y+=.17*twist;
      h.position.z-=.09*kick;
    }else{
      // Прямой удар отбрасывает назад. У высокого препятствия пригибаем голову.
      const push=kind==='heavy'?1:kind==='car' ? .72 : .52;
      h.position.z+=push*(.32*kick+.23*settle);
      h.rotation.x+=push*.21*kick;
      h.rotation.y-=twist*push*.42;
      if(kind==='high' && hero.head)hero.head.rotateX(.28*kick);
    }
  }

  function updateHero(dt, speed) {
    // выбор анимации: падение > передача > спотыкание > прыжок > подкат > шаг > бег
    const want = st.celebrate ? 'victory' : st.menu ? 'idle' : st.dead ? 'fall' : st.tired && speed < 2 ? 'idle' : st.giveT > 0 ? 'give' : st.stumbleT > 0 ? 'stumble'
      : st.scooter > 0 ? 'idle' : st.air ? 'jump' : st.rollT > 0 ? 'jump' : st.slideT > 0 ? 'slide' : speed < WALK_BELOW ? 'walk' : 'run';
    const stride=want==='run' || want==='walk';
    const fade=want==='jump' ? .075 : want==='slide' ? .09 :
      stride && (hero.current==='run' || hero.current==='walk') ? .19 :
      stride && hero.current==='slide' ? .14 : .105;
    playHero(hero.actions[want] ? want : speed<WALK_BELOW ? 'walk':'run',fade);
    blendActions(dt);
    const {jump,slide,walk,run}=hero.actions;
    if(slide && hero.current==='slide')slide.time=slide.getClip().duration*THREE.MathUtils.clamp(1-st.slideT/CFG.slideTime,0,.999);
    if(run) {
      const target=1.02+.56*THREE.MathUtils.smoothstep(speed,6,24)+.10*THREE.MathUtils.smoothstep(speed,24,32);
      run.timeScale+=(target-run.timeScale)*(1-Math.exp(-dt*12));
    }
    if(walk) walk.timeScale=THREE.MathUtils.clamp(speed/1.7,.6,1.85);
    if(jump && hero.current==='jump'){
      const height=Math.max(0,st.y-st.ground);
      const gravity=g*(st.dropping ? CFG.fastDrop : 1);
      const descent=Math.hypot(st.vy,Math.sqrt(2*gravity*height));
      const progress=st.vy>0 ? .18+.39*(1-st.vy/motion.launch)
        : .57+.37*(-st.vy/Math.max(.001,descent));
      jump.time=jump.getClip().duration*THREE.MathUtils.clamp(progress,.18,.94);
    }
    const cycle=hero.actions[hero.current];
    const before=cycle?.time || 0;
    restoreArms();
    hero.mixer.update(dt);
    if(stride && cycle && motion.age>.105){
      // Касание носком примерно на 30% и 80% цикла обеих анимаций.
      const duration=cycle.getClip().duration;
      const beat=t=>Math.floor(2*(t/duration-.30));
      st.footstep=beat(before)!==beat(cycle.time+(cycle.time<before?duration:0));
    }
    // новая сумка «вырастает» на спине с лёгким пружинением
    if (heroDress && heroDress.grow < 1) {
      heroDress.grow = Math.min(1, heroDress.grow + dt * 3.5);
      const t = heroDress.grow, back = 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
      heroDress.bag.scale.setScalar(heroDress.scale * Math.max(0.001, back));
    }
    const h = hero.holder;
    h.position.x=0;h.rotation.z=0;
    // курьер всегда спиной к камере — как в забеге
    h.rotation.y = 0;
    if (st.celebrate) { h.rotation.x = 0; h.position.set(0, 0, 0); return; }
    // если своей анимации прыжка/подката ещё нет — временная замена
    if (st.dead && !hero.actions.fall) { h.rotation.x = Math.min(1.4, h.rotation.x + dt * 5); return; }
    h.rotation.x = hero.actions.slide ? 0 : st.wSlide * 0.9;
    h.position.y = hero.actions.slide ? 0 : -st.wSlide * 0.35;
    // Посадка и опора на руль
    const riding = ride.visible && st.stumbleT <= 0 && st.giveT <= 0;
    hero.ride += ((riding ? 1 : 0) - hero.ride) * Math.min(1, dt * 10);
    if (hero.ride > 0.01) {
      h.rotation.x=0;
      duck += ((st.slideT > .12 && !st.air ? 1 : 0) - duck) * (1 - Math.exp(-dt * 13));   // плавно вниз и плавно обратно
      h.position.z=hero.ride*(st.cycling ? .095 + .09 * duck : .13 * duck);
      h.position.y=hero.ride*(st.cycling ? -.035 - .03 * duck : .08 - .25 * duck);
      ridePose(hero, hero.ride, duck);
    }else h.position.z = hero.actions.slide ? 0 : st.wSlide * 0.3;
    followMotion(dt,speed);
    contactPose(h);
  }

  function celebrate() { st.celebrate = true; }
  // споткнулся (инспектор остановил, разбил самокат)
  function stumble(hit=null,speed=0) {
    const response=react(hit,speed);
    st.stumbleT=response?.duration ?? STUMBLE_TIME;
    return response;
  }

  // передать сумку: курьер останавливается и протягивает руку
  let takeaway=null;
  function give(left=false,order=null){
    st.giveT=GIVE_TIME;
    motion.giveSide=left?-1:1;
    motion.unloading=!order;
    takeaway=order;
    if(order){
      scene.add(order);
      carryFood();
    }
  }
  function carryFood(){
    const lift=THREE.MathUtils.smoothstep(GIVE_TIME-st.giveT,.035,.3);
    if(hero?.rig)hero.rig.RightHand[0].getWorldPosition(handPoint);
    else handPoint.set(st.x+motion.giveSide*.49,st.y+1.25,0);
    handPoint.y-=.28;
    takeaway.position.set(st.x+motion.giveSide*.21,st.y+1.39,.24).lerp(handPoint,lift);
    takeaway.position.x+=motion.giveSide*.16*Math.sin(Math.PI*lift);
    takeaway.position.y+=.12*Math.sin(Math.PI*lift);
    takeaway.rotation.y=-motion.giveSide*.19;
    takeaway.scale.setScalar(THREE.MathUtils.smoothstep(GIVE_TIME-st.giveT,.03,.17));
  }
  function releaseFood(){
    const order=takeaway;
    takeaway=null;
    return order;
  }

  // столкновение: падение, мир останавливается (это делает main)
  function die(hit,speed) {
    const response=react(hit,speed);
    st.dead = true;
    st.vy=Math.min(0,st.vy);
    st.stumbleT=0;
    st.slideT = 0; st.slideAfterLand = false;
    return response;
  }
  function setGround(h) { st.ground = h; }
  // принудительно перейти в полосу (к точке доставки)
  function forceLane(l) {
    if (st.lane === l) return;
    motion.stepScale=1;
    st.prevLane = st.lane; st.fromX = st.x; st.lane = l; st.laneT = 0;
  }

  // задел машину боком при смене полосы — отскок обратно в прежнюю полосу
  function bounce(hit,speed) {
    const response=react(hit,speed,true);
    motion.stepScale=1;
    st.stumbleT=response.duration;
    st.fromX = st.x;
    st.lane = st.prevLane ?? 0;
    st.prevLane=st.lane;
    st.laneT = 0;
    return response;
  }
  // второй шанс: встаёт там, где упал
  function revive() {
    contact=null;
    restoreArms();clearGesture();
    resetMotion();
    Object.assign(st,{dead:false,tired:false,vy:0,air:st.y>st.ground+.05,dropping:false,slideAfterLand:false,slideT:0,
      stumbleT:0,giveT:0,edgeTime:0,gliding:false,airJump:false,scooter:0,prevLane:st.lane,fromX:st.x,laneT:0});
    m.root.rotation.set(0,0,0);
    m.body.rotation.set(0,0,0);
    if(hero){hero.holder.rotation.set(0,0,0);hero.holder.position.set(0,0,0);hero.holder.visible=true;}
  }
  function reset() {
    contact=null;
    restoreArms();clearGesture();
    blinkLeft=0;
    if(hero)hero.holder.visible=true;
    takeaway?.removeFromParent();
    takeaway=null;
    Object.assign(st, { railX:null, lane: 0, x: 0, fromX: 0, laneT: 1, y: 0, vy: 0, air: false, edgeTime: 0, dropping: false,
      slideAfterLand: false, slideT: 0, scooter: 0, energy: 0, superJump: false, wings: 0, airJump: false, gliding: false, flap: false, wingsHold: false, trick: null, trickDone: '', nearT: 0, storm: 0, danceT: 0, rollT: 0, peak: 0, dead: false, wJump: 0, wSlide: 0, distance: 0, ground: 0, giveT: 0, stumbleT: 0, celebrate: false, tired: false });
    resetMotion();
    st.phase=0;
    m.root.rotation.set(0,0,0);
    m.body.rotation.set(0, 0, 0);
    if (hero) {
      for (const a of Object.values(hero.actions)) a.stop();
      hero.holder.rotation.set(0, 0, 0);
      hero.holder.position.set(0, 0, 0);
      hero.current = 'run';
      hero.ride=hero.fadeTime=hero.fadeDuration=0;
      for(const layer of hero.layers) layer.from=layer.weight=layer.name==='run'?1:0;
      hero.actions.run?.reset().setEffectiveWeight(1).play();
    }
    // снова первая сумка
    if (heroDress && heroDress.pal !== BAGS[0]) {
      heroDress.spine.remove(heroDress.bag);
      heroDress.bag = makeBag(BAGS[0]);
      placeBag(heroDress.bag);
      heroDress.bag.scale.setScalar(heroDress.scale);
      heroDress.spine.add(heroDress.bag);
      heroDress.pal=BAGS[0];
    }
    if(heroDress){
      heroDress.grow=1;
      heroDress.bag.scale.setScalar(heroDress.scale);
      heroDress.bag.rotation.set(0,Math.PI,0);
      placeBag(heroDress.bag);
    }
  }

  const baseUpdate = update;
  function updateAll(dt, speed, objects, wind) {
    if(blinkLeft>0){
      blinkLeft=Math.max(0,blinkLeft-dt);
      if(!blinkLeft && hero)hero.holder.visible=true;
    }
    if(contact){
      contact.age+=dt;
      if(!st.dead && contact.age>=contact.duration)contact=null;
    }
    baseUpdate(dt, speed);
    surroundings(dt,speed,objects,wind);
    if (hero) updateHero(dt, speed);
    else st.footstep=Math.floor(st.phase/Math.PI)!==Math.floor((st.phase-dt*speed*.42)/Math.PI);
    if(takeaway)carryFood();
  }

  return { st, act, revive, setScarf, setBrand, setSeason, coastSpeed, get gesture(){return {...gesture};}, get animation(){return hero?{name:hero.current,time:hero.actions[hero.current]?.time,duration:hero.actions[hero.current]?.getClip().duration}:null;}, selectRide, update: updateAll, releaseFood, hitbox, setHero, setOutfit, get outfit() { return outfit; }, setGround, forceLane, swapBag, give, celebrate, stumble, die, bounce, reset, object: m.root };
}


