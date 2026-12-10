/**
 * task/js/archers-nand.js
 * Motor completo de "Archers of Nand (Arqueras de Nand)" — Duelo 1 vs 1 de Lógica SQL.
 * Soporta 3 modalidades:
 *  - ⚔️ 1 vs 1 Online en tiempo real (Firestore `archers_nand_duels` con código de 6 dígitos)
 *  - 🛡️ 1 vs 1 Local (mismo ordenador / pizarra digital)
 *  - 🤖 1 vs IA (juega como Arqueras o como Horda Orca contra IA táctica)
 */

import { initTaskPage, showToast, getGameBackUrl } from './auth.js';
import {
  BANNER_COLORS,
  BANNER_COLOR_IDS,
  LIKE_SYLLABLES,
  NAND_TERRITORIES,
  NAND_TERRITORIES_BY_ID,
  ACTION_CARD_DEFS,
  buildShuffledActionDeck,
  evaluateActionCard,
  previewArcherVolley,
  resolveMeleeAndDestruction
} from './archers-nand-data.js';

let user, userDoc, db, fb;
let claseId = null;
let claseNombre = '';
let isTeacherPreview = false;
let backUrl = 'juegos.html';

let soundEnabled = true;
let audioCtx = null;

// Modo de partida y sincronización online
let matchMode = null;       // 'online' | 'local' | 'ai'
let myRole = 'archers';     // En 'online' o 'ai': 'archers' | 'orcs'
let onlineDuelId = null;
let onlineUnsub = null;
let endModalShownForMatch = false;

// Estado serializable de la partida (sincronizado 1:1 en Firestore cuando matchMode === 'online')
let state = null;

// Estado local efímero de interacción de UI (carta seleccionada, parámetros, modo mover)
let ui = {
  selectedCardUid: null,
  params: { color1: null, color2: null, count: null, syllable: null, territoryId: null, orcChosenTargets: null },
  moveMode: false,
  moveCardUid: null,
  moveSourceTid: null
};

// Coordenadas de los 7 hexágonos en SVG 920x690 (flat-top hex flower)
const HEX_R = 96;
const HEX_CX = 460;
const HEX_CY = 415;
const HEX_POSITIONS = computeHexPositions();

function computeHexPositions() {
  const pos = {};
  const dx = HEX_R * 1.56;
  const dy = HEX_R * Math.sqrt(3) * 1.04;
  for (const t of NAND_TERRITORIES) {
    pos[t.id] = {
      x: HEX_CX + dx * t.q,
      y: HEX_CY + dy * (t.r + t.q / 2)
    };
  }
  return pos;
}

function hexPolygonPoints(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i);
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

// =========================================================================
// AUDIO SINTETIZADO
// =========================================================================
function playSfx(type) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    const tone = (f, dur, w = 'triangle', v = 0.06, d = 0, ef = null) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = w;
      o.connect(g);
      g.connect(audioCtx.destination);
      o.frequency.setValueAtTime(f, now + d);
      if (ef) o.frequency.exponentialRampToValueAtTime(ef, now + d + dur);
      g.gain.setValueAtTime(v, now + d);
      g.gain.exponentialRampToValueAtTime(0.001, now + d + dur);
      o.start(now + d);
      o.stop(now + d + dur + 0.01);
    };
    if (type === 'arrow') {
      tone(980, 0.14, 'sawtooth', 0.05, 0, 320);
      tone(740, 0.12, 'triangle', 0.05, 0.08, 280);
    } else if (type === 'orc') {
      tone(160, 0.2, 'sawtooth', 0.07, 0, 95);
    } else if (type === 'shield') {
      tone(520, 0.1, 'triangle', 0.06, 0, 680);
    } else if (type === 'destroy') {
      tone(180, 0.35, 'sawtooth', 0.09, 0, 48);
    } else if (type === 'win') {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.08, i * 0.09));
    }
  } catch (_) {}
}

// =========================================================================
// CREACIÓN DE ESTADO INICIAL DE PARTIDA
// =========================================================================
function createInitialMatchState({ maxRounds = 10, archersName = 'Arqueras', orcsName = 'Horda Orca' } = {}) {
  const deck = buildShuffledActionDeck();
  const archersHand = deck.splice(0, 4);
  const orcsHand = deck.splice(0, 4);

  const board = {};
  for (const t of NAND_TERRITORIES) {
    board[t.id] = { orcs: 0, warriors: 0, destroyed: false };
  }
  // 3 guerreros iniciales en puntos estratégicos del Valle de Nand
  board.klifdalholm.warriors = 2;
  board.stenvik.warriors = 1;

  return {
    round: 1,
    maxRounds,
    phase: 'deploy_warrior', // 'deploy_warrior' | 'orc_turn' | 'archers_turn' | 'finished'
    archersActionsLeft: 2,
    arrowsLeft: 50,
    maxArrows: 50,
    board,
    deck,
    discard: [],
    archersHand,
    orcsHand,
    archersName,
    orcsName,
    winner: null,            // 'archers' | 'orcs' | null
    stats: {
      orcsKilled: 0,
      arrowsSpent: 0,
      sqlCardsPlayed: 0,
      cleanVolleys: 0,
      friendlyFire: 0
    },
    lastSql: 'SELECT nombre FROM Valle_Nand WHERE estado = \'intacto\';',
    lastVolleyTargets: [],
    log: [
      { text: '⛰️ El Valle de Nand se prepara para el asedio (50 flechas finitas, sin recarga). ¡Despliega tu primer guerrero!', kind: 'archers' }
    ]
  };
}

function drawCardsInto(st, handArr, targetSize = 4) {
  while (handArr.length < targetSize) {
    if (st.deck.length === 0) {
      if (st.discard.length === 0) break;
      // Barajar descarte de nuevo
      st.deck = st.discard.splice(0);
      for (let i = st.deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [st.deck[i], st.deck[j]] = [st.deck[j], st.deck[i]];
      }
    }
    const card = st.deck.pop();
    if (card) handArr.push(card);
  }
}

function getWaveSize(round, maxRounds = 10) {
  // Reglamento oficial: 6 rondas de hasta 3 orcos y 4 rondas finales de hasta 4 orcos
  const threshold = Math.ceil(maxRounds * 0.6);
  return round <= threshold ? 3 : 4;
}

function getDestroyedIds(st) {
  return NAND_TERRITORIES.filter(t => st.board[t.id]?.destroyed).map(t => t.id);
}

function getActiveRoleForPhase(phase) {
  if (phase === 'orc_turn') return 'orcs';
  if (phase === 'deploy_warrior' || phase === 'archers_turn') return 'archers';
  return null;
}

function canLocalUserAct() {
  if (!state || state.phase === 'finished') return false;
  const active = getActiveRoleForPhase(state.phase);
  if (matchMode === 'local') return true;
  return active === myRole;
}

// =========================================================================
// INICIALIZACIÓN DE PÁGINA
// =========================================================================
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const authCtx = await initTaskPage();
    if (!authCtx) return;
    ({ user, userDoc, db, fb } = authCtx);

    const params = new URLSearchParams(window.location.search);
    claseId = params.get('claseId') || userDoc.claseId || null;
    claseNombre = params.get('cName') || '';
    const isStaff = ['docente', 'admin'].includes(userDoc.rol);

    backUrl = getGameBackUrl(userDoc, claseId, claseNombre);
    document.getElementById('btn-volver-clase')?.addEventListener('click', () => { window.location.href = backUrl; });
    const disBack = document.getElementById('btn-disabled-back');
    if (disBack) disBack.href = backUrl;

    let gameEnabled = false;
    if (claseId) {
      const snap = await fb.getDoc(fb.doc(db, 'clases', claseId));
      if (snap.exists()) {
        const cData = snap.data();
        if (!claseNombre && cData.nombre) claseNombre = cData.nombre;
        gameEnabled = Boolean(cData.juegosActivos?.archers_nand);
      }
    }

    if (!gameEnabled && !isStaff) {
      document.getElementById('nand-loading').classList.add('d-none');
      document.getElementById('nand-disabled-alert').classList.remove('d-none');
      return;
    }

    isTeacherPreview = isStaff && !gameEnabled;
    if (isTeacherPreview) {
      document.getElementById('nand-preview-badge')?.classList.remove('d-none');
    }

    renderSetupReferenceTable();
    bindEvents();

    document.getElementById('nand-loading').classList.add('d-none');

    const urlDuelId = params.get('duelId');
    if (urlDuelId) {
      await attachToOnlineDuel(urlDuelId);
    } else {
      showScreen('setup');
      await loadOpenClassDuels();
    }
  } catch (err) {
    console.error('[archers-nand] Error inicializando:', err);
    const loadEl = document.getElementById('nand-loading');
    if (loadEl) {
      loadEl.innerHTML = `<div class="alert alert-danger mx-auto" style="max-width:560px;">Error cargando Archers of Nand: ${escapeHtml(err.message)}</div>`;
    }
  }
});

function showScreen(name) {
  ['setup', 'online-lobby', 'play'].forEach(v => {
    document.getElementById(`view-${v}`)?.classList.toggle('d-none', v !== name);
  });
}

function renderSetupReferenceTable() {
  const tbody = document.getElementById('setup-valley-table');
  if (!tbody) return;
  tbody.innerHTML = NAND_TERRITORIES.map(t => `
    <tr>
      <td class="fw-bold text-warning">${escapeHtml(t.nombre)} <span class="text-secondary fw-normal">(${escapeHtml(t.subtitulo)})</span></td>
      <td class="text-center">${t.banners.includes('rojo') ? '🔴 1' : '<span class="opacity-25">0</span>'}</td>
      <td class="text-center">${t.banners.includes('azul') ? '🔵 1' : '<span class="opacity-25">0</span>'}</td>
      <td class="text-center">${t.banners.includes('amarillo') ? '🟡 1' : '<span class="opacity-25">0</span>'}</td>
      <td class="text-center fw-bold">${t.banners.length}</td>
    </tr>
  `).join('');
}

function bindEvents() {
  document.getElementById('btn-sound-toggle')?.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    const ic = document.getElementById('icon-sound');
    if (ic) ic.className = soundEnabled ? 'fas fa-volume-up' : 'fas fa-volume-mute';
  });

  document.getElementById('btn-start-local-duel')?.addEventListener('click', () => {
    const rounds = Number(document.getElementById('select-local-rounds')?.value || 8);
    startLocalMatch(rounds);
  });

  document.getElementById('btn-start-ai-duel')?.addEventListener('click', () => {
    const role = document.querySelector('input[name="aiRole"]:checked')?.value || 'archers';
    startAiMatch(role);
  });

  document.getElementById('btn-create-online-duel')?.addEventListener('click', createOnlineDuel);
  document.getElementById('btn-join-online-duel')?.addEventListener('click', () => {
    joinOnlineDuelByCode(document.getElementById('input-duel-code')?.value || '');
  });
  document.getElementById('input-duel-code')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      joinOnlineDuelByCode(e.target.value);
    }
  });

  document.getElementById('btn-copy-duel-code')?.addEventListener('click', async () => {
    const code = document.getElementById('lobby-duel-code')?.textContent?.replace(/\s+/g, '');
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      showToast('📋', `Código ${code} copiado`, 'success');
    } catch (_) {}
  });

  document.getElementById('btn-cancel-online-duel')?.addEventListener('click', async () => {
    if (onlineDuelId) {
      try { await fb.deleteDoc(fb.doc(db, 'archers_nand_duels', onlineDuelId)); } catch (_) {}
    }
    exitToSetup();
  });

  document.getElementById('btn-exit-match')?.addEventListener('click', () => {
    if (state && state.phase !== 'finished') {
      if (!confirm('¿Seguro que quieres abandonar el duelo actual?')) return;
    }
    exitToSetup();
  });

  document.getElementById('btn-cancel-card')?.addEventListener('click', () => {
    resetUiSelection();
    renderAll();
  });

  document.getElementById('btn-execute-card')?.addEventListener('click', handleConfirmCardAction);
  document.getElementById('btn-discard-selected-card')?.addEventListener('click', () => {
    if (ui.selectedCardUid) handleDiscardOnlyAction(ui.selectedCardUid);
  });

  document.getElementById('btn-toggle-move-mode')?.addEventListener('click', () => {
    resetUiSelection();
    ui.moveMode = true;
    renderAll();
  });

  document.getElementById('btn-cancel-move')?.addEventListener('click', () => {
    resetUiSelection();
    renderAll();
  });

  document.getElementById('btn-end-back')?.addEventListener('click', () => {
    window.location.href = backUrl;
  });

  document.getElementById('btn-end-replay')?.addEventListener('click', () => {
    bootstrap.Modal.getInstance(document.getElementById('modalNandEnd'))?.hide();
    exitToSetup();
  });
}

function resetUiSelection() {
  ui = {
    selectedCardUid: null,
    params: { color1: null, color2: null, count: null, syllable: null, territoryId: null, orcChosenTargets: null },
    moveMode: false,
    moveCardUid: null,
    moveSourceTid: null
  };
}

function exitToSetup() {
  if (onlineUnsub) { onlineUnsub(); onlineUnsub = null; }
  onlineDuelId = null;
  matchMode = null;
  state = null;
  endModalShownForMatch = false;
  resetUiSelection();
  const url = new URL(window.location.href);
  url.searchParams.delete('duelId');
  window.history.replaceState({}, '', url.toString());
  showScreen('setup');
  loadOpenClassDuels();
}

// =========================================================================
// INICIO DE MODOS: LOCAL, IA Y ONLINE 1 vs 1
// =========================================================================
function startLocalMatch(maxRounds = 8) {
  matchMode = 'local';
  myRole = 'archers';
  endModalShownForMatch = false;
  resetUiSelection();
  state = createInitialMatchState({
    maxRounds,
    archersName: 'Jugador 1 (Arqueras)',
    orcsName: 'Jugador 2 (Horda Orca)'
  });
  showScreen('play');
  renderAll();
}

function startAiMatch(chosenRole = 'archers') {
  matchMode = 'ai';
  myRole = chosenRole;
  endModalShownForMatch = false;
  resetUiSelection();
  const meName = userDoc.nombre || user.email.split('@')[0];
  state = createInitialMatchState({
    maxRounds: 10,
    archersName: chosenRole === 'archers' ? `${meName} (Tú)` : 'Arqueras IA',
    orcsName: chosenRole === 'orcs' ? `${meName} (Tú)` : 'Horda Orca IA'
  });
  showScreen('play');
  renderAll();
  maybeTriggerAiTurn();
}

async function loadOpenClassDuels() {
  const wrap = document.getElementById('setup-open-duels');
  if (!wrap || !claseId) return;
  wrap.classList.add('d-none');
  try {
    const q = fb.query(fb.collection(db, 'archers_nand_duels'), fb.where('claseId', '==', claseId));
    const snap = await fb.getDocs(q);
    const waiting = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.estado === 'waiting' && data.hostUid !== user.uid) {
        waiting.push({ id: d.id, ...data });
      }
    });
    if (waiting.length === 0) return;

    wrap.innerHTML = waiting.slice(0, 2).map(d => {
      const rivalRole = d.archersUid ? '👹 Unirse como Orcos' : '🏹 Unirse como Arqueras';
      return `
        <button type="button" class="btn btn-xs btn-outline-info w-100 d-flex justify-content-between align-items-center mb-1" data-join-code="${d.code}">
          <span>⚔️ ${escapeHtml(d.hostName || 'Rival')} (${formatCode(d.code)})</span>
          <span class="badge bg-info text-dark">${rivalRole}</span>
        </button>
      `;
    }).join('');
    wrap.classList.remove('d-none');
    wrap.querySelectorAll('[data-join-code]').forEach(btn => {
      btn.addEventListener('click', () => joinOnlineDuelByCode(btn.dataset.joinCode));
    });
  } catch (_) {}
}

function formatCode(raw) {
  const clean = String(raw || '').replace(/\D+/g, '');
  return clean.length === 6 ? `${clean.slice(0, 3)} ${clean.slice(3)}` : clean;
}

async function createOnlineDuel() {
  const chosenRole = document.querySelector('input[name="onlineRole"]:checked')?.value || 'archers';
  const myName = userDoc.nombre || user.email.split('@')[0];
  const code = String(Math.floor(100000 + Math.random() * 900000));

  try {
    const initState = createInitialMatchState({
      maxRounds: 10,
      archersName: chosenRole === 'archers' ? myName : 'Esperando...',
      orcsName: chosenRole === 'orcs' ? myName : 'Esperando...'
    });

    const ref = await fb.addDoc(fb.collection(db, 'archers_nand_duels'), {
      code,
      claseId: claseId || null,
      hostUid: user.uid,
      hostName: myName,
      archersUid: chosenRole === 'archers' ? user.uid : null,
      archersName: chosenRole === 'archers' ? myName : null,
      orcsUid: chosenRole === 'orcs' ? user.uid : null,
      orcsName: chosenRole === 'orcs' ? myName : null,
      estado: 'waiting', // 'waiting' | 'playing' | 'finished'
      state: initState,
      createdAt: fb.serverTimestamp(),
      createdAtMs: Date.now()
    });

    await attachToOnlineDuel(ref.id);
  } catch (err) {
    console.error('[archers-nand] Error creando duelo online:', err);
    showToast('❌', `No se pudo crear el duelo online: ${err.message}`, 'error');
  }
}

async function joinOnlineDuelByCode(rawCode) {
  const clean = String(rawCode || '').replace(/\D+/g, '');
  if (clean.length !== 6) {
    showToast('⚠️', 'Introduce un código válido de 6 dígitos.', 'warning');
    return;
  }

  try {
    const q = fb.query(fb.collection(db, 'archers_nand_duels'), fb.where('code', '==', clean));
    const snap = await fb.getDocs(q);
    const docs = [];
    snap.forEach(d => docs.push({ id: d.id, ...d.data() }));
    const duel = docs.find(d => d.estado === 'waiting') || docs.find(d => d.archersUid === user.uid || d.orcsUid === user.uid);

    if (!duel) {
      showToast('⚠️', `No se encontró ninguna sala abierta con el código ${formatCode(clean)}.`, 'warning');
      return;
    }

    const myName = userDoc.nombre || user.email.split('@')[0];
    if (duel.estado === 'waiting' && duel.archersUid !== user.uid && duel.orcsUid !== user.uid) {
      const nextState = { ...duel.state };
      const updatePayload = { estado: 'playing', startedAtMs: Date.now() };
      if (!duel.archersUid) {
        updatePayload.archersUid = user.uid;
        updatePayload.archersName = myName;
        nextState.archersName = myName;
      } else {
        updatePayload.orcsUid = user.uid;
        updatePayload.orcsName = myName;
        nextState.orcsName = myName;
      }
      updatePayload.state = nextState;
      await fb.updateDoc(fb.doc(db, 'archers_nand_duels', duel.id), updatePayload);
    }

    await attachToOnlineDuel(duel.id);
  } catch (err) {
    console.error('[archers-nand] Error uniéndose al duelo:', err);
    showToast('❌', `Error uniéndose a la sala: ${err.message}`, 'error');
  }
}

async function attachToOnlineDuel(duelId) {
  if (onlineUnsub) { onlineUnsub(); onlineUnsub = null; }
  matchMode = 'online';
  onlineDuelId = duelId;
  endModalShownForMatch = false;

  const url = new URL(window.location.href);
  url.searchParams.set('duelId', duelId);
  window.history.replaceState({}, '', url.toString());

  const ref = fb.doc(db, 'archers_nand_duels', duelId);
  onlineUnsub = fb.onSnapshot(ref, (snap) => {
    if (!snap.exists()) {
      showToast('ℹ️', 'La sala de duelo fue cancelada.', 'info');
      exitToSetup();
      return;
    }
    const d = snap.data();
    myRole = d.archersUid === user.uid ? 'archers' : (d.orcsUid === user.uid ? 'orcs' : 'spectator');
    state = d.state;

    if (d.estado === 'waiting') {
      showScreen('online-lobby');
      setText('lobby-duel-code', formatCode(d.code));
      const seatsEl = document.getElementById('lobby-seats');
      if (seatsEl) {
        seatsEl.innerHTML = `
          <div class="p-3 rounded border ${d.archersUid ? 'border-info' : 'border-secondary'} bg-black bg-opacity-50" style="min-width:170px;">
            <div class="fs-3">🏹</div>
            <div class="fw-bold text-info">Arqueras</div>
            <div class="small ${d.archersUid ? 'text-light' : 'text-secondary'}">${escapeHtml(d.archersName || 'Esperando...')}</div>
          </div>
          <div class="p-3 rounded border ${d.orcsUid ? 'border-danger' : 'border-secondary'} bg-black bg-opacity-50" style="min-width:170px;">
            <div class="fs-3">👹</div>
            <div class="fw-bold text-danger">Horda Orca</div>
            <div class="small ${d.orcsUid ? 'text-light' : 'text-secondary'}">${escapeHtml(d.orcsName || 'Esperando...')}</div>
          </div>
        `;
      }
      return;
    }

    showScreen('play');
    document.getElementById('hud-online-code-pill')?.classList.remove('d-none');
    setText('hud-online-code', formatCode(d.code));
    resetUiSelection();
    renderAll();

    if (state.phase === 'finished' && !endModalShownForMatch) {
      endModalShownForMatch = true;
      handleMatchFinished();
    }
  });
}

async function commitStateUpdate() {
  if (matchMode === 'online' && onlineDuelId) {
    try {
      await fb.updateDoc(fb.doc(db, 'archers_nand_duels', onlineDuelId), {
        estado: state.phase === 'finished' ? 'finished' : 'playing',
        state,
        updatedAtMs: Date.now()
      });
    } catch (err) {
      console.error('[archers-nand] Error sincronizando turno online:', err);
      showToast('⚠️', 'Error sincronizando turno en red.', 'warning');
    }
  } else {
    renderAll();
    if (state.phase === 'finished' && !endModalShownForMatch) {
      endModalShownForMatch = true;
      await handleMatchFinished();
    } else if (matchMode === 'ai') {
      maybeTriggerAiTurn();
    }
  }
}

// =========================================================================
// MOTOR DE ACCIONES DEL JUEGO
// =========================================================================
function addChronicle(text, kind = 'archers') {
  state.log.unshift({ text, kind });
  if (state.log.length > 24) state.log.length = 24;
}

async function handleHexClick(tid) {
  if (!state || !canLocalUserAct()) return;
  const cell = state.board[tid];
  if (!cell || cell.destroyed) return;

  // 1. Fase de despliegue de +1 Guerrero (inicio de ronda)
  if (state.phase === 'deploy_warrior') {
    cell.warriors += 1;
    playSfx('shield');
    const tName = NAND_TERRITORIES_BY_ID[tid].nombre;
    addChronicle(`🛡️ Ronda ${state.round}: Las Arqueras despliegan +1 guerrero en ${tName}.`, 'archers');
    state.phase = 'orc_turn';
    resetUiSelection();
    await commitStateUpdate();
    return;
  }

  // 2. Modo Mover Guerrero (descartando carta de Arqueras)
  if (state.phase === 'archers_turn' && ui.moveMode) {
    if (!ui.moveCardUid) {
      showToast('🃏', 'Primero elige qué carta de tu mano vas a descartar para mover.', 'info');
      return;
    }
    if (!ui.moveSourceTid) {
      if (cell.warriors <= 0) {
        showToast('⚠️', 'Ese territorio no tiene guerreros para mover.', 'warning');
        return;
      }
      ui.moveSourceTid = tid;
      renderAll();
      return;
    }
    if (ui.moveSourceTid === tid) {
      ui.moveSourceTid = null;
      renderAll();
      return;
    }
    const src = NAND_TERRITORIES_BY_ID[ui.moveSourceTid];
    if (!src.neighbors.includes(tid)) {
      showToast('⚠️', 'Solo puedes mover a un territorio adyacente intacto.', 'warning');
      return;
    }

    // Ejecutar movimiento + descartar carta
    state.board[ui.moveSourceTid].warriors -= 1;
    state.board[tid].warriors += 1;
    discardCardFromHand(state.archersHand, ui.moveCardUid);
    playSfx('shield');
    addChronicle(`🚶 Descarte táctico: 1 guerrero se desplaza de ${src.nombre} a ${NAND_TERRITORIES_BY_ID[tid].nombre}.`, 'archers');
    resetUiSelection();
    await advanceAfterArcherAction();
    return;
  }

  // 3. Si tiene seleccionada una carta BENGALA, hacer clic en el mapa selecciona ese territorio
  const activeCard = getSelectedCardObj();
  if (activeCard && activeCard.type === 'BENGALA') {
    ui.params.territoryId = tid;
    renderAll();
  }
}

function getActiveHand() {
  if (!state) return [];
  if (state.phase === 'orc_turn') return state.orcsHand;
  if (state.phase === 'archers_turn') return state.archersHand;
  return [];
}

function getSelectedCardObj() {
  if (!ui.selectedCardUid) return null;
  return getActiveHand().find(c => c.uid === ui.selectedCardUid) || null;
}

function discardCardFromHand(handArr, uid) {
  const idx = handArr.findIndex(c => c.uid === uid);
  if (idx >= 0) {
    const [removed] = handArr.splice(idx, 1);
    state.discard.push(removed);
  }
}

async function handleConfirmCardAction() {
  if (!state || !canLocalUserAct()) return;
  const card = getSelectedCardObj();
  if (!card) return;

  const destroyed = getDestroyedIds(state);
  const evalRes = evaluateActionCard(card.type, ui.params, destroyed);
  if (!evalRes.valid || evalRes.territoryIds.length === 0) {
    showToast('⚠️', evalRes.error || 'Tu consulta no selecciona ningún territorio intacto.', 'warning');
    return;
  }

  // --- TURNO DE LA HORDA ORCA ---
  if (state.phase === 'orc_turn') {
    const waveSize = getWaveSize(state.round, state.maxRounds);
    let targets = [...evalRes.territoryIds];
    if (targets.length > waveSize && Array.isArray(ui.params.orcChosenTargets) && ui.params.orcChosenTargets.length === waveSize) {
      targets = [...ui.params.orcChosenTargets];
    } else if (targets.length > waveSize) {
      targets = targets.slice(0, waveSize);
    }

    // Regla oficial equilibrada: 1 orco en cada territorio seleccionado por la consulta (hasta el tope de la oleada)
    const placedCounts = {};
    for (const tid of targets) {
      state.board[tid].orcs += 1;
      placedCounts[tid] = (placedCounts[tid] || 0) + 1;
    }

    discardCardFromHand(state.orcsHand, card.uid);
    drawCardsInto(state, state.orcsHand, 4);
    state.lastSql = evalRes.sqlPreview;
    state.stats.sqlCardsPlayed++;
    playSfx('orc');

    const summary = Object.entries(placedCounts)
      .map(([id, n]) => `+${n}👹 en ${NAND_TERRITORIES_BY_ID[id].nombre}`)
      .join(', ');
    addChronicle(`👹 Horda (${card.type}): ${summary}.`, 'orcs');

    state.phase = 'archers_turn';
    state.archersActionsLeft = 2;
    resetUiSelection();
    await commitStateUpdate();
    return;
  }

  // --- TURNO DE LAS ARQUERAS ---
  if (state.phase === 'archers_turn') {
    const preview = previewArcherVolley(evalRes.territoryIds, state.board);
    if (preview.totalArrows > state.arrowsLeft) {
      showToast('🏹', `Necesitas ${preview.totalArrows} flechas y solo te quedan ${state.arrowsLeft}.`, 'warning');
      return;
    }

    state.arrowsLeft -= preview.totalArrows;
    state.stats.arrowsSpent += preview.totalArrows;
    state.stats.orcsKilled += preview.orcsKilled;
    state.stats.sqlCardsPlayed++;
    if (preview.warriorsLost > 0) state.stats.friendlyFire += preview.warriorsLost;
    if (preview.orcsKilled > 0 && preview.warriorsLost === 0 && preview.breakdown.every(b => b.outcome === 'clean')) {
      state.stats.cleanVolleys++;
    }

    for (const item of preview.breakdown) {
      state.board[item.tid].orcs = Math.max(0, state.board[item.tid].orcs - item.dOrcs);
      state.board[item.tid].warriors = Math.max(0, state.board[item.tid].warriors - item.dWarriors);
    }

    discardCardFromHand(state.archersHand, card.uid);
    state.lastSql = evalRes.sqlPreview;
    state.lastVolleyTargets = [...evalRes.territoryIds];
    playSfx('arrow');
    animateArrowVolley(evalRes.territoryIds);

    const ffTxt = preview.warriorsLost > 0 ? ` · ⚠️ ${preview.warriorsLost} fuego amigo` : '';
    addChronicle(`🏹 Arqueras (${card.type}): -${preview.totalArrows} flechas → ${preview.orcsKilled} orco(s) abatido(s)${ffTxt}.`, 'archers');

    resetUiSelection();
    await advanceAfterArcherAction();
  }
}

async function handleDiscardOnlyAction(cardUid) {
  if (!state || state.phase !== 'archers_turn' || !canLocalUserAct()) return;
  const card = state.archersHand.find(c => c.uid === cardUid);
  if (!card) return;
  discardCardFromHand(state.archersHand, cardUid);
  addChronicle(`🃏 Las Arqueras descartan la carta ${card.type} sin disparar.`, 'archers');
  resetUiSelection();
  await advanceAfterArcherAction();
}

async function advanceAfterArcherAction() {
  state.archersActionsLeft -= 1;
  if (state.archersActionsLeft > 0) {
    await commitStateUpdate();
    return;
  }

  // Fin del turno de Arqueras -> reponer mano a 4 y resolver Cuerpo a Cuerpo + Destrucción
  drawCardsInto(state, state.archersHand, 4);
  const res = resolveMeleeAndDestruction(state.board);
  state.board = res.nextBoard;
  state.stats.orcsKilled += res.events.filter(e => e.type === 'melee').reduce((a, e) => a + e.orcsKilled, 0);

  for (const ev of res.events) {
    if (ev.type === 'melee') {
      addChronicle(`⚔️ Cuerpo a cuerpo en ${ev.nombre}: caen ${ev.orcsKilled} orco(s) y ${ev.warriorsLost} guerrero(s).`, 'melee');
    } else if (ev.type === 'destroyed') {
      playSfx('destroy');
      addChronicle(`🔥 ¡${ev.nombre} ha sido DESTRUIDO por la horda (4+ orcos)!`, 'destroy');
    }
  }

  // Comprobar condiciones de victoria / derrota
  if (res.destroyedCount >= 4) {
    state.phase = 'finished';
    state.winner = 'orcs';
    addChronicle('👹 ¡4 territorios destruidos! La Horda Orca conquista el Valle de Nand.', 'destroy');
    await commitStateUpdate();
    return;
  }

  if (state.round >= state.maxRounds) {
    state.phase = 'finished';
    state.winner = 'archers';
    addChronicle('🏆 ¡El asedio ha terminado! Las Arqueras de Nand salvan el Valle.', 'archers');
    await commitStateUpdate();
    return;
  }

  // Siguiente ronda
  state.round += 1;
  state.phase = 'deploy_warrior';
  state.archersActionsLeft = 2;
  await commitStateUpdate();
}

// =========================================================================
// IA TÁCTICA PARA EL MODO 1 vs IA (TANTO HORDA IA COMO ARQUERAS IA)
// =========================================================================
function maybeTriggerAiTurn() {
  if (matchMode !== 'ai' || !state || state.phase === 'finished') return;
  const active = getActiveRoleForPhase(state.phase);
  if (active === myRole) return;

  setTimeout(() => runAiStep(), 850);
}

function enumerateCardOptions(cardType, destroyed) {
  const options = [];
  if (cardType === 'AND' || cardType === 'OR' || cardType === 'XOR') {
    for (let i = 0; i < BANNER_COLOR_IDS.length; i++) {
      for (let j = i + 1; j < BANNER_COLOR_IDS.length; j++) {
        const params = { color1: BANNER_COLOR_IDS[i], color2: BANNER_COLOR_IDS[j] };
        const ev = evaluateActionCard(cardType, params, destroyed);
        if (ev.valid && ev.territoryIds.length > 0) options.push({ params, ev });
      }
    }
  } else if (cardType === 'NOT') {
    for (const c of BANNER_COLOR_IDS) {
      const params = { color1: c };
      const ev = evaluateActionCard(cardType, params, destroyed);
      if (ev.valid && ev.territoryIds.length > 0) options.push({ params, ev });
    }
  } else if (cardType === 'COUNT') {
    for (const n of [1, 2, 3]) {
      const params = { count: n };
      const ev = evaluateActionCard(cardType, params, destroyed);
      if (ev.valid && ev.territoryIds.length > 0) options.push({ params, ev });
    }
  } else if (cardType === 'LIKE') {
    for (const syl of LIKE_SYLLABLES) {
      const params = { syllable: syl };
      const ev = evaluateActionCard(cardType, params, destroyed);
      if (ev.valid && ev.territoryIds.length > 0) options.push({ params, ev });
    }
  } else if (cardType === 'BENGALA') {
    for (const t of NAND_TERRITORIES) {
      if (destroyed.includes(t.id)) continue;
      const params = { territoryId: t.id };
      const ev = evaluateActionCard(cardType, params, destroyed);
      if (ev.valid) options.push({ params, ev });
    }
  }
  return options;
}

async function runAiStep() {
  if (matchMode !== 'ai' || !state || state.phase === 'finished') return;
  const destroyed = getDestroyedIds(state);

  // IA jugando como Arqueras: desplegar guerrero en el territorio con más peligro
  if (state.phase === 'deploy_warrior' && myRole === 'orcs') {
    const alive = NAND_TERRITORIES.filter(t => !destroyed.includes(t.id));
    alive.sort((a, b) => {
      const sa = state.board[a.id].orcs * 3 - state.board[a.id].warriors;
      const sb = state.board[b.id].orcs * 3 - state.board[b.id].warriors;
      return sb - sa;
    });
    const pick = alive[0];
    if (pick) {
      state.board[pick.id].warriors += 1;
      playSfx('shield');
      addChronicle(`🤖 Arqueras IA despliegan +1 guerrero en ${pick.nombre}.`, 'archers');
    }
    state.phase = 'orc_turn';
    await commitStateUpdate();
    return;
  }

  // IA jugando como Horda Orca (coloca 1 orco por cada territorio seleccionado, hasta waveSize)
  if (state.phase === 'orc_turn' && myRole === 'archers') {
    const waveSize = getWaveSize(state.round, state.maxRounds);
    let best = null;
    for (const card of state.orcsHand) {
      const opts = enumerateCardOptions(card.type, destroyed);
      for (const opt of opts) {
        const sortedTids = [...opt.ev.territoryIds].sort((a, b) => {
          const sa = state.board[a].orcs * 5 - state.board[a].warriors * 2;
          const sb = state.board[b].orcs * 5 - state.board[b].warriors * 2;
          return sb - sa;
        });
        const chosen = sortedTids.slice(0, waveSize);
        let score = chosen.length * 4;
        for (const id of chosen) {
          const c = state.board[id];
          score += c.orcs * 3 - c.warriors * 1.5 + (c.orcs + 1 >= 4 ? 12 : 0);
        }
        score += Math.random() * 2;
        if (!best || score > best.score) {
          best = { card, opt, chosen, score };
        }
      }
    }

    if (best) {
      const placedCounts = {};
      for (const tid of best.chosen) {
        state.board[tid].orcs += 1;
        placedCounts[tid] = (placedCounts[tid] || 0) + 1;
      }
      discardCardFromHand(state.orcsHand, best.card.uid);
      drawCardsInto(state, state.orcsHand, 4);
      state.lastSql = best.opt.ev.sqlPreview;
      playSfx('orc');
      const summary = Object.entries(placedCounts)
        .map(([id, n]) => `+${n}👹 en ${NAND_TERRITORIES_BY_ID[id].nombre}`)
        .join(', ');
      addChronicle(`👹 Horda IA (${best.card.type}): ${summary}.`, 'orcs');
    }

    state.phase = 'archers_turn';
    state.archersActionsLeft = 2;
    await commitStateUpdate();
    return;
  }

  // IA jugando como Arqueras (acciones de disparo)
  if (state.phase === 'archers_turn' && myRole === 'orcs') {
    let best = null;
    for (const card of state.archersHand) {
      const opts = enumerateCardOptions(card.type, destroyed);
      for (const opt of opts) {
        const prev = previewArcherVolley(opt.ev.territoryIds, state.board);
        if (prev.totalArrows > state.arrowsLeft || prev.orcsKilled === 0) continue;
        // Valorar bajas de orcos (especialmente en hexágonos con >=3 orcos) y penalizar coste/fuego amigo
        let dangerSaved = 0;
        for (const b of prev.breakdown) {
          if (b.dOrcs > 0 && state.board[b.tid].orcs >= 4) dangerSaved += 10;
          else if (b.dOrcs > 0 && state.board[b.tid].orcs === 3) dangerSaved += 5;
        }
        const score = prev.orcsKilled * 10 + dangerSaved - prev.totalArrows * 2.5 - prev.warriorsLost * 9;
        if (!best || score > best.score) best = { card, opt, prev, score };
      }
    }

    if (best && best.score > 0) {
      state.arrowsLeft -= best.prev.totalArrows;
      for (const item of best.prev.breakdown) {
        state.board[item.tid].orcs = Math.max(0, state.board[item.tid].orcs - item.dOrcs);
        state.board[item.tid].warriors = Math.max(0, state.board[item.tid].warriors - item.dWarriors);
      }
      discardCardFromHand(state.archersHand, best.card.uid);
      state.lastSql = best.opt.ev.sqlPreview;
      playSfx('arrow');
      animateArrowVolley(best.opt.ev.territoryIds);
      addChronicle(`🏹 Arqueras IA (${best.card.type}): -${best.prev.totalArrows} flechas → ${best.prev.orcsKilled} orco(s) abatido(s).`, 'archers');
    } else if (state.archersHand.length > 0) {
      const disc = state.archersHand[0];
      discardCardFromHand(state.archersHand, disc.uid);
      addChronicle(`🤖 Arqueras IA reservan flechas descartando ${disc.type}.`, 'archers');
    }

    await advanceAfterArcherAction();
  }
}

// =========================================================================
// FIN DE PARTIDA, XP Y MEDALLAS
// =========================================================================
async function handleMatchFinished() {
  playSfx('win');
  const destroyedCnt = getDestroyedIds(state).length;
  const archersWon = state.winner === 'archers';
  const iWon = matchMode === 'local' ? true : (state.winner === myRole);

  setText('end-icon', archersWon ? '🏹🏆' : '👹🔥');
  setText('end-title', archersWon ? '¡Victoria de las Arqueras de Nand!' : '¡La Horda Orca conquista el Valle!');
  setText('end-subtitle', archersWon
    ? `El Valle de Nand resistió las ${state.maxRounds} rondas con solo ${destroyedCnt} territorio(s) caído(s).`
    : `Los orcos arrasaron ${destroyedCnt} de los 7 territorios del Valle de Nand en la ronda ${state.round}.`
  );
  setText('end-rounds', `${state.round}/${state.maxRounds}`);
  setText('end-destroyed', `${destroyedCnt}/7`);
  setText('end-arrows', String(state.arrowsLeft));

  if (iWon && typeof window.confetti === 'function') {
    window.confetti({ particleCount: 110, spread: 80, origin: { y: 0.55 } });
  }

  const xpBox = document.getElementById('end-xp-box');
  const medalsBox = document.getElementById('end-medals-box');
  xpBox?.classList.add('d-none');
  medalsBox?.classList.add('d-none');

  if (!isTeacherPreview && myRole !== 'spectator') {
    try {
      const prevStats = userDoc?.archersNandStats || {
        partidas: 0, victorias: 0, victoriasArqueras: 0, victoriasOrcos: 0, duelosOnlineGanados: 0, disparosLimpios: 0
      };
      const xpGained = matchMode === 'online'
        ? (iWon ? 75 : 20)
        : (matchMode === 'ai' ? (iWon ? 45 : 15) : 20);

      const nextStats = {
        partidas: Number(prevStats.partidas || 0) + 1,
        victorias: Number(prevStats.victorias || 0) + (iWon ? 1 : 0),
        victoriasArqueras: Number(prevStats.victoriasArqueras || 0) + (iWon && archersWon ? 1 : 0),
        victoriasOrcos: Number(prevStats.victoriasOrcos || 0) + (iWon && !archersWon ? 1 : 0),
        duelosOnlineGanados: Number(prevStats.duelosOnlineGanados || 0) + (matchMode === 'online' && iWon ? 1 : 0),
        disparosLimpios: Number(prevStats.disparosLimpios || 0) + Number(state.stats?.cleanVolleys || 0),
        ultimaPartida: new Date().toISOString()
      };

      const catalog = window.MEDALLAS_CATALOGO || [];
      const userLogros = Array.isArray(userDoc.logros) ? [...userDoc.logros] : [];
      const newlyUnlocked = [];
      const tryUnlock = (id) => {
        if (userLogros.some(l => l.id === id)) return;
        const cat = catalog.find(m => m.id === id);
        if (!cat) return;
        const entry = { id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() };
        userLogros.push(entry);
        newlyUnlocked.push(entry);
      };

      if (iWon && archersWon) tryUnlock('nand_defender');
      if (iWon && !archersWon) tryUnlock('nand_warlord');
      if (iWon && archersWon && state.stats.friendlyFire === 0) tryUnlock('nand_sniper');
      if (matchMode === 'online' && iWon) tryUnlock('nand_duelist');
      if (nextStats.victorias >= 5) tryUnlock('nand_master');

      const nextPoints = Number(userDoc.puntosTotal || 0) + xpGained;
      await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), {
        archersNandStats: nextStats,
        puntosTotal: nextPoints,
        logros: userLogros
      });

      userDoc.archersNandStats = nextStats;
      userDoc.puntosTotal = nextPoints;
      userDoc.logros = userLogros;
      setText('user-points', String(nextPoints));

      if (claseId) {
        await fb.addDoc(fb.collection(db, 'partidas_archers_nand'), {
          uid: user.uid,
          email: user.email,
          nombreAlumno: userDoc.nombre || user.email.split('@')[0],
          claseId,
          modo: matchMode,
          bando: myRole,
          ganador: state.winner,
          victoria: iWon,
          rondas: state.round,
          territoriosDestruidos: destroyedCnt,
          flechasRestantes: state.arrowsLeft,
          xpGanada: xpGained,
          fecha: fb.serverTimestamp()
        });
      }

      if (xpBox) {
        xpBox.textContent = `⚡ ¡Has ganado +${xpGained} XP en Archers of Nand!`;
        xpBox.classList.remove('d-none');
      }
      if (newlyUnlocked.length > 0 && medalsBox) {
        medalsBox.innerHTML = `
          <div class="small text-warning fw-bold mb-1">🎖️ ¡Nuevas medallas desbloqueadas!</div>
          <div class="d-flex flex-wrap justify-content-center gap-2">
            ${newlyUnlocked.map(m => `<span class="badge bg-warning text-dark py-2 px-3">${m.icon} ${escapeHtml(m.name)}</span>`).join('')}
          </div>
        `;
        medalsBox.classList.remove('d-none');
      }
    } catch (err) {
      console.warn('[archers-nand] Error guardando partida:', err);
    }
  }

  bootstrap.Modal.getOrCreateInstance(document.getElementById('modalNandEnd')).show();
}

// =========================================================================
// RENDERIZADO DEL MAPA HEXAGONAL ILUSTRADO (SVG) Y PANELES
// =========================================================================
function renderAll() {
  if (!state) return;
  const destroyedCnt = getDestroyedIds(state).length;
  const activeRole = getActiveRoleForPhase(state.phase);
  const canAct = canLocalUserAct();

  // HUD superior
  setText('hud-round', `${state.round} / ${state.maxRounds}`);
  setText('hud-arrows', `${state.arrowsLeft} / ${state.maxArrows}`);
  setText('hud-destroyed', `${destroyedCnt} / 4`);
  setText('hud-wave-size', `máx. ${getWaveSize(state.round, state.maxRounds)} orcos`);
  setText('seat-archers-name', state.archersName);
  setText('seat-orcs-name', state.orcsName);

  const turnBadge = document.getElementById('hud-turn-banner');
  if (turnBadge) {
    if (state.phase === 'finished') {
      turnBadge.className = 'badge bg-warning text-dark py-2 px-3 fs-6';
      turnBadge.textContent = state.winner === 'archers' ? '🏆 Victoria Arqueras' : '👹 Victoria Orca';
    } else if (state.phase === 'deploy_warrior') {
      turnBadge.className = 'badge bg-info text-dark py-2 px-3 fs-6';
      turnBadge.textContent = '🛡️ Despliegue (+1 Guerrero)';
    } else if (state.phase === 'orc_turn') {
      turnBadge.className = 'badge bg-danger py-2 px-3 fs-6';
      turnBadge.textContent = '👹 Turno de la Horda Orca';
    } else {
      turnBadge.className = 'badge bg-primary py-2 px-3 fs-6';
      turnBadge.textContent = `🏹 Turno Arqueras (${state.archersActionsLeft} acc.)`;
    }
  }

  // Evaluar previsualización activa si hay carta seleccionada
  const activeCard = getSelectedCardObj();
  let activeEval = null;
  let activePreview = null;
  if (activeCard) {
    activeEval = evaluateActionCard(activeCard.type, ui.params, getDestroyedIds(state));
    if (activeEval.valid && state.phase === 'archers_turn') {
      activePreview = previewArcherVolley(activeEval.territoryIds, state.board);
    }
  }

  // Actualizar barra SQL equivalente
  const sqlCodeEl = document.getElementById('sql-preview-code');
  const sqlMetaEl = document.getElementById('sql-preview-meta');
  if (activeEval?.valid) {
    if (sqlCodeEl) sqlCodeEl.textContent = activeEval.sqlPreview;
    if (sqlMetaEl) sqlMetaEl.textContent = `${activeEval.territoryIds.length} territorio(s) coinciden con tu filtro SQL`;
  } else {
    if (sqlCodeEl) sqlCodeEl.textContent = state.lastSql || 'SELECT nombre FROM Valle_Nand WHERE ...;';
    if (sqlMetaEl) sqlMetaEl.textContent = 'Última consulta SQL ejecutada en el valle';
  }

  // Renderizar mapa SVG del Valle de Nand
  renderValleySvg(activeEval, activePreview, canAct);

  // Renderizar panel de control derecho
  renderActionPanel(activeRole, canAct, activeCard, activeEval, activePreview);

  // Renderizar crónica
  const logEl = document.getElementById('nand-log-list');
  if (logEl) {
    logEl.innerHTML = state.log.map(entry =>
      `<div class="nand-log-item kind-${entry.kind}">${escapeHtml(entry.text)}</div>`
    ).join('');
  }
}

function renderValleySvg(activeEval, activePreview, canAct) {
  const svg = document.getElementById('nand-valley-svg');
  if (!svg) return;
  svg.innerHTML = '';

  // 1. Defs de gradientes de terreno medieval
  const defs = svgEl('defs');
  defs.innerHTML = `
    <linearGradient id="skyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1e3a4c"/>
      <stop offset="65%" stop-color="#193329"/>
      <stop offset="100%" stop-color="#0f2118"/>
    </linearGradient>
    <linearGradient id="hexAlive" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#355e43"/>
      <stop offset="100%" stop-color="#1e3c29"/>
    </linearGradient>
    <linearGradient id="hexCitadel" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#476c4d"/>
      <stop offset="100%" stop-color="#25422e"/>
    </linearGradient>
    <linearGradient id="hexDestroyed" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3b1616"/>
      <stop offset="100%" stop-color="#180909"/>
    </linearGradient>
    <linearGradient id="parchmentPlate" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#f7ecd2"/>
      <stop offset="100%" stop-color="#dec593"/>
    </linearGradient>
  `;
  svg.appendChild(defs);

  // Fondo del valle + cordillera de las arqueras arriba
  svg.appendChild(svgEl('rect', { x: 0, y: 0, width: 920, height: 690, fill: 'url(#skyGrad)' }));

  // Siluetas de montañas nevadas donde se apuestan las Arqueras de Nand
  svg.appendChild(svgEl('path', {
    d: 'M 0 145 L 95 45 L 185 112 L 305 28 L 430 105 L 555 24 L 685 102 L 800 38 L 920 125 L 920 0 L 0 0 Z',
    fill: '#0d1b24', opacity: '0.86'
  }));
  svg.appendChild(svgEl('path', {
    d: 'M 0 175 L 130 84 L 245 136 L 460 66 L 650 130 L 775 80 L 920 155 L 920 690 L 0 690 Z',
    fill: 'url(#skyGrad)', opacity: '0.55'
  }));

  // Puestos de vigía de las Arqueras en la cordillera
  [210, 460, 710].forEach(ax => {
    const aTxt = svgEl('text', {
      x: ax, y: 58, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': '26'
    });
    aTxt.textContent = '🏹';
    svg.appendChild(aTxt);
  });

  // Cartel de reserva de flechas en las montañas (remarcando que son finitas y sin recarga)
  svg.appendChild(svgEl('rect', {
    x: 240, y: 12, width: 440, height: 30, rx: 15,
    fill: 'rgba(15,23,42,0.9)', stroke: state.arrowsLeft <= 10 ? '#ef4444' : '#d4a24c', 'stroke-width': 1.8
  }));
  const qTxt = svgEl('text', {
    x: 460, y: 27, 'text-anchor': 'middle', 'dominant-baseline': 'central',
    fill: state.arrowsLeft <= 10 ? '#fca5a5' : '#fef08a', 'font-size': '12', 'font-weight': '800'
  });
  qTxt.textContent = `⛰️ CARCAJ: ${state.arrowsLeft} / ${state.maxArrows} FLECHAS (FINITAS · SIN RECARGA)`;
  svg.appendChild(qTxt);

  // Determinar territorios resaltados
  const targetSet = new Set(activeEval?.valid ? activeEval.territoryIds : []);
  const previewByTid = new Map((activePreview?.breakdown || []).map(b => [b.tid, b]));

  // 2. Renderizar los 7 Hexágonos del Valle de Nand
  for (const terr of NAND_TERRITORIES) {
    const { x, y } = HEX_POSITIONS[terr.id];
    const cell = state.board[terr.id];
    const isTargeted = targetSet.has(terr.id);
    const isSelectable = canAct && !cell.destroyed && (
      state.phase === 'deploy_warrior' ||
      (state.phase === 'archers_turn' && ui.moveMode && (
        (!ui.moveSourceTid && cell.warriors > 0) ||
        (ui.moveSourceTid && NAND_TERRITORIES_BY_ID[ui.moveSourceTid].neighbors.includes(terr.id))
      )) ||
      (getSelectedCardObj()?.type === 'BENGALA')
    );

    const g = svgEl('g', {
      class: [
        'nand-hex-group',
        isTargeted ? (state.phase === 'orc_turn' ? 'is-orc-targeted' : 'is-targeted') : '',
        isSelectable ? 'is-selectable' : '',
        ui.moveSourceTid === terr.id ? 'is-selected-source' : '',
        (!cell.destroyed && cell.orcs >= 3) ? 'is-danger' : ''
      ].filter(Boolean).join(' ')
    });

    // Hexágono principal
    g.appendChild(svgEl('polygon', {
      class: 'hex-base',
      points: hexPolygonPoints(x, y, HEX_R),
      fill: cell.destroyed ? 'url(#hexDestroyed)' : (terr.id === 'klifdalholm' ? 'url(#hexCitadel)' : 'url(#hexAlive)'),
      stroke: cell.destroyed ? '#7f1d1d' : '#d4a24c',
      'stroke-width': cell.destroyed ? 3 : 3.2,
      'stroke-linejoin': 'round'
    }));

    // Anillo interior fino estilo mapa grabado
    g.appendChild(svgEl('polygon', {
      points: hexPolygonPoints(x, y, HEX_R - 8),
      fill: 'none',
      stroke: cell.destroyed ? 'rgba(239,68,68,0.35)' : 'rgba(254,240,138,0.28)',
      'stroke-width': 1.2,
      'stroke-dasharray': '5 4'
    }));

    // Alerta roja si hay >=3 orcos (¡a 1 solo orco de ser destruido al llegar a 4!)
    if (!cell.destroyed && cell.orcs >= 3) {
      g.appendChild(svgEl('polygon', {
        class: 'hex-danger-ring',
        points: hexPolygonPoints(x, y, HEX_R - 4),
        fill: 'none',
        stroke: '#ef4444',
        'stroke-width': 3.5
      }));
    }

    // BANDERINES HERÁLDICOS ONDEANTES EN LA PARTE SUPERIOR DEL HEXÁGONO
    const nBanners = terr.banners.length;
    const spacing = 34;
    const startBx = x - ((nBanners - 1) * spacing) / 2;
    terr.banners.forEach((cid, idx) => {
      const bx = startBx + idx * spacing;
      const by = y - 58;
      const col = BANNER_COLORS[cid];
      // Asta dorada
      g.appendChild(svgEl('line', {
        x1: bx - 10, y1: by - 4, x2: bx - 10, y2: by + 28,
        stroke: '#fef08a', 'stroke-width': 2.2, 'stroke-linecap': 'round'
      }));
      // Estandarte con cola de golondrina
      g.appendChild(svgEl('path', {
        d: `M ${bx - 10} ${by - 2} L ${bx + 14} ${by - 2} L ${bx + 14} ${by + 20} L ${bx + 2} ${by + 13} L ${bx - 10} ${by + 20} Z`,
        fill: col.hex,
        stroke: '#fef3c7',
        'stroke-width': 1.4,
        opacity: cell.destroyed ? '0.4' : '1'
      }));
    });

    // PLACA DE PERGAMINO CON EL NOMBRE DEL TERRITORIO (clave para LIKE)
    g.appendChild(svgEl('rect', {
      x: x - 62, y: y - 18, width: 124, height: 27, rx: 6,
      fill: cell.destroyed ? '#2a1212' : 'url(#parchmentPlate)',
      stroke: cell.destroyed ? '#991b1b' : '#784e1d',
      'stroke-width': 1.6
    }));
    const nameTxt = svgEl('text', {
      x, y: y - 4, 'text-anchor': 'middle', 'dominant-baseline': 'central',
      fill: cell.destroyed ? '#fca5a5' : '#231507',
      'font-size': '13.5', 'font-weight': '900',
      'font-family': "'Cinzel', Georgia, serif"
    });
    nameTxt.textContent = terr.nombre;
    g.appendChild(nameTxt);

    // CONTENIDO: RUINAS EN LLAMAS O FICHAS DE GUERREROS Y ORCOS
    if (cell.destroyed) {
      const fireTxt = svgEl('text', { x, y: y + 32, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': '28' });
      fireTxt.textContent = '🔥💀';
      g.appendChild(fireTxt);
      const destLbl = svgEl('text', {
        x, y: y + 58, 'text-anchor': 'middle', 'dominant-baseline': 'central',
        fill: '#f87171', 'font-size': '10.5', 'font-weight': '900', 'letter-spacing': '1'
      });
      destLbl.textContent = 'ARRASADO';
      g.appendChild(destLbl);
    } else {
      // Fila de Guerreros (🛡️) a la izquierda y Orcos (👹) a la derecha
      // Guerreros
      g.appendChild(svgEl('rect', {
        x: x - 58, y: y + 18, width: 54, height: 34, rx: 9,
        fill: cell.warriors > 0 ? 'rgba(37, 99, 235, 0.35)' : 'rgba(15, 23, 42, 0.45)',
        stroke: cell.warriors > 0 ? '#60a5fa' : 'rgba(148,163,184,0.2)',
        'stroke-width': 1.5
      }));
      const wTxt = svgEl('text', {
        x: x - 31, y: y + 35, 'text-anchor': 'middle', 'dominant-baseline': 'central',
        fill: cell.warriors > 0 ? '#e0f2fe' : '#64748b', 'font-size': '15', 'font-weight': '900'
      });
      wTxt.textContent = `🛡️ ${cell.warriors}`;
      g.appendChild(wTxt);

      // Orcos
      g.appendChild(svgEl('rect', {
        x: x + 4, y: y + 18, width: 54, height: 34, rx: 9,
        fill: cell.orcs > 0 ? 'rgba(220, 38, 38, 0.42)' : 'rgba(15, 23, 42, 0.45)',
        stroke: cell.orcs >= 3 ? '#f87171' : (cell.orcs > 0 ? '#ef4444' : 'rgba(148,163,184,0.2)'),
        'stroke-width': cell.orcs >= 3 ? 2.2 : 1.5
      }));
      const oTxt = svgEl('text', {
        x: x + 31, y: y + 35, 'text-anchor': 'middle', 'dominant-baseline': 'central',
        fill: cell.orcs > 0 ? '#fee2e2' : '#64748b', 'font-size': '15', 'font-weight': '900'
      });
      oTxt.textContent = `👹 ${cell.orcs}`;
      g.appendChild(oTxt);

      // Píldora de previsualización de impacto de flechas si este hex está seleccionado
      const prevInfo = previewByTid.get(terr.id);
      if (prevInfo) {
        const badgeFill = prevInfo.outcome === 'clean' ? '#065f46' : (prevInfo.outcome === 'wasted' ? '#78350f' : '#7f1d1d');
        const badgeStroke = prevInfo.outcome === 'clean' ? '#34d399' : (prevInfo.outcome === 'wasted' ? '#fbbf24' : '#f87171');
        g.appendChild(svgEl('rect', {
          x: x - 48, y: y + 57, width: 96, height: 20, rx: 10,
          fill: badgeFill, stroke: badgeStroke, 'stroke-width': 1.4
        }));
        const pTxt = svgEl('text', {
          x, y: y + 67, 'text-anchor': 'middle', 'dominant-baseline': 'central',
          fill: '#ffffff', 'font-size': '10.2', 'font-weight': '800'
        });
        pTxt.textContent = prevInfo.outcome === 'clean'
          ? `-${prevInfo.cost}🏹 · -1👹`
          : prevInfo.outcome === 'wasted'
            ? `-${prevInfo.cost}🏹 vacío`
            : prevInfo.outcome === 'friendly_fire'
              ? `-${prevInfo.cost}🏹 · -1🛡️`
              : `-${prevInfo.cost}🏹 · -1👹-1🛡️`;
        g.appendChild(pTxt);
      }
    }

    g.addEventListener('click', () => handleHexClick(terr.id));
    svg.appendChild(g);
  }

  // Capa superior para animaciones de flechas
  svg.appendChild(svgEl('g', { id: 'nand-arrows-fx' }));
}

function animateArrowVolley(territoryIds) {
  const fx = document.getElementById('nand-arrows-fx');
  if (!fx) return;
  const archersOrigins = [210, 460, 710];
  fx.innerHTML = territoryIds.map((tid, idx) => {
    const dst = HEX_POSITIONS[tid];
    if (!dst) return '';
    const ox = archersOrigins[idx % archersOrigins.length];
    const oy = 62;
    const mx = (ox + dst.x) / 2;
    const my = Math.min(oy, dst.y) - 30;
    return `<path class="nand-arrow-flight" d="M ${ox} ${oy} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${dst.x.toFixed(1)} ${dst.y.toFixed(1)}" />`;
  }).join('');
  setTimeout(() => { if (fx) fx.innerHTML = ''; }, 950);
}

function renderActionPanel(activeRole, canAct, activeCard, activeEval, activePreview) {
  const subDeploy = document.getElementById('subpanel-deploy');
  const subCards = document.getElementById('subpanel-cards');
  const subPeek = document.getElementById('subpanel-archers-peek');
  const subWait = document.getElementById('subpanel-waiting');
  const btnMove = document.getElementById('btn-toggle-move-mode');
  const cfgBox = document.getElementById('card-config-box');
  const moveBox = document.getElementById('move-warrior-box');

  [subDeploy, subCards, subPeek, subWait, cfgBox, moveBox].forEach(el => el?.classList.add('d-none'));

  if (state.phase === 'finished') {
    setText('phase-panel-title', state.winner === 'archers' ? '🏆 El Valle se ha salvado' : '👹 El Valle ha caído');
    setText('phase-actions-left', 'Partida finalizada');
    setText('phase-panel-desc', 'Pulsa "Salir" o inicia una nueva partida para jugar la revancha.');
    return;
  }

  if (!canAct) {
    setText('phase-panel-title', activeRole === 'orcs' ? '👹 Turno de la Horda Orca' : '🏹 Turno de las Arqueras');
    setText('phase-actions-left', matchMode === 'ai' ? 'Pensando IA...' : 'Turno rival');
    setText('phase-panel-desc', '');
    subWait?.classList.remove('d-none');
    setText('waiting-rival-text', matchMode === 'ai'
      ? `La IA (${activeRole === 'orcs' ? 'Horda Orca' : 'Arqueras'}) está calculando su consulta SQL...`
      : `Esperando la jugada de ${activeRole === 'orcs' ? state.orcsName : state.archersName}...`
    );
    return;
  }

  // FASE 1: DESPLIEGUE +1 GUERRERO
  if (state.phase === 'deploy_warrior') {
    setText('phase-panel-title', '🛡️ Fase 1: Refuerzo del Valle');
    setText('phase-actions-left', '+1 Guerrero');
    setText('phase-panel-desc', 'Antes de que ataque la horda en esta ronda, las Arqueras despliegan un nuevo guerrero en el mapa.');
    subDeploy?.classList.remove('d-none');
    return;
  }

  // FASE 2 (ORCOS) O FASE 3 (ARQUERAS)
  const isOrcs = state.phase === 'orc_turn';
  const hand = getActiveHand();
  setText('phase-panel-title', isOrcs ? '👹 Fase 2: Ataque de la Horda' : '🏹 Fase 3: Respuesta de las Arqueras');
  setText('phase-actions-left', isOrcs ? `Hasta ${getWaveSize(state.round, state.maxRounds)} orcos (1/loseta)` : `${state.archersActionsLeft} acción(es) restantes`);
  setText('phase-panel-desc', isOrcs
    ? `Elige 1 de tus 4 cartas SQL para colocar 1 orco en cada territorio coincidente (máx. ${getWaveSize(state.round, state.maxRounds)} orcos esta ronda).`
    : 'Juega 1 carta SQL para disparar flechas (reserva finita, sin recarga) o descarta 1 carta para mover un guerrero / ahorrar flechas.'
  );
  setText('hand-label', isOrcs ? 'Mano de la Horda Orca (elige 1 carta):' : 'Mano visible de las Arqueras (4 cartas):');

  subCards?.classList.remove('d-none');
  btnMove?.classList.toggle('d-none', isOrcs || ui.moveMode);

  // En el turno de Orcos, mostrar la mano visible de las Arqueras (regla oficial del modo competitivo!)
  if (isOrcs && subPeek) {
    subPeek.classList.remove('d-none');
    const peekEl = document.getElementById('archers-peek-badges');
    if (peekEl) {
      peekEl.innerHTML = state.archersHand.map(c => {
        const def = ACTION_CARD_DEFS[c.type];
        return `<span class="badge" style="background:${def.color};">${def.icon} ${def.title}</span>`;
      }).join('');
    }
  }

  // Renderizar las 4 cartas impresas en pergamino
  const handGrid = document.getElementById('active-hand-grid');
  if (handGrid) {
    handGrid.innerHTML = hand.map(card => {
      const def = ACTION_CARD_DEFS[card.type];
      const isSelected = ui.moveMode ? ui.moveCardUid === card.uid : ui.selectedCardUid === card.uid;
      return `
        <button type="button" class="nand-action-card ${isSelected ? 'is-selected' : ''}" data-card-uid="${card.uid}">
          <div class="nand-card-top">
            <div>
              <div class="nand-card-op">${def.title}</div>
              <div class="nand-card-badge">${def.badge}</div>
            </div>
            <span class="nand-card-symbol" style="background:${def.color};">${def.icon}</span>
          </div>
          <div class="nand-card-desc">${escapeHtml(def.desc)}</div>
        </button>
      `;
    }).join('');

    handGrid.querySelectorAll('[data-card-uid]').forEach(btn => {
      btn.addEventListener('click', () => {
        const uid = btn.dataset.cardUid;
        if (ui.moveMode) {
          ui.moveCardUid = uid;
        } else {
          if (ui.selectedCardUid !== uid) {
            ui.selectedCardUid = uid;
            ui.params = { color1: null, color2: null, count: null, syllable: null, territoryId: null, orcChosenTargets: null };
          }
        }
        renderAll();
      });
    });
  }

  // Modo Mover Guerrero
  if (ui.moveMode && !isOrcs) {
    moveBox?.classList.remove('d-none');
    const stepEl = document.getElementById('move-warrior-step');
    if (stepEl) {
      if (!ui.moveCardUid) {
        stepEl.innerHTML = '1. Haz clic en <strong>la carta que quieres descartar</strong> arriba.';
      } else if (!ui.moveSourceTid) {
        stepEl.innerHTML = '2. Haz clic en un <strong>territorio con guerreros 🛡️</strong> en el mapa (o <button type="button" class="btn btn-xs btn-outline-warning ms-1" id="btn-discard-only">Descartar sin mover</button>).';
      } else {
        const srcName = NAND_TERRITORIES_BY_ID[ui.moveSourceTid].nombre;
        stepEl.innerHTML = `3. Origen: <strong>${escapeHtml(srcName)}</strong>. Haz clic en un <strong>territorio adyacente</strong> iluminado en azul para completar el movimiento.`;
      }
      document.getElementById('btn-discard-only')?.addEventListener('click', () => handleDiscardOnlyAction(ui.moveCardUid));
    }
    return;
  }

  // Configurador de parámetros SQL para la carta seleccionada
  if (activeCard) {
    cfgBox?.classList.remove('d-none');
    renderCardConfigurator(activeCard, isOrcs, activeEval, activePreview);
  }
}

function renderCardConfigurator(card, isOrcs, evalRes, volleyPreview) {
  const def = ACTION_CARD_DEFS[card.type];
  setText('config-card-title', `${def.icon} Configurar carta ${def.title}`);

  const area = document.getElementById('config-params-area');
  const summaryEl = document.getElementById('config-impact-summary');
  const execBtn = document.getElementById('btn-execute-card');
  const discardBtn = document.getElementById('btn-discard-selected-card');
  if (discardBtn) discardBtn.classList.toggle('d-none', isOrcs);
  if (!area) return;

  const destroyed = getDestroyedIds(state);

  if (card.type === 'AND' || card.type === 'OR' || card.type === 'XOR') {
    area.innerHTML = `
      <div class="small text-secondary mb-1">Elige 2 colores de banderín:</div>
      <div class="d-flex flex-wrap gap-2">
        ${BANNER_COLOR_IDS.map(cid => {
          const c = BANNER_COLORS[cid];
          const active = ui.params.color1 === cid || ui.params.color2 === cid;
          return `<button type="button" class="nand-param-btn ${active ? 'is-active' : ''}" data-pick-color="${cid}">${c.icon} ${c.label}</button>`;
        }).join('')}
      </div>
    `;
    area.querySelectorAll('[data-pick-color]').forEach(btn => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.pickColor;
        if (ui.params.color1 === cid) { ui.params.color1 = ui.params.color2; ui.params.color2 = null; }
        else if (ui.params.color2 === cid) { ui.params.color2 = null; }
        else if (!ui.params.color1) { ui.params.color1 = cid; }
        else if (!ui.params.color2) { ui.params.color2 = cid; }
        else { ui.params.color1 = ui.params.color2; ui.params.color2 = cid; }
        ui.params.orcChosenTargets = null;
        renderAll();
      });
    });
  } else if (card.type === 'NOT') {
    area.innerHTML = `
      <div class="small text-secondary mb-1">Elige 1 color a EXCLUIR (<code>NOT</code>):</div>
      <div class="d-flex flex-wrap gap-2">
        ${BANNER_COLOR_IDS.map(cid => {
          const c = BANNER_COLORS[cid];
          const active = ui.params.color1 === cid;
          return `<button type="button" class="nand-param-btn ${active ? 'is-active' : ''}" data-pick-not="${cid}">${c.icon} NOT ${c.label}</button>`;
        }).join('')}
      </div>
    `;
    area.querySelectorAll('[data-pick-not]').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.params.color1 = btn.dataset.pickNot;
        ui.params.orcChosenTargets = null;
        renderAll();
      });
    });
  } else if (card.type === 'COUNT') {
    area.innerHTML = `
      <div class="small text-secondary mb-1">Territorios con exactamente cuántos banderines:</div>
      <div class="d-flex flex-wrap gap-2">
        ${[1, 2, 3].map(n => `
          <button type="button" class="nand-param-btn ${ui.params.count === n ? 'is-active' : ''}" data-pick-count="${n}"># ${n} banderín${n > 1 ? 'es' : ''}</button>
        `).join('')}
      </div>
    `;
    area.querySelectorAll('[data-pick-count]').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.params.count = Number(btn.dataset.pickCount);
        ui.params.orcChosenTargets = null;
        renderAll();
      });
    });
  } else if (card.type === 'LIKE') {
    area.innerHTML = `
      <div class="small text-secondary mb-1">Elige la sílaba del nombre (<code>LIKE '%...%'</code>):</div>
      <div class="d-flex flex-wrap gap-1">
        ${LIKE_SYLLABLES.map(syl => `
          <button type="button" class="nand-param-btn ${ui.params.syllable === syl ? 'is-active' : ''}" data-pick-syl="${syl}">%${syl}%</button>
        `).join('')}
      </div>
    `;
    area.querySelectorAll('[data-pick-syl]').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.params.syllable = btn.dataset.pickSyl;
        ui.params.orcChosenTargets = null;
        renderAll();
      });
    });
  } else if (card.type === 'BENGALA') {
    const alive = NAND_TERRITORIES.filter(t => !destroyed.includes(t.id));
    area.innerHTML = `
      <div class="small text-secondary mb-1">Haz clic en un territorio en el mapa o elígelo aquí:</div>
      <div class="d-flex flex-wrap gap-1">
        ${alive.map(t => `
          <button type="button" class="nand-param-btn ${ui.params.territoryId === t.id ? 'is-active' : ''}" data-pick-terr="${t.id}">🔥 ${escapeHtml(t.nombre)}</button>
        `).join('')}
      </div>
    `;
    area.querySelectorAll('[data-pick-terr]').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.params.territoryId = btn.dataset.pickTerr;
        ui.params.orcChosenTargets = null;
        renderAll();
      });
    });
  }

  // Selector táctico extra si los Orcos seleccionan más territorios que el tamaño de su oleada
  const waveCap = getWaveSize(state.round, state.maxRounds);
  if (isOrcs && evalRes?.valid && evalRes.territoryIds.length > waveCap) {
    if (!Array.isArray(ui.params.orcChosenTargets)) {
      ui.params.orcChosenTargets = evalRes.territoryIds.slice(0, waveCap);
    }
    const extraDiv = document.createElement('div');
    extraDiv.className = 'mt-2 pt-2 border-top border-secondary border-opacity-25';
    extraDiv.innerHTML = `
      <div class="small text-danger fw-semibold mb-1">Tu consulta selecciona ${evalRes.territoryIds.length} territorios. Elige ${waveCap} donde colocar 1 orco en cada uno:</div>
      <div class="d-flex flex-wrap gap-1">
        ${evalRes.territoryIds.map(tid => {
          const picked = ui.params.orcChosenTargets.includes(tid);
          return `<button type="button" class="nand-param-btn ${picked ? 'is-active' : ''}" data-orc-target="${tid}">👹 ${escapeHtml(NAND_TERRITORIES_BY_ID[tid].nombre)}</button>`;
        }).join('')}
      </div>
    `;
    area.appendChild(extraDiv);
    extraDiv.querySelectorAll('[data-orc-target]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tid = btn.dataset.orcTarget;
        const arr = [...(ui.params.orcChosenTargets || [])];
        const idx = arr.indexOf(tid);
        if (idx >= 0) arr.splice(idx, 1);
        else if (arr.length < waveCap) arr.push(tid);
        else { arr.shift(); arr.push(tid); }
        ui.params.orcChosenTargets = arr;
        renderAll();
      });
    });
  }

  // Resumen de impacto y botón de confirmación
  if (!evalRes || !evalRes.valid || evalRes.territoryIds.length === 0) {
    if (summaryEl) summaryEl.innerHTML = `<span class="text-secondary">${escapeHtml(evalRes?.error || 'Selecciona los parámetros para previsualizar el objetivo en el mapa.')}</span>`;
    if (execBtn) execBtn.disabled = true;
    return;
  }

  if (isOrcs) {
    const placedNow = Math.min(evalRes.territoryIds.length, waveCap);
    const chosenCount = evalRes.territoryIds.length > waveCap ? (ui.params.orcChosenTargets?.length || 0) : placedNow;
    const ready = evalRes.territoryIds.length <= waveCap || chosenCount === waveCap;
    if (summaryEl) {
      summaryEl.innerHTML = `<span class="text-danger fw-semibold">👹 Se colocará <strong>1 orco en cada territorio</strong> seleccionado (<strong>${placedNow} orco${placedNow > 1 ? 's' : ''}</strong> en total).</span>`;
    }
    if (execBtn) {
      execBtn.disabled = !ready;
      execBtn.className = 'btn btn-sm btn-danger fw-bold rounded-pill px-4';
      execBtn.innerHTML = `<i class="fas fa-skull me-1"></i>Invocar ${placedNow} Orco${placedNow > 1 ? 's' : ''}`;
    }
  } else {
    const canAfford = volleyPreview.totalArrows <= state.arrowsLeft;
    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="${canAfford ? 'text-info' : 'text-danger fw-bold'}">
          🏹 Coste: <strong>${volleyPreview.totalArrows} flechas</strong> (te quedan ${state.arrowsLeft}/${state.maxArrows}, no se recargan) ·
          Bajas: <strong class="text-success">-${volleyPreview.orcsKilled} 👹</strong>
          ${volleyPreview.warriorsLost > 0 ? ` · <strong class="text-danger">-${volleyPreview.warriorsLost} 🛡️ fuego amigo</strong>` : ''}
        </div>
        ${!canAfford ? '<div class="text-danger small mt-1">¡No tienes suficientes flechas! Prueba otra carta más precisa, descarta sin disparar o mueve un guerrero.</div>' : ''}
      `;
    }
    if (execBtn) {
      execBtn.disabled = !canAfford;
      execBtn.className = 'btn btn-sm btn-warning text-dark fw-bold rounded-pill px-4';
      execBtn.innerHTML = `<i class="fas fa-bullseye me-1"></i>Disparar (-${volleyPreview.totalArrows} 🏹)`;
    }
  }
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
