// Sound effects made on the fly from filtered noise and ringing resonances, so there are no audio files to download.
let mix = null; // the shared output, built the first time a sound plays
function soundOut() {
  if (!audio) return null;
  if (mix && mix.context === audio) return mix;
  const out = audio.createDynamicsCompressor(); out.connect(audio.destination);
  const white = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate), d = white.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // echo: a short burst of fading noise
  const echo = audio.createConvolver(), ir = audio.createBuffer(2, audio.sampleRate * 1.4, audio.sampleRate);
  for (let c = 0; c < 2; c++) { const e = ir.getChannelData(c); for (let i = 0; i < e.length; i++) e[i] = (Math.random() * 2 - 1) * (1 - i / e.length) ** 3; }
  echo.buffer = ir;
  const wet = audio.createGain(); wet.gain.value = .08; wet.connect(echo).connect(out);
  mix = { context: audio, out, wet, white, loops: null };
  return mix;
}
const jitter = (x, by = .1) => x * (1 + (Math.random() - .5) * 2 * by);

// where a sound comes from: quieter with distance, and to the left or right of your head
function place(at, vol) {
  const { out, wet } = mix, g = audio.createGain();
  let pan = 0;
  if (at) {
    const d = V.sub(at, head.p), dist = V.len(d), right = Q.rot(head.q, [1, 0, 0]);
    vol /= 1 + Math.max(0, dist - 1) * .2;
    pan = Math.max(-1, Math.min(1, V.dot(d, right) / Math.max(dist, 1))) * .8;
  }
  g.gain.value = vol;
  const p = audio.createStereoPanner ? audio.createStereoPanner() : null;
  if (p) { p.pan.value = pan; g.connect(p); p.connect(out); p.connect(wet); } else { g.connect(out); g.connect(wet); }
  return g;
}
function envelope(to, vol, start, attack, dur) {
  const g = audio.createGain();
  g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(vol, start + attack); g.gain.exponentialRampToValueAtTime(.001, start + attack + dur);
  g.connect(to); return g;
}
// a burst of filtered noise: rustles, clicks, splashes, air
function hiss(to, { f = 1000, to: end, q = 1, type = 'bandpass', vol = .5, dur = .1, attack = .002, delay = 0 }) {
  const t = audio.currentTime + delay, src = audio.createBufferSource(), filter = audio.createBiquadFilter();
  src.buffer = mix.white; src.loop = true;
  filter.type = type; filter.Q.value = q; filter.frequency.setValueAtTime(f, t);
  if (end) filter.frequency.exponentialRampToValueAtTime(end, t + attack + dur);
  src.connect(filter).connect(envelope(to, vol, t, attack, dur));
  src.start(t, Math.random()); src.stop(t + attack + dur + .02);
}
// one ringing frequency: the building block for wood, metal, water and voices
function ring(to, f, { dur = .2, vol = .3, type = 'sine', end, delay = 0, attack = .002, wobble = 0 }) {
  const t = audio.currentTime + delay, o = audio.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (end) o.frequency.exponentialRampToValueAtTime(end, t + attack + dur);
  if (wobble) { const l = audio.createOscillator(), a = audio.createGain(); l.frequency.value = wobble; a.gain.value = f * .12; l.connect(a).connect(o.frequency); l.start(t); l.stop(t + attack + dur); }
  o.connect(envelope(to, vol, t, attack, dur)); o.start(t); o.stop(t + attack + dur + .02);
}
const wood = (to, size = 1, vol = .5, delay = 0) => [[170, .16, 1], [395, .09, .6], [870, .05, .35], [1550, .03, .2]]
  .forEach(([f, dur, v]) => ring(to, jitter(f * size, .06), { dur, vol: v * vol, delay }));
const metal = (to, f, vol = .2, dur = .35, delay = 0) => [[1, 1, 1], [2.76, .6, .5], [5.4, .35, .25], [8.93, .2, .12]]
  .forEach(([k, d, v]) => ring(to, f * k, { dur: dur * d, vol: vol * v, delay }));
const thud = (to, vol = .6, f = 110, dur = .18, delay = 0) => {
  ring(to, f, { dur, vol, end: f * .45, delay }); hiss(to, { f: 320, type: 'lowpass', vol: vol * .8, dur: dur * .7, delay });
};
// an animal's voice: rough buzzing, shaped like a throat, with breath
function growl(to, f, dur, vol = .5, delay = 0) {
  const t = audio.currentTime + delay, out = envelope(to, vol, t, dur * .18, dur * .82);
  const throat = audio.createBiquadFilter(); throat.type = 'lowpass'; throat.Q.value = 6;
  throat.frequency.setValueAtTime(350, t); throat.frequency.linearRampToValueAtTime(900, t + dur * .3); throat.frequency.linearRampToValueAtTime(260, t + dur);
  const rough = audio.createGain(); rough.gain.value = .65;
  const flutter = audio.createOscillator(), depth = audio.createGain(); flutter.frequency.value = 27; depth.gain.value = .35; flutter.connect(depth).connect(rough.gain);
  for (const k of [1, 1.017, .5]) {
    const o = audio.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * k, t);
    o.frequency.linearRampToValueAtTime(f * k * 1.25, t + dur * .25); o.frequency.exponentialRampToValueAtTime(f * k * .7, t + dur);
    o.connect(rough); o.start(t); o.stop(t + dur + .05);
  }
  flutter.start(t); flutter.stop(t + dur + .05);
  rough.connect(throat).connect(out);
  hiss(to, { f: 600, to: 250, q: .8, vol: vol * .5, dur: dur * .8, attack: dur * .2, delay });
}
const bubbles = (to, n, vol = .15, delay = 0) => {
  for (let i = 0; i < n; i++) { const f = 300 + Math.random() * 700; ring(to, f, { dur: .06, vol, end: f * 2, delay: delay + Math.random() * .4 }); }
};

const SOUNDS = {
  // feet and hands
  grass: o => { hiss(o, { f: jitter(1700, .25), q: .7, vol: .6, dur: .09, attack: .008 }); thud(o, .5, jitter(95), .08); },
  snow: o => { for (let i = 0; i < 4; i++) hiss(o, { f: jitter(3200, .3), q: 1.5, vol: .38, dur: .025, delay: i * .018 }); thud(o, .2, 80, .08); },
  wood: o => { wood(o, jitter(1.1, .2), .6); hiss(o, { f: 2400, vol: .12, dur: .02 }); },
  stone: o => { hiss(o, { f: jitter(2800, .2), q: 1.2, vol: .5, dur: .035 }); thud(o, .3, jitter(140), .06); },
  metalStep: o => { metal(o, jitter(210, .2), .24, .22); thud(o, .2, 120, .06); },
  jump: o => { hiss(o, { f: 400, to: 1700, q: 1.2, vol: .28, dur: .16, attack: .05 }); thud(o, .35, 90, .12); },
  stomp: o => { thud(o, 1, jitter(62), .35); hiss(o, { f: 180, type: 'lowpass', vol: .9, dur: .3 }); hiss(o, { f: 1400, vol: .08, dur: .12, delay: .02 }); },
  // chopping and the camp
  chop: o => { hiss(o, { f: jitter(3400), q: .8, vol: .55, dur: .03 }); wood(o, jitter(1, .12), .75); thud(o, .5, 85, .1); },
  saw: o => { const n = 8; for (let i = 0; i < n; i++) { ring(o, jitter(88, .06), { type: 'sawtooth', dur: .05, vol: .2, delay: i * .045 }); hiss(o, { f: jitter(2600), q: 2, vol: .28, dur: .05, delay: i * .045 }); } },
  treeFall: o => {
    for (let i = 0; i < 9; i++) wood(o, jitter(.75, .3), .22, i * i * .012); // splintering
    ring(o, 130, { type: 'sawtooth', end: 60, dur: .9, vol: .1, wobble: 13 });
    hiss(o, { f: 2500, to: 300, type: 'lowpass', vol: .7, dur: .9, delay: 1.05, attack: .04 }); thud(o, 1, 60, .6, 1.08);
  },
  bag: o => { hiss(o, { f: 650, type: 'lowpass', vol: .5, dur: .13, attack: .01 }); wood(o, 1.4, .2, .03); },
  coins: o => { for (let i = 0; i < 6; i++) metal(o, jitter(2300, .2), .09, .25, i * .055 + Math.random() * .03); },
  shred: o => {
    for (let i = 0; i < 16; i++) { hiss(o, { f: jitter(900, .5), q: 1.5, vol: .38, dur: .06, delay: i * .035 }); if (i % 3 === 0) wood(o, jitter(1.3, .3), .2, i * .035); }
    ring(o, 62, { type: 'sawtooth', dur: .65, vol: .14, attack: .05 }); SOUNDS.coins(place(null, .8)); 
  },
  buy: o => { SOUNDS.coins(o); metal(o, 1320, .14, .7, .2); },
  deny: o => { wood(o, .7, .45); wood(o, .6, .45, .13); },
  button: o => { hiss(o, { f: 2900, q: 2, vol: .22, dur: .015 }); wood(o, 2.1, .18, .004); },
  key: o => { hiss(o, { f: jitter(3600, .15), q: 1.5, vol: .25, dur: .012 }); hiss(o, { f: 900, vol: .12, dur: .02, delay: .006 }); },
  equip: o => { hiss(o, { f: 1800, to: 3200, vol: .18, dur: .12, attack: .04 }); metal(o, 1650, .08, .5, .08); },
  levelUp: o => [523, 659, 784, 1047].forEach((f, i) => { metal(o, f, .2, .9, i * .12); ring(o, f, { dur: .7, vol: .12, delay: i * .12 }); }),
  // Be the Monster
  join: o => { growl(o, 85, .7, .2); [392, 523].forEach((f, i) => ring(o, f, { type: 'triangle', dur: .35, vol: .2, delay: i * .16, attack: .03 })); },
  roar: o => { growl(o, 78, 1.5, .8); growl(o, 118, 1.1, .35, .12); },
  horn: o => { for (const f of [220, 277, 330]) ring(o, f, { type: 'sawtooth', dur: .8, vol: .07, attack: .12 }); },
  grab: o => { hiss(o, { f: 1100, q: .6, vol: .4, dur: .14, attack: .02 }); thud(o, .3, 130, .08); },
  stretch: (o, { pitch = 0 }) => { // a rubber toy being pulled
    ring(o, 150 + pitch * 55, { type: 'sawtooth', end: 190 + pitch * 65, dur: .13, vol: .09, wobble: 34, attack: .02 });
    hiss(o, { f: 900 + pitch * 260, q: 7, vol: .35, dur: .11, attack: .03 });
  },
  pop: o => {
    ring(o, 520, { end: 90, dur: .16, vol: .7 }); hiss(o, { f: 1500, q: .6, vol: .7, dur: .05 });
    hiss(o, { f: 700, to: 2400, q: 4, vol: .45, dur: .2, delay: .04, attack: .02 }); bubbles(o, 5, .12, .1); thud(o, .5, 80, .2, .35);
  },
  mushroom: o => { ring(o, 140, { end: 420, dur: .4, vol: .45, wobble: 17 }); hiss(o, { f: 500, to: 2200, vol: .2, dur: .3, attack: .08 }); thud(o, .4, 100, .12); },
  // water
  splash: o => { hiss(o, { f: 4200, to: 500, type: 'lowpass', vol: .75, dur: .55, attack: .012 }); thud(o, .35, 140, .15); bubbles(o, 9, .14, .12); },
  stroke: o => { hiss(o, { f: jitter(1500, .3), to: 500, q: .8, vol: .35, dur: .25, attack: .07 }); bubbles(o, 3, .08, .06); },
  // vents and the Dark Forest
  hatch: o => { metal(o, 190, .25, .6); metal(o, 143, .18, .5, .08); hiss(o, { f: 300, to: 1500, q: 1.5, vol: .3, dur: .35, attack: .12 }); },
  boost: o => { hiss(o, { f: 250, to: 2600, q: 1.4, vol: .7, dur: .5, attack: .06 }); thud(o, .5, 70, .2); },
  scare: o => {
    growl(o, 110, 1.8, 1); growl(o, 165, 1.4, .7, .05);
    for (const f of [830, 877, 1245]) ring(o, f, { type: 'sawtooth', end: f * 1.35, dur: .9, vol: .09, attack: .02, wobble: 11 });
    hiss(o, { f: 3000, q: .7, vol: .5, dur: .5 });
  },
  slam: o => { thud(o, 1.2, 55, .5); hiss(o, { f: 500, type: 'lowpass', vol: 1, dur: .4 }); for (let i = 0; i < 4; i++) wood(o, .6, .2, .03 + i * .03); },
  drag: o => { hiss(o, { f: 500, to: 250, type: 'lowpass', vol: .8, dur: .45, attack: .08 }); hiss(o, { f: 2200, q: 1.2, vol: .18, dur: .3, delay: .05 }); thud(o, .3, 80, .15); },
  skitter: o => { for (let i = 0; i < 3; i++) { wood(o, .2, 1.6, i * .06); hiss(o, { f: 3200, q: 2, vol: .12, dur: .04, delay: i * .06 }); } },
  zap: o => { ring(o, 700, { end: 220, dur: .14, vol: .25, type: 'square' }); hiss(o, { f: 1800, q: 1, vol: .25, dur: .07 }); },
  boom: o => { thud(o, 1, 60, .4); hiss(o, { f: 900, to: 150, type: 'lowpass', vol: .9, dur: .45 }); },
  crack: o => { hiss(o, { f: 3500, q: .6, vol: .7, dur: .09 }); thud(o, .5, 110, .2); },
  splat: o => { hiss(o, { f: 1200, to: 300, q: 2, vol: .6, dur: .2 }); bubbles(o, 4, .1, .08); },
  chomp: o => { hiss(o, { f: 2600, q: .7, vol: .8, dur: .05 }); wood(o, .55, .7); thud(o, .9, 70, .22); hiss(o, { f: 700, to: 250, q: 3, vol: .4, dur: .2, delay: .06 }); },
  gulp: o => { ring(o, 320, { end: 70, dur: .45, vol: .6, attack: .05 }); hiss(o, { f: 900, to: 200, q: 3, vol: .5, dur: .4, attack: .08 }); bubbles(o, 6, .16, .15); },
  burp: o => { growl(o, 105, .65, .8); ring(o, 140, { end: 75, dur: .5, vol: .25, wobble: 31, type: 'sawtooth', attack: .04 }); },
  // the world around you
  bird: o => { const f = 2300 + Math.random() * 1800, n = 2 + Math.random() * 4; for (let i = 0; i < n; i++) ring(o, jitter(f, .12), { end: jitter(f * 1.25, .2), dur: .07, vol: .09, delay: i * .1, attack: .012 }); },
  cricket: o => { for (let i = 0; i < 4; i++) ring(o, 4300, { dur: .025, vol: .035, delay: i * .045 }); },
  owl: o => [[0, .28], [.45, .2], [.7, .5]].forEach(([at, dur]) => ring(o, 340, { end: 310, dur, vol: .2, delay: at, attack: .06 })),
  crackle: o => hiss(o, { f: 1200 + Math.random() * 3500, q: 1.5, vol: .1 + Math.random() * .35, dur: .006 + Math.random() * .015 }),
  drip: o => ring(o, jitter(900, .3), { end: 1900, dur: .07, vol: .15 }),
  bubble: o => bubbles(o, 2, .1),
};

const lastPlayed = {};
function sfx(name, opts = {}) {
  if (!audio || audio.state === 'suspended' || !soundOut()) return;
  const now = performance.now(), key = name + (opts.at ? Math.round(opts.at[0] / 2) : '');
  if (now - (lastPlayed[key] || 0) < 70) return; // don't stack the same sound on itself
  lastPlayed[key] = now;
  SOUNDS[name](place(opts.at, opts.vol ?? 1), opts);
}
// what your hand just landed on
function surfaceAt(p) {
  if (inVent(p[0])) return 'metalStep';
  if (zoneAt(p[0])) { const i = zoneIndex(p); return p[1] > .2 ? (i === 3 ? 'stone' : 'wood') : i === 3 ? 'stone' : i === 0 ? 'wood' : 'grass'; }
  if (p[1] > .25) return 'wood';
  if (Math.hypot(p[0] - World.MAP.volcX, p[2]) < World.MAP.volc && p[0] > 49) return 'stone';
  return Math.hypot(p[0], p[2] - World.MAP.frostZ) < World.MAP.frost + 2 ? 'snow' : 'grass';
}

// ---------- background sound ----------
function makeLoop(type, f, q) {
  const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), g = audio.createGain();
  src.buffer = mix.white; src.loop = true; filter.type = type; filter.frequency.value = f; filter.Q.value = q; g.gain.value = 0;
  src.connect(filter).connect(g).connect(mix.out); src.start(0, Math.random());
  return g;
}
const next = {};
const every = (name, seconds, fn) => { const now = performance.now() / 1000; if (!(name in next)) next[name] = now + Math.random() * seconds; else if (now >= next[name]) { next[name] = now + seconds * (.4 + Math.random() * 1.2); fn(); } };
const around = (d = 8) => [head.p[0] + (Math.random() - .5) * d * 2, head.p[1] + Math.random() * 3, head.p[2] + (Math.random() - .5) * d * 2];
let beastSteps = null;
function ambience() {
  if (!audio || !soundOut()) return;
  mix.loops ||= { wind: makeLoop('lowpass', 420, .6), water: makeLoop('bandpass', 700, .8), deep: makeLoop('lowpass', 190, 1), fire: makeLoop('lowpass', 240, .7) };
  const t = audio.currentTime, set = (loop, v) => mix.loops[loop].gain.setTargetAtTime(v, t, .3);
  const under = inPool(head.p) && head.p[1] < WATER, vent = inVent(me.pos[0]), mode = inMode();
  const camp = !vent && !mode && !inWar(me.pos), dark = camp && head.p[2] < -92, night = dark || (mode && zoneIndex(me.pos) === 2);
  const gust = .7 + .3 * Math.sin(performance.now() / 2300) * Math.sin(performance.now() / 5100);
  const near = (x, z, range) => camp ? Math.max(0, 1 - Math.hypot(head.p[0] - x, head.p[2] - z) / range) : 0;
  set('wind', under || mode ? 0 : vent ? .03 : (dark ? .16 : .07) * gust);
  const hot = camp ? heatAt(head.p) : 0;
  set('deep', under ? .5 : vent ? .12 : mode ? .05 : hot * .16);
  if (hot > 0) volcanoSounds();
  set('water', under ? 0 : near(...POND, 14) * .05 * gust);
  set('fire', near(...CAMPFIRE, 9) * .12);
  if (near(...CAMPFIRE, 12) > 0) every('crackle', .12, () => sfx('crackle', { at: [CAMPFIRE[0], .4, CAMPFIRE[1]], vol: .9 }));
  if (under) return every('bubble', .9, () => sfx('bubble'));
  if (camp && !dark && !hot) every('bird', 3.5, () => sfx('bird', { at: around(), vol: 1.3 }));
  if (night) every('cricket', .7, () => sfx('cricket', { at: around(7), vol: 1.4 }));
  if (dark) every('owl', 11, () => sfx('owl', { at: around(10), vol: 1.6 }));
  if (vent) every('drip', 2.5, () => sfx('drip', { at: around(4) }));
  if (dark || (camp && head.p[2] < -75)) { // you can hear it before you see it
    const at = [beast.x, 2, beast.z];
    every('growl', beast.c ? 2.2 : 7, () => { if (soundOut()) growl(place(at, beast.c ? 2.2 : 1.3), beast.c ? 82 : 55, beast.c ? 1 : 1.6, .6); });
    beastSteps ||= { x: beast.x, z: beast.z, walked: 0 };
    beastSteps.walked += Math.min(.5, Math.hypot(beast.x - beastSteps.x, beast.z - beastSteps.z)); beastSteps.x = beast.x; beastSteps.z = beast.z;
    if (beastSteps.walked > 1.2) { beastSteps.walked = 0; sfx('stomp', { at: [beast.x, 0, beast.z], vol: 1.8 }); }
  }
}
