// scoreboard.js — the sport's own board: a grid of ends 1..4 (+ extra),
// running totals, hammer dot, stones remaining and the end/hammer labels.

import { TEAMS } from './end-scoring.js';

export function renderScoreboard(element, match) {
  const ends = Math.max(match.totalEnds, match.endScores.length, match.currentEnd);
  let head = '<tr><th>TEAM</th>';
  for (let e = 1; e <= ends; e++) {
    head += `<th>${e > match.totalEnds ? 'EXTRA' : 'END ' + e}</th>`;
  }
  head += '<th>TOTAL</th></tr>';
  const row = (teamKey) => {
    const team = TEAMS[teamKey];
    let cells = `<td class="team-${teamKey}">${teamKey === 'you' ? '●' : '●'} ${team.name}${match.hammer === teamKey ? ' <span class="hammer-dot" title="hammer">🔨</span>' : ''}</td>`;
    for (let e = 1; e <= ends; e++) {
      const scored = match.endScores[e - 1];
      const value = scored ? (scored.scoringTeam === teamKey ? scored.points : 0) : '·';
      const current = e === match.currentEnd && !scored ? ' class="current-end"' : '';
      cells += `<td${current}>${value}</td>`;
    }
    cells += `<td class="total">${match.totals[teamKey]}</td>`;
    return `<tr>${cells}</tr>`;
  };
  element.innerHTML = `<table>${head}${row('you')}${row('skip')}</table>`;
}

export function renderMatchStatus(match, stonesThrown) {
  const endLabel = document.getElementById('end-label');
  const hammerLabel = document.getElementById('hammer-label');
  const stonesLeft = document.getElementById('stones-left');
  const extra = match.currentEnd > match.totalEnds;
  endLabel.textContent = extra ? 'EXTRA END — WINNER TAKES IT' : `END ${match.currentEnd} / ${match.totalEnds}`;
  hammerLabel.textContent = `HAMMER: ${match.hammer === 'you' ? 'YOU' : 'SKIP AI'} 🔨 (last stone)`;
  const dots = (team) => {
    const left = match.stonesPerSide - (stonesThrown[team] || 0);
    return '●'.repeat(Math.max(0, left)) + '○'.repeat(Math.max(0, match.stonesPerSide - left));
  };
  stonesLeft.textContent = `Stones left — You ${dots('you')} · Skip ${dots('skip')}`;
}

export function showShotBanner(text) {
  document.getElementById('shot-banner').textContent = text;
}

export function showMessage(text) {
  document.getElementById('message-line').textContent = text;
}
