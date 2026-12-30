// Astana Rush — этап 1: дорога, персонаж, бег, полосы, прыжок, подкат, камера.
import * as THREE from 'three';
import { CFG, avenue, laneX, bayOffset, hardStage, latePressure, ONCOMING, guardRecoveryTime, mistakePenalty, coinTimeAt } from './config.js';
import { createInput } from './input.js';
import { createCoinFly, countUp, confetti } from './juice.js';
import { updateActors } from './lod.js';
import { createWarmer } from './warm.js';
import { tally } from './tally.js';
import { createPlayer } from './player.js';
import { loadFleet } from './fleet.js';
import { createVehicleFx } from './vehicleFx.js';
import { createRailway } from './railway.js';
import { createCorner } from './districts.js';
import { createWorld } from './world.js';
import { createTrack, speedAt } from './track.js';
import { createLandmarks, setLandmarkModels, setLandmarksWinter } from './landmarks.js';
import { createDelivery, setKioskModel } from './delivery.js';
import { createInspector } from './inspector.js';
import { createBully } from './bully.js';
import { createTazy } from './tazy.js';
import { createLighting, rimLight } from './lighting.js';
import { createWeather } from './weather.js';
import { createLRT } from './lrt.js';
import { createEvents } from './events.js';
import { createCityHumor, createStreetTalk } from './cityHumor.js';
import { createTurns } from './turns.js';
import { createQuiz } from './quiz.js';
import { setTreesWinter, setTreeModels, setTreeBillboards, updateTreeBillboards, setMeshyTrees } from './trees.js';
import { setCityNight, setCityModels } from './city.js';
import { setVehiclesNight, setCarModels, setCarArt, setWorkerModel, makeSiteEngineer, setWorkProps } from './props.js';
import { loadCarSprites, updateCarSprites } from './carsprites.js';
import { createRunFx } from './runFx.js';
import { createEnergyFx } from './energy.js';
import { setPeopleModel, addQuaterniusPerson, PEOPLE_FILES, addMeshyPerson, MESHY_PEOPLE, setHeroClips, addRealPerson, REAL_PEOPLE } from './people.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { convertClips, alignPeopleClips } from './retarget.js';
import { BAGS } from './courier.js';
import { progress, UPGRADES } from './progress.js';
import { createShop } from './shop.js';
import { createTutorial } from './tutorial.js';
import { rookie } from './rookie.js';
import { createStory } from './story.js';
import { loadPhotos } from './photo.js';
import { saves, saveSoon, keepStorage } from './save.js';
import { createPerf, savedLevel, skipHiddenTransforms } from './perf.js';
import { setupInstall } from './install.js';
import { lang, t, th, applyStatic } from './i18n.js';
import { OUTFITS, outfitById, weatherOutfit } from './outfits.js';
import { createSettings } from './settings.js';
import { shareResult, shareChallenge } from './share.js';
import { challenge } from './challenge.js';
import { cities, teamName } from './cities.js';
import { NAURYZ } from './festive.js';
import { leaderboard } from './leaderboard.js';
import { createLeaderboardUI } from './lbui.js';
import { NEW_YEAR } from './newyear.js';
applyStatic();                                   // надписи страницы — на выбранном языке
if (NEW_YEAR) document.getElementById('nyBadge').hidden = false;
import { GIVE_TIME } from './player.js';
import { audio } from './audio.js';
import { createSlowTime } from './slowTime.js';
import { createNotices } from './notices.js';
import { ASYK_NEED } from './asyk.js';
import { createRevive } from './revive.js';
import { clearToasts } from './extrasState.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const root = document.getElementById('game');
const telegram = window.__astanaTelegram;
const debugMode = new URLSearchParams(location.search).get('debug') === '1';

// ---------- рендер ----------
const boot = window.__boot;
boot.stage = 'WebGL 2';
let renderer;
try {
  const qualityParams = new URLSearchParams(location.search);
  const q = qualityParams.get('q');
  const low = q === '3';
  // Telegram WebView: не расходуем дополнительные GPU samples на MSAA в авторежиме.
  // Явные ручные q=0/1 и auto=0 оставляют исходное сглаживание.
  const tgFast = telegram?.active && !/^[01]$/.test(q ?? '') && qualityParams.get('auto') !== '0';
  renderer = new THREE.WebGLRenderer({ antialias: !low && !tgFast && (q !== null || savedLevel() < 2), powerPreference: low ? 'default' : 'high-performance' });
} catch (error) {
  boot.fail(error, 1);
  throw error;
}
renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  boot.context(true);
  if (window.__game?.state === 'run') setPause(true);
  else audio.suspend(true);
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  boot.context(false);
  if (window.__game) { input.clear(); last = performance.now(); perf.resetClock(); audio.suspend(gamePaused || document.hidden); }
});
boot.stage = 'models';
renderer.shadowMap.enabled = true;
// Проверка ошибок шейдера заставляет ждать видеокарту на каждой сборке. Нужна только при отладке.
renderer.debug.checkShaderErrors = debugMode;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.CustomToneMapping;   // ACES с возвращённой насыщенностью, см. lighting.js
renderer.toneMappingExposure = 1.05;
root.prepend(renderer.domElement);

const scene = new THREE.Scene();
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
const perf = createPerf({ THREE, renderer, sun, getSize: () => [W, H], isRunning: () => state === 'run' && !gamePaused, telegram: !!telegram?.active });
scene.add(sun, sun.target);
const lighting = createLighting(scene, sun, hemi, renderer, CFG.viewDistance);

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);

// ---------- игра ----------
// кузова машин из Blender — до создания мира (иначе первые машины будут старыми коробками)
// полоса на экране загрузки: считаем скачанные файлы
THREE.DefaultLoadingManager.onProgress = (url, n, total) => window.__loadProgress?.(.6 * n / Math.max(total, 18));
let heroLoad;                              // герой качается вместе с городом, ставится на место позже
let showMenuDone; const menuShown = new Promise((r) => { showMenuDone = r; });
let workerGltf = Promise.resolve(null);   // строитель у дорожных работ (см. ниже)
{
  const ld = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  heroLoad = ld.loadAsync('assets/hero.glb'); heroLoad.catch(() => {});   // ошибку разберёт блок героя
  const fleetReady=loadFleet(ld);
  // Всё, без чего нет меню, качаем сразу и вместе: ждать группу за группой на телефоне дольше.
  const models = (names, set, prefix = '') => Promise.all(names.map(n =>
    ld.loadAsync('assets/models/' + prefix + n + '.glb')
      .then(g => set({ [n]: g.scene })).catch(e => console.warn(n, e))));
  const baseReady = Promise.allSettled(['cars', 'people', 'trees'].map(n => ld.loadAsync('assets/' + n + '.glb')));
  const treesReady = (async () => {
    const TN = ['spruce', 'pine', 'poplar', 'birch', 'elm', 'bare'];
    const got = await Promise.allSettled(TN.map((n) => ld.loadAsync('assets/models/t_' + n + '.glb')));
    if (got.every((r) => r.status === 'fulfilled')) setMeshyTrees(Object.fromEntries(TN.map((n, i) => [n, got[i].value.scene])));
  })();
  // Упрощённые модели людей загружаются только при сбое основного набора.
  const residentsReady = (async () => {
    // реалистичные жители на движениях героя; сбой — прежний набор
    try{
      const g=await heroLoad, source={scene:g.scene,animations:g.animations};
      const got=await Promise.allSettled([...new Set(Object.values(REAL_PEOPLE).flat())].map(n=>ld.loadAsync('assets/real/'+n+'.glb').then(r=>addRealPerson(n,r,source))));
      if(got.every(r=>r.status==='fulfilled'))return;
    }catch(e){console.warn('real people',e);}
    const residents=await Promise.all(Object.keys(MESHY_PEOPLE).map(n=>
      ld.loadAsync('assets/people/'+n+'.glb').then(g=>addMeshyPerson(n,g))
        .catch(e=>{console.warn(n,e);return false;})));
    if(residents.includes(false))await Promise.all(PEOPLE_FILES.map(n=>
      ld.loadAsync('assets/people/'+n+'.glb').then(g=>addQuaterniusPerson(n,g)).catch(e=>console.warn(n,e))));
  })();
  await Promise.all([loadPhotos(), fleetReady, baseReady, treesReady, residentsReady,
    models(['lornament','lglass','rpanel','rbrick'], setCityModels, 'b_'),
    models(['loader','cone'], setWorkProps, 'k_'),
    models(['baiterek', 'akorda', 'hazrat', 'kazakheli', 'pyramid'], setLandmarkModels),   // достопримечательности из Meshy
    ld.loadAsync('assets/models/kiosk.glb').then(g => setKioskModel(g.scene)).catch(e => console.warn('kiosk', e))
  ]);
  const [cars, people, trees] = await baseReady;
  // Строитель у дорожных работ (Mixamo) в меню не виден: качаем после его показа. Движения берём у героя.
  workerGltf = menuShown.then(() => ld.loadAsync('assets/people/worker.glb')).catch((e) => { console.warn('worker', e); return null; });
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
const corner = createCorner(scene,camera);
const vehicleFx=createVehicleFx(scene);
const landmarks = createLandmarks(scene);
const extras = landmarks.extras;
if (extras.passport.count === extras.passport.total) progress.completePassport();
window.addEventListener('astana:passport', ({ detail }) => {
  if (detail.complete && detail.count === extras.passport.total) {
    progress.completePassport();
    showBonus(t('Открыт редкий образ «Саяхатшы»'));
  }
});
window.addEventListener('astana:firework', () => {
  if (state === 'run' && !gamePaused) audio.firework();
});
// точки доставки: через deliveryEvery, но не на мосту (прилавок на воде — нельзя)
const dvPlan = [];
// Diagnostic routes keep their own exact first-stop scenarios.
const routeParams=new URLSearchParams(location.search);
const firstVenue=({pizza:'PIZZA',doner:'DÖNER',client:'client'})[routeParams.get('venue')];
const fixedStopDemo=!!firstVenue||['crossing','rival','locker','bridge','skyline','lrt'].some(k=>routeParams.has(k));
function deliveryS(k) {
  while (dvPlan.length <= k) {
    const prev=dvPlan.at(-1)??0;
    let s = dvPlan.length ? prev + CFG.deliveryEvery : rookie.runs===0 && !fixedStopDemo ? 900 : CFG.deliveryFirst;
    s+=Math.round((Math.random()-.5)*(dvPlan.length?160:90));
    while (landmarks.nearRiver(s) || landmarks.nearRiver(s + 35) || landmarks.gateBetween(s - 45, s + 75) !== null || landmarks.quizBetween(s - 210, s + 165)) s += 60;
    // Если ТРЦ попадает в этот отрезок, следующая доставка — у его входа.
    const mall=fixedStopDemo?null:landmarks.mallStopBetween(prev+240,s+260);
    if(mall!==null)s=mall;
    dvPlan.push(s);
  }
  return dvPlan[k];
}
// есть ли точка доставки в окне [s - after, s + before] (для трассы и расстановки)
function deliveryNear(s, before, after) {
  // Точки строго возрастают. Не пересматриваем весь пройденный маршрут.
  const min = s - after, max = s + before;
  let lo = 0, hi = dvPlan.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (dvPlan[mid] <= min) lo = mid + 1; else hi = mid;
  }
  for (let k = lo; ; k++) {
    const c = deliveryS(k);
    if (c > max) return false;
    if (c > min && c < max) return true;
  }
}
// у прилавков справа не ставим деревья, остановки и фонари (столб прошёл бы сквозь павильон)
const nearShop = (s) => deliveryNear(s, 9, 9);
let turns = null, eventsRef = null, railway = null;
const clearZones = (side, s, kind, footprint) =>
  (kind==='median' && (landmarks.lrtAt(s) || landmarks.lrtAt(s-25)))
  || (kind==='stroll' && (deliveryNear(s,12,16) || eventsRef?.clearAt(side,s,'tree')))
  || (kind==='building' && deliveryNear(s,13,24))
  || ((kind==='tree' || kind==='lamp' || kind==='stop' || kind==='street') && deliveryNear(s,10,13))
  || (kind==='street' && side<0 && avenue.classic && landmarks.lrtAt(s))
  || (kind==='banner' && (deliveryNear(s,28,20)
  || (side<0 && avenue.classic && landmarks.lrtAt(s))
  || Math.abs(s-Math.round((s-60)/CFG.crossEvery)*CFG.crossEvery-60)<13))
  || (avenue.yard && (kind === 'cross' || kind === 'mlamp' || kind === 'stop' || (kind === 'tree' && nearShop(s))))
  || (avenue.wide && (kind === 'cross' || kind === 'mlamp' || (side < 0 && kind === 'tree' && nearShop(s)))) || landmarks.clear(side, s, kind, footprint) || (side > 0 && (kind === 'tree' || kind === 'stop' || kind === 'lamp') && nearShop(s))
  || (turns ? turns.clearAt(side, s, kind) : false) || (eventsRef ? eventsRef.clearAt(side, s, kind) : false) || !!railway?.clearAt(side, s, kind, footprint)
  || (kind === 'mlamp' && landmarks.lrtAt(s));
world.paving.reset((s) => avenue.park ? 'park' : avenue.yard ? 'yard' : avenue.wide ? 'wide' : landmarks.streetAt(s));
world.refresh(0, clearZones, landmarks.districtAt);
const track = createTrack(scene);
track.setLrtCheck(s=>landmarks.lrtAt(s),stationExit,s=>lrt.prepare(s));
track.setGateCheck(landmarks.gateBetween);
track.setStopsCheck((a, b) => world.stopsBetween(a, b));
track.setRoofSource(world.roofSource);
track.setDropSource(landmarks.dropAt);
track.setToyCheck((s) => events.feastAt(s, 10));
track.setWinterCheck(() => weather.winter);
track.setDeliveryCheck((s, b, a) => deliveryNear(s, b, a) || (turns ? turns.near(s, b, a) : false) || !!railway?.near(s, b, a) || !!landmarks.quizBetween(s - a, s + b));   // у арок с городами дорога пустая
const player = createPlayer(scene);
player.setOutfit(outfitById(progress.outfit));   // образ из гардероба (модель — когда загрузится)
const input = createInput(root, () => startSprint());
const delivery = createDelivery(scene);
const inspector = createInspector(scene);
const bully = createBully(scene);
// тазы ждёт настоящей модели: рисованная рядом с реальными людьми выглядела игрушкой (?tazy=1 — вернуть)
const tazy = new URLSearchParams(location.search).get('tazy') === '1' ? createTazy(scene) : { update() {} };
const rail = new THREE.Group();
skipHiddenTransforms(rail);
scene.add(rail);
const lrt = createLRT(rail);
const runFx = createRunFx(scene,camera);
try { localStorage.removeItem('astanaRush.ghost.v1'); } catch { /* */ }   // запись убранного призрака
const slowTime = createSlowTime(root);          // бауырсақ замедляет время
const energyFx = createEnergyFx(scene);   // искры и вспышки NOMAD ENERGY

// астанинские события: ветер с SMS ДЧС, камеры «Сергек», свадебный кортеж, голуби
let smsTimer = 0;
const events = createEvents({
  scene, track, player, audio, landmarks, deliveryNear: (s, b, a) => deliveryNear(s, b, a) || !!railway?.near(s, b + 30, a + 20), isWinter: () => weather.winter,
  ui: {
    bonus: (t, bad) => showBonus(t, bad), small: showSmall, warn,
    baursak: () => collectBaursak(true),
    dance: () => dance('toy', .35),
    sarqyt: () => { dv.sarqyt = true; audio.coin(8); updateEarn(true); showBonus(t('Сарқыт! Отнеси клиенту: +{0}', money(SARQYT_PAY))); },
    fine: speedFine,
    flash: () => { replay(hud.flash,'on'); },
    sms: (from, text) => {
      hud.sms.innerHTML = '<b>⚠️ ' + from + '</b><span>' + text + '</span>';
      hud.sms.classList.add('show');
      clearTimeout(smsTimer);
      smsTimer = setTimeout(() => hud.sms.classList.remove('show'), 4200);
    },
  },
});
eventsRef = events;
// железнодорожный переезд у вокзала
railway = createRailway({
  scene, track, player, audio, landmarks, deliveryNear, isWinter: () => weather.winter, isNight: () => weather.night, wanted: () => !!railway && story.wantsRail,
  ui: {
    tip: (text) => tip('rail', text), warn,
    passed: (early) => { story.railPassed(); const sum = early ? 800 : 500; finds += sum; timeLeft += 3; updateEarn(true); audio.coin(8); showBonus(t(early ? '🚂 Успел до шлагбаума! +{0}' : '🚂 Проскочил! +{0}', money(sum)) + ' · +3 ' + t('с')); },
  },
});
lrt.setSegments(landmarks.lrtSegments);
// погода: примерно каждый третий забег — астанинская зима со снегопадом
// повороты на перекрёстках
turns = createTurns({
  scene, landmarks, deliveryNear, audio, busy: () => events.busy(),
  ui: {
    bonus: (t, bad) => showBonus(t, bad), small: showSmall, warn,
    addTime: (x) => { timeLeft = Math.max(0.5, timeLeft + x); },
    // новая улица после поворота: другие дома, чуть «перемешанная» трасса
    newStreet: () => { world.refresh(player.st.distance); },
  },
});
// загадка «Из какого города?»: две арки с ответами, полоса = ответ; ошибка ничем не грозит
const QUIZ_PAY = 3000, QUIZ_TIME = 10;
const quiz = createQuiz({ scene, landmarks, onAnswer(result, city) {
  if (result === 'right') {
    finds += QUIZ_PAY; timeLeft += QUIZ_TIME; updateEarn(true);
    audio.delivery(); audio.coin(10); runFx.celebrate?.(player.st);
    return '+' + money(QUIZ_PAY) + ' · +' + QUIZ_TIME + ' ' + t('с');
  } else {
    if (result === 'wrong') audio.bonk();
    return '📍 ' + t('Это {0}!', city);
  }
} });
let turnYaw = 0, jamWarned = -1;
const UP = new THREE.Vector3(0, 1, 0);
const weather = createWeather(scene);
const lightParams = new URLSearchParams(location.search);
const fixedLight = lightParams.get('light');
const periods = ['dawn', 'day', 'sunset', 'night'];
let period = periods.includes(fixedLight) ? fixedLight : 'day';
weather.onChange((on, night, rain) => {
  const fogC = lighting.set(on, night, period);
  world.setRain?.(rain);
  world.setWinter(on);
  setTreesWinter(on, weather.season);
  player.setSeason(weather.season);
  setLandmarksWinter(on);
  world.setNight(night,period,on);
  setCityNight(night);
  setVehiclesNight(night,period);
  landmarks.setNight(night, fogC); lrt.setNight(night);
  courierLight.intensity = courierBase = night ? 7 : (period === 'sunset' || period === 'dawn') ? 2.2 : 0;
});
// Времена года: в ссылке ?w=spring|summer|autumn|snow|rain. Наурыз — всегда весна.
let season = 'summer', seasonBag = [];
function rollSeason(q) {
  if (['spring', 'summer', 'autumn'].includes(q)) return q;
  if (q) return lightParams.get('season') || 'summer';
  if (NAURYZ) return 'spring';
  if (!seasonBag.length) seasonBag = ['spring', 'summer', 'autumn'].sort(() => Math.random() - .5);   // без длинных повторов
  return seasonBag.pop();
}
const WINTER_CHANCE = 0.33, NIGHT_CHANCE = 0.25;
// ночью курьера мягко подсвечивает «свет витрин» — чтобы его было видно
let courierBase=0;
const courierLight = new THREE.PointLight(0xffe6c0, 0, 9, 1.4);
scene.add(courierLight);
function rollWeather() {
  const q = new URLSearchParams(location.search).get('w');   // ?w=snow / ?w=summer — для проверки
  const on = q ? q === 'snow' : NEW_YEAR || (!NAURYZ && Math.random() < WINTER_CHANCE);   // на Жаңа жыл — всегда зима
  const qn = new URLSearchParams(location.search).get('n');   // ?n=1 / ?n=0 — для проверки
  const night = periods.includes(fixedLight) ? fixedLight === 'night' : qn ? qn === '1' : Math.random() < (NEW_YEAR ? 0.45 : NIGHT_CHANCE);   // гирлянды ночью красивее
  const chance = Math.random();
  season = rollSeason(q);
  period = night ? 'night' : periods.includes(fixedLight) ? fixedLight : qn === '0' ? 'day'
    : chance < 0.22 ? 'dawn' : chance < 0.6 ? 'sunset' : 'day';
  const rain=q ? q==='rain' : !on && Math.random()<.24;
  weather.set(on, night, rain, season);
  const rival = challenge.rival;
  if (rival) runLater(() => showBonus(t('⚔️ Обгони: {0} · {1} м', rival.name, rival.dist)), 900);
  else if (NAURYZ) runLater(() => showBonus(t('🌷 Наурыз! Собери 7 продуктов для көже')), 900);
  else if (NEW_YEAR && giftHint()) runLater(() => showBonus(t('🎄 Жаңа жылыңызбен! Собирай подарки 🎁')), 900);
}
const menuWinter = lightParams.has('w') ? lightParams.get('w') === 'snow' : NEW_YEAR;
weather.set(menuWinter, periods.includes(fixedLight) ? period === 'night' : lightParams.get('n') === '1',lightParams.get('w')==='rain',season = rollSeason(lightParams.get('w')));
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
  const police = hl.loadAsync('assets/real/Police_Male_03.glb').catch(() => null);
  heroLoad.then(g => {
    setHeroClips(g);                                    // продавщицам — стойка и «отдать заказ»
    // Фиксируем исходную позу до поворота героя и добавления рюкзака.
    const rest=cloneRig(g.scene);
    // реалистичный курьер на движениях прежнего; не загрузился — остаётся прежний
    const source={scene:rest,animations:g.animations}, real=n=>hl.loadAsync('assets/real/'+n+'.glb');
    const use=(r,names)=>({scene:r.scene,animations:convertClips(g.animations,rest,r.scene,names),real:true});
    real('hero').then(r=>player.setHero(use(r)),e=>{console.warn('real hero',e);player.setHero(g);}).then(loadDone);
    real('Male_Adult_09').then(r=>bully.setModel(use(r)),()=>bully.setModel(source)).catch(e=>console.warn('bully',e));
    workerGltf.then(w => {
      if (w) {
        const clips=convertClips(g.animations,rest,w.scene,['idle','wave','run','give']);
        alignPeopleClips(rest,w.scene,clips);
        setWorkerModel({scene:w.scene,animations:clips});
        world.installEngineer(makeSiteEngineer());
      }
    }).catch(e => console.warn('worker', e));
    police.then(p => {
      if(p){
        const clips=convertClips(g.animations,rest,p.scene,['idle','wave','run','give']);
        inspector.setModel({scene:p.scene,animations:clips},true);
      } else inspector.setModel({scene:rest,animations:g.animations});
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
hud.best.textContent=String(best);
  hud.best.setAttribute('aria-label', t('Рекорд {0} м', best));

// состояние: 'menu' — стартовый экран, 'run' — бежим, 'dead' — падаем/остановился, 'over' — итоги
let announcedHardStage=0,announcedOncoming=false,announcedTaxi=false;
let state = 'menu', deadT = 0, speed = 0, shake = 0, runT = 0, gamePaused = false;
const streetTalk=createStreetTalk($('streetTalk'),new THREE.Vector3(),lang==='en',()=>{if(state==='run')audio.radio();});
const cityMoment=$('cityMoment'),cityTitle=$('cityTitle'),cityDetail=$('cityDetail');
const cityHumor=createCityHumor({t,render(title,detail){
  cityMoment.hidden=!title;
  if(cityTitle.textContent!==title)cityTitle.textContent=title;
  if(cityDetail.textContent!==detail)cityDetail.textContent=detail;
  cityDetail.hidden=!detail;
},reward(amount){finds+=amount;updateEarn(true);audio.coin(6);}});
// про подарки говорим один раз и не поверх первых подсказок
function giftHint() { try { if (localStorage.getItem('astanaRush.gifts') || rookie.runs < 1) return false; localStorage.setItem('astanaRush.gifts', '1'); return true; } catch { return false; } }
let runEpoch = 0;
const runTimers = new Set();
function runLater(fn, ms) {
  const epoch = runEpoch;
  const id = setTimeout(() => {
    runTimers.delete(id);
    if (epoch === runEpoch && state === 'run') fn();
  }, ms);
  runTimers.add(id);
}
function clearRunTimers() {
  runEpoch++;
  for (const id of runTimers) clearTimeout(id);
  runTimers.clear();
}
player.st.menu = true;
$('menuBest').textContent = best.toLocaleString('ru-RU') + ' ' + t('м');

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
const settings = createSettings(root, { scarf: { get has() { return !!story.scarf; }, get on() { return scarfOn(); }, set: wearScarf }, brand: { get has() { return !!story.brand; }, get on() { return brandOn(); }, set: wearBrand }, audio, perf, onSound: toggleSound });
for (const b of document.querySelectorAll('.gearBtn')) b.addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); audio.click(); settings.open(); });

// перед каждым забегом: прокачка из магазина и счётчики заданий
// задание из истории видно и во время забега
const storyLive = (dt = 0) => story.live({ dt, d: player.st.distance, deliveries: dv.count, earned: runTotal(), place: placeLabel?.name, bump: player.st.stumbleT > 0 });
function newRunProgress() {
  story.begin();
  clearRunTimers();
  missionT=0;
  finds=fines=solved=0;revived=false;reviveCost=0;reviveGhost=false;renderWord();cityHumor.reset();streetTalk.reset();
  speedView=bankView=landingDip=0;
  jamWarned=-1;announcedHardStage=0;announcedOncoming=false;announcedTaxi=false;
  perf.beginRun();tally.start();
  hud.best.style.color='';
  hud.best.textContent=String(best);
  runFx.reset();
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
const rankingEnabled = document.documentElement.dataset.leaderboard !== 'off';
const lbui = rankingEnabled ? createLeaderboardUI(root) : { open_: false };
if (rankingEnabled) for (const id of ['menuTop', 'oTop']) $(id).addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); audio.click(); lbui.open(); });
const shop = createShop(root, { onUpgrade: () => audio.coin(10), onWear: (id) => { player.setOutfit(outfitById(id)); audio.coin(12); } });
// История: карточка в меню и на экране конца; первый старт начинается с разговора
const SCARF_OFF = 'astanaRush.scarfOff';
function scarfOn() { try { return localStorage.getItem(SCARF_OFF) !== '1'; } catch { return true; } }
const BRAND_OFF = 'astanaRush.brandOff';
function brandOn() { try { return localStorage.getItem(BRAND_OFF) !== '1'; } catch { return true; } }
function wearBrand(on) { try { localStorage.setItem(BRAND_OFF, on ? '0' : '1'); } catch { /* */ } player.setBrand(on ? story.brand : ''); }
function wearScarf(on) { try { localStorage.setItem(SCARF_OFF, on ? '0' : '1'); } catch { /* */ } player.setScarf(on ? story.scarf : ''); }
const story = createStory(root, { sound: () => { audio.unlock(); audio.click(); }, coin: () => audio.coin(12), onMoney: () => { updateMenuWallet(); if (state === 'over') { $('oTotal').textContent = money(progress.wallet); showNextBuy(); } },
  onScarf: () => { wearScarf(true); saveSoon(); },
  onBrand: () => { wearBrand(true); saveSoon(); },
  onGoal: (name) => { audio.delivery(); notices.push(name + ' · ' + t('задание выполнено'), { now: true }); } });
player.setScarf(scarfOn() ? story.scarf : '');
player.setBrand(brandOn() ? story.brand : '');
for (const id of ['menuStory', 'oStory']) story.card($(id));
function updateMenuWallet() {
  const level = document.createElement('small');
  level.className = 'levelTag';
  level.textContent = 'LVL ' + progress.courierLevel;
  const profile=$('menuProfile');
  if(profile) profile.title=t(progress.career.title);
  $('menuWallet').replaceChildren(money(progress.wallet), ' ', level);
  const left = progress.missions.filter((m) => !m.done).length;
  for (const id of ['menuMis', 'oMis']) { const d = $(id).querySelector('.dot'); d.textContent = left; d.hidden = !left; }
}
$('menuProfile')?.addEventListener('click',e=>{
  e.stopPropagation();audio.unlock();audio.click();shop.openShop('profile');
});
for (const id of ['menuShop', 'oShop', 'oNext']) $(id).addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); audio.click(); shop.openShop(); });
for (const id of ['menuMis', 'oMis']) $(id).addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); audio.click(); shop.openMissions(); });
progress.onChange(updateMenuWallet);
progress.onChange(saveSoon);
// вызов друга в меню: кого обгонять
function updateRival() {
  const r = challenge.rival, el = $('menuRival');
  el.hidden = !r;
  if (r) el.innerHTML = th('⚔️ {0} бросил тебе вызов: {1} м', r.name, r.dist.toLocaleString('ru-RU'));
}
updateRival();
function startGame() {
  if (!ready || boot.failed || boot.lost || story.open_) return;
  if (state === 'menu' && story.waiting && !debugMode && !shop.open && !settings.open_ && !lbui.open_) { story.talk(startGame); return; }
  try { beginRun(); if (state === 'run') telegram?.enterGame(); } catch (error) { boot.fail(error); }
}
function beginRun() {
  if (shop.open || settings.open_ || lbui.open_) return;
  if (state !== 'menu') return;
  audio.unlock(); audio.click(); audio.music('run');
  selectRoad(0,randomRoad(true));
  state = 'run'; runT = 0;
  setCalm(rookie.runs === 0 && !fixedStopDemo);
  telegram?.setPlaying(true);
  railway.reset(); newRunProgress();
  rollWeather();
  warmer?.beforeRun();
  assignOrder(-1); firstStop(); updateEarn();    // первый заказ уже в сумке
  player.st.menu = false;                     // разворачивается спиной и бежит
  root.classList.remove('menu');
  root.classList.toggle('rookie',best<=0);      // первый забег: вверху только метры, время и деньги
  input.clear();
  hud.hint.classList.add('hide');              // вместо текста — полупрозрачные стрелки управления
  startTutorial();
}
$('start').addEventListener('click', startGame);

function setPause(on) {
  if (state !== 'run' && on) return;
  gamePaused = on;
  telegram?.setPlaying(state === 'run' && !on);
  input.clear();
  audio.suspend(on || document.hidden || telegram?.foreground === false || boot.lost);
  perf.resetClock();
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
  returnToMenu();
}
function returnToMenu(){
  if(state!=='over'||shop.open||settings.open_||lbui.open_||story.open_)return;
  storySkip=true;restart();
  state = 'menu';
  telegram?.setPlaying(false);
  player.st.menu = true;
  root.classList.add('menu');
  audio.music('menu');
  tut.stop();
  $('menuBest').textContent = best.toLocaleString('ru-RU') + ' ' + t('м');
  updateRival();
}
$('toMenu').addEventListener('click',returnToMenu);
hud.over.addEventListener('pointerdown',e=>e.stopPropagation());
settings.mount($('pauseSet'));
$('pHome').addEventListener('click', (e) => { e.stopPropagation(); audio.click(); quitToMenu(); });
if (rankingEnabled) $('pTop').addEventListener('click', (e) => { e.stopPropagation(); audio.click(); lbui.open(); });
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
// Restart existing CSS animations without forcing layout through offsetWidth.
function replay(node,cls){
  if(!node.classList.contains(cls)){node.classList.add(cls);return;}
  const anim=node.getAnimations?.().find(a=>a.animationName);
  if(anim){anim.currentTime=0;anim.play();return;}
  node.classList.remove(cls);
  requestAnimationFrame(()=>requestAnimationFrame(()=>node.classList.add(cls)));
}
const notices=createNotices(hud.bonus,replay);
// обычное сообщение ждёт очереди; warn — показать сразу: от него зависит, что делать прямо сейчас
function showBonus(text, bad = false, key = '') { notices.push(text,{bad,key}); }
// мелкая прибыль: сумма и так видна наверху, поэтому говорим о ней только первые два раза
function showSmall(text) { notices.push(text,{once:true}); }
// Подсказка-обучение: каждую показываем не больше max раз за всё время, потом игрок уже знает.
let tipCount={};
try { tipCount=JSON.parse(localStorage.getItem('astanaRush.tips'))||{}; } catch { /* */ }
function tip(key,text,max=2){
  if((tipCount[key]||0)>=max)return;
  tipCount[key]=(tipCount[key]||0)+1;
  try { localStorage.setItem('astanaRush.tips',JSON.stringify(tipCount)); } catch { /* */ }
  warn(text);
}
function warn(text) { notices.push(text,{now:true}); }

// Цель и направление меняются отдельно от счётчика метров.
const cue=hud.dvHint, cueArrow=cue.querySelector('b'), cueText=cue.querySelector('span');
const cueMeters=cue.querySelector('strong'), cueBar=cue.querySelector('i');
const clockBar=$('clockRail').firstElementChild;
let displaySeconds=-1;
// Азарт: проскочил в последний миг мимо машины или приземлил трюк — деньги и серия до ×5.
// Ускорение по двойному нажатию: без перезарядки. Нажал ещё раз на бегу — отсчёт начинается заново.
const SPRINT_TIME=2;
// Рывок: почти вдвое быстрее; на больших скоростях прибавка не больше 14 м/с, чтобы успеть среагировать.
const sprintBoost=v=>Math.min(.85,14/Math.max(1,v));
let sprintT=0, sprintK=0;
// Нельзя только пока курьер стоит у прилавка, сворачивает за угол или споткнулся.
const canSprint=()=>dv.phase!=='hand' && dv.phase!=='corner' && player.st.stumbleT<=0;
function startSprint(time=SPRINT_TIME){
  if(state!=='run' || !canSprint())return;
  sprintT=Math.max(sprintT,time);
  audio.whoosh();runFx.burst(player.st,'energy');
  if(!corner.reduced.matches)try{navigator.vibrate?.(18);}catch{/* необязательная вибрация */}
}
let dashT=0;                                     // рывок после переката
function dance(kind,sec){ player.st.dance=kind; player.st.danceT=Math.max(player.st.danceT,sec); }
const thrill={left:0,chain:0,slowT:0,node:null,
  slow(real){
    if(this.slowT<=0 || state!=='run')return 1;
    this.slowT-=real;
    return .5;                                  // миг замедления при увороте
  },
  reset(){this.left=this.chain=this.slowT=0;this.node?.classList.remove('pop');},
  pay(label,base){
    this.chain=this.left>0?Math.min(5,this.chain+1):1;this.left=7;
    const sum=base*this.chain;
    finds+=sum;updateEarn(true);audio.coin(3+this.chain*2);
    if(!this.node){this.node=document.createElement('div');this.node.id='thrill';this.node.setAttribute('aria-hidden','true');$('game').append(this.node);}
    this.node.textContent=label+' +'+money(sum)+(this.chain>1?' ×'+this.chain:'');
    replay(this.node,'pop');
  }};
const NEAR_TYPES=['car','bus','truck','limo','wcar','plow','sweeper','police','govcar'];
function updateThrill(dt){
  const st=player.st;
  thrill.left=Math.max(0,thrill.left-dt);
  if(state!=='run'){st.trickDone='';return;}
  if(st.trickDone){
    if(st.trickDone==='roll')dashT=.9;
    thrill.pay(t(st.trickDone==='bag'?'Трюк!':st.trickDone==='roll'?'Перекат!':'Сальто!'),300);
    st.trickDone='';
  }
  if(dv.phase!=='idle' || railUntil || ghostT>0)return;
  for(const o of track.obstacles){
    if(!NEAR_TYPES.includes(o.type) || o.nearPaid)continue;
    const front=o.s-st.distance;
    if(front>14 || front+o.p.len<-.6){if(front+o.p.len<-3)o.danger=0;continue;}
    const gap=Math.abs(o.x-st.x)-o.p.w/2-.2;
    const closing=Math.max(3,speed+(o.k?o.k*speed:o.v||0));
    // был на пути машины меньше чем за треть секунды до удара…
    if(gap<0 && front>0 && front<closing*.34 && st.y<o.p.y1-.35){o.danger=st.distance;continue;}
    // …и всё-таки ушёл вбок
    if(o.danger && gap>.05 && front<.4 && !st.air && st.stumbleT<=0){
      o.nearPaid=true;
      st.nearT=.42;st.nearSide=Math.sign(st.x-o.x)||1;
      if(!corner.reduced.matches)thrill.slowT=.2;
      audio.whoosh?.();
      thrill.pay(t('Чуть не задел!'),500);
      break;
    }
  }
}
// Асық ату: бросок сам, когда курьер подбежал к кругу; важно выбрать полосу.
let asyks = 0;
const ASYK_PAY = 5000, ASYK_TIME = 5, SARQYT_PAY = 5000;
function renderAsyks() {
  let n = $('asyk');
  if (!n) { n = document.createElement('div'); n.id = 'asyk'; n.innerHTML = '<i></i>'.repeat(ASYK_NEED); $('game').append(n); }
  [...n.children].forEach((e, i) => e.classList.toggle('on', i < asyks));
  n.classList.toggle('show', asyks > 0);
}
function updateAsyk() {
  const st = player.st;
  for (const p of track._powers) {
    if (p.type !== 'asykring') continue;
    const ahead = p.s - st.distance, u = p.obj.userData;
    if (!u.thrown() && ahead < 9 + speed * .45 && ahead > 2 && state === 'run') {
      const off = Math.abs(st.x - p.x);
      p.hits = st.railX != null ? 0 : off < 1.15 ? 5 : off < 3.3 ? 2 : 0;
      u.throwFrom(st.x, st.y + 1.3, -.4, p.hits);
      asyks = 0; renderAsyks();
    }
    if (p.struck && !p.paid) {
      p.paid = true;
      if (p.hits) {
        const sum = p.hits === 5 ? ASYK_PAY : 1500;
        finds += sum; if (p.hits === 5) { dance('zhorga',2.4); timeLeft += ASYK_TIME; runFx.celebrate?.(st); }
        audio.asyk(p.hits); updateEarn(true);
        showBonus(p.hits === 5 ? t('Асық! Бесеуі де! +{0} · +{1} с', money(sum), ASYK_TIME) : t('Асық! +{0}', money(sum)));
      }
    }
  }
}
function dvHint(target,left,ready,ahead){
  cue.classList.toggle('show',!!target);
  if(!target){if(cueText.textContent)cueText.textContent='';return;}
  const arrow=ready?'✓':left?'←':'→';
  let title=dv.item.icon+' '+t(dv.item.name)+' · '+t(target)+' · '+t(ready?'На месте':'На тротуар');
  if(rivalRace && !rivalRace.won){
    title=(rivalRace.robot?'🤖 ':'🛵 ')+t(ready?'Держись здесь':'На тротуар')+' '+Math.floor(rivalRace.meters)+'/'+raceGoal+' '+t('м');
  }
  const meters=Math.max(0,Math.ceil(ahead))+' '+t('м');
  if(cueArrow.textContent!==arrow)cueArrow.textContent=arrow;
  if(cueText.textContent!==title)cueText.textContent=title;
  if(cueMeters.textContent!==meters){
    cueMeters.textContent=meters;
    cueBar.style.transform='scaleX('+THREE.MathUtils.clamp(1-ahead/dv.notice,0,1)+')';
  }
  cue.classList.toggle('ready',ready);
}
const CORNER_TIME = 1.12;
const cornerPivot = new THREE.Vector3();
const orderView=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-.4);
const stops=[];
function directOrder(k){
  while(stops.length<=k){
    const i=stops.length;
    stops.push(!fixedStopDemo&&landmarks.mallAt(deliveryS(i)) ? true : i===0 && firstVenue ? firstVenue==='client' : i===0 && rivalDemo ? false : i>=2 && stops[i-1]===stops[i-2] ? !stops[i-1] : Math.random()<.5);
  }
  return stops[k];
}
const roads=['classic','wide','yard','park'];
const parkStart=new URLSearchParams(location.search).has('park');
let lastRoad='';
function randomRoad(first=false){
  const options=roads.filter(r=>r!==(first?lastRoad:avenue.mode));
  if(debugMode && roads.includes(routeParams.get('road')))return routeParams.get('road');
  const mode=first && (routeParams.has('triumph')||routeParams.has('architecture')) ? 'yard' : first && new URLSearchParams(location.search).has('lrt') ? 'classic' : first && parkStart ? 'park' : options[Math.floor(Math.random()*options.length)];
  if(first)lastRoad=mode;
  return mode;
}
function firstStop(){
  stops.length=0;
  dv.left=avenue.classic && new URLSearchParams(location.search).has('crossing') ? true : Math.random()<.5;
  setStopKind();
  delivery.renew(landmarks.districtAt(deliveryS(0)),directOrder(0),null,dv.locker,firstVenue);
}
// Ensure parcel routes appear even if a long series of missed food orders would
// otherwise keep the same overdue cargo forever. A new order never grants money.
function setStopKind(){
  dv.mall=fixedStopDemo?null:landmarks.mallAt(deliveryS(dv.k));
  dv.mega=dv.mall==='MEGA Silk Way';
  if(dv.mall)dv.left=false;
  dv.locker=dv.item?.name==='Посылка';
  if(dv.locker)dv.nextLocker=dv.k+3+Math.floor(Math.random()*3);
}
const WALK = 2; // полоса-тротуар у домов
// Редкая гонка до прилавка. Считаем путь, чтобы ускорения не сокращали шанс победы.
const rivalDemo=new URLSearchParams(location.search).get('rival');
const lockerDemo=debugMode&&new URLSearchParams(location.search).has('locker');
const raceGoal=18;
let rivalRace=null,skipRestaurant=false;
function startRace(ahead){
  const demo=dv.k===0 && ['scooter','robot'].includes(rivalDemo);
  const active=!skipRestaurant && (demo || Math.random()<.36);
  skipRestaurant=active;
  if(!active)return;
  const robot=demo ? rivalDemo==='robot' : Math.random()<.62;
  rivalRace={robot,previous:ahead,meters:0,lead:-5,lost:false,won:false};
  warn(t(robot?'🤖 Робот спешит за заказом!':'🛵 Соперник! Беги по тротуару к заказу'));
}
function advanceRace(ahead,onWalk){
  const r=rivalRace;
  if(!r || r.lost)return;
  const distance=Math.max(0,Math.min(85,r.previous)-Math.max(20,ahead));
  r.previous=ahead;
  if(onWalk && player.st.laneT>=.8)r.meters=Math.min(raceGoal,r.meters+distance);
  if(r.meters>=raceGoal && ahead<=33 && !r.won){
    r.won=true;
  }
  const pass=THREE.MathUtils.smoothstep(85-ahead,0,r.robot?29:23);
  const finish=THREE.MathUtils.smoothstep(20-ahead,0,8);
  const catchup=THREE.MathUtils.smoothstep(62-ahead,0,35);
  r.lead=-5+pass*17-catchup*Math.min(9,r.meters*.5);
  if(r.won)r.lead-=7*THREE.MathUtils.smoothstep(33-ahead,0,14);
  r.lead+=(r.won?-6:12.32-r.lead)*finish;
  if(!r.won && ahead<=12){
    r.lost=true;
    dv.phase='leave';dv.switched=false;
    dvHint('');
    showBonus(dv.streak ? (r.robot?'🤖 ':'🛵 ')+t('Заказ перехвачен · серия прервана') : t(r.robot?'🤖 Робот забрал заказ. Без штрафа!':'🛵 Соперник забрал заказ. Без штрафа!'));
    // До следующей точки далеко: сохраняем обычную прибавку времени,
    // но заказ, деньги и прогресс задания не начисляем.
    timeLeft+=deliverySeconds(player.st.distance);
    dv.streak=0;assignOrder(dv.k);updateEarn();
  }
}
function deliverySeconds(d){
  const travel=CFG.deliveryEvery/speedAt(d+CFG.deliveryEvery/2);
  return Math.min(CFG.deliveryTime,Math.round((.8-.12*latePressure(d))*travel));
}
function updateDelivery(dt) {
  const d = player.st.distance, s = deliveryS(dv.k), ahead = s - d;
  const left = !!dv.left;
  const locker=!!dv.locker, direct = locker || directOrder(dv.k);
  const onWalk = player.st.lane === (left ? avenue.leftWalk : WALK);
  const readyWalk=onWalk&&(!locker||(!player.st.air&&player.st.laneT>=.8&&player.st.ground<.5));
  if(dv.phase==='idle' && state==='run'){
    dv.notice=avenue.classic ? Math.max(130,Math.min(200,speed*6.8)) :
      Math.max(95,Math.min(145,speed*(avenue.wide?5.2:4.4)));
    if(ahead<dv.notice){
      dv.phase='approach';
      if(!direct && !(dv.k===0 && firstVenue) && rookie.level(d)===2)startRace(ahead);
    }
  }
  if(dv.phase==='approach' && state==='run')advanceRace(ahead,onWalk);
  if (dv.phase === 'approach') {
    dvHint(dv.mall||(locker?'Постамат':direct?'Клиент':'Прилавок'),left,readyWalk,ahead);
    if (ahead <= 1.2) {
      dvHint('');
      if(!locker){
        const shop=delivery.food;
        const kind=!readyWalk?'miss':direct?(dv.late?'late':dv.tier==='express'?'express':'client'):
          shop==='PIZZA'?'pizza':shop==='DÖNER'?'doner':'seller';
        streetTalk.reply(kind,delivery.speaker,left);
      }
      if (readyWalk) {                         // встал к прилавку — передача сама
        dv.phase = 'hand'; dv.t = 0; dv.passed = false;
        player.give(left,direct ? delivery.takeOrder() : null);
      } else {                                 // пробежал мимо — штраф, заказ остаётся
        dv.phase = 'leave'; dv.switched = false; dv.passed=false;
        const lesson=rookie.runs<2 && dv.k===0;     // первый промах новичка — без штрафа
        const miss=lesson?0:mistakePenalty(CFG.missPenalty,d);
        timeLeft = Math.max(0.5, timeLeft - miss);
        if(!lesson)missOrder();   // опоздание — клиент платит меньше
        lesson ? showBonus(t('Мимо! В следующий раз встань на тротуар'), true) : showBonus('−' + miss + ' ' + t('с'), true);
        audio.bonk();
        updateEarn();
        delivery.miss();
      }
    }
  }
  if (dv.phase === 'hand') {
    dv.t += dt;
    // Клиент получает еду. Термосумка меняется только у прилавка.
    if (!dv.passed && dv.t > GIVE_TIME * 0.38) {
      dv.passed = true;
      if(direct)delivery.handover(player.releaseFood());
      else {
        dv.bag = (dv.bag + 1) % BAGS.length;
        delivery.handover(player.swapBag(BAGS[dv.bag]));
      }
      audio.delivery();

      // На быстрых участках путь до следующего заказа занимает меньше времени.
      const seconds=recordDelivery(d);
      timeLeft += seconds;
      // оплата за заказ в тенге + иногда чаевые
      const pay = dv.price;
      const tip = !locker && Math.random() < 0.35 ? [200, 300, 500, 1000][(Math.random() * 4) | 0] * MONEY_K : 0;
      const sarqyt = !locker && dv.sarqyt ? SARQYT_PAY : 0;
      if (sarqyt) dv.sarqyt = false;
      dv.earned += pay + tip + sarqyt;
      if (cashT > 0) { const back = round50(pay * CASH_ORDER); dv.earned += back; cashSum += back; }
      const badge=sarqyt?t('Сарқыт')+' · ':dv.tier==='vip'?'VIP · ':dv.tier==='express'?'⏱ ✓ · ':'';
      showBonus(dv.item.icon+' '+badge+t(locker?'+{0} · Посылка в постамате! +{1} с':'+{0} · Жеткізілді! +{1} с', money(pay + tip + sarqyt), seconds));
      missionDone(progress.report('deliv', dv.count, true));
      missionDone(progress.report('earn', dv.earned, true));
      missionT = Math.max(missionT, 2.3);
      assignOrder(dv.k); updateEarn(true);               // новый заказ с прилавка — своя цена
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
      selectRoad(d,randomRoad());
    }
    if (dv.t >= CORNER_TIME) dv.phase = 'leave';
  }
  if (dv.phase === 'leave' && ahead < -28) {
    const departing=rivalRace?.lost ? rivalRace : null;
    rivalRace=null;
    dv.phase = 'idle'; dv.k++; dv.mark = dv.bag;
    if(dv.locker && !dv.passed){
      // Don't turn the whole route into lockers after a single missed parcel.
      // The missed delivery still incurred its normal time penalty and no pay.
      assignOrder(dv.k-1);updateEarn();
    }
    if(dv.k>=dv.nextLocker && dv.item.name!=='Посылка'){
      // The previous delivery was missed (no payout); dispatch a fresh parcel.
      assignOrder(dv.k-1);updateEarn();
    }
    if(dv.tier!=='normal' && state==='run'){
      const detail=dv.tier==='vip' ? t('VIP ×2 · +5 с') : t('Срочно +50% · {0} с',Math.ceil(dv.remaining));
      tip('tier-'+dv.tier,dv.item.icon+' '+t(dv.item.name)+' · '+detail,3);
    }
    dv.left = Math.random()<.5;
    setStopKind();
    delivery.renew(landmarks.districtAt(deliveryS(dv.k)), directOrder(dv.k),departing,dv.locker);
  }
  // у прилавка подходит шагом (только если бежит по тротуару), на передаче почти стоит
  const target = dv.phase === 'approach' && onWalk ? THREE.MathUtils.clamp(ahead / 22, CFG.deliverySlow, 1)
    : dv.phase === 'hand' ? 0.02 : dv.phase === 'corner' ? (dv.switched ? 0.65 : 0.18) : 1;
  dv.slow += (target - dv.slow) * Math.min(1, dt * (dv.phase === 'hand' ? 7 : target < 1 ? 2.6 : 1.6));
  const entering = dv.phase==='approach' || dv.phase==='hand' ||
    (dv.phase==='corner' && !dv.switched) || (dv.phase==='leave' && !dv.switched);
  const walkLane = left ? avenue.leftWalk : WALK;
  corner.approach(entering,left ? -1 : 1,laneX(walkLane),ahead);
  delivery.update(dt, deliveryS(dv.k), d, BAGS[dv.mark], BAGS[(dv.mark + 1) % BAGS.length], left);
  delivery.racePose(dt,left,ahead,(dv.phase==='approach' || rivalRace?.lost) ? rivalRace : null);
}

// ---------- инспектор ----------
const SCOOTER_BOOST = 1.35, FINE = 8;
// длительности бонусов зависят от прокачки в магазине
const GATE_TIME = 5;                    // секунд за пробег под аркой
let SCOOTER_TIME = 7, BAURSAK_TIME = 6, ENERGY_TIME = 9, CASH_TIME = 8;
// карточка «Кэшбэк»: пока действует — монета приносит больше, с заказа возвращается процент
const CASH_COIN = 45, CASH_ORDER = 0.2;     // монета 5 ₸ + 45 ₸ кэшбэка = ×10
let cashT = 0, cashSum = 0;
function applyUpgrades() {
  SCOOTER_TIME = progress.value('scooter'); BAURSAK_TIME = progress.value('baursak');
  ENERGY_TIME = progress.value('energy'); CASH_TIME = progress.value('cashback');
  GUARD_TIME = progress.value('guard');
}
// Одинаковая физика высокого прыжка, независимо от источника.
function activateJumpBoost(duration, kind = 'energy', drinkMap) {
  player.st.energy = Math.max(player.st.energy, duration);
  player.st.wings = Math.max(player.st.wings, duration);   // крылья: кумыс, көже и NOMAD ENERGY
  energyFx.pickup(kind, drinkMap);
  powerHud();
  return Math.ceil(player.st.energy);
}
function collectBaursak(fromGrandma = false) {
  const seconds = slowTime.start(BAURSAK_TIME);
  energyFx.pickup('baursak'); powerHud(); audio.slowOn();
  audio.coin(8);
  tip('baursak',t(fromGrandma ? 'Әже: Бауырсақ! Время замедлилось · {0} с' : 'Бауырсақ! Время замедлилось · {0} с', seconds));
  missionDone(progress.report('baursak', 1));
}
// значок действующих усилений (самокат, энергетик) — один на все
function powerHud() {
  const parts = [];
  if (player.st.scooter > 0) parts.push((player.st.cycling?'🚲 ':'🛴 ') + Math.ceil(player.st.scooter));
  if (player.st.energy > 0) parts.push('⚡ ' + Math.ceil(player.st.energy));
  if (sprintT > 0) parts.push('💨 ' + Math.ceil(sprintT));
  if (slowTime.left > 0) parts.push('⏳ ' + Math.ceil(slowTime.left));
  if (cashT > 0) parts.push('💳 ' + Math.ceil(cashT));
  const powerText = parts.join('   ');
  if (hud.power.textContent !== powerText) hud.power.textContent = powerText;
  const ending = [player.st.scooter, player.st.energy, cashT, slowTime.left].some((t) => t > 0 && t < 2);
  hud.power.classList.toggle('ending', ending);
  hud.power.classList.toggle('show', parts.length > 0);
}
// Для быстрого просмотра первой встречи после обучения — ?patrol=1.
const earlyPatrol=lightParams.get('patrol')==='1';
let scooterK = 0, ghostT = 0, nextInspector = earlyPatrol ? 25 : 750;
// право на ошибку: первый удар — курьер встаёт и бежит дальше, но платит из заработка;
// второй удар, пока право не восстановилось, — конец забега. Восстанавливается за GUARD_TIME секунд бега.
let GUARD_TIME = 15;
const GUARD_COST = 0.15, GUARD_MIN = 2500;
let guard = 1;                                  // 1 — готово, меньше — восстанавливается
function updateGuard() {
  const ready = guard >= 1;
  if (hud.guard.classList.contains('ready') !== ready || !hud.guard.hasAttribute('aria-label')) hud.guard.setAttribute('aria-label', ready ? t('Защита активна') : t('Восстановление защиты'));
  hud.guard.classList.toggle('ready', ready);
  const label = ready ? '🛡 ✓' : t('🛡 {0} с', Math.ceil((1 - guard) * guardRecoveryTime(GUARD_TIME,player.st.distance)));
  if (hud.guard.textContent !== label) hud.guard.textContent = label;
}
const rnd = (a, b) => a + Math.random() * (b - a);
function updateInspector(dt) {
  const st = player.st, d = st.distance;
  // появляется, когда курьер бежит по проезжей части (не у прилавка и не на мосту)
  if (state === 'run' && !tut.active && !inspector.active && !bully.active && d > nextInspector && rookie.level(d) === 2 && !railway.near(d, 300, 40)) {
    const ok = !bayOffset(1,d+80) && !bayOffset(-1,d+80) && (!track.works || d > track.works.to) && !avenue.yard && st.lane >= (avenue.classic?-1:-2) && st.lane <= 1 && dv.phase === 'idle' && !landmarks.nearRiver(d + 80) && !deliveryNear(d + 80, 60, 30) && !landmarks.quizBetween(d - 20, d + 260);
    if (ok && inspector.spawn(d + 80, st.lane)) nextInspector = d + rnd(700, 1100);
    else nextInspector = d + 60;
  }
  const ev = inspector.update(dt, { d, speed, pace: speedAt(d), x: st.x, y: st.y, lane: st.lane, alive: state === 'run',
    clear:!railUntil && !railGrace && dv.phase==='idle' && !avenue.yard && !landmarks.nearRiver(d) && ghostT<=0 });
  if (ev === 'whistle') { audio.whistle(); warn(t('Погоня! Ускоряйся или уходи на тротуар')); }
  if (ev === 'dash') tip('dash',t('Рывок! Смени полосу или прыгни'),3);
  if (ev === 'caught' && state === 'run') {
    const penalty=mistakePenalty(FINE,d,8);
    timeLeft = Math.max(0.5, timeLeft - penalty);
    player.stumble();
    audio.whistle(); audio.bonk();
    showBonus(t('−{0} с · Инспектор задержал!', penalty), true);
    shake = 0.5;
    ghostT = 0.6;
  }
}

// ---------- курьер-соперник: догоняет и выталкивает из полосы ----------
const bullyDemo = new URLSearchParams(location.search).has('bully');
const BULLY_PRIZE = 500;                      // оттолкнул первым; за каждого следующего на 250 ₸ больше
let nextBully = bullyDemo ? 40 : 450, bullyWins = 0;
function updateBully(dt) {
  const st = player.st, d = st.distance;
  const clear = !railUntil && !railGrace && dv.phase === 'idle' && ghostT <= 0 && st.scooter <= 0 && st.energy <= 0 && !quiz.active &&
    !landmarks.nearRiver(d) && !landmarks.nearRiver(d + 60) && !deliveryNear(d + 60, 70, 20) && !landmarks.quizBetween(d - 20, d + 120) &&
    !(track.jam && d + 70 > track.jam.from && d < track.jam.to + 15);
  if (state === 'run' && !bully.active && d > nextBully && (bullyDemo || rookie.level(d) === 2) && !railway.near(d, 260, 40)) {
    const ok = clear && !tut.active && !inspector.active && !st.air && bully.spawn(st.lane);
    // чем дальше, тем чаще: сначала раз в 700 м, к 8 км — раз в 350
    nextBully = d + (ok ? (bullyDemo ? 120 : rnd(600, 800) - 340 * latePressure(d)) : 25);
    if (ok) tip('bully', t('😤 Соперник толкается! Уйди, прыгни или толкни первым'), 3);
  }
  const ev = bully.update(dt, { d, speed, x: st.x, y: st.y, lane: st.lane, moving: st.laneT < 1, alive: state === 'run', clear, obstacles: track.obstacles });
  if (ev === 'windup') audio.whoosh();
  if (ev === 'dodged') { audio.whoosh(); }
  if (ev === 'countered') {
    const prize = BULLY_PRIZE + 250 * Math.min(6, bullyWins++);
    finds += prize; updateEarn(true);
    audio.bonk(); audio.coin(6); shake = Math.max(shake, .3);
    showSmall(t('💪 Оттолкнул соперника! +{0}', money(prize)));
  }
  if (ev === 'shove') {
    const penalty = mistakePenalty(2, d, 5);
    timeLeft = Math.max(.5, timeLeft - penalty);
    crossingRequest = null;
    player.forceLane(bully.st.to); player.stumble();
    audio.bonk(); shake = .55; ghostT = .6;
    if (!corner.reduced.matches && navigator.vibrate) try { navigator.vibrate(60); } catch { /* необязательная вибрация */ }
    showBonus(t('−{0} с · Соперник вытолкнул!', penalty), true);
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
let shownCoins = -1, shownDistance = -1;
let finds=0,fines=0,solved=0;
// второй шанс: revived — уже использован; reviveCost — часть цены, взятая из денег этого забега
let revived=false,reviveCost=0,reviveGhost=false;
const runTotal=()=>Math.max(0,dv.earned+track.coins*COIN_VALUE+finds-fines-reviveCost);
function speedFine(){
  const paid=Math.min(500,runTotal());
  fines+=paid;
  updateEarn(true);
  return paid;
}
function renderWord(){
  $('word').classList.toggle('begun',track.letterIndex>0);
  $('word').replaceChildren(...[...track.word].map((c,i)=>{
    const tag=document.createElement('b');
    tag.textContent=c;
    tag.className=i<track.letterIndex?'done':i===track.letterIndex?'next':'';
    return tag;
  }));
}
const runSum = () => runTotal().toLocaleString('ru-RU').replace(/\u00a0|\s/g, '\u202f');
function orderPrice(k) {
  const from = k < 0 ? 0 : deliveryS(k), to = deliveryS(k + 1);
  let p = 600 + (to - from) * 0.55 + Math.random() * 250;
  dv.surge = Math.random() < 0.2;
  if (dv.surge) p *= 1.2;                      // высокий спрос
  if (weather.winter) p *= 1.25;               // зимний коэффициент
  return MONEY_K * Math.min(2400, Math.max(700, round50(p)));
}
// Сумма в панели уже включает все известные надбавки. Чаевые считаются отдельно.
const cargo = [
  { icon:'🍕', name:'Пицца', seconds:0, rate:1.1 },
  { icon:'☕', name:'Кофе', seconds:3, rate:1 },
  { icon:'💐', name:'Цветы', seconds:0, rate:1.15 },
  { icon:'📦', name:'Посылка', seconds:2, rate:1.05 }
];
function assignOrder(k) {
  if(k<0) Object.assign(dv,{streak:0,bestStreak:0,expressDone:0,vipDone:0,nextLocker:1+Math.floor(Math.random()*2)});
  dv.late=false;
  const n=k+1;
  const choices=cargo.filter(item=>item!==dv.item && !(k<0 && (rivalDemo||firstVenue) && item.name==='Посылка'));
  dv.item=(k<0&&lockerDemo)||n>=dv.nextLocker?cargo[3]:choices[Math.floor(Math.random()*choices.length)];
  dv.tier=k<0?'normal':['normal','express','vip','normal','express'][Math.floor(Math.random()*5)];
  dv.base=orderPrice(k);
  dv.remaining=0;
  if(dv.tier==='express'){
    const from=deliveryS(k), to=deliveryS(n);
    // Учитываем фактический маршрут, включая объезд реки и замедление у клиента.
    dv.remaining=Math.ceil((to-from)/speedAt((from+to)/2)+3);
  }
  quoteOrder();
}
function quoteOrder(){
  dv.multiplier=1+Math.min(5,dv.streak)/10;
  const tierRate=dv.tier==='vip'?2:dv.tier==='express'?1.5:1;
  dv.price=round50(dv.base*dv.multiplier*tierRate*(story.boss?1.1:1));   // своё дело — без комиссии
}
function missOrder(){
  dv.late=true;
  dv.streak=0;
  dv.tier='normal';
  dv.remaining=0;
  dv.base=Math.max(500*MONEY_K,round50(dv.base*.8));
  quoteOrder();
}
function tickExpress(dt){
  if(dv.tier!=='express'||state!=='run'||tut.active||
     (dv.phase!=='idle'&&dv.phase!=='approach'))return;
  const before=Math.ceil(dv.remaining);
  dv.remaining=Math.max(0,dv.remaining-dt);
  if(!dv.remaining){
    dv.late=true;
    dv.tier='normal';
    quoteOrder();
    showBonus(t('Срок вышел · обычная оплата'),true);
  }
  if(before!==Math.ceil(dv.remaining)) renderOrder();
}
function renderOrder(){
  const tier=dv.tier==='vip'?'VIP ':dv.tier==='express'?'⏱'+Math.ceil(dv.remaining)+' ':'';
  hud.order.textContent=dv.item.icon+(dv.surge?' ⚡':'')+(dv.sarqyt?' 🥡':'')+' '+tier.trim()+'\n'+money(dv.price);
  hud.order.dataset.tier=dv.tier;
  hud.order.title=t(dv.item.name)+(dv.item.name==='Посылка'?' · '+t('Постамат'):'')+' · '+money(dv.price);
  $('delivBox').classList.toggle('has',dv.count>0);
  hud.deliv.textContent=String(dv.count)+(dv.streak?' ×'+dv.multiplier.toFixed(1):'');
}
function recordDelivery(d){
  dv.count++;
  dv.streak++;
  dv.bestStreak=Math.max(dv.bestStreak,dv.streak);
  if(dv.tier==='vip')dv.vipDone++;
  if(dv.tier==='express')dv.expressDone++;
  return deliverySeconds(d)+dv.item.seconds+(dv.tier==='vip'?5:0);
}
const coinFly=createCoinFly(root,hud.earnBox), flyPoint=new THREE.Vector3();
let stopCounts=[];
function updateEarn(pop = false) {
  hud.earn.textContent = runSum();
  renderOrder();
  if (pop) { replay(hud.earnBox,'pop'); }
}

// короткие звуки места: светофор у «зебры», станция LRT, двери автобуса, ветер и вода на мосту
const voice = { d: 0, river: false, quiet: 0 };
function cityVoices(d) {
  const from = voice.d; voice.d = d;
  if (state !== 'run' || d <= from || d - from > 40) { if (d < from) voice.river = false; return; }
  const near = landmarks.riverDist(d) < 70;
  if (near && !voice.river) audio.river();
  voice.river = near;
  if (d < voice.quiet) { if (voice.quiet - d > 60) voice.quiet = 0; return; }
  const passed = (s) => s > from && s <= d;
  if (avenue.classic && landmarks.lrtSegments(d).some((l) => passed(l.station - 24))) { audio.station(); voice.quiet = d + 25; }
  else if (track.busStops.some((s) => passed(s - 20))) { audio.busDoor(); voice.quiet = d + 25; }
  else if (avenue.classic && passed(Math.round((d + 18 - 60) / CFG.crossEvery) * CFG.crossEvery + 60 - 18)) { audio.crossing(); voice.quiet = d + 25; }
}
// Во что врезался и как это обойти — одной строкой на экране конца
const HIT_NAMES = { car: 'машина', police: 'полицейская машина', govcar: 'кортеж', wcar: 'свадебная машина', limo: 'лимузин', bus: 'автобус', truck: 'грузовик', tow: 'эвакуатор', plow: 'снегоуборщик',
  sweeper: 'уборочная машина', barrier: 'ограждение', cones: 'конусы', boom: 'шлагбаум', railgate: 'шлагбаум', gantry: 'дорожный щит', hole: 'яма', trench: 'траншея', walker: 'прохожий', jay: 'пешеход', scooter: 'самокатчик',
  bench: 'скамейка', planter: 'клумба', flowerbin: 'вазон', stand: 'штендер', hatch: 'люк', scaffold: 'строительные леса', bins: 'мусорные баки', meshbox: 'сетчатый ящик', rover: 'робот' };
function causeText() {
  if (endReason === 'time') return th('Доставляй заказы: каждый даёт время');
  if (endReason !== 'crash' || !killer) return '';
  const p = killer.p || {}, name = HIT_NAMES[killer.type];
  const how = p.y0 > .5 ? '↓ проскользни' : p.block || p.y1 > 1.3 ? '← → обойди' : '↑ перепрыгни';
  return `<b>${th(name || 'препятствие')}</b><em>${th(how)}</em>`;
}
// Ближайшая покупка: сколько осталось. Нажатие открывает магазин.
function showNextBuy() {
  const list = Object.entries(UPGRADES).map(([id, u]) => ({ name: u.name, icon: u.icon, cost: progress.nextPrice(id) })).filter(x => x.cost !== null)
    .concat(OUTFITS.filter(o => o.price && !progress.owns(o.id)).map(o => ({ name: o.name, icon: '👕', cost: o.price }))).sort((a, b) => a.cost - b.cost);
  const x = list[0], box = $('oNext');
  box.hidden = !x; if (!x) return;
  const ready = progress.wallet >= x.cost;
  box.classList.toggle('ready', ready);
  box.firstElementChild.innerHTML = x.icon + ' ' + (ready ? th('Хватает на «{0}»! Открыть магазин', t(x.name)) : th('До «{0}» осталось {1}', t(x.name), money(x.cost - progress.wallet)));
  box.querySelector('i b').style.width = Math.min(100, progress.wallet / x.cost * 100).toFixed(0) + '%';
}
function gameOver() {
  state = 'over';
  tut.stop();   // подсказка с пальцем не должна висеть поверх экрана конца
  cityHumor.stop();streetTalk.stop();
  telegram?.setPlaying(false);
  clearRunTimers();notices.clear();
  $('oTitle').innerHTML = endReason === 'time' ? th('Уақыт бітті!') : th('Забег окончен');
  $('oCause').innerHTML = causeText();
  $('oDeliv').textContent = dv.count;
  root.classList.remove('rookie');
  const summary=$('orderSummary');
  if(summary)summary.innerHTML=dv.count?th('Лучшая серия {0} · Срочные {1} · VIP {2}',dv.bestStreak,dv.expressDone,dv.vipDone):'';
  if(summary && extras.passport.fresh)summary.innerHTML+=(summary.innerHTML?'<br>':'')+t('Паспорт: новых мест {0} · всего {1} из {2}',extras.passport.fresh,extras.passport.count,extras.passport.total);
  const dist = Math.floor(player.st.distance);
  tally.finish(dist);
  const duel = challenge.finish(dist);
  $('oRival').innerHTML = !duel ? '' : duel.won ? th('🏆 Ты обогнал: {0}!', duel.name) : th('⚔️ До {0} ещё {1} м', duel.name, duel.gap);
  $('oChallenge').innerHTML = th(duel?.won ? 'Ответить на вызов' : 'Вызов другу');
  const record = dist > best;
  const gap=$('recordGap');
  const goal=best;
  if(gap)gap.innerHTML=best>0 ? (record?'↑ +'+(dist-best)+' '+t('м'):th('До нового рекорда {0} м',best+1-dist)) : '';
  $('oBar').hidden=record||!goal;
  $('oBar').firstElementChild.style.width=Math.min(100,goal?dist/goal*100:0).toFixed(1)+'%';
  if (record) { best = dist; try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* */ } player.celebrate(); audio.record(); }
  for(const stop of stopCounts)stop();
  stopCounts=[countUp($('oDist'),dist,v=>v.toLocaleString('ru-RU')+' '+t('м'))];
  $('oCoins').textContent = money(track.coins * COIN_VALUE);
  const earnRecord = dv.earned > bestEarn;
  if (earnRecord) { bestEarn = dv.earned; try { localStorage.setItem(EARN_KEY, String(bestEarn)); } catch { /* */ } }
  $('oEarn').textContent = (earnRecord && dv.earned > 0 ? '🏆 ' : '') + money(dv.earned);
  $('oBestEarn').textContent = money(bestEarn);
  $('oBest').textContent = best.toLocaleString('ru-RU') + ' ' + t('м');
  $('oNew').hidden = !record;
  // итоги для заданий и кошелька
  missionDone(progress.report('dist', dist, true));
  missionDone(progress.report('earn', dv.earned, true));
  missionDone(progress.report('deliv', dv.count, true));
  missionDone(progress.report('coins', track.coins));
  const gain = runTotal();
  const previous=progress.career;
  const previousMedals=progress.medals || [];
  const locked=OUTFITS.filter(o=>o.goal&&!progress.owns(o.id));
  const levelReward = progress.addWallet(gain,{record,meters:dist,deliveries:dv.count,
    express:dv.expressDone,vip:dv.vipDone,chain:dv.bestStreak}) || 0;
  const career=progress.career;
  const dailyReward = dist >= 300 ? progress.claimDaily() : 0;
  const bonus = runMissions.reduce((a, m) => a + m.reward, 0);
  // Keep the credited amount separate from level and daily reward details.
  const weeklyCredit=progress.weeklyCredit || 0;
  const totalCredit = gain + bonus + levelReward + dailyReward + weeklyCredit;
  const details = document.createElement('span');
  details.className = 'rewardDetails';
  const rewards = ['LVL ' + career.level,'+'+(career.xp-previous.xp)+' XP'];
  for(const medal of progress.medals || []){
    if(medal.done&&!previousMedals.some(x=>x.name===medal.name&&x.done))
      rewards.push(medal.icon+' '+t(medal.name));
  }
  if(career.title!==previous.title) rewards.push(t(career.title));
  for(const o of locked) if(progress.owns(o.id))rewards.push('👕 '+t(o.name));
  if (levelReward) rewards.push('↑ +' + money(levelReward));
  if(weeklyCredit)rewards.push('📅 +'+money(weeklyCredit));
  if (dailyReward) rewards.push('🎁 +' + money(dailyReward));
  if(finds) rewards.push('💵 +'+money(finds));
  if(solved) rewards.push('АБВ × '+solved);
  if(fines) rewards.push('📷 −'+money(fines));
  for (const label of rewards) {
    const tag = document.createElement('span');
    tag.textContent = label;
    details.append(tag);
  }
  stopCounts.push(countUp($('oGain'),totalCredit,v=>'+'+money(v),1100));
  $('oTotal').textContent=money(progress.wallet);
  showNextBuy();
  $('oWallet').replaceChildren(details);
  $('oMore').open=false;
  $('oMissions').textContent = runMissions.length ? t('✅ Заданий выполнено: {0} (+{1})', runMissions.length, money(bonus)) : '';
  missionQueue.length = 0;
  updateMenuWallet();
  lastResult = { dist, earned: money(dv.earned), deliv: dv.count, coins: track.coins, record };
  $('shareStatus').textContent='';
  $('oRank').textContent = '';
  const nameButton=$('oName');
  nameButton.hidden=$('oCity').hidden=debugMode || !rankingEnabled;
  if (rankingEnabled && !debugMode) {
    leaderboard.record(dist, Math.max(0, dv.earned));
    const epoch=runEpoch;
    const current=()=>state==='over' && epoch===runEpoch;
    const label=()=>{
      nameButton.textContent=leaderboard.name && !leaderboard.declined
        ? leaderboard.name+' · '+t('сменить имя') : t('Ввести имя');
    };
    const sendScore=()=>leaderboard.submit().then(rank=>{
      if(rank && current())$('oRank').textContent=t('🏆 Ты {0}-й в таблице!',rank);
    }).catch(()=>{});
    nameButton.onclick=()=>{
      if(!current() || lbui.open_)return;
      lbui.askName().then(ok=>{
        if(!current())return;
        label();
        if(ok)sendScore();
      });
    };
    label();
    // битва городов: метры забега — в счёт города
    const cityButton=$('oCity');
    const showCity=()=>{
      cityButton.innerHTML=cities.id ? th('🏙 {0} · твой вклад {1} м',teamName(cities.id),cities.mine.toLocaleString('ru-RU')) : th('🏙 Из какого ты города?');
    };
    const rankCity=()=>cities.id && cities.rank().then(n=>{
      if(n && current())cityButton.innerHTML=th('🏙 {0} — {1}-е место · твой вклад {2} м',teamName(cities.id),n,cities.mine.toLocaleString('ru-RU'));
    }).catch(()=>{});
    const pickCity=()=>lbui.askCity().then(ok=>{ if(ok && current()){showCity();rankCity();} });
    cityButton.onclick=()=>{ if(!current() || lbui.open_)return; if(cities.id)lbui.open('city'); else pickCity(); };
    cities.add(dist).catch(()=>{}).then(()=>{ if(current())rankCity(); });
    showCity();
    if(!leaderboard.wantsName() && !cities.id && !cities.asked && dist>=200 && endReason!=='quit')pickCity();
    if(leaderboard.wantsName())nameButton.onclick();
    else if(!leaderboard.declined)sendScore();
  }
  hud.over.hidden = false;
  hud.over.scrollTop=0;
  if(record && dist>=100)confetti(root);
  storyLive();
  story.report({ deliveries: dv.count, meters: dist, earned: gain });
  saveSoon(); keepStorage();
  hintShown = false; hud.hint.classList.add('hide');
  hud.best.textContent=String(best);
  hud.best.setAttribute('aria-label', t('Рекорд {0} м', best));
}

// ---------- второй шанс ----------
const revive=createRevive(root,{onYes:continueRun,onNo(){ if(state==='revive')gameOver(); }});
const revivePrice=()=>Math.min(20000,Math.round((4000+player.st.distance*3)/500)*500);
function offerRevive(){
  const dist=Math.floor(player.st.distance), price=revivePrice(), funds=progress.wallet+runTotal();
  if(revived || tut.active || dist<200 || funds<price)return false;
  state='revive';
  notices.clear();
  revive.show({price:money(price),wallet:money(funds),dist,best});
  return true;
}
function continueRun(){
  if(state!=='revive')return;
  const price=revivePrice();
  // сначала кошелёк, остаток — из денег этого забега
  const fromWallet=Math.min(progress.wallet,price);
  if(price-fromWallet>runTotal() || !progress.spend(fromWallet)){gameOver();return;}
  reviveCost+=price-fromWallet;
  revived=true;
  const st=player.st, d=st.distance;
  if(st.railX!=null || railUntil)leaveRail(false);
  player.revive();
  rebound=null;crossingRequest=null;
  inspector.hide(); nextInspector=Math.max(nextInspector,d+400);
  bully.hide(); nextBully=Math.max(nextBully,d+250);
  // место для разбега: ближние машины и предметы убраны, первые секунды курьер неуязвим
  track.clearAhead(d-14,d+55);
  guard=1;updateGuard();
  ghostT=3;reviveGhost=true;
  timeLeft=Math.max(timeLeft,endReason==='time'?30:20);
  lastTick=-1;endReason='crash';deadT=0;runT=0;speed=0;
  input.clear();
  state='run';
  updateEarn();updateMenuWallet();
  audio.revive();runFx.burst(st,'kumys');
  warn(lang==='en'?'💪 Second chance! Go!':'💪 Алға! Вперёд!');
}
function restart() {
  if (boot.failed || boot.lost) return;
  try { resetRun(); } catch (error) { boot.fail(error); }
}
// Первый забег: часы и заказ скрыты, пока до первого клиента далеко
let calmRun = false, killer = null;
function setCalm(on) { calmRun = on; root.classList.toggle('calmRun', on); }
function lessonStep() {
  if (calmRun && deliveryS(0) - player.st.distance < 260) { setCalm(false); timeLeft = CFG.timeStart; lastTick = -1; }
  if (rookie.runs < 2 && dv.k === 0 && dv.phase === 'approach' && !dv.taught) {
    dv.taught = true;
    warn(t('Заказ! Встань на тротуар {0} — получишь деньги и время', dv.left ? '←' : '→'));
  }
}
let storySkip = false;
function resetRun() {
  if (shop.open || settings.open_ || lbui.open_ || story.open_) return;
  if (state === 'over' && story.waiting && !storySkip && !debugMode) { story.talk(() => { storySkip = true; restart(); }); return; }
  storySkip = false;
  hud.over.hidden = true;
  asyks=0; renderAsyks(); dv.sarqyt=false; thrill.reset(); dashT=sprintT=sprintK=0;
  notices.clear(); clearToasts(); revive.close(); revived=false; reviveCost=0; reviveGhost=false;
  crossingRequest=null;
  railUntil=railGrace=0;railBend=railCrash=null;bendHint=false;
  rebound=null;
  player.reset();
  selectRoad(0,randomRoad(true));
  rookie.begin(); killer = null; setCalm(rookie.runs === 0 && !fixedStopDemo);
  track.reset();
  landmarks.reset();                          // новый забег — новый порядок районов
  dvPlan.length = 0;
  world.refresh(0);
  input.clear();
  state = 'run'; deadT = 0; runT = 0; speed = CFG.speedStart;
  timeLeft = CFG.timeStart; endReason = 'crash';
  audio.click(); audio.music('run');
  Object.assign(dv, { left: false, switched: false, k: 0, phase: 'idle', t: 0, slow: 1, count: 0, bag: 0, mark: 0, earned: 0, taught: false });
  newRunProgress();
  tut.stop(); track.quiet = false;
  rivalRace=null;skipRestaurant=false;
  dvHint('');
  inspector.hide(); nextInspector = earlyPatrol ? 25 : rnd(650, 900);
  bully.hide(); nextBully = bullyDemo ? 40 : rnd(380, 520); bullyWins = 0;
  events.reset(); railway.reset();
  quiz.reset(); turns.reset(); hud.turnSign.classList.remove('show');
  clearTimeout(smsTimer);
  hud.sms.classList.remove('show');
  rollWeather();
  assignOrder(-1); firstStop(); updateEarn();    // первый заказ уже в сумке
  player.st.scooter = 0; scooterK = 0; ghostT = 0; hud.power.classList.remove('show');
  guard = 1; updateGuard(); player.object.visible = true;
  player.st.energy = 0; energyFx.reset(); slowTime.reset();
  $('delivBox').classList.remove('has');
  hud.deliv.textContent = 0;
}
$('again').addEventListener('click', restart);
let lastResult = null;
$('oChallenge').addEventListener('click', async (e) => {
  e.stopPropagation(); audio.click();
  if (!(best > 0) || lbui.open_) return;
  const r = await shareChallenge(leaderboard.declined ? '' : leaderboard.name, best);
  if (state === 'over') $('shareStatus').textContent = r === 'copied' ? t('Ссылка скопирована — отправь другу') : r === 'failed' ? t('Не получилось поделиться') : '';
});
$('oShare').addEventListener('click', async (e) => {
  e.stopPropagation(); audio.click();
  if (!lastResult) return;
  const r = await shareResult(lastResult);
  if (r === 'saved' && state==='over') $('shareStatus').textContent=t('Картинка сохранена, текст со ссылкой скопирован');
});
addEventListener('keydown', (e) => {
  const go = e.code === 'Space' || e.code === 'Enter';
  if(go && e.target.closest?.('button'))return;
  if (state === 'revive') { if (e.code === 'Escape') { revive.close(); gameOver(); } return; }
  if (state === 'over' && go) restart();
  else if (state === 'menu' && (go || e.code === 'ArrowUp')) startGame();
  else if (e.code === 'Escape' || e.code === 'KeyP') setPause(!gamePaused);
  if (e.code === 'KeyM') toggleSound();
});

var baseFov;
function resize() {
  const safe = telegram?.viewport();
  const vw = safe?.width ?? innerWidth, vh = safe?.height ?? innerHeight;
  // телефон — весь экран; компьютер — вертикальная колонка 9:16 по центру
  const cw = vw / vh > 9 / 16 ? Math.round(vh * 9 / 16) : vw;
  if (W === cw && H === vh) return;
  const wasSized = W > 0 && H > 0;
  root.style.width = cw + 'px';
  root.style.height = vh + 'px';
  W = cw; H = vh;
  renderer.setSize(W, H);
  camera.aspect = W / H;
  // держим одинаковую ширину обзора дороги на любом экране
  const v = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(CFG.hfov / 2)) / camera.aspect);
  camera.fov = baseFov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(v), 50, 90);
  camera.updateProjectionMatrix();
  if (wasSized) { perf.resetClock(); last = performance.now(); }
}
addEventListener('resize', resize);
addEventListener('astana:tg-resize', resize);
resize();

let camX = 0, camY = CFG.camHeight, camGround = 0, camTarget = 0, lowT = 0, camFly = 0;
let speedView=0, bankView=0, landingDip=0;
// Стартовый экран: камера низко за плечом медленно обходит курьера, видно его целиком и город.
// После «СТАРТ» она плавно взлетает на своё место в забеге.
let menuK=1, menuTime=0, rimT=0;
const menuCam=new THREE.PerspectiveCamera(), menuPos=new THREE.Vector3();
function menuView(dt){
  menuK=state==='menu' ? 1 : Math.max(0,menuK-dt/1.25);
  if(!menuK)return;
  const still=corner.reduced.matches;
  if(state==='menu' && !still)menuTime+=dt;
  const a=still ? .42 : Math.sin(menuTime*.3+.75)*.62, r=3.35;
  menuPos.set(player.st.x+Math.sin(a)*r,1.5+.12*Math.sin(menuTime*.4),Math.cos(a)*r);
  menuCam.position.copy(menuPos);
  menuCam.lookAt(player.st.x-Math.sin(a)*2.2,1.32,-Math.cos(a)*2.2);
  const k=THREE.MathUtils.smootherstep(menuK,0,1);
  camera.position.lerp(menuPos,k);camera.quaternion.slerp(menuCam.quaternion,k);
}
function updateCamera(dt) {
  const dynamic=state==='run' && !corner.reduced.matches && dv.phase==='idle' && !turnYaw;
  const fast=dynamic ? THREE.MathUtils.smoothstep(speed,11,31) : 0;
  speedView+=(fast-speedView)*(1-Math.exp(-dt*3));
  // Один непрерывный профиль слежения от асфальта до дальнего тротуара.
  const follow=avenue.classic ? THREE.MathUtils.smoothstep(-player.st.x,CFG.laneWidth,CFG.roadHalf+CFG.median/2) : 0;
  const followX=player.st.x*(CFG.camFollowX+(1-CFG.camFollowX)*follow);
  const lateral=dynamic?THREE.MathUtils.clamp(followX-camX,-1,1):0;
  bankView+=(lateral-bankView)*(1-Math.exp(-dt*11));
  landingDip*=Math.exp(-dt*14);
  const k = 1 - Math.exp(-dt * 10);
  shake = Math.max(0, shake - dt * 2.5);
  camX += (followX-camX)*k;
  // Поворачиваем взгляд вслед за самой камерой, без переключения на границе полосы.
  const centerView=avenue.classic ? THREE.MathUtils.smoothstep(-camX,0,CFG.roadHalf+CFG.median/2) : 0;
  // как в Subway Surfers: камера поднимается вместе с поверхностью (крыша машины, автобуса),
  // а прыжок отрабатывает лишь слегка — путь впереди всегда виден сверху
  // вниз камера идёт, только когда курьер действительно спустился и стоит ниже хотя бы 0.35 с:
  // короткие провалы (щель между машинами, капот, прыжок) её не дёргают
  const gr = player.st.ground;
  if(avenue.classic && player.st.x<0 && gr<=CFG.curbHeight && camTarget<=CFG.curbHeight){camTarget=gr;lowT=0;}
  else if (gr >= camTarget - 0.1) { camTarget = Math.max(camTarget, gr); lowT = 0; if (gr > camTarget) camTarget = gr; }
  else if (!player.st.air) { lowT += dt; if (lowT > 0.35) { camTarget = gr; lowT = 0; } }
  if (gr > camTarget) camTarget = gr;
  camGround += (camTarget - camGround) * (1 - Math.exp(-dt * (camTarget > camGround ? 4 : 2.5)));
  const jumpY = Math.max(0, player.st.y - player.st.ground);
  // на крыльях камера поднимается вместе с курьером, чтобы он не уходил за верх кадра
  camFly += ((player.st.air && (player.st.wings > 0 || player.st.gliding) ? 1 : 0) - camFly) * (1 - Math.exp(-dt * (player.st.air ? 9 : 4)));
  const onRoof = Math.min(1, camGround / 3);
  camY += (CFG.camHeight + camGround + jumpY * (0.3 + 0.52 * camFly) + onRoof * 0.8 - camY) * (1 - Math.exp(-dt * (6 + 8 * camFly)));
  if(railUntil)camY=Math.min(camY,lrt.ceiling(player.st.distance));
  else if(avenue.classic && !railGrace){const q=landmarks.turnNear(player.st.distance,46);if(q)camY=Math.min(camY,6.3+6*THREE.MathUtils.smoothstep(Math.abs(q.s+20-player.st.distance),24,46));}   // под дугой LRT
  const sh = corner.reduced.matches ? 0 : shake * shake * 0.35;
  camera.position.set(camX + (Math.random() - 0.5) * sh, camY - landingDip + (Math.random() - 0.5) * sh, CFG.camBack + onRoof * 1.2 + speedView*.42);
  camera.lookAt(camX * (0.6+0.4*centerView) + (avenue.yard ? avenue.yardCenter * 0.4 : avenue.wide ? avenue.center * 0.4 : 0), CFG.camLookHeight + camGround + jumpY * (0.25 + 0.47 * camFly), -CFG.camLookAhead - onRoof * 3);
  camera.rotateX(THREE.MathUtils.degToRad(CFG.camTilt));
  if(bankView)camera.rotateZ(-bankView*.013);
  if (turnYaw) camera.rotateOnWorldAxis(UP, turnYaw);       // поворот в боковую улицу
  player.object.rotation.y = turnYaw * 0.7;
  const turning=dv.phase==='corner';
  const u=turning ? Math.min(1,dv.t/CORNER_TIME) : 0;
  const side=dv.left ? -1 : 1;
  // На передаче приблизить руки и упаковку, затем отпустить камеру к повороту.
  if((dv.locker||directOrder(dv.k)) && (dv.phase==='hand'||turning) && !corner.reduced.matches){
    const focus=turning ? 1-THREE.MathUtils.smootherstep(u,0,.42)
      : THREE.MathUtils.smootherstep(dv.t,0,.45);
    camera.position.x+=(player.st.x+side*.58-camera.position.x)*focus;
    camera.position.y-=focus*1.24;
    camera.position.z-=focus*1.73;
    camera.quaternion.slerp(orderView,focus);
  }
  if(turning){
    // Направление в новой системе координат отличается на четверть оборота.
    const sweep=THREE.MathUtils.smootherstep(u,0,1)-(dv.switched ? 1 : 0);
    const angle=-side*sweep*(corner.reduced.matches ? .22 : Math.PI/2);
    const lean=Math.sin(Math.PI*u);
    cornerPivot.set(player.st.x,player.st.y,0);
    camera.position.sub(cornerPivot).applyAxisAngle(UP,angle).add(cornerPivot);
    camera.rotateOnWorldAxis(UP,angle);
    if(!corner.reduced.matches){
      camera.translateZ(-.48*lean);
      camera.rotateZ(-side*.028*lean);
    }
    player.object.rotation.y=angle-side*.17*lean;
  }
  if(turning && corner.reduced.matches){
    hud.turnFade.style.opacity=THREE.MathUtils.smoothstep(.5-Math.abs(u-.5),.28,.45).toFixed(3);
  }
  menuView(dt);
  if((rimT-=dt)<0){rimT=1;rimLight(player.object);}
  corner.pass(corner.reduced.matches ? 0 : u,side,weather.night);
  // тень следует за персонажем
  lighting.follow(player.st.x);
  lighting.scroll(player.st.distance);
  const ts=player.st;
  tazy.update(dt,{d:ts.distance,x:ts.x,y:ts.y,ground:ts.ground,speed,quality:perf.level,running:state==='run'&&speed>2,obstacles:track.obstacles,
    hide:!!railUntil||railGrace>0||dv.phase==='corner'||(state==='menu'&&!menuK)||(state==='over')});
}

let last = performance.now(), paused = document.hidden || telegram?.foreground === false, hintShown = true;
function syncVisibility() {
  paused = document.hidden || telegram?.foreground === false;
  last = performance.now(); perf.resetClock();
  if (paused) { audio.suspend(true); setPause(true); telegram?.setPlaying(false); }
  else audio.suspend(gamePaused || boot.lost); // после возврата продолжаем только вручную
}
document.addEventListener('visibilitychange', syncVisibility);
telegram?.onActivity(syncVisibility);

// один шаг игры (без отрисовки)
function selectRoad(d, mode) {
  if (mode === avenue.mode) return;
  avenue.mode = mode;
  rail.visible = avenue.classic;
  const st = player.st;
  crossingRequest=null;
  st.lane = Math.max(avenue.leftWalk, st.lane);
  st.prevLane = st.lane;
  st.fromX = st.x = laneX(st.lane);
  st.laneT = 1;
  camX = st.x * CFG.camFollowX;
  inspector.hide(); bully.hide();
  events.clearConvoys();
  track.changeRoad(d);
  world.changeRoad(d);
}

// Прыжок начинается на автобусе. Пересекаем бортик только после набора высоты.
function stationExit(s){
  // Бежим сквозь станцию; если за ней поворот к клиенту — спуск перед платформой.
  for(const short of [false,true]){
    const end=lrt.runway(s,short);
    if(end>s && !deliveryNear(s,end-s+85,0))return end;
  }
  return 0;
}
let railBend=null, railCrash=null, bendHint=false;   // поворот в конце линии: не спрыгнул — врезался в щиты
let railUntil=0, railGrace=0, roofJump=false, leftAfterRise=false, aboard=false, trainHint=false, stopHint=false, hallHint=false;
// Под навесом и на подлёте к нему сбоку платформа со стеклом — спрыгнуть нельзя.
function besidePlatform(){
  const a=lrt.stationNear(player.st.distance);
  return a!==null && a>-27 && a<26+speed*(player.st.wings>0 ? 1.7 : .75);   // на крыльях спуск дольше
}
function switchTrack(x){
  const st=player.st;
  if(st.railX===x)return;
  st.railX=x;
  st.fromX=st.x;
  st.laneT=0;
}
function trainGap(){
  if(!lrt.live() || lrt.tr.hi<player.st.distance-1)return Infinity;
  return lrt.tr.lo-player.st.distance;
}
function leaveRail(left=false){
  const st=player.st;
  railUntil=0;
  leftAfterRise=roofJump=false;
  st.lane=st.prevLane=left?-4:-1;
  const grace=railBend ? 2.7 : 1.65;                   // с поворота прыгают в спешке: успеть приземлиться и осмотреться
  railBend=null;
  st.railX=null;
  st.fromX=st.x;
  st.laneT=0;
  railGrace=grace;
}
function roofHint(){
  return player.st.railX===lrt.farX ? t('⚡ LRT · ↑ На крышу поезда') : t('⚡ LRT · ↑ затем ← на поезд');
}
function railInput(a){
  const st=player.st;
  if(railUntil){
    if(st.railX==null)return true;
    // перед поворотом любой свайп вбок — сразу на дорогу, даже с крыши поезда
    if(bendHint && (a==='right'||a==='left')){leaveRail(a==='left');return true;}
    if(a==='jump'){
      if(!railBend && railUntil-st.distance<speed*1.1+3)return true;
      if(!st.air){
        // Прыжок сам по себе не меняет выбранный путь.
        leftAfterRise=false;
        roofJump=st.energy>0 && !aboard;
        return false;
      }
    }else if(a==='right'){
      leftAfterRise=roofJump=false;
      if(st.railX===lrt.farX)switchTrack(lrt.runnerX);
      else if(st.laneT===1 && !besidePlatform())leaveRail();
    }else if(a==='left'){
      if(st.railX===lrt.farX && st.laneT===1){
        if(!besidePlatform())leaveRail(true);
        return true;
      }
      const clear=trainGap()>Math.max(5,(speed-lrt.tr.speed)*.38);
      if(railUntil-st.distance<=speed*.55)return true;
      if(clear || st.y>=lrt.roofY){
        leftAfterRise=false;
        switchTrack(lrt.farX);
      }else if(roofJump && st.air && st.vy>0 && st.railX===lrt.runnerX){
        // Запоминаем только явный свайп влево до набора высоты над вагоном.
        leftAfterRise=true;
      }else if(!st.air)tip('lrt-train',t('⚡ LRT · ↑ затем ← на поезд'));
    }else if(a==='slide' && st.air){
      leftAfterRise=roofJump=false;
      return false;
    }
    return true;
  }
  if(a==='jump' && avenue.classic && st.lane===-1 && !st.air && st.energy>0 && st.y>=3.15 &&
    track.obstacles.some(o=>o.type==='bus' && Math.abs(st.x-o.x)<1.25 && st.distance>=o.s && st.distance<=o.s+o.p.len)){
    const end=stationExit(st.distance);
    if(end>st.distance+55){
      railUntil=end;
      const bend=lrt.turnAt(end);
      railBend=bend && end>bend.s ? bend : null;
      leftAfterRise=roofJump=aboard=trainHint=stopHint=hallHint=bendHint=false;
    }
  }
  return false;
}
function railFloor(dt){
  railGrace=Math.max(0,railGrace-dt);
  if(!railUntil)return 0;
  const st=player.st;
  if(railBend && st.railX!=null){
    const left=railBend.s-st.distance;
    if(!bendHint && left<Math.max(52,speed*2.7) && !besidePlatform()){bendHint=stopHint=true;audio.siren?.(1.2);}
    if(left<-(st.railX===lrt.farX ? lrt.hitFar : lrt.hitNear)){
      railCrash={type:'lrtTurn',s:st.distance+.4,x:st.x,p:{w:3,len:.4,y0:0,y1:st.y+1.6}};
      return st.ground;
    }
  }
  if(st.distance>=railUntil || !avenue.classic){leaveRail(avenue.classic && st.railX===lrt.farX);return 0;}
  if(!railBend && !stopHint && st.railX!=null && railUntil-st.distance<Math.max(26,speed*1.7)){
    stopHint=true;
    tip('lrt-exit',t('LRT · Спуск на дорогу'));
  }
  const hall=lrt.stationNear(st.distance);
  if(!hallHint && st.railX!=null && hall!==null && hall>0 && hall<24+speed*1.5 && railUntil>st.distance+hall){
    hallHint=true;
    tip('lrt-hall',t('LRT · Станция! Беги насквозь'));
  }
  // под навесом прыжок и крылья не поднимают курьера сквозь крышу
  if(hall!==null && Math.abs(hall)<28 && st.y>lrt.headroom){st.y=lrt.headroom;st.vy=Math.min(0,st.vy);}
  // До станции сохраняем свой путь. Спуск с соответствующей стороны эстакады.
  if(st.railX==null){
    if(!st.air){railUntil=0;return 0;}
    if(st.y<lrt.runnerY)return 0;
    switchTrack(lrt.runnerX);
    tip('lrt-tracks',t('LRT · ← → Смена пути · Ещё раз — спуск'));
  }
  const gap=trainGap(), closing=Math.max(2,speed-(lrt.tr.speed||0));
  const overTrain=gap<=0 && st.distance<=lrt.tr.hi;
  if(!stopHint && !trainHint && gap>0 && gap<closing*.73 && !st.air && st.energy>0){
    trainHint=true;
    tip('lrt-roof',roofHint());
  }
  // Сначала набираем высоту и лишь затем пересекаем боковую стенку.
  if(!st.air)leftAfterRise=roofJump=false;
  if(leftAfterRise && st.y>=lrt.roofY && railUntil-st.distance>speed*.55){
    switchTrack(lrt.farX);
    leftAfterRise=false;
  }
  if(st.vy<=0)leftAfterRise=false;
  const onRoof=overTrain && Math.abs(st.x-lrt.farX)<1.38 && st.y>=lrt.roofY-.01;
  if(!stopHint && onRoof && !aboard && st.vy<=0)tip('lrt-onroof',t('LRT · На крыше! → На пути'));
  aboard=onRoof && st.vy<=0;
  if(st.railX===lrt.farX && gap<closing*.24+.8 && st.y<lrt.roofY-.01 &&
     !(roofJump && st.vy>0 && gap>closing*.22)){
    switchTrack(lrt.runnerX);
  }
  return onRoof ? lrt.roofY : lrt.runnerY;
}

// Крупное предупреждение посередине экрана, пока курьер не спрыгнул: карточки и сообщения его не закрывают.
const bendSign=document.createElement('div');bendSign.id='bendSign';bendSign.hidden=true;bendSign.setAttribute('role','alert');
{const [a,b]=lang==='en' ? ['Jump off →','The track turns'] : ['Секір! →','Поворот! Спрыгивай вправо'];bendSign.innerHTML='<b></b><span></span>';bendSign.firstChild.textContent=a;bendSign.lastChild.textContent=b;}
document.getElementById('game').appendChild(bendSign);
function showBend(){const on=state==='run' && bendHint && !!railBend && player.st.railX!=null;if(bendSign.hidden===on)bendSign.hidden=!on;}

// Один свайп через разделитель. В опасной точке выполняем его после опоры.
let crossingRequest=null;
function medianInput(a){
  const st=player.st;
  if(!avenue.classic || railUntil || (a!=='left' && a!=='right'))return false;
  const side=a==='left'?-1:1;
  if(st.laneT<1 && st.prevLane+st.lane===-5 && Math.abs(st.lane-st.prevLane)===1)return true;
  if((st.lane===-2 && side<0) || (st.lane===-3 && side>0)){
    crossingRequest={a,lane:st.lane};
    return true;
  }
  crossingRequest=null;
  return false;
}
function crossMedian(){
  if(!crossingRequest)return;
  const st=player.st;
  if(!avenue.classic || railUntil || st.lane!==crossingRequest.lane){crossingRequest=null;return;}
  if(st.laneT<1)return;
  const travel=(speed+1)*(CFG.laneTime+.035);
  if(!lrt.crossingClear(st.distance,st.distance+travel) ||
     !world.medianClear(speed*CFG.laneTime*.5))return;
  player.act(crossingRequest.a);
  crossingRequest=null;
  audio.lane();
}

function medianHeight(x){
  const edge=Math.min(-x-CFG.roadHalf,x+CFG.roadHalf+CFG.median);
  return CFG.curbHeight*THREE.MathUtils.smoothstep(edge,-.95,.95);
}

function collisionFeedback(response,fatal=false){
  const {kind,force,buzz}=response;
  shake=response.shake*(fatal?1:.77);
  audio.impact(kind,force,fatal);
  if(!corner.reduced.matches && navigator.vibrate){
    try { navigator.vibrate(Math.round(buzz*(fatal?1:.72))); } catch { /* необязательная вибрация */ }
  }
}

function checkCarPass(o, st, pace, slow) {
  if (o.type !== 'car' || o.passPlayed || !(pace > 0)) return;
  const velocity = o.k ? o.k * pace : o.v * slow;
  if (!velocity || Math.abs(pace + velocity) < .5) return;
  const eta = (o.s + o.p.len / 2 - st.distance) / (pace + velocity);
  const dx = o.x - st.x;
  if (eta >= 0 && eta <= .5 && Math.abs(dx) <= 3.6) {
    o.passPlayed = true;
    audio.carPass(dx, eta);
  }
}

function step(real) {
  // бауырсақ: медленнее идут только часы (забег и срочный заказ); герой и машины — в обычном темпе,
  // иначе встречи с машинами сместятся и свободный проход может закрыться
  const dt = real * thrill.slow(real), clockDt = real * slowTime.tick(real, state === 'run');
  if (slowTime.ended) audio.slowOff();
  const locked=state!=='run' || dv.phase==='hand' || (dv.phase==='corner' && dv.t<CORNER_TIME*.82);
  if(locked){input.clear(true);crossingRequest=null;}
  for(let a; !locked && (a=input.next(player.st));){
    const was = { air: player.st.air && player.st.edgeTime<=0, slide: player.st.slideT > 0, lane: player.st.lane };
    if(railInput(a) || medianInput(a))continue;
    player.act(a);
    if (!was.air && player.st.air) {
      if (!player.st.superJump) audio.jump();
      runFx.burst(player.st,'jump',weather.winter);
    }
    else if (!was.slide && player.st.slideT > 0) audio.slide();
    else if (was.lane !== player.st.lane) audio.lane();
    if (hintShown) { hintShown = false; hud.hint.classList.add('hide'); }
  }

  if(state==='run' && avenue.classic && !railUntil){
    const ramp=track._powers.find(p=>p.y && !p.rail && !p.hinted && p.s-player.st.distance<65 && p.s>player.st.distance+20);
    if(ramp){ramp.hinted=true;tip('lrt-ramp',t('LRT · ← На трамплин слева'));}
  }
  crossMedian();
  showBend();
  input.tick(real);
  // вопрос о городе или СМС на экране — награды ждут своей очереди
  notices.tick(real,hud.sms.classList.contains('show')||$('quiz')?.classList.contains('show'));
  tickExpress(clockDt);
  updateDelivery(dt); // на стартовом экране точка просто стоит на своём месте впереди
  if (state === 'menu') {
    speed = 0;
  } else if (state === 'run') {
    runT += dt;
    // плавный старт: разгон за первые ~0.8 с
    // самокат: плавный разгон до ×SCOOTER_BOOST и обратно
    scooterK += ((player.st.scooter > 0 ? 1 : 0) - scooterK) * Math.min(1, dt * 3);
    if (!canSprint()) sprintT = 0;
    // держит палец — бежит с ускорением, пока не отпустит
    if (input.holding && canSprint()) {
      if (sprintT <= 0) startSprint(.3); else sprintT = Math.max(sprintT, .3);
    }
    sprintT = Math.max(0, sprintT - dt);
    sprintK += ((sprintT > 0 ? 1 : 0) - sprintK) * Math.min(1, dt * (sprintT > 0 ? 14 : 5));
    player.st.sprint = sprintK;                    // поза «руки назад»
    if (tut.sprint(dt, player.st.distance, input.holding && sprintK > .5, canSprint())) audio.coin(10);
    // последние метры до прилавка рывок плавно гаснет, чтобы не проскочить; по дороге мимо — не гаснет
    const toCounter = dv.phase === 'approach' && player.st.lane === (dv.left ? avenue.leftWalk : WALK)
      ? THREE.MathUtils.clamp((deliveryS(dv.k) - player.st.distance - 4) / 18, 0, 1) : 1;
    speed = speedAt(player.st.distance) * dv.slow * Math.min(1, 0.15 + runT / 0.8) * (1 + (SCOOTER_BOOST - 1) * scooterK) * (1 + Math.max(.2 * Math.min(1, dashT / .4) * (1 - scooterK), sprintBoost(speedAt(player.st.distance)) * sprintK * toCounter * (1 - .5 * scooterK)));   // на велосипеде и самокате рывок вдвое мягче: они и так быстрее
    dashT = Math.max(0, dashT - dt);
    if (player.st.scooter > 0) {
      player.st.scooter = Math.max(0, player.st.scooter - dt);
      if (player.st.scooter === 0) audio.scooterOff();
    }
    player.st.wings = Math.max(0, player.st.wings - dt);
    player.st.wingsHold = dv.phase === 'hand' || dv.phase === 'corner';
    if (player.st.flap) { player.st.flap = false; audio.jump(); runFx.burst(player.st,'kumys'); }
    if (player.st.energy > 0) {
      player.st.energy = Math.max(0, player.st.energy - dt);
      if (player.st.energy === 0) { audio.scooterOff(); }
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
      if (cashT === 0 && cashSum > 0) { showSmall(t('💳 Кэшбэк вернул {0}', money(cashSum))); cashSum = 0; }
    }
    if (player.st.superJump) { player.st.superJump = false; energyFx.jump(player.st.ground); audio.energyJump(); }
    if (ghostT > 0) {
      ghostT -= dt;
      if (ghostT <= 0 && reviveGhost) {              // не «проявляемся» внутри машины
        const b = player.hitbox();
        if (track.hit(b.x, b.y, b.h, player.st.distance)) ghostT = .2; else reviveGhost = false;
      }
      player.object.visible = ghostT <= 0 || Math.floor(ghostT * 12) % 2 === 0;   // мигает, пока неуязвим
    }
    if (guard < 1) { guard = Math.min(1, guard + dt / guardRecoveryTime(GUARD_TIME,player.st.distance)); updateGuard(); }
    if (tut.active) { if (tut.update(dt, player.st)) audio.coin(10); }
    else if(!calmRun && dv.phase!=='hand' && dv.phase!=='corner') timeLeft -= clockDt;
    lessonStep();
    if (timeLeft <= 0) { timeLeft = 0; state = 'dead'; endReason = 'time'; deadT = 0; player.st.tired = true; audio.timeUp(); }
    // мало времени — тикает каждую секунду
    const sec = Math.ceil(timeLeft);
    if (timeLeft < 10 && sec !== lastTick) { lastTick = sec; audio.tickLow(); }
  } else {
    speed = endReason==='crash' ? player.coastSpeed(dt) : Math.max(0,speed-dt*14);
    deadT += dt;
    if (state === 'dead' && deadT > 1.4 && !offerRevive()) gameOver();
    if (state === 'revive') revive.tick(real);
  }

  const xStreet=player.st.x;
  const rightEdge=CFG.roadHalf+bayOffset(1,player.st.distance);
  const leftEdge=avenue.classic?-CFG.roadHalf-CFG.median-CFG.farRoad:avenue.wide?avenue.left:avenue.yardLeft;
  const medianY=avenue.classic ? medianHeight(xStreet) : 0;
  const curb=CFG.curbHeight*THREE.MathUtils.smoothstep(Math.max(xStreet-rightEdge,leftEdge-bayOffset(-1,player.st.distance)-xStreet),-.48,.48);
  player.setGround(Math.max(railFloor(dt),curb,medianY, track.groundAt(player.st.x, player.st.y, player.st.distance)));
  const wasAir = player.st.air;
  const fromD=player.st.distance, fromX=player.st.x, fromY=player.st.y;
  player.st.underDeck=avenue.classic && !railUntil && !railGrace &&
    (xStreet<-3 && xStreet>-10 && (landmarks.lrtAt(fromD)||landmarks.lrtAt(fromD-25)) || !!landmarks.turnNear(fromD,32));
  player.st.storm=weather.blizzard;
  player.update(dt, speed, state==='run' && dv.phase==='idle' ? track.obstacles : null, events.debug.wind);
  // пробежал свой рекорд — қара жорға
  if(state==='run' && best>=150 && fromD<best && player.st.distance>=best){dance('zhorga',4);audio.dombra();runFx.celebrate?.(player.st);runFx.fireworks(player.st,6);}
  if(state==='run' && landmarks.gateBetween(fromD+.001,player.st.distance)!==null){
    timeLeft+=GATE_TIME;
    showBonus(t('🏛 Арка! +{0} с',GATE_TIME));
    audio.delivery();runFx.celebrate?.(player.st);
  }
  if(state==='run'){
    if(player.st.distance>=ONCOMING&&!announcedOncoming){
      announcedOncoming=true;warn(t('⚠️ 7 км · Встречный поток!'));
    }
    const stage=hardStage(player.st.distance);
    if(stage>announcedHardStage){
      announcedHardStage=stage;
    }
  }
  sounds(dt, wasAir);
  const block500=Math.floor(player.st.distance/500);
  const cheering=state==='run' && block500>0 && player.st.distance%500<55;
  if(cheering && block500>Math.floor(fromD/500)) runFx.celebrate?.(player.st);
  world.update(dt,speed,player.st.distance,perf.level,player.st.x,cheering,perf.traffic,player.st.y,state==='run');
  placeLabel = landmarks.update(player.st.distance);
  if (avenue.classic) placeLabel = lrt.update(dt, player.st.distance, !!railUntil && dv.left, !!railUntil) || placeLabel;
  if (state === 'run') storyLive(dt);
  cityVoices(player.st.distance);
  quiz.update(dt, { d: player.st.distance, running: state === 'run', lane: player.st.lane, away: !!railUntil });
  updateInspector(dt);
  updateBully(dt);
  const wasBlowing = weather.blizzard > 0;
  weather.update(dt, speed, player.st.x,perf.level);
  const blowing = weather.blizzard > 0;
  if (blowing && !wasBlowing && state === 'run') audio.blizzard();
  courierLight.intensity=courierBase+world.syncStreetLights(player.st.x,perf.level)*3.2;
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
    const calm = !blowing && !railway.near(d, 230, 25) && !landmarks.quizBetween(d - 30, d + 200) && dv.phase === 'idle' && !landmarks.nearRiver(d + 100) && !deliveryNear(d + 60, 80, 30);
    shake = Math.max(shake, events.update(dt, { d, speed, state, calm, allowConvoy: !blowing && !railway.cur && !landmarks.quizBetween(d - 30, d + 390) && avenue.classic && (!track.works || d > track.works.to) && !deliveryNear(d, 390, 30), canPush: !blowing && (!avenue.classic || player.st.lane>=-1) && !railUntil && !railGrace && dv.phase === 'idle' && !tut.active && ghostT<=0 && player.st.laneT===1 && player.st.slideT<=0 && player.st.stumbleT<=0 }));
    // час пик: предупреждение перед пробкой
    const jam = track.jam;
    if (jam && state === 'run' && jam.from - d < 130 && jam.from - d > 0 && jamWarned !== jam.from) {
      jamWarned = jam.from;
      const route=['↖','↑','↗'][jam.roofLane+1] || '↑';
      tip('jam',t('Кептеліс! Час пик — беги по крышам 🚗🚗🚗')+' '+route);
    }
  }
  shake = Math.max(shake, railway.update(dt, { d: player.st.distance, speed, state, busy: events.busy() || !!railUntil || dv.phase !== 'idle' }));
  track.update(dt, player.st.distance, speed, state === 'run', dv.slow, player.st.x,perf.traffic,weather.blizzard);

  if(state==='run'){
    const rover=track.obstacles.find(o=>o.rover && !o.warned && o.s-player.st.distance<o.rover.finish+o.rover.span+4 && o.s>player.st.distance+8);
    if(rover){rover.warned=true;tip('rover',t('🤖 Робот! Прыгай или обойди'));}
  }
  if (state === 'run' && dv.phase==='idle') {
    const taxi=!announcedTaxi&&track.obstacles.find(o=>o.taxiWeave&&o.s-player.st.distance<115&&o.s-player.st.distance>45);
    if(taxi){announcedTaxi=true;tip('taxi',t('🚕 Осторожно, такси перестраивается!'));}
    const falling=track._powers.find(p=>p.type==='suitcase'&&!p.warned&&p.s-player.st.distance<110);
    if(falling){falling.warned=true;falling.atlant ? tip('atlant',t('💼 С ЖК «Атлант» падает чемодан с деньгами!'),4) : tip('case',t('💼 Чемодан с деньгами падает с крыши!'));}
  }
  updateAsyk();
  updateThrill(dt);
  if (state === 'run') {
    const hb = player.hitbox();
    if(player.st.laneT===1 || player.st.lane!==player.st.prevLane)rebound=null;
    lastHit = (debugMode && window.__game?.god) || ghostT > 0 || railGrace>0 ? null : track.hit(hb.x,hb.y,hb.h,player.st.distance,fromD,fromX,fromY,rebound);
    // не спрыгнул с LRT до поворота: удар о щиты, а со щитом-защитой — падение на дорогу
    if(railCrash){
      if((debugMode && window.__game?.god) || ghostT>0 || guard>=1 || player.st.scooter>0)leaveRail();
      if(!(debugMode && window.__game?.god) && ghostT<=0)lastHit=railCrash;
      railCrash=null;
    }
    // удар в бок во время смены полосы (мы уже поравнялись с машиной) — только отскок
    const side = lastHit && player.st.laneT < 1 && lastHit.s < player.st.distance - 0.2 && lastHit.p.block;
    if (lastHit) runFx.burst(player.st,'hit',weather.winter,side ? Math.sign(lastHit.x-hb.x) : 0);
    if (side) {
      input.clear(true);
      rebound=lastHit;
      collisionFeedback(player.bounce(lastHit,speed));
      lastHit = null;
    } else if (lastHit && lastHit.p.top && (player.st.scooter > 0 || guard >= 1)) {
      // врезался в машину/автобус, но есть защита — не проходим сквозь, а забираемся на крышу
      const top = Math.max(...lastHit.p.top.map((r) => r[2]));
      player.st.y = Math.max(player.st.y, top + 0.02); player.st.vy = 0; player.st.air = true;
      lastHit = { ...lastHit, roofed: true };
    }
    if (lastHit && player.st.scooter > 0) {
      // самокат принимает удар на себя: разбит, курьер спотыкается и бежит дальше
      player.st.scooter = 0; ghostT = 1.2;
      collisionFeedback(player.stumble(lastHit,speed));
      lastHit=null;audio.scooterOff();
      hud.power.classList.remove('show');
      const penalty=mistakePenalty(0,player.st.distance,6);
      if(penalty)timeLeft=Math.max(.5,timeLeft-penalty);
      showBonus(t(player.st.cycling?'Велосипед сломан!':'Самокат разбит!')+(penalty?' · '+t('−{0} с',penalty):''), true);
    } else if (lastHit && guard >= 1) {
      // право на ошибку: встал, отряхнулся — но заплатил
      const fine = Math.min(runTotal(),dv.earned, Math.max(GUARD_MIN, round50(dv.earned * GUARD_COST)));
      dv.earned -= fine;
      const penalty=mistakePenalty(0,player.st.distance,12);
      if(penalty)timeLeft=Math.max(.5,timeLeft-penalty);
      updateEarn(true);
      guard = 0; updateGuard();
      ghostT = 1.6;
      collisionFeedback(player.stumble(lastHit,speed));
      lastHit=null;
      showBonus(t('Врезался!') + (fine ? ' −' + money(fine) : '') + (penalty?' · '+t('−{0} с',penalty):'') + t(' · ещё раз — и всё'), true);
    } else if (lastHit) {
      state = 'dead'; endReason = 'crash'; killer = { type: lastHit.type, p: lastHit.p, obj: lastHit.obj };
      deadT=0;
      input.clear(true);
      collisionFeedback(player.die(lastHit,speed),true);
    } else {
      const pickup = track.collectPower(hb.x, hb.y, hb.h, player.st.distance);
      const pw = pickup?.type;
      if(pw==='note'){
        finds+=pickup.value;
        updateEarn(true);audio.coin(6);
      }
      if(pw==='suitcase'){
        finds+=pickup.value;
        updateEarn(true);audio.coin(12);audio.delivery();
        showBonus(t('💼 Чемодан! +{0}',money(pickup.value)));
      }
      if(pw==='letter'){
        renderWord();audio.coin(4+track.letterIndex);
        if(pickup.completed){
          finds+=1500;solved++;timeLeft+=5;
          updateEarn(true);audio.delivery();
          showBonus(pickup.completed+' +'+money(1500)+' · +5 '+t('с'));
        }
      }
      if (pw) runFx.burst(player.st,pw === 'kozhe' ? 'kumys' : pw);
      if (pw === 'baursak') collectBaursak();
      if (pw === 'asyk') {
        asyks++; audio.asyk(asyks); renderAsyks();
        if (asyks >= ASYK_NEED) { track.requestRing(); tip('ring', t('Асық ату! Встань напротив круга'), 3); }
        else tip('asyk', t('Асық! Собери три — и бросай'), 2);
      }
      if (pw === 'scooter' || pw === 'bike') {
        events.onScooter(player.st.distance);
        player.selectRide(pw==='bike',pickup.obj.userData.spin.userData.blue);
        player.st.scooter = SCOOTER_TIME;
        audio.scooterOn();
        tip('ride',t(player.st.cycling?'Велосипед! Быстрее на {0} с':'Самокат! Быстрее на {0} с', SCOOTER_TIME));
        powerHud();
        missionDone(progress.report('scooter', 1));
      }
      if (pw === 'energy' || pw === 'kumys' || pw === 'kozhe') {
        const seconds = activateJumpBoost(ENERGY_TIME, pw === 'kozhe' ? 'kumys' : pw, pw === 'kozhe' ? pickup.obj.userData.drinkMap : undefined);
        audio.energyDrink();
        tip('wings',pw === 'kozhe' ? t('Көже! Двойной прыжок {0} с · ↑↑ выше, ↓ вниз', seconds) : pw === 'kumys' ? t('Қымыз! Двойной прыжок {0} с · ↑↑ выше, ↓ вниз', seconds) : pickup.rail ? (trainHint?roofHint():t('NOMAD ENERGY! Двойной прыжок {0} с · ↑↑ выше, ↓ вниз', seconds)) : pickup.y ? t('⚡ LRT · ↑ Прыгай с автобуса!') : t('NOMAD ENERGY! Двойной прыжок {0} с · ↑↑ выше, ↓ вниз', seconds));
        missionDone(progress.report('energy', 1));
      }
      if (pw === 'outfit') {
        const o=weatherOutfit(weather,period,player.outfit);
        player.setOutfit(o,!corner.reduced.matches);
        audio.coin(12);
      }
      if (pw === 'gift' && NAURYZ) {
        const k = progress.addKozhe();
        audio.coin(12); audio.delivery();
        dv.earned += k.sum; updateEarn(true);
        showBonus(k.first ? t('🌷 Көже готов! +{0} и костюм «Наурыз»', money(k.sum)) : k.full ? t('🌷 Көже готов! +{0}', money(k.sum)) : t('🥣 {0} {1}/7 · +{2}', k.name, k.n, money(k.sum)));
      }
      if (pw === 'gift' && !NAURYZ) {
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
          const seconds = activateJumpBoost(ENERGY_TIME);
          warn(t('🎁 Сыйлық! NOMAD ENERGY {0} с', seconds));
        }
        missionDone(progress.report('gift', 1));
      }
      if (pw === 'cashback') {
        cashT = CASH_TIME; cashSum = 0; track.magnet(CASH_TIME);
        audio.coin(6);
        tip('cash',t('💳 Кэшбэк! Монеты со всех полос ×10 и 20% с заказа · {0} с', CASH_TIME));
        powerHud();
        missionDone(progress.report('cashback', 1));
      }
      const n = track.collect(hb.x, hb.y, hb.h, player.st.distance, player.st.air);
      if (n) {
        timeLeft += n * coinTimeAt(player.st.distance);
        if (cashT > 0) { const c = n * CASH_COIN; dv.earned += c; cashSum += c; updateEarn(true); }
        coinStreak = performance.now() - lastCoin < 700 ? coinStreak + 1 : 0;
        lastCoin = performance.now();
        audio.coin(coinStreak);
        flyPoint.set(player.st.x,player.st.y+1.15,-.4).project(camera);
        coinFly((flyPoint.x*.5+.5)*W,(.5-flyPoint.y*.5)*H);
      }
    }
  }
  // City moments only read existing game state; they never spawn geometry or change movement.
  const st=player.st,d=st.distance,works=track.works,jam=track.jam;
  cityHumor.update(dt,{running:state==='run',d,
    canStart:rookie.level(d)===2 && !tut.active && !quiz.active && !notices.current && dv.phase==='idle' && !railUntil && !railGrace && !hud.sms.classList.contains('show') && !hud.turnSign.classList.contains('show'),
    winter:weather.winter,rain:weather.rain,wind:events.debug.wind.phase==='gust',
    works:!!(works&&d>=works.from-65&&d<=works.to+5),jam:!!(jam&&d>=jam.from-65&&d<=jam.to+5),
    snowHits:world.snowHitCount,jumping:st.air&&st.vy>0&&!st.dropping,
    sidewalk:!st.air&&!railUntil&&st.laneT>=.98&&(st.lane===2||st.lane===avenue.leftWalk),
    deliveries:dv.count,deliveryGap:(dvPlan[dv.k]??Infinity)-d});
  vehicleFx(dt,track.obstacles,world.traffic,weather.night,perf.level);
  lighting.contacts(player.st, track.obstacles, curb, perf.level);
  updateCamera(real);
  const moving = state === 'run' && dv.phase === 'idle';
  // болтают, только когда на экране нет ничего важного
  streetTalk.update(dt,moving && !events.talking && !tut.active && !quiz.active && !notices.current && !hud.dvHint.classList.contains('show') && !railUntil && !railGrace && !hud.sms.classList.contains('show') && !hud.turnSign.classList.contains('show'),world.walkers,track.obstacles,camera,W,H,speed);
  runFx.update(dt,moving ? speed : 0,moving ? Math.max(scooterK,sprintK) : 0,perf.level);
  updateTreeBillboards(camera);
  // при ускорении обзор чуть шире — видно скорость
  const fov = baseFov - CFG.menuNarrow * menuK + (corner.reduced.matches || state !== 'run' ? 0 : 9 * sprintK);
  if (Math.abs(camera.fov - fov) > .02) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 10); camera.updateProjectionMatrix(); }
  energyFx.update(dt, player.object, state === 'run' ? player.st.energy : 0, state === 'run' ? player.st : null);
  updateCarSprites(camera);
}
let rebound=null;
let lastHit = null, placeLabel = null, shownLabel = null;
let lastTick = -1, coinStreak = 0, lastCoin = 0;

// шаги в такт бегу/шагу, приземления, сигналы встречных машин, темп музыки
function sounds(dt, wasAir) {
  const st = player.st;
  if (state !== 'run') { audio.ride(false); return; }
  if (wasAir && !st.air) {
    if(!corner.reduced.matches) landingDip=.063;
    audio.land();
    if (st.slideT > 0) audio.slide();
    runFx.burst(st,'land',weather.winter);
  }
  // на самокате — гул мотора вместо шагов
  const onScooter = st.scooter > 0;
  audio.ride(onScooter, Math.min(1, Math.max(0, (speed - 10) / 18)));
  if (!onScooter && !st.air && st.slideT <= 0 && speed > 0.5) {
    if (st.footstep && !wasAir && st.giveT<=0 && st.stumbleT<=0) audio.step(speed < 6.5 ? 0.7 : 1);
  }
  for (const o of track.obstacles) {
    checkCarPass(o, st, speed, dv.slow);
    if (!(o.v > 0) || o.honked || (o.type!=='car' && o.type!=='bus' && o.type!=='truck')) continue;
    const ahead = o.s - st.distance;
    if (ahead > 24) continue;
    // Одно решение на машину, независимо от частоты кадров.
    o.honked = true;
    if (ahead > 6 && Math.abs(st.x-o.x)<2.6 &&
        st.y < o.p.y1 && dv.phase==='idle' && !tut.active && Math.random()<.85) {
      audio.horn(o.type !== 'car');
    }
  }
}

// Экраны 120–144 Гц: рисуем каждый второй кадр. Ровные 60 вместо скачущих 70–120,
// вдвое меньше работы — телефон не греется и не сбрасывает частоту через пару минут.
let prevRaf = 0, quick = 0, fastScreen = false;
function tooSoon(now) {
  const gap = now - prevRaf; prevRaf = now;
  if (!fastScreen && gap > 5 && gap < 9.3 && ++quick >= 30) fastScreen = true;
  return fastScreen && now - last < 12;
}
function frame(now) {
  if (boot.failed) return;
  try {
    if (!paused && !boot.lost && !tooSoon(now)) renderFrame(now);
  } catch (error) {
    boot.fail(error);
    return;
  }
  requestAnimationFrame(frame);
}
// Перед каждым кадром собираем пачки одинаковых предметов и упрощаем дальних людей.
let warmer = null, idleFrames = 0, quizReady = false;
// Подготовка под экраном загрузки: раньше она шла уже за открытым меню и давала 4 кадра в секунду.
// Порцию даём, только когда видеокарта закончила прошлую (метка fence), иначе работа копится и всё замирает.
const PREP_MAX = 12000;                          // дольше не держим: остаток доделается в меню
let prep = null;
function gpuBusy() {
  if (!prep.fence) return false;
  const gl = renderer.getContext(), s = gl.clientWaitSync(prep.fence, 0, 0);
  if (s === gl.TIMEOUT_EXPIRED) return true;
  gl.deleteSync(prep.fence); prep.fence = null;
  return false;
}
function gpuMark() {
  const gl = renderer.getContext();
  prep.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
}
function prepareStep() {                         // true — можно показывать меню
  const now = performance.now(), late = now - prep.from > PREP_MAX;
  if (gpuBusy() && !late) return false;
  if (prep.last) return true;
  let more = true;
  const end = now + 24;
  while (more && !late && performance.now() < end) {
    if (prep.stage === 0) { if (!track.warmTraffic()) prep.stage = 1; }
    else if (prep.stage === 1) { if (!landmarks.buildAhead() && !events.prewarm() && !railway.prewarm() && !world.paving.prewarm(renderer)) { quizReady = true; quiz.prewarm(); prep.stage = 2; } }
    else if (prep.stage === 2) { warmer ||= createWarmer(renderer, scene, camera, landmarks, track.stock); prep.done++; if (!warmer.load()) prep.stage = 3; }
    // первое обращение к программе ждёт её сборки — ждём здесь, а не посреди забега
    else { const next = renderer.info.programs[prep.ask++]; if (next) next.getUniforms(); else more = false; }
  }
  const part = prep.stage < 2 ? .1 * prep.stage : .2 + .8 * prep.done / Math.max(1, prep.done + (warmer?.left || 0));
  window.__loadProgress?.(.6 + .4 * Math.min(1, part));
  if (!more || late) { drawScene(); prep.last = true; }   // последний кадр — уже со всем готовым
  gpuMark();
  return false;
}
function drawScene() {
  world.syncBatches();
  updateActors();
  renderer.render(scene, camera);
}
function openMenu() {
  ready = true;
  saveSoon();                                     // то, что уже есть на телефоне, сразу уходит в облако
  { const link = saves.incoming(); if (link) settings.restoreFrom(link); }
  boot.stage = 'ready';
  window.__loadDone?.();
}
function renderFrame(now) {
  const raw = (now - last) / 1000;
  if (prep && !ready) {
    last = now;
    if (!boot.lost && prepareStep()) { prep = null; perf.resetClock(); openMenu(); }
    return;
  }
  // DOM-меню работает независимо, за ним на паузе статичная сцена.
  if (gamePaused && raw < .2) return;
  const dt = Math.max(0, Math.min(0.05, raw));
  last = now;
  perf.tick(raw);
  if (ready) boot.stage = state + '/step';
  if (!gamePaused) step(dt);
  telegram?.setPlaying(state === 'run' && !gamePaused);
  if (ready) boot.stage = state + '/render';
  drawScene();
  if (!ready && heroReady && !boot.lost) {
    if (perf.finishLoading()) {
      // Показываем меню только после успешного кадра в высоком качестве.
      boot.stage = 'graphics';
    } else {
      boot.stage = 'prepare';
      showMenuDone();                               // остальное можно докачивать уже сейчас
      prep = { stage: 0, done: 0, ask: 0, from: performance.now(), fence: null, last: false };
    }
  }
  if (ready && state === 'menu') track.warmTraffic();
  // города для загадок достраиваем по одному, пока никто не бежит
  if (ready && (state === 'menu' || state === 'over') && ++idleFrames % 8 === 0 && !landmarks.buildAhead() && !events.prewarm() && !railway.prewarm() && !world.paving.prewarm(renderer) && !quizReady) {
    quizReady = true;
    if (state === 'menu') quiz.prewarm();
  }
  if (ready) (warmer ||= createWarmer(renderer, scene, camera, landmarks, track.stock)).tick(state, player.st.distance);
  const meters = Math.floor(player.st.distance);
  if (meters !== shownDistance) {
    shownDistance = meters;
    hud.dist.textContent = meters + ' ' + t('м');
    if(state==='run' && best>0 && meters>=best-99){
      const remaining=best+1-meters;
      hud.best.style.color=remaining>0?'#ffde75':'#65f3e0';
      hud.best.textContent=remaining>0?'↗ '+remaining:'+'+(meters-best);
      hud.best.setAttribute('aria-label',remaining>0?t('До нового рекорда {0} м',remaining):t('Новый рекорд!'));
    } else if(state==='run'){
      const text=String(best);
      if(hud.best.textContent!==text){
        hud.best.textContent=text;
        hud.best.style.color='';
        hud.best.setAttribute('aria-label',t('Рекорд {0} м',best));
      }
    }
  }
  if (track.coins !== shownCoins) {
    shownCoins = track.coins;
    hud.coins.textContent = shownCoins * COIN_VALUE;
    hud.earn.textContent = runSum();
  }
  const sec = Math.ceil(timeLeft);
  if(displaySeconds!==sec){
    displaySeconds=sec;
    hud.timer.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
    clockBar.style.transform='scaleX('+Math.min(1,sec/CFG.timeStart)+')';
  }
  hud.timer.classList.toggle('low', timeLeft < 10 && state === 'run');
  // название места, мимо которого бежим
  if (placeLabel !== shownLabel) {
    shownLabel = placeLabel;
    if (placeLabel) {
      // по-английски: крупно понятное название, мелко — как это пишется в Астане
      const full = t(placeLabel.ru), title = lang === 'en' ? full.split(/ — |, | · /)[0] : placeLabel.name;
      hud.place.querySelector('b').textContent = lang === 'en' ? title[0].toUpperCase() + title.slice(1) : title;
      hud.place.querySelector('span').textContent = lang === 'en' ? placeLabel.name : full;
    }
    hud.place.classList.toggle('show', !!placeLabel);
  }
}
requestAnimationFrame(frame);

// Диагностические команды только по явной ссылке ?debug=1.
// Обычная игра предоставляет загрузчику лишь безопасный статус.
if (debugMode) window.__THREE = THREE;
window.__game = debugMode ? {
  avenue, deliveryS, landmarks, quiz, dv, delivery, inspector, bully, weather, lrt, events, cityHumor, turns, selectRoad, startGame, setPause, audio, camera, scene, renderer,
  get railway() { return railway; }, tazy, lighting, get menuK() { return menuK; }, get timeLeft() { return timeLeft; }, set timeLeft(v) { timeLeft = v; },
  CFG, player, track, restart, perf, act: (a) => {if(!railInput(a) && !medianInput(a))player.act(a);}, get guard() { return guard; }, set guard(v) { guard = v; }, carSprites: (c) => updateCarSprites(c),
  get state() { return state; }, get lastHit() { return lastHit && lastHit.type; },
  // перенестись на дистанцию d (для проверки достопримечательностей)
  teleport(d) { player.st.distance = d; world.refresh(d); },
  get snowballs(){return world.snowStats;},
  god: false,
  warm() { (warmer ||= createWarmer(renderer, scene, camera, landmarks, track.stock)).all(); }, warmTick() { warmer?.tick('run', player.st.distance); },
  sprint: (t) => startSprint(t), slowTime, notices, revive, get reviveCost(){return reviveCost;}, get ghost(){return ghostT;},
  sim(sec, dt = 1 / 60, draw = false) { for (let t = 0; t < sec; t += dt) step(dt); if (draw) drawScene(); },
} : Object.freeze({
  get state(){return state;},
  avenue:Object.freeze({get mode(){return avenue.mode;}}),
  player:Object.freeze({st:Object.freeze({get distance(){return player.st.distance;}})}),
  perf:Object.freeze({get level(){return perf.level;}}),
  audio:Object.freeze({suspend(on){audio.suspend(on);}})
});





