// Sky, lighting moods, camp decorations, shadows and floating lights.

// ---------- sky ----------
const skyDome = (() => {
  const g = new Geo(); g.mat = 7; g.ball([1, 1, 1], [0, 0, 0], 1, 1, 1, 20);
  return R.mesh(g);
})();
const MOODS = {
  day: { sky: [.68, .86, .98], zenith: [.22, .48, .9], sun: [.55, .46, .3], dir: V.norm([.45, .72, .4]), up: [.66, .72, .86], down: [.52, .47, .4], fog: [28, 75], stars: 0, clouds: 1 },
  dark: { sky: [.07, .06, .15], zenith: [.02, .02, .07], sun: [.3, .34, .55], dir: V.norm([-.3, .6, -.7]), up: [.55, .55, .75], down: [.4, .35, .45], fog: [14, 45], stars: .9, clouds: .25 },
  vent: { sky: [.05, .07, .1], zenith: [.02, .03, .05], sun: [.2, .2, .22], dir: V.norm([.2, 1, .1]), up: [.75, .8, .9], down: [.55, .55, .6], fog: [20, 50], stars: 0, clouds: 0 },
  lobby: { sky: [.34, .24, .52], zenith: [.08, .06, .22], sun: [.3, .26, .34], dir: V.norm([.3, .8, .4]), up: [.72, .68, .88], down: [.52, .46, .56], fog: [30, 60], stars: .8, clouds: .4 },
  sunset: { sky: [.98, .62, .38], zenith: [.3, .34, .68], sun: [.78, .44, .2], dir: V.norm([-.75, .32, -.55]), up: [.6, .56, .74], down: [.52, .4, .34], fog: [30, 80], stars: 0, clouds: .9 },
  moon: { sky: [.13, .24, .38], zenith: [.02, .05, .15], sun: [.3, .42, .62], dir: V.norm([.4, .55, -.73]), up: [.44, .54, .72], down: [.3, .32, .4], fog: [26, 70], stars: 1, clouds: .35 },
  ember: { sky: [.56, .22, .15], zenith: [.15, .06, .11], sun: [.55, .3, .18], dir: V.norm([-.5, .5, .5]), up: [.66, .52, .52], down: [.62, .34, .24], fog: [24, 85], stars: .2, clouds: .8 },
  dusk: { sky: [.6, .38, .55], zenith: [.14, .12, .36], sun: [.6, .34, .3], dir: V.norm([.7, .28, -.65]), up: [.6, .52, .74], down: [.48, .38, .38], fog: [28, 75], stars: .5, clouds: .7 },
};
const CAMPFIRE = [3.4, 5.2], LANTERNS = [[-4.6, -3], [4.6, -3], [4.8, 7.6], [-4.8, 7.6]];
const ARENA_MOODS = ['lobby', 'sunset', 'moon', 'dusk'];
function setEnvironment(dusk) {
  let mood = MOODS.day, lamps = [];
  const flicker = k => .9 + .1 * Math.sin(performance.now() / 90 + k * 2.4);
  if (inVent(me.pos[0])) mood = MOODS.vent;
  else if (inMode()) {
    const i = zoneIndex(me.pos);
    mood = MOODS[ARENA_MOODS[i]];
    mood = { ...mood, up: V.mul(mood.up, 1.08), down: mood.down.map(v => v * .7 + .22) }; // lamps light the ceiling
    lamps = [...TORCHES[i]].sort((a, b) => V.len(V.sub(a, head.p)) - V.len(V.sub(b, head.p))).slice(0, 4)
      .map((p, k) => ({ p, r: 9, c: V.mul([1, .6, .25], flicker(k) * (i === 1 ? .55 : .9)) }));
  } else {
    const a = MOODS.day, b = MOODS.dark, mix = (x, y) => Array.isArray(x) ? x.map((v, i) => v + (y[i] - v) * dusk) : x + (y - x) * dusk;
    mood = Object.fromEntries(Object.keys(a).map(k => [k, mix(a[k], b[k])]));
    lamps = [{ p: [CAMPFIRE[0], .8, CAMPFIRE[1]], r: 6, c: V.mul([.8, .4, .12], flicker(0)) }];
    if (dusk > 0) lamps.push({ p: head.p.slice(), r: 8, c: V.mul([.45, .4, .5], dusk) }, { p: [0, 3, -96], r: 12, c: [.7, .15, .1] }, { p: [beast.x, 3, beast.z], r: 9, c: beast.c ? [.9, .2, .15] : [.3, .45, .65] });
  }
  const heat = heatAt(head.p);
  if (heat > 0 && !inMode() && !inVent(me.pos[0])) {
    const mix = (x, y) => Array.isArray(x) ? x.map((v, i) => v + (y[i] - v) * heat) : x + (y - x) * heat;
    mood = Object.fromEntries(Object.keys(mood).map(k => [k, mix(mood[k], MOODS.ember[k])]));
    lamps = volcanoLamps();
  }
  if (inPool(head.p) && head.p[1] < WATER) mood = { ...MOODS.day, sky: [.06, .3, .44], zenith: [.1, .42, .56], fog: [1, 13], clouds: 0, up: [.45, .75, .85], down: [.3, .5, .6] };
  R.sky = mood.sky; R.eye = head.p.slice();
  R.env = { ...mood, lamps };
}

// ---------- the pond: you can swim in it ----------
let wet = false;
function swim(dt, local) {
  const top = V.add(me.pos, Q.rot(yawQ(me.yaw), head.local));
  const water = me.pos[1] < -.3 && inPool(top);
  if (water && !wet) { sfx('splash'); }
  if (!water && me.pos[1] > -.05) wet = false;
  if (!water) return false;
  wet = true;
  const hand = i => V.add(me.pos, Q.rot(yawQ(me.yaw), local[i].p));
  // a hand on the rim: climb out the gorilla way
  const rim = [0, 1].some(i => local[i] && !inPool(hand(i), -.3) && hand(i)[1] > -.25 && hand(i)[1] < .25);
  if (rim || hands.some(h => h.anchor && h.anchor[1] > -.2)) return false;
  hands.forEach((h, i) => {
    h.anchor = null;
    if (!local[i]) return;
    const rel = Q.rot(yawQ(me.yaw), V.sub(local[i].p, head.local));
    const push = h.prevRel ? V.mul(V.sub(rel, h.prevRel), 1 / dt) : [0, 0, 0];
    h.prevRel = rel;
    if (hand(i)[1] > WATER + .15 || V.len(push) < .35) return;
    me.vel = V.sub(me.vel, V.mul(push, dt * 3.4)); // push water one way, go the other
    if (V.len(push) > 1.4 && Math.random() < dt * 4) sfx('stroke', { at: hand(i) });
  });
  me.vel = V.mul(me.vel, Math.exp(-1.6 * dt));
  me.vel[1] += (WATER + .25 - head.local[1] - me.pos[1]) * 3.2 * dt; // you float with your head just above water
  const speed = V.len(me.vel); if (speed > 4) me.vel = V.mul(me.vel, 4 / speed);
  me.pos = V.add(me.pos, V.mul(me.vel, dt));
  me.pos[1] = Math.max(-POND_DEPTH, me.pos[1]);
  const at = V.add(me.pos, Q.rot(yawQ(me.yaw), head.local)), d = Math.hypot(at[0] - POND[0], at[2] - POND[1]);
  if (me.pos[1] < -.45 && d > POND_R - .25) { const k = (POND_R - .25) / d - 1; me.pos[0] += (at[0] - POND[0]) * k; me.pos[2] += (at[2] - POND[1]) * k; }
  me.history = [];
  return true;
}
const waterMesh = (() => { const g = new Geo(); g.mat = 8; g.cyl([.14, .48, .68], [0, -.001, 0], 1, 1, .001, 40); const m = R.soft(g); return m; })();
const fishMeshes = [[1, .55, .1], [1, .85, .2], [.9, .3, .3]].map(c => R.mesh(new Geo().ball(c, [0, 0, 0], .07, .09, .18, 9)
  .cyl(c, [0, 0, .14], .001, .09, .14, 4, Q.axis(1, 0, 0, Math.PI / 2)).ball(DARK, [.055, .02, -.1], .016).ball(DARK, [-.055, .02, -.1], .016)));
function pondScene(items) {
  const t = performance.now() / 1000;
  for (let i = 0; i < 9; i++) {
    const a = t * (.35 + i % 3 * .12) * (i % 2 ? 1 : -1) + i * 2.1, d = 1.4 + i % 4 * .8;
    items.push([fishMeshes[i % 3], M.trs([POND[0] + Math.cos(a) * d, -.7 - i % 5 * .32 + Math.sin(t + i) * .1, POND[1] + Math.sin(a) * d], yawQ(i % 2 ? -a + Math.PI : -a))]);
  }
  items.push([waterMesh, M.trs([POND[0], WATER, POND[1]], undefined, [POND_R, 1, POND_R])]);
}

// ---------- camp decorations ----------
const campDecor = R.mesh((() => {
  const g = new Geo(), rock = [.58, .6, .63];
  let s = 41; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const clear = (x, z) => Math.hypot(x + 4, z - 5) > .8 && Math.hypot(x - POND[0], z - POND[1]) > 6.5 && !(x > -18 && x < -6.5 && z > -6 && z < 10) && !(x > 7 && x < 14 && z > -3 && z < 9) && !(Math.abs(x) < 2.5 && z < -20);
  // campfire with log seats
  const [fx, fz] = CAMPFIRE;
  for (let i = 0; i < 9; i++) g.ball(rock, [fx + Math.cos(i * .7) * .5, .05, fz + Math.sin(i * .7) * .5], .15, .11, .15, 7);
  for (let i = 0; i < 4; i++) g.cyl(BARK, [fx + Math.cos(i * 1.57) * .34, .03, fz + Math.sin(i * 1.57) * .34], .07, .05, .5, 7, Q.axis(Math.sin(i * 1.57), 0, -Math.cos(i * 1.57), .95));
  for (const [dx, dz, turn] of [[1.3, 0, 0], [0, 1.3, 1]]) {
    const q = turn ? Q.axis(0, 0, 1, -Math.PI / 2) : Q.axis(1, 0, 0, Math.PI / 2), from = [fx + dx - (turn ? .6 : 0), .18, fz + dz - (turn ? 0 : .6)];
    g.cyl(BARK, from, .18, .18, 1.2, 10, q).cyl(WOOD, turn ? [from[0] - .005, from[1], from[2]] : [from[0], from[1], from[2] - .005], .14, .14, 1.21, 10, q);
  }
  // lantern posts
  for (const [x, z] of LANTERNS) g.cyl(BARK, [x, 0, z], .08, .06, 2.1, 8).box(BARK, [x, 2.1, z], .34, .05, .34).box([1, 1.001, .55], [x, 2.28, z], .2, .28, .2).cyl([.5, .14, .12], [x, 2.43, z], .22, 0, .2, 8);
  // fence round the camp, open where the paths leave
  for (let i = 0; i < 96; i++) {
    const a = i / 96 * 6.283, a2 = (i + 1) / 96 * 6.283, R0 = 47.5, x = Math.cos(a) * R0, z = Math.sin(a) * R0;
    if (Math.abs(x) < 9 && z < 0 || Math.abs(z) < 9 && x > 0) continue;
    g.cyl(BARK, [x, 0, z], .12, .1, 1.1, 6);
    const dx = Math.cos(a2) * R0 - x, dz = Math.sin(a2) * R0 - z, len = Math.hypot(dx, dz);
    for (const y of [.55, .9]) g.box(WOOD, [x + dx / 2, y, z + dz / 2], len, .09, .07, yawQ(Math.atan2(-dz, dx)));
  }
  // boulders, bushes, stumps and fallen logs
  for (let i = 0; i < 260; i++) {
    const a = r() * 6.283, d = 7 + r() * 38, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!clear(x, z)) continue;
    if (i % 4 === 0) g.ball(rock, [x, .08, z], .25 + r() * .35, .2 + r() * .22, .25 + r() * .3, 8).ball([.42, .6, .26], [x, .27, z], .18, .06, .18, 7);
    else if (i % 4 === 1) { for (let k = 0; k < 4; k++) g.ball(LEAF[(i + k) % 3], [x + Math.cos(k * 1.6) * .3, .22 + (k % 2) * .12, z + Math.sin(k * 1.6) * .3], .34, .28, .34, 7); g.ball([.85, .2, .3], [x, .55, z], .05, .05, .05, 5); }
    else for (let k = 0; k < 7; k++) g.cyl([.34, .62 + r() * .16, .2], [x + (r() - .5) * .5, 0, z + (r() - .5) * .5], .022, 0, .2 + r() * .25, 3, Q.axis(r() - .5, 0, r() - .5, .6));
  }
  // pond: a deep pool with stones, reeds and lily pads
  const [px, pz] = POND;
  for (let i = 0; i < 48; i++) {
    const at = (k, y) => [px + Math.cos(k / 48 * 6.283) * POND_R, y, pz + Math.sin(k / 48 * 6.283) * POND_R];
    const into = k => [-Math.cos(k / 48 * 6.283), 0, -Math.sin(k / 48 * 6.283)];
    for (const [y0, y1, col] of [[0, -.5, [.55, .4, .26]], [-.5, -1.6, [.34, .5, .52]], [-1.6, -POND_DEPTH, [.22, .36, .44]]]) {
      g.tri(at(i, y0), at(i + 1, y0), at(i + 1, y1), col, [0, 0, 0], I, [into(i), into(i + 1), into(i + 1)]);
      g.tri(at(i, y0), at(i + 1, y1), at(i, y1), col, [0, 0, 0], I, [into(i), into(i + 1), into(i)]);
    }
  }
  g.cyl([.82, .72, .5], [px, -POND_DEPTH - .1, pz], POND_R, POND_R, .1, 48);
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 4.5, x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
    if (i % 2) g.ball(rock, [x, -POND_DEPTH, z], .15 + r() * .35, .12 + r() * .25, .2 + r() * .3, 8);
    else for (let k = 0; k < 4; k++) g.cyl([.16, .5 + r() * .2, .3], [x + (r() - .5) * .3, -POND_DEPTH, z + (r() - .5) * .3], .05, 0, .5 + r() * 1.1, 4, Q.axis(r() - .5, 0, r() - .5, .35)); }
  g.box([.5, .28, .14], [px - 1.5, -POND_DEPTH + .2, pz + 1], .7, .4, .45).box([1, 1.001, .25], [px - 1.5, -POND_DEPTH + .43, pz + 1], .6, .06, .36);
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; g.ball(rock, [px + Math.cos(a) * 5.2, .02, pz + Math.sin(a) * 5.2], .34 + r() * .16, .12 + r() * .1, .34, 7); }
  for (let i = 0; i < 9; i++) { const a = r() * 6.283, d = r() * 3.8, x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d; g.cyl([.2, .62, .25], [x, WATER + .012, z], .34, .34, .006, 10); if (i % 3 === 0) g.ball([1, .65, .8], [x, WATER + .07, z], .1, .06, .1, 8); }
  for (let i = 0; i < 60; i++) { const a = r() * 2 + 3, d = 5.2 + r() * .7; g.cyl([.3, .55, .2], [px + Math.cos(a) * d, 0, pz + Math.sin(a) * d], .02, .01, .6 + r() * .6, 4); if (i % 4 === 0) g.cyl(BARK, [px + Math.cos(a) * d, .9, pz + Math.sin(a) * d], .045, .045, .2, 6); }
  // tents
  for (const [x, z, turn, col] of [[13, 16, -2.4, [.86, .3, .2]], [-14, 18, 2.5, [.2, .45, .75]]]) {
    const q = yawQ(turn), at = v => V.add([x, 0, z], Q.rot(q, v));
    for (const side of [-1, 1]) g.box(col, at([side * .62, .72, 0]), .07, 1.9, 2.6, Q.mul(q, Q.axis(0, 0, 1, side * .7)));
    g.box(DARK, at([0, .5, -1.05]), .8, 1, .05, q).cyl(BARK, at([0, 1.42, -1.45]), .05, .05, 2.9, 6, Q.mul(q, Q.axis(1, 0, 0, Math.PI / 2)));
  }
  return g;
})());
// shadows under the trees and buildings
const campShadows = R.soft((() => {
  const g = new Geo(), ink = [0, .02, .08];
  let k = 0;
  for (const t of trees) softDisc(g, ink, t.x + .3, .014 + (k++ % 9) * .0005, t.z + .2, 2, 2, .48);
  for (const [x, z, rx, rz] of [[-11.4, 3.5, 4, 5.5], [10.4, 3.5, 3, 5.5], [0, -5, 1.6, 1.4], [4.1, 1, .9, 1.3], [-3.5, -4.6, 1.6, .6], [3, -4.5, .6, .6], [-3, 1.6, .7, .7]])
    softDisc(g, ink, x, .024, z, rx, rz, .42);
  for (const [x, z] of LANTERNS) softDisc(g, [1, .8, .35], x, .03, z, 1.6, 1.6, .25);
  softDisc(g, [1, .5, .15], CAMPFIRE[0], .032, CAMPFIRE[1], 2.2, 2.2, .35);
  return g;
})());
const farTrees = [0, 1, 2, 3, 4, 5].map(kind => {
  if (kind === 5) return trees3[5]; // ember trees look the same from far away
  const g = new Geo().cyl(kind === 4 ? [.22, .15, .2] : BARK, [0, 0, 0], .34, .2, 3.8, 5);
  const c = [LEAF[0], LEAF[1], LEAF[2], ICE, [.16, .34, .3]][kind];
  if (kind === 2 || kind === 3) for (let k = 0; k < 3; k++) g.cyl(c, [0, 2 + k * .95, 0], 1.8 - k * .42, 0, 1.6, 7);
  else g.ball(c, [0, 4.2, 0], 1.75, 1.35, 1.75, 7).ball(V.mul(c, .88), [.7, 3.6, .4], 1, .8, 1, 6);
  return R.mesh(g);
});
const flameMeshes = [[1, .45, .05], [1, .75, .1], [1, .95, .55]].map(c => { const g = new Geo(); g.mat = 5; g.cyl(c, [0, 0, 0], .5, 0, 1, 7).cyl(c, [0, 0, 0], .5, 0, -.25, 7); return R.mesh(g); });
const mote = col => { const g = new Geo(); g.mat = 5; g.ball(col, [0, 0, 0], 1, 1, 1, 5); return R.mesh(g); };
const halo = col => { const g = new Geo(); softDisc(g, col, 0, 0, 0, 1, 1, .55); return R.soft(g); };
const fireflies = [mote([1, 1.001, .35]), halo([.8, 1, .3])], pollen = mote([1, 1.001, .85]), embers = mote([1, .6, .15]);
const flameHalo = halo([1, .55, .15]), monkeyShadow = halo([0, 0, .04]);

// a halo that turns to face you
const facingYou = (p, size) => {
  const d = V.norm(V.sub(head.p, p)), tilt = Math.acos(Math.max(-1, Math.min(1, d[1])));
  return M.trs(p, Q.mul(yawQ(Math.atan2(d[0], d[2])), Q.axis(1, 0, 0, tilt)), [size, size, size]);
};
function flame(items, p, size) {
  const t = performance.now() / 1000;
  flameMeshes.forEach((mesh, k) => {
    const w = size * (.34 - k * .09), h = size * (.72 - k * .18) * (1 + .22 * Math.sin(t * (9 + k * 3) + p[0] * 3 + k));
    items.push([mesh, M.trs([p[0] + Math.sin(t * 7 + k) * .015, p[1] + .02 + k * .03, p[2]], yawQ(t * (2 + k)), [w, h, w])]);
  });
  items.push([flameHalo, facingYou([p[0], p[1] + size * .25, p[2]], size * .9)]);
}
function drifting(items, n, centre, spread, mesh, size, glow) {
  const t = performance.now() / 1000;
  for (let i = 0; i < n; i++) {
    const p = [centre[0] + Math.sin(i * 12.9) * spread + Math.sin(t * .3 + i) * .9, .5 + (i * .37 % 2.6) + Math.sin(t * .8 + i * 2) * .3, centre[2] + Math.cos(i * 7.3) * spread + Math.cos(t * .27 + i) * .9];
    if (glow && Math.sin(t * 1.7 + i * 3) < -.4) continue; // blink
    items.push([mesh, M.trs(p, undefined, [size, size, size])]);
    if (glow) items.push([glow, facingYou(p, size * 7)]);
  }
}
function sceneryScene(items) {
  const t = performance.now() / 1000;
  if (!inMode()) items.push([skyDome, M.trs(head.p, undefined, [150, 150, 150])]); // the arenas have roofs
  for (const [, o] of others) if (o.show && o.p[23] !== -1) items.push([monkeyShadow, M.trs([o.show[0], .028, o.show[2]], undefined, [.45, 1, .45])]);
  if (inVent(me.pos[0]) || inWar(me.pos)) return;
  if (inMode()) {
    const i = zoneIndex(me.pos), zone = ZONES[i];
    for (const p of TORCHES[i]) flame(items, p, .55);
    if (i === 2) drifting(items, 46, [zone.x, 0, zone.z], 25, fireflies[0], .025, fireflies[1]);
    else drifting(items, 40, [head.p[0], 0, head.p[2]], 9, pollen, .008);
    return;
  }
  items.push([campDecor, M.trs([0, 0, 0])], [campShadows, M.trs([0, 0, 0])]);
  pondScene(items);
  flame(items, [CAMPFIRE[0], .06, CAMPFIRE[1]], 1);
  for (let i = 0; i < 10; i++) {
    const k = (t * .5 + i * .1) % 1;
    items.push([embers, M.trs([CAMPFIRE[0] + Math.sin(i * 5 + t) * .25 * k, .4 + k * 1.8, CAMPFIRE[1] + Math.cos(i * 3 + t) * .25 * k], undefined, [.016 * (1 - k), .016 * (1 - k), .016 * (1 - k)])]);
  }
  for (const [x, z] of LANTERNS) items.push([flameHalo, facingYou([x, 2.28, z], .55)]);
  if (head.p[2] < -85) drifting(items, 50, [0, 0, MAP.darkZ], 26, fireflies[0], .025, fireflies[1]);
  else drifting(items, 36, [head.p[0], 0, head.p[2]], 11, pollen, .009);
}
