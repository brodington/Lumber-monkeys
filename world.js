// Shared game rules. Runs on the server (multiplayer) and in the browser (solo).
(function (root) {
  const LOGS_PER_TREE = 3, RESPAWN = 20000, MAX_LOGS = 150, GOLD_CHANCE = 1 / 10, GOLD_BONUS = 10;
  const MAP = { camp: 50, frostZ: -72, frost: 26, level: 5 };
  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  function makeTrees() {
    const r = rng(7), trees = [];
    const fill = (count, pick, kind, hp, logValue) => {
      for (let tries = 0, n = 0; n < count && tries < 9000; tries++) {
        const [x, z] = pick();
        if (x > -15 && x < -6.5 && z > -5 && z < 9) continue; // shop and mirror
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
    return trees;
  }
  class World {
    constructor(emit) { this.emit = emit; this.trees = makeTrees(); this.trees.forEach(t => t.gold = Math.random() < GOLD_CHANCE); this.logs = new Map(); this.nextLog = 1; }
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
