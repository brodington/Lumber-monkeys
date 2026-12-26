// Run with: node server.js   (no npm install needed)
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const World = require('./world.js'), { MonsterGame } = World;
const { WarGame } = require('./world.js');
const DEV_CODE = (process.env.DEV_CODE || '').trim().toUpperCase(); // secret, set on your host
const PORT = process.env.PORT || 3000;
const FILES = { '/': 'index.html', '/index.html': 'index.html', '/game.js': 'game.js', '/engine.js': 'engine.js', '/world.js': 'world.js', '/mode.js': 'mode.js', '/extras.js': 'extras.js', '/scenery.js': 'scenery.js', '/sound.js': 'sound.js', '/menu.js': 'menu.js', '/volcano.js': 'volcano.js', '/war.js': 'war.js' };
const mods = new Set(); // moderators' private device ids, kept until the server restarts
const rooms = new Map(), boards = new Map(); // leaderboards last until the server restarts
function sendBoard(room) {
  const rows = [...room.board].map(([name, xp]) => ({ name, xp })).sort((a, b) => b.xp - a.xp).slice(0, 6);
  const list = [...room.players.values()].filter(p => p.name).map(p => [p.id, p.name, mods.has(p.uid) ? 1 : 0]);
  rows.forEach(r => r.mod = list.some(p => p[1] === r.name && p[2]));
  room.players.forEach(p => send(p, { t: 'names', list }));
  room.players.forEach(p => send(p, { t: 'board', rows }));
}

const server = http.createServer((req, res) => {
  const file = FILES[req.url.split('?')[0]];
  if (!file) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  fs.createReadStream(path.join(__dirname, file)).pipe(res);
});

function frame(data, op = 1) {
  const n = data.length;
  const head = n < 126 ? Buffer.from([128 | op, n])
    : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255])
    : Buffer.concat([Buffer.from([128 | op, 127, 0, 0, 0, 0]), Buffer.from([n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255])]);
  return Buffer.concat([head, data]);
}
const send = (p, msg) => { if (!p.socket.destroyed) p.socket.write(frame(Buffer.from(JSON.stringify(msg)))); };

const MAX_PLAYERS = 20;
// pick any public lobby with space; make a new one only when they're all full
function publicRoom() {
  const open = [...rooms].filter(([code, r]) => code.startsWith('public-') && r.players.size < MAX_PLAYERS).map(([code]) => code);
  if (open.length) return open[Math.floor(Math.random() * open.length)];
  let n = 1;
  while (rooms.has('public-' + n)) n++;
  return 'public-' + n;
}
function getRoom(code) {
  let room = rooms.get(code);
  if (!room) {
    if (!boards.has(code) && boards.size < 500) boards.set(code, new Map());
    room = { players: new Map(), nextId: 1, board: boards.get(code) || new Map() };
    room.world = new World(msg => room.players.forEach(p => send(p, msg)));
    room.game = new MonsterGame(msg => room.players.forEach(p => send(p, msg)));
    room.war = new WarGame(msg => room.players.forEach(p => send(p, msg)));
    rooms.set(code, room);
  }
  return room;
}

function warMessage(room, me, m) {
  const war = room.war, num = v => Number.isFinite(v), vec = v => Array.isArray(v) && v.length === 3 && v.every(num);
  if (m.op === 'join') war.join(me.id, m.team);
  else if (m.op === 'leave') war.leave(me.id);
  else if (m.op === 'seat' && Number.isInteger(m.i)) war.seat(me.id, m.i);
  else if (m.op === 'drive' && [0, 1, 2, 3].includes(m.i) && num(m.x) && num(m.z) && num(m.yaw)) war.drive(me.id, m.i, m.x, m.z, m.yaw);
  else if (m.op === 'hit' && Number.isInteger(m.id) && typeof m.gun === 'string') war.hit(me.id, m.id, m.gun, m.n);
  else if (m.op === 'ouch' && num(m.dmg)) war.ouch(me.id, m.dmg);
  else if (m.op === 'botDown') war.botDown(me.id);
  else if (m.op === 'shot' && war.members.has(me.id) && vec(m.o) && vec(m.d) && typeof m.gun === 'string' && Date.now() - (me.lastShot || 0) > 100) {
    me.lastShot = Date.now();
    room.players.forEach(p => { if (p !== me) send(p, { t: 'shot', id: me.id, gun: m.gun, o: m.o, d: m.d }); });
  }
}

function onMessage(room, me, m) {
  if (m.t === 'me' && typeof m.name === 'string' && Number.isFinite(m.xp)) {
    const name = m.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 14);
    if (name && (room.board.has(name) || room.board.size < 200)) {
      if (me.name && me.name !== name) room.board.delete(me.name); // renamed
      me.name = name;
      if (typeof m.uid === 'string' && m.uid.length > 8 && m.uid.length < 40) me.uid = m.uid;
      send(me, { t: 'staff', mod: mods.has(me.uid) });
      room.board.set(name, Math.max(room.board.get(name) || 0, Math.min(1e7, Math.floor(m.xp))));
      sendBoard(room);
    }
  } else if (m.t === 'pose' && Array.isArray(m.p) && m.p.length === 28 && m.p.every(Number.isFinite)) {
    m.p[25] = !m.p[25] ? 0 : me.dev ? 2 : mods.has(me.uid) ? 1 : 0; // only the server decides who is staff
    if (m.p[23] === -1 && !me.dev) m.p[23] = 0; // only the developer can turn invisible
    me.pose = m.p;
    room.players.forEach(p => { if (p !== me) send(p, { t: 'pose', id: me.id, p: m.p }); });
  } else if (m.t === 'dev' && typeof m.code === 'string') {
    if (Date.now() - (me.lastTry || 0) < 2000) return;
    me.lastTry = Date.now();
    me.dev = !!DEV_CODE && m.code.trim().toUpperCase() === DEV_CODE;
    send(me, { t: 'dev', ok: me.dev, set: !!DEV_CODE });
  } else if (m.t === 'admin') {
    if (!me.dev) return;
    const other = room.players.get(m.id);
    if (m.cmd === 'gift' && other && Number.isInteger(m.n)) send(other, { t: 'gift', coins: Math.max(1, Math.min(100000, m.n)) });
    else if (m.cmd === 'apples' && other && Number.isInteger(m.n)) send(other, { t: 'gift', apples: Math.max(1, Math.min(10000, m.n)) });
    else if (m.cmd === 'bring' && other && me.pose) send(other, { t: 'goto', p: [me.pose[0], me.pose[2] + .8] });
    else if (m.cmd === 'it') room.game.choose(m.id);
    else if (m.cmd === 'start') room.game.forceStart();
    else if (m.cmd === 'end') room.game.forceEnd();
  } else if (m.t === 'mod' && typeof m.name === 'string') {
    if (!me.dev) return;
    room.players.forEach(p => {
      if (p === me || p.name !== m.name || !p.uid) return;
      if (!mods.delete(p.uid)) mods.add(p.uid);
      send(p, { t: 'staff', mod: mods.has(p.uid) });
    });
    sendBoard(room);
  } else if (m.t === 'hold' && Number.isInteger(m.id)) {
    const other = room.players.get(m.id);
    if (!other) return;
    let neck = -1;
    if (!m.on) {
      if (other.heldBy !== me.id) return;
      other.heldBy = 0; send(other, { t: 'held', by: 0 });
    } else {
      if (!room.game.canHunt(me.id, m.id)) return;
      other.heldBy = me.id; neck = m.neck === 0 || m.neck === 1 ? m.neck : -1;
      send(other, { t: 'held', by: me.id, hand: m.hand ? 1 : 0 });
    }
    room.players.forEach(p => { if (p !== me) send(p, { t: 'stretch', id: m.id, by: me.id, neck }); });
  } else if (m.t === 'mode') { if (m.join) room.game.join(me.id); else room.game.leave(me.id);
  } else if (m.t === 'pick' && Number.isInteger(m.monster)) { room.game.pick(me.id, m.monster);
  } else if (m.t === 'vote' && Number.isInteger(m.map)) { room.game.vote(me.id, m.map);
  } else if (m.t === 'robot') { room.game.soloOver(me.id);
  } else if (m.t === 'role') { room.game.role(me.id);
  } else if (m.t === 'war') { warMessage(room, me, m);
  } else if (m.t === 'tag' && Number.isInteger(m.id)) {
    const other = room.players.get(m.id);
    if (other?.pose && me.pose && Math.hypot(other.pose[0] - me.pose[0], other.pose[1] - me.pose[1], other.pose[2] - me.pose[2]) < 4) room.game.tag(me.id, m.id, m.part);
  } else if (m.t === 'hit' && Number.isInteger(m.id)) {
    if (Date.now() - me.lastHit < 250) return;
    me.lastHit = Date.now(); room.world.hit(m.id, m.d);
  } else if (m.t === 'take' && Number.isInteger(m.id)) {
    if (room.world.take(m.id) && ++me.held) send(me, { t: 'got', id: m.id });
  } else if (m.t === 'drop' && Number.isFinite(m.x) && Number.isFinite(m.z) && me.held > 0) {
    me.held--; const clamp = v => Math.max(-110, Math.min(110, v));
    room.world.addLog(clamp(m.x), clamp(m.z), 0, [15, 20, 25, -15, -25, -30, -35].includes(m.v) ? m.v : 5);
  }
}

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) return socket.destroy();
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  const asked = (new URL(req.url, 'http://x').searchParams.get('room') || 'public').slice(0, 16);
  const code = asked === 'public' ? publicRoom() : asked;
  const room = getRoom(code);
  if (room.players.size >= MAX_PLAYERS) return socket.end(frame(Buffer.alloc(0), 8));
  const me = { id: room.nextId++, socket, lastHit: 0, held: 0 };
  room.players.set(me.id, me);
  send(me, { t: 'welcome', id: me.id, room: code, ...room.world.snapshot() });
  send(me, room.game.state());
  send(me, room.war.state());
  let buf = Buffer.alloc(0);
  socket.on('data', d => {
    buf = Buffer.concat([buf, d]);
    while (buf.length >= 2) {
      const op = buf[0] & 15, masked = buf[1] & 128;
      let len = buf[1] & 127, at = 2;
      if (len === 127) return socket.destroy(); // huge frames are never valid here
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); at = 4; }
      if (!masked || len > 4096) return socket.destroy();
      if (buf.length < at + 4 + len) return;
      const mask = buf.subarray(at, at + 4), body = Buffer.from(buf.subarray(at + 4, at + 4 + len));
      for (let i = 0; i < body.length; i++) body[i] ^= mask[i % 4];
      buf = buf.subarray(at + 4 + len);
      if (op === 8) return socket.end(frame(Buffer.alloc(0), 8));
      if (op === 9) socket.write(frame(body, 10));
      if (op === 1) { try { onMessage(room, me, JSON.parse(body)); } catch {} }
    }
  });
  socket.on('error', () => socket.destroy());
  socket.on('close', () => {
    room.players.delete(me.id);
    room.game.leave(me.id);
    room.war.leave(me.id);
    room.players.forEach(p => send(p, { t: 'left', id: me.id }));
    sendBoard(room);
    if (!room.players.size) rooms.delete(code);
  });
});

setInterval(() => rooms.forEach(r => r.world.tick()), 1000);
setInterval(() => rooms.forEach(r => r.game.tick()), 500);
setInterval(() => rooms.forEach(r => r.world.stepBeast(.1, [...r.players.values()].filter(p => p.pose).map(p => ({ id: p.id, x: p.pose[0], z: p.pose[2] })))), 100);
setInterval(() => rooms.forEach(r => r.world.stepCrawler(.1, [...r.players.values()].filter(p => p.pose).map(p => ({ id: p.id, x: p.pose[0], y: p.pose[1], z: p.pose[2] })))), 100);
server.listen(PORT, () => console.log('Lumber Monkeys running on http://localhost:' + PORT));
