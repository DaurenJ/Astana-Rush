// Прогрев: шейдеры и текстуры готовим заранее, понемногу в кадр, а не в тот миг, когда предмет появился на дороге.
// Именно подготовка на лету давала заметные рывки во время бега.
// Картинки зданий, которые давно позади и нескоро повторятся, отдаём обратно — видеопамять телефона не растёт весь забег.
const eachTexture = (m, fn) => { for (const k in m) if (m[k]?.isTexture) fn(m[k]); };
function materialsOf(root) {
  const set = new Set();
  root.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) if (m) set.add(m); });
  return set;
}
function texturesOf(root) {
  const set = new Set();
  for (const m of materialsOf(root)) eachTexture(m, (t) => { if (t.image && !t.isRenderTargetTexture && !t.isVideoTexture) set.add(t); });
  return set;
}

export function createWarmer(renderer, scene, camera, landmarks, extra) {
  const objects = [], textures = [], sent = new WeakSet(), known = new WeakSet();
  const wrap = (p) => ({ ...p, tex: texturesOf(p.obj), live: false });
  const places = landmarks.places().map(wrap);
  const common = new Set();
  let own = null, frame = 0, started = false;

  const enqueue = (o) => { if (!known.has(o)) { known.add(o); objects.push(o); } };
  // Сначала то, что встретится на старте, потом здания — их шейдеры общие и редко создаются заново.
  function start() {
    started = true;
    const owned = new Set(places.map((p) => p.obj));
    for (const c of scene.children) if (!owned.has(c) && !c.isLight && !c.isCamera) enqueue(c);
    for (const o of extra()) enqueue(o);
    for (const p of places) { known.add(p.obj); objects.push({ shaderOnly: p.obj }); }
    // текстуры, которые нужны только одному зданию: их можно выгружать
    for (const c of scene.children) if (!owned.has(c)) for (const t of texturesOf(c)) common.add(t);
    for (const o of extra()) for (const t of texturesOf(o)) common.add(t);
    ownTextures();
  }
  function ownTextures() {
    const count = new Map();
    for (const p of places) for (const t of p.tex) count.set(t, (count.get(t) || 0) + 1);
    own = new Map(places.map((p) => [p, [...p.tex].filter((t) => count.get(t) === 1 && !common.has(t))]));
  }
  // всё новое в сцене, что появилось после первого обхода
  function scan() {
    for (const c of scene.children) if (!c.isLight && !c.isCamera) enqueue(c);
    for (const o of extra()) enqueue(o);
  }
  // города-гости достраиваются по ходу игры
  function adopt() {
    const all = landmarks.places();
    if (all.length === places.length) return;
    for (const a of all.slice(places.length)) { const p = wrap(a); places.push(p); known.add(p.obj); objects.push({ shaderOnly: p.obj }); }
    ownTextures();
  }
  function sendTexture() {
    while (textures.length) {
      const t = textures.shift();
      if (sent.has(t)) continue;
      sent.add(t); renderer.initTexture(t); return true;
    }
    return false;
  }
  // одна небольшая порция; true — ещё есть что готовить
  function portion() {
    return compileNext() || sendTexture();
  }
  // Шейдеры первыми: их сборка — самый долгий рывок. compile() не ждёт видеокарту,
  // телефон собирает программы в фоне, пока игрок в меню.
  function compileNext() {
    const o = objects.shift();
    if (!o) return false;
    renderer.compile(o.shaderOnly || o, camera, scene);
    if (!o.shaderOnly) textures.push(...texturesOf(o));
    return true;
  }
  function compileFor(ms) {
    const end = performance.now() + ms;
    while (performance.now() < end) if (!compileNext()) return true;
    return !objects.length;
  }
  function follow(d) {
    adopt();
    const need = landmarks.around(d - 260, d + 1000);
    for (const p of places) {
      const on = need.has(p.obj);
      if (on === p.live) continue;
      p.live = on;
      if (on) { for (const t of p.tex) if (!sent.has(t)) textures.push(t); }
      else for (const t of own.get(p)) { t.dispose(); sent.delete(t); }
    }
  }
  return {
    tick(state, d) {
      if (!started) start();
      frame++;
      if (frame % 40 === 1) { follow(d); if (state === 'run') { for (const o of extra()) enqueue(o); } else scan(); }
      if (state !== 'run') { compileFor(5); sendTexture(); }
      else if (frame % 5 === 0) portion();
    },
    // нажали «старт», не дождавшись прогрева: доделываем шейдеры сразу, а не рывками на бегу
    beforeRun() { if (!started) start(); adopt(); scan(); compileFor(600); },
    // под экраном загрузки: одна порция работы; false — всё готово
    load() {
      if (!started) { start(); follow(0); return true; }
      if (compileNext() || sendTexture()) return true;
      follow(0); scan(); adopt();
      return objects.length + textures.length > 0;
    },
    all() { if (!started) start(); follow(0); scan(); while (portion()); },
    get left() { return objects.length + textures.length; },
  };
}
