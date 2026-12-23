// «Бұл қай қала?» — загадка на бегу: у дороги стоит достопримечательность другого города,
// перед ней две арки с названиями. Ответ — полоса, по которой пробежал. Ошибка ничем не грозит:
// просто показываем правильный город. Средняя полоса на проспекте — «не знаю».
// Место загадки выбирает landmarks.js (planQuiz), дорогу перед арками освобождает track (setDeliveryCheck).
import * as THREE from 'three';
import { CFG, avenue, laneX } from './config.js';
import { lang } from './i18n.js';
import { rnd } from './extrasState.js';

const en = lang === 'en';
// id: [по-казахски, по-английски]
const CITY = {
  almaty: ['Алматы', 'Almaty'], shymkent: ['Шымкент', 'Shymkent'], karagandy: ['Қарағанды', 'Karaganda'],
  taraz: ['Тараз', 'Taraz'], aktau: ['Ақтау', 'Aktau'], turkistan: ['Түркістан', 'Turkistan'],
  pavlodar: ['Павлодар', 'Pavlodar'], oskemen: ['Өскемен', 'Oskemen'],
};
const cityName = (id) => CITY[id][en ? 1 : 0];
const SHOW = 135;                                     // за сколько метров появляется вопрос

const css = `#quiz{display:none;position:absolute;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:4;box-sizing:border-box;width:min(94%,372px);color:#fff;text-align:center;pointer-events:none}
#quiz.show{display:block} #game:has(#quiz.show) #xToast{bottom:calc(120px + env(safe-area-inset-bottom))}
#game:is(.menu,:has(#over:not([hidden])),:has(#revive:not([hidden]))) #quiz{display:none}
#quiz .q{display:inline-block;padding:5px 13px;border-radius:12px;background:rgba(8,42,73,.94);font-weight:800;font-size:16px;line-height:1.25}
#quiz .q small{font-size:13px;font-weight:600;color:#cfe6f5}
#quiz .a{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}
#quiz .a span{padding:9px 6px;border-radius:12px;background:rgba(8,42,73,.94);border:2px solid #ffffff4d;font-weight:800;font-size:17px;line-height:1.15;overflow-wrap:anywhere}
#quiz .a .on{background:#ffd052;border-color:#ffd052;color:#092540}
#quiz .a .right{background:#13804a;border-color:#7df0b0;color:#fff}
#quiz .a .wrong{background:#a5322a;border-color:#ffb0a6;color:#fff}`;

export function createQuiz({ scene, landmarks, onAnswer }) {
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const ui = document.createElement('div'); ui.id = 'quiz';
  const ASK = en ? 'Which city is this from?' : 'Бұл қай қала? <small lang="ru">Из какого города?</small>';
  ui.innerHTML = `<div class="q">${ASK}</div><div class="a"><span></span><span></span></div>`;
  document.getElementById('game').append(ui);
  const line = ui.querySelector('.q'), pills = ui.querySelectorAll('.a span');

  // ---------- две арки: стойки, перекладина и щит с названием города ----------
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const post = new THREE.CylinderGeometry(.13, .16, 1, 10), box = new THREE.BoxGeometry(1, 1, 1), H = 4.1;
  const arches = [0, 1].map(() => {
    const g = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color: 0x17a9c4, roughness: .45, emissive: 0x0b5a6b, emissiveIntensity: .5 });
    const posts = [0, 1].map(() => { const p = new THREE.Mesh(post, paint); p.scale.y = H; p.position.y = H / 2; g.add(p); return p; });
    const beam = new THREE.Mesh(box, paint); beam.position.y = H; beam.scale.set(1, .22, .3); g.add(beam);
    const c = document.createElement('canvas'); c.width = 512; c.height = 176;
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.1), new THREE.MeshBasicMaterial({ map }));
    board.position.set(0, H + .62, .18); g.add(board);
    root.add(g);
    return { g, posts, beam, board, map, c };
  });
  function print(a, text, bg = '#0a2f52') {
    const x = a.c.getContext('2d'), w = a.c.width, h = a.c.height;
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#ffd052'; x.lineWidth = 12; x.strokeRect(6, 6, w - 12, h - 12);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let size = 104;
    do x.font = `800 ${size}px system-ui, sans-serif`; while (x.measureText(text).width > w - 56 && (size -= 4) > 40);
    x.fillText(text, w / 2, h / 2 + 4);
    a.map.needsUpdate = true;
  }
  // ширина и место арок зависят от улицы: проспект (3 полосы), широкая (4), двор и парк (2)
  function layout() {
    const [l, r, w] = avenue.wide ? [(laneX(-2) + laneX(-1)) / 2, (laneX(0) + laneX(1)) / 2, avenue.width * 2 - .3]
      : avenue.yard ? [laneX(0), laneX(1), 2.3] : [laneX(-1), laneX(1), CFG.laneWidth + .15];
    const k = THREE.MathUtils.clamp((r - l) / 3.35, .72, 1.4);
    arches.forEach((a, i) => {
      a.g.position.x = i ? r : l;
      a.posts[0].position.x = -w / 2; a.posts[1].position.x = w / 2;
      a.beam.scale.x = w + .3;
      a.board.scale.set(k, k, 1); a.board.position.y = H + .1 + .55 * k;
    });
  }
  // 0 — левая арка, 1 — правая, -1 — между ними
  const choice = (lane) => avenue.classic ? (lane < 0 ? 0 : lane > 0 ? 1 : -1) : avenue.wide ? (lane < 0 ? 0 : 1) : lane <= 0 ? 0 : 1;

  let cur = null, right = 0, prev = -1, hold = 0;
  function start(q) {
    cur = q; hold = 0; line.innerHTML = ASK;
    const others = Object.keys(CITY).filter((id) => id !== q.city);
    const other = others[Math.floor(rnd(0, others.length)) % others.length];
    right = rnd() < .5 ? 0 : 1;
    q.names = right ? [cityName(other), cityName(q.city)] : [cityName(q.city), cityName(other)];
    arches.forEach((a, i) => print(a, q.names[i]));
    pills.forEach((p, i) => { p.textContent = i ? q.names[i] + ' →' : '← ' + q.names[i]; p.className = ''; });
  }
  function finish(pick) {
    cur.done = true; hold = 2.4;
    pills.forEach((p, i) => { p.textContent = (i === right ? '✓ ' : '') + cur.names[i]; p.className = i === right ? 'right' : i === pick ? 'wrong' : ''; });
    print(arches[right], cur.names[right], '#13804a');
    line.textContent = onAnswer(pick < 0 ? 'skip' : pick === right ? 'right' : 'wrong', cityName(cur.city));
  }
  function reset() { cur = null; prev = -1; hold = 0; root.visible = false; ui.classList.remove('show'); }
  // lane — полоса курьера; away — бежит по эстакаде LRT и арки не касается
  function update(dt, { d, running, lane, away }) {
    if (!cur) {
      const q = running && landmarks.quizBetween(d + 5, d + CFG.viewDistance + 20);
      if (q && !q.done) start(q);
    }
    if (cur) {
      const ahead = cur.gate - d;
      layout();
      root.visible = ahead > -8;
      root.position.z = -ahead;
      const pick = away ? -1 : choice(lane);
      if (!cur.done) {
        if (running && prev >= 0 && prev < cur.gate && d >= cur.gate) finish(pick);
        else pills.forEach((p, i) => p.classList.toggle('on', i === pick));
      } else hold -= dt;
      ui.classList.toggle('show', running && (cur.done ? hold > 0 : ahead < SHOW));
      if (cur.done && hold <= 0 && ahead < -8) { cur = null; root.visible = false; }
    }
    prev = running ? d : -1;
  }
  return { update, reset, get active() { return !!cur && cur.gate - prev < SHOW; }, get right() { return right; } };
}
