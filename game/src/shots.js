// Aurora Curling — the shot-call book. Five real curling shots, each
// planned from the live position: where to aim, how hard to throw and
// which way to curl. The player's shot menu and the Ember AI skip both
// plan through here, so a called shot means the same thing on both
// sides of the sheet — only the execution noise differs.

import {
  FRICTION,
  HOUSE,
  MAX_RELEASE_SPEED,
  MIN_RELEASE_SPEED,
  SHEET,
  STONE_RADIUS,
  clamp,
  distance,
} from './config.js';
import { shotRock } from './physics.js';

export const SHOT_TYPES = [
  { id: 'draw', label: 'DRAW', icon: '◎', blurb: 'soft weight to the button' },
  { id: 'guard', label: 'GUARD', icon: '▲', blurb: 'park one in front of the house' },
  { id: 'takeout', label: 'TAKEOUT', icon: '✕', blurb: 'firm weight, remove their shot' },
  { id: 'freeze', label: 'FREEZE', icon: '❄', blurb: 'draw tight onto their stone' },
  { id: 'raise', label: 'RAISE', icon: '↑', blurb: 'tap your guard into the house' },
];

export function shotType(id) {
  return SHOT_TYPES.find((shot) => shot.id === id) ?? SHOT_TYPES[0];
}

// Release speed that stops a stone after travelling `dist` pixels on
// ice with the given friction factor (before sweeping).
export function speedForDistance(dist, iceFactor = 1) {
  return Math.sqrt(2 * FRICTION * iceFactor * Math.max(dist, 1));
}

export function speedToPower(speed) {
  const power = ((speed - MIN_RELEASE_SPEED) / (MAX_RELEASE_SPEED - MIN_RELEASE_SPEED)) * 100;
  return clamp(power, 0, 100);
}

export function powerToSpeed(power) {
  return MIN_RELEASE_SPEED + (power / 100) * (MAX_RELEASE_SPEED - MIN_RELEASE_SPEED);
}

// The power-bar tick for a textbook shot of each weight, used by the
// HUD so the player can feel guard / draw / takeout weight apart.
export function referencePower(shotId, iceFactor = 1) {
  const hackToButton = HOUSE.x - SHEET.hackX;
  if (shotId === 'guard') return speedToPower(speedForDistance(hackToButton - 235, iceFactor));
  if (shotId === 'takeout') return speedToPower(speedForDistance(hackToButton, iceFactor) * 1.3);
  return speedToPower(speedForDistance(hackToButton, iceFactor));
}

function nearestStone(stones, team, predicate = () => true) {
  return stones
    .filter((stone) => !stone.out && stone.team === team && predicate(stone))
    .sort((a, b) => distance(a, HOUSE) - distance(b, HOUSE))[0] ?? null;
}

// Plan one shot for `team`. Returns the aim the skip is calling:
// target point, release angle/speed/power, curl, and a human label.
export function planShot(state, team, shotId) {
  const iceFactor = state.iceFactor ?? 1;
  const opponent = team === 'you' ? 'ai' : 'you';
  const shot = shotRock(state.stones);
  const theirShot = shot && shot.team === opponent ? shot : null;
  const ourGuard = nearestStone(
    state.stones,
    team,
    (stone) => stone.x > SHEET.hogLineX && distance(stone, HOUSE) > HOUSE.radius,
  );

  let target;
  let weight = 1; // multiplier on dead-stop speed for the target
  let label;

  switch (shotId) {
    case 'guard': {
      // In front of the house, favouring the side our shot rock sits on
      // so the guard actually covers it.
      const coverY = shot && shot.team === team ? shot.y : HOUSE.y;
      target = { x: HOUSE.x - HOUSE.radius - 68, y: HOUSE.y + (coverY - HOUSE.y) * 0.55 };
      label = 'Guard up — protect the house';
      break;
    }
    case 'takeout': {
      target = theirShot
        ? { x: theirShot.x, y: theirShot.y }
        : { x: HOUSE.x, y: HOUSE.y };
      weight = 1.3; // firm enough that both stones roll clear
      label = theirShot ? 'Takeout called — remove their shot rock' : 'Takeout weight at the button';
      break;
    }
    case 'freeze': {
      // Stop touching their shot rock, on the hack side, so it cannot
      // be removed without moving ours too.
      target = theirShot
        ? { x: theirShot.x - STONE_RADIUS * 2 - 2, y: theirShot.y }
        : { x: HOUSE.x - STONE_RADIUS * 2, y: HOUSE.y };
      label = 'Freeze — draw tight onto their stone';
      break;
    }
    case 'raise': {
      // Tap our own guard forward into counting position.
      target = ourGuard
        ? { x: ourGuard.x, y: ourGuard.y }
        : { x: HOUSE.x - HOUSE.radius - 68, y: HOUSE.y };
      weight = 1.14; // gentle tap: guard travels, shooter stays
      label = ourGuard ? 'Raise — tap the guard into the house' : 'No guard to raise — draw instead';
      break;
    }
    case 'draw':
    default: {
      // To the button, shaded to the open side away from their shot.
      const shade = theirShot ? (theirShot.y <= HOUSE.y ? 34 : -34) : 0;
      target = { x: HOUSE.x + 6, y: HOUSE.y + shade };
      label = 'Draw to the button';
      break;
    }
  }

  const dist = Math.hypot(target.x - SHEET.hackX, target.y - SHEET.centreY);
  const speed = clamp(speedForDistance(dist, iceFactor) * weight, MIN_RELEASE_SPEED, MAX_RELEASE_SPEED);
  // Curl toward the target line: pick the turn that bends the stone
  // back onto the called line, and aim off by the expected bend.
  const curl = target.y >= SHEET.centreY ? -0.65 : 0.65;
  const aimY = target.y - curl * 44;
  const angle = clamp(Math.atan2(aimY - SHEET.centreY, target.x - SHEET.hackX), -0.34, 0.34);
  return {
    id: shotId,
    team,
    target,
    angle,
    speed,
    power: speedToPower(speed),
    curl,
    label,
  };
}

// What a thoughtful skip would call right now. Drives the "skip
// recommends" hint, the AI's strategy and the staged cover scene.
export function recommendShot(state, team) {
  const shot = shotRock(state.stones);
  const stonesLeft = state.stonesPerTeam - state.thrown[team];
  const lastStone = stonesLeft === 1;
  if (!shot) return 'draw';
  if (shot.team !== team) {
    // Their shot rock: remove it if it is exposed, freeze if it is
    // buried behind a guard, and never waste the hammer on a guard.
    const guardInFront = state.stones.some(
      (stone) =>
        !stone.out &&
        stone.x < shot.x - STONE_RADIUS &&
        Math.abs(stone.y - shot.y) < STONE_RADIUS * 1.6 &&
        distance(stone, HOUSE) > HOUSE.radius * 0.7,
    );
    if (guardInFront && !lastStone) return 'freeze';
    return 'takeout';
  }
  // We sit shot: protect it, unless it is the last stone and a second
  // counter is there for the taking.
  if (lastStone && state.hammer === team) return 'draw';
  return 'guard';
}

// A short tactical read of the end for the HUD ("You sit shot · hammer
// yours · 3 stones left"), so the plan is always legible.
export function tacticalRead(state) {
  const shot = shotRock(state.stones);
  const parts = [];
  if (!shot) parts.push('House empty');
  else parts.push(shot.team === 'you' ? 'You sit shot' : 'Ember sits shot');
  parts.push(state.hammer === 'you' ? 'hammer yours' : 'hammer Ember’s');
  const left = state.stonesPerTeam - state.thrown[state.turn];
  parts.push(`${left} stone${left === 1 ? '' : 's'} left`);
  return parts.join(' · ');
}

// Named shot calls, one per shot in the book. The menu, the AI skip
// and the staged scenes call these so the code reads like the game:
// callGuardShot(state, 'you') is exactly what the skip just shouted.
export function callDrawShot(state, team) { return planShot(state, team, 'draw'); }
export function callGuardShot(state, team) { return planShot(state, team, 'guard'); }
export function callTakeoutShot(state, team) { return planShot(state, team, 'takeout'); }
export function callFreezeShot(state, team) { return planShot(state, team, 'freeze'); }
export function callRaiseShot(state, team) { return planShot(state, team, 'raise'); }

export const CALL_SHOT = {
  draw: callDrawShot,
  guard: callGuardShot,
  takeout: callTakeoutShot,
  freeze: callFreezeShot,
  raise: callRaiseShot,
};

// The skip's shouted instruction for each call, shown as a banner
// strip over the ice while the stone is on its way.
export const SKIP_SHOUTS = {
  draw: 'DRAW TO THE BUTTON — SWEEP IT HOME!',
  guard: 'GUARD UP — COVER THE SHOT ROCK!',
  takeout: 'TAKE HIM OUT — SWEEP IT HOME!',
  freeze: 'FREEZE ON HIM — SOFT, SOFT!',
  raise: 'RAISE THE GUARD — TAP IT IN!',
};
