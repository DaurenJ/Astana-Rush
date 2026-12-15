// Astana Rush — этап 1: дорога, персонаж, бег, полосы, прыжок, подкат, камера.
import * as THREE from 'three';
import { CFG } from './config.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';
import { createTrack, speedAt } from './track.js';
import { createLandmarks } from './landmarks.js';
import { createDelivery } from './delivery.js';
import { BAGS } from './courier.js';
import { GIVE_TIME } from './player.js';
import { audio } from './audio.js';
import { DISTRICT, setDistrict } from './district.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const root = document.getElementById('game');

// ---------- рендер ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
root.prepend(renderer.domElement);

const scene = new THREE.Scene();
const SKY_TOP = new THREE.Color(0x3f8fe0), SKY_LOW = new THREE.Color(0xcfe8f7);
scene.background = (() => {
  const c = document.createElement('canvas');
  c.width = 2; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#' + SKY_TOP.getHexString());
  gr.addColorStop(0.55, '#8fc6ef');
  gr.addColorStop(1, '#' + SKY_LOW.getHexString());
  g.fillStyle = gr;
  g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
scene.fog = new THREE.Fog(SKY_LOW, CFG.viewDistance * 0.45, CFG.viewDistance);
// камера видит дальше тумана — для достопримечательностей на горизонте

// свет: небо + солнце сбоку-сверху, тень только у персонажа и близких объектов
scene.add(new THREE.HemisphereLight(0xdaf0ff, 0x6f8f5a, 1.15));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
sun.position.set(-6, 12, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
const sc = sun.shadow.camera;
sc.left = -8; sc.right = 8; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 40;
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);

// ---------- игра ----------
const world = createWorld(scene);
const landmarks = createLandmarks(scene);
world.refresh(0, landmarks.clear);
const track = createTrack(scene);
const player = createPlayer(scene);
const input = createInput(root);
const delivery = createDelivery(scene);
// настоящий персонаж грузится в фоне; до этого бегает временный
new GLTFLoader().load('assets/hero.glb', (g) => player.setHero(g), undefined, (e) => console.warn('hero.glb', e));
const $ = (id) => document.getElementById(id);
const hud = { dist: $('dist'), coins: $('coins'), best: $('best'), hint: $('hint'), over: $('over'), place: $('place'),
  timer: $('timer'), deliv: $('deliv'), bonus: $('bonus') };

// рекорд хранится в браузере игрока
const BEST_KEY = 'astanaRush.best';
let best = 0;
try { best = +localStorage.getItem(BEST_KEY) || 0; } catch { /* приватный режим */ }
hud.best.textContent = best ? 'Рекорд ' + best + ' м' : '';

// состояние: 'menu' — стартовый экран, 'run' — бежим, 'dead' — падаем/остановился, 'over' — итоги
let state = 'menu', deadT = 0, speed = 0, shake = 0, runT = 0, gamePaused = false;
player.st.menu = true;
$('menuBest').textContent = best ? 'Рекорд: ' + best + ' м' : '';

// звук включается только после первого касания — так требуют браузеры
const unlockAudio = () => { audio.unlock(); if (state === 'menu') audio.music('menu'); };
root.addEventListener('pointerdown', unlockAudio);
addEventListener('keydown', unlockAudio);

function updateSoundUI() {
  for (const b of document.querySelectorAll('.soundBtn')) {
    b.textContent = audio.enabled ? '♪ Звук: вкл' : '♪ Звук: выкл';
    b.setAttribute('aria-pressed', String(audio.enabled));
  }
}
const toggleSound = () => { audio.unlock(); audio.setEnabled(!audio.enabled); updateSoundUI(); };
for (const b of document.querySelectorAll('.soundBtn')) b.addEventListener('click', toggleSound);
updateSoundUI();

function startGame() {
  if (state !== 'menu') return;
  audio.unlock(); audio.click(); audio.music('run');
  state = 'run'; runT = 0;
  player.st.menu = false;                     // разворачивается спиной и бежит
  root.classList.remove('menu');
  input.clear();
  hud.hint.classList.remove('hide');
  setTimeout(() => { hintShown = false; hud.hint.classList.add('hide'); }, 6000);
}
$('start').addEventListener('click', startGame);
// выбор берега: город собирается при загрузке, поэтому смена — перезагрузка страницы
for (const b of document.querySelectorAll('#route button')) {
  b.setAttribute('aria-pressed', String(b.dataset.d === DISTRICT));
  b.addEventListener('click', () => {
    if (b.dataset.d === DISTRICT) return;
    audio.click?.();
    setDistrict(b.dataset.d);
    location.reload();
  });
}

function setPause(on) {
  if (state !== 'run' && on) return;
  gamePaused = on;
  audio.suspend(on);
  $('pause').hidden = !on;
  last = performance.now();
}
$('pauseBtn').addEventListener('click', () => setPause(true));
$('resume').addEventListener('click', () => setPause(false));
let timeLeft = CFG.timeStart, endReason = 'crash';

// доставки: k — номер следующей точки; phase: idle → approach → hand → leave
const dv = { k: 0, phase: 'idle', t: 0, slow: 1, count: 0, bag: 0, mark: 0, passed: false }; // mark — цвет метки текущей точки
const deliveryS = (k) => CFG.deliveryFirst + k * CFG.deliveryEvery;

function showBonus(text) {
  hud.bonus.textContent = text;
  hud.bonus.classList.remove('pop');
  void hud.bonus.offsetWidth;                 // перезапуск анимации
  hud.bonus.classList.add('pop');
}

function updateDelivery(dt) {
  const d = player.st.distance, s = deliveryS(dv.k), ahead = s - d;
  if (dv.phase === 'idle' && ahead < 48 && state === 'run') {
    dv.phase = 'approach';
    player.forceLane(1);                      // к правому тротуару
  }
  if (dv.phase === 'approach' && ahead <= 1.2) {
    dv.phase = 'hand'; dv.t = 0; dv.passed = false;
    player.give();                           // останавливается и протягивает руку
  }
  if (dv.phase === 'hand') {
    dv.t += dt;
    // сумка уходит, когда рука вытянута
    if (!dv.passed && dv.t > GIVE_TIME * 0.38) {
      dv.passed = true;
      dv.bag = (dv.bag + 1) % BAGS.length;
      delivery.handover(player.swapBag(BAGS[dv.bag]));
      audio.delivery();
      dv.count++;
      timeLeft += CFG.deliveryTime;
      showBonus('+' + CFG.deliveryTime + ' с · Жеткізілді!');
      hud.deliv.textContent = dv.count;
    }
    if (dv.t > GIVE_TIME * 0.85) dv.phase = 'leave';
  }
  if (dv.phase === 'leave' && ahead < -28) { dv.phase = 'idle'; dv.k++; dv.mark = dv.bag; delivery.renew(); }
  // замедление у точки и разгон после
  // у точки: подходит шагом, на передаче почти стоит, потом разгоняется
  // при подходе тормозит плавно, по мере приближения (последние ~22 м)
  const target = dv.phase === 'approach' ? THREE.MathUtils.clamp(ahead / 22, CFG.deliverySlow, 1)
    : dv.phase === 'hand' ? 0.02 : 1;
  dv.slow += (target - dv.slow) * Math.min(1, dt * (dv.phase === 'hand' ? 7 : target < 1 ? 2.6 : 1.6));
  delivery.update(dt, deliveryS(dv.k), d, BAGS[dv.mark]);
}

function gameOver() {
  state = 'over';
  $('oTitle').textContent = endReason === 'time' ? 'Уақыт бітті!' : 'Забег окончен';
  $('oDeliv').textContent = dv.count;
  const dist = Math.floor(player.st.distance);
  const record = dist > best;
  if (record) { best = dist; try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* */ } player.celebrate(); audio.record(); }
  $('oDist').textContent = dist + ' м';
  $('oCoins').textContent = track.coins;
  $('oBest').textContent = best + ' м';
  $('oNew').hidden = !record;
  hud.over.hidden = false;
  hintShown = false; hud.hint.classList.add('hide');
  hud.best.textContent = 'Рекорд ' + best + ' м';
}

function restart() {
  hud.over.hidden = true;
  player.reset();
  track.reset();
  world.refresh(0);
  input.clear();
  state = 'run'; deadT = 0; speed = CFG.speedStart;
  timeLeft = CFG.timeStart; endReason = 'crash';
  audio.click(); audio.music('run');
  Object.assign(dv, { k: 0, phase: 'idle', t: 0, slow: 1, count: 0, bag: 0, mark: 0 });
  delivery.renew();
  hud.deliv.textContent = 0;
}
$('again').addEventListener('click', restart);
addEventListener('keydown', (e) => {
  const go = e.code === 'Space' || e.code === 'Enter';
  if (state === 'over' && go) restart();
  else if (state === 'menu' && (go || e.code === 'ArrowUp')) startGame();
  else if (e.code === 'Escape' || e.code === 'KeyP') setPause(!gamePaused);
  if (e.code === 'KeyM') toggleSound();
});

let W = 0, H = 0;
function resize() {
  const vw = innerWidth, vh = innerHeight;
  // телефон — весь экран; компьютер — вертикальная колонка 9:16 по центру
  const cw = vw / vh > 9 / 16 ? Math.round(vh * 9 / 16) : vw;
  root.style.width = cw + 'px';
  root.style.height = vh + 'px';
  W = cw; H = vh;
  renderer.setSize(W, H);
  camera.aspect = W / H;
  // держим одинаковую ширину обзора дороги на любом экране
  const v = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(CFG.hfov / 2)) / camera.aspect);
  camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(v), 50, 82);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

let camX = 0, camY = CFG.camHeight;
function updateCamera(dt) {
  const k = 1 - Math.exp(-dt * 10);
  shake = Math.max(0, shake - dt * 2.5);
  camX += (player.st.x * CFG.camFollowX - camX) * k;
  camY += (CFG.camHeight + player.st.y * 0.35 - camY) * (1 - Math.exp(-dt * 6));
  const sh = shake * shake * 0.35;
  camera.position.set(camX + (Math.random() - 0.5) * sh, camY + (Math.random() - 0.5) * sh, CFG.camBack);
  camera.lookAt(camX * 0.6, CFG.camLookHeight + player.st.y * 0.25, -CFG.camLookAhead);
  // тень следует за персонажем
  sun.position.set(player.st.x - 6, 12, 4);
  sun.target.position.set(player.st.x, 0, -3);
}

let last = performance.now(), paused = false, hintShown = true;
document.addEventListener('visibilitychange', () => {
  paused = document.hidden; last = performance.now();
  if (document.hidden) setPause(true);         // свернули игру — пауза, вернёмся сами
});

// один шаг игры (без отрисовки)
function step(dt) {
  for (let a; (a = input.next());) {
    if (state !== 'run' || dv.phase === 'approach' || dv.phase === 'hand') continue; // у точки доставки — сам
    const was = { air: player.st.air, slide: player.st.slideT > 0, lane: player.st.lane };
    player.act(a);
    if (!was.air && player.st.air) audio.jump();
    else if (!was.slide && player.st.slideT > 0) audio.slide();
    else if (was.lane !== player.st.lane) audio.lane();
    if (hintShown) { hintShown = false; hud.hint.classList.add('hide'); }
  }

  updateDelivery(dt); // на стартовом экране точка просто стоит на своём месте впереди
  if (state === 'menu') {
    speed = 0;
  } else if (state === 'run') {
    runT += dt;
    // плавный старт: разгон за первые ~0.8 с
    speed = speedAt(player.st.distance) * dv.slow * Math.min(1, 0.15 + runT / 0.8);
    timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; state = 'dead'; endReason = 'time'; deadT = 0; player.st.tired = true; audio.timeUp(); }
    // мало времени — тикает каждую секунду
    const sec = Math.ceil(timeLeft);
    if (timeLeft < 10 && sec !== lastTick) { lastTick = sec; audio.tickLow(); }
  } else {
    speed = Math.max(0, speed - dt * (endReason === 'time' ? 14 : 60)); // после удара — резко, без времени — плавно
    deadT += dt;
    if (state === 'dead' && deadT > 1.4) gameOver();
  }

  player.setGround(track.groundAt(player.st.x, player.st.y, player.st.distance));
  const wasAir = player.st.air;
  player.update(dt, speed);
  sounds(dt, wasAir);
  world.update(dt, speed, player.st.distance);
  placeLabel = landmarks.update(player.st.distance);
  track.update(dt, player.st.distance, Math.max(speed, 1), state === 'run', dv.slow);

  if (state === 'run') {
    const hb = player.hitbox();
    lastHit = window.__game?.god ? null : track.hit(hb.x, hb.y, hb.h, player.st.distance);
    // удар в бок во время смены полосы (мы уже поравнялись с машиной) — только отскок
    const side = lastHit && player.st.laneT < 1 && lastHit.s < player.st.distance - 0.2 && lastHit.p.block;
    if (side) {
      player.bounce();
      audio.bonk();
      shake = 0.5;
      lastHit = null;
      if (navigator.vibrate) try { navigator.vibrate(40); } catch { /* */ }
    } else if (lastHit) {
      state = 'dead'; endReason = 'crash';
      audio.crash();
      player.die();
      shake = 1;
      if (navigator.vibrate) try { navigator.vibrate(120); } catch { /* */ }
    } else {
      const n = track.collect(hb.x, hb.y, hb.h, player.st.distance);
      if (n) {
        timeLeft += n * CFG.coinTime;
        coinStreak = performance.now() - lastCoin < 700 ? coinStreak + 1 : 0;
        lastCoin = performance.now();
        audio.coin(coinStreak);
      }
    }
  }
  updateCamera(dt);
}
let lastHit = null, placeLabel = null, shownLabel = null;
let lastTick = -1, coinStreak = 0, lastCoin = 0, stepAcc = 0;

// шаги в такт бегу/шагу, приземления, сигналы встречных машин, темп музыки
function sounds(dt, wasAir) {
  const st = player.st;
  if (state !== 'run') return;
  audio.setTempo(speed);
  if (wasAir && !st.air) audio.land();
  if (!st.air && st.slideT <= 0 && speed > 0.5) {
    const rate = speed < 6.5 ? speed * 1.1 : speed * 0.334; // шагов в секунду (шаг / бег)
    stepAcc += dt * rate;
    if (stepAcc >= 1) { stepAcc -= 1; audio.step(speed < 6.5 ? 0.7 : 1); }
  }
  for (const o of track.obstacles) {
    if (!o.v || o.honked) continue;
    const ahead = o.s - st.distance;
    // встречная в нашей полосе — сигналит заранее; в соседней — иногда, когда проезжает рядом
    if ((o.lane === st.lane && ahead < 30 && ahead > 3) || (Math.abs(o.lane - st.lane) === 1 && ahead < 8 && ahead > 0 && Math.random() < 0.35)) {
      o.honked = true;
      audio.horn(o.type === 'bus');
    } else if (ahead < 0) o.honked = true;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  if (paused) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!gamePaused) step(dt);
  renderer.render(scene, camera);
  hud.dist.textContent = Math.floor(player.st.distance) + ' м';
  hud.coins.textContent = track.coins;
  const sec = Math.ceil(timeLeft);
  hud.timer.textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  hud.timer.classList.toggle('low', timeLeft < 10 && state === 'run');
  // название места, мимо которого бежим
  if (placeLabel !== shownLabel) {
    shownLabel = placeLabel;
    if (placeLabel) { hud.place.querySelector('b').textContent = placeLabel.name; hud.place.querySelector('span').textContent = placeLabel.ru; }
    hud.place.classList.toggle('show', !!placeLabel);
  }
}
requestAnimationFrame(frame);

// для проверки в браузере
window.__game = {
  landmarks, dv, startGame, setPause, audio,
  get timeLeft() { return timeLeft; }, set timeLeft(v) { timeLeft = v; },
  CFG, player, track, restart, act: (a) => player.act(a),
  get state() { return state; }, get lastHit() { return lastHit && lastHit.type; },
  // перенестись на дистанцию d (для проверки достопримечательностей)
  teleport(d) { player.st.distance = d; world.refresh(d); },
  god: false,
  sim(sec, dt = 1 / 60, draw = false) { for (let t = 0; t < sec; t += dt) step(dt); if (draw) renderer.render(scene, camera); },
};
