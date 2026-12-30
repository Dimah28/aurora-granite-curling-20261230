// demo-states.js — four real, playable match states (also ?demo=1..4 and
// the Demo button): mid-end cover, aiming, sweeping close, end scoring.
// Every stone sits where the engine itself could have left it, and the
// scoreboard always agrees with the stones on the ice.

import { makeStone, SHEET } from './stone-physics.js';

function restingStone(team, x, y, angle) {
  const stone = makeStone(team, x, y);
  stone.angle = angle;
  stone.delivered = true;
  stone.touchedStone = true;
  return stone;
}

// demo 1 — the cover: end 3, both colours in the house, a guard up, the
// last red stone just swept in on a visible brush trail, hammer with you.
export function demoCoverState() {
  return {
    currentEnd: 3, hammer: 'you',
    endScores: [
      { scoringTeam: 'you', points: 2, blank: false },
      { scoringTeam: 'skip', points: 1, blank: false },
    ],
    totals: { you: 2, skip: 1 },
    stonesThrown: { you: 4, skip: 5 },
    stones: [
      restingStone('you', SHEET.teeX - 0.28, 0.32, 0.7),    // shot stone, red
      restingStone('skip', SHEET.teeX + 0.55, -0.62, 2.4),  // yellow second
      restingStone('you', SHEET.teeX - 1.05, -0.95, 1.9),   // red third, edge of 8-foot
      restingStone('skip', SHEET.teeX + 1.25, 0.85, 5.1),   // yellow on the 12-foot
      restingStone('you', SHEET.teeX - 2.62, 0.52, 3.3),    // red guard, free-guard zone
      restingStone('skip', SHEET.teeX - 3.1, -0.85, 0.2),   // yellow guard
      restingStone('skip', SHEET.teeX - 1.5, 1.28, 4.4),
      restingStone('you', SHEET.teeX + 0.15, 1.45, 2.9),
    ],
    trail: { fromX: SHEET.teeX - 7.5, fromY: -0.9, toX: SHEET.teeX - 0.1, toY: 0.3, bend: -0.55 },
    banner: 'END 3 · YOU LYING 1 · HAMMER: YOU 🔨',
    message: 'Swept right onto the button! Your stone, hammer still to come — draw, guard, takeout or freeze?',
    phase: 'aim', call: 'draw', curlTurn: 1, weight: 0.6,
  };
}

// demo 2 — aiming: takeout called on yellow shot stone, dotted curl line
// and weight meter showing takeout weight.
export function demoAimingState() {
  return {
    currentEnd: 2, hammer: 'skip',
    endScores: [{ scoringTeam: 'you', points: 1, blank: false }],
    totals: { you: 1, skip: 0 },
    stonesThrown: { you: 3, skip: 3 },
    stones: [
      restingStone('skip', SHEET.teeX - 0.15, 0.18, 1.2),
      restingStone('you', SHEET.teeX + 0.85, -0.7, 4.0),
      restingStone('skip', SHEET.teeX - 1.35, -1.0, 2.2),
      restingStone('you', SHEET.teeX - 2.7, 0.95, 5.6),
      restingStone('skip', SHEET.teeX + 1.4, 0.6, 0.9),
      restingStone('you', SHEET.teeX - 0.7, 1.35, 3.8),
    ],
    trail: { fromX: SHEET.teeX - 6.5, fromY: 1.15, toX: SHEET.teeX - 2.5, toY: 0.95, bend: 0.3 },
    banner: 'TAKEOUT CALLED · YELLOW LYING 1',
    message: 'Takeout weight set. The dotted line is the curl — Q/E flips the turn, hold SPACE to deliver.',
    phase: 'aim', call: 'takeout', curlTurn: -1, weight: 0.94,
  };
}

// demo 3 — sweeping close: your stone sliding into the house, brooms down,
// brush trail and ice spray behind it, guard and shot stone waiting.
export function demoSweepingState() {
  const slider = restingStone('you', SHEET.teeX - 3.4, -0.35, 1.1);
  slider.vx = 2.6; slider.vy = 0.32; slider.spin = 1.15;
  slider.moving = true;
  return {
    currentEnd: 4, hammer: 'you',
    endScores: [
      { scoringTeam: 'you', points: 2, blank: false },
      { scoringTeam: 'skip', points: 2, blank: false },
      { scoringTeam: 'you', points: 1, blank: false },
    ],
    totals: { you: 3, skip: 2 },
    stonesThrown: { you: 6, skip: 6 },
    stones: [
      restingStone('skip', SHEET.teeX + 0.3, 0.42, 2.7),
      restingStone('you', SHEET.teeX - 0.95, -0.8, 5.9),
      restingStone('skip', SHEET.teeX - 2.55, 0.62, 0.4),
      restingStone('you', SHEET.teeX + 1.3, -0.55, 3.1),
      slider,
    ],
    trail: { fromX: SHEET.teeX - 9.5, fromY: -1.25, toX: SHEET.teeX - 3.1, toY: -0.33, bend: -0.5 },
    banner: 'SWEEP! HARD! — FINAL END, HAMMER YOURS',
    message: 'Sweeping bends the line and carries the stone — scrub the mouse or hold SPACE!',
    phase: 'sliding', call: 'draw', curlTurn: 1, weight: 0.5,
    slidingStoneIndex: 4, freezeFrame: true,
  };
}

// demo 4 — end scoring: the count on the ice matches the board, three red
// inside yellow's best, hammer passing to the Skip AI.
export function demoScoringState() {
  return {
    currentEnd: 3, hammer: 'skip',
    endScores: [
      { scoringTeam: 'you', points: 2, blank: false },
      { scoringTeam: 'skip', points: 1, blank: false },
      { scoringTeam: 'you', points: 3, blank: false },
    ],
    totals: { you: 5, skip: 1 },
    stonesThrown: { you: 6, skip: 6 },
    stones: [
      restingStone('you', SHEET.teeX - 0.22, 0.2, 0.5),
      restingStone('you', SHEET.teeX + 0.62, -0.48, 2.0),
      restingStone('you', SHEET.teeX - 0.85, -0.72, 4.7),
      restingStone('skip', SHEET.teeX + 1.35, 0.75, 1.4),
      restingStone('skip', SHEET.teeX - 2.6, 0.5, 3.6),
      restingStone('you', SHEET.teeX - 2.9, -0.7, 5.3),
    ],
    trail: { fromX: SHEET.teeX - 7.0, fromY: 1.0, toX: SHEET.teeX - 0.05, toY: 0.18, bend: 0.45 },
    banner: 'END 3: YOU SCORE 3! · TOTAL 5–1',
    message: 'Three red inside yellow\'s best. Hammer passes to the Skip AI for end 4 — press Enter to play it.',
    phase: 'endDone', call: 'draw', curlTurn: 1, weight: 0.47,
  };
}

export const DEMO_STATES = [demoCoverState, demoAimingState, demoSweepingState, demoScoringState];

export function demoStateByNumber(number) {
  const index = Math.min(4, Math.max(1, number)) - 1;
  return DEMO_STATES[index]();
}
