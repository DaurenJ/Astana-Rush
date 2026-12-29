// Базовый образ курьера «Байтерек»: жёлтый верх, графитовые джоггеры, светлые кроссовки, живая причёска.
// Одежда по сезону — ветровка, футболка, худи, пуховик — собирается в одном шейдере из исходной модели:
// скелет, анимации и число вызовов отрисовки прежние, сезон меняет одно число.
import * as T from 'three';
import { bake } from './bake.js';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const jersey = { id: 'bayterek', sweater: 0xffb10a, collar: 0xf09a04, pants: 0x4b4a56, shoes: 0xfff5da };
const uSeason = { value: 2 };

// Координаты вершины в исходной T-позе, в метрах: по ним видно, где рукав, манжета, стопа.
function bindPositions(mesh) {
  const g = mesh.geometry;
  if (g.attributes.aBind) return;
  const n = g.attributes.position.count, a = new Float32Array(n * 3), v = new T.Vector3(), raw = new T.Box3(), real = new T.Box3();
  for (let i = 0; i < n; i++) {
    raw.expandByPoint(v.fromBufferAttribute(g.attributes.position, i));
    mesh.getVertexPosition(i, v); v.applyMatrix4(mesh.matrixWorld);
    real.expandByPoint(v); v.toArray(a, i * 3);
  }
  g.setAttribute('aBind', new T.BufferAttribute(a, 3));
  g.userData.perMetre = raw.getSize(v).length() / real.getSize(new T.Vector3()).length();
}

const HEAD = 'uniform float uSeason; uniform float uUnit; varying vec3 vB;\n';
// общие куски: плавная полоса и мягкая живописная тень в складках
const FN = `
  float band(float x, float a, float b, float e){ return smoothstep(a-e,a+e,x)-smoothstep(b-e,b+e,x); }
`;
const KIT = {
  sweater: {
    puff: `
      float arm = smoothstep(.2,.3,ax), wrist = smoothstep(.6,.66,ax);
      float quilt = pow(abs(sin((mix(b.y,ax,arm))*3.14159/.074)), .55);
      float puff = uSeason < .5 ? .006 : uSeason < 1.5 ? mix(.002,-.004,smoothstep(.36,.42,ax)) : uSeason < 2.5 ? .012*(1.-wrist) : (.012+.026*quilt)*(1.-.8*wrist);
      puff *= 1.-smoothstep(1.44,1.5,b.y)*(1.-arm);
      puff = max(puff, .009*(1.-smoothstep(.96,1.04,b.y)));`,
    paint: `
      float ax = abs(vB.x), arm = smoothstep(.2,.24,ax);
      vec3 c = diffuseColor.rgb;
      vec3 teal = vec3(.0,.2,.22), dark = vec3(.018,.022,.04);
      if (uSeason < .5) {                                   // ветровка: лампасы и молния
        c = mix(c, teal, arm*(band(vB.z,-.012,.004,.002)+band(vB.z,-.046,-.034,.002))*step(1.42,vB.y));
        c = mix(c, dark, (1.-arm)*step(0.,vB.z)*(1.-smoothstep(.004,.007,ax)));
        c = mix(c, c*.72, band(ax,.6,.7,.004)*.6);
      } else if (uSeason < 1.5) {                            // футболка: ниже рукава — кожа
        c = mix(c, teal, band(ax,.196,.206,.002)*step(1.38,vB.y));
        c = mix(c, vec3(.52,.24,.12), smoothstep(.375,.378,ax));
        c *= 1.-.35*band(ax,.366,.378,.003);
      } else if (uSeason < 2.5) {                            // худи: карман-кенгуру и манжеты
        float pocket = (1.-arm)*step(0.,vB.z)*band(vB.y,.985,1.135,.002)*(1.-smoothstep(.115,.118,ax+max(0.,vB.y-1.06)*.6));
        float inner = (1.-arm)*step(0.,vB.z)*band(vB.y,.991,1.129,.002)*(1.-smoothstep(.109,.112,ax+max(0.,vB.y-1.06)*.6));
        c = mix(c, c*.66, (pocket-inner)*.9);
        c = mix(c, c*.7, smoothstep(.645,.65,ax)*.55);
      } else {                                               // пуховик: стёжка и молния
        float q = abs(sin((mix(vB.y,ax,arm))*3.14159/.074));
        c *= .5 + .5*smoothstep(.0,.42,q);
        c = mix(c, dark, (1.-arm)*step(0.,vB.z)*(1.-smoothstep(.005,.008,ax)));
      }
      c *= mix(vec3(.86,.72,.7), vec3(1.), smoothstep(.93,1.25,vB.y+arm));   // низ чуть глубже цветом
      diffuseColor.rgb = c;`,
  },
  pants: {
    puff: `float knee = band(b.y,.17,.6,.07); float ankle = 1.-smoothstep(.1,.16,b.y);
      float puff = .013*knee + .004 - .010*ankle; if (uSeason > 2.5) puff += .012*(1.-ankle);`,
    paint: `
      float side = abs(vB.x);
      vec3 c = diffuseColor.rgb*mix(.82,1.18,smoothstep(.1,.95,vB.y));
      float slash = band(vB.y - (side-.17)*2.2, .60,.75,.003)*band(side + (vB.y-.68)*.18,.188,.206,.002)
                  + band(vB.y,.22,.35,.003)*band(vB.z + (vB.y-.28)*.12,-.062,-.047,.002);
      c = mix(c, vec3(.62,.64,.70), clamp(slash,0.,1.)*step(uSeason,2.5));
      c *= 1.-.3*(1.-smoothstep(.135,.14,vB.y));                             // манжета
      diffuseColor.rgb = c;`,
  },
  shoes: {
    puff: 'float puff = uSeason > 2.5 ? .012*smoothstep(.02,.06,b.y) : .005*smoothstep(.02,.05,b.y);',
    paint: `
      vec3 c = vec3(.80,.72,.60);
      float heel = 1.-smoothstep(-.02,.01,vB.z - (vB.y-.05)*.5);
      c = mix(c, vec3(.012,.19,.23), heel*step(.036,vB.y));                  // бирюзовый задник
      c = mix(c, vec3(.012,.19,.23), band(vB.z - vB.y*.9,.02,.042,.002)*band(vB.y,.036,.085,.004));
      if (uSeason > 2.5) c = mix(vec3(.05,.036,.028), vec3(.10,.07,.05), smoothstep(.03,.12,vB.y));
      c = mix(c, uSeason > 2.5 ? vec3(.36,.27,.16) : vec3(.86,.80,.70), band(vB.y,.018,.036,.001));
      c = mix(c, vec3(.03,.03,.036), 1.-smoothstep(.017,.0185,vB.y));        // тёмная подошва
      diffuseColor.rgb = c;`,
  },
  body: {
    puff: 'float puff = uSeason > 2.5 ? .006*smoothstep(.66,.69,ax) : 0.;',
    paint: `
      float hand = smoothstep(.665,.669,abs(vB.x));
      // тёплая живая кожа вместо серой: мягкий тон, румянец в тени
      diffuseColor.rgb = pow(diffuseColor.rgb, vec3(.80,.86,.92))*vec3(1.16,1.02,.90);
      if (uSeason > 2.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.028,.030,.04), hand);`,
  },
};
function kit(mesh, material, name) {
  bindPositions(mesh);
  const m = material.clone(), part = KIT[name], unit = { value: mesh.geometry.userData.perMetre };
  m.customProgramCacheKey = () => 'runner2-' + name;
  m.onBeforeCompile = (s) => {
    s.uniforms.uSeason = uSeason; s.uniforms.uUnit = unit;
    s.vertexShader = 'attribute vec3 aBind;\n' + HEAD + FN + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vB = aBind; { vec3 b = aBind; float ax = abs(b.x); ${part.puff} transformed += normalize(normal)*puff*uUnit; }`);
    s.fragmentShader = HEAD + FN + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ ${part.paint} }`);
    rim(s);
  };
  return m;
}
// контровой свет как у остальных частей героя (lighting.js ставит его только на материалы без своего шейдера)
let rim = () => {};
export const useRim = (f) => { rim = f; };

// Короткие волнистые пряди поверх исходной причёски: сзади видно объём, а не гладкую шапочку.
function hairLocks() {
  const pos = [], nor = [], col = [], idx = [];
  let s = 5; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216;
  const dir = new T.Vector3(), side = new T.Vector3(), out = new T.Vector3(), p = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  const c0 = new T.Color(0x120c0b), c1 = new T.Color(0x3d271d);
  function lock(az, el, len, w, swirl) {
    out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    p.set(out.x * .070, .122 + out.y * .082, -.004 + out.z * .086);
    dir.copy(up).multiplyScalar(-1).addScaledVector(out, out.y > .55 ? .2 : .1);
    if (out.y > .5) dir.set(swirl, -.1, .9 * Math.sign(out.z + .25));
    dir.addScaledVector(out, -dir.dot(out)).normalize();
    side.crossVectors(out, dir).normalize();
    const base = pos.length / 3, N = 5, M = 5;
    for (let i = 0; i <= N; i++) {
      const u = i / N, ww = w * Math.sin(Math.PI * (.22 + .78 * u) ) ** .7 * (1 - u * .35), lift = .015 * Math.sin(Math.PI * Math.min(1, u * 1.1)) + (u > .75 ? (u - .75) * .05 : 0);
      for (let j = 0; j < M; j++) {
        const a = Math.PI * (j / (M - 1)), x = -Math.cos(a) * ww, h = Math.sin(a) * ww * .42;
        const px = p.x + dir.x * len * u + side.x * (x + swirl * .02 * u * u) + out.x * (h + lift - len * u * u * .25),
          py = p.y + dir.y * len * u + side.y * (x + swirl * .02 * u * u) + out.y * (h + lift - len * u * u * .25),
          pz = p.z + dir.z * len * u + side.z * (x + swirl * .02 * u * u) + out.z * (h + lift - len * u * u * .25);
        pos.push(px, py, pz);
        const nx = side.x * -Math.cos(a) + out.x * Math.sin(a), ny = side.y * -Math.cos(a) + out.y * Math.sin(a), nz = side.z * -Math.cos(a) + out.z * Math.sin(a);
        nor.push(nx, ny, nz);
        const k = Math.min(1, Math.max(0, .15 + .75 * Math.sin(a) * Math.sin(Math.PI * (.15 + u * .6)))) * (.6 + .4 * out.y);
        col.push(c0.r + (c1.r - c0.r) * k, c0.g + (c1.g - c0.g) * k, c0.b + (c1.b - c0.b) * k);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = base + i * M + j; idx.push(a, a + 1, a + M, a + 1, a + M + 1, a + M); }
  }
  // затылок и бока
  for (const [el, n, len, w] of [[-.12, 11, .042, .017], [.2, 12, .052, .019], [.52, 11, .058, .020], [.86, 9, .062, .021]])
    for (let i = 0; i < n; i++) { const a = Math.PI * .42 + (i + .5 * r()) / n * Math.PI * 1.16; lock(a, el + (r() - .5) * .16, len * (.85 + r() * .4), w, (r() - .5) * 1.6); }
  // макушка и чёлка набок
  for (let i = 0; i < 9; i++) lock(i / 9 * Math.PI * 2, 1.12 + r() * .25, .066, .021, (r() - .5) * 1.8);
  for (let i = 0; i < 6; i++) lock(-.75 + i * .27, .95 + r() * .1, .055 + r() * .02, .023, .9);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const hairMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 });
  hairMat.onBeforeCompile = () => {};                  // без контрового света: на прядях он читался белыми полосками
  const m = new T.Mesh(g, hairMat);
  m.castShadow = true;
  return m;
}
function beanie() {
  const pts = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; pts.push(new T.Vector2(Math.cos(a) * .108, Math.sin(a) * .135 + .02)); }
  const crown = new T.LatheGeometry(pts, 40), cuff = new T.CylinderGeometry(.113, .116, .058, 40, 3, true);
  const rib = (g, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + k * Math.cos(a * 20); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.computeVertexNormals(); return g; };
  const m = new T.MeshStandardMaterial({ color: 0x2a2a33, roughness: 1, side: T.DoubleSide }), g = new T.Group();
  const top = new T.Mesh(rib(crown, .016), m), low = new T.Mesh(rib(cuff, .022), new T.MeshStandardMaterial({ color: 0x33333d, roughness: 1, side: T.DoubleSide }));
  low.position.y = .032; top.castShadow = true; g.add(top, low); g.scale.set(.95, .84, 1.14);
  return g;
}

function neckwear(k) {
  const root = new T.Group(); root.scale.setScalar(k); root.userData.keep = true;
  const gold = new T.MeshStandardMaterial({ color: 0xffb306, roughness: .92 }), shade = new T.MeshStandardMaterial({ color: 0xd98a08, roughness: .95 });
  const strap = new T.MeshStandardMaterial({ color: 0x20242e, roughness: .8 }), grey = new T.MeshStandardMaterial({ color: 0x8d97a6, roughness: .5 });
  const teal = new T.MeshStandardMaterial({ color: 0x087d86, roughness: .8 });
  const tube = (into, points, r, mat, sx = 1) => {
    const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), 24, r, 8), mat); m.scale.x = sx; into.add(m); return m;
  };
  const ring = (into, R, r, y, z, tilt, mat, sx = 1.2, sz = 1.05) => { const m = new T.Mesh(new T.TorusGeometry(R, r, 10, 32), mat); m.rotation.x = Math.PI / 2 - tilt; m.scale.set(sx, sz, 1); m.position.set(0, y, z); into.add(m); };
  const straps = new T.Group();
  for (const s of [-1, 1]) {
    tube(straps, [[s * .079, .08, -.154], [s * .078, .17, -.06], [s * .078, .172, .04], [s * .08, .085, .124], [s * .084, -.04, .138], [s * .09, -.14, .07], [s * .08, -.14, -.1]], .0135, strap, 1.9);
    const tag = new T.Mesh(new T.BoxGeometry(.03, .05, .006), grey); tag.position.set(s * .151, .06, .142); tag.rotation.x = -.18; straps.add(tag);
  }
  bake(straps, { collapse: true }); root.add(straps);
  const sets = {};
  const spring = sets.spring = new T.Group();              // стойка ветровки
  { const c = new T.Mesh(new T.CylinderGeometry(.078, .098, .075, 28, 1, true, .22, Math.PI * 2 - .44), gold); gold.side = T.DoubleSide; c.position.set(0, .19, -.022); c.rotation.x = .16; spring.add(c); ring(spring, .079, .006, .228, -.016, .16, teal, 1, 1); }
  const summer = sets.summer = new T.Group();              // круглый вырез
  ring(summer, .078, .009, .165, -.012, .3, shade, 1.12, 1.05);
  for (const [name, fat] of [['autumn', 1], ['winter', 1.28]]) {
    const g = sets[name] = new T.Group();
    ring(g, .093, .032 * fat, .166, -.03, .28, gold); ring(g, .101, .026 * fat, .196, -.032, .28, gold, 1.18); ring(g, .086, .012, .214, -.022, .28, shade, 1.16);
    const hood = new T.Mesh(new T.SphereGeometry(1, 24, 14), gold); hood.scale.set(.15 * fat, .082 * fat, .07 * fat); hood.position.set(0, .15, -.108); g.add(hood);
    if (name === 'autumn') for (const s of [-1, 1]) tube(g, [[s * .047, .168, .09], [s * .04, .121, .128], [s * .046, .03, .16]], .0042, shade);
  }
  for (const g of Object.values(sets)) { bake(g, { collapse: true }); root.add(g); }
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { root, sets };
}

// Собрать образ на модели героя. Возвращает управление: показать/спрятать и сменить сезон.
export function tailor(rig, spine) {
  const wear = neckwear(rig.k); spine.add(wear.root);
  const locks = hairLocks(), hat = beanie();
  for (const o of [locks, hat]) { o.scale.multiplyScalar(rig.k); o.userData.keep = true; }
  hat.position.set(0, .108 * rig.k, .004 * rig.k);
  rig.head?.add(locks, hat);
  let body = null, own = null;
  spine.traverseAncestors(o => { if (!body) o.traverse(c => { if (c.isSkinnedMesh && /_Body$/.test(c.name)) body = c; }); });
  const mats = {};
  const root = body?.parent; root?.updateWorldMatrix(true, true);
  for (const k of ['sweater', 'pants', 'shoes']) if (rig.parts[k]?.mesh.isSkinnedMesh) {
    const base = rig.parts[k].orig.clone(); base.map = null; base.color = new T.Color(jersey[k]); base.roughness = .86; base.metalness = 0;
    mats[k] = kit(rig.parts[k].mesh, base, k);
  }
  if (body) { own = body.material; mats.body = kit(body, body.material, 'body'); }
  const hair = rig.parts.hair?.mesh, collar = rig.parts.collar?.mesh;
  // волосы без контрового света: на закате он красил макушку в золото
  if (hair) for (const m of [].concat(hair.material)) if (!Object.hasOwn(m, 'onBeforeCompile')) m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= .8;\n#include <opaque_fragment>'); };
  let on = false, bare = true;
  function show() {
    const season = SEASONS[uSeason.value];
    wear.root.visible = on;
    for (const [k, g] of Object.entries(wear.sets)) g.visible = k === season;
    locks.visible = bare && !(on && season === 'winter');
    hat.visible = on && season === 'winter';
        if (collar) collar.visible = !on || season === 'summer';
  }
  return {
    // образ гардероба: у купленных костюмов своя одежда, шапки и цвета; причёска общая
    wear(id, hasHat) {
      on = id === 'courier'; bare = !hasHat;
      if (on) { for (const k of ['sweater', 'pants', 'shoes']) if (mats[k]) rig.parts[k].mesh.material = mats[k]; }
      if (body) body.material = on ? mats.body : own;
      show();
    },
    season(name) { const i = SEASONS.indexOf(name); if (i >= 0) uSeason.value = i; show(); },
  };
}

// Реалистичный курьер (assets/real/hero.glb): ткань с настоящими складками, зимой — вязаная шапка.
export function realGarment(rig) {
  const hat = beanie(); hat.scale.multiplyScalar(rig.k * .92); hat.position.set(0, .085 * rig.k, .012 * rig.k); hat.userData.keep = true; hat.visible = false;
  rig.head?.add(hat);
  let winter = false, own = true;
  const show = () => { hat.visible = winter && own; };
  return { wear(id, hasHat) { own = !hasHat; show(); }, season(name) { winter = name === 'winter'; show(); } };
}
