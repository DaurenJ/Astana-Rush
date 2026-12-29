// Спокойные первые забеги. 0 — только бег и монеты, часы стоят до первого заказа; 1 — ещё доставка и бонусы;
// 2 — вся игра (асыки, буквы, загадки, соперник, инспектор). Кто пробежал дальше 1500 м — уже не новичок.
// ?runs=N — для проверки.
import { progress } from './progress.js';
const own = new URLSearchParams(location.search).get('runs');
const now = () => own !== null ? +own : progress.career.runs;
export const rookie = {
  runs: now(),
  begin() { this.runs = now(); },
  level(s) { return this.runs >= 2 || s > 1500 ? 2 : this.runs; },
};
