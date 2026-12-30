// Загадка на бегу: «Бұл не?» (что это за место) или «Бұл қай қала?». У дороги стоит известное место Казахстана,
// перед ней две арки с названиями. Ответ — полоса, по которой пробежал. Ошибка ничем не грозит:
// просто показываем правильный город. Средняя полоса на проспекте — «не знаю».
// Место загадки выбирает landmarks.js (planQuiz), дорогу перед арками освобождает track (setDeliveryCheck).
import * as THREE from 'three';
import { CFG, avenue, laneX } from './config.js';
import { lang, t } from './i18n.js';
import { rnd } from './extrasState.js';
import { CITY } from './cities.js';
import { PLACES, REGION, otherPlace } from './places.js';

const en = lang === 'en';
const cityName = (id) => (CITY[id] || REGION[id])[en ? 1 : 0];
const SHOW = 135;                                     // за сколько метров появляется вопрос

const css = `#quiz{display:none;position:absolute;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:4;box-sizing:border-box;width:min(94%,372px);color:#fff;text-align:center;pointer-events:none}
#quiz.show{display:block} #game:has(#quiz.show) #xToast{bottom:calc(134px + env(safe-area-inset-bottom))} #game:has(#quiz.done) #xToast{bottom:calc(184px + env(safe-area-inset-bottom))} #game:has(#quiz.after) #xToast{bottom:calc(114px + env(safe-area-inset-bottom))}
#game:is(.menu,:has(#over:not([hidden])),:has(#revive:not([hidden]))) #quiz{display:none}
#quiz .qcard{padding:8px 9px 9px;border-radius:20px;background:linear-gradient(#0d3b60f2,#06203af2);border:1px solid #a2edff55;box-shadow:0 8px 22px #00152b66;animation:qIn .32s cubic-bezier(.2,.9,.3,1.25)}
@keyframes qIn{from{opacity:0;transform:translateY(24px)}}
#quiz .q{font-weight:900;font-size:17px;line-height:1.25}
#quiz .q small{font-size:13px;font-weight:600;color:#bfe0f2}
#quiz .bar{height:3px;margin:6px 4px 8px;border-radius:2px;background:#ffffff26;overflow:hidden}#quiz .bar i{display:block;height:100%;background:#ffd052;transform-origin:left}
#quiz .q em{display:block;font-style:normal;font-size:15px;line-height:1.3;color:#ffe08a}#quiz .q em+em{font-size:13px;color:#cfe6f5}
#quiz.after :is(.a,.bar){display:none}#quiz.after .q{padding:3px 0 2px}
#quiz .a{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#quiz .a span{--c:#2fd3e0;display:grid;place-items:center;min-height:46px;box-sizing:border-box;padding:6px 4px;border-radius:13px;background:#ffffff12;border:2px solid var(--c);color:#fff;font-weight:900;font-size:clamp(14px,4.4cqw,18px);line-height:1.15;transition:transform .12s,background .12s}
#quiz .a span+span{--c:#ffb52e}
#quiz .a small{display:block;font-size:12px;font-weight:600;line-height:1.2;opacity:.82}#quiz.long .a span{font-size:15px;min-height:56px;text-wrap:balance}
#quiz .a .on{background:var(--c);color:#06203a;transform:scale(1.03)}
#quiz .a .right{background:#13804a;border-color:#7df0b0;color:#fff}
#quiz .a .wrong{background:#a5322a;border-color:#ffb0a6;color:#fff}
@media(prefers-reduced-motion:reduce){#quiz .qcard{animation:none}#quiz .a span{transition:none}}`;

export function createQuiz({ scene, landmarks, onAnswer }) {
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const ui = document.createElement('div'); ui.id = 'quiz';
  const ASK = en ? 'Which city is this from?' : 'Бұл қай қала? <small lang="ru">Из какого города?</small>';
  const ASK_PLACE = en ? 'What is this place?' : 'Бұл қай жер? <small lang="ru">Что это за место?</small>';
  ui.innerHTML = `<div class="qcard"><div class="q">${ASK}</div><div class="bar"><i></i></div><div class="a"><span></span><span></span></div></div>`;
  document.getElementById('game').append(ui);
  const line = ui.querySelector('.q'), pills = ui.querySelectorAll('.a span'), bar = ui.querySelector('.bar i');

  // ---------- две арки: стойки, перекладина и щит с названием города ----------
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  // левая — бирюзовая, правая — янтарная: те же цвета у кнопок и дорожек на асфальте
  const TINT = ['#12a9bb', '#f09a1a'], H = 4.2, BW = 3.3, BH = 1.5;
  const box = new THREE.BoxGeometry(1, 1, 1), curve = new THREE.TorusGeometry(1, .07, 6, 28, Math.PI);
  const white = new THREE.MeshStandardMaterial({ color: 0xf7f4ec, roughness: .5 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2b83a, roughness: .3, metalness: .55, emissive: 0x5a3a00, emissiveIntensity: .5 });
  // силуэт щита: плечи и купол посередине, как у портала
  function outline(p, w, h) {
    const l = -w / 2, b = -h / 2, sh = h * .3;
    p.moveTo(l, b); p.lineTo(-l, b); p.lineTo(-l, sh - .08); p.quadraticCurveTo(-l, sh, -l - .12, sh); p.lineTo(w * .27, sh);
    p.quadraticCurveTo(w * .2, h / 2, 0, h / 2); p.quadraticCurveTo(-w * .2, h / 2, -w * .27, sh);
    p.lineTo(l + .12, sh); p.quadraticCurveTo(l, sh, l, sh - .08); p.closePath();
    return p;
  }
  const slab = new THREE.ExtrudeGeometry(outline(new THREE.Shape(), BW + .16, BH + .16), { depth: .22, bevelEnabled: false, curveSegments: 14 });
  const face = new THREE.ShapeGeometry(outline(new THREE.Shape(), BW, BH), 14);
  { const p = face.attributes.position, uv = face.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / BW + .5, p.getY(i) / BH + .5); }
  // завиток қошқар мүйіз
  function horn(x, cx, cy, s) {
    x.lineWidth = s * .26; x.lineCap = 'round';
    for (const d of [-1, 1]) { x.beginPath(); x.moveTo(cx, cy + s); x.lineTo(cx, cy); x.bezierCurveTo(cx, cy - s, cx + d * s * 1.5, cy - s, cx + d * s * 1.4, cy + s * .05); x.bezierCurveTo(cx + d * s * 1.3, cy + s * .6, cx + d * s * .6, cy + s * .45, cx + d * s * .8, cy); x.stroke(); }
  }
  function carpetTex(color) {                          // дорожка со стрелками, вдали тает
    const c = document.createElement('canvas'); c.width = 128; c.height = 1024;
    const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 1024);
    gr.addColorStop(0, color + 'e0'); gr.addColorStop(.55, color + '90'); gr.addColorStop(1, color + '00');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 1024);
    x.strokeStyle = '#fff'; x.lineWidth = 15; x.lineJoin = 'round';
    for (let i = 0; i < 6; i++) { x.globalAlpha = .9 - i * .14; const y = 70 + i * 150; x.beginPath(); x.moveTo(30, y + 52); x.lineTo(64, y); x.lineTo(98, y + 52); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  const RUN = 30;
  // табличка у дороги: город и название места, появляется после ответа
  const SIGN = 54, sc = document.createElement('canvas'); sc.width = 1024; sc.height = 400;
  const signMap = new THREE.CanvasTexture(sc); signMap.colorSpace = THREE.SRGBColorSpace; signMap.anisotropy = 8;
  const sign = new THREE.Group(); sign.visible = false; scene.add(sign);
  {
    const put = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); sign.add(o); };
    const wood = new THREE.MeshStandardMaterial({ color: 0xf2b83a, roughness: .35, metalness: .4, emissive: 0x5a3a00, emissiveIntensity: .5 });
    put(new THREE.BoxGeometry(7.3, 3.05, .22), wood, 0, 4.1, 0); put(new THREE.PlaneGeometry(7, 2.75), new THREE.MeshBasicMaterial({ map: signMap }), 0, 4.1, .13);
    for (const x of [-2.7, 2.7]) put(new THREE.CylinderGeometry(.13, .17, 2.8, 8), wood, x, 1.4, 0);
  }
  function printSign(city, lines) {
    const x = sc.getContext('2d'), fit = (s, px, y, color) => { x.font = `900 ${px}px system-ui, sans-serif`; const wide = x.measureText(s).width; if (wide > 950) x.font = `900 ${Math.max(28, Math.floor(px * 950 / wide))}px system-ui, sans-serif`; x.fillStyle = color; x.fillText(s, 512, y); };
    x.fillStyle = '#0b3355'; x.fillRect(0, 0, 1024, 400); x.textAlign = 'center'; x.textBaseline = 'middle';
    const two = lines.length > 1;
    fit(city.toUpperCase(), 150, two ? 108 : 135, '#ffffff'); fit(lines[0], 76, two ? 242 : 288, '#ffe08a'); if (two) fit(lines[1], 58, 334, '#bfe0f2');
    signMap.needsUpdate = true;
  }
  const arches = TINT.map((color) => {
    const g = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ color, roughness: .45, emissive: color, emissiveIntensity: .22 });
    const add = (geo, m, y, sx, sy, sz, to = g) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.scale.set(sx, sy, sz); to.add(o); return o; };
    const posts = [0, 1].map(() => {
      const p = new THREE.Group(); g.add(p);
      add(box, white, H / 2, .26, H, .3, p); add(box, paint, H * .47, .28, H * .5, .32, p);
      add(box, gold, .16, .4, .32, .46, p); for (const y of [H * .21, H * .73, H - .06]) add(box, gold, y, .34, .1, .4, p);
      return p;
    });
    const beam = add(box, white, H + .06, 1, .24, .34), rim = add(box, gold, H - .09, 1, .07, .38);
    const arc = add(curve, gold, H - 1.05, 1, .95, 1);
    const c = document.createElement('canvas'); c.width = 768; c.height = 349;
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const board = new THREE.Group(); g.add(board);
    add(slab, gold, 0, 1, 1, 1, board).position.z = -.08;
    add(face, new THREE.MeshBasicMaterial({ map }), 0, 1, 1, 1, board).position.z = .15;
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(1, RUN), new THREE.MeshBasicMaterial({ map: carpetTex(color), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, .035, RUN / 2); g.add(carpet);
    root.add(g);
    return { g, posts, beam, rim, arc, board, map, c, carpet, color };
  });
  function print(a, text, bg) {
    const x = a.c.getContext('2d'), w = a.c.width, h = a.c.height, gr = x.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, bg || a.color); gr.addColorStop(.42, bg || a.color); gr.addColorStop(.43, '#0b3355'); gr.addColorStop(1, '#06203a');
    if (bg) { x.fillStyle = bg; } else x.fillStyle = gr;
    x.fillRect(0, 0, w, h);
    x.strokeStyle = x.fillStyle = '#fff3cf';
    horn(x, w / 2, 62, 27);
    for (const d of [-1, 1]) for (let i = 0; i < 2; i++) horn(x, w / 2 + d * (190 + i * 100), 108, 14);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    // длинное название — в две строки
    const words = text.split(' '), rows = text.length > 13 && words.length > 1 ? null : [text];
    const two = rows || words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]).sort((p, q) => Math.max(...p.map((v) => v.length)) - Math.max(...q.map((v) => v.length)))[0];
    let px = two.length > 1 ? 96 : 150; x.font = `900 ${px}px system-ui, sans-serif`;
    const wide = Math.max(...two.map((v) => x.measureText(v).width));
    if (wide > w - 60) { px = Math.max(44, Math.floor(px * (w - 60) / wide)); x.font = `900 ${px}px system-ui, sans-serif`; }
    two.forEach((v, i) => x.fillText(v, w / 2, h * (two.length > 1 ? .735 : .715) + (i - (two.length - 1) / 2) * Math.min(96, px * 1.06)));
    a.map.needsUpdate = true;
  }
  // ширина и место арок зависят от улицы: проспект (3 полосы), широкая (4), двор и парк (2)
  function layout() {
    const [l, r, w] = avenue.wide ? [(laneX(-2) + laneX(-1)) / 2, (laneX(0) + laneX(1)) / 2, avenue.width * 2 - .3]
      : avenue.yard ? [laneX(0), laneX(1), 2.3] : [laneX(-1), laneX(1), CFG.laneWidth + .15];
    const k = THREE.MathUtils.clamp((r - l) / 3.6, .68, 1.35);
    arches.forEach((a, i) => {
      a.g.position.x = i ? r : l;
      a.posts[0].position.x = -w / 2; a.posts[1].position.x = w / 2;
      a.beam.scale.x = w + .4; a.rim.scale.x = w + .46; a.arc.scale.x = w / 2 - .1; a.carpet.scale.x = w - .25;
      a.board.scale.set(k, k, 1); a.board.position.y = H + .2 + (BH / 2 + .06) * k;
    });
  }
  // 0 — левая арка, 1 — правая, -1 — между ними
  const choice = (lane) => avenue.classic ? (lane < 0 ? 0 : lane > 0 ? 1 : -1) : avenue.wide ? (lane < 0 ? 0 : 1) : lane <= 0 ? 0 : 1;

  let cur = null, right = 0, prev = -1, hold = 0, asked = 0;
  function start(q) {
    // чаще спрашиваем про само место, каждый третий раз — про город
    const ask = PLACES[q.place], byPlace = !!ask && (asked++ % 3 !== 2 || !CITY[q.city]);
    cur = q; hold = 0; line.innerHTML = byPlace ? ASK_PLACE : ASK; ui.classList.remove('after', 'done'); ui.classList.toggle('long', byPlace);
    right = rnd() < .5 ? 0 : 1;
    let mine = [cityName(q.city), ''], other;
    if (byPlace) { const form = (p) => en ? [p[1], ''] : [p[0], p[2] === p[0] ? '' : p[2]]; mine = form(ask); other = form(otherPlace(q.place, rnd)); }
    else { const others = Object.keys(CITY).filter((id) => id !== q.city); other = [cityName(others[Math.floor(rnd(0, others.length)) % others.length]), '']; }
    q.names = right ? [other, mine] : [mine, other]; q.answer = mine[0];
    arches.forEach((a, i) => { print(a, q.names[i][0]); a.carpet.visible = true; });
    pills.forEach((p, i) => { pill(p, i ? q.names[i][0] + ' →' : '← ' + q.names[i][0], q.names[i][1]); p.className = ''; });
  }
  function pill(p, text, note) { const b = document.createElement('b'); b.textContent = text.replace(/-/g, '\u2011'); if (note) { const e = document.createElement('small'); e.lang = 'ru'; e.textContent = note; b.append(e); } p.replaceChildren(b); }
  function finish(pick) {
    cur.done = true; hold = 2.6; ui.classList.add('done');
    pills.forEach((p, i) => { pill(p, (i === right ? '✓ ' : '') + cur.names[i][0], cur.names[i][1]); p.className = i === right ? 'right' : i === pick ? 'wrong' : ''; });
    print(arches[right], cur.names[right][0], '#13804a');
const result = onAnswer(pick < 0 ? 'skip' : pick === right ? 'right' : 'wrong', cur.answer), lines = t(cur.place).split(' · ');
    line.textContent = result;
    for (const s of ui.classList.contains('long') ? [cityName(cur.city) + ' · ' + lines[0], ...lines.slice(1)] : lines) { const e = document.createElement('em'); e.textContent = s; line.append(e); }
    printSign(cityName(cur.city), lines);
  }
  // шрифт и холсты табличек готовим в меню
  function prewarm() { for (const a of arches) print(a, 'Алматы мұнарасы'); printSign('Алматы', ['Алматы', 'Алматы']); }
  function reset() { cur = null; prev = -1; hold = 0; root.visible = sign.visible = false; ui.classList.remove('show'); }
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
        else bar.style.transform = `scaleX(${THREE.MathUtils.clamp(ahead / SHOW, 0, 1)})`, pills.forEach((p, i) => p.classList.toggle('on', i === pick));
      } else hold -= dt;
      // после ответа название остаётся на экране, пока бежим мимо
      const beside = cur.done && ahead > -88;
      if (cur.done && hold <= 0 && !ui.classList.contains('after')) { line.firstChild.textContent = cityName(cur.city); ui.classList.add('after'); ui.classList.remove('done'); }
      ui.classList.toggle('show', running && (cur.done ? hold > 0 || beside : ahead < SHOW));
      sign.visible = cur.done && ahead > -SIGN - 8;
      sign.position.set(CFG.roadHalf + CFG.sidewalk + 4, 0, -(ahead + SIGN)); sign.rotation.y = -.22;
      if (cur.done && hold <= 0 && !beside) { cur = null; root.visible = sign.visible = false; ui.classList.remove('show'); }
    }
    prev = running ? d : -1;
  }
  return { prewarm, update, reset, get active() { return !!cur && cur.gate - prev < SHOW; }, get right() { return right; } };
}
