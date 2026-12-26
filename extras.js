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
  if (V.len(V.sub(h, head.p)) > 14) return;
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
  if (row >= 0 && h.row !== row) { send({ t: 'mod', name: board[row].name }); sfx('equip'); }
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
  if (id !== myKey()) {
    const o = others.get(id);
    if (o) slam = { id, at: performance.now(), from: (o.show || o.p).slice(0, 3), mouth: null, heard: 0 };
    return;
  }
  if (scare) return;
  scare = { t: 0, at: performance.now(), from: me.pos.slice(), q: yawQ(facing(head.q)), heard: 0 };
  hands.forEach(h => { release(h); h.anchor = null; });
  sfx('scare', { vol: 1.3 });
}
// you get grabbed, chomped and swallowed, then wake up back at camp
const MEAL = 4.3;
function hear(meal, t, at) {
  [[1.6, 'chomp'], [2.1, 'chomp'], [2.6, 'gulp'], [3.7, 'burp']].forEach(([when, sound], i) => {
    if (i >= meal.heard && t >= when) { meal.heard = i + 1; sfx(sound, { at, vol: at ? 1.8 : 1 }); }
  });
}
function scareMove() {
  if (!scare) return false;
  const t = scare.t = (performance.now() - scare.at) / 1000;
  me.pos = scare.from.slice(); me.vel = [0, 0, 0];
  hear(scare, t);
  if (t > MEAL) { scare = null; teleport(0, 2); note = 'The monster ate you!'; }
  return true;
}
const mealTime = id => slam && slam.id === id ? (performance.now() - slam.at) / 1000 : -1;
const swallowed = id => { const t = mealTime(id); return t > 2.1 && t < MEAL + .3; };
// how everyone else sees it: lifted up to the mouth, then gone
function mealPose(p) {
  const t = mealTime(p.id);
  if (t < 0 || t > MEAL + .3) return p;
  if (swallowed(p.id)) return null;
  const k = Math.max(0, Math.min(1, (t - .4) / 1.5)), ease = k * k * (3 - 2 * k), to = slam.mouth || slam.from;
  const want = V.add(slam.from, V.mul(V.sub(to, slam.from), ease)), shift = V.sub(want, p.slice(0, 3));
  const out = p.slice(); out.id = p.id;
  for (const i of [0, 7, 14]) for (let j = 0; j < 3; j++) out[i + j] += shift[j];
  return out;
}

// the inside of its mouth, seen by whoever is being eaten
const mouthDome = R.mesh((() => {
  const g = new Geo(); g.mat = 5;
  const rows = 14, cols = 24, at = (i, j) => { const a = i / cols * 6.283, b = j / rows * Math.PI - Math.PI / 2; return [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; };
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const k = (j % 2 ? 1 : .78) * (i % 3 ? 1 : .9), col = [.34 * k, .06 * k, .2 * k];
    g.tri(at(i, j), at(i + 1, j + 1), at(i + 1, j), col, [0, 0, 0], I);
    g.tri(at(i, j), at(i, j + 1), at(i + 1, j + 1), col, [0, 0, 0], I);
  }
  return g;
})());
const throat = R.mesh((() => { const g = new Geo(); g.mat = 5; g.ball([.04, 0, .03], [0, 0, 0], 1, 1, .1, 20); return g; })());
const tongue = R.mesh((() => { const g = new Geo(); g.mat = 5; g.ball([.75, .18, .4], [0, 0, 0], .36, .09, .6, 16).ball([.6, .12, .32], [0, .075, 0], .04, .02, .5, 8); return g; })());
const teethRow = R.mesh((() => { // points downwards; turned over for the bottom row
  const g = new Geo(); g.mat = 5;
  for (let i = -5; i <= 5; i++) {
    const a = i * .17, big = Math.abs(i) === 3;
    g.cyl(i % 2 ? [.98, .96, .86] : [.9, .87, .76], [Math.sin(a) * .75, 0, -Math.cos(a) * .75], .062, 0, big ? -.29 : -.19, 7);
    g.ball([.5, .12, .3], [Math.sin(a) * .75, .03, -Math.cos(a) * .75], .075, .06, .075, 7);
  }
  return g;
})());
function mealView(items) {
  const t = scare.t, q = scare.q, at = v => V.add(head.p, Q.rot(q, v));
  const shake = () => (Math.random() - .5) * .03;
  if (t < 1.5) { // it roars in your face, mouth opening wider and wider
    const near = Math.min(1, t / 1.5), where = at([shake(), .05 + shake(), -1.15 + near * .5]), turn = Q.mul(q, yawQ(Math.PI));
    const size = Math.min(1, t * 5) * (1 + near * .5);
    items.push([beastFace, M.trs(where, turn, [size, size, size])]);
    items.push([beastJaw, M.trs(V.add(where, Q.rot(turn, [0, -.2 * size - near * .25, 0])), Q.mul(turn, Q.axis(1, 0, 0, -.2 - near * 1.1)), [size, size, size])]);
    return;
  }
  const gulp = Math.max(0, Math.min(1, (t - 2.6) / 1.1)), dark = Math.max(0, Math.min(1, (t - 3.4) / .3));
  items.push([mouthDome, M.trs(head.p, q, [1.25 - gulp * .55, 1.25 - gulp * .55, 1.25 + gulp * .5])]);
  items.push([throat, M.trs(at([0, -.08, -1 + gulp * .65]), q, [.32 + gulp * .9, .32 + gulp * .9, 1])]);
  if (t < 3.1) {
    items.push([tongue, M.trs(at([0, -.52 - gulp * .2, -.45]), Q.mul(q, Q.axis(1, 0, 0, gulp * .5)))]);
    const bite = t < 2.6 ? Math.abs(Math.sin((t - 1.5) * Math.PI / .55)) : 1, gap = .62 - bite * .34;
    items.push([teethRow, M.trs(at([0, gap, gulp * .7]), q)]);
    items.push([teethRow, M.trs(at([0, -gap, gulp * .7]), Q.mul(q, Q.axis(0, 0, 1, Math.PI)))]);
  }
  if (dark > 0) items.push([throat, M.trs(at([0, 0, -.3]), q, [dark * 1.5, dark * 1.5, 1])]);
}

function drawBeast(items) {
  if (head.p[2] > -70 || inVent(me.pos[0]) || inMode()) return;
  const now = performance.now();
  if (!beastShow) beastShow = [beast.x, beast.z];
  const before = beastShow;
  beastShow = [beastShow[0] + (beast.x - beastShow[0]) * .12, beastShow[1] + (beast.z - beastShow[1]) * .12];
  const meal = slam && now - slam.at < MEAL * 1000 ? (now - slam.at) / 1000 : -1;
  const lifting = meal >= 0 && meal < 2.1 && others.get(slam.id);
  if (meal >= 0) hear(slam, meal, [beast.x, 2.5, beast.z]);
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
  if (meal >= 0) slam.mouth = V.add(neck, Q.rot(look, [0, -.22, -.5]));
  items.push([beastJaw, M.trs(V.add(neck, Q.rot(look, [0, -.2, 0])), Q.mul(look, Q.axis(1, 0, 0, -(meal >= 0 ? (meal < 2.1 ? Math.min(1.1, meal) : meal < 3.1 ? Math.abs(Math.sin(meal * 6)) * .5 : .08) : chase ? .45 + Math.sin(t * 9) * .15 : .08))), [1.2, 1.2, 1.2])]);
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
    const held = lifting && mealPose(Object.assign(lifting.show.slice(), { id: slam.id }));
    if (held) hand = V.add([held[0], held[1] - .25, held[2]], Q.rot(q, [s * .22, 0, 0]));
    else if (meal >= 2.6) hand = at([s * .3, 1.5 + Math.sin(t * 6) * .15, -.75]); // pats its full belly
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
  if (scare) mealView(items);
}

// ---------- secret vents (developer and moderators) ----------
const VENT = { x: -200, half: 3, len: 18, high: 3.2 };
// each port is a grate out in the world and a hatch inside the vent: you can go through either way
const PORTS = [
  { name: 'TOOL SHOP', at: [-15.8, 3.5], z: 14, side: -1 },
  { name: 'CAMP', at: [-4, 5], z: 5, side: 1 },
  { name: 'FROST FOREST', at: [0, -70], z: -4, side: -1 },
  { name: 'DARK FOREST', at: [0, -102], z: -13, side: 1 },
];
const BOOSTS = [9.5, .5, -8.5];
const inVent = x => x < -150;
const ventBoxes = (() => {
  const { x, half: h, len: l, high: y } = VENT;
  return [[x - h - .6, x - h, 0, y, -l, l], [x + h, x + h + .6, 0, y, -l, l],
    [x - h, x + h, 0, y, -l - .6, -l], [x - h, x + h, 0, y, l, l + .6], [x - h - .6, x + h + .6, y, y + .5, -l, l]];
})();
const grate = (g, x, y, z, w) => { g.box([.08, .09, .11], [x, y, z], w, .02, w); for (let i = -3; i <= 3; i++) g.box([.5, .54, .6], [x + i * w / 8, y + .02, z], w / 20, .02, w); };
const doorMesh = R.mesh((() => { const g = new Geo(); for (const p of PORTS) grate(g, p.at[0], .02, p.at[1], .45); return g; })());
const ventMesh = R.mesh((() => {
  const g = new Geo(), metal = [.36, .39, .44], seam = [.22, .24, .28], { x, half: h, len: l, high: y } = VENT;
  g.box([.3, .32, .37], [x, -.1, 0], h * 2, .2, l * 2).box(seam, [x, y + .2, 0], h * 2 + 1.2, .4, l * 2);
  for (const s of [-1, 1]) { g.box(metal, [x + s * (h + .3), y / 2, 0], .6, y, l * 2); g.box(metal, [x, y / 2, s * (l + .3)], h * 2, y, .6); }
  for (let z = -l + 2; z < l; z += 3) for (const s of [-1, 1]) if (!PORTS.some(p => p.side === s && Math.abs(p.z - z) < .8)) g.box(seam, [x + s * (h - .02), y / 2, z], .06, y, .16).box([1, .15, .1], [x + s * (h - .04), y - .25, z + 1.5], .03, .06, .35);
  for (const z of BOOSTS) { g.box([.1, .5, .6], [x, .02, z], 1.8, .03, 1.6); for (const dir of [-1, 1]) for (const s of [-1, 1]) g.box([.4, 1.001, 1], [x + s * .17, .05, z + dir * .4], .42, .02, .09, yawQ(-dir * s * .65)); }
  for (const p of PORTS) g.box([.95, .75, .2], [x + p.side * (h - .03), .5, p.z], .08, .7, .65).box([.05, .05, .07], [x + p.side * (h - .08), .48, p.z], .06, .54, .49);
  return g;
})());
const exitSigns = PORTS.map(p => { const s = R.label(.85, .32); s.set([p.name]); return s; });
const staffSign = R.label(1.2, .55);
let boostCool = 0, ventArmed = true; // armed again once you step off every grate and hatch
function ventUpdate(dt) {
  boostCool -= dt;
  const flat = (px, pz) => Math.hypot(head.p[0] - px, head.p[2] - pz), inside = inVent(me.pos[0]);
  const port = me.pos[1] < .7 && PORTS.find(p => inside ? flat(VENT.x + p.side * (VENT.half - .3), p.z) < .4 : flat(...p.at) < .28);
  if (!port) ventArmed = true;
  else if (ventArmed && (inside || (isStaff() && !inMode()))) {
    ventArmed = false;
    if (inside) teleport(...port.at); else { me.yaw = 0; teleport(VENT.x, port.z); }
    hands.forEach(h => h.cool = .3); sfx('hatch');
    return;
  }
  if (inside && boostCool <= 0 && me.pos[1] < .5 && BOOSTS.some(z => flat(VENT.x, z) < 1.3)) { // launches the way you're facing
    const dir = Math.cos(facing(head.q)) > 0 ? -1 : 1;
    me.vel = [0, 3, dir * 9]; boostCool = .8; hands.forEach(h => { h.anchor = null; h.cool = .35; }); sfx('boost');
  }
}

// ---------- everything above, once per frame ----------
function extrasUpdate(dt) {
  ventUpdate(dt);
  for (const h of hands) {
    touchBoard(h);
    const near = isStaff() && V.len(V.sub(h.p, STAFF_STAND)) < .45;
    if (near && !h.staff) { wantStaff = !wantStaff; sfx('equip'); }
    h.staff = near;
  }
}
function extrasScene(items, labels) {
  drawBeast(items);
  if (inVent(me.pos[0])) {
    items.push([ventMesh, M.trs([0, 0, 0])]);
    PORTS.forEach((p, i) => labels.push([exitSigns[i], M.trs([VENT.x + p.side * (VENT.half - .1), 1.15, p.z], yawQ(-p.side * Math.PI / 2))]));
  }
  if (isStaff()) {
    items.push([doorMesh, M.trs([0, 0, 0])], [isDev ? devHats[0] : modHat, M.trs([STAFF_STAND[0], .8, STAFF_STAND[2]], yawQ(Math.PI / 2))]);
    staffSign.set(['STAFF HAT', wantStaff ? 'ON: touch to take off' : 'Touch to wear']);
    labels.push([staffSign, M.trs([STAFF_STAND[0], 1.6, STAFF_STAND[2]], yawQ(facing(head.q)))]);
  }
  for (const [id, o] of others) {
    const tag = nameTag(id);
    if (tag && o.show && o.p[23] !== -1 && !(mealTime(id) > .4 && mealTime(id) < MEAL + .3)) labels.push([tag, M.trs(V.add(o.show.slice(0, 3), [0, monsterFor(id) >= 0 ? .75 : .6, 0]), yawQ(facing(head.q)))]);
  }
}
