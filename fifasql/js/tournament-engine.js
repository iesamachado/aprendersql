/**
 * fifasql/js/tournament-engine.js
 * Motor oficial de la Copa FIFASQL 26 (Torneo de Eliminatorias de Clase).
 * - Genera cuadros eliminatorios (potencia de 2 con BYEs automáticos si el número de alumnos no es exacto).
 * - Soporta sorteo aleatorio o cabezas de serie por OVR.
 * - Simula partidos usando simulateMatch() + tanda de penaltis realista en caso de empate.
 * - Avanza ganadores automáticamente ronda a ronda hasta la Gran Final.
 * - Renderiza el cuadro visual (bracket) reutilizable en el Panel Docente y en la vista del Alumno.
 */

import { getTeamById, getPlayersByTeam } from './laliga-data.js';
import {
  FORMATIONS,
  autoPickBestXI,
  evaluateLineup,
  renderClubJerseySvg,
  simulateMatch
} from './match-engine.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getRoundName(matchCount) {
  if (matchCount === 1) return '🏆 Gran Final';
  if (matchCount === 2) return 'Semifinales';
  if (matchCount === 4) return 'Cuartos de Final';
  if (matchCount === 8) return 'Octavos de Final';
  if (matchCount === 16) return 'Dieciseisavos';
  return `Ronda (${matchCount * 2} equipos)`;
}

/**
 * Construye una ficha ligera (snapshot) de un participante a partir de sus fifaSqlStats.
 */
export function buildParticipantSnapshot({ uid, nombre, fifaSqlStats }) {
  const st = fifaSqlStats || {};
  const team = getTeamById(st.teamId);
  if (!team) return null;
  const squad = getPlayersByTeam(team.id);
  const byId = new Map(squad.map(p => [p.id, p]));
  const formation = FORMATIONS[st.formation] ? st.formation : '4-4-2';

  let xiIds = Array.isArray(st.xiIds) && st.xiIds.length === 11
    ? st.xiIds.map(Number).filter(id => byId.has(id))
    : [];
  if (xiIds.length !== 11 || new Set(xiIds).size !== 11) {
    xiIds = autoPickBestXI(squad, st.trainedStats || {}, formation);
  }

  const xiPlayers = xiIds.map(id => byId.get(id)).filter(Boolean);
  const ev = evaluateLineup(team, formation, xiPlayers, st.trainedStats || {});

  return {
    uid: String(uid),
    nombre: String(nombre || 'Alumno'),
    teamId: team.id,
    clubName: team.name,
    shortName: team.shortName,
    formation: ev.formation,
    xiIds,
    trainedStats: JSON.parse(JSON.stringify(st.trainedStats || {})),
    ovr: ev.ovrMedio,
    att: ev.attRating,
    mid: ev.midRating,
    def: ev.defRating,
    gk: ev.gkRating
  };
}

/**
 * Reconstruye la evaluación completa (para simulateMatch) a partir de un snapshot de participante.
 */
export function evaluateParticipant(participant) {
  const team = getTeamById(participant.teamId);
  const squad = getPlayersByTeam(team.id);
  const byId = new Map(squad.map(p => [p.id, p]));
  const formation = FORMATIONS[participant.formation] ? participant.formation : '4-4-2';
  let xiPlayers = Array.isArray(participant.xiIds) && participant.xiIds.length === 11
    ? participant.xiIds.map(id => byId.get(Number(id))).filter(Boolean)
    : [];
  if (xiPlayers.length !== 11) {
    xiPlayers = autoPickBestXI(squad, participant.trainedStats || {}, formation)
      .map(id => byId.get(id))
      .filter(Boolean);
  }
  const ev = evaluateLineup(team, formation, xiPlayers, participant.trainedStats || {});
  return {
    ...ev,
    uid: participant.uid,
    managerName: participant.nombre
  };
}

/**
 * Orden de siembra estándar de cuadros eliminatorios (1 vs N, 2 vs N-1, etc.)
 * para que los mejores cabezas de serie solo se crucen en rondas finales y los BYE
 * caigan preferentemente en los cabezas de serie.
 */
function seededBracketOrder(size) {
  let seeds = [0, 1];
  while (seeds.length < size) {
    const nextSize = seeds.length * 2;
    const next = [];
    for (const s of seeds) {
      next.push(s);
      next.push(nextSize - 1 - s);
    }
    seeds = next;
  }
  return seeds;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Crea un torneo eliminatorio completo con todas las rondas y resuelve BYEs iniciales.
 */
export function createKnockoutTournament({ nombre, participants, seeding = 'ovr' }) {
  if (!Array.isArray(participants) || participants.length < 2) {
    throw new Error('Se necesitan al menos 2 alumnos con equipo creado en FIFASQL 26 para iniciar una eliminatoria.');
  }

  // Potencia de 2 superior o igual (2, 4, 8, 16, 32)
  let bracketSize = 2;
  while (bracketSize < participants.length && bracketSize < 64) {
    bracketSize *= 2;
  }

  let ordered = [...participants];
  if (seeding === 'ovr') {
    ordered.sort((a, b) => (b.ovr - a.ovr) || a.nombre.localeCompare(b.nombre));
  } else {
    ordered = shuffleArray(ordered);
  }

  // Rellenar hasta bracketSize con nulls (BYE)
  const slots = new Array(bracketSize).fill(null);
  const seedPos = seededBracketOrder(bracketSize);
  for (let i = 0; i < ordered.length; i++) {
    slots[seedPos[i]] = ordered[i];
  }

  const rounds = [];
  let matchCount = bracketSize / 2;
  let rIdx = 0;

  while (matchCount >= 1) {
    const matches = [];
    for (let m = 0; m < matchCount; m++) {
      const home = rIdx === 0 ? slots[m * 2] : null;
      const away = rIdx === 0 ? slots[m * 2 + 1] : null;
      matches.push({
        id: `R${rIdx}_M${m}`,
        roundIndex: rIdx,
        matchIndex: m,
        home,
        away,
        status: 'pending', // 'pending' | 'bye' | 'played'
        homeGoals: null,
        awayGoals: null,
        penalties: null,
        winnerSide: null,
        mvp: null,
        possessionHome: null,
        shotsHome: null,
        shotsAway: null,
        xgHome: null,
        xgAway: null,
        tacticalSummary: null,
        events: []
      });
    }
    rounds.push({
      index: rIdx,
      name: getRoundName(matchCount),
      matches
    });
    matchCount = Math.floor(matchCount / 2);
    rIdx++;
  }

  const torneo = {
    id: `copa_${Date.now()}`,
    nombre: nombre || 'Copa FIFASQL 26 — Eliminatorias de Clase',
    estado: 'en_curso',
    seeding,
    totalParticipantes: participants.length,
    bracketSize,
    rondaActual: 0,
    creadoEn: new Date().toISOString(),
    actualizadoEn: new Date().toISOString(),
    campeon: null,
    subcampeon: null,
    recompensaOtorgada: false,
    rounds
  };

  // Resolver BYEs automáticos en la ronda 0
  resolveAutomaticByes(torneo);
  refreshTournamentProgress(torneo);
  return torneo;
}

function advanceWinnerToNextRound(torneo, roundIdx, matchIdx, winnerObj) {
  if (roundIdx + 1 >= torneo.rounds.length) return;
  const nextRound = torneo.rounds[roundIdx + 1];
  const nextMatchIdx = Math.floor(matchIdx / 2);
  const nextMatch = nextRound.matches[nextMatchIdx];
  if (!nextMatch) return;
  if (matchIdx % 2 === 0) {
    nextMatch.home = winnerObj;
  } else {
    nextMatch.away = winnerObj;
  }
}

function resolveAutomaticByes(torneo) {
  const r0 = torneo.rounds[0];
  if (!r0) return;
  for (const m of r0.matches) {
    if (m.status !== 'pending') continue;
    if (m.home && !m.away) {
      m.status = 'bye';
      m.winnerSide = 'home';
      m.tacticalSummary = `${m.home.nombre} (${m.home.clubName}) avanza directamente a la siguiente ronda (pase directo / BYE).`;
      advanceWinnerToNextRound(torneo, 0, m.matchIndex, m.home);
    } else if (!m.home && m.away) {
      m.status = 'bye';
      m.winnerSide = 'away';
      m.tacticalSummary = `${m.away.nombre} (${m.away.clubName}) avanza directamente a la siguiente ronda (pase directo / BYE).`;
      advanceWinnerToNextRound(torneo, 0, m.matchIndex, m.away);
    } else if (!m.home && !m.away) {
      m.status = 'bye';
    }
  }
}

/**
 * Simula una tanda de penaltis realista usando los atributos de tiro y portería de ambos onces.
 */
function simulatePenaltyShootout(homeEval, awayEval) {
  const homeShotSkill = 0.72 + ((homeEval.attRating - awayEval.gkRating) * 0.004);
  const awayShotSkill = 0.72 + ((awayEval.attRating - homeEval.gkRating) * 0.004);
  const clampP = (v) => Math.max(0.55, Math.min(0.88, v));
  const pH = clampP(homeShotSkill);
  const pA = clampP(awayShotSkill);

  let h = 0;
  let a = 0;
  // 5 lanzamientos reglamentarios
  for (let i = 0; i < 5; i++) {
    if (Math.random() < pH) h++;
    const remH = 4 - i;
    const remA = 5 - i;
    if (h > a + remA || a > h + remH) break;

    if (Math.random() < pA) a++;
    const remA2 = 4 - i;
    if (h > a + remA2 || a > h + remH) break;
  }

  // Muerte súbita si persiste el empate
  let guard = 0;
  while (h === a && guard < 15) {
    guard++;
    const sh = Math.random() < pH;
    const sa = Math.random() < pA;
    if (sh) h++;
    if (sa) a++;
  }
  if (h === a) h++;

  return { home: h, away: a, winnerSide: h > a ? 'home' : 'away' };
}

/**
 * Simula un partido concreto del cuadro (sin mutar aún si dryRun, o mutando y avanzando ganador).
 */
export function simulateTournamentMatch(torneo, roundIdx, matchIdx) {
  const round = torneo.rounds[roundIdx];
  const match = round?.matches?.[matchIdx];
  if (!match) throw new Error('Partido no encontrado en el cuadro.');
  if (match.status !== 'pending') throw new Error('Este partido ya ha sido resuelto.');
  if (!match.home || !match.away) throw new Error('Aún falta definir uno de los dos equipos de este cruce.');

  const homeEval = evaluateParticipant(match.home);
  const awayEval = evaluateParticipant(match.away);
  const res = simulateMatch(homeEval, awayEval);

  let winnerSide = res.homeGoals > res.awayGoals ? 'home' : res.awayGoals > res.homeGoals ? 'away' : null;
  let penalties = null;

  if (!winnerSide) {
    const pen = simulatePenaltyShootout(homeEval, awayEval);
    penalties = { home: pen.home, away: pen.away };
    winnerSide = pen.winnerSide;
    const winName = winnerSide === 'home' ? match.home.nombre : match.away.nombre;
    const winClub = winnerSide === 'home' ? match.home.shortName : match.away.shortName;
    res.events.push({
      min: 120,
      side: winnerSide,
      kind: 'goal',
      zoneX: 50,
      zoneY: 50,
      text: `🎯 ¡TANDA DE PENALTIS! ${match.home.shortName} (${pen.home}) - (${pen.away}) ${match.away.shortName}. ¡Pasa ${winName} (${winClub})!`
    });
    res.tacticalSummary += ` Tras empatar ${res.homeGoals}-${res.awayGoals} en los 90', ${winName} (${winClub}) se impuso en la tanda de penaltis (${pen.home}-${pen.away}).`;
  }

  match.status = 'played';
  match.homeGoals = res.homeGoals;
  match.awayGoals = res.awayGoals;
  match.penalties = penalties;
  match.winnerSide = winnerSide;
  match.mvp = res.mvp;
  match.possessionHome = res.possessionHome;
  match.shotsHome = res.shotsHome;
  match.shotsAway = res.shotsAway;
  match.xgHome = res.xgHome;
  match.xgAway = res.xgAway;
  match.tacticalSummary = res.tacticalSummary;
  match.events = res.events;

  const winnerObj = winnerSide === 'home' ? match.home : match.away;
  const loserObj = winnerSide === 'home' ? match.away : match.home;
  advanceWinnerToNextRound(torneo, roundIdx, matchIdx, winnerObj);

  // Si es la Gran Final, coronar campeón
  if (roundIdx === torneo.rounds.length - 1) {
    torneo.estado = 'finalizado';
    torneo.campeon = winnerObj;
    torneo.subcampeon = loserObj;
  }

  torneo.actualizadoEn = new Date().toISOString();
  refreshTournamentProgress(torneo);
  return { match, winnerObj, homeEval, awayEval, result: res };
}

/**
 * Actualiza rondaActual al primer índice de ronda que tenga partidos pendientes.
 */
export function refreshTournamentProgress(torneo) {
  let nextIdx = torneo.rounds.length - 1;
  let anyPending = false;
  for (let i = 0; i < torneo.rounds.length; i++) {
    const hasPending = torneo.rounds[i].matches.some(m => m.status === 'pending' && m.home && m.away);
    if (hasPending) {
      nextIdx = i;
      anyPending = true;
      break;
    }
  }
  torneo.rondaActual = nextIdx;
  if (!anyPending && torneo.campeon) {
    torneo.estado = 'finalizado';
  }
}

/**
 * Devuelve el siguiente partido pendiente listo para jugar (con ambos equipos definidos).
 */
export function getNextPlayableMatch(torneo) {
  if (!torneo || torneo.estado === 'finalizado') return null;
  for (let r = 0; r < torneo.rounds.length; r++) {
    for (let m = 0; m < torneo.rounds[r].matches.length; m++) {
      const match = torneo.rounds[r].matches[m];
      if (match.status === 'pending' && match.home && match.away) {
        return { roundIdx: r, matchIdx: m, round: torneo.rounds[r], match };
      }
    }
  }
  return null;
}

/**
 * Simula todos los partidos pendientes de la ronda actual de una sola vez.
 */
export function simulateCurrentRound(torneo) {
  refreshTournamentProgress(torneo);
  const rIdx = torneo.rondaActual;
  const round = torneo.rounds[rIdx];
  if (!round) return [];
  const played = [];
  for (let m = 0; m < round.matches.length; m++) {
    const match = round.matches[m];
    if (match.status === 'pending' && match.home && match.away) {
      played.push(simulateTournamentMatch(torneo, rIdx, m));
    }
  }
  refreshTournamentProgress(torneo);
  return played;
}

/**
 * Renderiza el cuadro visual horizontal de eliminatorias (HTML autocontenido)
 * compatible tanto con el Panel Docente (con botones de simular) como con el Alumno (solo lectura + ver crónica).
 */
export function renderBracketHtml(torneo, {
  isTeacher = false,
  highlightUid = null,
  onSimulateAttr = 'window._fifaSimularPartidoTorneo',
  onInspectAttr = 'window._fifaVerCronicaTorneo'
} = {}) {
  if (!torneo || !Array.isArray(torneo.rounds)) {
    return '<div class="text-center text-muted py-4">No hay ningún torneo activo.</div>';
  }

  const championBanner = torneo.campeon ? `
    <div class="p-3 mb-3 rounded-3 text-center" style="background: linear-gradient(135deg, rgba(245,158,11,0.22), rgba(16,185,129,0.18)); border: 2px solid #f59e0b;">
      <div class="d-flex flex-wrap align-items-center justify-content-center gap-3">
        ${renderClubJerseySvg(getTeamById(torneo.campeon.teamId), 56)}
        <div class="text-start">
          <div class="badge bg-warning text-dark fw-bold mb-1">🏆 CAMPEÓN DE LA COPA FIFASQL 26</div>
          <h4 class="fw-bold text-white mb-0">${esc(torneo.campeon.nombre)} — <span class="text-warning">${esc(torneo.campeon.clubName)}</span></h4>
          <div class="small text-light">Formación ${esc(torneo.campeon.formation)} · OVR ${torneo.campeon.ovr}${torneo.subcampeon ? ` · Subcampeón: <strong>${esc(torneo.subcampeon.nombre)}</strong> (${esc(torneo.subcampeon.clubName)})` : ''}</div>
        </div>
      </div>
    </div>
  ` : '';

  const renderTeamRow = (sideObj, goals, penGoals, isWinner, isLoser) => {
    if (!sideObj) {
      return `
        <div class="d-flex align-items-center justify-content-between px-2 py-1 rounded" style="background:rgba(15,23,42,0.45); opacity:0.55; min-height:38px;">
          <span class="small text-secondary fst-italic">Por definir / BYE</span>
          <span class="badge bg-dark text-secondary">—</span>
        </div>`;
    }
    const team = getTeamById(sideObj.teamId);
    const isMe = highlightUid && String(sideObj.uid) === String(highlightUid);
    const bg = isWinner
      ? 'rgba(16,185,129,0.22)'
      : isMe
        ? 'rgba(56,189,248,0.18)'
        : 'rgba(15,23,42,0.85)';
    const border = isWinner
      ? '1px solid rgba(16,185,129,0.65)'
      : isMe
        ? '1px solid rgba(56,189,248,0.65)'
        : '1px solid rgba(148,163,184,0.16)';

    return `
      <div class="d-flex align-items-center justify-content-between gap-2 px-2 py-1 rounded" style="background:${bg}; border:${border}; ${isLoser ? 'opacity:0.58;' : ''}">
        <div class="d-flex align-items-center gap-2 min-w-0">
          ${renderClubJerseySvg(team, 28)}
          <div class="min-w-0 lh-sm">
            <div class="fw-bold small text-truncate ${isWinner ? 'text-warning' : 'text-white'}">
              ${isWinner ? '👑 ' : ''}${esc(sideObj.nombre)}${isMe ? ' <span class="badge bg-info text-dark" style="font-size:0.6rem;">TÚ</span>' : ''}
            </div>
            <div style="font-size:0.68rem;" class="text-secondary text-truncate">
              ${esc(sideObj.shortName)} · ${esc(sideObj.formation)} · OVR ${sideObj.ovr}
            </div>
          </div>
        </div>
        <div class="text-end flex-shrink-0 font-monospace">
          ${goals !== null && goals !== undefined
            ? `<span class="badge ${isWinner ? 'bg-warning text-dark' : 'bg-secondary'} fs-6">${goals}</span>${penGoals !== null && penGoals !== undefined ? `<div style="font-size:0.62rem;" class="text-warning">(${penGoals}p)</div>` : ''}`
            : '<span class="small text-secondary">—</span>'}
        </div>
      </div>`;
  };

  const columnsHtml = torneo.rounds.map((round, rIdx) => {
    const isCurrentRound = torneo.estado !== 'finalizado' && rIdx === torneo.rondaActual;
    const matchesHtml = round.matches.map((m, mIdx) => {
      const canPlay = isTeacher && m.status === 'pending' && m.home && m.away;
      const isPlayed = m.status === 'played';
      const isBye = m.status === 'bye';

      let footerBtn = '';
      if (canPlay) {
        footerBtn = `
          <button type="button" class="btn btn-xs btn-warning text-dark fw-bold w-100 mt-1 py-1" style="font-size:0.74rem;"
                  onclick="${onSimulateAttr}(${rIdx}, ${mIdx})">
            <i class="fas fa-play me-1"></i>Simular en Directo
          </button>`;
      } else if (isPlayed) {
        footerBtn = `
          <button type="button" class="btn btn-xs btn-outline-info w-100 mt-1 py-0" style="font-size:0.7rem;"
                  onclick="${onInspectAttr}(${rIdx}, ${mIdx})">
            <i class="fas fa-newspaper me-1"></i>Ver Crónica · MVP: ${esc(m.mvp || '')}
          </button>`;
      } else if (isBye) {
        footerBtn = `<div class="text-center text-secondary mt-1" style="font-size:0.68rem;">Pase directo (BYE)</div>`;
      } else {
        footerBtn = `<div class="text-center text-secondary mt-1" style="font-size:0.68rem;">Pendiente</div>`;
      }

      return `
        <div class="p-2 rounded-3" style="background: rgba(11,21,40,0.92); border: 1px solid ${canPlay ? 'rgba(245,158,11,0.55)' : isPlayed ? 'rgba(16,185,129,0.35)' : 'rgba(148,163,184,0.2)'};">
          <div class="d-flex justify-content-between align-items-center mb-1" style="font-size:0.66rem;">
            <span class="text-secondary fw-bold">Cruce #${mIdx + 1}</span>
            ${m.penalties ? '<span class="badge bg-warning text-dark">Penaltis</span>' : isPlayed ? '<span class="text-success">Finalizado</span>' : canPlay ? '<span class="text-warning">Listo</span>' : ''}
          </div>
          <div class="d-flex flex-column gap-1">
            ${renderTeamRow(m.home, m.homeGoals, m.penalties?.home, m.winnerSide === 'home', m.winnerSide === 'away')}
            ${renderTeamRow(m.away, m.awayGoals, m.penalties?.away, m.winnerSide === 'away', m.winnerSide === 'home')}
          </div>
          ${footerBtn}
        </div>
      `;
    }).join('');

    return `
      <div class="d-flex flex-column" style="min-width: 245px; flex: 1 0 245px;">
        <div class="text-center py-1 px-2 mb-2 rounded-pill small fw-bold ${isCurrentRound ? 'bg-warning text-dark' : 'bg-dark text-info border border-secondary'}">
          ${esc(round.name)}
        </div>
        <div class="d-flex flex-column justify-content-around gap-3 flex-grow-1">
          ${matchesHtml}
        </div>
      </div>
    `;
  }).join('');

  return `
    ${championBanner}
    <div class="d-flex gap-3 pb-2" style="overflow-x: auto; align-items: stretch;">
      ${columnsHtml}
    </div>
  `;
}
