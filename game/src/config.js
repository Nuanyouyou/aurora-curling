// Aurora Curling — shared geometry, teams and tuning constants.
// The sheet is drawn left-to-right on a 1280x720 logical canvas:
// hack on the left, house on the right, seen from directly above.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 70,
  right: 1210,
  top: 128,
  bottom: 612,
  centreY: 370,
  hackX: 185,
  hogLineX: 455,
  teeLineX: 1015,
  backLineX: 1175,
};

export const HOUSE = { x: 1015, y: 370, radius: 148 };
export const HOUSE_RINGS = [
  { radius: 148, colour: '#2f6fd0' },
  { radius: 104, colour: '#f4f8ff' },
  { radius: 62, colour: '#d8443c' },
  { radius: 24, colour: '#f4f8ff' },
];

export const STONE_RADIUS = 21;
export const STONES_PER_TEAM = 6;
export const ENDS_IN_MATCH = 4;

// Ice physics, in pixels and seconds. A draw to the button needs
// roughly sqrt(2 * FRICTION * 830) ≈ 500 px/s of release speed.
export const FRICTION = 150;
export const SWEPT_FRICTION_FACTOR = 0.6;
export const CURL_ACCEL = 30;
export const MIN_RELEASE_SPEED = 290;
export const MAX_RELEASE_SPEED = 690;

export const TEAMS = {
  you: {
    id: 'you',
    name: 'YOU',
    fullName: 'Aurora (You)',
    handle: '#12b5a5',
    handleDark: '#0a7d71',
    glow: 'rgba(18,181,165,0.55)',
  },
  ai: {
    id: 'ai',
    name: 'AI',
    fullName: 'Ember (AI)',
    handle: '#e8503a',
    handleDark: '#a82e1e',
    glow: 'rgba(232,80,58,0.55)',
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
