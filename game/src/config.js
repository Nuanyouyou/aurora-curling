// Aurora Curling — shared geometry, teams and tuning constants.
// The sheet is drawn left-to-right on a 1280x720 logical canvas:
// hack on the left, house on the right, seen from directly above.
// v3 composition: the play corridor is compressed (hack pushed right,
// house and stones enlarged) so the action fills the frame, with the
// crowd stands above the sheet and a deep shot-call HUD below it.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 46,
  right: 1234,
  top: 124,
  bottom: 590,
  centreY: 357,
  hackX: 285,
  hogLineX: 575,
  teeLineX: 1005,
  backLineX: 1188,
};

export const HOUSE = { x: 1005, y: 357, radius: 170 };
export const HOUSE_RINGS = [
  { radius: 170, colour: '#1f5fd6' },
  { radius: 120, colour: '#f4f8ff' },
  { radius: 72, colour: '#e02b20' },
  { radius: 28, colour: '#f4f8ff' },
];

export const STONE_RADIUS = 26;
export const STONES_PER_TEAM = 8; // a full curling end: eight stones a side
export const ENDS_IN_MATCH = 4;

// Ice physics, in pixels and seconds. Hack to button is 720px, so a
// draw to the button needs sqrt(2 * FRICTION * 720) ≈ 465 px/s, which
// sits near the middle of the power bar; a firm takeout is ~88%.
export const FRICTION = 150;
export const SWEPT_FRICTION_FACTOR = 0.6;
export const CURL_ACCEL = 30;
export const MIN_RELEASE_SPEED = 250;
export const MAX_RELEASE_SPEED = 660;

// Shot-call menu geometry, shared by the renderer (drawing the buttons)
// and main.js (hit-testing clicks on them).
export const SHOT_MENU = { x: 62, y: 622, buttonW: 104, buttonH: 40, gap: 8 };

// Title-screen menu rows, shared by renderer and click hit-testing.
export const TITLE_MENU = { x: 96, y: 292, w: 512, rowH: 39, gap: 6 };

// Title-screen match modes. Each is a real match length; Tournament
// also raises the AI a level, Career plays a full eight-end match.
export const MATCH_MODES = [
  { id: 'quick', label: 'Quick Match', ends: 4, stones: 8, blurb: '4 ends · learn the ice' },
  { id: 'tournament', label: 'Tournament', ends: 6, stones: 8, blurb: '6 ends · sharper Ember' },
  { id: 'career', label: 'Career', ends: 8, stones: 8, blurb: '8 ends · full championship' },
  { id: 'trick', label: 'Trick Shots', ends: 1, stones: 4, blurb: '1 end · freeze & takeout show' },
  { id: 'shootout', label: 'Shootout', ends: 2, stones: 3, blurb: '2 ends · 3 stones, no mercy' },
];

export const TEAMS = {
  you: {
    id: 'you',
    name: 'YOU',
    fullName: 'Aurora (You)',
    handle: '#00a98f',
    handleDark: '#0a7d71',
    glow: 'rgba(18,181,165,0.55)',
    scarf: '#ffd94d',
    numbers: [7, 9, 4, 11],
  },
  ai: {
    id: 'ai',
    name: 'AI',
    fullName: 'Ember (AI)',
    handle: '#f0442a',
    handleDark: '#a82e1e',
    glow: 'rgba(232,80,58,0.55)',
    scarf: '#6fd3ff',
    numbers: [3, 8, 5, 10],
  },
};

export const DIFFICULTIES = {
  1: { label: 'Club', angleNoise: 0.016, powerNoise: 0.055, takeoutChance: 0.45 },
  2: { label: 'League', angleNoise: 0.009, powerNoise: 0.032, takeoutChance: 0.75 },
  3: { label: 'Championship', angleNoise: 0.0045, powerNoise: 0.017, takeoutChance: 0.95 },
};

export function otherTeam(team) {
  return team === 'you' ? 'ai' : 'you';
}

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Ice speed the way curlers quote it: seconds hog-line to tee-line for
// a draw-weight stone. Derived from the friction actually simulated,
// so a keen end (low friction factor) reads as a bigger number.
export function iceSpeedSeconds(iceFactor = 1) {
  const friction = FRICTION * iceFactor;
  const drawSpeed = Math.sqrt(2 * friction * (HOUSE.x - SHEET.hackX));
  const hogSpeed = Math.sqrt(Math.max(1, drawSpeed ** 2 - 2 * friction * (SHEET.hogLineX - SHEET.hackX)));
  const teeSpeed = Math.sqrt(Math.max(1, drawSpeed ** 2 - 2 * friction * (SHEET.teeLineX - SHEET.hackX)));
  const seconds = (hogSpeed - teeSpeed) / friction;
  return 11.5 + seconds * 1.15; // scaled to the familiar 12–15s club range
}
