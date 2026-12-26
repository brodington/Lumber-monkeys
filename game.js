const canvas = document.getElementById('c'), statusEl = document.getElementById('status'), vrBtn = document.getElementById('vr');
const R = new Renderer(canvas), gl = R.gl;
const UP = [0, 1, 0];
const cheats = { fly: false, noclip: false, speed: false, jump: false, invisible: false };
const cheat = k => isDev && cheats[k];
const stretches = new Map(); // victim id -> the monster hand that has their head
let holdSent = '';
const POND = [17, -15], POND_R = 5, POND_DEPTH = 2.6, WATER = -.15; // the swimming pond
const inPool = (p, extra = 0) => Math.hypot(p[0] - POND[0], p[2] - POND[1]) < POND_R + extra;
const I = [0, 0, 0, 1], yawQ = a => Q.axis(0, 1, 0, a);
const BROWN = [.45, .27, .14], TAN = [.93, .76, .55], BARK = [.55, .34, .18], WOOD = [.9, .7, .42], DARK = [.12, .08, .06];
const FURS = [BROWN, [.16, .14, .15], [.93, .92, .9], [.82, .16, .14], [.95, .52, .1], [.24, .62, .24], [.18, .45, .88], [.95, .45, .7]];
const SNOW = [.95, .98, 1], ICE = [.62, .85, .95];
const LEAF = [[.25, .68, .25], [.4, .78, .22], [.13, .52, .3]];
const SHIRTS = [[.85, .16, .14], [.16, .42, .85], [.95, .6, .1], [.55, .25, .7], [.1, .6, .55]];
// Gorilla movement tuning: monkey eye height, arm stretch, jump strength, top speed
const EYE = .78, ARMS = 1.15, MONSTER_ARMS = 1.9, JUMP = 1.5, TOP_SPEED = 8;
// Bounce: slap a surface faster than SLAP (m/s) and you spring off it
const SLAP = 2.6, BOUNCE = 1.6;
const TOOLS = [
  { name: 'Starter Axe', price: 0, dmg: 1, head: [.62, .66, .72] },
  { name: 'Iron Axe', price: 150, dmg: 2, head: [.28, .34, .46] },
  { name: 'Gold Axe', price: 500, dmg: 3, head: [1, .8, .1] },
  { name: 'Chainsaw', price: 1500, dmg: 5, saw: true },
];
const HATS = [
  { name: 'Beanie', price: 0 }, { name: 'No Hat', price: 0 }, { name: 'Party Hat', price: 25 }, { name: 'Top Hat', price: 25 },
  { name: 'Chef Hat', price: 25 }, { name: 'Cowboy', price: 25 }, { name: 'Propeller', price: 25 }, { name: 'Viking', price: 25 }, { name: 'Crown', price: 25 }, // hats cost apples, not coins
];
const hatPos = i => [9.2, .9, .3 + i * .8];
const itemPos = i => [-8.75, 1, .9 + i * 1.75];
const BAGS = [{ size: 10, price: 0 }, { size: 15, price: 50 }, { size: 20, price: 120 }, { size: 30, price: 250 }];
const BAG_SPOT = [-3, 1, 1.6];
const TREES_PER_APPLE = 150, APPLE_STAND = [8.5, 0, 8.3];
let team = 0, gun = 0; // War mode: 0 = not playing, 1 = monkeys, 2 = monsters
const SHREDDER = { x: 0, z: -5 }, MIRROR_Z = -.4, MAP = World.MAP;

// ---------- meshes ----------
function buildForest() {
  const g = new Geo(); let s = 99; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // the ground, with a hole where the pond is
  for (let i = 0; i < 72; i++) {
    const edge = k => {
      const a = k / 72 * 6.283, dx = Math.cos(a), dz = Math.sin(a), b = POND[0] * dx + POND[1] * dz;
      const far = -b + Math.sqrt(b * b - POND[0] ** 2 - POND[1] ** 2 + 175 ** 2);
      return [POND_R, 9, 18, 36, far].map(d => [POND[0] + dx * d, 0, POND[1] + dz * d]);
    }, a = edge(i), b = edge(i + 1);
    for (let j = 0; j < 4; j++) {
      g.tri(a[j], a[j + 1], b[j + 1], [.45, .76, .28], [0, 0, 0], I, [UP, UP, UP]);
      g.tri(a[j], b[j + 1], b[j], [.45, .76, .28], [0, 0, 0], I, [UP, UP, UP]);
    }
  }
  g.cyl([.24, .34, .26], [0, -.5, MAP.darkZ], MAP.dark + 2, MAP.dark + 2, .501, 48);
  for (let i = 0; i < 1100; i++) { // tufts of grass
    const a = r() * 6.283, d = 5.6 + Math.sqrt(r()) * 44, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (inPool([x, 0, z], .2) || Math.hypot(x + 4, z - 5) < .5) continue; // keep the camp grate clear
    for (let k = -1; k < 2; k++) g.cyl([.36 + r() * .1, .68 + r() * .14, .2], [x + k * .035, 0, z + r() * .05], .018, 0, .1 + r() * .16, 3, Q.axis(r() - .5, 0, k * .7, .45));
  }
  g.cyl([.76, .82, .93], [0, -.5, MAP.frostZ], MAP.frost + 2, MAP.frost + 2, .503, 40);
  g.cyl([.8, .65, .42], [0, 0, 0], 5.5, 5.5, .004, 24);
  g.box([.8, .65, .42], [0, .002, -27], 2, .004, 43); // path to the Frost Forest
  for (let i = 0; i < 600; i++) {
    const a = r() * 6.283, d = 6 + r() * 43, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (inPool([x, 0, z], .3) || Math.hypot(x + 4, z - 5) < .5) continue;
    if (i % 3 === 0) { // flowers
      g.cyl([.2, .55, .2], [x, 0, z], .012, .012, .18, 5);
      g.ball([[1, .5, .7], [1, .9, .2], [.95, .95, 1]][(i / 3) % 3], [x, .2, z], .07, .045, .07, 6);
    } else if (i % 17 === 1) { // mushrooms
      g.cyl([1, .95, .85], [x, 0, z], .09, .07, .25, 6).ball([.9, .15, .12], [x, .27, z], .24, .14, .24);
      g.ball([1, 1, 1], [x + .08, .39, z + .05], .04).ball([1, 1, 1], [x - .09, .37, z - .04], .035);
    } else g.cyl([.35, .66, .2], [x, 0, z], .06, 0, .15 + r() * .15, 4);
  }
  // border forests around the three areas
  const areas = [[0, MAP.camp, 72, LEAF[2]], [MAP.frostZ, MAP.frost, 40, ICE], [MAP.darkZ, MAP.dark, 48, [.12, .3, .26]]];
  areas.forEach(a => a.push(0)); areas.push([0, MAP.volc, 0, null, MAP.volcX]); // the volcano has rocks instead of trees
  for (const [cz, rad, n, leaf, cx] of areas) for (let i = 0; i < n; i++) {
    const a = i / n * 6.283, x = cx + Math.cos(a) * (rad + 2), z = cz + Math.sin(a) * (rad + 2), h = 4 + r() * 3;
    if (areas.some(([oz, orad, , , ox]) => (oz !== cz || ox !== cx) && Math.hypot(x - ox, z - oz) < orad + 1)) continue;
    g.cyl(BARK, [x, 0, z], .6, .5, 2);
    for (let k = 0; k < 4; k++) g.cyl(leaf, [x, 1.4 + k * h * .2, z], 2.9 - k * .55, 0, h * .42, 10);
  }
  // Frost Forest gate, mirror frame and leaderboard posts
  for (const x of [-11.5, 11.5]) g.cyl(ICE, [x, 0, -48.7], .35, .3, 5, 8).ball(SNOW, [x, 5.1, -48.7], .5);
  g.box(ICE, [0, 4.8, -48.7], 23, .35, .35);
  for (const x of [-12, 12]) g.cyl([.25, .16, .3], [x, 0, -96], .4, .3, 5, 8).ball([1, .15, .1], [x, 5.2, -96], .35);
  g.box(WOOD, [-11.6, 2.38, MIRROR_Z], 3.1, .14, .1).box(WOOD, [-11.6, .08, MIRROR_Z], 3.1, .14, .1);
  for (const x of [-13.1, -10.1]) g.box(WOOD, [x, 1.23, MIRROR_Z], .14, 2.4, .1);
  g.box([.3, .32, .38], [4.1, .77, 1], .14, .9, 1.4).box([.3, .32, .38], [4.1, 1.55, 1], .14, .65, 1.2);
  for (const z of [.4, 1.6]) g.cyl(BARK, [4.12, 0, z], .07, .07, 1.3, 7);
  for (const x of [-4.4, -2.6]) g.cyl(BARK, [x, 0, -4.62], .09, .09, 1, 7);
  // tool shop
  g.box([.7, .5, .3], [-11, .006, 3.5], 4.6, .012, 7.4);
  for (let k = 0; k < 9; k++) {
    const y = .18 + k * .33;
    g.cyl(BARK, [-13.2, y, -.3], .19, .19, 7.6, 8, Q.axis(1, 0, 0, Math.PI / 2));
    for (const z of [-.15, 7.15]) g.cyl(BARK, [-13.3, y, z], .19, .19, 3.4, 8, Q.axis(0, 0, 1, -Math.PI / 2));
  }
  for (const z of [-.15, 3.5, 7.15]) g.cyl(BARK, [-8.7, 0, z], .12, .12, 3, 8);
  g.box([.75, .22, .18], [-11, 3.15, 3.5], 5.2, .3, 8.2).box([.6, .16, .14], [-11, 3.45, 3.5], 3, .3, 8.2);
  g.box([.62, .4, .22], [-8.75, .35, 3.5], .6, .7, 6.6).box(WOOD, [-8.75, .71, 3.5], .75, .04, 6.8);
  // apple crate
  g.box(WOOD, [APPLE_STAND[0], .3, APPLE_STAND[2]], .7, .6, .7);
  for (let i = 0; i < 9; i++) { const x = APPLE_STAND[0] - .22 + (i % 3) * .22, z = APPLE_STAND[2] - .22 + Math.floor(i / 3) * .22;
    g.ball([.9, .12, .1], [x, .67, z], .11, .11, .11, 8).cyl(BARK, [x, .76, z], .012, .012, .07, 4); }
  // hat shop
  g.box([.5, .38, .62], [10.4, .006, 3.5], 3, .012, 7.4).box([.55, .35, .65], [11.8, 1.5, 3.5], .25, 3, 7.6);
  for (const z of [-.3, 7.3]) g.box([.66, .46, .76], [10.9, 1.5, z], 1.8, 3, .2).cyl(BARK, [8.9, 0, z], .12, .12, 3, 8);
  g.box([.45, .22, .65], [10.35, 3.15, 3.5], 3.7, .3, 8.2).box([.95, .75, .25], [8.5, 3.08, 3.5], .12, .22, 8.2);
  g.box([.55, .35, .65], [9.2, .35, 3.5], .6, .7, 7.1).box(WOOD, [9.2, .71, 3.5], .72, .04, 7.3);
  g.cyl(BARK, [BAG_SPOT[0], 0, BAG_SPOT[2]], .3, .24, .8, 10).cyl(WOOD, [BAG_SPOT[0], .8, BAG_SPOT[2]], .34, .34, .04, 12);
  // shredder
  g.box([.9, .25, .2], [0, .55, -5], 1.5, 1.1, 1.1).box([.3, .32, .36], [0, 1.14, -5], 1.2, .08, .8);
  for (const [dx, dz, w, d] of [[-.7, 0, .12, 1.1], [.7, 0, .12, 1.1], [0, -.5, 1.5, .12], [0, .5, 1.5, .12]]) g.box([1, .8, .15], [dx, 1.32, -5 + dz], w, .44, d);
  g.box(DARK, [0, .5, -4.44], .7, .35, .04);
  // signpost
  g.cyl(BARK, [3, 0, -4.5], .1, .1, 1.4).box(BARK, [3, 1.8, -4.56], 1.9, 1.05, .08);
  return g;
}
function buildTree(kind) {
  const g = new Geo().cyl(BARK, [0, 0, 0], .36, .2, 4.1, 11);
  for (let k = 0; k < 5; k++) g.cyl(BARK, [0, 0, 0], .13, .02, .65, 5, Q.axis(Math.cos(k * 1.26), 0, Math.sin(k * 1.26), 1.3)); // roots
  for (const [y, a, tilt] of [[2.3, .4, .9], [2.8, 2.6, 1], [3.1, 4.4, .8]]) g.cyl(BARK, [0, y, 0], .11, .04, 1.1, 6, Q.axis(Math.cos(a), 0, Math.sin(a), tilt));
  const c = LEAF[kind], shade = V.mul(c, .84), light = V.add(V.mul(c, .86), [.1, .14, .02]);
  if (kind === 2) for (let k = 0; k < 5; k++) g.cyl(k % 2 ? c : shade, [0, 2.1 + k * .65, 0], 1.85 - k * .3, 0, 1.35, 13, yawQ(k));
  else {
    g.ball(c, [0, 4.3, 0], 1.25, 1.05, 1.25, 11);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, y = 3.6 + (i % 3) * .55, d = 1.15 - (i % 3) * .2;
      g.ball([shade, c, light][i % 3], [Math.cos(a) * d, y, Math.sin(a) * d], .72, .6, .72, 8);
    }
    g.ball(light, [.15, 5.25, 0], .8, .65, .8, 9);
    if (kind === 1) for (let i = 0; i < 12; i++) g.ball([.9, .15, .15], [Math.cos(i * 2.4) * 1.75, 3.6 + (i % 4) * .36, Math.sin(i * 2.4) * 1.75], .11, .11, .11, 7);
  }
  return R.mesh(g);
}
function buildHead(BROWN) {
  const g = new Geo().ball(BROWN, [0, 0, 0], .2, .19, .19).ball(TAN, [0, -.02, -.12], .15, .14, .1);
  g.ball(TAN, [0, -.07, -.2], .09, .065, .06);
  for (const s of [-1, 1]) {
    g.ball(BROWN, [s * .21, .01, 0], .07, .08, .04).ball(TAN, [s * .215, .01, -.025], .045, .055, .025);
  }
  return R.mesh(g);
}
function buildTorso(BROWN, shirt) {
  const dark = V.mul(shirt, .45);
  const g = new Geo().ball(BROWN, [0, -.38, 0], .17, .14, .14).ball(shirt, [-.17, -.11, .01], .085).ball(shirt, [.17, -.11, .01], .085).cyl(shirt, [0, -.34, 0], .17, .2, .3, 10);
  for (const x of [-.078, .078]) g.ball(V.mul(BROWN, 1.12), [x, -.405, .105], .092, .098, .098, 12);
  for (const y of [-.27, -.14]) g.cyl(dark, [0, y, 0], .192, .197, .03, 10);
  for (const x of [-.08, .08]) g.box(dark, [x, -.2, 0], .025, .27, .39).box(DARK, [x, -.19, -.2], .03, .3, .015);
  return R.mesh(g);
}
const forest = R.mesh(buildForest());
const trees3 = [0, 1, 2].map(buildTree);
const frostTree = new Geo().cyl([.45, .38, .4], [0, 0, 0], .34, .24, 4, 9);
for (let k = 0; k < 3; k++) frostTree.cyl(ICE, [0, 2.5 + k * .95, 0], 1.8 - k * .45, 0, 1.6, 9).cyl(SNOW, [0, 3.35 + k * .95, 0], .96 - k * .24, 0, .76, 9);
trees3.push(R.mesh(frostTree));
const darkTree = new Geo().cyl([.22, .15, .2], [0, 0, 0], .42, .18, 4.6, 10);
for (let k = 0; k < 6; k++) darkTree.cyl([.22, .15, .2], [0, 1.6 + k * .45, 0], .12, .01, 1.6, 6, Q.axis(Math.cos(k * 2.3), 0, Math.sin(k * 2.3), 1.1));
for (let i = 0; i < 6; i++) darkTree.ball([.16, .34, .3], [Math.cos(i * 2.4) * 1.1, 3.9 + (i % 3) * .5, Math.sin(i * 2.4) * 1.1], .75, .45, .75, 8);
trees3.push(R.mesh(darkTree));
const emberTree = new Geo().cyl([.14, .09, .09], [0, 0, 0], .36, .2, 4.2, 9);
for (let k = 0; k < 7; k++) emberTree.cyl([.14, .09, .09], [0, 1.9 + k * .34, 0], .1, .02, 1.4, 5, Q.axis(Math.cos(k * 2.3), 0, Math.sin(k * 2.3), 1.05));
emberTree.mat = 5;
for (let i = 0; i < 9; i++) emberTree.ball([[1, .45, .05], [1, .15, .02], [1, .75, .1]][i % 3], [Math.cos(i * 2.4) * (i ? 1.05 : 0), 3.9 + (i % 3) * .5, Math.sin(i * 2.4) * (i ? 1.05 : 0)], .66, .42, .66, 8);
for (let i = 0; i < 6; i++) emberTree.box([1, .15, .02], [Math.cos(i) * .3, .5 + i * .5, Math.sin(i) * .3], .06, .35, .06, yawQ(-i));
trees3.push(R.mesh(emberTree));
const emberLog = R.mesh(new Geo().cyl([.2, .08, .06], [-.3, 0, 0], .12, .12, .6, 8, Q.axis(0, 0, 1, -Math.PI / 2))
  .cyl([1, .45, .05], [-.306, 0, 0], .09, .09, .612, 8, Q.axis(0, 0, 1, -Math.PI / 2)));
const frostLog = R.mesh(new Geo().cyl(ICE, [-.3, 0, 0], .11, .11, .6, 8, Q.axis(0, 0, 1, -Math.PI / 2))
  .cyl(SNOW, [-.305, 0, 0], .085, .085, .61, 8, Q.axis(0, 0, 1, -Math.PI / 2)));
const arrowMesh = R.mesh(new Geo().box([.95, .2, .15], [0, 0, .025], .018, .012, .08)
  .cyl([.95, .2, .15], [0, 0, -.015], .035, 0, .065, 6, Q.axis(1, 0, 0, -Math.PI / 2)));
const pane = R.mesh((() => { // mirror glass, painted sky colour before the reflection
  const g = new Geo(), c = [.55, .82, .98], p = [[-13.03, .15], [-10.17, .15], [-10.17, 2.31], [-13.03, 2.31]].map(([x, y]) => [x, y, MIRROR_Z]);
  g.tri(p[0], p[2], p[1], c, [0, 0, 0], I); g.tri(p[0], p[3], p[2], c, [0, 0, 0], I); return g;
})());
const stumpMesh = R.mesh(new Geo().cyl(BARK, [0, 0, 0], .36, .34, .35, 9).cyl(WOOD, [0, .35, 0], .3, .3, .012, 9));
const logMesh = R.mesh(new Geo().cyl(BARK, [-.3, 0, 0], .11, .11, .6, 8, Q.axis(0, 0, 1, -Math.PI / 2))
  .cyl(WOOD, [-.305, 0, 0], .085, .085, .61, 8, Q.axis(0, 0, 1, -Math.PI / 2)));
const notchMesh = R.mesh(new Geo().box(WOOD, [0, 0, 0], .2, .08, .2));
function buildHat(i) {
  const g = new Geo(), white = [1, 1, 1], red = [.85, .16, .14], black = [.1, .09, .11], gold = [1, .82, .1];
  if (i === 0) g.cyl(red, [0, .1, 0], .2, .12, .14, 10).cyl(white, [0, .085, 0], .21, .2, .05, 10).ball(white, [0, .25, 0], .05);
  if (i === 2) { g.cyl([.2, .7, .95], [0, .15, 0], .11, 0, .28, 10).ball([1, .9, .2], [0, .44, 0], .04); for (let k = 0; k < 6; k++) g.ball([1, .4, .7], [Math.cos(k) * .085, .21 + (k % 3) * .035, Math.sin(k) * .085], .025); }
  if (i === 3) g.cyl(black, [0, .14, 0], .23, .23, .025, 14).cyl(black, [0, .16, 0], .13, .14, .24, 14).cyl(red, [0, .17, 0], .135, .137, .05, 14);
  if (i === 4) g.cyl(white, [0, .13, 0], .14, .14, .16, 12).ball(white, [0, .33, 0], .18, .1, .18);
  if (i === 5) g.cyl([.6, .38, .18], [0, .13, 0], .3, .3, .025, 14).cyl([.6, .38, .18], [0, .15, 0], .15, .11, .17, 12).cyl(black, [0, .16, 0], .153, .143, .035, 12);
  if (i === 6) g.cyl(red, [0, .11, 0], .18, .1, .11, 10).cyl(black, [0, .22, 0], .012, .012, .08, 6).box(gold, [-.08, .3, 0], .15, .012, .045).box([.2, .5, .95], [.08, .3, 0], .15, .012, .045);
  if (i === 7) { g.cyl([.6, .64, .7], [0, .08, 0], .21, .08, .17, 10); for (const s of [-1, 1]) g.cyl(white, [s * .17, .14, 0], .05, 0, .22, 8, Q.axis(0, 0, 1, -s * .8)); }
  if (i === 8) { g.cyl(gold, [0, .13, 0], .15, .16, .08, 12); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.cyl(gold, [Math.cos(a) * .135, .2, Math.sin(a) * .135], .04, 0, .11, 6).ball(k % 2 ? red : [.2, .5, .95], [Math.cos(a) * .162, .17, Math.sin(a) * .162], .022); } }
  return R.mesh(g);
}
const hatMeshes = HATS.map((_, i) => buildHat(i));
const GOLD = [1, .8, .12], SHINE = [1, .95, .55];
const goldTree = new Geo().cyl([.85, .62, .1], [0, 0, 0], .345, .245, 4, 9).ball(GOLD, [0, 4.3, 0], 1.65, 1.3, 1.65).ball(SHINE, [.95, 3.75, .3], .92)
  .ball(GOLD, [-.9, 3.85, -.4], .97).ball(SHINE, [.1, 5.2, 0], 1.02);
const goldTreeMesh = R.mesh(goldTree);
const goldLog = R.mesh(new Geo().cyl(GOLD, [-.3, 0, 0], .115, .115, .6, 8, Q.axis(0, 0, 1, -Math.PI / 2))
  .cyl(SHINE, [-.305, 0, 0], .088, .088, .61, 8, Q.axis(0, 0, 1, -Math.PI / 2)));
const starMesh = R.mesh(new Geo().box([1.4, 1.35, .9], [0, 0, 0], .012, .1, .012).box([1.4, 1.35, .9], [0, 0, 0], .1, .012, .012).box([1.4, 1.35, .9], [0, 0, 0], .012, .012, .1));
const darkLog = R.mesh(new Geo().cyl([.2, .14, .24], [-.3, 0, 0], .12, .12, .6, 10, Q.axis(0, 0, 1, -Math.PI / 2))
  .cyl([.55, .3, .7], [-.305, 0, 0], .09, .09, .61, 10, Q.axis(0, 0, 1, -Math.PI / 2)));
const logFor = v => v < 0 ? goldLog : v === 25 ? emberLog : v === 20 ? darkLog : v > 5 ? frostLog : logMesh;
// twinkling stars around something golden
function sparkle(items, p, radius, height, count, size) {
  const now = performance.now() / 1000;
  for (let k = 0; k < count; k++) {
    const a = k * 2.4 + now * .6, s = Math.max(0, Math.sin(now * 4 + k * 1.7)) * size;
    if (s > .05) items.push([starMesh, M.trs([p[0] + Math.cos(a) * radius, p[1] + (k * .37 % 1) * height, p[2] + Math.sin(a) * radius], Q.axis(0, 1, 0, now * 2 + k), [s, s, s])]);
  }
}
const eyesMesh = R.mesh([-1, 1].reduce((g, s) => g.ball([1, 1, 1], [s * .065, .025, -.205], .038).ball(DARK, [s * .062, .022, -.24], .018), new Geo()));
const mouthMesh = R.mesh(new Geo().box(DARK, [0, 0, 0], 1, 1, 1));
const jawMesh = R.mesh(new Geo().ball(TAN, [0, 0, 0], .065, .026, .045));
// blinking eyes, and a mouth that opens from 0 to 1
function face(items, m, look, open, phase) {
  const blink = (performance.now() + phase) % 3600 < 140;
  items.push([blink ? look.lids : eyesMesh, m]);
  const part = (mesh, p, s) => items.push([mesh, M.mul(m, M.trs(p, I, s))]);
  part(mouthMesh, [0, -.095 - open * .022, -.257], [.08 - open * .015, .012 + open * .046, .012]);
  part(jawMesh, [0, -.115 - open * .048, -.21]);
}
const toolMeshes = TOOLS.map(t => {
  if (t.saw) {
    const g = new Geo().box([.95, .45, .05], [0, -.02, -.08], .14, .17, .24).box(DARK, [0, .1, -.05], .04, .04, .2)
      .box([.75, .78, .82], [0, -.05, -.42], .025, .1, .46).cyl(DARK, [0, 0, .12], .025, .025, .12, 6, Q.axis(1, 0, 0, -Math.PI / 2));
    for (let i = 0; i < 8; i++) for (const y of [-.108, .008]) g.box(DARK, [0, y, -.22 - i * .055], .03, .022, .025);
    return R.mesh(g);
  }
  return R.mesh(new Geo().cyl([.72, .48, .24], [0, 0, .12], .022, .022, .62, 7, Q.axis(1, 0, 0, -Math.PI / 2))
    .box(t.head, [0, -.05, -.45], .035, .14, .11).box(V.add(V.mul(t.head, .5), [.5, .5, .5]), [0, -.14, -.45], .02, .06, .16));
});
const bagMesh = R.mesh(new Geo().ball([.72, .58, .34], [0, 0, 0], .15, .17, .12).cyl([.45, .3, .15], [0, .13, 0], .07, .09, .07));
const chipMesh = R.mesh(new Geo().box(WOOD, [0, 0, 0], .05, .02, .035));
const coinMesh = R.mesh(new Geo().cyl([1, .82, .1], [0, 0, 0], .08, .08, .02, 12, Q.axis(1, 0, 0, Math.PI / 2)));
const looks = FURS.map((fur, i) => {
  const shirt = SHIRTS[i === 3 ? 1 : 0];
  return {
    head: buildHead(fur), torso: buildTorso(fur, shirt),
    hand: R.mesh(new Geo().ball(TAN, [0, 0, 0], .062, .034, .062).ball(fur, [0, .016, .006], .064, .03, .064)),
    limb: R.mesh(new Geo().cyl(fur, [0, 0, 0], 1, .85, 1, 7)),
    lids: R.mesh([-1, 1].reduce((l, s) => l.ball(fur, [s * .065, .025, -.208], .04).box(DARK, [s * .065, .022, -.25], .062, .008, .006), new Geo())),
    joint: R.mesh(new Geo().ball(fur, [0, 0, 0], 1)),
  };
});
const helpSign = R.label(1.8, .95), shredSign = R.label(1.1, .55), wrist = R.label(.2, .12);
const pcKeys = R.label(1.28, .8), pcScreen = R.label(1.1, .55);
const hatShopSign = R.label(2.6, 1), hatSigns = HATS.map(() => R.label(.7, .35));
hatShopSign.set(['HAT SHOP', 'Hats cost 25 apples', 'Touch a hat, pull trigger']);
const appleSign = R.label(1.5, 1);
const bagSign = R.label(1.3, .65);
const boardSign = R.label(2, 1.6, 410), gateSign = R.label(4, 2);
const darkSign = R.label(4, 2);
darkSign.set(['DARK FOREST', `Reach level ${MAP.darkLevel}`, 'Logs worth 20 coins', 'Something lives here...']);
gateSign.set(['FROST FOREST', `Reach level ${MAP.level}`, 'Logs worth 15 coins']);
helpSign.set(['LUMBER MONKEYS', 'Swing your axe to chop', 'Grip a log, drop it on your bag', 'Shred logs for coins and XP']);
shredSign.set(['SHREDDER', 'Logs 5, frost 15, dark 20, volcano 25, gold +10']);
const shopSign = R.label(2.6, 1), itemSigns = TOOLS.map(() => R.label(1, .5));
shopSign.set(['TOOL SHOP', 'Touch a tool, pull trigger']);

// ---------- state ----------
let trees = new World(() => {}).trees, logs = new Map(), others = new Map(), world = null, ws = null, myId = 0;
let beastTimer;
let uid = '';
try { uid = localStorage.getItem('uid') || ''; } catch {}
if (!uid) { uid = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); try { localStorage.setItem('uid', uid); } catch {} }
let isDev = false, devCode = '', coins = 0, bag = [], xp = 0, board = [];
let bagLevel = 0;
try { bagLevel = Math.max(0, Math.min(BAGS.length - 1, +localStorage.getItem('bagLevel') || 0)); } catch {}
const bagMax = () => BAGS[bagLevel].size;
try { coins = +localStorage.getItem('coins') || 0; xp = +localStorage.getItem('xp') || 0;
  bag = [].concat(JSON.parse(localStorage.getItem('bag') || '[]')).map(v => v === 50 ? -15 : v).filter(v => [5, 15, 20, -15, -25, -30].includes(v)).slice(0, bagMax()); } catch {}
let owned = [0], tool = 0;
try {
  owned = [...new Set([0, ...JSON.parse(localStorage.getItem('owned') || '[]')])];
  tool = +localStorage.getItem('tool') || 0; if (!owned.includes(tool)) tool = 0;
} catch {}
let ownedHats = [0, 1], hat = 0;
try {
  ownedHats = [...new Set([0, 1, ...JSON.parse(localStorage.getItem('hats') || '[]')])];
  hat = +(localStorage.getItem('hat') || 0); if (!ownedHats.includes(hat)) hat = 0;
} catch {}
let apples = 0, chopped = 0;
try { apples = +localStorage.getItem('apples') || 0; chopped = +localStorage.getItem('chopped') || 0; } catch {}
const save = () => { try { localStorage.setItem('apples', apples); localStorage.setItem('chopped', chopped); localStorage.setItem('hats', JSON.stringify(ownedHats)); localStorage.setItem('hat', hat); localStorage.setItem('owned', JSON.stringify(owned)); localStorage.setItem('tool', tool); localStorage.setItem('coins', coins); localStorage.setItem('bag', JSON.stringify(bag)); localStorage.setItem('bagLevel', bagLevel); localStorage.setItem('xp', xp); } catch {} };
const nameEl = document.getElementById('name');
let myName = 'Monkey' + Math.floor(100 + Math.random() * 900);
try { myName = localStorage.getItem('name') || myName; localStorage.setItem('name', myName); } catch {}
nameEl.value = myName;
let color = 0, room = (new URLSearchParams(location.search).get('room') || 'public').toLowerCase().slice(0, 16);
try { color = +localStorage.getItem('color') || 0; devCode = localStorage.getItem('devCode') || ''; } catch {}
function setName(name) { myName = name.trim() || myName; nameEl.value = myName; try { localStorage.setItem('name', myName); } catch {} announce(); }
nameEl.onchange = () => setName(nameEl.value);
// every tree you help bring down counts towards your next apple
function countTree() {
  if (++chopped % TREES_PER_APPLE === 0) { apples++; note = 'You chopped 150 trees: +1 apple!'; sfx('levelUp'); }
  save();
}
// level 2 needs 40 XP, each level after that needs 40 more than the last
const levelOf = xp => Math.floor((1 + Math.sqrt(1 + xp / 5)) / 2);
const announce = () => { send({ t: 'me', name: myName, xp, uid }); if (world) board = [{ name: myName, xp }]; };
function addXp(n) {
  const before = levelOf(xp); xp += n; save(); announce();
  if (levelOf(xp) > before) sfx('levelUp');
}
const me = { pos: [0, 0, 0], yaw: 0, vel: [0, 0, 0], history: [] };
const mkHand = () => ({ p: [0, 1, 0], q: I, anchor: null, normal: null, grip: false, held: null, prevTip: null, button: null, victim: null, piece: null, curl: 0, row: -1, staff: false, prevRel: null, cool: 0, press: false, key: null, tapped: false });
const hands = [mkHand(), mkHand()];
let head = { p: [0, 1.6, 0], q: I }, effects = [], shredTimer = 0, lastSend = 0, lastHit = 0;

// ---------- camp computer ----------
const PC = { p: [4, .75, 1], yaw: -Math.PI / 2, w: 1.28, h: .8 };
const KEYS = []; // x, y, width, height as fractions of the panel
FURS.forEach((_, i) => KEYS.push({ id: 'color' + i, x: i / 8, y: 0, w: 1 / 8, h: 1 / 6 }));
['1234567890', 'QWERTYUIOP', 'ASDFGHJKL_', 'ZXCVBNM'].forEach((row, r) =>
  [...row].forEach((c, i) => KEYS.push({ id: c, x: i / 10, y: (r + 1) / 6, w: .1, h: 1 / 6 })));
KEYS.push({ id: 'DEL', x: .7, y: 4 / 6, w: .3, h: 1 / 6 }, { id: 'NAME', x: 0, y: 5 / 6, w: .3, h: 1 / 6 },
  { id: 'ROOM', x: .3, y: 5 / 6, w: .3, h: 1 / 6 }, { id: 'CODE', x: .6, y: 5 / 6, w: .18, h: 1 / 6 }, { id: 'ENTER', x: .78, y: 5 / 6, w: .22, h: 1 / 6 });
let editing = 'NAME', draft = null, note = 'Tap NAME or ROOM, type, then ENTER';
function pressKey(id) {
  sfx('key');
  if (id.startsWith('color')) { color = +id.slice(5); note = 'Color changed!'; try { localStorage.setItem('color', color); } catch {} }
  else if (id === 'NAME' || id === 'ROOM') { editing = id; draft = ''; note = `Type a new ${id.toLowerCase()}, then ENTER`; }
  else if (id === 'CODE') { editing = 'CODE'; draft = ''; note = 'Type the developer code'; }
  else if (id === 'DEL') draft = (draft ?? (editing === 'NAME' ? myName : editing === 'ROOM' ? room : '')).slice(0, -1);
  else if (id === 'ENTER') {
    if (!draft) return;
    if (editing === 'CODE') { devCode = draft; try { localStorage.setItem('devCode', devCode); } catch {} send({ t: 'dev', code: devCode }); note = 'Checking code...'; editing = 'NAME'; }
    else if (editing === 'NAME') { setName(draft); note = 'Name saved!'; }
    else { joinRoom(draft); note = 'Joining room...'; }
    draft = null;
  } else draft = ((draft ?? '') + (editing === 'ROOM' ? id.toLowerCase() : id)).slice(0, 14);
}
// a hand presses a key the moment it reaches the panel
function typeWith(h) {
  const d = V.sub(h.p, PC.p), right = Q.rot(yawQ(PC.yaw), [1, 0, 0]), front = Q.rot(yawQ(PC.yaw), [0, 0, 1]);
  const x = V.dot(d, right) / PC.w + .5, y = .5 - d[1] / PC.h, depth = V.dot(d, front);
  const key = depth > -.09 && depth < .07 ? KEYS.find(k => x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h) : null;
  const id = key ? key.id : null;
  if (id && !h.key) { pressKey(id); h.tapped = true; }
  h.key = id;
}
function drawComputer() {
  pcKeys.paint(`${editing}${color}`, (g, W, H) => {
    g.fillStyle = '#20242c'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 46px sans-serif';
    for (const k of KEYS) {
      const x = k.x * W + 4, y = k.y * H + 4, w = k.w * W - 8, h = k.h * H - 8;
      const c = k.id.startsWith('color') ? +k.id.slice(5) : -1;
      g.fillStyle = c >= 0 ? `rgb(${FURS[c].map(v => v * 255 | 0)})` : k.id === editing ? '#f3b63c' : k.id === 'ENTER' ? '#4caf50' : '#e8e8ee';
      g.fillRect(x, y, w, h);
      if (c === color) { g.lineWidth = 12; g.strokeStyle = '#ffe600'; g.strokeRect(x + 6, y + 6, w - 12, h - 12); }
      if (c < 0) { g.fillStyle = '#15171c'; g.fillText(k.id, x + w / 2, y + h / 2); }
    }
  });
  const show = (field, value) => editing === field && draft !== null ? draft + '_' : value;
  pcScreen.set([`NAME: ${show('NAME', myName)}`, `ROOM: ${show('ROOM', room)}`, ...(editing === 'CODE' ? [`CODE: ${'*'.repeat((draft || '').length)}_`] : []), `${others.size + 1} in this room`, note]);
}

// ---------- networking ----------
function onMsg(m) {
  if (m.t === 'welcome') { clearInterval(soloTimer); world = null; room = m.room || room; note = `Connected to room ${room}`; myId = m.id;
    isDev = false; if (devCode) send({ t: 'dev', code: devCode });
    if (inMode()) leaveMode(); trees = m.trees; logs = new Map(m.logs.map(l => [l.id, l])); statusEl.textContent = 'Online. Friends who open this same link join your forest.'; announce(); }
  else if (m.t === 'tree') { const t = trees[m.id]; if (m.hp <= 0 && t.hp > 0) { t.fall = performance.now(); if (performance.now() - t.mine < 3000) countTree(); sfx('treeFall', { at: [t.x, 1, t.z], vol: 1.4 }); } t.hp = m.hp; if ('gold' in m) t.gold = m.gold; }
  else if (m.t === 'log') logs.set(m.log.id, m.log);
  else if (m.t === 'logGone') logs.delete(m.id);
  else if (m.t === 'got') { const h = hands.find(h => h.waiting === m.id); if (h) { h.waiting = null; h.held = true; if (!h.grip) release(h); } }
  else if (m.t === 'pose') { const o = others.get(m.id); others.set(m.id, { p: m.p, show: o ? o.show : m.p.slice() }); }
  else if (m.t === 'dev') { isDev = m.ok; note = m.ok ? 'Developer ON! See your hat in the mirror' : m.set ? 'Wrong code' : 'DEV_CODE is not set on Render'; }
  else if (m.t === 'game') onGame(m);
  else if (m.t === 'pop') onPop(m);
  else if (m.t === 'board') board = m.rows;
  else if (m.t === 'names') names = new Map(m.list.map(([id, name, mod]) => [id, { name, mod }]));
  else if (m.t === 'staff') { if (m.mod !== isMod) note = m.mod ? 'You are now a moderator!' : 'Moderator removed'; isMod = m.mod; }
  else if (m.t === 'held') heldBy = m.by ? { by: m.by, hand: m.hand } : null;
  else if (m.t === 'beast') beast = m;
  else if (m.t === 'gift') { coins += m.coins || 0; apples += m.apples || 0; save(); note = `The developer gave you ${m.apples ? m.apples + ' apples' : m.coins + ' coins'}!`; sfx('coins'); }
  else if (m.t === 'crawler') crawler = m;
  else if (['war', 'veh', 'shot', 'splat', 'warwin'].includes(m.t)) onWar(m);
  else if (m.t === 'dragged') onDragged(m);
  else if (m.t === 'goto') { if (m.p[0] < 150 && inMode()) leaveMode(); if (m.p[0] > 150 && !inMode()) joinMode(); teleport(m.p[0], m.p[1]); }
  else if (m.t === 'stretch') { if (m.neck >= 0) stretches.set(m.id, { by: m.by, neck: m.neck }); else stretches.delete(m.id); }
  else if (m.t === 'caught') onCaught(m.id);
  else if (m.t === 'left') others.delete(m.id);
}
function send(m) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(m));
  else if (world) {
    if (m.t === 'hit') world.hit(m.id, m.d);
    if (m.t === 'take' && world.take(m.id)) onMsg({ t: 'got', id: m.id });
    if (m.t === 'drop') world.addLog(m.x, m.z, 0, m.v);
  }
}
let soloTimer = null;
function goSolo() {
  if (world) return;
  others.clear(); world = new World(onMsg); trees = world.snapshot().trees; logs = new Map();
  soloTimer = setInterval(() => world.tick(), 1000);
  clearInterval(beastTimer);
  beastTimer = setInterval(() => { if (!world) return; const all = [{ id: 0, x: head.p[0], y: head.p[1], z: head.p[2] }]; world.stepBeast(.1, all); world.stepCrawler(.1, all); }, 100);
  myId = 0;
  announce();
  note = 'Not connected, playing solo';
  statusEl.textContent = 'Solo mode (no server). Run server.js to play with friends.';
}
function connect() {
  if (ws) { ws.onclose = ws.onmessage = null; ws.close(); }
  clearInterval(beastTimer); drag = null; if (team) { team = 0; teleport(0, 2); } isMod = false; names = new Map(); heldBy = null; stretches.clear(); holdSent = '';
  others.clear(); board = [];
  hands.forEach(h => { h.held = h.waiting = null; });
  if (!location.protocol.startsWith('http')) return goSolo();
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/?room=${encodeURIComponent(room)}`);
  ws.onmessage = e => { // anything that arrives while the game is still loading waits for it
    const m = JSON.parse(e.data);
    if (document.readyState === 'complete') onMsg(m); else addEventListener('load', () => onMsg(m));
  };
  ws.onclose = goSolo;
}
function joinRoom(code) {
  room = code.toLowerCase().slice(0, 16) || 'public';
  try { history.replaceState(null, '', room === 'public' ? location.pathname : '?room=' + encodeURIComponent(room)); } catch {}
  connect();
}
connect();

// ---------- sound ----------
let audio = null; // the sounds themselves are in sound.js
// ---------- microphone: only used to move your mouth, the sound is never sent ----------
const micBtn = document.getElementById('mic');
let analyser = null, mouth = 0;
const samples = new Uint8Array(512);
async function startMic() {
  try {
    audio = audio || new AudioContext();
    await audio.resume();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    analyser = audio.createAnalyser(); analyser.fftSize = samples.length;
    audio.createMediaStreamSource(stream).connect(analyser); // not connected to the speakers
    micBtn.textContent = 'Mic is on'; micBtn.disabled = true;
  } catch { micBtn.textContent = 'Mic blocked, tap to retry'; }
}
micBtn.onclick = startMic;
function listen() {
  if (!analyser) return;
  analyser.getByteTimeDomainData(samples);
  const loud = Math.sqrt(samples.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / samples.length);
  const target = Math.max(0, Math.min(1, (loud - .02) * 10));
  mouth += (target - mouth) * (target > mouth ? .6 : .25);
}

// ---------- collision ----------
// Pushes a sphere out of the ground, trunks and solid blocks. Returns {p, n} or null.
function collide(p, rad) {
  let q = p.slice(), n = null;
  const solids = trees.map(t => ({ x: t.x, z: t.z, r: t.hp > 0 ? .31 : .35, h: t.hp > 0 ? 4 : .36 }));
  solids.push({ x: BAG_SPOT[0], z: BAG_SPOT[2], r: .3, h: .8 }, { x: 3, z: -4.5, r: .12, h: 1.4 }, { x: JOIN[0], z: JOIN[2], r: .3, h: .8 });
  for (const c of solids) {
    const dx = q[0] - c.x, dz = q[2] - c.z, d = Math.hypot(dx, dz), side = c.r + rad - d, top = c.h + rad - q[1];
    if (side <= 0 || top <= 0) continue;
    if (top < side) { q[1] += top; n = [0, 1, 0]; }
    else { n = [dx / (d || 1), 0, dz / (d || 1)]; q[0] += n[0] * side; q[2] += n[2] * side; }
  }
  for (const [x0, x1, y0, y1, z0, z1] of [
    ...modeSolids(q),
    ...(inVent(q[0]) ? ventBoxes : []),
    [-.76, .76, 0, 1.54, -5.56, -4.44],                                   // shredder
    [-13.4, -13, 0, 3, -.35, 7.35],                                       // shop back wall
    [-13.4, -9.9, 0, 3, -.35, 0], [-13.4, -9.9, 0, 3, 7, 7.35],           // shop side walls
    [-9.1, -8.4, 0, .73, .15, 6.85],                                      // counter
    [-13.6, -8.4, 3, 3.6, -.6, 7.6],                                      // roof
    [11.65, 11.95, 0, 3, -.3, 7.3], [10, 11.8, 0, 3, -.4, -.2], [10, 11.8, 0, 3, 7.2, 7.4], // hat shop walls
    [8.85, 9.55, 0, .73, -.15, 7.15], [8.45, 12.2, 3, 3.3, -.6, 7.6],     // hat counter and roof
  ]) {
    const pen = [q[0] - (x0 - rad), x1 + rad - q[0], y1 + rad - q[1], q[2] - (z0 - rad), z1 + rad - q[2], q[1] - (y0 - rad)];
    if (pen.some(v => v <= 0)) continue;
    const i = pen.indexOf(Math.min(...pen));
    n = [[-1, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [0, -1, 0]][i];
    q = V.add(q, V.mul(n, pen[i]));
  }
  const pd = Math.hypot(q[0] - POND[0], q[2] - POND[1]), floor = pd < POND_R - rad * .5 ? -POND_DEPTH : 0;
  if (floor === 0 && pd < POND_R + .35 && q[1] < -.15) { // the side of the pool
    const k = (POND_R - rad) / pd;
    n = [(POND[0] - q[0]) / pd, 0, (POND[1] - q[2]) / pd];
    q = [POND[0] + (q[0] - POND[0]) * k, q[1], POND[1] + (q[2] - POND[1]) * k];
  } else if (q[1] < floor + rad) { q[1] = floor + rad; n = [0, 1, 0]; }
  return n ? { p: q, n } : null;
}

// ---------- gorilla tag movement ----------
// A hand that touches something sticks there, so moving your arm moves your body.
function locomote(dt, local) {
  if (frozen()) { me.vel = [0, 0, 0]; me.history = []; return; } // monster's countdown
  if (scareMove() || dragMove() || carried() || driveMove(dt)) return;
  if (cheat('fly')) return fly(dt);
  if (swim(dt, local)) return;
  const boost = cheat('speed') ? 1.7 : 1, spring = cheat('jump') ? 1.7 : 1;
  const start = me.pos.slice();
  me.vel[1] -= 9.8 * dt;
  if (!hands.some(h => h.anchor)) me.pos = V.add(me.pos, V.mul(me.vel, dt));
  const moves = [];
  let bounced = false;
  hands.forEach((h, i) => {
    if (!local[i]) { h.anchor = null; return; }
    const want = V.add(me.pos, Q.rot(yawQ(me.yaw), local[i].p));
    if (h.anchor) {
      const off = V.sub(want, h.anchor);
      if (V.dot(off, h.normal) > .012 || V.len(off) > .65) h.anchor = null; // pulled away
    }
    // how fast this hand is swinging, compared with your head
    const rel = Q.rot(yawQ(me.yaw), V.sub(local[i].p, head.local));
    const swingV = h.prevRel ? V.mul(V.sub(rel, h.prevRel), 1 / dt) : [0, 0, 0];
    h.prevRel = rel; h.cool -= dt;
    if (h.anchor && V.dot(swingV, h.normal) > .6) h.anchor = null; // lift off the moment you start to pull up
    if (h.cool > 0) return;
    if (!h.anchor) {
      const hit = collide(want, .06), into = hit ? -V.dot(swingV, hit.n) : 0;
      if (into > SLAP * (bigMe() ? 1.6 : 1) && me.vel[1] > -1.5) { // never while you're landing // spring away, keeping the direction you were pushing
        const slide = V.add(swingV, V.mul(hit.n, into));
        let v = V.add(V.mul(hit.n, Math.min(6, into * BOUNCE)), V.mul(slide, -1));
        if (V.len(v) > TOP_SPEED) v = V.mul(V.norm(v), TOP_SPEED);
        v = [v[0] * boost, v[1] * spring, v[2] * boost];
        me.vel = v; me.history = []; h.cool = .25; bounced = true; sfx('jump'); sfx(surfaceAt(hit.p), { at: hit.p });
        return;
      }
    }
    if (!h.anchor) { const c = collide(want, .06); if (c) { me.history = []; h.anchor = c.p; h.normal = c.n; if (V.len(me.vel) > .6) sfx(surfaceAt(c.p), { at: c.p, vol: Math.min(1.2, .3 + V.len(me.vel) / 4) }); } }
    if (h.anchor) moves.push(V.sub(h.anchor, want));
  });
  if (bounced) { hands.forEach(h => h.anchor = null); me.pos = V.add(me.pos, V.mul(me.vel, dt)); }
  else if (moves.length) {
    me.pos = V.add(me.pos, V.mul(moves.reduce(V.add), 1 / moves.length));
    me.history.push(V.mul(V.sub(me.pos, start), 1 / dt)); if (me.history.length > 8) me.history.shift();
    let v = V.mul(me.history.reduce(V.add), 1 / me.history.length);
    const raw = V.len(v); // only real pushes get the jump boost; small moves don't make you glide
    v = V.mul(v, raw > 2 ? JUMP : raw < .7 ? 0 : 1);
    const speed = V.len(v); if (speed > TOP_SPEED) v = V.mul(v, TOP_SPEED / speed);
    me.vel = [v[0] * boost, v[1] > 0 ? v[1] * spring : v[1], v[2] * boost];
  } else me.history = [];
  // body
  const h = V.add(me.pos, Q.rot(yawQ(me.yaw), head.local));
  const c = collide(h, .17);
  if (c) {
    me.pos = V.add(me.pos, V.sub(c.p, h));
    const into = V.dot(me.vel, c.n); if (into < 0) me.vel = V.sub(me.vel, V.mul(c.n, into));
  }
  const under = inPool(V.add(me.pos, Q.rot(yawQ(me.yaw), head.local))) ? -POND_DEPTH : 0;
  if (me.pos[1] <= under) { me.pos[1] = under; if (me.vel[1] < 0) me.vel = [me.vel[0] * .6, 0, me.vel[2] * .6]; }
  keepInMap(me.pos);
}

function keepInMap(p) {
  if (zoneAt(p[0])) {
    const z = ZONES[zoneIndex(p)], edge = z.half - .2;
    p[0] = Math.max(z.x - edge, Math.min(z.x + edge, p[0])); p[2] = Math.max(z.z - edge, Math.min(z.z + edge, p[2]));
    return;
  }
  if (inVent(p[0])) {
    const wide = VENT.half - .15, long = VENT.len - .15;
    p[0] = Math.max(VENT.x - wide, Math.min(VENT.x + wide, p[0])); p[2] = Math.max(-long, Math.min(long, p[2])); p[1] = Math.min(p[1], 2);
    return;
  }
  if (inWar(p)) return warClamp(p);
  const level = isStaff() ? 99 : levelOf(xp);
  const areas = [[0, MAP.camp, 0], [MAP.frostZ, MAP.frost, MAP.level], [MAP.darkZ, MAP.dark, MAP.darkLevel], [0, MAP.volc, 0, MAP.volcX]]
    .filter(a => level >= a[2]).map(([cz, r, , cx = 0]) => ({ cx, cz, r, over: Math.hypot(p[0] - cx, p[2] - cz) - r }));
  if (areas.some(a => a.over <= 0)) return;
  const a = areas.sort((a, b) => a.over - b.over)[0], k = a.r / (a.r + a.over);
  p[0] = a.cx + (p[0] - a.cx) * k; p[2] = a.cz + (p[2] - a.cz) * k;
}

// ---------- chopping, logs, bag, shredder ----------
function facing(q) {
  const f = Q.rot(q, [0, 0, -1]), d = V.sub(f, V.mul(Q.rot(q, [0, 1, 0]), f[1]));
  return Math.atan2(-d[0], -d[2]);
}
const bagPos = () => V.add([head.p[0], head.p[1] - .55, head.p[2]], Q.rot(yawQ(head.yaw), [-.28, 0, -.08]));
function chop(tip) {
  if (performance.now() - lastHit < 350) return false;
  const t = trees.find(t => t.hp > 0 && tip[1] > .1 && tip[1] < 2.6 && Math.hypot(tip[0] - t.x, tip[2] - t.z) < .42);
  if (!t) return false;
  lastHit = performance.now(); sfx(TOOLS[tool].saw ? 'saw' : 'chop', { at: tip.slice() });
  t.shake = performance.now(); t.notch = tip.slice();
  for (let i = 0; i < 10; i++) effects.push({ mesh: chipMesh, p: tip.slice(), v: [Math.random() * 3 - 1.5, Math.random() * 3, Math.random() * 3 - 1.5], life: .8 });
  addXp(Math.min(TOOLS[tool].dmg, t.hp)); t.mine = performance.now();
  send({ t: 'hit', id: t.id, d: TOOLS[tool].dmg });
  return true;
}
function shopHats(point, reach) {
  let i = -1, best = reach;
  HATS.forEach((_, k) => { const d = V.len(V.sub(point, hatPos(k))); if (d < best) { best = d; i = k; } });
  if (i < 0) return false;
  if (!ownedHats.includes(i)) {
    if (apples < HATS[i].price) { sfx('deny'); note = 'Hats cost 25 apples'; return true; }
    apples -= HATS[i].price; ownedHats.push(i); sfx('buy');
  } else sfx('button');
  hat = i; save(); return true;
}
function shop(point, reach) {
  if (V.len(V.sub(point, BAG_SPOT)) < reach) {
    const next = BAGS[bagLevel + 1];
    if (!next || coins < next.price) sfx('deny');
    else { coins -= next.price; bagLevel++; save(); sfx('buy'); }
    return true;
  }
  if (shopHats(point, Math.min(reach, point[0] > 0 ? 1.6 : 0))) return true;
  const i = TOOLS.findIndex((_, i) => V.len(V.sub(point, itemPos(i))) < reach);
  if (i < 0) return false;
  if (!owned.includes(i)) {
    if (coins < TOOLS[i].price) { sfx('deny'); return true; }
    coins -= TOOLS[i].price; owned.push(i); sfx('buy');
  } else sfx('button');
  tool = i; save(); return true;
}
function grab(h) {
  if (team) return warGrab(h);
  let best = null, bd = .55;
  for (const l of logs.values()) { const d = V.len(V.sub(h.p, [l.x, .11, l.z])); if (d < bd) { bd = d; best = l; } }
  if (best && !h.held && !h.waiting) { h.waiting = best.id; h.value = best.v; send({ t: 'take', id: best.id }); }
}
function release(h) {
  if (!h.held) return;
  h.held = null;
  if (V.len(V.sub(h.p, bagPos())) < .35 && bag.length < bagMax()) { bag.push(h.value); save(); sfx('bag', { at: h.p }); }
  else if (Math.hypot(h.p[0] - SHREDDER.x, h.p[2] - SHREDDER.z) < 1.1) pay(h.value);
  else send({ t: 'drop', x: h.p[0], z: h.p[2], v: h.value });
}
function pay(value = 5) {
  coins += Math.abs(value); addXp(Math.abs(value)); sfx('shred');
  for (let i = 0; i < 5; i++) effects.push({ mesh: coinMesh, p: [0, 1.4, -4.7], v: [Math.random() * 2 - 1, 2.5 + Math.random(), 1 + Math.random()], life: 1.2 });
}
function gameplay(dt) {
  listen();
  modeUpdate(dt);
  extrasUpdate(dt);
  warUpdate(dt);
  menuUpdate(dt);
  footsteps();
  ambience();
  shredTimer -= dt;
  if (bag.length > 0 && shredTimer <= 0 && Math.hypot(head.p[0] - SHREDDER.x, head.p[2] - SHREDDER.z) < 1.9) {
    const value = bag.pop(); shredTimer = .45; pay(value);
    effects.push({ mesh: logFor(value), p: bagPos(), to: [0, 1.3, -5], from: bagPos(), life: .4, max: .4 });
  }
  TOOLS.forEach((t, i) => itemSigns[i].set([t.name, tool === i ? 'EQUIPPED' : owned.includes(i) ? 'OWNED' : `${t.price} coins`, `Power ${t.dmg}`]));
  HATS.forEach((h, i) => hatSigns[i].set([h.name, hat === i ? 'WEARING' : ownedHats.includes(i) ? 'OWNED' : `${h.price} apples`]));
  appleSign.set(['APPLES', `You have ${apples}`, 'Hats cost 25 apples', `Trees: ${chopped % TREES_PER_APPLE}/${TREES_PER_APPLE} to next apple`, 'Buying apples: not open yet']);
  const next = BAGS[bagLevel + 1];
  bagSign.set(['BAG UPGRADE', next ? `Holds ${next.size}: ${next.price} coins` : 'Biggest bag owned!', `Now: ${bagMax()} logs`]);
  drawComputer();
  wrist.set(modeWrist() || [`${isDev ? 'DEV  ' : ''}Lv ${levelOf(xp)}  ${coins} coins`, `${apples} apples`, `Bag ${bag.length}/${bagMax()}`, `Camp ${Math.round(Math.hypot(head.p[0], head.p[2]))} m`]);
  boardSign.set(['LEADERBOARD', ...board.map((r, i) => `${i + 1}. ${r.name}  -  Lv ${levelOf(r.xp)}${r.mod ? '  MOD' : ''}`)]);
  for (const e of effects) {
    e.life -= dt;
    if (e.to) { const k = 1 - Math.max(0, e.life) / e.max; e.p = V.add(V.add(e.from, V.mul(V.sub(e.to, e.from), k)), [0, Math.sin(k * Math.PI) * .8, 0]); }
    else { e.v[1] -= 9.8 * dt; e.p = V.add(e.p, V.mul(e.v, dt)); }
  }
  effects = effects.filter(e => e.life > 0);
  if (performance.now() - lastSend > 66) {
    lastSend = performance.now();
    send({ t: 'pose', p: [...head.p, ...head.q, ...hands[0].p, ...hands[0].q, ...hands[1].p, ...hands[1].q, hands[0].held || hands[1].held ? -1 : team ? 10 + gun : tool, color, cheat('invisible') ? -1 : hat, mouth, wantStaff ? 1 : 0, hands[0].curl, hands[1].curl].map(v => +v.toFixed(3)) });
  }
}

// ---------- drawing ----------
function limb(items, mesh, a, b, r) {
  const d = V.sub(b, a), l = V.len(d), n = V.norm(d), axis = V.cross([0, 1, 0], n), s = V.len(axis);
  const q = s < 1e-4 ? (n[1] > 0 ? I : Q.axis(1, 0, 0, Math.PI)) : Q.axis(...V.norm(axis), Math.atan2(s, n[1]));
  items.push([mesh, M.trs(a, q, [r, l, r])]);
}
// tail below the shirt
function lowerBody(items, hp, yq, look) {
  const at = v => V.add(hp, Q.rot(yq, v));
  const joint = (p, r) => items.push([look.joint, M.trs(p, I, [r, r, r])]);
  const tail = [[0, -.33, .16], [0, -.54, .3], [0, -.5, .46], [0, -.34, .52], [0, -.24, .44]].map(v => { const p = at(v); p[1] = Math.max(.04, p[1]); return p; });
  for (let i = 0; i < 4; i++) { limb(items, look.limb, tail[i], tail[i + 1], .034 - i * .004); joint(tail[i + 1], .031 - i * .004); }
}
function monkey(items, p, held, isMe, phase = 0) {
  if (!isMe && p[23] === -1) return; // invisible developer
  if (!isMe && inCave(p)) return;
  if (!isMe && !(p = mealPose(p))) return; // being eaten
  const hp = p.slice(0, 3), hq = p.slice(3, 7), yq = yawQ(facing(hq));
  const holding = held === true || held === -1, kind = isMe ? tool : held;
  const monster = monsterFor(isMe ? myKey() : p.id), staff = isMe ? myStaff() : p[25], big = monster >= 0 ? 1.45 : 1;
  const look = monster >= 0 ? monsterLooks[monster] : looks[isMe ? color : p[22]] || looks[0];
  // your own body sits a little back and down so it doesn't block your view
  const body = isMe ? V.add(hp, Q.rot(yq, [0, -.24 * big, .1 * big])) : hp;
  if (!isMe) {
    const top = monster < 0 ? stretchedHead(p.id, hp) : hp; // a pulled head stretches the neck
    const headM = M.trs(top, hq, [big, big, big]);
    const open = Math.max(0, Math.min(1, top === hp ? p[24] || 0 : 1));
    items.push([look.head, headM]);
    if (monster < 0) {
      face(items, headM, look, open, phase);
      if (staff) drawStaffHat(items, staff, headM, top, p.mirror);
      else items.push([hatMeshes[p[23]] || hatMeshes[0], headM]);
    }
    // the neck runs from the chest to the middle of the head, getting thinner as it stretches
    const thin = Math.max(.45, 1 - V.len(V.sub(top, hp)) * .8);
    limb(items, look.limb, V.add(body, Q.rot(yq, [0, -.2 * big, 0])), top, .075 * big * thin);
  }
  items.push([look.torso, M.trs(body, yq, [big, big, big])]);
  if (monster < 0) lowerBody(items, body, yq, look);
  else items.push([look.spikes, M.trs(body, yq, [big, big, big])]);
  [[7, -1], [14, 1]].forEach(([i, side]) => {
    const h = p.slice(i, i + 3), q = p.slice(i + 3, i + 7);
    const shoulder = V.add(body, Q.rot(yq, [side * .2 * big, -.12 * big, .02 * big]));
    const elbow = V.add(V.mul(V.add(shoulder, h), .5), Q.rot(yq, [side * .12, -.08, .06]));
    limb(items, look.limb, shoulder, elbow, .058 * big); limb(items, look.limb, elbow, h, .046 * big);
    items.push([look.joint, M.trs(shoulder, I, [.065 * big, .065 * big, .065 * big])], [look.joint, M.trs(elbow, I, [.052 * big, .052 * big, .052 * big])]);
    items.push([look.hand, M.trs(h, q, [big, big, big])]);
    fingers(items, look, h, q, isMe ? hands[side < 0 ? 0 : 1].curl : Math.max(0, Math.min(1, p[side < 0 ? 26 : 27] || 0)), big, monster >= 0);
    if (side === 1 && !holding) {
      const fighter = warSide(isMe ? myKey() : p.id);
      if (fighter) { if (!isMe) items.push([gunMeshes[kind - 10] || gunMeshes[0], M.trs(h, Q.mul(q, GRIP_TILT))]); }
      else if (monster >= 0) { if (!(isMe && (hands[1].victim || hands[1].piece))) items.push([weaponMeshes[monster], M.trs(h, q)]); }
      else if (!(isMe ? inMode() : zoneAt(hp[0]))) items.push([toolMeshes[kind] || toolMeshes[0], M.trs(h, q)]);
    }
  });
  if (holding) items.push([isMe ? logFor(hands[1].value) : logMesh, M.trs(p.slice(14, 17))]);
}
function scene() {
  const now = performance.now(), away = inMode() || inVent(me.pos[0]) || inWar(me.pos), items = away ? [] : [[forest, M.trs([0, 0, 0])]];
  for (const t of away ? [] : trees) {
    const far = Math.hypot(t.x - head.p[0], t.z - head.p[2]) > 30;
    const falling = t.hp <= 0 && now - t.fall < 1400;
    if (t.hp <= 0) items.push([stumpMesh, M.trs([t.x, 0, t.z])]);
    if (t.hp > 0 || falling) {
      const k = falling ? ((now - t.fall) / 1400) ** 2 * 1.55 : now - t.shake < 250 ? Math.sin(now / 25) * .025 : 0;
      if (t.gold && t.hp > 0) sparkle(items, [t.x, .3, t.z], 1.1, 5, 22, 2.2);
      items.push([t.gold ? goldTreeMesh : (far ? farTrees : trees3)[t.kind], M.trs([t.x, falling ? .3 : 0, t.z], Q.axis(1, 0, 0, k))]);
    }
    if (t.hp > 0 && t.hp < t.max && t.notch) {
      const n = V.norm([t.notch[0] - t.x, 0, t.notch[2] - t.z]), s = .5 + 2 * (t.max - t.hp) / t.max;
      items.push([notchMesh, M.trs([t.x + n[0] * .22, t.notch[1], t.z + n[2] * .22], yawQ(Math.atan2(n[0], n[2])), [s, s, 1])]);
    }
  }
  for (const l of logs.values()) {
    items.push([logFor(l.v), M.trs([l.x, .11, l.z], yawQ(l.yaw))]);
    if (l.v < 0) sparkle(items, [l.x, .1, l.z], .35, .5, 6, 1);
  }
  for (const e of effects) items.push([e.mesh, M.trs(e.p, Q.axis(0, 1, 0, e.life * 9))]);
  for (const [id, o] of others) {
    o.show = o.show.map((v, i) => i > 20 ? o.p[i] : v + (o.p[i] - v) * .35); // smooth movement
    o.show.id = id;
    monkey(items, o.show, o.p[21], false, id * 977);
  }
  const myPose = [...head.p, ...head.q, ...hands[0].p, ...hands[0].q, ...hands[1].p, ...hands[1].q];
  const shared = items.slice(); // everything except your own first-person body
  monkey(items, myPose, !!hands[1].held, true);
  if (hands[0].held) items.push([logFor(hands[0].value), M.trs(hands[0].p)]);
  items.push([bagMesh, M.trs(bagPos(), I, [1 + bag.length * .04, 1 + bag.length * .03, 1 + bag.length * .04])]);
  TOOLS.forEach((_, i) => items.push([toolMeshes[i], M.trs(V.add(itemPos(i), [0, -.15, 0]), Q.axis(1, 0, 0, Math.PI / 2), [1.3, 1.3, 1.3])]));
  if (!inMode() && !inVent(me.pos[0]) && !inWar(me.pos)) items.push([arrowMesh, M.trs(V.add(hands[0].p, [0, .22, 0]), yawQ(Math.atan2(head.p[0], head.p[2])))]); // points to camp
  const east = yawQ(Math.PI / 2);
  HATS.forEach((_, i) => {
    const [x, , z] = hatPos(i), at = [x, .9, z], turn = yawQ(Math.PI / 2);
    items.push([looks[0].joint, M.trs([x, .84, z], I, [.11, .11, .11])], [hatMeshes[i], M.trs([x, .8, z], turn)]);
  });
  items.push([bagMesh, M.trs([BAG_SPOT[0], 1.04, BAG_SPOT[2]], I, [1.4, 1.4, 1.4])]);
  const west = yawQ(-Math.PI / 2);
  const labels = [
    [bagSign, M.trs([BAG_SPOT[0], 1.7, BAG_SPOT[2]], yawQ(facing(head.q)))],
    [hatShopSign, M.trs([8.4, 3.65, 3.5], west)],
    [appleSign, M.trs([APPLE_STAND[0], 1.55, APPLE_STAND[2]], west)],
    ...hatSigns.map((s, i) => [s, M.trs([8.86, .42, hatPos(i)[2]], west)]),
    [pcKeys, M.trs([4.02, PC.p[1], PC.p[2]], yawQ(PC.yaw))],
    [pcScreen, M.trs([4.02, 1.55, PC.p[2]], yawQ(PC.yaw))],
    [boardSign, M.trs([-3.5, 1.7, -4.6])],
    [gateSign, M.trs([0, 3.5, -48.5])],
    [darkSign, M.trs([0, 3.2, -96])],
    [shopSign, M.trs([-8.3, 3.35, 3.5], east)],
    ...itemSigns.map((s, i) => [s, M.trs([-8.36, .42, itemPos(i)[2]], east)]),
    [helpSign, M.trs([3, 1.8, -4.5])],
    [shredSign, M.trs([0, 2.1, -5.3])],
    [wrist, M.trs(V.add(hands[0].p, [0, .11, 0]), head.q)],
  ];
  let mirror = null;
  if (head.p[2] < MIRROR_Z && Math.hypot(head.p[0] + 11.6, head.p[2]) < 16) { // in the mirror you see your own head too
    const reflected = shared.slice();
    const self = [...myPose, hands[1].held ? -1 : tool, color, cheat('invisible') ? -1 : hat, mouth, myStaff(), hands[0].curl, hands[1].curl];
    self.id = myKey();
    self.mirror = true;
    monkey(reflected, self, hands[1].held ? -1 : tool, false);
    if (hands[0].held) reflected.push([logFor(hands[0].value), M.trs(hands[0].p)]);
    reflected.push([bagMesh, M.trs(bagPos())]);
    mirror = { pane, z: MIRROR_Z, items: reflected };
  }
  modeScene(items, labels);
  extrasScene(items, labels);
  sceneryScene(items);
  volcanoScene(items, labels);
  warScene(items, labels);
  menuScene(labels);
  const dusk = Math.abs(head.p[0]) < 70 ? Math.max(0, Math.min(1, (-head.p[2] - 88) / 14)) : 0;
  setEnvironment(dusk);
  return [items, labels, mirror];
}

function step(dt, local) {
  head.p = V.add(me.pos, Q.rot(yawQ(me.yaw), head.local));
  head.q = Q.mul(yawQ(me.yaw), head.localQ);
  head.yaw = facing(head.q);
  gameplay(dt);
}

// ---------- VR ----------
let session = null, refSpace = null, lastT = 0, turned = false, lift = null;
function xrFrame(t, frame) {
  session.requestAnimationFrame(xrFrame);
  const dt = Math.min(.05, Math.max(.001, (t - lastT) / 1000)); lastT = t;
  const viewer = frame.getViewerPose(refSpace);
  if (!viewer) return;
  const vp = viewer.transform.position, vo = viewer.transform.orientation;
  if (lift === null && vp.y > .3) lift = EYE - vp.y; // shrink you to monkey height
  const rise = (lift || 0) + (bigMe() ? .35 : 0);
  head.local = [vp.x, vp.y + rise, vp.z]; head.localQ = [vo.x, vo.y, vo.z, vo.w];
  const local = [null, null], pads = [null, null];
  for (const src of session.inputSources) {
    const i = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : -1;
    const pose = i >= 0 && src.gripSpace && frame.getPose(src.gripSpace, refSpace);
    if (!pose) continue;
    const p = pose.transform.position, o = pose.transform.orientation;
    local[i] = { p: V.add(head.local, V.mul([p.x - vp.x, p.y - vp.y, p.z - vp.z], bigMe() ? MONSTER_ARMS : ARMS)), q: [o.x, o.y, o.z, o.w] }; pads[i] = src.gamepad;
  }
  // B or Y opens the developer menu; the left stick flies
  [0, 1].forEach(i => { const b = !!pads[i]?.buttons[5]?.pressed; if (b && !hands[i].menuKey) toggleMenu(); hands[i].menuKey = b; });
  flyStick.x = pads[0]?.axes[2] || 0; flyStick.y = pads[0]?.axes[3] || 0; flyStick.up = 0;
  // right stick: snap turn around your head
  const x = pads[1]?.axes[2] || 0;
  if (Math.abs(x) > .7 && !turned) {
    const before = Q.rot(yawQ(me.yaw), head.local);
    me.yaw -= Math.sign(x) * Math.PI / 4;
    const shift = V.sub(before, Q.rot(yawQ(me.yaw), head.local));
    me.pos = V.add(me.pos, [shift[0], 0, shift[2]]); hands.forEach(h => h.anchor = null);
  }
  turned = Math.abs(x) > .7;
  warInput(frame, pads);
  locomote(dt, local);
  hands.forEach((h, i) => {
    if (!local[i]) return;
    h.p = h.anchor || V.add(me.pos, Q.rot(yawQ(me.yaw), local[i].p));
    h.q = Q.mul(yawQ(me.yaw), local[i].q);
    const grip = !!pads[i]?.buttons[1]?.pressed;
    const press = grip || !!pads[i]?.buttons[0]?.pressed;
    h.curl = Math.max(pads[i]?.buttons[0]?.value || 0, grip ? .6 : 0);
    if (press && !h.press && !h.held && shop(h.p, h.p[0] > 0 ? .42 : .5)) pads[i]?.hapticActuators?.[0]?.pulse(.5, 60);
    else if (grip && !h.grip) grab(h);
    h.press = press;
    typeWith(h);
    if (h.tapped) { pads[i]?.hapticActuators?.[0]?.pulse(.4, 30); h.tapped = false; }
    if (!grip && h.grip) release(h);
    h.grip = grip;
    if (i === 1 && !h.held && !team && !hunting()) {
      // swing speed is measured relative to your body, so jumping past a tree doesn't chop it
      const rel = V.add(local[i].p, Q.rot(local[i].q, [0, -.1, -.45]));
      const tip = V.add(h.p, Q.rot(h.q, [0, -.1, -.45]));
      if (h.prevTip && (TOOLS[tool].saw || V.len(V.sub(rel, h.prevTip)) / dt > 1.6) && chop(tip))
        pads[i].hapticActuators?.[0]?.pulse(.8, 80);
      h.prevTip = rel;
    }
  });
  step(dt, local);
  const layer = session.renderState.baseLayer;
  gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
  gl.clearColor(...R.sky, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  const [items, labels, mirror] = scene();
  const rigInv = M.mul(M.trs([0, 0, 0], yawQ(-me.yaw)), M.trs(V.mul(V.add(me.pos, [0, rise, 0]), -1)));
  for (const view of viewer.views) {
    const r = layer.getViewport(view); gl.viewport(r.x, r.y, r.width, r.height);
    R.draw(M.mul(view.projectionMatrix, M.mul(view.transform.inverse.matrix, rigInv)), items, labels, mirror);
  }
}
navigator.xr?.isSessionSupported('immersive-vr').then(ok => { if (ok) { vrBtn.disabled = false; vrBtn.textContent = 'Enter VR'; } });
vrBtn.onclick = async () => {
  audio = audio || new AudioContext();
  session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
  await gl.makeXRCompatible();
  const layer = new XRWebGLLayer(session, gl, { stencil: true });
    if ('fixedFoveation' in layer) layer.fixedFoveation = .7; // a little less detail at the very edges, for a smoother frame rate
    session.updateRenderState({ baseLayer: layer });
  refSpace = await session.requestReferenceSpace('local-floor');
  session.onend = () => { session = null; gl.bindFramebuffer(gl.FRAMEBUFFER, null); requestAnimationFrame(flatFrame); };
  lift = null; lastT = performance.now(); session.requestAnimationFrame(xrFrame);
};

// ---------- keyboard and mouse preview ----------
const keys = {}; let pitch = -.1, swing = 0, dragged = 0;
addEventListener('keydown', e => {
  if (e.target === nameEl) return;
  if (e.code === 'KeyM' && !e.repeat) toggleMenu();
  if (e.code === 'KeyX' && team) getOut();
  keys[e.code] = true;
  if (e.code === 'KeyE' && !e.repeat) { const h = hands[0]; if (press([head.p[0], 1, head.p[2]], 1.7)) return; if (h.held) release(h); else if (!shop([head.p[0], .9, head.p[2]], 1.6)) grab(h); }
});
addEventListener('keyup', e => keys[e.code] = false);
canvas.onpointerdown = () => { dragged = 0; audio = audio || new AudioContext(); };
canvas.onpointermove = e => {
  if (!e.buttons) return;
  dragged += Math.abs(e.movementX) + Math.abs(e.movementY);
  me.yaw -= e.movementX * .005; pitch = Math.max(-1.3, Math.min(1.3, pitch - e.movementY * .005));
};
canvas.onpointerup = () => { if (dragged < 6) { swing = .3; if (team) warFire(); } };
function flatFrame(t) {
  if (session) return;
  requestAnimationFrame(flatFrame);
  const dt = Math.min(.05, Math.max(.001, (t - lastT) / 1000)); lastT = t;
  head.local = [0, bigMe() ? 1.65 : 1.3, 0]; head.localQ = Q.axis(1, 0, 0, pitch);
  const move = Q.rot(yawQ(me.yaw), V.mul(V.norm([!!keys.KeyD - !!keys.KeyA, 0, !!keys.KeyS - !!keys.KeyW]), 4));
  me.vel = [move[0], me.vel[1] - (me.pos[1] < -.3 && inPool(head.p) ? 0 : 9.8 * dt), move[2]];
  if (keys.Space && me.pos[1] === 0) me.vel[1] = 4;
  if (keys.Space && me.pos[1] < -.3) me.vel[1] = 4.5;
  flyStick.x = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); flyStick.y = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0); flyStick.up = keys.Space ? 1 : 0;
  locomote(dt, [null, null]);
  step(dt);
  const at = v => V.add(head.p, Q.rot(head.q, v));
  swing = Math.max(0, swing - dt);
  const s = Math.sin((1 - swing / .3) * Math.PI) * (swing > 0);
  const reach = bigMe() ? 1.8 : 1;
  hands[0].p = at(V.mul([-.3, -.3, -.55], reach)); hands[0].q = head.q;
  hands[1].p = at(V.mul([.3 - s * .25, -.3, -.55 - s * .3], reach));
  hands[1].q = Q.mul(head.q, Q.axis(1, 0, 0, .9 - s * 1.2));
  if (team) { swing = 0; hands[1].p = at(V.mul([.25, -.25, -.5], reach)); hands[1].q = head.q; hands[1].aimQ = head.q; if (keys.KeyF) warFire(); }
  if (swing > 0 && swing < .17) chop(at([0, -.15, -1])) || chop(at([0, -.15, -1.4]));
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.viewport(0, 0, w, h); gl.clearColor(...R.sky, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  const inv = M.mul(M.trs([0, 0, 0], Q.axis(1, 0, 0, -pitch)), M.mul(M.trs([0, 0, 0], yawQ(-me.yaw)), M.trs(V.mul(head.p, -1))));
  R.draw(M.mul(M.perspective(1.25, w / h, .05, 200), inv), ...scene());
}
head.local = [0, 1.3, 0]; head.localQ = I;
addEventListener('load', () => requestAnimationFrame(flatFrame)); // after mode.js has loaded
