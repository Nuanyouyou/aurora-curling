// Aurora Curling — the Ember AI skip. It reads the house the way a
// human skip would: take out the shot rock when it is the opponent's,
// otherwise draw to the button or tuck in behind a guard.

import { DIFFICULTIES, FRICTION, HOUSE, SHEET, clamp } from './config.js';
import { shotRock } from './physics.js';

// Gaussian-ish noise from three uniform draws, scaled by sigma.
function noise(sigma) {
  return ((Math.random() + Math.random() + Math.random()) / 1.5 - 1) * sigma * 1.7;
}

// Release speed that stops a stone after travelling `dist` pixels.
function speedForDistance(dist) {
  return Math.sqrt(2 * FRICTION * Math.max(dist, 1));
}

export function chooseAiShot(state) {
  const skill = DIFFICULTIES[state.difficulty];
  const shot = shotRock(state.stones);
  const aiStonesLeft = state.stonesPerTeam - state.thrown.ai;
  let target;
  let speed;
  let label;

  if (shot && shot.team === 'you' && Math.random() < skill.takeoutChance) {
    // Takeout: hit the shot rock firmly enough to roll out of the house.
    target = { x: shot.x, y: shot.y };
    const dist = Math.hypot(target.x - SHEET.hackX, target.y - SHEET.centreY);
    speed = speedForDistance(dist) * 1.28;
    label = 'Ember calls the takeout';
  } else if (shot && shot.team === 'ai') {
    // Already sitting shot: add a guard in front of the house.
    target = { x: HOUSE.x - 215 + noise(26), y: HOUSE.y + noise(70) };
    const dist = Math.hypot(target.x - SHEET.hackX, target.y - SHEET.centreY);
    speed = speedForDistance(dist);
    label = 'Ember puts up a guard';
  } else {
    // Draw to the button, favouring the side away from trouble.
    const side = Math.random() < 0.5 ? -1 : 1;
    target = { x: HOUSE.x + noise(20), y: HOUSE.y + side * (14 + Math.random() * 34) };
    const dist = Math.hypot(target.x - SHEET.hackX, target.y - SHEET.centreY);
    speed = speedForDistance(dist);
    label = aiStonesLeft === 1 ? 'Ember draws for the hammer shot' : 'Ember draws to the button';
  }

  const curl = Math.random() < 0.5 ? -0.7 : 0.7;
  // Aim off-line by roughly the amount the curl will bend the stone back.
  const aimY = target.y - curl * 46;
  const angle = Math.atan2(aimY - SHEET.centreY, target.x - SHEET.hackX) + noise(skill.angleNoise);
  speed *= 1 + noise(skill.powerNoise);
  return {
    angle: clamp(angle, -0.34, 0.34),
    speed: clamp(speed, 300, 700),
    curl,
    target,
    label,
  };
}
