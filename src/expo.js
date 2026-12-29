// «Нұр Әлем» — шар ЭКСПО-2017. Настоящий: 80 м в диаметре, гладкий, из гнутых стёкол;
// наверху выемка с двумя ветряками и тёмные солнечные панели, внизу шар сужается к лобби.
// Стёкла, переплёт, отражения и ночные огни считает шейдер: на сфере нет ни швов текстуры, ни граней.
// Местные оси: +z — к дороге, −x — навстречу курьеру (шар стоит слева).
import * as THREE from 'three';
import { skyReflection } from './lighting.js';

const R = 25, CY = 24, H = CY + R + 1;                       // радиус, высота центра
const SU = .47, SV = .23;                                     // полуоси выемки (в долях радиуса)
const AXIS = new THREE.Vector3(-.5, .83, .24).normalize();    // выемка чуть наклонена к курьеру
const SIDE = new THREE.Vector3(0, 1, 0).cross(AXIS).normalize();
const FLAT = new THREE.Vector3().crossVectors(AXIS, SIDE).normalize();

// казахский орнамент «қошқар мүйіз» для ночного пояса огней
function ornament() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 128); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 11; x.lineCap = 'round';
  for (const q of [-1, 1]) {
    x.beginPath(); x.moveTo(128, 104); x.bezierCurveTo(128, 50, 128 + q * 14, 26, 128 + q * 46, 26); x.bezierCurveTo(128 + q * 84, 26, 128 + q * 84, 78, 128 + q * 52, 78); x.bezierCurveTo(128 + q * 34, 78, 128 + q * 32, 56, 128 + q * 48, 54); x.stroke();
    x.beginPath(); x.moveTo(128 + q * 10, 104); x.quadraticCurveTo(128 + q * 70, 112, 128 + q * 104, 76); x.stroke();
  }
  x.beginPath(); x.moveTo(128, 6); x.lineTo(140, 20); x.lineTo(128, 34); x.lineTo(116, 20); x.fill();
  for (const q of [0, 256]) { x.beginPath(); x.moveTo(q, 40); x.lineTo(q + 14, 64); x.lineTo(q, 88); x.lineTo(q - 14, 64); x.fill(); }
  x.fillRect(0, 118, 256, 5); x.fillRect(0, 0, 256, 4);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

function glassSphere() {
  const u = { uT: { value: 0 }, uNight: { value: 0 }, uHaze: { value: 0 }, uSky: { value: new THREE.Color(0xbfd6ea) }, uOrn: { value: ornament() } };
  const m = new THREE.MeshStandardMaterial({ color: 0x15303f, roughness: .3, metalness: 0, fog: false, envMapIntensity: .12 });
  m.customProgramCacheKey = () => 'nuralem2';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, skyReflection);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vS;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvS = position - vec3(0., ${CY.toFixed(1)}, 0.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vS;
      uniform float uT, uNight, uHaze, uEnvStrength, uSunGlint; uniform vec3 uSky, uEnvTop, uEnvHorizon, uEnvGround, uSunDir, uSunColor; uniform sampler2D uOrn;
      float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + 1.), f.x), f.y); }
      // линия шириной w метров; дальше от камеры не рябит, а бледнеет
      float seam(float x, float size, float w, float px) { float d = (.5 - abs(fract(x) - .5)) * size; return (1. - smoothstep(w, w + px, d)) * min(1., (w * 2. + .03) / (px * .9)); }`)
      .replace('#include <map_fragment>', `
        vec3 dS = normalize(vS);
        float su = dot(dS, vec3(${SIDE.toArray().map((v) => v.toFixed(5)).join(',')})) / ${SU}, sv = dot(dS, vec3(${FLAT.toArray().map((v) => v.toFixed(5)).join(',')})) / ${SV};
        if (dot(dS, vec3(${AXIS.toArray().map((v) => v.toFixed(5)).join(',')})) > 0. && su * su + sv * sv < 1.) discard;
        vec3 vdS = normalize(vViewPosition);
        float face = clamp(dot(normalize(vNormal), vdS), 0., 1.), far = length(vViewPosition);
        float lat = asin(clamp(dS.y, -1., 1.)), lon = atan(dS.z, -dS.x), cl = max(cos(lat), .02);
        float cols = cl > .5 ? 104. : cl > .24 ? 52. : 26.;
        vec2 gridS = vec2(lon / 6.28319 * cols, lat / 3.14159 * 52.);
        vec2 pane = floor(gridS); float rnd = h21(pane + 7.);
        float px = far * .00135, tilt = px / max(face, .22);
        float frameS = max(seam(gridS.x, 6.28319 * ${R}. * cl / cols, .035, tilt), seam(gridS.y, ${(Math.PI * R / 52).toFixed(3)}, .045, tilt));
        float solar = smoothstep(.80, .83, dot(dS, vec3(-0.34, 0.92, 0.16)) + (rnd - .5) * .05);
        // сквозь стекло: этажи и крупные косые рёбра каркаса
        float floorS = 1. - smoothstep(.5, .5 + px, abs(mod(vS.y + 21., 6.1) - 3.05));
        float diag = max(seam(lon * 2.5465 + lat * 2.1, 9.8 * cl, .16, px), seam(lon * 2.5465 - lat * 2.1, 9.8 * cl, .16, px));
        diffuseColor.rgb *= .72 + .5 * rnd;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .36, .40), max(floorS * .5, diag * .55) * face * face * (1. - solar));
        float cells = max(seam(gridS.x * 4., .38, .012, px), seam(gridS.y * 4., .38, .012, px));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.010, .022, .060), vec3(.10, .13, .20), cells), solar);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .67, .70), frameS * .85);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec3 rw = inverseTransformDirection(reflect(-vdS, normal), viewMatrix);
          rw = normalize(rw + (vec3(rnd, h21(pane + 3.), h21(pane + 11.)) - .5) * .035);          // каждое стекло чуть в своём наклоне
          float fr = 1. - face; fr = fr * fr * fr;
          vec3 skyR = mix(uEnvHorizon, uEnvTop, smoothstep(.02, .62, rw.y));
          vec2 cp = rw.xz / (max(rw.y, 0.) + .28) * 1.7; float cl2 = vn(cp) * .6 + vn(cp * 2.3 + 4.) * .3 + vn(cp * 5.1) * .1;
          skyR = mix(skyR, mix(skyR, vec3(1.), .62), smoothstep(.48, .72, cl2) * smoothstep(.02, .2, rw.y) * (1. - uNight));
          float az = atan(rw.z, rw.x) * 11., roof = .03 + .13 * h21(vec2(floor(az), 2.)) * step(.25, h21(vec2(floor(az), 5.)));
          float town = 1. - smoothstep(roof - .006, roof + .006, rw.y);
          vec3 envR = mix(skyR, mix(uEnvGround * 1.5, uEnvHorizon, .28), town * smoothstep(-.02, .01, rw.y));
          envR = mix(uEnvGround * 1.5, envR, smoothstep(-.05, .01, rw.y));
          float glint = pow(max(dot(rw, uSunDir), 0.), 260.) * uSunGlint * 1.6 + pow(max(dot(rw, uSunDir), 0.), 18.) * uSunGlint * .10;
          float gl = (1. - frameS * .8) * (1. - solar * .45);
          totalEmissiveRadiance += gl * ((.52 + .75 * fr) * uEnvStrength * envR * mix(vec3(.80, .93, 1.), vec3(1.), fr) + glint * uSunColor);
          if (uNight > .5) {
            // светодиоды фасада: медленные волны бирюзы, синего и фиолетового, по поясу — золотой орнамент
            float w1 = sin(lat * 3.2 + uT * .55 + sin(lon * 2. + uT * .23) * 1.1), w2 = sin(lon * 3. - uT * .4 + lat * 4.);
            vec3 led = mix(vec3(.0, .50, .62), vec3(.03, .13, .85), .5 + .5 * w1); led = mix(led, vec3(.42, .06, .74), smoothstep(.25, 1., w2) * .75);
            float spark = pow(h21(pane + floor(uT * 1.6 + rnd * 9.)), 34.);
            float lit = (.62 + .22 * rnd) * (.72 + .28 * w1) + spark * .55;
            float bandS = smoothstep(-.33, -.31, lat) * (1. - smoothstep(.29, .31, lat));
            float orn = bandS * texture2D(uOrn, vec2(lon / 6.28319 * 9. + uT * .012, (lat + .32) / .62)).r;
            led = led * lit * mix(1., .30, bandS) + vec3(1., .47, .05) * orn * .95;
            led += vec3(1., .72, .4) * floorS * .10 * face;
            totalEmissiveRadiance += led * (1. - frameS * .75) * mix(1., .35, solar) * (.45 + .55 * face);
          }
        }`)
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uSky, uHaze * .85);\n#include <opaque_fragment>');
  };
  const cut = Math.acos(-(CY - .4) / R), geo = new THREE.SphereGeometry(R, 72, 48, 0, Math.PI * 2, 0, cut); geo.translate(0, CY, 0);
  const o = new THREE.Mesh(geo, m);
  return { o, u };
}

const onSphere = (a, b, r) => AXIS.clone().multiplyScalar(Math.sqrt(Math.max(0, 1 - a * a - b * b))).addScaledVector(SIDE, a).addScaledVector(FLAT, b).multiplyScalar(r).add(new THREE.Vector3(0, CY, 0));

export function createNurAlem({ M, canvasTex, mesh }) {
  const g = new THREE.Group(), { o, u } = glassSphere(); g.add(o);
  const paint = (p, glow) => { const m = M(p); m.userData.led = true; m.userData.glow = glow; return m; };
  const steel = paint({ color: 0xe9eef1, roughness: .42, metalness: .2 }, .3), lining = paint({ color: 0xcdd6dc, roughness: .5, side: THREE.DoubleSide }, .1), dark = paint({ color: 0x16303f, roughness: .25 }, .2);
  const stone = paint({ color: 0xcfc9be, roughness: .9 }, .2), gold = paint({ color: 0xffd98a, emissive: 0xffb84a, emissiveIntensity: .45, roughness: .5 }, 1.1);
  const put = (geo, m, x = 0, y = 0, z = 0, ry = 0, to = g) => { const q = mesh(geo, m, x, y, z); q.rotation.y = ry; to.add(q); return q; };
  const box = (w, h, d, m, x, y, z, ry, to) => put(new THREE.BoxGeometry(w, h, d), m, x, y, z, ry, to);
  const cyl = (r1, r0, h, n, m, x, y, z, open = false, to = g) => put(new THREE.CylinderGeometry(r1, r0, h, n, 1, open), m, x, y, z, 0, to);

  // ---- выемка наверху: чаша, белый кант и два ветряка ----
  {
    const N = 40, K = 7, v = [], id = [], deep = (k) => R * (1 - .17 * (1 - k ** 3));
    for (let i = 0; i <= K; i++) for (let j = 0; j < N; j++) { const k = i / K, a = j / N * Math.PI * 2, p = onSphere(SU * k * Math.cos(a), SV * k * Math.sin(a), deep(k)); v.push(p.x, p.y, p.z); if (i) { const q = (i - 1) * N, w = i * N, n = (j + 1) % N; id.push(q + j, w + j, q + n, q + n, w + j, w + n); } }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); b.setIndex(id); b.computeVertexNormals(); g.add(new THREE.Mesh(b, lining));
    const ring = Array.from({ length: 48 }, (_, j) => { const a = j / 48 * Math.PI * 2; return onSphere(SU * Math.cos(a), SV * Math.sin(a), R + .05); });
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 72, .38, 6, true), steel));
  }
  const rotors = [];
  for (const a of [-.19, .19]) {
    const w = new THREE.Group(); w.position.copy(onSphere(a, 0, R * .84)); w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), AXIS); g.add(w);
    cyl(.13, .2, 4.6, 8, steel, 0, 2.3, 0, false, w);
    const r = new THREE.Group(); r.userData.keep = true; w.add(r); rotors.push(r);
    for (let i = 0; i < 3; i++) { const arm = new THREE.Group(); arm.rotation.y = i * Math.PI * 2 / 3; r.add(arm); box(.5, 3, .1, steel, 0, 2.9, 1.45, 0, arm).rotation.x = .1; for (const y of [2, 3.8]) box(.08, .08, 1.45, steel, 0, y, .72, 0, arm); }
  }

  // ---- низ: площадь, стеклянное лобби под нависающим шаром, косые опоры, вход ----
  cyl(26, 26.4, .24, 56, stone, 0, .12, 0); cyl(19, 19.5, .3, 56, steel, 0, .38, 0);
  const lobby = canvasTex(256, 128, (c, w, h) => {
    for (let i = 0; i < 8; i++) { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, i % 3 ? '#8fc0d6' : '#ffe2ae'); q.addColorStop(.6, i % 2 ? '#3f7f9c' : '#c99f62'); q.addColorStop(1, '#234a5e'); c.fillStyle = q; c.fillRect(i * 32, 0, 32, h); }
    c.fillStyle = '#eef4f7'; for (let i = 0; i < 8; i++) c.fillRect(i * 32, 0, 3, h); c.fillRect(0, 44, w, 4);
  }, 9, 1);
  const lob = M({ map: lobby, emissiveMap: lobby, roughness: .2, metalness: .1 }); lob.userData.led = true; lob.userData.glow = 1;
  cyl(13.6, 12.2, 5.6, 56, lob, 0, 3.3, 0, true);
  put(new THREE.TorusGeometry(16.9, .2, 6, 72), gold, 0, 5.55, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2;
    for (const q of [-.09, .09]) { const p0 = new THREE.Vector3(Math.sin(a) * 15.4, .5, Math.cos(a) * 15.4), p1 = new THREE.Vector3(Math.sin(a + q) * 17.1, 6, Math.cos(a + q) * 17.1), d = p1.clone().sub(p0), c = cyl(.15, .15, d.length(), 6, steel, 0, 0, 0); c.position.copy(p0).addScaledVector(d, .5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }
  }
  const P = new THREE.Group(); P.rotation.y = -.75; g.add(P);
  box(12, .5, 9, steel, 0, 5, 19, 0, P); box(11.4, .12, 8.4, gold, 0, 4.7, 19, 0, P); box(10, 4.4, 6, dark, 0, 2.5, 18, 0, P);
  for (let i = 0; i < 6; i++) box(.14, 4.4, .16, steel, -5 + i * 2, 2.5, 21.05, 0, P);
  const sign = canvasTex(1024, 150, (c, w, h) => { c.fillStyle = '#0c2c44'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.font = '800 100px Inter, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('НҰР ӘЛЕМ · EXPO', w / 2, h / 2 + 5, w - 60); });
  const signM = M({ map: sign, emissiveMap: sign, roughness: .5 }); signM.userData.led = true; signM.userData.glow = 1.1;
  box(11.6, 1.8, .3, dark, 0, 6.1, 23.2, 0, P); put(new THREE.PlaneGeometry(11.4, 1.67), signM, 0, 6.1, 23.38, 0, P);
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; cyl(.14, .14, .9, 6, dark, Math.sin(a) * 24.6, .65, Math.cos(a) * 24.6); cyl(.17, .17, .22, 6, gold, Math.sin(a) * 24.6, 1.2, Math.cos(a) * 24.6); }

  g.userData = {
    h: H, name: 'НҰР ӘЛЕМ · EXPO', ru: 'Шар «Нур Алем», EXPO-2017',
    show(night, t, haze, sky) { u.uNight.value = night ? 1 : 0; u.uT.value = t % 3600; u.uHaze.value = haze; u.uSky.value.copy(sky); rotors.forEach((r, i) => { r.rotation.y = t * (1.7 + i * .25); }); },
  };
  return g;
}
