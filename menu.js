// The developer's mod menu: press B or Y on a controller (M on a keyboard). The server checks every power that affects other people.
const devMenu = { open: false, page: 'main', who: 0, at: [0, 0, 0], yaw: 0, wait: 0, buttons: [] };
const menuLabels = Array.from({ length: 16 }, () => R.label(.27, .085, 320));
const admin = (cmd, extra = {}) => send({ t: 'admin', cmd, ...extra });
const playerName = id => id === myKey() ? 'Me' : names.get(id)?.name || 'Player ' + id;

function toggleMenu() {
  if (!isDev) return;
  devMenu.open = !devMenu.open; devMenu.page = 'main'; devMenu.wait = .3;
  devMenu.yaw = facing(head.localQ);
  devMenu.at = V.add(head.local, Q.rot(yawQ(devMenu.yaw), [0, -.12, -.55]));
  sfx('equip'); menuList();
}
const go = page => () => { devMenu.page = page; };
const toggle = (key, title) => [`${title}: ${cheats[key] ? 'ON' : 'off'}`, () => cheats[key] = !cheats[key], cheats[key]];
function warp(x, z) {
  if (x < 150 && inMode()) leaveMode();
  if (x > 150 && !inMode()) joinMode();
  teleport(x, z);
}
function addCoins(n) { coins += n; save(); note = `+${n} coins`; }
function addApples(n) { apples += n; save(); note = `+${n} apples`; }

// what's on the page: [title, what it does, lit up]
function menuList() {
  const page = devMenu.page, back = ['< Back', go(page === 'player' ? 'players' : 'main')];
  let list;
  if (page === 'main') list = [
    toggle('fly', 'Fly'), toggle('noclip', 'Ghost walls'), toggle('speed', 'Super speed'), toggle('jump', 'Super jump'),
    toggle('invisible', 'Invisible'), ['Level 10', () => { xp = Math.max(xp, 1800); save(); announce(); note = 'You are level 10+'; }],
    ['My coins >', go('coins')], ['My apples >', go('apples')], ['Players >', go('players')], ['Teleport >', go('teleport')], ['Monster round >', go('round')], ['Close', () => devMenu.open = false]];
  else if (page === 'coins') list = [back, ...[100, 1000, 10000].map(n => [`Give me ${n}`, () => addCoins(n)])];
  else if (page === 'apples') list = [back, ...[25, 100, 1000].map(n => [`Give me ${n}`, () => addApples(n)])];
  else if (page === 'teleport') list = [back, ['Camp', () => warp(0, 2)], ['Shops', () => warp(-5, 4)], ['Frost Forest', () => warp(0, -70)],
    ['Dark Forest', () => warp(0, -102)], ['Volcano', () => warp(56, 0)], ['War buttons', () => warp(5, 8)], ['Monster lobby', () => warp(LOBBY.x, LOBBY.z + 6)]];
  else if (page === 'players') list = [back, ...[...others.keys()].slice(0, 13).map(id => [playerName(id) + ' >', () => { devMenu.who = id; devMenu.page = 'player'; }])];
  else if (page === 'player') {
    const id = devMenu.who, o = others.get(id);
    if (!o) list = [back];
    else list = [back, [playerName(id), () => {}, true],
      ['Give 100 coins', () => { admin('gift', { id, n: 100 }); note = 'Sent 100 coins'; }],
      ['Give 1000 coins', () => { admin('gift', { id, n: 1000 }); note = 'Sent 1000 coins'; }],
      ['Give 25 apples', () => { admin('apples', { id, n: 25 }); note = 'Sent 25 apples'; }],
      ['Go to them', () => warp(o.p[0], o.p[2] + .8)], ['Bring to me', () => admin('bring', { id })],
      [names.get(id)?.mod ? 'Remove moderator' : 'Make moderator', () => send({ t: 'mod', name: names.get(id)?.name }), names.get(id)?.mod],
      ['Make monster', () => { admin('it', { id }); note = memberOf(id) ? `${playerName(id)} is the monster` : 'They need to join Be the Monster'; }]];
  } else list = [back, ['Start round now', () => admin('start')], ['End round', () => admin('end')],
    ...game.members.slice(0, 10).map(m => [`Monster: ${playerName(m[0])}`, () => { admin('it', { id: m[0] }); note = `${playerName(m[0])} is the monster`; }, !!m[3]])];
  // two columns, top to bottom
  const rows = Math.ceil(list.length / 2);
  devMenu.buttons = list.map(([title, act, lit], i) => ({ title, act, lit, x: (i % 2 ? .14 : -.14), y: ((rows - 1) / 2 - Math.floor(i / 2)) * .095 }));
}
const menuYaw = () => yawQ(me.yaw + devMenu.yaw);
const menuCentre = () => V.add(me.pos, Q.rot(yawQ(me.yaw), devMenu.at));

function menuUpdate(dt) {
  if (!devMenu.open) return;
  if (!isDev) { devMenu.open = false; return; }
  devMenu.wait -= dt;
  menuList();
  const centre = menuCentre(), q = menuYaw(), right = Q.rot(q, [1, 0, 0]), front = Q.rot(q, [0, 0, 1]);
  for (const h of hands) {
    const d = V.sub(h.p, centre), x = V.dot(d, right), y = d[1], z = V.dot(d, front);
    const i = Math.abs(z) < .07 ? devMenu.buttons.findIndex(b => Math.abs(x - b.x) < .13 && Math.abs(y - b.y) < .044) : -1;
    if (i >= 0 && h.menuAt !== i && devMenu.wait <= 0) {
      sfx('button'); devMenu.buttons[i].act(); devMenu.wait = .35; menuList();
    }
    h.menuAt = i;
  }
}
function menuScene(labels) {
  if (!devMenu.open) return;
  const centre = menuCentre(), q = menuYaw();
  devMenu.buttons.forEach((b, i) => {
    const label = menuLabels[i];
    if (!label) return;
    label.paint(b.title + (b.lit ? '*' : ''), (g, W, H) => {
      g.fillStyle = '#140f1f'; g.fillRect(0, 0, W, H); g.fillStyle = b.lit ? '#2f9e57' : '#4a3a7a'; g.fillRect(8, 8, W - 16, H - 16);
      g.fillStyle = '#fff'; g.font = 'bold ' + Math.round(H * .42) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.title, W / 2, H / 2 + 2, W - 30);
    });
    labels.push([label, M.trs(V.add(centre, Q.rot(q, [b.x, b.y, 0])), q)]);
  });
}

// flying: push the LEFT stick to fly where you're looking (on a keyboard: W A S D and Space)
const flyStick = { x: 0, y: 0, up: 0 };
function fly(dt) {
  hands.forEach(h => { h.anchor = null; h.prevRel = null; });
  const dead = v => Math.abs(v) < .15 ? 0 : v, ahead = -dead(flyStick.y), side = dead(flyStick.x);
  const dir = V.add(V.add(V.mul(Q.rot(head.q, [0, 0, -1]), ahead), V.mul(Q.rot(head.q, [1, 0, 0]), side)), [0, flyStick.up, 0]);
  me.pos = V.add(me.pos, V.mul(dir, (cheats.speed ? 16 : 8) * dt));
  me.vel = [0, 0, 0]; me.history = [];
  if (!cheats.noclip) {
    const h = V.add(me.pos, Q.rot(yawQ(me.yaw), head.local)), c = collide(h, .17);
    if (c) me.pos = V.add(me.pos, V.sub(c.p, h));
    keepInMap(me.pos);
  }
  const floor = inPool(V.add(me.pos, Q.rot(yawQ(me.yaw), head.local))) ? -POND_DEPTH : 0;
  me.pos[1] = Math.max(floor, Math.min(40, me.pos[1]));
}
