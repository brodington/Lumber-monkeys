// Staff hats, fingers, name tags, moderators, the Dark Forest beast and the secret vents.

// ---------- developer and moderator top hats, with the word written round the band ----------
const LETTERS = { D: '110101101101110', E: '111100110100111', V: '101101101101010', L: '100100100100111', O: '111101101101111',
  P: '110101110100100', R: '110101110101101', M: '101111111101101', A: '010101111101101', T: '111010010010010' };
function staffHat(word, body, trim, ink, flip) { // flip: for the mirror, so it reads the right way there
  const g = new Geo().cyl(body, [0, .12, 0], .25, .25, .025, 20).cyl(body, [0, .14, 0], .145, .16, .27, 20)
    .cyl(DARK, [0, .175, 0], .156, .159, .065, 20).cyl(trim, [0, .158, 0], .159, .159, .016, 20).cyl(trim, [0, .241, 0], .161, .161, .016, 20);
  const s = .0075, r = .163;
  for (const back of [0, Math.PI]) [...word].forEach((c, n) => [...LETTERS[c]].forEach((bit, i) => {
    if (bit !== '1') return;
    const th = (flip ? -1 : 1) * (n * 4 + i % 3 - (word.length * 4 - 2) / 2) * s / r + back;
    g.box(ink, [-Math.sin(th) * r, .208 + (2 - Math.floor(i / 3)) * s, -Math.cos(th) * r], s * 1.1, s * 1.1, .004, yawQ(th));
  }));
  return R.mesh(g);
}
const rainbow = h => [0, 4, 2].map(o => Math.max(.1, Math.min(1, Math.abs((h * 6 + o) % 6 - 3) - 1)));
const devHats = Array.from({ length: 18 }, (_, i) => staffHat('DEVELOPER', rainbow(i / 18), rainbow(i / 18 + .5), [1, 1, 1]));
const modHat = staffHat('MODERATOR', [1, .8, .12], [1, .95, .55], [1, 1, 1]);
const mirrorDevHats = Array.from({ length: 18 }, (_, i) => staffHat('DEVELOPER', rainbow(i / 18), rainbow(i / 18 + .5), [1, 1, 1], true));
const mirrorModHat = staffHat('MODERATOR', [1, .8, .12], [1, .95, .55], [1, 1, 1], true);
let isMod = false, wantStaff = true, names = new Map();
const myStaff = () => !wantStaff ? 0 : isDev ? 2 : isMod ? 1 : 0;
const isStaff = () => isDev || isMod;
function drawStaffHat(items, kind, headM, hp, mirrored) {
  const frame = Math.floor(performance.now() / 110) % 18;
  items.push([kind === 2 ? (mirrored ? mirrorDevHats : devHats)[frame] : mirrored ? mirrorModHat : modHat, M.mul(headM, M.trs([0, -.045, 0], I, [1.3, 1.3, 1.3]))]);
  sparkle(items, [hp[0], hp[1] + .1, hp[2]], .3, .35, 12, .6);
}
const STAFF_STAND = [8.2, 1, -1.7];

// ---------- three fingers that curl with the trigger ----------
const clawMesh = R.mesh(new Geo().cyl([.96, .95, .9], [0, 0, 0], .014, 0, .055, 5, Q.axis(1, 0, 0, -Math.PI / 2)));
function fingers(items, look, h, q, curl, size, claws) {
  const at = v => V.add(h, Q.rot(q, V.mul(v, size)));
  const q1 = Q.mul(q, Q.axis(1, 0, 0, -curl * 1.3)), q2 = Q.mul(q, Q.axis(1, 0, 0, -curl * 2.7));
  for (const x of [-.042, 0, .042]) {
    const a = at([x, 0, -.05]), b = V.add(a, Q.rot(q1, [0, 0, -.048 * size])), c = V.add(b, Q.rot(q2, [0, 0, -.042 * size]));
    limb(items, look.limb, a, b, .019 * size); limb(items, look.limb, b, c, .016 * size);
    items.push([look.joint, M.trs(c, I, [.016 * size, .016 * size, .016 * size])]);
    if (claws) items.push([clawMesh, M.trs(c, q2, [size, size, size])]);
  }
}

// ---------- names over heads ----------
const nameTags = new Map();
function nameTag(id) {
  const n = names.get(id);
  if (!n) return null;
  if (!nameTags.has(id)) nameTags.set(id, R.label(.6, .15));
  const tag = nameTags.get(id);
  tag.paint(n.name + (n.mod ? '*' : ''), (g, W, H) => {
    g.fillStyle = '#231a12'; g.fillRect(0, 0, W, H); g.fillStyle = n.mod ? '#ffd23a' : '#fff';
    g.font = 'bold 150px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n.name, W / 2, H / 2 + 6, W - 40);
  });
  return tag;
}

// ---------- the developer makes moderators by touching a name on the leaderboard ----------
function touchBoard(h) {
  let row = -1;
  if (isDev && Math.abs(h.p[2] + 4.6) < .2 && Math.abs(h.p[0] + 3.5) < 1) {
    const lines = board.length + 1, gap = Math.min(54, 370 / lines), py = 205 - (h.p[1] - 1.7) / 1.6 * 410;
    const i = Math.round((py - 205) / gap + (lines - 1) / 2) - 1;
    if (i >= 0 && i < board.length) row = i;
  }
  if (row >= 0 && h.row !== row) { send({ t: 'mod', name: board[row].name }); beep(900, .15, 'triangle'); }
  h.row = row;
}

// ---------- the Dark Forest beast ----------
let beast = { x: 0, z: World.MAP.darkZ - 10, c: 0 }, beastShow = null, scare = null, slam = null;
const beastBody = R.mesh((() => {
  const fur = [.11, .07, .13], g = new Geo();
  g.ball(fur, [0, 1.5, 0], .75, .95, .55, 12).ball(fur, [0, 2.15, -.05], .85, .55, .55, 12);
  for (const s of [-1, 1]) g.cyl(fur, [s * .38, 0, 0], .24, .3, 1, 9).ball(fur, [s * .38, .08, -.1], .3, .16, .38);
  for (let i = 0; i < 26; i++) g.cyl(fur, [Math.sin(i * 2.4) * .7, 1.2 + (i % 7) * .2, Math.cos(i * 2.4) * .45], .12, 0, .35, 5, Q.axis(Math.cos(i), 0, Math.sin(i), 2.2));
  return g;
})());
const beastFace = R.mesh((() => {
  const fur = [.15, .09, .17], g = new Geo().ball(fur, [0, 0, 0], .42, .4, .36, 14);
  for (const s of [-1, 1]) g.ball([1, .15, .1], [s * .15, .09, -.32], .085).ball(DARK, [s * .15, .09, -.4], .024)
    .cyl([.8, .78, .7], [s * .25, .28, 0], .08, 0, .45, 8, Q.axis(0, 0, 1, -s * .55)).box(DARK, [s * .15, .2, -.34], .2, .05, .05, Q.axis(0, 0, 1, s * .45));
  g.ball([.3, .02, .05], [0, -.17, -.28], .24, .13, .1);
  for (let i = 0; i < 6; i++) for (const up of [-1, 1]) g.cyl([1, 1.001, .95], [-.15 + i * .06, -.17 + up * .11, -.36], .028, 0, -up * .09, 5);
  return g;
})());
const beastArm = R.mesh(new Geo().cyl([.11, .07, .13], [0, 0, 0], 1, .8, 1, 9));
function onCaught(id) {
  if (id !== myKey()) { slam = { id, at: performance.now() }; return; }
  if (scare) return;
  scare = { t: 0, at: performance.now(), from: me.pos.slice() };
  hands.forEach(h => { release(h); h.anchor = null; });
  for (const [delay, f] of [[0, 900], [120, 1300], [260, 700], [500, 1100]]) setTimeout(() => beep(f, .5, 'sawtooth', .28), delay);
}
// you get picked up, slammed down, and wake up back at camp
function scareMove() {
  if (!scare) return false;
  const t = scare.t = (performance.now() - scare.at) / 1000, floor = 0;
  const y = t < .9 ? floor : t < 2 ? (t - .9) / 1.1 * 2.4 : Math.max(0, 2.4 - (t - 2) * 14);
  me.pos = [scare.from[0], y, scare.from[2]]; me.vel = [0, 0, 0];
  if (t > 2.2 && !scare.thud) { scare.thud = true; beep(55, .6, 'square', .4); }
  if (t > 2.8) { scare = null; teleport(0, 2); }
  return true;
}
function drawBeast(items) {
  const now = performance.now();
  if (!beastShow) beastShow = [beast.x, beast.z];
  beastShow = [beastShow[0] + (beast.x - beastShow[0]) * .2, beastShow[1] + (beast.z - beastShow[1]) * .2];
  const lifting = slam && now - slam.at < 2800 && others.get(slam.id);
  const look = lifting ? others.get(slam.id).show : head.p;
  const [x, z] = beastShow, q = yawQ(Math.atan2(x - look[0], z - look[2])), at = v => V.add([x, 0, z], Q.rot(q, v));
  const bob = beast.c ? Math.abs(Math.sin(now / 140)) * .15 : Math.sin(now / 600) * .04;
  items.push([beastBody, M.trs([x, bob, z], q)], [beastFace, M.trs(at([0, 2.75 + bob, -.2]), q, [1.15, 1.15, 1.15])]);
  for (const s of [-1, 1]) {
    const shoulder = at([s * .75, 2.2 + bob, 0]);
    const hand = lifting ? V.add([look[0], look[1] - .25, look[2]], Q.rot(q, [s * .22, 0, 0])) : at([s * 1.05, .7 + Math.sin(now / 200 + s) * (beast.c ? .35 : .05), -.5]);
    const elbow = V.add(V.mul(V.add(shoulder, hand), .5), Q.rot(q, [s * .3, .1, .1]));
    limb(items, beastArm, shoulder, elbow, .2); limb(items, beastArm, elbow, hand, .15);
    items.push([beastFace, M.trs(hand, q, [.35, .3, .35])]);
  }
  if (scare && scare.t < 2.5) { // jump scare: the face fills your view
    const shake = () => (Math.random() - .5) * .04, grow = Math.min(1, scare.t * 6);
    items.push([beastFace, M.trs(V.add(head.p, Q.rot(head.q, [shake(), shake() - .03, -.85])), Q.mul(head.q, yawQ(Math.PI)), [grow, grow, grow])]);
  }
}

// ---------- secret vents (developer and moderators) ----------
const VENT = { x: -200, half: 3, len: 30, high: 3.2 };
const VENT_DOOR = [-15.8, 3.5];
const BOOSTS = [20, 8, -4, -16];
const EXITS = [
  { name: 'CAMP', z: 25, side: 1, to: [0, 3] }, { name: 'SHOPS', z: 13, side: -1, to: [-5, 4] },
  { name: 'FROST FOREST', z: 1, side: 1, to: [0, -70] }, { name: 'DARK FOREST', z: -23, side: -1, to: [0, -102] },
];
const inVent = x => x < -150;
const ventBoxes = [[VENT.x - 3.6, VENT.x - 3, 0, 3.2, -30, 30], [VENT.x + 3, VENT.x + 3.6, 0, 3.2, -30, 30],
  [VENT.x - 3, VENT.x + 3, 0, 3.2, -30.6, -30], [VENT.x - 3, VENT.x + 3, 0, 3.2, 30, 30.6], [VENT.x - 3.6, VENT.x + 3.6, 3.2, 3.6, -30, 30]];
const grate = (g, x, y, z, w) => { g.box([.08, .09, .11], [x, y, z], w, .02, w); for (let i = -3; i <= 3; i++) g.box([.5, .54, .6], [x + i * w / 8, y + .02, z], w / 20, .02, w); };
const doorMesh = R.mesh((() => { const g = new Geo(); grate(g, VENT_DOOR[0], .02, VENT_DOOR[1], 1.4); return g; })());
const ventMesh = R.mesh((() => {
  const g = new Geo(), metal = [.36, .39, .44], seam = [.22, .24, .28], x = VENT.x;
  g.box([.3, .32, .37], [x, -.1, 0], 6, .2, 60).box(seam, [x, 3.4, 0], 7.2, .4, 60);
  for (const s of [-1, 1]) { g.box(metal, [x + s * 3.3, 1.6, 0], .6, 3.2, 60); g.box(metal, [x, 1.6, s * 30.3], 6, 3.2, .6); }
  for (let z = -28; z <= 28; z += 4) for (const s of [-1, 1]) g.box(seam, [x + s * 2.97, 1.6, z], .08, 3.2, .25).box([1, .15, .1], [x + s * 2.95, 2.8, z + 2], .04, .08, .5);
  for (const z of BOOSTS) { g.box([.1, .5, .6], [x, .02, z], 1.8, .03, 1.8); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) g.box([.4, 1.001, 1], [x + s * .28, .05, z + .45 - i * .45], .65, .02, .12, yawQ(s * .65)); }
  for (const e of EXITS) g.box([.95, .75, .2], [x + e.side * 2.9, 1.1, e.z], .12, 2, 1.6).box([.05, .05, .07], [x + e.side * 2.82, 1.1, e.z], .1, 1.7, 1.3);
  return g;
})());
const exitSigns = EXITS.map(e => { const s = R.label(1.5, .55); s.set([e.name, 'Walk into the hatch']); return s; });
const staffSign = R.label(1.2, .55);
let boostCool = 0;
function ventUpdate(dt) {
  boostCool -= dt;
  const flat = p => Math.hypot(head.p[0] - p[0], head.p[2] - p[1]);
  if (!inVent(me.pos[0])) {
    if (isStaff() && !inMode() && flat(VENT_DOOR) < .75 && me.pos[1] < .7) { me.yaw = 0; teleport(VENT.x, 28); beep(140, .5, 'sawtooth'); }
    return;
  }
  if (boostCool <= 0 && me.pos[1] < .8 && BOOSTS.some(z => flat([VENT.x, z]) < 1.6)) {
    me.vel = [0, 4, -14.6]; boostCool = .7; hands.forEach(h => { h.anchor = null; h.cool = .4; }); beep(250, .4, 'sawtooth', .2);
  }
  const exit = EXITS.find(e => flat([VENT.x + e.side * 2.4, e.z]) < .75);
  if (exit) { teleport(...exit.to); me.vel = [0, 7, -3]; hands.forEach(h => h.cool = .5); beep(600, .4, 'triangle', .2); }
}

// ---------- everything above, once per frame ----------
function extrasUpdate(dt) {
  ventUpdate(dt);
  for (const h of hands) {
    touchBoard(h);
    const near = isStaff() && V.len(V.sub(h.p, STAFF_STAND)) < .45;
    if (near && !h.staff) { wantStaff = !wantStaff; beep(1100, .15, 'triangle'); }
    h.staff = near;
  }
}
function extrasScene(items, labels) {
  drawBeast(items);
  items.push([ventMesh, M.trs([0, 0, 0])]);
  EXITS.forEach((e, i) => labels.push([exitSigns[i], M.trs([VENT.x + e.side * 2.75, 2.5, e.z], yawQ(-e.side * Math.PI / 2))]));
  if (isStaff()) {
    items.push([doorMesh, M.trs([0, 0, 0])], [isDev ? devHats[0] : modHat, M.trs([STAFF_STAND[0], .8, STAFF_STAND[2]], yawQ(Math.PI / 2))]);
    staffSign.set(['STAFF HAT', wantStaff ? 'ON: touch to take off' : 'Touch to wear']);
    labels.push([staffSign, M.trs([STAFF_STAND[0], 1.6, STAFF_STAND[2]], yawQ(facing(head.q)))]);
  }
  for (const [id, o] of others) {
    const tag = nameTag(id);
    if (tag && o.show) labels.push([tag, M.trs(V.add(o.show.slice(0, 3), [0, monsterFor(id) >= 0 ? .75 : .6, 0]), yawQ(facing(head.q)))]);
  }
}
