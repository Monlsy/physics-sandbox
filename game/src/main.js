// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and challenge-done.
//
// ?seed=N fixes the random pattern. ?shot=title|tower|collapse|vehicle (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CHALLENGE } from './world.js';
import { ACTION_CHALLENGE, ACTION_CLEAR, ACTION_GRAVITY, ACTION_PAUSE, TOOL_BALL, TOOL_BEAM, TOOL_BOMB, TOOL_BOX, TOOL_ERASE, TOOL_GRAB, TOOL_PIN, TOOL_ROPE, TOOL_WHEEL, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_DONE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { nearestParticle } from './parts.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let gravityOn = true;
  let grabbed = null;
  let builtThisDrag = false;
  let accumulator = 0;
  let last = performance.now();

  function setStatus(text) {
    status.textContent = text;
  }

  /** Apply the active tool at the pointer. Called on click and while dragging. */
  function applyTool() {
    const tool = input.tool;
    if (tool === TOOL_BEAM || tool === TOOL_ROPE) {
      // Build once, on release after a drag.
      if (input.pointerDown) { builtThisDrag = false; return; }
      if (!input.dragMoved || builtThisDrag) return;
      builtThisDrag = true;
      if (tool === TOOL_BEAM) {
        if (world.buildBeam(input.startX, input.startY, input.x, input.y)) audio.pop();
      } else {
        if (world.buildRope(input.startX, input.startY, input.x, input.y, true)) audio.pop();
      }
      return;
    }
    const click = input.takeClick();
    const { x, y } = click;
    if (y < 64) return; // toolbar
    if (tool === TOOL_BOX) {
      if (world.buildBox(x, y, 44)) audio.pop();
    } else if (tool === TOOL_BALL) {
      if (world.buildBall(x, y, 24)) audio.thunk();
    } else if (tool === TOOL_WHEEL) {
      if (world.buildWheel(x, y, 32)) audio.pop();
    } else if (tool === TOOL_PIN) {
      const p = nearestParticle(world.state.phys, x, y, 30);
      if (p) { p.pinned = !p.pinned; audio.pop(); }
    } else if (tool === TOOL_BOMB) {
      world.state.phys.explode(x, y, 240, 30);
      audio.boom();
    } else if (tool === TOOL_ERASE) {
      if (world.eraseAt(x, y, 40) > 0) audio.pop();
    }
  }

  function handleActions() {
    for (const a of input.takeActions()) {
      if (a === ACTION_PAUSE) {
        if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
        else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      } else if (a === ACTION_CLEAR) {
        world.reset(world.state.challenge);
      } else if (a === ACTION_GRAVITY) {
        gravityOn = !gravityOn;
      } else if (a && a.type === ACTION_CHALLENGE) {
        world.reset(a.challenge);
        screen = SCREEN_PLAY;
        setStatus(a.challenge ? `Challenge: ${a.challenge}` : 'Free play');
      }
    }
  }

  function frame(now) {
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    // Grab: drag a particle with the mouse.
    if (input.tool === TOOL_GRAB) {
      if (input.pointerDown) {
        if (!grabbed) grabbed = nearestParticle(world.state.phys, input.x, input.y, 40);
        if (grabbed && grabbed.active) {
          grabbed.x = input.x;
          grabbed.y = input.y;
          grabbed.px = input.x;
          grabbed.py = input.y;
        }
      } else {
        grabbed = null;
      }
    }
    applyTool();
    if (screen === SCREEN_TITLE) {
      // Any click starts.
      if (input.takeClick()) {
        screen = SCREEN_PLAY;
        setStatus('Build something. Keys 1-9 pick tools, F free play, T/Y/U challenges.');
      }
    } else if (screen === SCREEN_PLAY || screen === SCREEN_DONE) {
      if (gravityOn) {
        accumulator += dt;
        while (accumulator >= STEP) {
          const events = world.step(STEP);
          if (events & EVENT_CHALLENGE) {
            screen = SCREEN_DONE;
            audio.chime();
            if (world.state.score > best) { best = world.state.score; saveBest(best); }
            setStatus('Challenge complete!');
          }
          accumulator -= STEP;
        }
      }
      if (screen === SCREEN_DONE && input.takeClick()) screen = SCREEN_PLAY;
    }
    renderer.draw(world.state, screen, best, input);
    requestAnimationFrame(frame);
  }

  const t = renderer.resize();
  input.setTransform(t.scale, t.offsetX, t.offsetY);
  window.addEventListener('resize', () => {
    const r = renderer.resize();
    input.setTransform(r.scale, r.offsetX, r.offsetY);
  });
  world.reset(null);
  setStatus('Tumbleworks: a physics sandbox. Click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
