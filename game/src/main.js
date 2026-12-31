// Aurora Curling — game flow and input. A four-end match against the
// Ember AI: alternating throws, hammer last, sweeping while a stone
// slides, and a scoreboard that always shows end, hammer and score.

import {
  DIFFICULTIES,
  ENDS_IN_MATCH,
  MAX_RELEASE_SPEED,
  MIN_RELEASE_SPEED,
  SHEET,
  STONES_PER_TEAM,
  VIEW,
  clamp,
  otherTeam,
} from './config.js';
import {
  anyStoneMoving,
  createStone,
  previewThrow,
  releaseStone,
  removeShortStones,
  scoreEnd,
  stepStones,
  stoneSpeed,
} from './physics.js';
import { chooseAiShot } from './ai.js';
import { SoundBank } from './audio.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sound = new SoundBank();

const state = {
  mode: 'title', // title | aim | aiAim | sliding | endSummary | matchEnd
  stones: [],
  end: 1,
  endsTotal: ENDS_IN_MATCH,
  stonesPerTeam: STONES_PER_TEAM,
  score: { you: 0, ai: 0 },
  hammer: 'you',
  turn: 'you',
  thrown: { you: 0, ai: 0 },
  aim: { angle: 0, power: 52, curl: 0.6, charging: false, chargeDir: 1 },
  preview: null,
  hackStone: createStone('you', SHEET.hackX, SHEET.centreY),
  activeStone: null,
  aiShot: null,
  aiTimer: 0,
  sweeping: false,
  sweepHeld: false,
  trail: [],
  particles: [],
  touchedIds: new Set(),
  lastScore: null,
  lastEndResult: null,
  difficulty: 2,
  difficultyLabel: DIFFICULTIES[2].label,
  message: 'Welcome to Aurora Curling',
  hint: 'Click to start · H for help · M to mute',
  help: false,
  paused: false,
  time: 0,
  mouse: { x: 1015, y: 370 },
};

function setMessage(message, hint) {
  state.message = message;
  if (hint) state.hint = hint;
  statusEl.textContent = message;
}

function powerToSpeed(power) {
  return MIN_RELEASE_SPEED + (power / 100) * (MAX_RELEASE_SPEED - MIN_RELEASE_SPEED);
}

function refreshPreview() {
  if (state.mode === 'aim' && state.turn === 'you') {
    state.preview = previewThrow(
      state.stones,
      state.aim.angle,
      powerToSpeed(state.aim.power),
      state.aim.curl,
    );
    state.hackStone = createStone('you', SHEET.hackX, SHEET.centreY);
  } else if (state.mode === 'aiAim' && state.aiShot) {
    state.preview = previewThrow(
      state.stones,
      state.aiShot.angle,
      state.aiShot.speed,
      state.aiShot.curl,
    );
    state.hackStone = createStone('ai', SHEET.hackX, SHEET.centreY);
  } else {
    state.preview = null;
  }
}

function startMatch() {
  state.score = { you: 0, ai: 0 };
  state.end = 1;
  state.hammer = 'you';
  state.difficultyLabel = DIFFICULTIES[state.difficulty].label;
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.thrown = { you: 0, ai: 0 };
  state.trail = [];
  state.particles = [];
  state.lastScore = null;
  state.lastEndResult = null;
  state.turn = otherTeam(state.hammer); // hammer throws last
  beginTurn();
}

function beginTurn() {
  state.activeStone = null;
  state.sweeping = false;
  state.touchedIds = new Set();
  if (state.thrown.you >= state.stonesPerTeam && state.thrown.ai >= state.stonesPerTeam) {
    finishEnd();
    return;
  }
  if (state.turn === 'you') {
    state.mode = 'aim';
    state.aim.power = 52;
    state.aim.charging = false;
    const lastStone = state.thrown.you === state.stonesPerTeam - 1;
    setMessage(
      lastStone && state.hammer === 'you'
        ? 'Your hammer stone — make it count!'
        : `Your throw — stone ${state.thrown.you + 1} of ${state.stonesPerTeam}`,
      'Mouse aims · hold & release for power · Q/E curl · hold mouse while sliding to sweep',
    );
  } else {
    state.mode = 'aiAim';
    state.aiShot = chooseAiShot(state);
    state.aiTimer = 1.15;
    setMessage(state.aiShot.label + '…', 'Ember is reading the ice');
  }
  refreshPreview();
}

function throwStone(team, angle, speed, curl) {
  const stone = createStone(team, SHEET.hackX, SHEET.centreY);
  releaseStone(stone, angle, speed, curl);
  state.stones.push(stone);
  state.thrown[team]++;
  state.activeStone = stone;
  state.mode = 'sliding';
  state.trail = [{ x: stone.x, y: stone.y }];
  sound.ensureStarted();
  sound.release();
  setMessage(
    team === 'you' ? 'Away she goes — sweep, sweep!' : 'Ember releases…',
    team === 'you'
      ? 'Hold the mouse to sweep: farther and straighter'
      : 'Watch the line — the house is filling up',
  );
}

function finishThrow() {
  removeShortStones(state.stones, state.touchedIds);
  state.stones = state.stones.filter((stone) => !stone.out);
  state.activeStone = null;
  state.sweeping = false;
  sound.setSlideLevel(0);
  state.turn = otherTeam(state.turn);
  // Skip a team that has thrown all its stones (should not happen
  // with equal counts, but keeps the flow robust).
  if (state.thrown[state.turn] >= state.stonesPerTeam) {
    state.turn = otherTeam(state.turn);
  }
  beginTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.lastScore = result;
  state.lastEndResult = result;
  if (result.team) state.score[result.team] += result.points;
  sound.scoreChime(result.team === 'you');
  state.mode = 'endSummary';
  setMessage(
    result.team
      ? `End ${state.end}: ${result.team === 'you' ? 'You score' : 'Ember scores'} ${result.points}`
      : `End ${state.end}: blank end`,
    'Click to continue',
  );
  // Loser of the end takes the hammer; a blank end keeps it.
  if (result.team) state.hammer = otherTeam(result.team);
}

function advanceFromSummary() {
  if (state.end >= state.endsTotal) {
    state.mode = 'matchEnd';
    setMessage(
      state.score.you > state.score.ai
        ? 'You win the Northern Lights Championship!'
        : state.score.you < state.score.ai
          ? 'Ember wins this one — rematch?'
          : 'Honours even under the aurora',
      'Click or press Enter to play again',
    );
  } else {
    state.end++;
    startEnd();
  }
}

function spawnParticles(x, y, colour, count, speed = 90) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 24,
      life: 0.7 + Math.random() * 0.5,
      size: 1.6 + Math.random() * 2.6,
      colour,
    });
  }
}

let sweepSoundTimer = 0;

function update(dt) {
  state.time += dt;
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 130 * dt;
    p.life -= dt * 1.4;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.paused || state.help) return;

  if (state.mode === 'aim' && state.turn === 'you') {
    if (state.aim.charging) {
      state.aim.power += state.aim.chargeDir * dt * 78;
      if (state.aim.power >= 100) {
        state.aim.power = 100;
        state.aim.chargeDir = -1;
      } else if (state.aim.power <= 0) {
        state.aim.power = 0;
        state.aim.chargeDir = 1;
      }
    }
    refreshPreview();
  }

  if (state.mode === 'aiAim') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0 && state.aiShot) {
      const shot = state.aiShot;
      state.aiShot = null;
      throwStone('ai', shot.angle, shot.speed, shot.curl);
    }
  }

  if (state.mode === 'sliding') {
    const active = state.activeStone;
    const playerStone = active && active.team === 'you';
    const aiSweeps =
      active && active.team === 'ai' && stoneSpeed(active) > 130 && Math.random() < 0.75;
    state.sweeping = Boolean(active && !active.out && stoneSpeed(active) > 40 && (playerStone ? state.sweepHeld : aiSweeps));
    const events = stepStones(state.stones, dt, state.sweeping ? active.id : null);
    for (const event of events) {
      if (event.type === 'clack') {
        sound.clack(event.strength);
        spawnParticles(event.x, event.y, '#ffffff', 10, 120);
        for (const stone of state.stones) state.touchedIds.add(stone.id);
      } else if (event.type === 'out') {
        spawnParticles(event.stone.x, event.stone.y, '#bfe3ff', 8, 70);
      }
    }
    if (active && !active.out) {
      const last = state.trail[state.trail.length - 1];
      if (!last || Math.hypot(active.x - last.x, active.y - last.y) > 13) {
        state.trail.push({ x: active.x, y: active.y });
        if (state.trail.length > 90) state.trail.shift();
      }
      sound.setSlideLevel(stoneSpeed(active) / 2600);
      if (state.sweeping) {
        spawnParticles(active.x + 26, active.y, 'rgba(200,240,255,0.9)', 2, 55);
        sweepSoundTimer -= dt;
        if (sweepSoundTimer <= 0) {
          sound.sweepSwish();
          sweepSoundTimer = 0.24;
        }
      }
    }
    if (!anyStoneMoving(state.stones)) finishThrow();
  }
}

// ---------- Input ----------

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  state.mouse = toLogical(event);
  if (state.mode === 'aim' && state.turn === 'you') {
    const angle = Math.atan2(state.mouse.y - SHEET.centreY, Math.max(state.mouse.x, SHEET.hackX + 40) - SHEET.hackX);
    state.aim.angle = clamp(angle, -0.32, 0.32);
  }
});

canvas.addEventListener('pointerdown', (event) => {
  sound.ensureStarted();
  state.mouse = toLogical(event);
  if (state.help) {
    state.help = false;
    return;
  }
  if (state.mode === 'title' || state.mode === 'matchEnd') {
    startMatch();
    return;
  }
  if (state.mode === 'endSummary') {
    advanceFromSummary();
    return;
  }
  if (state.mode === 'aim' && state.turn === 'you' && !state.paused) {
    state.aim.charging = true;
    state.aim.chargeDir = 1;
    state.aim.power = 0;
  }
  if (state.mode === 'sliding') state.sweepHeld = true;
});

window.addEventListener('pointerup', () => {
  state.sweepHeld = false;
  if (state.mode === 'aim' && state.turn === 'you' && state.aim.charging) {
    state.aim.charging = false;
    throwStone('you', state.aim.angle, powerToSpeed(state.aim.power), state.aim.curl);
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  sound.ensureStarted();
  if (key === 'h') state.help = !state.help;
  else if (key === 'm') {
    sound.muted = !sound.muted;
    if (sound.muted) sound.setSlideLevel(0);
    setMessage(sound.muted ? 'Sound off' : 'Sound on', state.hint);
  } else if (key === 'p') state.paused = !state.paused;
  else if (key === 'r') startMatch();
  else if (['1', '2', '3'].includes(key)) {
    state.difficulty = Number(key);
    state.difficultyLabel = DIFFICULTIES[state.difficulty].label;
    setMessage(`Difficulty: ${state.difficultyLabel}`, 'Applies to Ember from the next throw');
  } else if (key === 'enter') {
    if (state.mode === 'title' || state.mode === 'matchEnd') startMatch();
    else if (state.mode === 'endSummary') advanceFromSummary();
  } else if (key === 'q' || key === 'arrowleft') {
    state.aim.curl = clamp(state.aim.curl - 0.2, -1, 1);
  } else if (key === 'e' || key === 'arrowright') {
    state.aim.curl = clamp(state.aim.curl + 0.2, -1, 1);
  } else if (key === ' ') {
    event.preventDefault();
    if (state.mode === 'aim' && state.turn === 'you' && !state.aim.charging) {
      state.aim.charging = true;
      state.aim.chargeDir = 1;
      state.aim.power = 0;
    }
    if (state.mode === 'sliding') state.sweepHeld = true;
  }
});

window.addEventListener('keyup', (event) => {
  if (event.key === ' ') {
    state.sweepHeld = false;
    if (state.mode === 'aim' && state.turn === 'you' && state.aim.charging) {
      state.aim.charging = false;
      throwStone('you', state.aim.angle, powerToSpeed(state.aim.power), state.aim.curl);
    }
  }
});

// ---------- Staged scenes for screenshots (?shot=play etc.) ----------

function placeStone(team, x, y, spin = 0.6) {
  const stone = createStone(team, x, y);
  stone.spin = spin;
  state.stones.push(stone);
  return stone;
}

function stageScene(name) {
  state.stones = [];
  state.trail = [];
  if (name === 'title') {
    state.mode = 'title';
    state.end = 1;
    state.score = { you: 0, ai: 0 };
    state.hammer = 'you';
    state.thrown = { you: 3, ai: 3 };
    placeStone('you', 1002, 356, 0.4);
    placeStone('ai', 1046, 392, 1.8);
    placeStone('you', 962, 402, 2.6);
    placeStone('ai', 1088, 338, 0.9);
    state.trail = curveTrail(560, 438, 940, 380);
    setMessage('Welcome to Aurora Curling', 'Click to start · H for help · M to mute');
  } else if (name === 'play') {
    state.mode = 'sliding';
    state.end = 2;
    state.score = { you: 3, ai: 2 };
    state.hammer = 'ai';
    state.turn = 'you';
    state.thrown = { you: 4, ai: 4 };
    placeStone('ai', 1018, 352, 1.2);
    placeStone('you', 982, 398, 2.9);
    placeStone('ai', 1072, 404, 0.3);
    placeStone('you', 942, 330, 1.7);
    placeStone('ai', 820, 300, 2.2); // guard
    const active = placeStone('you', 690, 408, 0.8);
    active.vx = 330;
    active.vy = -26;
    active.moving = true;
    active.curl = 0.6;
    state.activeStone = active;
    state.sweeping = true;
    state.trail = curveTrail(210, 372, 664, 412);
    // Frozen ice spray kicked up by the brooms, for the cover shot.
    state.particles = [];
    for (let i = 0; i < 46; i++) {
      const spread = (i * 37) % 90;
      state.particles.push({
        x: 706 + ((i * 53) % 120),
        y: 386 + spread - 45 + Math.sin(i * 2.3) * 16,
        vx: 0, vy: 0,
        life: 0.35 + ((i * 29) % 60) / 100,
        size: 1.6 + ((i * 17) % 30) / 10,
        colour: i % 3 ? '#ffffff' : '#bfe9ff',
      });
    }
    setMessage('Away she goes — sweep, sweep!', 'Hold the mouse to sweep: farther and straighter');
  } else if (name === 'aim') {
    state.mode = 'aim';
    state.end = 4;
    state.score = { you: 5, ai: 5 };
    state.hammer = 'you';
    state.turn = 'you';
    state.thrown = { you: 5, ai: 6 };
    placeStone('ai', 1026, 364, 1.1);
    placeStone('you', 976, 404, 2.4);
    placeStone('ai', 1096, 416, 0.5);
    placeStone('you', 812, 308, 1.9); // guard
    state.aim.angle = -0.018;
    state.aim.power = 58;
    state.aim.curl = 0.6;
    state.trail = curveTrail(240, 360, 760, 330);
    setMessage('Your hammer stone — make it count!', 'Mouse aims · hold & release for power · Q/E curl');
    refreshPreview();
  } else if (name === 'end') {
    state.mode = 'endSummary';
    state.end = 3;
    state.score = { you: 5, ai: 3 };
    state.hammer = 'ai';
    state.turn = 'ai';
    state.thrown = { you: 6, ai: 6 };
    placeStone('you', 1006, 362, 0.7);
    placeStone('you', 968, 402, 2.1);
    placeStone('ai', 1078, 412, 1.4);
    placeStone('ai', 1104, 330, 2.8);
    placeStone('you', 920, 318, 0.2);
    state.lastScore = scoreEnd(state.stones);
    state.lastEndResult = { team: 'you', points: 2 };
    state.trail = curveTrail(300, 420, 940, 372);
    setMessage('End 3: You score 2', 'Click to continue');
  }
}

function curveTrail(x0, y0, x1, y1) {
  const points = [];
  for (let i = 0; i <= 34; i++) {
    const t = i / 34;
    points.push({
      x: x0 + (x1 - x0) * t,
      y: y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 26,
    });
  }
  return points;
}

// ---------- Boot and main loop ----------

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) {
  stageScene(shotParam);
} else {
  stageScene('title');
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  // Staged screenshot scenes stay frozen exactly as composed.
  if (!shotParam) update(dt);
  else state.time += dt;
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
