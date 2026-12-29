// История: парень из аула приехал в Астану и начинает курьером. Глава 1 — «Өз бөлмем».
// Шаг = разговор с человеком → цель в забегах → благодарность и награда. Хранится в 'astanaRush.story'.
// Забеги, доставки и экономику не меняет: только считает итоги и кладёт награду в кошелёк.
import { lang } from './i18n.js';
import { progress } from './progress.js';

const KEY = 'astanaRush.story', en = lang === 'en';
const WHO = {
  serik: ['Серік аға', 'Serik', 'курьерлер бастығы\nстарший курьер', 'courier boss'],
  apa: ['Апам', 'Mum', 'ауылдан қоңырау\nзвонит из аула', 'calling from the village'],
  aje: ['Рәбиға әже', 'Grandma Rabiga', 'көрші әже\nбабушка-соседка', 'the neighbour'],
  bolat: ['Болат', 'Bolat', 'көрші жігіт\nсосед', 'the guy next door'],
  gulnar: ['Гүлнар апай', 'Gulnar', 'пәтер иесі\nхозяйка квартиры', 'the landlady'],
};
// [кто, казахский, русский, английский]
const CHAPTER = {
  title: ['1-бөлім · Өз бөлмем', 'Глава 1 · Своя комната', 'Chapter 1 · A room of my own'],
  steps: [
    { who: 'serik', say: [
      ['Сәлем, Ерлан! Астанаға қош келдің. Мен — Серік, курьерлерді басқарамын.', 'Привет, Ерлан! Добро пожаловать в Астану. Я Серик, старший у курьеров.', 'Hi, Erlan! Welcome to Astana. I’m Serik, I run the couriers.'],
      ['Міне, сөмкең. Бір тапсырыс жеткізсең — жұмыс сенікі.', 'Вот твоя сумка. Доставишь один заказ — и работа твоя.', 'Here’s your bag. Deliver one order and the job is yours.']],
      goal: ['deliveries', 1], task: ['Тапсырыс жеткіз', 'Доставь заказ', 'Deliver an order'], pay: 3000,
      done: ['Жарайсың! Жұмысқа алындың.', 'Молодец! Ты принят.', 'Well done! You’re hired.'] },
    { who: 'apa', say: [
      ['Балам, жеттің бе? Қарның ашқан жоқ па?', 'Сынок, доехал? Не голодный?', 'Son, did you arrive? Are you hungry?'],
      ['Қаланы аралап шық, кешке маған айтып бересің.', 'Посмотри город, вечером мне расскажешь.', 'Go see the city and tell me about it tonight.']],
      goal: ['meters', 2500], task: ['Астананы арала', 'Пробегись по Астане', 'Run around Astana'], pay: 4000,
      done: ['Астана қандай әдемі! Өзіңді күт, балам.', 'Какая красивая Астана! Береги себя, сынок.', 'Astana is beautiful! Take care, son.'] },
    { who: 'aje', say: [
      ['Айналайын, немерелеріме сәлемдеме апарып берші. Ішінде құрт пен бауырсақ.', 'Айналайын, отвези внукам сәлемдеме. Там курт и баурсаки.', 'Dear, take a parcel to my grandchildren. There’s kurt and baursak inside.'],
      ['Олар үшеу, үш жерде тұрады.', 'Их трое, и живут в трёх местах.', 'There are three of them, in three places.']],
      goal: ['deliveries', 3], task: ['Сәлемдеме жеткіз', 'Развези сәлемдеме', 'Deliver the parcels'], pay: 6000,
      done: ['Рақмет, балам! Бақытты бол, жолың болсын.', 'Спасибо, сынок! Будь счастлив, удачи в пути.', 'Thank you, dear! Be happy and good luck.'] },
    { who: 'bolat', say: [
      ['Көрші, айлыққа дейін 5 000 теңге қарыз бере тұршы!', 'Сосед, займи 5 000 теңге до зарплаты!', 'Hey neighbour, lend me 5,000 tenge till payday!']],
      choice: [
        { id: 'lend', cost: 5000, text: ['Берейін', 'Дам', 'Sure'], reply: ['Оу, рақмет! Қайтарамын, сөз беремін!', 'О, спасибо! Верну, даю слово!', 'Oh, thanks! I’ll pay you back, I promise!'] },
        { id: 'refuse', cost: 0, text: ['Өзіме керек', 'Самому нужно', 'I need it myself'], reply: ['Жарайды, түсінемін…', 'Ладно, понимаю…', 'All right, I understand…'] }] },
    { who: 'gulnar', say: [
      ['Бөлме бос. Айына 40 000 теңге.', 'Комната свободна. 40 000 теңге в месяц.', 'The room is free. 40,000 tenge a month.'],
      ['Табыс тапсаң, кілт сенікі.', 'Заработаешь — ключ твой.', 'Earn it and the key is yours.']],
      goal: ['earned', 40000], task: ['Бөлмеге ақша тап', 'Заработай на комнату', 'Earn the rent'], pay: 15000,
      done: ['Міне, кілтің. Қоныс құтты болсын!', 'Вот твой ключ. С новосельем!', 'Here’s your key. Happy housewarming!'] },
  ],
  lend: ['bolat', ['Көрші, міне қарызым! Сенгенің үшін үстіне 10 000 қостым.', 'Сосед, держи долг! И 10 000 сверху — за то, что поверил.', 'Neighbour, here’s what I owe! Plus 10,000 for trusting me.'], 15000],
  refuse: ['bolat', ['Көрші, ренжіген жоқпын. Кел, шай ішейік!', 'Сосед, я не в обиде. Заходи на чай!', 'No hard feelings, neighbour. Come in for tea!'], 0],
  last: ['apa', ['Өз бөлмең бар ма? Мақтанамын, ұлым!', 'У тебя своя комната? Горжусь тобой, сынок!', 'Your own room? I’m proud of you, son!']],
  next: ['2-бөлім жақында · Апама көмек', 'Глава 2 скоро · Помочь маме', 'Chapter 2 soon · Helping Mum'],
};
const UNIT = { deliveries: '📦', meters: '🏃', earned: '💰' };

let S = { step: 0, have: 0, seen: false, choice: '', end: false };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* */ }
if (!(S.step >= 0 && S.step <= CHAPTER.steps.length)) S = { step: 0, have: 0, seen: false, choice: '', end: false };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* */ } };

const css = `
#story{position:absolute;inset:0;z-index:11;display:flex;flex-direction:column;justify-content:flex-end;background:linear-gradient(#0a1626a8,#0a1626d9 55%,#0a1626f5);touch-action:manipulation}
#story[hidden]{display:none}
#story .st{margin:0 0 auto;padding:calc(18px + env(safe-area-inset-top) + var(--ar-tg-top,0px)) 16px 0;text-align:center;color:#ffd75c;font-weight:900;font-size:17px;line-height:1.25}
#story .st small{display:block;color:#d9e8f2;font-size:13px;font-weight:650}
#story .face{align-self:center;width:min(64%,250px);aspect-ratio:1;border-radius:26px 26px 0 0;object-fit:cover;display:block;border:2px solid #ffffff3d;border-bottom:0;animation:stIn .35s cubic-bezier(.2,.8,.3,1)}
#story .say{box-sizing:border-box;margin:0 12px calc(14px + env(safe-area-inset-bottom) + var(--ar-tg-bottom,0px));padding:14px 16px 16px;border-radius:22px;background:#fffdf8;color:#14283c;box-shadow:0 10px 30px #0007}
#story .say b{display:block;font-size:17px;font-weight:900;color:#0a6f78}
#story .say b small{margin-left:7px;color:#6b7c8c;font-size:12.5px;font-weight:650}
#story .say p{margin:7px 0 0;font-size:18px;font-weight:750;line-height:1.32;min-height:48px}
#story .say p small{display:block;margin-top:5px;color:#4f6274;font-size:15px;font-weight:550;line-height:1.35}
#story .say .task{margin-top:11px;padding:9px 12px;border-radius:13px;background:#e6f4f2;color:#0b5a62;font-size:15px;font-weight:800;min-height:0}
#story .say .task small{color:#3f6d73;font-size:13px;margin-top:1px}
#story .say .gift{background:#fff1c9;color:#7a5200}
#story .row{display:flex;gap:9px;margin-top:13px}
#story button{flex:1;min-height:50px;padding:5px 8px;border:0;border-radius:15px;background:#ffc928;color:#0c3f4a;font:900 17px/1.12 inherit;font-family:inherit;cursor:pointer}
#story button small{display:block;font-size:12.5px;font-weight:650;opacity:.8}
#story button.alt{background:#e3edf4;color:#143450}
#story button:disabled{opacity:.45}
@keyframes stIn{from{opacity:0;transform:translateY(24px)}}
.storyCard{box-sizing:border-box;display:grid;grid-template-columns:46px minmax(0,1fr) auto;align-items:center;gap:10px;width:100%;padding:7px 11px 7px 7px;border:1px solid #ffd75c80;border-radius:17px;background:#101f33e6;color:#fff;font:inherit;text-align:left;cursor:pointer;pointer-events:auto}
.storyCard[hidden]{display:none!important}
.storyCard img{width:46px;height:46px;border-radius:12px;object-fit:cover;display:block}
.storyCard b{display:block;font-size:14.5px;font-weight:850;line-height:1.2;color:#ffe08a}
.storyCard span small{display:block;font-size:12.5px;font-weight:600;line-height:1.25;color:#d3e5f1}
.storyCard i{display:block;height:5px;margin-top:5px;border-radius:3px;background:#ffffff2b;overflow:hidden}.storyCard i u{display:block;height:100%;border-radius:3px;background:#ffc928}
.storyCard em{font-style:normal;font-weight:900;font-size:14px;color:#7df5c1;white-space:nowrap}
.storyCard.ready{background:#ffc928;border-color:#fff3c4}.storyCard.ready :is(b,em){color:#0c3f4a}.storyCard.ready span small{color:#24505a}.storyCard.ready i{display:none}
#over .storyCard{margin:0 0 12px}
@media(prefers-reduced-motion:reduce){#story .face{animation:none}}`;
const esc = (x) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const both = ([kk, ru, e]) => en ? esc(e) : `${esc(kk)}<small lang="ru">${esc(ru)}</small>`;
const who = (id) => { const w = WHO[id], [k, r] = w[2].split('\n'); return `${esc(en ? w[1] : w[0])}<small>${esc(en ? w[3] : k + ' · ' + r)}</small>`; };
const img = (id) => 'assets/story/' + id + '.webp';
const NEXT = ['Әрі қарай', 'Дальше', 'Next'], GO = ['Кеттік!', 'Поехали!', 'Let’s go!'], TAKE = ['Рақмет!', 'Спасибо!', 'Thanks!'];

export function createStory(root, { sound, coin, onMoney, onOpen }) {
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const box = document.createElement('div'); box.id = 'story'; box.hidden = true; root.append(box);
  for (const ev of ['pointerdown', 'touchstart', 'touchmove', 'touchend', 'click']) box.addEventListener(ev, (e) => e.stopPropagation());
  const cards = [];
  const step = () => CHAPTER.steps[S.step], ready = () => { const s = step(); return !!s?.goal && S.seen && S.have >= s.goal[1]; };
  const fresh = () => !S.end && (!S.seen || ready());                   // человеку есть что сказать

  function show(id, line, buttons, extra = '') {
    box.innerHTML = `<p class="st">${both(CHAPTER.title)}</p><img class="face" alt="" src="${img(id)}"><div class="say"><b>${who(id)}</b><p>${both(line)}</p>${extra}<div class="row"></div></div>`;
    const row = box.querySelector('.row');
    for (const [text, fn, cls, off] of buttons) { const b = document.createElement('button'); b.type = 'button'; b.className = cls || ''; b.disabled = !!off; b.innerHTML = both(text); b.onclick = () => { sound(); fn(); }; row.append(b); }
    box.hidden = false; row.firstChild?.focus?.({ preventScroll: true });
  }
  const gift = (n) => n ? `<p class="task gift">+${progress.fmt(n)}</p>` : '';
  const taskLine = (s) => `<p class="task">${UNIT[s.goal[0]]} ${both(s.task)}</p>`;
  const pay = (n) => { if (n > 0) { progress.addWallet(n); coin(); onMoney(); } };
  function lines(id, list, then, extraLast = '', last = NEXT) {
    let i = 0;
    const next = () => { const end = i === list.length - 1; show(id, list[i++], [[end ? last : NEXT, end ? then : next]], end ? extraLast : ''); };
    next();
  }
  function close(after) { box.hidden = true; box.replaceChildren(); render(); after?.(); }
  // следующий человек сразу начинает говорить: история не обрывается на награде
  function advance(after) { S.step++; S.have = 0; S.seen = false; save(); S.step < CHAPTER.steps.length ? talk(after) : finale(after); }
  function finale(after) {
    const [id, line, sum] = CHAPTER[S.choice === 'lend' ? 'lend' : 'refuse'];
    show(id, line, [[sum ? TAKE : NEXT, () => {
      S.end = true; save(); pay(sum);
      show(CHAPTER.last[0], CHAPTER.last[1], [[GO, () => close(after)]], `<p class="task gift">🔑 ${both(CHAPTER.next)}</p>`);
    }]], gift(sum));
  }
  function talk(after) {
    onOpen?.();
    const s = step(); if (!s) { if (!S.end) finale(after); else close(after); return; }
    if (ready()) { show(s.who, s.done, [[TAKE, () => { pay(s.pay); advance(after); }]], gift(s.pay)); return; }
    if (s.choice) {
      show(s.who, s.say[0], s.choice.map((c, i) => [c.text, () => {
        if (c.cost && !progress.spend(c.cost)) return;
        S.choice = c.id; save(); onMoney(); show(s.who, c.reply, [[NEXT, () => advance(after)]]);
      }, i ? 'alt' : '', c.cost > progress.wallet]));
      return;
    }
    lines(s.who, s.say, () => { S.seen = true; save(); close(after); }, taskLine(s), GO);
  }
  function render() {
    const s = step();
    for (const c of cards) {
      c.hidden = S.end || !s && S.end; if (c.hidden) continue;
      const talkNow = fresh() || !s, id = s ? s.who : 'bolat';
      c.classList.toggle('ready', talkNow);
      const have = s?.goal ? Math.min(S.have, s.goal[1]) : 0, w = WHO[id];
      const text = talkNow ? (en ? 'has something to say' : 'саған айтары бар · хочет поговорить') : (en ? s.task[2] : s.task[0] + ' · ' + s.task[1]);
      c.innerHTML = `<img alt="" src="${img(id)}"><span><b>${esc(en ? w[1] : w[0])}</b><small>${esc(text)}</small>${s?.goal ? `<i><u style="width:${(have / s.goal[1] * 100).toFixed(0)}%"></u></i>` : ''}</span><em>${talkNow ? '💬' : `${have.toLocaleString('ru-RU')} / ${s.goal[1].toLocaleString('ru-RU')}`}</em>`;
    }
  }
  return {
    get open_() { return !box.hidden; },
    get waiting() { return fresh(); },
    talk,
    card(el) { el.classList.add('storyCard'); cards.push(el); el.addEventListener('click', (e) => { e.stopPropagation(); sound(); if (fresh() || !step()) talk(); else lines(step().who, step().say.slice(-1), () => close(), taskLine(step()), GO); }); render(); },
    // итоги забега: { deliveries, meters, earned }; true — цель шага выполнена
    report(run) {
      const s = step(); if (S.end || !s?.goal || !S.seen) return false;
      const before = S.have; S.have += Math.max(0, Math.floor(run[s.goal[0]] || 0)); save(); render();
      return before < s.goal[1] && S.have >= s.goal[1];
    },
    render,
    get debug() { return S; },
  };
}
