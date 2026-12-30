// main-game.js — AURORA GRANITE: 4 ends, 6 stones a side, draw / guard /
// takeout / freeze calls, sweeping that bends the line, a skip AI that
// reads the house, hammer and blank-end rules. Match flow and input live
// here; physics, rendering, aiming, sweeping, AI and scoring are their
// own modules.

import {
  SHEET, makeStone, launchStone, stepStones, anyStoneMoving,
  removeDeadStones, previewTrajectory, weightToSpeed, stoneInFreeGuardZone,
} from './stone-physics.js';
import {
  TEAMS, otherTeam, lyingShot, scoreEnd, nextHammer, throwingOrder,
  describeShotResult, matchWinner,
} from './end-scoring.js';
import { SHOT_CALLS, callTarget, suggestedWeight, weightName, defaultAimAngle, aimAngleFromMouse } from './shot-aiming.js';
import { Sweeper } from './sweeping.js';
import { planSkipShot, aiTargetX } from './skip-ai.js';
import {
  makeTransform, drawRink, drawBrushTrail, drawStone, drawBroom,
  drawThrower, drawAimPreview, drawIceParticles,
} from './sheet-renderer.js';
import { renderScoreboard, renderMatchStatus, showShotBanner, showMessage } from './scoreboard.js';
import { demoStateByNumber } from './demo-states.js';
import {
  playStoneClack, startSlideRumble, setSlideRumbleLevel, stopSlideRumble,
  playBrushSwish, playHogBuzz, playScoreChime, setMuted, isMuted,
} from './sound-synth.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const sweeper = new Sweeper();

const match = {
  totalEnds: 4, stonesPerSide: 6,
  currentEnd: 1, hammer: 'you',
  endScores: [], totals: { you: 0, skip: 0 },
  stones: [], stonesThrown: { you: 0, skip: 0 },
  order: [], turnIndex: 0,
};

let phase = 'aim'; // aim | charging | sliding | aiThinking | endDone | matchDone
let currentCall = 'draw';
let curlTurn = 1;
let aimAngle = 0;
let weight = 0.47;
let charging = false;
let chargeDirection = 1;
let deliveredStone = null;
let preShotSnapshot = null;
let aiTimer = 0;
let aiPlan = null;
let bannerTimer = 0;
let throwerSlide = 0;
let demoFreeze = false;
let lastTimestamp = performance.now();

function currentThrower() {
  return match.order[match.turnIndex] || 'you';
}

function startMatch() {
  match.currentEnd = 1;
  match.hammer = 'you';
  match.endScores = [];
  match.totals = { you: 0, skip: 0 };
  startEnd('New match — you hold the hammer in end 1. Call a shot!');
}

function startEnd(message) {
  match.stones = [];
  match.stonesThrown = { you: 0, skip: 0 };
  match.order = throwingOrder(match.hammer, match.stonesPerSide);
  match.turnIndex = 0;
  deliveredStone = null;
  demoFreeze = false;
  sweeper.clearTrail();
  beginTurn(message);
}

function beginTurn(message) {
  const thrower = currentThrower();
  if (thrower === 'you') {
    phase = 'aim';
    setCall(lyingShot(match.stones).team === 'skip' ? 'takeout' : 'draw', true);
    showShotBanner(`END ${match.currentEnd} · YOUR STONE ${match.stonesThrown.you + 1}/6${match.hammer === 'you' && match.turnIndex === match.order.length - 1 ? ' · HAMMER 🔨' : ''}`);
    if (message) showMessage(message);
  } else {
    phase = 'aiThinking';
    aiTimer = 1.15;
    aiPlan = planSkipShot(match.stones, 'skip', {
      end: match.currentEnd,
      hasHammer: match.hammer === 'skip',
      stonesLeft: match.stonesPerSide - match.stonesThrown.skip,
    });
    currentCall = aiPlan.call;
    curlTurn = aiPlan.curlTurn;
    aimAngle = aiPlan.aimAngle;
    weight = aiPlan.weight;
    showShotBanner(`END ${match.currentEnd} · SKIP AI TO PLAY`);
    showMessage(aiPlan.thinking);
    syncControls();
  }
  refreshHud();
}

function setCall(callKey, keepMessage) {
  currentCall = callKey;
  const target = callTarget(callKey, match.stones, 'you');
  weight = suggestedWeight(callKey, target);
  aimAngle = defaultAimAngle(callKey, match.stones, 'you', curlTurn);
  if (!keepMessage && phase === 'aim') {
    showMessage(`${SHOT_CALLS[callKey].name}: ${SHOT_CALLS[callKey].blurb} — aim at ${target.label}, ${weightName(weight)} set.`);
  }
  syncControls();
}

function deliverStone(team, angle, weight01, turn) {
  preShotSnapshot = match.stones.map((s) => ({ id: s.id, x: s.x, y: s.y, team: s.team, removed: s.removed }));
  const stone = makeStone(team, SHEET.hackX, 0);
  match.stones.push(stone);
  match.stonesThrown[team]++;
  deliveredStone = stone;
  launchStone(stone, angle, weightToSpeed(weight01), turn);
  phase = 'sliding';
  throwerSlide = 0;
  sweeper.clearTrail();
  startSlideRumble();
  showShotBanner(team === 'you' ? `${SHOT_CALLS[currentCall].name} AWAY — SWEEP!` : `SKIP AI: ${SHOT_CALLS[currentCall].name}`);
  refreshHud();
}

function settleShot() {
  stopSlideRumble();
  const shooter = deliveredStone.team;
  const beforeCount = preShotSnapshot.filter((s) => !s.removed).length;
  const deadReasons = removeDeadStones(match.stones, deliveredStone.id);
  let fgzMessage = '';
  // Free guard zone: before the 5th stone of the end, a rival guard in the
  // zone may not be removed — restore it and take the shooter off instead.
  const stonesThisEnd = match.stonesThrown.you + match.stonesThrown.skip;
  if (stonesThisEnd < 5) {
    for (const snap of preShotSnapshot) {
      const stone = match.stones.find((s) => s.id === snap.id);
      if (!stone || snap.removed) continue;
      const wasGuard = stoneInFreeGuardZone({ x: snap.x, y: snap.y, removed: false });
      const nowGone = stone.removed || Math.abs(stone.y) > SHEET.halfWidth || stone.x > SHEET.backLineX;
      if (wasGuard && nowGone && snap.team !== shooter) {
        stone.x = snap.x; stone.y = snap.y; stone.vx = 0; stone.vy = 0;
        stone.removed = false; stone.moving = false;
        deliveredStone.removed = true;
        fgzMessage = 'Free guard zone! That guard cannot be removed before the 5th stone — guard restored, shooter off.';
      }
    }
  }
  const removedCount = Math.max(0, beforeCount - match.stones.filter((s) => !s.removed && s.id !== deliveredStone.id).length);
  if (deadReasons.some((r) => r.startsWith('Hogged'))) playHogBuzz();
  const result = fgzMessage || deadReasons[0]
    || describeShotResult([], match.stones, shooter, currentCall, removedCount);
  match.turnIndex++;
  deliveredStone = null;
  if (match.turnIndex >= match.order.length) {
    finishEnd(result);
  } else {
    beginTurn(result);
  }
}

function finishEnd(lastShotMessage) {
  const result = scoreEnd(match.stones);
  match.endScores[match.currentEnd - 1] = result;
  if (!result.blank) match.totals[result.scoringTeam] += result.points;
  const winner = matchWinner(match.totals, match.endScores.filter(Boolean).length, match.totalEnds);
  playScoreChime(result.points);
  if (winner && winner !== 'extra-end') {
    phase = 'matchDone';
    showShotBanner(winner === 'you' ? `🏆 YOU WIN ${match.totals.you}–${match.totals.skip}!` : `SKIP AI WINS ${match.totals.skip}–${match.totals.you}`);
    showMessage(`${lastShotMessage} Final: You ${match.totals.you} · Skip AI ${match.totals.skip}. Press R for a rematch.`);
  } else if (winner === 'extra-end') {
    match.hammer = nextHammer(match.hammer, result);
    match.currentEnd++;
    showShotBanner('TIED — EXTRA END!');
    startEnd(`${lastShotMessage} All square ${match.totals.you}–${match.totals.skip}. Extra end, hammer: ${TEAMS[match.hammer].name}.`);
    return;
  } else {
    phase = 'endDone';
    const blankNote = result.blank ? 'Blank end — hammer stays put.' : `${TEAMS[result.scoringTeam].name} score ${result.points}.`;
    showShotBanner(`END ${match.currentEnd}: ${result.blank ? 'BLANK' : TEAMS[result.scoringTeam].name + ' +' + result.points} · ${match.totals.you}–${match.totals.skip}`);
    showMessage(`${lastShotMessage} ${blankNote} Press Enter for end ${match.currentEnd + 1}.`);
    match.hammer = nextHammer(match.hammer, result);
  }
  refreshHud();
}

function advanceFromEndDone() {
  if (phase !== 'endDone') return;
  match.currentEnd++;
  startEnd(`End ${match.currentEnd} — hammer: ${TEAMS[match.hammer].name}. ${match.hammer === 'you' ? 'They lead, you finish.' : 'You lead, they finish.'}`);
}

function loadDemoState(number) {
  const demo = demoStateByNumber(number);
  match.currentEnd = demo.currentEnd;
  match.hammer = demo.hammer;
  match.endScores = demo.endScores.slice();
  match.totals = { ...demo.totals };
  match.stones = demo.stones;
  match.stonesThrown = { ...demo.stonesThrown };
  match.order = throwingOrder(match.hammer, match.stonesPerSide);
  match.turnIndex = match.stonesThrown.you + match.stonesThrown.skip;
  currentCall = demo.call;
  curlTurn = demo.curlTurn;
  weight = demo.weight;
  aimAngle = defaultAimAngle(currentCall, match.stones, 'you', curlTurn);
  phase = demo.phase;
  demoFreeze = Boolean(demo.freezeFrame);
  deliveredStone = demo.slidingStoneIndex !== undefined ? match.stones[demo.slidingStoneIndex] : null;
  sweeper.layDemoTrail(demo.trail.fromX, demo.trail.fromY, demo.trail.toX, demo.trail.toY, demo.trail.bend);
  showShotBanner(demo.banner);
  showMessage(demo.message);
  syncControls();
  refreshHud();
}

function refreshHud() {
  renderScoreboard(document.getElementById('scoreboard'), match);
  renderMatchStatus(match, match.stonesThrown);
}

function syncControls() {
  document.querySelectorAll('.call-btn').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.call === currentCall);
  });
  document.getElementById('weight-fill').style.width = `${weight * 100}%`;
  const target = callTarget(currentCall, match.stones, currentThrower());
  document.getElementById('weight-target').style.left = `${suggestedWeight(currentCall, target) * 100}%`;
  document.getElementById('weight-name').textContent = weightName(weight);
  document.getElementById('curl-label').textContent = curlTurn > 0 ? 'out-turn ↷' : 'in-turn ↶';
}

// ---------------- input ----------------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    px: (event.clientX - rect.left) * (canvas.width / rect.width),
    py: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  sweeper.noteMouseScrub(event.clientX);
  if (phase !== 'aim') return;
  const transform = makeTransform(canvas.width, canvas.height);
  const point = canvasPoint(event);
  aimAngle = aimAngleFromMouse(transform.toWorld(point.px, point.py));
});
canvas.addEventListener('mousedown', () => { if (phase === 'sliding') sweeper.setHeld(true); });
window.addEventListener('mouseup', () => sweeper.setHeld(false));

document.querySelectorAll('.call-btn').forEach((btn) => {
  btn.addEventListener('click', () => { if (phase === 'aim') setCall(btn.dataset.call); });
});
document.getElementById('curl-left').addEventListener('click', () => flipCurl(-1));
document.getElementById('curl-right').addEventListener('click', () => flipCurl(1));
document.getElementById('throw-btn').addEventListener('click', () => {
  if (phase === 'aim') deliverStone('you', aimAngle, weight, curlTurn);
  else if (phase === 'endDone') advanceFromEndDone();
});
document.getElementById('demo-btn').addEventListener('click', () => loadDemoState(1 + Math.floor(Math.random() * 4)));
document.getElementById('restart-btn').addEventListener('click', startMatch);
document.getElementById('mute-btn').addEventListener('click', toggleMute);
document.getElementById('help-btn').addEventListener('click', toggleHelp);
document.getElementById('help-close').addEventListener('click', toggleHelp);

const weightTrack = document.getElementById('weight-track');
weightTrack.addEventListener('pointerdown', (event) => {
  const rect = weightTrack.getBoundingClientRect();
  weight = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  syncControls();
});

function flipCurl(turn) {
  curlTurn = turn;
  if (phase === 'aim') aimAngle = defaultAimAngle(currentCall, match.stones, 'you', curlTurn);
  syncControls();
}

function toggleMute() {
  setMuted(!isMuted());
  showMessage(isMuted() ? 'Sound off.' : 'Sound on — granite, brushes and chimes.');
}
function toggleHelp() {
  document.getElementById('help-overlay').classList.toggle('hidden');
}

window.addEventListener('keydown', (event) => {
  if (event.repeat && event.code !== 'Space') return;
  const key = event.key.toLowerCase();
  if (event.code === 'Space') {
    event.preventDefault();
    if (phase === 'aim' && !charging) { charging = true; chargeDirection = 1; weight = 0.08; phase = 'charging'; }
    else if (phase === 'sliding') sweeper.setHeld(true);
  } else if (key >= '1' && key <= '4' && phase === 'aim') {
    setCall(['draw', 'guard', 'takeout', 'freeze'][Number(key) - 1]);
  } else if (key === 'q') flipCurl(-1);
  else if (key === 'e') flipCurl(1);
  else if (key === 'enter') {
    if (phase === 'aim') deliverStone('you', aimAngle, weight, curlTurn);
    else if (phase === 'endDone') advanceFromEndDone();
    else if (phase === 'matchDone') startMatch();
  } else if (key === 'h') toggleHelp();
  else if (key === 'm') toggleMute();
  else if (key === 'r') startMatch();
  else if (key === 'd') loadDemoState(1 + Math.floor(Math.random() * 4));
});
window.addEventListener('keyup', (event) => {
  if (event.code !== 'Space') return;
  event.preventDefault();
  sweeper.setHeld(false);
  if (phase === 'charging' && charging) {
    charging = false;
    deliverStone('you', aimAngle, weight, curlTurn);
  }
});

// ---------------- frame loop ----------------
function resizeCanvas() {
  const wrap = document.getElementById('rink-wrap');
  canvas.width = Math.max(900, wrap.clientWidth);
  canvas.height = Math.max(380, wrap.clientHeight);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  const transform = makeTransform(canvas.width, canvas.height);

  if (phase === 'charging') {
    weight += chargeDirection * dt * 0.62;
    if (weight >= 1) { weight = 1; chargeDirection = -1; }
    if (weight <= 0.05) { weight = 0.05; chargeDirection = 1; }
    syncControls();
  }

  if (phase === 'aiThinking') {
    aiTimer -= dt;
    if (aiTimer <= 0 && aiPlan) deliverStone('skip', aiPlan.aimAngle, aiPlan.weight, aiPlan.curlTurn);
  }

  if (phase === 'sliding' && deliveredStone && !demoFreeze) {
    throwerSlide = Math.min(1, throwerSlide + dt * 2.2);
    const isAiStone = deliveredStone.team === 'skip';
    const sweepWanted = isAiStone
      ? sweeper.aiSweepDecision(deliveredStone, aiTargetX(currentCall, callTarget(currentCall, match.stones, 'skip')))
      : undefined;
    const sweepPower = sweeper.update(dt, deliveredStone, sweepWanted);
    if (sweepPower > 0.55 && Math.random() < dt * 3) playBrushSwish();
    stepStones(match.stones, dt, deliveredStone.id, sweepPower, (strength) => playStoneClack(strength));
    const speed = Math.hypot(deliveredStone.vx, deliveredStone.vy);
    setSlideRumbleLevel(speed, sweepPower > 0.3);
    if (!anyStoneMoving(match.stones)) settleShot();
  } else {
    sweeper.update(dt * 0.35, null, phase === 'sliding' ? 0.9 : 0);
    if (demoFreeze && deliveredStone) {
      // keep the sweeping demo alive: brooms moving, trail fresh, stone held
      sweeper.phase += dt * 17;
      sweeper.trail.push({ x: deliveredStone.x + 0.34, y: deliveredStone.y, life: 1 });
      if (sweeper.trail.length > 90) sweeper.trail.shift();
    }
  }

  drawRink(ctx, transform, canvas.width, canvas.height, now);
  drawBrushTrail(ctx, transform, sweeper.trail);

  if ((phase === 'aim' || phase === 'charging') && currentThrower() === 'you') {
    const preview = previewTrajectory(SHEET.hackX, 0, aimAngle, weightToSpeed(weight), curlTurn, match.stones);
    drawAimPreview(ctx, transform, preview, SHOT_CALLS[currentCall].colour);
    drawThrower(ctx, transform, 'you', 0);
    const ghost = makeStone('you', SHEET.hackX + 0.55, 0);
    ghost.angle = curlTurn > 0 ? 0.6 : -0.6;
    drawStone(ctx, transform, ghost, false);
  }
  if (phase === 'aiThinking') {
    const preview = previewTrajectory(SHEET.hackX, 0, aimAngle, weightToSpeed(weight), curlTurn, match.stones);
    drawAimPreview(ctx, transform, preview, SHOT_CALLS[currentCall].colour);
    drawThrower(ctx, transform, 'skip', 0);
  }
  if (phase === 'sliding' && deliveredStone) {
    drawThrower(ctx, transform, deliveredStone.team, throwerSlide);
  }

  const shotStone = lyingShot(match.stones).best;
  const sorted = match.stones.filter((s) => !s.removed).slice().sort((a, b) => a.y - b.y);
  for (const stone of sorted) {
    drawStone(ctx, transform, stone, shotStone && stone.id === shotStone.id && phase !== 'sliding');
  }
  if (phase === 'sliding' && deliveredStone && !deliveredStone.removed) {
    const ahead = 0.55;
    drawBroom(ctx, transform, deliveredStone.x + ahead, deliveredStone.y - 0.42, sweeper.phase, deliveredStone.team);
    drawBroom(ctx, transform, deliveredStone.x + ahead, deliveredStone.y + 0.42, sweeper.phase + Math.PI, deliveredStone.team);
  }
  drawIceParticles(ctx, transform, sweeper.particles);

  requestAnimationFrame(frame);
}

// Boot: ?demo=1..4 loads a real match state; otherwise a fresh match.
const demoParam = new URLSearchParams(window.location.search).get('demo');
if (demoParam) loadDemoState(Number(demoParam));
else startMatch();
requestAnimationFrame(frame);
