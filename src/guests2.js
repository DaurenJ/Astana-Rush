// Гости Астаны, вторая очередь: Қызылорда, Екібастұз, Көкшетау, Өскемен, Петропавл, Қостанай, Орал, Жезқазған, Талдықорған, Қонаев. Собраны по фотографиям.
// Местные оси как в guests.js: +z — навстречу курьеру, −x — к дороге. Инструменты приходят из guests.js.
import * as THREE from 'three';
import { khanGeo } from './khanStatue.js';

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
  // ---------- Петропавл: резиденция Абылай-хана ----------
  // Длинный белый дом с бирюзовым нижним этажом, ступенчатый аттик с полукругом и гербом, парадная
  // лестница на второй этаж. Перед домом на валуне конный Абылай-хан, вокруг деревянные павильоны.
  function petropavl() {
    const root = new THREE.Group(), r = kit(root), g = new THREE.Group(), { box, cyl, put } = kit(g);
    g.rotation.y = -.5; g.position.set(13, 0, -17); g.scale.setScalar(1.18); root.add(g);
    const K = 44, WHITE = '#f5f4ef', TEAL = '#4fc3b0', CW = 17, WW = 13.1, H = 10.4, CH = 11;
    const arch = (x, X, y, w, h, k = 0) => { x.beginPath(); x.moveTo(X - w / 2 - k, y); x.lineTo(X - w / 2 - k, y + h - w / 2); x.arc(X, y + h - w / 2, w / 2 + k, Math.PI, 0, true); x.lineTo(X + w / 2 + k, y); x.closePath(); };
    const low = (x, X, y, w, h) => { x.beginPath(); x.moveTo(X - w / 2, y); x.lineTo(X - w / 2, y + h - .3); x.quadraticCurveTo(X, y + h + .3, X + w / 2, y + h - .3); x.lineTo(X + w / 2, y); x.closePath(); };
    const glass = (x, X, y, w, h) => { x.fill(); x.save(); x.clip(); x.fillStyle = '#ffe6ad'; x.fillRect(X - w, y, w * 2, h); x.fillStyle = 'rgba(52,76,96,.72)'; x.fillRect(X - w, y, w * 2, h); x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(X - w / 2, y + h * .5, w * .45, h * .4); x.fillStyle = '#fbfaf6'; x.fillRect(X - .06, y, .12, h); for (const k of [.34, .66]) x.fillRect(X - w / 2, y + h * k, w, .1); x.restore(); x.strokeStyle = '#fbfaf6'; x.lineWidth = .14; x.stroke(); };
    const face = (W, bays, top, blind, door) => canvasTex(Math.round(W * K), Math.round(top * K), (x, w, h) => {
      x.scale(K, -K); x.translate(0, -top); x.fillStyle = WHITE; x.fillRect(0, 0, W, top);
      x.fillStyle = TEAL; x.fillRect(0, .7, W, 3.5); x.fillStyle = 'rgba(12,84,78,.42)'; for (let i = 1; i < 7; i++) x.fillRect(0, .7 + i * .5, W, .06);
      x.fillStyle = '#a2563f'; x.fillRect(0, 0, W, .72); x.fillStyle = 'rgba(70,30,20,.4)'; for (let i = 0; i < W; i += .9) x.fillRect(i, 0, .04, .72);
      x.fillStyle = '#fff'; x.fillRect(0, 4.2, W, .62); x.fillStyle = 'rgba(90,96,100,.4)'; x.fillRect(0, 4.2, W, .07); x.fillRect(0, 4.5, W, .05); x.fillStyle = '#1f8f86'; x.fillRect(0, 4.78, W, .09);
      x.fillStyle = 'rgba(120,126,130,.28)'; for (const k of [.35, .6, .8]) x.fillRect(0, top - k, W, .06);
      bays.forEach((X, i) => {
        const no = blind?.includes(i);
        x.strokeStyle = 'rgba(128,134,138,.62)'; x.lineWidth = .09; arch(x, X, 5.6, 1.15, 3.35, .42); x.stroke();     // тонкая ниша вокруг окна
        x.fillStyle = 'rgba(128,134,138,.35)'; x.fillRect(X - .5, 4.9, .06, .9); x.fillRect(X + .44, 4.9, .06, .9);
        if (door && i === 2) { x.fillStyle = '#c98a3e'; arch(x, X, 4.95, 1.75, 4); x.fill(); x.fillStyle = '#7d5a2c'; arch(x, X, 5, 1.35, 3.7); x.fill(); x.fillStyle = '#ffe2a0'; arch(x, X, 5.2, 1.05, 3.4); x.fill(); x.fillStyle = 'rgba(96,120,108,.6)'; arch(x, X, 5.2, 1.05, 3.4); x.fill(); x.fillStyle = '#c98a3e'; x.fillRect(X - .7, 7.6, 1.4, .16); x.strokeStyle = '#e8c878'; x.lineWidth = .07; x.beginPath(); x.ellipse(X, 6.4, .34, .8, 0, 0, 7); x.stroke(); return; }
        x.fillStyle = no ? '#ffffff' : '#fbfaf6'; arch(x, X, 5.95, 1.15, 2.95); if (no) { x.fill(); x.strokeStyle = 'rgba(120,126,130,.7)'; x.stroke(); } else { glass(x, X, 5.95, 1.15, 2.95); x.fillStyle = '#5d666b'; x.fillRect(X - .7, 5.82, 1.4, .1); }
        x.fillStyle = 'rgba(12,84,78,.35)'; for (const s of [-1, 1]) for (const k of [.3, .62, .95]) { x.save(); x.translate(X + s * k * .8, 3.2); x.rotate(-s * k * .5); x.fillRect(-.03, 0, .06, .75); x.restore(); }
        x.fillStyle = '#fbfaf6'; low(x, X, 1.15, 1.25, 2.05); if (no) { x.fillStyle = '#3aa899'; x.fill(); } else glass(x, X, 1.15, 1.25, 2.05);
      });
    });
    const cM = skin(face(CW, [1.8, 5.1, 8.5, 11.9, 15.2], CH, null, true), { roughness: .85 }, .5), wM = skin(face(WW, [1.8, 4.95, 8.1, 11.25], H), { roughness: .85 }, .5), sM = skin(face(15, [1.8, 4.6, 7.5, 10.4, 13.2], H, [0, 1, 3, 4]), { roughness: .85 }, .5);
    const white = paint({ color: 0xf5f4ef, roughness: .85 }, .42), tealP = paint({ color: 0x1f9d92, roughness: .5 }, .4), roof = season(0x1fa596, 0xf2f6f9, { roughness: .5, flatShading: true }), granite = paint({ color: 0xa9604a, roughness: .6 }, .25), iron = paint({ color: 0x23272c, roughness: .5, metalness: .4 }, .2), gold = paint({ color: 0xe3b04a, roughness: .35, metalness: .5 }, .45), green = paint({ color: 0x15624a, roughness: .5 }, .45), lampM = paint({ color: 0xfff6dd, emissive: 0xffdc98, emissiveIntensity: .7 }, .9);
    const hip = (w, d, h, x, y, z) => { const o = put(new THREE.CylinderGeometry(.42, Math.SQRT1_2, 1, 4, 1), roof, 0, 0, 0); const G = new THREE.Group(); o.rotation.y = Math.PI / 4; g.add(G); G.add(o); G.position.set(x, y + h / 2, z); G.scale.set(w, h, d); };
    // корпус
    box(CW - .1, CH, 15, white, 0, CH / 2, -7.6); put(new THREE.PlaneGeometry(CW, CH), cM, 0, CH / 2, .02);
    for (const s of [-1, 1]) {
      const X = s * (CW + WW) / 2; box(WW - .1, H, 14.9, white, X, H / 2, -8.1); put(new THREE.PlaneGeometry(WW, H), wM, X, H / 2, -.6); put(new THREE.PlaneGeometry(15, H), sM, s * (CW / 2 + WW + .02), H / 2, -8.1, s * Math.PI / 2);
      box(WW + .9, .32, 16.4, white, X + s * .15, H + .1, -8.1); box(WW + 1.1, .14, 16.7, tealP, X + s * .15, H + .33, -8.1);
      for (const [zz, xx] of [[-.2, s * CW / 2], [-.3, s * (CW / 2 + WW + .15)]]) { cyl(.13, .13, H - .4, 8, tealP, xx, H / 2 + .1, zz); cyl(.3, .16, .4, 8, tealP, xx, H - .1, zz); }
      hip(WW + .4, 15.6, 2.3, X, H + .4, -8.2);
      const dorm = put(new THREE.CylinderGeometry(.95, .95, 1.6, 14, 1, false, 0, Math.PI), iron, X - s * 3.5, H + .75, -1.7); dorm.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'YXZ');
      // кованая решётка по краю крыши
      box(WW, .07, .07, iron, X, H + 1.25, -.35); box(WW, .06, .06, iron, X, H + .6, -.35); for (let i = 0; i < 18; i++) box(.07, 1, .07, iron, X - WW / 2 + .3 + i * WW / 18, H + .85, -.35);
      box(.07, .07, 15, iron, s * (CW / 2 + WW), H + 1.25, -8); for (let i = 0; i < 14; i++) box(.07, 1, .07, iron, s * (CW / 2 + WW), H + .85, -.8 - i * 1.06);
      for (const q of [2.2, 5.6]) box(.8, 1.7, .8, white, s * (CW / 2 - q + 2), CH + 1.3, -4);
    }
    box(CW + 1, .35, 16.2, white, 0, CH + .12, -7.5); box(CW + 1.2, .14, 16.4, tealP, 0, CH + .36, -7.5); hip(CW, 14.6, 2.4, 0, CH + .4, -8.2);
    for (const [w, h] of [[43.6, .2]]) box(w, h, .3, white, 0, 4.6, -.3); box(CW + .3, .5, .35, white, 0, 4.55, .15);
    // аттик: ступени, полукруг, надпись и герб
    const s = new THREE.Shape(); s.moveTo(-8.5, 0); s.lineTo(8.5, 0); for (const [X, Y] of [[8.5, .65], [6.7, .65], [6.7, 1.15], [5.1, 1.15], [5.1, 1.95], [2.9, 1.95]]) s.lineTo(X, Y); s.quadraticCurveTo(2.1, 3.7, 0, 3.75); s.quadraticCurveTo(-2.1, 3.7, -2.9, 1.95); for (const [X, Y] of [[-5.1, 1.95], [-5.1, 1.15], [-6.7, 1.15], [-6.7, .65], [-8.5, .65]]) s.lineTo(X, Y); s.closePath();
    put(new THREE.ExtrudeGeometry(s, { depth: .8, bevelEnabled: false, curveSegments: 12 }), white, 0, CH + .4, -.55);
    const edge = (x0, x1, y) => box(Math.abs(x1 - x0) + .16, .13, 1.05, tealP, (x0 + x1) / 2, CH + .46 + y, -.15); for (const k of [-1, 1]) { edge(k * 8.5, k * 6.7, .65); edge(k * 6.7, k * 5.1, 1.15); edge(k * 5.1, k * 2.9, 1.95); }
    const cv = []; for (let i = 0; i <= 14; i++) { const t = Math.abs(i / 7 - 1), k = i < 7 ? -1 : 1; cv.push(new THREE.Vector3(k * (2 * (1 - t) * t * 2.1 + t * t * 2.9), CH + .46 + (1 - t) ** 2 * 3.75 + 2 * (1 - t) * t * 3.7 + t * t * 1.95, 0)); }
    for (let i = 0; i < 14; i++) { const a = cv[i], b = cv[i + 1], o = box(a.distanceTo(b) + .08, .13, 1.05, tealP, (a.x + b.x) / 2, (a.y + b.y) / 2, -.15); o.rotation.z = Math.atan2(b.y - a.y, b.x - a.x); }
    const word = skin(canvasTex(1024, 96, (x, w, h) => { x.fillStyle = WHITE; x.fillRect(0, 0, w, h); x.fillStyle = '#0e6b50'; x.font = '900 68px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Абылай ханның резиденциясы', w / 2, h / 2 + 3, w - 24); }), { roughness: .8 }, .5);
    put(new THREE.PlaneGeometry(9.9, .93), word, 0, CH + 1.3, .27);
    const drop = put(new THREE.SphereGeometry(.62, 16, 10), green, 0, CH + 2.75, .25); drop.scale.set(1, 1.1, .25); const tip = put(new THREE.ConeGeometry(.5, .8, 14), green, 0, CH + 3.5, .25); tip.scale.z = .3; const ornament = put(new THREE.TorusGeometry(.32, .06, 5, 14), gold, 0, CH + 2.75, .42); ornament.scale.z = .5;
    // балкон и парадная лестница с аркой под ней и чугунными перилами
    box(8, .7, 2.6, white, 0, 4.55, 1.3); box(8.2, .16, 2.8, granite, 0, 4.95, 1.3);
    const N = 15, Z0 = 2.6, Z1 = 11.6; for (let i = 0; i < N; i++) { const y = 4.9 * (1 - i / N); box(3.2, .34, (Z1 - Z0) / N + .06, granite, 0, y - .17, Z0 + (i + .5) * (Z1 - Z0) / N); }
    const w = new THREE.Shape(); w.moveTo(Z0 - .1, 0); w.lineTo(Z1, 0); w.lineTo(Z1, .3); w.lineTo(Z0 - .1, 5.1); w.closePath(); for (const [X, q, y] of [[4.3, 1.15, 1.6], [7.1, .6, .85]]) { const o = new THREE.Path(); o.moveTo(X - q, .02); o.lineTo(X - q, y); o.absarc(X, y, q, Math.PI, 0, true); o.lineTo(X + q, .02); o.closePath(); w.holes.push(o); }
    for (const k of [-1, 1]) {
      const o = put(new THREE.ExtrudeGeometry(w, { depth: .4, bevelEnabled: false, curveSegments: 10 }), white, k * 1.8 + .2, 0, 0, -Math.PI / 2); o.position.x = k * 1.8 + .2;
      box(.9, 1.4, .9, granite, k * 1.85, .7, Z1 + .2);
      const rail = (a, b, n) => { for (const h of [.12, 1.15]) rod(put, iron, [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], .06); for (let i = 0; i <= n; i++) { const t = i / n, X = a[0] + (b[0] - a[0]) * t, Y = a[1] + (b[1] - a[1]) * t, Z = a[2] + (b[2] - a[2]) * t; box(.05, 1.15, .05, iron, X, Y + .58, Z); if (i < n) { const m = .5 / n, q = put(new THREE.TorusGeometry(.2, .06, 3, 7), gold, X + (b[0] - a[0]) * m, Y + (b[1] - a[1]) * m + .62, Z + (b[2] - a[2]) * m, Math.abs(b[2] - a[2]) > 1 ? Math.PI / 2 : 0); q.scale.y = 1.5; } } };
      rail([k * 1.8, 5.05, Z0], [k * 1.8, .45, Z1], 12); rail([k * 1.8, 5.05, 2.6], [k * 3.95, 5.05, 2.6], 4); rail([k * 3.95, 5.05, 2.6], [k * 3.95, 5.05, .3], 4);
    }
    // площадь: узорная плитка, клумбы, фонари
    const tile = canvasTex(256, 256, (x, W, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#c79a90' : '#c9c8c2'; x.fillRect(i * 32, j * 32, 32, 32); x.strokeStyle = 'rgba(90,80,76,.3)'; x.strokeRect(i * 32, j * 32, 32, 32); } }, 7, 7);
    const tm = skin(tile, { roughness: .95 }, .15); r.cyl(18.6, 18.9, .34, 52, season(0xcdbdb4, 0xe9eef2), 0, .13, 1); { const o = r.put(new THREE.CircleGeometry(18.2, 52), tm, 0, .33, 1); o.rotation.x = -Math.PI / 2; } r.cyl(36, 37, .26, 44, ground(), 26, .1, -16);
    const bush = season(0x3d7b3a, 0xe4edf1), redF = season(0xd4182c, 0xf3f7fa), viol = season(0x5a3aa8, 0xf0f4f8);
    const bed = (x, z, R, a) => { r.cyl(R, R + .15, .5, 28, white, x, .42, z); r.cyl(R - .25, R - .25, .6, 28, bush, x, .5, z); for (let i = 0; i < 34; i++) { const q = i * 2.4, d = Math.sqrt((i + .5) / 34) * (R - .5); r.put(new THREE.OctahedronGeometry(.38, 0), d < R * .4 ? a : redF, x + Math.cos(q) * d, .95, z + Math.sin(q) * d, i); } };
    bed(9.5, 6.5, 2.9, viol); bed(-11.5, -4.5, 2.6, viol);
    for (const [x, z] of [[-12, 9], [2.5, 15.5], [14, 11]]) { r.cyl(.1, .2, 4.6, 8, iron, x, 2.5, z); r.cyl(.42, .24, .95, 6, lampM, x, 5.3, z); r.cyl(.05, .55, .45, 6, iron, x, 6, z); r.cyl(.04, .07, .5, 5, gold, x, 6.4, z); }
    // Абылай-хан верхом на валуне
    const S = new THREE.Group(); S.position.set(-3.6, 0, 6); S.rotation.y = 2.75; root.add(S);
    const boulder = paint({ color: 0xb0a08c, roughness: 1 }, .3), bronze = paint({ color: 0x6d6a63, roughness: .45, metalness: .3, vertexColors: true, emissive: 0x15130f, emissiveIntensity: .5 }, .32);
    for (const [x, y, z, a, b, c, q] of [[0, 1, 0, 12, 2.4, 8, 11], [-.6, 2.5, 0, 8.6, 2, 6, 12], [3.6, 1.8, 1, 5, 2.2, 5, 13], [-3.4, 1.4, -1.2, 5, 2.2, 5.4, 14]]) put(slab(a, b, c, q), boulder, x, y, z, 0, S);
    const khan = put(khanGeo(), bronze, .4, 3.35, 0, 0, S); khan.scale.setScalar(.98);
    const plate = skin(canvasTex(256, 96, (x, W, h) => { x.fillStyle = '#4a4742'; x.fillRect(0, 0, W, h); x.fillStyle = '#f0d48a'; x.font = '900 46px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('АБЫЛАЙ ХАН', W / 2, h / 2, W - 20); }), { roughness: .5 }, .5); const pl = r.put(new THREE.PlaneGeometry(3.2, 1.2), plate, -4.4, 1.5, 10.6, -.3); pl.rotation.x = -.12; r.box(3.5, 1.5, .5, boulder, -4.3, 1.4, 10.3, -.3);
    // деревянные павильоны под бирюзовыми шатрами и качели алтыбакан
    const wood = paint({ color: 0x8a4a2a, roughness: .85, flatShading: true }, .25), pole = paint({ color: 0xc7b08a, roughness: .9 }, .25);
    for (const [x, z, k] of [[37, 7, 1], [47, -4, 1.1]]) { r.cyl(3.6 * k, 3.6 * k, 3 * k, 8, wood, x, 1.6 * k, z); r.cyl(3.68 * k, 3.68 * k, .3, 8, white, x, 2.9 * k, z); r.cyl(1.2 * k, 4.6 * k, 2 * k, 8, roof, x, 4 * k, z); r.cyl(.05, 1.2 * k, 2.1 * k, 8, roof, x, 6 * k, z); r.box(1.2, 2, .3, iron, x - 2.2 * k, 1.3, z + 2.6 * k, -.7); }
    for (const e of [-1, 1]) { const x = 25 + e * 3.2, z = 9 - e * 1.4; for (const [a, b] of [[-2, -1.4], [2, -1.2], [0, 2.4]]) rod(r.put, pole, [x + a, 0, z + b], [x - a * .22, 7.4, z - b * .22], .17); } rod(r.put, pole, [21, 6.4, 10.7], [29, 6.4, 7.3], .19); for (const a of [23.6, 26.4]) rod(r.put, iron, [a, 6.4, 9 - (a - 25) * .42], [a, 1.4, 9 - (a - 25) * .42], .04); r.box(3.2, .15, .7, wood, 25, 1.4, 9, .4);
    const pine = season(0x2f6b41, 0xcfe0e4, { flatShading: true }), leaf = leaves(), trunk = paint({ color: 0x6d5a48, roughness: 1 });
    for (let i = 0; i < 11; i++) { const x = -9 + i * 5.4, z = -40 - (i % 3) * 4, h = 8 + i % 4; if (i % 2) r.tree(leaf, trunk, x, z, h); else { r.cyl(.15, .25, 2, 5, trunk, x, 1, z); for (let k = 0; k < 3; k++) r.put(new THREE.ConeGeometry(h * (.26 - k * .06), h * .4, 8), pine, x, h * (.34 + k * .22), z, k); } }
    root.userData = { h: 22, name: 'ПЕТРОПАВЛ', ru: 'Резиденция Абылай-хана' };
    return root;
  }
  // ---------- Қостанай: башня с часами ----------
  // Персиковые стены с белыми пилястрами, наверху четыре циферблата под волнистым карнизом, восьмигранный
  // барабан и бордовый шатёр со шпилем. Стрелки показывают время, когда игрок открыл игру.
  function kostanay() {
    const root = new THREE.Group(), r = kit(root), g = new THREE.Group(), { box, cyl, lathe, put } = kit(g);
    g.rotation.y = -.42; g.position.set(4, 0, -5); g.scale.setScalar(1.12); root.add(g);
    const K = 40, WALL = '#ecb27c', WH = '#f7f4ee', BW = 17, BD = 15, H = 20.4, T = 9, TH = 8.4;
    const wall = (W, top, draw) => canvasTex(Math.round(W * K), Math.round(top * K), (x, w, h) => {
      x.fillStyle = WALL; x.fillRect(0, 0, w, h);
      for (let i = 0; i < w * h / 260; i++) { x.fillStyle = i % 2 ? 'rgba(255,240,210,.14)' : 'rgba(120,70,30,.09)'; x.fillRect((i * 97.3) % w, (i * 57.7 + i / 9) % h, 3, 2); }
      x.scale(K, -K); x.translate(0, -top); draw(x);
    });
    // окно: белая рамка с подоконником и сандриком, тёплый свет ночью
    const win = (x, X, y, w, h, hood = true) => {
      x.fillStyle = WH; x.fillRect(X - w / 2 - .2, y - .15, w + .4, h + .35); if (hood) x.fillRect(X - w / 2 - .4, y + h + .2, w + .8, .22); x.fillRect(X - w / 2 - .35, y - .3, w + .7, .18);
      x.fillStyle = '#ffe3a6'; x.fillRect(X - w / 2, y, w, h); x.fillStyle = 'rgba(52,72,88,.74)'; x.fillRect(X - w / 2, y, w, h); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(X - w / 2, y + h * .45, w * .5, h * .5);
      x.fillStyle = WH; x.fillRect(X - .05, y, .1, h); x.fillRect(X - w / 2, y + h * .66, w, .1);
    };
    const block = (W, xs) => skin(wall(W, H, (x) => {
      x.fillStyle = '#8b5a4b'; x.fillRect(0, 0, W, .9);
      for (const X of xs) {
        x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(X - 1.45, 5, 2.9, 7); x.fillStyle = WALL; x.fillRect(X - 1.3, 5.15, 2.6, 6.7);      // филёнки
        win(x, X, 9.2, 1.35, 2.1); win(x, X, 5.7, 1.35, 2.1); win(x, X, 14.6, 1.35, 2.5); x.fillStyle = WH; x.fillRect(X - .9, 13.75, 1.8, .16);
        x.fillStyle = '#5d3a34'; x.fillRect(X - 1.5, .9, 3, 3.1); x.fillStyle = '#ffe6ae'; x.fillRect(X - 1.35, 1, 2.7, 2.85); x.fillStyle = 'rgba(60,92,112,.55)'; x.fillRect(X - 1.35, 1, 2.7, 2.85); x.fillStyle = WH; for (const q of [-.5, .4]) x.fillRect(X + q, 1, .1, 2.85); x.fillRect(X - 1.35, 3, 2.7, .1);
      }
    }), { roughness: .9 }, .5);
    const tier = skin(wall(T, TH, (x) => { for (const X of [2.6, 4.5, 6.4]) { win(x, X, 2.5, .72, 2, true); x.fillStyle = WH; x.fillRect(X - .56, .3, .14, 2); x.fillRect(X + .42, .3, .14, 2); win(x, X, .2, .72, .9, false); } x.fillStyle = WH; x.fillRect(0, 5.75, 2.9, .28); x.fillRect(T - 2.9, 5.75, 2.9, .28); }), { roughness: .9 }, .5);
    const now = new Date(), hh = now.getHours() % 12 + now.getMinutes() / 60, mm = now.getMinutes();
    const dial = skin(canvasTex(256, 256, (x) => {
      x.translate(128, 128); const disc = (q, c) => { x.fillStyle = c; x.beginPath(); x.arc(0, 0, q, 0, 7); x.fill(); };
      disc(128, WH); disc(114, '#22262b'); disc(107, '#fffaf0'); x.fillStyle = '#1c2126'; x.font = '900 38px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (const [t, X, Y] of [['12', 0, -78], ['3', 80, 2], ['6', 0, 82], ['9', -80, 2]]) x.fillText(t, X, Y);
      for (let i = 0; i < 60; i++) { x.save(); x.rotate(i * Math.PI / 30); if (i % 5 === 0 && i % 15) x.fillRect(-4, -100, 8, 22); else x.fillRect(-1.2, -103, 2.4, 8); x.restore(); }
      const hand = (a, l, q) => { x.save(); x.rotate(a); x.beginPath(); x.moveTo(-q, 18); x.lineTo(-q * .8, -l * .8); x.lineTo(0, -l); x.lineTo(q * .8, -l * .8); x.lineTo(q, 18); x.fill(); x.restore(); };
      hand(hh * Math.PI / 6, 56, 7.5); hand(mm * Math.PI / 30, 88, 5); disc(10, '#8a2f3f');
    }), { roughness: .5 }, .95);
    const white = paint({ color: 0xf6f3ec, roughness: .8 }, .42), peach = paint({ color: 0xe6aa73, roughness: .9 }, .35), wine = season(0x8c2f41, 0xf2f6f9, { roughness: .5, flatShading: true }), wineP = paint({ color: 0x8c2f41, roughness: .5, metalness: .15 }, .3), iron = paint({ color: 0x2a2224, roughness: .5, metalness: .4 }, .25), glow = paint({ color: 0xfff4d6, emissive: 0xffd88c, emissiveIntensity: .8 }, .9);
    box(BW - .1, H, BD - .1, peach, 0, H / 2, 0); box(T - .1, TH + .4, T - .1, peach, 0, H + TH / 2, 0);
    const fM = block(BW, [3.2, 8.5, 13.8]), sM = block(BD, [2.9, 7.5, 12.1]);
    // волна карниза над часами: ровные плечи и плавный подъём к середине
    const wave = (x) => { const t = Math.min(1, Math.max(0, (3.1 - Math.abs(x)) / 1.9)); return t * t * (3 - 2 * t) * 1.15; };
    for (let k = 0; k < 4; k++) {
      const F = new THREE.Group(); F.rotation.y = k * Math.PI / 2; g.add(F);
      const W = k % 2 ? BD : BW, D = (k % 2 ? BW : BD) / 2, b = (w, h, d, m, x, y, z) => box(w, h, d, m, x, y, z, 0, F);
      put(new THREE.PlaneGeometry(W, H), k % 2 ? sM : fM, 0, H / 2, D + .02, 0, F);
      // пояса, пилястры парами по углам и между окнами
      b(W + .9, .5, .9, white, 0, 4.5, D); b(W + .7, .55, .8, white, 0, 12.9, D); b(W + .5, .2, 1.1, white, 0, 13.3, D); b(W + 1, .55, 1, white, 0, H - .3, D); b(W + 1.7, .35, 1.6, white, 0, H + .15, D - .1); b(W + 1.8, .1, 1.7, wineP, 0, H + .38, D - .1);
      const e = W / 2, q = W / 6;
      for (const X of [-e + .55, e - .55, -q - .45, -q + .45, q - .45, q + .45]) { b(.62, 7.8, .42, white, X, 8.7, D + .15); b(.62, 6.3, .42, white, X, 16.6, D + .15); b(.84, .4, .62, white, X, 19.6, D + .15); b(.84, .36, .6, white, X, 12.4, D + .15); b(.8, .4, .6, white, X, 5, D + .15); b(.8, 3.4, .5, white, X, 2.6, D + .1); }
      // шары на тумбах вдоль парапета
      for (const X of [-q, 0, q]) { b(1.1, .7, 1.1, white, X, H + .75, D - .6); put(new THREE.SphereGeometry(.62, 10, 7), white, X, H + 1.65, D - .6, 0, F); }
      // ярус с часами
      const y0 = H + .3, z = T / 2; put(new THREE.PlaneGeometry(T, TH), tier, 0, y0 + TH / 2, z + .02, 0, F);
      for (const s of [-1, 1]) { b(1, TH, .4, white, s * (z - .5), y0 + TH / 2, z + .1); b(1.3, .5, .7, white, s * (z - .5), y0 + .3, z + .12); }
      const sh = new THREE.Shape(); sh.moveTo(-z, 0); sh.lineTo(z, 0); for (let i = 0; i <= 20; i++) { const X = z - i * T / 20; sh.lineTo(X, .3 + wave(X)); } sh.closePath();
      put(new THREE.ExtrudeGeometry(sh, { depth: .7, bevelEnabled: false }), peach, 0, y0 + TH - .3, z - .68, 0, F);
      for (let i = 0; i < 18; i++) { const x0 = -z + i * T / 18, x1 = x0 + T / 18, a = wave(x0), c = wave(x1); for (const [dy, hh2, d, m] of [[-.42, .26, .7, white], [-.08, .4, 1.15, white], [.18, .12, 1.3, wineP]]) { const o = b(Math.hypot(x1 - x0, c - a) + .07, hh2, d, m, (x0 + x1) / 2, y0 + TH + dy + (a + c) / 2, z); o.rotation.z = Math.atan2(c - a, x1 - x0); } }
      put(new THREE.CircleGeometry(1.42, 36), dial, 0, y0 + TH - 1.32, z + .3, 0, F); const rim = put(new THREE.TorusGeometry(1.44, .14, 5, 26), white, 0, y0 + TH - 1.32, z + .28, 0, F); rim.scale.z = 1.4;
      put(new THREE.SphereGeometry(.75, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), wineP, 0, y0 + TH + 1.1, z - 1, 0, F);
      // вазы на углах яруса, обелиски на углах корпуса
      const c = z - .2; b(1.5, .5, 1.5, white, c, y0 + TH + .3, c); lathe([[.42, 0], [.42, .15], [.25, .3], [.52, .75], [.5, 1.05], [.22, 1.5], [.2, 1.8], [.32, 1.95], [0, 2]], 9, white, c, y0 + TH + .5, c, F);
      const ox = W / 2 - .5, oz = D - .5; b(1.3, 1.3, 1.3, white, ox, H + 1, oz); b(1.6, .2, 1.6, white, ox, H + 1.7, oz); put(new THREE.CylinderGeometry(.36, .58, 1.6, 12), white, ox, H + 2.6, oz, 0, F); put(new THREE.SphereGeometry(.36, 10, 6), white, ox, H + 3.4, oz, 0, F);
    }
    // барабан, шатёр и шпиль
    const Y = H + .3 + TH, oct = (r1, r0, h, m, y) => cyl(r1, r0, h, 8, m, 0, y, 0, Math.PI / 8);
    const drum = paint({ color: 0xe6b57f, roughness: .9, flatShading: true }, .4), wf = paint({ color: 0xf6f3ec, roughness: .8, flatShading: true }, .42);
    box(T - .6, .3, T - .6, wine, 0, Y + .1, 0); oct(2.5, 2.5, 4.2, drum, Y + 2.1); oct(2.68, 2.6, .3, wf, Y + 3.2); oct(3, 2.6, .5, wf, Y + 4.3);
    for (let k = 0; k < 4; k++) { const F = new THREE.Group(); F.rotation.y = k * Math.PI / 2; g.add(F); box(1.05, 1.9, .14, white, 0, Y + 1.7, 2.32, 0, F); box(.62, 1.45, .16, glow, 0, Y + 1.7, 2.34, 0, F); box(.07, 1.45, .2, white, 0, Y + 1.7, 2.34, 0, F); }
    oct(1.35, 3.1, 1.75, wine, Y + 5.4); oct(.5, 1.35, 1.6, wine, Y + 7.05); oct(.42, .5, 1.2, wineP, Y + 8.4); oct(.1, .55, .5, wineP, Y + 9.2);
    put(new THREE.SphereGeometry(.3, 12, 8), iron, 0, Y + 9.6, 0); cyl(.03, .13, 2.7, 6, iron, 0, Y + 11, 0); for (const [y, w] of [[10.5, .5], [11.1, .34]]) { box(w, .08, .08, iron, 0, Y + y, 0); box(.08, .08, w, iron, 0, Y + y, 0); }
    // соседние дома, между которыми стоит башня: бежевые, под бордовыми крышами
    const house = skin(canvasTex(640, 512, (x, w, h) => {
      x.fillStyle = '#ecd3a4'; x.fillRect(0, 0, w, h); x.fillStyle = '#7e5548'; x.fillRect(0, h - 26, w, 26);
      for (let q = 0; q < 4; q++) for (let c = 0; c < 6; c++) { const X = 26 + c * 104, Y0 = 34 + q * 118; x.fillStyle = '#fbf8f1'; x.fillRect(X - 5, Y0 - 5, 62, 78); x.fillStyle = '#ffe3a6'; x.fillRect(X, Y0, 52, 68); x.fillStyle = 'rgba(56,76,92,.72)'; x.fillRect(X, Y0, 52, 68); x.fillStyle = '#fbf8f1'; x.fillRect(X + 24, Y0, 4, 68); if (q < 3 && c % 3 === 1) { x.fillStyle = '#93404c'; x.fillRect(X - 14, Y0 + 40, 80, 36); x.fillStyle = '#fbf8f1'; x.fillRect(X - 14, Y0 + 38, 80, 4); } }
    }), { roughness: .9 }, .5);
    const flat = (X, Z, L, ry) => {
      const G = new THREE.Group(); G.position.set(X, 0, Z); G.rotation.y = ry; g.add(G);
      box(L, 13, 10, house, 0, 6.5, 0, 0, G); box(L + .8, .5, 10.9, white, 0, 13.1, 0, 0, G);
      const rs = new THREE.Shape(); rs.moveTo(-5.7, 0); rs.lineTo(5.7, 0); rs.lineTo(0, 3.6); rs.closePath(); const o = put(new THREE.ExtrudeGeometry(rs, { depth: L + .9, bevelEnabled: false }), wine, 0, 13.3, 0, Math.PI / 2, G); o.position.x = -(L + .9) / 2;
    };
    flat(20.4, -1.5, 24, 0); flat(-1, -19.5, 24, Math.PI / 2);
    // сквер: розово-серая плитка, ели, берёзы, фонари и скамейки
    const tile = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#a8908a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) { x.fillStyle = i < 5 ? ['#c98f86', '#c08379', '#d09a90'][(i + j * 2) % 3] : ['#bdbcb6', '#b0afaa'][(i + j) % 2]; x.fillRect(i * 32 + (j % 2) * 8, j * 16, 31, 15); } }, 4, 4);
    r.cyl(17.6, 17.9, .34, 48, season(0xc9aaa2, 0xe9eef2), 0, .13, 2); { const o = r.put(new THREE.CircleGeometry(17.2, 48), skin(tile, { roughness: .95 }, .15), 0, .33, 2); o.rotation.x = -Math.PI / 2; } r.cyl(38, 39, .26, 44, ground(), 24, .1, -10);
    const fir = season(0x2f6048, 0xcfe0e6, { flatShading: true }), blue = season(0x5f8d92, 0xdce9ee, { flatShading: true }), trunk = paint({ color: 0x6d5038, roughness: 1 }), birch = paint({ color: 0xf0ece2, roughness: 1 }, .3), leaf = season(0x7fb045, 0xe2ecf0, { flatShading: true });
    const spruce = (x, z, h, m) => { r.cyl(.16, .24, 1.4, 6, trunk, x, .7, z); for (let k = 0; k < 4; k++) r.put(new THREE.ConeGeometry(h * (.27 - k * .055), h * .34, 9), m, x, h * (.25 + k * .2), z, k + x); };
    for (const [x, z, h, m] of [[-10.5, 8, 6.4, blue], [20, 13, 8.5, fir], [25.5, 11, 7, blue], [31, 14, 9.5, fir], [-10, -14, 8, fir], [-9, -21, 9.6, blue], [-9.5, -29, 9, fir]]) spruce(x, z, h, m);
    for (const [x, z, h] of [[15.5, 12.5, 7.5], [36, 9, 9], [42, 4, 8]]) { r.cyl(.13, .2, h * .6, 6, birch, x, h * .3, z); for (const [a, b, c, q] of [[0, .74, 0, .27], [.13, .56, .1, .19], [-.13, .6, -.08, .18]]) r.put(new THREE.IcosahedronGeometry(1, 1), leaf, x + a * h, b * h, z + c * h, x).scale.set(q * h, q * h * 1.25, q * h); }
    for (const [x, z] of [[-13, 3], [2, 17], [12.5, 10.5]]) { r.cyl(.1, .18, 4.8, 8, iron, x, 2.6, z); for (const [a, b, y] of [[.75, 0, 4.9], [-.75, 0, 4.9], [0, 0, 5.5]]) { r.put(new THREE.SphereGeometry(.36, 10, 8), glow, x + a, y, z + b); } r.box(1.5, .1, .1, iron, x, 4.6, z); }
    for (const [x, z, a] of [[-5.5, 11.5, .5], [6.5, 13.5, -.3]]) { r.box(2.8, .16, .8, white, x, .85, z, a); r.box(2.8, .7, .12, white, x - Math.sin(a) * .42, 1.35, z - Math.cos(a) * .42, a); r.box(2.4, .5, .5, iron, x, .55, z, a); }
    root.userData = { h: 46, name: 'ҚОСТАНАЙ', ru: 'Башня с часами' };
    return root;
  }
  // ---------- Орал: дом купца Карева ----------
  // Длинный кирпичный фасад со светлой лепкой, посередине фронтон с датой «1900», на ближнем углу
  // высокая зелёная крыша с двумя гребнями и слуховыми окошками, над входами чугунные балконы.
  function oral() {
    const root = new THREE.Group(), r = kit(root), g = new THREE.Group(), { box, put } = kit(g);
    g.rotation.y = -1.2; root.add(g);
    const L = 44, D = 20, H = 17, K = 32, BR = '#c67a4e', CR = '#f1dcb8';
    const poly = (x, pts, close) => { x.beginPath(); pts.forEach(([X, Y], i) => i ? x.lineTo(X, Y) : x.moveTo(X, Y)); if (close) x.closePath(); };
    const facade = (W, xs, doors) => skin(canvasTex(Math.round(W * K), H * K, (x, w, h) => {
      x.fillStyle = BR; x.fillRect(0, 0, w, h);
      for (let q = 0; q * 8 < h; q++) for (let c = 0; c * 22 < w + 22; c++) { x.fillStyle = ['#cf8557', '#bd7147', '#c97d51', '#b96c44', '#d18b5e'][(q * 3 + c * 7 + (q * c) % 4) % 5]; x.fillRect(c * 22 - (q % 2) * 11, q * 8, 21, 7); }
      x.scale(K, -K); x.translate(0, -H);
      const glass = (X, y, a, b) => { x.fillStyle = '#ffe0a0'; x.fillRect(X - a / 2, y, a, b); x.fillStyle = 'rgba(48,70,90,.74)'; x.fillRect(X - a / 2, y, a, b); x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(X - a / 2, y + b * .45, a * .5, b * .5); x.fillStyle = CR; x.fillRect(X - .05, y, .1, b); x.fillRect(X - a / 2, y + b * .62, a, .1); };
      x.fillStyle = '#5b5c62'; x.fillRect(0, 0, W, .75);
      x.fillStyle = CR; for (let i = 0; i < 6; i++) x.fillRect(0, 1.25 + i * .62, W, .13);          // полосатый первый этаж
      for (const X of xs) {
        const door = doors.includes(X);
        x.fillStyle = CR; x.fillRect(X - 1.35, .75, 2.7, 3.7); if (door) { x.fillStyle = '#7a4526'; x.fillRect(X - 1.1, .75, 2.2, 3.4); x.fillStyle = '#a4683c'; for (const q of [-.95, .1]) { x.fillRect(X + q, 1, .85, 1.1); x.fillRect(X + q, 2.3, .85, .8); } glass(X, 3.35, 2.2, .75); } else glass(X, 1.15, 2.2, 3);
        x.fillStyle = CR; x.fillRect(X - 1.25, 5.85, 2.5, 4); x.fillStyle = BR; x.fillRect(X - 1.05, 6, 2.1, 3.7); x.fillStyle = CR; x.fillRect(X - .95, 6.2, 1.9, 3.1); glass(X, 6.35, 1.6, 2.8);
        // третий этаж: арочное окно под острым «кокошником»
        x.fillStyle = CR; poly(x, [[X - 1.2, 10.9], [X - 1.2, 13.4], [X, 14.7], [X + 1.2, 13.4], [X + 1.2, 10.9]], true); x.fill(); x.fillStyle = BR; poly(x, [[X - 1, 11], [X - 1, 13.3], [X, 14.4], [X + 1, 13.3], [X + 1, 11]], true); x.fill();
        x.fillStyle = CR; x.fillRect(X - .75, 10.95, 1.5, 2); x.beginPath(); x.arc(X, 12.95, .75, 0, Math.PI); x.fill();
        x.save(); x.beginPath(); x.moveTo(X - .58, 11.1); x.lineTo(X - .58, 12.95); x.arc(X, 12.95, .58, Math.PI, 0, true); x.lineTo(X + .58, 11.1); x.closePath(); x.clip(); glass(X, 11.1, 1.2, 2.5); x.restore();
      }
      x.fillStyle = CR; x.fillRect(0, 10.15, W, .2); for (let i = 0; i * .5 < W; i++) x.fillRect(i * .5 + .1, 10.35, .26, .2);
      // аркатура под карнизом
      x.fillRect(0, 15, W, 1.25); for (let i = 0; i * .8 < W; i++) { x.fillStyle = '#a65f3a'; x.beginPath(); x.moveTo(i * .8 + .12, 15); x.lineTo(i * .8 + .12, 15.55); x.arc(i * .8 + .4, 15.55, .28, Math.PI, 0, true); x.lineTo(i * .8 + .68, 15); x.fill(); }
    }), { roughness: .95 }, .5);
    const brick = paint({ color: 0xb96c44, roughness: .95 }, .3), cream = paint({ color: 0xf0dcb9, roughness: .85 }, .4), green = paint({ color: 0x23956f, roughness: .45, metalness: .1, flatShading: true, side: THREE.DoubleSide }, .32), greenD = paint({ color: 0x17694f, roughness: .5 }, .25), low = season(0x2a9a75, 0xf2f6f9, { roughness: .6 }), rust = paint({ color: 0x8a4328, roughness: .8 }, .3), iron = paint({ color: 0x1f2226, roughness: .5, metalness: .4 }, .2), glow = paint({ color: 0xfff4d6, emissive: 0xffd88c, emissiveIntensity: .8 }, .9), hole = paint({ color: 0x2a1c18, roughness: 1 }, .05);
    box(L - .1, H, D - .1, brick, 0, H / 2, 0);
    const xs = []; for (let i = 0; i < 11; i++) xs.push(2 + i * 4);
    const sides = [[L, D / 2, 0, facade(L, xs, [2, 22, 42])], [D, L / 2, Math.PI / 2, facade(D, [2.4, 6.2, 10, 13.8, 17.6], [10])]];
    for (const [W, z, ry, m] of sides) {
      const F = new THREE.Group(); F.rotation.y = ry; g.add(F); const b = (w, h, d, mt, x, y, dz) => box(w, h, d, mt, x, y, z + dz, 0, F);
      put(new THREE.PlaneGeometry(W, H), m, 0, H / 2, z + .02, 0, F);
      b(W + .5, .3, .7, cream, 0, 4.85, .05); b(W + .7, .14, 1, greenD, 0, 5.07, .05); b(W + .5, .28, .55, cream, 0, 10.05, .05);
      b(W + .8, .3, 1, cream, 0, 16.4, 0); b(W + 1.4, .35, 1.7, cream, 0, 16.85, -.1); b(W + 1.6, .14, 1.9, greenD, 0, 17.1, -.1);
      for (const X of W === L ? [-21.7, -14, -6, 6, 10, 21.7] : [-9.7, 9.7]) { b(.6, 11.4, .4, brick, X, 10.7, .12); b(.8, .3, .55, cream, X, 13.9, .14); b(.8, .3, .55, cream, X, 5.5, .14); b(.9, 4, .45, cream, X, 2.7, .1); }
    }
    // низкая кровля над всем домом
    { const s = new THREE.Shape(); s.moveTo(-D / 2 - .4, 0); s.lineTo(D / 2 + .4, 0); s.lineTo(3, 2.4); s.lineTo(-3, 2.4); s.closePath(); const o = put(new THREE.ExtrudeGeometry(s, { depth: 33, bevelEnabled: false }), low, -22, H + .1, 0, Math.PI / 2); o.name = 'roof'; }
    // угловая крыша: крутые скаты и два гребня с ложбиной между ними
    const RX = 15.3, B = 7, Z = D / 2 + .3, P = 3.6, Q = 6.4, Y = H + .15, T = 8, N = 6.3;
    const A = [[-B, 0, Z], [B, 0, Z], [B, 0, -Z], [-B, 0, -Z], [-P, T, Q], [P, T, Q], [P, T, -Q], [-P, T, -Q], [0, N, Q], [0, N, -Q]];
    const tri = [0, 8, 4, 0, 1, 8, 1, 5, 8, 1, 2, 6, 1, 6, 5, 2, 9, 6, 2, 3, 9, 3, 7, 9, 3, 0, 4, 3, 4, 7, 4, 8, 9, 4, 9, 7, 8, 5, 6, 8, 6, 9];
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap((i) => A[i]), 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(tri.flatMap((i) => [A[i][0] / 14, A[i][1] / 8]), 2)); rg.computeVertexNormals(); put(rg, green, RX, Y, 0);
    const beam = (a, b, q, m) => { const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b), o = put(new THREE.BoxGeometry(q, q, u.distanceTo(v)), m, 0, 0, 0); o.position.copy(u).add(v).multiplyScalar(.5).add(new THREE.Vector3(RX, Y, 0)); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v.sub(u).normalize()); };
    for (const [a, b] of [[0, 4], [1, 5], [2, 6], [3, 7], [4, 7], [5, 6], [4, 8], [8, 5]]) beam(A[a], A[b], .24, greenD);
    for (const t of [.25, .5, .75]) { const mix = (a, b) => A[a].map((v, i) => v + (A[b][i] - v) * t); beam(mix(1, 2), mix(5, 6), .09, greenD); }    // фальцы кровли
    for (const sx of [-P, P]) for (const sz of [-Q, Q]) { box(.12, 1.7, .12, iron, RX + sx, Y + T + .8, sz); put(new THREE.SphereGeometry(.2, 8, 6), iron, RX + sx, Y + T + 1.6, sz); }
    // слуховые окошки
    const dormer = (x, y, z, ry, k = 1) => { const G = new THREE.Group(); G.position.set(x, y, z); G.rotation.y = ry; G.scale.setScalar(k); g.add(G); box(1.5, 1.7, 2.2, rust, 0, .85, -.8, 0, G); box(.8, 1.05, .1, hole, 0, .85, .33, 0, G); const s = new THREE.Shape(); s.moveTo(-1.05, 0); s.lineTo(1.05, 0); s.lineTo(0, 1.5); s.closePath(); put(new THREE.ExtrudeGeometry(s, { depth: 2.7, bevelEnabled: false }), rust, 0, 1.65, -2.1, 0, G); };
    dormer(RX - 4.2, Y + 1.1, 9.6, 0); dormer(RX, Y + 2.4, 8.9, 0); dormer(RX + 4.2, Y + 1.1, 9.6, 0); dormer(RX + 6.2, Y + 1.5, 6.6, Math.PI / 2); dormer(RX + 6.2, Y + 1.5, -6.6, Math.PI / 2);
    // средний фронтон с датой, за ним маленький шатёр
    box(8.4, 1.7, 1, brick, 0, H + 1, D / 2 - .3); box(8.9, .26, 1.4, cream, 0, H + 1.95, D / 2 - .3);
    const gable = (k) => { const s = new THREE.Shape(), a = (X, V) => [X * k, V * k]; s.moveTo(...a(-2.7, 0)); s.lineTo(...a(2.7, 0)); s.lineTo(...a(2.7, 1.1)); s.quadraticCurveTo(...a(1.6, 1.3), ...a(1.6, 2.4)); s.quadraticCurveTo(...a(1.5, 3.8), ...a(0, 4.5)); s.quadraticCurveTo(...a(-1.5, 3.8), ...a(-1.6, 2.4)); s.quadraticCurveTo(...a(-1.6, 1.3), ...a(-2.7, 1.1)); s.closePath(); return s; };
    put(new THREE.ExtrudeGeometry(gable(1.08), { depth: .7, bevelEnabled: false, curveSegments: 8 }), cream, 0, H + 2, D / 2 - .7); put(new THREE.ExtrudeGeometry(gable(.94), { depth: .82, bevelEnabled: false, curveSegments: 8 }), brick, 0, H + 2.05, D / 2 - .7);
    const date = skin(canvasTex(256, 128, (x, w, h) => { x.fillStyle = CR; x.fillRect(0, 0, w, h); x.fillStyle = '#7d3c20'; x.font = '900 92px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('1900', w / 2, h / 2 + 5); }), { roughness: .8 }, .6);
    put(new THREE.PlaneGeometry(2.5, 1.25), date, 0, H + 4.1, D / 2 + .16);
    { const o = put(new THREE.CylinderGeometry(1.1, 5, 4.2, 4, 1), green, 0, H + 3.6, D / 2 - 4.6, Math.PI / 4); o.scale.x = 1; } put(new THREE.SphereGeometry(.28, 10, 8), cream, 0, H + 7.1, D / 2 - .3);
    // чугунные балконы: кружево решётки — прозрачная текстура
    const lace = canvasTex(256, 64, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = x.fillStyle = '#23262b'; x.lineWidth = 6; x.fillRect(0, 0, w, 8); x.fillRect(0, h - 8, w, 8); for (let i = 0; i < 8; i++) { x.fillRect(i * 32, 0, 6, h); x.beginPath(); x.arc(i * 32 + 19, 32, 10, 0, 7); x.stroke(); } });
    const rail = (n) => { const t = lace.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); t.needsUpdate = true; return paint({ map: t, alphaTest: .4, side: THREE.DoubleSide, roughness: .6 }, .1); };
    const balcony = (X, w) => {
      const z = D / 2; box(w, .22, 1.9, iron, X, 5.5, z + .95); put(new THREE.PlaneGeometry(w, 1.15), rail(w / 3), X, 6.2, z + 1.86); for (const s of [-1, 1]) put(new THREE.PlaneGeometry(1.85, 1.15), rail(.6), X + s * w / 2, 6.2, z + .94, Math.PI / 2);
      box(w + .1, .1, .12, iron, X, 6.8, z + 1.86); for (let i = 0; i <= 2; i++) { const o = box(.14, .14, 2.3, iron, X - w / 2 + .3 + i * (w - .6) / 2, 4.7, z + .85); o.rotation.x = -.75; }
    };
    balcony(0, 9.5); balcony(-19, 5); balcony(18.5, 5.4);
    // тротуар, побелённые деревья, фонари
    { const o = r.box(L + 12, .3, D + 8, season(0xc7bcae, 0xe9eef2), 0, .15, 0, -1.2); o.position.set(0, .15, 0); }
    const trunk = paint({ color: 0x6d5038, roughness: 1 }), lime = paint({ color: 0xf3f1ea, roughness: 1 }, .3), leaf = leaves();
    for (const [x, h] of [[-15, 7.5], [-8.5, 6.6], [8.2, 6.8], [13.2, 6]]) { const z = D / 2 + 3; put(new THREE.CylinderGeometry(.17, .26, h * .5, 6), trunk, x, h * .25, z); put(new THREE.CylinderGeometry(.27, .29, 1.3, 6), lime, x, .9, z); const o = put(new THREE.IcosahedronGeometry(1, 1), leaf, x, h * .68, z, x); o.scale.set(h * .25, h * .32, h * .25); }
    for (const [x, z] of [[-11.8, 13], [4.8, 13], [22.5, 13], [26.6, 3]]) { put(new THREE.CylinderGeometry(.09, .17, 4.6, 8), iron, x, 2.5, z); box(1.3, .1, .1, iron, x, 4.5, z); for (const s of [-.65, .65]) put(new THREE.SphereGeometry(.33, 10, 8), glow, x + s, 4.85, z); }
    root.userData = { h: 27, name: 'ОРАЛ', ru: 'Дом Карева' };
    return root;
  }
  // ---------- Жезқазған: монумент «Покорителям космоса» ----------
  // Пучок бетонных колонн, на нём ракета; из подножия выходит лента, делает виток вокруг колонн
  // и заканчивается взлетающим самолётом. Внизу красно-белый подиум на степном пригорке.
  function zhezkazgan() {
    const root = new THREE.Group(), r = kit(root), g = new THREE.Group(), { box, cyl, lathe, put } = kit(g);
    g.rotation.y = -.35; g.position.y = 2; g.scale.setScalar(1.15); root.add(g);
    const conc = canvasTex(256, 256, (x, w, h) => {
      x.fillStyle = '#c9ccca'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(90,96,98,.1)'; x.fillRect((i * 97.3) % w, (i * 57.7 + i / 7) % h, 5, 9); }
      x.fillStyle = 'rgba(80,86,90,.22)'; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 2, h);
    });
    const stone = skin(conc, { roughness: .75 }, .5), band = skin(conc, { roughness: .75, flatShading: true, side: THREE.DoubleSide }, .5);
    const white = paint({ color: 0xf4f5f3, roughness: .4 }, .6), orange = paint({ color: 0xe8702a, roughness: .5 }, .6), steel = paint({ color: 0xbfc7cd, roughness: .32, metalness: .35 }, .5), steelD = paint({ color: 0xa9b3ba, roughness: .5 }, .45), dark = paint({ color: 0x23282d, roughness: .7 }, .1), red = paint({ color: 0xb8402c, roughness: .8 }, .35), cream = paint({ color: 0xf1ead9, roughness: .8 }, .4), glow = paint({ color: 0xfff4d6, emissive: 0xffd88c, emissiveIntensity: .8 }, .9);
    // колонны разной высоты
    for (const [x, z, q, h] of [[.25, 1.25, .82, 22], [-1.35, -1.2, .95, 17.3], [1.3, -1.1, .8, 15.3], [1.75, .75, .7, 10.4], [-1.15, 1.1, .68, 11.2], [-.1, 0, .95, 19]]) cyl(q, q, h, 14, stone, x, h / 2, z);
    cyl(.34, .4, 5, 10, steel, 0, 22, .7);
    // лента: сечение сужается к самолёту. Точка: x, y середины, z, высота, толщина
    const N = [[-1.8, 3.6, -1.4, 7.2, 3], [-3.6, 5.6, -3.1, 4.6, 2.9], [-7.6, 7.3, -5, 2.8, 2.8], [-12.2, 8.2, -4.4, 2.6, 2.8], [-15.1, 9.1, -1, 2.8, 2.8], [-13.6, 10.1, 2.5, 2.9, 2.7], [-8.8, 11.1, 3.2, 2.6, 2.4], [-3, 12.2, 1.2, 2.2, 2], [3.4, 13.1, -.1, 1.6, 1.4], [10.4, 14.05, -.9, .8, .8]];
    const line = new THREE.CatmullRomCurve3(N.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), S = 44, pos = [], uv = [];
    const ring = (i) => {
      const u = i / S, f = u * (N.length - 1), a = Math.min(N.length - 2, Math.floor(f)), t = f - a, hh = (N[a][3] + (N[a + 1][3] - N[a][3]) * t) / 2, w = (N[a][4] + (N[a + 1][4] - N[a][4]) * t) / 2;
      const p = line.getPoint(u), d = line.getTangent(u); d.y = 0; d.normalize(); const nx = -d.z, nz = d.x;
      return [[w, hh], [w, -hh * .35], [w * .45, -hh], [-w * .45, -hh], [-w, -hh * .35], [-w, hh]].map(([o, y]) => [p.x + nx * o, p.y + y, p.z + nz * o]);
    };
    for (let i = 0; i < S; i++) { const A = ring(i), B = ring(i + 1); for (let k = 0; k < 6; k++) { const n = (k + 1) % 6; pos.push(...A[k], ...A[n], ...B[k], ...A[n], ...B[n], ...B[k]); const a = i * .12, b = a + .12; uv.push(a, 0, a, .4, b, 0, a, .4, b, .4, b, 0); } }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); lg.computeVertexNormals(); put(lg, band);
    // ракета
    const R = new THREE.Group(); R.position.set(0, 24.3, .7); R.scale.set(1.25, 1.05, 1.25); g.add(R); const rk = kit(R);
    rk.lathe([[.42, 0], [.42, 6.1], [.5, 6.2], [.5, 7.9], [.62, 8.4], [.62, 9.6], [.34, 10.5], [.16, 10.7], [.16, 11.4], [.22, 11.5], [0, 12.2]], 14, white, 0, 0, 0); rk.cyl(.53, .53, 1, 14, orange, 0, 6.7, 0); rk.cyl(.34, .4, .3, 12, dark, 0, -.1, 0);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .5, o = rk.cyl(.1, .46, 4.8, 10, white, Math.cos(a) * .58, 2.4, Math.sin(a) * .58); o.rotation.set(Math.sin(a) * -.1, 0, Math.cos(a) * .1); rk.cyl(.3, .36, .3, 10, orange, Math.cos(a) * .82, -.05, Math.sin(a) * .82); }
    // самолёт: стреловидные крылья, киль, подвесные баки
    const J = new THREE.Group(); J.position.set(14.6, 14.75, -1.45); J.rotation.set(-.22, .1, .13, 'YZX'); g.add(J); const jk = kit(J);
    { const o = jk.lathe([[.34, -5.4], [.62, -4], [.86, -1.2], [.9, 1.4], [.8, 3.6], [.58, 4.9], [.5, 5]], 16, steel, 0, 0, 0); o.rotation.z = -Math.PI / 2; const n = jk.cyl(.46, .46, .1, 14, dark, 4.99, 0, 0); n.rotation.z = Math.PI / 2; const c = jk.put(new THREE.SphereGeometry(.62, 12, 8), dark, 2, .72, 0); c.scale.set(1.9, .72, .72); }
    const plate = (pts, d, m) => { const s = new THREE.Shape(); pts.forEach(([X, Y], i) => i ? s.lineTo(X, Y) : s.moveTo(X, Y)); s.closePath(); return jk.put(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), m); };
    for (const s of [-1, 1]) {
      const w = plate([[2, .6 * s], [-1.6, 5.6 * s], [-3, 5.6 * s], [-1.5, .6 * s]], .2, steelD); w.rotation.x = Math.PI / 2; w.position.y = .05;
      const t = plate([[-4.6, .1 * s], [-5.9, 1.9 * s], [-6.6, 1.9 * s], [-5.8, .1 * s]], .12, steelD); t.rotation.x = Math.PI / 2; t.position.y = 1.5;
      const b = jk.lathe([[0, -1.6], [.27, -.8], [.3, .6], [0, 1.6]], 9, steel, -.4, -.5, 3.1 * s); b.rotation.z = -Math.PI / 2;
    }
    plate([[-3, .5], [-5.6, 2.9], [-6.7, 2.9], [-5.3, .2]], .18, steel).position.z = -.09;
    // подиум в полоску, ступени
    for (const [w, d, x, z] of [[19, 13, 0, 0], [9, 5, 5.5, 7.6]]) { box(w, 2, d, cream, x, -.95, z); for (const y of [-.35, -1.15]) box(w + .12, .42, d + .12, red, x, y, z); box(w + .3, .16, d + .3, cream, x, .08, z); }
    for (let i = 0; i < 4; i++) box(5, .48, 1, cream, -4.5, -.25 - i * .48, 6.9 + i * .9);
    // степь вокруг: площадка, трава кустиками, карагачи, фонари-воронки
    r.cyl(18.6, 19.2, .3, 44, season(0xb9b2a6, 0xe9eef2), 1, .13, 1); r.cyl(40, 41, .24, 44, season(0xb59f63, 0xf2f7fb), 26, .08, -8);
    const tuft = season(0x9a9a4a, 0xe2eaee, { flatShading: true }), leaf = leaves(), trunk = paint({ color: 0x6d5038, roughness: 1 }), pole = paint({ color: 0xe6e8e8, roughness: .5 }, .3);
    for (let i = 0; i < 16; i++) { const a = -1.2 + i * .19, q = 20.5 + (i * 7 % 5) * 1.6; r.put(new THREE.ConeGeometry(.7, 1 + i % 3 * .3, 5), tuft, 3 + Math.cos(a) * q, .6, Math.sin(a) * q, i); }
    for (const [x, z, h] of [[19, 11, 5.5], [24, 4, 6.5], [23, -9, 6], [12, -18, 7], [2, -20, 6]]) r.tree(leaf, trunk, x, z, h);
    for (const [x, z] of [[-13.5, 7], [-4.5, 16.5], [9, 16.5], [-14, -7]]) { r.cyl(.09, .13, 5, 8, pole, x, 2.7, z); r.cyl(.6, .16, .6, 10, glow, x, 5.4, z); r.cyl(.1, .64, .22, 10, pole, x, 5.8, z); }
    root.userData = { h: 45, name: 'ЖЕЗҚАЗҒАН', ru: 'Монумент «Покорителям космоса»' };
    return root;
  }
  // ---------- Талдықорған: монумент «Жетісу» ----------
  // Семь белых опор — семь рек края. Они сходятся к талии, а наверху ветвятся и сплетаются в острые
  // лепестки, как открытый шаңырақ. Между опорами золотой орнамент, внизу каменный холм и клумбы кольца.
  function taldykorgan() {
    const root = new THREE.Group(), r = kit(root), g = new THREE.Group(), { cyl, put } = kit(g);
    g.position.y = .3; g.scale.setScalar(1.16); root.add(g);
    const N = 7, A = Math.PI * 2 / N, OFF = .22;
    const white = paint({ color: 0xf6f6f2, roughness: .45, flatShading: true, side: THREE.DoubleSide }, .62), steel = paint({ color: 0xaab2b8, roughness: .35, metalness: .4 }, .4);
    // лента прямоугольного сечения: точка пути [угол, внешний радиус, высота, глубина внутрь, ширина]
    const blade = (keys, S = 22) => {
      const at = (t) => { const f = Math.min(keys.length - 1.0001, t * (keys.length - 1)), i = f | 0, k = f - i, P = keys[Math.max(0, i - 1)], B = keys[i], C = keys[i + 1], D = keys[Math.min(keys.length - 1, i + 2)]; return B.map((b, j) => .5 * (2 * b + (C[j] - P[j]) * k + (2 * P[j] - 5 * b + 4 * C[j] - D[j]) * k * k + (3 * b - P[j] - 3 * C[j] + D[j]) * k ** 3)); };
      const ring = (t) => { const [a, R, y, d, w] = at(t), c = Math.cos(a), s = Math.sin(a), q = Math.max(.02, w) / 2, I = R - Math.max(.05, d); return [[R * c - s * q, y, R * s + c * q], [R * c + s * q, y, R * s - c * q], [I * c + s * q * .55, y, I * s - c * q * .55], [I * c - s * q * .55, y, I * s + c * q * .55]]; };
      const pos = []; for (let i = 0; i < S; i++) { const P = ring(i / S), Q = ring((i + 1) / S); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; pos.push(...P[k], ...Q[k], ...P[n], ...P[n], ...Q[k], ...Q[n]); } }
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); b.computeVertexNormals(); put(b, white);
    };
    const gold = skin(canvasTex(128, 320, (x, w, h) => {
      x.clearRect(0, 0, w, h); x.strokeStyle = '#d9a441'; x.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const y = 40 + i * 78; x.lineWidth = 11; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(64, y + 38); x.bezierCurveTo(64 + s * 4, y - 4, 64 + s * 52, y - 34, 64 + s * 50, y + 2); x.bezierCurveTo(64 + s * 48, y + 24, 64 + s * 22, y + 20, 64 + s * 28, y + 3); x.stroke(); x.lineWidth = 8; x.beginPath(); x.moveTo(64, y + 38); x.quadraticCurveTo(64 + s * 34, y + 34, 64 + s * 44, y + 52); x.stroke(); x.lineWidth = 11; } }
      x.lineWidth = 9; x.beginPath(); x.moveTo(64, 12); x.lineTo(64, h - 12); x.stroke();
    }), { alphaTest: .4, side: THREE.DoubleSide, roughness: .35, metalness: .3 }, .7);
    for (let i = 0; i < N; i++) {
      const a = i * A + OFF, h = A / 2;
      blade([[a, 12.4, -.6, 4.4, 1.5], [a, 9.4, 4.4, 3.1, 1.25], [a, 6.6, 9.4, 2, 1], [a, 4.5, 14.2, 1.35, .82], [a, 3.1, 19, 1, .68], [a, 2.6, 23, .85, .6], [a, 2.7, 26, .75, .5]], 34);
      for (const s of [-1, 1]) {
        blade([[a, 2.68, 24.4, .8, .6], [a + s * h * .3, 2.88, 27.2, .8, .82], [a + s * h * .68, 3.25, 30.4, .75, .86], [a + s * h * .96, 4.3, 34.6, .16, .12]]);          // верхние лепестки
        blade([[a, 2.6, 21.6, .6, .42], [a + s * h * .55, 2.65, 25, .55, .56], [a + s * h * 1.1, 2.75, 27.8, .5, .52], [a + s * h * 1.6, 3.1, 30.6, .35, .3]], 16);     // переплёт под ними
        blade([[a, 2.75, 20.4, .5, .4], [a + s * h * .5, 2.78, 22.2, .5, .6], [a + s * h * .98, 4.1, 24.6, .1, .08]], 12);                                          // венчик на талии
      }
      const m = a + h, o = put(new THREE.PlaneGeometry(1.75, 5), gold, Math.cos(m) * 2.65, 18.2, Math.sin(m) * 2.65, Math.PI / 2 - m); o.name = 'gold';
    }
    cyl(.22, .3, 23, 10, steel, 0, 11.5, 0);
    // каменный холм под опорами
    const rock = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#8f7f70'; x.fillRect(0, 0, w, h); for (let i = 0; i < 230; i++) { const X = (i * 97.3) % w, Y = (i * 57.7 + i / 3) % h, q = 9 + i * 7 % 9; x.fillStyle = ['#a5937f', '#988674', '#b09e8a', '#8a7a6b'][i % 4]; x.beginPath(); x.ellipse(X, Y, q, q * .72, i, 0, 7); x.fill(); } }, 7, 2);
    { const o = put(new THREE.SphereGeometry(1, 44, 10, 0, Math.PI * 2, 0, Math.PI / 2), skin(rock, { roughness: .95 }, .3), 0, -.1, 0); o.scale.set(11.8, 3.9, 11.8); }
    // кольцо: газон, бордюр, красно-белые клумбы и расписные яблоки
    r.cyl(18.4, 18.7, .5, 56, paint({ color: 0xc09a7c, roughness: .9 }, .2), 0, .2, 0); r.cyl(17.9, 17.9, .14, 56, ground(), 0, .5, 0);
    const red = season(0xd3222e, 0xeef4f8), pale = season(0xf4f1ea, 0xf2f7fb), leaf = leaves(), trunk = paint({ color: 0x6d5038, roughness: 1 });
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2 + .1, w = i % 2; const o = r.put(new THREE.IcosahedronGeometry(1, 1), w ? pale : red, Math.cos(a) * (w ? 15.4 : 16), .6, Math.sin(a) * (w ? 15.4 : 16), -a); o.scale.set(w ? .7 : 1, .32, w ? 1.1 : 1.9); }
    const apple = skin(canvasTex(256, 128, (x, w, h) => { const q = x.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#e2434e'); q.addColorStop(.5, '#7fd0c8'); q.addColorStop(1, '#e2434e'); x.fillStyle = q; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 6; x.lineCap = 'round'; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const X = 26 + i * 51; x.beginPath(); x.moveTo(X, 100); x.bezierCurveTo(X, 40, X + s * 24, 34, X + s * 22, 62); x.stroke(); } }), { roughness: .4 }, .45);
    for (const a of [2.35, .75]) { const X = Math.cos(a) * 14.2, Z = Math.sin(a) * 14.2; r.box(2.2, .5, 1.2, paint({ color: 0x35a99c, roughness: .6 }, .35), X, .8, Z, .2); const o = r.put(new THREE.SphereGeometry(1, 20, 14), apple, X, 1.95, Z, a); o.scale.set(1.05, 1, 1.05); r.cyl(.05, .07, .6, 6, trunk, X, 3.1, Z); const l = r.put(new THREE.IcosahedronGeometry(1, 0), leaf, X + .35, 3.2, Z); l.scale.set(.4, .1, .2); }
    for (const [x, z, h] of [[23, 9, 8], [26, 1, 9.5], [25, -8, 8.5], [20, -17, 9], [11, -23, 8], [1, -25, 9]]) r.tree(leaf, trunk, x, z, h);
    root.userData = { h: 41, name: 'ТАЛДЫҚОРҒАН', ru: 'Монумент «Жетысу»' };
    return root;
  }
  // ---------- Қонаев: стела на въезде ----------
  // Два белых паруса-полумесяца разной высоты, между ними струны и решётчатая мачта. Вокруг закрученная
  // белая стена на гранитном подиуме. Настоящая надпись выдала бы ответ — вместо неё красная волна.
  function qonaev() {
    const root = new THREE.Group(), r = kit(root), g = new THREE.Group(), { box, cyl, put } = kit(g);
    g.rotation.y = -.42; g.position.y = .3; g.scale.setScalar(1.42); root.add(g);
    const white = paint({ color: 0xf6f6f3, roughness: .45, side: THREE.DoubleSide }, .6), shade = paint({ color: 0xdfe3e4, roughness: .55 }, .5), red = paint({ color: 0xd8252c, roughness: .45 }, .7);
    const granite = skin(canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#a5735f'; x.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { x.fillStyle = ['#b98672', '#946452', '#c0917e'][i % 3]; x.fillRect((i * 97.3) % w, (i * 57.7) % h, 2, 2); } x.fillStyle = '#7d5546'; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 1.5, h); }, 9, 1), { roughness: .5 }, .3), top = paint({ color: 0xb98d7a, roughness: .7 }, .25);
    const tube = (a, b, q, m = white) => { const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b), o = put(new THREE.CylinderGeometry(q, q, u.distanceTo(v), 10), m); o.position.copy(u).add(v).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.sub(u).normalize()); return o; };
    for (const [R, y, h] of [[11, .75, 1.5], [10.45, 2.3, 1.6]]) { cyl(R, R, h, 64, granite, 0, y, 0); cyl(R + .1, R + .1, .14, 64, top, 0, y + h / 2, 0); }
    // стена: две половины, каждая начинается высоко и плавно спускается
    const wallH = (t) => 5.6 - 2.9 * t ** .8;
    for (const k of [0, 1]) {
      const pos = [], S = 48, R = 9.9; for (let i = 0; i < S; i++) { const p = [i, i + 1].map((j) => { const t = j / S, a = Math.PI * (1.03 + k) - t * Math.PI * .98; return [Math.cos(a) * R, Math.sin(a) * R, wallH(t)]; }); for (const q of [1, .965]) { const [A, B] = p; pos.push(A[0] * q, 3.1, A[1] * q, B[0] * q, 3.1, B[1] * q, A[0] * q, 3.1 + A[2], A[1] * q, B[0] * q, 3.1, B[1] * q, B[0] * q, 3.1 + B[2], B[1] * q, A[0] * q, 3.1 + A[2], A[1] * q); } const [A, B] = p, q = .965; pos.push(A[0], 3.1 + A[2], A[1], B[0], 3.1 + B[2], B[1], A[0] * q, 3.1 + A[2], A[1] * q, B[0], 3.1 + B[2], B[1], B[0] * q, 3.1 + B[2], B[1] * q, A[0] * q, 3.1 + A[2], A[1] * q); }
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); b.computeVertexNormals(); put(b, white);
    }
    // красная волна на лицевой стене: два гребня и точки-брызги
    const on = (a, y, R = 10.02) => new THREE.Vector3(Math.cos(a) * R, y, Math.sin(a) * R);
    for (const [y, q, f] of [[5.35, .27, 0], [4.35, .2, 1.1]]) { const pts = []; for (let i = 0; i <= 44; i++) { const t = i / 44, a = Math.PI * .86 - t * Math.PI * .66; pts.push(on(a, y - t * .75 + Math.sin(t * 19 + f) * .48)); } put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 110, q, 7), red); }
    // паруса: две параллельные пластины-полумесяца и перекладины между ними
    const sail = (s, k) => {
      const S = new THREE.Group(); S.position.y = 3; S.scale.set(s, k, 1); g.add(S); const c = kit(S);
      const out = [[5.2, 0], [6.1, 5.5], [5.9, 11], [4.7, 17], [2.2, 24.2]], inn = [[2.5, 0], [2.75, 6], [2.75, 12], [2.4, 18], [1.55, 24.2]], cu = (p) => new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0))), O = cu(out), I = cu(inn);
      const sh = new THREE.Shape(); O.getPoints(26).forEach((p, i) => i ? sh.lineTo(p.x, p.y) : sh.moveTo(p.x, p.y)); I.getPoints(26).reverse().forEach((p) => sh.lineTo(p.x, p.y)); sh.closePath();
      for (const z of [-1, .84]) c.put(new THREE.ExtrudeGeometry(sh, { depth: .16, bevelEnabled: false }), white, 0, 0, z);
      for (let i = 0; i <= 15; i++) { const t = i / 15; for (const C of [O, I]) { const p = C.getPoint(Math.min(.995, t)), d = C.getTangent(Math.min(.995, t)), o = c.box(.22, .3, 1.8, shade, p.x - (C === O ? .12 : -.12), p.y, 0); o.rotation.z = Math.atan2(d.y, d.x) - Math.PI / 2; } }
    };
    sail(-1, 1); sail(1, .82);
    for (const s of [-1, 1]) for (const z of [-1, 1]) tube([s * 7.6, 3.1, z * 2.3], [s * 5.5, 11.5, z * .7], .3);
    for (const [x, h] of [[-1.75, 26.5], [-1.2, 24], [-.75, 26]]) tube([x, 3, 0], [x, h, 0], .07); tube([1.5, 3, 0], [1.5, 21, 0], .07);
    for (const [x, z] of [[-.6, -.6], [.6, -.6], [.6, .6], [-.6, .6]]) tube([.4 + x, 3, -3 + z], [.4 + x, 20.5, -3 + z], .12);
    for (let y = 4.5; y < 21; y += 2.3) for (const [w, d, x, z] of [[1.3, .16, 0, .6], [1.3, .16, 0, -.6], [.16, 1.3, .6, 0], [.16, 1.3, -.6, 0]]) box(w, .16, d, white, .4 + x, y, -3 + z);
    // кольцо: газон, белые клумбы-узоры в красной кайме, фонари-корзинки
    r.cyl(19.2, 19.5, .34, 56, season(0xc9b49a, 0xe9eef2), 1, .12, 0); r.cyl(18.7, 18.7, .16, 56, ground(), 1, .3, 0);
    const wf = season(0xf5f1ea, 0xf2f7fb), rf = season(0xc9202c, 0xe9eff4), iron = paint({ color: 0xe9e6df, roughness: .5 }, .55), glow = paint({ color: 0xfff4d6, emissive: 0xffd88c, emissiveIntensity: .8 }, .9);
    for (let i = 0; i < 9; i++) { const a = .25 + i * .36, F = new THREE.Group(); F.position.set(1 + Math.cos(a) * 17.2, .42, Math.sin(a) * 17.2); F.rotation.y = -a; root.add(F); for (const [m, k, y] of [[rf, 1.22, 0], [wf, 1, .06]]) for (const [x, z, q] of [[-.7, 0, .95], [.35, .3, .7], [.95, -.25, .5]]) r.put(new THREE.CylinderGeometry(q * k * .72, q * k * .78, .14, 12), m, x, y, z, 0, F); }
    for (const [x, z] of [[-13.5, 11], [12.5, 14.5]]) { r.cyl(.1, .16, 6.4, 8, iron, x, 3.3, z); for (let i = 0; i < 8; i++) { const o = r.put(new THREE.TorusGeometry(1.15, .035, 4, 12, Math.PI), iron, x, 6.9, z, i * Math.PI / 4); o.rotation.set(0, i * Math.PI / 4, -Math.PI / 2); o.rotation.order = 'YXZ'; o.scale.set(1.35, .72, 1); } const h = r.put(new THREE.TorusGeometry(.83, .05, 5, 20), iron, x, 6.9, z); h.rotation.x = Math.PI / 2; r.put(new THREE.SphereGeometry(.34, 10, 8), glow, x, 6.9, z); }
    // позади — намёк на Капшагайское море: песок, вода, зонтики
    const sand = season(0xe7d3a0, 0xf2f5f7), sea = paint({ color: 0x3fa3cf, roughness: .25 }, .35);
    r.cyl(17, 17, .24, 40, sand, 27, .1, -15); { const o = r.cyl(17, 17, .2, 40, sea, 38, .16, -20); o.name = 'sea'; } for (const [x, z, c1] of [[19.5, -9.5, 0xe2434e], [25.5, -7.5, 0xf2b83a], [18, -16, 0x2f9fb5]]) { r.cyl(.07, .07, 3, 6, iron, x, 1.7, z); r.put(new THREE.ConeGeometry(1.9, .9, 10), paint({ color: c1, roughness: .7, flatShading: true }, .4), x, 3.3, z); r.box(1, .3, 2.2, wf, x + 1.7, .45, z + .4, .2); }
    const leaf = leaves(), trunk = paint({ color: 0x6d5038, roughness: 1 }); for (const [x, z, h] of [[23.5, 8, 8], [26, 1, 7.5], [22, 14, 7]]) r.tree(leaf, trunk, x, z, h);
    root.userData = { h: 39, name: 'ҚОНАЕВ', ru: 'Стела на въезде в город' };
    return root;
  }
  return { kyzylorda, ekibastuz, kokshetau, oskemen, petropavl, kostanay, oral, zhezkazgan, taldykorgan, qonaev };
}
