import { uploadInstances } from './perf.js';
import { weatherState } from './weather.js';
import { frame } from './extrasState.js';
// Свет степного неба. Один купол с текстурой, без полноэкранных фильтров.
// Цветокоррекция — только через свет, туман и экспозицию: ни одного лишнего прохода.
import * as THREE from 'three';
import { createBackdrop } from './backdrop.js';
import { useRim } from './newRunner.js';
import { skyPhoto } from './photo.js';
// какое фото неба к какому режиму
const PHOTO = { day: 'day', spring: 'cloud', autumn: 'cloud', sunset: 'sunset', dawn: 'dawn', snow: 'snow', rain: 'rain' };

const palettes = {
  day:    ['#c2d4f5','#78a3db','#82a6d8','#a7b9d6','#b4c4dc'],
  snow:   ['#648bad','#83a2bc','#b3b8be','#b0babe','#c4ccd1'],
  dawn:   ['#769ac2','#79a3c9','#8d95ac','#a9a3b2','#b5aab4'],
  sunset: ['#8397bb','#a79cb2','#df9e82','#e3ac88','#e6b48e'],
  // сезоны днём: весной — розоватая дымка, осенью — золотистый низ
  spring: ['#30719d','#4f99c4','#8db8cc','#a6b8bf','#b3c1c6'],
  autumn: ['#30719d','#4f99c4','#8db8cc','#aeb6b6','#bdbfbb'],
  night:  ['#060a16','#0b1226','#182238','#38384a','#5e5452'],
  polar:  ['#0d1626','#182439','#2c394e','#4c5362','#726d6e'],
  // дождь: низкая серая облачность; ночью — подсветка города снизу
  rain:   ['#a5a6a7','#bbbbbd','#a4a5a6','#8c8e91','#94979b'],
  rainnight:['#101a30','#1d2942','#32405a','#4d566e','#706a78']
};
// Свет по режимам: небо, отражение от земли, солнце/луна, экспозиция, сила тени.
// Ночь чуть темнее и холоднее, чтобы читались фонари; дождь — рассеянный свет.
const LIGHT = {
  day:      {sky:0xdfe8f5,ground:0x8c8880,hemi:.5,sun:0xffefd6,power:3.3,exp:.98,shade:1,   contact:.52,fog:.48,gloss:.55},
  snow:     {sky:0xe2eaf2,ground:0xc4c9ce,hemi:.55,sun:0xffefd8,power:2.5,exp:1.02,shade:.95, contact:.5, fog:.42,gloss:.55},
  dawn:     {sky:0xe0e0ea,ground:0x8d8684,hemi:.6,sun:0xffd9b4,power:2.9,exp:1.12,shade:1,   contact:.5, fog:.46,gloss:.72},
  sunset:   {sky:0xd8d6dc,ground:0x8a7a6c,hemi:.6, sun:0xffb673,power:3.6,exp:1.16,shade:1,   contact:.52,fog:.46,gloss:.75},
  spring:   {sky:0xdfe8ee,ground:0x8c8a82,hemi:.5, sun:0xfff0de,power:3.2,exp:1.04,shade:1,   contact:.52,fog:.44,gloss:.6},
  autumn:   {sky:0xdfe5ea,ground:0x8f867a,hemi:.5, sun:0xffe6c4,power:3.2,exp:1.04,shade:1,  contact:.54,fog:.44,gloss:.6},
  night:    {sky:0x9aa8c4,ground:0x857668,hemi:.8,sun:0xb4caff,power:.8, exp:1.2, shade:.6,  contact:.44,fog:.4,gloss:.42},
  polar:    {sky:0xa2adc4,ground:0x8a8a90,hemi:.82,sun:0xbccdff,power:.7, exp:1.16,shade:.55, contact:.42,fog:.36,gloss:.4},
  rain:     {sky:0xd2d6da,ground:0x74767a,hemi:.75,sun:0xeceeef,power:1.0,exp:1.08,  shade:.38, contact:.64,fog:.3,gloss:.72},
  rainnight:{sky:0x9dadd8,ground:0x84767e,hemi:1.12,sun:0xa9bdec,power:.6, exp:1.18,shade:.4,  contact:.5, fog:.32}
};
// Цвет: киношная кривая ACES гасит насыщенность, поэтому возвращаем её здесь же.
// Это часть обычного шейдера материалов — отдельного прохода по экрану нет.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    vec3 c = ACESFilmicToneMapping( color );
    float l = dot( c, vec3( .2126, .7152, .0722 ) );
    c = max( mix( vec3( l ), c, 1.17 ), 0. );
    c = mix( c, c * c * ( 3. - 2. * c ), .22 );                              // чуть глубже контраст                             // цвет как на фотографии, без подкраски теней
    return saturate( c );
  }`);
// Фонари светят по-настоящему: один «источник» в шейдере считает сразу два бесконечных ряда опор.
// Ряд A — от position с шагом 24 м; ряд B сдвинут на distance по X, а в decay упакованы его шаг и сдвиг по Z.
// Поэтому свет ложится на дорогу, дома, машины и людей, а стоит как одна лампа.
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace(
  'void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {',
  `vec4 lampRow( vec3 toLamp, float period ) {
    vec3 ax = viewMatrix[ 0 ].xyz, ay = viewMatrix[ 1 ].xyz, az = viewMatrix[ 2 ].xyz;
    float dz = dot( toLamp, az ), z = dz - period * floor( dz / period + .5 );
    float x = dot( toLamp, ax ), y = dot( toLamp, ay );
    float r = ( z * z + x * x * .55 ) / ( period * period * .3 );
    float k = saturate( 1. - r );
    return vec4( normalize( toLamp + az * ( z - dz ) ), k * k * smoothstep( -7., 1.5, y ) );
  }
  void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
    if ( pointLight.decay > 1000. ) {
      light.color = vec3( 0. ); light.direction = vec3( 0., 1., 0. ); light.visible = false;
      if ( pointLight.color.r > 0. ) {
        vec3 to = pointLight.position - geometryPosition;
        float period = floor( pointLight.decay / 100. ), off = pointLight.decay - period * 100.;
        vec4 a = lampRow( to, 24. );
        vec4 b = lampRow( to + viewMatrix[ 0 ].xyz * pointLight.distance + viewMatrix[ 2 ].xyz * off, period );
        light.direction = normalize( a.xyz * a.w + b.xyz * b.w + vec3( 1e-4 ) );
        light.color = pointLight.color * min( a.w + b.w, 1.25 );
        light.visible = true;
      }
      return;
    }`);
// Контровой свет курьера: тонкий светлый край отделяет его от дороги.
export const heroRim = { value: new THREE.Color(0x000000) };
function rimShader(shader) {
  shader.uniforms.uRim = heroRim;
  shader.fragmentShader = 'uniform vec3 uRim;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',
    `float rimK = 1. - saturate( dot( normal, normalize( vViewPosition ) ) );
     outgoingLight += uRim * smoothstep( .62, 1., rimK ) * .75 * saturate( .5 + normal.y * .6 );
     #include <opaque_fragment>`);
}
useRim(rimShader);
export function rimLight(object) {
  object.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) {
    if (!m.isMeshStandardMaterial || m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) continue;
    m.onBeforeCompile = rimShader; m.needsUpdate = true;
  } });
}
const W = 2048, H = 512, horizon = H * 0.8;
// Небо для дешёвых отражений (лак машин, стёкла): верх, горизонт, земля и сила.
// Общие uniform-объекты: шейдеры читают их сами, без пересборки программ.
export const skyReflection = {
  uEnvTop: { value: new THREE.Color(0x7fc1ef) },
  uEnvHorizon: { value: new THREE.Color(0xdcedfa) },
  uEnvGround: { value: new THREE.Color(0x3a3833) },
  uEnvStrength: { value: 0.55 },
  // солнце для бликов на стёклах: направление (мир), цвет, сила блика по режиму
  uSunDir: { value: new THREE.Vector3(-0.5, 0.7, 0.4).normalize() },
  uSunColor: { value: new THREE.Color(0xfff0d4) },
  uSunGlint: { value: 1 },
};

// Periodic value noise keeps the panorama seamless without consuming gameplay RNG.
function cloudField() {
  let seed = 711;
  const grid = Float32Array.from({length:256*256}, () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  });
  function noise(x,y,period) {
    const i = Math.floor(x), j = Math.floor(y);
    const u=x-i, v=y-j, a=u*u*(3-2*u), b=v*v*(3-2*v);
    const l=i&(period-1), r=(i+1)&(period-1), t=(j&255)*256, d=((j+1)&255)*256;
    return ((1-a)*grid[t+l]+a*grid[t+r])*(1-b)+((1-a)*grid[d+l]+a*grid[d+r])*b;
  }
  const field = new Uint8Array(1024*192);
  for(let y=0;y<192;y++) for(let x=0;x<1024;x++) {
    const altitude=(192-y)/192;
    let sum=0;
    for(let i=0;i<5;i++) {
      const scale=1<<i;
      sum+=noise(x/64*scale, (1-altitude)*scale*14 + i*23, 16*scale)/scale;
    }
    field[y*1024+x]=Math.round(sum*128);
  }
  return field;
}

// ---------- дальний силуэт Астаны ----------
// Рисуется в текстуру неба: ни одного объекта и вызова отрисовки сверх купола.
// u = 0.75 текстуры — направление вперёд по улице (−Z), u = 0.25 — назад (для поворотов).
// Купол виден изнутри, поэтому на экране рисунок зеркален: +x в текстуре — левее на экране.
// Высоты в пикселях текстуры (≈5.7 px на градус).
const AHEAD = W * 0.75, BEHIND = W * 0.25;
// Какие силуэты скрыть: здание уже стоит на улице (см. landmarks.js).
const hidden = new Set();
let repaint = null, towerAhead = null;
export function setSkylineHidden(keys) {
  hidden.clear(); for (const k of keys) hidden.add(k);
  if (towerAhead) towerAhead.visible = !hidden.has('baiterek');
  repaint?.();
}
function skylinePath(ctx, base) {
  const P = (pts, x0) => { ctx.beginPath(); ctx.moveTo(x0 + pts[0][0], base - pts[0][1]); for (const [x, y] of pts.slice(1)) ctx.lineTo(x0 + x, base - y); ctx.closePath(); ctx.fill(); };
  const R = (x, w, h) => ctx.fillRect(x - w / 2, base - h, w, h);
  return { P, R };
}
// Рядовая застройка: детерминированный «шум» кварталов, свой у каждой стороны.
function blocks(ctx, base, from, to, seed, hMin, hMax, windows) {
  let s = seed;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216;
  for (let x = from; x < to;) {
    const w = 6 + r() * 14, h = hMin + r() * r() * (hMax - hMin);
    ctx.fillRect(x, base - h, w, h);
    if (r() < 0.3) ctx.fillRect(x + w * 0.3, base - h - 3, w * 0.25, 3);    // будка на крыше
    if (windows) windowsIn(x, base - h, w, h, r, windows);
    x += w + (r() < 0.25 ? 2 + r() * 6 : 0);
  }
  function windowsIn(x, y, w, h, rr, ctxW) {
    const fill = ctx.fillStyle;
    for (let yy = y + 2; yy < base - 2; yy += 3) for (let xx = x + 1; xx < x + w - 1; xx += 2.5)
      if (rr() < 0.18) { ctx.fillStyle = ctxW[(rr() * ctxW.length) | 0]; ctx.fillRect(xx, yy, 1, 1); }
    ctx.fillStyle = fill;
  }
}
function landmarksAt(ctx, base, x0, gold, night, windows) {
  const { P, R } = skylinePath(ctx, base);
  // Абу-Даби Плаза: самая высокая, тонкая, со ступенчатым скосом
  if (!hidden.has('plaza')) P([[-8,0],[-8,34],[-6,34],[-6,62],[-5,62],[-5,90],[4,90],[4,62],[5,62],[5,34],[14,34],[14,0]], x0 - 64);
  // «Северное сияние»: три башни с волнистыми срезами
  if (!hidden.has('lights')) { P([[-5,0],[-5,34],[0,38],[5,33],[5,0]], x0 - 102); P([[-5,0],[-5,41],[0,46],[5,40],[5,0]], x0 - 92); P([[-4,0],[-4,29],[0,33],[4,28],[4,0]], x0 - 83); }
  // «Изумрудные башни»: две призмы с наклонной кровлей
  P([[-5,0],[-5,38],[5,44],[5,0]], x0 + 34); P([[-4,0],[-4,30],[4,35],[4,0]], x0 + 46);
  // Хазрет Султан: купол на барабане и четыре минарета
  if (!hidden.has('mosque')) {
    R(x0 - 150, 22, 12); ctx.beginPath(); ctx.ellipse(x0 - 150, base - 12, 10, 11, 0, Math.PI, 0); ctx.fill();
    for (const dx of [-15, -10, 10, 15]) { R(x0 - 150 + dx, 2, 26); P([[-1.4,26],[0,30],[1.4,26]], x0 - 150 + dx); }
  }
  // Хан Шатыр: шатёр с вогнутыми стенками и смещённой вершиной со шпилем
  const tent = () => { ctx.beginPath(); ctx.moveTo(x0 + 66, base); ctx.quadraticCurveTo(x0 + 92, base - 8, x0 + 102, base - 40);
    ctx.lineTo(x0 + 104, base - 40); ctx.quadraticCurveTo(x0 + 110, base - 10, x0 + 136, base); ctx.closePath(); ctx.fill(); };
  const khan = !hidden.has('khan');
  if (khan) { tent(); R(x0 + 103, 1, 46); }
  // Пирамида
  if (!hidden.has('pyramid')) P([[-15,0],[0,19],[15,0]], x0 + 156);
  // Байтерек: ствол, «крона» веером и золотой шар
  const bai = false;                             // крупный Байтерек впереди рисует backdrop.js
  if (bai) {
    R(x0, 3, 30);
    P([[-1.5,27],[-8,36],[-6,40],[0,33],[6,40],[8,36],[1.5,27]], x0);
  }
  const fill = ctx.fillStyle;
  ctx.fillStyle = gold;
  if (bai) { ctx.beginPath(); ctx.arc(x0, base - 39.5, 4.2, 0, Math.PI * 2); ctx.fill(); }
  if (night) {
    if (bai) {
      const glow = ctx.createRadialGradient(x0, base - 39.5, 2, x0, base - 39.5, 16);
      glow.addColorStop(0, '#ffd97a88'); glow.addColorStop(1, '#ffd97a00');
      ctx.fillStyle = glow; ctx.fillRect(x0 - 16, base - 56, 32, 32);
    }
    // контурная подсветка Хан Шатыра и огни башен
    if (khan) { ctx.fillStyle = '#9fd8ff40'; tent(); }
    ctx.fillStyle = windows[0];
    for (const [x, top] of [...(hidden.has('plaza') ? [] : [[-64, 86]]), ...(hidden.has('lights') ? [] : [[-92, 40], [-102, 33]]), [34, 37], [46, 29]])
      for (let y = 4; y < top; y += 3) for (let dx = -3; dx <= 3; dx += 2) if (((x * 7 + y * 13 + dx * 5) & 7) < 2) ctx.fillRect(x0 + x + dx, base - y, 1, 1);
  }
  ctx.fillStyle = fill;
}
const cityTint = mode => /night|polar/.test(mode) ? 0x060a18 : mode === 'sunset' ? 0x6a5560 : mode === 'dawn' ? 0x5d6472 : mode === 'snow' ? 0x7d8ea3 : mode === 'spring' || mode === 'autumn' ? 0x6d7a86 : 0x5a76a0;
function paintSkyline(ctx, mode) {
  const night = mode === 'night' || mode === 'polar' || mode === 'rainnight';
  const wet = mode === 'rain' || mode === 'rainnight';
  const sky = palettes[mode];
  const horizonC = new THREE.Color(sky[4]);
  // воздушная перспектива: дальний слой почти растворён в дымке, ближний — темнее
  const tint = new THREE.Color(cityTint(mode));
  const layer = (k) => '#' + horizonC.clone().lerp(tint, k).getHexString();
  // золотой шар тоже в дымке: в дождь почти растворяется вместе со зданиями
  const gold = '#' + horizonC.clone().lerp(new THREE.Color(night ? 0xffd27a : 0xd9a640), wet ? (night ? 0.6 : 0.32) : 0.88).getHexString();
  const windows = night ? ['#ffd99a', '#ffe9c4', '#ffc778', '#bcd8ff'] : null;
  const base = horizon + 1;
  const far = wet ? 0.18 : 0.26, mid = wet ? 0.3 : 0.44;
  for (const [x, seed] of [[AHEAD, 11], [BEHIND, 29]]) {
    ctx.fillStyle = layer(far);
    blocks(ctx, base, x - 260, x + 260, seed, 4, 22, null);
    ctx.fillStyle = layer(mid);
    if (x === AHEAD) landmarksAt(ctx, base, x, gold, night, windows || ['#fff']);
    else { blocks(ctx, base, x - 120, x + 120, seed + 7, 8, 30, windows); }
  }
  // по всему кругу — низкая сплошная застройка, чтобы горизонт не обрывался
  ctx.fillStyle = layer(far * 0.8);
  blocks(ctx, base, 0, W, 53, 2, 9, null);
  // дымка у земли: низ силуэтов растворяется в цвете горизонта
  const haze = ctx.createLinearGradient(0, base - 16, 0, base);
  haze.addColorStop(0, sky[4] + '00'); haze.addColorStop(1, sky[4] + (wet ? 'e0' : 'b0'));
  ctx.fillStyle = haze; ctx.fillRect(0, base - 16, W, 17);
}

function makeSky(scene,onSky) {
  const canvas=document.createElement('canvas');
  canvas.width=W; canvas.height=H;
  const ctx=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=THREE.RepeatWrapping;
  texture.generateMipmaps=false;
  texture.minFilter=THREE.LinearFilter;
  const dome=new THREE.Mesh(
    new THREE.SphereGeometry(740,56,16,0,2*Math.PI,Math.PI*0.1,Math.PI*0.5),
    new THREE.MeshBasicMaterial({map:texture,side:THREE.BackSide,fog:false,toneMapped:false,depthWrite:false})
  );
  dome.renderOrder=-100;
  dome.name='Astana sky';
  scene.add(dome);
  const field=cloudField();
  const layer=document.createElement('canvas');
  layer.width=1024; layer.height=192;
  const lc=layer.getContext('2d'), pixels=lc.createImageData(1024,192);
  let previous='';
  let current=null;
  const shots={};
  // Сборка неба из готового слоя облаков: дёшево, вызывается и при смене силуэта.
  function compose(mode) {
    const colors=palettes[mode];
    const gradient=ctx.createLinearGradient(0,0,0,horizon);
    [0,0.52,0.79,0.95,1].forEach((p,i)=>gradient.addColorStop(p,colors[i]));
    ctx.fillStyle=gradient; ctx.fillRect(0,0,W,H);
    const shot=shots[mode];
    if(shot){ ctx.drawImage(shot,0,0,W,H); paintSkyline(ctx,mode); texture.needsUpdate=true; onSky?.(canvas,mode); return; }
    const dusk=mode==='sunset', warm=dusk||mode==='dawn';
    const x=W*(dusk?0.789:0.711), y=horizon-(dusk?36:62);
    if(warm) {
      const glow=ctx.createRadialGradient(x,y,6,x,y,156);
      glow.addColorStop(0,'#fffbe3'); glow.addColorStop(0.17,'#ffdc94df');
      glow.addColorStop(0.48,'#ffad614f'); glow.addColorStop(1,'#ffad6100');
      ctx.fillStyle=glow; ctx.fillRect(0,0,W,H);
      ctx.fillStyle='#fffee9'; ctx.beginPath(); ctx.arc(x,y,9,0,Math.PI*2); ctx.fill();
    }
    ctx.drawImage(layer,0,horizon-384,W,384);
    paintSkyline(ctx,mode);
    texture.needsUpdate=true;
    onSky?.(canvas,mode);
  }
  repaint=()=>{ if(current) compose(current); };
  const want=(mode)=>{ if(PHOTO[mode]&&!shots[mode])skyPhoto(PHOTO[mode]).then(im=>{ if(!im)return; shots[mode]=im; if(current===mode)compose(mode); }); };
  return function paint(mode,winter) {
    const key=mode+String(winter);
    if(previous===key) return;
    previous=key;
    current=mode;
    want(mode);
    const dusk=mode==='sunset', warm=dusk||mode==='dawn';
    const dark=mode==='night'||mode==='polar'||mode==='rainnight';
    const wet=mode==='rain'||mode==='rainnight';
    const base=mode==='rainnight'?[38,42,58]:wet?[112,124,141]:dark?[56,68,105]:warm?[129,100,147]:[166,194,220];
    const lit=mode==='rainnight'?[92,86,100]:wet?[192,201,212]:dark?[117,124,162]:warm?[255,213,174]:[255,255,252];
    const alpha=wet?0.9:dark?(winter?0.56:0.17):winter?0.78:0.69;
    const low=wet||winter?94:126;
    const data=pixels.data;
    for(let i=0;i<field.length;i++) {
      const row=i>>10, v=field[i];
      const density=THREE.MathUtils.smoothstep(v,low,171);
      const light=THREE.MathUtils.clamp(0.82+(field[i>=2048?i-2048:i]-v)*0.022-(v-143)*0.006,0,1);
      for(let k=0;k<3;k++) data[4*i+k]=base[k]+(lit[k]-base[k])*light;
      data[4*i+3]=255*density*alpha*Math.min(1,row/28,(191-row)/22);
    }
    lc.putImageData(pixels,0,0);
    compose(mode);
  };
}

// One instanced draw for contact shadows, including devices without shadow maps.
function makeContacts(scene) {
  const c=document.createElement('canvas'); c.width=c.height=64;
  const g=c.getContext('2d'), grad=g.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'#ffffff'); grad.addColorStop(0.48,'#ffffffc0'); grad.addColorStop(1,'#ffffff00');
  g.fillStyle=grad; g.fillRect(0,0,64,64);
  const geo=new THREE.PlaneGeometry(1,1); geo.rotateX(-Math.PI/2);
  const mat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),color:0x101931,fog:false,
    depthWrite:false,transparent:true,toneMapped:false,opacity:0.52});
  const batch=new THREE.InstancedMesh(geo,mat,48);
  batch.name='Contact shadows'; batch.count=0; batch.frustumCulled=false;
  batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(batch);
  const matrix=new THREE.Matrix4();
  function add(x,y,z,w,l) {
    matrix.makeScale(w,1,l).setPosition(x,y+0.018,z);
    batch.setMatrixAt(batch.count++,matrix);
  }
  const vehicles=new Set(['car','bus','truck','tow','plow','sweeper','police','govcar','wcar','limo']);
  const people=new Set(['walker','jay','scooter']);
  const update=(st,objects,curb,quality) => {
    frame.st=st;                                  // курьер — для флажков (только чтение)
    batch.count=0;
    const h=Math.max(0,st.y-st.ground);
    const scale=1/(1+h*0.24);
    add(st.x,Math.max(curb,st.ground),0,1.28*scale,1.04*scale);
    for(const o of objects) {
      if(batch.count>=48) break;
      const z=o.obj.position.z;
      if(!o.obj.visible || z>8 || z<-(quality>=2?32:62)) continue;
      // прохожие тоже «стоят» на земле: маленькое круглое пятно, только вблизи
      if(people.has(o.type)) { if(z>-36) add(o.x,Math.max(0,o.obj.position.y),z,0.95,0.95); continue; }
      if(!vehicles.has(o.type)) continue;
      add(o.x,0,z,o.p.w*1.48,o.p.len*1.23);
    }
    uploadInstances(batch);
  };
  update.tone=(opacity,night)=>{ mat.opacity=opacity; mat.color.setHex(night?0x0a0f22:0x101931); };
  return update;
}

export function createLighting(scene,sun,hemi,renderer,range) {
  // Небо освещает всё вокруг: из него собирается карта окружения для бликов и мягкого света
  const pmrem=new THREE.PMREMGenerator(renderer), eq=document.createElement('canvas'); eq.width=256; eq.height=128;
  const ex=eq.getContext('2d'), eqTex=new THREE.CanvasTexture(eq); eqTex.colorSpace=THREE.SRGBColorSpace; eqTex.mapping=THREE.EquirectangularReflectionMapping;
  let envMap=null;
  function light(canvas,mode) {
    ex.fillStyle=palettes[mode][0]; ex.fillRect(0,0,256,14);
    ex.drawImage(canvas,0,0,W,horizon,0,13,256,52);
    // днём стены освещает не только синева неба, но и солнечный отсвет улицы: без этой поправки бежевый камень становился голубым
    if(!/night|polar/.test(mode)){ex.fillStyle=mode==='sunset'||mode==='dawn'?'rgba(226,200,176,.3)':'rgba(222,206,182,.6)';ex.fillRect(0,0,256,65);}
    const g=ex.createLinearGradient(0,64,0,128); g.addColorStop(0,palettes[mode][3]); g.addColorStop(.14,/night|polar/.test(mode)?'#1b1b1e':mode==='snow'?'#a9aeb3':'#6c6a66'); g.addColorStop(1,/night|polar/.test(mode)?'#141416':mode==='snow'?'#8f9499':'#4b4a48');
    ex.fillStyle=g; ex.fillRect(0,64,256,64);
    eqTex.needsUpdate=true;
    const next=pmrem.fromEquirectangular(eqTex); scene.environment=next.texture; envMap?.dispose(); envMap=next;
    scene.environmentIntensity=/night|polar/.test(mode)?1.3:mode==='sunset'||mode==='dawn'?1.05:.8;
  }
  const paint=makeSky(scene,light), contacts=makeContacts(scene), backdrop=createBackdrop(scene);
  towerAhead=backdrop.tower;
  const direction=new THREE.Vector3();
  scene.fog=new THREE.Fog(0xe4f2fc,range*0.45,range);
  sun.shadow.normalBias=0.025;
  sun.shadow.camera.updateProjectionMatrix();
  function set(winter,night,period) {
    const warm=!night && (period==='dawn'||period==='sunset');
    // дождь бывает только без снега; переключается в weather.set до вызова set()
    const wet=weatherState.rain && !winter;
    const mode=wet?(night?'rainnight':'rain'):night?(winter?'polar':'night'):warm?period:winter?'snow':weatherState.season==='spring'?'spring':weatherState.season==='autumn'?'autumn':'day';
    const L=LIGHT[mode];
    const horizonColor=palettes[mode][4];
    scene.background=new THREE.Color(horizonColor);
    scene.fog.color.set(horizonColor);
    scene.fog.near=range*L.fog;
    paint(mode,winter);
    backdrop.tone(horizonColor,cityTint(mode),night,wet);
    hemi.color.set(L.sky);
    hemi.groundColor.set(L.ground);
    hemi.intensity=L.hemi;
    sun.color.set(L.sun);
    sun.intensity=L.power;
    sun.shadow.intensity=L.shade;
    renderer.toneMappingExposure=L.exp;
    heroRim.value.set(L.sun).multiplyScalar(night ? .3 : wet ? .28 : warm ? .75 : .55);
    contacts.tone(L.contact,night);
    const sky=palettes[mode];
    skyReflection.uEnvTop.value.set(sky[2]);
    skyReflection.uEnvHorizon.value.set(sky[4]);
    // асфальт в отражении: тёмный, с оттенком света от земли
    skyReflection.uEnvGround.value.set(L.ground).multiplyScalar(night?0.18:0.34);
    skyReflection.uEnvStrength.value=L.gloss;
    // закат и рассвет: солнце низко впереди — длинные тени тянутся к камере
    if(warm && !wet) direction.set(period==='sunset'?-6:6,4.3,-12.5);
    else direction.set(-8,night?10:wet?16:13,night?-6:6);
    skyReflection.uSunDir.value.copy(direction).normalize();
    skyReflection.uSunColor.value.set(L.sun);
    // блик солнца в окнах: ярче всего на закате, в пасмурную погоду и ночью нет
    skyReflection.uSunGlint.value=wet||night?0:warm?3.2:winter?1.1:1.6;
    return horizonColor;
  }
  function follow(x) {
    sun.target.position.set(x,0,-3);
    sun.position.copy(sun.target.position).add(direction);
  }
  return {set,follow,contacts,scroll:backdrop.scroll,backdrop};
}
