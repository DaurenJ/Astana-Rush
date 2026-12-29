// Фотографии покрытий и неба (CC0: Poly Haven, ambientCG). Не загрузились — остаются рисованные.
export const photo = {};
const load = (url) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = url; });
export const loadPhotos = () => Promise.all(['asphalt', 'grass', 'brick'].map(async (n) => { photo[n] = await load('assets/photo/' + n + '.webp'); }));
const skies = {};
export const skyPhoto = (name) => skies[name] ||= load('assets/sky/' + name + '.webp');
// Замостить область холста фотографией: size — сторона плитки в точках холста (по x и y)
export function tile(g, name, w, h, sx, sy = sx, mode = 'source-over', alpha = 1) {
  const im = photo[name]; if (!im) return false;
  g.save(); g.globalCompositeOperation = mode; g.globalAlpha = alpha; g.imageSmoothingQuality = 'high';
  const nx = Math.max(1, Math.round(w / sx)), ny = Math.max(1, Math.round(h / sy)), tw = w / nx, th = h / ny;
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) g.drawImage(im, x * tw, y * th, tw + .5, th + .5);
  g.restore(); return true;
}
