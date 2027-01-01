// Aurora Curling — all canvas drawing: an aurora-lit outdoor arena at
// night (curtain aurora, snow-capped ridge, pine forest, floodlights),
// the sheet and house from above with glossy painted rings and aurora
// reflections on pebbled ice, granite stones with coloured handles,
// two sweepers working their brooms beside the sliding stone, ice
// spray particles, advertising boards, a big-screen scoreboard with
// end / hammer / score, and the title, help and end-of-end panels.

import {
  HOUSE, HOUSE_RINGS, MATCH_MODES, SHEET, SHOT_MENU, TEAMS, TITLE_MENU, VIEW,
  clamp, iceSpeedSeconds,
} from './config.js';
import { SHOT_TYPES, referencePower, shotType, tacticalRead } from './shots.js';
import { drawConfetti, drawCrowdStands } from './crowd.js';
import {
  drawCurlTrajectory, drawImpactBurst, drawMotionStreaks, drawShotCallBanner,
} from './effects.js';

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
  const excitement = state.impact ? 1
    : state.mode === 'matchEnd' ? 0.95
    : state.mode === 'sliding' ? 0.6
    : state.mode === 'endSummary' ? 0.7 : 0.3;
  drawArena(ctx, state.time);
  drawCrowdStands(ctx, state.time, excitement);
  drawSheet(ctx, state);
  drawBrushTrail(ctx, state.trail);
  if (state.mode === 'sliding' && state.activeStone) {
    drawCurlTrajectory(ctx, state.trail, TEAMS[state.activeStone.team].handle, state.time);
  }
  drawAimPreview(ctx, state);
  for (const stone of state.stones) {
    if (!stone.out) drawMotionStreaks(ctx, stone);
  }
  for (const stone of state.stones) {
    if (!stone.out) drawStone(ctx, stone, state);
  }
  drawHouseCam(ctx, state);
  drawThrower(ctx, state);
  drawSkip(ctx, state);
  if (state.skipShout) drawSkipShoutStrip(ctx, state);
  drawSweepers(ctx, state);
  drawIceSpray(ctx, state.particles);
  if (state.impact) {
    drawImpactBurst(ctx, state.impact.x, state.impact.y, state.impact.age ?? 0.25, state.impact.strength ?? 1);
  }
  if (state.shotCall) {
    drawShotCallBanner(ctx, state.shotCall.x, state.shotCall.y, state.shotCall.text,
      TEAMS[state.shotCall.team].handle, state.shotCall.scale ?? 1);
  }
  drawScoreboard(ctx, state);
  drawControlBar(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'endSummary') drawEndSummary(ctx, state);
  if (state.mode === 'matchEnd') drawMatchEnd(ctx, state);
  if (state.mode === 'matchEnd') drawConfetti(ctx, state.time, 130);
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
  drawFloodlightGlow(ctx);
}

function drawStarsAndMoon(ctx, time) {
  const rand = seeded(42);
  for (let i = 0; i < 220; i++) {
    const x = rand() * VIEW.width;
    const y = rand() * 56;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.4 + i * 1.7));
    ctx.globalAlpha = (0.2 + rand() * 0.75) * twinkle;
    ctx.fillStyle = '#ffffff';
    const s = rand() < 0.08 ? 2.6 : 1.5;
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1;
  // Crescent moon, top right.
  const moonGlow = ctx.createRadialGradient(1244, 30, 4, 1244, 30, 70);
  moonGlow.addColorStop(0, 'rgba(220,240,255,0.45)');
  moonGlow.addColorStop(1, 'rgba(220,240,255,0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(1170, -40, 160, 130);
  ctx.beginPath();
  ctx.arc(1244, 30, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#eef6ff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1253, 25, 12.5, 0, Math.PI * 2);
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
    [0, 58], [120, 26], [230, 50], [360, 18], [480, 48], [610, 24],
    [730, 52], [860, 16], [985, 46], [1105, 28], [1280, 54],
  ];
  ctx.beginPath();
  ctx.moveTo(0, 62);
  for (const [x, y] of ridge) ctx.lineTo(x, y);
  ctx.lineTo(VIEW.width, 62);
  ctx.closePath();
  const rock = ctx.createLinearGradient(0, 12, 0, 62);
  rock.addColorStop(0, '#1b3a5c');
  rock.addColorStop(1, '#102a46');
  ctx.fillStyle = rock;
  ctx.fill();
  // Snow caps on the peaks.
  ctx.fillStyle = 'rgba(235,246,255,0.92)';
  for (const [x, y] of ridge) {
    if (y > 34) continue;
    ctx.beginPath();
    ctx.moveTo(x - 13, y + 11);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 13, y + 11);
    ctx.lineTo(x + 6, y + 10);
    ctx.lineTo(x, y + 16);
    ctx.lineTo(x - 7, y + 10);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFloodlightGlow(ctx) {
  for (const x of [170, 640, 1110]) {
    const glow = ctx.createRadialGradient(x, 40, 4, x, 40, 210);
    glow.addColorStop(0, 'rgba(255,246,200,0.34)');
    glow.addColorStop(0.5, 'rgba(255,246,200,0.10)');
    glow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 210, -60, 420, 280);
    // Lamp head.
    ctx.fillStyle = '#d9ecff';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(x + i * 13, 36, 4.5, 0, Math.PI * 2);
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

function drawSheet(ctx, state) {
  drawAdvertisingBoards(ctx);
  drawIceSurface(ctx, state.time);
  drawBoardAdvertisements(ctx);
  drawSheetExtras(ctx, state);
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
  const ads = ['AURORA CURLING CLUB', 'NORTHERN LIGHTS CHAMPIONSHIP', 'SWEEP HARD', 'DRAW TO THE BUTTON', 'EST. 2026'];
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const slotW = (SHEET.right - SHEET.left) / ads.length;
  ads.forEach((text, i) => {
    const x = SHEET.left + slotW * (i + 0.5);
    ctx.fillStyle = i % 2 ? 'rgba(255,217,77,0.92)' : 'rgba(200,235,255,0.92)';
    ctx.fillText(text, x, SHEET.bottom + 14);
  });
}

function drawSheetExtras(ctx, state) {
  // Ice-condition board, top-left of the sheet: the speed and curl the
  // skips are reading before they call the shot.
  const ice = iceSpeedSeconds(state.iceFactor ?? 1);
  roundRect(ctx, 62, 140, 198, 52, 10);
  ctx.fillStyle = 'rgba(6,32,52,0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,220,255,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.fillText('ICE SPEED · HOG TO TEE', 76, 159);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(`${ice.toFixed(1)}s`, 76, 183);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText(ice > 14.4 ? 'KEEN ICE' : ice > 13.8 ? 'TRUE ICE' : 'HEAVY ICE', 152, 183);

  // Live match statistics: takeouts, house draws and shot hit-rate.
  const stats = state.stats?.you ?? { takeouts: 0, drawsInHouse: 0 };
  const thrownTotal = Math.max(1, (state.thrown?.you ?? 0));
  const hitRate = Math.min(100, Math.round(((stats.drawsInHouse + stats.takeouts) / thrownTotal) * 100));
  roundRect(ctx, 62, 202, 198, 58, 10);
  ctx.fillStyle = 'rgba(6,32,52,0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.fillText('AURORA STATS', 76, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 14.5px system-ui, sans-serif';
  ctx.fillText(`Takeouts ${stats.takeouts} · Draws ${stats.drawsInHouse}`, 76, 241);
  ctx.fillStyle = '#5ae6c8';
  ctx.fillText(`Shot hit-rate ${hitRate}%`, 76, 258 - 4);

  // Spare-stone rack along the bottom-left boards, both teams' colours.
  roundRect(ctx, 62, 520, 196, 56, 10);
  ctx.fillStyle = 'rgba(6,32,52,0.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,220,255,0.4)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(23,58,94,0.9)';
  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.fillText('STONE RACK', 74, 514);
  for (let row = 0; row < 2; row++) {
    const team = row === 0 ? TEAMS.you : TEAMS.ai;
    for (let i = 0; i < 6; i++) {
      const x = 88 + i * 29;
      const y = 538 + row * 26;
      ctx.beginPath();
      ctx.arc(x, y, 11.5, 0, Math.PI * 2);
      const granite = ctx.createRadialGradient(x - 4, y - 4, 2, x, y, 11.5);
      granite.addColorStop(0, '#b9cbdd');
      granite.addColorStop(1, '#33465e');
      ctx.fillStyle = granite;
      ctx.fill();
      roundRect(ctx, x - 8, y - 3, 16, 6, 3);
      ctx.fillStyle = team.handle;
      ctx.fill();
    }
  }
}

function drawIceSurface(ctx, time) {
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#d9ecfb');
  ice.addColorStop(0.45, '#b9d9f4');
  ice.addColorStop(0.75, '#d2e8f9');
  ice.addColorStop(1, '#aed2f0');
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


// ---------- Stones, brush trail, aim preview ----------

export function drawStone(ctx, stone, state) {
  const team = TEAMS[stone.team];
  const counting =
    state.lastScore && state.lastScore.counting.some((s) => s.id === stone.id);
  const shotRockGlow = state.shotRockId === stone.id && state.mode !== 'title';
  ctx.beginPath();
  ctx.ellipse(stone.x + 6, stone.y + 11, stone.r * 1.08, stone.r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,48,88,0.34)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(stone.x, stone.y + stone.r + 8, stone.r * 0.92, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = team.glow;
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;
  if (counting || shotRockGlow) {
    const pulse = Math.sin(state.time * 5) * 2;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, stone.r + 8 + pulse, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 4.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, stone.r + 14 + pulse, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,217,77,0.45)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    if (shotRockGlow && !counting) {
      ctx.fillStyle = '#8a6100';
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ SHOT ROCK', stone.x, stone.y + stone.r + 24);
    }
  }
  const granite = ctx.createRadialGradient(stone.x - 10, stone.y - 11, 3, stone.x, stone.y, stone.r);
  granite.addColorStop(0, '#b7c9dc');
  granite.addColorStop(0.4, '#7d93ab');
  granite.addColorStop(0.78, '#374a61');
  granite.addColorStop(1, '#1e3049');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, stone.r, 0, Math.PI * 2);
  ctx.fillStyle = granite;
  ctx.fill();
  ctx.strokeStyle = 'rgba(12,30,55,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const rand = seeded(stone.id * 131);
  for (let i = 0; i < 30; i++) {
    const a = rand() * Math.PI * 2 + stone.spin;
    const d = 5 + rand() * (stone.r - 8);
    ctx.fillStyle = rand() < 0.6 ? 'rgba(255,255,255,0.4)' : 'rgba(20,35,55,0.45)';
    ctx.fillRect(stone.x + Math.cos(a) * d, stone.y + Math.sin(a) * d, 2.2, 2.2);
  }
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, stone.r - 6, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(235,246,255,0.75)';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, stone.r - 11, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(20,40,65,0.35)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // Gooseneck handle in team colours, sized to the bigger stone.
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.spin);
  ctx.beginPath();
  ctx.ellipse(2, 3, 17.5, 7.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,25,45,0.35)';
  ctx.fill();
  roundRect(ctx, -17, -6, 34, 12, 6);
  const handle = ctx.createLinearGradient(0, -6, 0, 6);
  handle.addColorStop(0, lighten(team.handle, 0.35));
  handle.addColorStop(0.55, team.handle);
  handle.addColorStop(1, team.handleDark);
  ctx.fillStyle = handle;
  ctx.fill();
  ctx.strokeStyle = team.handleDark;
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fillStyle = team.handleDark;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-2, -2, 2.1, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(stone.x - 11, stone.y - 13, 9, 5, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fill();
}

function drawBrushTrail(ctx, trail) {
  if (!trail || trail.length < 2) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pass of [
    { width: 42, style: 'rgba(255,255,255,0.15)' },
    { width: 26, style: 'rgba(170,240,255,0.22)' },
    { width: 12, style: 'rgba(255,255,255,0.42)' },
  ]) {
    ctx.beginPath();
    trail.forEach((point, i) => (i === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
    ctx.strokeStyle = pass.style;
    ctx.lineWidth = pass.width;
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(110,185,235,0.5)';
  ctx.lineWidth = 1.8;
  for (let i = 2; i < trail.length; i += 2) {
    const p = trail[i];
    const q = trail[i - 1];
    const dx = p.x - q.x;
    const dy = p.y - q.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 18;
    const ny = (dx / len) * 18;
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
  // Called target: crosshair where the skip wants the stone to finish.
  const plan = state.turn === 'you' ? state.shotPlan : state.aiShot;
  if (plan && plan.target) {
    const { x, y } = plan.target;
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 17 + Math.sin(state.time * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
    for (const [dx, dy] of [[-26, 0], [26, 0], [0, -26], [0, 26]]) {
      ctx.beginPath();
      ctx.moveTo(x + dx * 0.65, y + dy * 0.65);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a6100';
    ctx.font = '900 12.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`TARGET · ${(plan.id ?? 'draw').toUpperCase()}`, x, y - 34);
  }
  path.forEach((point, i) => {
    if (i % 2 === 1) return;
    const t = i / Math.max(1, path.length - 1);
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3.6 + t * 4, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.globalAlpha = 0.45 + t * 0.55;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(point.x - 1.2, point.y - 1.2, 1.7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.globalAlpha = 0.42;
  drawStone(ctx, { ...state.hackStone, x: stop.x, y: stop.y, spin: 0.8 }, state);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(stop.x, stop.y, 34 + Math.sin(state.time * 5) * 2.5, 0, Math.PI * 2);
  ctx.strokeStyle = out ? 'rgba(216,68,60,0.95)' : 'rgba(255,190,40,0.98)';
  ctx.lineWidth = 4;
  ctx.setLineDash([9, 7]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = out ? '#c0392b' : '#8a6100';
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(out ? 'OUT!' : 'STOPS HERE', stop.x, stop.y - 46);
  drawStone(ctx, state.hackStone, state);
}

// ---------- Players: sweepers, skip, thrower ----------

// A face that reads at game scale: eyes, brows, and a mouth that can
// shout (skip), strain (sweeper) or focus (thrower).
function drawFace(ctx, x, y, r, expression) {
  ctx.fillStyle = '#1d2f45';
  const eyeY = y - r * 0.12;
  const eyeDx = r * 0.36;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + side * eyeDx, eyeY, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1d2f45';
    ctx.lineWidth = Math.max(1.4, r * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    const browTilt = expression === 'focus' ? side * r * 0.12 : 0;
    ctx.moveTo(x + side * eyeDx - r * 0.2, eyeY - r * 0.34 + browTilt);
    ctx.lineTo(x + side * eyeDx + r * 0.2, eyeY - r * 0.34 - browTilt);
    ctx.stroke();
  }
  // Rosy cold cheeks.
  ctx.fillStyle = 'rgba(255,120,110,0.45)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + side * r * 0.58, y + r * 0.3, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (expression === 'shout') {
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.42, r * 0.3, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7a2d20';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - r * 0.3, y + r * 0.1, r * 0.6, r * 0.16);
  } else if (expression === 'strain') {
    ctx.strokeStyle = '#1d2f45';
    ctx.lineWidth = Math.max(1.6, r * 0.11);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.34, y + r * 0.48);
    ctx.lineTo(x - r * 0.12, y + r * 0.36);
    ctx.lineTo(x + r * 0.12, y + r * 0.52);
    ctx.lineTo(x + r * 0.34, y + r * 0.38);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#1d2f45';
    ctx.lineWidth = Math.max(1.6, r * 0.11);
    ctx.beginPath();
    ctx.arc(x, y + r * 0.28, r * 0.34, 0.3, Math.PI - 0.3);
    ctx.stroke();
  }
}

function drawHatAndScarf(ctx, x, y, r, team) {
  // Team bobble hat with a white band and pom-pom.
  ctx.beginPath();
  ctx.arc(x, y - r * 0.28, r * 1.02, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = team.handleDark;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - r * 1.02, y - r * 0.52, r * 2.04, r * 0.3);
  ctx.beginPath();
  ctx.arc(x, y - r * 1.32, r * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = team.scarf;
  ctx.fill();
  // Scarf tails flying behind.
  ctx.strokeStyle = team.scarf;
  ctx.lineWidth = r * 0.42;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.7, y + r * 0.85);
  ctx.quadraticCurveTo(x - r * 1.7, y + r * 1.1, x - r * 2.1, y + r * 0.55);
  ctx.stroke();
}

function drawSweepers(ctx, state) {
  if (!state.sweeping || !state.activeStone || state.activeStone.out) return;
  const stone = state.activeStone;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const team = TEAMS[stone.team];
  for (const side of [-1, 1]) {
    const sway = Math.sin(state.time * 24 + side * 1.6) * 15;
    const bx = stone.x + ux * 34 - uy * (side * 68 + sway * 0.35);
    const by = stone.y + uy * 34 + ux * (side * 68 + sway * 0.35);
    drawSweeperFigure(ctx, bx, by, ux, uy, side, sway, team, state.time);
  }
}

// One sweeper, big enough to read: numbered team jacket, scarf, bobble
// hat, straining face, skating legs and a wide scrubbing broom.
function drawSweeperFigure(ctx, bx, by, ux, uy, side, sway, team, time) {
  const angle = Math.atan2(uy, ux);
  const number = team.numbers[side < 0 ? 1 : 2];
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.ellipse(0, 22, 44, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,48,88,0.28)';
  ctx.fill();
  // Skating legs with boots and blades.
  const stride = Math.sin(time * 11 + side * 2) * 11;
  ctx.strokeStyle = '#1d2f45';
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-20, 4);
  ctx.lineTo(-42, 14 + stride * 0.45);
  ctx.moveTo(-20, -4);
  ctx.lineTo(-40, -16 - stride * 0.45);
  ctx.stroke();
  ctx.strokeStyle = '#d9ecff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-50, 16 + stride * 0.45);
  ctx.lineTo(-34, 16 + stride * 0.45);
  ctx.moveTo(-48, -18 - stride * 0.45);
  ctx.lineTo(-32, -18 - stride * 0.45);
  ctx.stroke();
  // Jacket torso leaning into the sweep, number on the back.
  roundRect(ctx, -40, -15, 46, 30, 13);
  const jacket = ctx.createLinearGradient(0, -15, 0, 15);
  jacket.addColorStop(0, lighten(team.handle, 0.32));
  jacket.addColorStop(1, team.handleDark);
  ctx.fillStyle = jacket;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(-40, -3.4, 46, 6.8);
  ctx.beginPath();
  ctx.arc(-22, 0, 10.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.fillStyle = team.handleDark;
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(number), -22, 5.5);
  // Arms reaching to the broom, gloves on the shaft.
  ctx.strokeStyle = team.handleDark;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(0, side * 11);
  ctx.lineTo(24, side * 5 + sway * 0.28);
  ctx.moveTo(-6, -side * 11);
  ctx.lineTo(18, -side * 4 - sway * 0.22);
  ctx.stroke();
  // Head with hat, scarf and a straining face looking down the ice.
  drawHatAndScarf(ctx, 13, 0, 13.5, team);
  ctx.beginPath();
  ctx.arc(13, 0, 13.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c49b';
  ctx.fill();
  ctx.save();
  ctx.translate(15, 0);
  ctx.rotate(Math.PI / 2);
  drawFace(ctx, 0, 0, 12, 'strain');
  ctx.restore();
  ctx.beginPath();
  ctx.arc(13, -3.8, 13.8, Math.PI * 1.05, Math.PI * 1.95);
  ctx.lineTo(13, -3.8);
  ctx.closePath();
  ctx.fillStyle = team.handleDark;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1, -8, 4.4, 0, Math.PI * 2);
  ctx.fillStyle = team.scarf;
  ctx.fill();
  // Broom: shaft plus a wide scrubbing head with bristles.
  ctx.strokeStyle = '#8a6b42';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(6, side * 3);
  ctx.lineTo(42, sway * 0.6);
  ctx.stroke();
  ctx.save();
  ctx.translate(47, sway * 0.65);
  roundRect(ctx, -8, -30, 17, 60, 6);
  ctx.fillStyle = team.handle;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2.2;
  for (let i = -25; i <= 25; i += 5.5) {
    ctx.beginPath();
    ctx.moveTo(9, i);
    ctx.lineTo(18, i + 3);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

// The skip stands in the house calling the shot: broom raised, arm
// pointing at the target, shouting the line to the sweepers.
function drawSkip(ctx, state) {
  if (state.mode === 'title' || state.mode === 'matchEnd') return;
  const teamId = state.mode === 'sliding' && state.activeStone ? state.activeStone.team : state.turn;
  const team = TEAMS[teamId];
  const x = 1186;
  const y = 252 + Math.sin(state.time * 2.4) * 2;
  drawUprightPlayer(ctx, x, y, team, team.numbers[0], 'shout', state.time, 'skip');
  const call = state.mode === 'sliding' ? 'HARD! HARD!' : state.mode === 'aim' || state.mode === 'aiAim' ? 'LINE!' : null;
  if (call && !state.shotCall) {
    ctx.font = '900 15px system-ui, sans-serif';
    const w = ctx.measureText(call).width + 24;
    roundRect(ctx, x - w - 26, y - 92, w, 30, 15);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fill();
    ctx.strokeStyle = team.handle;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 34, y - 63);
    ctx.lineTo(x - 18, y - 48);
    ctx.lineTo(x - 52, y - 62);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fill();
    ctx.fillStyle = '#123a5e';
    ctx.textAlign = 'center';
    ctx.fillText(call, x - w / 2 - 26, y - 71);
  }
}

// The thrower in delivery pose at the hack, filling the left of frame.
function drawThrower(ctx, state) {
  if (state.mode === 'title' || state.mode === 'matchEnd' || state.mode === 'endSummary') return;
  const teamId = state.mode === 'sliding' && state.activeStone ? state.activeStone.team : state.turn;
  const team = TEAMS[teamId];
  drawUprightPlayer(ctx, 196, 336, team, team.numbers[3], 'focus', state.time, 'thrower');
  ctx.fillStyle = 'rgba(23,58,94,0.85)';
  ctx.font = '900 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(teamId === 'you' ? 'AURORA TO THROW' : 'EMBER TO THROW', 196, 436);
}

// Upright player used for skip and thrower: legs, numbered jacket,
// scarf, hat, expressive face, broom, and a pose-specific arm.
function drawUprightPlayer(ctx, x, y, team, number, expression, time, pose) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.ellipse(0, 74, 34, 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,48,88,0.3)';
  ctx.fill();
  // Legs and boots.
  ctx.strokeStyle = '#1d2f45';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (pose === 'thrower') {
    ctx.moveTo(-4, 34);
    ctx.lineTo(-26, 66); // trailing leg stretched back
    ctx.moveTo(6, 34);
    ctx.lineTo(20, 58);
    ctx.lineTo(34, 62); // sliding leg forward
  } else {
    ctx.moveTo(-7, 34);
    ctx.lineTo(-13, 70);
    ctx.moveTo(7, 34);
    ctx.lineTo(14, 70);
  }
  ctx.stroke();
  ctx.strokeStyle = '#d9ecff';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-22, 73);
  ctx.lineTo(-4, 73);
  ctx.moveTo(6, 73);
  ctx.lineTo(24, 73);
  ctx.stroke();
  // Jacket with chest stripe and number badge.
  roundRect(ctx, -23, -16, 46, 56, 15);
  const jacket = ctx.createLinearGradient(0, -16, 0, 40);
  jacket.addColorStop(0, lighten(team.handle, 0.3));
  jacket.addColorStop(1, team.handleDark);
  ctx.fillStyle = jacket;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(-23, 2, 46, 7);
  ctx.beginPath();
  ctx.arc(0, 24, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.fillStyle = team.handleDark;
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(number), 0, 30);
  // Arms + broom by pose.
  ctx.strokeStyle = team.handleDark;
  ctx.lineWidth = 9;
  if (pose === 'skip') {
    // Right arm pointing at the called target, broom raised in the left.
    ctx.beginPath();
    ctx.moveTo(-18, -6);
    ctx.lineTo(-52, -26 + Math.sin(time * 6) * 3);
    ctx.moveTo(18, -6);
    ctx.lineTo(34, -34);
    ctx.stroke();
    ctx.strokeStyle = '#8a6b42';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(38, 58);
    ctx.lineTo(30, -72);
    ctx.stroke();
    roundRect(ctx, 16, -92, 28, 24, 6);
    ctx.fillStyle = team.handle;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    // Delivery: throwing arm stretched toward the house, broom trailing.
    ctx.beginPath();
    ctx.moveTo(18, -4);
    ctx.lineTo(56, 16);
    ctx.moveTo(-18, -4);
    ctx.lineTo(-38, 24);
    ctx.stroke();
    ctx.strokeStyle = '#8a6b42';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-38, 24);
    ctx.lineTo(-58, 62);
    ctx.stroke();
    roundRect(ctx, -72, 56, 28, 18, 6);
    ctx.fillStyle = team.handle;
    ctx.fill();
  }
  // Scarf, head, hat, face.
  ctx.strokeStyle = team.scarf;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-16, -18);
  ctx.quadraticCurveTo(-34, -8, -40, 8 + Math.sin(time * 3.4) * 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -34, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c49b';
  ctx.fill();
  drawFace(ctx, 0, -32, 15.5, expression);
  ctx.beginPath();
  ctx.arc(0, -40, 17.4, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = team.handleDark;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-17.4, -43, 34.8, 5);
  ctx.beginPath();
  ctx.arc(0, -58, 5.4, 0, Math.PI * 2);
  ctx.fillStyle = team.scarf;
  ctx.fill();
  ctx.restore();
}

// Broadcast house-cam inset: a zoomed live view of the house with
// every stone that matters, counting stones ringed in gold.
function drawHouseCam(ctx, state) {
  if (!['aim', 'aiAim', 'sliding'].includes(state.mode)) return;
  const x = 424;
  const y = 140;
  const w = 196;
  const h = 128;
  roundRect(ctx, x + 4, y + 6, w, h, 14);
  ctx.fillStyle = 'rgba(2,12,26,0.4)';
  ctx.fill();
  roundRect(ctx, x, y, w, h, 14);
  const bg = ctx.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, '#cfe6f8');
  bg.addColorStop(1, '#a9cfee');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(6,32,52,0.85)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  const cx = x + w / 2 + 14;
  const cy = y + h / 2 + 8;
  const scale = 46 / HOUSE.radius;
  for (const ring of HOUSE_RINGS) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.radius * scale, 0, Math.PI * 2);
    ctx.fillStyle = ring.colour;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = '#d9a514';
  ctx.fill();
  for (const stone of state.stones) {
    if (stone.out) continue;
    const dx = (stone.x - HOUSE.x) * scale;
    const dy = (stone.y - HOUSE.y) * scale;
    if (Math.abs(dx) > w / 2 - 8 || Math.abs(dy) > h / 2 - 6) continue;
    const counting = state.lastScore?.counting?.some((s) => s.id === stone.id)
      || state.shotRockId === stone.id;
    if (counting) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 10.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, 7.4, 0, Math.PI * 2);
    ctx.fillStyle = '#33465e';
    ctx.fill();
    roundRect(ctx, cx + dx - 5, cy + dy - 2, 10, 4, 2);
    ctx.fillStyle = TEAMS[stone.team].handle;
    ctx.fill();
  }
  // Camera chrome: label, live dot, corner brackets.
  roundRect(ctx, x, y, w, 22, 10);
  ctx.fillStyle = 'rgba(6,32,52,0.92)';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOUSE CAM', x + 12, y + 15);
  if (Math.sin(state.time * 4) > -0.4) {
    ctx.beginPath();
    ctx.arc(x + w - 42, y + 11, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ff4d4d';
    ctx.fill();
  }
  ctx.fillStyle = '#ff8a8a';
  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.fillText('LIVE', x + w - 34, y + 15);
}

// The skip's shouted instruction as a broadcast strip over the ice.
function drawSkipShoutStrip(ctx, state) {
  const text = state.skipShout;
  ctx.font = '900 17px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 44;
  const x = 640 - w / 2;
  const y = 542; // broadcast lower-third over the empty ice
  roundRect(ctx, x + 3, y + 4, w, 34, 17);
  ctx.fillStyle = 'rgba(2,12,26,0.4)';
  ctx.fill();
  roundRect(ctx, x, y, w, 34, 17);
  ctx.fillStyle = 'rgba(6,32,52,0.92)';
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(text, 640, y + 23);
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

// ---------- Big-screen scoreboard ----------

function drawHammerIcon(ctx, x, y, scale, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#8a6b42';
  roundRect(ctx, -2.4, -2, 4.8, 20, 2.4);
  ctx.fill();
  roundRect(ctx, -11, -11, 22, 10, 3);
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function drawScoreboard(ctx, state) {
  roundRect(ctx, 312, 4, 656, 88, 18);
  const screen = ctx.createLinearGradient(0, 4, 0, 92);
  screen.addColorStop(0, 'rgba(10,38,66,0.97)');
  screen.addColorStop(1, 'rgba(5,20,40,0.97)');
  ctx.fillStyle = screen;
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,220,255,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  roundRect(ctx, 318, 9, 644, 78, 14);
  ctx.strokeStyle = 'rgba(255,217,77,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(`END ${state.end} / ${state.endsTotal} · ${(state.matchModeLabel ?? 'Quick Match').toUpperCase()}`, 640, 26);
  drawHammerIcon(ctx, 550, 42, 1, '#ffd94d');
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText(`HAMMER: ${TEAMS[state.hammer].name}`, 658, 52);

  drawTeamScore(ctx, state, 'you', 428);
  drawTeamScore(ctx, state, 'ai', 852);
  drawEndByEndStrip(ctx, state);
}

// End-by-end mini table inside the scoreboard: every end, both teams.
function drawEndByEndStrip(ctx, state) {
  const ends = state.endScores ?? [];
  const cols = state.endsTotal;
  const colW = 30;
  const startX = 640 - (cols * colW) / 2;
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < cols; i++) {
    const x = startX + i * colW + colW / 2;
    ctx.fillStyle = i + 1 === state.end ? '#ffd94d' : 'rgba(159,216,255,0.75)';
    ctx.fillText(String(i + 1), x, 68);
    const result = ends[i];
    ctx.fillStyle = result ? '#5ae6c8' : 'rgba(255,255,255,0.3)';
    ctx.fillText(result ? String(result.you) : '·', x, 80);
    ctx.fillStyle = result ? '#ff9a86' : 'rgba(255,255,255,0.3)';
    ctx.fillText(result ? String(result.ai) : '·', x, 91 - 2);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#5ae6c8';
  ctx.fillText('YOU', startX - 8, 80);
  ctx.fillStyle = '#ff9a86';
  ctx.fillText('AI', startX - 8, 89);
}

function drawTeamScore(ctx, state, teamId, centreX) {
  const team = TEAMS[teamId];
  ctx.beginPath();
  ctx.arc(centreX - 88, 27, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#54687f';
  ctx.fill();
  roundRect(ctx, centreX - 97, 24, 18, 6.5, 3);
  ctx.fillStyle = team.handle;
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = team.handle;
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(team.name, centreX - 70, 35);
  if (state.hammer === teamId) drawHammerIcon(ctx, centreX - 8, 28, 0.85, '#ffd94d');
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(state.score[teamId]), centreX + 52, 52);
  // Stones remaining as miniature stones.
  const left = state.stonesPerTeam - state.thrown[teamId];
  for (let i = 0; i < state.stonesPerTeam; i++) {
    const x = centreX - 94 + i * 16.5;
    ctx.beginPath();
    ctx.arc(x, 62, 6.2, 0, Math.PI * 2);
    ctx.fillStyle = i < left ? '#7d93ab' : 'rgba(255,255,255,0.13)';
    ctx.fill();
    if (i < left) {
      roundRect(ctx, x - 4.6, 60.4, 9.2, 3.4, 1.7);
      ctx.fillStyle = team.handle;
      ctx.fill();
    }
  }
  if (state.turn === teamId && ['aim', 'aiAim', 'sliding'].includes(state.mode)) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('● TO THROW', centreX - 70, 52);
  }
}

// ---------- Shot-call HUD ----------

function drawControlBar(ctx, state) {
  roundRect(ctx, 46, 612, 1188, 100, 16);
  const bar = ctx.createLinearGradient(0, 612, 0, 712);
  bar.addColorStop(0, 'rgba(10,38,66,0.96)');
  bar.addColorStop(1, 'rgba(5,20,40,0.96)');
  ctx.fillStyle = bar;
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,220,255,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  drawShotMenu(ctx, state);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18.5px system-ui, sans-serif';
  ctx.fillText(state.message, 62, 686);
  ctx.fillStyle = '#a9cdea';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(state.hint, 62, 704);

  drawPowerMeter(ctx, state);
  drawCurlMeter(ctx, state);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 13.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Skip's read: ${tacticalRead(state)}`, 638, 700);
  ctx.fillStyle = '#a9cdea';
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Tab shot · H help', 1218, 700);
}

// The five called shots. Selected is filled, the skip's recommendation
// carries a gold star, and clicking a button re-plans the aim.
function drawShotMenu(ctx, state) {
  const { x, y, buttonW, buttonH, gap } = SHOT_MENU;
  SHOT_TYPES.forEach((shot, i) => {
    const bx = x + i * (buttonW + gap);
    const selected = state.selectedShot === shot.id;
    const recommended = state.recommendedShot === shot.id;
    roundRect(ctx, bx, y, buttonW, buttonH, 11);
    ctx.fillStyle = selected ? TEAMS.you.handle : 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd94d' : 'rgba(140,210,255,0.45)';
    ctx.lineWidth = selected ? 2.6 : 1.4;
    ctx.stroke();
    ctx.fillStyle = selected ? '#04222e' : '#d9ecff';
    ctx.font = '900 14.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${shot.icon} ${shot.label}`, bx + buttonW / 2, y + 25);
    if (recommended) {
      ctx.fillStyle = '#ffd94d';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('★', bx + buttonW - 6, y + 15);
    }
  });
}

function drawPowerMeter(ctx, state) {
  const x = 638;
  const y = 638;
  const w = 352;
  const power = state.mode === 'aiAim' && state.aiShot ? state.aiShot.power : state.aim.power;
  ctx.fillStyle = '#a9cdea';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`POWER ${Math.round(power)}% — hold & release`, x, y - 6);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(`ICE ${iceSpeedSeconds(state.iceFactor ?? 1).toFixed(1)}s`, x + w, y - 6);
  roundRect(ctx, x, y, w, 19, 9.5);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const gradient = ctx.createLinearGradient(x, 0, x + w, 0);
  gradient.addColorStop(0, '#2fd08c');
  gradient.addColorStop(0.62, '#ffd94d');
  gradient.addColorStop(1, '#e8503a');
  if (power > 1) {
    roundRect(ctx, x, y, (w * power) / 100, 19, 9.5);
    ctx.fillStyle = gradient;
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(6,24,44,0.55)';
  for (let i = 1; i < 10; i++) ctx.fillRect(x + (w * i) / 10 - 1, y, 2, 19);
  // Weight ticks: guard, draw and takeout are different throws.
  for (const [shotId, label] of [['guard', 'GUARD'], ['draw', 'DRAW'], ['takeout', 'TAKEOUT']]) {
    const tickPower = referencePower(shotId, state.iceFactor ?? 1);
    const tickX = x + (w * tickPower) / 100;
    const isCalled = state.selectedShot === shotId;
    ctx.fillStyle = isCalled ? '#ffd94d' : '#ffffff';
    ctx.fillRect(tickX - 1.6, y - 4, 3.2, 27);
    ctx.font = isCalled ? '900 11.5px system-ui, sans-serif' : '800 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, tickX, y + 34);
  }
}

function drawCurlMeter(ctx, state) {
  const x = 1018;
  const y = 638;
  const curl = state.mode === 'aiAim' && state.aiShot ? state.aiShot.curl : state.aim.curl;
  ctx.fillStyle = '#a9cdea';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const dir = curl < -0.05 ? '◀ in-turn' : curl > 0.05 ? 'out-turn ▶' : 'straight';
  ctx.fillText(`CURL Q/E · ${dir}`, x, y - 6);
  roundRect(ctx, x, y, 200, 19, 9.5);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const centre = x + 100;
  const offset = curl * 88;
  ctx.fillStyle = TEAMS.you.handle;
  roundRect(ctx, Math.min(centre, centre + offset), y, Math.abs(offset) || 3, 19, 9.5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(centre - 1, y - 3, 2, 25);
  ctx.fillStyle = '#a9cdea';
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('bends left', x + 42, y + 34);
  ctx.fillText('bends right', x + 158, y + 34);
}

// ---------- Panels: title, end summary, match end, help ----------

function panel(ctx, x, y, w, h) {
  roundRect(ctx, x + 6, y + 10, w, h, 24);
  ctx.fillStyle = 'rgba(2,10,22,0.45)';
  ctx.fill();
  roundRect(ctx, x, y, w, h, 24);
  const glass = ctx.createLinearGradient(x, y, x + w, y + h);
  glass.addColorStop(0, 'rgba(10,44,74,0.96)');
  glass.addColorStop(0.6, 'rgba(6,28,52,0.96)');
  glass.addColorStop(1, 'rgba(8,36,60,0.96)');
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
  const glow = ctx.createRadialGradient(0, -6, 4, 0, -6, 58);
  glow.addColorStop(0, 'rgba(255,217,77,0.5)');
  glow.addColorStop(1, 'rgba(255,217,77,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-58, -64, 116, 116);
  const gold = ctx.createLinearGradient(-20, -30, 20, 30);
  gold.addColorStop(0, '#ffe98a');
  gold.addColorStop(0.55, '#f5c542');
  gold.addColorStop(1, '#c98f0a');
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(-20, -30);
  ctx.lineTo(20, -30);
  ctx.quadraticCurveTo(18, 2, 0, 8);
  ctx.quadraticCurveTo(-18, 2, -20, -30);
  ctx.fill();
  ctx.strokeStyle = '#e8b93a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-24, -18, 9, Math.PI * 0.5, Math.PI * 1.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(24, -18, 9, Math.PI * 1.4, Math.PI * 0.5);
  ctx.stroke();
  ctx.fillRect(-4, 8, 8, 12);
  roundRect(ctx, -16, 20, 32, 8, 3);
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★', 0, -8);
  ctx.restore();
}

// Full end-by-end table for the summary panels.
function drawScoreTable(ctx, state, x, y, w) {
  const ends = state.endScores ?? [];
  const cols = state.endsTotal;
  const labelW = 64;
  const totalW = 52;
  const colW = (w - labelW - totalW) / cols;
  const rowH = 27;
  ctx.textAlign = 'center';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('END', x + labelW / 2, y + 17);
  for (let i = 0; i < cols; i++) {
    ctx.fillStyle = i + 1 === state.end ? '#ffd94d' : '#9fd8ff';
    ctx.fillText(String(i + 1), x + labelW + colW * (i + 0.5), y + 17);
  }
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('TOTAL', x + w - totalW / 2, y + 17);
  for (const [row, teamId] of [[0, 'you'], [1, 'ai']]) {
    const ry = y + 24 + row * rowH;
    roundRect(ctx, x, ry, w, rowH - 3, 8);
    ctx.fillStyle = row === 0 ? 'rgba(18,181,165,0.16)' : 'rgba(232,80,58,0.16)';
    ctx.fill();
    ctx.fillStyle = TEAMS[teamId].handle;
    ctx.font = '900 14px system-ui, sans-serif';
    ctx.fillText(TEAMS[teamId].name, x + labelW / 2, ry + 17);
    ctx.font = '800 14px system-ui, sans-serif';
    for (let i = 0; i < cols; i++) {
      const result = ends[i];
      ctx.fillStyle = result ? '#ffffff' : 'rgba(255,255,255,0.3)';
      ctx.fillText(result ? String(result[teamId]) : '·', x + labelW + colW * (i + 0.5), ry + 17);
    }
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.fillText(String(state.score[teamId]), x + w - totalW / 2, ry + 18);
  }
  return y + 24 + rowH * 2;
}

function statsLine(state) {
  const stats = state.stats ?? { you: {}, ai: {} };
  const best = stats.you.bestDist;
  const bestText = best != null ? `${Math.max(1, Math.round(best * 1.08))} cm from the button` : '—';
  return {
    takeouts: stats.you.takeouts ?? 0,
    draws: stats.you.drawsInHouse ?? 0,
    bestText,
  };
}

function drawTitle(ctx, state) {
  panel(ctx, 64, 134, 604, 464);
  ctx.textAlign = 'left';
  const titleGrad = ctx.createLinearGradient(96, 0, 560, 0);
  titleGrad.addColorStop(0, '#5ae6c8');
  titleGrad.addColorStop(0.6, '#6fd3ff');
  titleGrad.addColorStop(1, '#c99aff');
  ctx.fillStyle = titleGrad;
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText('AURORA', 96, 196);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CURLING', 96, 252);
  drawTrophy(ctx, 592, 202, 1.65);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 17.5px system-ui, sans-serif';
  ctx.fillText('CHAMPIONSHIP CURLING · DRAW · GUARD · TAKEOUT', 98, 280);

  // Match-mode menu: Quick / Tournament / Career, click to choose.
  MATCH_MODES.forEach((mode, i) => {
    const ry = TITLE_MENU.y + i * (TITLE_MENU.rowH + TITLE_MENU.gap);
    const selected = (state.matchMode ?? 'quick') === mode.id;
    roundRect(ctx, TITLE_MENU.x, ry, TITLE_MENU.w, TITLE_MENU.rowH, 13);
    ctx.fillStyle = selected ? 'rgba(18,181,165,0.32)' : 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.strokeStyle = selected ? '#5ae6c8' : 'rgba(140,210,255,0.4)';
    ctx.lineWidth = selected ? 2.6 : 1.4;
    ctx.stroke();
    ctx.fillStyle = selected ? '#5ae6c8' : '#9fd8ff';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(selected ? '▶' : '·', TITLE_MENU.x + 16, ry + 26);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(mode.label, TITLE_MENU.x + 42, ry + 26);
    ctx.fillStyle = '#a9cdea';
    ctx.font = '600 14.5px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(mode.blurb, TITLE_MENU.x + TITLE_MENU.w - 18, ry + 25);
    ctx.textAlign = 'left';
  });

  // Difficulty pills (keys 1 / 2 / 3).
  const pillY = TITLE_MENU.y + MATCH_MODES.length * (TITLE_MENU.rowH + TITLE_MENU.gap) + 6;
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText('EMBER DIFFICULTY', 98, pillY + 4);
  const levels = ['1 · Club', '2 · League', '3 · Championship'];
  let pillX = 98;
  levels.forEach((label, i) => {
    const selected = state.difficulty === i + 1;
    ctx.font = '800 14px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 26;
    roundRect(ctx, pillX, pillY + 12, w, 32, 16);
    ctx.fillStyle = selected ? '#12b5a5' : 'rgba(255,255,255,0.09)';
    ctx.fill();
    ctx.strokeStyle = selected ? '#5ae6c8' : 'rgba(140,210,255,0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = selected ? '#04222e' : '#d9ecff';
    ctx.textAlign = 'center';
    ctx.fillText(label, pillX + w / 2, pillY + 33);
    ctx.textAlign = 'left';
    pillX += w + 10;
  });

  ctx.fillStyle = '#5ae6c8';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.globalAlpha = 0.76 + Math.sin(state.time * 4) * 0.24;
  ctx.fillText('▶  Click or press Enter to play', 98, 590);
  ctx.globalAlpha = 1;
}

function drawEndSummary(ctx, state) {
  panel(ctx, 64, 146, 576, 440);
  const result = state.lastEndResult;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText(`END ${state.end} COMPLETE · ${(state.matchModeLabel ?? 'Quick Match').toUpperCase()}`, 98, 196);
  drawTrophy(ctx, 572, 206, 0.95);
  ctx.font = '900 44px system-ui, sans-serif';
  if (!result || result.team === null) {
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Blank end', 98, 250);
  } else {
    ctx.fillStyle = TEAMS[result.team].handle;
    ctx.fillText(`${TEAMS[result.team].name} scores ${result.points}`, 98, 250);
  }
  const tableBottom = drawScoreTable(ctx, state, 98, 272, 508);
  ctx.textAlign = 'left';
  const stats = statsLine(state);
  ctx.fillStyle = '#cfe6f7';
  ctx.font = '600 15.5px system-ui, sans-serif';
  ctx.fillText(
    state.end >= state.endsTotal
      ? 'That was the final end.'
      : `Hammer passes to ${TEAMS[state.hammer].name} for end ${state.end + 1}.`,
    98, tableBottom + 30,
  );
  ctx.fillText(
    `Your match so far: ${stats.takeouts} takeouts · ${stats.draws} draws in the house`,
    98, tableBottom + 56,
  );
  ctx.fillText(`Best draw: ${stats.bestText}. Gold rings mark the counters.`, 98, tableBottom + 82);
  ctx.fillStyle = '#5ae6c8';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(
    state.end >= state.endsTotal ? '▶  Click for the final result' : '▶  Click for the next end',
    98, 562,
  );
}

function drawMatchEnd(ctx, state) {
  panel(ctx, 64, 134, 604, 464);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText(`★ ${(state.matchModeLabel ?? 'Quick Match').toUpperCase()} · FINAL RESULT ★`, 98, 182);
  drawTrophy(ctx, 588, 232, 1.9);
  ctx.font = '900 48px system-ui, sans-serif';
  if (state.score.you === state.score.ai) {
    ctx.fillStyle = '#ffffff';
    ctx.fillText('A tied match!', 98, 240);
  } else {
    const winner = state.score.you > state.score.ai ? 'you' : 'ai';
    ctx.fillStyle = TEAMS[winner].handle;
    ctx.fillText(winner === 'you' ? 'CHAMPIONS!' : 'Ember takes it', 98, 240);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(
      winner === 'you' ? 'Aurora lifts the Northern Lights trophy' : 'The trophy stays with Ember — rematch?',
      98, 270,
    );
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`YOU ${state.score.you} — ${state.score.ai} AI`, 98, 312);
  const tableBottom = drawScoreTable(ctx, state, 98, 330, 508);
  ctx.textAlign = 'left';
  const stats = statsLine(state);
  const mvpTeam = state.score.you >= state.score.ai ? 'you' : 'ai';
  roundRect(ctx, 98, tableBottom + 14, 508, 62, 13);
  ctx.fillStyle = 'rgba(255,217,77,0.13)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText(
    `★ MVP: ${mvpTeam === 'you' ? 'Aurora' : 'Ember'} #${TEAMS[mvpTeam].numbers[0]} (skip) · ${state.difficultyLabel}`,
    116, tableBottom + 39,
  );
  ctx.fillStyle = '#cfe6f7';
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillText(
    `Best shot: ${stats.bestText} · ${stats.takeouts} takeouts · ${stats.draws} draws`,
    116, tableBottom + 63,
  );
  ctx.fillStyle = '#5ae6c8';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText('▶  Click or press Enter to play again', 98, 584);
}

function drawHelp(ctx) {
  panel(ctx, 300, 126, 680, 476);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText('How to curl', 346, 182);
  ctx.fillStyle = '#cfe6f7';
  ctx.font = '600 16.5px system-ui, sans-serif';
  const lines = [
    'Call the shot first: DRAW, GUARD, TAKEOUT, FREEZE or RAISE',
    '(click the buttons or press Tab). The ★ is your skip’s call,',
    'and the gold crosshair is where the stone should finish.',
    'Aim with the mouse — the dotted line previews the curl, and',
    'the dashed ring shows where the stone will stop.',
    'Hold mouse or Space to charge power, release to throw.',
    'Guard, draw and takeout weights are ticked on the power bar.',
    'Q / E sets curl: the stone bends as it slows. Sweeping (hold',
    'mouse while it slides) makes it travel farther and straighter.',
    'Eight stones a side. Closest to the button scores; stones',
    'short of the hog line are removed; the hammer throws last.',
    '',
    'P pause · M mute · H close help · R restart · 1/2/3 difficulty',
  ];
  lines.forEach((text, i) => ctx.fillText(text, 346, 222 + i * 27));
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4,14,28,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Paused — press P to resume', VIEW.width / 2, VIEW.height / 2);
}
