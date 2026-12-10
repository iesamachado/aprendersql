/**
 * task/js/oca-sql.js
 * Motor completo de "La Oca SQL: Consultas Básicas" (Modo Individual + Modo Competitivo En Vivo).
 * - Tablero espiral ilustrado SVG de 63 casillas (compartido con el proyector docente via oca-board-svg.js).
 * - 6 temáticas (BDs reales en ../bds/) × 20 preguntas únicas de 1 sola tabla (sin GROUP BY ni HAVING).
 * - Validación real en SQLite WASM (sql.js) + clasificación semáforo (🟢 Verde · 🟡 Amarillo · 🔴 Rojo).
 * - Modo Individual: autoguardado local, XP logarítmica, 5 medallas en logros y partidas_oca_sql.
 * - Modo Competitivo En Vivo: sala con PIN (oca_live), sincronización en directo, espera en meta y podio oficial.
 */

import { initTaskPage, showToast, getGameBackUrl } from './auth.js';
import {
  registerCustomFunctions,
  adaptSqlScriptForSqlite,
  adaptSqlForSqlite,
  hasSqlSyntaxTypos,
  validateMariaDbSyntax,
  compareResults
} from '../../js/sql-engine-utils.js';
import { initDiceBear, getUserAvatarUrl } from '../../js/avatar-utils.js';
import {
  OCA_THEMES,
  OCA_THEME_ORDER,
  OCA_BOARD,
  OCA_QUESTIONS,
  loadOcaQuestions
} from './oca-sql-data.js';
import {
  SPIRAL_CFG,
  SPIRAL_GEOM,
  renderOcaSpiralBoardSvg
} from './oca-board-svg.js';
import {
  normalizePin,
  formatPin,
  formatElapsedTime,
  sortOcaLivePlayers,
  renderOcaLivePodiumHtml
} from './oca-live-scoring.js';

const MAX_XP_WINS = 10;
const BASE_XP = 85;

let user, userDoc, db, fb;
let claseId = null;
let claseNombre = '';
let isTeacherPreview = false;
let backUrl = 'juegos.html';

let SQL_ENGINE = null;
const DB_CACHE = {}; // themeId -> Uint8Array snapshot
let soundEnabled = true;
let audioCtx = null;

let cellElements = new Map();
let visitedDotElements = new Map();
let jumpLayerEl = null;

// Estado de la partida actual
let game = createFreshGameState();
let isAnimating = false;
let schemaShowAllTables = false;

// Estado del Modo Competitivo En Vivo
let isLiveMode = false;
let liveRoomId = null;
let liveRoomData = null;
let livePlayers = [];
let liveUnsubRoom = null;
let liveUnsubPlayers = null;
let liveTimerInterval = null;
let liveRaceStartedRoomId = null;
let livePodiumConfettiRoomId = null;

function createFreshGameState() {
  return {
    position: 0,
    phase: 'ready_to_roll',   // 'ready_to_roll' | 'solving' | 'victory'
    rolls: 0,
    turns: 0,
    solvedCount: 0,           // 🟢 Verdes
    yellowCount: 0,           // 🟡 Amarillas (SQL válido, resultado incorrecto)
    redCount: 0,              // 🔴 Rojas (error sintaxis / regla prohibida)
    wrongAttempts: 0,         // yellowCount + redCount
    hintsUsed: 0,
    hadPenalty: false,
    ocasHit: 0,
    visitedSquares: [],
    askedQuestionIds: [],
    solvedQuestionIds: [],
    pendingQueries: 0,
    penaltyTotal: 0,
    penaltyLabel: '',
    currentThemeId: null,
    currentQuestionId: null,
    hintRevealed: false,
    lastDice: 6,
    eventTitle: '¡Bienvenido a La Oca SQL!',
    eventDesc: 'Tira el dado para comenzar tu recorrido hacia el Jardín de la Oca (casilla 63).',
    log: [],
    startedAt: Date.now()
  };
}

export function calculateOcaLogarithmicXp(winNumber) {
  if (winNumber < 1 || winNumber > MAX_XP_WINS) return 0;
  return Math.max(1, Math.round(BASE_XP * (1 - Math.log(winNumber) / Math.log(MAX_XP_WINS + 1))));
}

function getOcaStats() {
  return userDoc?.ocaSqlStats || {
    victorias: 0,
    partidasJugadas: 0,
    mejorTiradas: null,
    consultasResueltasTotal: 0,
    preguntasUnicasResueltas: [],
    fallosTotal: 0
  };
}

function getStorageKey() {
  return `oca_sql_state_${user?.uid || 'guest'}_${claseId || 'default'}`;
}

function saveLocalState() {
  if (isLiveMode) return; // En Vivo se sincroniza en Firestore, no pisa el guardado individual
  try {
    if (game.phase === 'victory') {
      localStorage.removeItem(getStorageKey());
      return;
    }
    localStorage.setItem(getStorageKey(), JSON.stringify(game));
  } catch (_) {}
}

function loadLocalState() {
  try {
    const raw = localStorage.getItem(getStorageKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.position !== 'number' || parsed.phase === 'victory') return null;
    return { ...createFreshGameState(), ...parsed };
  } catch (_) {
    return null;
  }
}

// =========================================================================
// AUDIO SINTETIZADO (WEB AUDIO API)
// =========================================================================
function playSfx(type) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    const tone = (freq, dur, wave = 'triangle', vol = 0.06, delay = 0, endFreq = null) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = wave;
      o.connect(g);
      g.connect(audioCtx.destination);
      o.frequency.setValueAtTime(freq, now + delay);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, now + delay + dur);
      g.gain.setValueAtTime(vol, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      o.start(now + delay);
      o.stop(now + delay + dur + 0.01);
    };

    if (type === 'roll') {
      for (let i = 0; i < 4; i++) tone(260 + i * 65, 0.05, 'square', 0.035, i * 0.065);
    } else if (type === 'hop') {
      tone(420, 0.06, 'triangle', 0.045, 0, 560);
    } else if (type === 'oca') {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.14, 'triangle', 0.07, i * 0.075));
    } else if (type === 'penalty') {
      tone(320, 0.18, 'sawtooth', 0.06, 0, 180);
      tone(210, 0.24, 'sawtooth', 0.06, 0.16, 110);
    } else if (type === 'ok') {
      tone(587, 0.11, 'triangle', 0.07, 0);
      tone(880, 0.18, 'triangle', 0.075, 0.09);
    } else if (type === 'err') {
      tone(220, 0.22, 'sawtooth', 0.065, 0, 120);
    } else if (type === 'win') {
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.2, 'triangle', 0.08, i * 0.09));
    }
  } catch (_) {}
}

// =========================================================================
// MOTOR SQLITE WASM (sql.js)
// =========================================================================
async function ensureSqlEngine() {
  if (SQL_ENGINE) return SQL_ENGINE;
  if (!window.initSqlJs) throw new Error('No se pudo cargar sql.js.');
  SQL_ENGINE = await window.initSqlJs({
    locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}`
  });
  return SQL_ENGINE;
}

function cleanScriptForSqlite(rawSql) {
  const stripped = rawSql
    .replace(/DROP\s+DATABASE\b[^;]*;/gi, '')
    .replace(/CREATE\s+DATABASE\b[^;]*;/gi, '')
    .replace(/USE\s+[`"]?\w+[`"]?\s*;/gi, '');
  return adaptSqlScriptForSqlite(stripped);
}

async function getThemeDbInstance(themeId) {
  const SQL = await ensureSqlEngine();
  if (!DB_CACHE[themeId]) {
    const theme = OCA_THEMES[themeId];
    const res = await fetch(theme.bdPath);
    if (!res.ok) throw new Error(`No se pudo cargar la base de datos ${theme.name} (${theme.bdPath})`);
    const rawSql = await res.text();
    const adapted = cleanScriptForSqlite(rawSql);
    const tmpDb = new SQL.Database();
    registerCustomFunctions(tmpDb);
    tmpDb.exec(adapted);
    DB_CACHE[themeId] = tmpDb.export();
    tmpDb.close();
  }
  const dbInstance = new SQL.Database(DB_CACHE[themeId]);
  registerCustomFunctions(dbInstance);
  return dbInstance;
}

// =========================================================================
// INICIALIZACIÓN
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
    const hasLiveParam = Boolean(params.get('livePin') || params.get('roomId') || params.get('joinLive'));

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
        gameEnabled = Boolean(cData.juegosActivos?.oca_sql);
      }
    }

    if (!gameEnabled && !isStaff && !hasLiveParam) {
      document.getElementById('oca-loading').classList.add('d-none');
      document.getElementById('oca-disabled-alert').classList.remove('d-none');
      return;
    }

    await loadOcaQuestions(fb);
    if (!Object.keys(OCA_QUESTIONS).length) {
      document.getElementById('oca-loading').innerHTML = `
        <div class="alert alert-warning mx-auto" style="max-width:560px;">
          <i class="fas fa-cloud-upload-alt me-2"></i>
          El banco de preguntas de <strong>La Oca SQL</strong> aún no se ha subido a Firebase.<br>
          <span class="small">El administrador puede subirlo en 1 clic desde <strong>Admin → Ejercicios</strong>.</span>
        </div>`;
      return;
    }

    isTeacherPreview = isStaff && !gameEnabled;
    if (isTeacherPreview) {
      document.getElementById('oca-preview-badge')?.classList.remove('d-none');
    }
    if (isStaff) {
      document.getElementById('btn-teacher-solution')?.classList.remove('d-none');
    }

    await ensureSqlEngine();

    const pawnImg = document.getElementById('oca-pawn-avatar');
    if (pawnImg) {
      pawnImg.src = getUserAvatarUrl({ uid: user.uid, ...userDoc });
      initDiceBear().then(() => {
        pawnImg.src = getUserAvatarUrl({ uid: user.uid, ...userDoc });
      }).catch(() => {});
    }

    renderBoard();
    renderThemesLegend();
    bindUIEvents();

    const saved = loadLocalState();
    game = saved || createFreshGameState();

    document.getElementById('oca-loading').classList.add('d-none');
    document.getElementById('oca-root').classList.remove('d-none');

    await syncFullUI();
    requestAnimationFrame(() => updatePawnPosition(false));

    // Entrada automática en Modo En Vivo si llega por parámetros URL
    const urlRoomId = params.get('roomId');
    const urlPin = params.get('livePin');
    const urlJoin = params.get('joinLive');
    if (urlRoomId) {
      await attachToLiveRoom(urlRoomId);
    } else if (urlPin) {
      await joinLiveRoomByPin(urlPin, { silentModal: true });
    } else if (urlJoin === '1') {
      openJoinLiveModal();
    }
  } catch (err) {
    console.error('[oca-sql] Error en inicialización:', err);
    const loadEl = document.getElementById('oca-loading');
    if (loadEl) {
      loadEl.innerHTML = `<div class="alert alert-danger mx-auto" style="max-width:560px;">Error iniciando La Oca SQL: ${escapeHtml(err.message)}</div>`;
    }
  }
});

// =========================================================================
// RENDERIZADO DEL TABLERO ESPIRAL (VIA oca-board-svg.js)
// =========================================================================
function renderBoard() {
  const svg = document.getElementById('oca-spiral-svg');
  const tip = document.getElementById('oca-board-tooltip');
  const res = renderOcaSpiralBoardSvg(svg, {
    idPrefix: 'solo_',
    onTileHover: (sq, pt) => {
      if (!tip) return;
      if (sq.type === 'tematica') {
        const theme = OCA_THEMES[sq.themeId];
        tip.innerHTML = `<div class="fw-bold" style="color:${theme.color}">${theme.icon} Casilla ${sq.num} · ${escapeHtml(theme.name)}</div>
                         <div class="text-secondary mt-1">1 consulta aleatoria (20 disponibles) de una sola tabla.</div>`;
      } else {
        tip.innerHTML = `<div class="fw-bold text-warning">${sq.icon} Casilla ${sq.num} · ${escapeHtml(sq.label)}</div>
                         <div class="text-light opacity-75 mt-1">${escapeHtml(sq.phrase)}</div>`;
      }
      tip.style.left = `${(pt.x / SPIRAL_CFG.vw) * 100}%`;
      tip.style.top = `${Math.max(12, (pt.y / SPIRAL_CFG.vh) * 100)}%`;
      tip.classList.remove('d-none');
    },
    onTileLeave: () => tip?.classList.add('d-none')
  });
  cellElements = res.cellElements;
  visitedDotElements = res.visitedDotElements;
  jumpLayerEl = res.jumpLayer;
}

function renderThemesLegend() {
  const strip = document.getElementById('oca-themes-strip');
  if (!strip) return;
  strip.innerHTML = OCA_THEME_ORDER.map(tid => {
    const t = OCA_THEMES[tid];
    return `
      <span class="oca-theme-chip" style="--chip-color:${t.color};" title="${escapeHtml(t.desc)}">
        <span>${t.icon}</span>
        <span>${escapeHtml(t.name)}</span>
        <span class="opacity-50">(20)</span>
      </span>
    `;
  }).join('');
}

function updatePawnPosition(animate = true) {
  const pawn = document.getElementById('oca-pawn');
  const startBadge = document.getElementById('oca-start-badge');
  if (!pawn) return;

  cellElements.forEach((el, num) => {
    el.classList.toggle('is-current', num === game.position);
  });
  visitedDotElements.forEach((dot, num) => {
    dot.setAttribute('opacity', game.visitedSquares.includes(num) ? '1' : '0');
  });

  startBadge?.classList.toggle('is-here', game.position <= 0);

  const pt = SPIRAL_GEOM.centers[game.position] || SPIRAL_GEOM.centers[0];
  if (!pt) return;

  const leftPct = (pt.x / SPIRAL_CFG.vw) * 100;
  const topPct = (pt.y / SPIRAL_CFG.vh) * 100;

  pawn.style.transition = animate
    ? 'left 0.22s cubic-bezier(0.34, 1.56, 0.64, 1), top 0.22s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s ease'
    : 'none';
  pawn.style.left = `${leftPct}%`;
  pawn.style.top = `${topPct}%`;
  pawn.classList.add('is-visible');
}

function showJumpArc(fromNum, toNum, isDanger = false) {
  if (!jumpLayerEl) return;
  const p1 = SPIRAL_GEOM.centers[fromNum];
  const p2 = SPIRAL_GEOM.centers[toNum];
  if (!p1 || !p2) return;

  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2 - 65;
  jumpLayerEl.innerHTML = `<path class="oca-jump-arc ${isDanger ? 'is-danger' : ''}" d="M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}" />`;
  setTimeout(() => { if (jumpLayerEl) jumpLayerEl.innerHTML = ''; }, 1500);
}

// =========================================================================
// VINCULACIÓN DE EVENTOS
// =========================================================================
function bindUIEvents() {
  document.getElementById('btn-roll-dice')?.addEventListener('click', handleRollDice);
  document.getElementById('btn-new-game')?.addEventListener('click', () => {
    if (isLiveMode) return;
    if (game.rolls > 0 && game.phase !== 'victory') {
      if (!window.confirm('¿Seguro que quieres reiniciar la partida desde la casilla de Salida?')) return;
    }
    resetGame();
  });

  document.getElementById('btn-sound-toggle')?.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    const icon = document.getElementById('icon-sound');
    if (icon) icon.className = soundEnabled ? 'fas fa-volume-up' : 'fas fa-volume-mute';
  });

  document.getElementById('btn-run-sql')?.addEventListener('click', handleCheckSql);
  document.getElementById('btn-clear-sql')?.addEventListener('click', () => {
    const inp = document.getElementById('oca-sql-input');
    if (inp) { inp.value = ''; inp.focus(); }
  });

  document.getElementById('oca-sql-input')?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleCheckSql();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && game.phase === 'ready_to_roll' && !isAnimating) {
      const tag = document.activeElement?.tagName;
      if (tag !== 'TEXTAREA' && tag !== 'INPUT' && tag !== 'BUTTON') {
        const rootVisible = !document.getElementById('oca-root')?.classList.contains('d-none');
        if (rootVisible) {
          e.preventDefault();
          handleRollDice();
        }
      }
    }
  });

  document.getElementById('btn-show-hint')?.addEventListener('click', () => {
    const q = getCurrentQuestion();
    if (!q) return;
    if (!game.hintRevealed) {
      game.hintRevealed = true;
      game.hintsUsed++;
      saveLocalState();
    }
    const box = document.getElementById('challenge-hint-box');
    if (box) {
      box.innerHTML = `<i class="fas fa-lightbulb me-2"></i><strong>Pista:</strong> ${escapeHtml(q.pista)}`;
      box.classList.remove('d-none');
    }
  });

  document.getElementById('btn-teacher-solution')?.addEventListener('click', () => {
    const q = getCurrentQuestion();
    const inp = document.getElementById('oca-sql-input');
    if (q && inp) {
      inp.value = q.solucion;
      inp.focus();
    }
  });

  document.getElementById('btn-toggle-schema')?.addEventListener('click', async () => {
    const drawer = document.getElementById('challenge-schema-drawer');
    if (!drawer) return;
    const willOpen = drawer.classList.contains('d-none');
    drawer.classList.toggle('d-none', !willOpen);
    if (willOpen) {
      schemaShowAllTables = false;
      await renderSchemaInspector();
    }
  });

  document.getElementById('btn-close-schema')?.addEventListener('click', () => {
    document.getElementById('challenge-schema-drawer')?.classList.add('d-none');
  });

  document.getElementById('btn-schema-all-tables')?.addEventListener('click', async () => {
    schemaShowAllTables = !schemaShowAllTables;
    const btn = document.getElementById('btn-schema-all-tables');
    if (btn) btn.textContent = schemaShowAllTables ? 'Solo tabla objetivo' : 'Todas las tablas';
    await renderSchemaInspector();
  });

  document.getElementById('btn-victory-replay')?.addEventListener('click', () => {
    const modalEl = document.getElementById('modalOcaVictory');
    bootstrap.Modal.getInstance(modalEl)?.hide();
    resetGame();
  });

  document.getElementById('btn-victory-back')?.addEventListener('click', () => {
    window.location.href = backUrl;
  });

  // Eventos del Modo En Vivo
  document.getElementById('btn-open-join-live')?.addEventListener('click', openJoinLiveModal);
  document.getElementById('btn-confirm-join-pin')?.addEventListener('click', () => {
    joinLiveRoomByPin(document.getElementById('input-live-pin')?.value || '');
  });
  document.getElementById('input-live-pin')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      joinLiveRoomByPin(e.target.value);
    }
  });
  document.getElementById('btn-leave-live-lobby')?.addEventListener('click', leaveLiveRoomToSolo);
  document.getElementById('btn-podium-exit-to-solo')?.addEventListener('click', leaveLiveRoomToSolo);
  document.getElementById('btn-podium-join-another')?.addEventListener('click', () => {
    leaveLiveRoomToSolo();
    openJoinLiveModal();
  });
}

// =========================================================================
// MODO COMPETITIVO EN VIVO (UNIRSE POR PIN, LOBBY, SYNC Y PODIO)
// =========================================================================
async function openJoinLiveModal() {
  const errEl = document.getElementById('join-live-error');
  const inp = document.getElementById('input-live-pin');
  if (errEl) errEl.classList.add('d-none');
  if (inp) inp.value = '';

  const modalEl = document.getElementById('modalJoinOcaLive');
  if (modalEl) {
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
    setTimeout(() => inp?.focus(), 200);
  }

  // Detectar salas abiertas en la clase del alumno para unirse en 1 clic
  const openWrap = document.getElementById('join-live-open-rooms');
  if (!openWrap || !claseId) return;
  openWrap.classList.add('d-none');
  try {
    const q = fb.query(fb.collection(db, 'oca_live'), fb.where('claseId', '==', claseId));
    const snap = await fb.getDocs(q);
    const active = [];
    snap.forEach(d => {
      const r = d.data();
      if (r.estado === 'lobby' || r.estado === 'playing') active.push({ id: d.id, ...r });
    });
    if (active.length === 0) return;

    active.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
    openWrap.innerHTML = `
      <div class="small text-info fw-bold mb-1"><i class="fas fa-satellite-dish me-1"></i>Sala activa detectada en tu clase:</div>
      ${active.slice(0, 2).map(r => `
        <button type="button" class="btn btn-sm btn-outline-warning w-100 d-flex justify-content-between align-items-center mb-1" data-quick-pin="${r.pin}">
          <span>🦆 PIN <strong class="font-monospace">${formatPin(r.pin)}</strong> (${r.estado === 'lobby' ? 'En Lobby' : 'En Carrera'})</span>
          <span class="badge bg-warning text-dark">Entrar →</span>
        </button>
      `).join('')}
    `;
    openWrap.classList.remove('d-none');
    openWrap.querySelectorAll('[data-quick-pin]').forEach(btn => {
      btn.addEventListener('click', () => joinLiveRoomByPin(btn.dataset.quickPin));
    });
  } catch (_) {}
}

async function joinLiveRoomByPin(rawPin, { silentModal = false } = {}) {
  const cleanPin = normalizePin(rawPin);
  const errEl = document.getElementById('join-live-error');
  const setErr = (msg) => {
    if (errEl) { errEl.textContent = msg; errEl.classList.remove('d-none'); }
    if (silentModal) showToast('⚠️', msg, 'warning');
  };

  if (cleanPin.length !== 6) {
    setErr('El PIN debe tener exactamente 6 dígitos.');
    return;
  }

  try {
    const q = fb.query(fb.collection(db, 'oca_live'), fb.where('pin', '==', cleanPin));
    const snap = await fb.getDocs(q);
    const candidates = [];
    snap.forEach(d => candidates.push({ id: d.id, ...d.data() }));
    const openRoom = candidates.find(r => r.estado !== 'finished') || candidates[0];

    if (!openRoom) {
      setErr(`No se encontró ninguna sala de La Oca SQL con el PIN ${formatPin(cleanPin)}.`);
      return;
    }

    if (openRoom.estado === 'finished') {
      const meSnap = await fb.getDoc(fb.doc(db, 'oca_live', openRoom.id, 'jugadores', user.uid));
      if (!meSnap.exists()) {
        setErr('Esa carrera ya ha finalizado.');
        return;
      }
    }

    const modalEl = document.getElementById('modalJoinOcaLive');
    if (modalEl) bootstrap.Modal.getInstance(modalEl)?.hide();

    await attachToLiveRoom(openRoom.id);
  } catch (err) {
    console.error('[oca-sql] Error uniéndose a sala En Vivo:', err);
    setErr(`Error conectando con la sala: ${err.message}`);
  }
}

async function attachToLiveRoom(roomId) {
  detachLiveListeners();

  const roomRef = fb.doc(db, 'oca_live', roomId);
  const roomSnap = await fb.getDoc(roomRef);
  if (!roomSnap.exists()) {
    showToast('⚠️', 'La sala En Vivo ya no existe.', 'warning');
    return;
  }

  const rData = roomSnap.data();
  const playerRef = fb.doc(db, 'oca_live', roomId, 'jugadores', user.uid);
  const existingPlayer = await fb.getDoc(playerRef);

  if (!existingPlayer.exists() && rData.estado !== 'finished') {
    await fb.setDoc(playerRef, {
      uid: user.uid,
      nombre: userDoc.nombre || user.email.split('@')[0],
      email: user.email || '',
      rol: userDoc.rol || 'alumno',
      avatarConfig: userDoc.avatarConfig || null,
      position: 0,
      rolls: 0,
      turns: 0,
      ocasHit: 0,
      hadPenalty: false,
      consultasVerdes: 0,
      consultasAmarillas: 0,
      consultasRojas: 0,
      pendingQueries: 0,
      penaltyLabel: '',
      llegado: false,
      finishTimeMs: null,
      elapsedSec: 0,
      joinedAtMs: Date.now(),
      updatedAtMs: Date.now()
    });
  } else if (existingPlayer.exists()) {
    // Restaurar progreso básico si el alumno recargó en medio de la carrera
    const pData = existingPlayer.data();
    if (rData.estado === 'playing') {
      game = createFreshGameState();
      game.position = Number(pData.position || 0);
      game.rolls = Number(pData.rolls || 0);
      game.turns = Number(pData.turns || 0);
      game.ocasHit = Number(pData.ocasHit || 0);
      game.hadPenalty = Boolean(pData.hadPenalty);
      game.solvedCount = Number(pData.consultasVerdes || 0);
      game.yellowCount = Number(pData.consultasAmarillas || 0);
      game.redCount = Number(pData.consultasRojas || 0);
      game.wrongAttempts = game.yellowCount + game.redCount;
      if (pData.llegado) game.phase = 'victory';
      liveRaceStartedRoomId = roomId;
    }
  }

  isLiveMode = true;
  liveRoomId = roomId;
  liveRoomData = { id: roomId, ...rData };

  const url = new URL(window.location.href);
  url.searchParams.set('roomId', roomId);
  url.searchParams.delete('joinLive');
  url.searchParams.delete('livePin');
  window.history.replaceState({}, '', url.toString());

  liveUnsubRoom = fb.onSnapshot(roomRef, (docSnap) => {
    if (!docSnap.exists()) {
      showToast('ℹ️', 'El docente cerró la sala En Vivo.', 'info');
      leaveLiveRoomToSolo();
      return;
    }
    liveRoomData = { id: docSnap.id, ...docSnap.data() };
    handleLiveStateUpdate();
  });

  liveUnsubPlayers = fb.onSnapshot(fb.collection(db, 'oca_live', roomId, 'jugadores'), (qSnap) => {
    const arr = [];
    qSnap.forEach(d => arr.push({ uid: d.id, ...d.data() }));
    livePlayers = arr;
    handleLiveStateUpdate();
  });
}

function detachLiveListeners() {
  if (liveUnsubRoom) { liveUnsubRoom(); liveUnsubRoom = null; }
  if (liveUnsubPlayers) { liveUnsubPlayers(); liveUnsubPlayers = null; }
  if (liveTimerInterval) { clearInterval(liveTimerInterval); liveTimerInterval = null; }
}

async function leaveLiveRoomToSolo() {
  if (liveRoomId && liveRoomData?.estado === 'lobby') {
    try {
      await fb.deleteDoc(fb.doc(db, 'oca_live', liveRoomId, 'jugadores', user.uid));
    } catch (_) {}
  }
  detachLiveListeners();
  isLiveMode = false;
  liveRoomId = null;
  liveRoomData = null;
  livePlayers = [];
  liveRaceStartedRoomId = null;

  const url = new URL(window.location.href);
  url.searchParams.delete('roomId');
  url.searchParams.delete('joinLive');
  url.searchParams.delete('livePin');
  window.history.replaceState({}, '', url.toString());

  document.getElementById('oca-live-lobby-view')?.classList.add('d-none');
  document.getElementById('oca-live-podium-view')?.classList.add('d-none');
  document.getElementById('oca-live-playing-bar')?.classList.add('d-none');
  document.getElementById('oca-live-finished-wait')?.classList.add('d-none');
  document.getElementById('btn-new-game')?.classList.remove('d-none');
  document.getElementById('hud-next-xp')?.classList.remove('d-none');
  document.getElementById('oca-root')?.classList.remove('d-none');

  setText('oca-navbar-subtitle', 'Consultas Básicas · 1 Tabla');

  game = loadLocalState() || createFreshGameState();
  await syncFullUI();
  updatePawnPosition(false);
}

function getLiveElapsedSec() {
  const startMs = liveRoomData?.startedAt?.toMillis
    ? liveRoomData.startedAt.toMillis()
    : (liveRoomData?.startedAtMs || Date.now());
  return Math.max(0, Math.floor((Date.now() - startMs) / 1000));
}

async function handleLiveStateUpdate() {
  if (!isLiveMode || !liveRoomData) return;

  setText('oca-navbar-subtitle', `🔴 EN VIVO · PIN ${formatPin(liveRoomData.pin)}`);

  const lobbyView = document.getElementById('oca-live-lobby-view');
  const podiumView = document.getElementById('oca-live-podium-view');
  const rootView = document.getElementById('oca-root');

  // 1. LOBBY
  if (liveRoomData.estado === 'lobby') {
    rootView?.classList.add('d-none');
    podiumView?.classList.add('d-none');
    lobbyView?.classList.remove('d-none');

    setText('student-lobby-pin', formatPin(liveRoomData.pin));
    const metaParts = [];
    if (liveRoomData.docenteNombre) metaParts.push(`Docente: ${liveRoomData.docenteNombre}`);
    if (liveRoomData.claseNombre) metaParts.push(liveRoomData.claseNombre);
    setText('student-lobby-meta', metaParts.length ? `${metaParts.join(' · ')} — Esperando inicio...` : 'Esperando a que el docente inicie la carrera...');
    setText('student-lobby-count', String(livePlayers.length));

    const grid = document.getElementById('student-lobby-players');
    if (grid) {
      const ordered = [...livePlayers].sort((a, b) => Number(a.joinedAtMs || 0) - Number(b.joinedAtMs || 0));
      grid.innerHTML = ordered.map(p => {
        const av = getUserAvatarUrl({ uid: p.uid, nombre: p.nombre, email: p.email, avatarConfig: p.avatarConfig });
        const isMe = p.uid === user.uid;
        return `
          <div class="oca-lobby-chip ${isMe ? 'border-warning' : ''}">
            <img src="${av}" alt="">
            <div class="overflow-hidden">
              <div class="fw-bold text-truncate">${escapeHtml(p.nombre || 'Alumno')} ${isMe ? '<span class="badge bg-warning text-dark ms-1">Tú</span>' : ''}</div>
              <div class="small text-success"><i class="fas fa-check-circle me-1"></i>En Salida</div>
            </div>
          </div>
        `;
      }).join('');
    }
    return;
  }

  // 2. CARRERA EN CURSO
  if (liveRoomData.estado === 'playing') {
    lobbyView?.classList.add('d-none');
    podiumView?.classList.add('d-none');
    rootView?.classList.remove('d-none');
    document.getElementById('oca-live-playing-bar')?.classList.remove('d-none');
    document.getElementById('btn-new-game')?.classList.add('d-none');
    document.getElementById('hud-next-xp')?.classList.add('d-none');

    setText('student-live-pin-mini', formatPin(liveRoomData.pin));

    if (liveRaceStartedRoomId !== liveRoomId) {
      liveRaceStartedRoomId = liveRoomId;
      game = createFreshGameState();
      game.eventTitle = '🏁 ¡CARRERA EN VIVO INICIADA!';
      game.eventDesc = '¡Tira el dado y llega primero al Jardín de la Oca (casilla 63)!';
      playSfx('oca');
      await syncFullUI();
      requestAnimationFrame(() => updatePawnPosition(false));
    }

    if (!liveTimerInterval) {
      const tick = () => setText('student-live-timer', formatElapsedTime(getLiveElapsedSec()));
      tick();
      liveTimerInterval = setInterval(tick, 1000);
    }

    // Actualizar puesto en directo y semáforo del alumno
    const sorted = sortOcaLivePlayers(livePlayers);
    const myIdx = sorted.findIndex(p => p.uid === user.uid);
    const myRank = myIdx >= 0 ? myIdx + 1 : 1;
    const finishedCnt = sorted.filter(p => p.llegado).length;

    setText('student-live-rank-badge', `Puesto #${myRank} / ${Math.max(1, sorted.length)}`);
    setText('student-live-finished-count', String(finishedCnt));
    setText('student-live-total-count', String(sorted.length));
    setText('student-live-green', `🟢 ${game.solvedCount}`);
    setText('student-live-yellow', `🟡 ${game.yellowCount}`);
    setText('student-live-red', `🔴 ${game.redCount}`);

    const waitBanner = document.getElementById('oca-live-finished-wait');
    if (game.phase === 'victory') {
      waitBanner?.classList.remove('d-none');
      setText('student-live-wait-rank', `Puesto provisional: ${myRank <= 3 ? ['🥇 1º', '🥈 2º', '🥉 3º'][myRank - 1] : `#${myRank}`}`);
      setText('student-live-wait-desc', `En Meta: ${finishedCnt} de ${sorted.length} corredores. Esperando a que lleguen todos o el docente publique el podio oficial...`);
    } else {
      waitBanner?.classList.add('d-none');
    }
    return;
  }

  // 3. PODIO FINAL
  if (liveRoomData.estado === 'finished') {
    if (liveTimerInterval) { clearInterval(liveTimerInterval); liveTimerInterval = null; }
    lobbyView?.classList.add('d-none');
    rootView?.classList.add('d-none');
    podiumView?.classList.remove('d-none');

    setText('student-podium-subtitle', `PIN ${formatPin(liveRoomData.pin)}${liveRoomData.claseNombre ? ` · ${liveRoomData.claseNombre}` : ''}`);
    const rankings = Array.isArray(liveRoomData.rankings) && liveRoomData.rankings.length > 0
      ? liveRoomData.rankings
      : sortOcaLivePlayers(livePlayers);

    const cont = document.getElementById('student-podium-container');
    if (cont) cont.innerHTML = renderOcaLivePodiumHtml(rankings, { currentUid: user.uid });

    // Refrescar XP de la navbar desde Firestore tras reparto de premios
    try {
      const freshU = await fb.getDoc(fb.doc(db, 'usuarios', user.uid));
      if (freshU.exists()) {
        const d = freshU.data();
        userDoc.puntosTotal = d.puntosTotal;
        userDoc.logros = d.logros;
        userDoc.ocaSqlStats = d.ocaSqlStats;
        setText('user-points', String(d.puntosTotal || 0));
      }
    } catch (_) {}

    if (livePodiumConfettiRoomId !== liveRoomId && typeof window.confetti === 'function') {
      livePodiumConfettiRoomId = liveRoomId;
      window.confetti({ particleCount: 120, spread: 80, origin: { y: 0.55 } });
    }
  }
}

async function syncLivePlayerProgress(extraFields = {}) {
  if (!isLiveMode || !liveRoomId || liveRoomData?.estado !== 'playing') return;
  try {
    await fb.updateDoc(fb.doc(db, 'oca_live', liveRoomId, 'jugadores', user.uid), {
      position: game.position,
      rolls: game.rolls,
      turns: game.turns,
      ocasHit: game.ocasHit,
      hadPenalty: game.hadPenalty,
      consultasVerdes: game.solvedCount,
      consultasAmarillas: game.yellowCount,
      consultasRojas: game.redCount,
      pendingQueries: game.pendingQueries,
      penaltyLabel: game.penaltyLabel || '',
      updatedAtMs: Date.now(),
      ...extraFields
    });
  } catch (err) {
    console.warn('[oca-sql] Error sincronizando progreso En Vivo:', err);
  }
}

// =========================================================================
// FLUJO PRINCIPAL DEL JUEGO DE LA OCA
// =========================================================================
async function resetGame() {
  game = createFreshGameState();
  saveLocalState();
  await syncFullUI();
  updatePawnPosition(false);
}

function addLog(text, kind = 'info') {
  game.log.unshift({ text, kind, ts: Date.now() });
  if (game.log.length > 25) game.log.length = 25;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function handleRollDice() {
  if (isAnimating || game.phase !== 'ready_to_roll') return;
  isAnimating = true;
  updateControlsAvailability();

  const dieEl = document.getElementById('oca-die');
  const rollValue = Math.floor(Math.random() * 6) + 1;

  playSfx('roll');
  dieEl?.classList.add('is-rolling');
  const rollTicks = isLiveMode ? 4 : 7;
  for (let i = 0; i < rollTicks; i++) {
    dieEl?.setAttribute('data-face', String(Math.floor(Math.random() * 6) + 1));
    await sleep(55);
  }
  dieEl?.classList.remove('is-rolling');
  dieEl?.setAttribute('data-face', String(rollValue));

  game.lastDice = rollValue;
  game.rolls++;

  const steps = [];
  let cur = game.position;
  let dir = 1;
  for (let s = 0; s < rollValue; s++) {
    if (cur === 63) dir = -1;
    cur += dir;
    steps.push(cur);
  }

  const bounced = game.position + rollValue > 63;
  setEventBanner(
    `🎲 Sacaste un ${rollValue}`,
    bounced
      ? `¡Te pasaste de 63! Rebotas hasta la casilla ${cur}.`
      : `Avanzando hasta la casilla ${cur}...`
  );

  const hopDelay = isLiveMode ? 95 : 135;
  for (const nextPos of steps) {
    game.position = nextPos;
    if (!game.visitedSquares.includes(nextPos)) game.visitedSquares.push(nextPos);
    updatePawnPosition(true);
    playSfx('hop');
    await sleep(hopDelay);
  }

  addLog(`🎲 Tirada #${game.rolls}: sacaste un ${rollValue} → llegas a la casilla ${game.position}.`, 'info');
  await resolveSquareEffect(game.position);

  isAnimating = false;
  saveLocalState();
  await syncLivePlayerProgress();
  await syncFullUI();
}

async function resolveSquareEffect(pos) {
  const sq = OCA_BOARD[pos - 1];
  if (!sq) return;

  // 1. META (63)
  if (sq.type === 'meta') {
    game.turns++;
    addLog('🏆 ¡Llegaste al Jardín de la Oca (casilla 63)!', 'oca');
    await triggerVictory();
    return;
  }

  // 2. OCA (5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59)
  if (sq.type === 'oca') {
    game.ocasHit++;
    playSfx('oca');
    setEventBanner('🦆 ¡De oca a oca y tiro porque me toca!', sq.phrase);
    addLog(`🦆 Casilla ${sq.num} (Oca) → saltas a la casilla ${sq.target} y vuelves a tirar.`, 'oca');
    showJumpArc(sq.num, sq.target, false);
    await sleep(isLiveMode ? 280 : 420);

    game.position = sq.target;
    if (!game.visitedSquares.includes(sq.target)) game.visitedSquares.push(sq.target);
    updatePawnPosition(true);
    cellElements.get(sq.target)?.classList.add('is-jump-flash');
    setTimeout(() => cellElements.get(sq.target)?.classList.remove('is-jump-flash'), 700);

    if (sq.target === 63) {
      game.turns++;
      await sleep(300);
      await triggerVictory();
      return;
    }

    game.phase = 'ready_to_roll';
    return;
  }

  // 3. PUENTES (6 ↔ 12) y DADOS (26 ↔ 53)
  if (sq.type === 'puente' || sq.type === 'dados') {
    playSfx('oca');
    const title = sq.type === 'puente'
      ? '🌉 ¡De puente a puente y tiro porque me lleva la corriente!'
      : '🎲 ¡De dado a dado y tiro porque me ha tocado!';
    setEventBanner(title, sq.phrase);
    addLog(`${sq.icon} Casilla ${sq.num} (${sq.label}) → saltas a la casilla ${sq.target} y vuelves a tirar.`, 'oca');
    showJumpArc(sq.num, sq.target, sq.target < sq.num);
    await sleep(isLiveMode ? 280 : 420);

    game.position = sq.target;
    if (!game.visitedSquares.includes(sq.target)) game.visitedSquares.push(sq.target);
    updatePawnPosition(true);
    cellElements.get(sq.target)?.classList.add('is-jump-flash');
    setTimeout(() => cellElements.get(sq.target)?.classList.remove('is-jump-flash'), 700);

    game.phase = 'ready_to_roll';
    return;
  }

  // 4. LABERINTO (42 → 30) o CALAVERA (58 → 1)
  if (sq.type === 'laberinto' || sq.type === 'calavera') {
    game.hadPenalty = true;
    playSfx('penalty');
    setEventBanner(`${sq.icon} ${sq.label}`, sq.phrase);
    addLog(`${sq.icon} Casilla ${sq.num} (${sq.label}) → retrocedes a la casilla ${sq.target}.`, 'penalty');
    showJumpArc(sq.num, sq.target, true);
    await sleep(isLiveMode ? 340 : 500);

    game.position = sq.target;
    if (!game.visitedSquares.includes(sq.target)) game.visitedSquares.push(sq.target);
    updatePawnPosition(true);
    cellElements.get(sq.target)?.classList.add('is-jump-flash');
    setTimeout(() => cellElements.get(sq.target)?.classList.remove('is-jump-flash'), 700);

    const destSq = OCA_BOARD[sq.target - 1];
    startChallengeForTheme(destSq.themeId, 1, 0, '');
    return;
  }

  // 5. PENALIZACIONES POR TURNOS: POSADA (19 -> 2), POZO (31 -> 2), CÁRCEL (52 -> 3)
  if (sq.type === 'posada' || sq.type === 'pozo' || sq.type === 'carcel') {
    game.hadPenalty = true;
    playSfx('penalty');
    const nTurns = sq.penaltyTurns || 2;
    setEventBanner(`${sq.icon} ${sq.label} · ${nTurns} turnos de penalización`, sq.phrase);
    addLog(`${sq.icon} Casilla ${sq.num} (${sq.label}): ${nTurns} consultas pendientes (1 por turno).`, 'penalty');
    const randomThemeId = pickRandomTheme();
    startChallengeForTheme(randomThemeId, nTurns, nTurns, sq.label);
    return;
  }

  // 6. CASILLA TEMÁTICA ESTÁNDAR (1 consulta)
  const theme = OCA_THEMES[sq.themeId];
  setEventBanner(
    `${theme.icon} Casilla ${sq.num} · ${theme.name}`,
    `Resuelve esta consulta SQL de una sola tabla sobre ${theme.name} para volver a tirar el dado.`
  );
  startChallengeForTheme(sq.themeId, 1, 0, '');
}

function pickRandomTheme() {
  return OCA_THEME_ORDER[Math.floor(Math.random() * OCA_THEME_ORDER.length)];
}

function pickRandomQuestionForTheme(themeId) {
  const pool = OCA_QUESTIONS[themeId] || [];
  const unused = pool.filter(q => !game.askedQuestionIds.includes(q.id));
  const candidates = unused.length > 0 ? unused : pool;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  if (chosen && !game.askedQuestionIds.includes(chosen.id)) {
    game.askedQuestionIds.push(chosen.id);
  }
  return chosen;
}

function startChallengeForTheme(themeId, pendingCount, penaltyTotal, penaltyLabel) {
  const q = pickRandomQuestionForTheme(themeId);
  game.phase = 'solving';
  game.pendingQueries = pendingCount;
  game.penaltyTotal = penaltyTotal;
  game.penaltyLabel = penaltyLabel;
  game.currentThemeId = themeId;
  game.currentQuestionId = q ? q.id : null;
  game.hintRevealed = false;
}

function getCurrentQuestion() {
  if (!game.currentThemeId || !game.currentQuestionId) return null;
  const pool = OCA_QUESTIONS[game.currentThemeId] || [];
  return pool.find(q => q.id === game.currentQuestionId) || null;
}

// =========================================================================
// VALIDACIÓN DE CONSULTAS SQL (SEMÁFORO 🟢 VERDE · 🟡 AMARILLO · 🔴 ROJO)
// =========================================================================
function validateSingleTableConstraints(sql) {
  const cleaned = sql
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/'(?:''|[^'])*'/g, "''")
    .replace(/"(?:""|[^"])*"/g, '""');

  if (!/^\s*SELECT\b/i.test(cleaned)) {
    return 'Solo se permiten consultas de lectura (SELECT) en La Oca SQL.';
  }
  if (/\bGROUP\s+BY\b/i.test(cleaned)) {
    return 'En La Oca SQL las consultas son básicas: no se usa GROUP BY.';
  }
  if (/\bHAVING\b/i.test(cleaned)) {
    return 'En La Oca SQL las consultas son básicas: no se usa HAVING.';
  }
  if (/\b(JOIN|UNION|INTERSECT|EXCEPT)\b/i.test(cleaned)) {
    return 'En La Oca SQL todas las consultas son de una sola tabla (sin JOIN ni UNION).';
  }
  const selectMatches = cleaned.match(/\bSELECT\b/gi) || [];
  if (selectMatches.length > 1) {
    return 'En La Oca SQL las consultas son simples de una sola tabla (sin subconsultas).';
  }
  const fromMatch = cleaned.match(/\bFROM\s+([^;]+?)(?:\bWHERE\b|\bORDER\s+BY\b|\bLIMIT\b|$)/i);
  if (fromMatch && fromMatch[1].includes(',')) {
    return 'Solo puedes consultar una única tabla en la cláusula FROM (sin comas entre tablas).';
  }
  return null;
}

async function recordRedError(msg) {
  playSfx('err');
  game.redCount++;
  game.wrongAttempts++;
  saveLocalState();
  updateHudStats();
  showChallengeFeedback('red', msg);
  await syncLivePlayerProgress();
}

async function recordYellowError(msg) {
  playSfx('err');
  game.yellowCount++;
  game.wrongAttempts++;
  saveLocalState();
  updateHudStats();
  showChallengeFeedback('yellow', msg);
  await syncLivePlayerProgress();
}

async function handleCheckSql() {
  if (game.phase !== 'solving') return;
  const q = getCurrentQuestion();
  if (!q) return;

  const inputEl = document.getElementById('oca-sql-input');
  const query = (inputEl?.value || '').trim();
  if (!query) {
    showChallengeFeedback('red', 'Escribe una consulta SQL antes de comprobar.');
    return;
  }

  // 🔴 Reglas del juego (1 sola tabla, sin GROUP BY / HAVING / JOIN)
  const constraintError = validateSingleTableConstraints(query);
  if (constraintError) {
    await recordRedError(constraintError);
    return;
  }

  // 🔴 Errores tipográficos / sintaxis MariaDB
  const typoCheck = hasSqlSyntaxTypos(query);
  if (typoCheck?.hasError) {
    await recordRedError(typoCheck.error || 'Error de sintaxis SQL.');
    return;
  }

  const mariaCheck = validateMariaDbSyntax(query);
  if (mariaCheck && !mariaCheck.valid) {
    await recordRedError(mariaCheck.error || 'Error de sintaxis MariaDB.');
    return;
  }

  let dbAlumno = null;
  let dbSolucion = null;
  try {
    dbAlumno = await getThemeDbInstance(game.currentThemeId);
    dbSolucion = await getThemeDbInstance(game.currentThemeId);

    const adaptedUserSql = adaptSqlForSqlite(query);
    const adaptedSolSql = adaptSqlForSqlite(q.solucion);

    let resAlumno = [];
    try {
      resAlumno = dbAlumno.exec(adaptedUserSql);
    } catch (sqlErr) {
      // 🔴 Error de ejecución SQLite (columna/tabla inexistente o sintaxis inválida)
      renderResultTable([]);
      await recordRedError(`Error SQL: ${sqlErr.message}`);
      return;
    }

    renderResultTable(resAlumno);

    const resSolucion = dbSolucion.exec(adaptedSolSql);
    const isCorrect = compareResults(
      resAlumno,
      resSolucion,
      false,
      false,
      dbAlumno,
      q.solucion,
      query,
      null,
      { enunciado: q.enunciado }
    );

    if (isCorrect) {
      // 🟢 Consulta acertada
      await handleQuerySuccess(q);
    } else {
      // 🟡 Consulta SQL válida, pero resultado distinto al pedido
      const gotRows = resAlumno[0]?.values?.length || 0;
      const expRows = resSolucion[0]?.values?.length || 0;
      const gotCols = resAlumno[0]?.columns?.length || 0;
      const expCols = resSolucion[0]?.columns?.length || 0;

      let hintDiag = 'SQL válido, pero los datos no coinciden con lo pedido en el enunciado.';
      if (gotCols !== expCols) {
        hintDiag = `SQL válido, pero devuelve ${gotCols} columna(s) en lugar de ${expCols}. Revisa tu SELECT.`;
      } else if (gotRows !== expRows) {
        hintDiag = `SQL válido, pero devuelve ${gotRows} fila(s) en lugar de ${expRows}. Revisa tu WHERE, DISTINCT o LIMIT.`;
      } else {
        hintDiag = 'Mismo número de filas y columnas, pero los valores u ordenación (ORDER BY) no coinciden.';
      }
      await recordYellowError(hintDiag);
    }
  } catch (err) {
    console.error('[oca-sql] Error ejecutando consulta:', err);
    showChallengeFeedback('red', `Error interno: ${err.message}`);
  } finally {
    try { dbAlumno?.close(); } catch (_) {}
    try { dbSolucion?.close(); } catch (_) {}
  }
}

async function handleQuerySuccess(q) {
  playSfx('ok');
  game.solvedCount++;
  game.turns++;
  if (!game.solvedQuestionIds.includes(q.id)) {
    game.solvedQuestionIds.push(q.id);
  }
  game.pendingQueries = Math.max(0, game.pendingQueries - 1);

  const theme = OCA_THEMES[game.currentThemeId];
  addLog(`🟢 Consulta acertada (${theme.shortName} · tabla ${q.tabla}).`, 'success');

  if (game.pendingQueries > 0) {
    const doneTurns = game.penaltyTotal - game.pendingQueries;
    showToast('✅', `¡Turno ${doneTurns}/${game.penaltyTotal} superado! Queda(n) ${game.pendingQueries} consulta(s) de penalización.`, 'success');
    const nextTheme = pickRandomTheme();
    startChallengeForTheme(nextTheme, game.pendingQueries, game.penaltyTotal, game.penaltyLabel);
    setEventBanner(
      `⏳ ${game.penaltyLabel} · Turno ${doneTurns + 1} de ${game.penaltyTotal}`,
      `¡Consulta anterior superada! Resuelve esta siguiente pregunta (${OCA_THEMES[nextTheme].name}) para cumplir el turno.`
    );
    saveLocalState();
    await syncLivePlayerProgress();
    await syncFullUI();
    showChallengeFeedback('green', `¡Correcto! Turno ${doneTurns} superado. Ahora resuelve la siguiente consulta de penalización.`);
    return;
  }

  game.phase = 'ready_to_roll';
  game.penaltyTotal = 0;
  game.penaltyLabel = '';
  game.currentThemeId = null;
  game.currentQuestionId = null;
  game.hintRevealed = false;

  setEventBanner('🟢 ¡Consulta correcta! Dado desbloqueado', 'Ya puedes tirar el dado para continuar tu avance por el tablero.');
  showToast('🎲', '¡Consulta correcta! Ya puedes volver a tirar el dado.', 'success');

  saveLocalState();
  await syncLivePlayerProgress();
  await syncFullUI();
}

// =========================================================================
// VICTORIA (MODO EN VIVO Y MODO INDIVIDUAL)
// =========================================================================
async function triggerVictory() {
  game.phase = 'victory';
  playSfx('win');
  setEventBanner('🏆 ¡Jardín de la Oca alcanzado!', '¡Enhorabuena! Has completado las 63 casillas de La Oca SQL.');

  if (typeof window.confetti === 'function') {
    window.confetti({ particleCount: 100, spread: 75, origin: { y: 0.55 } });
  }

  // En MODO EN VIVO: registrar llegada instantánea por velocidad y esperar al podio oficial del docente
  if (isLiveMode) {
    const elapsedSec = getLiveElapsedSec();
    await syncLivePlayerProgress({
      position: 63,
      llegado: true,
      finishTimeMs: Date.now(),
      elapsedSec,
      pendingQueries: 0,
      penaltyLabel: ''
    });
    showToast('🏆', `¡Llegaste al Jardín de la Oca en ${formatElapsedTime(elapsedSec)}! Esperando al podio oficial...`, 'success');
    return;
  }

  // MODO INDIVIDUAL
  saveLocalState();

  const totalAttempts = game.solvedCount + game.wrongAttempts;
  const accuracy = totalAttempts > 0 ? Math.round((game.solvedCount / totalAttempts) * 100) : 100;

  setText('vic-rolls', String(game.rolls));
  setText('vic-solved', String(game.solvedCount));
  setText('vic-accuracy', `${accuracy}%`);

  const xpBox = document.getElementById('victory-xp-box');
  const medalsBox = document.getElementById('victory-medals-box');
  xpBox?.classList.add('d-none');
  medalsBox?.classList.add('d-none');

  if (!isTeacherPreview) {
    try {
      const stats = getOcaStats();
      const nextWins = Number(stats.victorias || 0) + 1;
      const xpGained = calculateOcaLogarithmicXp(nextWins);
      const prevUnique = Array.isArray(stats.preguntasUnicasResueltas) ? stats.preguntasUnicasResueltas : [];
      const mergedUnique = Array.from(new Set([...prevUnique, ...game.solvedQuestionIds]));
      const prevBest = stats.mejorTiradas ? Number(stats.mejorTiradas) : null;
      const nextBest = prevBest ? Math.min(prevBest, game.rolls) : game.rolls;

      const nextStats = {
        ...stats,
        victorias: nextWins,
        partidasJugadas: Number(stats.partidasJugadas || 0) + 1,
        mejorTiradas: nextBest,
        consultasResueltasTotal: Number(stats.consultasResueltasTotal || 0) + game.solvedCount,
        preguntasUnicasResueltas: mergedUnique,
        fallosTotal: Number(stats.fallosTotal || 0) + game.wrongAttempts,
        ultimaPartida: new Date().toISOString()
      };

      // Desbloquear medallas en userDoc.logros usando window.MEDALLAS_CATALOGO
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

      tryUnlock('oca_first_win');
      if (game.wrongAttempts === 0 && game.hintsUsed === 0 && game.solvedCount > 0) tryUnlock('oca_perfect');
      if (game.rolls <= 15) tryUnlock('oca_speed');
      if (game.hadPenalty) tryUnlock('oca_survivor');
      if (nextWins >= 5 || mergedUnique.length >= 40) tryUnlock('oca_master');

      const nextPoints = Number(userDoc.puntosTotal || 0) + xpGained;
      await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), {
        ocaSqlStats: nextStats,
        puntosTotal: nextPoints,
        logros: userLogros
      });

      userDoc.ocaSqlStats = nextStats;
      userDoc.puntosTotal = nextPoints;
      userDoc.logros = userLogros;
      setText('user-points', String(nextPoints));

      if (claseId) {
        await fb.addDoc(fb.collection(db, 'partidas_oca_sql'), {
          uid: user.uid,
          email: user.email,
          nombreAlumno: userDoc.nombre || user.email.split('@')[0],
          claseId,
          modo: 'individual',
          tiradas: game.rolls,
          turnos: game.turns,
          consultasResueltas: game.solvedCount,
          consultasVerdes: game.solvedCount,
          consultasAmarillas: game.yellowCount,
          consultasRojas: game.redCount,
          fallos: game.wrongAttempts,
          pistas: game.hintsUsed,
          precision: accuracy,
          ocasSaltadas: game.ocasHit,
          conPenalizacion: game.hadPenalty,
          xpGanada: xpGained,
          victoria: true,
          fecha: fb.serverTimestamp()
        });
      }

      if (xpBox) {
        xpBox.textContent = xpGained > 0
          ? `⚡ ¡Has ganado +${xpGained} XP por completar el tablero! (Victoria #${nextWins})`
          : `🏅 Victoria #${nextWins} registrada (límite de ${MAX_XP_WINS} victorias con XP alcanzado).`;
        xpBox.classList.remove('d-none');
      }

      if (newlyUnlocked.length > 0 && medalsBox) {
        medalsBox.innerHTML = `
          <div class="small text-warning fw-bold mb-1">🎖️ ¡Nuevas medallas desbloqueadas!</div>
          <div class="d-flex flex-wrap justify-content-center gap-2">
            ${newlyUnlocked.map(m =>
              `<span class="badge bg-warning text-dark py-2 px-3">${m.icon} ${escapeHtml(m.name)}</span>`
            ).join('')}
          </div>
        `;
        medalsBox.classList.remove('d-none');
      }
    } catch (err) {
      console.warn('[oca-sql] Error guardando victoria en Firestore:', err);
    }
  } else if (xpBox) {
    xpBox.textContent = '👁️ Vista Previa Docente: partida completada sin modificar XP.';
    xpBox.classList.remove('d-none');
  }

  const modalEl = document.getElementById('modalOcaVictory');
  if (modalEl) bootstrap.Modal.getOrCreateInstance(modalEl).show();
}

// =========================================================================
// SINCRONIZACIÓN DE UI
// =========================================================================
function setEventBanner(title, desc) {
  game.eventTitle = title;
  game.eventDesc = desc;
  setText('oca-event-title', title);
  setText('oca-event-desc', desc);
}

function updateHudStats() {
  const posText = game.position === 0 ? 'Salida (0/63)' : `${game.position} / 63`;
  const totalAttempts = game.solvedCount + game.wrongAttempts;
  const accuracy = totalAttempts > 0 ? Math.round((game.solvedCount / totalAttempts) * 100) : 100;
  const stats = getOcaStats();
  const nextXp = calculateOcaLogarithmicXp(Number(stats.victorias || 0) + 1);

  setText('hud-position', posText);
  setText('hud-rolls', String(game.rolls));
  setText('hud-turns', String(game.turns));
  setText('hud-solved', String(game.solvedCount));
  setText('hud-accuracy', `${accuracy}%`);
  setText('hud-wins', String(stats.victorias || 0));

  if (isLiveMode) {
    setText('student-live-green', `🟢 ${game.solvedCount}`);
    setText('student-live-yellow', `🟡 ${game.yellowCount}`);
    setText('student-live-red', `🔴 ${game.redCount}`);
  }

  const xpBadge = document.getElementById('hud-next-xp');
  if (xpBadge) {
    xpBadge.innerHTML = nextXp > 0
      ? `<i class="fas fa-bolt me-1"></i>Próxima victoria: +${nextXp} XP`
      : `<i class="fas fa-check me-1"></i>Límite XP completado`;
  }
}

function updateControlsAvailability() {
  const rollBtn = document.getElementById('btn-roll-dice');
  if (!rollBtn) return;
  const canRoll = game.phase === 'ready_to_roll' && !isAnimating;
  rollBtn.disabled = !canRoll;
  if (game.phase === 'solving') {
    rollBtn.innerHTML = `<i class="fas fa-lock me-2"></i>Resuelve (${game.pendingQueries})`;
  } else if (game.phase === 'victory') {
    rollBtn.innerHTML = `<i class="fas fa-trophy me-2"></i>¡Meta alcanzada!`;
  } else {
    rollBtn.innerHTML = `<i class="fas fa-dice me-2"></i>Tirar el Dado`;
  }
}

async function syncFullUI() {
  updateHudStats();
  updateControlsAvailability();
  updatePawnPosition(false);

  document.getElementById('oca-die')?.setAttribute('data-face', String(game.lastDice || 6));
  setText('oca-event-title', game.eventTitle);
  setText('oca-event-desc', game.eventDesc);

  const logList = document.getElementById('oca-log-list');
  if (logList) {
    if (game.log.length === 0) {
      logList.innerHTML = '<div class="oca-log-empty text-secondary small">Aún no has tirado el dado en esta partida.</div>';
    } else {
      logList.innerHTML = game.log.map(item =>
        `<div class="oca-log-item kind-${item.kind}">${escapeHtml(item.text)}</div>`
      ).join('');
    }
  }

  const idlePanel = document.getElementById('panel-idle');
  const chalPanel = document.getElementById('panel-challenge');

  if (game.phase === 'solving' && game.currentThemeId && game.currentQuestionId) {
    idlePanel?.classList.add('d-none');
    chalPanel?.classList.remove('d-none');
    await renderActiveChallenge();
  } else {
    chalPanel?.classList.add('d-none');
    idlePanel?.classList.remove('d-none');
  }
}

async function renderActiveChallenge() {
  const theme = OCA_THEMES[game.currentThemeId];
  const q = getCurrentQuestion();
  if (!theme || !q) return;

  const header = document.getElementById('challenge-header');
  if (header) header.style.setProperty('--theme-color', theme.color);

  setText('challenge-theme-icon', theme.icon);
  setText('challenge-theme-name', theme.name);
  setText('challenge-square-badge', `Casilla ${game.position}`);
  setText('challenge-table-hint', `Tabla objetivo: ${q.tabla}`);

  const penBadge = document.getElementById('challenge-penalty-badge');
  if (penBadge) {
    if (game.penaltyTotal > 0) {
      const currentTurnNum = game.penaltyTotal - game.pendingQueries + 1;
      penBadge.textContent = `${game.penaltyLabel} · Turno ${currentTurnNum}/${game.penaltyTotal}`;
      penBadge.classList.remove('d-none');
    } else {
      penBadge.classList.add('d-none');
    }
  }

  const enunEl = document.getElementById('challenge-enunciado');
  if (enunEl) enunEl.innerHTML = q.enunciado;

  const hintBox = document.getElementById('challenge-hint-box');
  if (hintBox) {
    if (game.hintRevealed) {
      hintBox.innerHTML = `<i class="fas fa-lightbulb me-2"></i><strong>Pista:</strong> ${escapeHtml(q.pista)}`;
      hintBox.classList.remove('d-none');
    } else {
      hintBox.classList.add('d-none');
    }
  }

  const sqlInput = document.getElementById('oca-sql-input');
  if (sqlInput && sqlInput.dataset.qid !== q.id) {
    sqlInput.value = '';
    sqlInput.dataset.qid = q.id;
    document.getElementById('challenge-feedback')?.classList.add('d-none');
    document.getElementById('challenge-result-wrap')?.classList.add('d-none');
    document.getElementById('challenge-schema-drawer')?.classList.add('d-none');
    schemaShowAllTables = false;
    setTimeout(() => sqlInput.focus(), 60);
  }
}

async function renderSchemaInspector() {
  const q = getCurrentQuestion();
  if (!q || !game.currentThemeId) return;

  const titleEl = document.getElementById('schema-drawer-title');
  const pillsEl = document.getElementById('schema-columns-pills');
  const tableEl = document.getElementById('schema-sample-table');

  let dbInst = null;
  try {
    dbInst = await getThemeDbInstance(game.currentThemeId);
    if (!schemaShowAllTables) {
      if (titleEl) titleEl.innerHTML = `<i class="fas fa-table me-1"></i>Tabla objetivo: <code>${escapeHtml(q.tabla)}</code> (muestra)`;
      const info = dbInst.exec(`PRAGMA table_info("${q.tabla}")`);
      const cols = info[0]?.values || [];
      if (pillsEl) {
        pillsEl.innerHTML = cols.map(c =>
          `<span class="oca-col-pill">${escapeHtml(c[1])} <span class="opacity-50">${escapeHtml(c[2] || '')}</span></span>`
        ).join('');
      }
      const sample = dbInst.exec(`SELECT * FROM "${q.tabla}" LIMIT 8`);
      if (tableEl) tableEl.innerHTML = buildHtmlTable(sample, 8);
    } else {
      const theme = OCA_THEMES[game.currentThemeId];
      if (titleEl) titleEl.innerHTML = `<i class="fas fa-database me-1"></i>Todas las tablas de ${escapeHtml(theme.name)}`;
      if (pillsEl) pillsEl.innerHTML = '';
      const tablesRes = dbInst.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
      const tNames = (tablesRes[0]?.values || []).map(r => r[0]);
      const parts = [];
      for (const tn of tNames) {
        const cntRes = dbInst.exec(`SELECT COUNT(*) FROM "${tn}"`);
        const cnt = cntRes[0]?.values?.[0]?.[0] || 0;
        if (cnt === 0) continue;
        const info = dbInst.exec(`PRAGMA table_info("${tn}")`);
        const colNames = (info[0]?.values || []).map(c => c[1]);
        parts.push(`
          <div class="mb-2">
            <div class="small fw-bold ${tn === q.tabla ? 'text-warning' : 'text-info'}">${escapeHtml(tn)} <span class="text-secondary fw-normal">(${cnt} filas)</span></div>
            <div class="d-flex flex-wrap gap-1 mt-1">${colNames.map(c => `<span class="oca-col-pill">${escapeHtml(c)}</span>`).join('')}</div>
          </div>
        `);
      }
      if (tableEl) tableEl.innerHTML = `<div class="p-2">${parts.join('')}</div>`;
    }
  } catch (err) {
    if (tableEl) tableEl.innerHTML = `<div class="p-2 text-danger small">${escapeHtml(err.message)}</div>`;
  } finally {
    try { dbInst?.close(); } catch (_) {}
  }
}

function showChallengeFeedback(level, message) {
  const el = document.getElementById('challenge-feedback');
  if (!el) return;
  const map = {
    green:  { cls: 'alert-success', icon: 'fa-check-circle', prefix: '🟢 ' },
    yellow: { cls: 'alert-warning', icon: 'fa-exclamation-circle', prefix: '🟡 ' },
    red:    { cls: 'alert-danger',  icon: 'fa-times-circle', prefix: '🔴 ' }
  };
  const cfg = map[level] || map.red;
  el.className = `alert py-2 px-3 small mb-3 ${cfg.cls}`;
  el.innerHTML = `${cfg.prefix}${escapeHtml(message)}`;
  el.classList.remove('d-none');
}

function renderResultTable(res) {
  const wrap = document.getElementById('challenge-result-wrap');
  const countEl = document.getElementById('challenge-result-count');
  const tableEl = document.getElementById('challenge-result-table');
  if (!wrap || !tableEl) return;

  if (!res || res.length === 0) {
    if (countEl) countEl.textContent = '0 filas';
    tableEl.innerHTML = '<div class="p-3 text-secondary small text-center">La consulta no devolvió ninguna fila.</div>';
    wrap.classList.remove('d-none');
    return;
  }

  const totalRows = res[0].values.length;
  if (countEl) countEl.textContent = `${totalRows} fila${totalRows === 1 ? '' : 's'}`;
  tableEl.innerHTML = buildHtmlTable(res, 40);
  wrap.classList.remove('d-none');
}

function buildHtmlTable(res, maxRows = 40) {
  if (!res || !res.length || !res[0].columns?.length) {
    return '<div class="p-2 text-secondary small">Sin resultados.</div>';
  }
  const { columns, values } = res[0];
  const shown = values.slice(0, maxRows);
  const thead = columns.map(c => `<th>${escapeHtml(String(c))}</th>`).join('');
  const tbody = shown.map(row =>
    `<tr>${row.map(cell => cell === null ? '<td class="text-muted fst-italic">NULL</td>' : `<td>${escapeHtml(String(cell))}</td>`).join('')}</tr>`
  ).join('');
  const extra = values.length > maxRows
    ? `<div class="small text-secondary p-1 text-center">Mostrando ${maxRows} de ${values.length} filas</div>`
    : '';
  return `<table class="table table-dark table-striped table-sm align-middle"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table>${extra}`;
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
