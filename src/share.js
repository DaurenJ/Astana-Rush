// «Поделиться рекордом»: картинка с результатом забега (1080×1350) + ссылка на игру.
// На телефоне открывается системное меню «Поделиться» (WhatsApp, Telegram, Instagram…),
// на компьютере картинка скачивается, а текст со ссылкой копируется.
import { t } from './i18n.js';

import { URL_GAME, challenge } from './challenge.js';
const art = new Image();
art.src = 'icons/loading.jpg';                 // картинка курьера с Байтереком

function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

export function drawResult({ dist, earned, deliv, coins, record }) {
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const font = (w, s) => `${w} ${s}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  // фон
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a86d4'); g.addColorStop(1, '#0b3a6b');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // картинка
  if (art.complete && art.naturalWidth) {
    c.save(); rr(c, 90, 150, 900, 640, 48); c.clip();
    c.drawImage(art, 0, art.naturalHeight * 0.06, art.naturalWidth, art.naturalWidth * 640 / 900, 90, 150, 900, 640);
    c.restore();
  }
  // заголовок
  c.font = font(900, 96); c.textAlign = 'left';
  const wa = c.measureText('ASTANA ').width, x0 = (W - wa - c.measureText('RUSH').width) / 2;
  c.fillStyle = '#0b3a66'; c.fillText('ASTANA RUSH', x0 + 4, 120);
  c.fillStyle = '#fff'; c.fillText('ASTANA', x0, 114);
  c.fillStyle = '#ffc928'; c.fillText('RUSH', x0 + wa, 114);
  c.textAlign = 'center';
  // плашка «новый рекорд»
  if (record) {
    c.save(); c.translate(270, 200); c.rotate(-0.12);
    rr(c, -150, -42, 300, 84, 42); c.fillStyle = '#e0453a'; c.fill();
    c.fillStyle = '#fff'; c.font = font(900, 38); c.fillText(t('Новый рекорд!'), 0, 14);
    c.restore();
  }
  // карточка с цифрами
  rr(c, 90, 830, 900, 340, 40); c.fillStyle = 'rgba(255,255,255,.96)'; c.fill();
  c.fillStyle = '#10233d'; c.font = font(900, 120); c.fillText(dist.toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ' + t('м'), W / 2, 965);
  c.fillStyle = '#0d7a4a'; c.font = font(900, 64); c.fillText(earned, W / 2, 1050);
  c.fillStyle = '#4a5d75'; c.font = font(700, 40);
  c.fillText(t('Доставки') + ': ' + deliv + '   ·   ' + t('Монеты') + ': ' + coins, W / 2, 1130);
  // призыв
  c.fillStyle = '#fff'; c.font = font(800, 50); c.fillText(t('Сможешь больше?'), W / 2, 1250);
  c.fillStyle = '#ffe27a'; c.font = font(700, 38); c.fillText('daurenj.github.io/Astana-Rush', W / 2, 1310);
  return cv;
}

export async function shareResult(res) {
  const message = t('Я пробежал {0} м и заработал {1} в Astana Rush! Сможешь больше?', res.dist, res.earned);
  if (globalThis.__astanaTelegram?.share(message)) return 'shared';
  const cv = drawResult(res);
  const text = message + ' ' + URL_GAME;
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  const file = new File([blob], 'astana-rush.png', { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text }); return 'shared'; }
    if (navigator.share) { await navigator.share({ text, url: URL_GAME }); return 'shared'; }
  } catch (e) { if (e?.name === 'AbortError') return 'cancel'; }
  // компьютер: скачать картинку и скопировать текст
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'astana-rush.png'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  try { await navigator.clipboard.writeText(text); } catch { /* */ }
  return 'saved';
}

// Текст со ссылкой без картинки: так ссылка остаётся нажимаемой в любом мессенджере.
async function shareLink(text, url) {
  if (globalThis.__astanaTelegram?.share(text, url)) return 'shared';
  try { if (navigator.share) { await navigator.share({ text, url }); return 'shared'; } }
  catch (e) { if (e?.name === 'AbortError') return 'cancel'; }
  try { await navigator.clipboard.writeText(text + ' ' + url); return 'copied'; } catch { return 'failed'; }
}
export const shareChallenge = (name, dist) => shareLink(t('Я пробежал {0} м в Astana Rush. Побей мой рекорд!', dist), challenge.link(name, dist));
export const shareCity = (city) => shareLink(t('Помоги городу {0} победить в Astana Rush! Каждый метр в счёт города.', city), URL_GAME);
