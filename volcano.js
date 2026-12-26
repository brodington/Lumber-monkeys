// Big stone mountains round the map, the volcano, and the lava crawler that drags you into its cave.
const VOLC = { x: World.MAP.volcX, r: World.MAP.volc }, CAVE = [VOLC.x + 26, 0], DRAG_TIME = 4, CAVE_TIME = 5.8;
let crawler = { x: CAVE[0] - 8, z: 0, c: 0, d: null }, crawlerShow = null, drag = null, crawlYaw = Math.PI / 2, crawlStride = 0, crawlWalked = 0;
const heatAt = p => p[0] < 150 ? Math.max(0, Math.min(1, (p[0] - 40) / 16)) * Math.max(0, Math.min(1, (45 - Math.abs(p[2])) / 12)) : 0;

// ---------- mountains ----------
// rings of jagged rock from the ground up; `paint` picks the colour (and material) of each face
function peak(g, x, z, radius, height, sides, rings, paint, r) {
  const rows = rings.map(([h, w], j) => Array.from({ length: sides }, (_, i) => {
    const a = (i + (j % 2) * .5) / sides * 6.283, k = w * (j ? .78 + r() * .44 : 1);
    return [x + Math.cos(a) * radius * k, h * height * (j ? .92 + r() * .16 : 1) - (j ? 0 : 1), z + Math.sin(a) * radius * k];
  }));
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < sides; i++) {
    const a = rows[j][i], b = rows[j][(i + 1) % sides], c = rows[j + 1][i], d = rows[j + 1][(i + 1) % sides];
    for (const [p, q, s] of [[a, c, d], [a, d, b]]) {
      const [col, mat] = paint(j, i, r);
      g.mat = mat; g.tri(p, q, s, col, [0, 0, 0], [0, 0, 0, 1]);
    }
  }
  g.mat = undefined;
}
const mountainMesh = R.mesh((() => {
  const g = new Geo(); let s = 41; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const stone = [[0, 1], [.2, .76], [.46, .52], [.7, .3], [.86, .15], [1, .01]];
  for (const [x, z, radius, height] of [
    [-80, 30, 20, 34], [-84, -5, 22, 42], [-73, -42, 18, 30], [-62, -78, 20, 36], [-66, -116, 22, 44], [-60, -153, 18, 32],
    [-30, -178, 22, 38], [6, -183, 24, 48], [40, -170, 20, 34], [59, -140, 20, 40], [61, -104, 21, 32], [66, -58, 18, 36],
    [46, 70, 20, 36], [6, 84, 24, 46], [-40, 74, 20, 38], [-70, 62, 16, 28], [-20, 98, 20, 40], [30, 100, 18, 34],
    [94, 54, 20, 36], [94, -54, 20, 38], [124, 36, 18, 30], [124, -36, 18, 32]]) {
    peak(g, x, z, radius, height, 11, stone, j => {
      if (j >= 3 && height > 35) return [[.93, .95, 1], 9]; // snowy tops
      const k = .86 + r() * .26;
      return [[.5 * k, .5 * k, .56 * k], 9];
    }, r);
  }
  return g;
})());

// ---------- the volcano ----------
const LAVA = [1, .15, .02], HOT = [1, .15, .3], ASH = [.27, .22, .23], ROCK = [.2, .17, .19];
const POOLS = [[66, 13, 2.6], [74, -15, 3], [88, 14, 3.4], [92, -11, 2.4], [63, -8, 1.6], [80, 22, 2]];
const volcanoMesh = R.mesh((() => {
  const g = new Geo(); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lit = (mat, draw) => { g.mat = mat; draw(); g.mat = undefined; };
  lit(4, () => g.cyl(ASH, [VOLC.x, 0, 0], VOLC.r + 1.5, VOLC.r + 1.5, .012, 56));
  // the mountain itself, with lava running down the side that faces camp
  peak(g, 137, 0, 30, 40, 18, [[0, 1], [.3, .7], [.58, .46], [.8, .3], [1, .2]], (j, i) => {
    if ((i === 9 && j >= 1) || (i === 7 && j >= 2) || (i === 11 && j >= 3)) return [LAVA, 5];
    const k = .85 + r() * .3; return [[.27 * k, .2 * k, .2 * k], 9];
  }, r);
  lit(5, () => g.cyl(LAVA, [137, 37.5, 0], 6.2, 6.2, .3, 18));
  for (const [x, z, rad] of POOLS) {
    lit(5, () => { g.cyl(LAVA, [x, .02, z], rad, rad, .012, 22); g.cyl([1, .62, .08], [x + rad * .2, .03, z - rad * .15], rad * .45, rad * .45, .012, 14); g.cyl([1, .62, .08], [x - rad * .4, .031, z + rad * .3], rad * .22, rad * .22, .012, 10); });
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + r() * .2; g.ball(ROCK, [x + Math.cos(a) * rad, .04, z + Math.sin(a) * rad], .3 + r() * .3, .14 + r() * .16, .3 + r() * .3, 7); }
  }
  // cracks glowing in the ground
  for (let i = 0; i < 70; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * (VOLC.r - 3), x = VOLC.x + Math.cos(a) * d, z = Math.sin(a) * d;
    if (x < 52) continue;
    lit(5, () => g.box(LAVA, [x, .02, z], .5 + r() * 1.2, .006, .06, yawQ(r() * 6.283)));
  }
  // jagged black rocks round the edge
  for (let i = 0; i < 52; i++) {
    const a = i / 52 * 6.283, x = VOLC.x + Math.cos(a) * (VOLC.r + 2), z = Math.sin(a) * (VOLC.r + 2);
    if (Math.hypot(x, z) < World.MAP.camp + 2 || x > 103 && Math.abs(z) < 6) continue;
    peak(g, x, z, 2.4 + r(), 3 + r() * 4, 6, [[0, 1], [.45, .62], [1, .01]], () => [ROCK, 4], r);
  }
  // burnt trees and boulders, leaving the way to the cave clear
  for (let i = 0; i < 70; i++) {
    const a = r() * 6.283, d = 5 + Math.sqrt(r()) * (VOLC.r - 8), x = VOLC.x + Math.cos(a) * d, z = Math.sin(a) * d;
    if (x < 54 || Math.abs(z) < 4 || POOLS.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + .8)) continue;
    if (i % 3) lit(4, () => g.ball(ROCK, [x, .1, z], .2 + r() * .5, .18 + r() * .3, .2 + r() * .5, 7));
    else lit(2, () => { const h = 1.6 + r() * 1.8; g.cyl([.13, .09, .09], [x, 0, z], .2, .05, h, 6);
      for (let k = 0; k < 3; k++) g.cyl([.13, .09, .09], [x, h * (.45 + k * .18), z], .07, .01, .7, 5, Q.axis(Math.cos(k * 2.4), 0, Math.sin(k * 2.4), 1)); });
  }
  // the cave: a rock arch into the foot of the volcano
  g.mat = 4;
  for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI, k = .85 + r() * .3; for (const x of [102, 103.6, 105.2]) g.ball([.24 * k, .19 * k, .2 * k], [x + r() * .5, Math.sin(a) * 3.3, Math.cos(a) * 3.5], 1.1 * k, 1 * k, 1.1 * k, 8); }
  g.mat = 5; g.box([.02, .01, .01], [106.2, 1.7, 0], .3, 3.6, 6.4); g.box([.05, .03, .03], [104, .03, 0], 4.6, .01, 5);
  for (let i = 0; i < 7; i++) g.cyl([.85, .82, .72], [101.6, 2.75 - Math.abs(i - 3) * .12, -1.5 + i * .5], .16, 0, -.55 - (i % 2) * .25, 5); // teeth of rock
  g.mat = undefined;
  return g;
})());

// ---------- the crawler ----------
const SKIN = [.17, .11, .12], PLATE = [.25, .17, .17], FANG = [.92, .86, .72];
const glowMesh = draw => R.mesh((() => { const g = new Geo(); draw(g); return g; })());
const crawlBody = glowMesh(g => {
  g.mat = 4; g.ball(SKIN, [0, 0, .1], .55, .32, .85, 14).ball(PLATE, [0, .14, -.45], .42, .28, .42, 12).ball(SKIN, [0, .02, .95], .3, .2, .5, 10);
  for (let i = 0; i < 6; i++) g.cyl(PLATE, [0, .26 - Math.abs(i - 2) * .02, -.55 + i * .28], .12, 0, .42 - Math.abs(i - 2) * .05, 6, Q.axis(1, 0, 0, .45));
  g.mat = 5; // molten cracks
  for (let i = 0; i < 16; i++) { const a = i * 2.4, z = -.55 + i * .085, side = Math.sin(a) > 0 ? 1 : -1; g.box(i % 3 ? LAVA : HOT, [side * (.36 + (i % 4) * .045), .13 + Math.cos(a) * .08, z], .06, .035, .24, yawQ(a * .4)); }
});
const crawlHead = glowMesh(g => {
  g.mat = 4; g.ball(PLATE, [0, 0, -.1], .34, .24, .34, 12);
  for (const s of [-1, 1]) g.cyl(SKIN, [s * .22, .14, .02], .09, 0, .48, 6, Q.axis(1, 0, -s * .4, .9));
  g.mat = 5; g.ball([.08, .01, .01], [0, -.05, -.34], .22, .1, .1, 10);
  for (const [x, y, size] of [[-.14, .09, .065], [.14, .09, .065], [-.07, .17, .035], [.07, .17, .035]]) g.ball([1, .15, .1], [x, y, -.38], size, size * .8, .04, 8).ball([1, .85, .2], [x, y, -.412], size * .3, size * .6, .012, 6);
  for (let i = 0; i < 5; i++) g.cyl(FANG, [-.15 + i * .075, .0, -.4], .028, 0, i % 4 ? -.09 : -.17, 5);
});
const crawlJaw = glowMesh(g => {
  g.mat = 4; g.ball(SKIN, [0, -.04, -.2], .24, .07, .24, 10);
  g.mat = 5; g.ball(LAVA, [0, .025, -.2], .16, .025, .16, 8);
  for (let i = 0; i < 5; i++) g.cyl(FANG, [-.15 + i * .075, .02, -.38], .025, 0, i % 4 ? .08 : .15, 5);
});
const crawlLimb = glowMesh(g => { g.mat = 4; g.cyl(SKIN, [0, 0, 0], 1, .7, 1, 7); g.mat = 5; g.cyl(LAVA, [0, .02, 0], 1.08, 1.08, .05, 7); });
const crawlClaw = glowMesh(g => { g.mat = 4; g.ball(PLATE, [0, 0, 0], .11, .07, .13, 8); for (const x of [-.07, 0, .07]) g.cyl(FANG, [x, -.02, -.1], .025, 0, .22, 5, Q.axis(1, 0, 0, -2)); });
const caveDark = glowMesh(g => { g.mat = 5; g.ball([.015, .005, .005], [0, 0, 0], 1, 1, 1, 14); });
const caveEye = glowMesh(g => { g.mat = 5; g.ball([1, .15, .05], [0, 0, 0], 1, .6, .4, 8).ball([1, .85, .2], [0, 0, .42], .2, .45, .1, 6); });
let lavaGlow = null, smoke = null, ember = null;

// ---------- being dragged away ----------
function onDragged(m) {
  if (m.id !== myKey()) return;
  if (drag || scare || inMode()) return;
  drag = { at: performance.now(), from: [m.x, m.z], last: 0 };
  hands.forEach(h => { release(h); h.anchor = null; });
  me.yaw += Math.atan2(-(CAVE[0] - m.x), m.z) - facing(head.q); // face the cave
  sfx('scare', { vol: 1.2 });
}
function dragMove() {
  if (!drag) return false;
  if (inMode()) { drag = null; return false; }
  const t = (performance.now() - drag.at) / 1000, k = Math.min(1, t / DRAG_TIME);
  if (t > CAVE_TIME) { drag = null; teleport(0, 2); note = 'The lava crawler dragged you into its cave!'; return true; }
  const [x, z] = drag.from, where = [x + (CAVE[0] - x) * k, .6 + (k < 1 ? Math.abs(Math.sin(t * 8)) * .07 : 0), z + (CAVE[1] - z) * k];
  me.pos = V.sub(where, Q.rot(yawQ(me.yaw), head.local)); me.vel = [0, 0, 0]; me.history = [];
  if (k < 1 && t - drag.last > .5) { drag.last = t; sfx('drag'); }
  if (t > DRAG_TIME + .3 && !drag.chomp) { drag.chomp = true; sfx('slam'); }
  return true;
}
// monkeys that have been pulled right inside can't be seen
const inCave = p => p[0] > 101 && p[0] < 108 && Math.abs(p[2]) < 3.2 && p[1] < 1.4;

// ---------- drawing ----------
function drawCrawler(items) {
  const t = performance.now() / 1000;
  crawlerShow ||= [crawler.x, crawler.z];
  const before = crawlerShow;
  crawlerShow = Math.hypot(crawler.x - before[0], crawler.z - before[1]) > 6 ? [crawler.x, crawler.z] : [before[0] + (crawler.x - before[0]) * .14, before[1] + (crawler.z - before[1]) * .14];
  const [x, z] = crawlerShow, dx = x - before[0], dz = z - before[1], moved = Math.min(.2, Math.hypot(dx, dz));
  const prey = drag ? head.p : crawler.d !== null && crawler.d !== myKey() ? others.get(crawler.d)?.show : null;
  const want = prey ? Math.atan2(x - prey[0], z - prey[2]) : moved > .003 ? Math.atan2(-dx, -dz) : crawlYaw; // it walks backwards when dragging
  crawlYaw += Math.atan2(Math.sin(want - crawlYaw), Math.cos(want - crawlYaw)) * .18;
  crawlStride += moved * 5.5;
  const q = yawQ(crawlYaw), at = v => V.add([x, 0, z], Q.rot(q, v)), chase = crawler.c || prey ? 1 : 0;
  const lift = .62 + Math.abs(Math.sin(crawlStride)) * .07 + Math.sin(t * 2.5) * .02;
  items.push([crawlBody, M.trs([x, lift, z], q)]);
  const neck = at([Math.sin(t * 1.4) * .08, lift + (chase ? .12 : .02), -.95]), look = Q.mul(q, Q.axis(0, 1, 0, chase ? Math.sin(t * 11) * .12 : Math.sin(t * .8) * .6));
  items.push([crawlHead, M.trs(neck, look)], [crawlJaw, M.trs(V.add(neck, Q.rot(look, [0, -.13, 0])), Q.mul(look, Q.axis(1, 0, 0, -(chase ? .45 + Math.sin(t * 13) * .2 : .1))))]);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const phase = crawlStride + (i % 2 ? Math.PI : 0) + (s > 0 ? Math.PI : 0), swing = Math.sin(phase), up = Math.max(0, Math.cos(phase)) * (moved > .003 ? 1 : 0);
    const root = at([s * .38, lift, -.45 + i * .45]);
    let foot = at([s * (1.35 + (i === 1 ? .15 : 0)), .06 + up * .28, -.75 + i * .75 - swing * .32]);
    if (i === 0 && prey) foot = [prey[0] + Math.cos(crawlYaw) * s * .24, Math.max(.1, prey[1] - .22), prey[2] - Math.sin(crawlYaw) * s * .24]; // front claws clamp on
    const knee = V.add(V.mul(V.add(root, foot), .5), Q.rot(q, [s * .28, .6, 0]));
    limb(items, crawlLimb, root, knee, .1); limb(items, crawlLimb, knee, foot, .07);
    items.push([crawlClaw, M.trs(foot, q)]);
  }
  lavaGlow ||= halo([1, .35, .05]);
  items.push([lavaGlow, M.trs([x, .05, z], undefined, [1.7, 1, 1.7])], [lavaGlow, facingYou(V.add(neck, Q.rot(look, [0, .1, -.45])), chase ? .34 : .2)]);
  crawlWalked += moved;
  if (crawlWalked > .55) { crawlWalked = 0; sfx('skitter', { at: [x, .2, z], vol: 1.5 }); }
}
function drawCave(items) {
  const t = (performance.now() - drag.at) / 1000 - DRAG_TIME;
  if (t < 0) return;
  const q = yawQ(facing(head.q)), at = v => V.add(head.p, Q.rot(q, v)), size = Math.min(1, t * 3) * 1.6;
  items.push([caveDark, M.trs(head.p, q, [size, size, size])]);
  const near = Math.max(0, Math.min(1, (t - .5) / 1.2));
  if (t > .5) for (const [x, y, s] of [[-.11, .05, .05], [.11, .05, .05], [-.45, .22, .02], [-.36, .22, .02], [.4, -.14, .022], [.5, -.14, .022]])
    items.push([caveEye, M.trs(at([x * (1 + near * .4), y, -1.25 + near * .5]), q, [s, s, s])]);
}
function volcanoLamps() {
  const flicker = k => .85 + .15 * Math.sin(performance.now() / 160 + k * 2);
  const pools = POOLS.map(p => [p[0], .8, p[1]]).sort((a, b) => V.len(V.sub(a, head.p)) - V.len(V.sub(b, head.p))).slice(0, 3);
  return [...pools.map((p, k) => ({ p, r: 9, c: V.mul([1, .38, .08], flicker(k)) })), { p: [crawlerShow?.[0] ?? crawler.x, 1.2, crawlerShow?.[1] ?? crawler.z], r: 5, c: [.8, .2, .05] }];
}
function volcanoSounds() {
  every('lavaBubble', 1.4, () => { const p = POOLS[Math.random() * POOLS.length | 0]; sfx('bubble', { at: [p[0], .2, p[1]], vol: 1.6 }); });
  every('crawlGrowl', crawler.c ? 1.8 : 6, () => { if (soundOut()) growl(place([crawler.x, .7, crawler.z], crawler.c ? 2 : 1.2), crawler.c ? 150 : 100, crawler.c ? .7 : 1.1, .55); });
}
const volcanoSign = R.label(3, 1.3);
volcanoSign.set(['VOLCANO', 'Ember logs: 25 coins', 'Something crawls in there...', 'If it catches you,', 'it drags you into its cave']);
function volcanoScene(items, labels) {
  if (inMode() || inVent(me.pos[0]) || inWar(me.pos)) return;
  items.push([mountainMesh, M.trs([0, 0, 0])], [volcanoMesh, M.trs([0, 0, 0])]);
  labels.push([volcanoSign, M.trs([50.5, 2.5, -7.5], yawQ(-Math.PI / 2 - .25))]);
  const t = performance.now() / 1000;
  smoke ||= halo([.16, .12, .13]); ember ||= mote([1, .55, .1]);
  for (let i = 0; i < 7; i++) { const k = (t * .045 + i / 7) % 1; items.push([smoke, facingYou([137 - k * 14, 40 + k * 26, Math.sin(i * 2.3) * 5], 3 + k * 9)]); }
  if (heatAt(head.p) > 0) drifting(items, 26, head.p, 8, ember, .022);
  const swallowed = drag && performance.now() - drag.at > DRAG_TIME * 1000; // then it's too dark to see its body
  if (!swallowed && Math.hypot(head.p[0] - crawler.x, head.p[2] - crawler.z) < 75) drawCrawler(items); else crawlerShow = null;
  if (drag) drawCave(items);
}
