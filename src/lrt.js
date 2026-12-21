import { skipHiddenTransforms, uploadInstances } from './perf.js';
// LRT «Tarlan Astana»: эстакада над разделителем проспекта на левом берегу,
// синий беспилотный поезд с орнаментом и застеклённые станции.
// Участки эстакады задаёт маршрут (landmarks.lrtSegments): начало и конец в метрах.
import { t } from './i18n.js';
import * as THREE from 'three';
import { bake } from './bake.js';
import { CFG } from './config.js';

const SPAN = 30;           // пролёт между опорами, м
const DECK_Y = 7.0;        // высота полотна (ниже — поезд лучше видно с дороги)
export const STATIONS = [
  ['ӘУЕЖАЙ','Аэропорт'],['АТАМЕКЕН','Атамекен'],['ЕСІЛ','Есиль'],
  ['МӘҢГІЛІК ЕЛ','Мәңгілік Ел'],['АСТАНА ЖҰЛДЫЗЫ','Астана Жұлдызы'],['НҰРА','Нура'],
  ['УНИВЕРСИТЕТ','Университет'],['ҰЛЫ ДАЛА','Ұлы Дала'],['АСТАНА АРЕНА','Астана Арена'],
  ['ЖЕКПЕ-ЖЕК САРАЙЫ','Дворец единоборств'],['СЫҒАНАҚ','Сыганак'],['БӘЙТЕРЕК','Байтерек'],
  ['МИНИСТРЛІКТЕР ҮЙІ','Дом министерств'],['ҰЛТТЫҚ МУЗЕЙ','Национальный музей'],['ТЕАТР','Театр'],
  ['МЫҢЖЫЛДЫҚ АЛЛЕЯСЫ','Аллея тысячелетия'],['ЖІБЕК ЖОЛЫ','Жібек жолы'],['НҰРЛЫ ЖОЛ','Нурлы Жол']
].map(([kz,ru],i)=>[kz,ru,101+i]);

function tex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };

export function createLRT(scene) {
  const X = -(CFG.roadHalf + CFG.median / 2);       // ось разделителя
  const concrete = new THREE.MeshStandardMaterial({ color: 0xdcd8d0, roughness: 0.85, emissive: 0x3c3a36 });   // снизу не зеленеет от травы
  const concreteDark = new THREE.MeshStandardMaterial({ color: 0xc4bfb5, roughness: 0.9, emissive: 0x34322e });
  const underside = new THREE.MeshBasicMaterial({ color: 0x9d9a93 });   // низ полотна — ровный серый бетон
  const rail = new THREE.MeshStandardMaterial({ color: 0x8d939a, roughness: 0.4, metalness: 0.7 });

  // пролёт: опора-«молоток» и кусок полотна длиной SPAN (опора в начале пролёта)
  const safety=new THREE.MeshStandardMaterial({color:0xffbd33,emissive:0x523000});
  function makeSpan() {
    const g = new THREE.Group();
    g.add(box(1.5, DECK_Y - 0.6, 1.5, concrete, 0, (DECK_Y - 0.6) / 2, 0));
    for(const y of [.58,1.05])g.add(box(1.515,.14,1.515,safety,0,y,0));
    // Расширяющийся оголовок и два продольных ребра балки.
    const head=new THREE.Mesh(new THREE.CylinderGeometry(2.68,.92,1.2,12),concrete);
    head.scale.z=.44;head.position.y=DECK_Y-.6;g.add(head);
    for(const side of [-1,1]){
      g.add(box(.46,.54,SPAN,concreteDark,side*1.91,DECK_Y-.18,-SPAN/2));
      g.add(box(.14,.09,SPAN,rail,side*3.69,DECK_Y+1.17,-SPAN/2));
      for(let j=0;j<10;j++)g.add(box(2.14,.06,.34,concreteDark,side*1.7,DECK_Y+.83,-1.5-3*j));
    }
    const deck = box(7.4, 0.8, SPAN, [concrete, concrete, concrete, underside, concrete, concrete], 0, DECK_Y + 0.4, -SPAN / 2);
    g.add(deck);
    g.add(box(7.6, 0.25, SPAN, [concreteDark, concreteDark, concreteDark, underside, concreteDark, concreteDark], 0, DECK_Y + 0.05, -SPAN / 2));                 // нижняя кромка
    for (const sx of [-1, 1]) g.add(box(0.2, 0.35, SPAN, concrete, sx * 3.6, DECK_Y + 0.97, -SPAN / 2)); // низкие бортики — поезд видно снизу
    for (const x of [-2.4, -1.0, 1.0, 2.4]) g.add(box(0.1, 0.12, SPAN, rail, x, DECK_Y + 0.86, -SPAN / 2));
    // контактной сети нет — у LRT питание снизу; столбики освещения
    g.add(box(0.1, 2.2, 0.1, rail, 3.5, DECK_Y + 1.9, -SPAN / 2));
    g.children[0].castShadow = true;   // тень только от опоры — полотно не затемняет дорогу
    return g;
  }
  // Все пролёты одинаковые. Храним единственную геометрию каждого элемента
  // и передаём смещения видимых копий одним буфером на элемент.
  const spanModel = bake(makeSpan());
  const matrix = new THREE.Matrix4(), want = new Set();
  const spanBatches = spanModel.children.map(part => {
    part.updateMatrix();
    const batch = new THREE.InstancedMesh(part.geometry, part.material, Math.ceil((CFG.viewDistance + 100) / SPAN) + 2);
    batch.count = 0;
    batch.frustumCulled = false;
    batch.castShadow = part.castShadow;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(batch);
    return { batch, local: part.matrix };
  });

  // станция: стеклянный павильон на эстакаде и башня с эскалатором вниз
  const glass = new THREE.MeshStandardMaterial({ color: 0x4695b1, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.74 });
  const frame = new THREE.MeshStandardMaterial({ color: 0xe9edf0, roughness: 0.4, metalness: 0.3, emissive: 0x3a3c3e });
  const signMat = new THREE.MeshBasicMaterial();
  const stripLight=new THREE.MeshBasicMaterial({color:0xffefc3});
  const trim=new THREE.MeshStandardMaterial({color:0x09698a,emissive:0x022734});
  frame.side=THREE.DoubleSide;
  const station = new THREE.Group();
  {
    const L = 48;
    station.add(box(11, 0.5, L, concrete, 0, DECK_Y + 0.65, 0));                     // платформы шире полотна
    for (const sx of [-1, 1]) {
      station.add(box(0.15, 3.6, L, glass, sx * 5.4, DECK_Y + 3.6, 0));
      for (let z = -L / 2; z <= L / 2; z += 4) station.add(box(0.2, 3.6, 0.2, frame, sx * 5.4, DECK_Y + 3.6, z));
    }
    // Витражный зал с арочным навесом и тонкими поперечными рёбрами.
    function canopy(radius,length,z,m){
      const roof=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,28,1,true,-Math.PI/2,Math.PI),m);
      roof.rotation.x=-Math.PI/2;roof.scale.set(1,1,.37);
      roof.position.set(0,DECK_Y+5.3,z);station.add(roof);
    }
    canopy(6.2,L+3,0,frame);
    for(let z=-24;z<=24;z+=6)canopy(6.26,.15,z,trim);
    for(const side of [-1,1]){
      station.add(box(.38,.65,L+3,trim,side*6.07,DECK_Y+5.15,0));
      station.add(box(.41,.08,L+3,stripLight,side*6.07,DECK_Y+4.95,0));
      station.add(box(.36,.58,L+1,frame,side*5.48,DECK_Y+1.3,0));
      station.add(box(.36,.08,L+1,stripLight,side*5.48,DECK_Y+1.61,0));
      station.add(box(.18,1.32,9.4,signMat,side*5.62,DECK_Y+3.46,0));
      station.add(box(.12,.04,L,safety,side*3.63,DECK_Y+.94,0));
      for(let z=-20;z<=20;z+=8){
        const brace=box(.16,4.3,.22,frame,side*5.57,DECK_Y+3.26,z);
        brace.rotation.x=(Math.abs(z)%16===4 ? .55 : -.55);station.add(brace);
      }
    }
    // Правая платформа продлена навстречу (к камере): с ближнего пути на неё
    // переходят свайпом вправо и бегут до конца павильона. Низкое ограждение снаружи.
    station.add(box(1.8, 0.5, 32, concrete, 4.6, DECK_Y + 0.65, L / 2 + 16));
    station.add(box(.12, .04, 32, safety, 3.76, DECK_Y + .94, L / 2 + 16));
    station.add(box(.1, 1.05, 32, frame, 5.45, DECK_Y + 1.42, L / 2 + 16));
    station.add(box(.14, .08, 32, stripLight, 5.45, DECK_Y + 1.96, L / 2 + 16));
    // башня с эскалатором и лифтом — к тротуару разделителя
    station.add(box(1.85, DECK_Y, 6, glass, 0, DECK_Y / 2, L / 2 + 3));
    for(const side of [-1,1])station.add(box(.09,DECK_Y,.1,frame,side*.87,DECK_Y/2,L/2+6));
    station.add(box(4.2,.59,6.2,trim,0,DECK_Y-.34,L/2+3));
    station.add(box(4.9,.74,.08,signMat,0,DECK_Y-1,L/2+6.1));

    // табличка с названием — торцом к игроку
    const sign = box(9, 1.3, 0.2, signMat, 0, DECK_Y + 5.83, L / 2 + 1.65);
    station.add(sign);
  }
  // Островки ожидания вдоль внешнего края платформы.
  const signal=new THREE.MeshBasicMaterial({color:0xff3829});
  const skinTone=new THREE.MeshStandardMaterial({color:0xe4a97f});
  const coats=[trim,safety,frame,new THREE.MeshStandardMaterial({color:0xb23f49})];
  for(const side of [-1,1]){
    // ближе к стене: вдоль края платформы бежит курьер (полоса platX)
    const x=side*4.72;
    for(let i=0;i<10;i++){
      const z=-21+i*4.6+(i%3)*.37;
      const h=1.55+(i%4)*.075,base=DECK_Y+.92,px=x+side*(i%2 ? .14 : -.12);
      const coat=coats[(i+(side>0?1:0))%4];
      for(const step of [-1,1]){
        station.add(box(.15,h*.43,.14,rail,px,base+h*.215,z+step*.12));
        station.add(box(.15,h*.34,.12,coat,px,base+h*.6,z+step*.26));
      }
      station.add(box(.32,h*.43,.44,coat,px,base+h*.627,z));
      const head=new THREE.Mesh(new THREE.SphereGeometry(.157,8,6),skinTone);
      head.position.set(px,base+h*.91,z);station.add(head);
      station.add(box(.325,.106,.32,rail,px,base+h*.98,z));
      if(i%3===0){
        station.add(box(.32,.5,.29,trim,px,base+.29,z+.54));
        station.add(box(.035,.4,.035,rail,px,base+.69,z+.54));
      }
    }
    for(const z of [-14,0,14]){
      station.add(box(.48,.11,2.3,trim,side*5,DECK_Y+1.37,z));
      for(const dz of [-.84,.84])station.add(box(.14,.46,.12,rail,side*5,DECK_Y+1.14,z+dz));
    }
    // Сигналы и световые полосы видны ещё на подходе.
    station.add(box(.19,2.63,.19,rail,side*3.49,DECK_Y+2.1,29.4));
    station.add(box(.49,.92,.25,trim,side*3.49,DECK_Y+3.36,29.4));
    const light=new THREE.Mesh(new THREE.SphereGeometry(.175,10,6),signal);
    light.position.set(side*3.49,DECK_Y+3.53,29.55);station.add(light);
    for(let j=0;j<3;j++)station.add(box(2.76,.026,.18,safety,side*1.7,DECK_Y+.934,31.5+j*1.45));
  }
  bake(station);
  station.visible = false;
  skipHiddenTransforms(station);
  scene.add(station);

  // Четыре секции. Ось Z направлена к кабине, сцепки закрыты переходными мостиками.
  const train=new THREE.Group();
  const CAR=13.76, GAP=.32, TRAIN_LEN=4*CAR+3*GAP;
  const blue=new THREE.MeshStandardMaterial({color:0x008ccc,metalness:.21,roughness:.35,emissive:0x002037});
  const ink=new THREE.MeshStandardMaterial({color:0x111f31,roughness:.3,metalness:.28});
  const silver=new THREE.MeshStandardMaterial({color:0xd3e1ec,metalness:.24,roughness:.38});
  const gold=new THREE.MeshStandardMaterial({color:0xffc34d,emissive:0x653400});
  const lamp=new THREE.MeshBasicMaterial({color:0xf3ffff});
  const flank=tex(1024,256,(c,w,h)=>{
    const paint=c.createLinearGradient(0,0,0,h);
    for(const [v,col] of [[0,'#93e7ff'],[.13,'#00a8de'],[.62,'#007eba'],[1,'#035486']])paint.addColorStop(v,col);
    c.fillStyle=paint;c.fillRect(0,0,w,h);
    c.fillStyle='#122232';c.fillRect(0,34,w,106);
    const pane=c.createLinearGradient(0,40,0,140);
    pane.addColorStop(0,'#1b364f');pane.addColorStop(.5,'#507b95');pane.addColorStop(1,'#1f374a');
    for(let i=0;i<12;i++){
      const x=i*85+5;
      c.fillStyle=pane;c.fillRect(x,42,78,89);
      c.fillStyle='#beefff38';c.fillRect(x,45,78,5);
      c.fillStyle='#112839aa';c.fillRect(x+8,109,55,22);
    }
    c.fillStyle='#e6f5ff';c.fillRect(0,146,w,4);
    c.fillStyle='#ffcd47';c.fillRect(0,154,w,4);
    c.lineWidth=5;c.strokeStyle='#ffd262';
    for(let i=0;i<16;i++){
      c.save();c.translate(i*64+32,198);
      for(const s of [-1,1]){
        c.save();c.scale(s,1);c.beginPath();c.moveTo(0,21);c.lineTo(0,-5);
        c.bezierCurveTo(0,-29,29,-27,27,-6);c.bezierCurveTo(26,12,6,8,14,-4);c.stroke();c.restore();
      }
      c.restore();
    }
    for(const x of [158,512,866]){
      c.fillStyle='#092944';c.fillRect(x-62,22,124,221);
      for(const dx of [-58,2]){
        c.fillStyle='#059ace';c.fillRect(x+dx,25,56,215);
        c.fillStyle='#102c40';c.fillRect(x+dx+5,41,46,109);
        c.fillStyle=pane;c.fillRect(x+dx+8,44,40,103);
        c.fillStyle='#ffc945';c.fillRect(x+dx,234,56,5);
      }
      c.fillStyle='#f9ffff';c.fillRect(x-14,13,28,5);
    }
    c.fillStyle='#d4dfe4';c.fillRect(0,242,w,14);
  });
  const skin=new THREE.MeshStandardMaterial({map:flank,emissiveMap:flank,emissive:0x454545,roughness:.44});
  const face=tex(512,512,(c,w,h)=>{
    const pane=c.createLinearGradient(0,0,0,h);
    for(const [v,col] of [[0,'#061321'],[.32,'#42627a'],[.62,'#142e43'],[1,'#06111d']])pane.addColorStop(v,col);
    c.fillStyle=pane;c.fillRect(0,0,w,h);
    c.fillStyle='#07131f';c.fillRect(40,30,432,80);
    c.textAlign='center';c.font='bold 43px sans-serif';c.fillStyle='#ffce57';c.fillText('НҰРЛЫ ЖОЛ',256,87);
    c.strokeStyle='#b9efff30';c.lineWidth=28;c.beginPath();c.moveTo(146,123);c.lineTo(12,310);c.stroke();
    c.fillStyle='#f3ffff';c.font='900 55px sans-serif';c.fillText('LRT',256,381);
    c.font='bold 25px sans-serif';c.fillText('LRV  002',256,432);
  });
  const windshield=new THREE.MeshBasicMaterial({map:face});
  function carBody(end){
    const body=new THREE.Group();
    const nose=end?1.2:0, size=CAR-nose;
    body.add(box(2.69,2.78,size,blue,0,1.79,-nose/2));
    body.add(box(2.55,.36,size,ink,0,.33,-nose/2));
    body.add(box(2.56,.23,size,silver,0,3.28,-nose/2));
    for(const side of [-1,1]){
      const stripe=new THREE.Mesh(new THREE.PlaneGeometry(size-.03,2.75),skin);
      stripe.rotation.y=side*Math.PI/2;stripe.position.set(side*1.348,1.79,-nose/2);body.add(stripe);
      const lip=box(.15,.22,size,blue,side*1.27,3.22,-nose/2);lip.rotation.z=-side*.55;body.add(lip);
      body.add(box(.075,.08,size,gold,side*1.17,3.4,-nose/2));
    }
    for(const z of [-3.9,3.9]){
      body.add(box(1.72,.12,2.52,frame,0,3.45,z));
      for(let j=-3;j<=3;j++)body.add(box(1.39,.018,.1,rail,0,3.515,z+j*.27));
      body.add(box(2.09,.29,1.82,ink,0,.15,z));
    }
    if(end){
      const z=size/2-nose/2;
      // Сечения образуют наклонный лоб, скруглённые скулы и нижний обтекатель.
      const profile=[[.21,1.04,.73],[.44,1.23,1.08],[.98,1.34,1.2],[1.52,1.34,1.14],[2.95,1.28,.63],[3.25,1.18,.42],[3.39,1,.18]];
      const verts=[],ids=[];
      profile.forEach(([y,x,d],j)=>{
        const row=[[-1.34,0],[-x,d*.54],[-x*.84,d*.91],[-x*.62,d],[x*.62,d],[x*.84,d*.91],[x,d*.54],[1.34,0]];
        for(const [a,b] of row)verts.push(a,y,z+b);
        if(j)for(let i=0;i<7;i++){const a=(j-1)*8+i;ids.push(a,a+1,a+8,a+1,a+9,a+8);}
      });
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setIndex(ids);geo.computeVertexNormals();
      body.add(new THREE.Mesh(geo,blue));
      const visor=new THREE.Mesh(new THREE.PlaneGeometry(1.99,1.95),windshield);
      visor.rotation.x=.34;visor.position.set(0,2.22,z+.895);body.add(visor);
      for(const side of [-1,1]){
        const blade=box(.55,.1,.07,lamp,side*.89,1.1,z+1.135);blade.rotation.z=side*.33;blade.rotation.y=side*.22;body.add(blade);
        body.add(box(.16,.12,.09,lamp,side*.77,.84,z+1.174));
      }
      body.add(box(1.2,.19,.15,ink,0,.56,z+1.09));
      body.add(box(1.94,.06,.11,gold,0,.71,z+1.15));
    }
    return body;
  }
  for(let i=0;i<4;i++){
    const car=carBody(i===0||i===3);
    car.position.set(0,DECK_Y+.92,-CAR/2-i*(CAR+GAP));
    if(i===3)car.rotation.y=Math.PI;
    train.add(car);
    if(i!==3)train.add(box(2.43,3.07,GAP+.02,ink,0,DECK_Y+2.69,-(i+1)*(CAR+GAP)+GAP/2));
  }
  bake(train);
  train.visible=false;
  skipHiddenTransforms(train);
  scene.add(train);
  // Общая геометрия и материалы. Этот состав неподвижен относительно платформы.
  const parked=train.clone();
  parked.visible=true;
  parked.position.set(1.7,0,TRAIN_LEN/2);
  station.add(parked);

  let roofY=DECK_Y+.92+3.524, service=null;
  // Подводим поезд к участку с трамплином заранее, пока он за горизонтом.
  function prepare(s){
    const seg=segs(s).find(g=>g.from<=s && g.to>s);
    if(seg)service={seg,s,dir:Math.random()<.5?-1:1};
  }
  let segs = () => [];
  const tr = { seg: null, s: 0, v: 0, lane: 1.2 };

  function segAt(s, segments) { return segments.find((g) => s >= g.from - 160 && s <= g.to + 20) || null; }

  function update(dt, d, holdNext=false) {
    // пролёты в зоне видимости
    want.clear();
    const segments = segs(d);
    for (const g of segments) {
      if (g.to < d - 40 || g.from > d + CFG.viewDistance + 60) continue;
      const k0 = Math.max(0, Math.floor((d - 40 - g.from) / SPAN)), k1 = Math.floor((Math.min(g.to, d + CFG.viewDistance + 60) - g.from) / SPAN);
      for (let k = k0; k <= k1; k++) want.add(g.from + k * SPAN);
    }
    for (const {batch, local} of spanBatches) {
      batch.count = 0;
      batch.visible = want.size > 0;
      for (const s of want) {
        matrix.makeTranslation(X, 0, d - s).multiply(local);
        batch.setMatrixAt(batch.count++, matrix);
      }
      uploadInstances(batch);
    }

    // Переиспользуем павильон после того, как он полностью ушёл за камеру.
    const g = segAt(d, segments);
    let label = null;
    const stop=g && (g.stops||[g]).find(p=>p.station>d-60);
    if (stop) {
      const ahead = stop.station - d;
      station.visible = ahead < 260 && ahead > -60;
      station.position.set(X, 0, -ahead);
      if (stop !== station.userData.seg) {
        station.userData.seg = stop;
        station.userData.label={name:'LRT · '+stop.name[2]+' · '+stop.name[0],ru:t('станция «{0}»',t(stop.name[1]))};
        const [kz, ru, code] = stop.name;
        if (signMat.map) signMat.map.dispose();
        signMat.map = tex(512, 72, (c, w, h) => {
          c.fillStyle = '#0d3a63'; c.fillRect(0, 0, w, h);
          c.fillStyle = '#f2c230'; c.fillRect(0, 0, 70, h);
          c.fillStyle = '#0d3a63'; c.font = '900 30px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(code), 35, h / 2);
          c.fillStyle = '#fff'; c.textAlign = 'left'; let fs = 34; c.font = `900 ${fs}px sans-serif`;
          while (c.measureText(kz).width > w - 90 && fs > 18) { fs -= 2; c.font = `900 ${fs}px sans-serif`; }
          c.fillText(kz, 84, h / 2 + 2);
        });
        signMat.needsUpdate = true;
      }
      if (ahead < 230 && ahead > 40) label = station.userData.label;
    } else station.visible = false;

    // поезд: идёт навстречу или в ту же сторону; ушёл из вида — новый рейс
    // поезд всегда целиком на эстакаде: полотно идёт от g.from до g.to + SPAN
    const deckLo = g ? g.from : 0, deckHi = g ? g.to + SPAN : 0;
    const clampHead = () => {
      // s — голова поезда; навстречу хвост дальше головы, попутно — ближе
      if (tr.v < 0) tr.s = Math.min(Math.max(tr.s, deckLo), deckHi - TRAIN_LEN);
      else tr.s = Math.min(Math.max(tr.s, deckLo + TRAIN_LEN), deckHi);
    };
    const respawn = () => {
      tr.v = Math.random() < 0.6 ? -15 : 15;
      tr.s = tr.v < 0 ? d + 125 : d + 60;
      clampHead();
    };
    if (g && tr.seg !== g) { tr.seg = g; respawn(); }
    if (tr.seg && g) {
      if(service?.seg===g && !service.ready){
        service.ready=true;
        tr.v=service.dir<0 ? -6 : 4;
        tr.s=service.s+99+(tr.v>0 ? TRAIN_LEN : 0);
      }
      const waiting=service?.seg===g && d<service.s+66;
      if(!waiting)tr.s += tr.v * dt;
      clampHead();                                     // доехал до конца эстакады — стоит в тупике
      let lo = tr.v < 0 ? tr.s : tr.s - TRAIN_LEN, hi = lo + TRAIN_LEN;
      if (!holdNext && (hi < d - 60 || (!waiting && tr.v > 0 && lo > d + 240))){
        respawn();
        lo=tr.v<0?tr.s:tr.s-TRAIN_LEN;hi=lo+TRAIN_LEN;
      }
      tr.lo=lo; tr.hi=hi;
      tr.speed=waiting?0:tr.v;
      // полотно рисуется только рядом (d-40 … d+200): за этими пределами поезд не показываем
      train.visible = hi >= d-40 && lo <= d+CFG.viewDistance+12;
      // Оба направления обслуживают дальний путь, ближний открыт для обхода.
      train.position.set(X - 1.7, 0, -(tr.s - d));
      train.rotation.y = tr.v < 0 ? 0 : Math.PI;
    } else { train.visible = false; tr.seg = null; }
    return label;
  }

  // Проходимая часть эстакады. Оставляем место на спуск перед башней станции.
  function runway(s){
    const g=segs(s).find(seg=>s>=seg.from && s<seg.to);
    if(!g)return 0;
    for(const stop of g.stops||[g]){
      // Нос поезда в 28 м от центра. Спрыгиваем за 11 м до него.
      if(s<stop.station-39)return stop.station-39;
      if(s<stop.station+55)return 0;
    }
    return 0;
  }
  // Правая платформа станции: с какого места на неё можно перейти с ближнего пути,
  // до какого места бежать (дальше спуск на дорогу). На ближнем пути стоит поезд
  // от station-28, поэтому переход — до boardBy.
  function platform(s){
    const g=segs(s).find(seg=>s>=seg.from-60 && s<seg.to+60);
    if(!g)return null;
    for(const stop of g.stops||[g]){
      if(s>=stop.station-70 && s<stop.station+22)
        return {start:stop.station-56, boardBy:stop.station-31, end:stop.station+22};
    }
    return null;
  }
  // Опоры стоят в начале каждого пролёта. У станции есть ещё кабина лифта.
  function crossingClear(from,to){
    const clearance=1.25;
    for(const seg of segs(from)){
      const k=Math.max(0,Math.ceil((from-clearance-seg.from)/SPAN));
      const pole=seg.from+k*SPAN;
      if(pole<=seg.to && pole<=to+clearance)return false;
      for(const stop of seg.stops||[seg]){
        const lift=stop.station-27;
        if(lift+3.55>=from && lift-3.55<=to)return false;
      }
    }
    return true;
  }
  return { crossingClear, runway, platform, platX:X+3.95, prepare, get roofY(){return roofY;}, farX:X-1.7, runnerX:X+1.7, runnerY:DECK_Y+.92, update, setSegments(fn) { segs = fn; }, STATIONS, train, tr };
}




