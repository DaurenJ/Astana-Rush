// Новые места Астаны (v57.57): Астана Опера, Барыс Арена, Астана Арена, вокзал «Нұрлы жол»,
// Дом министерств, главная мечеть, «Изумрудный квартал»; правый берег — старый вокзал и парк у Есиля.
// Опера сделана по фотографии, остальные — стилизация по общей форме: уточнять по снимкам владельца.
// Местные оси: +z — к дороге, x — вдоль дороги.
import * as THREE from 'three';

export function createAstana2({ M, canvasTex, mesh, seasonal }) {
  const paint = (o, glow = .3) => { const m = M({ roughness: .7, ...o }); m.userData.led = true; m.userData.glow = glow; return m; };
  const skin = (map, o = {}, glow = .36) => paint({ map, emissiveMap: map, ...o }, glow);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  function kit() {
    const g = new THREE.Group();
    const put = (geo, m, x = 0, y = 0, z = 0) => { const o = mesh(geo, m, x, y, z); g.add(o); return o; };
    // y — низ коробки; tile — рисунок раз в столько метров
    const box = (m, w, h, d, x = 0, y = 0, z = 0, tile = 0) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      if (tile) { const uv = geo.attributes.uv; for (let i = 0; i < 24; i++) { const f = i >> 2, a = f < 2 ? d : w, b = f === 2 || f === 3 ? d : h; uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(a / tile)), uv.getY(i) * Math.max(1, Math.round(b / tile))); } }
      return put(geo, m, x, y + h / 2, z);
    };
    const cyl = (m, r1, r0, h, x, y, z, n = 14) => put(new THREE.CylinderGeometry(r1, r0, h, n), m, x, y + h / 2, z);
    const rod = (m, a, b, r) => { const d = b.clone().sub(a), L = d.length(), o = put(new THREE.CylinderGeometry(r, r, L, 7), m); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; };
    // поверхность по формуле: f(u, v) → [x, y, z]
    const surf = (m, f, nu = 48, nv = 1, ru = 1, rv = 1) => {
      const p = [], uv = [], ix = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...f(i / nu, j / nv)); uv.push(i / nu * ru, j / nv * rv); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1; ix.push(a, b, c + 1, a, c + 1, c); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals();
      return put(geo, m);
    };
    const pad = (w, z0, z1, color = 0xcfc8ba) => { const m = paint({ color, roughness: .95 }, .1); seasonal.push({ m, summer: color, snow: 0xeef3f7 }); box(m, w, .16, z1 - z0, 0, .02, (z0 + z1) / 2); };
    const lawn = (w, d, x, z) => { const m = paint({ color: 0x7fb45c, roughness: 1 }, .06); seasonal.push({ m, summer: 0x7fb45c, snow: 0xf0f5f9 }); box(m, w, .24, d, x, .06, z); };
    return { g, put, box, cyl, rod, surf, pad, lawn };
  }
  const sign = (text, fg, bg = null, w = 1024, h = 128) => {
    const map = canvasTex(w, h, (c) => { c.clearRect(0, 0, w, h); if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); } c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let p = h * .74; do c.font = `900 ${p}px system-ui, sans-serif`; while (c.measureText(text).width > w * .95 && (p -= 3) > 20); c.fillText(text, w / 2, h * .54); });
    return new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: .2, fog: false, side: THREE.DoubleSide });
  };
  // стекло с переплётом; lit — доля светлых окон
  const glassMap = (cols, line, nx = 8, ny = 8, lit = .14) => canvasTex(256, 256, (c, w, h) => {
    const a = w / nx, b = h / ny;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = (j * 37 + i * 53 + i * j * 11) % 100 / 100; c.fillStyle = v < lit * .6 ? '#b5dbea' : cols[(j * 3 + i * 5 + ((i * j) % 3)) % cols.length]; c.fillRect(i * a, j * b, a, b); }
    c.strokeStyle = line; c.lineWidth = 3; for (let i = 0; i <= nx; i++) { c.beginPath(); c.moveTo(i * a, 0); c.lineTo(i * a, h); c.stroke(); } for (let j = 0; j <= ny; j++) { c.beginPath(); c.moveTo(0, j * b); c.lineTo(w, j * b); c.stroke(); }
  });
  const stoneMap = (base, line, win = null) => canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h); c.strokeStyle = line; c.lineWidth = 2;
    for (let j = 0; j < 8; j++) { c.beginPath(); c.moveTo(0, j * 32); c.lineTo(w, j * 32); c.stroke(); for (let i = 0; i < 4; i++) { const x = i * 64 + (j % 2) * 32; c.beginPath(); c.moveTo(x, j * 32); c.lineTo(x, j * 32 + 32); c.stroke(); } }
    if (win) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { c.fillStyle = '#fbf6ea'; c.fillRect(i * 64 + 13, j * 64 + 8, 38, 48); c.fillStyle = (i * 5 + j * 3) % 7 === 0 ? '#9cc3d2' : win; c.fillRect(i * 64 + 18, j * 64 + 12, 28, 40); }
  });
  const gold = () => paint({ color: 0xf0b43a, metalness: .75, roughness: .28, emissive: 0x5a3a00, emissiveIntensity: .4 }, .6);
  function horns(c, x, y, k, color) { c.save(); c.translate(x, y); c.scale(k, k); c.strokeStyle = color; c.lineWidth = 5; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 26); c.bezierCurveTo(0, -4, s * 8, -24, s * 25, -20); c.bezierCurveTo(s * 40, -15, s * 34, 7, s * 20, 3); c.stroke(); } c.restore(); }

  // ---------- Астана Опера: восьмиколонный портик, резной фронтон, четвёрка коней ----------
  function astanaOpera() {
    const { g, put, box, cyl, rod, pad, lawn } = kit();
    const stone = paint({ color: 0xf0ebdf }, .42), wall = skin(stoneMap('#e6dfd0', '#cfc6b4'), {}, .34), au = gold(), dark = paint({ color: 0x4a3524 }, .2), bronze = paint({ color: 0x6a5338, metalness: .25, roughness: .5 }, .3);
    const pane = skin(glassMap(['#38506a', '#2c4056', '#46617c'], '#d9a93f', 4, 4, .3), { roughness: .25 }, .9);
    pad(74, -22, 27); lawn(26, 7, -21, 23); lawn(26, 7, 21, 23);
    for (let i = 0; i < 4; i++) box(stone, 60 - i, .42, 41 - i * 1.2, 0, .1 + i * .42, 0);
    const Y = 1.78;
    box(wall, 48, 15.4, 29, 0, Y, -3.4, 5);
    box(wall, 40, 26, 17, 0, Y, -11, 5); box(stone, 42, .9, 19, 0, Y + 26, -11);
    const col = (x, z) => { cyl(stone, .8, .98, 13.6, x, Y + .7, z, 12); box(stone, 2.3, .7, 2.3, x, Y, z); cyl(stone, 1.35, .85, 1.1, x, Y + 13.9, z, 8); };
    for (let i = 0; i < 8; i++) col(-25.2 + i * 7.2, 17);
    for (const s of [-1, 1]) for (let i = 1; i < 5; i++) col(s * 25.2, 17 - i * 6.4);
    box(stone, 54.6, 2.8, 38, 0, Y + 15, -.6); box(stone, 57, .7, 40, 0, Y + 17.8, -.6);
    put(new THREE.PlaneGeometry(36, 1.7), sign('«ASTANA OPERA»  MEMLEKETTIK OPERA JÁNE BALET TEATRY', '#c08a22'), 0, Y + 16.4, 18.55);
    const tri = new THREE.Shape(); tri.moveTo(-28.5, 0); tri.lineTo(28.5, 0); tri.lineTo(0, 9); tri.closePath();
    put(new THREE.ExtrudeGeometry(tri, { depth: 39, bevelEnabled: false }), stone, 0, Y + 18.5, -20.4);
    const carve = skin(canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#d3cab8'; c.fillRect(0, 0, w, h); for (let i = -7; i <= 7; i++) for (let j = 0; j < 3; j++) { const x = w / 2 + i * 62 + (j % 2) * 31, y = 214 - j * 62; if (Math.abs(x - w / 2) / 512 < (y / 256) * .98) { horns(c, x + 2, y + 3, 1.05, '#a79c86'); horns(c, x, y, 1.05, '#fbf7ec'); } } }), {}, .5);
    const t2 = new THREE.Shape(); t2.moveTo(-23.4, 0); t2.lineTo(23.4, 0); t2.lineTo(0, 7.4); t2.closePath();
    const tg = new THREE.ShapeGeometry(t2), uv = tg.attributes.uv, tp = tg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, tp.getX(i) / 46.8 + .5, tp.getY(i) / 7.4);
    put(tg, carve, 0, Y + 19.1, 18.66);
    for (let i = -1; i <= 1; i++) { box(dark, 3.6, 5.4, .3, i * 7.2, Y, 11.2); box(pane, 3.6, 1.6, .34, i * 7.2, Y + 5.4, 11.2); box(pane, 3.8, 3.6, .34, i * 7.2, Y + 9.4, 11.2); box(stone, 5, .5, .7, i * 7.2, Y + 7.3, 11.3); }
    // квадрига: четыре вздыбленных коня и колесница
    const T = Y + 27.4; box(bronze, 7, .4, 2.6, 0, T - .1, 17.4);
    for (let i = 0; i < 4; i++) { const x = -2.55 + i * 1.7, lean = (i - 1.5) * .5; rod(bronze, V(x, T + 1, 16.8), V(x + lean, T + 2.5, 18.1), .62); rod(bronze, V(x + lean, T + 2.4, 18.1), V(x + lean * 1.3, T + 3.9, 18.7), .36); rod(bronze, V(x + lean * 1.3, T + 3.9, 18.7), V(x + lean * 1.3, T + 3.5, 19.5), .27); for (const s of [-.22, .22]) { rod(bronze, V(x + s, T + 1, 16.8), V(x + s, T, 16.6), .13); rod(bronze, V(x + lean + s, T + 2.3, 18.2), V(x + lean + s, T + 1.9, 19.3), .11); } }
    cyl(bronze, .8, .55, 1.2, 0, T + .2, 15.8, 10); cyl(bronze, .2, .36, 2.4, 0, T + 1.2, 15.8, 8); put(new THREE.SphereGeometry(.34, 8, 6), bronze, 0, T + 3.9, 15.8);
    for (const x of [-31, 31]) { cyl(bronze, .1, .14, 5, x, .2, 21, 6); put(new THREE.SphereGeometry(.42, 10, 8), au, x, 5.5, 21); }
    g.userData = { h: 34, name: 'АСТАНА ОПЕРА', ru: 'Театр оперы и балета «Астана Опера»' };
    return g;
  }

  // ---------- Барыс Арена: чаша, расширяющаяся кверху, с бегущей волной по краю ----------
  function barysArena() {
    const { g, put, box, rod, surf, pad } = kit(), A = Math.PI * 2;
    const white = paint({ color: 0xffffff, roughness: .4, side: THREE.DoubleSide, emissive: 0x2a2e33 }, .5), blue = paint({ color: 0x1f6fc0, roughness: .3, side: THREE.DoubleSide }, .8), roof = paint({ color: 0xdfe6ec, roughness: .5, side: THREE.DoubleSide }, .3);
    const glass = skin(glassMap(['#3b86b8', '#2a6d9e', '#58a3cf', '#357aa8'], '#dcecf6', 10, 6, .2), { roughness: .2, metalness: .25, side: THREE.DoubleSide }, .85);
    const top = (a) => 17 + 3.4 * Math.sin(a * 2 + .7), R = (a, y) => { const k = 30 + 7.5 * Math.pow(y / 17, 1.2); return [Math.cos(a) * k * 1.16, Math.sin(a) * k * .82]; };
    pad(90, -30, 33);
    surf(glass, (u, v) => { const a = -u * A, y = .3 + v * 7, [x, z] = R(a, y); return [x, y, z]; }, 72, 2, 16, 1);
    // три белые ленты и синие просветы между ними
    const band = (m, lo, hi, out) => surf(m, (u, v) => { const a = -u * A, H = top(a), y = 7.2 + (H - 7.2) * (lo + (hi - lo) * v), [x, z] = R(a, y); return [x * out, y, z * out]; }, 96, 2);
    band(blue, 0, 1, 1); band(white, 0, .24, 1.018); band(white, .34, .6, 1.026); band(white, .7, 1.02, 1.034);
    surf(roof, (u, v) => { const a = -u * A, H = top(a), [x, z] = R(a, H), k = 1 - v; return [x * k * 1.03, H + 3.2 * Math.sin(v * Math.PI / 2) + (17 - H) * v, z * k * 1.03]; }, 72, 5);
    for (let i = 0; i < 26; i++) { const a = Math.PI * i / 25, p = R(a, 1), q = R(a, 7.4); rod(white, V(p[0] * 1.03, .3, p[1] * 1.03), V(q[0] * 1.03, 7.6, q[1] * 1.03), .22); }
    const z = R(Math.PI / 2, 12)[1] * 1.05; box(blue, 25, 3.9, .5, 0, 9.6, z + 1); put(new THREE.PlaneGeometry(24, 3.3), sign('BARYS ARENA', '#ffffff'), 0, 11.55, z + 1.3);
    box(white, 20, .6, 7, 0, 5.4, 29); for (const x of [-9, -3, 3, 9]) rod(white, V(x, .2, 32), V(x, 5.4, 32), .24);
    g.userData = { h: 24, name: 'БАРЫС АРЕНА', ru: 'Ледовая арена, Тұран даңғылы' };
    return g;
  }

  // ---------- Астана Арена: овал с выпуклой раздвижной крышей ----------
  function astanaArena() {
    const { g, put, box, rod, surf, pad } = kit(), A = Math.PI * 2;
    const shell = skin(canvasTex(256, 128, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = ['#aebac4', '#c3ced6', '#9aa8b4', '#d3dbe1'][(i * 7) % 4]; c.fillRect(i * 16, 0, 16, h); c.fillStyle = '#6f7f8c'; c.fillRect(i * 16, 0, 2, h); } }), { metalness: .3, roughness: .4, side: THREE.DoubleSide }, .42);
    const glass = skin(glassMap(['#31556f', '#28475e', '#3e6a88'], '#b8cad6', 10, 4, .3), { roughness: .25, side: THREE.DoubleSide }, .9), roof = paint({ color: 0xe6ebef, roughness: .45, metalness: .15, side: THREE.DoubleSide }, .36), seam = paint({ color: 0x8b9aa6 }, .2), yellow = paint({ color: 0xffc62e }, .9), white = paint({ color: 0xf7f9fa }, .5);
    const O = (a, k = 1) => [Math.cos(a) * 43 * k, Math.sin(a) * 29 * k];
    pad(96, -31, 35);
    surf(glass, (u, v) => { const [x, z] = O(-u * A, .95 + v * .03); return [x, .2 + v * 5, z]; }, 72, 1, 18, 1);
    surf(shell, (u, v) => { const [x, z] = O(-u * A, .99 + .06 * Math.sin(v * Math.PI)); return [x, 5.2 + v * 9.6, z]; }, 72, 4, 14, 1);
    surf(roof, (u, v) => { const k = 1 - v, [x, z] = O(-u * A, k); return [x, 14.8 + 8.6 * (1 - Math.pow(k, 2.2)), z]; }, 72, 8);
    // рельсы крыши — две дуги вдоль поля, стык створок поперёк
    for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const p = (q) => { const x = -36 + q * 4.5, z = s * 11, k = Math.min(1, Math.hypot(x / 43, z / 29)); return V(x, 15.8 + 8.6 * (1 - Math.pow(k, 2.2)), z); }; rod(seam, p(i), p(i + 1), .45); }
    for (let i = 0; i < 6; i++) { const p = (q) => { const z = -15 + q * 5, k = Math.abs(z / 29); return V(0, 15.2 + 8.6 * (1 - Math.pow(k, 2.2)), z); }; rod(seam, p(i), p(i + 1), .3); }
    for (let i = 0; i < 20; i++) { const a = Math.PI * (i + .5) / 20, p = O(a, 1.12), q = O(a, 1.03); rod(white, V(p[0], .2, p[1]), V(q[0], 14.4, q[1]), .3); }
    box(yellow, 27, 3.6, .5, 0, 8, 31.6); put(new THREE.PlaneGeometry(26, 3.1), sign('ASTANA ARENA', '#0b3a66'), 0, 9.8, 31.9);
    g.userData = { h: 25, name: 'АСТАНА АРЕНА', ru: 'Стадион с раздвижной крышей' };
    return g;
  }

  // ---------- Вокзал «Нұрлы жол»: изогнутая крыша-волна над стеклянным фасадом ----------
  function nurlyZhol() {
    const { g, put, box, rod, surf, pad } = kit(), W = 45;
    const glass = skin(glassMap(['#4d95bd', '#3b80aa', '#69aed2', '#2f6e96'], '#e4f0f6', 8, 6, .22), { roughness: .18, metalness: .25, side: THREE.DoubleSide }, .9), white = paint({ color: 0xf5f8fa, roughness: .4, side: THREE.DoubleSide }, .5), soffit = paint({ color: 0xc9d8e2, side: THREE.DoubleSide }, .5), dark = paint({ color: 0x2c4354 }, .2), au = gold();
    const roofY = (x) => 14 + 9 * Math.pow(Math.cos(x / W * 1.35), 2) + 2.2 * Math.pow(Math.abs(x) / W, 3), front = (x) => 9 + 5 * Math.cos(x / W * 1.5);
    pad(98, -18, 24);
    box(dark, 84, 12, 26, 0, .2, -5);
    surf(glass, (u, v) => { const x = (u * 2 - 1) * 42; return [x, .3 + v * (roofY(x) - 1), front(x)]; }, 44, 4, 11, 3);
    for (const s of [-1, 1]) surf(glass, (u, v) => { const z = -18 + u * (front(42) + 18); return [s * 42, .3 + v * (roofY(42) - 1), z]; }, 6, 2, 3, 2);
    for (const [m, d] of [[white, 0], [soffit, -.9]]) surf(m, (u, v) => { const x = (u * 2 - 1) * (W + 2), z = -19 + v * (front(x) + 26); return [x, roofY(x) + d + 1.6 * v, z]; }, 48, 4);
    surf(white, (u, v) => { const x = (u * 2 - 1) * (W + 2); return [x, roofY(x) + .7 + v * .9, front(x) + 7]; }, 48, 1);
    for (let i = -4; i <= 4; i++) { const x = i * 9.4, z = front(x) + 4.6; rod(white, V(x, .2, z), V(x, roofY(x) + .4, z), .42); }
    // шаңырақ над входом
    const ring = put(new THREE.TorusGeometry(3.3, .34, 8, 30), au, 0, 15.6, front(0) + .7); ring.castShadow = false;
    for (const o of [-.7, 0, .7]) { rod(au, V(o, 12.6, front(0) + .7), V(o, 18.6, front(0) + .7), .14); rod(au, V(-3, 15.6 + o, front(0) + .7), V(3, 15.6 + o, front(0) + .7), .14); }
    box(dark, 24, 3.2, .4, 0, 7, front(0) + .6); put(new THREE.PlaneGeometry(23, 2.7), sign('НҰРЛЫ ЖОЛ · ВОКЗАЛ', '#ffffff'), 0, 8.6, front(0) + .85);
    g.userData = { h: 26, name: 'НҰРЛЫ ЖОЛ', ru: 'Железнодорожный вокзал «Нұрлы жол»' };
    return g;
  }

  // ---------- Дом министерств: дуга с высокой аркой и две золотые башни ----------
  function ministries() {
    const { g, put, box, cyl, surf, pad } = kit(), RAD = 74, Z0 = RAD + 6;   // дуга обнимает площадь: края ближе к дороге
    const facade = skin(stoneMap('#ecdfc2', '#d8c8a6', '#4f7f96'), { side: THREE.DoubleSide }, .5), stone = paint({ color: 0xf6eedb, side: THREE.DoubleSide }, .45), roof = paint({ color: 0x4f9aa0 }, .3), base = paint({ color: 0xbfae8c }, .3);
    const goldGlass = skin(glassMap(['#e9b23c', '#f3c65c', '#dca02c', '#f8d683'], '#fbeabb', 16, 24, 0), { metalness: .15, roughness: .3, emissive: 0x3a2a08 }, .7);
    pad(98, -4, 20);
    const at = (a, r) => [Math.sin(a) * r, Z0 - Math.cos(a) * r];
    const arc = (m, a0, a1, r, y0, y1, ru, rv) => surf(m, (u, v) => { const a = a0 + (a1 - a0) * u, [x, z] = at(a, r); return [x, y0 + (y1 - y0) * v, z]; }, 22, 1, ru, rv);
    const G = .1, E = .5;
    for (const s of [-1, 1]) {
      const a0 = s < 0 ? -E : G, a1 = s < 0 ? -G : E;
      arc(facade, a0, a1, RAD, 2.6, 21, 4, 3); arc(base, a0, a1, RAD - .4, .1, 2.6, 1, 1);
      arc(facade, a1, a0, RAD + 12, .1, 21, 4, 3);
      for (const [y, d] of [[21, 1.2], [15, .5]]) { arc(stone, a0, a1, RAD - .7, y, y + d, 1, 1); surf(stone, (u, v) => { const [x, z] = at(a0 + (a1 - a0) * u, RAD - .7 + v * 1.2); return [x, y + d, z]; }, 22, 1); }
      surf(roof, (u, v) => { const [x, z] = at(a0 + (a1 - a0) * u, RAD - .4 + v * 13); return [x, 22.2 + 2.4 * Math.sin(v * Math.PI), z]; }, 22, 4);
      for (let i = 0; i < 8; i++) { const [x, z] = at(s * (G + .025 + i * .052), RAD - 1.1); cyl(stone, .42, .5, 12.4, x, 2.6, z, 8); }
      const [ex, ez] = at(s * E, RAD + 6); box(facade, 1, 21, 12.6, ex, .1, ez).rotation.y = -s * E;
      // «золотые» башни по сторонам площади
      cyl(goldGlass, 4.6, 4.6, 38, s * 44, .2, 6, 24); cyl(stone, 5, 5, .9, s * 44, 38, 6, 24); cyl(goldGlass, 2.4, 4, 3.4, s * 44, 38.9, 6, 18); cyl(stone, 5.1, 5.1, 3, s * 44, .1, 6, 24);
    }
    // арка-проезд посередине
    const w = Math.sin(G) * RAD, z = Z0 - Math.cos(G) * RAD, sh = new THREE.Shape(); sh.moveTo(-w - 3, 0); sh.lineTo(w + 3, 0); sh.lineTo(w + 3, 27); sh.lineTo(-w - 3, 27); sh.closePath();
    const hole = new THREE.Path(); hole.moveTo(-5.6, 0); hole.lineTo(-5.6, 13); hole.absarc(0, 13, 5.6, Math.PI, 0, true); hole.lineTo(5.6, 0); hole.closePath(); sh.holes.push(hole);
    put(new THREE.ExtrudeGeometry(sh, { depth: 12, bevelEnabled: false, curveSegments: 16 }), stone, 0, .1, z - 11.4); box(roof, w * 2 + 7.4, 1.2, 13.4, 0, 27.1, z - 5.4);
    put(new THREE.PlaneGeometry(17, 2.2), sign('МИНИСТРЛІКТЕР ҮЙІ', '#a87417'), 0, 23.2, z + .75);
    g.userData = { h: 45, name: 'МИНИСТРЛІКТЕР ҮЙІ', ru: 'Дом министерств' };
    return g;
  }

  // ---------- Главная мечеть Астаны: большой купол и четыре высоких минарета ----------
  function grandMosque() {
    const { g, put, box, cyl, pad } = kit();
    const white = skin(stoneMap('#f6f4ec', '#e2ddcf'), {}, .5), plain = paint({ color: 0xfaf8f1 }, .5), au = gold(), deep = paint({ color: 0x1b5f86, roughness: .35 }, .6);
    const domeMap = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#eef4f3'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#2f8fa8' : '#59b3c2'; c.beginPath(); const x = i * 32 + 16; c.moveTo(x, 20); c.lineTo(x + 11, 130); c.lineTo(x, 236); c.lineTo(x - 11, 130); c.fill(); c.fillStyle = '#e9bd55'; c.fillRect(i * 32 - 1, 0, 2, h); } c.fillStyle = '#2f8fa8'; c.fillRect(0, 236, w, 20); });
    const domeM = skin(domeMap, { roughness: .35 }, .6);
    const dome = (r, x, y, z, k = 1.05) => { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16 * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(t) * r * (1 + .05 * Math.sin(t * 2)), Math.sin(t) * r * k + (i > 13 ? (i - 13) * r * .02 : 0))); } put(new THREE.LatheGeometry(pts, 32), domeM, x, y, z); cyl(au, .02 * r, .06 * r, r * .32, x, y + r * (k + .04), z, 6); const m = put(new THREE.TorusGeometry(r * .085, r * .022, 6, 14, 4.6), au, x, y + r * (k + .46), z); m.rotation.z = -.7; };
    pad(82, -28, 27, 0xdad4c6);
    box(white, 58, 11, 42, 0, .2, -4, 5); box(plain, 60, .9, 44, 0, 11.2, -4); box(white, 40, 8, 32, 0, 12, -5, 5); box(plain, 42, .8, 34, 0, 20, -5);
    cyl(white, 14.4, 14.8, 7, 0, 20.6, -5, 32); cyl(deep, 14.6, 14.6, .9, 0, 26.6, -5, 32); dome(14, 0, 27.4, -5);
    for (const [x, z] of [[-17, 9], [17, 9], [-17, -19], [17, -19]]) { cyl(white, 4.4, 4.4, 2.6, x, 20.4, z, 18); dome(4.2, x, 23, z); }
    for (const x of [-24, 24]) for (const z of [-20, -4, 12]) { cyl(white, 3, 3, 1.8, x, 12, z, 16); dome(2.9, x, 13.8, z); }
    // портал со стрельчатой нишей и синими окнами
    const P = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, h * .62); s.quadraticCurveTo(w, h * .86, 0, h); s.quadraticCurveTo(-w, h * .86, -w, h * .62); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: .4, bevelEnabled: false, curveSegments: 10 }); };
    box(white, 17, 21, 6, 0, .2, 19, 5); box(plain, 18, .9, 7, 0, 21.2, 19); put(P(6.2, 17), au, 0, .2, 21.9); put(P(5.6, 16), deep, 0, .2, 22.1); put(P(2.2, 7), plain, 0, .2, 22.4);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { put(P(1.7, 8), au, s * (11.6 + i * 4.8), 1.6, 16.9); put(P(1.4, 7.4), deep, s * (11.6 + i * 4.8), 1.7, 17.1); }
    for (const x of [-34, 34]) for (const z of [18, -24]) { box(white, 5.4, 9, 5.4, x, .2, z, 5); cyl(plain, 1.9, 2.3, 26, x, 9, z, 16); cyl(au, 2.9, 2.2, 1.2, x, 35, z, 16); cyl(plain, 1.5, 1.8, 13, x, 36, z, 16); cyl(au, 2.3, 1.7, 1, x, 49, z, 16); cyl(plain, 1.2, 1.3, 5, x, 50, z, 12); put(new THREE.ConeGeometry(1.7, 7, 16), domeM, x, 58.5, z); cyl(au, .06, .12, 2.6, x, 62, z, 6); }
    g.userData = { h: 65, name: 'АСТАНА БАС МЕШІТІ', ru: 'Главная мечеть Астаны' };
    return g;
  }

  // ---------- «Изумрудный квартал»: две гранёные зелёные башни, отклонённые друг от друга ----------
  function emeraldTowers() {
    const { g, box, surf, pad } = kit();
    const map = canvasTex(256, 256, (c, w, h) => { for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) { const v = (i * 31 + j * 47 + i * j * 7) % 100; c.fillStyle = v < 6 ? '#74d6b8' : ['#1f8a72', '#2aa384', '#17705f', '#3cb795', '#1b7d6b'][v % 5]; c.fillRect(i * 32, j * 16, 32, 16); } c.fillStyle = '#0d4a42'; for (let j = 0; j < 16; j++) c.fillRect(0, j * 16, w, 2); for (let i = 0; i < 8; i++) c.fillRect(i * 32, 0, 2, h); });
    const glass = skin(map, { roughness: .16, metalness: .35, side: THREE.DoubleSide }, .75), edge = paint({ color: 0xd9f3ea, roughness: .3 }, .7), stone = paint({ color: 0xd7dcd8 }, .35);
    pad(66, -14, 17);
    box(stone, 56, 7, 24, 0, .1, -1); box(glass, 57, 3.6, 25, 0, 2, -1);
    // коробка с восемью вершинами: низ и верх сдвинуты и повёрнуты
    function tower(x, H, lean, w) {
      const b = [[-w, -9], [w, -9], [w, 9], [-w, 9]].map(([a, c]) => [x + a, 7, c]), cut = [H, H - 13, H - 6, H + 8];
      const t = [[-w * .72, -7], [w * .9, -8], [w * .66, 6], [-w * .94, 8]].map(([a, c], i) => [x + lean + a, lean > 0 ? cut[i] : cut[(i + 2) % 4], c]);
      const mid = b.map((p, i) => [(p[0] + t[i][0]) / 2 + (i % 2 ? 1.5 : -1.5), 7 + (t[i][1] - 7) * .5, (p[2] + t[i][2]) / 2 * 1.16]);
      const mix = (p, q, k) => p.map((n, i) => n + (q[i] - n) * k);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const [lo, hi] of [[b, mid], [mid, t]]) surf(glass, (u, v) => mix(mix(lo[j], lo[i], u), mix(hi[j], hi[i], u), v), 1, 6, 3, 3); }
      surf(edge, (u, v) => mix(mix(t[1], t[0], u), mix(t[2], t[3], u), v), 1, 1);
    }
    tower(-15, 84, -5, 9.5); tower(14, 62, 5, 9);
    g.userData = { h: 92, name: 'ИЗУМРУДНЫЙ КВАРТАЛ', ru: '«Изумрудные башни» на бульваре Нұржол' };
    return g;
  }

  // ---------- Правый берег: старый вокзал с часами ----------
  function oldStation() {
    const { g, put, box, cyl, surf, pad } = kit();
    const wall = skin(stoneMap('#efdcb4', '#dcc596', '#55768a'), {}, .45), white = paint({ color: 0xfaf4e6 }, .45), roof = paint({ color: 0x4b7f86 }, .25), pane = skin(glassMap(['#5b9dbb', '#4687a6', '#78b4cd'], '#f3efe4', 8, 8, .25), { roughness: .22, side: THREE.DoubleSide }, .85), dark = paint({ color: 0x24323c }, .1);
    pad(84, -13, 20);
    for (const s of [-1, 1]) { box(wall, 27, 11.6, 15, s * 24, .2, -3, 11); box(white, 28, .8, 16.4, s * 24, 11.8, -3); box(roof, 26, 1.6, 13, s * 24, 12.6, -3); for (let i = 0; i < 6; i++) box(white, .9, 11.4, .6, s * (12 + i * 4.8), .2, 4.7); }
    // высокий центральный зал с большим арочным окном
    const sh = new THREE.Shape(); sh.moveTo(-11.5, 0); sh.lineTo(11.5, 0); sh.lineTo(11.5, 17); sh.lineTo(-11.5, 17); sh.closePath(); const h = new THREE.Path(); h.moveTo(-7.5, .4); h.lineTo(-7.5, 7.4); h.absarc(0, 7.4, 7.5, Math.PI, 0, true); h.lineTo(7.5, .4); h.closePath(); sh.holes.push(h);
    put(new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 18 }), white, 0, .2, 6.6); box(wall, 23, 17, 16, 0, .2, -1.6, 11); box(pane, 15, 14.8, .3, 0, .4, 6.55, 6); box(white, 24.4, 1, 18.6, 0, 17.2, -1);
    // часовая башня
    box(wall, 7, 8, 7, 0, 18, 1, 11); box(white, 8, .7, 8, 0, 26, 1); const spire = put(new THREE.ConeGeometry(5, 6, 4), roof, 0, 29.7, 1); spire.rotation.y = Math.PI / 4; cyl(white, .06, .12, 4, 0, 32.6, 1, 6);
    const face = skin(canvasTex(128, 128, (c) => { c.fillStyle = '#efdcb4'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#fffdf5'; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.fill(); c.lineWidth = 7; c.strokeStyle = '#24323c'; c.stroke(); c.fillStyle = '#24323c'; for (let i = 0; i < 12; i++) { c.save(); c.translate(64, 64); c.rotate(i * Math.PI / 6); c.fillRect(-2.5, -48, 5, 11); c.restore(); } c.lineCap = 'round'; c.beginPath(); c.moveTo(64, 64); c.lineTo(40, 48); c.moveTo(64, 64); c.lineTo(88, 30); c.stroke(); }), {}, 1);
    put(new THREE.PlaneGeometry(5, 5), face, 0, 22, 4.56); for (const s of [-1, 1]) put(new THREE.PlaneGeometry(5, 5), face, s * 3.56, 22, 1).rotation.y = s * Math.PI / 2;
    box(dark, 20, 2.4, .5, 0, 14.4, 7.8); put(new THREE.PlaneGeometry(19, 2), sign('АСТАНА · ВОКЗАЛ', '#ffffff'), 0, 15.6, 8.12);
    box(white, 16, .5, 5, 0, 4.6, 9.6); for (const x of [-7, -2.4, 2.4, 7]) cyl(white, .24, .28, 4.5, x, .2, 11.6, 8);
    g.userData = { h: 35, name: 'ЕСКІ ВОКЗАЛ', ru: 'Старый вокзал · правый берег' };
    return g;
  }

  // ---------- Правый берег: набережная Есиля и парк с колесом обозрения ----------
  function embankment() {
    const { g, put, box, cyl, rod, lawn, pad } = kit();
    const steel = paint({ color: 0xf5f7f8, metalness: .2, roughness: .4 }, .7), granite = paint({ color: 0xc9b9a6 }, .25), iron = paint({ color: 0x26353f }, .1), lamp = paint({ color: 0xfff0c2, emissive: 0xffd98a, emissiveIntensity: .4 }, 1.3), water = paint({ color: 0x3f8fb8, roughness: .12, metalness: .3 }, .25);
    const cols = [0xe23b36, 0xf2b52b, 0x24a9d8, 0x3fae5a, 0xf2f4f6].map((c) => paint({ color: c }, .8));
    pad(92, 3, 17, 0xd9cbb8); box(water, 92, .3, 22, 0, .02, -24); lawn(92, 15, 0, -5);
    // колесо стоит плоскостью поперёк улицы — бегущий видит его целиком
    const R = 17, cy = 20.5, cz = -4, X = 6;
    for (const dx of [-1.3, 1.3]) { put(new THREE.TorusGeometry(R, .3, 7, 56), steel, X + dx, cy, cz).rotation.y = Math.PI / 2; put(new THREE.TorusGeometry(R * .55, .16, 6, 40), steel, X + dx, cy, cz).rotation.y = Math.PI / 2; }
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, y = Math.sin(a), z = Math.cos(a); for (const dx of [-1.3, 1.3]) rod(steel, V(X, cy, cz), V(X + dx, cy + y * R, cz + z * R), .1); rod(steel, V(X - 1.3, cy + y * R, cz + z * R), V(X + 1.3, cy + y * R, cz + z * R), .13); const c = cols[i % 5]; cyl(c, 1, .8, 1.7, X, cy + y * R - 2.4, cz + z * R, 10); put(new THREE.ConeGeometry(1.25, .8, 10), steel, X, cy + y * R - .3, cz + z * R); }
    for (const dx of [-2.6, 2.6]) for (const s of [-1, 1]) rod(steel, V(X + dx * 1.5, .2, cz + s * 8.5), V(X + dx * .6, cy, cz), .42); cyl(cols[2], 1.6, 1.6, 4.4, X, cy - 2.2, cz, 16).rotation.z = Math.PI / 2;
    // балюстрада, фонари, скамьи, беседка-ротонда и катер
    for (const z of [-12.4]) { box(granite, 92, .4, .8, 0, 1.5, z); for (let i = 0; i < 46; i++) cyl(granite, .2, .28, 1.3, -45 + i * 2, .2, z, 6); }
    for (let i = 0; i < 6; i++) { const x = -40 + i * 16; cyl(iron, .09, .15, 4.6, x, .2, 12, 6); for (const s of [-1, 1]) put(new THREE.SphereGeometry(.4, 10, 8), lamp, x + s * .7, 5, 12); box(iron, 1.7, .1, .1, x, 4.7, 12); if (i % 2) { box(paint({ color: 0xa9643a }, .2), 3.4, .16, .8, x + 5, .75, 11); box(iron, .16, .7, .7, x + 3.7, .1, 11); box(iron, .16, .7, .7, x + 6.3, .1, 11); } }
    cyl(granite, 5, 5.3, .7, -26, .1, -3, 20); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; cyl(steel, .3, .34, 5, -26 + Math.cos(a) * 4, .8, -3 + Math.sin(a) * 4, 8); } cyl(steel, 4.9, 4.9, .6, -26, 5.8, -3, 20); put(new THREE.SphereGeometry(4.5, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), paint({ color: 0x2f9d94 }, .5), -26, 6.4, -3);
    box(cols[4], 13, 1.5, 4, 28, .2, -22); box(cols[2], 9, 1.7, 3.2, 27, 1.7, -22); box(cols[4], 10, .24, 3.8, 27, 3.4, -22);
    g.userData = { h: 40, name: 'ЕСІЛ ЖАҒАЛАУЫ', ru: 'Набережная и парк · правый берег' };
    return g;
  }
  return { astanaOpera, barysArena, astanaArena, nurlyZhol, ministries, grandMosque, emeraldTowers, oldStation, embankment };
}
