// sweeping.js — brushes on the ice: scrubbing / holding SPACE builds sweep
// power, which the physics turns into less friction and straighter curl.
// Owns the visible brush trail and the spray of ice particles.

export class Sweeper {
  constructor() {
    this.power = 0;          // 0..1, how hard the brushes are working
    this.phase = 0;          // broom sway animation
    this.trail = [];         // fading brush-trail points behind the stone
    this.particles = [];
    this.lastMouseX = null;
    this.held = false;
    this.scrubEnergy = 0;
  }

  setHeld(held) { this.held = held; }

  noteMouseScrub(clientX) {
    if (this.lastMouseX !== null) {
      this.scrubEnergy = Math.min(1, this.scrubEnergy + Math.abs(clientX - this.lastMouseX) / 260);
    }
    this.lastMouseX = clientX;
  }

  // AI sweepers judge the stone: sweep when it looks short of the house.
  aiSweepDecision(stone, targetX) {
    if (!stone || !stone.moving) return 0;
    const speed = Math.hypot(stone.vx, stone.vy);
    const reach = stone.x + (speed * speed) / (2 * 1.15);
    return reach < targetX - 0.4 ? 0.92 : 0.12;
  }

  update(dt, stone, externalPower) {
    const wanted = externalPower !== undefined
      ? externalPower
      : Math.max(this.held ? 1 : 0, this.scrubEnergy);
    this.power += (wanted - this.power) * Math.min(1, dt * 9);
    this.scrubEnergy = Math.max(0, this.scrubEnergy - dt * 2.6);
    if (stone && stone.moving && this.power > 0.18) {
      this.phase += dt * 17;
      this.trail.push({ x: stone.x + 0.34, y: stone.y, life: 1 });
      if (this.trail.length > 90) this.trail.shift();
      for (let i = 0; i < 3; i++) {
        this.particles.push({
          x: stone.x + 0.3 + (Math.random() - 0.5) * 0.3,
          y: stone.y + (Math.random() - 0.5) * 0.55,
          vx: 0.6 + Math.random(), vy: (Math.random() - 0.5) * 1.6,
          life: 0.9, size: 1 + Math.random() * 2.2,
        });
      }
    }
    for (const point of this.trail) point.life -= dt * 0.22;
    this.trail = this.trail.filter((p) => p.life > 0.04);
    for (const particle of this.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt * 1.7;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    return this.power;
  }

  // Pre-lay a believable brush trail for demo / attract states: the swept
  // path a stone took curling into the house.
  layDemoTrail(fromX, fromY, toX, toY, bend) {
    this.trail = [];
    for (let i = 0; i <= 42; i++) {
      const t = i / 42;
      const x = fromX + (toX - fromX) * t;
      const y = fromY + (toY - fromY) * t + Math.sin(t * Math.PI) * bend;
      this.trail.push({ x, y, life: 0.35 + t * 0.65 });
    }
    this.phase = 2.2;
    this.power = 0.9;
  }

  clearTrail() { this.trail = []; this.particles = []; this.power = 0; }
}
