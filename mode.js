// Monster Tag: join button, lobby, maps, monsters, and the developer head.
const MONSTERS = [
  { name: 'Yeti', fur: [.88, .94, 1], eye: [.2, .7, 1] },
  { name: 'Shadow', fur: [.1, .08, .14], eye: [1, .1, .1] },
  { name: 'Swamp', fur: [.3, .55, .18], eye: [1, .9, .1] },
  { name: 'Pumpkin', fur: [.95, .48, .05], eye: [.25, .05, .3] },
];
const MAPS = ['Log Maze', 'Tree Towers', 'Stone Ruins'];
const LOBBY = { x: 200, z: 0, half: 11 };
const ARENAS = [1, 2, 3].map(i => ({ x: 200, z: i * 100, half: 28 }));
const ZONES = [LOBBY, ...ARENAS];

// ---------- rooms: every box is both drawn and solid ----------
// Each arena is 56 x 56. The monster starts at the north end (-z), survivors at the south end.
const PADS = [[], [], [], []], TORCHES = [[], [], [], []]; // bounce pads and flames, per room
const ROOF = [6, 10, 10.5, 10]; // how high each room's ceiling is
function buildBoxes(room, floor, wall, extra) {
  const zone = ZONES[room], { x, z, half: h } = zone, list = [];
  const add = (cx, cz, w, height, d, col, y = 0, style) => list.push({ cx: x + cx, cz: z + cz, w, height, d, y, col, style });
  add(0, 0, h * 2, .4, h * 2, floor, -.4);
  const top = ROOF[room];
  for (const s of [-1, 1]) { add(s * (h + .3), 0, .6, top, h * 2 + 1.2, wall); add(0, s * (h + .3), h * 2, top, .6, wall); }
  add(0, 0, h * 2 + 1.2, .5, h * 2 + 1.2, V.mul(wall, .8), top, 'roof');
  add.pad = (cx, cz) => PADS[room].push([x + cx, z + cz]);
  add.torch = (cx, cz, y = 2) => TORCHES[room].push([x + cx, y, z + cz]);
  // a flight of steps climbing along +x or +z, each low enough to vault
  add.stairs = (cx, cz, dx, dz, n, col, style, rise = .5) => {
    for (let i = 0; i < n; i++) add(cx + dx * i * .8, cz + dz * i * .8, dx ? .8 : 1.8, (i + 1) * rise, dz ? .8 : 1.8, col, 0, style);
  };
  extra(add);
  return list;
}
const WOODS = [.6, .4, .22], PLANK = [.72, .5, .28], LEAFY = [.25, .68, .25], TRUNK = [.55, .34, .18], STONE = [.62, .63, .68], SAND = [.72, .64, .5];
const ROOMS = [
  buildBoxes(0, [.3, .24, .42], [.42, .34, .58], add => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { add(sx * 9.6, sz * 9.6, 1, 4.6, 1, STONE, 0, 'pillar'); add.torch(sx * 8.8, sz * 8.8, 2.6); }
  }),
  // Log Maze: a sunset lumber yard with winding walls, a sawmill in the middle and four lookouts
  buildBoxes(1, [.5, .7, .26], [.45, .27, .14], add => {
    // walls on a grid; '-' runs along x, '|' runs along z
    const H = ['-- -- -', ' - - - ', '-  -  -', ' --  - ', '-- - --'], V_ = ['|   |   |', '  | | |  ', ' |     | ', '| | | | |'];
    H.forEach((row, j) => [...row].forEach((c, i) => { const cx = (i - 3) * 7, cz = (j - 2) * 8; if (c !== ' ' && !(Math.abs(cx) < 8 && Math.abs(cz) < 6)) add(cx, cz, 5, 1.8, .9, WOODS, 0, 'logs'); }));
    V_.forEach((row, j) => [...row].forEach((c, i) => { const cx = (i - 4) * 6.2, cz = (j - 1.5) * 8; if (c !== ' ' && !(Math.abs(cx) < 8 && Math.abs(cz) < 6)) add(cx, cz, .9, 1.8, 4.6, WOODS, 0, 'logs'); }));
    // the sawmill: a roofed deck you can climb
    add(0, 0, 8, .3, 6, PLANK, 2, 'planks');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { add(sx * 3.6, sz * 2.6, .5, 4.4, .5, TRUNK, 0, 'trunk'); add.torch(sx * 3.6, sz * 3.1, 1.8); }
    add(0, 0, 8.6, .3, 6.6, [.72, .24, .18], 4.4, 'planks');
    add.stairs(-7.2, 0, 1, 0, 4, PLANK, 'planks', .52);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // lookouts
      add(sx * 23, sz * 20, 3.6, .3, 3.6, PLANK, 2.6, 'planks');
      for (const a of [-1.5, 1.5]) for (const b of [-1.5, 1.5]) add(sx * 23 + a, sz * 20 + b, .3, 2.6, .3, TRUNK, 0, 'trunk');
      add.stairs(sx * 23 - sx * 5, sz * 20, sx, 0, 5, PLANK, 'planks', .52);
      add.torch(sx * 23, sz * 20, 4);
    }
    for (const [cx, cz] of [[-12, 20], [13, -19], [20, 3], [-20, -4], [9, 21], [-10, -21], [25, -9], [-25, 10]]) {
      add(cx, cz, 1.2, 1.1, 1.2, PLANK, 0, 'crate'); add(cx + 1.3, cz + .4, .9, .7, .9, PLANK, 0, 'crate');
    }
    add.pad(-9, 4); add.pad(9, -4); add.pad(0, -12); add.pad(0, 12);
  }),
  // Tree Towers: a moonlit canopy with treehouses joined by rope bridges
  buildBoxes(2, [.3, .55, .28], [.16, .34, .22], add => {
    const tower = (cx, cz, height, size = 3.4) => {
      add(cx, cz, 1.3, height, 1.3, TRUNK, 0, 'trunk'); add(cx, cz, size, .3, size, LEAFY, height, 'leaves');
    };
    // the great tree
    add(0, 0, 3.4, 9, 3.4, TRUNK, 0, 'trunk');
    add(0, 0, 9, .3, 9, LEAFY, 3.2, 'leaves'); add(0, 0, 6, .3, 6, LEAFY, 6, 'leaves');
    add.stairs(-9.6, 2, 1, 0, 7, PLANK, 'planks', .5);
    // ring of treehouses, every bridge walkable
    const ring = [[-18, -16, 2.4], [0, -19, 3.2], [18, -16, 2.4], [20, 1, 3.2], [18, 17, 2.4], [0, 19, 3.2], [-18, 17, 2.4], [-20, 1, 3.2]];
    ring.forEach(([cx, cz, h]) => { tower(cx, cz, h, 4.4); add.torch(cx + 1.6, cz + 1.6, h + 1.3); });
    for (const [cx, cz] of [[-9, -17.5], [9, -17.5], [9, 18], [-9, 18]]) add(cx, cz, 13.8, .18, 1.3, PLANK, 2.6, 'planks');
    for (const [cx, cz] of [[19, -7.5], [19, 9], [-19, -7.5], [-19, 9]]) add(cx, cz, 1.3, .18, 12.6, PLANK, 2.6, 'planks');
    for (const [cx, cz] of [[0, -11.4], [0, 11.4]]) add(cx, cz, 1.3, .18, 13.6, PLANK, 3.2, 'planks');
    add.stairs(-24.5, 17, 1, 0, 5, PLANK, 'planks', .52); add.stairs(24.5, -16, -1, 0, 5, PLANK, 'planks', .52);
    for (const [cx, cz, h] of [[-10, -9, 1.2], [10, -9, 1.8], [10, 9, 1.2], [-10, 10, 1.8], [-25, -23, 4], [25, 23, 4], [-25, 23, 1.6], [25, -23, 1.6], [12, 0, 1], [-13, -3, 1]]) tower(cx, cz, h, 2.8);
    add.pad(-6, -6); add.pad(6, 6); add.pad(6, -6); add.pad(-6, 6); add.pad(-23, -10); add.pad(23, 10);
  }),
  // Stone Ruins: a temple at dusk with a stepped pyramid, broken colonnades and torch towers
  buildBoxes(3, SAND, [.45, .46, .5], add => {
    // pyramid: three tiers, with stairs on two sides
    add(0, 0, 12, .9, 12, STONE, 0, 'stone'); add(0, 0, 8, .9, 8, STONE, .9, 'stone'); add(0, 0, 4, .9, 4, STONE, 1.8, 'stone');
    add.stairs(-7.6, 0, 1, 0, 2, STONE, 'stone', .45); add.stairs(7.6, 0, -1, 0, 2, STONE, 'stone', .45);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { add(sx * 1.7, sz * 1.7, .45, 2.6, .45, STONE, 2.7, 'pillar'); add.torch(sx * 5.6, sz * 5.6, 2.2); }
    add(0, 0, 4.6, .4, 4.6, STONE, 5.3, 'stone');
    for (const sx of [-1, 1]) { // colonnades
      for (let k = -3; k <= 3; k++) add(sx * 14, k * 5, 1.2, k % 3 === 2 || k === -1 ? 2.2 : 4.4, 1.2, STONE, 0, 'pillar');
      add(sx * 14, -12.5, 1.4, .4, 5.6, STONE, 4.4, 'stone'); add(sx * 14, 2.5, 1.4, .4, 5.6, STONE, 4.4, 'stone');
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // corner towers
      add(sx * 22, sz * 22, 5, 1.2, 5, STONE, 0, 'stone'); add(sx * 22, sz * 22, 3, 2.4, 3, STONE, 0, 'stone');
      add.torch(sx * 22, sz * 22, 3.5);
    }
    for (const [cx, cz, w, d, h] of [[-8, -15, 6, 1, 1.6], [8, 15, 6, 1, 1.6], [8, -13, 1, 5, 2], [-8, 13, 1, 5, 2], [21, -8, 6, 1, 1.4], [-21, 8, 6, 1, 1.4], [-21, -9, 1, 6, 1.8], [21, 9, 1, 6, 1.8], [-4, -19, 5, 1, 1], [4, 19, 5, 1, 1]])
      add(cx, cz, w, h, d, STONE, 0, 'stone');
    add(0, -9.5, 7, .4, 1.2, STONE, 3.6, 'stone'); for (const sx of [-1, 1]) add(sx * 3, -9.5, 1, 3.6, 1, STONE, 0, 'pillar');
    add(0, 9.5, 7, .4, 1.2, STONE, 3.6, 'stone'); for (const sx of [-1, 1]) add(sx * 3, 9.5, 1, 3.6, 1, STONE, 0, 'pillar');
    add.pad(-10.5, -10.5); add.pad(10.5, 10.5); add.pad(10.5, -10.5); add.pad(-10.5, 10.5);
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
  } else if (b.style === 'planks') {
    const along = w >= d, n = Math.max(1, Math.round((along ? w : d) / .4)), step = (along ? w : d) / n;
    for (let i = 0; i < n; i++) {
      const off = (i + .5) * step - (along ? w : d) / 2;
      g.box(V.mul(col, .9 + (i * 7 % 5) * .045), [cx + (along ? off : 0), y + height / 2, cz + (along ? 0 : off)], along ? step - .03 : w, height, along ? d : step - .03);
    }
    if (y > 2 && Math.min(w, d) < 2) for (const s of [-1, 1]) { // rope rails on bridges
      const L = Math.max(w, d), q = along ? Q.axis(0, 0, 1, -Math.PI / 2) : Q.axis(1, 0, 0, Math.PI / 2);
      const at = [cx - (along ? L / 2 : -s * .62), y + .8, cz - (along ? -s * .62 : L / 2)];
      g.cyl(TAN, at, .03, .03, L, 5, q);
      for (let k = .2; k < L; k += 1.6) g.cyl(BARK, [along ? cx - L / 2 + k : at[0], y, along ? at[2] : cz - L / 2 + k], .04, .04, .84, 5);
    }
  } else if (b.style === 'crate') {
    g.box(col, [cx, y + height / 2, cz], w - .08, height - .08, d - .08);
    const edge = V.mul(col, .72);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(edge, [cx + sx * (w / 2 - .05), y + height / 2, cz + sz * (d / 2 - .05)], .1, height, .1);
    for (const sy of [.05, height - .05]) for (const s of [-1, 1]) g.box(edge, [cx, y + sy, cz + s * (d / 2 - .05)], w, .1, .1).box(edge, [cx + s * (w / 2 - .05), y + sy, cz], .1, .1, d);
  } else g.box(col, [cx, y + height / 2, cz], w, height, d);
}
const shadows = new Geo(); shadows.mat = 6;
// a soft round shadow or glow lying flat
function softDisc(g, col, x, y, z, rx, rz = rx, a = .4) {
  for (let i = 0; i < 16; i++) {
    const t = k => k / 16 * Math.PI * 2, rim = k => [x + Math.cos(t(k)) * rx, y, z + Math.sin(t(k)) * rz];
    g.v.push(x, y, z, 0, a, 0, ...col, 6);
    for (const k of [i + 1, i]) g.v.push(...rim(k), Math.cos(t(k)), a, Math.sin(t(k)), ...col, 6);
  }
}
const roomShadows = [];
const roomMeshes = ROOMS.map((list, room) => {
  const g = new Geo(), zone = ZONES[room], sh = new Geo();
  let s = room * 31 + 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const b of list) {
    drawBox(g, b);
    if (b.y === 0 && b.height > .2 && b.w < 20 && b.d < 20) softDisc(sh, [0, 0, .05], b.cx + .25, .022 + r() * .004, b.cz + .25, b.w * .85 + .35, b.d * .85 + .35, .5);
  }
  for (const [x, z] of PADS[room]) { // bounce mushrooms
    g.cyl([1, .95, .85], [x, 0, z], .35, .28, .14, 14).cyl([.9, .2, .55], [x, .14, z], .85, .6, .14, 18);
    for (let i = 0; i < 6; i++) g.ball([1, 1.001, .8], [x + Math.cos(i) * .45, .28, z + Math.sin(i) * .45], .08, .02, .08, 7);
    softDisc(sh, [1, .4, .75], x, .03, z, 1.5, 1.5, .5);
  }
  for (const [x, y, z] of TORCHES[room]) {
    g.cyl(BARK, [x, y - .55, z], .05, .07, .45, 7).cyl(DARK, [x, y - .12, z], .09, .12, .1, 8);
    softDisc(sh, [1, .6, .2], x, .035, z, 2.6, 2.6, .28);
  }
  const h = zone.half, at = (x, y, z) => [zone.x + x, y, zone.z + z];
  if (room) { // bushes and boulders round the edge, scenery beyond the walls
    for (let i = 0; i < 200; i++) {
      const side = i % 4, t = (Math.floor(i / 4) / 49) * (h * 2 - 1) - h + .5, edge = h - .1;
      const p = [zone.x + [t, t, -edge, edge][side], .2, zone.z + [-edge, edge, t, t][side]];
      g.ball(room === 3 ? [.55, .56, .6] : LEAF[i % 3], p, .7, .4 + r() * .6, .7, 7);
    }
    for (let i = 0; i < 700; i++) {
      const x = zone.x + r() * h * 2 - h, z = zone.z + r() * h * 2 - h;
      if (room === 3) g.ball([.6, .56, .5], [x, .01, z], .05 + r() * .09, .03, .07, 5);
      else for (let k = -1; k < 2; k++) g.cyl([.36, .66 + r() * .1, .22], [x + k * .035, 0, z], .02, 0, .1 + r() * .16, 3, Q.axis(0, 0, 1, k * .45));
      if (i % 9 === 0 && room < 3) g.ball([[1, .5, .7], [1, .9, .2], [.95, .95, 1]][i % 3], [x, .16, z], .06, .04, .06, 6);
    }
  }
  // under the roof: beams with rows of hanging lamps
  const top = ROOF[room], beam = [[.3, .24, .42], [.42, .24, .12], [.12, .22, .18], [.38, .38, .44]][room];
  const glow = [[.8, 1.001, 1], [1, 1.001, .55], [.6, 1.001, .85], [1, 1.001, .7]][room], step = h * 2 / (room ? 4 : 2);
  for (let k = -h + step / 2; k < h; k += step) {
    g.box(beam, at(k, top - .25, 0), .5, .5, h * 2).box(beam, at(0, top - .3, k), h * 2, .4, .4);
    for (let j = -h + step / 2; j < h; j += step) {
      g.cyl(DARK, at(k, top - 1.1, j), .025, .025, .65, 5).cyl(beam, at(k, top - 1.2, j), .42, .12, .22, 10).ball(glow, at(k, top - 1.22, j), .22, .14, .22, 9);
      softDisc(sh, glow, zone.x + k, top - .02, zone.z + j, 2.4, 2.4, .35);
    }
  }
  roomShadows[room] = R.soft(sh);
  return R.mesh(g);
});
const zoneAt = x => x > 150;
const zoneIndex = p => ZONES.reduce((best, z, i) => Math.abs(p[2] - z.z) < Math.abs(p[2] - ZONES[best].z) ? i : best, 0);
function modeSolids(p) {
  if (inWar(p)) return warSolids;
  if (!zoneAt(p[0])) return [];
  return ROOMS[zoneIndex(p)].slice(1).map(b => [b.cx - b.w / 2, b.cx + b.w / 2, b.y, b.y + b.height, b.cz - b.d / 2, b.cz + b.d / 2]);
}

// ---------- monsters ----------
const GLOW = [[.35, 1.001, 1], [1, .15, .08], [1, 1.001, .1], [1, .15, .55]];
const monsterLooks = MONSTERS.map((m, i) => {
  const fur = V.mul(m.fur, .82), dark = V.mul(m.fur, .35), tooth = [.95, .9, .74];
  const head = new Geo().ball(fur, [0, .02, 0], .25, .23, .24);
  head.ball([.16, .02, .04], [0, -.11, -.17], .16, .1, .1).ball(fur, [0, -.21, -.13], .17, .065, .14); // gaping mouth and jaw
  for (let k = 0; k < 7; k++) { const x = -.12 + k * .04, long = k === 1 || k === 5;
    head.cyl(tooth, [x, -.045, -.245], .02, 0, long ? -.13 : -.06, 5).cyl(tooth, [x + .012, -.175, -.24], .017, 0, long ? .11 : .055, 5); }
  for (const s of [-1, 1]) {
    head.ball([.03, .01, .02], [s * .095, .05, -.2], .075, .06, .05); // sunken sockets
    head.mat = 5; head.ball(GLOW[i], [s * .093, .045, -.243], .046, .03, .02, 8).box([.03, .01, .02], [s * .093, .045, -.264], .012, .052, .006); head.mat = undefined;
    head.box(dark, [s * .095, .115, -.215], .15, .055, .09, Q.axis(0, 0, 1, s * .55)); // heavy brows
    head.cyl(dark, [s * .2, .03, .02], .075, 0, .24, 6, Q.axis(0, 0, 1, -s * 1.15));
    if (i === 0) head.cyl([.5, .62, .78], [s * .14, .14, 0], .07, 0, .42, 8, Q.axis(0, 0, 1, -s * .75));
    if (i === 1) head.cyl([.55, .03, .08], [s * .11, .17, 0], .065, 0, .5, 6, Q.axis(0, 0, 1, -s * .3));
    if (i === 3) head.cyl([.12, .35, .1], [s * .08, .2, 0], .045, 0, .25, 5, Q.axis(0, 0, 1, -s * .6));
  }
  head.box([.45, .05, .08], [.11, .13, -.19], .012, .17, .02, Q.axis(0, 0, 1, .7)); // a scar
  for (let k = 0; k < 6; k++) head.cyl(i === 2 ? [.12, .26, .08] : dark, [0, .22 - k * k * .011, -.08 + k * .065], .045, 0, .2 - k * .012, 5, Q.axis(1, 0, 0, k * .3 - .1));
  const hand = new Geo().ball(fur, [0, 0, 0], .1, .075, .11);
  for (const x of [-.06, -.02, .02, .06]) hand.cyl([.1, .08, .08], [x, -.01, -.08], .019, 0, .17, 5, Q.axis(1, 0, 0, -1.75));
  const spikes = new Geo();
  for (let k = 0; k < 4; k++) spikes.cyl(dark, [0, -.08 - k * .08, .16], .045, 0, .2 - k * .02, 5, Q.axis(1, 0, 0, 1.25));
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) spikes.cyl(tooth, [s * (.17 + k * .05), -.07 - k * .05, .02], .04, 0, .19, 5, Q.axis(0, 0, 1, -s * (.35 + k * .5)));
  return {
    head: R.mesh(head), spikes: R.mesh(spikes), hand: R.mesh(hand),
    torso: buildTorso(fur, V.mul(m.fur, .4)),
    limb: R.mesh(new Geo().cyl(fur, [0, 0, 0], 1.3, 1, 1, 7)),
    joint: R.mesh(new Geo().ball(fur, [0, 0, 0], 1.25)),
  };
});

// ---------- monster weapons (swing them to pop a monkey) ----------
const WEAPONS = ['Ice Club', 'Scythe', 'Spiked Mace', 'Axe'];
const forward = Q.axis(1, 0, 0, -Math.PI / 2); // points a shape along the arm
const weaponMeshes = WEAPONS.map((_, i) => {
  const g = new Geo().cyl([.35, .2, .1], [0, 0, .12], .028, .028, .82, 7, forward), steel = [.72, .75, .82];
  if (i === 0) { g.cyl([.6, .86, 1], [0, 0, -.42], .06, .12, .4, 8, forward); for (let k = 0; k < 6; k++) g.cyl([.9, .97, 1], [0, 0, -.62], .04, 0, .22, 5, Q.axis(Math.cos(k), Math.sin(k), 0, 1.5)); }
  if (i === 1) { for (let k = 0; k < 6; k++) g.box(k < 5 ? steel : [.9, .93, 1], [-k * .08, -k * k * .006, -.7 + k * k * .008], .1, .018, .1 - k * .013, yawQ(k * .14)); g.ball([.15, .1, .12], [0, 0, -.7], .06); }
  if (i === 2) { g.ball([.32, .3, .34], [0, 0, -.74], .13, .13, .13, 10); for (let k = 0; k < 10; k++) { const a = k * 2.4; g.cyl(steel, [0, 0, -.74], .035, 0, .24, 5, Q.axis(Math.cos(a), 0, Math.sin(a), k * .33)); } }
  if (i === 3) g.box([.4, .42, .46], [0, 0, -.66], .05, .14, .14).box(steel, [0, -.15, -.66], .03, .2, .24).box([.92, .95, 1], [0, -.26, -.66], .022, .03, .3);
  return R.mesh(g);
});
let weaponWas = null;
function swingWeapon(dt) {
  const h = hands[1];
  if (!hunting() || h.grip || h.victim) { weaponWas = null; return; }
  const tip = V.add(h.p, Q.rot(h.q, [0, -.08, -.68])), rel = V.sub(tip, head.p);
  const speed = weaponWas && dt > 0 ? V.len(V.sub(rel, weaponWas)) / dt : 0;
  weaponWas = rel;
  if (speed < 2.2) return;
  for (const s of survivors()) {
    const part = V.len(V.sub(tip, s.p.slice(0, 3))) < .42 ? 'head' : V.len(V.sub(tip, [s.p[0], s.p[1] - .32, s.p[2]])) < .55 ? 'body' : null;
    if (part) { sfx('chop', { at: tip, vol: 1.5 }); pop(s, part); return; }
  }
}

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
// which hand carries the victim, and which one (if any) is stretching their neck
function holdInfo(id) {
  const on = [0, 1].filter(i => hands[i].victim && hands[i].victim.id === id);
  if (on.length < 2) return { carry: on.length ? on[0] : -1, neck: -1 };
  const heads = on.filter(i => hands[i].victim.part === 'head');
  if (!heads.length) return { carry: on[0], neck: -1 };
  const neck = heads.sort((a, b) => hands[b].p[1] - hands[a].p[1])[0]; // two hands on the head: the higher one pulls
  return { carry: 1 - neck, neck };
}
function shareHold() {
  const id = (hands[0].victim || hands[1].victim)?.id, info = id === undefined ? null : holdInfo(id);
  const now = info ? `${id},${info.carry},${info.neck}` : '';
  if (now === holdSent) return;
  const old = holdSent.split(',')[0];
  holdSent = now;
  stretches.clear(); // the monster's own view; everyone else hears it from the server
  if (info && info.neck >= 0) stretches.set(id, { by: null, neck: info.neck });
  if (dummies.length) return;
  if (old && old !== String(id)) send({ t: 'hold', id: +old, on: 0 });
  if (info) send({ t: 'hold', id, on: 1, hand: info.carry, neck: info.neck });
}
// where a stretched head should be drawn
function stretchedHead(id, hp) {
  const s = stretches.get(id);
  if (!s) return hp;
  const at = s.by === null || s.by === myKey() ? hands[s.neck].p : others.get(s.by)?.show.slice(s.neck ? 14 : 7, s.neck ? 17 : 10);
  if (!at) return hp;
  const d = V.sub(at, hp), l = V.len(d);
  return l > 1.3 ? V.add(hp, V.mul(d, 1.3 / l)) : at.slice();
}
const monsterFor = id => { if (warSide(id) === 2) return (typeof id === 'number' ? id : +String(id).slice(3)) % 4;
  const m = memberOf(id); return m && game.phase === 'play' && m[3] ? m[1] : -1; };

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
  if (state.phase !== 'play') { heldBy = null; stretches.clear(); holdSent = ''; }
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
    teleport(a.x + (m[3] ? 0 : (Math.random() * 10 - 5)), a.z + (m[3] ? -25 : 25));
    sfx(m[3] ? 'roar' : 'horn');
  }
}
function joinMode() {
  if (inMode()) return;
  hands.forEach(release); shownRound = '';
  me.yaw = 0; teleport(LOBBY.x, LOBBY.z + 4);
  sendMode({ t: 'mode', join: true }); sfx('join');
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
  if (inWar(me.pos)) return warButtons();
  if (!inMode()) return [{ id: 'join', p: JOIN, r: .45, act: joinMode }, ...warCampButtons()];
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
  sfx('button'); hit.act(); return true;
}

function modeUpdate(dt) {
  for (const h of hands) {
    const hit = buttons().find(b => V.len(V.sub(h.p, b.p)) < b.r), id = hit ? hit.id : null;
    if (id && id !== h.button) { sfx('button'); hit.act(); }
    h.button = id;
  }
  movePieces(dt);
  swingWeapon(dt);
  if (inMode() && me.pos[1] < .45 && me.vel[1] <= 0.5 && !heldBy && !frozen() && PADS[zoneIndex(me.pos)].some(([x, z]) => Math.hypot(head.p[0] - x, head.p[2] - z) < .95)) {
    me.vel[1] = 8; hands.forEach(h => { h.anchor = null; h.cool = .35; }); sfx('mushroom');
  }
  const m = mine();
  if (game.phase !== 'play' || !m || !m[4] || !inMode()) return;
  const alone = game.members.filter(x => x[4]).length === 1;
  if (alone && m[3]) runDummies(dt);
  // you're the monster: GRIP to grab and hold. Grab with both hands and pull apart to tear.
  hands.forEach((h, i) => {
    if (!h.grip || !hunting()) return letGo(h);
    if (h.piece) { h.piece.p = h.p.slice(); h.piece.v = [0, 0, 0]; return; }
    if (h.victim) return;
    for (const s of survivors()) {
      const part = V.len(V.sub(h.p, s.p.slice(0, 3))) < .34 ? 'head' : V.len(V.sub(h.p, [s.p[0], s.p[1] - .25, s.p[2]])) < .5 ? 'body' : null;
      if (!part) continue;
      h.victim = { id: s.id, part }; sfx('grab', { at: h.p });
      return;
    }
    h.piece = pieces.find(b => b.mesh && V.len(V.sub(h.p, b.p)) < .35) || null; // pick up what's left
  });
  const [a, b] = hands;
  if (a.victim && b.victim && a.victim.id === b.victim.id) {
    const apart = V.len(V.sub(a.p, b.p)), neck = a.victim.part === 'head' || b.victim.part === 'head';
    a.victim.start ??= apart;
    const pulled = apart - a.victim.start, notch = Math.floor(pulled / .1);
    if (notch > (a.victim.notch || 0)) sfx('stretch', { pitch: notch }); // creaks higher as it stretches
    a.victim.notch = Math.max(notch, a.victim.notch || 0);
    if (pulled > (neck ? .65 : .35)) {
      const s = survivors().find(s => s.id === a.victim.id);
      if (s) pop(s, neck ? 'head' : 'body');
      a.victim = b.victim = null;
    }
  } else { if (a.victim) delete a.victim.start; if (b.victim) delete b.victim.start; }
  shareHold();
  // playing alone: a robot monster chases you
  if (alone && !m[3]) {
    const a = ARENAS[game.map];
    if (!robot) robot = makeRobot(a.x, a.z - 25);
    if ((robot.wait -= dt) > 0) return;
    moveRobot(robot, dt, head.p);
    if (Math.hypot(head.p[0] - robot.p[0], head.p[2] - robot.p[2]) < .95 && Math.abs(head.p[1] - robot.p[1] - .3) < 1.3) { robot = null; sfx('roar'); sendMode({ t: 'robot' }); }
  }
}

// ---------- the computer monster walks, falls and climbs ----------
// It plans a route over a grid of places it could stand: floors, ledges, bridges and the tops of things.
const RUN = 3.6, CLIMB = 3;
const makeRobot = (x, z) => ({ p: [x, 1, z], feet: 0, fall: 0, wait: 5, path: [], think: 0, climbing: false });
const grids = [];
function gridFor(room) {
  if (grids[room]) return grids[room];
  const zone = ZONES[room], n = zone.half * 2, boxes = modeSolids([zone.x, 0, zone.z]).filter(b => b[2] < 9); // not the ceiling
  const cells = [];
  for (let i = 0; i < n * n; i++) {
    const x = zone.x - zone.half + i % n + .5, z = zone.z - zone.half + Math.floor(i / n) + .5;
    const here = boxes.filter(b => x + .3 > b[0] && x - .3 < b[1] && z + .3 > b[4] && z - .3 < b[5]);
    const heights = [...new Set([0, ...here.map(b => +b[3].toFixed(2))])].filter(h => h < 8 && !here.some(b => b[2] < h + 1.2 && b[3] > h + .36));
    cells.push({ x, z, here, nodes: heights.map(h => ({ h, i })) });
  }
  return grids[room] = { zone, n, cells };
}
// can it get from standing at height h up to height h2 in that cell? A short hop, or something there to climb
const canClimb = (cell, h, h2) => h2 - h <= 2 || cell.here.some(b => b[2] <= h + .5 && b[3] >= h2 - .7);
const cellOf = (G, x, z) => {
  const c = v => Math.max(0, Math.min(G.n - 1, Math.floor(v)));
  return c(x - G.zone.x + G.zone.half) + c(z - G.zone.z + G.zone.half) * G.n;
};
const nodeAt = (cell, feet) => cell.nodes.filter(a => a.h <= feet + .5).pop() || cell.nodes[0];
function route(G, from, to) {
  const { n, cells } = G, cost = new Map([[from, 0]]), came = new Map(), open = [[0, from]];
  const guess = a => Math.hypot(cells[a.i].x - cells[to.i].x, cells[a.i].z - cells[to.i].z) + Math.abs(a.h - to.h) * 2;
  let best = from;
  const push = item => { let k = open.push(item) - 1; while (k && open[(k - 1) >> 1][0] > item[0]) { open[k] = open[(k - 1) >> 1]; k = (k - 1) >> 1; } open[k] = item; };
  const pop = () => {
    const top = open[0], last = open.pop();
    if (open.length) {
      let k = 0;
      for (;;) { let c = k * 2 + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[c][0] >= last[0]) break; open[k] = open[c]; k = c; }
      open[k] = last;
    }
    return top;
  };
  while (open.length) {
    const a = pop()[1];
    if (guess(a) < guess(best)) best = a;
    if (a === to) break;
    const ax = a.i % n, az = Math.floor(a.i / n);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (ax + dx < 0 || ax + dx >= n || az + dz < 0 || az + dz >= n) continue;
      const cell = cells[a.i + dx + dz * n];
      for (const b of cell.nodes) {
        const up = b.h - a.h;
        if (up > .36 && !canClimb(cell, a.h, b.h)) continue;
        if (up < -.36 && cell.here.some(x => x[2] < a.h + 1 && x[3] > b.h + .36)) continue; // something in the way of the drop
        const total = cost.get(a) + 1 + (up > .36 ? up * 1.4 : 0);
        if (total < (cost.get(b) ?? Infinity)) { cost.set(b, total); came.set(b, a); push([total + guess(b), b]); }
      }
    }
  }
  const path = [];
  for (let a = best; a !== from && a; a = came.get(a)) path.unshift(a);
  return path;
}
function moveRobot(r, dt, target) {
  const G = gridFor(zoneIndex(r.p)), height = target[1] - 1;
  let [x, , z] = r.p;
  if ((r.think -= dt) <= 0 && !r.climbing) {
    r.think = .5;
    r.path = route(G, nodeAt(G.cells[cellOf(G, x, z)], r.feet), nodeAt(G.cells[cellOf(G, target[0], target[2])], height));
  }
  let next = r.path[0];
  const close = Math.hypot(target[0] - x, target[2] - z) < 1.3 && Math.abs(height - r.feet) < 1;
  const goal = next && !close ? G.cells[next.i] : { x: target[0], z: target[2] }, floor = next && !close ? next.h : null;
  const dx = goal.x - x, dz = goal.z - z, d = Math.hypot(dx, dz);
  r.climbing = floor !== null && floor > r.feet + .05;
  if (r.climbing) { r.feet = Math.min(floor, r.feet + CLIMB * dt); r.fall = 0; } // haul itself up before going over
  else {
    const step = Math.min(d, RUN * dt);
    if (d > .01) { x += dx / d * step; z += dz / d * step; }
    // gravity: it can't fly
    const under = G.cells[cellOf(G, x, z)].here.filter(b => b[3] <= r.feet + .36).map(b => b[3]);
    const ground = Math.max(0, floor !== null && floor >= r.feet - .1 ? floor : 0, ...under);
    r.fall += 14 * dt; r.feet -= r.fall * dt;
    if (r.feet <= ground) { r.feet = ground; r.fall = 0; }
  }
  if (next && Math.hypot(G.cells[next.i].x - x, G.cells[next.i].z - z) < .2 && r.feet >= next.h - .1) r.path.shift();
  r.p = [x, r.feet + 1, z];
}

// ---------- popping monkeys apart (toy style) ----------
function letGo(h) {
  if (h.piece) h.piece.v = [0, 0, 0];
  const had = h.victim;
  h.victim = h.piece = null;
  if (had) shareHold();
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
      sfx('stomp', { at: [p[0], 0, p[2]], vol: 1.3 });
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
  stretches.delete(id);
  sfx('pop');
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
  if (!dummies.length) dummies = [-5, 0, 5].map((x, i) => ({ id: 'dummy' + i, x: a.x + x, z: a.z + 17, turn: i, p: [] }));
  for (const d of dummies) {
    const carry = holdInfo(d.id).carry, by = carry >= 0 ? hands[carry] : null;
    if (by) { d.x = by.p[0]; d.z = by.p[2]; }
    const y = by ? by.p[1] + .25 : .85;
    const dx = d.x - head.p[0], dz = d.z - head.p[2], dist = Math.hypot(dx, dz);
    d.turn += dt * rand(4);
    const scared = dist < 6 && dist > .9, speed = by ? 0 : scared ? 1.5 : .5; // they freeze with fright up close
    const dir = scared ? Math.atan2(dx, dz) + Math.sin(d.turn) * .7 : d.turn;
    if (!by && dist > .9) { d.x += Math.sin(dir) * speed * dt; d.z += Math.cos(dir) * speed * dt; }
    const hit = by ? null : collide([d.x, .5, d.z], .3);
    if (hit) { d.x = hit.p[0]; d.z = hit.p[2]; }
    d.x = Math.max(a.x - 27, Math.min(a.x + 27, d.x)); d.z = Math.max(a.z - 27, Math.min(a.z + 27, d.z));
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
const modeSign = R.label(2.2, 1), lobbySign = R.label(5, 3, 310), pickSigns = MONSTERS.map(() => R.label(1.3, .55)), voteSigns = MAPS.map(() => R.label(1.6, .8));
const roleSign = R.label(1.7, .85), leaveSign = R.label(1, .5), resultSign = R.label(2.4, 1.2);
modeSign.set(['MONSTER TAG', 'Touch the red button to JOIN']);
leaveSign.set(['LEAVE', 'Back to camp']);
function modeScene(items, labels) {
  const now = performance.now() / 1000, spin = yawQ(Math.sin(now) * .4 + Math.PI);
  items.push([propsMesh, M.trs([0, 0, 0])]);
  if (inMode()) { const i = zoneIndex(me.pos); items.push([roomMeshes[i], M.trs([0, 0, 0])], [roomShadows[i], M.trs([0, 0, 0])]); }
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
    : [game.result || 'MONSTER TAG', `Round starts in ${secs}s`, 'Pick a monster (back)', 'Vote for a map (right side)', 'All pick the same = starts now', 'BE THE MONSTER (left side)', `${game.members.length} playing`]);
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
    const look = monsterLooks[m[1]];
    items.push([look.head, M.trs(robot.p, q, [2.4, 2.4, 2.4])], [look.torso, M.trs(robot.p, q, [2.4, 2.4, 2.4])], [look.spikes, M.trs(robot.p, q, [2.4, 2.4, 2.4])]);
    for (const s of [-1, 1]) { // arms long enough to drag on the ground
      const at = v => V.add(robot.p, Q.rot(q, v)), shoulder = at([s * .48, -.3, 0]), elbow = at([s * .95, -.55, -.05]);
      const reach = at([s * (robot.climbing ? .55 : .95), 0, robot.climbing ? -.6 : -.45]);
      const hand = [reach[0], robot.climbing ? robot.p[1] + .7 + Math.sin(now * 11 + s * 1.6) * .45 : robot.feet + .12 + Math.max(0, Math.sin(now * 8 + s * 1.6)) * .3, reach[2]];
      limb(items, look.limb, shoulder, elbow, .12); limb(items, look.limb, elbow, hand, .1);
      items.push([look.hand, M.trs(hand, q, [2.2, 2.2, 2.2])]);
      if (s === 1) items.push([weaponMeshes[m[1]], M.trs(hand, q, [2, 2, 2])]);
    }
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
  if (team) return warWrist();
  const m = mine();
  if (!inMode() || !m) return null;
  const secs = Math.ceil(timeLeft() / 1000);
  if (game.phase !== 'play' || !m[4]) return ['Monster Tag', `Next: ${secs}s`];
  return [m[3] ? `MONSTER: ${WEAPONS[m[1]]}` : 'SURVIVOR', `${secs}s left`, `${dummies.length || game.members.filter(x => x[4] && !x[3]).length} survivors`];
}
