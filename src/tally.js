// Счётчик игроков: сколько людей играло, сколько забегов и километров. Смотреть — stats.html.
// Анонимно: случайный номер телефона (тот же «пропуск», что у таблицы рекордов), без имени и личных данных.
// Документы: weekly/d-2026-12-25/scores/{uid} — день (по Астане), weekly/all/scores/{uid} — за всё время;
// dist — забеги, earn — километры, name — «-». Один документ на телефон, поэтому число документов = число игроков.
import { commit, docWrite, token, leaderboard } from './leaderboard.js';

const KEY = 'astanaRush.tally', GAP = 21000;             // сервер принимает не чаще раза в 20 с
export const dayId = (ms = Date.now()) => 'd-' + new Date(ms + 5 * 3600e3).toISOString().slice(0, 10);

let T = {};
try { T = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(T)); } catch { /* */ } };
const off = () => /^(localhost|127\.|\[::1\]|192\.168\.)/.test(location.hostname) || new URLSearchParams(location.search).get('debug') === '1';
let timer = 0, sending = false, refused = false;

function today() {
  const id = dayId();
  if (T.day?.id !== id) T.day = { id, runs: 0, m: 0 };
  T.all ||= { runs: 0, m: 0 };
}
export async function send() {
  await token();
  const row = (x) => ({ name: '-', dist: x.runs, earn: x.m / 1000 });
  return commit([docWrite(`weekly/${T.day.id}/scores/${leaderboard.uid}`, row(T.day)), docWrite(`weekly/all/scores/${leaderboard.uid}`, row(T.all))]);
}
function plan(delay = 4000) {
  if (timer || refused) return;
  timer = setTimeout(async () => {
    timer = 0;
    if (sending) return plan(GAP);
    sending = true; T.at = Date.now(); T.wait = false; save();
    try {
      const r = await send();
      if (r.status === 403) refused = true;              // правила базы не пускают — не стучимся до перезапуска
      else if (!r.ok) T.wait = true;
    } catch { T.wait = true; }                           // нет сети — уйдёт со следующим забегом
    sending = false; save();
  }, Math.max(delay, (T.at || 0) + GAP - Date.now()));
}
export const tally = {
  start() { if (off()) return; today(); T.day.runs++; T.all.runs++; T.wait = true; save(); plan(); },
  finish(dist) { if (off() || !(dist > 0)) return; today(); T.day.m += Math.floor(dist); T.all.m += Math.floor(dist); T.wait = true; save(); plan(); },
};
