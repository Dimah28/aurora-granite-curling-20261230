// stone-physics.js — granite on pebbled ice: friction, late curl, elastic
// stone-on-stone collisions, hog-line / out-of-play removal. Pure functions,
// no DOM, so the same engine can be unit-tested under Node.

export const SHEET = {
  length: 26.5,        // metres of ice, hack end to back boards (club sheet)
  halfWidth: 2.6,      // centre line to side line
  hackX: 2.1,          // delivery point
  nearHogX: 6.8,
  farHogX: 18.2,
  teeX: 22.4,          // button / centre of the house
  backLineX: 24.4,
  houseRadius: 1.83,   // 12-foot ring
  stoneRadius: 0.24,   // a touch fat so stones read from above
};

export const ICE = {
  friction: 1.15,      // m/s^2 of pebble drag: draw weight dies at the tee
  curlStrength: 0.028, // lateral pull, grows as the stone slows (real curl)
  restitution: 0.92,   // granite clacks, it does not bounce like rubber
  stopSpeed: 0.045,
};

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    angle: Math.random() * Math.PI * 2, spin: 0,
    moving: false, delivered: false, touchedStone: false, removed: false,
  };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y);
}

export function stoneInHouse(stone) {
  return distanceToButton(stone) <= SHEET.houseRadius + SHEET.stoneRadius;
}

export function stoneInFreeGuardZone(stone) {
  return stone.x > SHEET.farHogX && stone.x < SHEET.teeX && !stoneInHouse(stone)
    && Math.abs(stone.y) <= SHEET.halfWidth;
}

// Speed that friction alone would carry `distance` metres: the weight table
// behind draw / guard / takeout calls, so set weight matches played shot.
export function speedForDistance(distance) {
  return Math.sqrt(Math.max(0.1, 2 * ICE.friction * distance));
}

export function weightToSpeed(weight01) {
  return 2.6 + weight01 * 7.2; // guard weight .. heavy takeout weight
}

export function speedToWeight(speed) {
  return Math.min(1, Math.max(0, (speed - 2.6) / 7.2));
}

export function launchStone(stone, aimAngle, speed, curlTurn) {
  stone.vx = Math.cos(aimAngle) * speed;
  stone.vy = Math.sin(aimAngle) * speed;
  stone.spin = curlTurn * (0.9 + speed * 0.12);
  stone.moving = true;
  stone.delivered = true;
  stone.touchedStone = false;
}

// Advance every moving stone one tick. `sweeping` (0..1) is how hard the
// brushes are working on the delivered stone: it cuts friction so the stone
// runs farther and cuts curl so the line visibly straightens / bends away.
export function stepStones(stones, dt, deliveredId, sweeping, onClack) {
  const subSteps = 4;
  const h = dt / subSteps;
  for (let s = 0; s < subSteps; s++) {
    for (const stone of stones) {
      if (!stone.moving || stone.removed) continue;
      const speed = stoneSpeed(stone);
      if (speed <= ICE.stopSpeed) { stone.vx = 0; stone.vy = 0; stone.moving = false; continue; }
      const swept = stone.id === deliveredId ? sweeping : 0;
      const drag = ICE.friction * (1 - 0.12 * swept);
      // Curl bites late: lateral acceleration rises as speed falls away.
      const lateBite = Math.min(2.2, 3.2 / (speed + 0.55));
      const curl = ICE.curlStrength * lateBite * (1 - 0.72 * swept) * Math.sign(stone.spin || 1);
      const ux = stone.vx / speed, uy = stone.vy / speed;
      stone.vx += (-drag * ux - curl * uy) * h;
      stone.vy += (-drag * uy + curl * ux) * h;
      stone.x += stone.vx * h;
      stone.y += stone.vy * h;
      stone.angle += stone.spin * h * Math.min(1, speed / 3);
      if (stoneSpeed(stone) <= ICE.stopSpeed) { stone.vx = 0; stone.vy = 0; stone.moving = false; }
      // Stones that leave the sheet are out at once, not after a long roll.
      if (stone.x > SHEET.backLineX + 0.9 || Math.abs(stone.y) > SHEET.halfWidth + 0.9) {
        stone.removed = true; stone.moving = false; stone.vx = 0; stone.vy = 0;
      }
    }
    collideStones(stones, onClack);
  }
}

function collideStones(stones, onClack) {
  const minDist = SHEET.stoneRadius * 2;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist, ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relNormal >= 0) continue;
      const impulse = -(1 + ICE.restitution) * relNormal / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = stoneSpeed(a) > ICE.stopSpeed;
      b.moving = stoneSpeed(b) > ICE.stopSpeed;
      a.touchedStone = true; b.touchedStone = true;
      if (onClack) onClack(Math.min(1, -relNormal / 6), (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
  }
}

export function anyStoneMoving(stones) {
  return stones.some((s) => s.moving && !s.removed);
}

// After everything stops: hogged stones and stones out of play leave the
// sheet. Returns human-readable reasons for the message line.
export function removeDeadStones(stones, deliveredId) {
  const reasons = [];
  for (const stone of stones) {
    if (stone.removed) continue;
    if (Math.abs(stone.y) > SHEET.halfWidth + SHEET.stoneRadius || stone.x > SHEET.backLineX + SHEET.stoneRadius) {
      stone.removed = true;
      reasons.push(stone.id === deliveredId ? 'Through the house and out — too much weight.' : 'A stone rolls out of play.');
    } else if (stone.id === deliveredId && stone.x < SHEET.farHogX && !stone.touchedStone) {
      stone.removed = true;
      reasons.push('Hogged! It never crossed the far hog line, so it comes off.');
    }
  }
  return reasons;
}

// Simulate a ghost stone for the dotted aim preview: same friction and curl,
// stopping where it would first kiss another stone.
export function previewTrajectory(startX, startY, aimAngle, speed, curlTurn, stones) {
  const ghost = makeStone('ghost', startX, startY);
  launchStone(ghost, aimAngle, speed, curlTurn);
  const points = [{ x: ghost.x, y: ghost.y }];
  let hit = null;
  for (let t = 0; t < 900 && ghost.moving; t++) {
    stepStones([ghost], 1 / 60, ghost.id, 0, null);
    if (t % 7 === 0) points.push({ x: ghost.x, y: ghost.y });
    for (const other of stones) {
      if (other.removed) continue;
      if (Math.hypot(other.x - ghost.x, other.y - ghost.y) < SHEET.stoneRadius * 2) { hit = other; break; }
    }
    if (hit || Math.abs(ghost.y) > SHEET.halfWidth + 0.4 || ghost.x > SHEET.backLineX + 0.4) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points, restX: ghost.x, restY: ghost.y, hitStone: hit };
}
