// Drawing only: the toolbar, the ground, every particle and stick, the challenge markers and
// the screens. The renderer owns the canvas transform (the 1280x720 field scales to the window)
// and never touches the rules.
import { CHALLENGES, FIELD, FONT, PALETTE, TOOLBAR } from './config.js';
import { TOOLS } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DONE = 'done';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1, offsetX = 0, offsetY = 0;

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(w / FIELD.width, h / FIELD.height);
    offsetX = (w - FIELD.width * scale) / 2;
    offsetY = (h - FIELD.height * scale) / 2;
    return { scale, offsetX, offsetY };
  }

  function drawToolbar(tool, score, built, challenge, challengeDone) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, TOOLBAR.height);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, TOOLBAR.height - 2, FIELD.width, 2);
    const w = FIELD.width / TOOLS.length;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < TOOLS.length; i += 1) {
      const t = TOOLS[i];
      const x = i * w;
      if (t.id === tool) {
        ctx.fillStyle = PALETTE.accent;
        ctx.fillRect(x + 4, 6, w - 8, TOOLBAR.height - 12);
        ctx.fillStyle = '#1a1a1a';
      } else {
        ctx.fillStyle = PALETTE.text;
      }
      ctx.font = `bold 17px ${FONT}`;
      ctx.fillText(t.label, x + w / 2, TOOLBAR.height / 2 - 8);
      ctx.font = `12px ${FONT}`;
      ctx.fillStyle = t.id === tool ? '#1a1a1a' : PALETTE.muted;
      ctx.fillText(`[${t.key}]`, x + w / 2, TOOLBAR.height / 2 + 14);
    }
    // Score line under the toolbar, top-right.
    ctx.textAlign = 'right';
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    const label = challenge
      ? `${CHALLENGES[challenge].name} · ${challengeDone ? 'DONE!' : 'in progress'} · Score ${score}`
      : `Free play · Score ${score} · ${built} parts built`;
    ctx.fillText(label, FIELD.width - 14, TOOLBAR.height + 22);
  }

  function drawGround(state) {
    // Sky.
    ctx.fillStyle = PALETTE.sky;
    ctx.fillRect(0, TOOLBAR.height, FIELD.width, FIELD.groundY - TOOLBAR.height);
    // Ground.
    ctx.fillStyle = PALETTE.ground;
    if (state.gap) {
      ctx.fillRect(0, FIELD.groundY, state.gap.x0, FIELD.height - FIELD.groundY);
      ctx.fillRect(state.gap.x1, FIELD.groundY, FIELD.width - state.gap.x1, FIELD.height - FIELD.groundY);
    } else {
      ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    }
    ctx.fillStyle = PALETTE.groundTop;
    if (state.gap) {
      ctx.fillRect(0, FIELD.groundY, state.gap.x0, 8);
      ctx.fillRect(state.gap.x1, FIELD.groundY, FIELD.width - state.gap.x1, 8);
    } else {
      ctx.fillRect(0, FIELD.groundY, FIELD.width, 8);
    }
    // Challenge markers.
    if (state.challenge === 'star') {
      const s = state.star;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? 26 : 11;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillStyle = PALETTE.star;
      ctx.fillText('REACH THE STAR', s.x, s.y + 44);
    } else if (state.challenge === 'gap') {
      ctx.textAlign = 'center';
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText('GET A BALL ACROSS THE GAP', (state.gap.x0 + state.gap.x1) / 2, FIELD.groundY - 70);
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(CHALLENGES.gap.targetX, FIELD.groundY - 30, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a1a1a';
      ctx.font = `bold 18px ${FONT}`;
      ctx.fillText('★', CHALLENGES.gap.targetX, FIELD.groundY - 30);
    } else if (state.challenge === 'knock' && state.target) {
      ctx.textAlign = 'center';
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText('KNOCK THE TOWER DOWN', state.target.x, 120);
    }
  }

  function drawParts(phys) {
    // Sticks first (beams, box edges, wheel spokes, ropes).
    for (const s of phys.sticks) {
      if (!s.active) continue;
      const a = s.a, b = s.b;
      ctx.strokeStyle = s.kind === 'beam' ? PALETTE.beam : s.kind === 'box' ? PALETTE.boxEdge : s.kind === 'wheel' ? PALETTE.wheel : PALETTE.rope;
      ctx.lineWidth = s.kind === 'rope' ? 3 : s.kind === 'beam' ? 9 : 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    // Particles: balls and wheels get bodies; beams/boxes show joints.
    for (const p of phys.particles) {
      if (!p.active) continue;
      if (p.kind === 'ball') {
        ctx.fillStyle = PALETTE.ball;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#7a1f1a';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (p.kind === 'wheel') {
        ctx.fillStyle = p.radius > 7 ? PALETTE.wheel : '#2a6a8a';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.pinned) {
        ctx.fillStyle = PALETTE.pin;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1a1a1a';
        ctx.font = `bold 10px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('×', p.x, p.y);
      } else {
        ctx.fillStyle = p.kind === 'box' ? PALETTE.box : PALETTE.beamEdge;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawDragPreview(input) {
    if (!input.pointerDown || !input.dragMoved) return;
    if (input.tool !== 'beam' && input.tool !== 'rope') return;
    ctx.strokeStyle = 'rgba(238,241,245,0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(input.startX, input.startY);
    ctx.lineTo(input.x, input.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawTitle(best) {
    ctx.fillStyle = 'rgba(20,26,38,0.82)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText('TUMBLEWORKS', FIELD.width / 2, 240);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `28px ${FONT}`;
    ctx.fillText('A physics sandbox: build it, break it, watch it fall.', FIELD.width / 2, 300);
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Pick a tool on the toolbar, drag and click to build. 1-9 switch tools.', FIELD.width / 2, 350);
    ctx.fillText('Challenges: reach the star, cross the gap, knock the tower down.', FIELD.width / 2, 382);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('Click to start', FIELD.width / 2, 460);
    if (best > 0) {
      ctx.font = `18px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Best score: ${best}`, FIELD.width / 2, 500);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(20,26,38,0.7)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 56px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
    ctx.font = `20px ${FONT}`;
    ctx.fillText('Space to resume · C to clear · G to toggle gravity', FIELD.width / 2, FIELD.height / 2 + 44);
  }

  function drawDone(state) {
    ctx.fillStyle = 'rgba(20,26,38,0.75)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.star;
    ctx.font = `900 60px ${FONT}`;
    ctx.fillText('CHALLENGE COMPLETE!', FIELD.width / 2, 320);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `26px ${FONT}`;
    ctx.fillText(`${CHALLENGES[state.challenge].name} — Score ${state.score}`, FIELD.width / 2, 380);
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Click to keep building, or pick another challenge.', FIELD.width / 2, 430);
  }

  function draw(state, screen, best, input) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawToolbar(input ? input.tool : 'beam', state.score, state.built, state.challenge, state.challengeDone);
    drawGround(state);
    drawParts(state.phys);
    if (input) drawDragPreview(input);
    if (screen === SCREEN_TITLE) drawTitle(best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_DONE) drawDone(state);
  }

  return { draw, resize };
}
