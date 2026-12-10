/**
 * task/js/whoiswho-live-scoring.js
 * Lógica compartida de puntuación ponderada, clasificación, recompensas XP/medallas
 * y renderizado del podio para el Modo En Vivo de ¿Quién es Quién SQL?.
 */

import { getUserAvatarUrl } from '../../js/avatar-utils.js';

export const LIVE_SCORING_CONFIG = {
  BASE_SOLVED: 1000,
  OPTIMAL_VALID_QUERIES: 5,
  EFFICIENCY_MAX: 500,
  EFFICIENCY_STEP_PENALTY: 45,
  CLEAN_SQL_BONUS: 150,       // +150 pts si 0 consultas rojas
  RED_QUERY_PENALTY: 120,     // -120 pts por cada consulta roja (muy penalizada)
  SPEED_MAX: 150,             // +150 pts máximo (útil, pero nunca determinante frente a calidad/eficiencia)
  SPEED_HORIZON_SEC: 360,     // 6 minutos hasta 0 pts de velocidad
  MIN_SOLVED_SCORE: 100,
  IN_PROGRESS_MAX: 600,
  IN_PROGRESS_RED_PENALTY: 80,
  XP_REWARDS: {
    1: 80,
    2: 55,
    3: 35,
    solvedOther: 20,
    participation: 5
  }
};

export function generateLivePin() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function normalizePin(raw) {
  return String(raw || '').replace(/\D+/g, '').trim();
}

export function formatPin(pin) {
  const clean = normalizePin(pin);
  if (clean.length === 6) return `${clean.slice(0, 3)} ${clean.slice(3)}`;
  return clean || '------';
}

export function formatElapsedTime(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Calcula la puntuación ponderada de un jugador en una partida En Vivo.
 *
 * Filosofía de ponderación:
 * 1. Resolver al personaje: base de 1000 pts (siempre por delante de quien no lo descubre).
 * 2. Calidad SQL (evitar consultas rojas): +150 pts si 0 rojas y -120 pts por cada consulta roja
 *    (cometer 1 error rojo supone una pérdida neta de 270 pts, imposible de compensar solo con velocidad).
 * 3. Eficiencia (pocas consultas): hasta +500 pts (máximo con <=5 consultas válidas, -45 pts por consulta extra).
 * 4. Velocidad: hasta +150 pts (decae suavemente en 6 minutos; premia agilidad y desempata, sin ser determinante).
 */
export function calculateLivePlayerScore(player) {
  const verdes = Math.max(0, Number(player?.tiradasVerdes || 0));
  const amarillas = Math.max(0, Number(player?.tiradasAmarillas || 0));
  const rojas = Math.max(0, Number(player?.tiradasRojas || 0));
  const validas = verdes + amarillas;
  const totalConsultas = validas + rojas;
  const precisionPct = totalConsultas > 0 ? Math.round((validas / totalConsultas) * 100) : 100;
  const encontrado = Boolean(player?.encontrado);
  const elapsedSec = Math.max(0, Number(player?.elapsedSec || 0));

  if (encontrado) {
    const base = LIVE_SCORING_CONFIG.BASE_SOLVED;
    const extraQueries = Math.max(0, validas - LIVE_SCORING_CONFIG.OPTIMAL_VALID_QUERIES);
    const eficiencia = Math.max(0, LIVE_SCORING_CONFIG.EFFICIENCY_MAX - extraQueries * LIVE_SCORING_CONFIG.EFFICIENCY_STEP_PENALTY);
    const precision = rojas === 0 ? LIVE_SCORING_CONFIG.CLEAN_SQL_BONUS : 0;
    const penalizacionRojas = rojas * LIVE_SCORING_CONFIG.RED_QUERY_PENALTY;
    const clampedSec = Math.min(elapsedSec, LIVE_SCORING_CONFIG.SPEED_HORIZON_SEC);
    const velocidad = Math.max(
      0,
      Math.round(LIVE_SCORING_CONFIG.SPEED_MAX * (1 - clampedSec / LIVE_SCORING_CONFIG.SPEED_HORIZON_SEC))
    );

    const rawTotal = base + eficiencia + precision + velocidad - penalizacionRojas;
    const total = Math.max(LIVE_SCORING_CONFIG.MIN_SOLVED_SCORE, Math.round(rawTotal));

    return {
      total,
      validas,
      totalConsultas,
      precisionPct,
      breakdown: {
        base,
        eficiencia,
        precision,
        velocidad,
        penalizacionRojas,
        progreso: 0
      }
    };
  }

  // En curso: progreso basado en sospechosos descartados (de 24 hacia 1) menos penalización roja
  const restantes = Math.max(1, Math.min(24, Number(player?.restantes ?? 24)));
  const descartados = 24 - restantes;
  const progreso = Math.round((descartados / 23) * LIVE_SCORING_CONFIG.IN_PROGRESS_MAX);
  const penalizacionRojas = rojas * LIVE_SCORING_CONFIG.IN_PROGRESS_RED_PENALTY;
  const total = Math.max(0, progreso - penalizacionRojas);

  return {
    total,
    validas,
    totalConsultas,
    precisionPct,
    breakdown: {
      base: 0,
      eficiencia: 0,
      precision: 0,
      velocidad: 0,
      penalizacionRojas,
      progreso
    }
  };
}

/**
 * Ordena los jugadores en tiempo real y en la clasificación final.
 */
export function sortLivePlayers(players) {
  const enriched = (players || []).map(p => {
    const scored = calculateLivePlayerScore(p);
    return {
      ...p,
      score: scored.total,
      scoreBreakdown: scored.breakdown,
      validas: scored.validas,
      totalConsultas: scored.totalConsultas,
      precisionPct: scored.precisionPct
    };
  });

  enriched.sort((a, b) => {
    // 1. Quien haya resuelto al personaje siempre va primero
    const aSolved = a.encontrado ? 1 : 0;
    const bSolved = b.encontrado ? 1 : 0;
    if (bSolved !== aSolved) return bSolved - aSolved;

    if (aSolved && bSolved) {
      // 2. Puntuación ponderada descendente
      if (b.score !== a.score) return b.score - a.score;
      // 3. Desempate: menos consultas rojas
      const aRed = Number(a.tiradasRojas || 0);
      const bRed = Number(b.tiradasRojas || 0);
      if (aRed !== bRed) return aRed - bRed;
      // 4. Desempate: menos consultas totales
      if (a.totalConsultas !== b.totalConsultas) return a.totalConsultas - b.totalConsultas;
      // 5. Desempate: menor tiempo
      return Number(a.elapsedSec || 999999) - Number(b.elapsedSec || 999999);
    }

    // Ambos en curso: quien tenga menos sospechosos restantes va por delante
    const aRest = Number(a.restantes ?? 24);
    const bRest = Number(b.restantes ?? 24);
    if (aRest !== bRest) return aRest - bRest;
    // Luego menos errores rojos
    const aRed = Number(a.tiradasRojas || 0);
    const bRed = Number(b.tiradasRojas || 0);
    if (aRed !== bRed) return aRed - bRed;
    // Luego mayor puntuación de progreso
    if (b.score !== a.score) return b.score - a.score;
    // Luego menos consultas totales
    if (a.totalConsultas !== b.totalConsultas) return a.totalConsultas - b.totalConsultas;
    // Por último orden de llegada
    return Number(a.joinedAtMs || 0) - Number(b.joinedAtMs || 0);
  });

  return enriched;
}

/**
 * Calcula clasificación final con puestos, medallas de podio (oro/plata/bronce) y XP.
 */
export function computeLiveRankingsWithRewards(players) {
  const sorted = sortLivePlayers(players);

  return sorted.map((p, idx) => {
    const rank = idx + 1;
    let medalTier = null;
    let xpEarned = 0;

    if (p.encontrado) {
      if (rank === 1) {
        medalTier = 'oro';
        xpEarned = LIVE_SCORING_CONFIG.XP_REWARDS[1];
      } else if (rank === 2) {
        medalTier = 'plata';
        xpEarned = LIVE_SCORING_CONFIG.XP_REWARDS[2];
      } else if (rank === 3) {
        medalTier = 'bronce';
        xpEarned = LIVE_SCORING_CONFIG.XP_REWARDS[3];
      } else {
        xpEarned = LIVE_SCORING_CONFIG.XP_REWARDS.solvedOther;
      }
    } else if (p.validas >= 1) {
      xpEarned = LIVE_SCORING_CONFIG.XP_REWARDS.participation;
    }

    return {
      uid: p.uid,
      nombre: p.nombre || 'Alumno',
      email: p.email || '',
      rol: p.rol || 'alumno',
      avatarConfig: p.avatarConfig || null,
      encontrado: Boolean(p.encontrado),
      restantes: Number(p.restantes ?? 24),
      tiradasVerdes: Number(p.tiradasVerdes || 0),
      tiradasAmarillas: Number(p.tiradasAmarillas || 0),
      tiradasRojas: Number(p.tiradasRojas || 0),
      validas: p.validas,
      totalConsultas: p.totalConsultas,
      precisionPct: p.precisionPct,
      elapsedSec: Number(p.elapsedSec || 0),
      score: p.score,
      scoreBreakdown: p.scoreBreakdown,
      rank,
      medalTier,
      xpEarned,
      newlyUnlockedMedals: Array.isArray(p.newlyUnlockedMedals) ? p.newlyUnlockedMedals : []
    };
  });
}

/**
 * Evalúa las medallas nuevas para un jugador al finalizar una partida En Vivo.
 */
export function evaluateLiveMedalsForUser(existingLogros, prevLiveStats, rankedPlayer, catalog = []) {
  const userLogros = Array.isArray(existingLogros) ? [...existingLogros] : [];
  const newlyUnlocked = [];

  const prev = prevLiveStats || {};
  const nextLiveStats = {
    partidas: Number(prev.partidas || 0) + 1,
    ganadas: Number(prev.ganadas || 0) + (rankedPlayer.encontrado ? 1 : 0),
    oros: Number(prev.oros || 0) + (rankedPlayer.medalTier === 'oro' ? 1 : 0),
    platas: Number(prev.platas || 0) + (rankedPlayer.medalTier === 'plata' ? 1 : 0),
    bronces: Number(prev.bronces || 0) + (rankedPlayer.medalTier === 'bronce' ? 1 : 0),
    podios: Number(prev.podios || 0) + (rankedPlayer.medalTier ? 1 : 0),
    mejorPuntos: Math.max(Number(prev.mejorPuntos || 0), Number(rankedPlayer.score || 0)),
    ultimaPartida: new Date().toISOString()
  };

  const tryUnlock = (medalId) => {
    if (userLogros.some(l => l.id === medalId)) return;
    const cat = catalog.find(m => m.id === medalId);
    if (!cat) return;
    const entry = {
      id: cat.id,
      name: cat.name,
      desc: cat.desc,
      icon: cat.icon,
      ts: new Date().toISOString()
    };
    userLogros.push(entry);
    newlyUnlocked.push(entry);
  };

  // Medallas de podio en vivo
  if (rankedPlayer.medalTier === 'oro') tryUnlock('wiw_live_oro');
  if (rankedPlayer.medalTier === 'plata') tryUnlock('wiw_live_plata');
  if (rankedPlayer.medalTier === 'bronce') tryUnlock('wiw_live_bronce');

  // Medallas por acumulación en modo en vivo
  if (nextLiveStats.podios >= 3) tryUnlock('wiw_live_podio_3');
  if (nextLiveStats.podios >= 5) tryUnlock('wiw_live_podio_5');
  if (nextLiveStats.podios >= 10) tryUnlock('wiw_live_podio_10');
  if (nextLiveStats.oros >= 3) tryUnlock('wiw_live_tricampeon');

  // Precisión en podio y logros de calidad SQL compartidos
  if (rankedPlayer.medalTier && rankedPlayer.tiradasRojas === 0) {
    tryUnlock('wiw_live_impecable');
  }
  if (rankedPlayer.encontrado && rankedPlayer.tiradasRojas === 0) {
    tryUnlock('wiw_sin_errores');
    if (rankedPlayer.totalConsultas <= 5) {
      tryUnlock('wiw_eficiente');
    }
  }

  return {
    userLogros,
    newlyUnlocked,
    nextLiveStats
  };
}

/**
 * Renderiza el podio olímpico (2º | 1º | 3º) + tabla completa de clasificación.
 * Compatible tanto para la pantalla proyectada del docente como para la vista del alumno.
 */
export function renderLivePodiumAndTableHtml(rankings, { currentUid = null, projectorMode = false } = {}) {
  const list = Array.isArray(rankings) ? rankings : [];
  if (list.length === 0) {
    return `
      <div class="text-center py-5 text-secondary">
        <i class="fas fa-users-slash fa-2x mb-2 opacity-50"></i>
        <p class="mb-0">No hubo jugadores registrados en esta partida.</p>
      </div>
    `;
  }

  const top1 = list.find(p => p.rank === 1 && p.encontrado) || null;
  const top2 = list.find(p => p.rank === 2 && p.encontrado) || null;
  const top3 = list.find(p => p.rank === 3 && p.encontrado) || null;

  const renderSlot = (player, place) => {
    const meta = {
      1: { cls: 'podium-first', medal: '🥇', label: '1º · ORO', accent: '#fbbf24' },
      2: { cls: 'podium-second', medal: '🥈', label: '2º · PLATA', accent: '#cbd5e1' },
      3: { cls: 'podium-third', medal: '🥉', label: '3º · BRONCE', accent: '#d97706' }
    }[place];

    if (!player) {
      return `
        <div class="wiw-podium-col ${meta.cls} is-empty">
          <div class="wiw-podium-card">
            <div class="wiw-podium-medal opacity-50">${meta.medal}</div>
            <div class="text-secondary small">Plaza desierta</div>
          </div>
          <div class="wiw-podium-step">
            <span>${place}º</span>
          </div>
        </div>
      `;
    }

    const avatarUrl = getUserAvatarUrl({ uid: player.uid, nombre: player.nombre, email: player.email, avatarConfig: player.avatarConfig });
    const isMe = currentUid && player.uid === currentUid;
    const isStaff = ['docente', 'admin'].includes(player.rol);
    const unlockedHtml = (player.newlyUnlockedMedals || []).slice(0, 3).map(m =>
      `<span class="badge bg-info text-dark" title="${escapeHtml(m.desc || m.name)}">${m.icon} ${escapeHtml(m.name)}</span>`
    ).join(' ');

    return `
      <div class="wiw-podium-col ${meta.cls} ${isMe ? 'is-me' : ''}">
        <div class="wiw-podium-card">
          ${place === 1 ? '<div class="wiw-podium-crown">👑</div>' : ''}
          <div class="wiw-podium-avatar-wrap">
            <img src="${avatarUrl}" alt="${escapeHtml(player.nombre)}" class="wiw-podium-avatar">
            <span class="wiw-podium-medal-badge">${meta.medal}</span>
          </div>
          <h5 class="wiw-podium-name mb-1">
            ${escapeHtml(player.nombre)}
            ${isMe ? '<span class="badge bg-primary ms-1" style="font-size:0.65rem;">Tú</span>' : ''}
            ${isStaff ? '<span class="badge bg-secondary ms-1" style="font-size:0.65rem;">Docente</span>' : ''}
          </h5>
          <div class="wiw-podium-score">${Number(player.score || 0).toLocaleString('es-ES')} <small>pts</small></div>
          <div class="wiw-podium-meta">
            <span title="Consultas realizadas"><i class="fas fa-terminal me-1"></i>${player.totalConsultas}</span>
            <span title="Errores rojos" class="${player.tiradasRojas > 0 ? 'text-danger fw-bold' : 'text-success'}"><i class="fas fa-circle me-1" style="font-size:0.55rem;"></i>${player.tiradasRojas} rojas</span>
            <span title="Tiempo"><i class="fas fa-stopwatch me-1"></i>${formatElapsedTime(player.elapsedSec)}</span>
          </div>
          ${player.xpEarned > 0 && !isStaff ? `<div class="mt-2"><span class="badge bg-warning text-dark fw-bold px-3 py-1">+${player.xpEarned} XP</span></div>` : ''}
          ${unlockedHtml ? `<div class="d-flex flex-wrap justify-content-center gap-1 mt-2">${unlockedHtml}</div>` : ''}
        </div>
        <div class="wiw-podium-step">
          <span class="wiw-podium-place-num">${place}º</span>
          <small class="wiw-podium-place-lbl">${meta.label.split('·')[1].trim()}</small>
        </div>
      </div>
    `;
  };

  const hasAnyPodium = Boolean(top1 || top2 || top3);
  const podiumHtml = hasAnyPodium ? `
    <div class="wiw-podium-stage ${projectorMode ? 'is-projector' : ''}">
      ${renderSlot(top2, 2)}
      ${renderSlot(top1, 1)}
      ${renderSlot(top3, 3)}
    </div>
  ` : `
    <div class="alert alert-warning text-center mb-4">
      <i class="fas fa-hourglass-end me-2"></i>Ningún alumno llegó a aislar al personaje secreto antes de cerrar la partida. ¡A por la revancha!
    </div>
  `;

  const tableRows = list.map(p => {
    const avatarUrl = getUserAvatarUrl({ uid: p.uid, nombre: p.nombre, email: p.email, avatarConfig: p.avatarConfig });
    const isMe = currentUid && p.uid === currentUid;
    const isStaff = ['docente', 'admin'].includes(p.rol);
    const medalIcon = p.medalTier === 'oro' ? '🥇' : p.medalTier === 'plata' ? '🥈' : p.medalTier === 'bronce' ? '🥉' : `#${p.rank}`;
    const b = p.scoreBreakdown || {};
    const breakdownTitle = p.encontrado
      ? `Base: ${b.base || 0} | Eficiencia: +${b.eficiencia || 0} | Sin errores: +${b.precision || 0} | Velocidad: +${b.velocidad || 0} | Rojas: -${b.penalizacionRojas || 0}`
      : `Progreso: +${b.progreso || 0} | Rojas: -${b.penalizacionRojas || 0}`;

    return `
      <tr class="${isMe ? 'table-primary' : ''}">
        <td class="text-center fw-bold fs-6">${medalIcon}</td>
        <td>
          <div class="d-flex align-items-center gap-2">
            <img src="${avatarUrl}" alt="${escapeHtml(p.nombre)}" style="width:36px;height:36px;border-radius:50%;object-fit:cover;flex-shrink:0;">
            <div>
              <div class="fw-bold">
                ${escapeHtml(p.nombre)}
                ${isMe ? '<span class="badge bg-primary ms-1">Tú</span>' : ''}
                ${isStaff ? '<span class="badge bg-secondary ms-1">Docente</span>' : ''}
              </div>
              <div class="small text-secondary">${p.encontrado ? `✅ Resuelto en ${formatElapsedTime(p.elapsedSec)}` : `⏳ Quedaron ${p.restantes} sospechosos`}</div>
            </div>
          </div>
        </td>
        <td class="text-center">
          <span class="fw-bold">${p.totalConsultas}</span>
          <div class="small">
            <span class="text-success">🟢${p.tiradasVerdes}</span>
            <span class="text-warning ms-1">🟡${p.tiradasAmarillas}</span>
            <span class="text-danger ms-1 fw-bold">🔴${p.tiradasRojas}</span>
          </div>
        </td>
        <td class="text-center">
          <span class="badge ${p.precisionPct === 100 ? 'bg-success' : p.precisionPct >= 75 ? 'bg-info text-dark' : 'bg-danger'}">${p.precisionPct}%</span>
        </td>
        <td class="text-center fw-bold fs-6 text-info" title="${escapeHtml(breakdownTitle)}">
          ${Number(p.score || 0).toLocaleString('es-ES')}
        </td>
        <td class="text-center">
          ${p.xpEarned > 0 && !isStaff ? `<span class="badge bg-warning text-dark fw-bold">+${p.xpEarned} XP</span>` : '<span class="text-secondary">—</span>'}
        </td>
      </tr>
    `;
  }).join('');

  return `
    ${podiumHtml}
    <div class="wiw-panel mt-4">
      <div class="wiw-panel-header">
        <span class="fw-bold"><i class="fas fa-ranking-star text-warning me-2"></i>Clasificación Completa (${list.length} participante${list.length === 1 ? '' : 's'})</span>
        <small class="text-secondary">Pasa el ratón sobre los puntos para ver el desglose</small>
      </div>
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead>
            <tr>
              <th class="text-center" style="width:64px;">Pos.</th>
              <th>Jugador</th>
              <th class="text-center">Consultas (🟢/🟡/🔴)</th>
              <th class="text-center">Precisión SQL</th>
              <th class="text-center">Puntuación</th>
              <th class="text-center">XP</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>
    </div>
  `;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
