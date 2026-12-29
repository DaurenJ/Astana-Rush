// Тазы — светлая казахская борзая, спутница курьера. Бежит рядом галопом, перепрыгивает препятствия,
// уступает место машинам. Только украшение: не сталкивается, ничего не собирает и на правила не влияет.
// Одна скелетная сетка (~1700 вершин), один материал: один вызов отрисовки плюс тень.
import * as THREE from 'three';
import { avenue, laneX } from './config.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FUR = 0xf6deb4, LIGHT = 0xfff4de, GOLD = 0xffdc9a, DARK = 0x3b2c28;

function build() {
  const names = {}, bones = [];
  const bone = (name, parent, p) => { const b = new THREE.Bone(); b.name = name; b.userData.at = p; if (parent) { b.position.copy(p).sub(names[parent].userData.at); names[parent].add(b); } else b.position.copy(p); names[name] = b; b.userData.i = bones.length; bones.push(b); return b; };
  bone('hips', null, V(0, .60, .28)); bone('waist', 'hips', V(0, .61, .08)); bone('chest', 'waist', V(0, .59, -.16)); bone('neck', 'chest', V(0, .66, -.34)); bone('head', 'neck', V(0, .885, -.485));
  bone('tail1', 'hips', V(0, .605, .42)); bone('tail2', 'tail1', V(0, .50, .56)); bone('tail3', 'tail2', V(0, .47, .74));
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    bone('ear' + n, 'head', V(s * .04, .925, -.475));
    bone('fa' + n, 'chest', V(s * .072, .52, -.25)); bone('fb' + n, 'fa' + n, V(s * .075, .345, -.19)); bone('fc' + n, 'fb' + n, V(s * .072, .115, -.215));
    bone('ha' + n, 'hips', V(s * .078, .55, .30)); bone('hb' + n, 'ha' + n, V(s * .086, .36, .19)); bone('hc' + n, 'hb' + n, V(s * .082, .185, .385)); bone('hd' + n, 'hc' + n, V(s * .08, .055, .345));
  }
  const pos = [], nor = [], col = [], si = [], sw = [], idx = [], c = new THREE.Color(), c2 = new THREE.Color();
  // оболочка по кольцам: [центр, радиус x, радиус y, кость A, кость B, доля B, цвет]
  function loft(rings, seg = 10, belly = true, cap = true) {
    const base = pos.length / 3, n = rings.length, up = V(0, 1, 0), t = V(), sd = V(), u = V();
    rings.forEach(([p, rx, ry, A, B = A, w = 0, tint = FUR], i) => {
      const a = rings[Math.max(0, i - 1)][0], b = rings[Math.min(n - 1, i + 1)][0]; t.copy(b).sub(a).normalize();
      sd.set(1, 0, 0).addScaledVector(t, -t.x).normalize(); u.crossVectors(sd, t).normalize(); if (u.dot(up) < 0 && Math.abs(t.y) < .9) u.negate();
      for (let j = 0; j < seg; j++) {
        const q = j / seg * Math.PI * 2, x = Math.cos(q), y = Math.sin(q);
        pos.push(p.x + sd.x * x * rx + u.x * y * ry, p.y + sd.y * x * rx + u.y * y * ry, p.z + sd.z * x * rx + u.z * y * ry);
        const m = V(sd.x * x / rx + u.x * y / ry, sd.y * x / rx + u.y * y / ry, sd.z * x / rx + u.z * y / ry).normalize(); nor.push(m.x, m.y, m.z);
        c.setHex(tint); if (belly && m.y < 0) c.lerp(c2.setHex(LIGHT), -m.y * .8); c.multiplyScalar(.9 + .12 * m.y); col.push(c.r, c.g, c.b);
        si.push(names[A].userData.i, names[B].userData.i, 0, 0); sw.push(1 - w, w, 0, 0);
      }
    });
    // порядок обхода проверяем по нормали: кольца идут то вперёд, то назад
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = base + i * seg + j, b = base + i * seg + (j + 1) % seg; face(a, b, a + seg); face(b, b + seg, a + seg); }
    if (cap) for (const [r, d] of [[0, -1], [n - 1, 1]]) { const m = pos.length / 3, p = rings[r][0], q = rings[r ? r - 1 : 1][0], v = V().copy(p).sub(q).normalize(), k = Math.min(rings[r][1], rings[r][2]) * .5; pos.push(p.x + v.x * k, p.y + v.y * k, p.z + v.z * k); nor.push(v.x, v.y, v.z); c.setHex(rings[r][6] ?? FUR); col.push(c.r, c.g, c.b); si.push(si[(base + r * seg) * 4], si[(base + r * seg) * 4 + 1], 0, 0); sw.push(sw[(base + r * seg) * 4], sw[(base + r * seg) * 4 + 1], 0, 0); for (let j = 0; j < seg; j++) face(base + r * seg + j, base + r * seg + (j + 1) % seg, m); }
  }
  const A = V(), B = V(), N = V(), at = (o, i) => o.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  function face(a, b, d) { const p = at(V(), a); A.copy(at(A, b)).sub(p); B.copy(at(B, d)).sub(p); N.crossVectors(A, B); const s = N.x * nor[a * 3] + N.y * nor[a * 3 + 1] + N.z * nor[a * 3 + 2]; s >= 0 ? idx.push(a, b, d) : idx.push(a, d, b); }
  // корпус: сильный круп, подтянутый живот, глубокая узкая грудь
  loft([[V(0, .60, .445), .035, .04, 'hips'], [V(0, .605, .39), .078, .078, 'hips'], [V(0, .605, .30), .092, .102, 'hips'], [V(0, .62, .18), .083, .088, 'hips', 'waist', .4], [V(0, .635, .06), .066, .066, 'waist', 'hips', .2], [V(0, .615, -.05), .074, .092, 'waist', 'chest', .35], [V(0, .575, -.16), .086, .138, 'chest', 'waist', .2], [V(0, .56, -.26), .087, .142, 'chest'], [V(0, .59, -.34), .072, .115, 'chest', 'neck', .2], [V(0, .635, -.395), .045, .07, 'chest', 'neck', .5]], 14);
  // шея и сухая длинная голова
  loft([[V(0, .60, -.29), .062, .09, 'chest', 'neck', .4], [V(0, .69, -.365), .050, .066, 'neck', 'chest', .3], [V(0, .79, -.425), .039, .050, 'neck'], [V(0, .875, -.47), .038, .045, 'neck', 'head', .5]], 10);
  loft([[V(0, .905, -.445), .034, .036, 'head'], [V(0, .922, -.495), .046, .046, 'head'], [V(0, .917, -.55), .043, .041, 'head'], [V(0, .900, -.605), .030, .031, 'head', 'head', 0, LIGHT], [V(0, .886, -.67), .022, .024, 'head', 'head', 0, LIGHT], [V(0, .878, -.728), .017, .018, 'head', 'head', 0, LIGHT]], 10);
  loft([[V(0, .886, -.722), .012, .010, 'head', 'head', 0, DARK], [V(0, .886, -.742), .016, .013, 'head', 'head', 0, 0x1a1414], [V(0, .884, -.758), .008, .007, 'head', 'head', 0, 0x1a1414]], 8, false);
  for (const s of [-1, 1]) loft([[V(s * .030, .927, -.548), .004, .004, 'head', 'head', 0, 0x1c1210], [V(s * .037, .927, -.55), .011, .011, 'head', 'head', 0, 0x1c1210], [V(s * .042, .927, -.553), .006, .006, 'head', 'head', 0, 0x1c1210]], 6, false);
  // лапы
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    loft([[V(s * .05, .60, -.24), .035, .075, 'chest', 'fa' + n, .5], [V(s * .072, .50, -.245), .038, .062, 'fa' + n], [V(s * .076, .41, -.21), .029, .042, 'fa' + n], [V(s * .076, .345, -.192), .024, .031, 'fa' + n, 'fb' + n, .5], [V(s * .075, .23, -.2), .018, .021, 'fb' + n], [V(s * .073, .125, -.213), .017, .018, 'fb' + n, 'fc' + n, .5], [V(s * .072, .055, -.226), .018, .018, 'fc' + n, 'fc' + n, 0, LIGHT], [V(s * .072, .02, -.25), .025, .018, 'fc' + n, 'fc' + n, 0, LIGHT], [V(s * .072, .012, -.285), .020, .011, 'fc' + n, 'fc' + n, 0, LIGHT]], 8, false);
    loft([[V(s * .05, .60, .30), .045, .085, 'hips', 'ha' + n, .4], [V(s * .076, .52, .275), .048, .085, 'ha' + n], [V(s * .086, .43, .225), .040, .062, 'ha' + n], [V(s * .087, .36, .20), .029, .040, 'ha' + n, 'hb' + n, .5], [V(s * .085, .28, .28), .021, .026, 'hb' + n], [V(s * .083, .20, .365), .017, .022, 'hb' + n, 'hc' + n, .4], [V(s * .082, .13, .378), .0155, .018, 'hc' + n], [V(s * .08, .06, .35), .017, .017, 'hc' + n, 'hd' + n, .5, LIGHT], [V(s * .08, .02, .325), .025, .018, 'hd' + n, 'hd' + n, 0, LIGHT], [V(s * .08, .012, .285), .020, .011, 'hd' + n, 'hd' + n, 0, LIGHT]], 8, false);
  }
  // пряди: уши и «перо» хвоста — узкие ленты с заострёнными концами
  const E = V(), F = V();
  function strand(p, d, len, w, A1, tint, B1 = A1, wb = 0, droop = .25) {
    const base = pos.length / 3, M = 4; E.copy(d).normalize(); F.crossVectors(E, V(0, 1, 0)); if (F.lengthSq() < .05) F.set(1, 0, 0); F.normalize();
    for (let i = 0; i <= M; i++) { const u = i / M, ww = w * (1 - u) * (.55 + 1.3 * u), q = V().copy(p).addScaledVector(E, len * u); q.y -= len * droop * u * u; for (const k of [-1, 1]) { pos.push(q.x + F.x * k * ww, q.y + F.y * k * ww, q.z + F.z * k * ww); N.crossVectors(F, E).normalize(); if (N.y < 0) N.negate(); nor.push(N.x, N.y, N.z); c.setHex(tint).multiplyScalar(.82 + .26 * u); col.push(c.r, c.g, c.b); si.push(names[A1].userData.i, names[B1].userData.i, 0, 0); sw.push(1 - wb * u, wb * u, 0, 0); } }
    for (let i = 0; i < M; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  let sd = 9; const r = () => ((sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216;
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    loft([[V(s * .038, .945, -.475), .012, .026, 'head', 'ear' + n, .5, GOLD], [V(s * .062, .90, -.462), .012, .036, 'ear' + n, 'ear' + n, 0, GOLD], [V(s * .072, .84, -.452), .009, .034, 'ear' + n, 'ear' + n, 0, GOLD], [V(s * .074, .79, -.448), .005, .018, 'ear' + n, 'ear' + n, 0, GOLD]], 8, false);
    for (let i = 0; i < 20; i++) strand(V(s * (.052 + r() * .02), .92 - r() * .11, -.475 + r() * .045), V(s * .16, -1, .25 + r() * .55), .13 + r() * .08, .021, 'ear' + n, i % 3 ? GOLD : LIGHT);
  }
  loft([[V(0, .61, .42), .022, .026, 'hips', 'tail1', .4, FUR], [V(0, .555, .50), .017, .018, 'tail1', 'tail1', 0, FUR], [V(0, .50, .57), .013, .014, 'tail1', 'tail2', .5, GOLD], [V(0, .465, .66), .011, .012, 'tail2', 'tail2', 0, GOLD], [V(0, .475, .76), .010, .010, 'tail2', 'tail3', .5, GOLD], [V(0, .53, .84), .008, .008, 'tail3', 'tail3', 0, GOLD], [V(0, .60, .86), .005, .005, 'tail3', 'tail3', 0, GOLD]], 7, false);
  const T = new THREE.CatmullRomCurve3([V(0, .555, .50), V(0, .50, .57), V(0, .465, .66), V(0, .475, .76), V(0, .53, .84), V(0, .60, .86), V(0, .635, .80)]);
  for (let i = 0; i < 58; i++) { const u = i / 57, p = T.getPoint(u), k = u < .3 ? 'tail1' : u < .65 ? 'tail2' : 'tail3'; strand(p, V((r() - .5) * .7, -.55 + u * .8, .65 - u * .5), .09 + .13 * Math.sin(Math.PI * Math.min(1, u * 1.1)), .024, k, i % 3 ? GOLD : LIGHT, k, 0, .35); }
  for (let i = 0; i < 9; i++) strand(V((r() - .5) * .05, .47, -.22 - i * .012), V((r() - .5) * .4, -1, .3), .05, .010, 'chest', LIGHT);
  const g = new THREE.BufferGeometry();
  for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['skinWeight', sw, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setIndex(idx);
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide, emissive: 0x5a4630, emissiveIntensity: .4 }));
  mesh.add(names.hips); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = true; mesh.frustumCulled = false; mesh.name = 'Tazy';
  // ошейник: бирюзовая кожа, золотые бляшки и медальон
  const collar = new THREE.Group(), teal = new THREE.MeshStandardMaterial({ color: 0x0d7c86, roughness: .6 }), gold = new THREE.MeshStandardMaterial({ color: 0xffc83c, roughness: .35, metalness: .3 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.047, .052, .036, 20, 1, true), teal); teal.side = THREE.DoubleSide; band.scale.z = 1.16; collar.add(band);
  const studs = new THREE.InstancedMesh(new THREE.SphereGeometry(.0075, 6, 5), gold, 12), m4 = new THREE.Matrix4(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; studs.setMatrixAt(i, m4.makeTranslation(Math.cos(a) * .051, 0, Math.sin(a) * .059)); } studs.frustumCulled = false; collar.add(studs);
  const tag = new THREE.Mesh(new THREE.CylinderGeometry(.019, .019, .006, 14), gold); tag.rotation.x = Math.PI / 2; tag.position.set(0, -.035, -.058); collar.add(tag);
  collar.position.set(0, .105, -.072); collar.rotation.x = -.62; names.neck.add(collar);
  return { mesh, b: names };
}

export function createTazy(scene) {
  const { mesh, b } = build(), root = new THREE.Group(); root.name = 'Tazy companion'; root.add(mesh); root.scale.setScalar(1.12); scene.add(root);
  const s = { x: -1.1, y: 0, vy: 0, z: .1, side: -1, phase: 0, gait: 0, blocked: 0, hidden: 0 };
  const rest = new Map(Object.values(b).map(o => [o, o.position.clone()]));
  function pose(t, run, air) {
    const f = s.phase * Math.PI * 2, S = Math.sin, k = run, C = Math.cos;
    b.hips.position.y = rest.get(b.hips).y + k * (.035 * S(f * 2 + .6) - .03) + (1 - k) * .004 * S(t * 2);
    b.hips.rotation.x = k * .20 * S(f + .4); b.waist.rotation.x = k * -.26 * S(f + .4); b.chest.rotation.x = k * .10 * S(f + .2);
    b.neck.rotation.x = k * (-.34 - .12 * S(f + .5)) + (1 - k) * .04 * S(t * 1.3); b.head.rotation.x = k * (.26 + .06 * S(f)) ; b.head.rotation.y = (1 - k) * .35 * S(t * .55);
    for (const [n, o] of [['L', 0], ['R', .42]]) {
      const p = f + o, q = f + Math.PI * .92 + o * .7, lift = air * .5;
      b['fa' + n].rotation.x = k * (.18 + .98 * S(p)) + lift * .7; b['fb' + n].rotation.x = k * -(.12 + 1.25 * Math.max(0, C(p))) - lift * .3; b['fc' + n].rotation.x = k * -.55 * Math.max(0, C(p + .3));
      b['ha' + n].rotation.x = k * (.08 + .92 * S(q)) - lift * .7; b['hb' + n].rotation.x = k * (-.05 - .62 * Math.max(0, C(q)) + .36 * Math.max(0, -S(q))); b['hc' + n].rotation.x = k * (.10 + .85 * Math.max(0, C(q)) - .28 * Math.max(0, -S(q))); b['hd' + n].rotation.x = k * -.5 * Math.max(0, C(q));
      const e = n === 'L' ? -1 : 1; b['ear' + n].rotation.x = k * (-1.05 - .28 * S(f * 2 + o)) + (1 - k) * .05 * S(t * 1.7 + o); b['ear' + n].rotation.z = e * k * (.28 + .16 * S(f * 2 + 1));
    }
    b.tail1.rotation.x = k * (-.62 + .16 * S(f + 1)) + .05 * S(t * 2.2); b.tail1.rotation.y = .18 * S(t * 3.1) * (1 - k * .5); b.tail2.rotation.x = k * (.10 + .2 * S(f + .3)); b.tail3.rotation.x = k * .22 * S(f - .5); b.tail2.rotation.y = .12 * S(t * 3.1 - .6);
  }
  let time = 0;
  // p: d, x, y, speed, running, hide, obstacles
  function update(dt, p) {
    time += dt;
    root.visible = !p.hide; if (p.hide) { s.x = p.x + s.side * 1.1; s.y = p.y; s.hidden = 1; return; }
    if (s.hidden) { s.hidden = 0; s.z = 2.2; }
    // сторона, где впереди свободно: машина в соседней полосе — перебегает или прячется за курьером
    const wide = x => avenue.classic || avenue.wide ? x : Math.max(laneX(-1) - .6, Math.min(laneX(2) + .6, x));
    const busy = (x) => { for (const o of p.obstacles) { const r = o.s - p.d, v = p.speed * (1 + (o.k || 0)); if (r + o.p.len > -1.2 && r < Math.max(4, v * .55) && o.p.y0 < 1 && o.p.y1 > 1.2 && Math.abs(o.x - x) < o.p.w / 2 + .15) return true; } return false; };
    let want = wide(p.x + s.side * 1.2), back = .15;
    if (p.running && busy(want)) { const other = wide(p.x - s.side * 1.2); if (!busy(other)) { s.side *= -1; want = other; } else { want = p.x + s.side * .78; back = .75; } }
    s.x += THREE.MathUtils.clamp(want - s.x, -7 * dt, 7 * dt); s.z += (back - s.z) * (1 - Math.exp(-dt * 5));
    // земля под лапами: бордюр, крыши и невысокие препятствия — прыжок с запасом
    let floor = s.x > laneX(1) + 1.3 || avenue.yard && s.x < laneX(0) - 1.3 ? .15 : 0;
    if (p.ground > .5 && Math.abs(s.x - p.x) < 1.5) floor = Math.max(floor, Math.abs(s.x - p.x) < 1 ? p.ground : 0);
    for (const o of p.obstacles) { const r = o.s - (p.d - s.z); if (o.p.y0 > 1 || r > p.speed * .2 + .5 || r + o.p.len < -.35 || Math.abs(o.x - s.x) > o.p.w / 2 + .1) continue; const t = o.p.top ? Math.max(...o.p.top.map(q => q[2])) : Math.min(1.2, o.p.y1 + .06); if (t > 1.3 && p.ground < t - .6) continue; floor = Math.max(floor, t); }
    if (s.y < floor) { s.y = Math.min(floor, s.y + Math.max(4, (floor - s.y) * 12) * dt); s.vy = 0; } else if (s.y > floor) { s.vy -= 22 * dt; s.y = Math.max(floor, s.y + s.vy * dt); if (s.y === floor) s.vy = 0; }
    s.gait += ((p.running ? 1 : 0) - s.gait) * (1 - Math.exp(-dt * 6));
    s.phase = (s.phase + dt * s.gait * Math.min(3.1, 1.5 + p.speed * .055)) % 1;
    const air = s.y > floor + .12 ? 1 : 0;
    root.position.set(s.x, s.y, s.z); root.rotation.y = -THREE.MathUtils.clamp((want - s.x) * .35, -.4, .4) + (1 - s.gait) * .5;
    pose(time, s.gait, air);
  }
  return { root, update, pose, state: s };
}
