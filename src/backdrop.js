// Силуэты кварталов за домами: чтобы за первой линией зданий не было пустоты.
// Это плоские щиты, а не здания: один вызов отрисовки и ~360 треугольников на весь город.
// Всё движение — в шейдере (сдвиг по пройденному пути), процессор меняет одно число за кадр.
// Глубина прижата к самому дальнему краю, поэтому щит никогда не закроет настоящее здание.
import * as THREE from 'three';

const CELL = 128, TALL = 256, SPAN = 720, AHEAD = 560;
// ширина к высоте для каждого силуэта атласа
const ASPECT = [1.5, .8, 1.15, .42, .5, .55, 1.25, 1, 1.7, .7];

function atlas() {
  const c = document.createElement('canvas'); c.width = CELL * ASPECT.length; c.height = TALL;
  const g = c.getContext('2d');
  let s = 97;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216;
  // красный канал — тон стены, зелёный — горящие окна
  const tone = k => `rgb(${k * 255 | 0},0,0)`;
  let ox = 0;
  const box = (x, w, h, k = 1) => {                 // x, w — доли ячейки, h — доля высоты
    const X = ox + 5 + x * (CELL - 10), W = w * (CELL - 10), H = h * (TALL - 8), Y = TALL - H;
    g.fillStyle = tone(k); g.fillRect(X, Y, W, H);
    g.fillStyle = tone(k * .9); g.fillRect(X + W * .72, Y, W * .28, H);      // теневая грань
    for (let y = Y + 8; y < TALL - 8; y += 9) for (let X1 = X + 4; X1 < X + W - 5; X1 += 9) {
      const lit = r() < .3;
      g.fillStyle = `rgb(${(k * .84) * 255 | 0},${lit ? 150 + r() * 105 | 0 : 0},0)`; g.fillRect(X1, y, 4.5, 4.5);
    }
  };
  const poly = (pts, k = 1) => { g.fillStyle = tone(k); g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](ox + 5 + x * (CELL - 10), TALL - y * (TALL - 8))); g.fill(); };
  const draw = [
    () => { box(0, 1, .84); box(.12, .16, .9, .95); box(.62, .16, .9, .95); },                          // длинная девятиэтажка
    () => { box(0, .36, .66, .94); box(.64, .36, .74, .94); box(.24, .52, .97); },                      // ступенчатый ЖК
    () => { box(0, .4, .97); box(.6, .4, .86, .95); box(.36, .28, .3, .9); },                           // две башни на стилобате
    () => { box(.12, .76, .72); box(.26, .48, .87, .97); poly([[.47, .86], [.5, 1], [.53, .86]]); },     // башня со шпилем
    () => { box(.05, .9, .8); poly([[.05, .79], [.05, .86], [.95, 1], [.95, .79]], .96); },              // стеклянная со скосом
    () => { box(.05, .9, .86); poly([[.05, .855], [.16, .93], [.35, .98], [.5, 1], [.65, .98], [.84, .93], [.95, .855]], .97); }, // со скруглённым верхом
    () => { box(0, 1, .7); box(.03, .22, .8, .96); box(.75, .22, .8, .96); poly([[.01, .8], [.14, .99], [.27, .8]], .9); poly([[.73, .8], [.86, .99], [.99, .8]], .9); }, // дом с башенками
    () => { box(.06, .5, .68); poly([[.7, 0], [.7, .97], [.73, .97], [.73, 0]], .9); poly([[.2, .9], [.2, .915], [1, .915], [1, .9]], .9); poly([[.7, .97], [.24, .915], [.7, .95]], .9); poly([[.3, .9], [.3, .74], [.31, .74], [.31, .9]], .9); }, // стройка с краном
    () => { box(0, .3, .6, .95); box(.28, .3, .92); box(.56, .22, .74, .96); box(.76, .24, .5, .94); },   // квартал разной высоты
    () => { box(.1, .8, .9); box(.1, .3, .97, .95); },                                                   // высотка с надстройкой
  ];
  draw.forEach((f, i) => { ox = i * CELL; g.save(); g.beginPath(); g.rect(ox + 3, 0, CELL - 6, TALL); g.clip(); f(); g.restore(); });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace; t.anisotropy = 2;
  return t;
}

// Байтерек в конце улицы: белые рёбра, раскрытая крона, золотой шар. Рисунок 512×1024, один щит.
function towerTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d');
  const prof = [[1010, 104], [960, 92], [800, 66], [640, 50], [520, 47], [430, 62], [340, 104], [250, 160], [180, 206], [128, 232]];
  const at = (k, tw) => { const pts = []; for (let i = 0; i <= 40; i++) { const u = i / 40, f = u * (prof.length - 1), a = Math.min(prof.length - 2, f | 0), q = f - a, y = prof[a][0] + (prof[a + 1][0] - prof[a][0]) * q, r = prof[a][1] + (prof[a + 1][1] - prof[a][1]) * q; pts.push([256 + r * Math.sin(k + tw * u * 1.5), y]); } return pts; };
  const line = (p, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };
  g.fillStyle = '#b9b2c4'; g.beginPath(); g.moveTo(222, 1010); g.lineTo(236, 420); g.lineTo(276, 420); g.lineTo(290, 1010); g.fill();
  for (let i = 0; i < 12; i++) line(at(i / 12 * 6.283 + .2, i % 2 ? .7 : -.7), 9, '#cfc6d3');
  const q = g.createRadialGradient(222, 150, 16, 256, 190, 132); q.addColorStop(0, '#fff1b0'); q.addColorStop(.35, '#ffcb4a'); q.addColorStop(.8, '#d98a16'); q.addColorStop(1, '#a8620c');
  g.fillStyle = q; g.beginPath(); g.arc(256, 190, 122, 0, 7); g.fill();
  g.strokeStyle = '#8a4e0a66'; g.lineWidth = 3; for (const k of [.25, .6, .9]) { g.beginPath(); g.ellipse(256, 190, 122 * k, 122, 0, 0, 7); g.stroke(); } for (const d of [-70, -25, 25, 70]) { const w = Math.sqrt(122 * 122 - d * d); g.beginPath(); g.ellipse(256, 190 + d, w, 9, 0, 0, 7); g.stroke(); }
  for (let i = 0; i < 9; i++) line(at((i - 4) / 4.4 * 1.5, 0), 11, i % 2 ? '#fbf4ee' : '#efe5e2');
  for (const y of [470, 520, 575, 640]) line([[210, y], [302, y]], 5, '#f3eae6');
  g.fillStyle = '#efe5e2'; g.fillRect(120, 990, 272, 26);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function createBackdrop(scene) {
  const rows = [[215, 60, 74, 128, 25, .42], [138, 40, 52, 94, 24, .68], [76, 26, 30, 58, 25, 1]];   // даль: отступ, разброс, высоты, шаг, плотность тона
  let s = 4021;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216;
  const place = [], look = [];
  for (const [x, dx, h0, h1, step, tone] of rows) for (const side of [-1, 1]) {
    let last = -1;
    for (let z = r() * step; z < SPAN - step * .4; z += step * (.75 + r() * .6)) {
      let k; do k = r() * ASPECT.length | 0; while (k === last);
      last = k;
      const h = h0 + (h1 - h0) * r() * r() + (ASPECT[k] < .6 ? h0 * .35 : 0);
      place.push(side * (x + r() * dx), z, h * ASPECT[k], h);
      look.push(k, tone);
    }
  }
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  quad.setAttribute('aPlace', new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  quad.setAttribute('aLook', new THREE.InstancedBufferAttribute(new Float32Array(look), 2));
  quad.instanceCount = look.length / 2;
  const u = {
    uMap: { value: atlas() }, uD: { value: 0 }, uNight: { value: 0 }, uDepth: { value: .5 },
    uHaze: { value: new THREE.Color() }, uTint: { value: new THREE.Color() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: `
      attribute vec4 aPlace; attribute vec2 aLook; uniform float uD;
      varying vec2 vUv; varying vec3 vInfo;
      void main(){
        float z = mod(aPlace.y + uD, ${SPAN}.0) - ${AHEAD}.0;
        vec3 base = vec3(aPlace.x, 0., z);
        vec2 to = normalize(base.xz - cameraPosition.xz);          // щит всегда лицом к камере
        vec3 p = base + vec3(-to.y, 0., to.x) * position.x * aPlace.z;
        p.y = position.y * aPlace.w;
        vUv = vec2((position.x + .5 + aLook.x) / ${ASPECT.length}., position.y);
        // появляется из дымки вдали, а не выскакивает
        vInfo = vec3(aLook.y, smoothstep(-${AHEAD}., -${AHEAD - 170}., z), p.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        gl_Position.z = gl_Position.w * .99999;
      }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform vec3 uHaze, uTint; uniform float uNight, uDepth;
      varying vec2 vUv; varying vec3 vInfo;
      void main(){
        vec4 t = texture2D(uMap, vUv);
        float a = t.a * vInfo.y;
        if (a < .02) discard;
        float up = smoothstep(0., 30., vInfo.z);                    // низ тонет в дымке
        float k = uDepth * vInfo.x * (.45 + .55 * up) * (1. + (1. - t.r) * 1.3);
        vec3 c = mix(uHaze, uTint, min(k, 1.));
        c += vec3(1., .74, .4) * t.g * uNight * vInfo.x * (.3 + .7 * up);
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(quad, mat);
  mesh.name = 'City backdrop'; mesh.frustumCulled = false; mesh.renderOrder = -90;
  mesh.matrixAutoUpdate = false; mesh.castShadow = mesh.receiveShadow = false;
  scene.add(mesh);
  const tower = new THREE.Mesh(new THREE.PlaneGeometry(88, 176), new THREE.ShaderMaterial({
    uniforms: { uMap: { value: towerTexture() }, uHaze: u.uHaze, uGlow: { value: 0 }, uFar: { value: .3 } }, transparent: true, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99998; }',
    fragmentShader: `uniform sampler2D uMap; uniform vec3 uHaze; uniform float uGlow, uFar; varying vec2 vUv;
      void main(){ vec4 t=texture2D(uMap,vUv); if(t.a<.03)discard; float low=1.-smoothstep(.0,.5,vUv.y); vec3 c=mix(t.rgb*mix(1.,.62+uGlow,step(.01,uGlow)),uHaze,clamp(uFar+low*.42,0.,1.)); gl_FragColor=vec4(c,t.a);
      #include <colorspace_fragment>
      }` }));
  tower.name = 'Baiterek ahead'; tower.position.set(-7, 82, -660); tower.renderOrder = -89; tower.frustumCulled = false; scene.add(tower);
  return {
    mesh, tower,
    scroll(d) { u.uD.value = ((d % SPAN) + SPAN) % SPAN; },
    tone(haze, tint, night, wet) {
      u.uHaze.value.set(haze); u.uTint.value.set(tint);
      tower.material.uniforms.uFar.value = wet ? .55 : night ? .12 : .2; tower.material.uniforms.uGlow.value = night ? .75 : 0;
      u.uNight.value = night ? (wet ? .55 : .95) : 0;
      u.uDepth.value = wet ? .42 : night ? .7 : .72;
    },
  };
}
