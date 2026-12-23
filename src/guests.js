// Гости Астаны для загадки «Бұл қай қала?» (quiz.js): узнаваемые места других городов.
// Собираются из простых форм по фотографиям. Местные оси: +z — навстречу курьеру, −x — к дороге.
// kit — инструменты landmarks.js: материалы с дымкой, текстуры-канвасы и список «зимних» материалов.
import * as THREE from 'three';

export function createGuests({ M, canvasTex, mesh, GOLD, seasonal }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // краска без подсветки фасадов; glow — сколько света остаётся ночью
  function paint(opts, glow = .1) { const m = M(opts); m.userData.led = true; m.userData.glow = glow; return m; }
  const skin = (map, opts = {}, glow = .35) => paint({ map, emissiveMap: map, ...opts }, glow);
  const season = (color, snow, opts = {}) => { const m = paint({ color, roughness: 1, ...opts }, .06); seasonal.push({ m, summer: color, snow }); return m; };
  const ground = () => season(0x6ba64d, 0xf2f7fb), leaves = () => season(0x4a8f42, 0xdfeaf0, { flatShading: true });
  function kit(g) {
    const put = (geo, m, x = 0, y = 0, z = 0, ry = 0, to = g) => { const o = mesh(geo, m, x, y, z); o.rotation.y = ry; to.add(o); return o; };
    return {
      put,
      box: (w, h, d, m, x, y, z, ry, to) => put(new THREE.BoxGeometry(w, h, d), m, x, y, z, ry, to),
      cyl: (r1, r0, h, n, m, x, y, z, ry, to) => put(new THREE.CylinderGeometry(r1, r0, h, n), m, x, y, z, ry, to),
      lathe: (pts, n, m, x, y, z, to) => put(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), n), m, x, y, z, 0, to),
      tree(m, trunk, x, z, h) {
        put(new THREE.CylinderGeometry(.18, .3, h * .4, 6), trunk, x, h * .2, z);
        const o = put(new THREE.IcosahedronGeometry(1, 1), m, x, h * .66, z, x); o.scale.set(h * .32, h * .38, h * .32);
      },
    };
  }

  // ---------- Түркістан: мавзолей Ходжи Ахмеда Ясауи ----------
  // Недостроенный кирпичный портал с круглыми башнями, узорные стены, гладкий бирюзовый купол
  // над казандыком и ребристый — над усыпальницей. Портал повёрнут к дороге, как на открытках.
  function turkistan() {
    const root = new THREE.Group(), g = new THREE.Group(), { put, box, cyl, lathe } = kit(g);
    g.rotation.y = -1.2; g.scale.setScalar(.86); root.add(g);
    const brick = canvasTex(256, 256, (x, w, h) => {
      x.fillStyle = '#c49a68'; x.fillRect(0, 0, w, h);
      for (let r = 0; r < 32; r++) for (let c = 0; c < 9; c++) { x.fillStyle = ['#cda673', '#bb8f5d', '#d3ae7e', '#b58757'][(r * 5 + c * 3) % 4]; x.fillRect(c * 32 - (r % 2) * 16 + 1, r * 8 + 1, 30, 6); }
    }, 3, 4);
    const tiles = canvasTex(512, 512, (x, w, h) => {      // геометрический узор глазурованного кирпича
      x.fillStyle = '#cdae80'; x.fillRect(0, 0, w, h);
      const s = 16;
      for (let r = 0; r < 32; r++) for (let c = 0; c < 32; c++) {
        const a = (r + c) % 8, b = (r - c + 64) % 8;
        const col = a === 0 ? '#2b8fa3' : b === 0 ? '#28507f' : (a === 4 && b === 4) || (a === 3 && b === 4) ? '#8a4a2c' : (a === 2 || b === 6) ? '#e0c79c' : null;
        if (col) { x.fillStyle = col; x.fillRect(c * s + 1, r * s + 1, s - 2, s - 2); }
      }
    }, 5, 1.7);
    const band = canvasTex(512, 64, (x, w, h) => {
      x.fillStyle = '#1f4f86'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8d3a6'; x.fillRect(0, 3, w, 4); x.fillRect(0, h - 7, w, 4);
      x.strokeStyle = '#f3ead2'; x.lineWidth = 5; x.lineCap = 'round';
      for (let i = 0; i < 17; i++) { x.beginPath(); x.moveTo(i * 30 + 4, 46); x.lineTo(i * 30 + 4, 18 + (i * 7) % 12); x.quadraticCurveTo(i * 30 + 16, 52, i * 30 + 26, 20 + (i * 5) % 16); x.stroke(); }
    }, 6, 1);
    const ribs = canvasTex(256, 64, (x, w, h) => { for (let i = 0; i < 16; i++) { const q = x.createLinearGradient(i * 16, 0, i * 16 + 16, 0); q.addColorStop(0, '#1d7f8a'); q.addColorStop(.5, '#58cfc8'); q.addColorStop(1, '#1d7f8a'); x.fillStyle = q; x.fillRect(i * 16, 0, 16, h); } }, 3, 1);
    const brickM = skin(brick, { roughness: .95 }), tileM = skin(tiles, { roughness: .7 }), bandM = skin(band, { roughness: .6 }), ribM = skin(ribs, { roughness: .35 }, .5);
    const teal = paint({ color: 0x1fa9b5, roughness: .28, metalness: .1 }, .42), dark = paint({ color: 0x5d4229, roughness: 1 }), wood = paint({ color: 0x6b2f1c, roughness: .8 }), roof = paint({ color: 0xb08a5e, roughness: 1 });
    const gold = GOLD(); gold.userData.led = true;
    const W = 27, L = 38, BH = 14.5;
    // корпус: узорные стены, синий фриз, цоколь
    box(W, BH, L, tileM, 0, BH / 2, -5); box(W + .3, 1.7, L + .3, bandM, 0, BH - 1.3, -5); box(W + .7, .5, L + .7, dark, 0, BH + .2, -5); box(W + .5, 1.6, L + .5, brickM, 0, .8, -5);
    box(W - 1, .4, L - 1, roof, 0, BH + .5, -5);
    for (const sx of [-1, 1]) for (const z of [-18, -9, 0, 8]) {     // ниши и окна в стенах
      box(.3, 4.6, 2.4, brickM, sx * (W / 2 + .05), 6.4, z); box(.35, 3.4, 1.3, dark, sx * (W / 2 + .1), 6.4, z); box(.35, 2.8, 1.7, wood, sx * (W / 2 + .1), 1.6, z - 3.6);
    }
    // портал: стена с огромной стрельчатой нишей, между двумя круглыми башнями
    const PH = 27, PW = 21, AW = 6.3, front = new THREE.Shape();
    front.moveTo(-PW / 2, 0); front.lineTo(PW / 2, 0); front.lineTo(PW / 2, PH - 2.5); front.lineTo(0, PH + 1); front.lineTo(-PW / 2, PH - 2.5); front.closePath();
    const arch = new THREE.Path(); arch.moveTo(-AW, .02); arch.lineTo(-AW, 13.5); arch.quadraticCurveTo(-AW + .3, 19.5, 0, 23); arch.quadraticCurveTo(AW - .3, 19.5, AW, 13.5); arch.lineTo(AW, .02); arch.closePath();
    front.holes.push(arch);
    const pg = new THREE.ExtrudeGeometry(front, { depth: 9, bevelEnabled: false, curveSegments: 12 });
    { const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 24, uv.getY(i) / 24); }
    put(pg, brickM, 0, 0, 13);
    box(AW * 2 + 1, 24, .5, brickM, 0, 12, 14.3); box(4.4, 8, .4, tileM, 0, 4, 14.75); box(2.5, 5, .5, wood, 0, 2.5, 14.9);
    for (const y of [10.5, 14.5]) for (const sx of [-1, 1]) box(1.3, 2.4, .4, dark, sx * 3, y, 14.7);
    for (const y of [11, 13.6, 16.2]) cyl(.13, .13, AW * 2 + .6, 6, dark, 0, y, 20).rotation.z = Math.PI / 2;     // торчащие балки лесов XIV века
    for (const sx of [-1, 1]) {
      const x = sx * (PW / 2 + 1.2);
      cyl(2.9, 3.4, 15, 18, brickM, x, 7.5, 19.5); cyl(3.05, 3.05, .5, 18, dark, x, 15.1, 19.5); cyl(2.55, 2.85, 11.5, 18, brickM, x, 21, 19.5); cyl(2.85, 2.6, .8, 18, brickM, x, 27, 19.5);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; box(.55, .8, .55, brickM, x + Math.cos(a) * 2.45, 27.7, 19.5 + Math.sin(a) * 2.45, -a); }
    }
    // главный купол на барабане и ребристый купол усыпальницы
    box(19, 4, 17, brickM, 0, BH + 2, -1);
    cyl(8.7, 8.9, 3.4, 32, tileM, 0, BH + 5.6, -1); cyl(8.95, 8.95, .8, 32, bandM, 0, BH + 7.2, -1);
    lathe([[8.9, 0], [9.15, 1.6], [8.7, 4], [7.3, 6.7], [4.9, 9], [2.2, 10.4], [0, 10.9]], 36, teal, 0, BH + 7.5, -1);
    cyl(.12, .3, 2.6, 8, gold, 0, BH + 19.6, -1); put(new THREE.SphereGeometry(.5, 10, 8), gold, 0, BH + 19.2, -1);
    cyl(5, 5.2, 5.6, 28, tileM, 0, BH + 3, -17); cyl(5.2, 5.2, .9, 28, bandM, 0, BH + 5.8, -17);
    {
      const pts = [[4.9, 0], [5.7, 1.3], [5.8, 3], [5, 5.3], [3.3, 7.2], [1.3, 8.4], [0, 8.9]], dome = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), 72), p = dome.attributes.position;
      for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .045 * Math.cos(a * 24); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
      dome.computeVertexNormals(); put(dome, ribM, 0, BH + 6.2, -17, Math.PI);
    }
    cyl(.1, .24, 2, 8, gold, 0, BH + 15.9, -17);
    lathe([[2.9, 0], [2.7, 1.5], [1.6, 2.8], [0, 3.4]], 20, roof, 9, BH + .6, -18);
    // площадка, дорожки и розы (вокруг мавзолея их высаживают)
    const r = kit(root), lawn = ground(), pave = season(0xdcc9a4, 0xe6eaee), rose = season(0xd8344a, 0xf4f8fb), bush = season(0x3f7f3c, 0xe2ecf1);
    r.cyl(27, 27.3, .3, 48, lawn, 0, .1, 0); r.cyl(23.5, 23.5, .34, 48, pave, 0, .14, 0);
    for (let i = 0; i < 40; i++) { const a = Math.PI * .2 + i / 40 * Math.PI * 1.15, x = Math.cos(a) * 25.3, z = Math.sin(a) * 25.3; r.put(new THREE.SphereGeometry(.8, 7, 5), bush, x, .5, z); r.put(new THREE.SphereGeometry(.42, 6, 4), rose, x + .3, 1.15, z + .3); }
    root.userData = { h: 40, name: 'ТҮРКІСТАН', ru: 'Мавзолей Ходжи Ахмеда Ясауи' };
    return root;
  }

  // ---------- Ақтау: маяк «Меловой» на крыше жилого дома ----------
  // Панельный дом на меловом обрыве над Каспием, посередине белая решётчатая башня лестниц, на ней маяк.
  function aktau() {
    const g = new THREE.Group(), { put, box, cyl } = kit(g);
    const COLS = 7, ROWS = 9;
    const house = (night) => canvasTex(448, 576, (x, w, h) => {
      const cw = w / COLS, rh = h / ROWS;
      x.fillStyle = night ? '#000' : '#cdbfa3'; x.fillRect(0, 0, w, h);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const X = c * cw, Y = r * rh, k = (r * 7 + c * 5 + r * c) % 9;
        if (night) { if (k % 3 === 0) { x.fillStyle = k > 4 ? '#ffd98a' : '#ffb95e'; x.fillRect(X + 9, Y + 12, cw - 18, 24); } continue; }
        x.fillStyle = '#51697c'; x.fillRect(X + 6, Y + 9, cw - 12, 30);
        x.fillStyle = 'rgba(210,232,244,.75)'; x.fillRect(X + 9, Y + 12, 15, 24); x.fillRect(X + cw / 2 + 3, Y + 12, 13, 24);
        x.fillStyle = ['#e4e4df', '#dcd8cd', '#7fb0d2', '#e9e9e4', '#d9d3c4', '#3b66b4', '#ececea', '#cfd6d8', '#e2ddd0'][k]; x.fillRect(X + 2, Y + 39, cw - 4, 21);
      }
    });
    const wall = paint({ map: house(false), emissiveMap: house(true), roughness: .85 }); wall.userData.nightWindows = true;
    const lattice = skin(canvasTex(128, 512, (x, w, h) => {
      x.fillStyle = '#f3f2ee'; x.fillRect(0, 0, w, h);
      for (let r = 0; r < 40; r++) { if (r % 8 === 7) continue; for (let c = 0; c < 7; c++) { x.fillStyle = '#3c4650'; x.beginPath(); x.ellipse(11 + c * 17.6, r * 12.8 + 7, 6.4, 4.2, 0, 0, 7); x.fill(); } }
    }), { roughness: .8 }, .22);
    const stone = paint({ color: 0xcbbda2, roughness: .9 }), white = paint({ color: 0xf6f5f1, roughness: .6 }, .3), black = paint({ color: 0x1f262d, roughness: .6 }), rust = paint({ color: 0x7d4a37, roughness: .7 }), pink = paint({ color: 0xc58a80, roughness: .7 }, .2);
    const glass = paint({ color: 0x9fd4e6, roughness: .15, metalness: .3 }, .4), lamp = M({ color: 0xfff1b8, emissive: 0xffd45e, emissiveIntensity: .9 }); lamp.userData.led = true; lamp.userData.glow = 1;
    const chalk = paint({ color: 0xead9b4, roughness: 1, flatShading: true }, .08), redRoof = season(0xb8322c, 0xf3f6f9), cream = paint({ color: 0xe9d9bb, roughness: .9 }, .15);
    const sea = paint({ color: 0x18a5b4, roughness: .12, metalness: .25 }, .12), foam = paint({ color: 0xeafcff, roughness: .7 }, .15), top = season(0xd3c08f, 0xf2f6fa);
    const CL = 6.5, H = 27, D = 10;
    // меловой обрыв: неровная кромка
    const cliff = new THREE.BoxGeometry(58, CL, 34, 30, 4, 12), p = cliff.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (z > 16.9 || Math.abs(x) > 28.9) { const n = Math.sin(x * .62 + y * .35) + Math.sin(x * .27 + 1.7) * 1.5, out = (CL / 2 - y) * .28; if (z > 16.9) p.setZ(i, z + n * .8 + out); else p.setX(i, x + Math.sign(x) * (Math.sin(z * .9 + y) * .5 + out * .4)); }
    }
    cliff.computeVertexNormals();
    put(cliff, chalk, 6, CL / 2, -10); box(56, .3, 32, top, 6, CL + .05, -10);
    for (let i = 0; i < 16; i++) { const o = put(new THREE.DodecahedronGeometry(.8 + (i * 7 % 5) * .28), chalk, -20 + i * 3.3, .4, 9.4 + (i % 3) * 1.1, i); o.scale.y = .7; }
    // Каспий
    box(60, .2, 33, season(0xdfcf9f, 0xeef3f7), 6, .2, 24.5);                       // песчаный берег
    box(56, .3, 29, sea, 6, .24, 22.5);
    for (let i = 0; i < 9; i++) box(9 + i % 4 * 4, .06, .4, foam, -14 + (i * 17) % 42, .38, 12 + i * 2.8, .05 * (i % 3 - 1));
    // дом: два крыла, козырёк на крыше, башня лестниц
    for (const sx of [-1, 1]) {
      const x = sx * 12.6; box(19, H, D, stone, x, CL + H / 2, -8);
      put(new THREE.PlaneGeometry(19, H), wall, x, CL + H / 2, -8 + D / 2 + .06);
      for (let r = 0; r <= ROWS; r++) box(19.2, .16, .9, stone, x, CL + r * H / ROWS, -8 + D / 2 + .3);
      box(19.2, .45, D + .6, stone, x, CL + H + 2.1, -8); for (let i = 0; i < 6; i++) box(.7, 2, D - 2, stone, x - 8 + i * 3.2, CL + H + 1, -8);
    }
    const TH = H + 3.6;
    box(6.6, TH, D + 1.6, white, 0, CL + TH / 2, -7.6); put(new THREE.PlaneGeometry(5.8, TH - 1), lattice, 0, CL + TH / 2, -7.6 + D / 2 + .87);
    const side = put(new THREE.PlaneGeometry(D - 2, TH - 1), lattice, -3.36, CL + TH / 2, -7.6, -Math.PI / 2); side.scale.x = .9;
    // маяк: восьмигранная башня, чёрный пояс, галерея с фонарём, раструб-крыша
    const Y = CL + TH, Z = -7.2, S = 1.35;
    cyl(2.6 * S, 2.7 * S, 1.9 * S, 8, white, 0, Y + .95 * S, Z); cyl(2.62 * S, 2.62 * S, 1.9 * S, 8, black, 0, Y + 2.85 * S, Z); cyl(2.6 * S, 2.6 * S, 1.9 * S, 8, white, 0, Y + 4.75 * S, Z);
    cyl(3.15 * S, 2.9 * S, .4 * S, 8, white, 0, Y + 5.9 * S, Z); cyl(1.95 * S, 1.95 * S, 1.2 * S, 8, pink, 0, Y + 6.6 * S, Z); cyl(2.15 * S, 1.95 * S, 1.7 * S, 8, glass, 0, Y + 8 * S, Z); cyl(1 * S, 1 * S, 1.6 * S, 10, lamp, 0, Y + 8 * S, Z);
    cyl(3.5 * S, 2.2 * S, .9 * S, 8, rust, 0, Y + 9.2 * S, Z); cyl(3.55 * S, 3.55 * S, .25 * S, 8, rust, 0, Y + 9.75 * S, Z); cyl(.07, .1, 3.4, 5, black, 0, Y + 11 * S, Z);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; cyl(.05, .05, 1.5, 4, black, Math.cos(a) * 3 * S, Y + 6.6 * S, Z + Math.sin(a) * 3 * S); }
    const rail = put(new THREE.TorusGeometry(3 * S, .06, 4, 24), black, 0, Y + 7.15 * S, Z); rail.rotation.x = Math.PI / 2;
    // домики с красными крышами у обрыва
    for (const [x, w] of [[-13, 10], [15, 12]]) {
      box(w, 4, 5, cream, x, CL + 2, 2.4);
      const sh = new THREE.Shape(); sh.moveTo(-3.2, 0); sh.lineTo(3.2, 0); sh.lineTo(0, 2.7); sh.closePath();
      put(new THREE.ExtrudeGeometry(sh, { depth: w + .8, bevelEnabled: false }), redRoof, x - (w + .8) / 2, CL + 4, 2.4, Math.PI / 2);
      for (let i = 0; i < 3; i++) box(1.3, 1.6, .1, black, x - w / 3 + i * w / 3, CL + 2.2, 4.95);
    }
    g.userData = { h: 54, name: 'АҚТАУ', ru: 'Маяк на крыше дома' };
    return g;
  }

  // ---------- Қарағанды: монумент «Шахтёрская слава» ----------
  // Два бронзовых горняка поднимают над головой пласт угля; постамент из гранитных блоков.
  // Позади — копёр шахты и терриконы, чтобы сразу было видно шахтёрский край.
  function karagandy() {
    const g = new THREE.Group(), { put, box, cyl, tree } = kit(g);
    const bronze = paint({ color: 0x7a6750, roughness: .42, metalness: .4, emissive: 0x15110c, emissiveIntensity: .4 }, .3), bronze2 = paint({ color: 0x8c7455, roughness: .4, metalness: .4 }, .32);
    const coal = paint({ color: 0x23262b, roughness: .35, metalness: .35, flatShading: true }, .3);
    const granite = skin(canvasTex(256, 128, (x, w, h) => {
      x.fillStyle = '#8f9296'; x.fillRect(0, 0, w, h);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { x.fillStyle = ['#a5a8ab', '#94979b', '#b1b3b4', '#8a8d92'][(r * 3 + c * 5) % 4]; x.fillRect(c * 64 - (r % 2) * 32 + 2, r * 32 + 2, 60, 28); }
    }, 2, 1), { roughness: .85 }, .25), step = paint({ color: 0xbfc0bf, roughness: .9 });
    cyl(14, 14.3, .3, 48, ground(), 0, .1, 0); cyl(11, 11, .36, 48, season(0xc9c4ba, 0xe6eaee), 0, .16, 0);
    box(19, .7, 11, step, 0, .6, 0); box(17, .7, 9.6, step, 0, 1.2, 0); box(14.5, 4.6, 7.4, granite, 0, 3.8, 0); box(15.2, .6, 8, step, 0, 6.3, 0);
    // фигура горняка: части-капсулы по опорным точкам
    const F = new THREE.Group(); F.position.set(0, 6.6, 0); F.scale.setScalar(1.5); g.add(F);
    const add = (geo, m, x = 0, y = 0, z = 0) => put(geo, m, x, y, z, 0, F);
    const bone = (a, b, r0, r1, m) => {
      const A = V(...a), B = V(...b), d = B.clone().sub(A), o = add(new THREE.CylinderGeometry(r1, r0, d.length(), 10), m);
      o.position.copy(A).lerp(B, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
      add(new THREE.SphereGeometry(r0, 10, 8), m, ...a); add(new THREE.SphereGeometry(r1, 10, 8), m, ...b);
    };
    function miner(x, m, legs, hands, coat) {
      const hip = 4.6, sh = 7.7;
      for (const [i, f] of legs.entries()) {
        const s = i ? 1 : -1, knee = [x + s * .55 + (f[0] - x) * .35, 2.5, f[1] + .55];
        bone([x + s * .5, hip, 0], knee, .72, .58, m); bone(knee, [f[0], .55, f[1]], .6, .46, m);
        const boot = add(new THREE.BoxGeometry(.95, .55, 1.7), m, f[0], .3, f[1] + .3); boot.rotation.y = s * .25;
      }
      const torso = add(new THREE.LatheGeometry([[0, 0], [1.02, 0], [.98, .7], [1.02, 1.5], [1.32, 2.7], [1.28, 3.25], [.5, 3.7], [.36, 4.1]].map(([r, y]) => new THREE.Vector2(r, y)), 18), m, x, hip - .35, 0); torso.scale.z = .72;
      if (coat) {                                      // распахнутая куртка
        const c = add(new THREE.CylinderGeometry(1.25, 1.75, 3, 14, 1, true, .55, Math.PI * 2 - 1.1), m, x, hip + .35, 0); c.scale.z = .8; c.material = m;
        const back = add(new THREE.CylinderGeometry(1.18, 1.66, 3, 14, 1, true, .55, Math.PI * 2 - 1.1), coal, x, hip + .35, 0); back.scale.z = .78;
      }
      add(new THREE.SphereGeometry(.62, 14, 12), m, x, sh + .95, .1).scale.set(.88, 1.08, 1);
      const helm = add(new THREE.SphereGeometry(.76, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), m, x, sh + 1.12, .05); helm.scale.y = .85;
      add(new THREE.CylinderGeometry(.92, .95, .12, 16), m, x, sh + 1.12, .12); add(new THREE.CylinderGeometry(.2, .2, .25, 8), m, x, sh + 1.42, .72).rotation.x = Math.PI / 2;
      for (const [i, h] of hands.entries()) {
        const s = i ? 1 : -1, S0 = [x + s * 1.2, sh - .35, 0], el = [(S0[0] + h[0]) / 2 + s * .5, (S0[1] + h[1]) / 2 - .05, (h[2] || 0) / 2 + .35];
        bone(S0, el, .5, .4, m); bone(el, h, .4, .3, m); add(new THREE.SphereGeometry(.4, 8, 6), m, ...h);
      }
    }
    miner(-2.05, bronze, [[-3.9, .2], [-.7, -.2]], [[-3.1, 11.3, .3], [-.9, 11.2, .4]], true);
    miner(1.75, bronze2, [[.6, .3], [3.1, -.2]], [[.5, 11.2, .5], [2.7, 11.3, .3]], false);
    // пласт угля над головами
    const seam = new THREE.DodecahedronGeometry(1, 1), sp = seam.attributes.position;
    for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i), k = 1 + .13 * Math.sin(x * 7 + y * 5) * Math.cos(z * 6 + x * 3); sp.setXYZ(i, Math.max(-.84, Math.min(.84, x)) * k, Math.max(-.62, Math.min(.62, y)) * k, z * k); }
    seam.computeVertexNormals(); add(seam, coal, -.15, 12.35, .2).scale.set(4.7, 1.75, 1.9);
    // груда угля справа
    for (const [x, y, z, r] of [[4.6, .8, 0, 1.1], [5.3, .6, .9, .8], [4.3, 1.9, -.5, .8], [5.4, 1.7, -.4, .7]]) add(new THREE.DodecahedronGeometry(r), coal, x, y, z);
    // копёр
    const iron = paint({ color: 0x4d6476, roughness: .6, metalness: .3 }, .25), red = paint({ color: 0xd23a2c, roughness: .5 }, .4);
    const HF = new THREE.Group(); HF.position.set(14, 0, -24); HF.rotation.y = -.5; g.add(HF);
    const strut = (a, b, r = .34) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), o = put(new THREE.CylinderGeometry(r, r, d.length(), 6), iron, 0, 0, 0, 0, HF); o.position.copy(A).lerp(B, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); };
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) strut([sx * 3.4, 0, sz * 3], [sx * 1.7, 27, sz * 1.6]);
      strut([sx * 2.6, 0, 15], [sx * 1.7, 25, 1.6], .42);
      for (let i = 0; i < 5; i++) { const k = i / 5, n = (i + 1) / 5, w = (t) => 3.4 - 1.7 * t; strut([sx * w(k), 27 * k, 3 - 1.4 * k], [sx * w(n), 27 * n, -3 + 1.4 * n], .16); }
      const wheel = put(new THREE.TorusGeometry(2.5, .24, 6, 26), red, sx * 1.1, 29.4, 0, Math.PI / 2, HF);
      for (let i = 0; i < 4; i++) { const o = put(new THREE.BoxGeometry(4.8, .14, .14), red, 0, 0, 0, 0, wheel); o.rotation.z = i * Math.PI / 4; }
    }
    for (let i = 0; i < 5; i++) { const y = 27 * (i + 1) / 5, w = 3.4 - 1.7 * (i + 1) / 5; for (const sz of [-1, 1]) strut([-w, y, sz * (3 - 1.4 * (i + 1) / 5)], [w, y, sz * (3 - 1.4 * (i + 1) / 5)], .18); }
    put(new THREE.BoxGeometry(5, .5, 4.6), iron, 0, 27, 0, 0, HF); put(new THREE.BoxGeometry(9, 6, 7), step, 0, 3, -3, 0, HF);
    // терриконы и деревья
    const heap = season(0x6a5f5a, 0xcfd6dd, { flatShading: true });
    for (const [x, z, r, h] of [[2, -40, 19, 17], [40, -44, 24, 21]]) { const c = new THREE.ConeGeometry(r, h, 18, 5), q = c.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) < h * .45) { const n = 1 + .1 * Math.sin(q.getX(i) * .9 + q.getY(i)); q.setX(i, q.getX(i) * n); q.setZ(i, q.getZ(i) * n); } c.computeVertexNormals(); put(c, heap, x, h / 2 - .4, z); }
    const leaf = leaves(), trunk = paint({ color: 0x6d5a48, roughness: 1 });
    for (let i = 0; i < 9; i++) tree(leaf, trunk, -8 + i * 4.6, -14 - (i % 3) * 3, 6 + i % 4);
    g.userData = { h: 30, name: 'ҚАРАҒАНДЫ', ru: 'Монумент «Шахтёрская слава»' };
    return g;
  }
  // общий приём для мечетей: стена с рядами стрельчатых окон (дневная и ночная картинка)
  function arcade(cols, rows, wallC, glassC, frameC, night) {
    return canvasTex(cols * 64, rows * 96, (x, w, h) => {
      x.fillStyle = night ? '#000' : wallC; x.fillRect(0, 0, w, h);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const X = c * 64 + 32, Y = r * 96, win = (k) => { x.beginPath(); x.moveTo(X - 14 - k, Y + 82 + k); x.lineTo(X - 14 - k, Y + 42); x.quadraticCurveTo(X - 13 - k, Y + 24 - k, X, Y + 14 - k); x.quadraticCurveTo(X + 13 + k, Y + 24 - k, X + 14 + k, Y + 42); x.lineTo(X + 14 + k, Y + 82 + k); x.closePath(); x.fill(); };
        if (!night) { x.fillStyle = frameC; win(5); }
        x.fillStyle = night ? ((r * 3 + c * 5) % 4 ? '#ffcf7a' : '#5a3d18') : glassC; win(0);
        if (!night) { x.fillStyle = frameC; x.fillRect(X - 1.5, Y + 20, 3, 62); x.fillRect(X - 14, Y + 50, 28, 3); x.fillRect(c * 64, Y, 64, 5); }
      }
    });
  }
  const lit = (day, night, opts) => { const m = paint({ map: day, emissiveMap: night, ...opts }); m.userData.nightWindows = true; return m; };
  const crescent = (put, m, x, y, z, s) => { const o = put(new THREE.TorusGeometry(.5 * s, .11 * s, 6, 16, Math.PI * 1.5), m, x, y + s, z); o.rotation.z = -Math.PI / 4; put(new THREE.CylinderGeometry(.06 * s, .1 * s, s, 6), m, x, y, z); };

  // ---------- Ақтөбе: мечеть «Нұр Ғасыр» ----------
  // Белое квадратное здание, золотой купол, по углам четыре белых гранёных минарета с золотыми
  // главками. Перед мечетью — золотой каркас юрты, как в сквере рядом.
  function aktobe() {
    const root = new THREE.Group(), g = new THREE.Group(), { put, box, cyl, lathe } = kit(g);
    g.rotation.y = -.42; root.add(g);
    const day = arcade(7, 2, '#f4f2ec', '#5f8197', '#d9b765', false), nightT = arcade(7, 2, '', '', '', true);
    const wall = lit(day, nightT, { roughness: .6 }), white = paint({ color: 0xf7f5ef, roughness: .55 }, .26), trim = paint({ color: 0xe3ddcf, roughness: .7 }, .2);
    const gold = paint({ color: 0xf0b32f, roughness: .24, metalness: .6, emissive: 0x6e4700, emissiveIntensity: .45 }, .55), glass = paint({ color: 0x4e7690, roughness: .2, metalness: .3 }, .3), dark = paint({ color: 0x55606a, roughness: .7 });
    const W = 27, H = 11.5;
    box(W + 6, .8, W + 6, trim, 0, .5, 0); box(W + 4.6, .7, W + 4.6, white, 0, 1.2, 0);
    box(W, H, W, wall, 0, 1.5 + H / 2, 0); box(W + 1, .9, W + 1, trim, 0, 1.6 + H, 0); box(W + .5, .35, W + .5, gold, 0, 2.2 + H, 0);
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const k = -W / 2 + 1.2 + i * (W - 2.4) / 11; box(.9, 1.1, .4, white, k, 2.8 + H, s * W / 2); box(.4, 1.1, .9, white, s * W / 2, 2.8 + H, k); }
    // порталы со стрельчатыми нишами на двух видимых сторонах
    for (const [ry, dx, dz] of [[0, 0, 1], [-Math.PI / 2, -1, 0]]) {
      const P = new THREE.Group(); P.position.set(dx * W / 2, 1.5, dz * W / 2); P.rotation.y = ry; g.add(P);
      const s = new THREE.Shape(); s.moveTo(-5, 0); s.lineTo(5, 0); s.lineTo(5, 15); s.lineTo(-5, 15); s.closePath();
      const a = new THREE.Path(); a.moveTo(-3.2, .02); a.lineTo(-3.2, 7.6); a.quadraticCurveTo(-3, 11, 0, 13); a.quadraticCurveTo(3, 11, 3.2, 7.6); a.lineTo(3.2, .02); a.closePath(); s.holes.push(a);
      put(new THREE.ExtrudeGeometry(s, { depth: 1.8, bevelEnabled: false, curveSegments: 10 }), white, 0, 0, 0, 0, P);
      put(new THREE.PlaneGeometry(6.6, 13), glass, 0, 6.5, .35, 0, P); for (const X of [-1.6, 0, 1.6]) put(new THREE.BoxGeometry(.16, 12, .16), gold, X, 6, .45, 0, P); for (const Y of [3, 6, 9]) put(new THREE.BoxGeometry(6.4, .16, .16), gold, 0, Y, .45, 0, P);
      put(new THREE.BoxGeometry(10.5, .5, 2.3), gold, 0, 15.2, .9, 0, P); put(new THREE.BoxGeometry(2.6, 4.2, .3), dark, 0, 2.1, .5, 0, P);
      for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(9 + i * 1.2, .38, 1.1), trim, 0, -.1 - i * .37, 2.2 + i, 0, P);
    }
    // барабан с окнами и золотой купол
    const Y = 2.4 + H;
    cyl(10.4, 10.8, 1.6, 8, white, 0, Y + .8, 0); cyl(8.8, 9, 3.6, 32, lit(arcade(20, 1, '#f4f2ec', '#5f8197', '#d9b765', false), arcade(20, 1, '', '', '', true), { roughness: .6 }), 0, Y + 3.3, 0); cyl(9.3, 9.1, .55, 32, gold, 0, Y + 5.3, 0);
    {
      const dome = new THREE.LatheGeometry([[8.7, 0], [9.2, 1.5], [9, 3.4], [7.9, 5.7], [5.8, 7.8], [3, 9.4], [.9, 10.3], [0, 10.8]].map(([r, h]) => new THREE.Vector2(r, h)), 64), p = dome.attributes.position;
      for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .014 * Math.cos(a * 32); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
      dome.computeVertexNormals(); put(dome, gold, 0, Y + 5.5, 0, Math.PI);
    }
    crescent(put, gold, 0, Y + 16.7, 0, 1.7);
    // минареты
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (W / 2 + .6), z = sz * (W / 2 + .6);
      box(5, 15, 5, white, x, 7.8, z); box(5.5, .6, 5.5, trim, x, 15.5, z); box(1.2, 6, 5.15, glass, x, 9, z); box(5.15, 6, 1.2, glass, x, 9, z);
      cyl(2.1, 2.7, 4, 8, white, x, 17.6, z); cyl(1.6, 2, 14, 8, white, x, 26.4, z);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; box(.45, 9, .45, glass, x + Math.sin(a) * 1.62, 26.6, z + Math.cos(a) * 1.62, a); }
      lathe([[1.6, 33], [2.5, 34.4], [2.6, 34.7]], 8, white, x, 0, z); cyl(2.65, 2.65, .9, 8, gold, x, 35.1, z);
      cyl(1.35, 1.45, 3.4, 8, white, x, 37.2, z); cyl(1.9, 1.7, .5, 8, gold, x, 39, z);
      lathe([[1.45, 0], [1.95, .9], [1.85, 1.9], [1.1, 3.1], [.45, 4.1], [.15, 5.4], [0, 6]], 16, gold, x, 39.2, z); crescent(put, gold, x, 45.2, z, .8);
    }
    // площадь, фонтан и золотой каркас юрты «Шаңырақ»
    const r = kit(root), pave = season(0xd9d2c4, 0xe8edf1), leaf = leaves(), trunk = paint({ color: 0x6d5a48, roughness: 1 });
    r.cyl(26, 26.3, .34, 48, pave, 0, .14, 0);
    const yx = -13, yz = 25, R = 4.6;
    r.cyl(R + .8, R + 1, .5, 32, trim, yx, .5, yz);
    const bar = (a, b, w) => { const o = r.put(new THREE.CylinderGeometry(w, w, a.distanceTo(b), 5), gold); o.position.copy(a).lerp(b, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); };
    for (let i = 0; i < 18; i++) {
      const at = (k, rad, y) => V(yx + Math.cos(k / 18 * Math.PI * 2) * rad, y, yz + Math.sin(k / 18 * Math.PI * 2) * rad);
      bar(at(i, R, .7), at(i + 2, R, 3.6), .09); bar(at(i, R, .7), at(i - 2, R, 3.6), .09);
      const mid = at(i, R * .74, 5.3); bar(at(i, R, 3.6), mid, .1); bar(mid, at(i, 1.1, 6.5), .1);
    }
    for (const [rad, y, t] of [[R, 3.6, .15], [1.1, 6.5, .2]]) r.put(new THREE.TorusGeometry(rad, t, 6, 30), gold, yx, y, yz).rotation.x = Math.PI / 2;
    for (const a of [.5, -.5]) { const o = r.put(new THREE.BoxGeometry(2.2, .14, .14), gold, yx, 6.6, yz); o.rotation.y = a; }
    for (let i = 0; i < 8; i++) r.tree(leaf, trunk, 6 + i * 4.5, 27 - i * 2.6 - (i % 2) * 2, 5 + i % 3);
    root.userData = { h: 47, name: 'АҚТӨБЕ', ru: 'Мечеть «Нұр Ғасыр»' };
    return root;
  }

  // ---------- Павлодар: часовая башня главпочтамта, «павлодарский Биг-Бен» ----------
  // Советский модернизм 1982 года: кирпично-бурая башня, три стальных ребра со стеклом, белый
  // «крест» с чёрными квадратными циферблатами и серебряными стрелками, длинные крылья почтамта.
  function pavlodar() {
    const root = new THREE.Group(), g = new THREE.Group(), { put, box, cyl } = kit(g);
    g.rotation.y = -.5; root.add(g);
    const tile = skin(canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#7d4f45'; x.fillRect(0, 0, w, h); for (let r = 0; r < 32; r++) for (let c = 0; c < 16; c++) { x.fillStyle = ['#84554a', '#774a40', '#8b5b4f', '#7f5046'][(r * 5 + c * 3) % 4]; x.fillRect(c * 16 + 1, r * 8 + 1, 14, 6); } }, 3, 3), { roughness: .85 }, .38);
    const pane = (cols, rows) => {
      const pic = (night) => canvasTex(cols * 32, rows * 48, (x, w, h) => {
        x.fillStyle = night ? '#000' : '#6f8d8c'; x.fillRect(0, 0, w, h);
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          if (night) { x.fillStyle = (r * 3 + c * 5 + r * c) % 5 ? '#ffd899' : '#4a3a20'; x.fillRect(c * 32 + 3, r * 48 + 3, 26, 42); continue; }
          const q = x.createLinearGradient(0, r * 48, 0, r * 48 + 48); q.addColorStop(0, '#d3e4dc'); q.addColorStop(1, '#a9c4bd'); x.fillStyle = q; x.fillRect(c * 32 + 2, r * 48 + 2, 28, 44);
        }
      });
      return lit(pic(false), pic(true), { roughness: .25, metalness: .1 });
    };
    const bandG = pane(6, 1), stripG = pane(2, 14), wingG = pane(22, 1);
    const steel = paint({ color: 0xc9d0d6, roughness: .3, metalness: .5 }, .3), white = paint({ color: 0xf1efe9, roughness: .7 }, .34), dark = paint({ color: 0x3c2a27, roughness: .9 }), stone = paint({ color: 0xc9c3b8, roughness: .95 });
    // циферблат показывает время Казахстана на момент загрузки игры
    const now = new Date(Date.now() + 5 * 3600e3), mm = now.getUTCMinutes(), hh = now.getUTCHours() % 12 + mm / 60;
    const face = canvasTex(512, 512, (x, w) => {
      x.fillStyle = '#17191e'; x.fillRect(0, 0, w, w); x.strokeStyle = '#262a31'; x.lineWidth = 3;
      for (let k = 64; k < w; k += 64) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, w); x.moveTo(0, k); x.lineTo(w, k); x.stroke(); }
      x.translate(w / 2, w / 2);
      for (let k = 0; k < 12; k++) { x.save(); x.rotate(k * Math.PI / 6); x.fillStyle = '#eef3f7'; const big = k % 3 === 0; x.fillRect(big ? -11 : -13, big ? -246 : -214, big ? 22 : 9, big ? 74 : 46); if (!big) x.fillRect(4, -214, 9, 46); x.restore(); }
      x.fillStyle = '#ffffff'; for (const [a, l, t] of [[hh * Math.PI / 6, 150, 21], [mm * Math.PI / 30, 206, 14]]) { x.save(); x.rotate(a); x.fillRect(-t / 2, -l, t, l + 34); x.restore(); }
      x.beginPath(); x.arc(0, 0, 17, 0, 7); x.fill();
    });
    const clock = skin(face, { roughness: .5 }, .85);
    // башня: ствол, верхние пилоны разной высоты
    const W = 10.5, H = 40;
    box(W + 3, 1, W + 3, stone, 0, .6, 0); box(W, H - 2, W, tile, 0, (H - 2) / 2 + 1, 0);
    for (const [x, z, w, d, h] of [[-3.4, -3.4, 3.6, 3.6, 2.4], [3.2, 3.2, 4, 4, 1.4], [3.4, -3.2, 3.6, 3.6, 1.2], [-3.2, 3.2, 4, 4, 2]]) box(w, h, d, tile, x, H - 1 + h / 2, z);
    for (let k = 0; k < 4; k++) {
      const F = new THREE.Group(); F.rotation.y = k * Math.PI / 2; g.add(F);
      put(new THREE.PlaneGeometry(2.9, H + 1), stripG, 0, H / 2 + 1.4, W / 2 + .28, 0, F);
      for (const x of [-1.6, 0, 1.6]) put(new THREE.BoxGeometry(.42, H + 3.4, 1), steel, x, H / 2 + 2, W / 2 + .3, 0, F);
      for (const y of [6.5, 11, 15.5, 20]) for (const s of [-1, 1]) { put(new THREE.BoxGeometry(3.7, 2.9, .9), white, s * 3.8, y, W / 2 + .05, 0, F); put(new THREE.PlaneGeometry(3.5, 2.7), bandG, s * 3.8, y, W / 2 + .53, 0, F); }
      // белый крест и часы
      put(new THREE.BoxGeometry(W + 3.4, 5.2, 3.6), white, 0, 29.8, W / 2 - .3, 0, F);
      put(new THREE.BoxGeometry(9.3, 9.6, 2.4), white, 0, 29.6, W / 2 + .9, 0, F); put(new THREE.BoxGeometry(9, 9, .3), dark, 0, 29.8, W / 2 + 2.15, 0, F);
      put(new THREE.PlaneGeometry(9, 9), clock, 0, 29.8, W / 2 + 2.34, 0, F);
    }
    // флаг: полотнище с солнцем
    cyl(.1, .16, 10.8, 6, steel, 0, H + 4.1, 0);
    const flag = skin(canvasTex(128, 64, (x) => { x.fillStyle = '#19a9c4'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#ffd23c'; x.beginPath(); x.arc(68, 28, 12, 0, 7); x.fill(); x.fillRect(44, 45, 48, 4); x.fillRect(5, 4, 5, 56); }), { side: THREE.DoubleSide, roughness: .8 }, .5);
    put(new THREE.PlaneGeometry(4.4, 2.3), flag, 2.3, H + 8.2, 0);
    // крылья почтамта: вправо и вдоль улицы
    for (const [ry, len] of [[0, 34], [Math.PI / 2, 26]]) {
      const P = new THREE.Group(); P.rotation.y = ry; g.add(P);
      const cx = W / 2 + len / 2 - .4, D = 9, WH = 18, Z = ry ? 1 : -1;
      put(new THREE.BoxGeometry(len, WH, D), tile, cx, WH / 2 + .6, 0, 0, P); put(new THREE.BoxGeometry(len + .5, .6, D + .6), dark, cx, WH + .8, 0, 0, P);
      for (const s of [-1, 1]) {
        for (const y of [3.8, 8.4, 13]) { const q = put(new THREE.PlaneGeometry(len - .6, 2.7), wingG, cx, y, s * (D / 2 + .12), s < 0 ? Math.PI : 0, P); q.position.z += s * .02 * Z; }
        for (let i = 0; i <= 9; i++) put(new THREE.BoxGeometry(.4, WH, .7), i % 3 ? tile : steel, W / 2 + .4 + i * (len - 1.2) / 9, WH / 2 + .8, s * (D / 2 + .3), 0, P);
      }
    }
    // сквер: клумбы, сосны, скамейки и шары-фонари
    const r = kit(root), pave = season(0xc8beb2, 0xe8edf1), fir = season(0x2f6e45, 0x4f7d6b, { flatShading: true }), firT = season(0x458a55, 0xe4eef3, { flatShading: true }), trunk = paint({ color: 0x6a4c38, roughness: 1 });
    const globe = M({ color: 0xfffaf0, emissive: 0xffe6b0, emissiveIntensity: .5, roughness: .3 }); globe.userData.led = true; globe.userData.glow = 1;
    r.cyl(24, 24.3, .34, 48, pave, 0, .14, 0);
    const bed = season(0x5f9a44, 0xf2f7fb), F1 = [season(0xc92f7d, 0xf4f8fb), season(0xf7f2f5, 0xf4f8fb), season(0x8f2f9c, 0xf4f8fb)];
    for (const [x, z, a] of [[-7, 18, .5], [4, 20.5, 0], [15, 18.5, -.5]]) {
      const B = new THREE.Group(); B.position.set(x, 0, z); B.rotation.y = -a; root.add(B);
      const e = r.put(new THREE.CylinderGeometry(4.2, 4.4, .5, 24), bed, 0, .5, 0, 0, B); e.scale.z = .45;
      for (let i = 0; i < 46; i++) { const t = i * 2.4, k = Math.sqrt((i + .5) / 46); r.put(new THREE.SphereGeometry(.34, 6, 4), F1[k < .5 ? 0 : k < .78 ? 2 : 1], Math.cos(t) * k * 3.9, .92, Math.sin(t) * k * 1.72, 0, B); }
    }
    for (const [x, z, h] of [[-11, 11, 7.5], [10.5, 12.5, 8.5], [15.5, 9.5, 10], [21, 7, 9], [26, 3.5, 10.5], [31, 0, 8.5]]) {
      r.cyl(.24, .34, h * .3, 6, trunk, x, h * .15, z);
      for (const [k, R] of [[.42, .27], [.62, .21], [.82, .14]]) r.put(new THREE.ConeGeometry(h * R, h * .36, 8), k > .7 ? firT : fir, x, h * k, z);
    }
    for (const [x, z] of [[-13, 17], [-2, 23], [10, 23], [21, 16]]) { r.cyl(.1, .16, 4.4, 6, dark, x, 2.4, z); r.put(new THREE.SphereGeometry(.62, 12, 9), globe, x, 5, z); }
    root.userData = { h: 50, name: 'ПАВЛОДАР', ru: 'Часовая башня почтамта' };
    return root;
  }
  // стержень между двумя точками
  const rod = (put, m, a, b, r, to, r2 = r, n = 6) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), o = put(new THREE.CylinderGeometry(r2, r, d.length(), n), m, 0, 0, 0, 0, to); o.position.copy(A).lerp(B, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; };
  const plate = (text, bg, fg) => canvasTex(512, 128, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = 96; do x.font = `900 ${s}px system-ui, sans-serif`; while (x.measureText(text).width > w - 40 && (s -= 4) > 30); x.fillText(text, w / 2, h / 2 + 4); });

  // ---------- Байқоңыр: ракета «Союз» на старте ----------
  // Четыре боковых блока, оранжевые низы, башенка спасения; вокруг раскрытые «лепестки» и две
  // фермы обслуживания, как на Гагаринском старте; сухая степь.
  function baikonyr() {
    const g = new THREE.Group(), { put, box, cyl, lathe } = kit(g);
    const pale = paint({ color: 0xe9edf0, roughness: .45 }, .3), grey = paint({ color: 0x8d9aa3, roughness: .5, metalness: .2 }, .25), orange = paint({ color: 0xe8691f, roughness: .5 }, .38), dark = paint({ color: 0x2b333b, roughness: .5, metalness: .4 }, .2);
    const conc = paint({ color: 0xb9b4a9, roughness: .95 }), iron = paint({ color: 0x3f7f9c, roughness: .6, metalness: .3 }, .28), yellow = paint({ color: 0xf2b52b, roughness: .5 }, .35), lamp = M({ color: 0xfff3cf, emissive: 0xffd98a, emissiveIntensity: .8 }); lamp.userData.led = true; lamp.userData.glow = 1;
    const sand = season(0xd2b27c, 0xeef3f7), B = 6.2;
    cyl(25, 25.4, .34, 40, sand, 0, .15, 0);
    // стартовый стол с газоходом
    box(22, 4, 19, conc, 0, 2, -2); box(9, 4.2, 5, dark, 0, 2, 6); for (const s of [-1, 1]) { const o = box(1, 6, 8, conc, s * 5.2, 2.2, 10); o.rotation.x = .22; }
    cyl(6.4, 6.4, .7, 32, grey, 0, 4.4, 0); cyl(5.2, 5.2, .5, 32, dark, 0, 4.9, 0); cyl(4.3, 4.6, .5, 32, grey, 0, 5.3, 0);
    // центральный блок, третья ступень, обтекатель, система спасения
    const T = (y) => B + y;
    lathe([[1.3, T(0)], [1.35, T(3)], [1.35, T(14)], [1.9, T(20)], [1.75, T(22)], [1.7, T(23)]], 24, pale, 0, 0, 0);
    cyl(1.42, 1.42, 2.4, 24, orange, 0, T(1.4), 0); cyl(1.78, 1.88, .7, 24, dark, 0, T(21.4), 0);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; rod(put, grey, [Math.cos(a) * 1.6, T(22.8), Math.sin(a) * 1.6], [Math.cos(a + .39) * 1.6, T(24.2), Math.sin(a + .39) * 1.6], .07); }
    cyl(1.68, 1.68, 7, 24, pale, 0, T(27.6), 0); cyl(1.71, 1.71, .9, 24, orange, 0, T(25), 0); cyl(1.71, 1.71, .5, 24, grey, 0, T(30.6), 0);
    lathe([[1.7, T(31)], [2.05, T(32)], [2.05, T(36.4)], [1.7, T(38)], [.75, T(40)], [.42, T(40.8)]], 24, pale, 0, 0, 0); cyl(2.08, 2.08, .5, 24, orange, 0, T(32.6), 0);
    cyl(.36, .42, 3.6, 10, grey, 0, T(42.4), 0); cyl(.62, .5, .8, 10, dark, 0, T(43.6), 0); cyl(0, .34, 1.6, 10, pale, 0, T(45), 0);
    const flag = skin(plate('ҚАЗАҚСТАН', '#19a9c4', '#ffe27a'), { roughness: .5 }, .5); const fl = put(new THREE.PlaneGeometry(5, 1.2), flag, -.4, T(27.6), 1.72); fl.rotation.z = Math.PI / 2;
    // боковые блоки
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4, P = new THREE.Group(); P.rotation.y = -a; g.add(P);
      const L = rod(put, pale, [2.55, T(.2), 0], [1.75, T(16.4), 0], 1.42, P, .42, 18); L.scale.x = 1;
      rod(put, orange, [2.53, T(.1), 0], [2.38, T(3.2), 0], 1.46, P, 1.28, 18); rod(put, grey, [2.12, T(9), 0], [2.08, T(9.8), 0], 1.0, P, .95, 18); put(new THREE.ConeGeometry(.45, 1.7, 14), dark, 1.68, T(17), 0, 0, P);
      for (const [dx, dz] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) put(new THREE.CylinderGeometry(.24, .42, 1, 10), dark, 2.55 + dx, T(-.4), dz, 0, P);
      // «тюльпан»: отведённые опорные фермы
      const Q = new THREE.Group(); Q.rotation.y = -(i * Math.PI / 2); g.add(Q);
      for (const s of [-.7, .7]) { rod(put, yellow, [5, 4.6, s], [7.2, 20, s * .6], .2, Q); rod(put, yellow, [7.4, 4.6, s], [7.2, 20, s * .6], .16, Q); for (let k = 0; k < 6; k++) rod(put, yellow, [5 + k * .36, 5 + k * 2.5, s], [7.4 - k * .03, 6.6 + k * 2.4, s], .09, Q); }
      put(new THREE.BoxGeometry(1.6, 1.4, 2.4), dark, 7.2, 20.4, 0, 0, Q);
      for (const z of [-.6, .6]) rod(put, yellow, [6.8, 20.4, z], [1.2, 20.1, z * .5], .2, Q);   // захваты держат ракету
    }
    // две фермы обслуживания, отведены в стороны
    for (const s of [-1, 1]) {
      const P = new THREE.Group(); P.position.set(s * 11.5, 4, -4.5); P.rotation.z = -s * .16; g.add(P);
      for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) rod(put, iron, [x, 0, z], [x, 30, z], .22, P);
      for (let k = 0; k <= 7; k++) { const y = 2 + k * 4; put(new THREE.BoxGeometry(4.2, .28, 4.2), iron, 0, y, 0, 0, P); put(new THREE.BoxGeometry(2.6, .2, 3), grey, -s * 2.8, y, 0, 0, P); if (k < 7) for (const z of [-1.6, 1.6]) { rod(put, iron, [-1.6, y, z], [1.6, y + 4, z], .1, P); rod(put, iron, [1.6, y, z], [-1.6, y + 4, z], .1, P); } }
    }
    // молниеотводы и прожекторы
    for (const [x, z, h] of [[-15, -12, 46], [17, -13, 48], [-14, 11, 15], [15.5, 11, 15]]) {
      for (const [dx, dz] of [[-1, -1], [1, -1], [0, 1.2]]) rod(put, h > 20 ? pale : grey, [x + dx, 0, z + dz], [x, h, z], .13);
      for (let k = 1; k < 7; k++) cyl(.05 + (1 - k / 7) * 1.05, .05 + (1 - k / 7) * 1.05, .14, 3, k % 2 ? orange : pale, x, h * k / 7, z);
      if (h < 20) { box(3.2, 1.6, .5, dark, x, h, z, x < 0 ? .7 : -.7); for (let k = -1; k < 2; k++) put(new THREE.SphereGeometry(.42, 8, 6), lamp, x + k, h, z + .45); }
    }
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 17 + i % 7; put(new THREE.IcosahedronGeometry(.45 + i % 3 * .16, 0), season0(), Math.cos(a) * r, .5, Math.sin(a) * r); }
    g.userData = { h: 54, name: 'БАЙҚОҢЫР', ru: 'Ракета «Союз» на космодроме' };
    return g;
  }
  let bushM = null; const season0 = () => (bushM ||= season(0x8f9a5c, 0xe9eff3, { flatShading: true }));

  // ---------- Семей: подвесной мост через Иртыш ----------
  // Два светлых портальных пилона, провисающие канаты с подвесками, тонкое полотно над рекой.
  function semey() {
    const root = new THREE.Group(), g = new THREE.Group(), { put, box, cyl } = kit(g);
    g.rotation.y = .3; root.add(g);
    const steel = paint({ color: 0xdfe6ea, roughness: .5 }, .32), deckM = paint({ color: 0xaab6bd, roughness: .7 }, .25), cableM = paint({ color: 0xc4ced4, roughness: .5, metalness: .2 }, .4), conc = paint({ color: 0xbdb8ad, roughness: .95 }), asphalt = paint({ color: 0x4b5157, roughness: 1 });
    const lamp = M({ color: 0xfff6dc, emissive: 0xffe0a0, emissiveIntensity: .8 }); lamp.userData.led = true; lamp.userData.glow = 1;
    const red = paint({ color: 0xe03a2e, roughness: .5, emissive: 0x7a0f08, emissiveIntensity: .5 }, .7);
    const river = paint({ color: 0x2f7fb0, roughness: .12, metalness: .3 }, .1), foam = paint({ color: 0xd9eef8, roughness: .7 }, .12), bank = season(0x7aa858, 0xf0f5f9), sandM = season(0xd8c79a, 0xeef3f7);
    const X1 = -5, X2 = 31, DY = 10, PH = 42, HZ = 3.6;
    // река течёт под мостом, набережные по краям
    const w = kit(root); w.box(104, .3, 46, river, 33, .22, 4); w.box(110, .22, 52, sandM, 33, .2, 4);
    for (let i = 0; i < 14; i++) w.box(7 + i % 4 * 4, .05, .32, foam, -14 + (i * 23) % 88, .4, -12 + (i * 11) % 38);
    for (const [x, dir] of [[X1, -1], [X2, 1]]) {
      for (const z of [-HZ - .9, HZ + .9]) { cyl(2, 2.4, 5, 16, conc, x, 2, z); const l = box(2.3, PH - 3, 2, steel, x, 3 + (PH - 3) / 2, z); l.rotation.x = z > 0 ? -.012 : .012; box(2.7, 1.1, 2.4, steel, x, PH + .4, z); put(new THREE.SphereGeometry(.4, 8, 6), red, x, PH + 1.4, z); }
      for (const [y, h] of [[DY - 1.4, 2], [27, 2.2], [PH - 2, 2.8]]) box(1.9, h, HZ * 2 + 2, steel, x, y, 0);
      box(5, 9.6, 10, conc, x + dir * 14, 4.8, 0);
    }
    box(X2 - X1 + 30, 1.1, 8.8, deckM, (X1 + X2) / 2, DY, 0); box(X2 - X1 + 30, .12, 7.4, asphalt, (X1 + X2) / 2, DY + .62, 0);
    const mid = (X1 + X2) / 2, half = (X2 - X1) / 2, sag = (x) => DY + 2.4 + (PH - DY - 2.2) * ((x - mid) / half) ** 2;
    for (const z of [-HZ - .5, HZ + .5]) {
      const pts = []; for (let i = 0; i <= 28; i++) { const x = X1 + (X2 - X1) * i / 28; pts.push(V(x, sag(x), z)); }
      put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, .3, 7), cableM);
      for (const [x, dir] of [[X1, -1], [X2, 1]]) { rod(put, cableM, [x, PH + .2, z], [x + dir * 14, DY + .4, z], .3); for (let i = 1; i < 6; i++) { const k = i / 6; rod(put, cableM, [x + dir * 14 * k, PH + .2 + (DY + .4 - PH - .2) * k, z], [x + dir * 14 * k, DY + .4, z], .085); } }
      for (let i = 1; i < 21; i++) { const x = X1 + (X2 - X1) * i / 21; rod(put, cableM, [x, sag(x), z], [x, DY + .4, z], .085); }
      box(X2 - X1 + 30, .16, .16, steel, mid, DY + 1.7, z - Math.sign(z) * .7); box(X2 - X1 + 30, .12, .12, steel, mid, DY + 1.2, z - Math.sign(z) * .7);
      for (let i = 0; i < 10; i++) { const x = X1 - 12 + i * 6.6; cyl(.09, .12, 5, 5, steel, x, DY + 3, z - Math.sign(z) * .7); put(new THREE.SphereGeometry(.34, 8, 6), lamp, x, DY + 5.6, z - Math.sign(z) * .7); }
    }
    // машинки на мосту и сосновый бор на берегу
    const cars = [0xe5483b, 0xf2c230, 0xf4f4f1, 0x2f74c9].map((c) => paint({ color: c, roughness: .4 }, .3)), win = paint({ color: 0x26323c, roughness: .3 });
    for (let i = 0; i < 9; i++) { const x = X1 + 3 + i * 4.2, z = i % 2 ? 1.8 : -1.8; box(2.6, .8, 1.3, cars[i % 4], x, DY + 1.2, z); box(1.4, .6, 1.15, win, x - .1, DY + 1.85, z); }
    const fir = season(0x2c6b46, 0x4f7d6b, { flatShading: true }), trunk = paint({ color: 0x8a5a3c, roughness: 1 });
    w.box(116, .5, 26, bank, 33, .3, -36);
    for (let i = 0; i < 22; i++) { const x = -18 + i * 4.8, z = -30 - (i * 7) % 12, h = 7 + i % 4; w.cyl(.18, .28, h * .6, 6, trunk, x, h * .3, z); const o = w.put(new THREE.IcosahedronGeometry(1, 1), fir, x, h * .78, z, i); o.scale.set(h * .24, h * .3, h * .24); }
    root.userData = { h: 46, name: 'СЕМЕЙ', ru: 'Подвесной мост через Иртыш' };
    return root;
  }

  // ---------- Атырау: мост между Европой и Азией через Жайық ----------
  // Бетонный мост над рекой, у концов белые беседки-ротонды с надписями частей света.
  function atyrau() {
    const root = new THREE.Group(), g = new THREE.Group(), { put, box, cyl, lathe } = kit(g);
    g.rotation.y = .1; g.position.z = -9; root.add(g);
    const conc = paint({ color: 0xd9d5cb, roughness: .9 }, .18), white = paint({ color: 0xf8f6f0, roughness: .5 }, .34), blue = paint({ color: 0x1f8fc8, roughness: .35, metalness: .1 }, .45), gold = GOLD(); gold.userData.led = true; gold.userData.glow = .5;
    const river = paint({ color: 0x3b86ad, roughness: .12, metalness: .3 }, .1), foam = paint({ color: 0xdcf0f8, roughness: .7 }, .12), asphalt = paint({ color: 0x4b5157, roughness: 1 }), rail = paint({ color: 0x2b7fae, roughness: .5, metalness: .2 }, .25);
    const lamp = M({ color: 0xfff6dc, emissive: 0xffe0a0, emissiveIntensity: .8 }); lamp.userData.led = true; lamp.userData.glow = 1;
    const grass = season(0x74a653, 0xf0f5f9), quay = season(0xcfc6b6, 0xe8edf1), w = kit(root);
    w.box(96, .3, 34, river, 30, .22, -9); for (let i = 0; i < 13; i++) w.box(6 + i % 4 * 4, .05, .32, foam, -12 + (i * 23) % 80, .4, -22 + (i * 11) % 27);
    // мост: плавно выгнутое полотно, парные опоры
    const L = 62, X0 = -15, arch = (k) => 8.5 + 4.6 * (1 - (2 * k - 1) ** 2);
    for (let i = 0; i < 20; i++) { const a = i / 20, b = (i + 1) / 20, xa = X0 + L * a, xb = X0 + L * b, ang = Math.atan2(arch(b) - arch(a), xb - xa), len = Math.hypot(xb - xa, arch(b) - arch(a)) + .12;
      for (const [h, d, m, dy] of [[1.3, 8.4, conc, 0], [.14, 7.2, asphalt, .72], [.5, 9, white, .3]]) { const o = box(len, h, d, m, (xa + xb) / 2, (arch(a) + arch(b)) / 2 + dy, 0); o.rotation.z = ang; if (m === white) { o.scale.z = 1; } }
      for (const z of [-4.3, 4.3]) { const o = box(len, .14, .14, rail, (xa + xb) / 2, (arch(a) + arch(b)) / 2 + 1.75, z); o.rotation.z = ang; box(.14, 1.3, .14, rail, xa, arch(a) + 1.15, z); } }
    for (const k of [0, 1]) box(3.4, arch(k) + .4, 9.4, conc, X0 + L * k, arch(k) / 2, 0);
    for (const k of [.2, .5, .8]) for (const z of [-2.6, 2.6]) cyl(1, 1.25, arch(k), 14, conc, X0 + L * k, arch(k) / 2 - .3, z);
    for (let i = 1; i < 8; i++) { const k = i / 8; for (const z of [-4.1, 4.1]) { cyl(.09, .13, 5, 6, white, X0 + L * k, arch(k) + 3.2, z); put(new THREE.SphereGeometry(.4, 10, 7), lamp, X0 + L * k, arch(k) + 5.8, z); } }
    // ротонды и щиты «ЕУРОПА» и «АЗИЯ»
    for (const [x, z, kk, ru] of [[-11, 14, 'ЕУРОПА', 'EUROPE'], [18, 14, 'АЗИЯ', 'ASIA']]) {
      const P = new THREE.Group(); P.position.set(x, 0, z); P.rotation.y = -.12; root.add(P); const S = .95; P.scale.setScalar(S);
      const c = (r1, r0, h, n, m, X, Y, Z) => put(new THREE.CylinderGeometry(r1, r0, h, n), m, X, Y, Z, 0, P);
      c(7.6, 8, .6, 36, quay, 0, .5, 0); c(6.4, 6.7, .5, 36, white, 0, 1, 0); c(5.6, 5.8, .4, 36, white, 0, 1.4, 0);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8, X = Math.cos(a) * 4.6, Z = Math.sin(a) * 4.6; c(.42, .5, 9, 14, white, X, 6, Z); c(.72, .5, .5, 14, white, X, 10.6, Z); c(.6, .7, .4, 14, white, X, 1.8, Z); }
      c(5.5, 5.4, 1.5, 40, white, 0, 11.6, 0); c(5.75, 5.75, .35, 40, gold, 0, 12.5, 0);
      put(new THREE.LatheGeometry([[5.3, 0], [5.1, 1.5], [4.2, 3.2], [2.6, 4.6], [.8, 5.4], [0, 5.5]].map(([r, y]) => new THREE.Vector2(r, y)), 40), blue, 0, 12.6, 0, 0, P); c(.08, .3, 2.6, 8, gold, 0, 19.2, 0); put(new THREE.SphereGeometry(.45, 10, 8), gold, 0, 18.5, 0, 0, P);
      const sign = skin(plate(kk, '#123f63', '#ffffff'), { roughness: .5 }, .7), sign2 = skin(plate(ru, '#f2b83a', '#12304a'), { roughness: .5 }, .6);
      put(new THREE.BoxGeometry(11.4, 4.3, .4), white, 0, 5.7, 5.7, 0, P); put(new THREE.PlaneGeometry(10.8, 2.6), sign, 0, 6.4, 5.93, 0, P); put(new THREE.PlaneGeometry(10.8, 1.1), sign2, 0, 4.3, 5.93, 0, P);
      for (const X of [-5, 5]) c(.18, .18, 4, 8, white, X, 2.8, 5.6);
    }
    // набережная и зелень
    w.box(110, .6, 20, grass, 34, .3, -36); const leaf = leaves(), trunk = paint({ color: 0x6d5a48, roughness: 1 });
    for (let i = 0; i < 20; i++) w.tree(leaf, trunk, -14 + i * 5, -31 - (i * 7) % 10, 6 + i % 4);
    for (const [x, z, h, W] of [[20, -48, 20, 13], [38, -52, 27, 15], [58, -49, 17, 18], [2, -51, 15, 14]]) { const m = lit(arcade(5, 5, '#e9dfcc', '#6d8ba0', '#f7f2e6', false), arcade(5, 5, '', '', '', true), { roughness: .8 }); w.box(W, h, 9, m, x, h / 2, z); w.box(W + .8, .7, 9.8, blue, x, h + .2, z); }
    root.userData = { h: 30, name: 'АТЫРАУ', ru: 'Мост между Европой и Азией' };
    return root;
  }

  // ---------- Тараз: мавзолей Айша-бибі ----------
  // Куб из резной терракоты, по углам сужающиеся кверху колонны, стрельчатая ниша и высокий
  // шестнадцатигранный шатёр. Вокруг розы: сюда приезжают молодожёны.
  function taraz() {
    const root = new THREE.Group(), g = new THREE.Group(), { put, box, cyl } = kit(g);
    g.rotation.y = -.55; g.scale.setScalar(1.12); root.add(g);
    const carve = (rx, ry, kind) => canvasTex(256, 256, (x, w, h) => {
      x.fillStyle = '#c98f5c'; x.fillRect(0, 0, w, h);
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const X = c * 32 + 16, Y = r * 32 + 16; x.save(); x.translate(X, Y);
        x.fillStyle = (r + c) % 2 ? '#d9a673' : '#d19a66'; x.fillRect(-15, -15, 30, 30); x.fillStyle = '#8a552f';
        if (kind || (r + c) % 2) { for (let k = 0; k < 4; k++) { x.rotate(Math.PI / 2); x.beginPath(); x.moveTo(0, -2); x.quadraticCurveTo(8, -6, 0, -13); x.quadraticCurveTo(-8, -6, 0, -2); x.fill(); } } else { x.rotate(Math.PI / 4); x.fillRect(-9, -9, 18, 18); x.fillStyle = '#e4b684'; x.fillRect(-5, -5, 10, 10); x.fillStyle = '#8a552f'; x.fillRect(-2, -2, 4, 4); }
        x.restore();
      }
    }, rx, ry);
    const wall = skin(carve(3, 3), { roughness: .95 }, .36), col = skin(carve(3, 4, 1), { roughness: .95 }, .36), bandM = skin(carve(8, .6, 1), { roughness: .95 }, .36);
    const clay = paint({ color: 0xcf9a68, roughness: 1, flatShading: true }, .22), clay2 = paint({ color: 0xb57f4e, roughness: 1 }, .2), dark = paint({ color: 0x5a3520, roughness: 1 }), stone = paint({ color: 0xd9cdb8, roughness: .95 });
    const W = 16, H = 15;
    box(W + 9, .7, W + 9, stone, 0, .5, 0); box(W + 6, .7, W + 6, stone, 0, 1.1, 0);
    box(W, H, W, wall, 0, 1.4 + H / 2, 0); box(W + .6, 1.5, W + .6, bandM, 0, H + .4, 0); box(W + 1, .45, W + 1, clay2, 0, H + 1.4, 0); box(W + .5, 1.2, W + .5, clay2, 0, 2, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * W / 2, z = sz * W / 2;
      cyl(2, 2.75, 7.6, 22, col, x, 5.2, z); cyl(2.35, 2, .7, 22, clay2, x, 9.3, z); cyl(1.75, 2.1, 5.6, 22, col, x, 12.4, z); cyl(2.35, 1.75, 1.3, 22, clay2, x, 15.8, z); cyl(2.1, 2.3, .5, 22, clay, x, 16.7, z);
    }
    for (let k = 0; k < 4; k++) {
      const F = new THREE.Group(); F.rotation.y = k * Math.PI / 2; g.add(F);
      const s = new THREE.Shape(); s.moveTo(-4.7, 0); s.lineTo(4.7, 0); s.lineTo(4.7, 12.4); s.lineTo(-4.7, 12.4); s.closePath();
      const a = new THREE.Path(); a.moveTo(-3.1, .02); a.lineTo(-3.1, 6); a.quadraticCurveTo(-2.9, 9.2, 0, 11); a.quadraticCurveTo(2.9, 9.2, 3.1, 6); a.lineTo(3.1, .02); a.closePath(); s.holes.push(a);
      const e = new THREE.ExtrudeGeometry(s, { depth: .9, bevelEnabled: false, curveSegments: 10 }), uv = e.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 7, uv.getY(i) / 7);
      put(e, col, 0, 1.4, W / 2, 0, F); put(new THREE.PlaneGeometry(6.2, 11), bandM, 0, 6.9, W / 2 + .08, 0, F); put(new THREE.BoxGeometry(2.3, 4.6, .3), dark, 0, 3.7, W / 2 + .15, 0, F); put(new THREE.BoxGeometry(2.9, .4, .5), clay2, 0, 6.2, W / 2 + .2, 0, F);
    }
    // барабан и гранёный шатёр
    cyl(6.7, 7.1, 2.6, 16, clay, 0, H + 2.7, 0); cyl(6.95, 6.95, .5, 16, clay2, 0, H + 4.1, 0); cyl(6.2, 6.5, 1.8, 16, wall, 0, H + 5.2, 0); cyl(6.7, 6.5, .4, 16, clay2, 0, H + 6.2, 0);
    { const tent = new THREE.ConeGeometry(6.4, 12.5, 32, 1), p = tent.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 - .06 * (Math.round(a / (Math.PI / 16)) & 1); if (p.getY(i) < 0) { p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } put(tent, clay, 0, H + 12.6, 0); }
    cyl(.1, .22, 1.8, 6, clay2, 0, H + 19.4, 0);
    // розы, дорожка, деревья
    const r = kit(root), pave = season(0xdccfb4, 0xe8edf1), bush = season(0x3f7f3c, 0xe2ecf1), rose = season(0xd93a55, 0xf4f8fb), pink = season(0xf3a1b5, 0xf4f8fb), leaf = leaves(), trunk = paint({ color: 0x6d5a48, roughness: 1 });
    r.cyl(22, 22.3, .34, 48, pave, 0, .14, 0);
    for (let i = 0; i < 44; i++) { const a = Math.PI * .12 + i / 44 * Math.PI * 1.25, x = Math.cos(a) * 20, z = Math.sin(a) * 20; r.put(new THREE.SphereGeometry(.85, 7, 5), bush, x, .6, z); for (const [dx, dz] of [[.35, .4], [-.4, .35], [0, .7]]) r.put(new THREE.SphereGeometry(.36, 6, 4), (i + dx > 0 && i % 2) ? rose : pink, x + dx, 1.25, z + dz); }
    for (let i = 0; i < 13; i++) r.tree(leaf, trunk, -14 + i * 5.2, -24 - (i % 3) * 4, 8 + i % 4);
    root.userData = { h: 40, name: 'ТАРАЗ', ru: 'Мавзолей Айша-Биби' };
    return root;
  }
  return { turkistan, aktau, karagandy, aktobe, pavlodar, baikonyr, semey, atyrau, taraz };
}
