// Shared game rules. Runs on the server (multiplayer) and in the browser (solo).
(function (root) {
  const LOGS_PER_TREE = 3, RESPAWN = 20000, MAX_LOGS = 150, GOLD_CHANCE = 1 / 10, GOLD_BONUS = 10;
  const MAP = { camp: 50, frostZ: -72, frost: 26, level: 5, darkZ: -122, dark: 30, darkLevel: 10, volcX: 78, volc: 30 };
  const CAVE_X = MAP.volcX + 26, DRAG_MS = 4000; // the lava crawler's cave
  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  function makeTrees() {
    const r = rng(7), trees = [];
    const fill = (count, pick, kind, hp, logValue) => {
      for (let tries = 0, n = 0; n < count && tries < 9000; tries++) {
        const [x, z] = pick();
        if (x > -18 && x < -6.5 && z > -5 && z < 9) continue;
        if (Math.hypot(x - 17, z + 15) < 7) continue; // the pond // shop and mirror
        if (x > 6.5 && x < 15 && z > -4 && z < 10) continue; // hat shop
        if (trees.some(t => Math.hypot(t.x - x, t.z - z) < 3.2)) continue;
        trees.push({ id: trees.length, x, z, kind: kind(), hp, max: hp, logValue, fellAt: 0 }); n++;
      }
    };
    const disc = (cz, min, max) => () => {
      const a = r() * Math.PI * 2, d = Math.sqrt(min * min + r() * (max * max - min * min));
      return [Math.cos(a) * d, cz + Math.sin(a) * d];
    };
    fill(90, disc(0, 8, 46), () => trees.length % 3, 12, 5);
    fill(24, disc(MAP.frostZ, 0, 22), () => 3, 20, 15);
    fill(30, disc(MAP.darkZ, 0, 27), () => 4, 24, 20);
    // ember trees round the volcano, leaving the lava pools and the way to the cave clear
    const pools = [[66, 13], [74, -15], [88, 14], [92, -11], [63, -8], [80, 22]];
    fill(22, () => {
      for (;;) {
        const [x, z] = disc(0, 0, MAP.volc - 3)(), at = x + MAP.volcX;
        if (at > 55 && at < 100 && Math.abs(z) > 4.5 && !pools.some(p => Math.hypot(p[0] - at, p[1] - z) < 4.5)) return [at, z];
      }
    }, () => 5, 28, 25);
    return trees;
  }
  class World {
    constructor(emit) { this.emit = emit; this.trees = makeTrees(); this.trees.forEach(t => t.gold = Math.random() < GOLD_CHANCE); this.logs = new Map(); this.nextLog = 1; this.beast = { x: 0, z: MAP.darkZ - 10, target: null, rest: 0, way: null, pause: 0 }; this.crawler = { x: CAVE_X - 8, z: 0, target: null, rest: 0, way: null, drag: null }; }
    snapshot() { return { trees: this.trees.map(t => ({ ...t })), logs: [...this.logs.values()] }; }
    addLog(x, z, yaw, v = 5) {
      if (this.logs.size >= MAX_LOGS) {
        const old = this.logs.keys().next().value;
        this.logs.delete(old); this.emit({ t: 'logGone', id: old });
      }
      const log = { id: this.nextLog++, x, z, yaw, v };
      this.logs.set(log.id, log); this.emit({ t: 'log', log });
    }
    hit(id, dmg = 1) {
      const t = this.trees[id];
      if (!t || t.hp <= 0) return;
      t.hp = Math.max(0, t.hp - Math.max(1, Math.min(5, dmg | 0))); this.emit({ t: 'tree', id, hp: t.hp });
      if (t.hp > 0) return;
      t.fellAt = Date.now();
      for (let i = 0; i < LOGS_PER_TREE; i++) {
        const a = Math.random() * Math.PI * 2;
        this.addLog(t.x + Math.cos(a) * (0.8 + i * 0.2), t.z + Math.sin(a) * (0.8 + i * 0.2), Math.random() * Math.PI, t.gold ? -(t.logValue + GOLD_BONUS) : t.logValue);
      }
    }
    // the beast only lives in the Dark Forest: it wanders until someone comes close, chases, and gives up if they get away
    stepBeast(dt, players) {
      const b = this.beast, now = Date.now();
      const dist = p => Math.hypot(p.x - b.x, p.z - b.z);
      const near = now < b.rest ? null : players.filter(p => p.z < -98 && Math.hypot(p.x, p.z - MAP.darkZ) < MAP.dark && dist(p) < (p.id === b.target ? 17 : 10))
        .sort((a, c) => dist(a) - dist(c))[0];
      if (!near && b.target !== null) { b.way = null; b.pause = now + 2000; } // lost them: stop, sniff, wander off
      b.target = near ? near.id : null;
      if (!near && (!b.way || dist(b.way) < .6)) {
        const a = Math.random() * 6.283, r = 5 + Math.random() * (MAP.dark - 9);
        if (b.way) b.pause = now + 1000 + Math.random() * 2500;
        b.way = { x: Math.cos(a) * r, z: Math.min(-101, MAP.darkZ + Math.sin(a) * r) };
      }
      const goal = near || b.way, d = dist(goal), moving = near || now >= b.pause;
      const step = moving ? Math.min(d, (near ? 2.6 : 1.3) * dt) : 0;
      if (d > .05) { b.x += (goal.x - b.x) / d * step; b.z += (goal.z - b.z) / d * step; }
      const out = Math.hypot(b.x, b.z - MAP.darkZ), max = MAP.dark - 2;
      if (out > max) { b.x *= max / out; b.z = MAP.darkZ + (b.z - MAP.darkZ) * max / out; }
      b.z = Math.min(b.z, -99);
      this.emit({ t: 'beast', x: +b.x.toFixed(2), z: +b.z.toFixed(2), c: near ? 1 : 0, w: step > 0 ? 1 : 0 });
      if (near && dist(near) < 1.3) { b.rest = now + 5000; b.target = null; b.way = null; b.pause = now + 3000; this.emit({ t: 'caught', id: near.id }); }
    }
    // the lava crawler guards the volcano; whoever it catches gets dragged into its cave
    stepCrawler(dt, players) {
      const c = this.crawler, now = Date.now();
      const send = (chase, moving) => this.emit({ t: 'crawler', x: +c.x.toFixed(2), z: +c.z.toFixed(2), c: chase, w: moving, d: c.drag ? c.drag.id : null });
      if (c.drag) {
        const k = Math.min(1, (now - c.drag.at) / DRAG_MS), [fx, fz] = c.drag.from, dx = CAVE_X - fx, dz = -fz, len = Math.hypot(dx, dz) || 1;
        c.x = fx + dx * k + dx / len * 1.5; c.z = fz + dz * k + dz / len * 1.5;
        send(0, 1);
        if (k >= 1) { c.drag = null; c.x = CAVE_X; c.z = 0; c.rest = now + 6000; c.way = null; }
        return;
      }
      const dist = p => Math.hypot(p.x - c.x, p.z - c.z);
      const near = now < c.rest ? null : players.filter(p => Math.hypot(p.x - MAP.volcX, p.z) < MAP.volc + 1 && Math.hypot(p.x, p.z) > MAP.camp && !(p.y > 3.5) && dist(p) < (p.id === c.target ? 18 : 11))
        .sort((a, b) => dist(a) - dist(b))[0];
      c.target = near ? near.id : null;
      if (!near && (!c.way || dist(c.way) < .8)) {
        const a = Math.random() * 6.283, r = 4 + Math.random() * (MAP.volc - 10);
        c.way = { x: Math.max(58, MAP.volcX + Math.cos(a) * r), z: Math.sin(a) * r };
      }
      const goal = near || c.way, d = dist(goal), step = now < c.rest ? 0 : Math.min(d, (near ? 3.1 : 1.2) * dt);
      if (d > .05) { c.x += (goal.x - c.x) / d * step; c.z += (goal.z - c.z) / d * step; }
      const out = Math.hypot(c.x - MAP.volcX, c.z), max = MAP.volc - 1;
      if (out > max) { c.x = MAP.volcX + (c.x - MAP.volcX) * max / out; c.z *= max / out; }
      const camp = Math.hypot(c.x, c.z); // it never comes into camp
      if (camp < MAP.camp + 1.5) { c.x *= (MAP.camp + 1.5) / camp; c.z *= (MAP.camp + 1.5) / camp; }
      send(near ? 1 : 0, step > 0 ? 1 : 0);
      if (near && dist(near) < 1.5) { c.drag = { id: near.id, at: now, from: [near.x, near.z] }; c.target = null; this.emit({ t: 'dragged', id: near.id, x: near.x, z: near.z }); }
    }
    take(id) { if (!this.logs.delete(id)) return false; this.emit({ t: 'logGone', id }); return true; }
    tick() {
      for (const t of this.trees) if (t.hp <= 0 && Date.now() - t.fellAt > RESPAWN) {
        t.hp = t.max; t.gold = Math.random() < GOLD_CHANCE; this.emit({ t: 'tree', id: t.id, hp: t.hp, gold: t.gold });
      }
    }
  }
  World.MAP = MAP;
  if (typeof module !== 'undefined') module.exports = World; else root.World = World;
})(this);

// ---------- Monster Tag rules (server, and browser when offline) ----------
(function (root) {
  const VOTE_MS = 30000, PLAY_MS = 120000, HEAD_START = 5000;
  class MonsterGame {
    constructor(emit) { this.emit = emit; this.members = new Map(); this.phase = 'idle'; this.ends = 0; this.map = 0; this.result = ''; }
    state() {
      const now = Date.now();
      return { t: 'game', phase: this.phase, left: Math.max(0, this.ends - now), freeze: Math.max(0, (this.freezeUntil || 0) - now), map: this.map, result: this.result,
        members: [...this.members].map(([id, m]) => [id, m.monster, m.vote, m.it ? 1 : 0, m.playing ? 1 : 0, m.wants ? 1 : 0]) };
    }
    changed() { this.emit(this.state()); }
    join(id) {
      if (this.members.has(id)) return;
      this.members.set(id, { monster: 0, vote: -1, it: false, playing: false, wants: false });
      if (this.phase === 'idle') this.startVote();
      this.agree(); this.changed();
    }
    leave(id) {
      if (!this.members.delete(id)) return;
      if (!this.members.size) { this.phase = 'idle'; this.result = ''; }
      else if (this.phase === 'play') this.check();
      this.agree(); this.changed();
    }
    pick(id, monster) { const m = this.members.get(id); if (m && monster >= 0 && monster < 4) { m.monster = monster | 0; this.changed(); } }
    vote(id, map) { const m = this.members.get(id); if (m && this.phase === 'vote' && map >= 0 && map < 3) { m.vote = map | 0; this.agree(); this.changed(); } }
    // if everyone has voted for the same map, start after a 3 second countdown
    agree() {
      if (this.phase !== 'vote') return;
      const votes = [...this.members.values()].map(m => m.vote), same = votes.length > 0 && votes[0] >= 0 && votes.every(v => v === votes[0]);
      this.ends = same ? Math.min(this.ends, Date.now() + 3000) : this.voteEnds;
    }
    role(id) { const m = this.members.get(id); if (m) { m.wants = !m.wants; this.changed(); } }
    startVote() {
      this.phase = 'vote'; this.ends = this.voteEnds = Date.now() + VOTE_MS;
      for (const m of this.members.values()) { m.vote = -1; m.it = m.playing = false; }
    }
    choose(id) {
      const m = this.members.get(id);
      if (!m) return;
      if (this.phase !== 'play') { this.chosen = id; return; }
      for (const o of this.members.values()) o.it = false;
      m.it = m.playing = true;
      if (this.members.size > 1) this.check();
      this.changed();
    }
    forceStart() { if (this.phase === 'vote') { this.ends = 0; this.tick(); } }
    forceEnd() { if (this.phase === 'play') { this.finish('Round ended'); this.changed(); } }
    startPlay() {
      const counts = [0, 0, 0];
      for (const m of this.members.values()) if (m.vote >= 0) counts[m.vote]++;
      const best = [0, 1, 2].filter(i => counts[i] === Math.max(...counts));
      this.map = best[Math.floor(Math.random() * best.length)];
      this.phase = 'play'; this.result = ''; this.ends = Date.now() + PLAY_MS; this.freezeUntil = Date.now() + HEAD_START;
      const all = [...this.members.values()];
      all.forEach(m => { m.playing = true; m.it = false; });
      const wanting = all.filter(m => m.wants), pool = wanting.length ? wanting : all;
      // alone: you're the monster only if you asked to be, otherwise a robot monster chases you
      const chosen = this.members.get(this.chosen); this.chosen = null; // picked by the developer for this round
      if (chosen) chosen.it = true;
      else if (all.length > 1 || wanting.length) pool[Math.floor(Math.random() * pool.length)].it = true;
    }
    canHunt(by, target) {
      const a = this.members.get(by), b = this.members.get(target);
      return this.phase === 'play' && Date.now() >= this.freezeUntil && !!a && a.it && !!b && b.playing && !b.it;
    }
    tag(by, target, part) {
      const a = this.members.get(by), b = this.members.get(target);
      if (this.phase !== 'play' || Date.now() < this.freezeUntil || !a || !a.it || !b || !b.playing || b.it) return;
      this.emit({ t: 'pop', id: target, part: part === 'head' ? 'head' : 'body' }); b.playing = false; this.check(); this.changed();
    }
    soloOver(id) { // the client ran the robot (or the practice monkeys) and the round is over
      if (this.phase === 'play' && this.members.size && [...this.members.values()].filter(m => m.playing).length === 1 && this.members.get(id)?.playing)
        { this.finish(this.members.get(id).it ? 'You got them all!' : 'The monster caught you!'); this.changed(); }
    }
    check() {
      const playing = [...this.members.values()].filter(m => m.playing);
      if (!playing.length) return this.finish('');
      if (playing.every(m => m.it)) return this.finish('Monsters win!');
      if (playing.length > 1 && !playing.some(m => m.it)) playing[Math.floor(Math.random() * playing.length)].it = true;
    }
    finish(result) { this.result = result; this.startVote(); }
    tick() {
      if (this.phase === 'idle' || Date.now() < this.ends) return;
      if (this.phase === 'vote') this.startPlay(); else this.finish('Survivors win!');
      this.changed();
    }
  }
  if (typeof module !== 'undefined') module.exports.MonsterGame = MonsterGame; else root.MonsterGame = MonsterGame;
})(this);

// ---------- War rules: Team Monkeys against Team Monsters ----------
(function (root) {
  const GOAL = 30, HP = 100;
  // damage and the shortest time between hits, per weapon
  const GUNS = { banana: [20, 180], coconut: [60, 900], splat: [12, 700], sniper: [80, 1200], shell: [90, 1500], ram: [100, 800] };
  const HOMES = [[-12, 438], [12, 362], [12, 438], [-12, 362]]; // two buggies, then two tanks
  class WarGame {
    constructor(emit) { this.emit = emit; this.members = new Map(); this.reset(); }
    reset() { this.score = [0, 0]; this.seats = [0, 0, 0, 0]; this.veh = HOMES.map(([x, z]) => [x, z, z > 400 ? 0 : 3.1416]); this.taken = [false, false, false, false]; }
    state() { return { t: 'war', members: [...this.members].map(([id, m]) => [id, m.team, m.hp]), score: this.score, seats: this.seats.map((id, i) => this.taken[i] ? id : null), veh: this.veh }; }
    changed() { this.emit(this.state()); }
    join(id, team) { if (team !== 1 && team !== 2) return; this.free(id); this.members.set(id, { team, hp: HP, safe: Date.now() + 2500, last: {} }); this.changed(); }
    leave(id) { if (!this.members.has(id)) return; this.free(id); this.members.delete(id); if (!this.members.size) this.reset(); this.changed(); }
    free(id) { this.seats.forEach((s, i) => { if (this.taken[i] && s === id) this.taken[i] = false; }); }
    seat(id, i) {
      if (!this.members.has(id)) return;
      this.free(id);
      if (i >= 0 && i < 4 && !this.taken[i]) { this.taken[i] = true; this.seats[i] = id; }
      this.changed();
    }
    drive(id, i, x, z, yaw) {
      if (!this.taken[i] || this.seats[i] !== id) return;
      this.veh[i] = [Math.max(-40, Math.min(40, x)), Math.max(346, Math.min(454, z)), yaw];
      this.emit({ t: 'veh', i, v: this.veh[i] });
    }
    seatOf(id) { return this.taken.findIndex((t, i) => t && this.seats[i] === id); }
    hit(by, id, gun, n = 1) {
      const a = this.members.get(by), b = this.members.get(id), g = GUNS[gun], now = Date.now();
      if (!a || !b || !g || a.team === b.team || now < b.safe || now - (a.last[gun + id] || 0) < g[1]) return;
      const mine = this.seatOf(by);
      if (gun === 'shell' && mine < 2 || gun === 'ram' && mine < 0) return;
      a.last[gun + id] = now;
      this.damage(id, g[0] * Math.max(1, Math.min(6, n | 0)), a.team, by);
    }
    damage(id, dmg, team, by) {
      const b = this.members.get(id), seat = this.seatOf(id);
      b.hp -= Math.round(dmg * (seat < 0 ? 1 : seat < 2 ? .7 : .35)); // vehicles protect you
      if (b.hp <= 0) {
        this.free(id); b.hp = HP; b.safe = Date.now() + 2500;
        this.emit({ t: 'splat', id, by }); this.point(team);
      }
      this.changed();
    }
    // computer players are run by the game of whoever they are fighting
    ouch(id, dmg) { const b = this.members.get(id); if (b && Date.now() >= b.safe) this.damage(id, Math.max(1, Math.min(25, dmg | 0)), 3 - b.team, null); }
    botDown(id) { const m = this.members.get(id); if (m && Date.now() - (m.lastBot || 0) > 500) { m.lastBot = Date.now(); this.point(m.team); this.changed(); } }
    point(team) {
      if (++this.score[team - 1] < GOAL) return;
      this.emit({ t: 'warwin', team }); this.score = [0, 0];
    }
  }
  WarGame.HOMES = HOMES;
  if (typeof module !== 'undefined') module.exports.WarGame = WarGame; else root.WarGame = WarGame;
})(this);
