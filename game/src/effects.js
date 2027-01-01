// Aurora Curling — moment effects: the curl trajectory ribbon a sliding
// stone leaves behind, impact starbursts when granite meets granite,
// motion streaks on a stone knocked flying, and the big shot-call
// banner ("TAKEOUT!") the skip shouts over the house.

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The bending line of a thrown stone: a dashed curl ribbon from the
// hack to the stone, with arrowheads showing which way it is bending.
// This is the visual signature of curl — the stone does not travel
// straight, and the ribbon proves it.
export function drawCurlTrajectory(ctx, trail, colour, time) {
  if (!trail || trail.length < 3) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Soft polished ribbon under the dashes.
  for (const pass of [
    { width: 34, style: 'rgba(255,255,255,0.16)' },
    { width: 20, style: 'rgba(170,240,255,0.24)' },
  ]) {
    ctx.beginPath();
    trail.forEach((point, i) => (i === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
    ctx.strokeStyle = pass.style;
    ctx.lineWidth = pass.width;
    ctx.stroke();
  }
  // Animated dashes flowing toward the stone.
  ctx.beginPath();
  trail.forEach((point, i) => (i === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
  ctx.strokeStyle = colour;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 4.4;
  ctx.setLineDash([15, 11]);
  ctx.lineDashOffset = -time * 90;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  // Curl arrowheads along the bend.
  ctx.fillStyle = colour;
  for (let i = 6; i < trail.length - 2; i += 8) {
    const p = trail[i];
    const q = trail[i + 2];
    const angle = Math.atan2(q.y - p.y, q.x - p.x);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// Starburst + shockwave ring at a stone-on-stone impact. `age` 0..1
// grows and fades the burst; staged scenes freeze it at full drama.
export function drawImpactBurst(ctx, x, y, age = 0.25, strength = 1) {
  const t = Math.min(1, Math.max(0, age));
  const radius = (26 + t * 74) * strength;
  ctx.save();
  // Shockwave ring.
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(255,217,77,${0.75 * (1 - t)})`;
  ctx.lineWidth = 5 - t * 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - t)})`;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Radiating spikes, alternating long and short.
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2 + 0.22;
    const inner = radius * 0.34;
    const outer = radius * (i % 2 ? 0.95 : 1.35);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner);
    ctx.lineTo(x + Math.cos(angle) * outer, y + Math.sin(angle) * outer);
    ctx.strokeStyle = i % 2 ? '#ffd94d' : '#ffffff';
    ctx.globalAlpha = 1 - t * 0.55;
    ctx.lineWidth = i % 2 ? 4 : 5.5;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // White-hot core.
  const core = ctx.createRadialGradient(x, y, 1, x, y, 30 * strength);
  core.addColorStop(0, 'rgba(255,255,255,0.98)');
  core.addColorStop(0.45, 'rgba(255,233,138,0.85)');
  core.addColorStop(1, 'rgba(255,180,40,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, 30 * strength, 0, Math.PI * 2);
  ctx.fill();
  // Flying ice chips.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 18; i++) {
    const angle = i * 2.39996; // golden-angle scatter
    const dist = radius * (0.55 + ((i * 37) % 60) / 90);
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist, 2 + ((i * 13) % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Speed streaks trailing a stone that has just been knocked flying.
export function drawMotionStreaks(ctx, stone, length = 92) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 30) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  ctx.save();
  ctx.lineCap = 'round';
  for (const offset of [-16, -8, 0, 8, 16]) {
    const fade = 1 - Math.abs(offset) / 24;
    const startX = stone.x - ux * (stone.r + 4) - uy * offset;
    const startY = stone.y - uy * (stone.r + 4) + ux * offset;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(startX - ux * length * fade, startY - uy * length * fade);
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * fade})`;
    ctx.lineWidth = 3.4 * fade + 1;
    ctx.stroke();
  }
  ctx.restore();
}

// The skip's shouted call, as a tilted broadcast banner. Used for the
// TAKEOUT! moment and for sweeping calls.
export function drawShotCallBanner(ctx, x, y, text, colour, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.045);
  ctx.scale(scale, scale);
  ctx.font = '900 34px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 52;
  // Drop shadow slab.
  roundRect(ctx, -w / 2 + 5, -24 + 7, w, 52, 14);
  ctx.fillStyle = 'rgba(2,12,26,0.5)';
  ctx.fill();
  // Banner body with a team-colour slash.
  roundRect(ctx, -w / 2, -24, w, 52, 14);
  const body = ctx.createLinearGradient(0, -24, 0, 28);
  body.addColorStop(0, '#0d3358');
  body.addColorStop(1, '#061e38');
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  roundRect(ctx, -w / 2, -24, w, 52, 14);
  ctx.clip();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-w / 2, 28);
  ctx.lineTo(-w / 2 + 30, -24);
  ctx.lineTo(-w / 2 + 52, -24);
  ctx.lineTo(-w / 2 + 22, 28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(text, 14, 13);
  ctx.restore();
}
