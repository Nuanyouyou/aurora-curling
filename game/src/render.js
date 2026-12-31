// Aurora Curling — all canvas drawing: an aurora-lit outdoor arena at
// night (curtain aurora, snow-capped ridge, pine forest, floodlights),
// the sheet and house from above with glossy painted rings and aurora
// reflections on pebbled ice, granite stones with coloured handles,
// two sweepers working their brooms beside the sliding stone, ice
// spray particles, advertising boards, a big-screen scoreboard with
// end / hammer / score, and the title, help and end-of-end panels.

import { HOUSE, HOUSE_RINGS, SHEET, TEAMS, VIEW, clamp } from './config.js';

// Deterministic pseudo-random generator so the ice pebble, stars and
// crowd look the same on every frame (no shimmering).
function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function drawScene(ctx, state) {
  drawArena(ctx, state.time);
  drawSheet(ctx, state.time);
  drawBrushTrail(ctx, state.trail);
  drawAimPreview(ctx, state);
  for (const stone of state.stones) {
    if (!stone.out) drawStone(ctx, stone, state);
  }
  drawSweepers(ctx, state);
  drawIceSpray(ctx, state.particles);
  drawScoreboard(ctx, state);
  drawControlBar(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'endSummary') drawEndSummary(ctx, state);
  if (state.mode === 'matchEnd') drawMatchEnd(ctx, state);
  if (state.help) drawHelp(ctx);
  if (state.paused && state.mode !== 'title') drawPaused(ctx);
}

// ---------- Night arena: sky, aurora, ridge, forest, floodlights ----------

function drawArena(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#04101f');
  sky.addColorStop(0.4, '#0a2140');
  sky.addColorStop(0.75, '#0c2a44');
  sky.addColorStop(1, '#06182c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  drawStarsAndMoon(ctx, time);
  drawAuroraCurtains(ctx, time);
  drawMountainRidge(ctx);
  drawPineForest(ctx);
  drawFloodlightGlow(ctx);
}

function drawStarsAndMoon(ctx, time) {
  const rand = seeded(42);
  for (let i = 0; i < 220; i++) {
    const x = rand() * VIEW.width;
    const y = rand() * 150;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.4 + i * 1.7));
    ctx.globalAlpha = (0.2 + rand() * 0.75) * twinkle;
    ctx.fillStyle = '#ffffff';
    const s = rand() < 0.08 ? 2.6 : 1.5;
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1;
  // Crescent moon, top right.
  const moonGlow = ctx.createRadialGradient(1188, 44, 4, 1188, 44, 70);
  moonGlow.addColorStop(0, 'rgba(220,240,255,0.45)');
  moonGlow.addColorStop(1, 'rgba(220,240,255,0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(1100, -30, 180, 150);
  ctx.beginPath();
  ctx.arc(1188, 44, 19, 0, Math.PI * 2);
  ctx.fillStyle = '#eef6ff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1198, 38, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#0a2140';
  ctx.fill();
}

function drawAuroraCurtains(ctx, time) {
  // Layered translucent curtains with vertical ray streaks, drifting.
  const curtains = [
    { top: 'rgba(64,255,190,0.34)', bottom: 'rgba(64,255,190,0)', base: 8, depth: 96, amp: 22, speed: 0.32 },
    { top: 'rgba(70,190,255,0.26)', bottom: 'rgba(70,190,255,0)', base: 30, depth: 110, amp: 28, speed: 0.21 },
    { top: 'rgba(198,120,255,0.18)', bottom: 'rgba(198,120,255,0)', base: 56, depth: 92, amp: 18, speed: 0.15 },
  ];
  for (const curtain of curtains) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 14) {
      const y = curtain.base
        + Math.sin(x / 230 + time * curtain.speed) * curtain.amp
        + Math.sin(x / 71 - time * curtain.speed * 1.8) * 8;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = VIEW.width; x >= 0; x -= 14) {
      const y = curtain.base + curtain.depth
        + Math.sin(x / 230 + time * curtain.speed) * curtain.amp
        + Math.sin(x / 71 - time * curtain.speed * 1.8) * 8;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const fill = ctx.createLinearGradient(0, curtain.base - 20, 0, curtain.base + curtain.depth + 30);
    fill.addColorStop(0, curtain.top);
    fill.addColorStop(1, curtain.bottom);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  // Bright ray streaks inside the green curtain.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#8affdc';
  ctx.lineWidth = 5;
  for (let i = 0; i < 26; i++) {
    const x = 30 + i * 49 + Math.sin(time * 0.5 + i) * 9;
    const topY = 14 + Math.sin(x / 230 + time * 0.32) * 22;
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x - 14, topY + 84);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMountainRidge(ctx) {
  // Snow-capped ridge silhouettes behind the far boards.
  const ridge = [
    [0, 118], [120, 66], [230, 104], [360, 52], [480, 100], [610, 60],
    [730, 106], [860, 48], [985, 98], [1105, 64], [1280, 110],
  ];
  ctx.beginPath();
  ctx.moveTo(0, 126);
  for (const [x, y] of ridge) ctx.lineTo(x, y);
  ctx.lineTo(VIEW.width, 126);
  ctx.closePath();
  const rock = ctx.createLinearGradient(0, 40, 0, 126);
  rock.addColorStop(0, '#1b3a5c');
  rock.addColorStop(1, '#102a46');
  ctx.fillStyle = rock;
  ctx.fill();
  // Snow caps on the peaks.
  ctx.fillStyle = 'rgba(235,246,255,0.92)';
  for (const [x, y] of ridge) {
    if (y > 80) continue;
    ctx.beginPath();
    ctx.moveTo(x - 17, y + 15);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 17, y + 15);
    ctx.lineTo(x + 6, y + 10);
    ctx.lineTo(x, y + 16);
    ctx.lineTo(x - 7, y + 10);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPineForest(ctx) {
  // Two depth layers of pines with snowy tips along the top boards.
  const layers = [
    { baseY: 124, colour: '#0d3a34', minH: 30, maxH: 58, step: 30, seed: 7 },
    { baseY: 128, colour: '#082a28', minH: 20, maxH: 40, step: 24, seed: 13 },
  ];
  for (const layer of layers) {
    const rand = seeded(layer.seed);
    for (let x = -14; x < VIEW.width + 14; x += layer.step) {
      const h = layer.minH + rand() * (layer.maxH - layer.minH);
      const w = layer.step * 0.95;
      ctx.fillStyle = layer.colour;
      for (let tier = 0; tier < 3; tier++) {
        const tierY = layer.baseY - (h * tier) / 3;
        const tierW = w * (1 - tier * 0.26);
        ctx.beginPath();
        ctx.moveTo(x - tierW / 2, tierY);
        ctx.lineTo(x, tierY - h / 2.4);
        ctx.lineTo(x + tierW / 2, tierY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(230,244,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(x - 4, layer.baseY - h + 9);
      ctx.lineTo(x, layer.baseY - h - 2);
      ctx.lineTo(x + 4, layer.baseY - h + 9);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawFloodlightGlow(ctx) {
  for (const x of [170, 640, 1110]) {
    const glow = ctx.createRadialGradient(x, 92, 4, x, 92, 230);
    glow.addColorStop(0, 'rgba(255,246,200,0.34)');
    glow.addColorStop(0.5, 'rgba(255,246,200,0.10)');
    glow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 230, -60, 460, 340);
    // Lamp head.
    ctx.fillStyle = '#d9ecff';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(x + i * 13, 88, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------- The sheet: boards, glossy ice, house ----------

function drawSheet(ctx, time) {
  drawAdvertisingBoards(ctx);
  drawIceSurface(ctx, time);
  drawBoardAdvertisements(ctx);
}

function drawAdvertisingBoards(ctx) {
  // Arena boards framing the sheet, with sponsor-style lettering.
  roundRect(ctx, SHEET.left - 18, SHEET.top - 18, SHEET.right - SHEET.left + 36, SHEET.bottom - SHEET.top + 36, 28);
  const board = ctx.createLinearGradient(0, SHEET.top - 18, 0, SHEET.bottom + 18);
  board.addColorStop(0, '#17456e');
  board.addColorStop(0.5, '#0f3355');
  board.addColorStop(1, '#0a2742');
  ctx.fillStyle = board;
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.65)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Gold trim line inside the boards.
  roundRect(ctx, SHEET.left - 9, SHEET.top - 9, SHEET.right - SHEET.left + 18, SHEET.bottom - SHEET.top + 18, 22);
  ctx.strokeStyle = 'rgba(255,217,77,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

}

function drawBoardAdvertisements(ctx) {
  // Board advertisements along the top and bottom edges.
  const ads = ['AURORA CURLING CLUB', 'NORTHERN LIGHTS CHAMPIONSHIP', 'EST. 2026', 'SWEEP HARD', 'DRAW TO THE BUTTON'];
  ctx.font = '800 12.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const slotW = (SHEET.right - SHEET.left) / ads.length;
  ads.forEach((text, i) => {
    const x = SHEET.left + slotW * (i + 0.5);
    ctx.fillStyle = i % 2 ? 'rgba(255,217,77,0.92)' : 'rgba(200,235,255,0.92)';
    ctx.fillText(text, x, SHEET.top - 5);
    ctx.fillStyle = i % 2 ? 'rgba(200,235,255,0.85)' : 'rgba(255,217,77,0.85)';
    ctx.fillText(ads[(i + 2) % ads.length], x, SHEET.bottom + 13);
  });
}

function drawIceSurface(ctx, time) {
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#e8f4fd');
  ice.addColorStop(0.45, '#d3e9f9');
  ice.addColorStop(0.75, '#e2f1fc');
  ice.addColorStop(1, '#cfe7f8');
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18);
  ctx.fillStyle = ice;
  ctx.fill();

  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18);
  ctx.clip();

  drawAuroraReflections(ctx, time);
  drawIceTexture(ctx);
  drawSheetLines(ctx);
  drawHouse(ctx, time);
  ctx.restore();
}

function drawAuroraReflections(ctx, time) {
  // Teal and violet aurora light smeared across the polished ice.
  const streaks = [
    { colour: 'rgba(64,230,190,0.13)', y: 210, h: 120, tilt: -0.16 },
    { colour: 'rgba(90,170,255,0.12)', y: 330, h: 150, tilt: -0.10 },
    { colour: 'rgba(198,120,255,0.09)', y: 470, h: 110, tilt: -0.20 },
    { colour: 'rgba(255,240,200,0.10)', y: 280, h: 70, tilt: -0.06 },
  ];
  for (const streak of streaks) {
    ctx.save();
    ctx.translate(VIEW.width / 2, streak.y + Math.sin(time * 0.4 + streak.y) * 6);
    ctx.rotate(streak.tilt);
    const sheen = ctx.createLinearGradient(0, -streak.h / 2, 0, streak.h / 2);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, streak.colour);
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-VIEW.width / 2, -streak.h / 2, VIEW.width, streak.h);
    ctx.restore();
  }
  // Floodlight pools on the ice.
  for (const x of [300, 700, 1050]) {
    const pool = ctx.createRadialGradient(x, SHEET.centreY, 10, x, SHEET.centreY, 300);
    pool.addColorStop(0, 'rgba(255,255,255,0.20)');
    pool.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(x - 300, SHEET.top, 600, SHEET.bottom - SHEET.top);
  }
}

function drawIceTexture(ctx) {
  // Pebbled ice: thousands of frozen droplets.
  const rand = seeded(99);
  for (let i = 0; i < 3400; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.38)' : 'rgba(110,165,215,0.20)';
    ctx.fillRect(x, y, 2, 2);
  }
  // Frost patches.
  const frost = seeded(123);
  for (let i = 0; i < 26; i++) {
    const x = SHEET.left + frost() * (SHEET.right - SHEET.left);
    const y = SHEET.top + frost() * (SHEET.bottom - SHEET.top);
    const r = 24 + frost() * 60;
    const patch = ctx.createRadialGradient(x, y, 2, x, y, r);
    patch.addColorStop(0, 'rgba(255,255,255,0.16)');
    patch.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = patch;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Old stone scratches arcing toward the house.
  ctx.strokeStyle = 'rgba(130,180,225,0.16)';
  ctx.lineWidth = 1.3;
  const scratch = seeded(55);
  for (let i = 0; i < 12; i++) {
    const y0 = SHEET.centreY + (scratch() - 0.5) * 260;
    const bend = (scratch() - 0.5) * 130;
    ctx.beginPath();
    ctx.moveTo(SHEET.hackX + 30, y0);
    ctx.quadraticCurveTo(640, y0 + bend, HOUSE.x - 60 + scratch() * 120, SHEET.centreY + (scratch() - 0.5) * 200);
    ctx.stroke();
  }
}

function drawSheetLines(ctx) {
  // Side lines and centre line.
  ctx.strokeStyle = 'rgba(60,110,170,0.35)';
  ctx.lineWidth = 2;
  for (const y of [SHEET.top + 46, SHEET.bottom - 46]) {
    ctx.beginPath();
    ctx.moveTo(SHEET.left, y);
    ctx.lineTo(SHEET.right, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(60,110,170,0.60)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SHEET.left, SHEET.centreY);
  ctx.lineTo(SHEET.right, SHEET.centreY);
  ctx.stroke();

  // The hack: rubber footholds the thrower pushes from.
  ctx.fillStyle = '#1d3d5f';
  roundRect(ctx, SHEET.hackX - 30, SHEET.centreY - 17, 40, 13, 5);
  ctx.fill();
  roundRect(ctx, SHEET.hackX - 30, SHEET.centreY + 5, 40, 13, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(SHEET.hackX - 24, SHEET.centreY - 13, 28, 3);
  ctx.fillRect(SHEET.hackX - 24, SHEET.centreY + 9, 28, 3);
  ctx.fillStyle = '#274b73';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', SHEET.hackX - 10, SHEET.centreY + 40);

  line(ctx, SHEET.hogLineX, '#d8443c', 7, 'HOG LINE');
  line(ctx, SHEET.teeLineX, 'rgba(60,110,170,0.8)', 3, null);
  line(ctx, SHEET.backLineX, 'rgba(60,110,170,0.8)', 3, 'BACK LINE');
}

function line(ctx, x, colour, width, label) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, SHEET.top);
  ctx.lineTo(x, SHEET.bottom);
  ctx.stroke();
  if (label) {
    ctx.font = '800 11.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText ? ctx.measureText(label).width + 16 : 86;
    const labelX = clamp(x, SHEET.left + w / 2 + 4, SHEET.right - w / 2 - 4);
    roundRect(ctx, labelX - w / 2, SHEET.bottom - 32, w, 20, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fill();
    ctx.fillStyle = colour;
    ctx.fillText(label, labelX, SHEET.bottom - 18);
  }
}

function drawHouse(ctx, time) {
  // Soft glow so the target pops against the ice.
  const glow = ctx.createRadialGradient(HOUSE.x, HOUSE.y, 30, HOUSE.x, HOUSE.y, HOUSE.radius + 46);
  glow.addColorStop(0, 'rgba(90,170,255,0.20)');
  glow.addColorStop(1, 'rgba(90,170,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, HOUSE.radius + 46, 0, Math.PI * 2);
  ctx.fill();

  // Glossy painted rings, lit from the top-left floodlights.
  for (const ring of HOUSE_RINGS) {
    const paint = ctx.createRadialGradient(
      HOUSE.x - ring.radius * 0.45, HOUSE.y - ring.radius * 0.5, ring.radius * 0.15,
      HOUSE.x, HOUSE.y, ring.radius,
    );
    paint.addColorStop(0, lighten(ring.colour, 0.28));
    paint.addColorStop(0.65, ring.colour);
    paint.addColorStop(1, lighten(ring.colour, -0.16));
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, ring.radius, 0, Math.PI * 2);
    ctx.fillStyle = paint;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Ice sheen sweeping across the rings.
  ctx.save();
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, HOUSE.radius, 0, Math.PI * 2);
  ctx.clip();
  const sheenX = HOUSE.x - 90 + Math.sin(time * 0.6) * 26;
  const sheen = ctx.createLinearGradient(sheenX - 60, 0, sheenX + 60, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.20)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(HOUSE.x - HOUSE.radius, HOUSE.y - HOUSE.radius, HOUSE.radius * 2, HOUSE.radius * 2);
  ctx.restore();

  // The button: gold centre the whole game revolves around.
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 9, 0, Math.PI * 2);
  const button = ctx.createRadialGradient(HOUSE.x - 3, HOUSE.y - 3, 1, HOUSE.x, HOUSE.y, 9);
  button.addColorStop(0, '#ffe98a');
  button.addColorStop(1, '#d9a514');
  ctx.fillStyle = button;
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,0,0.6)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = 'rgba(23,58,94,0.85)';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOUSE', HOUSE.x, HOUSE.y - HOUSE.radius - 14);
}

// Mix a #rrggbb colour toward white (amount > 0) or black (< 0).
function lighten(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (channel) => {
    const target = amount > 0 ? 255 : 0;
    return Math.round(channel + (target - channel) * Math.abs(amount));
  };
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `rgb(${r},${g},${b})`;
}


// ---------- Stones, brush trail, aim preview, sweepers ----------

export function drawStone(ctx, stone, state) {
  const team = TEAMS[stone.team];
  const counting =
    state.lastScore && state.lastScore.counting.some((s) => s.id === stone.id);
  // Contact shadow and team-coloured reflection on the ice.
  ctx.beginPath();
  ctx.ellipse(stone.x + 5, stone.y + 9, stone.r * 1.06, stone.r * 0.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,48,88,0.34)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(stone.x, stone.y + stone.r + 7, stone.r * 0.9, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = team.glow;
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;
  if (counting) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, stone.r + 8 + Math.sin(state.time * 5) * 2, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, stone.r + 13 + Math.sin(state.time * 5) * 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,217,77,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Polished granite body, lit from the floodlights.
  const granite = ctx.createRadialGradient(
    stone.x - 8, stone.y - 9, 3, stone.x, stone.y, stone.r,
  );
  granite.addColorStop(0, '#c3d4e4');
  granite.addColorStop(0.4, '#7d93ab');
  granite.addColorStop(0.78, '#46586e');
  granite.addColorStop(1, '#2a3c52');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, stone.r, 0, Math.PI * 2);
  ctx.fillStyle = granite;
  ctx.fill();
  ctx.strokeStyle = 'rgba(12,30,55,0.75)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // Granite speckles rotating with the stone.
  const rand = seeded(stone.id * 131);
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2 + stone.spin;
    const d = 4 + rand() * (stone.r - 7);
    ctx.fillStyle = rand() < 0.6 ? 'rgba(255,255,255,0.4)' : 'rgba(20,35,55,0.45)';
    ctx.fillRect(stone.x + Math.cos(a) * d, stone.y + Math.sin(a) * d, 1.9, 1.9);
  }
  // Running band: the narrow ring that actually touches the ice.
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, stone.r - 5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(235,246,255,0.75)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, stone.r - 9, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(20,40,65,0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Gooseneck handle in team colours, with a glossy top.
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.spin);
  ctx.beginPath();
  ctx.ellipse(1.5, 2.5, 14.5, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,25,45,0.35)';
  ctx.fill();
  roundRect(ctx, -14, -5, 28, 10, 5);
  const handle = ctx.createLinearGradient(0, -5, 0, 5);
  handle.addColorStop(0, lighten(team.handle, 0.35));
  handle.addColorStop(0.55, team.handle);
  handle.addColorStop(1, team.handleDark);
  ctx.fillStyle = handle;
  ctx.fill();
  ctx.strokeStyle = team.handleDark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fillStyle = team.handleDark;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-1.6, -1.6, 1.8, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fill();
  ctx.restore();
  // Specular highlight.
  ctx.beginPath();
  ctx.ellipse(stone.x - 9, stone.y - 11, 7.5, 4.2, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fill();
}

function drawBrushTrail(ctx, trail) {
  if (trail.length < 2) return;
  // Polished frost ribbon where the brooms have swept.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pass of [
    { width: 38, style: 'rgba(255,255,255,0.18)' },
    { width: 24, style: 'rgba(170,240,255,0.26)' },
    { width: 11, style: 'rgba(255,255,255,0.45)' },
  ]) {
    ctx.beginPath();
    trail.forEach((point, i) => {
      if (i === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.strokeStyle = pass.style;
    ctx.lineWidth = pass.width;
    ctx.stroke();
  }
  // Bristle streaks across the trail.
  ctx.strokeStyle = 'rgba(110,185,235,0.5)';
  ctx.lineWidth = 1.7;
  for (let i = 2; i < trail.length; i += 2) {
    const p = trail[i];
    const q = trail[i - 1];
    const dx = p.x - q.x;
    const dy = p.y - q.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 16;
    const ny = (dx / len) * 16;
    ctx.beginPath();
    ctx.moveTo(p.x - nx, p.y - ny);
    ctx.lineTo(p.x + nx, p.y + ny);
    ctx.stroke();
  }
}

function drawAimPreview(ctx, state) {
  const showAim =
    (state.mode === 'aim' && state.turn === 'you') ||
    (state.mode === 'aiAim' && state.aiShot);
  if (!showAim || !state.preview) return;
  const { path, stop, out } = state.preview;
  const colour = state.turn === 'you' ? '#0a7d71' : '#a82e1e';
  // Glowing dotted trajectory, dots growing as the stone slows.
  path.forEach((point, i) => {
    if (i % 2 === 1) return;
    const t = i / Math.max(1, path.length - 1);
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3 + t * 3.4, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.globalAlpha = 0.45 + t * 0.55;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(point.x - 1, point.y - 1, 1.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  // Predicted stopping ring with a ghost stone inside.
  ctx.save();
  ctx.globalAlpha = 0.4;
  drawStone(ctx, { ...state.hackStone, x: stop.x, y: stop.y, spin: 0.8 }, state);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(stop.x, stop.y, 27 + Math.sin(state.time * 5) * 2.5, 0, Math.PI * 2);
  ctx.strokeStyle = out ? 'rgba(216,68,60,0.95)' : 'rgba(255,190,40,0.98)';
  ctx.lineWidth = 3.6;
  ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = out ? '#c0392b' : '#8a6100';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(out ? 'OUT!' : 'STOPS HERE', stop.x, stop.y - 38);
  // Stone waiting in the hack.
  drawStone(ctx, state.hackStone, state);
}

function drawSweepers(ctx, state) {
  if (!state.sweeping || !state.activeStone || state.activeStone.out) return;
  const stone = state.activeStone;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const team = TEAMS[stone.team];
  // Two sweepers flank the stone, brooms scrubbing the ice ahead of it.
  for (const side of [-1, 1]) {
    const sway = Math.sin(state.time * 24 + side * 1.6) * 13;
    const bx = stone.x + ux * 44 - uy * (side * 30 + sway * 0.4);
    const by = stone.y + uy * 44 + ux * (side * 30 + sway * 0.4);
    drawSweeperFigure(ctx, bx, by, ux, uy, side, sway, team, state.time);
  }
  // Shout banner.
  const labelX = stone.x + ux * 52;
  const labelY = stone.y + uy * 52 - 66;
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText('SWEEPING!').width + 26;
  roundRect(ctx, labelX - w / 2, labelY - 20, w, 27, 13);
  ctx.fillStyle = 'rgba(6,32,52,0.88)';
  ctx.fill();
  ctx.strokeStyle = team.handle;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SWEEPING!', labelX, labelY);
}

function drawSweeperFigure(ctx, bx, by, ux, uy, side, sway, team, time) {
  const angle = Math.atan2(uy, ux);
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(angle);
  // Skating shadow.
  ctx.beginPath();
  ctx.ellipse(2, 16, 30, 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,48,88,0.28)';
  ctx.fill();
  // Legs in a skating stride, animated with the sweep rhythm.
  const stride = Math.sin(time * 10 + side) * 9;
  ctx.strokeStyle = '#1d2f45';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, 2);
  ctx.lineTo(-30, 10 + stride * 0.4);
  ctx.moveTo(-16, -2);
  ctx.lineTo(-28, -12 - stride * 0.4);
  ctx.stroke();
  // Team jacket torso leaning into the sweep.
  roundRect(ctx, -30, -11, 34, 22, 10);
  const jacket = ctx.createLinearGradient(0, -11, 0, 11);
  jacket.addColorStop(0, lighten(team.handle, 0.3));
  jacket.addColorStop(1, team.handleDark);
  ctx.fillStyle = jacket;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // White chest stripe.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-30, -2.5, 34, 5);
  // Head with team cap.
  ctx.beginPath();
  ctx.arc(8, 0, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c49b';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(8, 0, 9.5, Math.PI * 0.85, Math.PI * 1.95);
  ctx.lineTo(8, 0);
  ctx.closePath();
  ctx.fillStyle = team.handleDark;
  ctx.fill();
  // Arms reaching to the broom.
  ctx.strokeStyle = team.handleDark;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(0, side * 8);
  ctx.lineTo(16, side * 4 + sway * 0.25);
  ctx.moveTo(-4, -side * 8);
  ctx.lineTo(12, -side * 3 - sway * 0.2);
  ctx.stroke();
  // Broom: shaft plus scrubbing head with bristles.
  ctx.strokeStyle = '#8a6b42';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(4, side * 2);
  ctx.lineTo(30, sway * 0.55);
  ctx.stroke();
  ctx.save();
  ctx.translate(34, sway * 0.6);
  roundRect(ctx, -6, -23, 13, 46, 5);
  ctx.fillStyle = team.handle;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.7;
  for (let i = -19; i <= 19; i += 4.5) {
    ctx.beginPath();
    ctx.moveTo(7, i);
    ctx.lineTo(14, i + 2.5);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function drawIceSpray(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- Big-screen scoreboard and control bar ----------

function drawScoreboard(ctx, state) {
  // Arena big screen: team panels, end, hammer, live indicator.
  roundRect(ctx, 288, 10, 704, 70, 18);
  const screen = ctx.createLinearGradient(0, 10, 0, 80);
  screen.addColorStop(0, 'rgba(10,38,66,0.96)');
  screen.addColorStop(1, 'rgba(5,20,40,0.96)');
  ctx.fillStyle = screen;
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,220,255,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  roundRect(ctx, 294, 15, 692, 60, 14);
  ctx.strokeStyle = 'rgba(255,217,77,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(`END ${state.end} / ${state.endsTotal}`, 640, 34);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText(`HAMMER: ${TEAMS[state.hammer].name}`, 640, 60);
  // Live dot.
  if (Math.sin(state.time * 4) > -0.4) {
    ctx.beginPath();
    ctx.arc(592, 29, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ff4d4d';
    ctx.fill();
  }
  ctx.fillStyle = '#ff8a8a';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('LIVE', 584, 33);

  drawTeamScore(ctx, state, 'you', 408);
  drawTeamScore(ctx, state, 'ai', 872);
}

function drawTeamScore(ctx, state, teamId, centreX) {
  const team = TEAMS[teamId];
  // Team colour chip with a miniature stone.
  ctx.beginPath();
  ctx.arc(centreX - 96, 34, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#54687f';
  ctx.fill();
  roundRect(ctx, centreX - 104, 31, 16, 6, 3);
  ctx.fillStyle = team.handle;
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = team.handle;
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText(team.name, centreX - 78, 41);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(state.score[teamId]), centreX + 42, 60);
  // Stones remaining as pips.
  const left = state.stonesPerTeam - state.thrown[teamId];
  for (let i = 0; i < state.stonesPerTeam; i++) {
    ctx.beginPath();
    ctx.arc(centreX - 104 + i * 17, 64, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = i < left ? team.handle : 'rgba(255,255,255,0.16)';
    ctx.fill();
    if (i < left) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  if (state.turn === teamId && (state.mode === 'aim' || state.mode === 'aiAim' || state.mode === 'sliding')) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 12.5px system-ui, sans-serif';
    const towardCentre = teamId === 'you' ? 1 : -1;
    ctx.fillText('● TO THROW', centreX + towardCentre * 96, 38);
  }
}

function drawControlBar(ctx, state) {
  roundRect(ctx, 70, 632, 1140, 72, 16);
  const bar = ctx.createLinearGradient(0, 632, 0, 704);
  bar.addColorStop(0, 'rgba(10,38,66,0.94)');
  bar.addColorStop(1, 'rgba(5,20,40,0.94)');
  ctx.fillStyle = bar;
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,220,255,0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(state.message, 94, 663);
  ctx.fillStyle = '#a9cdea';
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillText(state.hint, 94, 689);

  if (state.mode === 'aim' && state.turn === 'you') {
    drawPowerMeter(ctx, state);
    drawCurlMeter(ctx, state);
  } else {
    drawControlLegend(ctx, state);
  }
}

function drawControlLegend(ctx, state) {
  // Key legend chips on the right of the control bar.
  const chips = [
    ['Mouse', 'aim / sweep'],
    ['Q E', 'curl'],
    ['H', 'help'],
    ['M', state.muted ? 'unmute' : 'mute'],
    ['P', 'pause'],
  ];
  let x = 1210;
  ctx.font = '700 12.5px system-ui, sans-serif';
  for (let i = chips.length - 1; i >= 0; i--) {
    const [key, label] = chips[i];
    const w = ctx.measureText(`${key} ${label}`).width + 22;
    x -= w + 8;
    roundRect(ctx, x, 650, w, 36, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,210,255,0.4)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#d9ecff';
    ctx.textAlign = 'center';
    ctx.fillText(`${key} ${label}`, x + w / 2, 673);
  }
}

function drawPowerMeter(ctx, state) {
  const x = 790;
  const y = 646;
  const w = 258;
  ctx.fillStyle = '#a9cdea';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`POWER ${Math.round(state.aim.power)}% — hold & release`, x, y - 2);
  roundRect(ctx, x, y + 6, w, 18, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const power = state.aim.power;
  const gradient = ctx.createLinearGradient(x, 0, x + w, 0);
  gradient.addColorStop(0, '#2fd08c');
  gradient.addColorStop(0.62, '#ffd94d');
  gradient.addColorStop(1, '#e8503a');
  if (power > 1) {
    roundRect(ctx, x, y + 6, (w * power) / 100, 18, 9);
    ctx.fillStyle = gradient;
    ctx.fill();
  }
  // Segment ticks.
  ctx.fillStyle = 'rgba(6,24,44,0.55)';
  for (let i = 1; i < 10; i++) ctx.fillRect(x + (w * i) / 10 - 1, y + 6, 2, 18);
  // Draw-weight marker: the power that stops on the button.
  const drawPower = 52;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + (w * drawPower) / 100 - 1.5, y + 2, 3, 26);
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('draw', x + (w * drawPower) / 100, y + 40);
}

function drawCurlMeter(ctx, state) {
  const x = 1084;
  const y = 646;
  ctx.fillStyle = '#a9cdea';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const dir = state.aim.curl < -0.05 ? '◀ in-turn' : state.aim.curl > 0.05 ? 'out-turn ▶' : 'straight';
  ctx.fillText(`CURL Q/E · ${dir}`, x, y - 2);
  roundRect(ctx, x, y + 6, 104, 18, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const centre = x + 52;
  const offset = state.aim.curl * 44;
  ctx.fillStyle = '#12b5a5';
  roundRect(ctx, Math.min(centre, centre + offset), y + 6, Math.abs(offset) || 3, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(centre - 1, y + 3, 2, 24);
}

// ---------- Panels: title, end summary, match end, help ----------

function panel(ctx, x, y, w, h) {
  // Frosted-glass panel with aurora edge light.
  roundRect(ctx, x + 6, y + 10, w, h, 24);
  ctx.fillStyle = 'rgba(2,10,22,0.45)';
  ctx.fill();
  roundRect(ctx, x, y, w, h, 24);
  const glass = ctx.createLinearGradient(x, y, x + w, y + h);
  glass.addColorStop(0, 'rgba(10,44,74,0.95)');
  glass.addColorStop(0.6, 'rgba(6,28,52,0.95)');
  glass.addColorStop(1, 'rgba(8,36,60,0.95)');
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,230,200,0.75)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  roundRect(ctx, x + 5, y + 5, w - 10, h - 10, 20);
  ctx.strokeStyle = 'rgba(255,217,77,0.28)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawTrophy(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const gold = ctx.createLinearGradient(-20, -30, 20, 30);
  gold.addColorStop(0, '#ffe98a');
  gold.addColorStop(0.55, '#f5c542');
  gold.addColorStop(1, '#c98f0a');
  ctx.fillStyle = gold;
  // Cup.
  ctx.beginPath();
  ctx.moveTo(-20, -30);
  ctx.lineTo(20, -30);
  ctx.quadraticCurveTo(18, 2, 0, 8);
  ctx.quadraticCurveTo(-18, 2, -20, -30);
  ctx.fill();
  // Handles.
  ctx.strokeStyle = '#e8b93a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-24, -18, 9, Math.PI * 0.5, Math.PI * 1.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(24, -18, 9, Math.PI * 1.4, Math.PI * 0.5);
  ctx.stroke();
  // Stem and base.
  ctx.fillRect(-4, 8, 8, 12);
  roundRect(ctx, -16, 20, 32, 8, 3);
  ctx.fill();
  // Star on the cup.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★', 0, -8);
  ctx.restore();
}

function drawTitle(ctx, state) {
  panel(ctx, 84, 150, 548, 438);
  ctx.textAlign = 'left';
  const titleGrad = ctx.createLinearGradient(120, 0, 560, 0);
  titleGrad.addColorStop(0, '#5ae6c8');
  titleGrad.addColorStop(0.6, '#6fd3ff');
  titleGrad.addColorStop(1, '#c99aff');
  ctx.fillStyle = titleGrad;
  ctx.font = '900 60px system-ui, sans-serif';
  ctx.fillText('AURORA', 122, 226);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CURLING', 122, 288);
  drawTrophy(ctx, 556, 238, 1.15);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText('Northern Lights Championship', 124, 326);
  ctx.fillStyle = '#cfe6f7';
  ctx.font = '600 16.5px system-ui, sans-serif';
  const lines = [
    'Four ends against the Ember AI skip.',
    'Draw to the button, guard your shot rock,',
    'or take theirs out — the hammer throws last.',
  ];
  lines.forEach((text, i) => ctx.fillText(text, 124, 358 + i * 25));

  // Difficulty selector pills (keys 1 / 2 / 3).
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('DIFFICULTY', 124, 452);
  const levels = ['1 · Club', '2 · League', '3 · Championship'];
  let pillX = 124;
  levels.forEach((label, i) => {
    const selected = state.difficulty === i + 1;
    ctx.font = '800 14.5px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 28;
    roundRect(ctx, pillX, 462, w, 34, 17);
    ctx.fillStyle = selected ? '#12b5a5' : 'rgba(255,255,255,0.09)';
    ctx.fill();
    ctx.strokeStyle = selected ? '#5ae6c8' : 'rgba(140,210,255,0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = selected ? '#04222e' : '#d9ecff';
    ctx.textAlign = 'center';
    ctx.fillText(label, pillX + w / 2, 484);
    ctx.textAlign = 'left';
    pillX += w + 12;
  });

  ctx.fillStyle = '#cfe6f7';
  ctx.font = '600 15.5px system-ui, sans-serif';
  ctx.fillText('Mouse aims · hold & release for power · Q/E curl', 124, 528);
  ctx.fillText('Hold mouse to sweep · H help · M mute · P pause', 124, 553);
  ctx.fillStyle = '#5ae6c8';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.globalAlpha = 0.74 + Math.sin(state.time * 4) * 0.26;
  ctx.fillText('▶  Click or press Enter to play', 124, 582);
  ctx.globalAlpha = 1;
}

function drawEndSummary(ctx, state) {
  panel(ctx, 84, 178, 496, 356);
  const result = state.lastEndResult;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText(`END ${state.end} COMPLETE`, 122, 230);
  drawTrophy(ctx, 512, 238, 0.8);
  ctx.font = '900 42px system-ui, sans-serif';
  if (!result || result.team === null) {
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Blank end', 122, 284);
  } else {
    ctx.fillStyle = TEAMS[result.team].handle;
    ctx.fillText(`${TEAMS[result.team].name} scores ${result.points}`, 122, 284);
  }
  // Score table.
  const rows = [
    ['YOU', state.score.you, TEAMS.you.handle],
    ['AI', state.score.ai, TEAMS.ai.handle],
  ];
  rows.forEach(([name, score, colour], i) => {
    const y = 316 + i * 46;
    roundRect(ctx, 122, y, 420, 38, 11);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.fillStyle = colour;
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(name, 142, y + 26);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(String(score), 522, y + 29);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#cfe6f7';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(
    state.end >= state.endsTotal
      ? 'That was the final end.'
      : `Hammer passes to ${TEAMS[state.hammer].name} for end ${state.end + 1}.`,
    122,
    446,
  );
  ctx.fillText('Gold-ringed stones are the counters.', 122, 472);
  ctx.fillStyle = '#5ae6c8';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(
    state.end >= state.endsTotal ? '▶  Click for the final result' : '▶  Click for the next end',
    122,
    510,
  );
}

function drawMatchEnd(ctx, state) {
  panel(ctx, 84, 178, 540, 356);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText('FINAL RESULT', 122, 232);
  drawTrophy(ctx, 548, 262, 1.3);
  ctx.font = '900 46px system-ui, sans-serif';
  if (state.score.you === state.score.ai) {
    ctx.fillStyle = '#ffffff';
    ctx.fillText('A tied match!', 122, 292);
  } else {
    const winner = state.score.you > state.score.ai ? 'you' : 'ai';
    ctx.fillStyle = TEAMS[winner].handle;
    ctx.fillText(winner === 'you' ? 'You win the aurora!' : 'Ember takes it', 122, 292);
  }
  ctx.fillStyle = '#cfe6f7';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText(`YOU ${state.score.you} — ${state.score.ai} AI`, 122, 350);
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillText(`Difficulty: ${state.difficultyLabel} · ${state.endsTotal} ends`, 122, 388);
  ctx.fillStyle = '#5ae6c8';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText('▶  Click or press Enter to play again', 122, 468);
}

function drawHelp(ctx) {
  panel(ctx, 320, 140, 640, 452);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 31px system-ui, sans-serif';
  ctx.fillText('How to curl', 364, 196);
  ctx.fillStyle = '#cfe6f7';
  ctx.font = '600 17px system-ui, sans-serif';
  const lines = [
    'Aim with the mouse — the dotted line previews the shot,',
    'and the dashed ring shows where the stone will stop.',
    'Hold mouse or Space to charge power, release to throw.',
    'The white tick on the power bar is draw weight to the button.',
    'Q / E (or ← / →) sets curl: the stone bends as it slows.',
    'While your stone slides, hold the mouse to sweep:',
    'sweeping polishes the ice (see the brush trail), so the',
    'stone travels farther and curls less.',
    'Stones stopping short of the hog line are removed.',
    'Closest stone to the button scores; the hammer throws last.',
    '',
    'P pause · M mute · H close help · R restart match',
  ];
  lines.forEach((text, i) => ctx.fillText(text, 364, 238 + i * 27.5));
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4,14,28,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Paused — press P to resume', VIEW.width / 2, VIEW.height / 2);
}
