// Aurora Curling — the people around the ice: tiered crowd stands with
// banners and flags above the sheet, and championship confetti for the
// final result. Everyone is drawn from seeded data so the crowd holds
// still between frames and only bounces, waves and cheers.

import { VIEW } from './config.js';

function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

const COAT_COLOURS = [
  '#e8503a', '#12b5a5', '#ffd94d', '#6fd3ff', '#c99aff', '#ff9ecb',
  '#f4f8ff', '#2f6fd0', '#ff8a3c', '#3fae6a', '#e8e3d8', '#7a4fd0',
];
const SKIN_TONES = ['#f2c49b', '#d99a63', '#a96b3f', '#f7d7b5', '#8a5430'];
const HAT_COLOURS = ['#123a5e', '#a82e1e', '#0a7d71', '#e8e3d8', '#5b3a8a', '#d9a514'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// One spectator: coat, scarf, head with a bobble hat, and — when the
// crowd is excited — both arms in the air.
function drawSpectator(ctx, x, y, scale, rand, time, excitement) {
  const coat = COAT_COLOURS[Math.floor(rand() * COAT_COLOURS.length)];
  const skin = SKIN_TONES[Math.floor(rand() * SKIN_TONES.length)];
  const hat = HAT_COLOURS[Math.floor(rand() * HAT_COLOURS.length)];
  const bounce = Math.abs(Math.sin(time * (2.2 + excitement * 5) + rand() * 6.28)) * (1.5 + excitement * 5);
  ctx.save();
  ctx.translate(x, y - bounce);
  ctx.scale(scale, scale);
  // Arms up when cheering.
  if (excitement > 0.35) {
    ctx.strokeStyle = coat;
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    const wave = Math.sin(time * 9 + rand() * 6.28) * 3;
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.lineTo(-12, -8 + wave);
    ctx.moveTo(6, 4);
    ctx.lineTo(12, -8 - wave);
    ctx.stroke();
  }
  // Coat body.
  roundRect(ctx, -8, 2, 16, 15, 6);
  ctx.fillStyle = coat;
  ctx.fill();
  // Scarf stripe.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-8, 5, 16, 3.4);
  // Head, eyes, smile.
  ctx.beginPath();
  ctx.arc(0, -3, 6.4, 0, Math.PI * 2);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.fillStyle = '#1d2f45';
  ctx.fillRect(-3.4, -4.4, 1.7, 1.7);
  ctx.fillRect(1.8, -4.4, 1.7, 1.7);
  ctx.strokeStyle = '#1d2f45';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, -1.2, 2.6, 0.25, Math.PI - 0.25);
  ctx.stroke();
  // Bobble hat.
  ctx.beginPath();
  ctx.arc(0, -4.6, 6.6, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = hat;
  ctx.fill();
  ctx.fillRect(-6.6, -5.4, 13.2, 2.6);
  ctx.beginPath();
  ctx.arc(0, -11.4, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

function drawFlag(ctx, x, y, colour, time, flip = 1) {
  ctx.strokeStyle = 'rgba(230,244,255,0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 44);
  ctx.stroke();
  const wave = Math.sin(time * 5 + x) * 3;
  ctx.beginPath();
  ctx.moveTo(x, y - 44);
  ctx.quadraticCurveTo(x + flip * 17, y - 47 + wave, x + flip * 34, y - 40 + wave);
  ctx.quadraticCurveTo(x + flip * 17, y - 35 + wave, x, y - 31);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + flip * 13, y - 39 + wave * 0.6, 4.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();
}

// Tiered stands across the top of the arena, behind the big-screen
// scoreboard. `excitement` 0..1 lifts the crowd for big moments.
export function drawCrowdStands(ctx, time, excitement = 0.25) {
  const top = 52;
  const bottom = 118;
  // Stand structure.
  const stand = ctx.createLinearGradient(0, top, 0, bottom);
  stand.addColorStop(0, '#16365c');
  stand.addColorStop(1, '#0a2242');
  ctx.fillStyle = stand;
  ctx.fillRect(0, top, VIEW.width, bottom - top);
  ctx.fillStyle = 'rgba(255,217,77,0.75)';
  ctx.fillRect(0, top, VIEW.width, 2.4);
  // Tier steps.
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  for (const y of [74, 92, 110]) ctx.fillRect(0, y, VIEW.width, 3);

  // Three rows of spectators, denser and larger toward the front.
  const rows = [
    { y: 70, scale: 0.72, step: 27, seed: 301 },
    { y: 89, scale: 0.88, step: 31, seed: 302 },
    { y: 108, scale: 1.04, step: 35, seed: 303 },
  ];
  for (const row of rows) {
    const rand = seeded(row.seed);
    for (let x = 14; x < VIEW.width - 8; x += row.step) {
      const jitter = (rand() - 0.5) * 7;
      if (rand() < 0.06) continue; // the odd empty seat
      drawSpectator(ctx, x + jitter, row.y, row.scale, rand, time, excitement);
    }
  }

  // Banners on the stand fascia, flanking the scoreboard.
  ctx.textAlign = 'center';
  for (const [x, text, colour] of [
    [152, 'GO AURORA!', '#12b5a5'],
    [1128, 'GO EMBER!', '#e8503a'],
  ]) {
    roundRect(ctx, x - 86, 84, 172, 27, 8);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillText(text, x, 103);
  }
  ctx.fillStyle = 'rgba(255,217,77,0.95)';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText('★ NORTHERN LIGHTS ★', 152, 70);
  ctx.fillText('★ AURORA CURLING CLUB ★', 1128, 70);

  drawFlag(ctx, 34, 118, '#12b5a5', time, 1);
  drawFlag(ctx, 272, 118, '#ffd94d', time, -1);
  drawFlag(ctx, 1008, 118, '#ffd94d', time, 1);
  drawFlag(ctx, 1246, 118, '#e8503a', time, -1);
}

// Falling confetti for the championship result, seeded so it loops
// smoothly and identically in staged screenshots.
export function drawConfetti(ctx, time, count = 150) {
  const rand = seeded(777);
  for (let i = 0; i < count; i++) {
    const seedX = rand() * VIEW.width;
    const speed = 42 + rand() * 66;
    const size = 4 + rand() * 6;
    const colour = COAT_COLOURS[Math.floor(rand() * COAT_COLOURS.length)];
    const phase = rand() * 6.28;
    const y = ((rand() * VIEW.height + time * speed) % (VIEW.height + 30)) - 15;
    const x = seedX + Math.sin(time * 2.2 + phase) * 22;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * (1.6 + phase) + phase);
    ctx.fillStyle = colour;
    ctx.globalAlpha = 0.92;
    ctx.fillRect(-size / 2, -size / 4, size, size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
