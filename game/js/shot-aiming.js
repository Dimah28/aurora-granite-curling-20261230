// shot-aiming.js — the four calls a skip can make, what each one targets,
// the weight each one wants, and how mouse aim + curl turn become a launch.

import { SHEET, speedForDistance, speedToWeight } from './stone-physics.js';
import { houseStonesByDistance, otherTeam } from './end-scoring.js';

export const SHOT_CALLS = {
  draw:    { key: 'draw',    name: 'DRAW',    colour: '#2fae72', blurb: 'slide it to the button and sit shot' },
  guard:   { key: 'guard',   name: 'GUARD',   colour: '#54c8ff', blurb: 'park in front and protect the house' },
  takeout: { key: 'takeout', name: 'TAKEOUT', colour: '#e0483e', blurb: 'hit theirs hard and roll out' },
  freeze:  { key: 'freeze',  name: 'FREEZE',  colour: '#c792ff', blurb: 'kiss shot stone so it cannot be moved' },
};

// Where a call wants the stone to finish, given the house as it lies.
export function callTarget(callKey, stones, team) {
  const house = houseStonesByDistance(stones);
  const rivalBest = house.find((s) => s.team === otherTeam(team));
  const myBest = house.find((s) => s.team === team);
  switch (callKey) {
    case 'guard': {
      const guardY = myBest ? Math.sign(myBest.y || 0.4) * 0.55 : 0.45;
      return { x: SHEET.teeX - 2.55, y: guardY, label: 'guard spot' };
    }
    case 'takeout':
      if (rivalBest) return { x: rivalBest.x, y: rivalBest.y, label: 'their shot stone' };
      return { x: SHEET.teeX, y: 0, label: 'the button' };
    case 'freeze':
      if (rivalBest) return { x: rivalBest.x - SHEET.stoneRadius * 2, y: rivalBest.y, label: 'frozen on theirs' };
      return { x: SHEET.teeX - 0.5, y: 0, label: 'the button' };
    case 'draw':
    default:
      if (rivalBest && !myBest) return { x: SHEET.teeX, y: rivalBest.y > 0 ? -0.55 : 0.55, label: 'open side of the button' };
      return { x: SHEET.teeX, y: 0, label: 'the button' };
  }
}

// The weight a call wants, as a 0..1 meter position. Takeout weight is
// deliberately heavier than the distance so the shooter drives through.
export function suggestedWeight(callKey, target) {
  const distance = Math.hypot(target.x - SHEET.hackX, target.y);
  let speed = speedForDistance(distance);
  if (callKey === 'takeout') speed *= 1.38;
  if (callKey === 'freeze') speed *= 1.005;
  if (callKey === 'guard') speed *= 0.99;
  return speedToWeight(speed);
}

export function weightName(weight01) {
  if (weight01 < 0.5) return 'guard weight';
  if (weight01 < 0.6) return 'draw weight';
  if (weight01 < 0.7) return 'firm draw / freeze weight';
  if (weight01 < 0.92) return 'takeout weight';
  return 'heavy peel weight!';
}

// Aim starts at the call target, offset against the curl so the stone
// bends back onto the line — exactly how a skip holds the broom wide.
export function defaultAimAngle(callKey, stones, team, curlTurn) {
  const target = callTarget(callKey, stones, team);
  const curlAllowance = callKey === 'takeout' ? 0.08 : 0.2;
  const aimY = target.y - curlTurn * curlAllowance;
  return Math.atan2(aimY - 0, target.x - SHEET.hackX);
}

export function aimAngleFromMouse(worldPoint) {
  const clampedX = Math.max(SHEET.hackX + 4, worldPoint.x);
  const angle = Math.atan2(worldPoint.y, clampedX - SHEET.hackX);
  return Math.max(-0.16, Math.min(0.16, angle));
}
