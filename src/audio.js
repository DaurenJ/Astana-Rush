// Game effects. Background music and continuous street noise are disabled.
import { MOTION_PCM, MOTION_SAMPLE_RATE } from "./motion-sfx.js";
const KEY = 'astanaRush.sound';
let nextHorn = 0;
function allowHorn(){
  if (!ctx || ctx.currentTime < nextHorn) return false;
  nextHorn = ctx.currentTime + 5;
  return true;
}
let ctx = null, master, sfxBus, comp;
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
  o.onended=()=>{o.disconnect();g.disconnect();};
  o.start(t); o.stop(t + dur + 0.02);
}

// Short mono Foley buffers. Render each variation once, then play one source per action.
const movementClips = new Map();
let strideIndex = 0;
function movement(key, volume, rate = 1) {
  if (!ctx || paused || !enabled) return;
  let clip = movementClips.get(key);
  if (!clip && Object.hasOwn(MOTION_PCM, key)) {
    // Decode once per recording, without loading or decoding files during play.
    const bytes = atob(MOTION_PCM[key]);
    clip = ctx.createBuffer(1, bytes.length / 2, MOTION_SAMPLE_RATE);
    const data = clip.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const pcm = bytes.charCodeAt(i*2) | (bytes.charCodeAt(i*2+1) << 8);
      data[i] = (pcm >= 32768 ? pcm - 65536 : pcm) / 32768;
    }
    movementClips.set(key, clip);
  }
  if (!clip) {
    const sr = 24000;
    const boost = key === 'boost', lift = boost || key === 'jump';
    const land = key === 'land', turn = key === 'turn';
    const duration = boost ? .39 : lift ? .265 : turn ? .145 : land ? .19 : .135;
    clip = ctx.createBuffer(1, Math.ceil(duration * sr), sr);
    const data = clip.getChannelData(0);
    const pitch = [1, .89, 1.07, .95][key] ?? (land ? .79 : 1);
    const roll = land ? .032 : lift ? .019 : .022 * pitch;
    let low = 0, mid = 0, high = 0, phase = 0, peak = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr, u = t / duration;
      const white = Math.random() * 2 - 1;
      low += .063 * pitch * (white - low);
      mid += .23 * pitch * (white - mid);
      high += .57 * (white - high);
      // Heel impact followed by a quieter forefoot contact.
      const heel = Math.min(1,t/.003) * Math.exp(-t/(land ? .041 : .023));
      const toe = t < roll ? 0 : Math.min(1,(t-roll)/.005) * Math.exp(-(t-roll)/.023);
      phase += 2*Math.PI * pitch * (126 + 135*Math.exp(-t/.012)) / sr;
      const body = .48*Math.sin(phase) + .21*Math.sin(phase*2.28) + low;
      let sample = turn ? 0 : body*(heel + .46*toe) + (mid-low)*(.81*heel + toe);
      sample += (high-mid)*(.19*heel + .39*toe);
      // Cloth and air movement swell after push-off and taper to silence.
      if (lift || turn) {
        const sweep = Math.sin(Math.PI*Math.pow(u,.70)) ** 2;
        sample += sweep*((mid-low)*.86 + (high-mid)*(.12 + u*(boost ? .95 : .38)));
      }
      data[i] = sample * Math.min(1,(duration-t)/.012);
      peak = Math.max(peak, Math.abs(data[i]));
    }
    for (let i=0; i<data.length; i++) data[i] /= Math.max(.01,peak);
    movementClips.set(key, clip);
  }
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  source.buffer = clip;
  source.playbackRate.value = rate;
  gain.gain.value = volume;
  source.connect(gain); gain.connect(sfxBus);
  source.onended=()=>{source.disconnect();gain.disconnect();};
  source.start();
}

let noiseBuf = null;
function noise(t, dur, { scrape = false, vol = 0.3, freq = 1200, q = 0.8, type = 'bandpass', to = null, bus = sfxBus } = {}) {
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
  if (scrape) {
    // Contact, sustained friction, then release as the courier slows down.
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * .55, t + .045);
    g.gain.linearRampToValueAtTime(vol, t + .17);
    g.gain.linearRampToValueAtTime(vol * .42, t + .28);
    g.gain.linearRampToValueAtTime(0, t + dur);
  } else {
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  s.connect(f); f.connect(g); g.connect(bus);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

let paused=false;
let carBuffer = null;
// Auto24 by ArttuSal (CC0), one-second excerpt, https://freesound.org/s/773809/
async function loadCarPass() {
  try {
    const response = await fetch(new URL('../Single-Car-1s.mp3', import.meta.url));
    if (response.ok) carBuffer = await ctx.decodeAudioData(await response.arrayBuffer());
  } catch { /* Optional sound: never block gameplay. */ }
}

// Quiet synthetic motor hum; fade and disconnect every completed ride.
let ride = null;
function rideSet(on, k) {
  if (!ctx) return;
  if (on && !ride) {
    const src = ctx.createOscillator(), g = ctx.createGain(), filter = ctx.createBiquadFilter();
    src.type = 'triangle'; src.frequency.value = 84;
    filter.type='lowpass';filter.frequency.value=260;filter.Q.value=.5;
    src.connect(filter);filter.connect(g);g.connect(sfxBus);
    g.gain.value=0;g.gain.setTargetAtTime(.034,ctx.currentTime,.08);
    src.start();ride={src,g,filter,lastRate:-Infinity};
  } else if (!on && ride) {
    const r=ride;ride=null;
    r.g.gain.setTargetAtTime(0,ctx.currentTime,.08);
    r.src.onended=()=>{r.src.disconnect();r.filter.disconnect();r.g.disconnect();};
    r.src.stop(ctx.currentTime+.45);
  }
  if(ride && k!==undefined && ctx.currentTime-ride.lastRate>=.1){
    ride.lastRate=ctx.currentTime;
    ride.src.frequency.setTargetAtTime(78+38*Math.max(0,Math.min(1,k)),ctx.currentTime,.2);
  }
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
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8;
      sfxBus.connect(master);
      master.connect(comp); comp.connect(ctx.destination);
      loadCarPass();
    }
    if (ctx.state === 'suspended' && !paused && !document.hidden) ctx.resume().catch(() => {});
  },

  setEnabled(on) {
    enabled = on;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* */ }
    if (master) master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.05);
  },

  // Reserved lifecycle hook for a future user-supplied soundtrack.
  music() {},
  suspend(on) { paused=!!on; if (ctx && ctx.state !== 'closed') (on ? ctx.suspend() : ctx.resume()).catch(() => {}); },

  // самокат: on — едет (k 0..1 — насколько быстро), off — слез
  ride(on, k) { rideSet(on, k); },
  // NOMAD ENERGY: открыл банку и выпил; высокий прыжок
  energyDrink() { if (!ctx) return; this.scooterOn(); },
  energyJump() { movement('boost', .37); },
  get riding() { return !!ride; },

  // ---------- эффекты ----------
  step(vol = 1) {
    const foot = strideIndex++ % 5;
    movement(foot, vol * (foot % 2 ? .153 : .17), .96 + Math.random() * .08);
  },
  coin(streak = 0) {
    if (!ctx) return;
    const t = ctx.currentTime, up = Math.min(streak, 8);
    tone(hz(14 + up), t, 0.09, { type: 'triangle', vol: 0.22 });
    tone(hz(19 + up), t + 0.06, 0.22, { type: 'triangle', vol: 0.2 });
  },
  jump() { movement('jump', .32); },
  land() { movement('land', .31, .96 + Math.random() * .08); },
  slide() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, .40, { scrape: true, vol: .48, freq: 1250, to: 480, q: 1.05 });
    noise(t, .095, { vol: .16, freq: 2300, to: 1050, q: .85 });
  },
  lane() { movement('turn', .135); },
  carPass(dx, eta) {
    if (!carBuffer || paused || !enabled || ctx.state !== 'running') return;
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = carBuffer;
    const now = ctx.currentTime, peak = now + Math.max(.06, eta);
    const volume = .78 - .12 * Math.abs(dx);
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(volume * .32, (now + peak) / 2);
    level.gain.linearRampToValueAtTime(volume, peak);
    level.gain.linearRampToValueAtTime(volume * .32, (peak + now + 1) / 2);
    level.gain.linearRampToValueAtTime(0, now + 1);
    source.connect(level);
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = dx * .18;
      level.connect(pan); pan.connect(sfxBus);
    } else level.connect(sfxBus);
    source.start(now, 0, 1);
  },

  horn(big = false) {
    if (!allowHorn()) return;
    const t = ctx.currentTime, base = big ? 196 : 370;
    for (const f of [base, base * 1.26]) tone(f, t, big ? .35 : .22, { type:'square', vol:.03, attack:.02 });
  },
  // SMS на телефон: два коротких «дзынь»
  sms() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(hz(19), t, 0.09, { type: 'sine', vol: 0.18 });
    tone(hz(24), t + 0.12, 0.14, { type: 'sine', vol: 0.18 });
    tone(hz(19), t + 0.45, 0.09, { type: 'sine', vol: 0.18 });
    tone(hz(24), t + 0.57, 0.14, { type: 'sine', vol: 0.18 });
  },
  // порыв ветра: шум, нарастает и уходит, фильтр «завывает»
  blizzard() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, .94, { scrape:true, vol:.20, freq:310, to:970, q:1.5 });
    noise(t+.44, .78, { vol:.12, freq:1300, to:260, q:2 });
  },
  firework() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(105,t,.30,{vol:.10,to:42});
    noise(t,.38,{vol:.22,freq:420,to:90,type:'lowpass'});
    for (let i=0;i<4;i++) noise(t+.10+i*.052,.068,{vol:.045,freq:3200-i*390});
  },
  wind(dur = 1.2) {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, dur, { vol: 0.16, freq: 380, q: 1.6, type: 'bandpass', to: 900 });
    noise(t + dur * 0.3, dur * 0.7, { vol: 0.08, freq: 1400, q: 3, type: 'bandpass', to: 600 });
  },
  // бауырсақ: время «вязнет» — тон плавно уходит вниз; конец — обратно вверх
  slowOn() {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime;
    tone(620, t, .62, { type: 'triangle', vol: .17, to: 150, attack: .02 });
    tone(930, t, .55, { vol: .07, to: 230, attack: .02 });
    noise(t, .55, { scrape: true, vol: .13, freq: 1500, to: 260, q: .9 });
  },
  slowOff() {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime;
    tone(180, t, .34, { type: 'triangle', vol: .13, to: 620, attack: .02 });
    noise(t, .32, { scrape: true, vol: .08, freq: 320, to: 1500, q: .9 });
  },
  // второй шанс: три ноты вверх
  revive() {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime;
    [392, 523, 784].forEach((f, i) => tone(f, t + i * .09, i === 2 ? .42 : .16, { type: 'triangle', vol: .2, attack: .008 }));
  },
  // рация строителя: щелчок тангенты, короткое «пш-ш», отбой
  radio() {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime;
    noise(t, .03, { vol: .11, freq: 2600, q: 1.4 });
    noise(t + .03, .30, { scrape: true, vol: .13, freq: 1900, to: 1500, q: 1.1 });
    tone(1150, t + .31, .07, { type: 'square', vol: .016 });
  },
  // затвор фотокамеры «Сергек»
  shutter() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, 0.04, { vol: 0.3, freq: 3500, q: 1, type: 'highpass' });
    noise(t + 0.07, 0.05, { vol: 0.25, freq: 2500, q: 1, type: 'highpass' });
    tone(1800, t + 0.15, 0.12, { type: 'square', vol: 0.04 });
  },
  // голуби взлетели: хлопанье крыльев
  flutter() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 14; i++) noise(t + i * 0.045 + Math.random() * 0.02, 0.035, { vol: 0.12, freq: 700 + Math.random() * 600, q: 1.2 });
  },
  // той: кортеж сигналит «та-та-та»
  weddingHorn() {
    if (!allowHorn()) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 3; i++) for (const f of [330, 415]) tone(f, t + i * 0.22, 0.16, { type: 'square', vol: 0.026, attack: 0.01 });
  },
  // короткий кюй на тойе: пара тактов домбры
  dombra() {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime, tune = [NOTE.D4, NOTE.D4, NOTE.F4, NOTE.G4, NOTE.A4, NOTE.G4, NOTE.F4, NOTE.G4, NOTE.D4, NOTE.D4];
    tune.forEach((n, i) => { const at = t + i * .17; playBuf(pluckBuffer(hz(n), .7, .6), at, .3, sfxBus); playBuf(pluckBuffer(hz(NOTE.D3), .6, .5), at + .012, i % 2 ? .1 : .2, sfxBus); });
  },
  // машина просвистела рядом
  whoosh() {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime;
    noise(t, .26, { scrape: true, vol: .42, freq: 1700, to: 380, q: .7 });
  },
  // асық об асық: сухие щелчки кости
  asyk(hits = 1) {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime;
    for (let i = 0; i < hits; i++) { tone(1500 + i * 170, t + i * .045, .05, { type: 'triangle', vol: .2, attack: .002 }); noise(t + i * .045, .03, { vol: .2, freq: 2400, q: 2 }); }
  },
  // сирена кортежа: «вой» вверх-вниз
  siren(dur = 4) {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < dur / 0.5; i++) {
      tone(620, t + i * 0.5, 0.25, { type: 'sawtooth', vol: 0.035, to: 980, attack: 0.02 });
      tone(980, t + i * 0.5 + 0.25, 0.25, { type: 'sawtooth', vol: 0.035, to: 620, attack: 0.02 });
    }
  },
  // свисток инспектора: две трели
  whistle() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const [t0, len] of [[0, 0.32], [0.42, 0.55]]) {
      for (let k = 0; k < len / 0.04; k++) tone(k % 2 ? 2650 : 3050, t + t0 + k * 0.04, 0.045, { type: 'sine', vol: 0.07, attack: 0.003 });
    }
  },
  // ---------- город ----------
  // железнодорожный переезд: звонок, гудок тепловоза, стук колёс
  railBell(vol = 1) {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime;
    tone(1180, t, .3, { type: 'sine', vol: .07 * vol, attack: .002 }); tone(2790, t, .16, { type: 'sine', vol: .03 * vol, attack: .002 });
  },
  trainHorn() {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime;
    for (const [at, len] of [[0, .5], [.62, .95]]) for (const f of [277, 330, 415]) tone(f, t + at, len, { type: 'sawtooth', vol: .035, attack: .04 });
  },
  trainRoll(dur = 3) {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime;
    for (let i = 0; i < dur; i++) noise(t + i * .9, 1, { scrape: true, vol: .3, freq: 190, to: 240, q: .8 });
    for (let i = 0; i < dur / .42; i++) for (const o of [0, .11]) { noise(t + i * .42 + o, .07, { vol: .24, freq: 520, to: 200 }); tone(92, t + i * .42 + o, .06, { vol: .1, to: 60 }); }
  },
  // светофор для пешеходов: частый писк, пока горит зелёный
  crossing() {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 9; i++) tone(1950, t + i * .16, .06, { type: 'square', vol: .035, attack: .004 });
  },
  // станция LRT: мягкий перезвон из трёх нот и шум дверей поезда
  station() {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime;
    [659, 523, 784].forEach((f, i) => { tone(f, t + i * .24, .7, { vol: .1, attack: .01 }); tone(f * 2, t + i * .24, .4, { vol: .025, attack: .01 }); });
    noise(t + .95, .5, { scrape: true, vol: .07, freq: 2600, to: 1500, q: .7 });
  },
  // двери автобуса: пневматика «пш-ш» и стук
  busDoor() {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime;
    noise(t, .42, { vol: .26, freq: 4200, to: 1800, q: .6 });
    tone(140, t + .4, .09, { vol: .13, to: 80 }); noise(t + .4, .06, { vol: .08, freq: 900 });
  },
  // мост через Есиль: ветер и плеск воды
  river() {
    if (!ctx || paused || !enabled) return;
    const t = ctx.currentTime;
    noise(t, .95, { scrape: true, vol: .34, freq: 340, to: 620, q: 1.1 }); noise(t + .7, .95, { scrape: true, vol: .3, freq: 520, to: 300, q: 1.2 });
    for (let i = 0; i < 6; i++) noise(t + .2 + i * .27 + Math.random() * .1, .2, { scrape: true, vol: .17, freq: 900 + Math.random() * 700, to: 520, q: 1.4 });
  },
  // скутер: подобрал — электрический разгон, кончился — затихание
  scooterOn() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(260, t, 0.5, { type: 'sawtooth', vol: 0.05, to: 900 });
    tone(hz(19), t + 0.1, 0.25, { type: 'triangle', vol: 0.15 });
    tone(hz(26), t + 0.22, 0.35, { type: 'triangle', vol: 0.13 });
  },
  scooterOff() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(700, t, 0.45, { type: 'sawtooth', vol: 0.045, to: 180 });
  },
  bonk() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(300, t, 0.18, { type: 'triangle', vol: 0.25, to: 160 });
    noise(t, 0.1, { vol: 0.15, freq: 800 });
  },
  impact(kind,force,fatal) {
    if (!ctx) return;
    const t=ctx.currentTime, level=force*(fatal?1:.72);
    if(kind==='walker'||kind==='side'){
      // Шорох одежды и короткий глухой толчок плечом.
      noise(t,.14,{vol:.13*level,freq:1250,to:540,q:.65});
      tone(155,t,.1,{vol:.14*level,to:86});
    }else if(kind==='trip'){
      noise(t,.15,{scrape:true,vol:.19*level,freq:1750,to:650,q:.8});
      tone(128,t+.115,.13,{vol:.23*level,to:58});
      noise(t+.12,.09,{vol:.12*level,freq:610});
    }else{
      const heavy=kind==='heavy';
      tone(heavy?112:165,t,heavy ? .34 : .21,{vol:.34*level,to:heavy?42:72});
      noise(t,.18,{vol:.23*level,freq:heavy?830:1340,to:300,q:.55});
      if(heavy || kind==='car')noise(t+.025,.16,{vol:.09*level,freq:3600,to:1600,q:1.6});
    }
    if(fatal){
      tone(95,t+.32,.26,{vol:.19*level,to:42});
      this.music('off');
    }
  },
  crash() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(110, t, 0.5, { vol: 0.5, to: 40 });
    noise(t, 0.45, { vol: 0.4, freq: 1500, to: 300, q: 0.5 });
    noise(t + 0.03, 0.3, { vol: 0.15, freq: 5000, q: 2 }); // «звяк»
    this.music('off');
  },
  delivery() {
    if (!ctx) return;
    const t = ctx.currentTime;
    // домбровый «перебор» вверх и колокольчик
    ['D4', 'F4', 'A4', 'D5'].forEach((n, i) => playBuf(pluckBuffer(hz(NOTE[n]), 1.1, 0.7), t + i * 0.07, 0.4, sfxBus));
    tone(hz(17), t + 0.3, 0.6, { type: 'sine', vol: 0.15 });
    tone(hz(24), t + 0.3, 0.5, { type: 'sine', vol: 0.08 });
  },
  tickLow() {
    if (!ctx) return;
    tone(1200, ctx.currentTime, 0.05, { type: 'square', vol: 0.05 });
  },
  timeUp() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(440, t, 0.35, { type: 'sawtooth', vol: 0.12, to: 330 });
    tone(330, t + 0.35, 0.6, { type: 'sawtooth', vol: 0.12, to: 196 });
    this.music('off');
  },
  record() {
    if (!ctx) return;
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
    tone(880, ctx.currentTime, 0.06, { type: 'triangle', vol: 0.12 });
  },
};
