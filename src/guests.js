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
      dome.computeVertexNormals(); put(dome, ribM, 0, BH + 6.2, -17);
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
    box(56, .3, 30, sea, 6, .2, 24);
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
    // чайки
    for (const [x, y, z] of [[-12, 17, 20], [-7, 21, 16], [6, 19, 22], [-16, 26, 8], [12, 24, 14]]) for (const d of [-1, 1]) { const o = box(1.3, .08, .45, foam, x + d * .6, y, z); o.rotation.z = d * .4; }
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
    // груда угля и отбойный молоток справа
    for (const [x, y, z, r] of [[4.6, .8, 0, 1.1], [5.3, .6, .9, .8], [4.3, 1.9, -.5, .8], [5.4, 1.7, -.4, .7]]) add(new THREE.DodecahedronGeometry(r), coal, x, y, z);
    bone([4.4, 3.4, .9], [5.5, .8, 1.3], .22, .12, bronze2);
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
  return { turkistan, aktau, karagandy };
}
