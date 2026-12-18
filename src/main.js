// Astana Rush — этап 1: дорога, персонаж, бег, полосы, прыжок, подкат, камера.
import * as THREE from 'three';
import { CFG, avenue, laneX } from './config.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';
import { createTrack, speedAt } from './track.js';
import { createLandmarks, setLandmarkModels } from './landmarks.js';
import { createDelivery, setKioskModel } from './delivery.js';
import { createInspector } from './inspector.js';
import { createWeather } from './weather.js';
import { createLRT } from './lrt.js';
import { createEvents } from './events.js';
import { createTurns } from './turns.js';
import { setTreesWinter, setTreeModels, setTreeBillboards, updateTreeBillboards, setMeshyTrees } from './trees.js';
import { setCityNight, setCityModels, setLampModel } from './city.js';
import { setVehiclesNight, setCarModels, setCarArt, setWorkerModel, setWorkProps, setTruckModels } from './props.js';
import { loadCarSprites, updateCarSprites } from './carsprites.js';
import { createEnergyFx } from './energy.js';
import { setPeopleModel, addQuaterniusPerson, PEOPLE_FILES, addMeshyPerson, MESHY_PEOPLE, setHeroClips } from './people.js';
import { convertClips } from './retarget.js';
import { BAGS } from './courier.js';
import { progress } from './progress.js';
import { createShop } from './shop.js';
import { createTutorial } from './tutorial.js';
import { createPerf } from './perf.js';
import { setupInstall } from './install.js';
import { t, th, applyStatic } from './i18n.js';
import { OUTFITS, outfitById } from './outfits.js';
import { createSettings } from './settings.js';
import { shareResult } from './share.js';
import { leaderboard } from './leaderboard.js';
import { createLeaderboardUI } from './lbui.js';
import { NEW_YEAR } from './newyear.js';
applyStatic();                                   // надписи страницы — на выбранном языке
if (NEW_YEAR) document.getElementById('nyBadge').hidden = false;
import { GIVE_TIME } from './player.js';
import { audio } from './audio.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const root = document.getElementById('game');

// ---------- рендер ----------
const boot = window.__boot;
boot.stage = 'WebGL 2';
let renderer;
try {
  const low = new URLSearchParams(location.search).get('q') === '3';
  renderer = new THREE.WebGLRenderer({ antialias: !low, powerPreference: low ? 'default' : 'high-performance' });
} catch (error) {
  boot.fail(error, 1);
  throw error;
}
renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  boot.context(true);
  if (window.__game?.state === 'run') setPause(true);
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  boot.context(false);
  if (window.__game) { input.clear(); last = performance.now(); }
});
boot.stage = 'models';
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
const skySummer = scene.background;
const skyWinter = (() => {
  const c = document.createElement('canvas');
  c.width = 2; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#8e9eae'); gr.addColorStop(0.6, '#c3cdd6'); gr.addColorStop(1, '#e3e8ec');
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
// камера видит дальше тумана — для достопримечательностей на горизонте

// свет: небо + солнце сбоку-сверху, тень только у персонажа и близких объектов
const hemi = new THREE.HemisphereLight(0xdaf0ff, 0x858c7c, 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
sun.position.set(-6, 12, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
const sc = sun.shadow.camera;
sc.left = -8; sc.right = 8; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 40;
sun.shadow.bias = -0.0005;
let W = 0, H = 0;                               // размер холста
// FPS (?fps=1) и автокачество для слабых телефонов
const perf = createPerf({ THREE, renderer, sun, getSize: () => [W, H], isRunning: () => state === 'run' && !gamePaused });
scene.add(sun, sun.target);

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);

// ---------- игра ----------
// кузова машин из Blender — до создания мира (иначе первые машины будут старыми коробками)
// полоса на экране загрузки: считаем скачанные файлы
THREE.DefaultLoadingManager.onProgress = (url, n, total) => window.__loadProgress?.(n / Math.max(total, 18));
let workerGltf = Promise.resolve(null);   // строитель у дорожных работ (см. ниже)
{
  const ld = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [cars, people, trees, lrtM, bait] = await Promise.allSettled([ld.loadAsync('assets/cars.glb'), ld.loadAsync('assets/people.glb'), ld.loadAsync('assets/trees.glb'), ld.loadAsync('assets/lrt.glb'), ld.loadAsync('assets/models/baiterek.glb')]);
  if (bait.status === 'fulfilled') setLandmarkModels({ baiterek: bait.value.scene });   // Байтерек из Meshy
  // остальные достопримечательности из Meshy (если файл есть — заменяет самодельную модель)
  // дома из Meshy
  await Promise.all(['b_lornament', 'b_lglass', 'b_rpanel', 'b_rbrick', 's_closed', 's_open'].map((n) =>
    ld.loadAsync('assets/models/' + n + '.glb').then((g) => setCityModels({ [n.replace(/^b_/, '')]: g.scene })).catch((e) => console.warn(n, e))));
  // погрузчик и конусы для дорожных работ (Kenney)
  await Promise.all(['loader', 'cone'].map((n) => ld.loadAsync('assets/models/k_' + n + '.glb').then((g) => setWorkProps({ [n]: g.scene })).catch((e) => console.warn(n, e))));
  // спецмашины в потоке (Kenney)
  await Promise.all(['garbage', 'fire', 'ambulance', 'van'].map((n) => ld.loadAsync('assets/models/k_' + n + '.glb').then((g) => setTruckModels({ [n]: g.scene })).catch((e) => console.warn(n, e))));
  // строитель у дорожных работ (Mixamo): движения берём у героя, когда он загрузится
  workerGltf = ld.loadAsync('assets/people/worker.glb').catch((e) => { console.warn('worker', e); return null; });
  // павильон доставки и уличный фонарь из Meshy
  await ld.loadAsync('assets/models/kiosk.glb').then((g) => setKioskModel(g.scene)).catch((e) => console.warn('kiosk', e));
  await ld.loadAsync('assets/models/lamp.glb').then((g) => setLampModel(g.scene)).catch((e) => console.warn('lamp', e));
  // деревья из Meshy (все шесть — иначе остаются деревья из Blender)
  {
    const TN = ['spruce', 'pine', 'poplar', 'birch', 'elm', 'bare'];
    const got = await Promise.allSettled(TN.map((n) => ld.loadAsync('assets/models/t_' + n + '.glb')));
    if (got.every((r) => r.status === 'fulfilled')) setMeshyTrees(Object.fromEntries(TN.map((n, i) => [n, got[i].value.scene])));
  }
  await Promise.all(['khanshatyr', 'akorda', 'hazrat', 'nuralem', 'kazakheli', 'triumph', 'pyramid'].map((n) =>
    ld.loadAsync('assets/models/' + n + '.glb').then((g) => setLandmarkModels({ [n]: g.scene })).catch((e) => console.warn(n, e))));
  var lrtModel = lrtM.status === 'fulfilled' ? lrtM.value : null;
  // горожане Quaternius — параллельно; если какой-то файл не загрузился, остаются остальные
  await Promise.all(PEOPLE_FILES.map((n) => ld.loadAsync('assets/people/' + n + '.glb').then((g) => addQuaterniusPerson(n, g)).catch((e) => console.warn(n, e))));
  await Promise.all(Object.keys(MESHY_PEOPLE).map((n) => ld.loadAsync('assets/people/' + n + '.glb').then((g) => addMeshyPerson(n, g)).catch((e) => console.warn(n, e))));
  if (cars.status === 'fulfilled') setCarModels(cars.value); else console.warn('cars.glb', cars.reason);
  if (people.status === 'fulfilled') setPeopleModel(people.value); else console.warn('people.glb', people.reason);
  if (trees.status === 'fulfilled') setTreeModels(trees.value); else console.warn('trees.glb', trees.reason);
  // рисованные деревья (картонки) — если загрузились, заменяют объёмные
  // рисованные деревья-картонки выключены (смотрелись как наклейки); посмотреть: ?trees2d=1
  if (new URLSearchParams(location.search).get('trees2d') === '1') try { setTreeBillboards(await new THREE.TextureLoader().loadAsync('assets/trees2d.webp')); } catch (e) { console.warn('trees2d', e); }
  // рисованные машины из 8 ракурсов (седан, перекрашенный в разные цвета)
  // выключены по решению: обычные машины — объёмные Kenney. Посмотреть рисованные: ?carsprites=1
  if (new URLSearchParams(location.search).get('carsprites') === '1') try { await loadCarSprites('assets/car_sedan8.webp'); } catch (e) { console.warn('car_sedan8', e); }
  // рисованные виды машин (assets/cars2d.webp) выключены: на объёмном кузове смотрятся как наклейка
  if (new URLSearchParams(location.search).get('carart') === '1') try { setCarArt(await new THREE.TextureLoader().loadAsync('assets/cars2d.webp')); } catch (e) { console.warn('cars2d', e); }
}
boot.stage = 'city';
const world = createWorld(scene);
const landmarks = createLandmarks(scene);
// точки доставки: через deliveryEvery, но не на мосту (прилавок на воде — нельзя)
const dvPlan = [];
function deliveryS(k) {
  while (dvPlan.length <= k) {
    let s = dvPlan.length ? dvPlan[dvPlan.length - 1] + CFG.deliveryEvery : CFG.deliveryFirst;
    while (landmarks.nearRiver(s) || landmarks.nearRiver(s + 35)) s += 60;
    dvPlan.push(s);
  }
  return dvPlan[k];
}
// есть ли точка доставки в окне [s - after, s + before] (для трассы и расстановки)
function deliveryNear(s, before, after) {
  for (let k = 0; ; k++) {
    const c = deliveryS(k);
    if (c > s + before) return false;
    if (s > c - before && s < c + after) return true;
  }
}
// у прилавков справа не ставим деревья, остановки и фонари (столб прошёл бы сквозь павильон)
const nearShop = (s) => deliveryNear(s, 9, 9);
let turns = null, eventsRef = null;
const clearZones = (side, s, kind) => (avenue.yard && (kind === 'cross' || kind === 'mlamp' || kind === 'stop' || (kind === 'tree' && nearShop(s))))
  || (avenue.wide && (kind === 'cross' || kind === 'mlamp' || (side < 0 && kind === 'tree'))) || landmarks.clear(side, s, kind) || (side > 0 && (kind === 'tree' || kind === 'stop' || kind === 'lamp') && nearShop(s))
  || (turns ? turns.clearAt(side, s, kind) : false) || (eventsRef ? eventsRef.clearAt(side, s, kind) : false)
  || (kind === 'mlamp' && landmarks.lrtAt(s));
world.refresh(0, clearZones, landmarks.districtAt);
const track = createTrack(scene);
track.setLrtCheck((s) => landmarks.lrtAt(s));
track.setStopsCheck((a, b) => world.stopsBetween(a, b));
track.setWinterCheck(() => weather.winter);
track.setDeliveryCheck((s, b, a) => deliveryNear(s, b, a) || (turns ? turns.near(s, b, a) : false));
const player = createPlayer(scene);
player.setOutfit(outfitById(progress.outfit));   // образ из гардероба (модель — когда загрузится)
const input = createInput(root);
const delivery = createDelivery(scene);
const inspector = createInspector(scene);
const rail = new THREE.Group();
scene.add(rail);
const lrt = createLRT(rail);
const energyFx = createEnergyFx(scene);   // искры и вспышки NOMAD ENERGY
if (lrtModel) lrt.setTrainModel(lrtModel);
// астанинские события: ветер с SMS ДЧС, камеры «Сергек», свадебный кортеж, голуби
let smsTimer = 0;
const events = createEvents({
  scene, track, player, audio, landmarks, deliveryNear, isWinter: () => weather.winter,
  ui: {
    bonus: (t, bad) => showBonus(t, bad),
    addTime: (x) => { timeLeft = Math.max(0.5, timeLeft + x); },
    flash: () => { hud.flash.classList.remove('on'); void hud.flash.offsetWidth; hud.flash.classList.add('on'); },
    sms: (from, text) => {
      hud.sms.innerHTML = '<b>⚠️ ' + from + '</b><span>' + text + '</span>';
      hud.sms.classList.add('show');
      clearTimeout(smsTimer);
      smsTimer = setTimeout(() => hud.sms.classList.remove('show'), 4200);
    },
  },
});
eventsRef = events;
lrt.setSegments(landmarks.lrtSegments);
// погода: примерно каждый третий забег — астанинская зима со снегопадом
// повороты на перекрёстках
turns = createTurns({
  scene, landmarks, deliveryNear, audio, busy: () => events.busy(),
  ui: {
    bonus: (t, bad) => showBonus(t, bad),
    addTime: (x) => { timeLeft = Math.max(0.5, timeLeft + x); },
    // новая улица после поворота: другие дома, чуть «перемешанная» трасса
    newStreet: () => { world.refresh(player.st.distance); },
  },
});
let turnYaw = 0, jamWarned = -1;
const UP = new THREE.Vector3(0, 1, 0);
const weather = createWeather(scene);
const gradTex = (stops) => {
  const c = document.createElement('canvas'); c.width = 2; c.height = 256;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  stops.forEach(([p, col]) => gr.addColorStop(p, col)); g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const skyNight = gradTex([[0, '#08112a'], [0.5, '#1a2a55'], [0.85, '#4a4570'], [1, '#7a5a6a']]);   // засветка от города у горизонта
const skyNightWinter = gradTex([[0, '#141a26'], [0.6, '#2a3446'], [1, '#3d4a5e']]);
// атмосфера: лето/зима × день/ночь
weather.onChange((on, night) => {
  scene.background = night ? (on ? skyNightWinter : skyNight) : on ? skyWinter : skySummer;
  const fogC = night ? (on ? 0x4a5468 : 0x3a3a5c) : on ? 0xe3e8ec : SKY_LOW;
  scene.fog.color.set(fogC);
  hemi.color.set(night ? 0x6f82b0 : on ? 0xe8eef4 : 0xdaf0ff);
  hemi.groundColor.set(night ? 0x6a5444 : on ? 0xc9d2da : 0x858c7c);   // ночью снизу — тёплый свет фонарей
  hemi.intensity = night ? 1.15 : 1.15;
  sun.intensity = night ? 0.6 : on ? 1.3 : 2.2;
  sun.color.set(night ? 0xa9c0ff : 0xfff1dc);          // ночью — лунный свет
  world.setWinter(on);
  setTreesWinter(on);
  world.setNight(night);
  setCityNight(night);
  setVehiclesNight(night);
  landmarks.setNight(night, night ? fogC : 0xcfe8f7);
  courierLight.intensity = night ? 9 : 0;
});
const WINTER_CHANCE = 0.33, NIGHT_CHANCE = 0.25;
// ночью курьера мягко подсвечивает «свет витрин» — чтобы его было видно
const courierLight = new THREE.PointLight(0xffe6c0, 0, 9, 1.4);
scene.add(courierLight);
function rollWeather() {
  const q = new URLSearchParams(location.search).get('w');   // ?w=snow / ?w=summer — для проверки
  const on = q ? q === 'snow' : NEW_YEAR || Math.random() < WINTER_CHANCE;   // на Жаңа жыл — всегда зима
  const qn = new URLSearchParams(location.search).get('n');   // ?n=1 / ?n=0 — для проверки
  const night = qn ? qn === '1' : Math.random() < (NEW_YEAR ? 0.45 : NIGHT_CHANCE);   // гирлянды ночью красивее
  weather.set(on, night);
  if (night && !on) setTimeout(() => showBonus(t('Түнгі Астана 🌙')), 900);
  if (NEW_YEAR) setTimeout(() => showBonus(t('🎄 Жаңа жылыңызбен! Собирай подарки 🎁')), 900);
  else if (on) setTimeout(() => showBonus(t('Қыс! Астанада −25°')), 900);
}
if (NEW_YEAR) weather.set(true, false);         // меню на Жаңа жыл — тоже зимнее
delivery.renew(landmarks.districtAt(CFG.deliveryFirst));
// настоящий персонаж грузится в фоне; до этого бегает временный
// экран загрузки уходит, когда курьер на месте и нарисован первый кадр
boot.stage = 'courier';
let heroReady = false, ready = false;
function loadDone() { heroReady = true; boot.stage = 'first frame'; }
// герой — прежняя модель (hero.glb, Mixamo); инспектор — из Meshy с движениями героя
{
  const hl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // Декоративные модели не задерживают выход в меню.
  const police = hl.loadAsync('assets/models/police.glb').catch(() => null);
  hl.loadAsync('assets/hero.glb').then(g => {
    setHeroClips(g);                                    // продавщицам — стойка и «отдать заказ»
    player.setHero(g);
    loadDone();
    workerGltf.then(w => {
      if (w) setWorkerModel({ scene: w.scene, animations: convertClips(g.animations, g.scene, w.scene, ['idle', 'wave']) });
    }).catch(e => console.warn('worker', e));
    police.then(p => {
      if (p) inspector.setModel({ scene: p.scene, animations: convertClips(g.animations, g.scene, p.scene) }, true);
      else inspector.setModel(g);
    }).catch(e => console.warn('police', e));
  }, error => {
    console.warn('hero.glb', error);
    loadDone(); // резервный персонаж
  }).catch(error => boot.fail(error));
}
const $ = (id) => document.getElementById(id);
const hud = { dist: $('dist'), coins: $('coins'), best: $('best'), hint: $('hint'), over: $('over'), place: $('place'),
  timer: $('timer'), deliv: $('deliv'), earn: $('earn'), earnBox: $('earnBox'), order: $('order'), bonus: $('bonus'), dvHint: $('dvHint'), power: $('power'), guard: $('guard'), sms: $('sms'), flash: $('flash'),
  turnSign: $('turnSign'), turnFade: $('turnFade') };

// рекорд хранится в браузере игрока
const BEST_KEY = 'astanaRush.best';
let best = 0;
try { best = +localStorage.getItem(BEST_KEY) || 0; } catch { /* приватный режим */ }
hud.best.textContent = best ? t('Рекорд {0} м', best) : '';

// состояние: 'menu' — стартовый экран, 'run' — бежим, 'dead' — падаем/остановился, 'over' — итоги
let state = 'menu', deadT = 0, speed = 0, shake = 0, runT = 0, gamePaused = false;
player.st.menu = true;
$('menuBest').textContent = best ? t('Рекорд: {0} м', best) : '';

// звук включается только после первого касания — так требуют браузеры
const unlockAudio = () => { audio.unlock(); if (state === 'menu') audio.music('menu'); };
root.addEventListener('pointerdown', unlockAudio);
addEventListener('keydown', unlockAudio);

function updateSoundUI() {
  for (const b of document.querySelectorAll('.soundBtn')) {
    b.textContent = audio.enabled ? '🔊' : '🔇';                   // значок вместо надписи
    b.setAttribute('aria-label', audio.enabled ? t('♪ Звук: вкл') : t('♪ Звук: выкл'));
    b.setAttribute('aria-pressed', String(audio.enabled));
  }
}
const toggleSound = () => { audio.unlock(); audio.setEnabled(!audio.enabled); updateSoundUI(); };
for (const b of document.querySelectorAll('.soundBtn')) b.addEventListener('click', toggleSound);
updateSoundUI();
const settings = createSettings(root, { audio, perf, onSound: toggleSound });
for (const b of document.querySelectorAll('.gearBtn')) b.addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); audio.click(); settings.open(); });

// перед каждым забегом: прокачка из магазина и счётчики заданий
function newRunProgress() {
  applyUpgrades(); progress.runStart();
  if (player.outfit.id !== progress.outfit) { player.setOutfit(outfitById(progress.outfit)); }
  runMissions.length = 0; missionQueue.length = 0; wasOnTop = false; cashT = 0; cashSum = 0;
  guard = 1; updateGuard();
}
// кошелёк, магазин и задания в меню и на итоговой карточке
const tut = createTutorial(root);   // подсказка управления — стрелки на пару секунд
function startTutorial() { tut.start(); track.quiet = false; }
setupInstall();
// кнопки «как играть» больше нет: стрелки управления сами показываются в первых забегах
const lbui = createLeaderboardUI(root);
for (const id of ['menuTop', 'oTop']) $(id).addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); audio.click(); lbui.open(); });
const shop = createShop(root, { onUpgrade: () => audio.coin(10), onWear: (id) => { player.setOutfit(outfitById(id)); audio.coin(12); } });
function updateMenuWallet() {
  $('menuWallet').textContent = '👛 ' + money(progress.wallet);
  const left = progress.missions.filter((m) => !m.done).length;
  for (const id of ['menuMis', 'oMis']) { const d = $(id).querySelector('.dot'); d.textContent = left; d.hidden = !left; }
}
for (const id of ['menuShop', 'oShop']) $(id).addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); audio.click(); shop.openShop(); });
for (const id of ['menuMis', 'oMis']) $(id).addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); audio.click(); shop.openMissions(); });
progress.onChange(updateMenuWallet);
function startGame() {
  if (!ready || boot.failed || boot.lost) return;
  try { beginRun(); } catch (error) { boot.fail(error); }
}
function beginRun() {
  if (shop.open || settings.open_ || lbui.open_) return;
  if (state !== 'menu') return;
  audio.unlock(); audio.click(); audio.music('run');
  state = 'run'; runT = 0;
  newRunProgress();
  rollWeather();
  dv.price = orderPrice(-1); updateEarn();    // первый заказ уже в сумке
  player.st.menu = false;                     // разворачивается спиной и бежит
  root.classList.remove('menu');
  input.clear();
  hud.hint.classList.add('hide');              // вместо текста — полупрозрачные стрелки управления
  startTutorial();
}
$('start').addEventListener('click', startGame);

function setPause(on) {
  if (state !== 'run' && on) return;
  gamePaused = on;
  audio.suspend(on);
  $('pause').hidden = !on;
  if (on) settings.render();
  last = performance.now();
}
// пауза → 🏠: забег завершается (деньги и рекорд засчитываются), сразу главное меню без экрана итогов
function quitToMenu() {
  if (state !== 'run') return;
  setPause(false);
  endReason = 'quit';
  gameOver();
  hud.over.hidden = true;
  restart();
  state = 'menu';
  player.st.menu = true;
  root.classList.add('menu');
  audio.music('menu');
  tut.stop();
  $('menuBest').textContent = best ? t('Рекорд: {0} м', best) : '';
}
settings.mount($('pauseSet'));
$('pHome').addEventListener('click', (e) => { e.stopPropagation(); audio.click(); quitToMenu(); });
$('pTop').addEventListener('click', (e) => { e.stopPropagation(); audio.click(); lbui.open(); });
$('pauseBtn').addEventListener('click', () => setPause(true));
$('resume').addEventListener('click', () => setPause(false));
let timeLeft = CFG.timeStart, endReason = 'crash', wasOnTop = false;

// доставки: k — номер следующей точки; phase: idle → approach → hand → leave
const dv = { k: 0, phase: 'idle', t: 0, slow: 1, count: 0, bag: 0, mark: 0, passed: false, earned: 0, price: 0, surge: false }; // mark — цвет метки текущей точки

// выполненные задания: по очереди всплывают поверх игры
const missionQueue = [];
function missionDone(list) {
  for (const m of list) missionQueue.push(m);
  if (list.length) { runMissions.push(...list); audio.coin(8); }
}
const runMissions = [];
let missionT = 0;
function updateMissionToast(dt) {
  missionT -= dt;
  if (missionT <= 0 && missionQueue.length && state === 'run') {
    const m = missionQueue.shift();
    showBonus(t('✅ Задание: +{0}', money(m.reward)));
    missionT = 2.2;
  }
}
function showBonus(text, bad = false) {
  hud.bonus.textContent = text;
  hud.bonus.classList.toggle('bad', bad);
  hud.bonus.classList.remove('pop');
  void hud.bonus.offsetWidth;                 // перезапуск анимации
  hud.bonus.classList.add('pop');
}

// подсказка у точки: «на тротуар к прилавку»
function dvHint(text) {
  if (hud.dvHint.textContent !== text) hud.dvHint.textContent = text;
  hud.dvHint.classList.toggle('show', !!text);
}
const CORNER_TIME = 0.92;
const directOrder = k => k % 4 === 1 || k % 4 === 2;
const WALK = 2; // полоса-тротуар у домов
function updateDelivery(dt) {
  const d = player.st.distance, s = deliveryS(dv.k), ahead = s - d;
  const left = !!dv.left;
  const direct = directOrder(dv.k);
  const onWalk = player.st.lane === (left ? (avenue.yard ? -1 : -3) : WALK);
  if (dv.phase === 'idle' && ahead < 95 && state === 'run') dv.phase = 'approach';
  if (dv.phase === 'approach') {
    dvHint(onWalk ? '' : t(direct ? 'Заказ {0} · к клиенту → на тротуар' : 'Заказ {0} · к прилавку → на тротуар', money(dv.price)).replace('→', left ? '←' : '→'));
    if (ahead <= 1.2) {
      dvHint('');
      if (onWalk) {                            // встал к прилавку — передача сама
        dv.phase = 'hand'; dv.t = 0; dv.passed = false;
        player.give();
      } else {                                 // пробежал мимо — штраф, заказ остаётся
        dv.phase = 'leave';
        timeLeft = Math.max(0.5, timeLeft - CFG.missPenalty);
        dv.price = Math.max(500 * MONEY_K, round50(dv.price * 0.7));   // опоздание — клиент платит меньше
        showBonus(t(direct ? '−{0} с · Клиент остался ждать' : '−{0} с · Мимо прилавка! Заказ опаздывает', CFG.missPenalty), true);
        audio.bonk();
        delivery.miss();
      }
    }
  }
  if (dv.phase === 'hand') {
    dv.t += dt;
    // сумка уходит, когда рука вытянута; новая — с прилавка
    if (!dv.passed && dv.t > GIVE_TIME * 0.38) {
      dv.passed = true;
      dv.bag = (dv.bag + 1) % BAGS.length;
      delivery.handover(player.swapBag(BAGS[dv.bag]));
      audio.delivery();
      dv.count++;
      timeLeft += CFG.deliveryTime;
      // оплата за заказ в тенге + иногда чаевые
      const pay = dv.price;
      const tip = Math.random() < 0.35 ? [200, 300, 500, 1000][(Math.random() * 4) | 0] * MONEY_K : 0;
      dv.earned += pay + tip;
      if (cashT > 0) { const back = round50(pay * CASH_ORDER); dv.earned += back; cashSum += back; setTimeout(() => showBonus(t('💳 Кэшбэк +{0}', money(back))), 2200); }
      showBonus(t('+{0} · Жеткізілді! +{1} с', money(pay), CFG.deliveryTime));
      if (tip) setTimeout(() => showBonus(t('Чаевые +{0} 🙏', money(tip))), 1100);
      hud.deliv.textContent = dv.count;
      updateEarn(true);
      setTimeout(() => { missionDone(progress.report('deliv', dv.count, true)); missionDone(progress.report('earn', dv.earned, true)); }, 2300);
      dv.price = orderPrice(dv.k);               // новый заказ с прилавка — своя цена
    }
    if (dv.t >= GIVE_TIME) {
      dv.phase = 'corner';
      dv.t = 0;
      dv.switched = false;
    }
  } else if (dv.phase === 'corner') {
    dv.t += dt;
    // Меняем декорации один раз, когда камера за углом.
    if (!dv.switched && dv.t >= CORNER_TIME / 2) {
      dv.switched = true;
      delivery.depart();
      selectRoad(d, avenue.classic ? 'wide' : avenue.wide ? 'yard' : 'classic');
    }
    if (dv.t >= CORNER_TIME) dv.phase = 'leave';
  }
  if (dv.phase === 'leave' && ahead < -28) {
    dv.phase = 'idle'; dv.k++; dv.mark = dv.bag;
    dv.left = !avenue.classic && (dv.count % 2 === 1);
    delivery.renew(landmarks.districtAt(deliveryS(dv.k)), directOrder(dv.k));
  }
  // у прилавка подходит шагом (только если бежит по тротуару), на передаче почти стоит
  const target = dv.phase === 'approach' && onWalk ? THREE.MathUtils.clamp(ahead / 22, CFG.deliverySlow, 1)
    : dv.phase === 'hand' ? 0.02 : dv.phase === 'corner' ? (dv.switched ? 0.65 : 0.18) : 1;
  dv.slow += (target - dv.slow) * Math.min(1, dt * (dv.phase === 'hand' ? 7 : target < 1 ? 2.6 : 1.6));
  delivery.update(dt, deliveryS(dv.k), d, BAGS[dv.mark], BAGS[(dv.mark + 1) % BAGS.length], left);
}

// ---------- инспектор ----------
const SCOOTER_BOOST = 1.35, FINE = 8;
// длительности бонусов зависят от прокачки в магазине
let SCOOTER_TIME = 7, BAURSAK_TIME = 8, ENERGY_TIME = 9, CASH_TIME = 8;
// карточка «Кэшбэк»: пока действует — монета приносит больше, с заказа возвращается процент
const CASH_COIN = 45, CASH_ORDER = 0.2;     // монета 5 ₸ + 45 ₸ кэшбэка = ×10
let cashT = 0, cashSum = 0;
function applyUpgrades() {
  SCOOTER_TIME = progress.value('scooter'); BAURSAK_TIME = progress.value('baursak');
  ENERGY_TIME = progress.value('energy'); CASH_TIME = progress.value('cashback');
  GUARD_TIME = progress.value('guard');
}
// значок действующих усилений (самокат, энергетик) — один на все
function powerHud() {
  const parts = [];
  if (player.st.scooter > 0) parts.push('🛴 ' + Math.ceil(player.st.scooter));
  if (player.st.energy > 0) parts.push('⚡ ' + Math.ceil(player.st.energy));
  if (cashT > 0) parts.push('💳 ' + Math.ceil(cashT));
  hud.power.textContent = parts.join('   ');
  const ending = [player.st.scooter, player.st.energy, cashT].some((t) => t > 0 && t < 2);
  hud.power.classList.toggle('ending', ending);
  hud.power.classList.toggle('show', parts.length > 0);
}
let scooterK = 0, ghostT = 0, nextInspector = 750;
// право на ошибку: первый удар — курьер встаёт и бежит дальше, но платит из заработка;
// второй удар, пока право не восстановилось, — конец забега. Восстанавливается за GUARD_TIME секунд бега.
let GUARD_TIME = 15;
const GUARD_COST = 0.15, GUARD_MIN = 2500;
let guard = 1;                                  // 1 — готово, меньше — восстанавливается
function updateGuard() {
  const ready = guard >= 1;
  hud.guard.classList.toggle('ready', ready);
  hud.guard.textContent = ready ? t('🛡 право на ошибку') : t('🛡 {0} с', Math.ceil((1 - guard) * GUARD_TIME));
}
const rnd = (a, b) => a + Math.random() * (b - a);
function updateInspector(dt) {
  const st = player.st, d = st.distance;
  // появляется, когда курьер бежит по проезжей части (не у прилавка и не на мосту)
  if (state === 'run' && !tut.active && !inspector.active && d > nextInspector) {
    const ok = !avenue.yard && st.lane >= -2 && st.lane <= 1 && dv.phase === 'idle' && !landmarks.nearRiver(d + 80) && !deliveryNear(d + 80, 60, 30);
    if (ok && inspector.spawn(d + 80)) nextInspector = d + rnd(700, 1100);
    else nextInspector = d + 60;
  }
  const ev = inspector.update(dt, { d, x: st.x, y: st.y, lane: st.lane, alive: state === 'run' });
  if (ev === 'whistle') { audio.whistle(); showBonus(t('Инспектор! Уходи с дороги')); }
  if (ev === 'caught' && state === 'run') {
    timeLeft = Math.max(0.5, timeLeft - FINE);
    player.stumble();
    audio.whistle(); audio.bonk();
    showBonus(t('−{0} с · Инспектор задержал!', FINE), true);
    shake = 0.5;
    ghostT = 0.6;
  }
}

// ---------- деньги: оплата за заказ в тенге ----------
// как у курьеров в Астане: 700–1800 ₸ за заказ, доплата за дальность, зиму и высокий спрос, иногда чаевые
const EARN_KEY = 'astanaRush.bestEarn';
let bestEarn = 0;
try { bestEarn = Number(localStorage.getItem(EARN_KEY)) || 0; } catch { /* */ }
const round50 = (x) => Math.round(x / 50) * 50;
const money = (x) => x.toLocaleString('ru-RU').replace(/\u00a0|\s/g, '\u202f') + ' ₸';
updateMenuWallet();
// заказ, взятый у прилавка k (k = −1 — тот, с которым стартуем), везём до прилавка k + 1
const MONEY_K = 5;                             // все суммы в тенге — в 5 раз крупнее
const COIN_VALUE = 5;                          // монета на дороге — 5 ₸
// на экране — одна сумма за забег: заказы + монеты (ровно столько попадёт в кошелёк)
let shownCoins = -1;
const runSum = () => (Math.max(0, dv.earned) + track.coins * COIN_VALUE).toLocaleString('ru-RU').replace(/\u00a0|\s/g, '\u202f');
function orderPrice(k) {
  const from = k < 0 ? 0 : deliveryS(k), to = deliveryS(k + 1);
  let p = 600 + (to - from) * 0.55 + Math.random() * 250;
  dv.surge = Math.random() < 0.2;
  if (dv.surge) p *= 1.2;                      // высокий спрос
  if (weather.winter) p *= 1.25;               // зимний коэффициент
  return MONEY_K * Math.min(2400, Math.max(700, round50(p)));
}
function updateEarn(pop = false) {
  hud.earn.textContent = runSum();
  hud.order.textContent = t('заказ {0}', money(dv.price)) + (dv.surge ? ' ⚡' : '');
  if (pop) { hud.earnBox.classList.remove('pop'); void hud.earnBox.offsetWidth; hud.earnBox.classList.add('pop'); }
}

function gameOver() {
  state = 'over';
  $('oTitle').innerHTML = endReason === 'time' ? th('Уақыт бітті!') : th('Забег окончен');
  $('oDeliv').textContent = dv.count;
  const dist = Math.floor(player.st.distance);
  const record = dist > best;
  if (record) { best = dist; try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* */ } player.celebrate(); audio.record(); }
  $('oDist').textContent = dist + ' ' + t('м');
  $('oCoins').textContent = track.coins * COIN_VALUE;
  const earnRecord = dv.earned > bestEarn;
  if (earnRecord) { bestEarn = dv.earned; try { localStorage.setItem(EARN_KEY, String(bestEarn)); } catch { /* */ } }
  $('oEarn').textContent = money(dv.earned) + (earnRecord && dv.earned > 0 ? ' 🏆' : '');
  $('oBestEarn').textContent = money(bestEarn);
  $('oBest').textContent = best + ' ' + t('м');
  $('oNew').hidden = !record;
  // итоги для заданий и кошелька
  missionDone(progress.report('dist', dist, true));
  missionDone(progress.report('earn', dv.earned, true));
  missionDone(progress.report('deliv', dv.count, true));
  missionDone(progress.report('coins', track.coins));
  const gain = Math.max(0, dv.earned) + track.coins * COIN_VALUE;
  progress.addWallet(gain);
  const bonus = runMissions.reduce((a, m) => a + m.reward, 0);
  $('oWallet').textContent = t('+{0} в кошелёк · всего {1}', money(gain + bonus), money(progress.wallet));
  $('oMissions').textContent = runMissions.length ? t('✅ Заданий выполнено: {0} (+{1})', runMissions.length, money(bonus)) : '';
  missionQueue.length = 0;
  updateMenuWallet();
  lastResult = { dist, earned: money(dv.earned), deliv: dv.count, coins: track.coins, record };
  // общая таблица: запомнить, при первом хорошем забеге спросить имя, отправить
  $('oRank').textContent = '';
  leaderboard.record(dist, Math.max(0, dv.earned));
  const sendScore = () => leaderboard.submit().then((rank) => {
    if (rank && state === 'over') $('oRank').textContent = t('🏆 Ты {0}-й в таблице!', rank);
  }).catch(() => {});
  if (leaderboard.wantsName(dist)) setTimeout(() => lbui.askName().then((ok) => { if (ok) sendScore(); }), 900);
  else sendScore();
  hud.over.hidden = false;
  hintShown = false; hud.hint.classList.add('hide');
  hud.best.textContent = t('Рекорд {0} м', best);
}

function restart() {
  if (shop.open || settings.open_ || lbui.open_) return;
  hud.over.hidden = true;
  player.reset();
  selectRoad(0, 'classic');
  track.reset();
  landmarks.reset();                          // новый забег — новый порядок районов
  dvPlan.length = 0;
  world.refresh(0);
  input.clear();
  state = 'run'; deadT = 0; speed = CFG.speedStart;
  timeLeft = CFG.timeStart; endReason = 'crash';
  audio.click(); audio.music('run');
  Object.assign(dv, { left: false, switched: false, k: 0, phase: 'idle', t: 0, slow: 1, count: 0, bag: 0, mark: 0, earned: 0 });
  newRunProgress();
  tut.stop(); track.quiet = false;
  delivery.renew(landmarks.districtAt(deliveryS(0)));
  dvHint('');
  inspector.hide(); nextInspector = rnd(650, 900);
  events.reset();
  turns.reset(); hud.turnSign.classList.remove('show');
  hud.sms.classList.remove('show');
  rollWeather();
  dv.price = orderPrice(-1); updateEarn();    // первый заказ уже в сумке
  player.st.scooter = 0; scooterK = 0; ghostT = 0; hud.power.classList.remove('show');
  guard = 1; updateGuard(); player.object.visible = true;
  player.st.energy = 0; energyFx.reset();
  hud.deliv.textContent = 0;
}
$('again').addEventListener('click', restart);
let lastResult = null;
$('oShare').addEventListener('click', async (e) => {
  e.stopPropagation(); audio.click();
  if (!lastResult) return;
  const r = await shareResult(lastResult);
  if (r === 'saved') showBonus(t('Картинка сохранена, текст со ссылкой скопирован'));
});
addEventListener('keydown', (e) => {
  const go = e.code === 'Space' || e.code === 'Enter';
  if (state === 'over' && go) restart();
  else if (state === 'menu' && (go || e.code === 'ArrowUp')) startGame();
  else if (e.code === 'Escape' || e.code === 'KeyP') setPause(!gamePaused);
  if (e.code === 'KeyM') toggleSound();
});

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

let camX = 0, camY = CFG.camHeight, camGround = 0, camTarget = 0, lowT = 0;
function updateCamera(dt) {
  const k = 1 - Math.exp(-dt * 10);
  shake = Math.max(0, shake - dt * 2.5);
  camX += (player.st.x * CFG.camFollowX - camX) * k;
  // как в Subway Surfers: камера поднимается вместе с поверхностью (крыша машины, автобуса),
  // а прыжок отрабатывает лишь слегка — путь впереди всегда виден сверху
  // вниз камера идёт, только когда курьер действительно спустился и стоит ниже хотя бы 0.35 с:
  // короткие провалы (щель между машинами, капот, прыжок) её не дёргают
  const gr = player.st.ground;
  if (gr >= camTarget - 0.1) { camTarget = Math.max(camTarget, gr); lowT = 0; if (gr > camTarget) camTarget = gr; }
  else if (!player.st.air) { lowT += dt; if (lowT > 0.35) { camTarget = gr; lowT = 0; } }
  if (gr > camTarget) camTarget = gr;
  camGround += (camTarget - camGround) * (1 - Math.exp(-dt * (camTarget > camGround ? 4 : 2.5)));
  const jumpY = Math.max(0, player.st.y - player.st.ground);
  const onRoof = Math.min(1, camGround / 3);
  camY += (CFG.camHeight + camGround + jumpY * 0.3 + onRoof * 0.8 - camY) * (1 - Math.exp(-dt * 6));
  const sh = shake * shake * 0.35;
  camera.position.set(camX + (Math.random() - 0.5) * sh, camY + (Math.random() - 0.5) * sh, CFG.camBack + onRoof * 1.2);
  camera.lookAt(camX * 0.6 + (avenue.yard ? avenue.yardCenter * 0.4 : avenue.wide ? avenue.center * 0.4 : 0), CFG.camLookHeight + camGround + jumpY * 0.25, -CFG.camLookAhead - onRoof * 3);
  if (turnYaw) camera.rotateOnWorldAxis(UP, turnYaw);       // поворот в боковую улицу
  player.object.rotation.y = turnYaw * 0.7;
  if (dv.phase === 'corner') {
    // Две половины поворота на 90°. Камера обходит курьера по дуге.
    const u = dv.t / CORNER_TIME;
    const sweep = (dv.left ? -1 : 1) * (THREE.MathUtils.smootherstep(u, 0, 1) - (dv.switched ? 1 : 0));
    const angle = -sweep * Math.PI / 2;
    const pivot = new THREE.Vector3(player.st.x, player.st.y, 0);
    camera.position.sub(pivot).applyAxisAngle(UP, angle).add(pivot);
    camera.rotateOnWorldAxis(UP, angle);
    player.object.rotation.y = angle * 1.18;
    hud.turnFade.style.opacity = THREE.MathUtils.smoothstep(0.5 - Math.abs(u - 0.5), 0.22, 0.45).toFixed(3);
  }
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
function selectRoad(d, mode) {
  if (mode === avenue.mode) return;
  avenue.mode = mode;
  rail.visible = avenue.classic;
  const st = player.st;
  st.lane = Math.max(avenue.wide ? -3 : -1, st.lane);
  st.prevLane = st.lane;
  st.fromX = st.x = laneX(st.lane);
  st.laneT = 1;
  camX = st.x * CFG.camFollowX;
  inspector.hide();
  events.clearConvoys();
  track.changeRoad(d);
  world.changeRoad(d);
}

function step(dt) {
  for (let a; (a = input.next());) {
    if (state !== 'run' || dv.phase === 'hand' || dv.phase === 'corner') continue; // у прилавка — передаёт сам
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
    // самокат: плавный разгон до ×SCOOTER_BOOST и обратно
    scooterK += ((player.st.scooter > 0 ? 1 : 0) - scooterK) * Math.min(1, dt * 3);
    speed = speedAt(player.st.distance) * dv.slow * Math.min(1, 0.15 + runT / 0.8) * (1 + (SCOOTER_BOOST - 1) * scooterK);
    if (player.st.scooter > 0) {
      player.st.scooter = Math.max(0, player.st.scooter - dt);
      if (player.st.scooter === 0) audio.scooterOff();
    }
    if (player.st.energy > 0) {
      player.st.energy = Math.max(0, player.st.energy - dt);
      if (player.st.energy === 0) { showBonus(t('⚡ Энергия закончилась — прыжок обычный'), true); audio.scooterOff(); }
    }
    powerHud();
    updateMissionToast(dt);
    // приземление на крышу машины или автобуса — для задания
    const onTop = player.st.ground > 0.6;
    if (onTop && !wasOnTop) missionDone(progress.report('roof', 1));
    wasOnTop = onTop;
    track.setMagnetY(player.st.y + 0.9);
    if (cashT > 0) {
      cashT = Math.max(0, cashT - dt);
      if (cashT === 0 && cashSum > 0) { showBonus(t('💳 Кэшбэк вернул {0}', money(cashSum))); cashSum = 0; }
    }
    if (player.st.superJump) { player.st.superJump = false; energyFx.jump(player.st.ground); audio.energyJump(); }
    if (ghostT > 0) {
      ghostT -= dt;
      player.object.visible = ghostT <= 0 || Math.floor(ghostT * 12) % 2 === 0;   // мигает, пока неуязвим
    }
    if (guard < 1) { guard = Math.min(1, guard + dt / GUARD_TIME); updateGuard(); }
    if (tut.active) { if (tut.update(dt, player.st)) audio.coin(10); }
    else timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; state = 'dead'; endReason = 'time'; deadT = 0; player.st.tired = true; audio.timeUp(); }
    // мало времени — тикает каждую секунду
    const sec = Math.ceil(timeLeft);
    if (timeLeft < 10 && sec !== lastTick) { lastTick = sec; audio.tickLow(); }
  } else {
    speed = Math.max(0, speed - dt * (endReason === 'time' ? 14 : 60)); // после удара — резко, без времени — плавно
    deadT += dt;
    if (state === 'dead' && deadT > 1.4) gameOver();
  }

  const curb = player.st.x > CFG.roadHalf + 0.25 || (avenue.wide && player.st.x < avenue.left) || (avenue.yard && player.st.x < avenue.yardLeft) ? 0.15 : 0;   // тротуар выше дороги на бордюр
  player.setGround(Math.max(curb, track.groundAt(player.st.x, player.st.y, player.st.distance)));
  const wasAir = player.st.air;
  player.update(dt, speed);
  sounds(dt, wasAir);
  world.update(dt, speed, player.st.distance);
  placeLabel = landmarks.update(player.st.distance);
  if (avenue.classic) placeLabel = lrt.update(dt, player.st.distance) || placeLabel;
  updateInspector(dt);
  weather.update(dt, speed, player.st.x);
  if (courierLight.intensity) courierLight.position.set(player.st.x + 0.8, player.st.y + 2.6, 2.2);
  {
    const tr = turns.update(dt, { d: player.st.distance, state, lane: player.st.lane });
    turnYaw = tr.yaw;
    hud.turnFade.style.opacity = tr.fade.toFixed(3);
    const h = tr.hint;
    if (h) {
      const txt = (h.dir > 0 ? '↱ НАПРАВО' : '↰ НАЛЕВО') + (h.ok ? ' ✓' : (h.dir > 0 ? ' — правая полоса' : ' — левая полоса'));
      if (hud.turnSign.textContent !== txt) hud.turnSign.textContent = txt;
      hud.turnSign.classList.add('show');
      hud.turnSign.classList.toggle('ok', h.ok);
    } else hud.turnSign.classList.remove('show');
  }
  {
    const d = player.st.distance;
    const calm = dv.phase === 'idle' && !landmarks.nearRiver(d + 100) && !deliveryNear(d + 60, 80, 30);
    shake = Math.max(shake, events.update(dt, { d, speed, state, calm, allowConvoy: avenue.classic && !deliveryNear(d, 390, 30), canPush: dv.phase === 'idle' }));
    // час пик: предупреждение перед пробкой
    const jam = track.jam;
    if (jam && state === 'run' && jam.from - d < 130 && jam.from - d > 0 && jamWarned !== jam.from) {
      jamWarned = jam.from;
      showBonus(t('Кептеліс! Час пик — беги по крышам 🚗🚗🚗'));
      audio.horn(true);
    }
  }
  track.update(dt, player.st.distance, Math.max(speed, 1), state === 'run', dv.slow, player.st.x);

  if (state === 'run') {
    const hb = player.hitbox();
    lastHit = window.__game?.god || ghostT > 0 ? null : track.hit(hb.x, hb.y, hb.h, player.st.distance);
    // удар в бок во время смены полосы (мы уже поравнялись с машиной) — только отскок
    const side = lastHit && player.st.laneT < 1 && lastHit.s < player.st.distance - 0.2 && lastHit.p.block;
    if (side) {
      player.bounce();
      audio.bonk();
      shake = 0.5;
      lastHit = null;
      if (navigator.vibrate) try { navigator.vibrate(40); } catch { /* */ }
    } else if (lastHit && lastHit.p.top && (player.st.scooter > 0 || guard >= 1)) {
      // врезался в машину/автобус, но есть защита — не проходим сквозь, а забираемся на крышу
      const top = Math.max(...lastHit.p.top.map((r) => r[2]));
      player.st.y = Math.max(player.st.y, top + 0.02); player.st.vy = 0; player.st.air = true;
      lastHit = { ...lastHit, roofed: true };
    }
    if (lastHit && player.st.scooter > 0) {
      // самокат принимает удар на себя: разбит, курьер спотыкается и бежит дальше
      player.st.scooter = 0; ghostT = 1.2; lastHit = null;
      player.stumble(); audio.bonk(); audio.scooterOff();
      hud.power.classList.remove('show');
      showBonus(t('Самокат разбит!'), true);
      shake = 0.7;
      if (navigator.vibrate) try { navigator.vibrate(60); } catch { /* */ }
    } else if (lastHit && guard >= 1) {
      // право на ошибку: встал, отряхнулся — но заплатил
      const fine = Math.min(dv.earned, Math.max(GUARD_MIN, round50(dv.earned * GUARD_COST)));
      dv.earned -= fine;
      updateEarn(true);
      guard = 0; updateGuard();
      ghostT = 1.6; lastHit = null;
      player.stumble(); audio.bonk();
      showBonus(t('Врезался!') + (fine ? ' −' + money(fine) : '') + t(' · ещё раз — и всё'), true);
      shake = 0.8;
      if (navigator.vibrate) try { navigator.vibrate(80); } catch { /* */ }
    } else if (lastHit) {
      state = 'dead'; endReason = 'crash';
      audio.crash();
      player.die();
      shake = 1;
      if (navigator.vibrate) try { navigator.vibrate(120); } catch { /* */ }
    } else {
      const pw = track.collectPower(hb.x, hb.y, hb.h, player.st.distance);
      if (pw === 'baursak') {
        timeLeft += BAURSAK_TIME;
        audio.coin(8); audio.delivery();
        showBonus(t('Бауырсақ! +{0} с', BAURSAK_TIME));
        missionDone(progress.report('baursak', 1));
      }
      if (pw === 'scooter') {
        events.onScooter(player.st.distance);
        player.st.scooter = SCOOTER_TIME;
        audio.scooterOn();
        showBonus(t('Самокат! Быстрее на {0} с', SCOOTER_TIME));
        powerHud();
        missionDone(progress.report('scooter', 1));
      }
      if (pw === 'energy') {
        player.st.energy = ENERGY_TIME;
        energyFx.pickup();
        audio.energyDrink();
        showBonus(t('NOMAD ENERGY! Высокий прыжок {0} с', ENERGY_TIME));
        powerHud();
        missionDone(progress.report('energy', 1));
      }
      if (pw === 'outfit') {
        // смена одежды на бегу: случайный другой образ до конца забега
        const pool = OUTFITS.filter((o) => o.id !== player.outfit.id);
        const o = pool[(Math.random() * pool.length) | 0];
        player.setOutfit(o);
        hud.flash.classList.remove('on'); void hud.flash.offsetWidth; hud.flash.classList.add('on'); audio.coin(12);
        showBonus('👕 ' + t('Новый образ: {0}', t(o.name)) + (progress.owns(o.id) ? '' : ' · ' + t('купи в гардеробе')));
      }
      if (pw === 'gift') {
        // новогодний подарок: деньги, время или бонус
        const r = Math.random();
        audio.coin(12); audio.delivery();
        if (r < 0.55) {
          const sum = [2000, 3000, 5000, 7500, 10000][(Math.random() * 5) | 0];
          dv.earned += sum; updateEarn(true);
          showBonus(t('🎁 Сыйлық! +{0}', money(sum)));
        } else if (r < 0.8) {
          timeLeft += 8; showBonus(t('🎁 Сыйлық! +{0} с', 8));
        } else {
          player.st.energy = ENERGY_TIME; energyFx.pickup(); powerHud();
          showBonus(t('🎁 Сыйлық! NOMAD ENERGY {0} с', ENERGY_TIME));
        }
        missionDone(progress.report('gift', 1));
      }
      if (pw === 'cashback') {
        cashT = CASH_TIME; cashSum = 0; track.magnet(CASH_TIME);
        audio.coin(6);
        showBonus(t('💳 Кэшбэк! Монеты со всех полос ×10 и 20% с заказа · {0} с', CASH_TIME));
        powerHud();
        missionDone(progress.report('cashback', 1));
      }
      const n = track.collect(hb.x, hb.y, hb.h, player.st.distance, player.st.air);
      if (n) {
        timeLeft += n * CFG.coinTime;
        if (cashT > 0) { const c = n * CASH_COIN; dv.earned += c; cashSum += c; updateEarn(true); }
        coinStreak = performance.now() - lastCoin < 700 ? coinStreak + 1 : 0;
        lastCoin = performance.now();
        audio.coin(coinStreak);
      }
    }
  }
  updateCamera(dt);
  updateTreeBillboards(camera);
  energyFx.update(dt, player.object, state === 'run' ? player.st.energy : 0);
  updateCarSprites(camera);
}
let lastHit = null, placeLabel = null, shownLabel = null;
let lastTick = -1, coinStreak = 0, lastCoin = 0, stepAcc = 0;

// шаги в такт бегу/шагу, приземления, сигналы встречных машин, темп музыки
function sounds(dt, wasAir) {
  const st = player.st;
  if (state !== 'run') { audio.ride(false); return; }
  audio.setTempo(speed);
  if (wasAir && !st.air) audio.land();
  // на самокате — гул мотора вместо шагов
  const onScooter = st.scooter > 0;
  audio.ride(onScooter, Math.min(1, Math.max(0, (speed - 10) / 18)));
  if (!onScooter && !st.air && st.slideT <= 0 && speed > 0.5) {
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
      audio.horn(o.type === 'bus' || o.type === 'truck');
    } else if (ahead < 0) o.honked = true;
  }
}

function frame(now) {
  if (boot.failed) return;
  try {
    if (!paused && !boot.lost) renderFrame(now);
  } catch (error) {
    boot.fail(error);
    return;
  }
  requestAnimationFrame(frame);
}
function renderFrame(now) {
  const raw = (now - last) / 1000;
  const dt = Math.min(0.05, raw);
  last = now;
  perf.tick(raw);
  if (ready) boot.stage = state + '/step';
  if (!gamePaused) step(dt);
  if (ready) boot.stage = state + '/render';
  renderer.render(scene, camera);
  if (!ready && heroReady && !boot.lost) {
    ready = true;
    boot.stage = 'ready';
    window.__loadDone?.();
  }
  hud.dist.textContent = Math.floor(player.st.distance) + ' ' + t('м');
  hud.coins.textContent = track.coins * COIN_VALUE;
  if (track.coins !== shownCoins) { shownCoins = track.coins; hud.earn.textContent = runSum(); }
  const sec = Math.ceil(timeLeft);
  hud.timer.textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  hud.timer.classList.toggle('low', timeLeft < 10 && state === 'run');
  // название места, мимо которого бежим
  if (placeLabel !== shownLabel) {
    shownLabel = placeLabel;
    if (placeLabel) { hud.place.querySelector('b').textContent = placeLabel.name; hud.place.querySelector('span').textContent = t(placeLabel.ru); }
    hud.place.classList.toggle('show', !!placeLabel);
  }
}
requestAnimationFrame(frame);

// для проверки в браузере
window.__THREE = THREE;
window.__game = {
  avenue, deliveryS, landmarks, dv, inspector, weather, lrt, events, turns, startGame, setPause, audio, camera, scene, renderer,
  get timeLeft() { return timeLeft; }, set timeLeft(v) { timeLeft = v; },
  CFG, player, track, restart, perf, act: (a) => player.act(a), get guard() { return guard; }, carSprites: (c) => updateCarSprites(c),
  get state() { return state; }, get lastHit() { return lastHit && lastHit.type; },
  // перенестись на дистанцию d (для проверки достопримечательностей)
  teleport(d) { player.st.distance = d; world.refresh(d); },
  god: false,
  sim(sec, dt = 1 / 60, draw = false) { for (let t = 0; t < sec; t += dt) step(dt); if (draw) renderer.render(scene, camera); },
};
