/**
 * task/js/whoiswho-live-host.js
 * Pantalla proyectable del Docente para el Modo En Vivo de ¿Quién es Quién SQL?.
 * Controla Lobby (PIN) -> Carrera en Tiempo Real -> Podio y reparto de XP/Medallas.
 */

import { initTaskPage, isStaffRole, getClassUrl, showToast } from './auth.js';
import { registerCustomFunctions, adaptSqlScriptForSqlite } from '../../js/sql-engine-utils.js';
import { initDiceBear, getUserAvatarUrl } from '../../js/avatar-utils.js';
import { initFaceEngine, getCharacterAvatarHtml } from './whoiswho-faces.js';
import {
  generateLivePin,
  formatPin,
  formatElapsedTime,
  sortLivePlayers,
  computeLiveRankingsWithRewards,
  evaluateLiveMedalsForUser,
  renderLivePodiumAndTableHtml
} from './whoiswho-live-scoring.js';

let user, userDoc, db, fb;
let claseId = null;
let claseNombre = '';

let allCharacters = [];
let charactersById = new Map();

let currentRoomId = null;
let currentRoom = null;
let currentPlayers = [];
let unsubRoom = null;
let unsubPlayers = null;

let timerInterval = null;
let autoFinishInterval = null;
let autoFinishCancelled = false;
let isFinishing = false;
let confettiPlayedForRoom = null;

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const authCtx = await initTaskPage();
    if (!authCtx) return;
    ({ user, userDoc, db, fb } = authCtx);

    if (!isStaffRole(userDoc)) {
      window.location.href = 'whoiswho.html';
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

    updateNavbarAndLinks();

    // Cargar personajes SQLite + motores DiceBear en paralelo
    await Promise.all([
      loadCharactersCatalog(),
      initFaceEngine(),
      initDiceBear()
    ]);

    bindHostEvents();

    document.getElementById('host-loading').classList.add('d-none');

    if (initialRoomId) {
      await openExistingRoom(initialRoomId);
    } else {
      showView('setup');
      await loadRecentRooms();
    }
  } catch (err) {
    console.error('[whoiswho-live-host] Error inicializando:', err);
    document.getElementById('host-loading').innerHTML = `
      <div class="alert alert-danger mx-auto" style="max-width:560px">
        <i class="fas fa-exclamation-triangle me-2"></i>
        <strong>Error iniciando Modo En Vivo:</strong> ${escapeHtml(err.message)}
      </div>
    `;
  }
});

function updateNavbarAndLinks() {
  const backUrl = getClassUrl(userDoc, claseId, claseNombre);
  document.getElementById('btn-host-back').addEventListener('click', () => {
    window.location.href = backUrl;
  });
  document.getElementById('btn-podium-back-class').addEventListener('click', () => {
    window.location.href = backUrl;
  });

  const sub = document.getElementById('host-navbar-subtitle');
  if (sub) sub.textContent = claseNombre ? `${claseNombre} · Proyector Docente` : 'Panel de Proyección Docente';

  const badge = document.getElementById('host-setup-class-badge');
  if (badge) badge.textContent = claseNombre ? `${claseNombre} · Nivel 1` : 'Sala Abierta · Nivel 1';

  const indivBtn = document.getElementById('btn-go-individual-preview');
  if (indivBtn && claseId) {
    indivBtn.href = `whoiswho.html?claseId=${encodeURIComponent(claseId)}&cName=${encodeURIComponent(claseNombre)}&nivel=1`;
  }
}

async function loadCharactersCatalog() {
  if (!window.initSqlJs) throw new Error('No se pudo cargar sql.js.');
  const SQL = await window.initSqlJs({
    locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}`
  });

  const resp = await fetch('../bds/wiw_classic1.sql?v=1');
  if (!resp.ok) throw new Error('No se pudo cargar wiw_classic1.sql.');
  const cleanSql = adaptSqlScriptForSqlite(await resp.text());

  const tmpDb = new SQL.Database();
  registerCustomFunctions(tmpDb);
  tmpDb.exec(cleanSql);
  const res = tmpDb.exec('SELECT * FROM Personajes');
  tmpDb.close();

  if (!res || !res.length) throw new Error('Tabla Personajes vacía.');
  const { columns, values } = res[0];
  allCharacters = values.map(row => {
    const obj = {};
    columns.forEach((col, i) => { obj[col] = row[i]; });
    return obj;
  });
  charactersById = new Map(allCharacters.map(c => [Number(c.Id), c]));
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
  if (alertEl) alertEl.classList.add('d-none');
}

// ================================================================
// CREAR / ABRIR / LISTAR SALAS
// ================================================================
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

    // Generar PIN de 6 dígitos que no colisione con ninguna sala activa
    let pin = generateLivePin();
    for (let tries = 0; tries < 6; tries++) {
      const checkSnap = await fb.getDocs(
        fb.query(fb.collection(db, 'whoiswho_live'), fb.where('pin', '==', pin))
      );
      const hasActive = checkSnap.docs.some(d => d.data().estado !== 'finished');
      if (!hasActive) break;
      pin = generateLivePin();
    }

    const allowLateJoin = document.getElementById('opt-allow-late-join')?.checked ?? true;
    const docenteNombre = userDoc.apellidos
      ? `${userDoc.nombre || ''} ${userDoc.apellidos}`.trim()
      : (userDoc.nombre || user.displayName || user.email.split('@')[0]);

    const roomRef = await fb.addDoc(fb.collection(db, 'whoiswho_live'), {
      pin,
      docenteId: user.uid,
      docenteNombre,
      claseId: claseId || null,
      claseNombre: claseNombre || '',
      nivel: 1,
      estado: 'lobby',
      allowLateJoin,
      personajeSecretoId: null,
      personajeSecretoNombre: null,
      createdAt: fb.serverTimestamp(),
      createdAtMs: Date.now(),
      startedAt: null,
      startedAtMs: null,
      finishedAt: null,
      rewardsDistributed: false,
      rankings: []
    });

    showToast('📡', `¡Sala creada! PIN: ${formatPin(pin)}`, 'success');
    await openExistingRoom(roomRef.id);
  } catch (err) {
    console.error('[whoiswho-live-host] Error creando sala:', err);
    showToast('❌', `No se pudo crear la sala: ${err.message}. Recuerda desplegar firestore.rules.`, 'error');
  } finally {
    if (btn) btn.disabled = false;
    if (btnNew) btnNew.disabled = false;
  }
}

async function openExistingRoom(roomId) {
  detachRoomListeners();
  currentRoomId = roomId;
  currentRoom = null;
  currentPlayers = [];
  autoFinishCancelled = false;
  isFinishing = false;
  setUrlRoomId(roomId);

  const roomDocRef = fb.doc(db, 'whoiswho_live', roomId);
  const snap = await fb.getDoc(roomDocRef);
  if (!snap.exists()) {
    showToast('⚠️', 'La sala solicitada no existe o fue eliminada.', 'warning');
    setUrlRoomId(null);
    currentRoomId = null;
    showView('setup');
    await loadRecentRooms();
    return;
  }

  unsubRoom = fb.onSnapshot(roomDocRef, (docSnap) => {
    if (!docSnap.exists()) {
      detachRoomListeners();
      currentRoomId = null;
      currentRoom = null;
      setUrlRoomId(null);
      showView('setup');
      loadRecentRooms();
      return;
    }
    currentRoom = { id: docSnap.id, ...docSnap.data() };
    renderCurrentRoomState();
  }, (err) => {
    console.error('[whoiswho-live-host] Error escuchando sala:', err);
  });

  const playersColRef = fb.collection(db, 'whoiswho_live', roomId, 'jugadores');
  unsubPlayers = fb.onSnapshot(playersColRef, (qSnap) => {
    currentPlayers = [];
    qSnap.forEach(d => currentPlayers.push({ uid: d.id, ...d.data() }));
    renderCurrentRoomState();
  }, (err) => {
    console.error('[whoiswho-live-host] Error escuchando jugadores:', err);
  });
}

async function loadRecentRooms() {
  const body = document.getElementById('host-recent-rooms-body');
  if (!body) return;
  body.innerHTML = '<div class="text-center text-secondary py-3 small"><i class="fas fa-spinner fa-spin me-2"></i>Cargando salas...</div>';

  try {
    const q = fb.query(
      fb.collection(db, 'whoiswho_live'),
      fb.where('docenteId', '==', user.uid)
    );
    const snap = await fb.getDocs(q);
    const rooms = [];
    snap.forEach(d => rooms.push({ id: d.id, ...d.data() }));
    rooms.sort((a, b) => (b.createdAtMs || b.createdAt?.toMillis?.() || 0) - (a.createdAtMs || a.createdAt?.toMillis?.() || 0));

    if (rooms.length === 0) {
      body.innerHTML = '<div class="text-center text-secondary py-3 small">Todavía no has creado ninguna partida En Vivo.</div>';
      return;
    }

    body.innerHTML = `
      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle mb-0 small">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>PIN</th>
              <th>Clase</th>
              <th>Estado</th>
              <th>Personaje</th>
              <th class="text-center">Ganador</th>
              <th class="text-end">Acción</th>
            </tr>
          </thead>
          <tbody>
            ${rooms.slice(0, 15).map(r => {
              const dt = r.createdAt?.toDate
                ? r.createdAt.toDate().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })
                : (r.createdAtMs ? new Date(r.createdAtMs).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '—');
              const stBadge = r.estado === 'lobby'
                ? '<span class="badge bg-info text-dark">En espera</span>'
                : r.estado === 'playing'
                  ? '<span class="badge bg-danger">En curso</span>'
                  : '<span class="badge bg-success">Finalizada</span>';
              const winner = Array.isArray(r.rankings) && r.rankings.length && r.rankings[0].encontrado
                ? `🥇 ${escapeHtml(r.rankings[0].nombre)} (${r.rankings[0].score} pts)`
                : '<span class="text-secondary">—</span>';
              const charDisplay = r.estado === 'finished'
                ? escapeHtml(r.personajeSecretoNombre || '—')
                : '<span class="text-secondary fst-italic">Oculto</span>';
              return `
                <tr>
                  <td>${dt}</td>
                  <td class="font-monospace fw-bold">${formatPin(r.pin)}</td>
                  <td>${escapeHtml(r.claseNombre || 'Abierta')}</td>
                  <td>${stBadge}</td>
                  <td>${charDisplay}</td>
                  <td class="text-center">${winner}</td>
                  <td class="text-end">
                    <button class="btn btn-xs btn-outline-primary py-0 px-2" data-open-room="${r.id}">
                      ${r.estado === 'finished' ? 'Ver Podio' : 'Abrir Sala'}
                    </button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    body.querySelectorAll('[data-open-room]').forEach(btn => {
      btn.addEventListener('click', () => openExistingRoom(btn.dataset.openRoom));
    });
  } catch (err) {
    body.innerHTML = `<div class="alert alert-warning small mb-0">No se pudieron cargar las salas recientes (${escapeHtml(err.message)}). Despliega las reglas actualizadas de <code>firestore.rules</code>.</div>`;
  }
}

// ================================================================
// RENDERIZADO POR FASE
// ================================================================
function renderCurrentRoomState() {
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
  document.getElementById('lobby-class-label').textContent = currentRoom.claseNombre
    ? `${currentRoom.claseNombre} · Todos buscaréis el mismo personaje secreto`
    : 'Nivel 1 · Todos buscaréis el mismo personaje secreto en Personajes';

  const count = currentPlayers.length;
  document.getElementById('lobby-players-count').textContent = count;

  const btnStart = document.getElementById('btn-start-live-game');
  btnStart.disabled = count === 0;

  const grid = document.getElementById('lobby-players-grid');
  if (count === 0) {
    grid.innerHTML = `
      <div class="text-center text-secondary py-4 w-100" style="grid-column: 1 / -1;">
        <i class="fas fa-hourglass-half fa-2x mb-2 opacity-50 d-block"></i>
        Esperando a que los alumnos introduzcan el PIN <strong class="font-monospace">${formatPin(currentRoom.pin)}</strong>...
      </div>
    `;
    return;
  }

  const ordered = [...currentPlayers].sort((a, b) => (a.joinedAtMs || 0) - (b.joinedAtMs || 0));
  grid.innerHTML = ordered.map(p => {
    const avatarUrl = getUserAvatarUrl({ uid: p.uid, nombre: p.nombre, email: p.email, avatarConfig: p.avatarConfig });
    return `
      <div class="wiw-lobby-player-chip">
        <img src="${avatarUrl}" alt="${escapeHtml(p.nombre)}">
        <div class="overflow-hidden">
          <div class="fw-bold text-truncate">${escapeHtml(p.nombre || 'Alumno')}</div>
          <div class="small text-success"><i class="fas fa-check-circle me-1"></i>Listo</div>
        </div>
        <button type="button" class="wiw-lobby-kick-btn" data-kick-uid="${p.uid}" title="Retirar de la sala">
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
        await fb.deleteDoc(fb.doc(db, 'whoiswho_live', currentRoomId, 'jugadores', uid));
      } catch (e) {
        showToast('⚠️', 'No se pudo retirar al jugador.', 'warning');
      }
    });
  });
}

function renderPlayingView() {
  document.getElementById('playing-pin-display').textContent = formatPin(currentRoom.pin);

  // Arrancar cronómetro en vivo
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

  const sorted = sortLivePlayers(currentPlayers);
  const solvedCount = sorted.filter(p => p.encontrado).length;
  const totalCount = sorted.length;

  document.getElementById('playing-solved-count').textContent = solvedCount;
  document.getElementById('playing-total-count').textContent = totalCount;

  const listEl = document.getElementById('host-race-list');
  if (totalCount === 0) {
    listEl.innerHTML = '<div class="text-center text-secondary py-4">No hay jugadores activos en la partida.</div>';
  } else {
    listEl.innerHTML = sorted.map((p, idx) => {
      const rank = idx + 1;
      const avatarUrl = getUserAvatarUrl({ uid: p.uid, nombre: p.nombre, email: p.email, avatarConfig: p.avatarConfig });
      const restantes = Math.max(1, Math.min(24, Number(p.restantes ?? 24)));
      const pct = p.encontrado ? 100 : Math.round(((24 - restantes) / 23) * 100);
      const rankLabel = p.encontrado && rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] : `#${rank}`;
      const b = p.scoreBreakdown || {};
      const breakdownText = p.encontrado
        ? `Base ${b.base} + Efic. ${b.eficiencia}${b.precision ? ` + Limpio ${b.precision}` : ''} + Vel. ${b.velocidad}${b.penalizacionRojas ? ` - Rojas ${b.penalizacionRojas}` : ''}`
        : (b.penalizacionRojas ? `Progreso ${b.progreso} - Rojas ${b.penalizacionRojas}` : `Progreso ${pct}%`);

      return `
        <div class="wiw-race-row ${p.encontrado ? 'is-solved' : ''} rank-${rank}">
          <div class="wiw-race-rank">${rankLabel}</div>
          <div class="wiw-race-avatar-cell">
            <img src="${avatarUrl}" alt="${escapeHtml(p.nombre)}" class="wiw-race-avatar">
          </div>
          <div class="wiw-race-name-cell overflow-hidden">
            <div class="fw-bold fs-6 text-truncate">${escapeHtml(p.nombre || 'Alumno')}</div>
            <div class="small ${p.encontrado ? 'text-success fw-semibold' : 'text-secondary'}">
              ${p.encontrado
                ? `<i class="fas fa-check-circle me-1"></i>¡RESUELTO en ${formatElapsedTime(p.elapsedSec)}!`
                : `Quedan <strong>${restantes}</strong> / 24 sospechosos`}
            </div>
          </div>
          <div class="wiw-race-progress-cell">
            <div class="wiw-race-progress-track mb-1">
              <div class="wiw-race-progress-fill" style="width:${pct}%"></div>
            </div>
            <div class="d-flex justify-content-between small text-secondary" style="font-size:0.74rem;">
              <span>${escapeHtml(breakdownText)}</span>
              <span>Precisión: <strong>${p.precisionPct}%</strong></span>
            </div>
          </div>
          <div class="wiw-race-pills-cell d-flex align-items-center gap-2 flex-wrap justify-content-end">
            <span class="badge bg-dark border border-secondary px-2 py-1" title="Consultas totales">
              <i class="fas fa-terminal text-info me-1"></i>${p.totalConsultas}
            </span>
            <span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-50 px-2 py-1" title="Verdes">🟢 ${p.tiradasVerdes || 0}</span>
            <span class="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-50 px-2 py-1" title="Amarillas">🟡 ${p.tiradasAmarillas || 0}</span>
            <span class="badge ${p.tiradasRojas > 0 ? 'bg-danger text-white' : 'bg-secondary bg-opacity-25 text-secondary'} px-2 py-1" title="Errores rojos (-120 pts)">🔴 ${p.tiradasRojas || 0}</span>
          </div>
          <div class="wiw-race-score-box">
            <div class="wiw-race-score-val">${Number(p.score || 0).toLocaleString('es-ES')}</div>
            <div class="small text-secondary" style="font-size:0.7rem;">puntos</div>
          </div>
        </div>
      `;
    }).join('');
  }

  // Auto-finalizar cuando TODOS los alumnos hayan resuelto al personaje
  if (totalCount > 0 && solvedCount === totalCount && !autoFinishCancelled && !isFinishing) {
    startAutoFinishCountdown();
  } else if (solvedCount < totalCount && autoFinishInterval) {
    clearInterval(autoFinishInterval);
    autoFinishInterval = null;
    document.getElementById('host-all-finished-alert')?.classList.add('d-none');
  }
}

function startAutoFinishCountdown() {
  if (autoFinishInterval || isFinishing) return;
  const alertEl = document.getElementById('host-all-finished-alert');
  const numEl = document.getElementById('all-finished-countdown');
  let remaining = 5;
  if (numEl) numEl.textContent = remaining;
  if (alertEl) {
    alertEl.classList.remove('d-none');
    alertEl.classList.add('d-flex');
  }

  autoFinishInterval = setInterval(() => {
    remaining -= 1;
    if (numEl) numEl.textContent = Math.max(0, remaining);
    if (remaining <= 0) {
      clearInterval(autoFinishInterval);
      autoFinishInterval = null;
      finishLiveGame(true);
    }
  }, 1000);
}

function renderPodiumView() {
  document.getElementById('podium-subtitle').textContent =
    `PIN ${formatPin(currentRoom.pin)}${currentRoom.claseNombre ? ` · ${currentRoom.claseNombre}` : ''}`;

  const secretChar = charactersById.get(Number(currentRoom.personajeSecretoId));
  const secretBox = document.getElementById('podium-secret-box');
  if (secretChar && secretBox) {
    const traits = [
      secretChar.gafas ? '👓 Gafas' : 'Sin gafas',
      secretChar.barba ? '🧔 Barba' : 'Sin barba',
      secretChar.gorro ? `🧢 Gorro (${secretChar.color_gorro || '?'})` : 'Sin gorro',
      secretChar.calvo ? 'Calvo' : (secretChar.pelo_largo ? `Pelo largo (${secretChar.color_pelo})` : `Pelo corto (${secretChar.color_pelo})`),
      `👕 Camiseta ${secretChar.color_camiseta}`
    ];
    secretBox.innerHTML = `
      <div class="wiw-secret-reveal-avatar">${getCharacterAvatarHtml(secretChar, 'wiw-avatar-svg')}</div>
      <div class="text-start">
        <div class="small text-info fw-bold text-uppercase">El personaje secreto era</div>
        <h3 class="fw-bold mb-1">${escapeHtml(secretChar.nombre)}</h3>
        <div class="d-flex flex-wrap gap-1">
          ${traits.map(t => `<span class="badge bg-dark bg-opacity-75 border border-secondary">${escapeHtml(t)}</span>`).join('')}
        </div>
      </div>
    `;
  }

  const rankings = Array.isArray(currentRoom.rankings) && currentRoom.rankings.length > 0
    ? currentRoom.rankings
    : computeLiveRankingsWithRewards(currentPlayers);

  document.getElementById('host-podium-container').innerHTML = renderLivePodiumAndTableHtml(rankings, {
    projectorMode: true
  });

  if (confettiPlayedForRoom !== currentRoomId && typeof window.confetti === 'function') {
    confettiPlayedForRoom = currentRoomId;
    window.confetti({ particleCount: 140, spread: 85, origin: { y: 0.55 } });
    setTimeout(() => {
      window.confetti({ particleCount: 90, angle: 60, spread: 60, origin: { x: 0.1, y: 0.65 } });
      window.confetti({ particleCount: 90, angle: 120, spread: 60, origin: { x: 0.9, y: 0.65 } });
    }, 450);
  }
}

// ================================================================
// TRANSICIONES DE ESTADO (INICIAR Y FINALIZAR + REPARTO DE PREMIOS)
// ================================================================
async function startLiveGame() {
  if (!currentRoomId || !currentRoom || currentRoom.estado !== 'lobby') return;
  const btn = document.getElementById('btn-start-live-game');
  btn.disabled = true;

  try {
    // Selección uniforme del personaje secreto al comenzar (evita espionaje previo en lobby)
    const secretChar = allCharacters[Math.floor(Math.random() * allCharacters.length)];

    await fb.updateDoc(fb.doc(db, 'whoiswho_live', currentRoomId), {
      estado: 'playing',
      personajeSecretoId: Number(secretChar.Id),
      personajeSecretoNombre: secretChar.nombre,
      startedAt: fb.serverTimestamp(),
      startedAtMs: Date.now()
    });

    showToast('🚀', '¡Partida En Vivo iniciada! Los alumnos ya pueden consultar.', 'success');
  } catch (err) {
    console.error('[whoiswho-live-host] Error iniciando partida:', err);
    showToast('❌', `Error iniciando partida: ${err.message}`, 'error');
    btn.disabled = false;
  }
}

async function finishLiveGame(skipConfirm = false) {
  if (isFinishing || !currentRoomId || !currentRoom || currentRoom.estado === 'finished') return;
  if (!skipConfirm) {
    const unsolved = currentPlayers.filter(p => !p.encontrado).length;
    const msg = unsolved > 0
      ? `Todavía hay ${unsolved} alumno${unsolved === 1 ? '' : 's'} buscando al personaje. ¿Quieres finalizar la partida ahora y mostrar el podio?`
      : '¿Finalizar la partida y entregar XP y medallas del podio?';
    if (!confirm(msg)) return;
  }

  isFinishing = true;
  clearTimers();
  const btn = document.getElementById('btn-finish-live-game');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Calculando podio y medallas...';
  }

  try {
    // Leer snapshot fresco de todos los jugadores para evitar perder una consulta de última décima
    const freshSnap = await fb.getDocs(fb.collection(db, 'whoiswho_live', currentRoomId, 'jugadores'));
    const freshPlayers = [];
    freshSnap.forEach(d => freshPlayers.push({ uid: d.id, ...d.data() }));

    const rankings = computeLiveRankingsWithRewards(freshPlayers);
    const catalog = window.MEDALLAS_CATALOGO || [];

    // Repartir XP y Medallas a cada alumno (solo una vez por sala)
    if (!currentRoom.rewardsDistributed) {
      await Promise.all(rankings.map(async (rp) => {
        const isStaffPlayer = ['docente', 'admin'].includes(rp.rol);
        if (isStaffPlayer) return;

        try {
          const uRef = fb.doc(db, 'usuarios', rp.uid);
          const uSnap = await fb.getDoc(uRef);
          if (!uSnap.exists()) return;
          const uData = uSnap.data();

          const { userLogros, newlyUnlocked, nextLiveStats } = evaluateLiveMedalsForUser(
            uData.logros,
            uData.whoiswhoStats?.live,
            rp,
            catalog
          );

          const updatePayload = {
            'whoiswhoStats.live': nextLiveStats
          };
          if (rp.xpEarned > 0) {
            updatePayload.puntosTotal = fb.increment(rp.xpEarned);
          }
          if (newlyUnlocked.length > 0) {
            updatePayload.logros = userLogros;
          }

          await fb.updateDoc(uRef, updatePayload);
          rp.newlyUnlockedMedals = newlyUnlocked;
        } catch (uErr) {
          console.warn(`[whoiswho-live-host] No se pudo otorgar premios a ${rp.uid}:`, uErr);
        }
      }));
    }

    await fb.updateDoc(fb.doc(db, 'whoiswho_live', currentRoomId), {
      estado: 'finished',
      finishedAt: fb.serverTimestamp(),
      finishedAtMs: Date.now(),
      rewardsDistributed: true,
      rankings
    });

    showToast('🏆', '¡Podio publicado y XP/medallas entregadas a la clase!', 'success');
  } catch (err) {
    console.error('[whoiswho-live-host] Error finalizando partida:', err);
    showToast('❌', `Error finalizando partida: ${err.message}`, 'error');
    isFinishing = false;
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-trophy me-2"></i>Finalizar y Mostrar Podio';
    }
  }
}

async function cancelLobbyRoom() {
  if (!currentRoomId || !currentRoom || currentRoom.estado !== 'lobby') return;
  if (!confirm('¿Cancelar y eliminar esta sala de espera?')) return;
  try {
    const idToDelete = currentRoomId;
    detachRoomListeners();
    await fb.deleteDoc(fb.doc(db, 'whoiswho_live', idToDelete));
    currentRoomId = null;
    currentRoom = null;
    setUrlRoomId(null);
    showView('setup');
    await loadRecentRooms();
    showToast('🗑️', 'Sala cancelada.', 'info');
  } catch (err) {
    showToast('⚠️', `No se pudo cancelar la sala: ${err.message}`, 'warning');
  }
}

// ================================================================
// EVENTOS UI
// ================================================================
function bindHostEvents() {
  document.getElementById('btn-create-live-room')?.addEventListener('click', createNewLiveRoom);
  document.getElementById('btn-play-new-live')?.addEventListener('click', createNewLiveRoom);
  document.getElementById('btn-start-live-game')?.addEventListener('click', startLiveGame);
  document.getElementById('btn-finish-live-game')?.addEventListener('click', () => finishLiveGame(false));
  document.getElementById('btn-finish-now-banner')?.addEventListener('click', () => finishLiveGame(true));
  document.getElementById('btn-cancel-autofinish')?.addEventListener('click', () => {
    autoFinishCancelled = true;
    clearInterval(autoFinishInterval);
    autoFinishInterval = null;
    document.getElementById('host-all-finished-alert')?.classList.add('d-none');
  });
  document.getElementById('btn-cancel-lobby')?.addEventListener('click', cancelLobbyRoom);
  document.getElementById('btn-refresh-rooms')?.addEventListener('click', loadRecentRooms);
  document.getElementById('btn-back-to-launcher')?.addEventListener('click', async () => {
    detachRoomListeners();
    currentRoomId = null;
    currentRoom = null;
    setUrlRoomId(null);
    showView('setup');
    await loadRecentRooms();
  });

  document.getElementById('btn-copy-pin')?.addEventListener('click', async () => {
    if (!currentRoom?.pin) return;
    try {
      await navigator.clipboard.writeText(currentRoom.pin);
      showToast('📋', `PIN ${formatPin(currentRoom.pin)} copiado al portapapeles`, 'info');
    } catch (_) {
      showToast('📋', `PIN: ${formatPin(currentRoom.pin)}`, 'info');
    }
  });

  document.getElementById('btn-copy-link')?.addEventListener('click', async () => {
    if (!currentRoom?.pin) return;
    const base = new URL('whoiswho.html', window.location.href);
    if (claseId) base.searchParams.set('claseId', claseId);
    if (claseNombre) base.searchParams.set('cName', claseNombre);
    base.searchParams.set('livePin', currentRoom.pin);
    try {
      await navigator.clipboard.writeText(base.toString());
      showToast('🔗', 'Enlace directo con PIN copiado al portapapeles', 'success');
    } catch (_) {
      showToast('🔗', base.toString(), 'info');
    }
  });

  document.getElementById('btn-peek-secret')?.addEventListener('click', () => {
    if (!currentRoom?.personajeSecretoId) return;
    const ch = charactersById.get(Number(currentRoom.personajeSecretoId));
    if (!ch) return;
    document.getElementById('peek-secret-body').innerHTML = `
      <div class="mx-auto mb-2" style="width:110px;height:110px;">${getCharacterAvatarHtml(ch, 'wiw-avatar-svg')}</div>
      <h4 class="fw-bold mb-1">${escapeHtml(ch.nombre)}</h4>
      <div class="small text-secondary">
        Gafas: ${ch.gafas ? 'Sí' : 'No'} · Barba: ${ch.barba ? 'Sí' : 'No'} · Gorro: ${ch.gorro ? ch.color_gorro : 'No'} · Pelo: ${ch.calvo ? 'Calvo' : `${ch.pelo_largo ? 'Largo' : 'Corto'} (${ch.color_pelo})`} · Camiseta: ${ch.color_camiseta}
      </div>
    `;
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-peek-secret')).show();
  });

  document.getElementById('btn-toggle-fullscreen')?.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
