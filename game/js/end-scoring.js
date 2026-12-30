// end-scoring.js — who is lying shot, how an end is counted, hammer and
// blank-end rules, and the words for what a shot just did.

import { distanceToButton, stoneInHouse } from './stone-physics.js';

export const TEAMS = {
  you: { key: 'you', name: 'YOU', colour: '#e0483e', dark: '#8f1d16', handle: '#ff6f60' },
  skip: { key: 'skip', name: 'SKIP AI', colour: '#f2c94c', dark: '#9a7414', handle: '#ffe082' },
};

export function otherTeam(team) {
  return team === 'you' ? 'skip' : 'you';
}

// Stones in the house, closest first — the count every skip reads.
export function houseStonesByDistance(stones) {
  return stones
    .filter((s) => !s.removed && stoneInHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
}

export function lyingShot(stones) {
  const house = houseStonesByDistance(stones);
  if (house.length === 0) return { team: null, count: 0, best: null };
  const team = house[0].team;
  let count = 0;
  for (const stone of house) {
    if (stone.team !== team) break;
    count++;
  }
  return { team, count, best: house[0] };
}

// End result: { scoringTeam, points, blank }. No stone in the house (or the
// count tied out) is a blank end and the hammer stays where it was.
export function scoreEnd(stones) {
  const lying = lyingShot(stones);
  if (!lying.team || lying.count === 0) return { scoringTeam: null, points: 0, blank: true };
  return { scoringTeam: lying.team, points: lying.count, blank: false };
}

export function nextHammer(currentHammer, endResult) {
  if (endResult.blank) return currentHammer; // blank end: hammer retained
  return otherTeam(endResult.scoringTeam);   // scorer gives the hammer away
}

// Throwing order for one end: the team without hammer leads, hammer throws
// last stone of the end — the advantage the whole plan bends around.
export function throwingOrder(hammer, stonesPerSide) {
  const lead = otherTeam(hammer);
  const order = [];
  for (let i = 0; i < stonesPerSide; i++) order.push(lead, hammer);
  return order;
}

export function describeShotResult(before, after, shooterTeam, callName, removedCount) {
  const lying = lyingShot(after);
  const mine = lying.team === shooterTeam ? lying.count : 0;
  if (callName === 'takeout' && removedCount > 0) {
    return mine > 0 ? `Takeout! ${mine} lying for ${TEAMS[shooterTeam].name}.` : 'Takeout made — house is open.';
  }
  if (callName === 'freeze' && mine > 0) return `Frozen on shot stone — ${mine} lying.`;
  if (callName === 'guard') return 'Guard up in front of the house.';
  if (mine >= 3) return `Big end brewing: ${mine} lying!`;
  if (mine === 2) return 'Two lying — that is a scoring position.';
  if (mine === 1) return 'Shot stone is yours.';
  if (lying.team) return `${TEAMS[lying.team].name} still lying ${lying.count}.`;
  return 'House is empty — blank-end chess.';
}

export function matchWinner(totals, endsPlayed, totalEnds) {
  if (endsPlayed < totalEnds) return null;
  if (totals.you === totals.skip) return 'extra-end';
  return totals.you > totals.skip ? 'you' : 'skip';
}
