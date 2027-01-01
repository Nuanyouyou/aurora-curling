// Aurora Curling — the Ember AI skip. It reads the house the way a
// human skip would, using the same shot-call book as the player
// (shots.js): take out or freeze the opponent's shot rock, guard its
// own, raise a guard late, and draw with the hammer. Difficulty only
// changes how faithfully Ember executes the called shot.

import { DIFFICULTIES, HOUSE, clamp, distance } from './config.js';
import { shotRock } from './physics.js';
import { planShot, recommendShot } from './shots.js';

// Gaussian-ish noise from three uniform draws, scaled by sigma.
function noise(sigma) {
  return ((Math.random() + Math.random() + Math.random()) / 1.5 - 1) * sigma * 1.7;
}

export function chooseAiShot(state) {
  const skill = DIFFICULTIES[state.difficulty];
  const shot = shotRock(state.stones);
  const aiStonesLeft = state.stonesPerTeam - state.thrown.ai;
  let shotId = recommendShot(state, 'ai');

  // Ember does not always find the perfect call at lower levels: a
  // club skip sometimes draws when the takeout was on.
  if (shotId === 'takeout' && Math.random() > skill.takeoutChance) {
    shotId = Math.random() < 0.5 ? 'freeze' : 'draw';
  }
  // Late in the end, with a guard already up and the hammer coming,
  // a championship skip raises the guard instead of adding another.
  if (
    shotId === 'guard' &&
    aiStonesLeft <= 2 &&
    state.difficulty >= 2 &&
    state.stones.some(
      (stone) => !stone.out && stone.team === 'ai' && distance(stone, HOUSE) > HOUSE.radius,
    )
  ) {
    shotId = 'raise';
  }

  const plan = planShot(state, 'ai', shotId);
  const labels = {
    draw: aiStonesLeft === 1 && state.hammer === 'ai'
      ? 'Ember draws for the hammer shot'
      : 'Ember draws to the button',
    guard: 'Ember puts up a guard',
    takeout: 'Ember calls the takeout',
    freeze: 'Ember freezes onto your shot rock',
    raise: 'Ember raises the guard',
  };
  return {
    ...plan,
    angle: clamp(plan.angle + noise(skill.angleNoise), -0.34, 0.34),
    speed: clamp(plan.speed * (1 + noise(skill.powerNoise)), 260, 660),
    label: labels[shotId] ?? plan.label,
  };
}
