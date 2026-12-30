// sheet-renderer.js — the rink from above: pebbled ice, painted house,
// hog / tee / centre lines, aurora boards and floodlights, stones with
// handles and shadows, brush trails, brooms and the thrower at the hack.

import { SHEET } from './stone-physics.js';
import { TEAMS } from './end-scoring.js';

export const VIEW = { padX: 26, padTop: 46, padBottom: 44 };

export function makeTransform(canvasWidth, canvasHeight) {
  const iceW = canvasWidth - VIEW.padX * 2;
  const iceH = canvasHeight - VIEW.padTop - VIEW.padBottom;
  const scaleX = iceW / SHEET.length;
  const scaleY = iceH / (SHEET.halfWidth * 2 + 1.1);
  const scale = Math.min(scaleX, scaleY);
  const originX = (canvasWidth - SHEET.length * scale) / 2;
  const originY = canvasHeight / 2 + 4;
  return {
    scale, originX, originY,
    toPx(x, y) { return { px: originX + x * scale, py: originY - y * scale }; },
    toWorld(px, py) { return { x: (px - originX) / scale, y: (originY - py) / scale }; },
  };
}

let pebbleLayer = null;
function buildPebbleLayer(width, height) {
  pebbleLayer = document.createElement('canvas');
  pebbleLayer.width = width; pebbleLayer.height = height;
  const g = pebbleLayer.getContext('2d');
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 5200; i++) {
    const x = rand() * width, y = rand() * height;
    g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.20)' : 'rgba(120,170,215,0.16)';
    g.beginPath(); g.arc(x, y, 0.8 + rand() * 1.5, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 46; i++) { // skate scuffs and old slide paths
    g.strokeStyle = 'rgba(255,255,255,0.10)';
    g.lineWidth = 1 + rand() * 2;
    g.beginPath();
    const y = rand() * height;
    g.moveTo(rand() * width * 0.4, y);
    g.quadraticCurveTo(width * 0.55, y + (rand() - 0.5) * 60, width * (0.7 + rand() * 0.3), y + (rand() - 0.5) * 40);
    g.stroke();
  }
}

export function drawRink(ctx, transform, canvasWidth, canvasHeight, timeMs) {
  drawAuroraBoards(ctx, canvasWidth, canvasHeight, timeMs);
  const tl = transform.toPx(0, SHEET.halfWidth + 0.55);
  const br = transform.toPx(SHEET.length, -SHEET.halfWidth - 0.55);
  const iceGrad = ctx.createLinearGradient(0, tl.py, 0, br.py);
  iceGrad.addColorStop(0, '#dcefff');
  iceGrad.addColorStop(0.5, '#f4fbff');
  iceGrad.addColorStop(1, '#cfe7fa');
  ctx.fillStyle = iceGrad;
  roundRect(ctx, tl.px - 8, tl.py - 8, br.px - tl.px + 16, br.py - tl.py + 16, 18);
  ctx.fill();
  ctx.strokeStyle = '#7fb6dd'; ctx.lineWidth = 3; ctx.stroke();

  ctx.save();
  roundRect(ctx, tl.px - 8, tl.py - 8, br.px - tl.px + 16, br.py - tl.py + 16, 18);
  ctx.clip();
  if (!pebbleLayer || pebbleLayer.width !== canvasWidth) buildPebbleLayer(canvasWidth, canvasHeight);
  ctx.drawImage(pebbleLayer, 0, 0);
  drawCentreIceLogo(ctx, transform);
  drawHouse(ctx, transform, SHEET.length - SHEET.teeX, 0.4); // delivery-end house
  drawHouse(ctx, transform, SHEET.teeX, 1);
  drawSheetLines(ctx, transform);
  ctx.restore();
  drawBoardAds(ctx, transform, canvasWidth, canvasHeight);
}

function drawAuroraBoards(ctx, w, h, timeMs) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#06182e'); sky.addColorStop(0.5, '#0a2a4a'); sky.addColorStop(1, '#06182e');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  // aurora ribbons over both boards
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const y = 14 + band * 13 + Math.sin(x / 190 + timeMs / 2600 + band) * 9;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(90,255,190,0.55)', 'rgba(84,200,255,0.45)', 'rgba(199,146,255,0.35)'][band];
    ctx.lineWidth = 7 - band * 1.6; ctx.stroke();
    ctx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const y = h - 14 - band * 13 + Math.cos(x / 210 + timeMs / 3000 + band) * 8;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // crowd dots + floodlight glows along the boards
  let seed = 987654;
  const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 260; i++) {
    const top = rand() > 0.5;
    ctx.fillStyle = `hsla(${Math.floor(rand() * 360)},70%,72%,0.8)`;
    ctx.beginPath();
    ctx.arc(rand() * w, top ? 34 + rand() * 16 : h - 50 + rand() * 16, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const fx of [0.08, 0.38, 0.68, 0.94]) {
    const glow = ctx.createRadialGradient(w * fx, 26, 2, w * fx, 26, 90);
    glow.addColorStop(0, 'rgba(255,246,200,0.5)'); glow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = glow; ctx.fillRect(w * fx - 90, 0, 180, 110);
  }
}

function drawCentreIceLogo(ctx, transform) {
  const c = transform.toPx(SHEET.length * 0.42, 0);
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#2b6cb0'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(c.px, c.py, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(c.px, c.py, 52, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#2b6cb0';
  ctx.font = '900 25px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AURORA', c.px, c.py - 4);
  ctx.font = '900 19px "Segoe UI", Arial, sans-serif';
  ctx.fillText('GRANITE', c.px, c.py + 22);
  ctx.restore();
}

function drawHouse(ctx, transform, centreX, alpha) {
  const c = transform.toPx(centreX, 0);
  ctx.save();
  ctx.globalAlpha = alpha;
  const rings = [
    [SHEET.houseRadius, '#2b6cb0'], [1.22, '#ffffff'], [0.61, '#d64541'], [0.2, '#ffffff'],
  ];
  for (const [radius, colour] of rings) {
    ctx.beginPath();
    ctx.arc(c.px, c.py, radius * transform.scale, 0, Math.PI * 2);
    ctx.fillStyle = colour; ctx.fill();
    ctx.strokeStyle = 'rgba(20,60,100,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(c.px, c.py, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#123a63'; ctx.fill();
  ctx.restore();
}

function drawSheetLines(ctx, transform) {
  const line = (x, colour, width, dash) => {
    const a = transform.toPx(x, SHEET.halfWidth + 0.55);
    const b = transform.toPx(x, -SHEET.halfWidth - 0.55);
    ctx.strokeStyle = colour; ctx.lineWidth = width;
    ctx.setLineDash(dash || []);
    ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke();
    ctx.setLineDash([]);
  };
  // centre line
  const cl1 = transform.toPx(0, 0), cl2 = transform.toPx(SHEET.length, 0);
  ctx.strokeStyle = 'rgba(43,108,176,0.55)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cl1.px, cl1.py); ctx.lineTo(cl2.px, cl2.py); ctx.stroke();
  line(SHEET.nearHogX, '#d64541', 7);
  line(SHEET.farHogX, '#d64541', 7);
  line(SHEET.teeX, 'rgba(18,58,99,0.8)', 3);
  line(SHEET.backLineX, 'rgba(18,58,99,0.8)', 3);
  // free-guard-zone shading between far hog and tee
  const fg1 = transform.toPx(SHEET.farHogX, SHEET.halfWidth);
  const fg2 = transform.toPx(SHEET.teeX, -SHEET.halfWidth);
  ctx.fillStyle = 'rgba(242,201,76,0.10)';
  ctx.fillRect(fg1.px, fg1.py, fg2.px - fg1.px, fg2.py - fg1.py);
  // hack
  const hack = transform.toPx(SHEET.hackX, 0);
  ctx.fillStyle = '#33475e';
  roundRect(ctx, hack.px - 16, hack.py - 5, 32, 10, 4); ctx.fill();
  ctx.fillStyle = '#5b7a99';
  ctx.fillRect(hack.px - 12, hack.py - 3, 8, 6);
  ctx.fillRect(hack.px + 4, hack.py - 3, 8, 6);
  // labels a skip reads at a glance
  ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = 'rgba(18,58,99,0.85)';
  label(ctx, transform, SHEET.farHogX, SHEET.halfWidth + 0.32, 'HOG LINE');
  label(ctx, transform, SHEET.teeX, SHEET.halfWidth + 0.32, 'TEE');
  label(ctx, transform, (SHEET.farHogX + SHEET.teeX) / 2, -SHEET.halfWidth - 0.34, 'FREE GUARD ZONE');
  label(ctx, transform, SHEET.hackX, -SHEET.halfWidth - 0.34, 'HACK');
}

function label(ctx, transform, x, y, text) {
  const p = transform.toPx(x, y);
  ctx.textAlign = 'center';
  ctx.fillText(text, p.px, p.py);
}

function drawBoardAds(ctx, transform, w, h) {
  ctx.font = '900 17px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(190,230,255,0.92)';
  ctx.fillText('★ AURORA GRANITE CURLING CLUB ★  SWEEP HARD · DRAW TO THE BUTTON · HAMMER WINS ENDS ★', w / 2, h - 14);
}

export function drawBrushTrail(ctx, transform, trail) {
  for (const point of trail) {
    const p = transform.toPx(point.x, point.y);
    const r = 17 * point.life + 5;
    const grad = ctx.createRadialGradient(p.px, p.py, 1, p.px, p.py, r);
    grad.addColorStop(0, `rgba(255,255,255,${0.85 * point.life})`);
    grad.addColorStop(1, 'rgba(150,210,250,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(p.px, p.py, r, 0, Math.PI * 2); ctx.fill();
    // bristle streaks either side of the stone's line
    ctx.strokeStyle = `rgba(70,150,215,${0.75 * point.life})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(p.px - 3, p.py - 11); ctx.lineTo(p.px + 7, p.py - 11);
    ctx.moveTo(p.px - 3, p.py + 11); ctx.lineTo(p.px + 7, p.py + 11);
    ctx.stroke();
  }
}

export function drawStone(ctx, transform, stone, isShotStone) {
  const p = transform.toPx(stone.x, stone.y);
  const r = SHEET.stoneRadius * transform.scale;
  const team = TEAMS[stone.team] || TEAMS.you;
  ctx.fillStyle = 'rgba(15,45,75,0.35)';
  ctx.beginPath(); ctx.ellipse(p.px + 3, p.py + 5, r, r * 0.92, 0, 0, Math.PI * 2); ctx.fill();
  const granite = ctx.createRadialGradient(p.px - r * 0.35, p.py - r * 0.4, r * 0.15, p.px, p.py, r);
  granite.addColorStop(0, '#9fb2c4'); granite.addColorStop(0.65, '#5d7186'); granite.addColorStop(1, '#33475e');
  ctx.fillStyle = granite;
  ctx.beginPath(); ctx.arc(p.px, p.py, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#22374d'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = team.colour;
  ctx.beginPath(); ctx.arc(p.px, p.py, r * 0.68, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 1.5; ctx.stroke();
  // handle, rotated by the stone's spin
  ctx.save();
  ctx.translate(p.px, p.py); ctx.rotate(stone.angle);
  ctx.fillStyle = team.handle;
  roundRect(ctx, -r * 0.55, -r * 0.16, r * 1.1, r * 0.32, r * 0.16); ctx.fill();
  ctx.strokeStyle = team.dark; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (isShotStone) {
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(p.px, p.py, r + 6, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawBroom(ctx, transform, x, y, sweepPhase, teamKey) {
  const p = transform.toPx(x, y);
  const sway = Math.sin(sweepPhase) * 13;
  ctx.save();
  ctx.translate(p.px, p.py + sway);
  ctx.rotate(0.5);
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26, -34); ctx.stroke();
  ctx.fillStyle = teamKey === 'you' ? '#e0483e' : '#f2c94c';
  roundRect(ctx, -15, -6, 30, 12, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6;
  for (let i = -12; i <= 12; i += 4) {
    ctx.beginPath(); ctx.moveTo(i, 5); ctx.lineTo(i - 2, 11); ctx.stroke();
  }
  ctx.restore();
}

export function drawThrower(ctx, transform, teamKey, slidePhase) {
  const base = transform.toPx(SHEET.hackX - 0.7 + slidePhase * 1.6, 0.35);
  const colour = teamKey === 'you' ? '#e0483e' : '#f2c94c';
  ctx.fillStyle = 'rgba(15,45,75,0.3)';
  ctx.beginPath(); ctx.ellipse(base.px, base.py + 12, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#123a63'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); // sliding leg + trailing leg
  ctx.moveTo(base.px, base.py); ctx.lineTo(base.px + 20, base.py + 9);
  ctx.moveTo(base.px, base.py); ctx.lineTo(base.px - 18, base.py + 7);
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(base.px, base.py - 8, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(base.px + 4, base.py - 20, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(base.px + 3, base.py - 23, 7.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = colour; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(base.px + 6, base.py - 8); ctx.lineTo(base.px + 24, base.py + 2); ctx.stroke();
  ctx.lineCap = 'butt';
}

export function drawAimPreview(ctx, transform, preview, callColour) {
  const points = preview.points;
  for (let i = 0; i < points.length; i++) {
    const p = transform.toPx(points[i].x, points[i].y);
    const fade = 1 - i / points.length;
    ctx.fillStyle = callColour;
    ctx.globalAlpha = 0.25 + fade * 0.7;
    ctx.beginPath(); ctx.arc(p.px, p.py, 2.2 + fade * 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const rest = transform.toPx(preview.restX, preview.restY);
  ctx.strokeStyle = callColour; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(rest.px, rest.py, SHEET.stoneRadius * transform.scale, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(rest.px - 9, rest.py); ctx.lineTo(rest.px + 9, rest.py);
  ctx.moveTo(rest.px, rest.py - 9); ctx.lineTo(rest.px, rest.py + 9);
  ctx.stroke();
}

export function drawIceParticles(ctx, transform, particles) {
  for (const particle of particles) {
    const p = transform.toPx(particle.x, particle.y);
    ctx.fillStyle = `rgba(255,255,255,${particle.life})`;
    ctx.beginPath(); ctx.arc(p.px, p.py, particle.size, 0, Math.PI * 2); ctx.fill();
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
