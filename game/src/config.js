// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Verlet physics: gravity in px/s^2, damping, constraint solver passes. */
export const PHYSICS = {
  gravity: 1400,
  damping: 0.999,
  iterations: 8,
  groundFriction: 0.6,
  particleRadius: 6,
  maxParticles: 600,
  maxSticks: 900,
};

export const TOOLBAR = { height: 64, y: 0 };

export const CHALLENGES = {
  star: { name: 'Reach the Star', starY: 150, starX: 640 },
  gap: { name: 'Cross the Gap', gapX0: 760, gapX1: 1000, targetX: 1120 },
  knock: { name: 'Knock It Down', targetX: 950, targetY: 560 },
};

export const PALETTE = {
  backdrop: '#1c2433',
  sky: '#232c3f',
  ground: '#3a2f22',
  groundTop: '#5a4632',
  beam: '#c98a3d',
  beamEdge: '#8a5a1a',
  box: '#7a9e4f',
  boxEdge: '#4a6e2a',
  ball: '#e5534b',
  wheel: '#4fc3f7',
  rope: '#d8c9a3',
  pin: '#f2c94c',
  bomb: '#ff6b35',
  panel: '#252b38',
  panelEdge: '#3a4356',
  text: '#eef1f5',
  muted: '#8b93a3',
  star: '#ffd23f',
  accent: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'tumbleworks.best';
