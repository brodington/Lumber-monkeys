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
  const add = (cx, cz, w, height, d, col, y = 0) => list.push({ cx: x + cx, cz: z + cz, w, height, d, y, col });
  add(0, 0, h * 2, .4, h * 2, floor, -.4);
  for (const s of [-1, 1]) { add(s * (h + .3), 0, .6, 5, h * 2 + 1.2, wall); add(0, s * (h + .3), h * 2, 5, .6, wall); }
  extra(add);
  return list;
}
const ROOMS = [
  buildBoxes(LOBBY, [.3, .24, .42], [.42, .34, .58], () => {}),
  buildBoxes(ARENAS[0], [.45, .76, .28], [.45, .27, .14], add => {
    for (const [cx, cz, w, d] of [[-8, -6, 10, 1], [6, -9, 1, 9], [0, 0, 8, 1], [-9, 5, 1, 9], [8, 4, 10, 1], [-1, 10, 9, 1], [11, -3, 1, 6], [-4, -10, 1, 6]])
      add(cx, cz, w, 1.7, d, [.6, .4, .22]);
  }),
  buildBoxes(ARENAS[1], [.36, .62, .3], [.2, .4, .24], add => {
    for (const [cx, cz, height] of [[-9, -9, 3.5], [0, -10, 2], [9, -8, 4], [-10, 1, 2.5], [-3, -2, 1.2], [4, 2, 3], [11, 4, 2], [-7, 10, 4], [3, 10, 1.5]]) {
      add(cx, cz, 1.2, height, 1.2, [.55, .34, .18]); add(cx, cz, 2.8, .3, 2.8, [.25, .68, .25], height);
    }
  }),
  buildBoxes(ARENAS[2], [.72, .66, .55], [.45, .46, .5], add => {
    const stone = [.62, .63, .68];
    for (const [cx, cz] of [[-9, -8], [9, -8], [-9, 8], [9, 8]]) { add(cx, cz, 4, 1.2, 4, stone); add(cx, cz, 2, 2.4, 2, stone); }
    for (const cx of [-4, 4]) for (const cz of [-3, 3]) add(cx, cz, 1, 4, 1, stone);
    add(0, -3, 9, .4, 1, stone, 4); add(0, 3, 9, .4, 1, stone, 4); add(0, 0, 3, 1, 3, stone);
  }),
];
const roomMeshes = ROOMS.map(list => {
  const g = new Geo();
  for (const b of list) g.box(b.col, [b.cx, b.y + b.height / 2, b.cz], b.w, b.height, b.d);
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

// ---------- developer head: rainbow, sparkly, with DEVELOPER on top ----------
const hue = h => [0, 4, 2].map(o => Math.max(.1, Math.min(1, Math.abs((h * 6 + o) % 6 - 3) - 1)));
const devHeads = Array.from({ length: 18 }, (_, i) => ({ head: buildHead(hue(i / 18)), fur: hue(i / 18) }))
  .map(d => ({ head: d.head, lids: R.mesh([-1, 1].reduce((g, s) => g.ball(d.fur, [s * .065, .025, -.208], .04), new Geo())) }));
const FONT = { D: '110101101101110', E: '111100110100111', V: '101101101101010', L: '100100100100111', O: '111101101101111', P: '110101110100100', R: '110101110101101' };
const devText = hueIndex => {
  const g = new Geo(), word = 'DEVELOPER', s = .011, col = hue(hueIndex / 18);
  g.box(DARK, [0, 0, 0], word.length * 4 * s + s, 7 * s, .008);
  [...word].forEach((c, n) => [...FONT[c]].forEach((bit, i) => {
    if (bit !== '1') return;
    const x = (n * 4 + i % 3 - (word.length * 4 - 2) / 2) * s, y = (2 - Math.floor(i / 3)) * s;
    for (const side of [-1, 1]) g.box(col, [side * x, y, side * .006], s, s, .004); // readable from front and back
  }));
  return R.mesh(g);
};
const devSigns = Array.from({ length: 18 }, (_, i) => devText(i));
const devFrame = () => Math.floor(performance.now() / 110) % 18;
function devExtras(items, hp, hq) {
  const i = devFrame();
  items.push([devSigns[(i + 9) % 18], M.trs(V.add(hp, [0, .34, 0]), yawQ(facing(hq)))]);
  sparkle(items, [hp[0], hp[1] - .12, hp[2]], .32, .5, 12, .6);
}

// ---------- game state ----------
let game = { phase: 'idle', members: [], map: 0, result: '' }, gameAt = 0, localGame = null, robot = null, sentTag = 0, shownRound = '';
const myKey = () => ws && ws.readyState === 1 ? myId : 0;
const mine = () => game.members.find(m => m[0] === myKey());
const memberOf = id => game.members.find(m => m[0] === id);
const timeLeft = () => Math.max(0, (game.left || 0) - (performance.now() - gameAt));
const frozen = () => { const m = mine(); return !!(m && m[3] && game.phase === 'play' && (game.freeze || 0) > performance.now() - gameAt); };
const inMode = () => zoneAt(me.pos[0]);
// which monster a player looks like right now (-1 = normal monkey)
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
  if (m.t === 'robot') localGame.caughtByRobot(0);
}
function onGame(state) {
  game = state; gameAt = performance.now();
  const m = mine();
  if (!m) return;
  // move to the right room when a round starts or ends
  const round = m[4] && game.phase === 'play' ? 'map' + game.map : 'lobby';
  if (round === shownRound) return;
  shownRound = round; robot = null;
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
  game = { phase: 'idle', members: [], map: 0, result: '' }; shownRound = ''; robot = null;
  me.yaw = 0; teleport(0, 2);
}

// ---------- buttons you touch ----------
const JOIN = [0, .95, 6];
const leaveSpot = z => [z.x + z.half - 1, 1, z.z + z.half - 1];
function buttons() {
  if (!inMode()) return [{ id: 'join', p: JOIN, r: .45, act: joinMode }];
  const i = zoneIndex(me.pos), list = [{ id: 'leave', p: leaveSpot(ZONES[i]), r: .55, act: leaveMode }];
  if (i === 0) {
    MONSTERS.forEach((_, k) => list.push({ id: 'pick' + k, p: [LOBBY.x - 4.5 + k * 3, .8, LOBBY.z - 7], r: .6, act: () => sendMode({ t: 'pick', monster: k }) }));
    MAPS.forEach((_, k) => list.push({ id: 'vote' + k, p: [LOBBY.x + 8, .9, LOBBY.z - 3 + k * 3], r: .65, act: () => sendMode({ t: 'vote', map: k }) }));
  }
  return list;
}
function press(point, reach) {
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
  const m = mine();
  if (game.phase !== 'play' || !m || !m[4] || !inMode()) return;
  // you're a monster: touching a survivor catches them
  if (m[3] && !frozen() && performance.now() - sentTag > 300) {
    for (const [id, o] of others) {
      const other = memberOf(id);
      if (!other || other[3] || !other[4]) continue;
      const chest = [o.p[0], o.p[1] - .22, o.p[2]];
      if (hands.some(h => V.len(V.sub(h.p, chest)) < .45 || V.len(V.sub(h.p, o.p.slice(0, 3))) < .4)) { sentTag = performance.now(); send({ t: 'tag', id }); break; }
    }
  }
  // playing alone: a robot monster chases you
  if (game.members.filter(x => x[4]).length === 1 && !m[3]) {
    const a = ARENAS[game.map];
    if (!robot) robot = { p: [a.x, 1, a.z - 13], wait: 5 };
    if ((robot.wait -= dt) > 0) return;
    const to = V.sub(head.p, robot.p), d = V.len(to);
    robot.p = V.add(robot.p, V.mul(V.norm(to), Math.min(d, 2.1 * dt))); // floats over walls, so keep moving!
    if (d < .5) { robot = null; beep(70, .8, 'sawtooth', .3); sendMode({ t: 'robot' }); }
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
  for (const z of ZONES) { const p = leaveSpot(z); g.cyl(stone, [p[0], 0, p[2]], .3, .2, .9, 8).cyl([1, .75, .1], [p[0], .9, p[2]], .2, .17, .14, 12); }
  return g;
})());
const modeSign = R.label(2.2, 1), lobbySign = R.label(5, 2.6, 270), pickSigns = MONSTERS.map(() => R.label(1.3, .55)), voteSigns = MAPS.map(() => R.label(1.6, .8));
const leaveSign = R.label(1, .5), resultSign = R.label(2.4, 1.2);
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
  MAPS.forEach((name, k) => {
    voteSigns[k].set([name, `${count(k)} vote${count(k) === 1 ? '' : 's'}`, m && m[2] === k ? 'YOUR VOTE' : '']);
    labels.push([voteSigns[k], M.trs([LOBBY.x + 8.4, 1.75, LOBBY.z - 3 + k * 3], yawQ(-Math.PI / 2))]);
  });
  lobbySign.set(game.phase === 'play' ? ['Round in progress', 'You join the next one', `${secs}s left`]
    : [game.result || 'MONSTER TAG', `Round starts in ${secs}s`, 'Pick a monster (back)', 'Vote for a map (right side)', `${game.members.length} playing`]);
  labels.push([lobbySign, M.trs([LOBBY.x - 10.6, 2.6, LOBBY.z], yawQ(Math.PI / 2))]);
  const zone = ZONES[zoneIndex(me.pos)], l = leaveSpot(zone);
  labels.push([leaveSign, M.trs([l[0], 1.65, l[2]], yawQ(facing(head.q)))]);
  if (robot) {
    const q = yawQ(Math.atan2(robot.p[0] - head.p[0], robot.p[2] - head.p[2]));
    items.push([monsterLooks[m[1]].head, M.trs(robot.p, q, [2, 2, 2])]);
  }
  if (game.phase === 'play' && zoneIndex(me.pos) > 0 && m) { // short message in front of you
    const elapsed = 120000 - timeLeft();
    if (elapsed < 6000) {
      resultSign.set(m[3] ? ['YOU ARE THE MONSTER', `Wait ${Math.max(1, Math.ceil((5000 - elapsed) / 1000))}...`, 'Then tag everyone!'] : ['RUN!', 'A monster is coming']);
      labels.push([resultSign, M.trs(V.add(head.p, Q.rot(yawQ(facing(head.q)), [0, .35, -2.2])), yawQ(facing(head.q)))]);
    }
  }
}
function modeWrist() {
  const m = mine();
  if (!inMode() || !m) return null;
  const secs = Math.ceil(timeLeft() / 1000);
  if (game.phase !== 'play' || !m[4]) return ['Monster Tag', `Next: ${secs}s`];
  return [m[3] ? 'MONSTER' : 'SURVIVOR', `${secs}s left`, `${game.members.filter(x => x[4] && !x[3]).length} survivors`];
}
