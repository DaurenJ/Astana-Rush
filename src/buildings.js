// Крупные здания Астаны по фотографиям: Национальный музей, «Шабыт», «КазМунайГаз»,
// концертные залы «Қазақстан» и «Астана», Константино-Еленинский собор;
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
  // ---------- Концертный зал «Қазақстан» ----------
  // Бирюзовые изогнутые стены-«лепестки»: каждая со своим наклоном и срезом верхнего края,
  // слева узкая наклонная стена и низкая дуга вестибюля, справа низкая стена, огибающая угол.
  function concertHall() {
    const g = new THREE.Group(), k = kit(g), { put, box, cyl } = k;
    const cladding = (a, b) => canvasTex(256, 256, (c, w, h) => {
      for (let r = 0; r < 16; r++) for (let q = 0; q < 8; q++) { c.fillStyle = (r * 7 + q * 5 + r * q) % 5 < 2 ? a : b; c.fillRect(q * 32, r * 16, 32, 16); }
      c.fillStyle = 'rgba(0,50,70,.22)'; for (let r = 0; r < 16; r++) c.fillRect(0, r * 16, w, 1); for (let q = 0; q < 8; q++) c.fillRect(q * 32, 0, 1, h);
      c.fillStyle = '#c9eef0'; for (const y of [14, 78, 126, 206]) c.fillRect(0, y, w, 4);
    });
    const D2 = { roughness: .3, metalness: .25, side: THREE.DoubleSide };
    const teal = skin(cladding('#35bfd6', '#43cbe0'), D2, .4), deep = skin(cladding('#259fb9', '#2ba9c3'), D2, .42);
    const edge = paint({ color: 0xd8f4f5, roughness: .35, metalness: .2 }, .75), slit = paint({ color: 0x123a4c, roughness: .2, side: THREE.DoubleSide }, .3);
    const glass = skin(glassTex(['#3b8fa8', '#347f98', '#469db5'], ['#256a82', '#2d778f'], '#bfe8ee', .2), { roughness: .15, metalness: .3, side: THREE.DoubleSide }, .85);
    const stone = paint({ color: 0xdedbd2, roughness: .9 }, .18), roofM = paint({ color: 0x2b8797, roughness: .6 }, .2);
    // поверхность между двумя кривыми: низ и верх стены
    const leaf = (low, top, m, line = true, cut = null, out = 0) => {
      const A = new THREE.CatmullRomCurve3(low.map(([x, z, y = 0]) => new THREE.Vector3(x, y, z))), B = new THREE.CatmullRomCurve3(top.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const N = 36, R = 5, pos = [], uv = [], idx = [], [v0, v1, u0, u1] = cut || [0, 1, 0, 1]; let len = 0, last = null;
      for (let i = 0; i <= N; i++) {
        const t = u0 + (u1 - u0) * i / N, a = A.getPoint(t), b = B.getPoint(t), d = A.getTangent(t); if (last) len += a.distanceTo(last); last = a;
        for (let j = 0; j <= R; j++) { const p = a.clone().lerp(b, v0 + (v1 - v0) * j / R); pos.push(p.x - d.z * out, p.y, p.z + d.x * out); uv.push(len / 11, p.y / 11); }
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      put(geo, m); if (line) put(new THREE.TubeGeometry(B, 40, .22, 5), edge);
    };
    const A0 = [[-38, 10], [-21, 18], [0, 21], [14, 17]], A1 = [[-24, 34, 4], [-10, 31.5, 12], [4, 26, 16], [16, 20.5, 14.5]];
    const B0 = [[10, 14], [20, 17], [32, 12], [40, 1], [40, -9]], B1 = [[12, 20, 11], [22, 23.5, 13.5], [33, 28.5, 9.5], [39, 32, 1], [39, 31, -8]];
    const C0 = [[6, 21], [22, 23], [38, 17], [46, 3], [44, -11], [37, -18]], C1 = [[9, 15.5, 18.5], [23, 14.5, 21.5], [38, 13, 16], [45.4, 12, 3], [43.4, 11.5, -10.5], [37, 11.5, -17]];
    leaf(A0, A1, teal); leaf(B0, B1, teal); leaf(C0, C1, teal);
    leaf([[40, -8], [24, -21], [0, -24], [-20, -21], [-33, -11]], [[39, 31, -8], [23, 26, -17], [0, 23, -20], [-13, 26, -17], [-22, 32, -8]], deep);
    leaf([[-47, -9], [-43, 2], [-39.5, 9]], [[-32, 32, -9], [-30, 32, -2], [-27.5, 31.5, 4.5]], deep); leaf([[-39.5, 9], [-38, 9.6], [-36.5, 10]], [[-27.5, 31.5, 4.5], [-26.2, 31.4, 4.2], [-25, 31.3, 4]], deep);
    // щели окон
    for (const [a, b, c] of [[A0, A1, [.24, .27, .32, .93]], [B0, B1, [.62, .65, .12, .5]], [B0, B1, [.8, .83, .4, .62]], [C0, C1, [.5, .57, .3, .62]]]) leaf(a, b, slit, false, c, .22);
    // дуга вестибюля слева и её стеклянный торец
    const arc = Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI / 2; return [-34 - Math.sin(a) * 20, 1 + Math.cos(a) * 20]; });
    leaf(arc.map(([x, y]) => [x, 11.5, y]), arc.map(([x, y]) => [x, y, -13]), teal, false);
    { const s = new THREE.Shape([new THREE.Vector2(-34, 0), ...arc.map(([x, y]) => new THREE.Vector2(x, y)), new THREE.Vector2(-54, 0)]), geo = new THREE.ShapeGeometry(s), u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 13, u.getY(i) / 13); put(geo, glass, 0, 0, 10.4); }
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc.map(([x, y]) => new THREE.Vector3(x, y, 11.5))), 24, .3, 5), edge);
    // кровля и стеклянный конус между стенами
    { const r = cyl(1, 1, .6, 40, roofM, 2, 18.5, -2); r.scale.set(34, 1, 17); const q = cyl(6, 12, 6, 20, glass, 0, 21.8, -3); q.scale.z = .8; }
    { const b = cyl(1, 1.02, 1.3, 56, roofM, -3, .65, -.5); b.scale.set(53, 1, 25.5); const s = cyl(1, 1, .35, 56, stone, -3, .17, 0); s.scale.set(57, 1, 29); }
    // вход под дугой, фонари и тополя
    for (let i = 0; i < 4; i++) box(2.6, 4.2, .3, slit, -50 + i * 3.6, 3.2, 10.8); for (let i = 0; i < 3; i++) box(17 - i, .22, 1, stone, -44, 1.1 - i * .3, 25 + i * .9);
    const leafy = season(0x5f9a3c, 0xcfd9d6, { flatShading: true }), bark = paint({ color: 0x6b4b34, roughness: 1 }, .06), lawn = season(0x6ba84a, 0xf2f7fb);
    box(96, .3, 5, lawn, 0, .15, 31); for (let i = 0; i < 12; i++) { const x = -44 + i * 7.8, h = 5 + (i * 5 % 4) * .8; cyl(.14, .2, 1.6, 5, bark, x, .9, 31); const c = put(new THREE.IcosahedronGeometry(1, 0), leafy, x, 1.5 + h / 2, 31, i); c.scale.set(1.1, h / 2, 1.1); }
    g.userData = { h: 40, name: 'ҚАЗАҚСТАН', ru: 'Концертный зал «Казахстан»' };
    return g;
  }

  // ---------- Концертный зал «Астана» (бывший Дворец целинников) ----------
  // Широкий овальный зал: розовая плитка и сизые стеклянные поля, под ним длинный козырёк
  // со стеклянным первым этажом, справа гранитный портал филармонии, на крыше буквы.
  function tselinny() {
    const g = new THREE.Group(), k = kit(g), { put, box, clad, cyl } = k;
    const drumT = canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = '#f7bfa6'; c.fillRect(0, 0, w, h); const l = c.createLinearGradient(0, 20, 0, h); l.addColorStop(0, '#bfe0ec'); l.addColorStop(.75, '#a9cfde'); l.addColorStop(.8, '#8fbdb6'); l.addColorStop(1, '#82afa8');
      c.fillStyle = l; c.fillRect(44, 34, 424, h - 34); c.fillStyle = '#1f2f3a'; for (const x of [56, 418]) { c.fillRect(x, 176, 38, 30); c.strokeStyle = '#dfe8ea'; c.lineWidth = 3; c.strokeRect(x, 176, 38, 30); }
      c.strokeStyle = 'rgba(70,75,85,.4)'; c.lineWidth = 1.5; for (let x = 0; x <= w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    }); drumT.wrapS = drumT.wrapT = THREE.RepeatWrapping;
    const groundT = canvasTex(256, 128, (c, w, h) => {
      c.fillStyle = '#b7b2a8'; c.fillRect(0, 0, w, h); c.fillStyle = '#c6c1b6'; c.fillRect(0, 44, 60, h);
      const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#f2dba4'); l.addColorStop(1, '#4e6673'); c.fillStyle = l; c.fillRect(66, 26, 184, h - 26); c.fillStyle = '#3c5361'; c.fillRect(0, 0, w, 22);
      c.strokeStyle = '#e8eaea'; c.lineWidth = 4; for (const x of [66, 128, 190, 250]) { c.beginPath(); c.moveTo(x, 26); c.lineTo(x, h); c.stroke(); } c.beginPath(); c.moveTo(66, 66); c.lineTo(250, 66); c.stroke();
    }); groundT.wrapS = groundT.wrapT = THREE.RepeatWrapping;
    const graniteT = canvasTex(128, 128, (c, w) => { for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) { c.fillStyle = ['#bdb8ad', '#c7c2b7', '#b3aea3'][(r * 2 + q) % 3]; c.fillRect(q * 32, r * 32, 31, 31); } });
    const drum = skin(drumT, { roughness: .5, metalness: 0 }, .42), ground = skin(groundT, { roughness: .4 }, .7), granite = skin(graniteT, { roughness: .8 }, .34);
    const pale = paint({ color: 0xe4c0ae, roughness: .5 }, .35), under = paint({ color: 0x6d5a48, roughness: .5, metalness: .3 }, .3), fascia = paint({ color: 0xb59f83, roughness: .45, metalness: .35 }, .35);
    const roof = paint({ color: 0x8b9093, roughness: .9 }, .12), steel = paint({ color: 0xe3e8ea, roughness: .4 }, .45), black = paint({ color: 0x20252b, roughness: .5 }, .1), globe = paint({ color: 0xffffff, roughness: .3 }, 1.4), white = paint({ color: 0xeef0ee, roughness: .7 }, .3);
    const ring = (r1, r0, h, m, y, sz, u = 0, open = false, z = -4) => { const geo = new THREE.CylinderGeometry(r1, r0, h, 72, 1, open); if (u) { const a = geo.attributes.uv; for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * u); } const o = put(geo, m, 0, y, z); o.scale.z = sz; return o; };
    ring(40, 40, 6.4, ground, 3.9, .55, 30, true); ring(45, 45, .5, under, 7.2, .58); ring(45.6, 45, 1.3, fascia, 8, .58); ring(40, 45.6, .7, roof, 9, .58);
    ring(34, 34, 12, drum, 15, .56, 14, true); ring(34.4, 34.4, 1.1, pale, 21.4, .56); ring(30, 34.2, .8, roof, 22.3, .56); ring(47, 47.6, .7, white, .35, .62);
    for (let i = 0; i < 13; i++) { const a = -1.15 + i * .19; if (Math.sin(a) * 43 > 15 && Math.sin(a) * 43 < 34) continue; cyl(.3, .3, 6.4, 8, steel, Math.sin(a) * 43, 3.9, Math.cos(a) * 43 * .58 - 4); }
    // портал филармонии
    const P = new THREE.Group(); P.position.set(25, 0, 20); g.add(P);
    for (const s of [-1, 1]) clad(3.6, 12, 7, granite, 4, 4, s * 7.6, 6.6, 0, 0, P); clad(18.8, 4.2, 7, granite, 4, 4, 0, 12.6, 0, 0, P); clad(11.8, 3, 1, granite, 4, 4, 0, 9.6, 1.6, 0, P); box(19.6, .6, 7.6, white, 0, 14.9, 0, 0, P);
    { const d = put(new THREE.PlaneGeometry(11.6, 7.4), skin(glassTex(['#54707d', '#48636f'], ['#33505d', '#2d4753'], '#dfe5e6', .3), { roughness: .2 }, .95), 0, 4.4, 1.7, 0, P); d.renderOrder = 1; }
    put(new THREE.PlaneGeometry(10.5, 1.3), new THREE.MeshBasicMaterial({ map: label(['ФИЛАРМОНИЯ'], null, '#4a443b', 1024, 128), transparent: true, fog: false }), 0, 12.9, 3.56, 0, P);
    for (const s of [-1, 1]) box(2, 1.6, .12, paint({ color: 0x1f6fc4, roughness: .5 }, .5), s * 7.6, 5.4, 3.58, 0, P); for (let i = 0; i < 3; i++) box(20 - i * .4, .24, .9, white, 0, .62 - i * .2, 4.2 + i * .8, 0, P);
    // буквы на крыше: ферма и надпись, развёрнуты к курьеру
    const S = new THREE.Group(); S.position.set(-1, 23.6, 9); S.rotation.y = -.42; g.add(S);
    for (let i = 0; i <= 9; i++) { box(.14, 7.4, .14, steel, -18 + i * 4, 3.7, 0, 0, S); const q = box(.12, 6, .12, steel, -18 + i * 4, 2.4, -1.8, 0, S); q.rotation.x = .62; } for (const y of [.6, 3.8, 7.3]) box(36.2, .14, .14, steel, 0, y, 0, 0, S);
    const letters = new THREE.MeshBasicMaterial({ map: canvasTex(1536, 280, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(140, 140, 126, 0, 7); c.fill(); c.strokeStyle = '#1f66c9'; c.lineWidth = 12; c.stroke(); c.fillStyle = '#1f66c9'; c.strokeStyle = '#1f66c9'; c.lineWidth = 9;
      c.beginPath(); c.arc(140, 104, 34, 0, 7); c.fill(); for (const s of [-1, 0, 1]) { c.beginPath(); c.moveTo(140 + s * 16, 214); c.quadraticCurveTo(140 + s * 10, 160, 140 + s * 42, 126); c.stroke(); }
      c.textBaseline = 'middle'; c.font = '700 230px Georgia, serif'; c.textAlign = 'left'; c.fillText('АСТАНА', 292, 150, 800); c.font = '700 104px Georgia, serif'; c.textAlign = 'center'; c.fillText('КОНЦЕРТ', 1316, 84, 410); c.fillText('ЗАЛЫ', 1316, 200, 300);
    }), transparent: true, fog: false, side: THREE.DoubleSide }); put(new THREE.PlaneGeometry(36, 6.6), letters, 0, 3.9, .16, 0, S);
    // площадь: плитка, тумба с афишами, фонари-шары
    const pave = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#d3c5a6'; c.fillRect(0, 0, w, h); c.fillStyle = '#c4937f'; c.fillRect(0, 0, w, 18); c.fillRect(0, 0, 18, h); c.strokeStyle = 'rgba(90,70,50,.18)'; for (let i = 0; i < 32; i++) { c.beginPath(); c.moveTo(i * 8, 0); c.lineTo(i * 8, h); c.moveTo(0, i * 8); c.lineTo(w, i * 8); c.stroke(); } }); pave.wrapS = pave.wrapT = THREE.RepeatWrapping; pave.repeat.set(5, 1);
    { const m = skin(pave, { roughness: .95 }, .08); seasonal.push({ m, summer: 0xffffff, snow: 0xf4f8fc }); const q = put(new THREE.PlaneGeometry(84, 11), m, 0, .12, 29.6); q.rotation.x = -Math.PI / 2; }
    const blueM = paint({ color: 0x2458a8, roughness: .5 }, .5); box(15.4, .5, .6, blueM, -9, 4.5, 28); for (let i = 0; i < 5; i++) { const cc = [0xf4f1ea, 0xc9303c, 0xf0b428, 0x2b8a8a, 0x3a3f8f][i]; box(2.8, 3.2, .16, paint({ color: cc, roughness: .6 }, .7), -15 + i * 3, 2.6, 28); box(1.2, 1.2, .2, white, -15 + i * 3, 3, 28); box(2, .25, .2, white, -15 + i * 3, 1.6, 28); }
    for (const x of [-16.6, -1.4]) box(.2, 4.6, .3, steel, x, 2.3, 28);
    for (const x of [-34, -22, 5, 17, 36]) { cyl(.35, .45, .9, 8, black, x, .5, 32.5); cyl(.1, .13, 4.6, 6, black, x, 3, 32.5); box(1.3, .1, .1, black, x, 5.1, 32.5); for (const s of [-1, 1]) put(new THREE.SphereGeometry(.48, 12, 9), globe, x + s * .6, 5.6, 32.5); }
    g.scale.setScalar(.9);
    g.userData = { h: 32, name: 'АСТАНА', ru: 'Концертный зал «Астана», бывший Дворец целинников' };
    return g;
  }

  // ---------- Константино-Еленинский собор ----------
  // Жёлтые стены, синие крыши и небольшие золотые луковицы: спереди колокольня с иконой,
  // за ней восьмигранный барабан над залом, по бокам гранёные приделы.
  function cathedral() {
    const g = new THREE.Group(), R = new THREE.Group(); R.rotation.y = .72; R.scale.setScalar(1.22); g.add(R);        // вход вполоборота к курьеру
    const k = kit(R), { put, box, wall, cyl } = k;
    const cream = paint({ color: 0xffdf9a, roughness: .85 }, .25), white = paint({ color: 0xf7f5ee, roughness: .7 }, .4), blue = paint({ color: 0x2c6fd6, roughness: .32, metalness: .3 }, .42);
    const gold = paint({ color: 0xffc233, roughness: .25, metalness: .3 }, .6), stone = paint({ color: 0xa9a59c, roughness: .9 }, .15), iron = paint({ color: 0x2341a8, roughness: .5 }, .3), pipe = white;
    const win = skin(canvasTex(128, 256, (c, w, h) => {
      c.fillStyle = '#f7f5ee'; c.beginPath(); c.moveTo(4, h); c.lineTo(4, 70); c.lineTo(22, 58); c.lineTo(34, 22); c.lineTo(94, 22); c.lineTo(106, 58); c.lineTo(124, 70); c.lineTo(124, h); c.fill();
      const l = c.createLinearGradient(0, 50, 0, h); l.addColorStop(0, '#ffdf94'); l.addColorStop(1, '#a87a35'); c.fillStyle = l; c.beginPath(); c.moveTo(26, h - 14); c.lineTo(26, 92); c.arc(64, 92, 38, Math.PI, 0); c.lineTo(102, h - 14); c.fill();
      c.strokeStyle = '#fbfaf5'; c.lineWidth = 6; for (const x of [51, 77]) { c.beginPath(); c.moveTo(x, 60); c.lineTo(x, h - 14); c.stroke(); } for (const y of [94, 134, 174, 212]) { c.beginPath(); c.moveTo(26, y); c.lineTo(102, y); c.stroke(); }
    }), { transparent: true, alphaTest: .5, roughness: .5 }, .95);
    const window = (x, y, z, ry, w = 2, h = 4.4) => { const o = put(new THREE.PlaneGeometry(w, h), win, x, y, z, ry); return o; };
    const dome = (r, x, y, z) => {
      cyl(r * .62, r * .7, r * 1.1, 12, white, x, y + r * .5, z);
      put(new THREE.LatheGeometry([[.6, 0], [.86, .18], [1.02, .5], [1.04, .82], [.9, 1.16], [.58, 1.46], [.28, 1.7], [.12, 1.95], [.05, 2.3]].map(([a, b]) => new THREE.Vector2(a * r, b * r)), 20), gold, x, y + r * .95, z);
      const q = y + r * 3.1; put(new THREE.SphereGeometry(r * .13, 8, 6), gold, x, q, z); box(r * .11, r * 1.5, r * .11, gold, x, q + r * .75, z); box(r * .42, r * .1, r * .1, gold, x, q + r * 1.25, z); box(r * .84, r * .1, r * .1, gold, x, q + r * .98, z); const s = box(r * .5, r * .1, r * .1, gold, x, q + r * .5, z); s.rotation.z = -.35;
    };
    const oct = (r, y, h, m, x, z) => put(new THREE.CylinderGeometry(r, r, h, 8), m, x, y + h / 2, z, Math.PI / 8);
    const cone = (r, y, h, m, x, z) => put(new THREE.CylinderGeometry(.35, r, h, 8), m, x, y + h / 2, z, Math.PI / 8);
    const gable = (w, h, d, x, y, z, ry = 0) => wall([[-w / 2, 0], [w / 2, 0], [0, h]], d, blue, 4, x, y, z, ry);
    // нефы
    box(28, .8, 42, stone, 0, .4, 0);
    box(12, 8.4, 20, cream, 0, 5, 3); box(12.9, .7, 20.9, white, 0, 9.4, 3); gable(13.4, 2.4, 20.6, 0, 9.7, -7.3); box(12.1, .5, 20.1, white, 0, 8.3, 3);
    box(18, 8.4, 13, cream, 0, 5, -8); box(18.8, .7, 13.8, white, 0, 9.4, -8); { const r = put(new THREE.CylinderGeometry(6, 13.6, 2.6, 4), blue, 0, 11, -8, Math.PI / 4); r.scale.x = 1; r.scale.z = .78; }
    // приделы и алтарь
    for (const [x, z] of [[-9, -8], [9, -8], [0, -15]]) { oct(5.2, .8, 7.6, cream, x, z); oct(5.6, 8.2, .6, white, x, z); cone(5.8, 8.8, 2.2, blue, x, z); dome(.85, x * 1.12, 10.7, z); }
    for (const s of [-1, 1]) { window(s * 13.83, 4.8, -8, s * Math.PI / 2, 2.2, 4.8); for (const q of [-1, 1]) window(s * (9 + 3.42), 4.8, -8 + q * 3.42, s * Math.PI / 2 - s * q * Math.PI / 4, 2, 4.4); for (const z of [1.6, 6.2, 10.6]) window(s * 6.04, 4.9, z, s * Math.PI / 2, 2, 4.8); for (const z of [-1, 12.7]) cyl(.12, .12, 8, 6, pipe, s * 6.2, 5, z); }
    // восьмигранный барабан с фронтончиками
    oct(7, 10.2, 6.2, cream, 0, -8); oct(7.5, 16.2, .6, white, 0, -8); cone(7.7, 16.8, 4.4, blue, 0, -8); dome(1.35, 0, 20.9, -8);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = 7 * Math.cos(Math.PI / 8); window(Math.sin(a) * (r + .05), 13.4, -8 + Math.cos(a) * (r + .05), a, 1.9, 3.4); const T = new THREE.Group(); T.position.set(0, 0, -8); T.rotation.y = a; R.add(T); wall([[-2.3, 0], [2.3, 0], [0, 1.5]], 1.6, white, 4, 0, 16.8, r - 1, 0, T); }
    // колокольня: куб с иконой, восьмерик, шатёр
    box(10.4, 4.6, 8.4, cream, 0, 12, 8); for (const s of [-1, 1]) box(.9, 4.6, .9, white, s * 4.85, 12, 11.9); box(11.6, .7, 9.6, white, 0, 14.6, 8); { const r = put(new THREE.CylinderGeometry(4.6, 7.6, 1, 4), blue, 0, 15.4, 8, Math.PI / 4); r.scale.z = .84; }
    const icon = skin(canvasTex(512, 256, (c, w, h) => {
      const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#e0a93c'); l.addColorStop(.7, '#c98f2a'); l.addColorStop(1, '#6f8a45'); c.fillStyle = l; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a5a1c'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
      c.fillStyle = '#5a3218'; c.fillRect(249, 34, 14, 190); c.fillRect(208, 78, 96, 13); c.fillRect(230, 52, 52, 9); [[92, '#3f3a55'], [162, '#efe6d2'], [350, '#8c2f2a'], [424, '#d9e2ea']].forEach(([x, m]) => {
        c.fillStyle = '#ffe48f'; c.beginPath(); c.arc(x, 74, 26, 0, 7); c.fill(); c.fillStyle = '#d9a071'; c.beginPath(); c.arc(x, 76, 14, 0, 7); c.fill(); c.fillStyle = m; c.beginPath(); c.moveTo(x - 17, 94); c.lineTo(x + 17, 94); c.lineTo(x + 27, 226); c.lineTo(x - 27, 226); c.fill(); });
    }), { roughness: .6 }, .7); put(new THREE.PlaneGeometry(8.6, 4), icon, 0, 12, 12.24);
    oct(4.5, 15.6, 7.6, cream, 0, 8); oct(4.8, 20.2, .4, blue, 0, 8); cone(5.2, 23.1, 4.6, blue, 0, 8); oct(4.8, 22.8, .4, white, 0, 8); dome(1.75, 0, 27.3, 8);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = 4.5 * Math.cos(Math.PI / 8) + .05; window(Math.sin(a) * r, 18.4, 8 + Math.cos(a) * r, a, 1.6, 2.6); }
    // крыльцо: кованая синяя дверь, ступени, перила
    wall([[-4.4, 0], [4.4, 0], [4.4, 6], [-4.4, 6]], 3.4, cream, 4, 0, .8, 13); wall([[-4.8, 0], [4.8, 0], [0, 2.4]], 4.2, blue, 4, 0, 6.8, 12.8); wall([[-4.2, 0], [4.2, 0], [0, 2]], .2, white, 4, 0, 6.9, 17); box(9.2, .4, 4, white, 0, 6.8, 14.9); put(new THREE.PlaneGeometry(1.2, 1.2), icon, 0, 7.7, 17.24);
    const door = skin(canvasTex(128, 192, (c, w, h) => { c.fillStyle = '#1d3a9c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6f95ec'; c.lineWidth = 4; for (const x of [6, 66]) { c.strokeRect(x, 6, 56, h - 12); for (let y = 34; y < h - 12; y += 40) { c.beginPath(); c.arc(x + 28, y, 15, 0, 5); c.stroke(); } } }), { roughness: .4 }, .6); put(new THREE.PlaneGeometry(3.2, 4.8), door, 0, 3.4, 16.46);
    for (let i = 0; i < 4; i++) box(7 + i * .5, .2, .8, stone, 0, .7 - i * .18, 17 + i * .7); for (const s of [-1, 1]) { box(.1, .1, 3.6, iron, s * 3.9, 1.7, 18.2); for (let i = 0; i < 7; i++) box(.07, 1.5, .07, iron, s * 3.9, .9, 16.6 + i * .55); }
    // сад: ели и кусты вокруг
    const fir = season(0x2f6b45, 0xb9cfd0, { flatShading: true }), bush = season(0x6b9a45, 0xdfe8ea, { flatShading: true }), bark = paint({ color: 0x6b4b34, roughness: 1 }, .06);
    for (const [x, z, h] of [[9.4, 3.4, 6.5], [-9.4, 3.4, 7.2], [10, 9, 5], [-10, 9.6, 5.4], [-15.5, -1, 9], [15.5, -2, 8.4]]) k.fir(fir, bark, x, z, h);
    for (const [x, z, r] of [[8, 13, 1], [-8, 13, 1.1], [7.4, 6.2, 1.1], [-7.6, 6.4, 1], [12.4, 1, 1.3], [-12.4, 1, 1.2]]) { const b = put(new THREE.IcosahedronGeometry(r, 0), bush, x, r * .7, z, x); b.scale.y = .85; }
    g.userData = { h: 40, name: 'СОБОР', ru: 'Свято-Константино-Еленинский собор' };
    return g;
  }

  // ---------- Евразийский национальный университет имени Гумилёва ----------
  // Каменный портал: два глухих пилона с синими надписями, между ними лоджия и тёмное стекло
  // за двумя колоннами. Перед зданием канал и белый мост с коваными перилами.
  function enu() {
    const g = new THREE.Group(), k = kit(g), { put, box } = k, R = new THREE.Group(); R.position.set(0, 0, -7); R.rotation.y = -.42;      // стоит слева от дороги, фасад вполоборота к курьеру
    g.add(R);
    const slabs = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#bda592'; c.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) { c.fillStyle = ['#dcc6b4', '#d3bba8', '#e3cfbd', '#d8c0ae'][(r * 5 + q * 3 + r * q) % 4]; c.fillRect(q * 32 + 1, r * 32 + 1, 30, 30); } });
    const side = canvasTex(256, 256, (c, w, h) => {                // один этаж боковой стены: камень и лента окон
      c.fillStyle = '#ecca8c'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(140,105,60,.3)'; c.lineWidth = 2; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, h); c.moveTo(0, i * 32); c.lineTo(w, i * 32); c.stroke(); }
      c.fillStyle = '#b58c52'; c.fillRect(0, 74, w, 112); for (let i = 0; i < 4; i++) { const l = c.createLinearGradient(0, 80, 0, 180); l.addColorStop(0, i === 2 ? '#ffe3a0' : '#7fa3b8'); l.addColorStop(1, i === 2 ? '#d9a951' : '#3c586b'); c.fillStyle = l; c.fillRect(i * 64 + 6, 80, 52, 100); c.fillStyle = '#eef0ee'; c.fillRect(i * 64 + 31, 80, 3, 100); }
    });
    const stone = skin(slabs, { roughness: .8 }, .34), flank = skin(side, { roughness: .7 }, .5), cream = paint({ color: 0xf0d6a4, roughness: .7 }, .34), gold = paint({ color: 0xe8b552, roughness: .5, metalness: .15 }, .4), back = paint({ color: 0xc99a4c, roughness: .8 }, .3);
    const glass = skin(glassTex(['#1f3a4d', '#24455a', '#1a3345'], ['#152a3a', '#1c3a4c'], '#5d7d8d', .22), { roughness: .12, metalness: .4 }, .8), pane = skin(glassTex(['#5b8fc4', '#4a7fb5'], ['#2f5c8d', '#356596'], '#f3f4f2', .3), { roughness: .2 }, .9);
    const white = paint({ color: 0xf4f3ee, roughness: .6 }, .34), pav = paint({ color: 0xb98d7b, roughness: .9 }, .12), roof = paint({ color: 0x8c8f92, roughness: .9 }, .12), iron = paint({ color: 0x20262c, roughness: .5 }, .1), steel = paint({ color: 0xe8ecee, roughness: .4 }, .4);
    const F = 9;                                                  // плоскость фасада
    // пилоны, задняя часть, крыша
    k.clad(12, 20, 18, stone, 7, 7, 17, 10, 0, 0, R); k.clad(12, 20, 18, stone, 7, 7, -17, 10, 0, 0, R); k.clad(22, 19.4, 15, stone, 7, 7, 0, 9.7, -1.5, 0, R); box(46.5, .5, 18.5, cream, 0, 20.2, 0, 0, R);
    k.clad(40, 19, 26, flank, 9, 4.75, 0, 9.5, -22, 0, R); box(40.6, .5, 26.4, cream, 0, 19.2, -22, 0, R); k.clad(4, 20.4, 4, stone, 7, 7, 20, 10.2, -35, 0, R); k.clad(4, 20.4, 4, stone, 7, 7, -20, 10.2, -35, 0, R);
    { const w = new THREE.PlaneGeometry(14, 16.6), u = w.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 2, u.getY(i) * 4); for (const s of [-1, 1]) put(w, flank, s * 23.03, 9, -.6, s * Math.PI / 2, R); }
    // стекло в глубине портала, колонны, двери
    box(22, 11.6, .4, glass, 0, 5.8, 6.3, 0, R); box(22, .3, 3, pav, 0, .3, 7.8, 0, R); for (const x of [-2.6, 2.6]) box(1.15, 11.4, 1.15, white, x, 5.7, 8.7, 0, R); box(5, 3.4, .3, pane, 0, 2.1, 6.7, 0, R); box(5.6, .3, 1.8, steel, 0, 4, 7.3, 0, R);
    // лоджия над входом: скошенный низ, окна в глубине, тонкие стойки, козырёк
    { const q = k.wall([[0, 0], [2.6, 1.7], [2.6, 2.7], [0, 2.7]], 23.4, cream, 6, 11.7, 11.2, 8.4, 0, R); q.rotation.y = -Math.PI / 2; }
    { const q = k.wall([[0, 0], [2.6, 0], [3, 1.7], [0, 2.5]], 23.8, gold, 6, 11.9, 18.1, 8.4, 0, R); q.rotation.y = -Math.PI / 2; }
    box(22, 5, .3, back, 0, 15.8, 8.2, 0, R); for (let i = 0; i < 10; i++) { box(1.3, 1.9, .16, white, -9.9 + i * 2.2, 16.2, 8.42, 0, R); box(1.05, 1.65, .2, pane, -9.9 + i * 2.2, 16.2, 8.44, 0, R); } for (let i = 0; i <= 10; i++) box(.14, 4.4, .14, white, -11 + i * 2.2, 16, 10.8, 0, R); box(22.6, .12, .12, white, 0, 14.7, 10.8, 0, R);
    // надписи на пилонах
    const sign = (lines, x) => {
      const t = canvasTex(768, 640, (c, w, h) => {
        c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        lines.forEach(([s, big], i) => { let p = big ? 92 : 76; do c.font = `900 ${p}px sans-serif`; while (c.measureText(s).width > w * .95 && (p -= 2) > 20); c.lineWidth = 5; c.strokeStyle = c.fillStyle = '#2337cf'; c.strokeText(s, w / 2, 60 + i * 96); c.fillText(s, w / 2, 60 + i * 96); });
        c.fillStyle = '#2337cf'; c.beginPath(); c.arc(w / 2, 574, 48, 0, 7); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.beginPath(); c.arc(w / 2, 574, 36, 0, 7); c.moveTo(w / 2 - 36, 574); c.lineTo(w / 2 + 36, 574); c.stroke();
      });
      put(new THREE.PlaneGeometry(10, 8.6), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, polygonOffset: true, polygonOffsetFactor: -2 }), x, 14.4, F + .06, 0, R);
    };
    sign([['Л.Н. Гумилев'], ['атындағы'], ['ЕУРАЗИЯ', 1], ['ҰЛТТЫҚ', 1], ['УНИВЕРСИТЕТІ', 1]], -17.8); sign([['ЕВРАЗИЙСКИЙ', 1], ['НАЦИОНАЛЬНЫЙ', 1], ['УНИВЕРСИТЕТ', 1], ['имени'], ['Л.Н. Гумилева']], 17);
    // надстройка и флаг на крыше
    box(9, 1.8, 5, roof, -3, 21.3, -3, 0, R); box(8.6, .9, .1, glass, -3, 21.5, -.45, 0, R); k.cyl(.09, .13, 8.5, 6, steel, 5, 24.5, 3, R); { const f = put(new THREE.PlaneGeometry(4, 2.2, 6, 1), paint({ color: 0x17a9c6, roughness: .7, side: THREE.DoubleSide }, .5), 7.1, 27.4, 3, 0, R), p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 1.7) * .28); f.geometry.computeVertexNormals(); const s = put(new THREE.CircleGeometry(.45, 14), paint({ color: 0xffd84a, side: THREE.DoubleSide }, .8), 7.1, 27.4, 3.34, 0, R); s.renderOrder = 1; }
    // площадь, ступени
    for (let i = 0; i < 3; i++) box(25 - i, .14, 1.1, white, 0, .5 - i * .14, F + .8 + i * 1.1, 0, R);
    // канал вдоль дороги: набережная, вода (зимой лёд), ограда
    const water = paint({ color: 0x4f9fbb, roughness: .08, metalness: .35 }, .3); seasonal.push({ m: water, summer: 0x4f9fbb, snow: 0xcfe2ee });
    const lawn = season(0x6ba84a, 0xf2f7fb), kerb = paint({ color: 0xcfc6b8, roughness: .9 }, .16); const Z0 = 17.5, Z1 = 27.5, L = 84;
    box(L, .22, Z1 - Z0, water, 0, .11, (Z0 + Z1) / 2); for (const z of [Z0, Z1]) box(L, .6, 1, kerb, 0, .3, z); for (const x of [-L / 2, L / 2]) box(1, .6, Z1 - Z0 + 1, kerb, x, .3, (Z0 + Z1) / 2);
    const BX = 3, gap = (x) => Math.abs(x - BX) < 3.6;
    for (const z of [Z0, Z1]) for (const [a, b] of [[-L / 2, BX - 3.4], [BX + 3.4, L / 2]]) { for (const y of [.8, 1.7]) box(b - a, .09, .09, iron, (a + b) / 2, y, z); for (let x = a; x <= b + .01; x += (b - a) / Math.round((b - a) / 1.6)) box(.09, 1.2, .09, iron, x, 1.2, z); }
    for (const [x, w] of [[-24, 34], [27, 28]]) box(w, .2, 2.4, lawn, x, .1, 29.6);
    // мост: белая арка, настил, кованые перила и фонари с цветами
    const rise = (t) => .55 + Math.sin(t * Math.PI) * 2.5, A = 14.6, B = 30.4, N = 14, top = [], low = [];
    for (let i = 0; i <= N; i++) { const t = i / N; top.push([A + (B - A) * t, rise(t)]); low.push([A + (B - A) * t, Math.max(0, rise(t) - .55 - .9 * Math.pow(Math.abs(t - .5) * 2, 2))]); }
    { const q = k.wall([...low, ...top.slice().reverse()], 5.4, white, 6, BX + 2.7, 0, 0); q.rotation.y = -Math.PI / 2; }
    const petals = [0xe2455c, 0xffffff, 0xf08cb0].map((c) => paint({ color: c, roughness: .9, flatShading: true }, .12)), leaf = season(0x4c8a3a, 0xc9d8d2, { flatShading: true }), lampM = paint({ color: 0xfff2cf, roughness: .3 }, 1.4);
    const lamp = (x, y, z) => { k.cyl(.09, .15, 4.6, 6, iron, x, y + 2.3, z); put(new THREE.CylinderGeometry(.42, .2, .55, 6), lampM, x, y + 4.85, z); put(new THREE.ConeGeometry(.6, .35, 6), iron, x, y + 5.3, z); put(new THREE.IcosahedronGeometry(.55, 0), leaf, x, y + 3.5, z); for (let i = 0; i < 3; i++) put(new THREE.IcosahedronGeometry(.2, 0), petals[i], x + Math.sin(i * 2.1) * .42, y + 3.6, z + Math.cos(i * 2.1) * .42); };
    for (const s of [-1, 1]) for (let i = 0; i < N; i++) {
      const [z0, y0] = top[i], [z1, y1] = top[i + 1], len = Math.hypot(z1 - z0, y1 - y0), x = BX + s * 2.55;
      for (const h of [.25, 1.2]) { const r = box(.1, .1, len, iron, x, (y0 + y1) / 2 + h, (z0 + z1) / 2); r.rotation.x = -Math.atan2(y1 - y0, z1 - z0); } for (let j = 0; j < 2; j++) box(.06, 1, .06, iron, x, y0 + (y1 - y0) * j / 2 + .7, z0 + (z1 - z0) * j / 2); if (i % 3 === 1) lamp(x, y0, z0);
    }
    box(5, .1, 1.6, pav, BX, .5, A - .5); for (const x of [-34, -20, 19, 34]) lamp(x, 0, 29.4);
    // деревья за каналом
    const fir = season(0x2f6b45, 0xb9cfd0, { flatShading: true }), bark = paint({ color: 0x6b4b34, roughness: 1 }, .06); for (const [x, z, h] of [[33, 6, 7], [37, 1, 8], [35, -7, 9], [-33, 9, 7.5], [-37, 4, 8.5], [39, 11, 5.5]]) k.fir(fir, bark, x, z, h);
    g.userData = { h: 30, name: 'ЕНУ', ru: 'Евразийский университет имени Гумилёва' };
    return g;
  }

  // ---------- ЖК «Атлант» ----------
  // Белая башня в 21 этаж с коричневой вставкой на углу и стеклянными эркерами, длинный корпус
  // в 8 этажей с магазинами внизу и вторая башня во дворе. С балкона падает чемодан — см. userData.drop.
  function atlant() {
    const g = new THREE.Group(), k = kit(g), { put, box, clad } = k, F = 3.3, B = 3.2;
    // 4×4 окна: стена, глубокий проём, рама, корзина кондиционера; часть окон светится
    const panes = (wall, shade, seed) => canvasTex(512, 512, (c) => {
      c.fillStyle = wall; c.fillRect(0, 0, 512, 512);
      for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
        const x = q * 128, y = r * 128, v = (r * 7 + q * 5 + r * q * 3 + seed) % 16, lit = v === 3 || v === 11;
        c.fillStyle = shade; c.fillRect(x + 27, y + 14, 72, 96);
        const l = c.createLinearGradient(x, y + 20, x + 60, y + 110); l.addColorStop(0, lit ? '#ffe0a0' : ['#5f7f92', '#4c6a7c', '#6f8fa0'][v % 3]); l.addColorStop(1, lit ? '#d8a552' : '#22323d');
        c.fillStyle = l; c.fillRect(x + 34, y + 20, 62, 88); c.fillStyle = '#2a2f34'; c.fillRect(x + 62, y + 20, 4, 88); c.fillRect(x + 34, y + 44, 62, 3);
        c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(x, y + 124, 128, 4);
        if (v % 5 === 1) { c.fillStyle = '#cfccc4'; c.fillRect(x + 100, y + 80, 24, 26); c.fillStyle = '#a5a29b'; for (let i = 0; i < 4; i++) c.fillRect(x + 102, y + 84 + i * 6, 20, 2); }
      }
    });
    const white = skin(panes('#efede8', '#cfcbc3', 0), { roughness: .8 }, .15), brown = skin(panes('#6d5b50', '#4c3f38', 5), { roughness: .8 }, .2);
    const plain = paint({ color: 0xf1efea, roughness: .8 }, .12), umber = paint({ color: 0x5b4c44, roughness: .8 }, .1), beige = paint({ color: 0xd9c3ac, roughness: .7 }, .13);
    const dark = skin(glassTex(['#5d8496', '#6f97a8', '#4d7385'], ['#33505f', '#3f6070'], '#8b9ba3', .16), { roughness: .2, metalness: .15 }, .2), iron = paint({ color: 0x2a2f34, roughness: .5 }, .12), shop = skin(glassTex(['#51707f', '#ffdf9e', '#46626f'], ['#2c414c', '#c79a55', '#30454f'], '#23292e', .2), { roughness: .2 }, .8);
    const T = 4 * B, H = 4 * F;
    const tower = (x, z, w, d, n, flip, grid) => {
      const h = n * F, s = flip ? -1 : 1, X = w / 2, Z = d / 2;
      clad(w, h, d, white, T, H, x, h / 2 + 4, z); box(w + .1, 4, d + .1, dark, x, 2, z); box(w + .5, .35, d + .5, plain, x, 4.1, z);
      box(w + .3, 1.5, d + .3, plain, x, h + 4.6, z);
      // коричневый угол наверху — на двух стенах сразу
      const bh = 6 * F, bw = 2 * B; clad(bw + .3, bh, d * .5 + .3, brown, T, H, x + s * (X - bw / 2), h + 4 - bh / 2, z + Z * .5);
      clad(3 * B, 3 * F, .3, brown, T, H, x - s * (X - 1.7 * B), 4 + 2.5 * F, z + Z + .02);
      // стеклянные эркеры
      for (const [u, f, m] of [[-.24, 8, 3], [.1, 12, 3], [-.05, 4, 2.5]]) box(B * 1.05, m * F, .9, dark, x + s * u * w, 4 + f * F, z + Z + .3);
      for (const [u, f, m] of [[-.2, 9, 3], [.22, 5, 3]]) for (const q of [-1, 1]) box(.9, m * F, B * 1.05, dark, x + q * (X + .3), 4 + f * F, z + u * d);
      if (grid) { const gh = 9 * F; box(w * .62, gh, .5, dark, x + s * w * .16, h + 4 - gh / 2, z + Z + .1); for (let i = 0; i <= 4; i++) box(.45, gh, .8, beige, x + s * w * .16 + (i / 4 - .5) * w * .62, h + 4 - gh / 2, z + Z + .15); for (let i = 0; i <= 3; i++) box(w * .62 + .45, .45, .8, beige, x + s * w * .16, h + 4 - gh * i / 3, z + Z + .15); }
      // пентхаус, крыша, ограждение
      box(w - 3.4, 3.4, d - 3.4, dark, x, h + 7, z); box(w - 2.6, .5, d - 2.6, umber, x, h + 8.9, z); box(w * .4, 2, d * .35, umber, x - s * 2, h + 10, z - 1);
      k.cyl(.35, .35, 2.2, 8, plain, x + s * 3, h + 10.4, z - 2);
    };
    tower(20, -1, 18, 18, 20, false, false);
    tower(-24, -21, 17, 15, 17, true, true);
    // длинный корпус вдоль улицы
    const L = 43, cx = -10.5, D = 15, z0 = -1.5, h = 7 * F;
    clad(L, h, D, white, T, H, cx, h / 2 + 4, z0); box(L + .1, 4, D + .1, shop, cx, 2, z0); box(L + .5, .4, D + .7, plain, cx, 4.15, z0); box(L + .3, 1.1, D + .3, plain, cx, h + 4.5, z0);
    clad(2 * B + .3, 5 * F, D + .3, brown, T, H, cx - L / 2 + B, h + 4 - 2.5 * F, z0); clad(4 * B, 2 * F, .3, brown, T, H, cx + 5, h + 4 - F, z0 + D / 2 + .02);
    for (let i = 0; i <= 12; i++) box(.7, 4, .5, i % 4 ? plain : umber, cx - L / 2 + .4 + i * (L - .8) / 12, 2, z0 + D / 2 + .15);
    box(L - 5, 3, D - 4.5, dark, cx, h + 6.4, z0); box(L - 4, .4, D - 3.6, umber, cx, h + 8.1, z0);
    // вывески магазинов
    [['ДҮКЕН', '#c9342c'], ['КОФЕ', '#6b4a2f'], ['ДӘРІХАНА', '#1d9a55'], ['ГҮЛДЕР', '#1c9aa6']].forEach(([s, bg], i) => put(new THREE.PlaneGeometry(6, 1.15), skin(label([s], bg, '#ffffff', 512, 100), { roughness: .6 }, 1), cx - 15 + i * 10.2, 3.5, z0 + D / 2 + .5));
    // название на крыше корпуса — к дороге и навстречу курьеру
    const name = new THREE.MeshBasicMaterial({ map: label(['ATLANT'], null, '#ffffff', 1024, 220), transparent: true, side: THREE.DoubleSide });
    put(new THREE.PlaneGeometry(17, 3.7), name, cx + 3, h + 10.6, z0 + D / 2 - 1.2); box(17, .2, .25, iron, cx + 3, h + 8.7, z0 + D / 2 - 1.3);
    put(new THREE.PlaneGeometry(11, 2.4), name, 29.25, 4 + 19 * F + 2.6, -1, Math.PI / 2);
    // тот самый балкон: распахнутая дверь, свет и перила
    const by = 4 + 10 * F, bx = 23.5, bz = 8; box(4.4, .3, 2.2, plain, bx, by, bz + 1.1); box(2.1, 2.7, .2, paint({ color: 0xffd98c, roughness: .5, emissive: 0xffc05a, emissiveIntensity: .5 }, 1.2), bx, by + 1.5, bz + .1); box(.1, 2.6, 1.1, dark, bx - 1.1, by + 1.5, bz + .6);
    box(4.4, .1, .1, iron, bx, by + 1.25, bz + 2.15); for (let i = 0; i <= 8; i++) box(.06, 1.1, .06, iron, bx - 2.2 + i * .55, by + .7, bz + 2.15); for (const q of [-1, 1]) box(.1, .1, 2.1, iron, bx + q * 2.2, by + 1.25, bz + 1.1);
    // двор перед домом
    const pav = paint({ color: 0xc3b8aa, roughness: .95 }, .14), lawn = season(0x6ba84a, 0xf2f7fb), fir = season(0x2f6b45, 0xb9cfd0, { flatShading: true }), bark = paint({ color: 0x6b4b34, roughness: 1 }, .06);
    box(66, .14, 7, pav, -1.5, .07, 10); for (const x of [-26, -12, 2]) { box(9, .3, 2, lawn, x, .15, 12); for (const q of [-2.6, 2.6]) k.fir(fir, bark, x + q, 12, 4.2 + (x + q) % 1.3); }
    g.userData = { h: 76, name: 'АТЛАНТ', ru: 'ЖК «Атлант»', drop: { x: bx, y: by + 1.2, z: bz + 2.4 } };
    return g;
  }

  return { atlant, nationalMuseum, shabyt, kmgArch, hotelKazakhstan, concertHall, tselinny, cathedral, enu, dressNurAlem };
}
