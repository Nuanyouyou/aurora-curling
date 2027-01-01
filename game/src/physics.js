// Aurora Curling — stone physics: ice friction, curl, sweeping and
// elastic stone-on-stone collisions. Pure functions, no DOM, so the
// same code drives the game, the aim preview and the AI's planning.

import {
  CURL_ACCEL,
  FRICTION,
  HOUSE,
  SHEET,
  STONE_RADIUS,
  SWEPT_FRICTION_FACTOR,
  distance,
} from './config.js';

let nextStoneId = 1;

export function createStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    r: STONE_RADIUS,
    curl: 0,
    spin: Math.random() * Math.PI * 2,
    moving: false,
    out: false,
    fade: 1,
  };
}

export function releaseStone(stone, angle, speed, curl) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.curl = curl;
  stone.moving = true;
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyStoneMoving(stones) {
  return stones.some((stone) => stone.moving && !stone.out);
}

// Advance every stone by dt seconds. `sweepingId` is the stone being
// swept right now (or null). Returns collision events for sound/particles.
export function stepStones(stones, dt, sweepingId = null, iceFactor = 1) {
  const events = [];
  const subSteps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / subSteps;
  for (let step = 0; step < subSteps; step++) {
    for (const stone of stones) {
      if (!stone.moving || stone.out) continue;
      applyIceForces(stone, h, stone.id === sweepingId, iceFactor);
      stone.x += stone.vx * h;
      stone.y += stone.vy * h;
      stone.spin += stone.curl * h * 0.9;
      if (isOutOfPlay(stone)) {
        stone.out = true;
        stone.moving = false;
        events.push({ type: 'out', stone });
      }
    }
    resolveCollisions(stones, events);
  }
  return events;
}

function applyIceForces(stone, dt, swept, iceFactor = 1) {
  const speed = stoneSpeed(stone);
  if (speed <= 0) {
    stone.moving = false;
    return;
  }
  // Curl: a turning stone bends sideways, more as it slows down.
  if (stone.curl !== 0) {
    const bend = CURL_ACCEL * stone.curl * Math.min(1, 260 / Math.max(speed, 60));
    const perpX = -stone.vy / speed;
    const perpY = stone.vx / speed;
    stone.vx += perpX * bend * dt * (swept ? 0.45 : 1);
    stone.vy += perpY * bend * dt * (swept ? 0.45 : 1);
  }
  const friction = FRICTION * iceFactor * (swept ? SWEPT_FRICTION_FACTOR : 1);
  const newSpeed = Math.max(0, speed - friction * dt);
  if (newSpeed === 0) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
  } else {
    stone.vx *= newSpeed / speed;
    stone.vy *= newSpeed / speed;
  }
}

function resolveCollisions(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.r + b.r;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate overlapping stones.
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      // Equal-mass elastic exchange along the line of centres,
      // with a little energy lost to the granite 'clack'.
      const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relNormal < 0) {
        const restitution = 0.94;
        const impulse = (-(1 + restitution) * relNormal) / 2;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;
        a.moving = stoneSpeed(a) > 1;
        b.moving = stoneSpeed(b) > 1;
        // A struck stone keeps a hint of the shooter's rotation.
        b.curl = a.curl * 0.35;
        events.push({
          type: 'clack',
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          strength: Math.min(1, Math.abs(relNormal) / 320),
        });
      }
    }
  }
}

function isOutOfPlay(stone) {
  return (
    stone.x > SHEET.right + 30 ||
    stone.x < SHEET.left - 40 ||
    stone.y < SHEET.top - 6 ||
    stone.y > SHEET.bottom + 6
  );
}

// Stones that stop short of the hog line without touching another
// stone are removed, as in real curling.
export function removeShortStones(stones, touchedIds) {
  let removed = 0;
  for (const stone of stones) {
    if (!stone.out && !stone.moving && stone.x < SHEET.hogLineX && !touchedIds.has(stone.id)) {
      stone.out = true;
      removed++;
    }
  }
  return removed;
}

// Simulate a throw on a copy of the sheet for the aim preview.
// Returns sampled path points and where the thrown stone stops.
export function previewThrow(stones, angle, speed, curl, iceFactor = 1) {
  const ghost = createStone('you', SHEET.hackX, SHEET.centreY);
  releaseStone(ghost, angle, speed, curl);
  const copies = stones
    .filter((stone) => !stone.out)
    .map((stone) => ({ ...stone, vx: 0, vy: 0, moving: false }));
  const all = [...copies, ghost];
  const path = [{ x: ghost.x, y: ghost.y }];
  let touched = false;
  for (let t = 0; t < 8 && anyStoneMoving(all); t += 1 / 60) {
    const events = stepStones(all, 1 / 60, null, iceFactor);
    if (events.some((event) => event.type === 'clack')) touched = true;
    if (Math.round(t * 60) % 4 === 0) path.push({ x: ghost.x, y: ghost.y });
  }
  path.push({ x: ghost.x, y: ghost.y });
  return { path, stop: { x: ghost.x, y: ghost.y }, touched, out: ghost.out };
}

// Score an end: the team with the closest stone to the button counts
// one for every stone nearer than the opponent's best. Stones must
// touch the house to count.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((stone) => !stone.out && distance(stone, HOUSE) <= HOUSE.radius + stone.r * 0.55)
    .map((stone) => ({ stone, dist: distance(stone, HOUSE) }))
    .sort((a, b) => a.dist - b.dist);
  if (inHouse.length === 0) return { team: null, points: 0, counting: [] };
  const winningTeam = inHouse[0].stone.team;
  const counting = [];
  for (const entry of inHouse) {
    if (entry.stone.team !== winningTeam) break;
    counting.push(entry.stone);
  }
  return { team: winningTeam, points: counting.length, counting };
}

export function shotRock(stones) {
  const inHouse = stones
    .filter((stone) => !stone.out && distance(stone, HOUSE) <= HOUSE.radius + stone.r * 0.55)
    .sort((a, b) => distance(a, HOUSE) - distance(b, HOUSE));
  return inHouse[0] ?? null;
}
