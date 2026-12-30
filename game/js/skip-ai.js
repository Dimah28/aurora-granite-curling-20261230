// skip-ai.js — the rival skip reads the house like a skip: protect a lead
// with guards, take out shot stone when lying second, freeze when a takeout
// is blocked, draw with hammer, blank rather than give up a steal.

import { SHEET, stoneInFreeGuardZone } from './stone-physics.js';
import { houseStonesByDistance, lyingShot, otherTeam } from './end-scoring.js';
import { callTarget, suggestedWeight, defaultAimAngle } from './shot-aiming.js';

export function chooseSkipCall(stones, team, context) {
  const house = houseStonesByDistance(stones);
  const lying = lyingShot(stones);
  const rival = otherTeam(team);
  const rivalBest = house.find((s) => s.team === rival);
  const myBest = house.find((s) => s.team === team);
  const guardsMine = stones.filter((s) => !s.removed && s.team === team && stoneInFreeGuardZone(s));
  const guardsRival = stones.filter((s) => !s.removed && s.team === rival && stoneInFreeGuardZone(s));
  const stonesLeft = context.stonesLeft;
  const lastStone = stonesLeft === 1;

  if (house.length === 0) {
    return context.hasHammer || lastStone ? 'draw' : 'guard';
  }
  if (lying.team === team) {
    if (lying.count >= 2 && guardsMine.length === 0 && !lastStone) return 'guard';
    if (lastStone && context.hasHammer) return 'draw';
    return guardsMine.length === 0 ? 'guard' : 'draw';
  }
  // Rival is lying shot.
  const blockedByGuard = guardsRival.some((g) => Math.abs(g.y - (rivalBest ? rivalBest.y : 0)) < 0.75);
  if (rivalBest && blockedByGuard && lying.count >= 1) return 'freeze';
  if (rivalBest && (lying.count >= 2 || lastStone || context.end >= 3)) return 'takeout';
  if (myBest) return 'draw';
  return lastStone ? 'takeout' : 'draw';
}

// Turn a call into a launch with human error: the skip's hand steadies as
// the match goes on, so late ends are genuinely harder to steal.
export function planSkipShot(stones, team, context, random) {
  const rand = random || Math.random;
  const call = chooseSkipCall(stones, team, context);
  const curlTurn = rand() > 0.5 ? 1 : -1;
  const target = callTarget(call, stones, team);
  const steadiness = 1 - Math.min(0.45, (context.end - 1) * 0.13);
  const angleError = (rand() - 0.5) * 0.011 * steadiness;
  const weightError = (rand() - 0.5) * 0.075 * steadiness;
  return {
    call,
    curlTurn,
    aimAngle: defaultAimAngle(call, stones, team, curlTurn) + angleError,
    weight: Math.min(1, Math.max(0.05, suggestedWeight(call, target) + weightError)),
    target,
    thinking: skipThinkingLine(call, context),
  };
}

export function skipThinkingLine(call, context) {
  const lines = {
    draw: 'Skip AI holds the broom on the button — draw weight coming.',
    guard: 'Skip AI calls the guard: protect the house, make you chase.',
    takeout: 'Skip AI wants yours gone — takeout weight, hard and straight.',
    freeze: 'Skip AI freezes on shot stone. That one will be hard to move.',
  };
  const hammerNote = context.hasHammer ? ' (hammer in hand)' : '';
  return lines[call] + hammerNote;
}

export function aiTargetX(call, target) {
  return call === 'guard' ? SHEET.teeX - 2.4 : target.x;
}
