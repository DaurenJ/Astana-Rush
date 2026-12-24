// Крупные здания Астаны по фотографиям: Национальный музей, «Шабыт», «КазМунайГаз»;
// и гостиница «Казахстан» — она стоит в Алматы, поэтому живёт в загадке «Бұл қай қала?».
// Местные оси обычных зданий: +z — к дороге, +x — навстречу курьеру.
import * as THREE from 'three';

export function createBuildings({ M, canvasTex, mesh, seasonal }) {
  const paint = (o, glow = .2) => { const m = M(o); m.userData.led = true; m.userData.glow = glow; return m; };
  const skin = (map, o = {}, glow = .3) => paint({ map, emissiveMap: map, ...o }, glow);
  const season = (color, snow, o = {}) => { const m = paint({ color, roughness: 1, ...o }, .06); seasonal.push({ m, summer: color, snow }); return m; };
  const kit = (g) => {
    const put = (geo, m, x = 0, y = 0, z = 0, ry = 0, to = g) => { const o = mesh(geo, m, x, y, z); o.rotation.y = ry; to.add(o); return o; };
    const box = (w, h, d, m, x, y, z, ry, to) => put(new THREE.BoxGeometry(w, h, d), m, x, y, z, ry, to);
    // коробка, на которой рисунок повторяется каждые tw×th метров со всех сторон
    const clad = (w, h, d, m, tw, th, x, y, z, ry, to) => {
      const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
      for (let i = 0; i < 24; i++) { const f = i >> 2, a = f < 2 ? d : w, b = f === 2 || f === 3 ? d : h; uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(a / tw)), uv.getY(i) * Math.max(1, Math.round(b / th))); }
      return put(geo, m, x, y, z, ry, to);
    };
    // стена произвольной формы (точки x,y) толщиной depth; рисунок — раз в tile метров
    const wall = (pts, depth, m, tile, x, y, z, ry, to) => {
      const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
      const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile);
      return put(geo, m, x, y, z, ry, to);
    };
    const cyl = (r1, r0, h, n, m, x, y, z, to) => put(new THREE.CylinderGeometry(r1, r0, h, n), m, x, y, z, 0, to);
    const fir = (m, bark, x, z, h) => { cyl(.12, .16, h * .2, 5, bark, x, h * .1, z); for (let q = 0; q < 3; q++) put(new THREE.ConeGeometry(h * (.25 - q * .055), h * .36, 7), m, x, h * (.32 + q * .2), z, x + q); };
    return { put, box, clad, wall, cyl, fir };
  };
  const glassTex = (a, b, line, lit = .12) => canvasTex(256, 256, (c, w, h) => {
    for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) {
      const v = (r * 37 + k * 53 + r * k * 11) % 100 / 100, q = c.createLinearGradient(k * 32, r * 32, k * 32 + 32, r * 32 + 32);
      q.addColorStop(0, v < lit ? '#bfe6f2' : a[(r * 3 + k * 5) % a.length]); q.addColorStop(1, b[(r * 5 + k * 3) % b.length]);
      c.fillStyle = q; c.fillRect(k * 32, r * 32, 32, 32);
    }
    c.strokeStyle = line; c.lineWidth = 2; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, h); c.moveTo(0, i * 32); c.lineTo(w, i * 32); c.stroke(); }
  });
  const label = (lines, bg, fg, w = 1024, h = 256) => canvasTex(w, h, (c) => {
    c.clearRect(0, 0, w, h); if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); }
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    lines.forEach((s, i) => { let p = h / lines.length * .82; do c.font = `900 ${p}px sans-serif`; while (c.measureText(s).width > w * .95 && (p -= 3) > 20); c.fillText(s, w / 2, h * (i + .54) / lines.length); });
  });
  const flags = (k, list, steel) => { const cols = [0x19a9c4, 0xffffff, 0xd9303a, 0xf2b52b, 0x2b8a4a, 0x2458b8].map((c) => paint({ color: c, roughness: .8, side: THREE.DoubleSide }, .3)); list.forEach(([x, z], i) => { k.cyl(.05, .08, 7.6, 6, steel, x, 3.8, z); k.put(new THREE.PlaneGeometry(1.7, 1.05), cols[i % cols.length], x + .85, 6.9, z, .25); }); };

  // ---------- Национальный музей ----------
  // Длинный голубой стеклянный корпус, перед ним наклонные белые стены с синими прорезями,
  // на углу стеклянный куб на скошенном основании.
  function nationalMuseum() {
    const g = new THREE.Group(), k = kit(g), { put, box, clad, wall } = k;
    const tiles = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#c9cbca'; c.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let q = -1; q < 8; q++) { c.fillStyle = ['#eceeed', '#e2e5e5', '#f3f4f2', '#dbdfe0'][(r * 5 + q * 3 + 9) % 4]; c.fillRect(q * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14); } });
    const white = skin(tiles, { roughness: .7 }, .34), glass = skin(glassTex(['#5cc0de', '#49aed0', '#74cde6', '#3d9fc6'], ['#2f8dba', '#3a9cc4', '#2a80ad'], '#d8f0f8'), { roughness: .14, metalness: .35 }, .5);
    const slit = paint({ color: 0x1d6fb0, roughness: .2, metalness: .3 }, .7), dark = paint({ color: 0x24394a, roughness: .4 }, .2), trim = paint({ color: 0xf6f8f8, roughness: .5 }, .3);
    // стеклянный корпус с покатой крышей
    wall([[-42, 0], [16, 0], [16, 27.5], [-6, 26.4], [-42, 24.6]], 20, glass, 14, 0, 0, -15);
    wall([[-42.4, 24.5], [16.4, 27.4], [16.4, 28], [-42.4, 25.1]], 20.8, trim, 8, 0, 0, -15.4);
    clad(30, 26, 18, glass, 14, 14, 18, 13, -6);
    // большая наклонная стена с названием
    const F = new THREE.Group(); F.position.set(2, 0, 9.4); F.rotation.y = .1; g.add(F);
    wall([[9.9, 0], [27, 0], [25.4, 30.6], [-5, 24.2], [-7.6, 14.2], [9.4, 13.8]], 2.4, white, 9, 0, 0, 0, 0, F);
    wall([[21, 0], [22.6, 0], [20.3, 30], [16.9, 29.3]], .12, slit, 9, 0, 0, 2.42, 0, F);
    box(17.5, .5, 5, trim, 1, 13.6, -.6, 0, F); box(17, 6.5, .3, glass, 1, 10.2, -2.5, 0, F); box(15, 6.6, .3, dark, 1.5, 3.4, -2.6, 0, F);
    for (const x of [-5, 0, 5]) box(.8, 13.6, .8, white, x, 6.8, .2, 0, F);
    const name = new THREE.MeshBasicMaterial({ map: label(['ҰЛТТЫҚ МУЗЕЙ', 'NATIONAL MUSEUM'], null, '#1b4fa0'), transparent: true, fog: false, polygonOffset: true, polygonOffsetFactor: -2 });
    { const s = put(new THREE.PlaneGeometry(17, 4.6), name, 6, 20.8, 2.6, 0, F); s.rotation.z = .1; }
    // угловой куб и скошенное основание: их курьер видит первыми
    clad(12, 19, 21, glass, 14, 14, 33, 20.6, 1); box(12.6, .6, 21.6, trim, 33, 30.4, 1); box(12.4, .5, 21.4, trim, 33, 11, 1);
    wall([[-6, 0], [9, 0], [5.4, 11.2], [-6, 11.2]], 19, white, 9, 33, 0, -8.4);
    const E = new THREE.Group(); E.position.set(38.8, 0, 9); E.rotation.y = Math.PI / 2 - .16; g.add(E);
    wall([[0, 0], [17, 0], [15, 11.4], [2.5, 11.4]], .6, white, 9, 0, 0, 0, 0, E); wall([[7, 0], [8.8, 0], [8, 11.2], [6.8, 11.2]], .1, slit, 9, 0, 0, .62, 0, E);
    // низкие белые «крылья» веером
    for (const [x, z, w, h, ry, s] of [[-17, 10.5, 15, 17.5, .3, 1], [-27, 11.5, 13, 16.5, -.12, -1], [-37, 12.5, 14, 15.5, .22, 1], [-46, 12, 11, 14.5, -.1, -1]]) {
      const P = new THREE.Group(); P.position.set(x, 0, z); P.rotation.y = ry; g.add(P);
      wall([[-w / 2, 0], [w / 2 + s * 1.2, 0], [w / 2 - .6, h], [-w / 2 + 1.4, h - 1.6]], 4, white, 9, 0, 0, -2, 0, P); wall([[s * 2, 0], [s * 2 + 1.4, 0], [s * 2 + 2.6, h - .7], [s * 2 + 1.6, h - .8]], .1, slit, 9, 0, 0, 2.03, 0, P);
    }
    // площадь: ступени и ели
    box(26, .35, 3, trim, 1, .18, 14.5); const fir = season(0x2f6b45, 0xb9cfd0, { flatShading: true }), bark = paint({ color: 0x6b4b34, roughness: 1 }, .06), lawn = season(0x6ba84a, 0xf2f7fb);
    for (const [x, w] of [[-29, 34], [26, 18]]) box(w, .3, 3.2, lawn, x, .16, 17.2);
    for (let i = 0; i < 13; i++) { const x = i < 9 ? -44 + i * 3.7 : 18.5 + (i - 9) * 4.6; k.fir(fir, bark, x, 17.2, 3 + (i * 5 % 4) * .5); }
    g.userData = { h: 32, name: 'ҰЛТТЫҚ МУЗЕЙ', ru: 'Национальный музей' };
    return g;
  }

  // ---------- «Шабыт» ----------
  // Синяя стеклянная чаша: стены сходятся кверху, край срезан наискось, внутри видна вторая стена.
  function shabyt() {
    const g = new THREE.Group(), k = kit(g), { put, box } = k;
    const blue = skin(glassTex(['#1f5fa3', '#1a5596', '#276cb3', '#184c88'], ['#14437c', '#1b5796', '#123c70'], '#5b9bd0', .07), { roughness: .16, metalness: .45, side: THREE.DoubleSide }, .62);
    const inner = skin(glassTex(['#2f7ec0', '#2a74b4', '#3789ca'], ['#1f5f9f', '#246aab'], '#8cc0e6', .14), { roughness: .2, metalness: .3, side: THREE.DoubleSide }, .85);
    const steel = paint({ color: 0xeef3f6, roughness: .35, metalness: .3 }, .55), frame = paint({ color: 0x2b52c8, roughness: .4 }, .5), dark = paint({ color: 0x17293c, roughness: .3 }, .3), stone = paint({ color: 0xd9d3c8, roughness: .9 }, .2);
    const N = 72, LOW = Math.PI / 4, R0 = 26, R1 = 20.4;          // низкий край — к дороге и к курьеру
    const rim = (a) => { const c = Math.cos(a - LOW); return [Math.sin(a) * R1 - Math.sin(LOW) * 1.4, 18.5 - 8.5 * c, Math.cos(a) * R1 - Math.cos(LOW) * 1.4]; };
    const foot = (a) => [Math.sin(a) * R0, .6, Math.cos(a) * R0], bowl = (a) => [Math.sin(a) * 12 - 1, 4.5, Math.cos(a) * 12 - 1];
    const surface = (A, B, m, rows, ru, rv) => {
      const pos = [], uv = [], idx = [];
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, p = A(a), q = B(a), t = j / rows; for (let c = 0; c < 3; c++) pos.push(p[c] + (q[c] - p[c]) * t); uv.push(i / N * ru, t * rv); }
      for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); return put(geo, m);
    };
    surface(foot, rim, blue, 6, 14, 2); surface(rim, bowl, inner, 4, 9, 1.4);
    { const d = put(new THREE.CircleGeometry(12.2, 40), dark, -1, 4.6, -1); d.rotation.x = -Math.PI / 2; }
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => new THREE.Vector3(...rim(i / 48 * Math.PI * 2))), true);
    put(new THREE.TubeGeometry(curve, 96, .3, 6, true), steel); const rail = put(new THREE.TubeGeometry(curve, 96, .09, 5, true), steel, 0, 1.1, 0); rail.scale.setScalar(1);
    for (let i = 0; i < 48; i++) { const [x, y, z] = rim(i / 48 * Math.PI * 2); box(.09, 1.1, .09, steel, x, y + .55, z); }
    k.cyl(R0 + 1.6, R0 + 2.2, .7, 64, stone, 0, .35, 0);
    // вход: синий портал со ступенями, повёрнут к дороге
    const P = new THREE.Group(); P.rotation.y = LOW; g.add(P);
    box(11, 8, 5, frame, 0, 4.4, 23.6, 0, P); box(8.4, 5.4, .3, dark, 0, 3.4, 26.2, 0, P); box(3.4, 5.4, .2, inner, 0, 3.4, 26.4, 0, P); for (let i = 0; i < 4; i++) box(14 - i, .2, 1, stone, 0, .8 - i * .2, 26.8 + i * .8, 0, P);
    { const s = put(new THREE.PlaneGeometry(9, 1.5), skin(label(['ШАБЫТ'], '#2b52c8', '#ffffff', 768, 128), {}, 1), 0, 7.25, 26.16, 0, P); s.renderOrder = 1; }
    for (const a of [-1.1, -.75, .75, 1.1, 1.6]) { const D = new THREE.Group(); D.rotation.y = LOW + a; g.add(D); const d = box(2, 5.4, .3, dark, 0, 3.4, 25.2, 0, D); d.rotation.x = -.3; }
    flags(k, Array.from({ length: 12 }, (_, i) => { const a = LOW - .62 + i * .055 + (i > 5 ? .62 : 0); return [Math.sin(a) * 30.5, Math.cos(a) * 30.5]; }), steel);
    g.userData = { h: 29, name: 'ШАБЫТ', ru: 'Дворец творчества «Шабыт»' };
    return g;
  }

  // ---------- «КазМунайГаз» ----------
  // Две ступенчатые башни, между ними перемычка с большой аркой, по бокам крылья пониже.
  function kmgArch() {
    const g = new THREE.Group(), k = kit(g), { put, box, clad, wall, cyl } = k;
    const front = canvasTex(256, 256, (c, w, h) => {              // четыре этажа: камень, пары окон, пояса
      c.fillStyle = '#c9a883'; c.fillRect(0, 0, w, h);
      for (let r = 0; r < 4; r++) {
        c.fillStyle = r % 2 ? '#c3a17b' : '#cfaf8b'; c.fillRect(0, r * 64, w, 64); c.fillStyle = '#e8d9c0'; c.fillRect(0, r * 64 + 57, w, 5);
        for (let q = 0; q < 4; q++) { const x = q * 64 + 8; c.fillStyle = '#e8d9c0'; c.fillRect(x - 3, r * 64 + 8, 54, 46); for (const d of [0, 25]) { const l = c.createLinearGradient(0, r * 64 + 11, 0, r * 64 + 51); l.addColorStop(0, (r * 7 + q * 5 + d) % 9 === 0 ? '#ffe3a8' : '#8fb6c9'); l.addColorStop(1, '#3f6479'); c.fillStyle = l; c.fillRect(x + d, r * 64 + 11, 23, 40); } }
      }
    });
    const stone = skin(front, { roughness: .75 }, .36), glass = skin(glassTex(['#6fa3b8', '#5c91a8', '#80b2c5'], ['#3d6d84', '#477a91'], '#d9cdb8'), { roughness: .16, metalness: .4 }, .5);
    const cream = paint({ color: 0xeadcc4, roughness: .7 }, .3), base = paint({ color: 0x9b7f63, roughness: .85 }, .2), roof = paint({ color: 0x5f7d8c, roughness: .4, metalness: .3 }, .25), gold = paint({ color: 0xe0a93a, roughness: .35, metalness: .5 }, .5);
    const D = 19, block = (w, h, d, x, y, z = 0) => { clad(w, h, d, stone, 10, 12, x, y + h / 2, z); box(w + .9, .8, d + .9, cream, x, y + h, z); };
    for (const s of [-1, 1]) {
      const X = s * 17;
      block(14, 47, D, X, 3); block(10.5, 7.5, D - 4, X, 50); block(7, 5.5, D - 8, X, 58);
      { const r = put(new THREE.ConeGeometry(6.2, 5.2, 4), roof, X, 66.6, 0, Math.PI / 4); r.scale.z = 1.3; } cyl(.12, .25, 6, 6, gold, X, 71.5, 0);
      // стеклянные эркеры на фасаде и на торце
      clad(5, 50, 1.6, glass, 5, 5, X, 28, D / 2 + .6); box(5.8, 1, 2.2, cream, X, 53.4, D / 2 + .6); clad(1.6, 50, 5.4, glass, 5, 5, X + 7.5, 28, 0); clad(1.6, 50, 5.4, glass, 5, 5, X - 7.5, 28, 0); box(2.2, 1, 6.2, cream, X + 7.5, 53.4, 0);
      for (const [dx, dz] of [[-5.8, D / 2 - 1.2], [5.8, D / 2 - 1.2], [5.8, -D / 2 + 1.2], [-5.8, -D / 2 + 1.2]]) { box(1.7, 6, 1.7, cream, X + dx, 53.4, dz); put(new THREE.ConeGeometry(1.35, 2.6, 4), roof, X + dx, 57.7, dz, Math.PI / 4); }
      block(9, 30, D - 3, s * 28.5, 3, -.5); clad(3.4, 30, 1.2, glass, 5, 5, s * 28.5, 18, D / 2 - 1.6);
      box(15.6, 3.2, D + 1.6, base, X, 1.6, 0); box(10, 3.2, D - 1.4, base, s * 28.8, 1.6, -.5);
    }
    // перемычка с аркой: проём сквозной
    const a = [[-10, 3], [-7.6, 3], [-7.6, 20]]; for (let i = 0; i <= 20; i++) { const t = Math.PI - i / 20 * Math.PI; a.push([Math.cos(t) * 7.6, 20 + Math.sin(t) * 7.6]); } a.push([7.6, 3], [10, 3], [10, 36], [-10, 36]);
    wall(a, D - 5, stone, 10, 0, 0, -(D - 5) / 2); box(21, 1.1, D - 4, cream, 0, 36.4, 0); clad(16, 5, D - 9, glass, 5, 5, 0, 39.4, 0); box(17, .8, D - 8, cream, 0, 42.2, 0);
    for (const z of [(D - 5) / 2 + .1, -(D - 5) / 2 - .1]) { put(new THREE.TorusGeometry(7.7, .75, 8, 32, Math.PI), cream, 0, 20, z); for (const s of [-1, 1]) box(1.5, 17, 1, cream, s * 7.7, 11.5, z); }
    put(new THREE.PlaneGeometry(13, 1.9), skin(label(['ҚАЗМҰНАЙГАЗ'], '#20465c', '#ffffff', 1024, 150), {}, 1), 0, 32, (D - 5) / 2 + .16);
    box(66, .5, D + 7, cream, 0, .25, 1.5);
    g.userData = { h: 74, name: 'ҚАЗМҰНАЙГАЗ', ru: 'Здание «КазМунайГаз» с аркой' };
    return g;
  }

  // ---------- Гостиница «Казахстан» (Алматы) ----------
  // Вытянутая башня с зигзагом эркеров, розовые торцы с круглой лестничной колонной, золотая корона.
  function hotelKazakhstan() {
    const root = new THREE.Group(), g = new THREE.Group(), k = kit(g), { put, box, clad, cyl } = k;
    g.rotation.y = -.62; root.add(g);                            // −x — дорога, +z — курьер: видно и торец, и бок
    const H = 47, Y = 5, pinkT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#d9a98c'; c.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let q = 0; q < 8; q++) { c.fillStyle = ['#dcae92', '#d5a386', '#e0b498', '#d2a083'][(r * 3 + q * 5) % 4]; c.fillRect(q * 32 + 1, r * 16 + 1, 30, 14); } });
    const pink = skin(pinkT, { roughness: .8 }, .32), dark = paint({ color: 0x3b3a3c, roughness: .4 }, .5), cream = paint({ color: 0xe7cdb4, roughness: .7 }, .34);
    const bayT = canvasTex(128, 256, (c, w, h) => { c.fillStyle = '#6d5f58'; c.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) { c.fillStyle = '#c79f85'; c.fillRect(0, r * 64 + 48, w, 16); for (let q = 0; q < 2; q++) { const l = c.createLinearGradient(0, r * 64, 0, r * 64 + 46); l.addColorStop(0, (r * 3 + q) % 5 === 1 ? '#ffd890' : '#a9bfcb'); l.addColorStop(1, '#4b5e6b'); c.fillStyle = l; c.fillRect(q * 64 + 5, r * 64 + 5, 54, 40); } } });
    const bay = skin(bayT, { roughness: .35, metalness: .15 }, .55), gold = paint({ color: 0xe3ad46, roughness: .3, metalness: .55, emissive: 0x4a3000, emissiveIntensity: .5, side: THREE.DoubleSide }, .75);
    // длинные стороны: девять эркеров по дуге
    clad(11, H, 27, bay, 5, 9, 0, Y + H / 2, 0);
    const zig = [];
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const u = (i - 4) / 4.6, z = u * 13.4, x = s * (5.2 + 3 * Math.sqrt(1 - u * u)); clad(3.1, H, 3.1, bay, 3.1, 9, x - s * .7, Y + H / 2, z, Math.PI / 4 + s * u * .32); box(3.5, 1.8, 3.5, cream, x - s * .7, Y + H + .7, z, Math.PI / 4 + s * u * .32); zig.push([x, z]); }
    // торцы: по две розовых стены с оконцами и круглая колонна между ними
    for (const s of [-1, 1]) {
      for (const e of [-1, 1]) {
        clad(5.4, H + 2, 3.4, pink, 8, 8, e * 4.1, Y + H / 2 + 1, s * 14.6, e * s * .3);
        for (let r = 0; r < 16; r++) for (const d of [-.8, .8]) { const w = box(.75, .95, .12, dark, 0, 0, 0); const th = e * s * .3, off = s > 0 ? 1.76 : -1.76; w.position.set(e * 4.1 + Math.cos(th) * (e * .9 + d) + Math.sin(th) * off, Y + 3 + r * 2.75, s * 14.6 - Math.sin(th) * (e * .9 + d) + Math.cos(th) * off); w.rotation.y = th; }
      }
      box(3, H, 1.6, dark, 0, Y + H / 2, s * 14.6); cyl(1.35, 1.35, H + 4, 20, pink, 0, Y + H / 2 + 2, s * 16.2);
      zig.push([-6, s * 15.2], [-2.4, s * 16.6], [2.4, s * 16.6], [6, s * 15.2]);
    }
    // корона: вогнутые золотые зубцы с шариками по всему краю
    const sh = new THREE.Shape(); sh.moveTo(-1.75, 0); sh.lineTo(1.75, 0); sh.quadraticCurveTo(.35, 1.6, 0, 6.2); sh.quadraticCurveTo(-.35, 1.6, -1.75, 0);
    const petal = new THREE.ExtrudeGeometry(sh, { depth: .25, bevelEnabled: false, curveSegments: 6 });
    { const o = cyl(1, 1, 2.6, 40, cream, 0, Y + H + 2.2, 0); o.scale.set(7.6, 1, 15); const q = cyl(.9, .98, 2, 40, gold, 0, Y + H + 4.2, 0); q.scale.set(7.4, 1, 14.6); }
    for (const [x, z] of zig) { const a = Math.atan2(x / 8.2, z / 15.6), X = Math.sin(a) * 7.7, Z = Math.cos(a) * 15.1; const o = put(petal, gold, X, Y + H + 3, Z, Math.atan2(X / 59, Z / 228)); o.rotation.order = 'YXZ'; o.rotation.x = .1; put(new THREE.SphereGeometry(.34, 8, 6), gold, X * 1.07, Y + H + 9.5, Z * 1.04); }
    // стилобат: золотистый ребристый козырёк и круглый фонарь
    const ribs = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#c99a4c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { const l = c.createLinearGradient(i * 16, 0, i * 16 + 16, 0); l.addColorStop(0, '#8a6326'); l.addColorStop(.5, '#edc777'); l.addColorStop(1, '#8a6326'); c.fillStyle = l; c.fillRect(i * 16, 0, 16, h); } });
    const ribM = skin(ribs, { roughness: .4, metalness: .3 }, .55);
    const p = kit(root); p.box(24, 4.4, 34, dark, 1, 2.2, 0); p.clad(27, 2.4, 37, ribM, 8, 2.4, 0, 5, 0); p.box(27.4, .4, 37.4, cream, 0, 6.4, 0); p.cyl(3.4, 3.6, 2, 28, ribM, -7, 7.4, 12);
    p.put(new THREE.PlaneGeometry(15, 1.9), skin(label(['ҚАЗАҚСТАН'], '#7a1f22', '#ffe1a0', 1024, 130), {}, 1), -2, 5, 18.56);
    root.userData = { h: 65, name: 'АЛМАТЫ', ru: 'Гостиница «Казахстан»' };
    return root;
  }

  // Основание шара «Нұр Әлем»: стеклянный пояс, козырёк и входы вместо голой стены.
  function dressNurAlem(g) {
    const k = kit(g), b = new THREE.Box3(), v = new THREE.Vector3(); let r = 0, top = 0;
    g.updateMatrixWorld(true); b.setFromObject(g);
    g.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y < 1.2) r = Math.max(r, Math.hypot(v.x, v.z)); } });
    if (!r) return g;
    top = (b.max.y - b.min.y) * .19;
    const glass = skin(glassTex(['#4f9fc8', '#3f8fba', '#68b3d6'], ['#235d85', '#2c6b94'], '#e6f2f8', .22), { roughness: .16, metalness: .35 }, .75), steel = paint({ color: 0xeef2f5, roughness: .4, metalness: .25 }, .4), dark = paint({ color: 0x1c3242, roughness: .3 }, .3), gold = paint({ color: 0xffd98a, emissive: 0xffb84a, emissiveIntensity: .5, roughness: .5 }, 1);
    const band = new THREE.CylinderGeometry(r + .2, r + .2, top * .62, 64, 1, true), uv = band.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 16, uv.getY(i));
    k.put(band, glass, 0, top * .42, 0); k.cyl(r + .5, r + .8, top * .1, 64, steel, 0, top * .06, 0);
    k.cyl(r + 2.6, r + 1.2, .5, 64, steel, 0, top * .76, 0); k.put(new THREE.TorusGeometry(r + 2.55, .12, 5, 72), gold, 0, top * .76 - .1, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; k.cyl(.16, .16, top * .74, 6, steel, Math.sin(a) * (r + 1.9), top * .37, Math.cos(a) * (r + 1.9)); }
    const P = new THREE.Group(); P.rotation.y = .7; g.add(P);
    k.box(13, top * .8, 4, steel, 0, top * .4, r + 1.6, 0, P); k.box(10.5, top * .5, .2, dark, 0, top * .27, r + 3.7, 0, P); for (let i = 0; i < 5; i++) k.box(.14, top * .5, .1, steel, -4 + i * 2, top * .27, r + 3.85, 0, P);
    k.put(new THREE.PlaneGeometry(11.5, 1.7), skin(label(['НҰР ӘЛЕМ · EXPO'], '#0e2f49', '#ffffff', 1024, 150), {}, 1), 0, top * .66, r + 3.65, 0, P);
    return g;
  }
  return { nationalMuseum, shabyt, kmgArch, hotelKazakhstan, dressNurAlem };
}
