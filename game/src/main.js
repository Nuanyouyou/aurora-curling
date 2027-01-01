// Aurora Curling — game flow and input. Quick, Tournament and Career
// matches against the Ember AI skip: a called shot every throw (draw,
// guard, takeout, freeze, raise), eight stones a side, hammer last,
// sweeping while a stone slides, per-end ice speed, match statistics
// and a scoreboard that always shows end, hammer and score.

import {
  DIFFICULTIES,
  ENDS_IN_MATCH,
  HOUSE,
  MATCH_MODES,
  SHEET,
  SHOT_MENU,
  STONES_PER_TEAM,
  TITLE_MENU,
  VIEW,
  clamp,
  distance,
  otherTeam,
} from './config.js';
import {
  anyStoneMoving,
  createStone,
  previewThrow,
  releaseStone,
  removeShortStones,
  scoreEnd,
  shotRock,
  stepStones,
  stoneSpeed,
} from './physics.js';
import { CALL_SHOT, SHOT_TYPES, SKIP_SHOUTS, powerToSpeed, recommendShot } from './shots.js';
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
  matchMode: 'quick',
  matchModeLabel: 'Quick Match',
  selectedShot: 'draw',
  recommendedShot: 'draw',
  shotPlan: null,
  shotCall: null,
  shotCallUntil: 0,
  skipShout: null,
  impact: null,
  shotRockId: null,
  endScores: [],
  iceFactor: 1,
  lastThrow: null,
  stats: {
    you: { takeouts: 0, drawsInHouse: 0, bestDist: null },
    ai: { takeouts: 0, drawsInHouse: 0, bestDist: null },
  },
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

function refreshPreview() {
  const shot = shotRock(state.stones);
  state.shotRockId = shot ? shot.id : null;
  if (state.mode === 'aim' && state.turn === 'you') {
    state.preview = previewThrow(
      state.stones,
      state.aim.angle,
      powerToSpeed(state.aim.power),
      state.aim.curl,
      state.iceFactor,
    );
    state.hackStone = createStone('you', SHEET.hackX, SHEET.centreY);
  } else if (state.mode === 'aiAim' && state.aiShot) {
    state.preview = previewThrow(
      state.stones,
      state.aiShot.angle,
      state.aiShot.speed,
      state.aiShot.curl,
      state.iceFactor,
    );
    state.hackStone = createStone('ai', SHEET.hackX, SHEET.centreY);
  } else {
    state.preview = null;
  }
}

// Call a shot from the book: the skip's plan sets aim, weight and curl,
// which the player can then fine-tune with mouse, charge and Q/E.
function applyShotCall(shotId) {
  state.selectedShot = shotId;
  state.shotPlan = CALL_SHOT[shotId](state, 'you');
  state.skipShout = SKIP_SHOUTS[shotId];
  state.aim.angle = state.shotPlan.angle;
  state.aim.power = Math.round(state.shotPlan.power);
  state.aim.curl = state.shotPlan.curl;
  setMessage(state.shotPlan.label, 'Mouse fine-aims · hold & release at the tick · Tab changes shot');
  refreshPreview();
}

function startMatch() {
  const mode = MATCH_MODES.find((m) => m.id === state.matchMode) ?? MATCH_MODES[0];
  state.matchModeLabel = mode.label;
  state.endsTotal = mode.ends;
  state.stonesPerTeam = mode.stones ?? STONES_PER_TEAM;
  if (mode.id === 'tournament') state.difficulty = Math.max(state.difficulty, 2);
  state.score = { you: 0, ai: 0 };
  state.endScores = [];
  state.stats = {
    you: { takeouts: 0, drawsInHouse: 0, bestDist: null },
    ai: { takeouts: 0, drawsInHouse: 0, bestDist: null },
  };
  state.end = 1;
  state.hammer = 'you';
  state.difficultyLabel = DIFFICULTIES[state.difficulty].label;
  startEnd();
}

const ICE_BY_END = [1.0, 0.96, 1.03, 0.98, 1.01, 0.95, 1.04, 0.99];

function startEnd() {
  state.iceFactor = ICE_BY_END[(state.end - 1) % ICE_BY_END.length];
  state.impact = null;
  state.shotCall = null;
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
    state.aim.charging = false;
    state.recommendedShot = recommendShot(state, 'you');
    applyShotCall(state.recommendedShot);
    const lastStone = state.thrown.you === state.stonesPerTeam - 1;
    if (lastStone && state.hammer === 'you') {
      setMessage('Your hammer stone — make it count!', state.hint);
    }
  } else {
    state.mode = 'aiAim';
    state.aiShot = chooseAiShot(state);
    state.selectedShot = state.aiShot.id;
    state.recommendedShot = state.aiShot.id;
    state.shotPlan = state.aiShot;
    state.aiTimer = 1.15;
    setMessage(state.aiShot.label + '…', 'Ember is reading the ice');
  }
  refreshPreview();
}

function throwStone(team, angle, speed, curl) {
  const stone = createStone(team, SHEET.hackX, SHEET.centreY);
  const shotId = team === 'you' ? state.selectedShot : (state.shotPlan?.id ?? 'draw');
  state.lastThrow = {
    team,
    shotId,
    opponentInHouse: state.stones
      .filter((s) => !s.out && s.team !== team && distance(s, HOUSE) <= HOUSE.radius)
      .map((s) => s.id),
  };
  if (shotId === 'takeout' || shotId === 'freeze' || shotId === 'raise') {
    state.shotCall = {
      text: shotId.toUpperCase() + '!',
      team,
      x: HOUSE.x - 30,
      y: 168,
      scale: shotId === 'takeout' ? 1.08 : 0.92,
    };
    state.shotCallUntil = state.time + 2.4;
  }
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
  // Match statistics: takeouts removed, draws finished in the house,
  // and the closest draw to the button for the MVP panel.
  if (state.lastThrow && state.activeStone) {
    const thrown = state.activeStone;
    const stats = state.stats[state.lastThrow.team];
    const removed = state.lastThrow.opponentInHouse.filter((id) => {
      const stone = state.stones.find((s) => s.id === id);
      return !stone || stone.out || distance(stone, HOUSE) > HOUSE.radius;
    }).length;
    stats.takeouts += removed;
    if (!thrown.out && distance(thrown, HOUSE) <= HOUSE.radius) {
      stats.drawsInHouse++;
      const dist = distance(thrown, HOUSE);
      if (stats.bestDist === null || dist < stats.bestDist) stats.bestDist = dist;
    }
    state.lastThrow = null;
  }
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
  state.endScores[state.end - 1] = {
    you: result.team === 'you' ? result.points : 0,
    ai: result.team === 'ai' ? result.points : 0,
  };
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
  if (state.impact) {
    state.impact.age += dt * 1.5;
    if (state.impact.age >= 1) state.impact = null;
  }
  if (state.shotCall && state.time > state.shotCallUntil) state.shotCall = null;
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
    const events = stepStones(state.stones, dt, state.sweeping ? active.id : null, state.iceFactor);
    for (const event of events) {
      if (event.type === 'clack') {
        sound.clack(event.strength);
        spawnParticles(event.x, event.y, '#ffffff', 14, 150);
        if (event.strength > 0.22) {
          state.impact = { x: event.x, y: event.y, age: 0, strength: 0.65 + event.strength * 0.7 };
        }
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
        spawnParticles(active.x + 32, active.y, 'rgba(200,240,255,0.9)', 2, 55);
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

function shotMenuHit(point) {
  const { x, y, buttonW, buttonH, gap } = SHOT_MENU;
  for (let i = 0; i < SHOT_TYPES.length; i++) {
    const bx = x + i * (buttonW + gap);
    if (point.x >= bx && point.x <= bx + buttonW && point.y >= y && point.y <= y + buttonH) {
      return SHOT_TYPES[i].id;
    }
  }
  return null;
}

canvas.addEventListener('pointerdown', (event) => {
  sound.ensureStarted();
  state.mouse = toLogical(event);
  if (state.help) {
    state.help = false;
    return;
  }
  if (state.mode === 'title') {
    // Menu rows and difficulty pills choose; anywhere else starts.
    for (let i = 0; i < MATCH_MODES.length; i++) {
      const ry = TITLE_MENU.y + i * (TITLE_MENU.rowH + TITLE_MENU.gap);
      if (state.mouse.x >= TITLE_MENU.x && state.mouse.x <= TITLE_MENU.x + TITLE_MENU.w &&
          state.mouse.y >= ry && state.mouse.y <= ry + TITLE_MENU.rowH) {
        state.matchMode = MATCH_MODES[i].id;
        state.matchModeLabel = MATCH_MODES[i].label;
        state.endsTotal = MATCH_MODES[i].ends;
        setMessage(`${MATCH_MODES[i].label} selected`, 'Click or press Enter to play');
        return;
      }
    }
    const pillY = TITLE_MENU.y + MATCH_MODES.length * (TITLE_MENU.rowH + TITLE_MENU.gap) + 18;
    if (state.mouse.y >= pillY && state.mouse.y <= pillY + 32) {
      const pillRanges = [[98, 208], [218, 340], [350, 528]];
      const idx = pillRanges.findIndex(([a, b]) => state.mouse.x >= a && state.mouse.x <= b);
      if (idx >= 0) {
        state.difficulty = idx + 1;
        state.difficultyLabel = DIFFICULTIES[state.difficulty].label;
        setMessage(`Difficulty: ${state.difficultyLabel}`, 'Click or press Enter to play');
        return;
      }
    }
    startMatch();
    return;
  }
  if (state.mode === 'matchEnd') {
    startMatch();
    return;
  }
  if (state.mode === 'aim' && state.turn === 'you') {
    const shotId = shotMenuHit(state.mouse);
    if (shotId) {
      applyShotCall(shotId);
      return;
    }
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
  } else if (key === 'tab') {
    event.preventDefault();
    if (state.mode === 'aim' && state.turn === 'you') {
      const idx = SHOT_TYPES.findIndex((shot) => shot.id === state.selectedShot);
      applyShotCall(SHOT_TYPES[(idx + 1) % SHOT_TYPES.length].id);
    } else if (state.mode === 'title') {
      const idx = MATCH_MODES.findIndex((m) => m.id === state.matchMode);
      const next = MATCH_MODES[(idx + 1) % MATCH_MODES.length];
      state.matchMode = next.id;
      state.matchModeLabel = next.label;
      state.endsTotal = next.ends;
    }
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

function resetStage() {
  state.stones = [];
  state.trail = [];
  state.particles = [];
  state.impact = null;
  state.shotCall = null;
  state.skipShout = null;
  state.stonesPerTeam = STONES_PER_TEAM;
  state.lastScore = null;
  state.lastEndResult = null;
  state.activeStone = null;
  state.sweeping = false;
  state.shotRockId = null;
  state.iceFactor = 0.97;
  state.stats = {
    you: { takeouts: 2, drawsInHouse: 3, bestDist: 18 },
    ai: { takeouts: 1, drawsInHouse: 2, bestDist: 26 },
  };
}

function stageScene(name) {
  resetStage();
  if (name === 'title') {
    state.mode = 'title';
    state.matchMode = 'tournament';
    state.matchModeLabel = 'Tournament';
    state.endsTotal = 6;
    state.end = 1;
    state.score = { you: 0, ai: 0 };
    state.endScores = [];
    state.hammer = 'you';
    state.turn = 'you';
    state.thrown = { you: 3, ai: 3 };
    state.selectedShot = 'draw';
    state.recommendedShot = 'draw';
    placeStone('you', 1002, 348, 0.4);
    placeStone('ai', 1054, 400, 1.8);
    placeStone('you', 956, 410, 2.6);
    placeStone('ai', 1098, 320, 0.9);
    placeStone('you', 806, 302, 1.9); // guard
    placeStone('ai', 1130, 432, 2.2);
    state.trail = curveTrail(SHEET.hackX, SHEET.centreY, 790, 310, 34);
    setMessage('Welcome to Aurora Curling', 'Choose a mode · click or press Enter to play');
  } else if (name === 'play') {
    // Cover: the takeout moment. Your stone has just smashed Ember's
    // shot rock out of the button; sweepers are on it, the skip is
    // shouting, nine stones crowd the house and the crowd is up.
    state.mode = 'sliding';
    state.matchMode = 'tournament';
    state.matchModeLabel = 'Tournament';
    state.endsTotal = 6;
    state.end = 6;
    state.score = { you: 5, ai: 5 };
    state.endScores = [
      { you: 2, ai: 0 }, { you: 0, ai: 1 }, { you: 1, ai: 2 },
      { you: 0, ai: 2 }, { you: 2, ai: 0 },
    ];
    state.hammer = 'you';
    state.turn = 'you';
    state.thrown = { you: 6, ai: 6 };
    state.selectedShot = 'takeout';
    state.recommendedShot = 'takeout';
    const struck = placeStone('ai', 893, 375, 1.2);
    struck.vx = 265;
    struck.vy = -118;
    struck.moving = true;
    placeStone('you', 1042, 408, 2.9);
    placeStone('ai', 1088, 318, 0.3);
    placeStone('you', 968, 298, 1.7);
    placeStone('ai', 1118, 398, 0.8);
    placeStone('you', 768, 280, 2.2); // guard
    placeStone('ai', 772, 432, 1.1); // guard
    placeStone('you', 920, 485, 2.5);
    placeStone('ai', 1150, 330, 1.6);
    const counter = placeStone('you', 1055, 470, 0.4);
    const active = placeStone('you', 845, 400, 0.8);
    active.vx = 335;
    active.vy = -30;
    active.moving = true;
    active.curl = 0.65;
    state.activeStone = active;
    state.sweeping = true;
    state.impact = { x: 869, y: 387, age: 0.3, strength: 0.95 };
    state.aim.power = 86;
    state.shotCall = { text: 'TAKEOUT!', team: 'you', x: 975, y: 168, scale: 1.08 };
    state.skipShout = SKIP_SHOUTS.takeout;
    state.lastScore = { team: 'you', points: 2, counting: [counter] };
    state.stats.you = { takeouts: 3, drawsInHouse: 2, bestDist: 14 };
    state.trail = curveTrail(SHEET.hackX, SHEET.centreY, 822, 406, 52);
    for (let i = 0; i < 52; i++) {
      state.particles.push({
        x: 752 + ((i * 53) % 150),
        y: 336 + ((i * 37) % 118) + Math.sin(i * 2.3) * 12,
        vx: 0, vy: 0,
        life: 0.35 + ((i * 29) % 60) / 100,
        size: 1.8 + ((i * 17) % 30) / 10,
        colour: i % 3 ? '#ffffff' : '#bfe9ff',
      });
    }
    setMessage('Final end, tied 5–5 — takeout for the title!', 'Hold the mouse to sweep: farther and straighter');
  } else if (name === 'aim') {
    // Hammer stone, tied match: the skip calls the takeout, the target
    // crosshair sits on Ember's shot rock and the preview bends in.
    state.mode = 'aim';
    state.matchMode = 'tournament';
    state.matchModeLabel = 'Tournament';
    state.endsTotal = 6;
    state.end = 5;
    state.score = { you: 5, ai: 5 };
    state.endScores = [
      { you: 2, ai: 1 }, { you: 0, ai: 2 }, { you: 2, ai: 0 }, { you: 1, ai: 2 },
    ];
    state.hammer = 'you';
    state.turn = 'you';
    state.thrown = { you: 7, ai: 8 };
    placeStone('ai', 1018, 348, 1.1); // shot rock
    placeStone('you', 972, 402, 2.4);
    placeStone('ai', 1092, 410, 0.5);
    placeStone('you', 788, 260, 1.9); // guard
    placeStone('ai', 752, 472, 2.7); // guard
    placeStone('you', 1062, 292, 0.6);
    placeStone('ai', 930, 452, 1.5);
    state.recommendedShot = recommendShot(state, 'you');
    applyShotCall('takeout');
    state.trail = curveTrail(SHEET.hackX, SHEET.centreY, 760, 318, 30);
    state.stats.you = { takeouts: 3, drawsInHouse: 3, bestDist: 16 };
    setMessage('Your hammer stone — takeout for the lead!', 'Tab changes shot · hold & release at the TAKEOUT tick');
    refreshPreview();
  } else if (name === 'end') {
    // Championship result: confetti, trophy, end-by-end table, MVP.
    state.mode = 'matchEnd';
    state.matchMode = 'tournament';
    state.matchModeLabel = 'Tournament';
    state.endsTotal = 6;
    state.end = 6;
    state.score = { you: 7, ai: 5 };
    state.endScores = [
      { you: 2, ai: 0 }, { you: 0, ai: 1 }, { you: 2, ai: 0 },
      { you: 0, ai: 2 }, { you: 1, ai: 2 }, { you: 2, ai: 0 },
    ];
    state.hammer = 'ai';
    state.turn = 'you';
    state.thrown = { you: 8, ai: 8 };
    state.selectedShot = 'takeout';
    state.recommendedShot = 'draw';
    state.stats.you = { takeouts: 4, drawsInHouse: 6, bestDist: 9 };
    placeStone('you', 1006, 350, 0.7);
    placeStone('you', 968, 398, 2.1);
    placeStone('you', 1048, 402, 1.3);
    placeStone('ai', 1090, 320, 1.4);
    placeStone('ai', 1120, 420, 2.8);
    placeStone('you', 925, 300, 0.2);
    placeStone('ai', 800, 430, 1.9);
    state.lastScore = scoreEnd(state.stones);
    state.lastEndResult = { team: 'you', points: 2 };
    state.trail = curveTrail(SHEET.hackX, SHEET.centreY, 940, 366, 40);
    setMessage('You win the Northern Lights Championship!', 'Click or press Enter to play again');
  }
}

// A bending trail: straight-line travel plus a sinusoidal curl bulge,
// so staged scenes show the same bend the physics produces live.
function curveTrail(x0, y0, x1, y1, bulge = 30) {
  const points = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    points.push({
      x: x0 + (x1 - x0) * t,
      y: y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * bulge,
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
