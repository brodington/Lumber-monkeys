// Monster Tag: join button, lobby, maps, monsters, and the developer head.
const MONSTERS = [
  { name: 'Yeti', fur: [.88, .94, 1], eye: [.2, .7, 1] },
  { name: 'Shadow', fur: [.1, .08, .14], eye: [1, .1, .1] },
  { name: 'Swamp', fur: [.3, .55, .18], eye: [1, .9, .1] },
  { name: 'Pumpkin', fur: [.95, .48, .05], eye: [.25, .05, .3] },
];
const MAPS = ['Log Maze', 'Tree Towers', 'Stone Ruins'];
const LOBBY = { x: 200, z: 0, half: 11 };
const ARENAS = [1, 2, 3].map(i => ({ x: 200, z: i * 100, half: 16 }));
const ZONES = [LOBBY, ...ARENAS];

// ---------- rooms: every box is both drawn and solid ----------
function buildBoxes(zone, floor, wall, extra) {
  const { x, z, half: h } = zone, list = [];
  const add = (cx, cz, w, height, d, col, y = 0, style) => list.push({ cx: x + cx, cz: z + cz, w, height, d, y, col, style });
  add(0, 0, h * 2, .4, h * 2, floor, -.4);
  for (const s of [-1, 1]) { add(s * (h + .3), 0, .6, 5, h * 2 + 1.2, wall); add(0, s * (h + .3), h * 2, 5, .6, wall); }
  extra(add);
  return list;
}
const ROOMS = [
  buildBoxes(LOBBY, [.3, .24, .42], [.42, .34, .58], () => {}),
  buildBoxes(ARENAS[0], [.45, .76, .28], [.45, .27, .14], add => {
    for (const [cx, cz, w, d] of [[-8, -6, 10, 1], [6, -9, 1, 9], [0, 0, 8, 1], [-9, 5, 1, 9], [8, 4, 10, 1], [-1, 10, 9, 1], [11, -3, 1, 6], [-4, -10, 1, 6]])
      add(cx, cz, w, 1.7, d, [.6, .4, .22], 0, 'logs');
  }),
  buildBoxes(ARENAS[1], [.36, .62, .3], [.2, .4, .24], add => {
    for (const [cx, cz, height] of [[-9, -9, 3.5], [0, -10, 2], [9, -8, 4], [-10, 1, 2.5], [-3, -2, 1.2], [4, 2, 3], [11, 4, 2], [-7, 10, 4], [3, 10, 1.5]]) {
      add(cx, cz, 1.2, height, 1.2, [.55, .34, .18], 0, 'trunk'); add(cx, cz, 2.8, .3, 2.8, [.25, .68, .25], height, 'leaves');
    }
  }),
  buildBoxes(ARENAS[2], [.72, .66, .55], [.45, .46, .5], add => {
    const stone = [.62, .63, .68];
    for (const [cx, cz] of [[-9, -8], [9, -8], [-9, 8], [9, 8]]) { add(cx, cz, 4, 1.2, 4, stone, 0, 'stone'); add(cx, cz, 2, 2.4, 2, stone, 0, 'stone'); }
    for (const cx of [-4, 4]) for (const cz of [-3, 3]) add(cx, cz, 1, 4, 1, stone, 0, 'pillar');
    add(0, -3, 9, .4, 1, stone, 4, 'stone'); add(0, 3, 9, .4, 1, stone, 4, 'stone'); add(0, 0, 3, 1, 3, stone, 0, 'stone');
  }),
];
function drawBox(g, b) {
  const { cx, cz, w, height, d, y, col } = b;
  if (b.style === 'logs') {
    const along = w > d, len = along ? w : d, r = height / 8;
    const q = along ? Q.axis(0, 0, 1, -Math.PI / 2) : Q.axis(1, 0, 0, Math.PI / 2);
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
      const off = s * ((along ? d : w) / 2 - r), at = [along ? cx - len / 2 : cx + off, y + r + k * r * 2, along ? cz + off : cz - len / 2];
      g.cyl(BARK, at, r, r, len, 10, q);
      g.cyl(WOOD, at.map((v, i) => i === (along ? 0 : 2) ? v - .01 : v), r * .72, r * .72, len + .02, 10, q);
    }
  } else if (b.style === 'trunk') {
    g.cyl(BARK, [cx, y, cz], w * .68, w * .52, height, 13);
    for (let k = 0; k < 5; k++) g.cyl(BARK, [cx, y, cz], .22, .03, 1.1, 6, Q.axis(Math.cos(k * 1.26), 0, Math.sin(k * 1.26), 1.3));
  } else if (b.style === 'leaves') {
    g.cyl(col, [cx, y, cz], w * .66, w * .66, height, 16);
    for (let i = 0; i < 11; i++) g.ball(i % 2 ? col : [.34, .76, .22], [cx + Math.cos(i * .57) * w * .56, y + .08, cz + Math.sin(i * .57) * w * .56], .42, .24, .42, 8);
  } else if (b.style === 'pillar') {
    g.cyl(col, [cx, y, cz], w * .52, w * .46, height, 14);
    for (const at of [y, y + height - .25]) g.box(col, [cx, at + .12, cz], w * 1.2, .25, d * 1.2);
  } else if (b.style === 'stone') {
    g.box([.36, .36, .4], [cx, y + height / 2, cz], w - .06, height - .04, d - .06);
    const rows = Math.max(1, Math.round(height / .4)), rh = height / rows;
    for (let k = 0; k < rows; k++) {
      const n = Math.max(1, Math.round(w / .8)), m = Math.max(1, Math.round(d / .8));
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        if (i > 0 && i < n - 1 && j > 0 && j < m - 1 && k < rows - 1) continue; // hidden inside
        const tone = .9 + ((i * 7 + j * 5 + k * 3) % 5) * .05;
        g.box(V.mul(col, tone), [cx - w / 2 + (i + .5) * w / n, y + (k + .5) * rh, cz - d / 2 + (j + .5) * d / m], w / n - .045, rh - .045, d / m - .045);
      }
    }
  } else g.box(col, [cx, y + height / 2, cz], w, height, d);
}
const roomMeshes = ROOMS.map((list, room) => {
  const g = new Geo();
  for (const b of list) drawBox(g, b);
  if (room) { // bushes round the edge and tufts or pebbles on the floor
    const zone = ZONES[room], stony = room === 3;
    let s = room * 31; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 100; i++) {
      const side = i % 4, t = (Math.floor(i / 4) / 24) * 31 - 15.5, edge = 15.85;
      const at = [zone.x + [t, t, -edge, edge][side], .3, zone.z + [-edge, edge, t, t][side]];
      g.ball(stony ? [.55, .56, .6] : LEAF[i % 3], at, .7, .45 + r() * .5, .7, 8);
    }
    for (let i = 0; i < 350; i++) {
      const x = zone.x + r() * 30 - 15, z = zone.z + r() * 30 - 15;
      if (stony) g.ball([.6, .58, .55], [x, .01, z], .05 + r() * .08, .03, .06, 6);
      else for (let k = -1; k < 2; k++) g.cyl([.36, .7, .22], [x + k * .035, 0, z], .018, 0, .08 + r() * .14, 3, Q.axis(0, 0, 1, k * .4));
    }
  }
  return R.mesh(g);
});
const zoneAt = x => x > 150;
const zoneIndex = p => ZONES.reduce((best, z, i) => Math.abs(p[2] - z.z) < Math.abs(p[2] - ZONES[best].z) ? i : best, 0);
function modeSolids(p) {
  if (!zoneAt(p[0])) return [];
  return ROOMS[zoneIndex(p)].slice(1).map(b => [b.cx - b.w / 2, b.cx + b.w / 2, b.y, b.y + b.height, b.cz - b.d / 2, b.cz + b.d / 2]);
}

// ---------- monsters ----------
const monsterLooks = MONSTERS.map((m, i) => {
  const head = new Geo().ball(m.fur, [0, 0, 0], .24, .23, .23), white = [1, 1, 1];
  for (const s of [-1, 1]) head.ball(m.eye, [s * .085, .045, -.205], .05).ball(DARK, [s * .085, .045, -.25], .018).box(DARK, [s * .085, .11, -.22], .11, .025, .02, Q.axis(0, 0, 1, s * .4));
  head.box(DARK, [0, -.09, -.215], .2, .07, .03);
  for (let k = 0; k < 4; k++) head.cyl(white, [-.072 + k * .048, -.055, -.235], .018, 0, -.05, 4);
  if (i === 0) for (const s of [-1, 1]) head.cyl([.55, .65, .75], [s * .15, .14, 0], .055, 0, .22, 8, Q.axis(0, 0, 1, -s * .6));
  if (i === 1) for (const s of [-1, 1]) head.cyl([.7, .05, .1], [s * .12, .17, 0], .05, 0, .28, 6, Q.axis(0, 0, 1, -s * .25));
  if (i === 2) for (let k = 0; k < 5; k++) head.cyl([.15, .3, .1], [0, .2 - k * k * .012, -.1 + k * .075], .045, 0, .14, 5, Q.axis(1, 0, 0, k * .28 - .2));
  if (i === 3) head.cyl([.2, .5, .15], [0, .2, 0], .045, .03, .14, 6);
  return {
    head: R.mesh(head),
    torso: buildTorso(m.fur, V.mul(m.fur, .75)),
    hand: R.mesh(new Geo().ball(m.fur, [0, 0, 0], .09, .065, .1).cyl(white, [-.04, 0, -.08], .018, 0, -.09, 4, Q.axis(1, 0, 0, 1.5)).cyl(white, [.04, 0, -.08], .018, 0, -.09, 4, Q.axis(1, 0, 0, 1.5))),
    limb: R.mesh(new Geo().cyl(m.fur, [0, 0, 0], 1.2, 1, 1, 7)),
    joint: R.mesh(new Geo().ball(m.fur, [0, 0, 0], 1.15)),
  };
});

// ---------- game state ----------
let dummies = [], pieces = [];
let game = { phase: 'idle', members: [], map: 0, result: '' }, gameAt = 0, localGame = null, robot = null, sentTag = 0, shownRound = '';
const myKey = () => ws && ws.readyState === 1 ? myId : 0;
const mine = () => game.members.find(m => m[0] === myKey());
const memberOf = id => game.members.find(m => m[0] === id);
const timeLeft = () => Math.max(0, (game.left || 0) - (performance.now() - gameAt));
const frozen = () => { const m = mine(); return !!(m && m[3] && game.phase === 'play' && (game.freeze || 0) > performance.now() - gameAt); };
const inMode = () => zoneAt(me.pos[0]);
// which monster a player looks like right now (-1 = normal monkey)
const bigMe = () => monsterFor(myKey()) >= 0;
let heldBy = null, splats = [];
const monsterFor = id => { const m = memberOf(id); return m && (game.phase === 'vote' || m[3]) ? m[1] : -1; };

function teleport(x, z) {
  const off = Q.rot(yawQ(me.yaw), head.local);
  me.pos = [x - off[0], 0, z - off[2]]; me.vel = [0, 0, 0]; me.history = [];
  hands.forEach(h => { h.anchor = null; h.prevRel = null; h.prevTip = null; });
}
function sendMode(m) {
  if (ws && ws.readyState === 1) return send(m);
  if (!localGame) { localGame = new MonsterGame(onGame); setInterval(() => localGame.tick(), 500); }
  if (m.t === 'mode') m.join ? localGame.join(0) : localGame.leave(0);
  if (m.t === 'pick') localGame.pick(0, m.monster);
  if (m.t === 'vote') localGame.vote(0, m.map);
  if (m.t === 'robot') localGame.soloOver(0);
  if (m.t === 'role') localGame.role(0);
}
function onGame(state) {
  if (state.t === 'pop') return onPop(state);
  if (state.phase === 'play' && game.phase !== 'play') { pieces = []; splats = []; } // old bodies are cleared when a new round starts
  if (state.phase !== 'play') heldBy = null;
  game = state; gameAt = performance.now();
  const m = mine();
  if (!m) return;
  // move to the right room when a round starts or ends
  const round = m[4] && game.phase === 'play' ? 'map' + game.map : 'lobby';
  if (round === shownRound) return;
  shownRound = round; robot = null; dummies = []; heldBy = null; hands.forEach(h => h.victim = h.piece = null);
  if (round !== 'lobby') { pieces = []; splats = []; }
  if (round === 'lobby') teleport(LOBBY.x, LOBBY.z + 4);
  else {
    const a = ARENAS[game.map];
    teleport(a.x + (m[3] ? 0 : (Math.random() * 10 - 5)), a.z + (m[3] ? -13 : 13));
    beep(m[3] ? 110 : 600, .5, 'sawtooth');
  }
}
function joinMode() {
  if (inMode()) return;
  hands.forEach(release); shownRound = '';
  me.yaw = 0; teleport(LOBBY.x, LOBBY.z + 4);
  sendMode({ t: 'mode', join: true }); beep(500, .3, 'triangle');
}
function leaveMode() {
  sendMode({ t: 'mode', join: false });
  game = { phase: 'idle', members: [], map: 0, result: '' }; shownRound = ''; robot = null; dummies = []; pieces = []; splats = []; heldBy = null;
  me.yaw = 0; teleport(0, 2);
}

// ---------- buttons you touch ----------
const JOIN = [0, .95, 6];
const leaveSpot = z => [z.x + z.half - 1, 1, z.z + z.half - 1];
function buttons() {
  if (!inMode()) return [{ id: 'join', p: JOIN, r: .45, act: joinMode }];
  const i = zoneIndex(me.pos), list = [{ id: 'leave', p: leaveSpot(ZONES[i]), r: .55, act: leaveMode }];
  if (i === 0) {
    list.push({ id: 'role', p: [LOBBY.x - 8, .9, LOBBY.z], r: .65, act: () => sendMode({ t: 'role' }) });
    MONSTERS.forEach((_, k) => list.push({ id: 'pick' + k, p: [LOBBY.x - 4.5 + k * 3, .8, LOBBY.z - 7], r: .6, act: () => sendMode({ t: 'pick', monster: k }) }));
    MAPS.forEach((_, k) => list.push({ id: 'vote' + k, p: [LOBBY.x + 8, .9, LOBBY.z - 3 + k * 3], r: .65, act: () => sendMode({ t: 'vote', map: k }) }));
  }
  return list;
}
function press(point, reach) {
  if (hunting()) { // keyboard preview: E pops whoever is close
    const near = survivors().find(s => Math.hypot(s.p[0] - head.p[0], s.p[2] - head.p[2]) < 1.8);
    if (near) { pop(near, 'body'); return true; }
  }
  const hit = buttons().find(b => V.len(V.sub(point, b.p)) < Math.max(b.r, reach || 0));
  if (!hit) return false;
  beep(800, .1, 'triangle'); hit.act(); return true;
}

function modeUpdate(dt) {
  for (const h of hands) {
    const hit = buttons().find(b => V.len(V.sub(h.p, b.p)) < b.r), id = hit ? hit.id : null;
    if (id && id !== h.button) { beep(800, .1, 'triangle'); hit.act(); }
    h.button = id;
  }
  movePieces(dt);
  const m = mine();
  if (game.phase !== 'play' || !m || !m[4] || !inMode()) return;
  const alone = game.members.filter(x => x[4]).length === 1;
  if (alone && m[3]) runDummies(dt);
  // you're the monster: GRIP to grab and hold. Grab with both hands and pull apart to tear.
  hands.forEach((h, i) => {
    if (!h.grip || !hunting()) return letGo(h, i);
    if (h.piece) { h.piece.p = h.p.slice(); h.piece.v = [0, 0, 0]; return; }
    if (h.victim) return;
    for (const s of survivors()) {
      const part = V.len(V.sub(h.p, s.p.slice(0, 3))) < .34 ? 'head' : V.len(V.sub(h.p, [s.p[0], s.p[1] - .25, s.p[2]])) < .5 ? 'body' : null;
      if (!part) continue;
      h.victim = { id: s.id, part }; beep(200, .1);
      if (!hands[1 - i].victim) send({ t: 'hold', id: s.id, hand: i, on: 1 });
      return;
    }
    h.piece = pieces.find(b => b.mesh && V.len(V.sub(h.p, b.p)) < .35) || null; // pick up what's left
  });
  const [a, b] = hands;
  if (a.victim && b.victim && a.victim.id === b.victim.id) {
    const apart = V.len(V.sub(a.p, b.p));
    a.victim.start ??= apart;
    if (apart - a.victim.start > .35) {
      const s = survivors().find(s => s.id === a.victim.id);
      if (s) pop(s, a.victim.part === 'head' || b.victim.part === 'head' ? 'head' : 'body');
      a.victim = b.victim = null;
    }
  } else if (a.victim) delete a.victim.start;
  // playing alone: a robot monster chases you
  if (alone && !m[3]) {
    const a = ARENAS[game.map];
    if (!robot) robot = { p: [a.x, 1, a.z - 13], wait: 5 };
    if ((robot.wait -= dt) > 0) return;
    const to = V.sub(head.p, robot.p), d = V.len(to);
    robot.p = V.add(robot.p, V.mul(V.norm(to), Math.min(d, 2.1 * dt))); // floats over walls, so keep moving!
    if (d < .5) { robot = null; beep(70, .8, 'sawtooth', .3); sendMode({ t: 'robot' }); }
  }
}

// ---------- popping monkeys apart (toy style) ----------
function letGo(h, i) {
  if (h.piece) h.piece.v = [0, 0, 0];
  const other = hands[1 - i];
  if (h.victim && !dummies.length) // still held if the other hand has them too
    send(other.victim && other.victim.id === h.victim.id ? { t: 'hold', id: h.victim.id, hand: 1 - i, on: 1 } : { t: 'hold', id: h.victim.id, hand: i, on: 0 });
  h.victim = h.piece = null;
}
// while a monster holds you, you dangle from their hand
function carried() {
  if (!heldBy) return false;
  const o = others.get(heldBy.by);
  if (!o || game.phase !== 'play') { heldBy = null; return false; }
  const at = heldBy.hand ? 14 : 7;
  me.pos = V.sub(V.add(o.p.slice(at, at + 3), [0, .25, 0]), Q.rot(yawQ(me.yaw), head.local));
  me.vel = [0, 0, 0]; me.history = []; hands.forEach(h => h.anchor = null);
  return true;
}
// heavy monster footsteps, louder the closer they are
const steps = new Map();
function footsteps() {
  const walkers = [...others].filter(([id]) => monsterFor(id) >= 0).map(([id, o]) => [id, o.p]);
  if (bigMe() && game.phase === 'play') walkers.push(['me', head.p]);
  if (robot) walkers.push(['robot', robot.p]);
  for (const [id, p] of walkers) {
    const s = steps.get(id) || { x: p[0], z: p[2], walked: 0 };
    s.walked += Math.min(.5, Math.hypot(p[0] - s.x, p[2] - s.z)); s.x = p[0]; s.z = p[2];
    if (s.walked > .9) {
      s.walked = 0;
      const vol = .9 / (1 + Math.hypot(p[0] - head.p[0], p[2] - head.p[2]) * .18);
      beep(75, .28, 'sine', vol); beep(48, .2, 'square', vol * .35);
    }
    steps.set(id, s);
  }
}
const hunting = () => { const m = mine(); return !!(m && m[3] && m[4] && game.phase === 'play' && inMode() && !frozen()); };
function survivors() {
  if (dummies.length) return dummies;
  return [...others].filter(([id]) => { const x = memberOf(id); return x && x[4] && !x[3]; }).map(([id, o]) => ({ id, p: o.p }));
}
function pop(s, part) {
  if (performance.now() - sentTag < 400) return;
  sentTag = performance.now();
  if (!dummies.length) return send({ t: 'tag', id: s.id, part });
  onPop({ id: s.id, part });
  hands.forEach(h => h.victim = null);
  dummies = dummies.filter(d => d.id !== s.id);
  if (!dummies.length) sendMode({ t: 'robot' });
}
const rand = n => (Math.random() - .5) * n;
function onPop({ id, part }) {
  beep(320, .25, 'square', .25); setTimeout(() => beep(900, .2, 'triangle'), 80);
  const dummy = dummies.find(d => d.id === id), self = id === myKey() && !dummy;
  const p = dummy ? dummy.p : self ? Object.assign([...head.p], { 22: color }) : others.get(id)?.p;
  if (self) heldBy = null;
  if (!p) return;
  const at = p.slice(0, 3), look = looks[p[22]] || looks[0], chest = [at[0], at[1] - .2, at[2]], hips = [at[0], at[1] - .45, at[2]];
  for (let i = 0; i < 36; i++) pieces.push({ kind: 'goo', color: i % 2, p: chest.slice(), v: [rand(4), 1 + Math.random() * 3, rand(4)], life: 1.2 });
  for (let i = 0; i < 9; i++) splats.push({ color: i % 2, p: [at[0] + rand(1.6), .012 + i * .001, at[2] + rand(1.6)], size: .1 + Math.random() * .22, turn: rand(6) });
  // these stay on the ground until the next round
  const add = (mesh, from, v, scale, rest) => pieces.push({ mesh, p: from.slice(), v, scale, rest, life: Infinity, spin: rand(14) });
  add(look.head, at, part === 'head' ? [rand(2), 4, rand(2)] : [rand(1), 2, rand(1)], 1, .18);
  if (part === 'head') add(look.torso, chest, [rand(1), 1, rand(1)], 1, .2);
  else {
    add(look.torso, chest, [-1.5, 2.5, rand(1)], 1, .2);
    add(look.joint, hips, [1.5, 1.5, rand(1)], .17, .16);
  }
  for (const s of [-1, 1]) add(look.hand, chest, [s * 2 + rand(1), 2, rand(2)], 1.2, .07);
}
function movePieces(dt) {
  for (const b of pieces) {
    if (hands.some(h => h.piece === b)) continue;
    b.life -= dt; b.v[1] -= 9.8 * dt; b.p = V.add(b.p, V.mul(b.v, dt));
    const floor = b.rest || .02;
    if (b.p[1] < floor) { b.p[1] = floor; b.v = [b.v[0] * .7, b.v[1] < -1 ? -b.v[1] * .4 : 0, b.v[2] * .7]; b.spin = (b.spin || 0) * .7; }
    b.angle = (b.angle || 0) + (b.spin ?? 8) * dt;
  }
  pieces = pieces.filter(b => b.life > 0);
}
// practice monkeys for when you're the only player
function runDummies(dt) {
  const a = ARENAS[game.map];
  if (!dummies.length) dummies = [-5, 0, 5].map((x, i) => ({ id: 'dummy' + i, x: a.x + x, z: a.z + 8, turn: i, p: [] }));
  for (const d of dummies) {
    const by = hands.find(h => h.victim && h.victim.id === d.id);
    if (by) { d.x = by.p[0]; d.z = by.p[2]; }
    const y = by ? by.p[1] + .25 : .85;
    const dx = d.x - head.p[0], dz = d.z - head.p[2], dist = Math.hypot(dx, dz);
    d.turn += dt * rand(4);
    const scared = dist < 6 && dist > .9, speed = by ? 0 : scared ? 1.5 : .5; // they freeze with fright up close
    const dir = scared ? Math.atan2(dx, dz) + Math.sin(d.turn) * .7 : d.turn;
    if (!by && dist > .9) { d.x += Math.sin(dir) * speed * dt; d.z += Math.cos(dir) * speed * dt; }
    const hit = by ? null : collide([d.x, .5, d.z], .3);
    if (hit) { d.x = hit.p[0]; d.z = hit.p[2]; }
    d.x = Math.max(a.x - 15, Math.min(a.x + 15, d.x)); d.z = Math.max(a.z - 15, Math.min(a.z + 15, d.z));
    const q = yawQ(dist < 2 ? Math.atan2(dx, dz) : dir + Math.PI), at = v => V.add([d.x, y, d.z], Q.rot(q, v));
    d.p = [d.x, y, d.z, ...q, ...at([-.35, -.4, -.15]), ...q, ...at([.35, -.4, -.15]), ...q, -1, +d.id.slice(5) + 4, 0, 0, 0];
    d.p.id = d.id;
  }
}

// ---------- drawing ----------
const statueSpots = MONSTERS.map((_, k) => [LOBBY.x - 4.5 + k * 3, 1.55, LOBBY.z - 7]);
const propsMesh = R.mesh((() => {
  const g = new Geo(), red = [.9, .12, .1], stone = [.45, .42, .5];
  g.cyl(stone, [JOIN[0], 0, JOIN[2]], .45, .3, .8, 10).cyl(red, [JOIN[0], .8, JOIN[2]], .28, .24, .16, 14);
  for (const x of [-1, 1]) g.cyl(stone, [JOIN[0] + x, 0, JOIN[2] + .35], .09, .09, 2.9, 7);
  statueSpots.forEach(p => g.cyl(stone, [p[0], 0, p[2]], .6, .45, 1.1, 10));
  MAPS.forEach((_, k) => g.cyl(stone, [LOBBY.x + 8, 0, LOBBY.z - 3 + k * 3], .5, .35, .75, 10).cyl([.2, .75, .35], [LOBBY.x + 8, .75, LOBBY.z - 3 + k * 3], .3, .26, .15, 12));
  g.cyl(stone, [LOBBY.x - 8, 0, LOBBY.z], .5, .35, .75, 10).cyl(red, [LOBBY.x - 8, .75, LOBBY.z], .3, .26, .15, 12);
  for (const z of ZONES) { const p = leaveSpot(z); g.cyl(stone, [p[0], 0, p[2]], .3, .2, .9, 8).cyl([1, .75, .1], [p[0], .9, p[2]], .2, .17, .14, 12); }
  return g;
})());
const GOO = [[.45, .95, .15], [.65, .25, .95]];
const goo = GOO.map(c => R.mesh(new Geo().ball(c, [0, 0, 0], .035, .035, .035, 6)));
const splatMesh = GOO.map(c => R.mesh(new Geo().cyl(c, [0, 0, 0], 1, 1, .004, 11).cyl(c, [.9, 0, .5], .35, .35, .004, 8).cyl(c, [-.7, 0, -.9], .25, .25, .004, 8)));
const modeSign = R.label(2.2, 1), lobbySign = R.label(5, 2.6, 270), pickSigns = MONSTERS.map(() => R.label(1.3, .55)), voteSigns = MAPS.map(() => R.label(1.6, .8));
const roleSign = R.label(1.7, .85), leaveSign = R.label(1, .5), resultSign = R.label(2.4, 1.2);
modeSign.set(['MONSTER TAG', 'Touch the red button to JOIN']);
leaveSign.set(['LEAVE', 'Back to camp']);
function modeScene(items, labels) {
  const now = performance.now() / 1000, spin = yawQ(Math.sin(now) * .4 + Math.PI);
  items.push([propsMesh, M.trs([0, 0, 0])]);
  roomMeshes.forEach(r => items.push([r, M.trs([0, 0, 0])]));
  // big monster above the join button
  const big = monsterLooks[Math.floor(now / 3) % 4];
  items.push([big.head, M.trs([JOIN[0], 2.6 + Math.sin(now * 2) * .08, JOIN[2] + .35], yawQ(Math.sin(now) * .4), [2.6, 2.6, 2.6])]);
  labels.push([modeSign, M.trs([JOIN[0], 1.65, JOIN[2] + .3], yawQ(Math.PI))]);
  if (!inMode()) return;
  const m = mine(), count = i => game.members.filter(x => x[2] === i).length, secs = Math.ceil(timeLeft() / 1000);
  statueSpots.forEach((p, k) => {
    items.push([monsterLooks[k].head, M.trs(p, spin, [1.8, 1.8, 1.8])]);
    pickSigns[k].set([MONSTERS[k].name, m && m[1] === k ? 'YOUR PICK' : 'Touch to pick']);
    labels.push([pickSigns[k], M.trs([p[0], 2.45, p[2]])]);
  });
  roleSign.set(['BE THE MONSTER', m && m[5] ? 'ON: you asked' : 'Touch to turn on']);
  labels.push([roleSign, M.trs([LOBBY.x - 8, 1.85, LOBBY.z], yawQ(Math.PI / 2))]);
  MAPS.forEach((name, k) => {
    voteSigns[k].set([name, `${count(k)} vote${count(k) === 1 ? '' : 's'}`, m && m[2] === k ? 'YOUR VOTE' : '']);
    labels.push([voteSigns[k], M.trs([LOBBY.x + 8.4, 1.75, LOBBY.z - 3 + k * 3], yawQ(-Math.PI / 2))]);
  });
  lobbySign.set(game.phase === 'play' ? ['Round in progress', 'You join the next one', `${secs}s left`]
    : [game.result || 'MONSTER TAG', `Round starts in ${secs}s`, 'Pick a monster (back)', 'Vote for a map (right side)', 'BE THE MONSTER (left side)', `${game.members.length} playing`]);
  labels.push([lobbySign, M.trs([LOBBY.x - 10.6, 2.6, LOBBY.z], yawQ(Math.PI / 2))]);
  const zone = ZONES[zoneIndex(me.pos)], l = leaveSpot(zone);
  labels.push([leaveSign, M.trs([l[0], 1.65, l[2]], yawQ(facing(head.q)))]);
  for (const d of dummies) if (d.p.length) monkey(items, d.p, -1, false);
  for (const s of splats) items.push([splatMesh[s.color], M.trs(s.p, yawQ(s.turn), [s.size, 1, s.size])]);
  for (const b of pieces) {
    if (b.kind) items.push([goo[b.color], M.trs(b.p)]);
    else items.push([b.mesh, M.trs(b.p, Q.axis(.8, 0, .6, b.angle), [b.scale, b.scale, b.scale])]);
  }
  if (robot) {
    const q = yawQ(Math.atan2(robot.p[0] - head.p[0], robot.p[2] - head.p[2]));
    items.push([monsterLooks[m[1]].head, M.trs(robot.p, q, [2.4, 2.4, 2.4])], [monsterLooks[m[1]].torso, M.trs(robot.p, q, [2.4, 2.4, 2.4])]);
  }
  if (game.phase === 'play' && zoneIndex(me.pos) > 0 && m) { // short message in front of you
    const elapsed = 120000 - timeLeft();
    if (elapsed < 6000) {
      resultSign.set(m[3] ? ['YOU ARE THE MONSTER', `Wait ${Math.max(1, Math.ceil((5000 - elapsed) / 1000))}...`, 'GRIP with both hands, pull apart!'] : ['RUN!', 'A monster is coming']);
      labels.push([resultSign, M.trs(V.add(head.p, Q.rot(yawQ(facing(head.q)), [0, .35, -2.2])), yawQ(facing(head.q)))]);
    }
  }
}
function modeWrist() {
  const m = mine();
  if (!inMode() || !m) return null;
  const secs = Math.ceil(timeLeft() / 1000);
  if (game.phase !== 'play' || !m[4]) return ['Monster Tag', `Next: ${secs}s`];
  return [m[3] ? 'MONSTER' : 'SURVIVOR', `${secs}s left`, `${dummies.length || game.members.filter(x => x[4] && !x[3]).length} survivors`];
}
