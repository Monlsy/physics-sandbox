// Part factories: each one turns particles and sticks into a thing the player can build with.
// A beam is two particles joined by a stiff stick; a box is four particles with edges and
// diagonals so it holds its shape; a wheel is a hub with rim particles and spokes so it rolls;
// a rope is a loose chain. Every part is just particles and sticks, so they all collapse, roll
// and swing by the same rules.
import { PHYSICS } from './config.js';

/** A beam between two points: a stiff stick with a visible thickness. */
export function makeBeam(phys, x0, y0, x1, y1) {
  const a = phys.addParticle(x0, y0, { kind: 'beam' });
  const b = phys.addParticle(x1, y1, { kind: 'beam' });
  if (!a || !b) return null;
  phys.addStick(a, b, { kind: 'beam', stiffness: 1 });
  return { kind: 'beam', a, b };
}

/** A rigid box: four corner particles, four edges and two diagonals. */
export function makeBox(phys, cx, cy, size) {
  const h = size / 2;
  const tl = phys.addParticle(cx - h, cy - h, { kind: 'box', radius: 7 });
  const tr = phys.addParticle(cx + h, cy - h, { kind: 'box', radius: 7 });
  const br = phys.addParticle(cx + h, cy + h, { kind: 'box', radius: 7 });
  const bl = phys.addParticle(cx - h, cy + h, { kind: 'box', radius: 7 });
  if (!tl || !tr || !br || !bl) return null;
  const edges = [[tl, tr], [tr, br], [br, bl], [bl, tl], [tl, br], [tr, bl]];
  for (const [a, b] of edges) phys.addStick(a, b, { kind: 'box', stiffness: 1 });
  return { kind: 'box', corners: [tl, tr, br, bl] };
}

/** A heavy ball: one big particle that rolls and knocks things over. */
export function makeBall(phys, x, y, radius) {
  const p = phys.addParticle(x, y, { kind: 'ball', radius, mass: 4 });
  return p ? { kind: 'ball', p } : null;
}

/** A wheel: a hub with eight rim particles, spokes and a rim, so it rolls. */
export function makeWheel(phys, x, y, radius) {
  const hub = phys.addParticle(x, y, { kind: 'wheel', radius: 8, mass: 2 });
  if (!hub) return null;
  const rim = [];
  const N = 8;
  for (let i = 0; i < N; i += 1) {
    const ang = (i / N) * Math.PI * 2;
    const p = phys.addParticle(x + Math.cos(ang) * radius, y + Math.sin(ang) * radius, { kind: 'wheel', radius: 6 });
    if (!p) return null;
    rim.push(p);
    phys.addStick(hub, p, { kind: 'wheel', stiffness: 1 });
  }
  for (let i = 0; i < N; i += 1) {
    phys.addStick(rim[i], rim[(i + 1) % N], { kind: 'wheel', stiffness: 1 });
  }
  return { kind: 'wheel', hub, rim, radius };
}

/** A rope: a loose chain of particles from (x0,y0) to (x1,y1), first link pinned when asked. */
export function makeRope(phys, x0, y0, x1, y1, pinStart) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const links = Math.max(2, Math.min(24, Math.round(dist / 18)));
  const pts = [];
  for (let i = 0; i <= links; i += 1) {
    const t = i / links;
    const p = phys.addParticle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, { kind: 'rope', radius: 4, pinned: pinStart && i === 0 });
    if (!p) return null;
    pts.push(p);
    if (i > 0) phys.addStick(pts[i - 1], p, { kind: 'rope', stiffness: 0.9 });
  }
  return { kind: 'rope', pts };
}

/** A truss tower: a grid of particles with horizontal, vertical and diagonal sticks, so the
 * whole thing stands as one rigid lattice. Pin the bottom row to the ground and it holds tall. */
export function makeTruss(phys, x0, groundY, cols, rows, spacing, pinBase) {
  const grid = [];
  for (let r = 0; r < rows; r += 1) {
    const row = [];
    for (let c = 0; c < cols; c += 1) {
      const p = phys.addParticle(x0 + c * spacing, groundY - 12 - r * spacing, {
        kind: 'beam', radius: 6, pinned: pinBase && r === 0,
      });
      if (!p) return null;
      row.push(p);
    }
    grid.push(row);
  }
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (c + 1 < cols) phys.addStick(grid[r][c], grid[r][c + 1], { kind: 'beam', stiffness: 1 });
      if (r + 1 < rows) {
        phys.addStick(grid[r][c], grid[r + 1][c], { kind: 'beam', stiffness: 1 });
        if (c + 1 < cols) phys.addStick(grid[r][c], grid[r + 1][c + 1], { kind: 'beam', stiffness: 1 });
        if (c > 0) phys.addStick(grid[r][c], grid[r + 1][c - 1], { kind: 'beam', stiffness: 1 });
      }
    }
  }
  return { kind: 'truss', grid };
}

/** Remove every particle of a part (and the sticks that held it). */
export function removePart(phys, part) {
  const ps = [];
  if (part.kind === 'beam') ps.push(part.a, part.b);
  else if (part.kind === 'box') ps.push(...part.corners);
  else if (part.kind === 'ball') ps.push(part.p);
  else if (part.kind === 'wheel') ps.push(part.hub, ...part.rim);
  else if (part.kind === 'rope') ps.push(...part.pts);
  else if (part.kind === 'truss') {
    for (const row of part.grid) ps.push(...row);
  }
  for (const p of ps) if (p) phys.removeParticle(p);
}

/** The nearest active particle within `radius` of (x, y), or null. */
export function nearestParticle(phys, x, y, radius) {
  let best = null, bestD = radius;
  for (const p of phys.particles) {
    if (!p.active) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
