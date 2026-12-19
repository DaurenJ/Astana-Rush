import { platform } from './platform.js';
// Звуки: записи из ElevenLabs (assets/sfx, tools/sfx.py); пока файл не загрузился
// или если его нет — тот же звук синтезируется Web Audio, как раньше.
// Музыка — домбра (щипковые струны по алгоритму Карплуса–Стронга),
// ритм галопа 6/8 как в кюе, бурдон на квинту и мягкий барабан.
// Браузер разрешает звук только после касания/клика — вызываем unlock().

const KEY = 'astanaRush.sound';
// фоновая музыка выключена — остаются только звуки (поставить true, чтобы вернуть домбру)
const MUSIC = false;
let nextHorn = 0;
function allowHorn(){
  if (!ctx || ctx.currentTime < nextHorn) return false;
  nextHorn = ctx.currentTime + 16;
  return true;
}
let ctx = null, master, musicBus, sfxBus, comp;
let enabled = true;
try { enabled = localStorage.getItem(KEY) !== 'off'; } catch { /* */ }

// ---------- ноты ----------
const A4 = 440;
const hz = (semi) => A4 * Math.pow(2, semi / 12);      // полутона от A4
// лад: ре-дорийский / минорная пентатоника — звучит «по-степному»
const D3 = -19, NOTE = { D3, E3: -17, F3: -16, G3: -14, A3: -12, C4: -9, D4: -7, E4: -5, F4: -4, G4: -2, A4: 0, C5: 3, D5: 5 };

const pluckCache = new Map();
// струна домбры: короткий шумовой импульс в линии задержки с затуханием
function pluckBuffer(freq, dur = 1.1, bright = 0.5) {
  const key = freq.toFixed(1) + bright;
  if (pluckCache.has(key)) return pluckCache.get(key);
  const sr = ctx.sampleRate, n = Math.floor(sr * dur);
  const buf = ctx.createBuffer(1, n, sr);
  const out = buf.getChannelData(0);
  const N = Math.max(2, Math.round(sr / freq));
  const line = new Float32Array(N);
  for (let i = 0; i < N; i++) line[i] = (Math.random() * 2 - 1) * (1 - bright * 0.5) + (i < N / 2 ? bright : -bright) * 0.5;
  let idx = 0, prev = 0;
  const damp = 0.996 - 0.004 * (1 - bright);
  for (let i = 0; i < n; i++) {
    const cur = line[idx];
    const nxt = line[(idx + 1) % N];
    const v = damp * (cur + nxt) * 0.5;
    line[idx] = v;
    out[i] = cur * 0.8 + prev * 0.2;        // лёгкое сглаживание — «деревянный» тембр
    prev = cur;
    idx = (idx + 1) % N;
  }
  // мягкая атака, чтобы не щёлкало
  for (let i = 0; i < 64 && i < n; i++) out[i] *= i / 64;
  pluckCache.set(key, buf);
  return buf;
}

function playBuf(buf, t, vol, bus, rate = 1, pan = 0) {
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.playbackRate.value = rate;
  const g = ctx.createGain();
  g.gain.value = vol;
  let node = g;
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
  s.connect(g);
  node.connect(bus);
  s.start(t);
  return s;
}

function tone(freq, t, dur, { type = 'sine', vol = 0.3, to = null, attack = 0.005, bus = sfxBus } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus);
  o.start(t); o.stop(t + dur + 0.02);
}

let noiseBuf = null;
function noise(t, dur, { vol = 0.3, freq = 1200, q = 0.8, type = 'bandpass', to = null, bus = sfxBus } = {}) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

// ---------- музыка ----------
// Такт 6/8: «та-да-та та-да-та» — галоп. Мелодия на 8 тактов + бурдон D–A.
const MELODY = [
  // [доля в такте (0..5), нота] по тактам
  [[0, 'A4'], [2, 'G4'], [3, 'A4'], [5, 'C5']],
  [[0, 'A4'], [2, 'G4'], [3, 'F4'], [4, 'E4']],
  [[0, 'D4'], [2, 'E4'], [3, 'F4'], [5, 'G4']],
  [[0, 'A4'], [3, 'A4'], [4, 'G4'], [5, 'F4']],
  [[0, 'D5'], [2, 'C5'], [3, 'A4'], [5, 'G4']],
  [[0, 'A4'], [2, 'G4'], [3, 'F4'], [5, 'G4']],
  [[0, 'E4'], [2, 'F4'], [3, 'E4'], [4, 'D4']],
  [[0, 'D4'], [3, 'A3'], [5, 'C4']],
];
let mode = 'off', tempo = 104, nextBeat = 0, beat = 0, timer = null;

function scheduleBeat(t) {
  const bar = Math.floor(beat / 6) % MELODY.length, pos = beat % 6;
  const calm = mode === 'menu';
  // бурдон: нижняя струна D и верхняя A — «удар» по обеим, как на домбре
  if (pos === 0 || pos === 3 || (!calm && (pos === 2 || pos === 5))) {
    const v = pos === 0 ? 0.32 : 0.2;
    playBuf(pluckBuffer(hz(NOTE.D3), 0.9, 0.35), t, v * (calm ? 0.7 : 1), musicBus, 1, -0.15);
    playBuf(pluckBuffer(hz(NOTE.A3), 0.9, 0.35), t + 0.012, v * 0.8 * (calm ? 0.7 : 1), musicBus, 1, 0.15);
  }
  // мелодия (на старте — через такт)
  if (!calm || bar % 2 === 0) {
    for (const [p, n] of MELODY[bar]) {
      if (p === pos) playBuf(pluckBuffer(hz(NOTE[n]), 1.1, 0.6), t + 0.006, calm ? 0.22 : 0.3, musicBus, 1, 0.05);
    }
  }
  // барабан (дауылпаз): низкий удар на 1 и 4, тихий на 6
  if (!calm) {
    if (pos === 0 || pos === 3) tone(95, t, 0.22, { vol: pos === 0 ? 0.42 : 0.28, to: 48, bus: musicBus });
    if (pos === 5) noise(t, 0.05, { vol: 0.06, freq: 2500, bus: musicBus });
  }
  beat++;
}

function tick() {
  if (!ctx || ctx.state !== 'running' || mode === 'off') return;
  // темп — в четвертях с точкой (6/8), одна доля такта — восьмая
  const spb = 60 / (mode === 'menu' ? 92 : tempo) / 3;
  // При торможении вкладки пропускаем старые доли, не создаём тысячи AudioNodes.
  if (nextBeat < ctx.currentTime - 0.25) {
    const missed = Math.max(0, Math.ceil((ctx.currentTime - nextBeat) / spb));
    beat = (beat + missed) % (MELODY.length * 6);
    nextBeat = ctx.currentTime + 0.02;
  }
  for (let i=0; i<8 && nextBeat < ctx.currentTime + 0.12; i++) {
    scheduleBeat(nextBeat);
    nextBeat += spb;
  }
}

// ---------- записи (ElevenLabs) ----------
const SFX = ['energyDrink', 'energyJump', 'scooterLoop', 'step1', 'step2', 'step3', 'coin', 'jump', 'land', 'slide', 'lane', 'horn', 'hornBus', 'sms', 'wind', 'shutter',
  'flutter', 'weddingHorn', 'siren', 'whistle', 'scooterOn', 'scooterOff', 'bonk', 'crash', 'delivery', 'tick', 'timeUp', 'record', 'click'];
// громкость каждого звука в общем миксе (шаги — фоном, сигналы — заметно)
const GAIN = { energyDrink: 0.75, energyJump: 0.6, scooterLoop: 0.24, step1: 0.22, step2: 0.22, step3: 0.22, coin: 0.5, jump: 0.35, land: 0.35, slide: 0.45, lane: 0.25, horn: 0.36, hornBus: 0.4,
  sms: 0.55, wind: 0.55, shutter: 0.5, flutter: 0.55, weddingHorn: 0.32, siren: 0.4, whistle: 0.5, scooterOn: 0.55, scooterOff: 0.5,
  bonk: 0.6, crash: 0.7, delivery: 0.7, tick: 0.35, timeUp: 0.6, record: 0.7, click: 0.4 };
const bufs = {};
function loadSfx() {
  for (const n of SFX) {
    fetch(`assets/sfx/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((a) => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no)))      // колбэк-форма — для старого Safari
      .then((b) => { bufs[n] = b; }).catch(() => { /* останется синтез */ });
  }
}
// проиграть запись; false — если её нет (тогда звучит синтез)
function sample(name, vol = 1, rate = 1, when = 0) {
  const b = bufs[name];
  if (!b) return false;
  const src = ctx.createBufferSource();
  src.buffer = b; src.playbackRate.value = rate;
  const g = ctx.createGain(); g.gain.value = vol * (GAIN[name] ?? 0.5);
  src.connect(g); g.connect(sfxBus);
  src.start(ctx.currentTime + when);
  return true;
}
const vary = (k = 0.06) => 1 + (Math.random() * 2 - 1) * k;
// езда на самокате: петля гула мотора и колёс, высота тона — от скорости
let ride = null;
function rideSet(on, k) {
  if (!ctx) return;
  if (on && !ride && bufs.scooterLoop) {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = bufs.scooterLoop; src.loop = true;
    src.loopStart = 0.03; src.loopEnd = bufs.scooterLoop.duration - 0.03;   // без пауз кодировщика на шве
    g.gain.value = 0; g.gain.setTargetAtTime(GAIN.scooterLoop, ctx.currentTime, 0.08);
    src.connect(g); g.connect(sfxBus); src.start();
    ride = { src, g, lastRate:-Infinity };
  } else if (!on && ride) {
    const r = ride; ride = null;
    r.g.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    r.src.stop(ctx.currentTime + 0.6);
  }
  if (ride && k !== undefined && ctx.currentTime-ride.lastRate>=.1) {
    ride.lastRate=ctx.currentTime;
    ride.src.playbackRate.setTargetAtTime(0.85 + 0.35 * k,ctx.currentTime,.2);
  }
}

// Два тихих непрерывных слоя, без новых сетевых ресурсов.
let ambience=null;
function ambientSet(on,speed=0,night=false,winter=false,rail=false,rain=false,yard=false,jam=false){
  if(!ctx)return;
  if(!on && !ambience)return;
  if(!ambience){
    const b=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
    const d=b.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    const src=ctx.createBufferSource();src.buffer=b;src.loop=true;
    const layers=['lowpass','bandpass','highpass'].map(type=>{
      const f=ctx.createBiquadFilter(),g=ctx.createGain();
      f.type=type;f.Q.value=.6;g.gain.value=0;
      src.connect(f);f.connect(g);g.connect(sfxBus);return {f,g};
    });
    src.start();ambience={src,layers,last:0};
  }
  const now=ctx.currentTime;
  if(ambience.active===on && (!on || now-ambience.last<.2))return;
  ambience.active=on;
  ambience.last=now;
  const [traffic,wind,drizzle]=ambience.layers;
  drizzle.f.frequency.setTargetAtTime(3400,now,.2);
  drizzle.g.gain.setTargetAtTime(on&&rain ? .026 : 0,now,.4);
  traffic.f.frequency.setTargetAtTime(rail?360:jam?285:yard?155:220,now,.3);
  wind.f.frequency.setTargetAtTime(winter?680:950,now,.3);
  traffic.g.gain.setTargetAtTime(on?((night ? .035 : .075)+(rail ? .025:0)+(jam ? .028:0))*(yard ? .45:1):0,now,.35);
  wind.g.gain.setTargetAtTime(on?(winter?.075:.035)+Math.min(24,Math.max(0,speed))*.002:0,now,.35);
}

// ---------- публичное ----------
export const audio = {
  get enabled() { return enabled; },

  // первое касание/клик: создать звук
  unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      comp = ctx.createDynamicsCompressor();
      master = ctx.createGain();
      master.gain.value = enabled ? 0.9 : 0;
      musicBus = ctx.createGain(); musicBus.gain.value = 0.55;
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8;
      musicBus.connect(master); sfxBus.connect(master);
      master.connect(comp); comp.connect(ctx.destination);
      if (MUSIC) timer = setInterval(tick, 25);
      loadSfx();
    }
    if (ctx.state === 'suspended' && !platform.blocked) ctx.resume().catch(() => {});
  },

  setEnabled(on) {
    enabled = on;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* */ }
    if (master) master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.05);
  },

  // 'menu' | 'run' | 'off'
  music(m) {
    if (!MUSIC) m = 'off';
    if (!ctx) { mode = m; return; }
    if (m === mode) return;
    if (mode === 'off' && m !== 'off') { nextBeat = ctx.currentTime + 0.05; beat = 0; }
    mode = m;
  },
  // темп растёт вместе со скоростью бега
  ambient(on,speed,night,winter,rail,rain,yard,jam) { ambientSet(on,speed,night,winter,rail,rain,yard,jam); },
  setTempo(speed) { tempo = 104 + Math.max(0, speed - 11) * 1.8; },

  suspend(on) { if (ctx && ctx.state !== 'closed') (on || platform.blocked ? ctx.suspend() : ctx.resume()).catch(() => {}); },

  // самокат: on — едет (k 0..1 — насколько быстро), off — слез
  ride(on, k) { rideSet(on, k); },
  // RUSH ENERGY: открыл банку и выпил; высокий прыжок
  energyDrink() { if (!ctx) return; if (!sample('energyDrink')) this.scooterOn(); },
  energyJump() { if (!ctx) return; if (!sample('energyJump', 1, vary())) this.jump(); },
  get riding() { return !!ride; },

  // ---------- эффекты ----------
  step(vol = 1) {
    if (!ctx) return;
    if (sample('step' + (1 + ((Math.random() * 3) | 0)), vol, vary(0.08))) return;
    const t = ctx.currentTime;
    noise(t, 0.06, { vol: 0.09 * vol, freq: 420 + Math.random() * 120, q: 1.2, type: 'lowpass' });
  },
  coin(streak = 0) {
    if (!ctx) return;
    if (sample('coin', 1, Math.pow(2, Math.min(streak, 8) / 24))) return;
    const t = ctx.currentTime, up = Math.min(streak, 8);
    tone(hz(14 + up), t, 0.09, { type: 'triangle', vol: 0.22 });
    tone(hz(19 + up), t + 0.06, 0.22, { type: 'triangle', vol: 0.2 });
  },
  jump() {
    if (!ctx) return;
    if (sample('jump', 1, vary())) return;
    const t = ctx.currentTime;
    noise(t, 0.22, { vol: 0.12, freq: 600, to: 2400, q: 0.7 });
    tone(220, t, 0.16, { type: 'sine', vol: 0.08, to: 420 });
  },
  land() {
    if (!ctx) return;
    if (sample('land', 1, vary())) return;
    const t = ctx.currentTime;
    tone(140, t, 0.12, { vol: 0.25, to: 70 });
    noise(t, 0.08, { vol: 0.12, freq: 500, type: 'lowpass' });
  },
  slide() {
    if (!ctx) return;
    if (sample('slide', 1, vary())) return;
    noise(ctx.currentTime, 0.45, { vol: 0.16, freq: 1800, to: 600, q: 0.6 });
  },
  lane() {
    if (!ctx) return;
    if (sample('lane', 1, vary(0.1))) return;
    noise(ctx.currentTime, 0.12, { vol: 0.06, freq: 900, to: 1800, q: 0.9 });
  },
  horn(big = false) {
    if (!allowHorn()) return;
    if (sample(big ? 'hornBus' : 'horn', 1, vary(0.04))) return;
    const t = ctx.currentTime, base = big ? 196 : 370;
    for (const f of [base, base * 1.26]) tone(f, t, big ? .35 : .22, { type:'square', vol:.03, attack:.02 });
  },
  // SMS на телефон: два коротких «дзынь»
  sms() {
    if (!ctx) return;
    if (sample('sms') && sample('sms', 1, 1, 0.45)) return;
    const t = ctx.currentTime;
    tone(hz(19), t, 0.09, { type: 'sine', vol: 0.18 });
    tone(hz(24), t + 0.12, 0.14, { type: 'sine', vol: 0.18 });
    tone(hz(19), t + 0.45, 0.09, { type: 'sine', vol: 0.18 });
    tone(hz(24), t + 0.57, 0.14, { type: 'sine', vol: 0.18 });
  },
  // порыв ветра: шум, нарастает и уходит, фильтр «завывает»
  wind(dur = 1.2) {
    if (!ctx) return;
    if (sample('wind', 1, vary(0.05))) return;
    const t = ctx.currentTime;
    noise(t, dur, { vol: 0.16, freq: 380, q: 1.6, type: 'bandpass', to: 900 });
    noise(t + dur * 0.3, dur * 0.7, { vol: 0.08, freq: 1400, q: 3, type: 'bandpass', to: 600 });
  },
  // затвор фотокамеры «Сергек»
  shutter() {
    if (!ctx) return;
    if (sample('shutter')) return;
    const t = ctx.currentTime;
    noise(t, 0.04, { vol: 0.3, freq: 3500, q: 1, type: 'highpass' });
    noise(t + 0.07, 0.05, { vol: 0.25, freq: 2500, q: 1, type: 'highpass' });
    tone(1800, t + 0.15, 0.12, { type: 'square', vol: 0.04 });
  },
  // голуби взлетели: хлопанье крыльев
  flutter() {
    if (!ctx) return;
    if (sample('flutter')) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 14; i++) noise(t + i * 0.045 + Math.random() * 0.02, 0.035, { vol: 0.12, freq: 700 + Math.random() * 600, q: 1.2 });
  },
  // той: кортеж сигналит «та-та-та»
  weddingHorn() {
    if (!allowHorn()) return;
    if (sample('weddingHorn')) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 3; i++) for (const f of [330, 415]) tone(f, t + i * 0.22, 0.16, { type: 'square', vol: 0.026, attack: 0.01 });
  },
  // сирена кортежа: «вой» вверх-вниз
  siren(dur = 4) {
    if (!ctx) return;
    if (sample('siren')) return;
    const t = ctx.currentTime;
    for (let i = 0; i < dur / 0.5; i++) {
      tone(620, t + i * 0.5, 0.25, { type: 'sawtooth', vol: 0.035, to: 980, attack: 0.02 });
      tone(980, t + i * 0.5 + 0.25, 0.25, { type: 'sawtooth', vol: 0.035, to: 620, attack: 0.02 });
    }
  },
  // свисток инспектора: две трели
  whistle() {
    if (!ctx) return;
    if (sample('whistle')) return;
    const t = ctx.currentTime;
    for (const [t0, len] of [[0, 0.32], [0.42, 0.55]]) {
      for (let k = 0; k < len / 0.04; k++) tone(k % 2 ? 2650 : 3050, t + t0 + k * 0.04, 0.045, { type: 'sine', vol: 0.07, attack: 0.003 });
    }
  },
  // скутер: подобрал — электрический разгон, кончился — затихание
  scooterOn() {
    if (!ctx) return;
    if (sample('scooterOn')) return;
    const t = ctx.currentTime;
    tone(260, t, 0.5, { type: 'sawtooth', vol: 0.05, to: 900 });
    tone(hz(19), t + 0.1, 0.25, { type: 'triangle', vol: 0.15 });
    tone(hz(26), t + 0.22, 0.35, { type: 'triangle', vol: 0.13 });
  },
  scooterOff() {
    if (!ctx) return;
    if (sample('scooterOff')) return;
    const t = ctx.currentTime;
    tone(700, t, 0.45, { type: 'sawtooth', vol: 0.045, to: 180 });
  },
  bonk() {
    if (!ctx) return;
    if (sample('bonk', 1, vary())) return;
    const t = ctx.currentTime;
    tone(300, t, 0.18, { type: 'triangle', vol: 0.25, to: 160 });
    noise(t, 0.1, { vol: 0.15, freq: 800 });
  },
  crash() {
    if (!ctx) return;
    if (sample('crash')) { this.music('off'); return; }
    const t = ctx.currentTime;
    tone(110, t, 0.5, { vol: 0.5, to: 40 });
    noise(t, 0.45, { vol: 0.4, freq: 1500, to: 300, q: 0.5 });
    noise(t + 0.03, 0.3, { vol: 0.15, freq: 5000, q: 2 }); // «звяк»
    this.music('off');
  },
  delivery() {
    if (!ctx) return;
    if (sample('delivery')) return;
    const t = ctx.currentTime;
    // домбровый «перебор» вверх и колокольчик
    ['D4', 'F4', 'A4', 'D5'].forEach((n, i) => playBuf(pluckBuffer(hz(NOTE[n]), 1.1, 0.7), t + i * 0.07, 0.4, sfxBus));
    tone(hz(17), t + 0.3, 0.6, { type: 'sine', vol: 0.15 });
    tone(hz(24), t + 0.3, 0.5, { type: 'sine', vol: 0.08 });
  },
  tickLow() {
    if (!ctx) return;
    if (sample('tick')) return;
    tone(1200, ctx.currentTime, 0.05, { type: 'square', vol: 0.05 });
  },
  timeUp() {
    if (!ctx) return;
    if (sample('timeUp')) { this.music('off'); return; }
    const t = ctx.currentTime;
    tone(440, t, 0.35, { type: 'sawtooth', vol: 0.12, to: 330 });
    tone(330, t + 0.35, 0.6, { type: 'sawtooth', vol: 0.12, to: 196 });
    this.music('off');
  },
  record() {
    if (!ctx) return;
    if (sample('record', 1, 1, 0.15)) return;
    const t = ctx.currentTime;
    ['D4', 'A4', 'D5', 'F4', 'A4', 'D5'].forEach((n, i) => playBuf(pluckBuffer(hz(NOTE[n]), 1.1, 0.75), t + 0.2 + i * 0.1, 0.45, sfxBus));
    tone(hz(5), t + 0.8, 0.9, { type: 'triangle', vol: 0.16 });
    tone(hz(9), t + 0.8, 0.9, { type: 'triangle', vol: 0.12 });
  },
  // для проверки: уровень сигнала на выходе за последние ~50 мс
  level() {
    if (!ctx) return null;
    if (!this._an) { this._an = ctx.createAnalyser(); this._an.fftSize = 2048; comp.connect(this._an); }
    const d = new Float32Array(this._an.fftSize);
    this._an.getFloatTimeDomainData(d);
    let peak = 0, sum = 0;
    for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
    return { state: ctx.state, peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4), nan: d.some((v) => Number.isNaN(v)) };
  },
  click() {
    if (!ctx) return;
    if (sample('click')) return;
    tone(880, ctx.currentTime, 0.06, { type: 'triangle', vol: 0.12 });
  },
};
