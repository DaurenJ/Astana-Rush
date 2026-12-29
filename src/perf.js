// Плавность на телефоне: счётчик FPS (по ссылке ?fps=1) и автокачество.
// Стабильность важнее пиковой частоты: реагируем и на неровное время кадра.
// В Telegram первый кадр прогревается в лёгком профиле. До снятия загрузчика
// возвращаем высокое качество; во время игры меняем его по фактическому FPS.
// ?q=0..3 задаёт профиль вручную, ?auto=0 фиксирует высокий.
const params = new URLSearchParams(location.search);

export const LEVELS = [
  { name: 'высокое', pr: 2, shadow: 1024 },
  { name: 'среднее', pr: 1.5, shadow: 1024 },
  { name: 'низкое', pr: 1.25, shadow: 512 },
  { name: 'минимум', pr: 1, shadow: 0 },
];

// Качество, на котором этот телефон бежал ровно в прошлый раз. Меню всегда чёткое, а забег
// сразу начинается с него — без первых секунд рывков. Через 3 дня пробуем высокое заново.
const SAVED='astanaRush.q.v2';   // v2: прежний выбор был испорчен рывками подготовки на старте
export function savedLevel(){
  try{
    const s=JSON.parse(localStorage.getItem(SAVED)||'null');
    if(s && Date.now()-s.at<3*864e5 && s.level>=0 && s.level<=3)return Math.min(2,s.level|0);
  }catch{}
  return 0;
}
function saveLevel(level){
  try{localStorage.setItem(SAVED,JSON.stringify({level,at:Date.now()}));}catch{}
}

export function createPerf({ THREE, renderer, sun, getSize, isRunning, telegram = false }) {
  // ?q=0..3 фиксирует качество. ?auto=0 сохраняет максимум.
  const fixed = /^[0-3]$/.test(params.get('q') ?? '');
  const manual = fixed || params.get('auto') === '0';
  let level = fixed ? Number(params.get('q')) : telegram && !manual ? 2 : 0;
  let loaded = false;
  // Старый сохранённый профиль больше не ограничивает качество новой сессии.
  const showFps = params.has('fps');

  function apply() {
    const L = LEVELS[level];
    // setPixelRatio уже меняет размер буфера. Не сбрасываем canvas повторно.
    const ratio = Math.min(devicePixelRatio || 1, L.pr);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    // Тип теней и castShadow не трогаем: их смена пересобирает ВСЕ шейдеры разом —
    // на слабом телефоне это зависание на секунды посреди забега.
    // На минимуме карта теней не рисуется, а матрица уводит точки за её пределы (z = 2),
    // поэтому шейдер тень даже не читает.
    renderer.shadowMap.autoUpdate = L.shadow > 0;
    if (!L.shadow) sun.shadow.matrix.set(0,0,0,.5, 0,0,0,.5, 0,0,0,2, 0,0,0,1);
    if (!L.shadow || sun.shadow.mapSize.x !== L.shadow) {
      if (L.shadow) sun.shadow.mapSize.set(L.shadow, L.shadow);
      sun.shadow.map?.dispose(); sun.shadow.map = null;
    }
  }
  apply();

  // счётчик
  let box = null;
  if (showFps) {
    box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:50;padding:5px 8px;border-radius:8px;background:rgba(0,0,0,.6);color:#9f9;font:12px/1.35 monospace;pointer-events:none;white-space:pre';
    document.body.appendChild(box);
  }

  let frames = 0, acc = 0, slow = 0, worst = 0, late = 0, fps = 60;
  let stable = 0, qualityCooldown = 0;
  const recoveryBase = telegram ? 24 : 18;
  let recoveryWait = recoveryBase, upgradeAge = Infinity;
  function changeLevel(next) {
    if (level === next) return;
    level = next;
    apply();
    if (running) saveLevel(level);
  }
  let running = false, stalls = 0, peak = 0;
  // Меню рисует ту же улицу: по его скорости выбираем, с чего начать забег.
  let menuFps = 0;
  // Экран 90 Гц (Pixel, Samsung A): кадр показывается через 11 или 22 мс, поэтому ровный бег
  // там — это 45–60, а не 60. С мерками для 60 Гц такой телефон зря получал мыльную картинку.
  let short = 0, hz90 = 0;
  const lim = () => hz90 >= 2 ? { poor: 48, severe: 34, good: 54, low: 40, mid: 48 } : { poor: 52, severe: 40, good: 58, low: 42, mid: 54 };
  const startLevel = () => !menuFps ? 1 : menuFps < lim().low ? 2 : menuFps < lim().mid ? 1 : 0;
  // Проверка пользы: если мельче картинка, а кадров не прибавилось, дело не в пикселях —
  // возвращаем чёткость, мыльная картинка ничего не даёт.
  let trial = null, keepSharp = 0;
  // Отдельно от графики: добавляем поток только после устойчивых замеров.
  let traffic=0, good=0, bad=0, cooldown=0;
  function sampleTraffic(){
    // Сначала чёткое изображение, затем дополнительная плотность NPC/машин.
    if(!manual && level!==0){traffic=good=bad=0;return;}
    if(fps<51 || worst>=.08 || late>=2 || level===3){
      if(traffic>0)cooldown=12;
      traffic=good=bad=0;
      return;
    }
    bad=fps<56 || worst>=.045 ? bad+1 : 0;
    if(bad>=2){
      traffic=good=bad=0;
      cooldown=12;
      return;
    }
    if(cooldown>0){cooldown--;good=0;return;}
    good=fps>=58 && worst<.03 && late===0 ? good+1 : 0;
    if(good>=(telegram?8:5)){
      traffic=Math.min(telegram || level===2 ? .5 : 1,traffic+.5);
      good=0;
    }
  }
  return {
    finishLoading() {
      // Вызывается после первого успешного кадра. Если профиль изменился,
      // загрузчик останется до следующего успешного рендера в высоком качестве.
      if (loaded) return false;
      loaded = true;
      frames = acc = slow = worst = late = stable = qualityCooldown = 0;
      if (manual || level === 0) return false;
      changeLevel(0);
      return true;
    },
    beginRun() {
      const first = Math.max(savedLevel(), startLevel());
      if (!manual && loaded && first > level) changeLevel(first);
      trial = null; keepSharp = 0;
      traffic=good=bad=0;
      frames = acc = slow = worst = late = stalls = peak = stable = 0;
      qualityCooldown = 2.5;                       // первые секунды забега не показательны
    },
    resetClock() {
      frames = acc = slow = worst = late = stable = 0;
      good = bad = 0;
    },
    get level() { return level; },
    get manual() { return manual; },
    get fps() { return fps; },
    get traffic() { return traffic; },
    // вызывать каждый кадр с настоящим (не обрезанным) временем кадра в секундах
    tick(rawDt) {
      const active = isRunning();
      if (active !== running) {
        running = active;
        frames = acc = slow = worst = late = stable = 0;
        good=bad=0;
      }
      if (rawDt <= 0 || document.hidden) return;
      if (active) {
        if (rawDt >= .05) stalls++;
        peak = Math.max(peak, rawDt);
      }
      // Сброс времени выполняется при смене видимости, а реальные фризы
      // в видимой вкладке учитываем. Один гигантский кадр не ломает статистику.
      if (!active && rawDt > 0.5) return;
      frames++; acc += Math.min(rawDt, 2); worst = Math.max(worst, rawDt);
      if (rawDt >= .035) late++;
      if (rawDt > .0098 && rawDt < .0124) short++;
      if (acc < .85) return; // замер меньше секунды

      fps = frames / acc;
      if (short > frames * .15) hz90 = Math.min(9, hz90 + 1);
      short = 0;
      const L = lim();
      const hadTraffic=traffic>0;
      if (!active && loaded) menuFps = menuFps ? menuFps * .5 + fps * .5 : fps;
      if(active)sampleTraffic();
      const shedTraffic=hadTraffic&&traffic===0;
      // Реагируем на 2 плохих окна даже при высоком среднем FPS: редкий
      // длинный кадр заметнее среднего. После смены качества ждём 1.7 с,
      // чтобы не принять пересборку теней за новую постоянную просадку.
      if (!manual && loaded && active) {
        qualityCooldown = Math.max(0, qualityCooldown - acc);
        upgradeAge += acc;
        const uneven = late >= 2 || worst >= .09;
        const severe = fps < L.severe && slow >= 1;     // одиночный фриз — не повод терять чёткость
        keepSharp = Math.max(0, keepSharp - acc);
        if (trial && qualityCooldown === 0) {
          trial.sum += fps; trial.n++;
          if (trial.n >= 3) {
            const gain = trial.sum / trial.n / trial.fps, back = trial.level;
            trial = null;
            if (gain < 1.08 && fps >= 30 && back < level) {
              changeLevel(back); keepSharp = 40; qualityCooldown = 1.7; slow = stable = 0;
            }
          }
        }
        const poor = fps < L.poor || uneven;
        slow = poor ? slow + 1 : Math.max(0, slow - 1);
        // Даем потоку время уменьшиться до снижения чёткости, кроме тяжёлого фриза.
        if (shedTraffic && !severe) {qualityCooldown=Math.max(qualityCooldown,2.6);slow=0;}
        stable = fps >= L.good && worst < .03 && late === 0 ? stable + acc : 0;
        if (qualityCooldown === 0 && (slow >= 2 || severe) && level < 3 && !trial && !(keepSharp > 0 && fps >= 30)) {
          trial = { level, fps, sum: 0, n: 0 };
          // Если улучшение не выдержало реальной нагрузки, следующая проба
          // позже. Не прыгаем между профилями каждые несколько секунд.
          if (upgradeAge < 12) recoveryWait = Math.min(90, recoveryWait * 2);
          upgradeAge = Infinity;
          changeLevel(Math.min(3, level + (severe ? 2 : 1)));   // тяжело — сразу через ступень
          qualityCooldown = 1.7;
          traffic=good=bad=0;cooldown=12;
          slow = stable = 0;
        } else if (qualityCooldown === 0 && stable >= recoveryWait && level > 0) {
          changeLevel(level - 1);
          upgradeAge = 0;
          qualityCooldown = 3;
          traffic=good=bad=0;cooldown=12;
          slow = stable = 0;
        }
        if (stable >= recoveryWait && level === 0) recoveryWait = recoveryBase;
      }
      if (box) {
        const i = renderer.info.render, [w, h] = getSize(), pr = renderer.getPixelRatio();
        box.textContent = `${fps.toFixed(0)} FPS  худший ${(worst * 1000).toFixed(0)} мс\n` +
          `за забег ≥50 мс: ${stalls}  пик ${Math.round(peak * 1000)} мс\n` +
          `поток: ${traffic===1?'плотный':traffic?'усиленный':'обычный'}\n` +
          `качество: ${LEVELS[level].name}${manual ? '' : ' (авто)'}\n` +
          `${Math.round(w * pr)}×${Math.round(h * pr)}  вызовов ${i.calls}  треуг. ${(i.triangles / 1000).toFixed(0)}k\n` +
          `геометрии: ${renderer.info.memory.geometries}  текстуры: ${renderer.info.memory.textures}`;
      }
      frames = 0; acc = 0; worst = 0; late = 0;
    },
  };
}


// Three.js обходит и невидимые ветви при обновлении матриц. Только для
// независимых групп сцены, без костей или источников света для других объектов.
export function skipHiddenTransforms(root) {
  const update = root.updateMatrixWorld;
  root.updateMatrixWorld = function(force) {
    if (this.visible) update.call(this, force);
    else this.matrixWorldNeedsUpdate = true;
  };
}

// Загружаем только заполненную часть буфера. Перед новой записью сбрасываем
// диапазон прошлого кадра, даже если группа тогда не попала в кадр.
function uploadPrefix(attribute, count) {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, count * attribute.itemSize);
  attribute.needsUpdate = true;
}

export function uploadInstances(batch) {
  if (!batch.count) return;
  uploadPrefix(batch.instanceMatrix, batch.count);
  if (batch.instanceColor) uploadPrefix(batch.instanceColor, batch.count);
}
