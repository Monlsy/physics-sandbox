// The game's rules and state, with no drawing and no browser in it: the physics, the parts the
// player built, and the three challenges. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about screens or
// sound. Nothing here allocates after createWorld returns.
import { CHALLENGES, FIELD, STEP } from './config.js';
import { createPhysics } from './physics.js';
import { makeBeam, makeBall, makeBox, makeRope, makeWheel, removePart } from './parts.js';

export const EVENT_CHALLENGE = 1;
export const EVENT_BOOM = 2;

export function createWorld(random) {
  const phys = createPhysics();
  const parts = [];
  const state = {
    phys, parts,
    score: 0,
    built: 0,
    challenge: null,
    challengeDone: false,
    elapsed: 0,
    star: { x: CHALLENGES.star.starX, y: CHALLENGES.star.starY },
    gap: null,
    target: null,
  };

  function reset(challenge) {
    phys.clearAll();
    parts.length = 0;
    state.score = 0;
    state.built = 0;
    state.challenge = challenge || null;
    state.challengeDone = false;
    state.elapsed = 0;
    state.gap = null;
    state.target = null;
    phys.gap = null;
    if (challenge === 'star') {
      // A base platform to build on, and the star high above it.
      makeBox(phys, 640, FIELD.groundY - 20, 120);
    } else if (challenge === 'gap') {
      phys.gap = { x0: CHALLENGES.gap.gapX0, x1: CHALLENGES.gap.gapX1 };
      state.gap = phys.gap;
      // A starter ball on the left bank.
      const b = makeBall(phys, 200, FIELD.groundY - 40, 26);
      if (b) parts.push(b);
    } else if (challenge === 'knock') {
      // A tower of boxes to knock down, and a ball to throw with.
      const tx = CHALLENGES.knock.targetX;
      for (let row = 0; row < 3; row += 1) {
        for (let col = 0; col < 3 - row; col += 1) {
          const b = makeBox(phys, tx + col * 44 - (3 - row) * 22 + 22, FIELD.groundY - 22 - row * 44, 40);
          if (b) parts.push(b);
        }
      }
      state.target = { x: tx, y: FIELD.groundY - 22 };
      const ball = makeBall(phys, 200, FIELD.groundY - 40, 26);
      if (ball) parts.push(ball);
    }
  }

  function addPart(part) {
    if (!part) return false;
    parts.push(part);
    state.built += 1;
    state.score += 1;
    return true;
  }

  function buildBeam(x0, y0, x1, y1) {
    return addPart(makeBeam(phys, x0, y0, x1, y1));
  }
  function buildBox(x, y, size) {
    return addPart(makeBox(phys, x, y, size));
  }
  function buildBall(x, y, radius) {
    return addPart(makeBall(phys, x, y, radius));
  }
  function buildWheel(x, y, radius) {
    return addPart(makeWheel(phys, x, y, radius));
  }
  function buildRope(x0, y0, x1, y1, pinStart) {
    return addPart(makeRope(phys, x0, y0, x1, y1, pinStart));
  }

  /** Delete every part with a particle within `radius` of (x, y). */
  function eraseAt(x, y, radius) {
    let removed = 0;
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const part = parts[i];
      const ps = part.kind === 'beam' ? [part.a, part.b]
        : part.kind === 'box' ? part.corners
        : part.kind === 'ball' ? [part.p]
        : part.kind === 'wheel' ? [part.hub, ...part.rim]
        : part.pts;
      let hit = false;
      for (const p of ps) {
        if (p && p.active && Math.hypot(p.x - x, p.y - y) < radius + p.radius) { hit = true; break; }
      }
      if (hit) {
        removePart(phys, part);
        parts.splice(i, 1);
        removed += 1;
      }
    }
    return removed;
  }

  function step(dt) {
    phys.step(dt);
    state.elapsed += dt;
    let events = 0;
    if (state.challenge && !state.challengeDone) {
      if (state.challenge === 'star') {
        for (const p of phys.particles) {
          if (p.active && Math.hypot(p.x - state.star.x, p.y - state.star.y) < 46) {
            state.challengeDone = true;
            state.score += 100;
            events |= EVENT_CHALLENGE;
            break;
          }
        }
      } else if (state.challenge === 'gap') {
        for (const p of phys.particles) {
          if (p.active && p.kind === 'ball' && p.x > CHALLENGES.gap.targetX && p.y > FIELD.groundY - 60) {
            state.challengeDone = true;
            state.score += 100;
            events |= EVENT_CHALLENGE;
            break;
          }
        }
      } else if (state.challenge === 'knock') {
        // Done when the tower's top box has fallen well below its start.
        let toppled = 0;
        for (const part of parts) {
          if (part.kind !== 'box') continue;
          const c = part.corners[0];
          if (c && c.active && c.y > FIELD.groundY - 90) toppled += 1;
        }
        if (toppled >= 4) {
          state.challengeDone = true;
          state.score += 100;
          events |= EVENT_CHALLENGE;
        }
      }
    }
    return events;
  }

  return {
    state, phys, reset, step,
    buildBeam, buildBox, buildBall, buildWheel, buildRope, eraseAt, addPart,
  };
}
