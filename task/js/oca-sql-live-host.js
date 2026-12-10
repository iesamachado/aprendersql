/**
 * task/js/oca-sql-live-host.js
 * Pantalla proyectable del Docente para el Modo Competitivo En Vivo de "La Oca SQL".
 * - Crea sala con PIN de 6 dígitos en colección Firestore `oca_live`.
 * - Muestra en tiempo real el tablero espiral con los avatares de todos los alumnos.
 * - Muestra semáforo de consultas (🟢 Verdes, 🟡 Amarillas, 🔴 Rojas) y clasificación por velocidad.
 * - Cuando llega el 1º alumno a la casilla 63, la carrera continúa hasta que lleguen todos o el docente pulse Finalizar.
 * - Entrega XP extra y medallas de podio (Oro, Plata, Bronce) al finalizar.
 */

import { initTaskPage, isStaffRole, getClassUrl, showToast } from './auth.js';
import { initDiceBear, getUserAvatarUrl } from '../../js/avatar-utils.js';
import { OCA_THEMES } from './oca-sql-data.js';
import {
  SPIRAL_CFG,
  SPIRAL_GEOM,
  renderOcaSpiralBoardSvg,
  getClusterOffset
} from './oca-board-svg.js';
import {
  generateLivePin,
  formatPin,
  formatElapsedTime,
  sortOcaLivePlayers,
  computeOcaLiveRankingsWithRewards,
  evaluateOcaLiveMedalsForUser,
  renderOcaLivePodiumHtml
} from './oca-live-scoring.js';

let user, userDoc, db, fb;
let claseId = null;
let claseNombre = '';

let currentRoomId = null;
let currentRoom = null;
let currentPlayers = [];
let unsubRoom = null;
let unsubPlayers = null;

let timerInterval = null;
let autoFinishInterval = null;
let autoFinishCancelled = false;
let isFinishing = false;
let boardRendered = false;
let confettiPlayedForRoom = null;
let announcedFinishersCount = 0;

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const authCtx = await initTaskPage();
    if (!authCtx) return;
    ({ user, userDoc, db, fb } = authCtx);

    if (!isStaffRole(userDoc)) {
      window.location.href = 'oca-sql.html';
      return;
    }

    const params = new URLSearchParams(window.location.search);
    claseId = params.get('claseId') || null;
    claseNombre = params.get('cName') || '';
    const initialRoomId = params.get('roomId') || null;

    if (claseId && !claseNombre) {
      try {
        const cSnap = await fb.getDoc(fb.doc(db, 'clases', claseId));
        if (cSnap.exists()) claseNombre = cSnap.data().nombre || '';
      } catch (_) {}
    }

    await initDiceBear().catch(() => {});

    updateNavbarAndLinks();
    bindHostEvents();

    document.getElementById('host-loading').classList.add('d-none');

    if (initialRoomId) {
      await openExistingRoom(initialRoomId);
    } else {
      showView('setup');
      await loadRecentRooms();
    }
  } catch (err) {
    console.error('[oca-live-host] Error inicializando:', err);
    document.getElementById('host-loading').innerHTML = `
      <div class="alert alert-danger mx-auto" style="max-width:560px">
        <i class="fas fa-exclamation-triangle me-2"></i>
        <strong>Error iniciando La Oca SQL En Vivo:</strong> ${escapeHtml(err.message)}
      </div>
    `;
  }
});

function updateNavbarAndLinks() {
  const backUrl = getClassUrl(userDoc, claseId, claseNombre);
  document.getElementById('btn-host-back')?.addEventListener('click', () => { window.location.href = backUrl; });
  document.getElementById('btn-podium-back-class')?.addEventListener('click', () => { window.location.href = backUrl; });

  const sub = document.getElementById('host-navbar-subtitle');
  if (sub) sub.textContent = claseNombre ? `${claseNombre} · Proyector Docente` : 'Panel de Proyección Docente';

  const badge = document.getElementById('host-setup-class-badge');
  if (badge) badge.textContent = claseNombre ? `${claseNombre} · Carrera de Velocidad` : 'Sala Abierta · Carrera de Velocidad';

  const indivBtn = document.getElementById('btn-go-individual-preview');
  if (indivBtn && claseId) {
    indivBtn.href = `oca-sql.html?claseId=${encodeURIComponent(claseId)}&cName=${encodeURIComponent(claseNombre)}`;
  }
}

function showView(name) {
  ['setup', 'lobby', 'playing', 'podium'].forEach(v => {
    const el = document.getElementById(`host-${v}-view`);
    if (el) el.classList.toggle('d-none', v !== name);
  });
}

function setUrlRoomId(roomId) {
  const url = new URL(window.location.href);
  if (roomId) url.searchParams.set('roomId', roomId);
  else url.searchParams.delete('roomId');
  window.history.replaceState({}, '', url.toString());
}

function detachRoomListeners() {
  if (unsubRoom) { unsubRoom(); unsubRoom = null; }
  if (unsubPlayers) { unsubPlayers(); unsubPlayers = null; }
  clearTimers();
}

function clearTimers() {
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  if (autoFinishInterval) { clearInterval(autoFinishInterval); autoFinishInterval = null; }
  const alertEl = document.getElementById('host-all-finished-alert');
  if (alertEl) {
    alertEl.classList.add('d-none');
    alertEl.classList.remove('d-flex');
  }
}

function bindHostEvents() {
  document.getElementById('btn-create-live-room')?.addEventListener('click', createNewLiveRoom);
  document.getElementById('btn-play-new-live')?.addEventListener('click', createNewLiveRoom);
  document.getElementById('btn-start-live-game')?.addEventListener('click', startLiveGame);
  document.getElementById('btn-finish-live-game')?.addEventListener('click', () => finishLiveGame(false));
  document.getElementById('btn-finish-now')?.addEventListener('click', () => finishLiveGame(true));

  document.getElementById('btn-cancel-autofinish')?.addEventListener('click', () => {
    autoFinishCancelled = true;
    if (autoFinishInterval) { clearInterval(autoFinishInterval); autoFinishInterval = null; }
    const alertEl = document.getElementById('host-all-finished-alert');
    if (alertEl) {
      alertEl.classList.add('d-none');
      alertEl.classList.remove('d-flex');
    }
  });

  document.getElementById('btn-copy-pin')?.addEventListener('click', async () => {
    if (!currentRoom?.pin) return;
    try {
      await navigator.clipboard.writeText(currentRoom.pin);
      showToast('📋', `PIN ${formatPin(currentRoom.pin)} copiado al portapapeles`, 'success');
    } catch (_) {
      showToast('ℹ️', `PIN: ${formatPin(currentRoom.pin)}`, 'info');
    }
  });

  document.getElementById('btn-cancel-lobby')?.addEventListener('click', async () => {
    if (!currentRoomId) return;
    if (!confirm('¿Cerrar esta sala de espera? Los alumnos conectados saldrán del lobby.')) return;
    try {
      await fb.deleteDoc(fb.doc(db, 'oca_live', currentRoomId));
      detachRoomListeners();
      currentRoomId = null;
      currentRoom = null;
      currentPlayers = [];
      setUrlRoomId(null);
      showView('setup');
      await loadRecentRooms();
      showToast('🗑️', 'Sala cerrada.', 'info');
    } catch (err) {
      showToast('❌', `Error cerrando sala: ${err.message}`, 'error');
    }
  });
}

// =========================================================================
// CREAR / ABRIR / LISTAR SALAS
// =========================================================================
async function loadRecentRooms() {
  const wrap = document.getElementById('host-recent-rooms-wrap');
  const list = document.getElementById('host-recent-rooms-list');
  if (!wrap || !list) return;

  try {
    const q = claseId
      ? fb.query(fb.collection(db, 'oca_live'), fb.where('claseId', '==', claseId))
      : fb.query(fb.collection(db, 'oca_live'), fb.where('docenteId', '==', user.uid));
    const snap = await fb.getDocs(q);
    const rooms = [];
    snap.forEach(d => rooms.push({ id: d.id, ...d.data() }));
    rooms.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
    const recent = rooms.slice(0, 5);

    if (recent.length === 0) {
      wrap.classList.add('d-none');
      return;
    }

    wrap.classList.remove('d-none');
    list.innerHTML = recent.map(r => {
      const badgeCls = r.estado === 'playing' ? 'bg-danger' : r.estado === 'lobby' ? 'bg-warning text-dark' : 'bg-secondary';
      const label = r.estado === 'playing' ? 'En Carrera' : r.estado === 'lobby' ? 'En Lobby' : 'Finalizada';
      const dt = r.createdAtMs ? new Date(r.createdAtMs).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
      return `
        <div class="d-flex justify-content-between align-items-center p-2 px-3 rounded border border-secondary bg-black bg-opacity-50">
          <div>
            <span class="badge ${badgeCls} me-2">${label}</span>
            <strong class="font-monospace text-warning">PIN ${formatPin(r.pin)}</strong>
            <span class="small text-secondary ms-2">${dt}</span>
          </div>
          <button class="btn btn-sm btn-outline-info" data-open-room="${r.id}">
            <i class="fas fa-external-link-alt me-1"></i>Abrir
          </button>
        </div>
      `;
    }).join('');

    list.querySelectorAll('[data-open-room]').forEach(b => {
      b.addEventListener('click', () => openExistingRoom(b.dataset.openRoom));
    });
  } catch (_) {
    wrap.classList.add('d-none');
  }
}

async function createNewLiveRoom() {
  const btn = document.getElementById('btn-create-live-room');
  const btnNew = document.getElementById('btn-play-new-live');
  if (btn) btn.disabled = true;
  if (btnNew) btnNew.disabled = true;

  try {
    detachRoomListeners();
    autoFinishCancelled = false;
    isFinishing = false;
    confettiPlayedForRoom = null;
    announcedFinishersCount = 0;

    // Generar PIN único no activo
    let pin = generateLivePin();
    for (let tries = 0; tries < 5; tries++) {
      const existing = await fb.getDocs(fb.query(fb.collection(db, 'oca_live'), fb.where('pin', '==', pin)));
      const hasOpen = existing.docs.some(d => d.data().estado !== 'finished');
      if (!hasOpen) break;
      pin = generateLivePin();
    }

    const docRef = await fb.addDoc(fb.collection(db, 'oca_live'), {
      pin,
      claseId: claseId || null,
      claseNombre: claseNombre || '',
      docenteId: user.uid,
      docenteNombre: userDoc.nombre || user.email.split('@')[0],
      estado: 'lobby',
      createdAt: fb.serverTimestamp(),
      createdAtMs: Date.now(),
      startedAt: null,
      startedAtMs: null,
      finishedAt: null,
      rewardsDistributed: false,
      rankings: []
    });

    await openExistingRoom(docRef.id);
    showToast('🦆', `Sala creada con PIN ${formatPin(pin)}`, 'success');
  } catch (err) {
    console.error('[oca-live-host] Error creando sala:', err);
    showToast('❌', `No se pudo crear la sala: ${err.message}. Verifica las reglas de firestore.rules.`, 'error');
  } finally {
    if (btn) btn.disabled = false;
    if (btnNew) btnNew.disabled = false;
  }
}

async function openExistingRoom(roomId) {
  detachRoomListeners();
  currentRoomId = roomId;
  currentPlayers = [];
  autoFinishCancelled = false;
  isFinishing = false;
  announcedFinishersCount = 0;
  setUrlRoomId(roomId);

  const roomRef = fb.doc(db, 'oca_live', roomId);
  unsubRoom = fb.onSnapshot(roomRef, (snap) => {
    if (!snap.exists()) {
      detachRoomListeners();
      currentRoomId = null;
      currentRoom = null;
      setUrlRoomId(null);
      showView('setup');
      return;
    }
    currentRoom = { id: snap.id, ...snap.data() };
    renderCurrentHostState();
  });

  unsubPlayers = fb.onSnapshot(fb.collection(db, 'oca_live', roomId, 'jugadores'), (qSnap) => {
    const arr = [];
    qSnap.forEach(d => arr.push({ uid: d.id, ...d.data() }));
    currentPlayers = arr;
    renderCurrentHostState();
  });
}

// =========================================================================
// RENDERIZADO EN TIEMPO REAL DEL PROYECTOR
// =========================================================================
function renderCurrentHostState() {
  if (!currentRoom) return;

  if (currentRoom.estado === 'lobby') {
    clearTimers();
    showView('lobby');
    renderLobbyView();
  } else if (currentRoom.estado === 'playing') {
    showView('playing');
    renderPlayingView();
  } else if (currentRoom.estado === 'finished') {
    clearTimers();
    showView('podium');
    renderPodiumView();
  }
}

function renderLobbyView() {
  document.getElementById('lobby-pin-display').textContent = formatPin(currentRoom.pin);
  document.getElementById('lobby-class-label').textContent = currentRoom.claseNombre ? `Clase: ${currentRoom.claseNombre}` : '';

  const count = currentPlayers.length;
  document.getElementById('lobby-players-count').textContent = String(count);

  const btnStart = document.getElementById('btn-start-live-game');
  if (btnStart) btnStart.disabled = count === 0;

  const grid = document.getElementById('lobby-players-grid');
  if (count === 0) {
    grid.innerHTML = `
      <div class="text-center text-secondary py-5 w-100" style="grid-column: 1 / -1;">
        <i class="fas fa-hourglass-half fa-2x mb-2 opacity-50 d-block"></i>
        Esperando a que los alumnos introduzcan el PIN <strong class="font-monospace text-warning">${formatPin(currentRoom.pin)}</strong>...
      </div>
    `;
    return;
  }

  const ordered = [...currentPlayers].sort((a, b) => Number(a.joinedAtMs || 0) - Number(b.joinedAtMs || 0));
  grid.innerHTML = ordered.map(p => {
    const avatarUrl = getUserAvatarUrl({ uid: p.uid, nombre: p.nombre, email: p.email, avatarConfig: p.avatarConfig });
    return `
      <div class="oca-lobby-chip">
        <img src="${avatarUrl}" alt="${escapeHtml(p.nombre)}">
        <div class="overflow-hidden">
          <div class="fw-bold text-truncate">${escapeHtml(p.nombre || 'Alumno')}</div>
          <div class="small text-success"><i class="fas fa-check-circle me-1"></i>Listo en Salida</div>
        </div>
        <button type="button" class="oca-lobby-kick-btn" data-kick-uid="${p.uid}" title="Retirar de la sala">
          <i class="fas fa-times"></i>
        </button>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-kick-uid]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const uid = btn.dataset.kickUid;
      if (!confirm('¿Retirar a este alumno de la sala de espera?')) return;
      try {
        await fb.deleteDoc(fb.doc(db, 'oca_live', currentRoomId, 'jugadores', uid));
      } catch (_) {
        showToast('⚠️', 'No se pudo retirar al jugador.', 'warning');
      }
    });
  });
}

function ensureHostBoardRendered() {
  if (boardRendered) return;
  const svg = document.getElementById('host-spiral-svg');
  const tip = document.getElementById('host-board-tooltip');
  if (!svg) return;
  renderOcaSpiralBoardSvg(svg, {
    idPrefix: 'host_',
    onTileHover: (sq, pt) => {
      if (!tip) return;
      if (sq.type === 'tematica') {
        const theme = OCA_THEMES[sq.themeId];
        tip.innerHTML = `<div class="fw-bold" style="color:${theme.color}">${theme.icon} Casilla ${sq.num} · ${escapeHtml(theme.name)}</div>`;
      } else {
        tip.innerHTML = `<div class="fw-bold text-warning">${sq.icon} Casilla ${sq.num} · ${escapeHtml(sq.label)}</div>`;
      }
      tip.style.left = `${(pt.x / SPIRAL_CFG.vw) * 100}%`;
      tip.style.top = `${Math.max(12, (pt.y / SPIRAL_CFG.vh) * 100)}%`;
      tip.classList.remove('d-none');
    },
    onTileLeave: () => tip?.classList.add('d-none')
  });
  boardRendered = true;
}

function renderPlayingView() {
  ensureHostBoardRendered();
  document.getElementById('playing-pin-display').textContent = formatPin(currentRoom.pin);

  // Arrancar cronómetro en directo
  if (!timerInterval) {
    const updateClock = () => {
      const startMs = currentRoom?.startedAt?.toMillis
        ? currentRoom.startedAt.toMillis()
        : (currentRoom?.startedAtMs || Date.now());
      const sec = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      const el = document.getElementById('playing-timer');
      if (el) el.textContent = formatElapsedTime(sec);
    };
    updateClock();
    timerInterval = setInterval(updateClock, 1000);
  }

  const sorted = sortOcaLivePlayers(currentPlayers);
  const finishers = sorted.filter(p => p.llegado);
  const totalCount = sorted.length;

  document.getElementById('playing-finished-count').textContent = String(finishers.length);
  document.getElementById('playing-total-count').textContent = String(totalCount);

  // Banner cuando llegan los primeros (pero la carrera sigue en marcha)
  const arrivalsBanner = document.getElementById('host-first-arrivals-banner');
  const arrivalsText = document.getElementById('host-first-arrivals-text');
  if (finishers.length > 0 && arrivalsBanner && arrivalsText) {
    const podiumStr = finishers.slice(0, 3).map((p, i) =>
      `${['🥇', '🥈', '🥉'][i]} ${escapeHtml(p.nombre)} (${formatElapsedTime(p.elapsedSec)})`
    ).join(' · ');
    arrivalsText.innerHTML = `🏁 ¡Primeros en llegar al Jardín de la Oca!: ${podiumStr}`;
    arrivalsBanner.classList.remove('d-none');

    if (finishers.length > announcedFinishersCount) {
      announcedFinishersCount = finishers.length;
      if (finishers.length <= 3 && typeof window.confetti === 'function') {
        window.confetti({ particleCount: 55, spread: 60, origin: { y: 0.45 } });
      }
    }
  } else {
    arrivalsBanner?.classList.add('d-none');
  }

  // Renderizar avatares en el tablero espiral
  renderAllLivePawnsOnBoard(sorted);

  // Renderizar ranking en directo con semáforo 🟢 🟡 🔴
  const listEl = document.getElementById('host-race-list');
  if (totalCount === 0) {
    listEl.innerHTML = '<div class="text-center text-secondary py-4">No hay jugadores activos.</div>';
  } else {
    listEl.innerHTML = sorted.map((p, idx) => {
      const rank = idx + 1;
      const avatarUrl = getUserAvatarUrl({ uid: p.uid, nombre: p.nombre, email: p.email, avatarConfig: p.avatarConfig });
      const pct = Math.round((p.position / 63) * 100);
      const rankLabel = p.llegado && rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] : `#${rank}`;

      let statusLine = '';
      if (p.llegado) {
        statusLine = `<span class="text-success fw-bold"><i class="fas fa-trophy me-1"></i>¡META en ${formatElapsedTime(p.elapsedSec)}!</span>`;
      } else if (p.penaltyLabel && p.pendingQueries > 0) {
        statusLine = `<span class="text-danger fw-semibold">Casilla ${p.position}/63 · ${escapeHtml(p.penaltyLabel)} (${p.pendingQueries} pend.)</span>`;
      } else {
        statusLine = `Casilla <strong>${p.position}</strong> / 63 · 🎲 ${p.rolls || 0} tiradas`;
      }

      return `
        <div class="oca-race-row ${p.llegado ? 'is-finished' : ''} rank-${rank}">
          <div class="oca-race-rank">${rankLabel}</div>
          <img src="${avatarUrl}" alt="${escapeHtml(p.nombre)}" class="oca-race-avatar">
          <div class="overflow-hidden">
            <div class="d-flex justify-content-between align-items-center gap-1">
              <span class="fw-bold text-truncate">${escapeHtml(p.nombre || 'Alumno')}</span>
              <span class="small text-secondary" style="font-size:0.72rem;">${p.precisionPct}%</span>
            </div>
            <div class="small text-secondary mb-1" style="font-size:0.74rem;">${statusLine}</div>
            <div class="oca-race-progress-track">
              <div class="oca-race-progress-fill" style="width:${pct}%"></div>
            </div>
          </div>
          <div class="oca-traffic-pills">
            <span class="oca-traffic-pill green" title="Consultas acertadas (verdes)">🟢 ${p.consultasVerdes}</span>
            <span class="oca-traffic-pill yellow" title="SQL válido pero resultado incorrecto (amarillas)">🟡 ${p.consultasAmarillas}</span>
            <span class="oca-traffic-pill red" title="Errores de sintaxis o regla prohibida (rojas)">🔴 ${p.consultasRojas}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  // Solo iniciar cuenta atrás automática si TODOS los corredores han llegado a la casilla 63
  if (totalCount > 0 && finishers.length === totalCount && !autoFinishCancelled && !isFinishing) {
    startAutoFinishCountdown();
  }
}

function renderAllLivePawnsOnBoard(sortedPlayers) {
  const layer = document.getElementById('host-pawns-layer');
  const tip = document.getElementById('host-board-tooltip');
  if (!layer) return;

  // Agrupar jugadores por casilla para evitar solapamientos
  const bySquare = new Map();
  sortedPlayers.forEach((p, idx) => {
    const pos = p.position;
    if (!bySquare.has(pos)) bySquare.set(pos, []);
    bySquare.get(pos).push({ player: p, rank: idx + 1 });
  });

  // Mantener nodos existentes por uid para que las transiciones CSS left/top sean suaves
  const existingNodes = new Map();
  layer.querySelectorAll('.oca-live-pawn').forEach(el => {
    existingNodes.set(el.dataset.uid, el);
  });

  const activeUids = new Set();

  bySquare.forEach((group, pos) => {
    const base = SPIRAL_GEOM.centers[pos] || SPIRAL_GEOM.centers[0];
    const isMeta = pos === 63;

    group.forEach(({ player: p, rank }, idxInGroup) => {
      activeUids.add(p.uid);
      const { dx, dy } = getClusterOffset(idxInGroup, group.length, isMeta);
      const leftPct = ((base.x + dx) / SPIRAL_CFG.vw) * 100;
      const topPct = ((base.y + dy) / SPIRAL_CFG.vh) * 100;

      let el = existingNodes.get(p.uid);
      if (!el) {
        const avatarUrl = getUserAvatarUrl({ uid: p.uid, nombre: p.nombre, email: p.email, avatarConfig: p.avatarConfig });
        el = document.createElement('div');
        el.className = 'oca-live-pawn';
        el.dataset.uid = p.uid;
        const firstName = (p.nombre || 'Alumno').split(' ')[0];
        el.innerHTML = `
          <img src="${avatarUrl}" alt="${escapeHtml(p.nombre)}">
          <span class="oca-live-pawn-badge"></span>
          <span class="oca-live-pawn-tag">${escapeHtml(firstName)}</span>
        `;
        layer.appendChild(el);
      }

      el.classList.toggle('is-leader', rank === 1 && !p.llegado);
      el.classList.toggle('is-finished', p.llegado);
      el.style.left = `${leftPct}%`;
      el.style.top = `${topPct}%`;

      const badge = el.querySelector('.oca-live-pawn-badge');
      if (badge) {
        if (p.llegado && rank <= 3) badge.textContent = ['🥇', '🥈', '🥉'][rank - 1];
        else if (rank === 1) badge.textContent = '👑';
        else badge.textContent = '';
      }

      el.onmouseenter = () => {
        if (!tip) return;
        tip.innerHTML = `
          <div class="fw-bold text-warning">#${rank} ${escapeHtml(p.nombre)}</div>
          <div class="small">Casilla <strong>${p.position}/63</strong> · 🎲 ${p.rolls || 0} tiradas</div>
          <div class="small mt-1">🟢 ${p.consultasVerdes} · 🟡 ${p.consultasAmarillas} · 🔴 ${p.consultasRojas}</div>
        `;
        tip.style.left = `${leftPct}%`;
        tip.style.top = `${Math.max(12, topPct)}%`;
        tip.classList.remove('d-none');
      };
      el.onmouseleave = () => tip?.classList.add('d-none');
    });
  });

  existingNodes.forEach((el, uid) => {
    if (!activeUids.has(uid)) el.remove();
  });
}

function startAutoFinishCountdown() {
  if (autoFinishInterval || isFinishing) return;
  const alertEl = document.getElementById('host-all-finished-alert');
  const numEl = document.getElementById('all-finished-countdown');
  let remaining = 5;
  if (numEl) numEl.textContent = String(remaining);
  if (alertEl) {
    alertEl.classList.remove('d-none');
    alertEl.classList.add('d-flex');
  }

  autoFinishInterval = setInterval(() => {
    remaining -= 1;
    if (numEl) numEl.textContent = String(Math.max(0, remaining));
    if (remaining <= 0) {
      clearInterval(autoFinishInterval);
      autoFinishInterval = null;
      finishLiveGame(true);
    }
  }, 1000);
}

// =========================================================================
// TRANSICIONES DE PARTIDA (INICIAR Y FINALIZAR CON REPARTO DE PREMIOS)
// =========================================================================
async function startLiveGame() {
  if (!currentRoomId || !currentRoom || currentRoom.estado !== 'lobby') return;
  const btn = document.getElementById('btn-start-live-game');
  if (btn) btn.disabled = true;

  try {
    await fb.updateDoc(fb.doc(db, 'oca_live', currentRoomId), {
      estado: 'playing',
      startedAt: fb.serverTimestamp(),
      startedAtMs: Date.now()
    });
    showToast('🚀', '¡Carrera iniciada! Los alumnos ya pueden tirar el dado.', 'success');
  } catch (err) {
    console.error('[oca-live-host] Error iniciando carrera:', err);
    showToast('❌', `Error iniciando carrera: ${err.message}`, 'error');
    if (btn) btn.disabled = false;
  }
}

async function finishLiveGame(skipConfirm = false) {
  if (isFinishing || !currentRoomId || !currentRoom || currentRoom.estado === 'finished') return;
  if (!skipConfirm) {
    const racing = currentPlayers.filter(p => !p.llegado).length;
    const msg = racing > 0
      ? `Todavía hay ${racing} alumno${racing === 1 ? '' : 's'} avanzando por el tablero. ¿Finalizar la carrera ahora y entregar el podio, XP y medallas?`
      : '¿Finalizar la carrera y entregar el podio, XP y medallas?';
    if (!confirm(msg)) return;
  }

  isFinishing = true;
  clearTimers();
  const btn = document.getElementById('btn-finish-live-game');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Entregando podio y medallas...';
  }

  try {
    const freshSnap = await fb.getDocs(fb.collection(db, 'oca_live', currentRoomId, 'jugadores'));
    const freshPlayers = [];
    freshSnap.forEach(d => freshPlayers.push({ uid: d.id, ...d.data() }));

    const rankings = computeOcaLiveRankingsWithRewards(freshPlayers);
    const catalog = window.MEDALLAS_CATALOGO || [];

    // Repartir XP y Medallas a cada alumno (solo una vez por sala)
    if (!currentRoom.rewardsDistributed) {
      await Promise.all(rankings.map(async (rp) => {
        if (['docente', 'admin'].includes(rp.rol)) return;
        try {
          const uRef = fb.doc(db, 'usuarios', rp.uid);
          const uSnap = await fb.getDoc(uRef);
          if (!uSnap.exists()) return;
          const uData = uSnap.data();

          const { userLogros, newlyUnlocked, nextLiveStats } = evaluateOcaLiveMedalsForUser(
            uData.logros,
            uData.ocaSqlStats?.live,
            rp,
            catalog
          );
          rp.newlyUnlockedMedals = newlyUnlocked;

          const prevOca = uData.ocaSqlStats || {};
          const nextOcaStats = {
            ...prevOca,
            live: nextLiveStats
          };

          await fb.updateDoc(uRef, {
            puntosTotal: Number(uData.puntosTotal || 0) + rp.xpEarned,
            logros: userLogros,
            ocaSqlStats: nextOcaStats
          });

          // Guardar registro en partidas_oca_sql para el seguimiento de clase
          if (currentRoom.claseId) {
            await fb.addDoc(fb.collection(db, 'partidas_oca_sql'), {
              uid: rp.uid,
              email: rp.email || '',
              nombreAlumno: rp.nombre || 'Alumno',
              claseId: currentRoom.claseId,
              modo: 'live',
              roomId: currentRoomId,
              pin: currentRoom.pin,
              puesto: rp.rank,
              medallaPodio: rp.medalTier || null,
              casillaFinal: rp.position,
              tiradas: rp.rolls,
              turnos: rp.turns,
              consultasResueltas: rp.consultasVerdes,
              consultasVerdes: rp.consultasVerdes,
              consultasAmarillas: rp.consultasAmarillas,
              consultasRojas: rp.consultasRojas,
              fallos: rp.consultasAmarillas + rp.consultasRojas,
              precision: rp.precisionPct,
              tiempoSec: rp.elapsedSec,
              xpGanada: rp.xpEarned,
              victoria: rp.llegado,
              fecha: fb.serverTimestamp()
            });
          }
        } catch (err) {
          console.warn(`[oca-live-host] Error premiando a ${rp.uid}:`, err);
        }
      }));
    }

    await fb.updateDoc(fb.doc(db, 'oca_live', currentRoomId), {
      estado: 'finished',
      finishedAt: fb.serverTimestamp(),
      rewardsDistributed: true,
      rankings
    });

    showToast('🏆', '¡Podio oficial publicado y recompensas entregadas!', 'success');
  } catch (err) {
    console.error('[oca-live-host] Error finalizando carrera:', err);
    showToast('❌', `Error finalizando carrera: ${err.message}`, 'error');
    isFinishing = false;
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-trophy me-2"></i>Finalizar Carrera y Mostrar Podio';
    }
  }
}

function renderPodiumView() {
  document.getElementById('podium-subtitle').textContent =
    `PIN ${formatPin(currentRoom.pin)}${currentRoom.claseNombre ? ` · ${currentRoom.claseNombre}` : ''}`;

  const rankings = Array.isArray(currentRoom.rankings) && currentRoom.rankings.length > 0
    ? currentRoom.rankings
    : computeOcaLiveRankingsWithRewards(currentPlayers);

  document.getElementById('host-podium-container').innerHTML = renderOcaLivePodiumHtml(rankings);

  if (confettiPlayedForRoom !== currentRoomId && typeof window.confetti === 'function') {
    confettiPlayedForRoom = currentRoomId;
    window.confetti({ particleCount: 150, spread: 90, origin: { y: 0.55 } });
    setTimeout(() => {
      window.confetti({ particleCount: 90, angle: 60, spread: 60, origin: { x: 0.1, y: 0.65 } });
      window.confetti({ particleCount: 90, angle: 120, spread: 60, origin: { x: 0.9, y: 0.65 } });
    }, 450);
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
