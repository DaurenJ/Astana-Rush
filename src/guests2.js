// Гости Астаны, вторая очередь: Қызылорда, Екібастұз, Көкшетау, Өскемен. Собраны по фотографиям.
// Местные оси как в guests.js: +z — навстречу курьеру, −x — к дороге. Инструменты приходят из guests.js.
import * as THREE from 'three';

export function moreGuests({ kit, paint, skin, season, ground, leaves, canvasTex, rod }) {
  // повторяемая «случайность»: камни одинаковы при каждой загрузке
  const hash = (a, b, c, s) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + s * 53.3) * 43758.5453; return v - Math.floor(v); };
  // окатанная плита гранита: многогранник со сбитыми краями, совпадающие вершины двигаются вместе
  function slab(w, h, d, seed) {
    const g0 = new THREE.CylinderGeometry(.5, .5, 1, 9, 3), p = g0.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), a = Math.round(X * 20), b = Math.round(Y * 20), c = Math.round(Z * 20);
      const k = (Math.abs(Y) > .4 ? .84 : 1) * (.86 + .28 * hash(a, b, c, seed));
      p.setXYZ(i, X * k * w, (Math.abs(Y) > .4 ? Y : Y * 1.5) * h * (.94 + .12 * hash(c, a, b, seed)), Z * k * d);
    }
    const g = g0.toNonIndexed(); g.computeVertexNormals(); return g;
  }

  // ---------- Қызылорда: мемориал Қорқыт ата ----------
  // Четыре восьмиметровые стелы стоят спинами друг к другу. Каждая — кобыз: каменный столб, сверху
  // чаша с отверстиями, в которых гудит степной ветер. Вокруг ступени амфитеатра и каменные шатры.
  function kyzylorda() {
    const root = new THREE.Group(), r = kit(root), g = new THREE.Group(), { cyl, put } = kit(g);
    g.rotation.y = -.34; root.add(g);
    const tiles = canvasTex(256, 512, (x, w, h) => {
      x.fillStyle = '#8f5a4a'; x.fillRect(0, 0, w, h);
      for (let q = 0; q < 16; q++) for (let c = 0; c < 4; c++) { x.fillStyle = ['#b4735e', '#a96a56', '#bb7d68', '#a2634f', '#b06f5b'][(q * 3 + c * 7) % 5]; x.fillRect(c * 64 - (q % 2) * 32 + 1, q * 32 + 1, 62, 30); x.fillRect(224, q * 32 + 1, 32, 30); }
    });
    tiles.repeat.set(.16, .08);
    const stone = skin(tiles, { roughness: .8 }, .4), inner = paint({ color: 0x9a5c48, roughness: .85, side: THREE.DoubleSide }, .45), hole = paint({ color: 0x1d1210, roughness: 1 }, .05), pipe = paint({ color: 0xc9a45a, roughness: .4, metalness: .5 }, .4);
    const sand = paint({ color: 0xd9c6a0, roughness: .95 }, .2), sand2 = paint({ color: 0xc4ae86, roughness: .95 }, .2), pave = season(0xd8c7a4, 0xe9eef2), red = paint({ color: 0x9b5d55, roughness: .9 }, .15), rail = paint({ color: 0xdfe4e8, roughness: .3, metalness: .6 }, .3);
    r.cyl(19.4, 19.7, .34, 56, pave, 0, .15, 0);
    for (let i = 0; i < 4; i++) cyl(15.6 - i * 1.7, 15.6 - i * 1.7, .62, 56, i % 2 ? sand2 : sand, 0, .6 + i * .62, 0);
    cyl(8.9, 8.9, .5, 56, red, 0, 3, 0);
    const Y = 3.2, W = 6, C = 2.75;
    for (let k = 0; k < 4; k++) {
      const F = new THREE.Group(); F.position.y = Y; F.rotation.y = k * Math.PI / 2; g.add(F);
      const s = new THREE.Shape(); s.moveTo(-C, 0); s.lineTo(C, 0); s.lineTo(C, 15.4); s.lineTo(W, 19.2); s.lineTo(W, 23.4); s.lineTo(0, 29); s.lineTo(-W, 23.4); s.lineTo(-W, 19.2); s.lineTo(-C, 15.4); s.closePath();
      const e = new THREE.Path(); e.moveTo(0, 17.2); e.bezierCurveTo(2.4, 17.6, 4.7, 19.9, 4.5, 21.6); e.quadraticCurveTo(3.2, 24.2, 0, 26.6); e.quadraticCurveTo(-3.2, 24.2, -4.5, 21.6); e.bezierCurveTo(-4.7, 19.9, -2.4, 17.6, 0, 17.2); s.holes.push(e);
      put(new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelThickness: .22, bevelSize: .2, bevelSegments: 1, curveSegments: 9 }), stone, 0, 0, W - 1.5, 0, F);
      // чаша, ребро на столбе и трубочки, через которые поёт ветер
      const bowl = put(new THREE.SphereGeometry(1, 22, 12, Math.PI, Math.PI), inner, 0, 21.6, W - .5, 0, F); bowl.scale.set(4.75, 5.1, 2.5);
      const rib = put(new THREE.CylinderGeometry(1.15, 1.35, 16.4, 4), stone, 0, 8.2, W - .1, Math.PI / 4, F); rib.scale.z = .8;
      put(new THREE.SphereGeometry(1, 14, 8), hole, 0, 20.6, W - 2.85, 0, F).scale.set(.95, .95, .3);
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, o = put(new THREE.CylinderGeometry(.15, .15, .7, 6), pipe, Math.cos(a) * 1.55, 20.6 + Math.sin(a) * 1.55, W - 2.65, 0, F); o.rotation.x = Math.PI / 2; }
    }
    // ограда площадки
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; if (i % 7 === 0) continue; cyl(.07, .07, 1.3, 5, rail, Math.cos(a) * 9.9, 3.1, Math.sin(a) * 9.9); }
    for (const y of [3.3, 3.75]) for (let k = 0; k < 4; k++) { const o = put(new THREE.TorusGeometry(9.9, .06, 4, 14, Math.PI / 2 - .44), rail, 0, y, 0); o.rotation.set(Math.PI / 2, 0, k * Math.PI / 2 + .22); }
    // каменный шатёр с рёбрами и ступенчатая пирамида
    const tent = (x, z, k) => { r.cyl(1.9 * k, 6 * k, 7.6 * k, 16, sand, x, 3.8 * k, z); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; rod(r.put, rail, [x + Math.cos(a) * 1.9 * k, 7.6 * k, z + Math.sin(a) * 1.9 * k], [x, 11 * k, z], .11); } r.cyl(2 * k, 2 * k, .3, 16, sand2, x, 7.6 * k, z); };
    tent(27, -13, 1); tent(45, -30, 1.25);
    for (let i = 0; i < 5; i++) r.box(9 - i * 1.7, 1, 9 - i * 1.7, i % 2 ? sand2 : sand, 14, .6 + i, -27, .4); r.put(new THREE.ConeGeometry(1.7, 4, 4), sand, 14, 7.4, -27, .4 + Math.PI / 4);
    // сухая степь и пучки полыни
    const steppe = season(0xc9ae72, 0xf0f4f7), sage = season(0x9aa36b, 0xe6edf1, { flatShading: true });
    r.cyl(44, 46, .28, 40, steppe, 38, .12, -14);
    for (let i = 0; i < 34; i++) { const a = hash(i, 1, 2, 3) * 6.3, d = 21 + hash(i, 4, 5, 6) * 30, x = Math.abs(Math.cos(a)) * d - 2, z = Math.sin(a) * d - 6; r.put(new THREE.IcosahedronGeometry(.55 + hash(i, 7, 8, 9) * .5, 0), sage, x, .45, z, i).scale.y = .7; }
    root.userData = { h: 33, name: 'ҚЫЗЫЛОРДА', ru: 'Мемориал Коркыт ата' };
    return root;
  }

  // ---------- Екібастұз: ГРЭС-2 и самая высокая в мире дымовая труба, 420 м ----------
  function ekibastuz() {
    const root = new THREE.Group(), r = kit(root), { box, cyl, put } = r;
    const H = 84, R0 = 6.2, R1 = 2.1, rad = (k) => R1 + (R0 - R1) * Math.pow(1 - k, 1.25);
    const conc = skin(canvasTex(128, 512, (x, w, h) => {
      x.fillStyle = '#b9b3a8'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 64; i++) { x.fillStyle = i % 2 ? 'rgba(90,84,76,.16)' : 'rgba(255,255,255,.1)'; x.fillRect(0, i * 8, w, 2); }
      for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(70,64,58,.07)'; x.fillRect((i * 37) % w, 0, 5, h); }
    }, 3, 3), { roughness: .95 }, .3);
    const white = paint({ color: 0xf6f3ee, roughness: .8 }, .4), brown = paint({ color: 0xa3283a, roughness: .8 }, .4), iron = paint({ color: 0x4c545c, roughness: .6, metalness: .3 }, .2), beacon = paint({ color: 0xff4a35, emissive: 0xff2a18, emissiveIntensity: 1 }, 1);
    const T = new THREE.Group(); T.position.set(4, 0, -4); root.add(T);
    const pts = []; for (let i = 0; i <= 16; i++) pts.push(new THREE.Vector2(rad(i / 16), H * i / 16));
    put(new THREE.LatheGeometry(pts, 32), conc, 0, 0, 0, 0, T);
    const ring = (y, h, m, e = .06) => put(new THREE.CylinderGeometry(rad((y + h) / H) + e, rad(y / H) + e, h, 32, 1, true), m, 0, y + h / 2, 0, 0, T);
    for (let i = 0; i < 8; i++) { const y = 15.5 + i * 8.6, h = 1.5 - i * .06; ring(y, h, brown); ring(y + h, h, white); ring(y + h * 2, h, brown); if (!i) { ring(y + h * 3, h, white); ring(y + h * 4, h, brown); } }
    for (let i = 0; i < 4; i++) {                                   // площадки с красными огнями
      const y = 26 + i * 18.6, q = rad(y / H); put(new THREE.CylinderGeometry(q + .8, q + .5, .35, 28), iron, 0, y, 0, 0, T); put(new THREE.TorusGeometry(q + .78, .06, 4, 28), iron, 0, y + 1, 0, 0, T).rotation.x = Math.PI / 2;
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .5; put(new THREE.SphereGeometry(.34, 8, 6), beacon, Math.cos(a) * (q + .8), y + .5, Math.sin(a) * (q + .8), 0, T); }
    }
    put(new THREE.CylinderGeometry(R1 + .35, R1 + .2, 1.6, 28), iron, 0, H, 0, 0, T); put(new THREE.BoxGeometry(3, 5, 1), iron, 0, 2.5, R0 - .3, 0, T);
    for (let i = 0; i < 26; i++) rod((...a) => put(...a.slice(0, 5), 0, T), iron, [-rad(i / 26) - .3, H * i / 26, 1], [-rad((i + 1) / 26) - .3, H * (i + 1) / 26, 1], .1);
    // пар уносит ветром в сторону от дороги
    const steam = paint({ color: 0xffffff, roughness: 1, emissive: 0xcfdbe6, emissiveIntensity: .35 }, .3);
    for (let i = 0; i < 15; i++) { const k = i / 14, o = put(new THREE.IcosahedronGeometry(1, 2), steam, 1.2 + k * 34, H + 2.4 + Math.sqrt(k) * 6 + Math.sin(i * 2.3) * 1.3 * k, Math.cos(i * 1.7) * 2 * k, i, T), s = 1.6 + k * 3.6 + hash(i, 1, 1, 1) * 1.2; o.scale.set(s * 1.25, s, s); }
    // корпуса станции: бирюзовый профлист, тёмный котельный цех, красные леса
    const sheet = (a, b, win) => canvasTex(256, 256, (x, w, h) => { for (let i = 0; i < 32; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(i * 8, 0, 8, h); } x.fillStyle = 'rgba(20,40,50,.22)'; for (let i = 1; i < 4; i++) x.fillRect(0, i * 64, w, 3); if (win) { x.fillStyle = win; for (let i = 0; i < 8; i++) x.fillRect(i * 32 + 5, 176, 22, 40); } }, 2, 1);
    const teal = skin(sheet('#4fa3a8', '#6cbabd', '#cfeaf0'), { roughness: .6 }, .4), dark = skin(sheet('#5d6870', '#6f7a82', '#ffd98a'), { roughness: .6 }, .4), pale = skin(sheet('#c9d2d6', '#dbe2e5', '#5f8ba3'), { roughness: .7 }, .35), red = paint({ color: 0xc2392f, roughness: .55 }, .35), blue = paint({ color: 0x2f7fb5, roughness: .5 }, .35);
    box(26, 19, 17, teal, 33, 9.5, -30); box(27, .8, 18, iron, 33, 19.3, -30); box(18, 21, 17, dark, 56, 10.5, -30); box(19, .8, 18, iron, 56, 21.3, -30);
    box(62, 8, 11, pale, 44, 4, -17); box(63, .6, 12, blue, 44, 8.2, -17); box(15, 13, 13, teal, 74, 6.5, -28);
    for (let i = 0; i < 4; i++) { cyl(1, 1, 7, 12, i % 2 ? white : iron, 24 + i * 6, 22.5, -32); cyl(1.15, 1.15, .4, 12, red, 24 + i * 6, 26, -32); }
    for (const x of [46.4, 65.6]) for (const z of [-21, -38]) box(.7, 24, .7, red, x, 12, z); for (let i = 1; i < 4; i++) { box(.5, .5, 17, red, 46.4, i * 6, -29.5); box(19, .5, .5, red, 56, i * 6, -21); }
    // газоход от цеха к трубе и угольная галерея
    const duct = box(20, 4, 4, iron, 14, 9, -20, .85); duct.rotation.z = 0; for (const [x, z] of [[9, -13], [18, -24]]) box(1, 8, 1, iron, x, 4, z);
    const gal = box(30, 2.8, 2.8, blue, 27, 9, 4); gal.rotation.z = .36; for (const [x, h] of [[18, 5], [27, 8.2], [36, 11.5]]) box(.6, h, .6, iron, x, h / 2, 4);
    const coal = season(0x2b2d31, 0x868d95, { flatShading: true }); for (const [x, z, q, h] of [[14, 9, 5, 4], [21, 13, 6, 5], [28, 15, 5, 4]]) put(new THREE.ConeGeometry(q, h, 11, 2), coal, x, h / 2, z, x);
    // краны и линия электропередачи
    for (const [x, z, a] of [[44, -32, .7], [66, -34, -.9]]) { rod(put, red, [x, 20, z], [x + a * 12, 37, z], .3); rod(put, iron, [x + a * 12, 37, z], [x + a * 12, 27, z], .07); rod(put, iron, [x + a * 12, 37, z], [x - a * 5, 22, z], .07); }
    const mast = (x, z, h) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(put, iron, [x + sx * 1.7, 0, z + sz * 1.7], [x, h, z], .14); for (const [y, w] of [[h * .66, 5], [h * .82, 3.8]]) { box(w * 2, .25, .25, iron, x, y, z); for (const s of [-1, 1]) cyl(.18, .18, 1.2, 6, white, x + s * w, y - .7, z); } for (let i = 1; i < 5; i++) { const q = 1.7 * (1 - i / 6); box(q * 2, .14, .14, iron, x, h * i / 6, z + q); } };
    mast(19, 30, 21); mast(19, -56, 21);
    for (const [w, y] of [[5, 12.6], [3.8, 16]]) for (const s of [-1, 1]) { const f = (k) => [19 + s * w, y - 14 * k * (1 - k) * .55, 30 - 86 * k]; for (let i = 0; i < 6; i++) rod(put, iron, f(i / 6), f((i + 1) / 6), .05); }
    const steppe = season(0xc6b277, 0xf0f4f7); cyl(56, 57, .28, 44, steppe, 42, .12, -12); cyl(9.6, 10, .5, 36, paint({ color: 0xaaa79f, roughness: 1 }), 4, .3, -4);
    root.userData = { h: 92, name: 'ЕКІБАСТҰЗ', ru: 'Труба ГРЭС-2, 420 м' };
    return root;
  }

  // ---------- Көкшетау: Бурабай — скала Жұмбақтас в озере и гора Оқжетпес ----------
  function kokshetau() {
    const root = new THREE.Group(), r = kit(root), { put, cyl } = r;
    const rock = [paint({ color: 0xa99a8b, roughness: .95 }, .3), paint({ color: 0x94867a, roughness: .95 }, .28), paint({ color: 0xb9a794, roughness: .95 }, .3)], snowy = season(0xa39485, 0xe9f0f5), snowy2 = season(0x9a9693, 0xe9f0f5);
    const water = season(0x2f86ad, 0xe4eff6, { roughness: .18, metalness: .15 }), beach = season(0xd9c79c, 0xf2f6f9);
    cyl(23.5, 24, .3, 56, beach, 0, .12, 0); cyl(22.3, 22.3, .36, 56, water, 0, .16, 0);
    const foam = season(0x7fc0d8, 0xffffff, { roughness: .3 }); for (const [x, z, w] of [[-9, 13, 6], [4, 17, 8], [12, 11, 5], [-15, 4, 5], [16, 3, 4], [-3, 20, 5]]) r.box(w, .04, .28, foam, x, .37, z);
    // загадка-камень: широкое слоистое основание, тонкая шея, голова сфинкса
    const S = new THREE.Group(); S.rotation.y = -.25; S.scale.setScalar(1.18); root.add(S); let n = 0;
    const st = (x, y, z, w, h, d, m) => put(slab(w, h, d, ++n * 1.7), m || rock[n % 3], x, y, z, hash(n, 3, 1, 7) * .7 - .35, S);
    for (const a of [[-1, .8, 0, 25, 2.2, 13], [3, 2.4, -.3, 20, 2, 11.5], [-5.5, 2.5, .8, 12, 2.1, 10], [9.5, 2.2, .6, 8.5, 1.9, 9], [-3, 4.3, 0, 15.5, 2.1, 9.6], [6, 4.1, -.4, 10, 1.8, 8.5], [-4, 6.2, -.1, 12.6, 2.1, 8.6], [4, 5.8, .1, 7, 1.6, 7], [-4.2, 8, 0, 10, 1.9, 7.6], [1.6, 7.2, .3, 4.6, 1.5, 5]]) st(...a);
    for (const a of [[-4.1, 9.7, 0, 6.9, 1.8, 6], [-3.9, 11.2, .1, 6, 1.6, 5.4], [-4.4, 12.8, .1, 8.6, 1.9, 6.6], [-4.7, 14.5, .1, 9.8, 1.9, 7.2], [-4.2, 16.2, 0, 9, 1.8, 6.8], [-3.6, 17.7, -.1, 6.6, 1.5, 5.4], [-7.6, 15.6, .6, 3.4, 1.5, 3.6]]) st(...a);
    put(slab(5, .8, 4.2, 91), snowy, -3.4, 18.6, 0, .3, S); put(slab(6, .5, 5, 92), snowy, 7.4, 5.1, 0, .2, S);
    // сосёнки прямо на камнях
    const pine = season(0x2f6b41, 0xc9dbe0, { flatShading: true }), trunk = paint({ color: 0x9a5f3a, roughness: 1 });
    const tree = (x, y, z, h, to = root) => { put(new THREE.CylinderGeometry(.14, .22, h * .4, 5), trunk, x, y + h * .2, z, 0, to); for (let i = 0; i < 3; i++) put(new THREE.ConeGeometry(h * (.24 - i * .05), h * .36, 7), pine, x, y + h * (.45 + i * .2), z, i + x, to); };
    tree(10.4, 3, .6, 4.2, S); tree(3.4, 7.6, -.6, 3.4, S); tree(-10.6, 3.2, 1.2, 3.2, S);
    // Оқжетпес: гранитные ступени над сосновым лесом
    const M = new THREE.Group(); M.position.set(41, 0, -47); root.add(M);
    const far = [paint({ color: 0x8d8a88, roughness: .95 }, .25), paint({ color: 0x7d7b7c, roughness: .95 }, .25)];
    const wood = season(0x3d7a48, 0xd3e1e6, { flatShading: true });
    { const c = new THREE.ConeGeometry(40, 27, 22, 5), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const k = .9 + .22 * hash(Math.round(p.getX(i)), Math.round(p.getY(i)), Math.round(p.getZ(i)), 5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * .6); } c.computeVertexNormals(); put(c, wood, 0, 13, 0, 0, M); }
    for (let i = 0; i < 10; i++) { const k = i / 9, y = 11 + k * 32, w = 33 * Math.pow(1 - k, .8) + 7; for (const s of k > .75 ? [0] : [-1, 1]) put(slab(w * (s ? .66 : 1), 4.7, w * .62, 100 + i * 3 + s), i % 3 === 2 ? snowy2 : far[i % 3], s * w * .24 + 2.6 * Math.sin(i * 1.3) + k * 2, y, hash(i, s, 2, 2) * 2, hash(i, s, 1, 4), M); }
    // лес по берегу
    for (let i = 0; i < 62; i++) { const a = -2.75 + i / 61 * 2.55, d = 26 + (i % 4) * 4.6 + hash(i, 1, 2, 9) * 2.5; const x = Math.cos(a) * d + 5, z = Math.sin(a) * d; if (x > -13) tree(x, 0, z, 7.5 + hash(i, 2, 3, 9) * 5); }
    // дальние сопки
    const hill = season(0x5b8f72, 0xdbe7ee); for (const [x, z, a, b] of [[74, -56, 46, 25], [108, -46, 44, 32], [20, -62, 30, 12]]) { const o = put(new THREE.SphereGeometry(1, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2), hill, x, 0, z); o.scale.set(a, b, a * .42); }
    // лодка
    const boat = paint({ color: 0x2d74c4, roughness: .5 }, .35), wh = paint({ color: 0xf4f1ea, roughness: .6 }, .35);
    const B = new THREE.Group(); B.position.set(-9.5, .3, 14.5); B.rotation.y = .7; root.add(B); const hull = put(new THREE.CylinderGeometry(.8, .5, .8, 14), boat, 0, .45, 0, 0, B); hull.scale.x = 3.2; const rim = put(new THREE.CylinderGeometry(.85, .85, .12, 14), wh, 0, .92, 0, 0, B); rim.scale.x = 3.2;
    root.userData = { h: 48, name: 'КӨКШЕТАУ', ru: 'Скала Жумбактас, Бурабай' };
    return root;
  }

  // ---------- Өскемен: драматический театр, бывший Народный дом ----------
  // Красный кирпич с белыми наличниками, три арочные двери, полукруглое окно и фронтон с круглым проёмом.
  function oskemen() {
    const root = new THREE.Group(), r = kit(root), g = new THREE.Group(), { box, cyl, put } = kit(g);
    g.rotation.y = -.5; g.position.set(3, 0, -4); g.scale.setScalar(1.12); root.add(g);
    const RED = '#a02a2c', WH = '#f6f1ea', K = 44;
    const face = (W, H, draw) => canvasTex(Math.round(W * K), Math.round(H * K), (x, w, h) => {
      x.fillStyle = RED; x.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 9) { x.fillStyle = 'rgba(60,8,10,.28)'; x.fillRect(0, y, w, 1.6); x.fillStyle = 'rgba(255,150,130,.07)'; for (let i = (y / 9) % 2 * 12; i < w; i += 24) x.fillRect(i, y + 2, 11, 6); }
      x.scale(K, -K); x.translate(0, -H); draw(x);                 // дальше — в метрах, y вверх
    });
    const arch = (x, X, y, w, h, k = 0) => { x.beginPath(); x.moveTo(X - w / 2 - k, y - k * .4); x.lineTo(X - w / 2 - k, y + h - w / 2); x.arc(X, y + h - w / 2, w / 2 + k, Math.PI, 0, true); x.lineTo(X + w / 2 + k, y - k * .4); x.closePath(); x.fill(); };
    const teeth = (x, W, y) => { x.fillStyle = WH; x.fillRect(0, y + .32, W, .16); for (let i = 0; i < W / .42; i++) x.fillRect(i * .42 + .08, y, .24, .32); };
    const win = (x, X, y, w, h, brow = true) => {
      x.fillStyle = WH; if (brow) { x.save(); x.beginPath(); x.rect(X - w, y + h * .42, w * 2, h); x.clip(); arch(x, X, y, w, h, .34); x.restore(); x.fillRect(X - w / 2 - .5, y + h * .42, .36, .28); x.fillRect(X + w / 2 + .14, y + h * .42, .36, .28); x.fillRect(X - .16, y + h + .2, .32, .36); }
      x.fillStyle = '#4b1518'; arch(x, X, y, w, h); x.fillStyle = '#ffdf9c'; arch(x, X, y + .1, w - .22, h - .2); x.fillStyle = 'rgba(70,96,112,.55)'; arch(x, X, y + .1, w - .22, h - .2);
      x.fillStyle = '#4b1518'; x.fillRect(X - .05, y, .1, h); for (const k of [.36, .68]) x.fillRect(X - w / 2, y + h * k, w, .1); x.fillStyle = WH; x.fillRect(X - w / 2 - .25, y - .22, w + .5, .18);
    };
    const CW = 17.6, CH = 14.4, WW = 10.2, WH2 = 12.6;
    const center = face(CW, CH, (x) => {
      teeth(x, CW, 6.45); teeth(x, CW, 13.3); x.fillRect(0, 12.5, CW, .1);
      for (const X of [3.3, 8.8, 14.3]) {                          // двери
        const w = X === 8.8 ? 2.8 : 3; x.fillStyle = WH; arch(x, X, 0, w, 5.5, .42); x.fillStyle = '#8c4a1e'; arch(x, X, 0, w, 5.5); x.fillStyle = '#b9682d'; for (const s of [-1, 1]) x.fillRect(X + (s > 0 ? .08 : -w / 2 + .12), .1, w / 2 - .2, 3.7);
        x.fillStyle = '#ffe0a0'; for (const s of [-1, 1]) x.fillRect(X + s * w / 4 - .36, 1.5, .72, 2); x.beginPath(); x.arc(X, 4, w / 2 - .22, 0, Math.PI); x.fill(); x.fillStyle = '#7a3d18'; for (let i = 1; i < 6; i++) { x.save(); x.translate(X, 4); x.rotate(i * Math.PI / 6); x.fillRect(0, -.05, w / 2, .1); x.restore(); } x.fillRect(X - w / 2, 3.86, w, .16); x.fillRect(X - .05, 0, .1, 3.9);
      }
      x.fillStyle = WH; x.fillRect(6.4, 7.1, 4.8, .3);              // большое полукруглое окно
      x.beginPath(); x.arc(8.8, 7.7, 2.95, 0, Math.PI); x.fill(); x.fillStyle = '#5a1a1c'; x.beginPath(); x.arc(8.8, 7.7, 2.3, 0, Math.PI); x.fill(); x.fillStyle = '#ffdf9c'; x.beginPath(); x.arc(8.8, 7.8, 2.12, 0, Math.PI); x.fill(); x.fillStyle = 'rgba(70,96,112,.5)'; x.beginPath(); x.arc(8.8, 7.8, 2.12, 0, Math.PI); x.fill();
      x.fillStyle = '#4b1518'; for (let i = 1; i < 8; i++) { x.save(); x.translate(8.8, 7.8); x.rotate(i * Math.PI / 8); x.fillRect(0, -.05, 2.2, .1); x.restore(); } x.beginPath(); x.arc(8.8, 7.8, .7, 0, Math.PI); x.fill();
      x.fillStyle = WH; x.fillRect(8.5, 10.4, .6, 1.2); for (const X of [6.7, 10.9]) { x.beginPath(); x.arc(X, 11.2, .74, 0, 7); x.fill(); x.fillStyle = '#c9c2b8'; x.beginPath(); x.arc(X, 11.2, .5, 0, 7); x.fill(); x.fillStyle = WH; }
      for (const X of [2.5, 4.3, 13.3, 15.1]) win(x, X, 8.7, 1.05, 3);
    });
    const wing = face(WW, WH2, (x) => { teeth(x, WW, 6.1); teeth(x, WW, 11.6); for (const X of [3.1, 7.1]) { win(x, X, 1.6, 1.7, 3.1); win(x, X, 7.4, 1.6, 3.4); } });
    const side = face(12, WH2, (x) => { teeth(x, 12, 6.1); teeth(x, 12, 11.6); for (const X of [2.2, 6, 9.8]) { win(x, X, 1.6, 1.6, 3.1); win(x, X, 7.4, 1.5, 3.4); } });
    const cM = skin(center, { roughness: .85 }, .5), wM = skin(wing, { roughness: .85 }, .5), sM = skin(side, { roughness: .85 }, .5), white = paint({ color: 0xf4efe7, roughness: .8 }, .4), red = paint({ color: 0x9c2a2c, roughness: .85 }, .35), roof = season(0xa8323a, 0xf2f6f9), stone = paint({ color: 0xc9c6c0, roughness: .8 }), iron = paint({ color: 0x24282d, roughness: .5, metalness: .4 }, .2);
    const glow = paint({ color: 0xfff0c4, emissive: 0xffce73, emissiveIntensity: .8 }, .9);
    // объёмы
    box(CW - .1, CH, 15, red, 0, CH / 2, -7.6); put(new THREE.PlaneGeometry(CW, CH), cM, 0, CH / 2, .02);
    for (const s of [-1, 1]) {
      const X = s * (CW / 2 + WW / 2); box(WW - .1, WH2, 12, red, X, WH2 / 2, -7.6); put(new THREE.PlaneGeometry(WW, WH2), wM, X, WH2 / 2, -1.55); put(new THREE.PlaneGeometry(12, WH2), sM, s * (CW / 2 + WW + .02), WH2 / 2, -7.6, s * Math.PI / 2);
      box(WW + .5, .5, 12.9, white, X + s * .1, WH2 + .1, -7.6); box(WW + .2, .3, 12.5, white, X, 7, -7.5); box(WW - .4, 1.2, 11.2, roof, X, WH2 + .8, -7.8); box(WW + .3, .8, 12.4, stone, X, .4, -7.6);
      // зубчатый парапет над крылом
      const P = X - s * .4; box(5.4, 1.1, .8, red, P, WH2 + 1.1, -1.9); for (const q of [-2.5, 2.5]) { box(1.1, 2.3, 1.1, red, P + q, WH2 + 1.5, -1.9); box(1.6, .45, 1.6, white, P + q, WH2 + 2.8, -1.9); } for (let i = 0; i < 5; i++) box(.55, .6, .85, white, P - 1.6 + i * .8, WH2 + 1.9, -1.9); box(4, .3, .95, white, P, WH2 + 1.55, -1.9);
      for (const q of [.5, WW - .5]) { box(.95, WH2, .5, white, s * (CW / 2 + q), WH2 / 2, -1.5); box(1.3, .5, .8, white, s * (CW / 2 + q), 6.6, -1.5); }
      // столбики по углам центральной части
      box(1.2, 2.2, 1.2, red, s * (CW / 2 - .7), CH + 1.4, -.8); box(1.7, .5, 1.7, white, s * (CW / 2 - .7), CH + 2.6, -.8); box(1.2, .4, 1.2, white, s * (CW / 2 - .7), CH + 3, -.8);
    }
    for (const X of [-8.35, -2.95, 2.95, 8.35]) { cyl(.5, .55, 5.6, 14, white, X, 3.9, .35); box(1.6, 1.2, 1.5, stone, X, .6, .3); box(1.3, .5, 1.2, white, X, 6.7, .3); box(.95, 6, .45, white, X, 10.1, .2); box(1.25, .4, .7, white, X, 13.1, .2); }
    box(CW + .8, .45, 1.5, white, 0, 7.2, .3); box(CW + .6, .22, 1.8, roof, 0, 7.5, .3); box(CW + 1, .6, 16, white, 0, CH + .15, -7.3); box(CW - .6, 1.3, 14.4, roof, 0, CH + .9, -7.6); box(CW + 2, .5, 3.4, stone, 0, .25, 1.2);
    // фронтон с круглым проёмом
    const f = new THREE.Shape(); f.moveTo(-4.3, 0); f.lineTo(4.3, 0); f.lineTo(4.3, 1.9); f.lineTo(2.35, 2.1); f.absarc(0, 2, 2.35, 0, Math.PI, false); f.lineTo(-4.3, 1.9); f.closePath(); const o = new THREE.Path(); o.absarc(0, 2.1, 1.05, 0, Math.PI * 2, true); f.holes.push(o);
    put(new THREE.ExtrudeGeometry(f, { depth: .7, bevelEnabled: false, curveSegments: 14 }), red, 0, CH + .4, -.9);
    put(new THREE.TorusGeometry(1.2, .2, 6, 26), white, 0, CH + 2.5, -.15); put(new THREE.TorusGeometry(2.4, .22, 6, 22, Math.PI), white, 0, CH + 2.5, -.3);
    for (const s of [-1, 1]) { box(2, .32, 1, white, s * 3.3, CH + 2.4, -.5); box(1, 2.8, 1.1, red, s * 4.5, CH + 1.7, -.5); box(1.4, .4, 1.5, white, s * 4.5, CH + 3.2, -.5); box(.35, 2.4, .3, white, s * 4.5, CH + 1.7, .1); }
    for (let i = 0; i < 9; i++) { const a = (i + 1) / 10 * Math.PI; put(new THREE.SphereGeometry(.2, 6, 5), white, Math.cos(a) * 2.75, CH + 2.5 + Math.sin(a) * 2.75, -.3); } put(new THREE.ConeGeometry(.35, 1.4, 6), white, 0, CH + 5.9, -.3);
    // фонари на стене и вдоль площади
    for (const X of [-8.35, -2.95, 2.95, 8.35]) { box(.12, .12, 1, iron, X, 6.1, 1.3); cyl(.32, .2, .8, 6, glow, X, 5.4, 1.7); cyl(.05, .4, .35, 6, iron, X, 6, 1.7); }
    const pave = season(0xcfc7b8, 0xe9eef2); r.cyl(18.5, 18.8, .34, 48, pave, 0, .15, 3); r.cyl(40, 41, .28, 40, ground(), 24, .1, -10);
    for (const [x, z] of [[-9, 14], [1, 18], [11, 16]]) { r.cyl(.1, .17, 5.4, 8, iron, x, 2.8, z); r.box(1.9, .12, .12, iron, x, 5.2, z); for (const s of [-1, 1]) { r.put(new THREE.SphereGeometry(.38, 10, 8), glow, x + s * .9, 5.6, z); } }
    const leaf = leaves(), trunk = paint({ color: 0x6d5a48, roughness: 1 }), poplar = season(0x3f7a3e, 0xd8e6ec, { flatShading: true });
    for (let i = 0; i < 12; i++) r.tree(leaf, trunk, -8 + i * 5.6, -27 - (i % 3) * 4, 8 + i % 4);
    for (let i = 0; i < 7; i++) { const x = 27 + i * 4.2, z = 6 - i * 3; r.cyl(.2, .3, 2, 6, trunk, x, 1, z); r.put(new THREE.IcosahedronGeometry(1, 1), poplar, x, 7.4, z, i).scale.set(1.6, 6.2, 1.6); }
    // алтайские сопки за городом
    const hill = season(0x7fa07c, 0xe3ecf2); for (const [x, z, a, b] of [[34, -58, 44, 20], [84, -54, 48, 30], [120, -40, 40, 24]]) { const h = r.put(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), hill, x, 0, z); h.scale.set(a, b, a * .38); }
    root.userData = { h: 24, name: 'ӨСКЕМЕН', ru: 'Драматический театр, Усть-Каменогорск' };
    return root;
  }
  return { kyzylorda, ekibastuz, kokshetau, oskemen };
}
