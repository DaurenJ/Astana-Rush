// NOMAD ENERGY / ҚЫМЫЗ — предметы высокого прыжка, общий эффект вокруг курьера.
// Здесь только вид: предмет на дороге, «выпил» банку, электрические искры вокруг героя,
// вспышка при подборе и молния при высоком прыжке. Сама механика — в player.js (st.energy) и main.js.
import * as THREE from 'three';
import { frame } from './extrasState.js';

let canTex = null;
function tex() {
  if (!canTex) {
    canTex = new THREE.TextureLoader().load('assets/nomad_energy.webp');
    canTex.colorSpace = THREE.SRGBColorSpace;
  }
  return canTex;
}
// мягкое пятно и зигзаг молнии — рисуем на canvas
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const glowTex = canvasTex(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
});
const boltTex = canvasTex(32, 128, (x, w, h) => {
  x.lineCap = 'round'; x.lineJoin = 'round';
  const pts = [[16, 2], [8, 34], [20, 52], [9, 84], [22, 100], [14, 126]];
  for (const [lw, col] of [[9, 'rgba(255,255,255,0.35)'], [3.5, '#ffffff']]) {
    x.strokeStyle = col; x.lineWidth = lw; x.beginPath();
    pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke();
  }
});
// Лёгкая общая текстура национальной пиалы: молоко, бирюзовая керамика,
// золотой орнамент и крупная надпись. Без загрузки новых изображений.
let bowlTex = null;
function kumysTex() {
  if (bowlTex) return bowlTex;
  bowlTex = canvasTex(256, 256, (c) => {
    c.lineJoin = 'round'; c.lineCap = 'round';
    const gold = '#e9bf66', ink = '#123b45';
    const ellipse = (x,y,rx,ry,fill,stroke,width=2) => {
      c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
      c.fillStyle=fill;c.fill();
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
    };
    // Подставка и объёмная стенка пиалы.
    ellipse(128,196,59,13,'#064752',ink,4);
    const glaze=c.createLinearGradient(21,95,226,194);
    glaze.addColorStop(0,'#126c79');glaze.addColorStop(.4,'#22a8a8');glaze.addColorStop(.72,'#087687');glaze.addColorStop(1,'#064653');
    c.beginPath();c.moveTo(20,96);c.bezierCurveTo(25,153,62,195,128,198);
    c.bezierCurveTo(194,195,231,153,236,96);c.closePath();
    c.fillStyle=glaze;c.fill();c.strokeStyle=ink;c.lineWidth=5;c.stroke();
    // Золотая линия и стилизованные завитки кошкар-мүйіз.
    c.beginPath();c.moveTo(41,143);c.quadraticCurveTo(128,181,215,143);
    c.strokeStyle=gold;c.lineWidth=3;c.stroke();
    for(const x of [61,195]){
      c.save();c.translate(x,150);c.scale(x<128?1:-1,1);
      c.beginPath();c.moveTo(-15,-11);c.bezierCurveTo(-3,-26,17,-18,12,-6);
      c.bezierCurveTo(9,4,-4,2,-3,-6);c.bezierCurveTo(-2,-12,6,-9,5,-5);
      c.strokeStyle=gold;c.lineWidth=3.2;c.stroke();c.restore();
    }
    ellipse(128,94,109,36,'#b4ece6',ink,5);
    ellipse(128,94,99,29,'#e8e4d2',gold,3);
    const milk=c.createLinearGradient(0,70,0,115);
    milk.addColorStop(0,'#fffffa');milk.addColorStop(1,'#f3e8cc');
    ellipse(128,95,93,24,milk,'#d9d1ba',1.5);
    for(const [x,y,r] of [[75,95,2.4],[96,82,1.8],[155,101,2.5],[182,92,1.5],[144,85,1.6]])
      ellipse(x,y,r,r*.58,'#fff','#eae0c9',.8);
    // Читаемая этикетка под краем чаши.
    c.fillStyle='#fff5d8';c.strokeStyle=ink;c.lineWidth=3;
    c.font='900 24px system-ui, sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.strokeText('ҚЫМЫЗ',128,146);c.fillText('ҚЫМЫЗ',128,146);
    c.font='700 15px system-ui,sans-serif';c.strokeText('КУМЫС',128,165);c.fillText('КУМЫС',128,165);
  });
  return bowlTex;
}
const add = (map, color, opacity = 1) => new THREE.SpriteMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
const CYAN = 0x4fe3ff, GOLD = 0xffd23f;

// ---------- предмет на дороге ----------
export function makeEnergyPickup() {
  const g = new THREE.Group(), spin = new THREE.Group();
  const halo = new THREE.Sprite(add(glowTex, CYAN, 0.55)); halo.scale.setScalar(2.1);
  const can = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(), transparent: true, alphaTest: 0.05 }));
  can.scale.set(1.08, 1.3, 1);
  spin.add(halo, can);
  g.add(spin);
  g.userData.spin = spin;
  return g;
}

// Та же лёгкая спрайтовая структура, что у NOMAD ENERGY.
export function makeKumysPickup() {
  const g = new THREE.Group(), spin = new THREE.Group();
  const halo = new THREE.Sprite(add(glowTex, GOLD, .48)); halo.scale.setScalar(2.0);
  const cup = new THREE.Sprite(new THREE.SpriteMaterial({map:kumysTex(),transparent:true,alphaTest:.05}));
  cup.scale.set(1.65,1.65,1);
  spin.add(halo,cup);g.add(spin);g.userData.spin=spin;
  return g;
}

// ---------- крылья: кумыс, көже, NOMAD ENERGY ----------
// Объёмные крылья беркута. Каждое перо — экземпляр одной выгнутой пластины; крыло сгибается
// в плече, локте и кисти, а маховые перья раскрываются веером. Всё крыло — два вызова отрисовки.
function featherGeo() {
  const W = [[0, .16], [.12, .42], [.35, .5], [.62, .47], [.82, .36], [.94, .19], [1, .02]];
  const pos = [], col = [], idx = [];
  W.forEach(([t, w], r) => {
    [-1, -.12, .12, 1].forEach((u, c) => {
      // пластина выгнута поперёк, кончик слегка загнут
      pos.push(u * w, -t, .16 * (1 - u * u) * w - .07 * t * t);
      const shaft = c === 1 || c === 2, k = (shaft ? 1.12 : .86) * (1.1 - .42 * t * t);
      col.push(k, k, k);
      if (r && c) { const a = r * 4 + c; idx.push(a - 5, a - 1, a - 4, a - 4, a - 1, a); }
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const RAD = Math.PI / 180, mix = (a, b, k) => a + (b - a) * k;
function makeWings(scene) {
  const g = new THREE.Group();
  // плечо, предплечье, кисть: длина, угол в полёте и в сложенном виде (0 — наружу, 90 — вверх)
  const BONES = [[.36, 40, 66], [.50, 9, -38], [.34, -12, -78]];
  const list = [];
  // bone, место на кости, длина, ширина, угол в полёте / сложен, слой, цвет
  const add1 = (bone, at, len, w, open, fold, layer, color) => list.push({ bone, at, len, w, open: open * RAD, fold: fold * RAD, layer, color: new THREE.Color(color) });
  for (let i = 0; i < 9; i++) { const k = i / 8; add1(2, .08 + .92 * k, .72 + .28 * Math.sin(k * 2.4), .155, mix(-80, 4, k ** 1.25), mix(-94, -84, k), 0, i > 5 ? 0x4a2d1b : 0x5a3820); }       // первостепенные маховые
  for (let i = 0; i < 9; i++) { const k = i / 8; add1(1, k, .62 + .10 * k, .19, mix(-100, -80, k), mix(-97, -93, k), 1, 0x74451f); }                                                                // второстепенные
  for (let i = 0; i < 4; i++) { const k = i / 3; add1(0, .15 + .8 * k, .44 + .14 * k, .19, mix(-112, -101, k), -98, 1, 0x80502a); }
  // кроющие: три ряда от светлых к золотым — как у беркута на солнце
  const row = (n0, n1, n2, len, w, layer, c) => [n0, n1, n2].forEach((n, bone) => { for (let i = 0; i < n; i++) { const k = (i + .5) / n; add1(bone, k, len * (bone === 2 ? 1.08 : bone ? 1 : .88), w, bone === 2 ? mix(-76, -26, k) : mix(-104, -82, k), bone === 2 ? -90 : -96, layer, c); } });
  row(4, 7, 6, .40, .165, 2, 0xf1dfb6); row(5, 8, 7, .29, .15, 3, 0xd6943a); row(6, 9, 7, .19, .13, 4, 0xf4bd4b);
  const N = list.length;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .62, emissive: 0x4a2a0c, emissiveIntensity: .5 });
  const mesh = new THREE.InstancedMesh(featherGeo(), mat, N * 2);
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xf0b545, roughness: .55, emissive: 0x5a3408, emissiveIntensity: .5 });
  const bones = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.5, 1, 4, 10), boneMat, 6);
  for (let i = 0; i < N * 2; i++) mesh.setColorAt(i, list[i % N].color);
  for (const m of [mesh, bones]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(m); }
  g.position.set(0, 1.42, .2); g.visible = false;

  // следы за кончиками крыльев
  const LEN = 16, trails = [-1, 1].map(() => {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(LEN * 6), col = new Float32Array(LEN * 6), idx = [];
    for (let i = 1; i < LEN; i++) { const a = i * 2; idx.push(a - 2, a - 1, a, a, a - 1, a + 1); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.frustumCulled = false; m.visible = false; scene.add(m);
    return { m, pts: Array.from({ length: LEN }, () => new THREE.Vector3()), tip: new THREE.Vector3(), power: 0 };
  });
  const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3();
  const joint = [0, 0, 0, 0].map(() => new THREE.Vector2()), ang = [0, 0, 0];
  let open = 0, show = 0, flap = 9, time = 0;
  const beatAt = (t) => t < 0 || t > .62 ? 0 : (t < .2 ? Math.sin(t / .2 * Math.PI / 2) * -.95 : -.95 * Math.cos((t - .2) / .42 * Math.PI * 1.5) * (1 - (t - .2) / .42));
  function pose() {
    let f = 0, b = 0;
    for (const s of [-1, 1]) {
      // волна взмаха идёт от плеча к кисти с задержкой — крыло гнётся, а не качается целиком
      joint[0].set(.12, 0);
      for (let i = 0; i < 3; i++) {
        const glide = Math.sin(time * 4.2 - i * .7) * (.035 + .035 * i) * open;
        ang[i] = mix(BONES[i][2], BONES[i][1], open) * RAD + beatAt(flap - i * .055) * (1 + i * .12) * open + glide;
        joint[i + 1].set(joint[i].x + Math.cos(ang[i]) * BONES[i][0], joint[i].y + Math.sin(ang[i]) * BONES[i][0]);
        // кость под кроющими перьями: золотая передняя кромка
        const r = [.115, .1, .08][i], L = BONES[i][0];
        X.set(Math.sin(ang[i]) * s, -Math.cos(ang[i]), 0).multiplyScalar(r);
        Y.set(Math.cos(ang[i]) * s, Math.sin(ang[i]), 0).multiplyScalar(L * .62);
        Z.set(0, 0, r * .8);
        P.set((joint[i].x + joint[i + 1].x) / 2 * s, (joint[i].y + joint[i + 1].y) / 2, .0);
        M.makeBasis(X, Y, Z).setPosition(P); bones.setMatrixAt(b++, M);
      }
      for (const q of list) {
        const a = joint[q.bone], c = joint[q.bone + 1], base = mix(BONES[q.bone][2], BONES[q.bone][1], open) * RAD;
        // перо следует за своей костью и чуть отстаёт на взмахе
        const swing = (ang[q.bone] - base) * .72 + beatAt(flap - .13) * .22 * open;
        const t = mix(q.fold, q.open, open) + swing + Math.sin(time * 9 + q.at * 5 + q.bone * 2) * .012 * open;
        const dx = Math.cos(t) * s, dy = Math.sin(t), len = q.len * mix(.86, 1, open), roll = .2 * s;
        Y.set(-dx, -dy, 0);
        X.set(-dy * Math.cos(roll), dx * Math.cos(roll), Math.sin(roll));
        Z.crossVectors(X, Y);
        X.multiplyScalar(q.w * mix(.8, 1.12, open)); Y.multiplyScalar(len); Z.multiplyScalar(q.w);
        P.set(mix(a.x, c.x, q.at) * s, mix(a.y, c.y, q.at), .012 + q.layer * .017 + q.at * .012);
        M.makeBasis(X, Y, Z).setPosition(P); mesh.setMatrixAt(f++, M);
      }
      const last = list[8], a = joint[3], t = mix(last.fold, last.open, open) + (ang[2] - mix(BONES[2][2], BONES[2][1], open) * RAD) * .72;
      trails[s < 0 ? 0 : 1].tip.set((a.x + Math.cos(t) * last.len) * s, a.y + Math.sin(t) * last.len, 0);
    }
    mesh.instanceMatrix.needsUpdate = bones.instanceMatrix.needsUpdate = true;
  }
  function updateTrails(dt, on) {
    for (const r of trails) {
      const was = r.power;
      r.power += ((on ? 1 : 0) - r.power) * (1 - Math.exp(-dt * (on ? 7 : 9)));
      r.m.visible = r.power > .02;
      if (!r.m.visible) { r.power = on ? Math.max(r.power, .021) : 0; continue; }
      g.localToWorld(P.copy(r.tip));
      if (was <= .021) for (const p of r.pts) p.copy(P);
      // мир едет навстречу: старые точки уходят назад вместе с дорогой
      for (const p of r.pts) p.z += Math.max(5, frame.speed) * dt;
      for (let i = LEN - 1; i > 0; i--) r.pts[i].lerp(r.pts[i - 1], Math.min(1, dt * 48));
      r.pts[0].copy(P);
      const pos = r.m.geometry.attributes.position.array, col = r.m.geometry.attributes.color.array;
      for (let i = 0; i < LEN; i++) {
        const k = 1 - i / (LEN - 1), w = .018 * k * k + .002, p = r.pts[i], c = k * k * k * r.power * .6;
        pos.set([p.x, p.y + w, p.z, p.x, p.y - w, p.z], i * 6); col.set([c, c * .78, c * .32, c, c * .78, c * .32], i * 6);
      }
      r.m.geometry.attributes.position.needsUpdate = r.m.geometry.attributes.color.needsUpdate = true;
    }
  }
  pose();
  return {
    group: g,
    flap() { flap = 0; },
    reset() { open = show = 0; flap = 9; g.visible = false; for (const r of trails) { r.power = 0; r.m.visible = false; } },
    update(dt, st) {
      time += dt; flap += dt;
      // на бегу крыльев не видно: они раскрываются в прыжке и прячутся после приземления
      const has = !!st && (st.wings > 0 || st.gliding) && st.air && st.railX == null;
      show += ((has ? 1 : 0) - show) * (1 - Math.exp(-dt * 13));
      g.visible = show > .03;
      if (!g.visible) { if (trails[0].power || trails[1].power) updateTrails(dt, false); return; }
      const fly = has && st.air && !st.dropping && !st.wingsHold && st.railX == null;
      open += ((fly ? 1 : 0) - open) * (1 - Math.exp(-dt * (fly ? 12 : 19)));
      g.scale.setScalar(show * mix(.6, .78, open));
      g.rotation.x = mix(-.12, -.5, open);              // в полёте задняя кромка уходит назад
      pose();
      g.updateWorldMatrix(true, false);
      updateTrails(dt, fly && open > .6);
    },
  };
}

// ---------- эффекты вокруг героя ----------
export function createEnergyFx(scene) {
  // Готовим маленькую текстуру на экране загрузки, а не во время забега.
  kumysTex();
  const root = new THREE.Group();
  scene.add(root);
  const aura = new THREE.Sprite(add(glowTex, CYAN, 0.0)); aura.scale.set(1.6, 2.4, 1); aura.position.y = 1.0;
  root.add(aura);
  const sparks = Array.from({ length: 9 }, (_, i) => {
    const s = new THREE.Sprite(add(boltTex, i % 3 === 2 ? GOLD : CYAN, 0));
    s.scale.set(0.12, 0.42, 1);
    s.userData = { a: Math.random() * 6.28, h: 0.3 + Math.random() * 1.5, r: 0.38 + Math.random() * 0.2, t: Math.random() };
    root.add(s);
    return s;
  });
  const flash = new THREE.Sprite(add(glowTex, 0xcff8ff, 0)); flash.position.y = 1.1; root.add(flash);
  const drink = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(), transparent: true, alphaTest: 0.05, opacity: 0 }));
  drink.scale.set(0.38, 0.46, 1); root.add(drink);
  const bolt = new THREE.Sprite(add(boltTex, CYAN, 0)); root.add(bolt);
  const bolt2 = new THREE.Sprite(add(boltTex, GOLD, 0)); root.add(bolt2);
  const wings = makeWings(scene); root.add(wings.group);
  let flashT = 9, drinkT = 9, boltT = 9, time = 0;

  return {
    // Показываем именно подобранный напиток; у баурсака только вспышка.
    pickup(kind = 'energy', drinkMap) {
      flashT = 0;
      if (kind === 'baursak') { drinkT = 9; drink.material.opacity = 0; return; }
      drinkT = 0;
      drink.material.map = kind === 'kumys' ? (drinkMap || kumysTex()) : tex();
      drink.scale.set(kind === 'kumys' ? .58 : .38, kind === 'kumys' ? .58 : .46, 1);
    },
    flap() { wings.flap(); },
    // оттолкнулся высоким прыжком: молния от земли
    jump(groundY) { boltT = 0; bolt.userData.g = groundY; },
    reset() { wings.reset(); flashT = drinkT = boltT = 9; aura.material.opacity = 0; for (const s of sparks) s.material.opacity = 0; flash.material.opacity = drink.material.opacity = bolt.material.opacity = bolt2.material.opacity = 0; },
    update(dt, hero, energy, st) {
      time += dt;
      wings.update(dt, st);
      root.position.set(hero.position.x, hero.position.y, hero.position.z);
      root.rotation.y = hero.rotation.y;
      const on = energy > 0;
      // последние 2 с — заметно мигает: эффект вот-вот кончится
      const blink = energy > 0 && energy < 2 ? (Math.sin(time * (energy < 1 ? 30 : 18)) > 0 ? 1 : 0.15) : 1;
      const fade = on ? Math.min(1, energy / 0.4) * blink : 0;
      // свечение вокруг героя: мерцает, последние секунды — реже
      aura.material.opacity = on ? (0.22 + 0.1 * Math.sin(time * 23)) * fade : 0;
      for (const s of sparks) {
        const u = s.userData;
        u.t += dt * (2.5 + Math.random());
        const vis = on && (Math.sin(u.t * 9) > 0.3);
        s.material.opacity = vis ? 0.95 * fade : 0;
        if (Math.random() < dt * 6) { u.a = Math.random() * 6.28; u.h = 0.25 + Math.random() * 1.6; }
        s.position.set(Math.cos(u.a) * u.r, u.h, Math.sin(u.a) * u.r * 0.6);
        s.material.rotation = Math.sin(u.t * 3) * 0.8;
      }
      // вспышка при подборе
      flashT += dt;
      const f = Math.max(0, 1 - flashT / 0.35);
      flash.material.opacity = f * 0.9; flash.scale.setScalar(1 + (1 - f) * 2.6);
      // глоток: банка подлетает ко рту и опрокидывается
      drinkT += dt;
      if (drinkT < 0.75) {
        const k = Math.min(1, drinkT / 0.25), tilt = Math.min(1, Math.max(0, (drinkT - 0.2) / 0.35));
        drink.material.opacity = drinkT > 0.6 ? (0.75 - drinkT) / 0.15 : 1;
        drink.position.set(0.32 - 0.12 * k, 1.05 + 0.6 * k, 0.25);
        drink.material.rotation = 0.3 + tilt * 1.9;
      } else drink.material.opacity = 0;
      // молния при высоком прыжке
      boltT += dt;
      const b = Math.max(0, 1 - boltT / 0.28);
      const h = Math.max(0.6, hero.position.y - (bolt.userData.g || 0));
      for (const [s, dx] of [[bolt, -0.15], [bolt2, 0.18]]) {
        s.material.opacity = b * (Math.random() < 0.8 ? 1 : 0.3);
        s.scale.set(0.35, h + 0.6, 1);
        s.position.set(dx, -h / 2 + 0.3, 0.1);
      }
    },
  };
}
