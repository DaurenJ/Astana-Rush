// Той у дороги: арка из цветов над тротуаром, дастархан, жених с невестой и гости.
// Пробегаешь по тротуару — сыплется шашу, а тётя вручает сарқыт. Донёс до клиента — бонус.
import * as THREE from 'three';
import { bake } from './bake.js';
import { CFG } from './config.js';
import { box, canvasTex } from './props.js';
import { makePed } from './people.js';

export const TOY_HALF = 14;                    // м от центра до края площадки
export function makeToy() {
  const root = new THREE.Group(), still = new THREE.Group(), people = [];
  const Y = CFG.curbHeight, LX = CFG.walkLaneX;
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, ...o });
  const white = mat(0xfdfaf4, { emissive: 0x3a3834 }), pink = mat(0xf59ab8, { emissive: 0x3a1822 }), rose = mat(0xe04470, { emissive: 0x300812 }), leaf = mat(0x4f9a4c), gold = mat(0xf0b82e, { roughness: .35, metalness: .4, emissive: 0x4a3200 });
  const red = mat(0xb3202f, { roughness: .95 }), wood = mat(0x7a4b2a), blue = mat(0x1aa0c4, { roughness: .4 }), dough = mat(0xd99a3e), meat = mat(0x9a5a34), glow = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
  const put = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); still.add(o); return o; };
  const slab = (w, h, d, m, x, y, z) => still.add(box(w, h, d, m, x, y, z));
  // ковровая дорожка с золотым кантом
  slab(2.3, .02, 21, red, LX, Y + .015, 0); for (const s of [-1, 1]) slab(.1, .025, 21, gold, LX + s * 1.02, Y + .017, 0);
  // цветочные арки в начале и в конце
  const R = 1.95, flower = new THREE.IcosahedronGeometry(.235, 1);
  for (const z of [10, -10]) {
    for (const s of [-1, 1]) put(new THREE.CylinderGeometry(.09, .11, 2.5, 8), white, LX + s * R, Y + 1.25, z);
    put(new THREE.TorusGeometry(R, .09, 6, 24, Math.PI), white, LX, Y + 2.5, z);
    for (let i = 0; i <= 34; i++) {
      const k = i / 34, a = Math.PI * k, col = i % 4 === 0 ? leaf : i % 4 === 1 ? pink : i % 4 === 2 ? white : rose;
      const o = put(flower, col, LX + Math.cos(a) * R, Y + 2.5 + Math.sin(a) * R, z + (i % 2 ? .13 : -.1)); o.scale.setScalar(.85 + (i % 3) * .2); o.rotation.set(i, i * 2, 0);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const o = put(flower, [pink, leaf, white, rose][i % 4], LX + s * R + (i % 2 ? .1 : -.1), Y + .2 + i * .4, z + .1); o.scale.setScalar(.75); }
  }
  const sign = canvasTex(1024, 192, (c, w, h) => {
    c.fillStyle = '#a5172c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f6c94a'; c.lineWidth = 10; c.strokeRect(12, 12, w - 24, h - 24);
    c.fillStyle = '#fff3cf'; c.font = '900 92px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ТОЙ ҚҰТТЫ БОЛСЫН!', w / 2, h / 2 + 6, w - 90);
  });
  put(new THREE.PlaneGeometry(4.9, .92), new THREE.MeshBasicMaterial({ map: sign }), LX, Y + 5.25, 10.16); slab(5.05, 1.05, .1, gold, LX, Y + 5.25, 10.08);
  // гирлянда лампочек между арками
  for (let i = 0; i <= 20; i++) { const k = i / 20; put(new THREE.SphereGeometry(.06, 6, 5), glow, LX + (i % 2 ? 1.75 : -1.75), Y + 4.35 - Math.sin((k * 4 % 1) * Math.PI) * .3, 10 - k * 20); }
  // дастархан: длинный стол, блюда, самовар
  const TX = 9.1;
  slab(1.5, .08, 9, white, TX, Y + .92, 2.2); slab(1.56, .5, 9.06, white, TX, Y + .7, 2.2); slab(.42, .012, 9.08, red, TX, Y + .965, 2.2);
  for (const z of [-1.6, .4, 2.4, 4.4, 6.2]) for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(.12, .1, .03, 12), blue, TX + s * .52, Y + .98, z); }
  for (const [z, m] of [[-.8, dough], [1.4, meat], [3.4, dough], [5.4, meat]]) {
    put(new THREE.CylinderGeometry(.42, .3, .07, 20), white, TX, Y + 1, z);
    for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .06 + (i % 3) * .11; const o = put(new THREE.DodecahedronGeometry(.085, 0), m, TX + Math.cos(a) * r, Y + 1.08 + (i > 7 ? .1 : 0), z + Math.sin(a) * r); o.rotation.set(i, i, 0); }
  }
  put(new THREE.CylinderGeometry(.17, .13, .42, 14), gold, TX, Y + 1.2, 6.2); put(new THREE.SphereGeometry(.14, 12, 8), gold, TX, Y + 1.46, 6.2);
  // фон для молодых с орнаментом
  const wall = canvasTex(768, 512, (c, w, h) => {
    c.fillStyle = '#fbf5ea'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d8a63a'; c.lineWidth = 12; c.strokeRect(20, 20, w - 40, h - 40); c.lineWidth = 7;
    for (const [x, y, s, r] of [[110, 110, 1, 1], [w - 110, 110, -1, 1], [110, h - 110, 1, -1], [w - 110, h - 110, -1, -1]]) { c.save(); c.translate(x, y); c.scale(s, r); for (const k of [1, -1]) { c.beginPath(); c.arc(k > 0 ? 24 : 0, k > 0 ? 0 : 24, 24, 0, 4.6); c.stroke(); } c.restore(); }
    c.fillStyle = '#a5172c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 900 92px Georgia, serif'; c.fillText('Айгерім', w / 2, 165); c.fillText('Нұрлан', w / 2, 350); c.fillStyle = '#d8a63a'; c.font = '900 76px sans-serif'; c.fillText('♥', w / 2, 258);
  });
  const back = new THREE.Group(); back.position.set(9.4, Y, -13.2); back.rotation.y = -.16;
  back.add(box(4.3, 3.1, .12, white, 0, 1.6, 0)); { const f = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 2.75), new THREE.MeshStandardMaterial({ map: wall, roughness: .8, emissiveMap: wall, emissive: 0x555555 })); f.position.set(0, 1.62, .07); back.add(f); }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const o = new THREE.Mesh(new THREE.SphereGeometry(.24, 10, 8), [gold, white, pink][i % 3]); o.position.set(s * (2.1 + (i % 2) * .22), .3 + i * .37, .12 + (i % 3) * .08); back.add(o); }
  still.add(back); bake(still); root.add(still);

  // люди: гости хлопают и машут, молодые у стены, тётя с пакетом у дорожки
  const add = (kind, x, z, turn, role) => { const o = makePed({ kind, anim: role === 'giver' ? 'offer' : 'idle', t: Math.random() * 3 }); if (!o) return null; o.position.set(x, Y, z); o.rotation.y = turn; o.traverse((m) => { if (m.isMesh) m.castShadow = role === 'giver'; }); root.add(o); people.push({ o, ped: o.userData.ped, role, z, turn, ph: Math.random() * 6 }); return o; };
  add('woman', 7.1, 8.2, -.7, 'guest'); add('man', 7.35, 5.4, -.9, 'guest'); add('youth', 7, 3, -.8, 'guest'); add('elder', 7.1, -3, -.8, 'guest'); add('man', 6.9, -5.6, -.7, 'guest');
  const bride = add('woman', 8.55, -11.9, -.32, 'pair'), groom = add('man', 9.5, -12.1, -.32, 'pair'), giver = add('woman', LX + 1.4, .2, -Math.PI / 2 + .35, 'giver');
  const silk = mat(0xffffff, { roughness: .45, emissive: 0x4a4a4a }), velvet = mat(0x173f8f, { roughness: .6 });
  const heads = [];
  const crown = (o, parts) => { const h = o?.getObjectByName('mixamorigHead'); if (!h) return; const g = new THREE.Group(); g.add(...parts); root.add(g); heads.push([h, g, o]); };
  const cyl = (a, b, h, m, y) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 18), m); o.position.y = y; return o; };
  if (bride) {
    // белое платье и сәукеле с фатой
    const dress = new THREE.Mesh(new THREE.LatheGeometry([[.5, .02], [.45, .22], [.385, .55], [.335, .82], [.32, 1], [.3, 1.13], [.235, 1.25], [.11, 1.33]].map(([r, y]) => new THREE.Vector2(r, y)), 22), silk); dress.scale.set(1, .97, .84); dress.position.copy(bride.position); dress.rotation.y = bride.rotation.y; root.add(dress);
    const veil = new THREE.Mesh(new THREE.CylinderGeometry(.13, .36, 1.05, 14, 1, true, Math.PI * .55, Math.PI * .9), mat(0xffffff, { side: THREE.DoubleSide, transparent: true, opacity: .72, emissive: 0x555555 })); veil.position.set(0, -.18, -.03);
    // золотая кайма накидки
    for (const [rr, y] of [[.488, .07], [.327, .93]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(rr, .016, 5, 30), gold); t.rotation.x = Math.PI / 2; t.scale.y = .84; t.position.copy(bride.position); t.position.y += y; root.add(t); }
    for (const o of bride.children.slice(1)) o.visible = false;              // без пакета в руке
    crown(bride, [cyl(.128, .132, .08, gold, .235), cyl(.05, .125, .3, silk, .42), cyl(.05, .058, .05, gold, .585), cyl(.098, .103, .03, red, .36), veil]);
  }
  if (groom) {
    const chapan = new THREE.Mesh(new THREE.LatheGeometry([[.33, .5], [.3, .8], [.25, 1.05], [.26, 1.25], [.22, 1.4]].map(([r, y]) => new THREE.Vector2(r, y)), 22, .32, Math.PI * 2 - .64), velvet); velvet.side = THREE.DoubleSide; chapan.scale.z = .8; chapan.position.copy(groom.position); chapan.rotation.y = groom.rotation.y; root.add(chapan);
    for (const o of groom.children.slice(1)) o.visible = false;
    crown(groom, [cyl(.137, .142, .09, gold, .2), cyl(.03, .135, .17, velvet, .33)]);
  }
  // пакет с сарқытом
  const pack = canvasTex(192, 192, (c, w, h) => { c.fillStyle = '#fff4dc'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3202f'; c.fillRect(0, 0, w, 34); c.fillRect(0, h - 22, w, 22); c.font = '900 40px sans-serif'; c.textAlign = 'center'; c.fillText('САРҚЫТ', w / 2, 112); });
  const bag = new THREE.Group(), side = new THREE.MeshStandardMaterial({ map: pack, roughness: .7, emissiveMap: pack, emissive: 0x444444 });
  { const b = new THREE.Mesh(new THREE.BoxGeometry(.46, .42, .3), side); bag.add(b); const h = new THREE.Mesh(new THREE.TorusGeometry(.12, .018, 5, 14, Math.PI), red); h.position.y = .21; bag.add(h); }
  if (giver) giver.add(bag); else { bag.position.set(LX + 1.2, Y + 1.1, .2); root.add(bag); }

  let clock = 0; const w = new THREE.Vector3();
  root.userData = {
    bag,
    // reach 0…1 — тётя протягивает пакет
    tick(dt, ahead, reach) {
      clock += dt;
      if (ahead > 62) return;
      for (const p of people) {
        const near = ahead - p.z; if (near < -9) continue;
        const beat = Math.sin(clock * 5.2 + p.ph);
        if (p.role === 'giver') { if (p.ped.treat) p.ped.treat(clock, reach, bag); else p.ped.wait?.(clock, 1); bag.scale.setScalar(1.15); }
        else if (p.role === 'guest') {
          if (p.ped.greet) p.ped.greet(clock + p.ph, 0, .55 + .45 * Math.abs(beat), 0); else p.ped.wait?.(clock, 1);
          p.o.position.y = Y + Math.abs(beat) * .07; p.o.rotation.y = p.turn + beat * .22;
        } else p.ped.wait?.(clock, .4);
      }
      for (const [h, g, o] of heads) { h.getWorldPosition(w); root.worldToLocal(w); g.position.copy(w); g.rotation.y = o.rotation.y; }
    },
  };
  root.visible = false;
  return root;
}
