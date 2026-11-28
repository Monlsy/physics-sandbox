// The verlet physics engine: particles and sticks, no rigid bodies. A particle is a point with
// a previous position (its velocity is the difference); a stick holds two particles at a rest
// length. Each step integrates, relaxes the sticks several times, then collides with the ground,
// the walls and other particles. Structures built from sticks bend, wobble and collapse the way
// real ones do, which is the whole point of a sandbox.
import { FIELD, PHYSICS } from './config.js';

export function createPhysics() {
  const particles = [];
  const sticks = [];
  // Optional gap in the floor: {x0, x1} — particles above it fall through.
  const phys = { gap: null };
  for (let i = 0; i < PHYSICS.maxParticles; i += 1) {
    particles.push({ active: false, x: 0, y: 0, px: 0, py: 0, pinned: false, radius: PHYSICS.particleRadius, mass: 1, kind: 'dot' });
  }
  for (let i = 0; i < PHYSICS.maxSticks; i += 1) {
    sticks.push({ active: false, a: null, b: null, rest: 0, stiffness: 1, kind: 'beam' });
  }

  function freeParticle() {
    for (const p of particles) if (!p.active) return p;
    return null;
  }
  function freeStick() {
    for (const s of sticks) if (!s.active) return s;
    return null;
  }

  function addParticle(x, y, opts = {}) {
    const p = freeParticle();
    if (!p) return null;
    p.active = true;
    p.x = x; p.y = y; p.px = x; p.py = y;
    p.pinned = !!opts.pinned;
    p.radius = opts.radius ?? PHYSICS.particleRadius;
    p.mass = opts.mass ?? 1;
    p.kind = opts.kind ?? 'dot';
    return p;
  }

  function addStick(a, b, opts = {}) {
    if (!a || !b) return null;
    const s = freeStick();
    if (!s) return null;
    s.active = true;
    s.a = a; s.b = b;
    s.rest = opts.rest ?? Math.hypot(b.x - a.x, b.y - a.y);
    s.stiffness = opts.stiffness ?? 1;
    s.kind = opts.kind ?? 'beam';
    return s;
  }

  function removeParticle(p) {
    p.active = false;
    for (const s of sticks) {
      if (s.active && (s.a === p || s.b === p)) s.active = false;
    }
  }

  function clearAll() {
    for (const p of particles) p.active = false;
    for (const s of sticks) s.active = false;
  }

  function step(dt) {
    const g = PHYSICS.gravity * dt * dt;
    // Integrate: velocity is (pos - prev), damped, plus gravity.
    for (const p of particles) {
      if (!p.active || p.pinned) continue;
      const vx = (p.x - p.px) * PHYSICS.damping;
      const vy = (p.y - p.py) * PHYSICS.damping;
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + g;
    }
    // Relax sticks.
    for (let iter = 0; iter < PHYSICS.iterations; iter += 1) {
      for (const s of sticks) {
        if (!s.active) continue;
        const a = s.a, b = s.b;
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - s.rest) / dist;
        const k = s.stiffness * 0.5;
        const wa = a.pinned ? 0 : 1 / a.mass;
        const wb = b.pinned ? 0 : 1 / b.mass;
        const sum = wa + wb;
        if (sum === 0) continue;
        const ox = dx * diff * k, oy = dy * diff * k;
        a.x += ox * (wa / sum);
        a.y += oy * (wa / sum);
        b.x -= ox * (wb / sum);
        b.y -= oy * (wb / sum);
      }
    }
    // Collide with the ground and walls (the floor has a gap when one is set).
    for (const p of particles) {
      if (!p.active || p.pinned) continue;
      const r = p.radius;
      const overGap = phys.gap && p.x > phys.gap.x0 && p.x < phys.gap.x1;
      if (!overGap && p.y > FIELD.groundY - r) {
        p.y = FIELD.groundY - r;
        p.px += (p.x - p.px) * PHYSICS.groundFriction;
      }
      if (p.x < r) { p.x = r; }
      if (p.x > FIELD.width - r) { p.x = FIELD.width - r; }
      if (p.y < r) { p.y = r; }
    }
    // Particle-particle: push overlapping circles apart.
    const act = [];
    for (const p of particles) if (p.active) act.push(p);
    for (let i = 0; i < act.length; i += 1) {
      for (let j = i + 1; j < act.length; j += 1) {
        const a = act[i], b = act[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const dist = Math.sqrt(d2);
        const push = (min - dist) / dist * 0.5;
        const wa = a.pinned ? 0 : 1, wb = b.pinned ? 0 : 1;
        const sum = wa + wb;
        if (sum === 0) continue;
        a.x -= dx * push * (wa / sum);
        a.y -= dy * push * (wa / sum);
        b.x += dx * push * (wb / sum);
        b.y += dy * push * (wb / sum);
      }
    }
  }

  /** Radial explosion at (x, y): throws every nearby particle outward. */
  function explode(x, y, radius, power) {
    for (const p of particles) {
      if (!p.active || p.pinned) continue;
      const dx = p.x - x, dy = p.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius || dist === 0) continue;
      const f = (1 - dist / radius) * power;
      p.px -= (dx / dist) * f;
      p.py -= (dy / dist) * f;
    }
  }

  function countParts() {
    let n = 0;
    for (const p of particles) if (p.active) n += 1;
    return n;
  }

  return { particles, sticks, addParticle, addStick, removeParticle, clearAll, step, explode, countParts,
    set gap(v) { phys.gap = v; },
    get gap() { return phys.gap; },
  };
}
