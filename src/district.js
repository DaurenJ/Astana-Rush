// Какой берег выбран: 'left' — проспект Мәңгілік Ел, 'right' — старый город (правый берег).
// Выбор хранится в localStorage; ?d=right / ?d=left в адресе — для проверки.
const KEY = 'astanaRush.district';
let d = 'left';
try { d = localStorage.getItem(KEY) || 'left'; } catch { /* приватный режим */ }
const q = new URLSearchParams(location.search).get('d');
if (q === 'left' || q === 'right') d = q;
export const DISTRICT = d;
export function setDistrict(v) {
  try { localStorage.setItem(KEY, v); } catch { /* */ }
}
