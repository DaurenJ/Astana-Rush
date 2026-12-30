// История: парень из аула приехал в Астану и начинает курьером. Главы: «Өз бөлмем», «Апама көмек», «Өз ісім».
// Шаг = разговор с человеком → цель в забегах → благодарность и награда. Хранится в 'astanaRush.story'.
// Забеги, доставки и экономику не меняет: только считает итоги и кладёт награду в кошелёк.
// Цели: deliveries, meters, earned — копятся; dash — метры за время с начала забега; places — разные места
// Астаны; clean — доставки подряд без столкновений; best — метры за один забег; rail — переезды; runDeliv — доставки за один забег.
import { lang } from './i18n.js';
import { progress } from './progress.js';

const KEY = 'astanaRush.story', en = lang === 'en';
const WHO = {
  serik: ['Серік аға', 'Serik', 'курьерлер бастығы\nстарший курьер', 'courier boss'],
  apa: ['Апам', 'Mum', 'ауылдан қоңырау\nзвонит из аула', 'calling from the village'],
  mum: ['Апам', 'Mum', 'Астанада қонақта\nв гостях в Астане', 'visiting Astana'],
  aje: ['Рәбиға әже', 'Grandma Rabiga', 'көрші әже\nбабушка-соседка', 'the neighbour'],
  bolat: ['Болат', 'Bolat', 'көрші жігіт\nсосед', 'the guy next door'],
  gulnar: ['Гүлнар апай', 'Gulnar', 'пәтер иесі\nхозяйка квартиры', 'the landlady'],
};
// [кто, казахский, русский, английский]
const ONE = {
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
  // чем кончается глава: по выбору игрока (первый вариант — если выбора почему-то нет)
  ends: { refuse: ['bolat', ['Көрші, ренжіген жоқпын. Кел, шай ішейік!', 'Сосед, я не в обиде. Заходи на чай!', 'No hard feelings, neighbour. Come in for tea!'], 0],
    lend: ['bolat', ['Көрші, міне қарызым! Сенгенің үшін үстіне 10 000 қостым.', 'Сосед, держи долг! И 10 000 сверху — за то, что поверил.', 'Neighbour, here’s what I owe! Plus 10,000 for trusting me.'], 15000] },
  last: ['apa', ['Өз бөлмең бар ма? Мақтанамын, ұлым!', 'У тебя своя комната? Горжусь тобой, сынок!', 'Your own room? I’m proud of you, son!']],
  next: ['2-бөлім ашылды · Апама көмек', 'Открыта глава 2 · Помочь маме', 'Chapter 2 unlocked · Helping Mum'], icon: '🔑',
};
const TWO = {
  title: ['2-бөлім · Апама көмек', 'Глава 2 · Помочь маме', 'Chapter 2 · Helping Mum'],
  steps: [
    { who: 'apa', say: [
      ['Балам, мен Астанаға шықтым! Пойыз жақында келеді.', 'Сынок, я еду в Астану! Поезд скоро прибудет.', 'Son, I’m on my way to Astana! The train arrives soon.'],
      ['Вокзалдан күтіп алшы, адасып қалмайын.', 'Встреть меня на вокзале, а то заблужусь.', 'Meet me at the station so I don’t get lost.']],
      after: 'mum', goal: ['dash', 900, 70], task: ['Пойызға үлгер · 70 секундта 900 м', 'Успей к поезду · 900 м за 70 секунд', 'Catch the train · 900 m in 70 seconds'], pay: 5000,
      done: ['Балам! Қалай өсіп кеткенсің! Үлгердің ғой.', 'Сынок! Как же ты вырос! Успел всё-таки.', 'Son! How you’ve grown! You made it.'] },
    { who: 'mum', say: [
      ['Бәйтеректі тек теледидардан көрдім. Қаланы көрсетші!', 'Байтерек я видела только по телевизору. Покажи мне город!', 'I’ve only seen Baiterek on TV. Show me the city!']],
      goal: ['places', 6], task: ['Апама 6 жерді көрсет', 'Покажи маме 6 мест Астаны', 'Show Mum 6 places in Astana'], pay: 8000,
      done: ['Қандай кең, қандай жарық! Ауылда бәріне айтып беремін.', 'Как просторно, как светло! Всем в ауле расскажу.', 'So wide, so bright! I’ll tell everyone back home.'] },
    { who: 'aje', say: [
      ['Апаң келді ме? Онда дастарқан жаямыз!', 'Мама приехала? Тогда накрываем дастархан!', 'Your mum is here? Then we’re laying the table!'],
      ['Бауырсақты екі үйге апарып берші. Тек құлама, шашылып қалады.', 'Отнеси баурсаки в два дома. Только не упади — рассыплются.', 'Take baursak to two homes. Just don’t fall or they’ll spill.']],
      goal: ['clean', 2], task: ['Соғылмай 2 тапсырыс жеткіз', '2 доставки подряд, ни во что не врезавшись', '2 deliveries in a row without a bump'], pay: 10000,
      done: ['Бәрі бүтін! Кел, шай ішейік.', 'Все целые! Идём пить чай.', 'Not one spilled! Come, let’s have tea.'] },
    { who: 'serik', say: [
      ['Бүгін кешке VIP тапсырыс бар, 12 000 теңге. Бірақ апаң ертең қайтады ғой…', 'Сегодня вечером VIP-заказ, 12 000 теңге. Но твоя мама завтра уезжает…', 'There’s a VIP order tonight, 12,000 tenge. But your mum leaves tomorrow…']],
      choice: [
        { id: 'mum', cost: 0, text: ['Апаммен боламын', 'Побуду с мамой', 'I’ll stay with Mum'], reply: ['Дұрыс. Ақша табылады, ана біреу.', 'Правильно. Деньги найдутся, а мама одна.', 'Right. Money comes and goes, you have one mum.'] },
        { id: 'work', cost: 0, pay: 12000, text: ['Тапсырысты аламын', 'Возьму заказ', 'I’ll take the order'], reply: ['Жарайды, міне ақшаң. Апаңа сәлем айт.', 'Ладно, вот деньги. Маме привет.', 'All right, here’s your money. Say hi to your mum.'] }] },
    { who: 'gulnar', say: [
      ['Апаң қайтады екен. Базардан әдемі камзол көрдім.', 'Слышала, мама уезжает. Я видела на базаре красивый камзол.', 'I hear your mum is leaving. I saw a lovely camisole at the bazaar.'],
      ['Қолдан тігілген. 50 000 теңге тұрады.', 'Ручная работа. Стоит 50 000 теңге.', 'Handmade. It costs 50,000 tenge.']],
      goal: ['earned', 50000], task: ['Апама камзолға ақша тап', 'Заработай маме на камзол', 'Earn a camisole for Mum'], pay: 15000,
      done: ['Міне, камзол! Апаң қуанады.', 'Вот камзол! Мама обрадуется.', 'Here’s the camisole! Your mum will love it.'] },
  ],
  ends: {
    work: ['mum', ['Жұмысың көп екенін түсінемін, балам. Саған шарф тоқыдым, тоңып қалма.', 'Понимаю, сынок, работы много. Связала тебе шарф, не мёрзни.', 'I know you work a lot, son. I knitted you a scarf, keep warm.'], 0, 'plain'],
    mum: ['mum', ['Сол кеш маған бәрінен қымбат, балам. Саған ою-өрнекті шарф тоқыдым.', 'Тот вечер мне дороже всего, сынок. Связала тебе шарф с орнаментом.', 'That evening means the most to me, son. I knitted you a scarf with ornaments.'], 0, 'oyu'] },
  gift: ['Апамның шарфы енді сенде', 'Мамин шарф теперь на тебе', 'You now wear Mum’s scarf'],
  last: ['mum', ['Камзолым қандай әдемі! Ауылға келіп тұр, күтемін.', 'Какой красивый камзол! Приезжай в аул, буду ждать.', 'What a beautiful camisole! Come visit the village, I’ll be waiting.']],
  next: ['3-бөлім ашылды · Өз ісім', 'Открыта глава 3 · Своё дело', 'Chapter 3 unlocked · My own business'], icon: '🧣',
};
const BOSS = ['Бастық, тапсырыс көбейді! Енді комиссия жоқ: әр тапсырыстан +10%.', 'Босс, заказов всё больше! И комиссии больше нет: +10% с каждого заказа.', 'Boss, orders keep growing! And no more commission: +10% on every order.'];
const BAG = ['Жаңа сөмке енді арқаңда', 'Новая сумка уже у тебя за спиной', 'Your new bag is on your back'];
const THREE = {
  title: ['3-бөлім · Өз ісім', 'Глава 3 · Своё дело', 'Chapter 3 · My own business'],
  steps: [
    { who: 'serik', say: [
      ['Ерлан, сен нағыз кәсіпқойсың. Өз ісіңді ашсаң қайтеді?', 'Ерлан, ты настоящий профи. Может, откроешь своё дело?', 'Erlan, you’re a real pro. Why not start your own business?'],
      ['Алдымен шыдамыңды көрсет: бір жүгіруде 2 000 метр.', 'Сначала покажи выносливость: 2 000 метров за один забег.', 'First show your stamina: 2,000 metres in one run.']],
      goal: ['best', 2000], task: ['Бір жүгіруде 2 000 м', '2 000 м за один забег', '2,000 m in one run'], pay: 10000,
      done: ['Міне, нағыз кәсіпкердің тынысы!', 'Вот это дыхание предпринимателя!', 'Now that’s an entrepreneur’s stamina!'] },
    { who: 'bolat', say: [
      ['Көрші, мені де ал! Бірге істейік.', 'Сосед, возьми и меня! Давай вместе.', 'Neighbour, take me too! Let’s do it together.'],
      ['Бірінші тапсырыс теміржолдың арғы жағында. Өте аламыз ба?', 'Первый заказ — за железной дорогой. Проскочим?', 'The first order is across the railway. Can we make it?']],
      goal: ['rail', 1], task: ['Теміржол өткелінен өт', 'Проскочи железнодорожный переезд', 'Get across the railway crossing'], pay: 10000,
      done: ['Өттік! Сенімен істеу қызық екен.', 'Проскочили! С тобой не скучно.', 'We made it! Never a dull moment with you.'] },
    { who: 'aje', say: [
      ['Айналайын, ісіңнің өз белгісі болсын. Қыран ба, тұлпар ма?', 'Айналайын, твоему делу нужен свой знак. Беркут или тұлпар?', 'Dear, your business needs its own sign. The eagle or the winged horse?']],
      choice: [
        { id: 'qyran', brand: true, cost: 0, text: ['🦅 Қыран', 'Беркут', 'The eagle'], reply: ['Қыран биіктен көреді. Жолың ашық болсын!', 'Беркут видит с высоты. Светлого пути!', 'The eagle sees from above. May your road be open!'] },
        { id: 'tulpar', brand: true, cost: 0, text: ['🐎 Тұлпар', 'Крылатый конь', 'The winged horse'], reply: ['Тұлпар шаршамайды. Жолың ашық болсын!', 'Тұлпар не знает усталости. Светлого пути!', 'The winged horse never tires. May your road be open!'] }] },
    { who: 'gulnar', say: [
      ['Кеңсеге жақсы орын бар. Айына 80 000 теңге.', 'Есть хорошее место под офис. 80 000 теңге в месяц.', 'I have a good place for an office. 80,000 tenge a month.']],
      goal: ['earned', 80000], task: ['Кеңсеге ақша тап', 'Заработай на офис', 'Earn the office rent'], pay: 25000,
      done: ['Кеңсе дайын. Маңдайшаңды іліп қой!', 'Офис готов. Вешай вывеску!', 'The office is ready. Hang up your sign!'] },
    { who: 'serik', say: [
      ['Бүгін бірінші жұмыс күнің. Клиенттер күтіп тұр!', 'Сегодня твой первый рабочий день. Клиенты ждут!', 'It’s your first day in business. Customers are waiting!']],
      goal: ['runDeliv', 3], task: ['Бір жүгіруде 3 тапсырыс жеткіз', '3 доставки за один забег', '3 deliveries in one run'], pay: 30000,
      done: ['Керемет! Енді сен менің бәсекелесімсің!', 'Отлично! Теперь ты мой конкурент!', 'Excellent! Now you’re my competitor!'] },
  ],
  ends: { qyran: ['bolat', BOSS, 0, '', true], tulpar: ['bolat', BOSS, 0, '', true] },
  gift: ['Өз ісің: әр тапсырыстан +10%', 'Своё дело: +10% с каждого заказа', 'Your own business: +10% on every order'],
  last: ['apa', ['Ісің құтты болсын, ұлым! Бүкіл ауыл сені мақтап жатыр.', 'Поздравляю с делом, сынок! Весь аул тобой гордится.', 'Congratulations on your business, son! The whole village is proud of you.']],
  next: ['4-бөлім жақында', 'Глава 4 скоро', 'Chapter 4 soon'], icon: '🏢',
};
const BOOK = [ONE, TWO, THREE];
const UNIT = { deliveries: '📦', meters: '🏃', earned: '💰', dash: '🚆', places: '📍', clean: '🥯', best: '🏃', rail: '🚂', runDeliv: '📦' };
// города-гости из загадок и мост — не места Астаны
const NOT_ASTANA = /^(LRT.*|ЕСІЛ|АСТАНА|АЛМАТЫ|ШЫМКЕНТ|ТАРАЗ|ТҮРКІСТАН|ҚАРАҒАНДЫ|КӨКШЕТАУ|БАЙҚОҢЫР|АТЫРАУ|АҚТАУ|АҚТӨБЕ|ПАВЛОДАР|СЕМЕЙ|ҚОСТАНАЙ|ҚОНАЕВ|ОРАЛ|ӨСКЕМЕН|ПЕТРОПАВЛ.*|ТАЛДЫҚОРҒАН|ЖЕЗҚАЗҒАН|ҚЫЗЫЛОРДА|ЕКІБАСТҰЗ)$/;

const blank = (ch) => ({ ch, step: 0, have: 0, seen: false, choice: '', end: false, pl: [], scarf: '', brand: '', boss: false });
let S = blank(0);
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* */ }
if (!BOOK[S.ch] || !(S.step >= 0 && S.step <= BOOK[S.ch].steps.length)) S = blank(0);
if (!Array.isArray(S.pl)) S.pl = [];
let CHAPTER = BOOK[S.ch];
// глава пройдена, а следующая уже написана — открываем её
function turnPage() { if (!S.end || !BOOK[S.ch + 1]) return; S = { ...blank(S.ch + 1), scarf: S.scarf, brand: S.brand, boss: S.boss }; CHAPTER = BOOK[S.ch]; }
turnPage();
// История выключена: игрок сразу бежит, без лиц, разговоров и целей на экране. Полученные шарф, сумка и +10 % остаются.
const ON = false;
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
#storyRun{position:absolute;left:50%;bottom:calc(12px + env(safe-area-inset-bottom) + var(--ar-tg-bottom,0px));z-index:4;transform:translateX(-50%);display:flex;align-items:center;gap:7px;max-width:86%;padding:4px 12px 4px 4px;border-radius:19px;background:#0a1f33c9;color:#fff;font-size:14px;font-weight:800;line-height:1.1;white-space:nowrap;pointer-events:none;transition:opacity .3s}
#storyRun[hidden]{display:none}#game:not(.menu) #storyRun.off{opacity:0}
#storyRun img{width:29px;height:29px;border-radius:50%;object-fit:cover;display:block}
#storyRun em{font-style:normal;color:#7df5c1}#storyRun.warn em{color:#ff9d8f}#storyRun.ok{background:#0f8a63}#storyRun.ok em{color:#fff}
#game.menu #storyRun{display:none}
/* внизу одновременно только одно: вопрос о городе важнее цели, шутка города — над ней */
#game:not(.menu):has(#quiz.show) #storyRun{opacity:0}
#game:has(#storyRun:not([hidden])) #cityMoment{bottom:calc(60px + env(safe-area-inset-bottom,0px) + var(--ar-tg-bottom,0px))}
@media(prefers-reduced-motion:reduce){#story .face{animation:none}}`;
const esc = (x) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const both = ([kk, ru, e]) => en ? esc(e) : `${esc(kk)}<small lang="ru">${esc(ru)}</small>`;
const who = (id) => { const w = WHO[id], [k, r] = w[2].split('\n'); return `${esc(en ? w[1] : w[0])}<small>${esc(en ? w[3] : k + ' · ' + r)}</small>`; };
const img = (id) => 'assets/story/' + (id === 'mum' ? 'apa' : id) + '.webp';
const NEXT = ['Әрі қарай', 'Дальше', 'Next'], GO = ['Кеттік!', 'Поехали!', 'Let’s go!'], TAKE = ['Рақмет!', 'Спасибо!', 'Thanks!'];

export function createStory(root, { sound, coin, onMoney, onOpen, onScarf, onBrand, onGoal }) {
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const box = document.createElement('div'); box.id = 'story'; box.hidden = true; root.append(box);
  for (const ev of ['pointerdown', 'touchstart', 'touchmove', 'touchend', 'click']) box.addEventListener(ev, (e) => e.stopPropagation());
  const cards = [];
  // маленькая строка внизу во время забега: кто просил и сколько осталось
  const chip = document.createElement('div'); chip.id = 'storyRun'; chip.hidden = true; root.append(chip);
  let L = null, chipText = '';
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
    const C = CHAPTER, [id, line, sum, scarf, boss] = C.ends[S.choice] || Object.values(C.ends)[0];
    show(id, line, [[sum || scarf || boss ? TAKE : NEXT, () => {
      S.end = true; if (scarf) S.scarf = scarf; if (boss) { S.boss = true; coin(); } save(); pay(sum);
      if (scarf) { coin(); onScarf?.(scarf); }
      show(C.last[0], C.last[1], [[GO, () => { turnPage(); save(); close(after); }]], `<p class="task gift">${C.icon} ${both(C.next)}</p>`);
    }]], scarf ? `<p class="task gift">🧣 ${both(C.gift)}</p>` : boss ? `<p class="task gift">💼 ${both(C.gift)}</p>` : gift(sum));
  }
  function talk(after) {
    onOpen?.();
    const s = step(); if (!s) { if (!S.end) finale(after); else close(after); return; }
    if (ready()) { show(s.after || s.who, s.done, [[TAKE, () => { pay(s.pay); advance(after); }]], gift(s.pay)); return; }
    if (s.choice) {
      show(s.who, s.say[0], s.choice.map((c, i) => [c.text, () => {
        if (c.cost && !progress.spend(c.cost)) return;
        S.choice = c.id; if (c.brand) { S.brand = c.id; coin(); onBrand?.(c.id); } save(); onMoney(); show(s.who, c.reply, [[c.pay || c.brand ? TAKE : NEXT, () => { pay(c.pay || 0); advance(after); }]], c.brand ? `<p class="task gift">🎒 ${both(BAG)}</p>` : gift(c.pay));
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
    get waiting() { return ON && fresh(); },
    talk,
    card(el) { if (!ON) { el.hidden = true; el.style.display = 'none'; return; } el.classList.add('storyCard'); cards.push(el); el.addEventListener('click', (e) => { e.stopPropagation(); sound(); if (fresh() || !step()) talk(); else lines(step().who, step().say.slice(-1), () => close(), taskLine(step()), GO); }); render(); },
    // итоги забега: { deliveries, meters, earned }; true — цель шага выполнена
    report(run) {
      if (!ON) return false;
      const s = step(); if (S.end || !s?.goal || !S.seen) return false;
      const before = S.have, [kind] = s.goal;
      if (kind === 'places') S.have = S.pl.length;
      else if (kind === 'dash' || kind === 'clean') S.have = Math.max(S.have, L ? Math.floor(L[kind]) : 0);
      else if (kind === 'best') S.have = Math.max(S.have, Math.floor(run.meters || 0));
      else if (kind === 'runDeliv') S.have = Math.max(S.have, run.deliveries || 0);
      else if (kind === 'rail') S.have += L ? L.rail : 0;
      else S.have += Math.max(0, Math.floor(run[kind] || 0));
      L = null; chip.hidden = true; save(); render();
      return before < s.goal[1] && S.have >= s.goal[1];
    },
    begin() { L = { t: 0, dash: 0, clean: 0, rail: 0, row: 0, n: 0, bumped: false, told: false }; chipText = ''; chip.hidden = true; },
    // каждый кадр забега: { dt, d, deliveries, earned, place, bump }
    live(r) {
      const s = step(); if (!ON || !L || S.end || !s?.goal || !S.seen) { chip.hidden = true; return; }
      const [kind, need, limit] = s.goal; let have = 0, text = '', warn = false, off = false;
      L.t += r.dt;
      if (r.deliveries > L.n) { L.row += r.deliveries - L.n; L.n = r.deliveries; L.clean = Math.max(L.clean, L.row); }
      if (r.bump) L.row = 0;
      if (kind === 'dash') {
        if (L.t <= limit) L.dash = Math.min(need, r.d);
        have = Math.max(L.dash, S.have >= need ? need : 0);
        const left = Math.ceil(limit - L.t);
        warn = left <= 15; off = left < -3 && have < need;
        text = left > 0 ? `${left} ${en ? 's' : 'с'} · ${Math.floor(have)} / ${need}` : en ? 'Too late · next run' : 'Кешіктің · в следующий раз';
      } else if (kind === 'places') {
        if (r.place && !NOT_ASTANA.test(r.place) && !S.pl.includes(r.place) && S.pl.length < need) { S.pl.push(r.place); save(); }
        have = S.pl.length;
      } else if (kind === 'clean') have = L.clean >= need || S.have >= need ? need : L.row;
      else if (kind === 'best') have = S.have >= need ? need : r.d;
      else if (kind === 'runDeliv') have = S.have >= need ? need : r.deliveries;
      else if (kind === 'rail') have = S.have + L.rail;
      else have = S.have + (kind === 'meters' ? r.d : r[kind]);
      const done = have >= need;
      if (done && !L.told) { L.told = true; L.at = L.t; onGoal?.(en ? WHO[s.who][1] : WHO[s.who][0]); }
      if (done) { text = en ? 'Done!' : 'Орындалды! · Готово'; off = L.t - L.at > 4; warn = false; }
      const step10 = kind === 'meters' || kind === 'best' ? 10 : kind === 'earned' ? 50 : 1, shown = Math.floor(have / step10) * step10;
      text ||= `${shown.toLocaleString('ru-RU')} / ${need.toLocaleString('ru-RU')}`;
      const key = text + warn + off + done + s.who; if (key === chipText) return; chipText = key;
      if (chip.dataset.who !== s.who) { chip.dataset.who = s.who; chip.innerHTML = `<img alt="" src="${img(s.who)}"><span></span>`; }
      chip.lastChild.innerHTML = `${UNIT[kind]} <em>${esc(text)}</em>`;
      chip.className = (warn ? 'warn ' : '') + (done ? 'ok ' : '') + (off ? 'off' : ''); chip.hidden = false;
    },
    get scarf() { return S.scarf; }, get brand() { return S.brand; }, get boss() { return S.boss === true; },
    // проскочил переезд; wantsRail — задание ждёт переезда, пусть появится скорее
    railPassed() { if (L) L.rail++; },
    get wantsRail() { return ON && !S.end && S.seen && step()?.goal?.[0] === 'rail' && !ready(); },
    render,
    get debug() { return S; },
  };
}
