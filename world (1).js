// Shared game rules. Runs on the server (multiplayer) and in the browser (solo).
(function (root) {
  const TREE_HP = 5, LOGS_PER_TREE = 3, RESPAWN = 20000, MAX_LOGS = 90;
  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  function makeTrees() {
    const r = rng(7), trees = [];
    for (let tries = 0; trees.length < 34 && tries < 4000; tries++) {
      const a = r() * Math.PI * 2, d = 8 + r() * 20;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (x > -15 && x < -6.5 && z > -2 && z < 9) continue; // shop
      if (trees.some(t => Math.hypot(t.x - x, t.z - z) < 3)) continue;
      trees.push({ id: trees.length, x, z, kind: trees.length % 3, hp: TREE_HP, fellAt: 0 });
    }
    return trees;
  }
  class World {
    constructor(emit) { this.emit = emit; this.trees = makeTrees(); this.logs = new Map(); this.nextLog = 1; }
    snapshot() { return { trees: this.trees.map(t => ({ ...t })), logs: [...this.logs.values()] }; }
    addLog(x, z, yaw) {
      if (this.logs.size >= MAX_LOGS) {
        const old = this.logs.keys().next().value;
        this.logs.delete(old); this.emit({ t: 'logGone', id: old });
      }
      const log = { id: this.nextLog++, x, z, yaw };
      this.logs.set(log.id, log); this.emit({ t: 'log', log });
    }
    hit(id, dmg = 1) {
      const t = this.trees[id];
      if (!t || t.hp <= 0) return;
      t.hp = Math.max(0, t.hp - Math.max(1, Math.min(3, dmg | 0))); this.emit({ t: 'tree', id, hp: t.hp });
      if (t.hp > 0) return;
      t.fellAt = Date.now();
      for (let i = 0; i < LOGS_PER_TREE; i++) {
        const a = Math.random() * Math.PI * 2;
        this.addLog(t.x + Math.cos(a) * (0.8 + i * 0.2), t.z + Math.sin(a) * (0.8 + i * 0.2), Math.random() * Math.PI);
      }
    }
    take(id) { if (!this.logs.delete(id)) return false; this.emit({ t: 'logGone', id }); return true; }
    tick() {
      for (const t of this.trees) if (t.hp <= 0 && Date.now() - t.fellAt > RESPAWN) {
        t.hp = TREE_HP; this.emit({ t: 'tree', id: t.id, hp: t.hp });
      }
    }
  }
  World.TREE_HP = TREE_HP;
  if (typeof module !== 'undefined') module.exports = World; else root.World = World;
})(this);
