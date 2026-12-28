// Флажки рекордов на трассе: свой лучший забег и сохранённый на телефоне топ-5.
// Стоят на внешнем краю правого тротуара, полотнище выше прыжка; столкновений нет.
import * as THREE from 'three';
import { CFG, avenue, bayOffset } from './config.js';
import { cachedTop5, leaderboard } from './leaderboard.js';
import { lang } from './i18n.js';
import { challenge } from './challenge.js';
import { param, toast } from './extrasState.js';

const en = lang === 'en';
const POOL = 2;                                    // одновременно в кадре не больше двух
export function createRecordFlags(scene) {
  let list = [], extra = null;
  const poleM = new THREE.MeshStandardMaterial({ color: 0xe9edf1, metalness: 0.5, roughness: 0.35 });
  const goldM = new THREE.MeshStandardMaterial({ color: 0xf0b43a, metalness: 0.6, roughness: 0.3 });
  const slots = Array.from({ length: POOL }, () => {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.7, 8), poleM); pole.position.y = 2.85;
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), goldM); top.position.y = 5.75;
    const c = document.createElement('canvas'); c.width = 384; c.height = 192;
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, toneMapped: false });
    const geo = new THREE.PlaneGeometry(2.9, 1.45, 10, 1); geo.translate(-1.5, 0, 0);
    const cloth = new THREE.Mesh(geo, mat); cloth.position.y = 4.9;
    // линия поперёк дороги, как финишная
    const line = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.7), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    line.rotation.x = -Math.PI / 2; line.position.y = 0.035;
    g.add(pole, top, cloth); scene.add(line); line.visible = false;
    return { g, c, map, cloth, line, base: geo.attributes.position.array.slice(), row: null };
  });
  function paint(slot, r) {
    slot.row = r;
    const x = slot.c.getContext('2d'), w = 384, h = 192;
    x.fillStyle = r.me ? '#ffce3a' : r.rival ? '#c22d32' : '#0c76ad'; x.fillRect(0, 0, w, h);
    x.fillStyle = r.me ? '#c22d32' : '#ffce3a'; x.fillRect(0, 0, w, 14); x.fillRect(0, h - 14, w, 14);
    x.fillStyle = r.me ? '#102d4d' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const name = r.me ? (en ? 'YOUR BEST' : 'РЕКОРД') : r.name;
    let size = 58; do { x.font = `900 ${size}px system-ui,sans-serif`; size -= 3; } while (x.measureText(name).width > w - 34 && size > 24);
    x.fillText(name, w / 2, 70);
    x.font = '800 50px system-ui,sans-serif';
    x.fillText((r.me ? '★ ' : r.rival ? '⚔ ' : r.rank + ' · ') + r.dist.toLocaleString('ru-RU').replace(/\s/g, ' ') + (en ? ' m' : ' м'), w / 2, 134);
    slot.map.needsUpdate = true;
    slot.line.material.color.setHex(r.me ? 0xffce3a : r.rival ? 0xff5a4d : 0x4fd0ff);
  }
  // начало забега: перечитать рекорд и таблицу
  function reset() {
    let best = 0;
    try { best = +localStorage.getItem('astanaRush.best') || 0; } catch { /* приватный режим */ }
    if (param('flag')) best = +param('flag') || best;            // ?flag=300 — проверка
    const rows = document.documentElement.dataset.leaderboard === 'off' ? [] : (extra || cachedTop5() || []).map((r, i) => ({ name: r.name, dist: r.dist, rank: r.rank || i + 1 }))
      .filter((r) => !(leaderboard.name && r.name === leaderboard.name));
    if (best >= 150) rows.push({ me: true, name: '', dist: best });
    // вызов друга: его флажок важнее остальных
    const rival = challenge.rival;
    if (rival) { const same = rows.findIndex((r) => r.name === rival.name); if (same >= 0) rows.splice(same, 1); rows.push({ rival: true, ...rival }); }
    rows.sort((a, b) => a.dist - b.dist);
    list = [];
    for (const r of rows) {
      if (!(r.dist >= 150) && !r.rival) continue;
      // почти одинаковые результаты не ставим друг на друга; свой флажок важнее
      const last = list.at(-1);
      if (last && r.dist - last.dist < 30) { if (r.rival || (r.me && !last.rival)) list[list.length - 1] = r; continue; }
      list.push({ ...r, done: false });
    }
    for (const s of slots) { s.row = null; s.g.visible = s.line.visible = false; }
  }
  let time = 0;
  function update(d, dt, running) {
    time += dt;
    for (const s of slots) if (s.row && (s.row.dist < d - 12 || s.row.dist > d + 170)) { s.row = null; s.g.visible = s.line.visible = false; }
    for (const r of list) {
      if (r.dist < d - 12) continue;
      if (r.dist > d + 165) break;
      let s = slots.find((q) => q.row === r);
      if (!s) { s = slots.find((q) => !q.row); if (!s) break; paint(s, r); }
      const z = -(r.dist - d), left = avenue.yard ? avenue.yardLeft : avenue.wide ? avenue.left : -CFG.roadHalf;
      s.g.visible = s.line.visible = true;
      s.g.position.set(CFG.roadHalf + CFG.sidewalk - 0.3 + bayOffset(1, r.dist), CFG.curbHeight, z);
      s.line.position.z = z; s.line.position.x = (left + CFG.roadHalf) / 2; s.line.scale.x = CFG.roadHalf - left;
      const p = s.cloth.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.array[i * 3 + 2] = Math.sin(time * 5 + s.base[i * 3] * 2.4) * 0.09 * -s.base[i * 3];
      p.needsUpdate = true;
      if (!r.done && running && d >= r.dist) {
        r.done = true;
        toast(r.rival ? (en ? `⚔️ You beat ${r.name}!` : `⚔️ ${r.name} артта қалды! Ты обогнал!`) : r.me ? (en ? 'New record zone!' : 'Рекордың артта! Дальше — новый рекорд') : en ? `You passed ${r.name}!` : `${r.name} артта қалды! Обогнал №${r.rank}`);
      }
    }
  }
  return { reset, update, setRivals(rows) { extra = rows; }, get list() { return list; } };
}
