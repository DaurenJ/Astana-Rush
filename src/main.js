// Astana Rush — этап 1: дорога, персонаж, бег, полосы, прыжок, подкат, камера.
import * as THREE from 'three';
import { CFG } from './config.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';
import { createTrack, speedAt } from './track.js';
import { createLandmarks } from './landmarks.js';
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
// настоящий персонаж грузится в фоне; до этого бегает временный
new GLTFLoader().load('assets/hero.glb', (g) => player.setHero(g), undefined, (e) => console.warn('hero.glb', e));
const $ = (id) => document.getElementById(id);
const hud = { dist: $('dist'), coins: $('coins'), best: $('best'), hint: $('hint'), over: $('over'), place: $('place') };

// рекорд хранится в браузере игрока
const BEST_KEY = 'astanaRush.best';
let best = 0;
try { best = +localStorage.getItem(BEST_KEY) || 0; } catch { /* приватный режим */ }
hud.best.textContent = best ? 'Рекорд ' + best + ' м' : '';

// состояние забега: 'run' — бежим, 'dead' — падаем, 'over' — экран итогов
let state = 'run', deadT = 0, speed = CFG.speedStart, shake = 0;

function gameOver() {
  state = 'over';
  const dist = Math.floor(player.st.distance);
  const record = dist > best;
  if (record) { best = dist; try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* */ } }
  $('oDist').textContent = dist + ' м';
  $('oCoins').textContent = track.coins;
  $('oBest').textContent = best + ' м';
  $('oNew').hidden = !record;
  hud.over.hidden = false;
  hud.best.textContent = 'Рекорд ' + best + ' м';
}

function restart() {
  hud.over.hidden = true;
  player.reset();
  track.reset();
  world.refresh(0);
  input.clear();
  state = 'run'; deadT = 0; speed = CFG.speedStart;
}
$('again').addEventListener('click', restart);
addEventListener('keydown', (e) => { if (state === 'over' && (e.code === 'Space' || e.code === 'Enter')) restart(); });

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
document.addEventListener('visibilitychange', () => { paused = document.hidden; last = performance.now(); });

// один шаг игры (без отрисовки)
function step(dt) {
  for (let a; (a = input.next());) {
    if (state !== 'run') continue;
    player.act(a);
    if (hintShown) { hintShown = false; hud.hint.classList.add('hide'); }
  }

  if (state === 'run') {
    speed = speedAt(player.st.distance);
  } else {
    speed = Math.max(0, speed - dt * 60);            // резкая остановка после удара
    deadT += dt;
    if (state === 'dead' && deadT > 1.4) gameOver();
  }

  player.setGround(track.groundAt(player.st.x, player.st.y, player.st.distance));
  player.update(dt, speed);
  world.update(dt, speed, player.st.distance);
  placeLabel = landmarks.update(player.st.distance);
  track.update(dt, player.st.distance, Math.max(speed, 1), state === 'run');

  if (state === 'run') {
    const hb = player.hitbox();
    lastHit = window.__game?.god ? null : track.hit(hb.x, hb.y, hb.h, player.st.distance);
    // удар в бок во время смены полосы (мы уже поравнялись с машиной) — только отскок
    const side = lastHit && player.st.laneT < 1 && lastHit.s < player.st.distance - 0.2 && lastHit.p.block;
    if (side) {
      player.bounce();
      shake = 0.5;
      lastHit = null;
      if (navigator.vibrate) try { navigator.vibrate(40); } catch { /* */ }
    } else if (lastHit) {
      state = 'dead';
      player.die();
      shake = 1;
      if (navigator.vibrate) try { navigator.vibrate(120); } catch { /* */ }
    } else {
      track.collect(hb.x, hb.y, hb.h, player.st.distance);
    }
  }
  updateCamera(dt);
}
let lastHit = null, placeLabel = null, shownLabel = null;

function frame(now) {
  requestAnimationFrame(frame);
  if (paused) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  renderer.render(scene, camera);
  hud.dist.textContent = Math.floor(player.st.distance) + ' м';
  hud.coins.textContent = track.coins;
  // название места, мимо которого бежим
  if (placeLabel !== shownLabel) {
    shownLabel = placeLabel;
    if (placeLabel) { hud.place.querySelector('b').textContent = placeLabel.name; hud.place.querySelector('span').textContent = placeLabel.ru; }
    hud.place.classList.toggle('show', !!placeLabel);
  }
}
requestAnimationFrame(frame);
setTimeout(() => { hintShown = false; hud.hint.classList.add('hide'); }, 6000);

// для проверки в браузере
window.__game = {
  landmarks,
  CFG, player, track, restart, act: (a) => player.act(a),
  get state() { return state; }, get lastHit() { return lastHit && lastHit.type; },
  // перенестись на дистанцию d (для проверки достопримечательностей)
  teleport(d) { player.st.distance = d; world.refresh(d); },
  god: false,
  sim(sec, dt = 1 / 60, draw = false) { for (let t = 0; t < sec; t += dt) step(dt); if (draw) renderer.render(scene, camera); },
};
