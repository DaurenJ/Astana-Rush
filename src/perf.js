// Плавность на телефоне: счётчик FPS (по ссылке ?fps=1) и автокачество.
// Если игра в забеге несколько секунд подряд идёт медленнее ~45 кадров/с,
// качество снижается на ступень: чётче/мягче тени → меньше пикселей → без теней.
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
  let level = 0;
  // со свежим запуском пробуем на ступень выше сохранённой: телефон мог просто подтормозить
  try { level = Math.min(3, Math.max(0, (+localStorage.getItem(KEY) || 0) - 1)); } catch { /* */ }
  // ручной выбор: ?q=0..3 или из настроек игры
  let saved = null;
  try { saved = localStorage.getItem(KEY + 'Manual'); } catch { /* */ }
  let manual = params.has('q') || (saved !== null && saved !== '');
  if (params.has('q')) level = Math.min(3, Math.max(0, +params.get('q') || 0));
  else if (manual) level = Math.min(3, Math.max(0, +saved || 0));
  const showFps = params.has('fps');

  function apply() {
    const L = LEVELS[level];
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, L.pr));
    const [w, h] = getSize();
    if (w) renderer.setSize(w, h);
    renderer.shadowMap.type = L.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    sun.castShadow = L.shadow > 0;            // без теней шейдеры пересоберутся сами
    if (L.shadow && sun.shadow.mapSize.x !== L.shadow) {
      sun.shadow.mapSize.set(L.shadow, L.shadow);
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

  let frames = 0, acc = 0, slow = 0, worst = 0, shown = 0, fps = 60;
  return {
    get level() { return level; },
    get manual() { return manual; },
    // настройки: число 0..3 — вручную, null — авто
    setQuality(l) {
      manual = l !== null;
      try { localStorage.setItem(KEY + 'Manual', manual ? String(l) : ''); } catch { /* */ }
      if (manual) { level = l; apply(); }
    },
    get fps() { return fps; },
    // вызывать каждый кадр с настоящим (не обрезанным) временем кадра в секундах
    tick(rawDt) {
      if (rawDt > 0.5) return;                // вкладка спала — не считаем
      frames++; acc += rawDt; worst = Math.max(worst, rawDt);
      if (acc < 1) return;
      fps = frames / acc;
      // автокачество: только в забеге, 3 медленные секунды подряд
      if (!manual && isRunning() && level < 3) {
        slow = fps < 45 ? slow + 1 : 0;
        if (slow >= 3) {
          level++; slow = 0; apply();
          try { localStorage.setItem(KEY, String(level)); } catch { /* */ }
        }
      } else slow = 0;
      if (box) {
        const i = renderer.info.render, [w, h] = getSize(), pr = renderer.getPixelRatio();
        box.textContent = `${fps.toFixed(0)} FPS  худший ${(worst * 1000).toFixed(0)} мс\n` +
          `качество: ${LEVELS[level].name}${manual ? ' (вручную)' : ''}\n` +
          `${Math.round(w * pr)}×${Math.round(h * pr)}  вызовов ${i.calls}  треуг. ${(i.triangles / 1000).toFixed(0)}k`;
      }
      frames = 0; acc = 0; worst = 0; shown++;
    },
  };
}
