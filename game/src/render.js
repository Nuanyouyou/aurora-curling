// Aurora Curling — all canvas drawing: the aurora-lit rink, the sheet
// and house from above, granite stones, the brush trail left by
// sweeping, the scoreboard with end / hammer / score, and the title,
// help and end-of-end panels.

import { HOUSE, HOUSE_RINGS, SHEET, TEAMS, VIEW, clamp } from './config.js';

// Deterministic pseudo-random generator so the ice pebble and crowd
// look the same on every frame (no shimmering).
function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function drawScene(ctx, state) {
  drawRink(ctx, state.time);
  drawSheet(ctx);
  drawBrushTrail(ctx, state.trail);
  drawAimPreview(ctx, state);
  for (const stone of state.stones) {
    if (!stone.out) drawStone(ctx, stone, state);
  }
  drawSweeper(ctx, state);
  drawParticles(ctx, state.particles);
  drawScoreboard(ctx, state);
  drawControlBar(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'endSummary') drawEndSummary(ctx, state);
  if (state.mode === 'matchEnd') drawMatchEnd(ctx, state);
  if (state.help) drawHelp(ctx);
  if (state.paused && state.mode !== 'title') drawPaused(ctx);
}

function drawRink(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#071426');
  sky.addColorStop(0.55, '#0b2138');
  sky.addColorStop(1, '#081a2e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Stars.
  const rand = seeded(42);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 130; i++) {
    const x = rand() * VIEW.width;
    const y = rand() * 120;
    ctx.globalAlpha = 0.25 + rand() * 0.7;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;

  // Aurora ribbons drifting over the rink.
  const ribbons = [
    { colour: 'rgba(64,255,190,0.20)', base: 26, amp: 20, speed: 0.35 },
    { colour: 'rgba(80,180,255,0.16)', base: 52, amp: 26, speed: 0.22 },
    { colour: 'rgba(190,110,255,0.12)', base: 80, amp: 18, speed: 0.16 },
  ];
  for (const ribbon of ribbons) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 16) {
      const y =
        ribbon.base +
        Math.sin(x / 210 + time * ribbon.speed) * ribbon.amp +
        Math.sin(x / 67 - time * ribbon.speed * 1.7) * 7;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(VIEW.width, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = ribbon.colour;
    ctx.fill();
  }

  // Distant pines along the top boards.
  ctx.fillStyle = '#0a2e2a';
  const pineRand = seeded(7);
  for (let x = -10; x < VIEW.width; x += 26) {
    const h = 34 + pineRand() * 30;
    ctx.beginPath();
    ctx.moveTo(x, 122);
    ctx.lineTo(x + 13, 122 - h);
    ctx.lineTo(x + 26, 122);
    ctx.closePath();
    ctx.fill();
  }

  // Floodlight glows.
  for (const x of [180, 640, 1100]) {
    const glow = ctx.createRadialGradient(x, 96, 4, x, 96, 190);
    glow.addColorStop(0, 'rgba(255,246,200,0.30)');
    glow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 190, -40, 380, 300);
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

function drawSheet(ctx) {
  // Boards.
  roundRect(ctx, SHEET.left - 16, SHEET.top - 16, SHEET.right - SHEET.left + 32, SHEET.bottom - SHEET.top + 32, 26);
  ctx.fillStyle = '#123a5c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ice.
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#dceefb');
  ice.addColorStop(0.5, '#cfe6f7');
  ice.addColorStop(1, '#e4f2fd');
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18);
  ctx.fillStyle = ice;
  ctx.fill();

  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18);
  ctx.clip();

  // Pebbled ice texture.
  const rand = seeded(99);
  for (let i = 0; i < 2600; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(120,170,215,0.20)';
    ctx.fillRect(x, y, 2, 2);
  }
  // Skate-polished sheen bands.
  for (let i = 0; i < 5; i++) {
    const y = SHEET.top + 60 + i * 96;
    const sheen = ctx.createLinearGradient(0, y - 26, 0, y + 26);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.20)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(SHEET.left, y - 26, SHEET.right - SHEET.left, 52);
  }

  // Centre line and hack.
  ctx.strokeStyle = 'rgba(60,110,170,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SHEET.left, SHEET.centreY);
  ctx.lineTo(SHEET.right, SHEET.centreY);
  ctx.stroke();
  ctx.fillStyle = '#274b73';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY - 8, 34, 16, 5);
  ctx.fill();
  ctx.fillStyle = '#274b73';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', SHEET.hackX - 9, SHEET.centreY + 34);

  // Hog line, tee line, back line.
  line(ctx, SHEET.hogLineX, '#d8443c', 7, 'HOG LINE');
  line(ctx, SHEET.teeLineX, 'rgba(60,110,170,0.8)', 3, null);
  line(ctx, SHEET.backLineX, 'rgba(60,110,170,0.8)', 3, 'BACK LINE');

  drawHouse(ctx);
  ctx.restore();

  // Sheet-side lettering.
  ctx.fillStyle = 'rgba(200,230,255,0.85)';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('AURORA CURLING CLUB', SHEET.left + 6, SHEET.top - 24);
  ctx.textAlign = 'right';
  ctx.fillText('NORTHERN LIGHTS CHAMPIONSHIP', SHEET.right - 6, SHEET.top - 24);
}

function line(ctx, x, colour, width, label) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, SHEET.top);
  ctx.lineTo(x, SHEET.bottom);
  ctx.stroke();
  if (label) {
    ctx.font = '700 11.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText ? ctx.measureText(label).width + 14 : 84;
    const labelX = clamp(x, SHEET.left + w / 2 + 4, SHEET.right - w / 2 - 4);
    roundRect(ctx, labelX - w / 2, SHEET.bottom - 30, w, 19, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fill();
    ctx.fillStyle = colour;
    ctx.fillText(label, labelX, SHEET.bottom - 16);
  }
}

function drawHouse(ctx) {
  for (const ring of HOUSE_RINGS) {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, ring.radius, 0, Math.PI * 2);
    ctx.fillStyle = ring.colour;
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,70,120,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Button.
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#173a5e';
  ctx.fill();
  ctx.fillStyle = 'rgba(23,58,94,0.75)';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOUSE', HOUSE.x, HOUSE.y - HOUSE.radius - 12);
}

export function drawStone(ctx, stone, state) {
  const team = TEAMS[stone.team];
  const counting =
    state.lastScore && state.lastScore.counting.some((s) => s.id === stone.id);
  // Shadow and team glow.
  ctx.beginPath();
  ctx.ellipse(stone.x + 4, stone.y + 7, stone.r * 1.02, stone.r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,50,90,0.30)';
  ctx.fill();
  if (counting) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, stone.r + 7 + Math.sin(state.time * 5) * 2, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
  // Granite body.
  const granite = ctx.createRadialGradient(
    stone.x - 7, stone.y - 8, 3, stone.x, stone.y, stone.r,
  );
  granite.addColorStop(0, '#9fb2c4');
  granite.addColorStop(0.55, '#5d7186');
  granite.addColorStop(1, '#33465c');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, stone.r, 0, Math.PI * 2);
  ctx.fillStyle = granite;
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,35,60,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Speckles, rotating with the stone.
  const rand = seeded(stone.id * 131);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 16; i++) {
    const a = rand() * Math.PI * 2 + stone.spin;
    const d = rand() * (stone.r - 5);
    ctx.fillRect(stone.x + Math.cos(a) * d, stone.y + Math.sin(a) * d, 1.8, 1.8);
  }
  // Running band and coloured handle.
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, stone.r - 5.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(230,242,255,0.55)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.spin);
  roundRect(ctx, -13, -4.5, 26, 9, 4.5);
  ctx.fillStyle = team.handle;
  ctx.fill();
  ctx.strokeStyle = team.handleDark;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
  ctx.fillStyle = team.handleDark;
  ctx.fill();
  ctx.restore();
  // Highlight.
  ctx.beginPath();
  ctx.ellipse(stone.x - 8, stone.y - 10, 7, 4, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
}

function drawBrushTrail(ctx, trail) {
  if (trail.length < 2) return;
  // Polished frost ribbon where the brooms have swept.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pass of [
    { width: 34, style: 'rgba(255,255,255,0.20)' },
    { width: 20, style: 'rgba(190,240,255,0.28)' },
    { width: 9, style: 'rgba(255,255,255,0.40)' },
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
  ctx.strokeStyle = 'rgba(120,190,235,0.45)';
  ctx.lineWidth = 1.6;
  for (let i = 2; i < trail.length; i += 2) {
    const p = trail[i];
    const q = trail[i - 1];
    const dx = p.x - q.x;
    const dy = p.y - q.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 15;
    const ny = (dx / len) * 15;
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
  ctx.fillStyle = state.turn === 'you' ? 'rgba(10,125,113,0.85)' : 'rgba(168,46,30,0.8)';
  path.forEach((point, i) => {
    if (i % 2 === 1) return;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  });
  // Predicted stopping ring.
  ctx.beginPath();
  ctx.arc(stop.x, stop.y, 24, 0, Math.PI * 2);
  ctx.strokeStyle = out ? 'rgba(216,68,60,0.9)' : 'rgba(255,190,40,0.95)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Stone waiting in the hack.
  drawStone(ctx, state.hackStone, state);
}

function drawSweeper(ctx, state) {
  if (!state.sweeping || !state.activeStone || state.activeStone.out) return;
  const stone = state.activeStone;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const sway = Math.sin(state.time * 26) * 17;
  const bx = stone.x + ux * 40 - uy * sway;
  const by = stone.y + uy * 40 + ux * sway;
  // Broom head.
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.atan2(uy, ux));
  roundRect(ctx, -7, -24, 14, 48, 5);
  ctx.fillStyle = TEAMS[stone.team].handle;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  for (let i = -20; i <= 20; i += 5) {
    ctx.beginPath();
    ctx.moveTo(-7, i);
    ctx.lineTo(-13, i + 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(10,60,90,0.85)';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SWEEPING!', bx, by - 38);
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, state) {
  // Top bar: end, hammer and score, always on screen.
  roundRect(ctx, 300, 14, 680, 62, 16);
  ctx.fillStyle = 'rgba(6,24,44,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,210,255,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`END ${state.end} / ${state.endsTotal}`, 640, 36);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 15px system-ui, sans-serif';
  const hammerTeam = TEAMS[state.hammer];
  ctx.fillText(`HAMMER: ${hammerTeam.name}`, 640, 60);

  drawTeamScore(ctx, state, 'you', 415);
  drawTeamScore(ctx, state, 'ai', 865);
}

function drawTeamScore(ctx, state, teamId, centreX) {
  const team = TEAMS[teamId];
  ctx.textAlign = 'center';
  ctx.fillStyle = team.handle;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(team.name, centreX - 72, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(String(state.score[teamId]), centreX + 30, 58);
  // Stones remaining as pips.
  const left = state.stonesPerTeam - state.thrown[teamId];
  for (let i = 0; i < state.stonesPerTeam; i++) {
    ctx.beginPath();
    ctx.arc(centreX - 104 + i * 17, 62, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = i < left ? team.handle : 'rgba(255,255,255,0.18)';
    ctx.fill();
  }
  if (state.turn === teamId && (state.mode === 'aim' || state.mode === 'aiAim' || state.mode === 'sliding')) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '800 12px system-ui, sans-serif';
    const towardCentre = teamId === 'you' ? 1 : -1;
    ctx.fillText('● TO THROW', centreX + towardCentre * 98, 40);
  }
}

function drawControlBar(ctx, state) {
  roundRect(ctx, 70, 632, 1140, 72, 16);
  ctx.fillStyle = 'rgba(6,24,44,0.90)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,210,255,0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(state.message, 94, 662);
  ctx.fillStyle = '#a9cdea';
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillText(state.hint, 94, 688);

  if (state.mode === 'aim' && state.turn === 'you') {
    drawPowerMeter(ctx, state);
    drawCurlMeter(ctx, state);
  }
}

function drawPowerMeter(ctx, state) {
  const x = 800;
  const y = 646;
  const w = 250;
  ctx.fillStyle = '#a9cdea';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('POWER — hold & release', x, y - 2);
  roundRect(ctx, x, y + 6, w, 17, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const power = state.aim.power;
  const gradient = ctx.createLinearGradient(x, 0, x + w, 0);
  gradient.addColorStop(0, '#2fd08c');
  gradient.addColorStop(0.62, '#ffd94d');
  gradient.addColorStop(1, '#e8503a');
  roundRect(ctx, x, y + 6, (w * power) / 100, 17, 8);
  ctx.fillStyle = gradient;
  ctx.fill();
  // Draw-weight marker: the power that stops on the button.
  const drawPower = 52;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + (w * drawPower) / 100 - 1.5, y + 2, 3, 25);
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('draw', x + (w * drawPower) / 100, y + 38);
}

function drawCurlMeter(ctx, state) {
  const x = 1092;
  const y = 646;
  ctx.fillStyle = '#a9cdea';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CURL  Q / E', x, y - 2);
  roundRect(ctx, x, y + 6, 92, 17, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const centre = x + 46;
  const offset = state.aim.curl * 38;
  ctx.fillStyle = '#12b5a5';
  roundRect(ctx, Math.min(centre, centre + offset), y + 6, Math.abs(offset) || 3, 17, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(centre - 1, y + 3, 2, 23);
}

function panel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 22);
  ctx.fillStyle = 'rgba(5,20,38,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,230,200,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, state) {
  panel(ctx, 92, 168, 520, 404);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5ae6c8';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('AURORA', 128, 238);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CURLING', 128, 296);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('Northern Lights Championship', 130, 330);
  ctx.fillStyle = '#cfe6f7';
  ctx.font = '600 16.5px system-ui, sans-serif';
  const lines = [
    'Four ends against the Ember AI skip.',
    'Draw to the button, guard your shot rock,',
    'or take theirs out — hammer throws last.',
    '',
    'Mouse aims · hold & release for power',
    'Q / E sets curl · hold mouse to sweep',
    '1 / 2 / 3 difficulty · H help · M mute',
  ];
  lines.forEach((text, i) => ctx.fillText(text, 130, 368 + i * 26));
  ctx.fillStyle = '#5ae6c8';
  ctx.font = '900 21px system-ui, sans-serif';
  const pulse = 0.72 + Math.sin(state.time * 4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillText('▶  Click or press Enter to play', 130, 548);
  ctx.globalAlpha = 1;
}

function drawEndSummary(ctx, state) {
  panel(ctx, 92, 196, 470, 320);
  const result = state.lastEndResult;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(`END ${state.end} COMPLETE`, 128, 248);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px system-ui, sans-serif';
  if (!result || result.team === null) {
    ctx.fillText('Blank end', 128, 300);
  } else {
    ctx.fillStyle = TEAMS[result.team].handle;
    ctx.fillText(
      `${TEAMS[result.team].name} scores ${result.points}`,
      128,
      300,
    );
  }
  ctx.fillStyle = '#cfe6f7';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(`Score   YOU ${state.score.you} — ${state.score.ai} AI`, 128, 352);
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillText(
    state.end >= state.endsTotal
      ? 'That was the final end.'
      : `Hammer passes to ${TEAMS[state.hammer].name} for end ${state.end + 1}.`,
    128,
    392,
  );
  ctx.fillText('Gold-ringed stones are the counters.', 128, 422);
  ctx.fillStyle = '#5ae6c8';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(
    state.end >= state.endsTotal ? '▶  Click for the final result' : '▶  Click for the next end',
    128,
    478,
  );
}

function drawMatchEnd(ctx, state) {
  panel(ctx, 92, 196, 520, 330);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('FINAL RESULT', 128, 250);
  ctx.font = '900 44px system-ui, sans-serif';
  if (state.score.you === state.score.ai) {
    ctx.fillStyle = '#ffffff';
    ctx.fillText('A tied match!', 128, 306);
  } else {
    const winner = state.score.you > state.score.ai ? 'you' : 'ai';
    ctx.fillStyle = TEAMS[winner].handle;
    ctx.fillText(winner === 'you' ? 'You win the aurora!' : 'Ember takes it', 128, 306);
  }
  ctx.fillStyle = '#cfe6f7';
  ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillText(`YOU ${state.score.you} — ${state.score.ai} AI`, 128, 362);
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillText(`Difficulty: ${state.difficultyLabel}`, 128, 400);
  ctx.fillStyle = '#5ae6c8';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText('▶  Click or press Enter to play again', 128, 472);
}

function drawHelp(ctx) {
  panel(ctx, 330, 150, 620, 430);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('How to curl', 372, 204);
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
  lines.forEach((text, i) => ctx.fillText(text, 372, 244 + i * 27));
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4,14,28,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Paused — press P to resume', VIEW.width / 2, VIEW.height / 2);
}
