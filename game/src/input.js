// Mouse and keyboard input: the toolbar picks a tool, the mouse uses it on the canvas.
// Tools: beam (drag), box, ball, wheel, rope (drag), pin, bomb, erase, grab. Keys 1-9 pick
// tools, Space pauses, C clears, G toggles gravity. The toolbar is drawn by the renderer;
// this module only reports which tool is active and what the pointer did.
import { FIELD, TOOLBAR } from './config.js';

export const TOOL_BEAM = 'beam';
export const TOOL_BOX = 'box';
export const TOOL_BALL = 'ball';
export const TOOL_WHEEL = 'wheel';
export const TOOL_ROPE = 'rope';
export const TOOL_PIN = 'pin';
export const TOOL_BOMB = 'bomb';
export const TOOL_ERASE = 'erase';
export const TOOL_GRAB = 'grab';

export const TOOLS = [
  { id: TOOL_BEAM, key: '1', label: 'Beam' },
  { id: TOOL_BOX, key: '2', label: 'Box' },
  { id: TOOL_BALL, key: '3', label: 'Ball' },
  { id: TOOL_WHEEL, key: '4', label: 'Wheel' },
  { id: TOOL_ROPE, key: '5', label: 'Rope' },
  { id: TOOL_PIN, key: '6', label: 'Pin' },
  { id: TOOL_BOMB, key: '7', label: 'Bomb' },
  { id: TOOL_ERASE, key: '8', label: 'Erase' },
  { id: TOOL_GRAB, key: '9', label: 'Grab' },
];

export const ACTION_PAUSE = 'pause';
export const ACTION_CLEAR = 'clear';
export const ACTION_GRAVITY = 'gravity';
export const ACTION_CHALLENGE = 'challenge';

export function createInput(canvas) {
  let tool = TOOL_BEAM;
  let pointerDown = false;
  let startX = 0, startY = 0, x = 0, y = 0;
  let clicked = false;
  let dragMoved = false;
  const actions = [];
  let scale = 1, offsetX = 0, offsetY = 0;

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  function setTransform(s, ox, oy) { scale = s; offsetX = ox; offsetY = oy; }

  function onPointerDown(e) {
    const p = toField(e.clientX, e.clientY);
    // Toolbar clicks pick a tool.
    if (p.y < TOOLBAR.height) {
      const w = FIELD.width / TOOLS.length;
      const idx = Math.floor(p.x / w);
      if (idx >= 0 && idx < TOOLS.length) tool = TOOLS[idx].id;
      return;
    }
    pointerDown = true;
    dragMoved = false;
    startX = p.x; startY = p.y; x = p.x; y = p.y;
    clicked = true;
  }

  function onPointerMove(e) {
    const p = toField(e.clientX, e.clientY);
    x = p.x; y = p.y;
    if (pointerDown && Math.hypot(x - startX, y - startY) > 6) dragMoved = true;
  }

  function onPointerUp(e) {
    pointerDown = false;
    const p = toField(e.clientX, e.clientY);
    x = p.x; y = p.y;
  }

  function onKey(e) {
    if (e.repeat) return;
    for (const t of TOOLS) {
      if (e.key === t.key) { tool = t.id; return; }
    }
    if (e.key === ' ' || e.key === 'p' || e.key === 'P') actions.push(ACTION_PAUSE);
    else if (e.key === 'c' || e.key === 'C') actions.push(ACTION_CLEAR);
    else if (e.key === 'g' || e.key === 'G') actions.push(ACTION_GRAVITY);
    else if (e.key === 'f' || e.key === 'F') actions.push({ type: ACTION_CHALLENGE, challenge: null });
    else if (e.key === 't' || e.key === 'T') actions.push({ type: ACTION_CHALLENGE, challenge: 'star' });
    else if (e.key === 'y' || e.key === 'Y') actions.push({ type: ACTION_CHALLENGE, challenge: 'gap' });
    else if (e.key === 'u' || e.key === 'U') actions.push({ type: ACTION_CHALLENGE, challenge: 'knock' });
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKey);

  /** A click this frame (pointer went down then up without dragging much). */
  function takeClick() {
    if (!clicked) return null;
    clicked = false;
    return { x, y, startX, startY, dragged: dragMoved };
  }
  function takeActions() {
    if (actions.length === 0) return [];
    const out = actions.splice(0);
    return out;
  }

  return {
    get tool() { return tool; },
    set tool(t) { tool = t; },
    get pointerDown() { return pointerDown; },
    get x() { return x; },
    get y() { return y; },
    get startX() { return startX; },
    get startY() { return startY; },
    get dragMoved() { return dragMoved; },
    setTransform, takeClick, takeActions,
  };
}
