// Плавность на телефоне: счётчик FPS (по ссылке ?fps=1) и автокачество.
// Если игра в забеге несколько секунд подряд идёт медленнее ~45 кадров/с,
// качество снижается на ступень: чётче/мягче тени → меньше пикселей → без теней.
// После 20 стабильных секунд пробуем повысить качество в следующем забеге.
// Ступень запоминается на телефоне; ?q=0..3 задаёт её вручную.
const KEY = 'astanaRush.quality';
const params = new URLSearchParams(location.search);

export const LEVELS = [
  { name: 'высокое', pr: 2, shadow: 1024, soft: true },
  { name: 'среднее', pr: 1.5, shadow: 1024, soft: false },
  { name: 'низкое', pr: 1.25, shadow: 512, soft: false },
  { name: 'минимум', pr: 1, shadow: 0, soft: false },
];

export function createPerf({ THREE, renderer, sun, getSize, isRunning }) {
  // ?q=0..3 фиксирует качество. ?auto=0 сохраняет максимум.
  const fixed = /^[0-3]$/.test(params.get('q') ?? '');
  const manual = fixed || params.get('auto') === '0';
  let level = fixed ? Number(params.get('q')) : 0;
  if (!manual) {
    try {
      const saved = localStorage.getItem(KEY);
      if (/^[0-3]$/.test(saved ?? '')) level = Number(saved);
    } catch {}
  }
  const showFps = params.has('fps');

  function apply() {
    const L = LEVELS[level];
    // setPixelRatio уже меняет размер буфера. Не сбрасываем canvas повторно.
    const ratio = Math.min(devicePixelRatio || 1, L.pr);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    renderer.shadowMap.type = L.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    sun.castShadow = L.shadow > 0;            // без теней шейдеры пересоберутся сами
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

  let frames = 0, acc = 0, slow = 0, worst = 0, fps = 60;
  let stable = 0, retry = false, downgraded = false;
  function changeLevel(next) {
    level = next;
    apply();
    try { localStorage.setItem(KEY, String(level)); } catch {}
  }
  let running = false, stalls = 0, peak = 0;
  // Отдельно от графики: добавляем поток только после устойчивых замеров.
  let traffic=0, good=0, bad=0, cooldown=0;
  function sampleTraffic(){
    if(fps<48 || worst>=.09 || level===3){
      if(traffic>0)cooldown=12;
      traffic=good=bad=0;
      return;
    }
    bad=fps<54 || worst>=.05 ? bad+1 : 0;
    if(bad>=2){
      traffic=good=bad=0;
      cooldown=12;
      return;
    }
    if(cooldown>0){cooldown--;good=0;return;}
    good=fps>=57 && worst<.04 ? good+1 : 0;
    if(good>=3){
      traffic=Math.min(level===2 ? .5 : 1,traffic+.5);
      good=0;
    }
  }
  return {
    beginRun() {
      // Переключение теней может потребовать пересборки шейдеров.
      if (retry && !manual && level > 0) changeLevel(level - 1);
      retry = downgraded = false;
      traffic=good=bad=0;
      frames = acc = slow = worst = stalls = peak = stable = 0;
    },
    resetClock() {
      frames = acc = slow = worst = stable = 0;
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
        frames = acc = slow = worst = stable = 0;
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
      if (acc < 1) return;
      fps = frames / acc;
      if(active)sampleTraffic();
      // автокачество: только в забеге, 3 медленные секунды подряд
      if (!manual && active) {
        slow = fps < 45 || worst >= .25 ? slow + 1 : 0;
        stable = fps >= 58 && worst < .04 ? stable + 1 : 0;
        if (slow >= 3 && level < 3) {
          changeLevel(level + 1);
          downgraded = true;
          slow = stable = 0;
        }
        // Не возвращаем тяжёлый режим, если в этом забеге уже была просадка.
        if (fps < 52 || worst >= .09) retry = false;
        if (!downgraded && stable >= 20 && level > 0) retry = true;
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
      frames = 0; acc = 0; worst = 0;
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
