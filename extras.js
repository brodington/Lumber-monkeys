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
const HIDE = [.26, .2, .38], SHAG = [.36, .27, .52], BONE = [.84, .8, .68];
// fur spikes over the surface of an ellipsoid
function shag(g, c, rx, ry, rz, n, size) {
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + .5) / n * 2, a = i * 2.39996, k = Math.sqrt(1 - y * y), d = [Math.cos(a) * k, y, Math.sin(a) * k];
    const droop = V.norm([d[0], d[1] - .8, d[2]]), axis = V.cross([0, 1, 0], droop);
    g.cyl(i % 3 ? HIDE : SHAG, [c[0] + d[0] * rx * .9, c[1] + d[1] * ry * .9, c[2] + d[2] * rz * .9], size, 0, size * 3, 4,
      Q.axis(...V.norm(axis), Math.atan2(V.len(axis), droop[1])));
  }
}
const beastBody = R.mesh((() => { // hips at the origin, chest and hump above
  const g = new Geo();
  g.ball(HIDE, [0, .1, 0], .55, .45, .45, 14).ball(HIDE, [0, .6, -.05], .62, .6, .48, 14).ball(HIDE, [0, 1.2, -.12], .98, .66, .66, 16).ball(SHAG, [0, 1.55, .22], .8, .6, .6, 14);
  shag(g, [0, 1.2, -.05], .98, .7, .7, 150, .075); shag(g, [0, .35, 0], .6, .55, .48, 60, .06);
  for (let i = 0; i < 6; i++) g.cyl(BONE, [0, 2.05 - i * .3, .52 + Math.sin(i * .5) * .2], .09, 0, .42 - i * .03, 6, Q.axis(1, 0, 0, 1 + i * .12));
  g.mat = 5; // glowing marks
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box([.3, 1, .85], [s * (.16 + i * .11), 1.42 - i * .17, -.75 + i * .045], .05, .24, .03, Q.axis(0, 0, 1, s * (.7 + i * .2)));
  g.ball([.3, 1, .85], [0, 1.1, -.77], .09, .12, .04);
  return g;
})());
const beastFace = R.mesh((() => {
  const g = new Geo().ball(HIDE, [0, .03, .02], .44, .4, .38, 16).ball(SHAG, [0, -.02, -.28], .26, .17, .2, 12).ball(DARK, [0, .05, -.47], .09, .055, .05, 8);
  shag(g, [0, .04, .1], .46, .42, .36, 70, .05);
  for (const s of [-1, 1]) {
    g.box(DARK, [s * .17, .22, -.34], .24, .08, .1, Q.axis(0, 0, 1, s * .42));
    g.cyl(SHAG, [s * .4, .12, .05], .12, 0, .34, 8, Q.axis(0, 0, 1, -s * 1.25));
    // antlers
    g.cyl(BONE, [s * .2, .3, 0], .085, .055, .5, 8, Q.axis(0, 0, 1, -s * .75)).cyl(BONE, [s * .54, .66, 0], .055, 0, .45, 7, Q.axis(0, 0, 1, -s * .1))
      .cyl(BONE, [s * .4, .52, 0], .045, 0, .34, 6, Q.axis(0, 0, 1, s * .35)).cyl(BONE, [s * .56, .84, 0], .035, 0, .26, 6, Q.axis(0, 0, 1, -s * 1.1));
  }
  for (let i = 0; i < 6; i++) g.cyl([1, 1.001, .95], [-.14 + i * .056, -.09, -.42 + Math.abs(i - 2.5) * .02], .026, 0, i % 5 ? -.07 : -.15, 5);
  g.mat = 5;
  for (const s of [-1, 1]) g.ball([1, .15, .1], [s * .16, .11, -.33], .085, .065, .05, 12).ball([1, .8, .1], [s * .16, .11, -.372], .026, .05, .012, 8);
  return g;
})());
const beastJaw = R.mesh((() => {
  const g = new Geo().ball(HIDE, [0, -.05, -.2], .27, .09, .26, 12).ball([.55, .08, .22], [0, .02, -.22], .2, .04, .2, 10);
  for (let i = 0; i < 6; i++) g.cyl([1, 1.001, .95], [-.15 + i * .06, .02, -.4 + Math.abs(i - 2.5) * .025], .024, 0, i % 5 ? .07 : .14, 5);
  return g;
})());
// limbs are one unit long, so they can be stretched between two joints
const furLimb = (r0, r1) => { const g = new Geo().cyl(HIDE, [0, 0, 0], r0, r1, 1, 10);
  for (let i = 0; i < 40; i++) { const a = i * 2.4, y = .08 + i / 44, rr = r0 + (r1 - r0) * y;
    g.cyl(i % 3 ? HIDE : SHAG, [Math.cos(a) * rr * .85, y, Math.sin(a) * rr * .85], rr * .34, 0, .22, 4, Q.axis(Math.sin(a), 0, -Math.cos(a), .45)); }
  return R.mesh(g); };
const beastArm = furLimb(1.15, 1.35), beastLeg = furLimb(1.3, .9);
const beastClaw = R.mesh((() => { const g = new Geo().ball(SHAG, [0, 0, 0], .23, .15, .24, 12);
  for (let i = -2; i <= 1; i++) g.cyl(BONE, [(i + .5) * .11, -.03, -.17], .045, 0, .36, 6, Q.axis(1, 0, 0, -2));
  return g; })());
let beastYaw = 0, beastStride = 0, eyeGlow = null, auraMote = null;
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
  if (head.p[2] > -70 || inVent(me.pos[0]) || inMode()) return;
  const now = performance.now();
  if (!beastShow) beastShow = [beast.x, beast.z];
  const before = beastShow;
  beastShow = [beastShow[0] + (beast.x - beastShow[0]) * .12, beastShow[1] + (beast.z - beastShow[1]) * .12];
  const lifting = slam && now - slam.at < 2800 && others.get(slam.id);
  const [x, z] = beastShow, dx = x - before[0], dz = z - before[1], moved = Math.hypot(dx, dz);
  // face where it's walking, or whoever it has hold of
  const want = lifting ? Math.atan2(x - lifting.show[0], z - lifting.show[2]) : scare ? Math.atan2(x - head.p[0], z - head.p[2]) : moved > .002 ? Math.atan2(-dx, -dz) : beastYaw;
  beastYaw += Math.atan2(Math.sin(want - beastYaw), Math.cos(want - beastYaw)) * .1;
  beastStride += Math.min(moved, .12) * 3.4;
  const q = yawQ(beastYaw), at = v => V.add([x, 0, z], Q.rot(q, v)), t = now / 1000;
  const walk = Math.min(1, moved * 60), chase = beast.c ? 1 : 0;
  const bob = Math.abs(Math.sin(beastStride)) * .12 * walk + Math.sin(t * 1.6) * .025;
  const lean = Q.mul(q, Q.axis(1, 0, 0, -(chase ? .42 : .16))), hips = at([0, 1.25 + bob, 0]);
  const chest = v => V.add(hips, Q.rot(lean, v)), breathe = 1 + Math.sin(t * 2.2) * .02;
  items.push([beastBody, M.trs(hips, lean, [breathe, 1, breathe])]);
  const neck = chest([0, 1.78, -.55]);
  const look = Q.mul(q, Q.axis(0, 1, 0, !walk && !chase ? Math.sin(t * .9) * .7 : 0)); // sniffing around
  items.push([beastFace, M.trs(neck, look, [1.2, 1.2, 1.2])]);
  items.push([beastJaw, M.trs(V.add(neck, Q.rot(look, [0, -.2, 0])), Q.mul(look, Q.axis(1, 0, 0, -(chase || lifting ? .45 + Math.sin(t * 9) * .15 : .08))), [1.2, 1.2, 1.2])]);
  for (const s of [-1, 1]) {
    const swing = Math.sin(beastStride + (s > 0 ? Math.PI : 0)), up = Math.max(0, Math.cos(beastStride + (s > 0 ? Math.PI : 0))) * walk;
    // legs with backward knees
    const hip = at([s * .34, 1.2 + bob, .05]), foot = at([s * .46, .1 + up * .3, -swing * .5 * walk]);
    const knee = V.add(V.mul(V.add(hip, foot), .5), Q.rot(q, [s * .08, .05, -.32]));
    limb(items, beastLeg, hip, knee, .24); limb(items, beastLeg, knee, foot, .17);
    items.push([beastClaw, M.trs(foot, q, [1.15, .9, 1.25])]);
    // long arms that nearly drag on the ground
    const shoulder = chest([s * .92, 1.45, -.1]);
    let hand = at([s * 1.2, .45 + Math.sin(t * 1.3 + s) * .05 + Math.max(0, swing) * .3 * walk, -.35 + swing * .55 * walk]);
    if (chase && !lifting) hand = at([s * 1.05, 1.5 + Math.sin(t * 7 + s * 2) * .35, -1.15 + Math.sin(t * 7 + s) * .2]); // reaching for you
    if (lifting) hand = V.add([lifting.show[0], lifting.show[1] - .25, lifting.show[2]], Q.rot(q, [s * .22, 0, 0]));
    const elbow = V.add(V.mul(V.add(shoulder, hand), .5), Q.rot(q, [s * .34, .05, .22]));
    limb(items, beastArm, shoulder, elbow, .19); limb(items, beastArm, elbow, hand, .15);
    items.push([beastClaw, M.trs(hand, q, [1.2, 1.2, 1.2])]);
  }
  eyeGlow ||= halo([1, .3, .08]); auraMote ||= mote([.3, 1.001, .85]);
  for (const s of [-1, 1]) {
    const eye = V.add(neck, Q.rot(look, [s * .19, .13, -.48]));
    items.push([eyeGlow, facingYou(eye, chase ? .3 : .2)]);
  }
  for (let i = 0; i < 14; i++) { // drifting sparks around it
    const k = (t * .25 + i / 14) % 1, a = i * 2.4 + t * .4, size = .03 * (1 - k);
    items.push([auraMote, M.trs([x + Math.cos(a) * 1.3, .2 + k * 3, z + Math.sin(a) * 1.3], undefined, [size, size, size])]);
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
