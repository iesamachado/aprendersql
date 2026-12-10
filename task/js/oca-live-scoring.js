/**
 * task/js/oca-live-scoring.js
 * Lógica compartida del Modo Competitivo En Vivo de "La Oca SQL":
 * - Carrera de pura velocidad: gana quien llega primero a la casilla 63 (Jardín de la Oca).
 * - Semáforo SQL (🟢 Verdes acertadas · 🟡 Amarillas válidas/incorrectas · 🔴 Rojas error sintaxis/regla).
 * - Recompensas de XP extra y medallas para el podio (Oro, Plata y Bronce).
 * - Renderizado del podio olímpico y tabla completa de clasificación.
 */

import { getUserAvatarUrl } from '../../js/avatar-utils.js';

export const OCA_LIVE_XP = {
  1: 120,           // 🥇 1º puesto (Oro)
  2: 85,            // 🥈 2º puesto (Plata)
  3: 60,            // 🥉 3º puesto (Bronce)
  finishedOther: 35,// 🏁 Llegó a la casilla 63 (4º o posterior)
  participation: 15 // 🎯 Participó con al menos 1 consulta verde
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
 * Ordena los jugadores en tiempo real por pura velocidad de llegada:
 * 1. Quienes ya llegaron a la casilla 63 (ordenados por finishTimeMs / elapsedSec ascendente).
 * 2. Quienes siguen corriendo (ordenados por casilla más alta, luego más verdes, menos rojas).
 */
export function sortOcaLivePlayers(players) {
  const enriched = (players || []).map(p => {
    const verdes = Math.max(0, Number(p.consultasVerdes || 0));
    const amarillas = Math.max(0, Number(p.consultasAmarillas || 0));
    const rojas = Math.max(0, Number(p.consultasRojas || 0));
    const totalConsultas = verdes + amarillas + rojas;
    const precisionPct = totalConsultas > 0 ? Math.round((verdes / totalConsultas) * 100) : 100;
    const position = Math.max(0, Math.min(63, Number(p.position || 0)));
    const llegado = Boolean(p.llegado || position >= 63);
    return {
      ...p,
      position: llegado ? 63 : position,
      llegado,
      consultasVerdes: verdes,
      consultasAmarillas: amarillas,
      consultasRojas: rojas,
      totalConsultas,
      precisionPct
    };
  });

  enriched.sort((a, b) => {
    // 1. Quien llegó a la casilla 63 siempre va por delante
    if (a.llegado !== b.llegado) return a.llegado ? -1 : 1;

    // 2. Ambos llegaron: pura velocidad (quien llegó primero en tiempo real gana)
    if (a.llegado && b.llegado) {
      const aTime = Number(a.finishTimeMs || Number.MAX_SAFE_INTEGER);
      const bTime = Number(b.finishTimeMs || Number.MAX_SAFE_INTEGER);
      if (aTime !== bTime) return aTime - bTime;
      const aSec = Number(a.elapsedSec || 999999);
      const bSec = Number(b.elapsedSec || 999999);
      if (aSec !== bSec) return aSec - bSec;
      return a.consultasRojas - b.consultasRojas;
    }

    // 3. Ambos en carrera: casilla más adelantada primero
    if (b.position !== a.position) return b.position - a.position;
    if (b.consultasVerdes !== a.consultasVerdes) return b.consultasVerdes - a.consultasVerdes;
    if (a.consultasRojas !== b.consultasRojas) return a.consultasRojas - b.consultasRojas;
    return Number(a.joinedAtMs || 0) - Number(b.joinedAtMs || 0);
  });

  return enriched;
}

/**
 * Calcula la clasificación final con puestos, medallas del podio (Oro, Plata, Bronce) y XP extra.
 */
export function computeOcaLiveRankingsWithRewards(players) {
  const sorted = sortOcaLivePlayers(players);

  return sorted.map((p, idx) => {
    const rank = idx + 1;
    let medalTier = null;
    let xpEarned = 0;

    if (p.llegado) {
      if (rank === 1) {
        medalTier = 'oro';
        xpEarned = OCA_LIVE_XP[1];
      } else if (rank === 2) {
        medalTier = 'plata';
        xpEarned = OCA_LIVE_XP[2];
      } else if (rank === 3) {
        medalTier = 'bronce';
        xpEarned = OCA_LIVE_XP[3];
      } else {
        xpEarned = OCA_LIVE_XP.finishedOther;
      }
    } else if (p.consultasVerdes >= 1) {
      xpEarned = OCA_LIVE_XP.participation;
    }

    return {
      uid: p.uid,
      nombre: p.nombre || 'Alumno',
      email: p.email || '',
      rol: p.rol || 'alumno',
      avatarConfig: p.avatarConfig || null,
      position: p.position,
      llegado: p.llegado,
      rolls: Number(p.rolls || 0),
      turns: Number(p.turns || 0),
      ocasHit: Number(p.ocasHit || 0),
      hadPenalty: Boolean(p.hadPenalty),
      consultasVerdes: p.consultasVerdes,
      consultasAmarillas: p.consultasAmarillas,
      consultasRojas: p.consultasRojas,
      totalConsultas: p.totalConsultas,
      precisionPct: p.precisionPct,
      elapsedSec: Number(p.elapsedSec || 0),
      finishTimeMs: p.finishTimeMs || null,
      rank,
      medalTier,
      xpEarned,
      newlyUnlockedMedals: Array.isArray(p.newlyUnlockedMedals) ? p.newlyUnlockedMedals : []
    };
  });
}

/**
 * Evalúa las medallas nuevas para un jugador al finalizar una partida competitiva En Vivo.
 */
export function evaluateOcaLiveMedalsForUser(existingLogros, prevLiveStats, rankedPlayer, catalog = []) {
  const userLogros = Array.isArray(existingLogros) ? [...existingLogros] : [];
  const newlyUnlocked = [];

  const prev = prevLiveStats || {};
  const nextLiveStats = {
    partidas: Number(prev.partidas || 0) + 1,
    llegadas: Number(prev.llegadas || 0) + (rankedPlayer.llegado ? 1 : 0),
    oros: Number(prev.oros || 0) + (rankedPlayer.medalTier === 'oro' ? 1 : 0),
    platas: Number(prev.platas || 0) + (rankedPlayer.medalTier === 'plata' ? 1 : 0),
    bronces: Number(prev.bronces || 0) + (rankedPlayer.medalTier === 'bronce' ? 1 : 0),
    podios: Number(prev.podios || 0) + (rankedPlayer.medalTier ? 1 : 0),
    mejorTiempoSec: rankedPlayer.llegado
      ? (prev.mejorTiempoSec ? Math.min(Number(prev.mejorTiempoSec), rankedPlayer.elapsedSec) : rankedPlayer.elapsedSec)
      : (prev.mejorTiempoSec || null),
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

  // Medallas del podio En Vivo
  if (rankedPlayer.medalTier === 'oro') tryUnlock('oca_live_oro');
  if (rankedPlayer.medalTier === 'plata') tryUnlock('oca_live_plata');
  if (rankedPlayer.medalTier === 'bronce') tryUnlock('oca_live_bronce');

  // Acumuladas En Vivo
  if (nextLiveStats.podios >= 3) tryUnlock('oca_live_podio_3');
  if (nextLiveStats.oros >= 3) tryUnlock('oca_live_tricampeon');

  // Calidad SQL en el podio
  if (rankedPlayer.medalTier && rankedPlayer.consultasRojas === 0) {
    tryUnlock('oca_live_impecable');
  }

  // También desbloquea la medalla general de 1ª llegada a la casilla 63 si aún no la tenía
  if (rankedPlayer.llegado) {
    tryUnlock('oca_first_win');
    if (rankedPlayer.rolls > 0 && rankedPlayer.rolls <= 15) tryUnlock('oca_speed');
    if (rankedPlayer.hadPenalty) tryUnlock('oca_survivor');
  }

  return { userLogros, newlyUnlocked, nextLiveStats };
}

/**
 * Renderiza el podio olímpico (2º | 1º | 3º) y la tabla completa de resultados con semáforo SQL.
 */
export function renderOcaLivePodiumHtml(rankings, { currentUid = null } = {}) {
  const list = Array.isArray(rankings) ? rankings : [];
  if (list.length === 0) {
    return `
      <div class="text-center py-5 text-secondary">
        <i class="fas fa-users-slash fa-2x mb-2 opacity-50"></i>
        <p class="mb-0">No hubo jugadores registrados en esta carrera.</p>
      </div>
    `;
  }

  const top1 = list.find(p => p.rank === 1 && p.llegado) || null;
  const top2 = list.find(p => p.rank === 2 && p.llegado) || null;
  const top3 = list.find(p => p.rank === 3 && p.llegado) || null;

  const renderSlot = (player, place) => {
    const meta = {
      1: { cls: 'podium-first', medal: '🥇', label: '1º · ORO' },
      2: { cls: 'podium-second', medal: '🥈', label: '2º · PLATA' },
      3: { cls: 'podium-third', medal: '🥉', label: '3º · BRONCE' }
    }[place];

    if (!player) {
      return `
        <div class="oca-podium-col ${meta.cls} is-empty">
          <div class="oca-podium-card">
            <div class="fs-2 opacity-50">${meta.medal}</div>
            <div class="text-secondary small">Plaza desierta</div>
          </div>
          <div class="oca-podium-step">${place}º</div>
        </div>
      `;
    }

    const avatarUrl = getUserAvatarUrl({ uid: player.uid, nombre: player.nombre, email: player.email, avatarConfig: player.avatarConfig });
    const isMe = currentUid && player.uid === currentUid;
    const unlockedHtml = (player.newlyUnlockedMedals || []).slice(0, 3).map(m =>
      `<span class="badge bg-info text-dark" title="${escapeHtml(m.desc || m.name)}">${m.icon} ${escapeHtml(m.name)}</span>`
    ).join(' ');

    return `
      <div class="oca-podium-col ${meta.cls} ${isMe ? 'is-me' : ''}">
        <div class="oca-podium-card">
          ${place === 1 ? '<div class="oca-podium-crown">👑</div>' : ''}
          <div class="oca-podium-avatar-wrap">
            <img src="${avatarUrl}" alt="${escapeHtml(player.nombre)}" class="oca-podium-avatar">
            <span class="oca-podium-medal-badge">${meta.medal}</span>
          </div>
          <h5 class="fw-bold mb-1 text-truncate w-100">
            ${escapeHtml(player.nombre)}
            ${isMe ? '<span class="badge bg-primary ms-1" style="font-size:0.62rem;">Tú</span>' : ''}
          </h5>
          <div class="oca-podium-time">⏱️ ${formatElapsedTime(player.elapsedSec)}</div>
          <div class="d-flex justify-content-center gap-2 small my-1 flex-wrap">
            <span class="text-success fw-bold" title="Consultas acertadas (verdes)">🟢 ${player.consultasVerdes}</span>
            <span class="text-warning fw-bold" title="Válidas incorrectas (amarillas)">🟡 ${player.consultasAmarillas}</span>
            <span class="text-danger fw-bold" title="Errores SQL (rojas)">🔴 ${player.consultasRojas}</span>
          </div>
          <div class="badge bg-warning text-dark fw-bold mt-1">+${player.xpEarned} XP</div>
          ${unlockedHtml ? `<div class="d-flex flex-wrap justify-content-center gap-1 mt-2">${unlockedHtml}</div>` : ''}
        </div>
        <div class="oca-podium-step">${meta.label}</div>
      </div>
    `;
  };

  const rowsHtml = list.map(p => {
    const avatarUrl = getUserAvatarUrl({ uid: p.uid, nombre: p.nombre, email: p.email, avatarConfig: p.avatarConfig });
    const isMe = currentUid && p.uid === currentUid;
    const rankDisplay = p.llegado && p.rank <= 3 ? ['🥇', '🥈', '🥉'][p.rank - 1] : `#${p.rank}`;
    return `
      <tr class="${isMe ? 'table-primary' : ''}">
        <td class="text-center fw-bold fs-6">${rankDisplay}</td>
        <td>
          <div class="d-flex align-items-center gap-2">
            <img src="${avatarUrl}" alt="" style="width:30px;height:30px;border-radius:50%;background:#1e293b;">
            <span class="fw-semibold">${escapeHtml(p.nombre)}</span>
            ${isMe ? '<span class="badge bg-primary">Tú</span>' : ''}
          </div>
        </td>
        <td class="text-center">
          ${p.llegado
            ? `<span class="badge bg-success">🏆 Meta (63) · ${formatElapsedTime(p.elapsedSec)}</span>`
            : `<span class="badge bg-secondary">Casilla ${p.position} / 63</span>`}
        </td>
        <td class="text-center fw-semibold">🎲 ${p.rolls}</td>
        <td class="text-center">
          <span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-50 me-1" title="Acertadas">🟢 ${p.consultasVerdes}</span>
          <span class="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-50 me-1" title="SQL válido pero resultado incorrecto">🟡 ${p.consultasAmarillas}</span>
          <span class="badge bg-danger bg-opacity-25 text-danger border border-danger border-opacity-50" title="Error SQL o regla prohibida">🔴 ${p.consultasRojas}</span>
        </td>
        <td class="text-center">${p.precisionPct}%</td>
        <td class="text-center"><span class="badge bg-warning text-dark fw-bold">+${p.xpEarned} XP</span></td>
      </tr>
    `;
  }).join('');

  return `
    <div class="oca-podium-stage mb-4">
      ${renderSlot(top2, 2)}
      ${renderSlot(top1, 1)}
      ${renderSlot(top3, 3)}
    </div>
    <div class="table-responsive">
      <table class="table table-dark table-hover table-sm align-middle mb-0">
        <thead>
          <tr>
            <th class="text-center" style="width:60px;">Pos</th>
            <th>Jugador</th>
            <th class="text-center">Meta / Casilla</th>
            <th class="text-center">Tiradas</th>
            <th class="text-center">Consultas (🟢 · 🟡 · 🔴)</th>
            <th class="text-center">Precisión</th>
            <th class="text-center">Recompensa</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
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
