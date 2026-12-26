// War: Team Monkeys against Team Monsters, with toy blasters, buggies and tanks. First team to 30 splats wins.
const WAR = { x: 0, z: 400, hx: 42, hz: 56 };
const inWar = p => p[2] > 300 && p[2] < 500 && Math.abs(p[0]) < 90;
const BASES = [null, [0, 448], [0, 352]]; // monkeys, monsters
const GUN_LIST = [
  { id: 'banana', name: 'Banana Blaster', dmg: 20, gap: .22, speed: 40, drop: 0, life: 1.4, sound: 'zap' },
  { id: 'coconut', name: 'Coconut Cannon', dmg: 60, gap: 1, speed: 20, drop: 9.8, life: 3, splash: 2.6, sound: 'boom' },
  { id: 'splat', name: 'Splat Shotgun', dmg: 12, gap: .8, speed: 32, drop: 3, life: .4, pellets: 6, spread: .09, sound: 'splat' },
  { id: 'sniper', name: 'Pine Sniper', dmg: 80, gap: 1.3, speed: 100, drop: 0, life: 1.2, sound: 'crack' },
];
const SHELL = { id: 'shell', name: 'Tank Cannon', dmg: 90, gap: 1.6, speed: 45, drop: 4, life: 3, splash: 3.5, sound: 'boom' };
const gunById = id => id === 'shell' ? SHELL : GUN_LIST.find(g => g.id === id);
let war = { members: [], score: [0, 0], seats: [null, null, null, null], veh: null };
let shots = [], bots = [], localWar = null, lastFire = 0, ouchSum = 0, ouchAt = 0, warBanner = null, hurtAt = 0;
const rack = t => GUN_LIST.map((_, i) => [BASES[t][0] - 2.4 + i * 1.6, 1, BASES[t][1] + (t === 1 ? -3 : 3)]);
const vehicles = WarGame.HOMES.map(([x, z], i) => ({ type: i < 2 ? 'buggy' : 'tank', x, z, yaw: z > 400 ? 0 : Math.PI, show: [x, z], sent: 0 }));
const warMember = id => war.members.find(m => m[0] === id);
const warSide = id => String(id).startsWith('bot') ? bots.find(b => b.id === id)?.team || 0 : id === myKey() ? team : warMember(id)?.[1] || 0;
const mySeat = () => team ? war.seats.findIndex(id => id === myKey()) : -1;
const myHp = () => warMember(myKey())?.[2] ?? 100;

// ---------- talking to the server (or to ourselves when offline) ----------
function sendWar(m) {
  if (ws && ws.readyState === 1) return send({ t: 'war', ...m });
  localWar ||= new WarGame(onWar);
  if (m.op === 'join') localWar.join(0, m.team);
  if (m.op === 'leave') localWar.leave(0);
  if (m.op === 'seat') localWar.seat(0, m.i);
  if (m.op === 'ouch') localWar.ouch(0, m.dmg);
  if (m.op === 'botDown') localWar.botDown(0);
}
function onWar(m) {
  if (m.t === 'war') {
    war = m;
    m.veh?.forEach(([x, z, yaw], i) => { if (i !== mySeat()) Object.assign(vehicles[i], { x, z, yaw }); });
  } else if (m.t === 'veh') { const [x, z, yaw] = m.v; Object.assign(vehicles[m.i], { x, z, yaw }); }
  else if (m.t === 'shot') { if (team) spawnShots(gunById(m.gun) || GUN_LIST[0], m.o, m.d, 'them'); }
  else if (m.t === 'warwin') { warBanner = { text: m.team === 1 ? 'MONKEYS WIN!' : 'MONSTERS WIN!', until: performance.now() + 6000 }; sfx('horn'); }
  else if (m.t === 'splat') {
    const p = m.id === myKey() ? head.p : others.get(m.id)?.p;
    if (p) burst(p.slice(0, 3));
    if (m.id === myKey()) respawn('You got splatted!');
  }
}
function burst(at) {
  for (let i = 0; i < 26; i++) pieces.push({ kind: 'goo', color: i % 2, p: [at[0], at[1] - .2, at[2]], v: [Math.random() * 5 - 2.5, 1 + Math.random() * 3, Math.random() * 5 - 2.5], life: 1 });
  sfx('pop', { at });
}

// ---------- joining and leaving ----------
function respawn(text) {
  const [x, z] = BASES[team];
  me.yaw = team === 1 ? 0 : Math.PI;
  teleport(x + Math.random() * 8 - 4, z); me.vel = [0, 0, 0]; hurtAt = performance.now();
  if (text) note = text;
}
function joinWar(side) {
  if (inMode()) leaveMode();
  hands.forEach(h => { release(h); h.anchor = null; });
  team = side; shots = []; bots = []; respawn(''); sendWar({ op: 'join', team }); sfx('join');
}
function leaveWar() {
  sendWar({ op: 'leave' }); team = 0; shots = []; bots = []; me.yaw = 0; teleport(5, 8);
}
const CAMP_BUTTONS = [[4, .95, 11], [6.4, .95, 11]];
const warCampButtons = () => [1, 2].map(t => ({ id: 'war' + t, p: CAMP_BUTTONS[t - 1], r: .45, act: () => joinWar(t) }));
const warLeaveSpot = t => [BASES[t][0] + 8, 1, BASES[t][1]];
function warButtons() {
  if (!team) return [];
  return [{ id: 'warLeave', p: warLeaveSpot(team), r: .5, act: leaveWar },
    ...rack(team).map((p, i) => ({ id: 'gun' + i, p, r: .45, act: () => { gun = i; note = GUN_LIST[i].name; sfx('equip'); } }))];
}

// ---------- the battlefield ----------
const warBoxes = (() => {
  const list = [], add = (x, z, w, height, d, col, style, y = 0) => list.push({ cx: x, cz: 400 + z, w, height, d, y, col, style });
  add(0, 0, WAR.hx * 2, .4, WAR.hz * 2, [.55, .62, .3], 'floor', -.4);
  for (const s of [-1, 1]) { add(s * (WAR.hx + .5), 0, 1, 3, WAR.hz * 2 + 2, STONE, 'stone'); add(0, s * (WAR.hz + .5), WAR.hx * 2, 3, 1, STONE, 'stone'); }
  // the same cover on both halves, so it's fair
  for (const s of [-1, 1]) {
    for (const [x, z, w, d, h] of [[-20, 12, 7, 1, 1.6], [18, 16, 7, 1, 1.6], [0, 24, 8, 1, 1.3], [-30, 30, 1, 7, 1.8], [30, 26, 1, 7, 1.8], [8, 34, 6, 1, 1.5]]) add(s * x, s * z, w, h, d, WOODS, 'logs');
    for (const [x, z] of [[-9, 14], [10, 7], [24, 36], [-22, 40], [33, 8], [-36, 14]]) { add(s * x, s * z, 1.4, 1.2, 1.4, PLANK, 'crate'); add(s * (x + 1.4), s * z, 1, .8, 1, PLANK, 'crate'); }
    // a lookout tower
    add(s * 28, s * -2, 4.4, .3, 4.4, PLANK, 'planks', 2.6);
    for (const a of [-1.9, 1.9]) for (const b of [-1.9, 1.9]) add(s * 28 + a, s * -2 + b, .35, 2.6, .35, TRUNK, 'trunk');
    for (let i = 0; i < 5; i++) add(s * (22.6 + i * .8), s * -2, .8, (i + 1) * .52, 1.8, PLANK, 'planks');
  }
  add(0, 0, 9, 1, 9, STONE, 'stone'); add(0, 0, 4, 1, 4, STONE, 'stone', 1); // the hill in the middle
  return list;
})();
const warSolids = warBoxes.slice(1).map(b => [b.cx - b.w / 2, b.cx + b.w / 2, b.y, b.y + b.height, b.cz - b.d / 2, b.cz + b.d / 2]);
function warClamp(p) {
  p[0] = Math.max(-WAR.hx + .2, Math.min(WAR.hx - .2, p[0]));
  p[2] = Math.max(WAR.z - WAR.hz + .2, Math.min(WAR.z + WAR.hz - .2, p[2]));
}
const warMesh = R.mesh((() => {
  const g = new Geo(); let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const b of warBoxes) if (b.style === 'floor') g.box(b.col, [b.cx, -.2, b.cz], b.w, .4, b.d); else drawBox(g, b);
  for (let i = 0; i < 900; i++) { const x = r() * 84 - 42, z = 344 + r() * 112; if (Math.hypot(x, z - 400) < 7) continue; for (let k = -1; k < 2; k++) g.cyl([.45, .6 + r() * .12, .2], [x + k * .04, 0, z], .02, 0, .1 + r() * .18, 3, Q.axis(0, 0, 1, k * .45)); }
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283;
    peak(g, Math.cos(a) * 78, 400 + Math.sin(a) * 92, 16 + r() * 6, 24 + r() * 18, 9, [[0, 1], [.3, .68], [.65, .34], [1, .01]], j => { const k = .86 + r() * .26; return j === 2 ? [[.93, .95, 1], 9] : [[.5 * k, .5 * k, .56 * k], 9]; }, r); }
  for (const t of [1, 2]) { // flags, gun racks and leave posts
    const [x, z] = BASES[t], col = t === 1 ? [.15, .45, .95] : [.9, .15, .12], back = t === 1 ? 4 : -4;
    g.cyl(BARK, [x, 0, z + back], .12, .1, 6, 8).box(col, [x + 1.1, 5.2, z + back], 2.1, 1.3, .08);
    g.box(PLANK, [x, .45, z + (t === 1 ? -3 : 3)], 6.6, .9, .8);
    const l = warLeaveSpot(t); g.cyl(STONE, [l[0], 0, l[2]], .3, .2, .9, 8).cyl([1, .75, .1], [l[0], .9, l[2]], .2, .17, .14, 12);
  }
  return g;
})());
const warButtonMesh = R.mesh((() => {
  const g = new Geo();
  CAMP_BUTTONS.forEach(([x, , z], i) => g.cyl([.45, .42, .5], [x, 0, z], .4, .28, .8, 10).cyl(i ? [.9, .15, .12] : [.15, .45, .95], [x, .8, z], .26, .22, .16, 14));
  return g;
})());

// ---------- blaster and vehicle shapes ----------
const gunMeshes = GUN_LIST.map((_, i) => {
  const g = new Geo(), dark = [.16, .15, .19], fwd = Q.axis(1, 0, 0, -Math.PI / 2);
  g.box(dark, [0, -.07, .02], .045, .13, .06, Q.axis(1, 0, 0, -.25));
  if (i === 0) { g.box([1, .85, .1], [0, .02, -.1], .08, .09, .28); for (let k = 0; k < 4; k++) g.ball([1, .9, .15], [0, .02 + k * k * .006, -.27 - k * .06], .037 - k * .004, .037 - k * .004, .05, 7); g.ball(dark, [0, .09, -.47], .014); }
  if (i === 1) g.cyl([.42, .26, .14], [0, .03, .08], .085, .095, .46, 10, fwd).cyl(dark, [0, .03, -.36], .11, .11, .06, 10, fwd).ball([.5, .33, .18], [0, .14, -.02], .065);
  if (i === 2) { for (const x of [-.032, .032]) g.cyl(dark, [x, .03, 0], .03, .036, .42, 8, fwd); g.box([.3, .8, .35], [0, 0, -.06], .1, .08, .2).ball([.45, .95, .15], [0, .11, -.04], .06); }
  if (i === 3) g.box([.2, .45, .25], [0, .01, -.08], .06, .08, .4).cyl(dark, [0, .03, -.25], .018, .018, .55, 7, fwd).cyl(dark, [0, .1, -.02], .032, .032, .2, 8, fwd).box([.5, .3, .15], [0, -.02, .18], .05, .11, .18);
  return R.mesh(g);
});
const GRIP_TILT = Q.axis(1, 0, 0, -.8); // a held controller points a bit lower than its handle
const wheel = (g, x, z, r, w) => g.cyl([.1, .1, .12], [x - w / 2, r, z], r, r, w, 12, Q.axis(0, 0, 1, -Math.PI / 2)).cyl([.7, .72, .76], [x - w / 2 - .01, r, z], r * .4, r * .4, w + .02, 8, Q.axis(0, 0, 1, -Math.PI / 2));
const vehicleMesh = (type, col) => R.mesh((() => {
  const g = new Geo(), dark = [.16, .16, .2];
  if (type === 'buggy') {
    g.box(col, [0, .62, 0], 1.3, .32, 2.3).box(col, [0, .85, -.95], 1.1, .22, .6).box(dark, [0, .85, .55], 1.1, .2, .7);
    for (const x of [-.68, .68]) for (const z of [-.8, .8]) wheel(g, x, z, .4, .26);
    for (const x of [-.58, .58]) { for (const z of [-.45, .9]) g.cyl(dark, [x, .75, z], .04, .04, 1.05, 6); g.box(dark, [x, 1.8, .22], .07, .07, 1.42); g.ball([1, 1.001, .7], [x * .7, .75, -1.18], .09, .09, .05, 8); }
    for (const z of [-.45, .9]) g.box(dark, [0, 1.8, z], 1.2, .07, .07);
  } else {
    g.box(col, [0, .75, 0], 2, .65, 2.9).box(V.mul(col, .8), [0, 1.22, .2], 1.4, .35, 1.5);
    for (const x of [-1.15, 1.15]) { g.box(dark, [x, .42, 0], .42, .7, 3.1); for (let z = -1.2; z <= 1.2; z += .6) wheel(g, x, z, .3, .46); }
    for (const x of [-.6, .6]) g.box(V.mul(col, .7), [x, 1.55, .2], .1, .35, 1.4);
  }
  return g;
})());
const TEAM_COL = [[.2, .45, .9], [.85, .2, .14]];
const vehicleMeshes = vehicles.map((v, i) => vehicleMesh(v.type, TEAM_COL[i % 2]));
const barrel = R.mesh(new Geo().cyl([.2, .2, .24], [0, 0, 0], .12, .1, 1.9, 10, Q.axis(1, 0, 0, -Math.PI / 2)));

// ---------- getting in and driving ----------
function warGrab(h) {
  const i = vehicles.findIndex(v => Math.hypot(h.p[0] - v.x, h.p[2] - v.z) < (v.type === 'tank' ? 2.4 : 1.7) && h.p[1] < 2.4);
  if (i < 0 || mySeat() >= 0 || war.seats[i] !== null) return;
  sendWar({ op: 'seat', i }); sfx('hatch'); note = 'Left stick to drive. A or X to get out';
}
function getOut() {
  const i = mySeat();
  if (i < 0) return;
  const v = vehicles[i];
  sendWar({ op: 'seat', i: -1 }); war.seats[i] = null;
  teleport(v.x + Math.cos(v.yaw) * 2.2, v.z - Math.sin(v.yaw) * 2.2); warClamp(me.pos);
}
function driveMove(dt) {
  const i = mySeat();
  if (i < 0) return false;
  const v = vehicles[i], tank = v.type === 'tank', dead = x => Math.abs(x) < .15 ? 0 : x;
  const ahead = -dead(flyStick.y), side = dead(flyStick.x);
  const look = yawQ(head.yaw ?? me.yaw), dir = V.add(V.mul(Q.rot(look, [0, 0, -1]), ahead), V.mul(Q.rot(look, [1, 0, 0]), side));
  const l = V.len(dir), speed = (tank ? 5 : 11) * Math.min(1, l);
  hands.forEach(h => { h.anchor = null; h.prevRel = null; });
  if (l > .1) {
    const n = V.norm(dir), want = [v.x + n[0] * speed * dt, .7, v.z + n[2] * speed * dt], hit = collide(want, tank ? 1.3 : .95), to = hit ? hit.p : want;
    v.moved = Math.hypot(to[0] - v.x, to[2] - v.z) / Math.max(dt, .001);
    v.x = to[0]; v.z = to[2];
    v.x = Math.max(-40, Math.min(40, v.x)); v.z = Math.max(346, Math.min(454, v.z));
    // turn towards where it's going; going backwards doesn't spin it round
    let aim = Math.atan2(-n[0], -n[2]);
    if (ahead < -.3) aim += Math.PI;
    v.yaw += Math.atan2(Math.sin(aim - v.yaw), Math.cos(aim - v.yaw)) * Math.min(1, dt * 6);
  } else v.moved = 0;
  me.pos = V.sub([v.x, tank ? 2.35 : 1.45, v.z], Q.rot(yawQ(me.yaw), head.local));
  me.vel = [0, 0, 0]; me.history = [];
  if (performance.now() - v.sent > 90) { v.sent = performance.now(); if (ws && ws.readyState === 1) sendWar({ op: 'drive', i, x: +v.x.toFixed(2), z: +v.z.toFixed(2), yaw: +v.yaw.toFixed(2) }); }
  return true;
}
function warInput(frame, pads) {
  if (!team) return;
  if (pads[0]?.buttons[4]?.pressed || pads[1]?.buttons[4]?.pressed) getOut();
  for (const src of session.inputSources) if (src.handedness === 'right' && src.targetRaySpace) {
    const pose = frame.getPose(src.targetRaySpace, refSpace);
    if (pose) { const o = pose.transform.orientation; hands[1].aimQ = Q.mul(yawQ(me.yaw), [o.x, o.y, o.z, o.w]); }
  }
  if (pads[1]?.buttons[0]?.pressed) warFire();
}

// ---------- shooting ----------
function spawnShots(g, o, d, from) {
  for (let k = 0; k < (g.pellets || 1); k++) {
    const dir = V.norm(g.spread ? d.map(v => v + (Math.random() - .5) * 2 * g.spread) : d);
    shots.push({ g, from, p: o.slice(), v: V.mul(dir, g.speed), life: g.life });
  }
  sfx(g.sound, { at: o, vol: from === 'me' ? .8 : 1.4 });
}
function warFire() {
  if (!team) return;
  const i = mySeat(), tank = i >= 2, g = tank ? SHELL : GUN_LIST[gun], now = performance.now();
  if (now - lastFire < g.gap * 1000) return;
  lastFire = now;
  const q = hands[1].aimQ || head.q, d = Q.rot(q, [0, 0, -1]);
  const o = tank ? V.add([vehicles[i].x, 1.95, vehicles[i].z], V.mul(d, 2.2)) : V.add(hands[1].p, V.mul(d, .45));
  spawnShots(g, o, d, 'me');
  if (ws && ws.readyState === 1) sendWar({ op: 'shot', gun: g.id, o: o.map(v => +v.toFixed(2)), d: d.map(v => +v.toFixed(3)) });
}
const foes = () => [
  ...[...others].filter(([id, o]) => { const s = warSide(id); return s && s !== team && o.p[23] !== -1; }).map(([id, o]) => ({ id, p: o.p })),
  ...bots.filter(b => b.team !== team && b.down <= 0).map(b => ({ id: b.id, p: [b.x, b.y, b.z], bot: b })),
];
// how close the line from a to b passes to a point
function passes(a, b, point) {
  const ab = V.sub(b, a), l = V.dot(ab, ab), k = l ? Math.max(0, Math.min(1, V.dot(V.sub(point, a), ab) / l)) : 0;
  return V.len(V.sub(V.add(a, V.mul(ab, k)), point));
}
const blocked = p => p[1] < 0 || warSolids.some(([x0, x1, y0, y1, z0, z1]) => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1 && p[2] > z0 && p[2] < z1);
function moveShots(dt) {
  const hits = new Map(), mine = [head.p[0], head.p[1] - .25, head.p[2]];
  const hurt = (f, dmg, g) => { const h = hits.get(f.id) || { f, dmg: 0, n: 0, g }; h.dmg += dmg; h.n++; hits.set(f.id, h); };
  const targets = foes();
  for (const s of shots) {
    s.life -= dt;
    const steps = Math.max(1, Math.ceil(s.g.speed * dt / .4));
    for (let k = 0; k < steps && s.life > 0; k++) {
      const from = s.p;
      s.v = [s.v[0], s.v[1] - s.g.drop * dt / steps, s.v[2]];
      s.p = V.add(s.p, V.mul(s.v, dt / steps));
      let struck = null;
      if (s.from === 'me') struck = targets.find(f => passes(from, s.p, [f.p[0], f.p[1] - .25, f.p[2]]) < (warSide(f.id) === 2 ? .65 : .5) + (vehicles.some((v, i) => war.seats[i] === f.id) ? .7 : 0));
      if (s.from === 'bot' && passes(from, s.p, mine) < .45) { ouchSum += s.g.dmg * .5; hurtAt = performance.now(); s.life = 0; }
      if (struck || s.life > 0 && blocked(s.p)) {
        s.life = 0;
        if (struck && !s.g.splash) hurt(struck, s.g.dmg, s.g);
      }
    }
    if (s.life <= 0 && s.g.splash) { // coconuts and shells burst
      for (let i = 0; i < 18; i++) pieces.push({ kind: 'goo', color: i % 2, p: s.p.slice(), v: [Math.random() * 7 - 3.5, Math.random() * 4, Math.random() * 7 - 3.5], life: .7 });
      sfx('boom', { at: s.p.slice(), vol: 1.2 });
      if (s.from === 'me') for (const f of targets) if (V.len(V.sub(s.p, [f.p[0], f.p[1] - .25, f.p[2]])) < s.g.splash) hurt(f, s.g.dmg, s.g);
    }
  }
  shots = shots.filter(s => s.life > 0);
  for (const { f, dmg, n, g } of hits.values()) {
    sfx('splat', { at: f.p.slice(0, 3), vol: 1.4 });
    if (f.bot) hurtBot(f.bot, dmg);
    else if (ws && ws.readyState === 1) sendWar({ op: 'hit', id: f.id, gun: g.id, n: g.pellets ? n : 1 });
  }
}

// ---------- computer players, when nobody is on the other team ----------
function hurtBot(b, dmg) {
  if (b.down > 0) return;
  b.hp -= dmg;
  if (b.hp > 0) return;
  burst([b.x, b.y, b.z]); b.down = 4; sendWar({ op: 'botDown' });
}
function moveBots(dt) {
  const enemy = 3 - team;
  if (war.members.some(m => m[0] !== myKey() && m[1] === enemy)) { bots = []; return; }
  if (!bots.length) bots = [0, 1, 2, 3].map(i => ({ id: 'bot' + i, team: enemy, x: BASES[enemy][0] - 9 + i * 6, y: 1, z: BASES[enemy][1], hp: 100, down: 0, think: i * .4, cool: 2 + i * .5, way: null, q: [0, 0, 0, 1] }));
  for (const b of bots) {
    if (b.down > 0) { if ((b.down -= dt) <= 0) Object.assign(b, { hp: 100, x: BASES[enemy][0] + Math.random() * 16 - 8, z: BASES[enemy][1], way: null }); continue; }
    const dx = head.p[0] - b.x, dz = head.p[2] - b.z, dist = Math.hypot(dx, dz);
    if ((b.think -= dt) <= 0 || !b.way) { b.think = 1.5 + Math.random() * 2; const near = Math.random() < .7; b.way = near ? [head.p[0] + Math.random() * 20 - 10, head.p[2] + Math.random() * 20 - 10] : [Math.random() * 60 - 30, 400 + Math.random() * 70 - 35]; }
    const wx = b.way[0] - b.x, wz = b.way[1] - b.z, w = Math.hypot(wx, wz);
    if (w > .5 && dist > 4) {
      const want = [b.x + wx / w * 2.4 * dt, .5, b.z + wz / w * 2.4 * dt], hit = collide(want, .35), to = hit ? hit.p : want;
      if (Math.hypot(to[0] - b.x, to[2] - b.z) < 1.2 * dt) b.way = [b.x + wz / w * 6, b.z - wx / w * 6]; // go round
      b.x = to[0]; b.z = to[2];
    }
    b.q = yawQ(Math.atan2(-dx, -dz));
    const from = [b.x, b.y - .25, b.z], at = [head.p[0], head.p[1] - .25, head.p[2]];
    if ((b.cool -= dt) <= 0 && dist < 30) {
      b.cool = 1.4 + Math.random() * 1.4;
      const clear = Array.from({ length: 30 }, (_, k) => V.add(from, V.mul(V.sub(at, from), (k + 1) / 31))).every(p => !blocked(p));
      if (clear) spawnShots(GUN_LIST[0], from, V.norm(V.add(V.sub(at, from), [(Math.random() - .5) * dist * .08, (Math.random() - .5) * dist * .05, (Math.random() - .5) * dist * .08])), 'bot');
    }
  }
}
function botPose(b) {
  const at = v => V.add([b.x, b.y, b.z], Q.rot(b.q, v));
  const p = [b.x, b.y, b.z, ...b.q, ...at([-.3, -.45, -.15]), ...b.q, ...at([.3, -.35, -.35]), ...b.q, 10, +b.id.slice(3) + 1, 1, 0, 0, 0, 0];
  p.id = b.id; return p;
}

// ---------- every frame ----------
function warUpdate(dt) {
  if (!team) return;
  if (!inWar(me.pos)) { sendWar({ op: 'leave' }); team = 0; shots = []; bots = []; return; }
  moveBots(dt);
  moveShots(dt);
  const now = performance.now();
  if (ouchSum > 0 && now - ouchAt > 150) { sendWar({ op: 'ouch', dmg: Math.round(ouchSum) }); ouchSum = 0; ouchAt = now; }
  const i = mySeat();
  if (i >= 0 && vehicles[i].moved > 6 && now - vehicles[i].sent < 200) for (const f of foes()) if (Math.hypot(f.p[0] - vehicles[i].x, f.p[2] - vehicles[i].z) < 1.5 && f.p[1] < 2.4) {
    if (f.bot) hurtBot(f.bot, 100); else sendWar({ op: 'hit', id: f.id, gun: 'ram' }); // bonk!
  }
}
function warWrist() {
  const mine = war.score[team - 1], theirs = war.score[2 - team];
  return [team === 1 ? 'TEAM MONKEYS' : 'TEAM MONSTERS', `HP ${myHp()}`, `Us ${mine} - Them ${theirs}`, mySeat() >= 2 ? SHELL.name : GUN_LIST[gun].name];
}
const warSigns = [R.label(1.7, .8), R.label(1.7, .8)], warTitle = R.label(3, 1);
warSigns[0].set(['JOIN MONKEYS', 'War mode']); warSigns[1].set(['JOIN MONSTERS', 'War mode']);
warTitle.set(['WAR', 'Monkeys vs Monsters', 'First team to 30 wins']);
const gunSigns = GUN_LIST.map(g => { const l = R.label(1.3, .42); l.set([g.name]); return l; });
const warLeaveSign = R.label(1, .5), winSign = R.label(2.2, .7), hpSign = R.label(.6, .16);
warLeaveSign.set(['LEAVE', 'Back to camp']);
const shotMeshes = [[1, 1.001, .2], [1, 1.001, .75]].map(c => R.mesh(new Geo().ball(c, [0, 0, 0], .06, .06, .06, 7)));
const coconutShot = R.mesh(new Geo().ball([.45, .28, .14], [0, 0, 0], .17, .17, .17, 9));
const markMeshes = TEAM_COL.map(c => R.mesh((() => { const g = new Geo(); g.mat = 5; g.cyl(c, [0, 0, 0], 0, .08, .09, 4).cyl(c, [0, .09, 0], .08, 0, .09, 4); return g; })()));
function warScene(items, labels) {
  if (!inWar(me.pos)) {
    if (inMode() || inVent(me.pos[0])) return;
    items.push([warButtonMesh, M.trs([0, 0, 0])]);
    CAMP_BUTTONS.forEach(([x, , z], i) => labels.push([warSigns[i], M.trs([x + (i ? .55 : -.55), 1.65, z], yawQ(Math.PI))]));
    labels.push([warTitle, M.trs([5.2, 2.8, 11.1], yawQ(Math.PI))]);
    return;
  }
  items.push([warMesh, M.trs([0, 0, 0])]);
  if (!team) return;
  const face = yawQ(facing(head.q));
  rack(team).forEach((p, i) => {
    items.push([gunMeshes[i], M.trs(p, yawQ(Math.PI / 2), [1.5, 1.5, 1.5])]);
    labels.push([gunSigns[i], M.trs([p[0], 1.55 + (i % 2) * .25, p[2]], face)]);
  });
  const l = warLeaveSpot(team); labels.push([warLeaveSign, M.trs([l[0], 1.65, l[2]], face)]);
  vehicles.forEach((v, i) => {
    v.show = i === mySeat() ? [v.x, v.z] : [v.show[0] + (v.x - v.show[0]) * .25, v.show[1] + (v.z - v.show[1]) * .25];
    const q = yawQ(v.yaw), at = [v.show[0], 0, v.show[1]];
    items.push([vehicleMeshes[i], M.trs(at, q)]);
    if (v.type === 'tank') items.push([barrel, M.trs(V.add(at, [0, 1.5, 0]), i === mySeat() ? hands[1].aimQ || q : q)]);
  });
  for (const b of bots) if (b.down <= 0) monkey(items, botPose(b), 10, false, +b.id.slice(3) * 977);
  const mark = (p, side) => items.push([markMeshes[side - 1], M.trs([p[0], p[1] + .62, p[2]], yawQ(performance.now() / 500))]);
  for (const [id, o] of others) if (warSide(id) && o.show && o.p[23] !== -1) mark(o.show, warSide(id));
  for (const b of bots) if (b.down <= 0) mark([b.x, b.y, b.z], b.team);
  for (const s of shots) items.push([s.g.splash ? coconutShot : shotMeshes[s.from === 'me' ? 0 : 1], M.trs(s.p)]);
  if (mySeat() < 2) items.push([gunMeshes[gun], M.trs(hands[1].p, hands[1].aimQ || Q.mul(hands[1].q, GRIP_TILT))]);
  const ahead = V.add(head.p, Q.rot(head.q, [0, .28, -1.6]));
  if (warBanner && performance.now() < warBanner.until) { winSign.set([warBanner.text]); labels.push([winSign, M.trs(ahead, head.q)]); }
  if (performance.now() - hurtAt < 900) { hpSign.set([`HP ${myHp()}`]); labels.push([hpSign, M.trs(V.add(head.p, Q.rot(head.q, [0, -.22, -.9])), head.q)]); }
}
