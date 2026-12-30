// Природные чудеса Казахстана для загадки: Чарынский каньон, озеро Каинды и каток Медеу.
// Местные оси как в guests.js: +z — навстречу курьеру, −x — к дороге. Инструменты приходят из guests.js.
import * as THREE from 'three';

export function wonders({ kit, paint, skin, season, canvasTex }) {
  const hash = (a, b, s) => { const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (p, q) => hash(p, q, s); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  // ель тянь-шаньская: узкая и высокая
  const spruce = (put, green, trunk, x, y, z, h, to) => { put(new THREE.CylinderGeometry(h * .012, h * .02, h * .2, 5), trunk, x, y + h * .08, z, 0, to); for (let i = 0; i < 4; i++) put(new THREE.ConeGeometry(h * (.17 - i * .034), h * .37, 7), green, x, y + h * (.28 + i * .19), z, x + i, to); };
  // склон или хребет: сетка высот, цвет по высоте берётся из рисунка (лес → скалы → снег)
  function ridge(w, d, H, seed, nx = 26, nz = 8) {
    const v = [], uv = [], id = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const a = i / nx, b = j / nz, e = Math.sin(Math.PI * Math.min(1, b * .62)) * Math.pow(Math.sin(Math.PI * a), .55), peak = .42 + .58 * noise(a * 5 + seed, 1.7, seed) , rough = (noise(a * 13, b * 5, seed + 3) - .5) * .22;
      const y = b === 0 ? 0 : Math.max(0, H * e * (peak + rough * b));
      v.push((a - .5) * w + (noise(a * 9, b * 7, seed + 8) - .5) * w * .03, y, -b * d); uv.push(a * 4 + b, Math.min(.99, y / H + (noise(a * 22, b * 9, seed + 5) - .5) * .12));
      if (i && j) { const q = j * (nx + 1) + i, p = q - nx - 1; id.push(p - 1, p, q - 1, p, q, q - 1); }
    }
    const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g0.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g0.setIndex(id);
    const g = g0.toNonIndexed(); g.computeVertexNormals(); return { g, at: (x, z) => { let best = 0, m = 1e9; for (let i = 0; i < v.length; i += 3) { const q = (v[i] - x) ** 2 + (v[i + 2] - z) ** 2; if (q < m) { m = q; best = v[i + 1]; } } return best; } };
  }
  const alpine = (low, mid) => canvasTex(128, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, h, 0, 0); for (const [k, q] of [[0, low], [.34, low], [.46, mid], [.6, '#8b8a8a'], [.7, '#c9d2d8'], [.8, '#f5f9fc'], [1, '#ffffff']]) g.addColorStop(k, q); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const y = hash(i, 1, 3) * h, dark = y > h * .4; c.fillStyle = dark ? 'rgba(24,44,34,.28)' : 'rgba(96,104,114,.24)'; c.fillRect(hash(i, 2, 3) * w, y, 2 + hash(i, 3, 3) * 5, 3 + hash(i, 4, 3) * 9); }
  });

  // ---------- Чарын: Долина замков ----------
  // Красные слоистые башни, вымытые рекой и ветром: твёрдые пласты выступают карнизами,
  // рисунок пластов общий — полосы сходятся на всех башнях, как в настоящем каньоне.
  function charyn() {
    const root = new THREE.Group(), r = kit(root), { put } = r, TOP = 34;
    const strata = canvasTex(256, 512, (c, w, h) => {
      const P = ['#a8674f', '#b4785c', '#935744', '#c09374', '#a96d55', '#9c604b', '#ccaa8a', '#b07259', '#875040', '#bb866a'];
      let y = 0, i = 0; while (y < h) { const t = 5 + hash(i, 1, 9) * 17; c.fillStyle = P[hash(i, 2, 9) * P.length | 0]; c.fillRect(0, y, w, t + 1); c.fillStyle = 'rgba(70,24,14,.34)'; c.fillRect(0, y + t - 1.5, w, 2); c.fillStyle = 'rgba(255,214,170,.22)'; c.fillRect(0, y, w, 1.5); y += t; i++; }
      for (let k = 0; k < 260; k++) { c.fillStyle = hash(k, 5, 9) < .6 ? 'rgba(84,30,18,.16)' : 'rgba(255,206,156,.14)'; c.fillRect(hash(k, 6, 9) * w, hash(k, 7, 9) * h, 2 + hash(k, 8, 9) * 5, 16 + hash(k, 4, 9) * 70); }
    });
    const rock = skin(strata, { roughness: .96 }, .5), cap = season(0xb98f70, 0xf3f7fa), sand = season(0xcf9f6f, 0xeff4f7), dust = season(0xdcb488, 0xf6f9fb), bush = season(0x8c9a55, 0xe6edf0, { flatShading: true });
    // башня: кольца через метр, у каждого пласта свой вылет, по кругу — промоины
    function tower(x, z, w, h, seed, d = w) {
      const N = 13, K = Math.max(6, Math.round(h / 1.15)), v = [], uv = [], id = [];
      for (let k = 0; k <= K; k++) for (let i = 0; i <= N; i++) {
        const a = i % N / N * Math.PI * 2, t = k / K, y = t * h, layer = Math.round(y / 1.15);
        const foot = 1 + .55 * Math.pow(1 - t, 3.2), taper = 1 - .22 * t, ledge = 1 + (hash(layer, 3, 5) - .5) * .2, gully = 1 - .3 * Math.pow(noise(i % N * .9, seed * 3, seed), 1.4), chip = 1 + (hash(i % N, layer, seed) - .5) * .13;
        const q = foot * taper * ledge * gully * chip; v.push(Math.cos(a) * w * q, y, Math.sin(a) * d * q); uv.push(i / N * 2, y / TOP);
        if (k && i) { const b = k * (N + 1) + i, p = b - N - 1; id.push(p - 1, b - 1, p, p, b - 1, b); }
      }
      const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g0.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g0.setIndex(id);
      const g = g0.toNonIndexed(); g.computeVertexNormals(); put(g, rock, x, 0, z, seed);
      const o = put(new THREE.CylinderGeometry(w * .62, w * .74, .7, 11), cap, x, h + .2, z, seed); o.scale.z = d / w;
    }
    r.cyl(29, 29.6, .3, 48, sand, 3, .1, -3);
    // дальняя стена плато и боковые кулисы
    for (let i = 0; i < 9; i++) tower(-6 + i * 8.6, -44 - Math.sin(i * 1.3) * 5, 7.6, 25 + hash(i, 1, 2) * 10, i + 11, 8.5);
    for (let i = 0; i < 6; i++) tower(31 + hash(i, 2, 2) * 6, -30 + i * 9, 6.8, 29 - i * 2.2 + hash(i, 3, 2) * 3, i + 31, 7.4);
    // замки долины
    for (const [x, z, w, h] of [[-12, -25, 4.4, 25], [-6.5, -29, 4.6, 29], [-13, -14, 3.3, 17], [19, -20, 5.4, 26], [12, -30, 5, 30], [21, -6, 4.8, 21], [22, 8, 4.2, 15.5], [-11.5, -4.5, 2.7, 11.5], [15.5, -11, 3, 17.5], [17, 1.5, 2.6, 11.5], [-14.5, 5, 2.1, 7.5], [19, 16, 2.8, 8.5], [2.5, -31, 3.1, 21], [-9.4, -19.5, 1.7, 19.5], [14.2, -4.6, 1.4, 9.4]]) tower(x, z, w, h, x * .7 + z * .3 + 50);
    // тропа, осыпи, кустики
    for (let i = 0; i < 13; i++) { const t = i / 12, q = put(new THREE.CylinderGeometry(2.7 - t, 2.9 - t, .1, 12), dust, 3 + Math.sin(t * 5) * 3.4, .3, 21 - t * 46); q.scale.z = 1.5; }
    for (let i = 0; i < 26; i++) { const x = -13 + hash(i, 1, 6) * 32, z = -22 + hash(i, 2, 6) * 44, s = .4 + hash(i, 3, 6) * .9; if (Math.abs(x - 3) < 4.5) continue; if (i % 2) put(new THREE.IcosahedronGeometry(s, 0), rock, x, .3 + s * .3, z, i); else { const o = put(new THREE.IcosahedronGeometry(s, 1), bush, x, .3 + s * .4, z, i); o.scale.y = .7; } }
    // эко-юрта и внедорожник туристов
    { const felt = season(0xf1ead9, 0xf6f9fb), red = paint({ color: 0x9c3b2e, roughness: .8 }, .3); r.cyl(2.3, 2.3, 1.7, 18, felt, -8, 1.1, 14); put(new THREE.ConeGeometry(2.45, 1.5, 18), felt, -8, 2.7, 14); r.cyl(2.34, 2.34, .3, 18, red, -8, 1.75, 14); r.box(.9, 1.3, .1, red, -7.2, .95, 16.2, .3); }
    root.userData = { h: 34, name: 'ШАРЫН', ru: 'Чарынский каньон, Долина замков' };
    return root;
  }

  // ---------- Қайыңды: затопленный еловый лес ----------
  // Озеро родилось после землетрясения 1911 года: вода поднялась, а стволы елей так и стоят в ней.
  function kaindy() {
    const root = new THREE.Group(), r = kit(root), { put } = r;
    const water = season(0x1c9c9a, 0xcfe4ea, { roughness: .1, metalness: .1 }), shallow = season(0x55c4b4, 0xe3f0f3, { roughness: .16 }), shade = season(0x0f6f74, 0xb7d0d8, { roughness: .12 }), bank = season(0x8b9a5e, 0xf0f5f8), stone = season(0xa39c90, 0xe6edf1, { flatShading: true });
    const dead = paint({ color: 0xd0cabd, roughness: .95 }, .42), dead2 = paint({ color: 0xaaa294, roughness: .95 }, .38), green = season(0x39594a, 0xb9cfd2, { flatShading: true }), trunk = paint({ color: 0x5d4736, roughness: 1 }, .15);
    const L = new THREE.Group(); L.position.set(3, 2.75, -4); L.rotation.x = .105; root.add(L);          // чуть наклонено к зрителю: с дороги видна вода
    r.cyl(27, 28, 3.4, 56, bank, 0, -1.6, 0, 0, L); r.cyl(25, 25, .3, 56, shallow, 0, -.02, 0, 0, L); r.cyl(23.2, 23.2, .3, 56, water, 0, .03, 0, 0, L);
    // мачты затопленных елей с обломками веток и их отражения к зрителю
    for (let i = 0; i < 34; i++) {
      const a = i * 2.39996, q = Math.sqrt((i + 1) / 35) * 20, x = 3 + Math.cos(a) * q, z = -5 + Math.sin(a) * q * .95, h = 7 + hash(i, 1, 4) * 10.5, w = .2 + h * .013, lean = (hash(i, 2, 4) - .5) * .1, m = i % 3 ? dead : dead2;
      const G = new THREE.Group(); G.position.set(x - 3, .1, z + 4); G.rotation.set((hash(i, 3, 4) - .5) * .06, i, lean); L.add(G);
      put(new THREE.CylinderGeometry(w * .16, w, h, 6), m, 0, h / 2, 0, 0, G);
      for (let k = 0; k < 6; k++) { const y = h * (.24 + k * .12), L = (1.5 - k * .17) * (.5 + hash(i, k, 7) * .6), b = put(new THREE.CylinderGeometry(.018, .05, L, 4), m, 0, 0, 0, 0, G), A = k * 2.2 + i; b.position.set(Math.cos(A) * L * .46, y - .05 * L, Math.sin(A) * L * .46); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(A), -.16, Math.sin(A)).normalize()); }
      const s = r.box(w * 1.3, .012, h * .5, shade, x - 3, .19, z + 4 + h * .25 + .2, 0, L); s.name = 'reflection';
    }
    // горы: крутые склоны сжимают озеро с трёх сторон, дальше снежный Тянь-Шань
    const slope = skin(alpine('#566a50', '#7a7f68'), { roughness: 1 }, .22), snowy = skin(alpine('#58707a', '#7d8a92'), { roughness: 1 }, .24);
    const A = ridge(92, 40, 47, 3), B = ridge(74, 34, 40, 9), far = ridge(190, 50, 78, 17, 34);
    put(A.g, slope, 14, 0, -25); put(B.g, slope, 31, 0, -4, -Math.PI / 2 + .25); put(far.g, snowy, 62, 0, -74, -.2);
    // живой лес: стеной по берегу и вверх по склону
    for (let i = 0; i < 64; i++) { const x = -15 + hash(i, 1, 8) * 48, z = -27 - hash(i, 2, 8) * 15; spruce(put, green, trunk, x, A.at(x - 14, z + 25) - .5, z, 9 + hash(i, 3, 8) * 7); }
    for (let i = 0; i < 26; i++) { const a = -.9 + i / 25 * 1.9, d = 27.5 + hash(i, 4, 8) * 5; spruce(put, green, trunk, 3 + Math.cos(a) * d, 0, -4 + Math.sin(a) * d, 8 + hash(i, 5, 8) * 6); }
    for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, s = .5 + hash(i, 6, 8) * 1; put(new THREE.IcosahedronGeometry(s, 0), stone, Math.cos(a) * 25.6, .15, Math.sin(a) * 25.6, i, L); }
    // оранжевый каяк
    { const boat = paint({ color: 0xf07a22, roughness: .5 }, .5), o = put(new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), boat, -7, .72, 14.4, .5, L); o.scale.set(2.1, .55, .5); const seat = paint({ color: 0x24333c }, .2); r.cyl(.24, .26, .75, 8, seat, -7, .95, 14.4, 0, L); put(new THREE.SphereGeometry(.19, 10, 8), paint({ color: 0xd9a27c }, .3), -7, 1.5, 14.4, 0, L); }
    root.userData = { h: 50, name: 'ҚАЙЫҢДЫ', ru: 'Озеро Каинды, затопленный лес' };
    return root;
  }

  // ---------- Медеу: высокогорный каток ----------
  // Каток стоит на пологом склоне и чуть повёрнут к дороге, чтобы лёд был виден на бегу.
  function medeu() {
    const root = new THREE.Group(), r = kit(root), { put } = r;
    const conc = paint({ color: 0xd9d5cc, roughness: .8 }, .4), white = paint({ color: 0xf6f8fa, roughness: .45 }, .55), blue = paint({ color: 0x1b67b2, roughness: .5 }, .45), dark = paint({ color: 0x1d3444, roughness: .3, metalness: .2 }, .2), steel = paint({ color: 0xc2cbd2, roughness: .4, metalness: .4 }, .3);
    const plaza = season(0xc7c1b6, 0xeef3f7), green = season(0x39594a, 0xb9cfd2, { flatShading: true }), trunk = paint({ color: 0x5d4736, roughness: 1 }, .15), lamp = paint({ color: 0xffffff, emissive: 0xeaf4ff, emissiveIntensity: .55 }, 1.4);
    r.cyl(30, 30.6, .28, 48, plaza, 4, .1, -4);
    const ice = canvasTex(512, 1024, (c, w, h) => {
      c.fillStyle = '#e9f5fb'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { c.strokeStyle = 'rgba(120,170,200,.2)'; c.lineWidth = 1; const x = hash(i, 1, 2) * w, y = hash(i, 2, 2) * h; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 30, y + 40, x + (hash(i, 3, 2) - .5) * 120, y + 90); c.stroke(); }
      const oval = (k, col, lw) => { const a = w / 2 - k, y0 = a + k, y1 = h - a - k; c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(w / 2, y0, a, Math.PI, 0); c.lineTo(w - k, y1); c.arc(w / 2, y1, a, 0, Math.PI); c.closePath(); c.stroke(); };
      oval(14, '#1b67b2', 12); oval(52, '#d5382f', 7); oval(90, '#1b67b2', 6); c.fillStyle = '#2f8ccb'; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 132, Math.PI, 0); c.arc(w / 2, h - w / 2, w / 2 - 132, 0, Math.PI); c.fill();
      c.fillStyle = '#fff'; c.font = '900 118px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(w / 2, h / 2); c.fillText('МЕДЕУ', 0, -40, 250); c.font = '700 40px system-ui, sans-serif'; c.fillText('1691 м', 0, 60); c.restore();
      c.fillStyle = '#d5382f'; c.fillRect(14, h * .3, 116, 8); c.fillRect(w - 130, h * .7, 116, 8);
    });
    const T = new THREE.Group(); T.position.set(4, .5, 14); T.rotation.set(.2, .1, 0); root.add(T);
    const W = 12.5, L = 21, oval = (e) => { const s = new THREE.Shape(), a = W + e; s.absarc(0, L - W, a, 0, Math.PI); s.absarc(0, -(L - W), a, Math.PI, Math.PI * 2); s.closePath(); return s; };
    const at = new THREE.Group(); at.position.set(0, 0, -L); T.add(at);
    { const e = new THREE.ExtrudeGeometry(oval(1.6), { depth: 1.1, bevelEnabled: false, curveSegments: 20 }); e.rotateX(-Math.PI / 2); put(e, conc, 0, -1.2, 0, 0, at); }
    { const g = new THREE.ShapeGeometry(oval(0), 24), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W / 2 + .5, p.getY(i) / L / 2 + .5); g.rotateX(-Math.PI / 2); put(g, skin(ice, { roughness: .16 }, .55), 0, .02, 0, 0, at); }
    { const s = oval(.75); s.holes.push(new THREE.Path(oval(.45).getPoints(24))); const e = new THREE.ExtrudeGeometry(s, { depth: .75, bevelEnabled: false, curveSegments: 24 }); e.rotateX(-Math.PI / 2); put(e, blue, 0, 0, 0, 0, at); }
    // конькобежцы
    for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, y = Math.sin(a) * (L - 3.5), x = Math.cos(a) * (W - 3.1), m = paint({ color: [0xd5382f, 0x1b67b2, 0xf2b83a, 0x2f9f6a, 0xe86aa0][i % 5], roughness: .7 }, .45), G = new THREE.Group(); G.position.set(x, 0, y); G.rotation.set(0, -a + (i % 2) * .4, 0); at.add(G); const b = put(new THREE.CylinderGeometry(.2, .26, .85, 7), m, 0, 1.22, .1, 0, G); b.rotation.x = .45; put(new THREE.SphereGeometry(.18, 8, 6), paint({ color: 0xe0ac84 }, .3), 0, 1.75, .36, 0, G); for (const q of [-1, 1]) { const l = put(new THREE.CylinderGeometry(.09, .07, .95, 6), dark, q * .14, .45, q * .2, 0, G); l.rotation.x = q * .35; } }
    // трибуны с цветными рядами и козырёк главного корпуса за дальним виражом
    const S = new THREE.Group(); S.position.set(4, 8.2, -32); S.rotation.y = .12; root.add(S);
    r.box(42, 9.4, 9, conc, 0, -4, -3, 0, S);
    for (let i = 0; i < 7; i++) r.box(39, .8, 1.2, [blue, white, paint({ color: 0xf2b83a, roughness: .6 }, .4)][i % 3], 0, 1 + i * .8, -1 - i * 1.2, 0, S);
    r.box(42, 6.4, 5, dark, 0, 4, -11.5, 0, S); for (let i = 0; i < 15; i++) r.box(.24, 6.4, .3, white, -20 + i * 2.86, 4, -8.9, 0, S);
    { const e = r.box(45, .7, 14, white, 0, 8.6, -7, 0, S); e.rotation.x = -.13; }
    const sign = canvasTex(1024, 200, (c, w, h) => { c.fillStyle = '#12507f'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '900 158px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('МЕДЕУ', w / 2, h / 2 + 8); });
    r.box(20, 4.1, .5, blue, 0, 11.6, -1.2, 0, S); put(new THREE.PlaneGeometry(19.6, 3.8), skin(sign, { roughness: .5 }, 1), 0, 11.6, -.9, 0, S);
    // мачты света
    for (const [x, z, h] of [[-12, 8, 20], [21, 8, 20], [-13, -24, 26], [22, -24, 26]]) { r.cyl(.16, .3, h, 7, steel, x, h / 2, z); r.box(3.4, 1.8, .3, steel, x, h, z); for (let a = 0; a < 8; a++) r.box(.62, .6, .16, lamp, x - 1.2 + (a % 4) * .8, h - .4 + (a >> 2) * .8, z + .2); }
    // селезащитная плотина с лестницей «здоровья» и горы Заилийского Алатау
    const dam = season(0x7d8f63, 0xeaf1f5); { const s = new THREE.Shape([[-30, 0], [30, 0], [19, 19], [-19, 19]].map(([x, y]) => new THREE.Vector2(x, y))), e = new THREE.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false }); const o = put(e, dam, 30, 2, -66, -.12); o.rotation.x = -.42; const q = r.box(2.2, 21, .5, white, 29, 12, -57.6, -.12); q.rotation.x = -.42; }
    const near = skin(alpine('#566a50', '#7a7f68'), { roughness: 1 }, .22), snowy = skin(alpine('#5b7079', '#8c98a0'), { roughness: 1 }, .26);
    const A = ridge(84, 38, 44, 21), B = ridge(70, 34, 38, 27), far = ridge(200, 60, 96, 33, 36);
    put(A.g, near, -2, 0, -52, .15); put(B.g, near, 36, 0, -6, -Math.PI / 2 + .3); put(far.g, snowy, 58, 0, -92, -.15);
    for (let i = 0; i < 46; i++) { const x = -20 + hash(i, 1, 12) * 40, z = -53 - hash(i, 2, 12) * 14; spruce(put, green, trunk, x, A.at(x + 2, z + 52) - .6, z, 9 + hash(i, 3, 12) * 7); }
    for (let i = 0; i < 24; i++) spruce(put, green, trunk, 26 + hash(i, 4, 12) * 9, 0, -26 + i * 1.9, 8 + hash(i, 5, 12) * 6);
    root.userData = { h: 50, name: 'МЕДЕУ', ru: 'Высокогорный каток Медеу' };
    return root;
  }
  return { charyn, kaindy, medeu };
}
