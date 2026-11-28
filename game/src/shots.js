// The screenshot scenes behind ?shot=title|tower|collapse|vehicle. Each one builds a real
// scene with the game's own tools, then steps the physics forward a fixed number of steps, so
// the frame is what the game really looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { makeBox, makeTruss, makeWheel } from './parts.js';

/** A tall truss tower, pinned at the base, standing straight. */
function buildTower(world) {
  const w = world;
  const truss = makeTruss(w.state.phys, 560, FIELD.groundY, 3, 7, 40, true);
  if (truss) w.state.parts.push(truss);
  w.buildBall(460, FIELD.groundY - 30, 24);
  w.buildWheel(760, FIELD.groundY - 34, 34);
  w.buildBox(860, FIELD.groundY - 22, 40);
  w.buildBox(860, FIELD.groundY - 66, 40);
}

/** A tower mid-collapse: an unpinned truss, blasted at its base so it topples. */
function buildCollapse(world) {
  const w = world;
  const truss = makeTruss(w.state.phys, 560, FIELD.groundY, 3, 7, 40, false);
  if (truss) w.state.parts.push(truss);
  w.buildBall(460, FIELD.groundY - 30, 24);
  w.buildWheel(760, FIELD.groundY - 34, 34);
  for (let i = 0; i < 60; i += 1) world.step(STEP);
  // Blast the base sideways so the whole tower topples.
  const phys = w.state.phys;
  for (const p of phys.particles) {
    if (!p.active) continue;
    if (p.y > FIELD.groundY - 120 && p.x > 540 && p.x < 700) {
      p.px -= 14;
    }
  }
  for (let i = 0; i < 50; i += 1) world.step(STEP);
}

/** A wheel vehicle crossing the gap on a plank bridge, ball already across. */
function buildVehicle(world) {
  const w = world;
  w.state.phys.gap = { x0: 760, x1: 1000 };
  w.state.gap = w.state.phys.gap;
  // A plank bridge across the gap: flat boxes pinned in place, a solid deck.
  const phys = w.state.phys;
  for (let i = 0; i < 6; i += 1) {
    const box = makeBox(phys, 760 + i * 40 + 20, FIELD.groundY - 20, 40);
    if (box) {
      w.addPart(box);
      // Pin every corner of the plank so the deck cannot move.
      for (const c of box.corners) c.pinned = true;
    }
  }
  // The vehicle: one wheel resting on the planks mid-crossing.
  const w1 = makeWheel(phys, 880, 565, 30);
  if (w1) w.addPart(w1);
  w.buildBall(1120, FIELD.groundY - 26, 24);
  w.buildBox(200, FIELD.groundY - 22, 40);
  w.buildBox(200, FIELD.groundY - 66, 40);
  for (let i = 0; i < 120; i += 1) world.step(STEP);
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score.
 * title: a fresh tower on the title screen. tower: the tower standing. collapse: it falling.
 * vehicle: the wheel vehicle at the rope bridge.
 */
export function stageShot(name, world) {
  world.reset(null);
  if (name === 'title') {
    buildTower(world);
    for (let i = 0; i < 30; i += 1) world.step(STEP);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'collapse') {
    buildCollapse(world);
    return { screen: SCREEN_PLAY, best: 42 };
  }
  if (name === 'vehicle') {
    buildVehicle(world);
    return { screen: SCREEN_PLAY, best: 18 };
  }
  // Default: the tower standing.
  buildTower(world);
  for (let i = 0; i < 120; i += 1) world.step(STEP);
  return { screen: SCREEN_PLAY, best: 12 };
}
