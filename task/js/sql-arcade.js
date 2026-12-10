/**
 * sql-arcade.js
 * Motor completo de SQL Arcade (Query Invaders) para AprenderSQL.
 * Ejecuta todas las consultas en SQLite WASM (sql.js), valida escaneos, disparos WHERE
 * y agrupaciones/JOINs, otorga XP logarítmica decreciente + medallas y persiste en Firestore.
 */

import { initTaskPage, showToast, getGameBackUrl } from './auth.js';
import { registerCustomFunctions, normalizeCell, rowToKey } from '../../js/sql-engine-utils.js';
import { initDiceBear, getArcadeCrewAvatarHtml } from '../../js/avatar-utils.js';
import { ARCADE_DB_SQL, ARCADE_WORLDS, getAllArcadeLevels, getArcadeLevelById, loadArcadeWorlds } from './sql-arcade-data.js';

const MAX_XP_WINS = 24;
const BASE_XP = 65;

let user, userDoc, db, fb;
let claseId = null;
let claseNombre = '';
let isTeacherPreview = false;
let staffUnlockAll = false;

let SQL_ENGINE = null;
let dbSnapshot = null;
let allTripulantes = [];

// Estado de la partida actual
let currentLevel = null;
let waveIndex = 0;
let lives = 3;
let score = 0;
let combo = 0;
let levelMisses = 0;
let levelHints = 0;
let placedTileIndices = [];
let waveCleared = false;
let hintUsedInWave = false;
let soundEnabled = true;

// Motor de acercamiento arcade (naves que se aproximan desde lejos)
let approachProgress = 0;        // 0 = lejos arriba, 1 = rompe línea de defensa
let waveDurationSec = 45;
let isWavePaused = false;
let approachRafId = null;
let lastFrameTs = null;
let swayTime = 0;
let lastDangerBeepTs = 0;
let lastEnemyBoltTs = 0;

// Audio retro sintetizado (Web Audio API, sin ficheros externos)
let audioCtx = null;
function playSfx(type) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;

    if (type === 'tile') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (type === 'laser') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.14);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'hit') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (type === 'miss') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.24);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (type === 'breach') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.42);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.45);
    } else if (type === 'radar') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(780, now);
      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (type === 'win') {
      [523, 659, 784, 1046].forEach((freq, i) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = 'triangle';
        o.connect(g);
        g.connect(audioCtx.destination);
        o.frequency.setValueAtTime(freq, now + i * 0.09);
        g.gain.setValueAtTime(0.08, now + i * 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.18);
        o.start(now + i * 0.09);
        o.stop(now + i * 0.09 + 0.18);
      });
    }
  } catch (e) {}
}

export function calculateArcadeLogarithmicXp(winNumber) {
  if (winNumber < 1 || winNumber > MAX_XP_WINS) return 0;
  return Math.max(1, Math.round(BASE_XP * (1 - Math.log(winNumber) / Math.log(MAX_XP_WINS + 1))));
}

function getArcadeStats() {
  return userDoc?.sqlArcadeStats || { victorias: 0, hiScore: 0, niveles: {} };
}

function padScore(n) {
  return String(Math.max(0, Math.floor(n))).padStart(6, '0');
}

// ================================================================
// INICIALIZACIÓN
// ================================================================
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const authCtx = await initTaskPage();
    if (!authCtx) return;
    ({ user, userDoc, db, fb } = authCtx);

    const params = new URLSearchParams(window.location.search);
    claseId = params.get('claseId') || userDoc.claseId || null;
    claseNombre = params.get('cName') || '';
    const isStaff = ['docente', 'admin'].includes(userDoc.rol);

    let backUrl = getGameBackUrl(userDoc, claseId, claseNombre);
    document.getElementById('btn-volver-clase').addEventListener('click', () => { window.location.href = backUrl; });
    const disBack = document.getElementById('btn-disabled-back');
    if (disBack) disBack.href = backUrl;

    let gameEnabled = false;
    if (claseId) {
      const snap = await fb.getDoc(fb.doc(db, 'clases', claseId));
      if (snap.exists()) {
        const cData = snap.data();
        if (!claseNombre && cData.nombre) {
          claseNombre = cData.nombre;
          backUrl = getGameBackUrl(userDoc, claseId, claseNombre);
          if (disBack) disBack.href = backUrl;
        }
        gameEnabled = Boolean(cData.juegosActivos?.sql_arcade);
      }
    }

    if (claseNombre) {
      document.getElementById('arcade-navbar-subtitle').textContent = `${claseNombre} · Query Invaders`;
    }

    if (!gameEnabled && !isStaff) {
      document.getElementById('arcade-loading').classList.add('d-none');
      document.getElementById('arcade-disabled-alert').classList.remove('d-none');
      return;
    }

    await loadArcadeWorlds(fb);
    if (!ARCADE_WORLDS.length) {
      document.getElementById('arcade-loading').innerHTML = `
        <div class="alert alert-warning mx-auto" style="max-width:560px;">
          <i class="fas fa-cloud-upload-alt me-2"></i>
          El banco de niveles de <strong>SQL Arcade</strong> aún no se ha subido a Firebase.<br>
          <span class="small">El administrador puede subirlo en 1 clic desde <strong>Admin → Ejercicios</strong>.</span>
        </div>`;
      return;
    }

    if (isStaff && !gameEnabled) {
      isTeacherPreview = true;
      document.getElementById('arcade-preview-badge').classList.remove('d-none');
    }

    await Promise.all([initSqlite(), initDiceBear()]);
    bindUIEvents();

    document.getElementById('arcade-loading').classList.add('d-none');
    document.getElementById('arcade-root').classList.remove('d-none');
    showMapView();
  } catch (err) {
    console.error('[sql-arcade] Error:', err);
    document.getElementById('arcade-loading').innerHTML = `
      <div class="alert alert-danger mx-auto" style="max-width:560px;">
        <strong>Error iniciando SQL Arcade:</strong> ${escapeHtml(err.message)}
      </div>
    `;
  }
});

async function initSqlite() {
  SQL_ENGINE = await window.initSqlJs({
    locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}`
  });
  const tmp = new SQL_ENGINE.Database();
  registerCustomFunctions(tmp);
  tmp.exec(ARCADE_DB_SQL);
  dbSnapshot = tmp.export();

  const res = tmp.exec('SELECT * FROM tripulantes');
  const { columns, values } = res[0];
  allTripulantes = values.map(r => Object.fromEntries(columns.map((c, i) => [c, r[i]])));
  tmp.close();
}

function execSql(sql) {
  const inst = new SQL_ENGINE.Database(dbSnapshot);
  registerCustomFunctions(inst);
  try {
    return inst.exec(sql);
  } finally {
    inst.close();
  }
}

// ================================================================
// GESTIÓN DE VISTAS Y MAPA DE MUNDOS
// ================================================================
function setView(viewId) {
  if (viewId !== 'view-play') {
    stopApproachLoop();
  }
  ['view-map', 'view-intro', 'view-play', 'view-end'].forEach(id => {
    document.getElementById(id).classList.toggle('d-none', id !== viewId);
  });
}

function isWorldCleared(worldId, nivelesMap = null) {
  const niveles = nivelesMap || getArcadeStats().niveles || {};
  const w = ARCADE_WORLDS.find(x => x.id === worldId);
  if (!w) return false;
  return w.levels.every(l => Boolean(niveles[l.id]));
}

function isWorldUnlocked(worldId) {
  if (staffUnlockAll) return true;
  if (worldId <= 1) return true;
  return isWorldCleared(worldId - 1);
}

function isLevelUnlocked(levelId) {
  if (staffUnlockAll) return true;
  const all = getAllArcadeLevels();
  const idx = all.findIndex(l => l.id === levelId);
  if (idx <= 0) return true;
  const lvl = all[idx];
  if (!isWorldUnlocked(lvl.world)) return false;
  const prevId = all[idx - 1].id;
  return Boolean(getArcadeStats().niveles?.[prevId]);
}

function getWorldEmblemSvg(worldId, accent = '#38bdf8') {
  const map = {
    1: `<svg viewBox="0 0 72 48" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="26" y="4" width="20" height="6" fill="#0284c7"/><rect x="16" y="10" width="40" height="8" fill="${accent}"/><rect x="6" y="18" width="60" height="10" fill="${accent}"/><rect x="20" y="20" width="8" height="6" fill="#0f172a"/><rect x="32" y="20" width="8" height="6" fill="#facc15"/><rect x="44" y="20" width="8" height="6" fill="#0f172a"/><rect x="14" y="28" width="44" height="6" fill="#0284c7"/><rect x="22" y="34" width="8" height="8" fill="#f97316"/><rect x="42" y="34" width="8" height="8" fill="#f97316"/></svg>`,
    2: `<svg viewBox="0 0 72 48" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="32" y="2" width="8" height="10" fill="#facc15"/><rect x="24" y="12" width="24" height="18" fill="${accent}"/><rect x="8" y="16" width="16" height="18" fill="#9d174d"/><rect x="48" y="16" width="16" height="18" fill="#9d174d"/><rect x="4" y="28" width="8" height="14" fill="${accent}"/><rect x="60" y="28" width="8" height="14" fill="${accent}"/><rect x="28" y="18" width="16" height="8" fill="#fef08a"/><rect x="24" y="30" width="8" height="10" fill="#ef4444"/><rect x="40" y="30" width="8" height="10" fill="#ef4444"/></svg>`,
    3: `<svg viewBox="0 0 72 48" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="6" width="32" height="8" fill="#9a3412"/><rect x="10" y="14" width="52" height="16" fill="${accent}"/><rect x="4" y="18" width="6" height="12" fill="#facc15"/><rect x="62" y="18" width="6" height="12" fill="#facc15"/><rect x="18" y="18" width="12" height="8" fill="#0f172a"/><rect x="42" y="18" width="12" height="8" fill="#0f172a"/><rect x="24" y="30" width="24" height="8" fill="#9a3412"/><rect x="16" y="36" width="8" height="8" fill="#ef4444"/><rect x="48" y="36" width="8" height="8" fill="#ef4444"/></svg>`,
    4: `<svg viewBox="0 0 72 48" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="12" y="6" width="14" height="30" fill="#5b21b6"/><rect x="46" y="6" width="14" height="30" fill="#5b21b6"/><rect x="20" y="12" width="32" height="20" fill="${accent}"/><rect x="28" y="16" width="16" height="10" fill="#fef08a"/><rect x="6" y="16" width="6" height="14" fill="#38bdf8"/><rect x="60" y="16" width="6" height="14" fill="#38bdf8"/><rect x="24" y="32" width="8" height="10" fill="#f97316"/><rect x="40" y="32" width="8" height="10" fill="#f97316"/></svg>`,
    5: `<svg viewBox="0 0 72 48" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="10" width="20" height="24" fill="${accent}"/><rect x="46" y="10" width="20" height="24" fill="${accent}"/><rect x="26" y="18" width="20" height="8" fill="#facc15"/><rect x="12" y="16" width="8" height="8" fill="#0f172a"/><rect x="52" y="16" width="8" height="8" fill="#0f172a"/><rect x="10" y="34" width="12" height="8" fill="#047857"/><rect x="50" y="34" width="12" height="8" fill="#047857"/><rect x="32" y="26" width="8" height="12" fill="#38bdf8"/></svg>`,
    6: `<svg viewBox="0 0 72 48" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="26" y="2" width="6" height="8" fill="#ef4444"/><rect x="40" y="2" width="6" height="8" fill="#ef4444"/><rect x="18" y="8" width="36" height="8" fill="#b45309"/><rect x="6" y="16" width="60" height="16" fill="${accent}"/><rect x="2" y="20" width="6" height="14" fill="#ef4444"/><rect x="64" y="20" width="6" height="14" fill="#ef4444"/><rect x="16" y="20" width="10" height="8" fill="#7f1d1d"/><rect x="31" y="20" width="10" height="8" fill="#38bdf8"/><rect x="46" y="20" width="10" height="8" fill="#7f1d1d"/><rect x="18" y="32" width="36" height="8" fill="#b45309"/><rect x="22" y="40" width="8" height="6" fill="#f97316"/><rect x="42" y="40" width="8" height="6" fill="#f97316"/></svg>`
  };
  return map[worldId] || map[1];
}

function showMapView() {
  setView('view-map');
  const stats = getArcadeStats();
  const wins = Number(stats.victorias || 0);
  const nextXp = calculateArcadeLogarithmicXp(wins + 1);
  const allLevels = getAllArcadeLevels();
  const totalLevels = allLevels.length;
  const totalCleared = allLevels.filter(l => Boolean(stats.niveles?.[l.id])).length;
  const totalStars = allLevels.reduce((acc, l) => acc + Number(stats.niveles?.[l.id]?.estrellas || 0), 0);

  // Botón de alternancia para docentes (para inspeccionar bloqueos o desbloquear todo al vuelo)
  const isStaff = ['docente', 'admin'].includes(userDoc?.rol);
  const staffToggleBtn = document.getElementById('btn-staff-unlock-toggle');
  if (staffToggleBtn) {
    staffToggleBtn.classList.toggle('d-none', !isStaff);
    staffToggleBtn.innerHTML = staffUnlockAll
      ? '<i class="fas fa-unlock me-1"></i>Acceso libre docente (clic para ver bloqueos)'
      : '<i class="fas fa-lock me-1"></i>Simulando bloqueos (clic para desbloquear todo)';
    staffToggleBtn.className = staffUnlockAll
      ? 'btn btn-sm btn-success fw-semibold'
      : 'btn btn-sm btn-outline-warning fw-semibold';
  }

  document.getElementById('map-hiscore').textContent = padScore(stats.hiScore || 0);
  const xpBadge = document.getElementById('map-xp-badge');
  xpBadge.innerHTML = nextXp > 0
    ? `<i class="fas fa-bolt me-1"></i>Próxima victoria: +${nextXp} XP (${wins}/${MAX_XP_WINS})`
    : `<i class="fas fa-medal me-1"></i>XP completada (${wins} victorias) · Modo Estrellas y Medallas`;

  const progText = document.getElementById('map-galaxy-progress-text');
  const starsText = document.getElementById('map-galaxy-stars-text');
  const progFill = document.getElementById('map-galaxy-progress-fill');
  if (progText) progText.textContent = `PROGRESO GALÁCTICO: ${totalCleared} / ${totalLevels} NIVELES`;
  if (starsText) starsText.textContent = `★ ${totalStars} / ${totalLevels * 3}`;
  if (progFill) progFill.style.width = `${Math.round((totalCleared / totalLevels) * 100)}%`;

  // Encontrar el siguiente nivel objetivo (primer nivel desbloqueado aún no superado)
  const nextTargetLevel = allLevels.find(l => isLevelUnlocked(l.id) && !stats.niveles?.[l.id]) || null;

  const container = document.getElementById('map-worlds-container');
  container.innerHTML = ARCADE_WORLDS.map((world, wIdx) => {
    const unlockedWorld = isWorldUnlocked(world.id);
    const clearedCount = world.levels.filter(l => Boolean(stats.niveles?.[l.id])).length;
    const worldDone = clearedCount === world.levels.length;
    const worldStars = world.levels.reduce((acc, l) => acc + Number(stats.niveles?.[l.id]?.estrellas || 0), 0);
    const prevWorld = wIdx > 0 ? ARCADE_WORLDS[wIdx - 1] : null;

    const hyperlaneHtml = prevWorld ? `
      <div class="arcade-hyperlane ${unlockedWorld ? '' : 'is-locked'}">
        <div class="arcade-hyperlane-line"></div>
        <div class="arcade-hyperlane-badge">
          ${unlockedWorld
            ? `▼ HIPERRUTA DESBLOQUEADA · ${world.code} ▼`
            : `🔒 HIPERRUTA CERRADA · COMPLETA ${prevWorld.code} PARA ACCEDER 🔒`}
        </div>
        <div class="arcade-hyperlane-line"></div>
      </div>
    ` : '';

    const conceptPills = world.subtitle.split('·').map(c =>
      `<span class="badge bg-dark border border-secondary text-light" style="font-family:'Fira Code',monospace;font-size:0.68rem;">${escapeHtml(c.trim())}</span>`
    ).join(' ');

    const worldCls = [
      'arcade-world-card',
      !unlockedWorld ? 'is-world-locked' : '',
      worldDone ? 'is-world-cleared' : ''
    ].filter(Boolean).join(' ');

    return `
      ${hyperlaneHtml}
      <div class="${worldCls}" style="--world-accent:${world.accent};">
        <div class="arcade-world-header">
          <div class="d-flex align-items-center gap-3">
            <div class="arcade-world-emblem">${getWorldEmblemSvg(world.id, world.accent)}</div>
            <div>
              <div class="d-flex flex-wrap align-items-center gap-2 mb-1">
                <span class="badge arcade-pixel-font" style="background:${unlockedWorld ? world.accent : '#475569'}; color:${unlockedWorld ? '#0f172a' : '#e2e8f0'}; font-size:0.58rem; padding:0.35rem 0.55rem;">${world.code}</span>
                <strong class="fs-5">${escapeHtml(world.name)}</strong>
                ${worldDone ? '<span class="badge bg-success">✓ COMPLETADO</span>' : (!unlockedWorld ? '<span class="badge bg-danger"><i class="fas fa-lock me-1"></i>BLOQUEADO</span>' : '')}
              </div>
              <div class="d-flex flex-wrap gap-1">${conceptPills}</div>
            </div>
          </div>
          <div class="text-end">
            <div class="small fw-bold ${worldDone ? 'text-success' : 'text-info'}" style="font-family:'Fira Code',monospace;">
              ${clearedCount} / ${world.levels.length} fases
            </div>
            <div class="small text-warning fw-bold">★ ${worldStars} / ${world.levels.length * 3}</div>
          </div>
        </div>

        <div class="arcade-world-stages-wrap">
          ${!unlockedWorld ? `
            <div class="arcade-world-lock-barrier">
              <div class="arcade-lock-pill">🔒 SECTOR BLOQUEADO</div>
              <div class="small fw-semibold">
                Supera los 4 niveles de <strong>${escapeHtml(prevWorld?.code || '')} · ${escapeHtml(prevWorld?.name || '')}</strong> y derrota a su Jefe para abrir este mundo.
              </div>
            </div>
          ` : ''}

          <div class="row g-3 arcade-world-stages-grid">
            ${world.levels.map(lvl => {
              const unlocked = unlockedWorld && isLevelUnlocked(lvl.id);
              const rec = stats.niveles?.[lvl.id];
              const stars = rec ? rec.estrellas : 0;
              const starsStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
              const isCurrent = unlocked && nextTargetLevel && nextTargetLevel.id === lvl.id;
              const cls = [
                'arcade-level-btn',
                lvl.isBoss ? 'is-boss' : '',
                rec ? 'is-cleared' : '',
                isCurrent ? 'is-current-target' : ''
              ].filter(Boolean).join(' ');
              return `
                <div class="col-12 col-sm-6 col-lg-3 arcade-level-col">
                  <button class="${cls}" ${unlocked ? '' : 'disabled'} data-level-id="${lvl.id}">
                    ${isCurrent ? '<span class="arcade-current-ship-tag">🚀 SIGUIENTE</span>' : ''}
                    <div class="d-flex justify-content-between align-items-center mb-1">
                      <span class="badge ${lvl.isBoss ? 'bg-danger' : 'bg-primary bg-opacity-25 text-info'}">${lvl.isBoss ? '👾 JEFE' : lvl.id}</span>
                      <span class="${rec ? 'text-warning' : 'text-secondary'} small">${unlocked ? starsStr : '🔒'}</span>
                    </div>
                    <div class="fw-bold small mb-1">${escapeHtml(lvl.title)}</div>
                    <div class="text-secondary" style="font-size:0.73rem; font-family:'Fira Code',monospace;">${escapeHtml(lvl.clause)}</div>
                    ${lvl.practice ? '<span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-50 mt-2" style="font-size:0.62rem;">🛡️ Práctica</span>' : ''}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('button[data-level-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      openLevelIntro(btn.dataset.levelId);
    });
  });
}

function openLevelIntro(levelId) {
  currentLevel = getArcadeLevelById(levelId);
  setView('view-intro');

  document.getElementById('intro-level-code').textContent = currentLevel.isBoss
    ? `JEFE · NIVEL ${currentLevel.id}`
    : `NIVEL ${currentLevel.id}`;
  document.getElementById('intro-clause-badge').textContent = currentLevel.clause;
  document.getElementById('intro-title').textContent = currentLevel.title;
  document.getElementById('intro-desc').textContent = currentLevel.intro;

  const badges = [
    `<span class="badge bg-secondary py-2 px-3"><i class="fas fa-layer-group me-1"></i>3 Oleadas</span>`,
    `<span class="badge ${currentLevel.practice ? 'bg-success' : 'bg-danger'} py-2 px-3">${currentLevel.practice ? '🛡️ Modo Práctica (sin pérdida de vidas)' : '❤️❤️❤️ 3 Vidas'}</span>`,
    `<span class="badge bg-info text-dark py-2 px-3"><i class="fas fa-table me-1"></i>Tablas: ${currentLevel.tablesUsed.join(', ')}</span>`
  ];
  document.getElementById('intro-meta-badges').innerHTML = badges.join('');
}

// ================================================================
// EJECUCIÓN DE NIVEL Y OLEADAS
// ================================================================
function startLevel(level) {
  currentLevel = level;
  waveIndex = 0;
  lives = 3;
  score = 0;
  combo = 0;
  levelMisses = 0;
  levelHints = 0;
  setView('view-play');
  renderReferenceTables();
  loadWave(0);
}

function getWaveDurationForLevel(level) {
  if (!level) return 48;
  if (level.practice) return 54;
  const baseByWorld = { 1: 48, 2: 46, 3: 50, 4: 54, 5: 58, 6: 62 };
  const base = baseByWorld[level.world] || 52;
  return level.isBoss ? base + 6 : base;
}

function loadWave(idx) {
  stopApproachLoop();
  waveIndex = idx;
  placedTileIndices = [];
  waveCleared = false;
  hintUsedInWave = false;
  isWavePaused = false;
  approachProgress = 0;
  swayTime = 0;
  waveDurationSec = getWaveDurationForLevel(currentLevel);

  const wave = currentLevel.waves[waveIndex];
  document.getElementById('play-mission-text').textContent = wave.mission;
  document.getElementById('btn-fire-label').textContent = currentLevel.actionLabel || 'DISPARAR ▲';
  document.getElementById('hud-weapon-name').textContent = currentLevel.weapon;
  document.getElementById('btn-fire-query').classList.remove('d-none');
  document.getElementById('btn-next-wave').classList.add('d-none');
  document.getElementById('play-feedback-wrap').classList.add('d-none');
  document.getElementById('play-hint-box').classList.add('d-none');
  document.getElementById('play-result-overlay')?.classList.add('d-none');
  document.getElementById('play-pause-overlay')?.classList.add('d-none');
  document.getElementById('play-stage')?.classList.remove('danger-alert', 'is-paused');
  document.getElementById('btn-wave-hint').disabled = false;
  updatePauseButtonUI();

  renderHud();
  renderInitialStage(wave);
  renderQueryBox();
  renderTilesTray();
  startApproachLoop();
}

function renderHud() {
  const livesSlot = document.getElementById('hud-lives-slot');
  if (currentLevel.practice) {
    livesSlot.innerHTML = '<span class="badge bg-success py-1 px-2">PRÁCTICA</span>';
  } else {
    let hearts = '';
    for (let i = 0; i < 3; i++) {
      hearts += `<span class="${i < lives ? '' : 'heart-lost'}">♥</span>`;
    }
    livesSlot.innerHTML = `<span class="arcade-hearts" aria-label="${lives} vidas">${hearts}</span>`;
  }

  document.getElementById('hud-level-wave').textContent = `${currentLevel.id} · Oleada ${waveIndex + 1}/${currentLevel.waves.length}`;
  document.getElementById('hud-score').textContent = padScore(score);

  const comboEl = document.getElementById('hud-combo');
  if (combo >= 2) {
    comboEl.textContent = `x${combo} COMBO`;
    comboEl.classList.remove('d-none');
  } else {
    comboEl.classList.add('d-none');
  }
}

function getShipSectorColor(sector) {
  if (sector === 'Norte') return { main: '#38bdf8', dark: '#0369a1', accent: '#facc15' };
  if (sector === 'Sur') return { main: '#f472b6', dark: '#9d174d', accent: '#fde047' };
  if (sector === 'Este') return { main: '#34d399', dark: '#047857', accent: '#fef08a' };
  return { main: '#a78bfa', dark: '#5b21b6', accent: '#facc15' };
}

/**
 * 3 siluetas de naves "cutres" retro 8-bit/16-bit (platillo, caza bicola y crucero cuadrado)
 * con cabina central donde encaja la carita del tripulante y propulsores parpadeantes.
 */
function getRetroShipHullSvg(variant, colors) {
  const { main, dark, accent } = colors;
  if (variant === 0) {
    // Platillo invasor clásico pixelado
    return `
      <svg class="arcade-ship-hull-svg" viewBox="0 0 112 66" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="44" y="2" width="6" height="6" fill="#f97316" class="arcade-thruster-flame"/>
        <rect x="62" y="2" width="6" height="6" fill="#f97316" class="arcade-thruster-flame"/>
        <rect x="34" y="8" width="44" height="6" fill="${dark}"/>
        <rect x="24" y="14" width="64" height="10" fill="${main}"/>
        <rect x="8" y="24" width="96" height="16" fill="${main}"/>
        <rect x="2" y="30" width="10" height="10" fill="${accent}"/>
        <rect x="100" y="30" width="10" height="10" fill="${accent}"/>
        <rect x="14" y="40" width="84" height="10" fill="${dark}"/>
        <rect x="22" y="50" width="12" height="8" fill="${main}"/>
        <rect x="78" y="50" width="12" height="8" fill="${main}"/>
        <rect x="25" y="58" width="6" height="6" fill="#ef4444"/>
        <rect x="81" y="58" width="6" height="6" fill="#ef4444"/>
      </svg>
    `;
  }
  if (variant === 1) {
    // Caza invasor bicola retro
    return `
      <svg class="arcade-ship-hull-svg" viewBox="0 0 112 66" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="52" y="1" width="8" height="7" fill="#fb923c" class="arcade-thruster-flame"/>
        <rect x="40" y="8" width="32" height="8" fill="${dark}"/>
        <rect x="28" y="16" width="56" height="24" fill="${main}"/>
        <rect x="12" y="20" width="16" height="18" fill="${dark}"/>
        <rect x="84" y="20" width="16" height="18" fill="${dark}"/>
        <rect x="4" y="26" width="10" height="24" fill="${main}"/>
        <rect x="98" y="26" width="10" height="24" fill="${main}"/>
        <rect x="6" y="50" width="6" height="10" fill="${accent}"/>
        <rect x="100" y="50" width="6" height="10" fill="${accent}"/>
        <rect x="34" y="40" width="44" height="12" fill="${dark}"/>
        <rect x="48" y="52" width="16" height="8" fill="#ef4444"/>
      </svg>
    `;
  }
  // Crucero cuadrado retro
  return `
    <svg class="arcade-ship-hull-svg" viewBox="0 0 112 66" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="34" y="2" width="8" height="6" fill="#f97316" class="arcade-thruster-flame"/>
      <rect x="70" y="2" width="8" height="6" fill="#f97316" class="arcade-thruster-flame"/>
      <rect x="22" y="8" width="68" height="10" fill="${dark}"/>
      <rect x="14" y="18" width="84" height="26" fill="${main}"/>
      <rect x="6" y="24" width="8" height="14" fill="${accent}"/>
      <rect x="98" y="24" width="8" height="14" fill="${accent}"/>
      <rect x="22" y="44" width="68" height="10" fill="${dark}"/>
      <rect x="28" y="54" width="8" height="8" fill="#ef4444"/>
      <rect x="76" y="54" width="8" height="8" fill="#ef4444"/>
      <rect x="50" y="54" width="12" height="6" fill="${accent}"/>
    </svg>
  `;
}

function getBossMothershipSvg(isBoss = true) {
  const main = isBoss ? '#ef4444' : '#8b5cf6';
  const dark = isBoss ? '#7f1d1d' : '#4c1d95';
  const accent = '#facc15';
  return `
    <svg class="arcade-ship-hull-svg" viewBox="0 0 280 112" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="72" y="2" width="14" height="10" fill="#f97316" class="arcade-thruster-flame"/>
      <rect x="133" y="0" width="14" height="12" fill="#facc15" class="arcade-thruster-flame"/>
      <rect x="194" y="2" width="14" height="10" fill="#f97316" class="arcade-thruster-flame"/>
      <rect x="52" y="12" width="176" height="14" fill="${dark}"/>
      <rect x="26" y="26" width="228" height="40" fill="${main}"/>
      <rect x="8" y="38" width="18" height="26" fill="${accent}"/>
      <rect x="254" y="38" width="18" height="26" fill="${accent}"/>
      <rect x="44" y="66" width="192" height="18" fill="${dark}"/>
      <rect x="34" y="84" width="18" height="18" fill="${main}"/>
      <rect x="128" y="84" width="24" height="20" fill="${accent}"/>
      <rect x="228" y="84" width="18" height="18" fill="${main}"/>
      <rect x="39" y="102" width="8" height="8" fill="#fef08a"/>
      <rect x="233" y="102" width="8" height="8" fill="#fef08a"/>
    </svg>
  `;
}

function formatCrewScannerInfo(tr) {
  return `🎯 ${tr.nombre} · ${tr.edad} años · Sector ${tr.sector} · ${tr.rol} · ${tr.creditos} créditos · Licencia: ${tr.licencia || 'NULL'}`;
}

function renderInitialStage(wave) {
  const grid = document.getElementById('play-ships-grid');
  const scanner = document.getElementById('stage-scanner-readout');
  if (scanner) scanner.textContent = 'Pasa el cursor sobre una nave para ver todos sus datos';

  if (wave.mode === 'scan') {
    grid.className = 'arcade-ships-grid';
    grid.innerHTML = allTripulantes.map(tr => `
      <div class="arcade-ship-card" data-ship-id="${tr.id}">
        <div class="arcade-ship-hull-wrap">
          ${getRetroShipHullSvg(tr.id % 3, { main: '#38bdf8', dark: '#1e3a8a', accent: '#facc15' })}
          <div class="arcade-crew-avatar-wrap">${getArcadeCrewAvatarHtml(tr)}</div>
        </div>
        <div class="arcade-ship-plate">
          <div class="arcade-ship-name">FILA #${tr.id}</div>
          <div class="arcade-ship-meta">Sin escanear</div>
        </div>
      </div>
    `).join('');
  } else if (wave.mode === 'shoot') {
    grid.className = 'arcade-ships-grid';
    grid.innerHTML = allTripulantes.map(tr => {
      const colors = currentLevel.isBoss
        ? { main: '#ef4444', dark: '#7f1d1d', accent: '#facc15' }
        : getShipSectorColor(tr.sector);
      const shortRol = tr.rol.slice(0, 3);
      return `
        <div class="arcade-ship-card" data-ship-id="${tr.id}">
          <div class="arcade-ship-hull-wrap">
            ${getRetroShipHullSvg(tr.id % 3, colors)}
            <div class="arcade-crew-avatar-wrap">${getArcadeCrewAvatarHtml(tr)}</div>
          </div>
          <div class="arcade-ship-plate">
            <div class="arcade-ship-name">${escapeHtml(tr.nombre)}</div>
            <div class="arcade-ship-meta">
              ${tr.edad}a·${escapeHtml(tr.sector)}·${escapeHtml(shortRol)}<br>
              ${tr.creditos}cr·${tr.licencia ? escapeHtml(tr.licencia) : '<span class="text-warning fw-bold">NULL</span>'}
            </div>
          </div>
        </div>
      `;
    }).join('');
  } else {
    // Mundos 2 y 3 (GROUP BY, SUM/AVG, ORDER BY, HAVING, JOIN):
    // Escuadrón / Nave Nodriza acercándose hacia tu cañón SQL
    const startIdx = (waveIndex * 3) % allTripulantes.length;
    const featuredCrew = [0, 1, 2].map(o => allTripulantes[(startIdx + o) % allTripulantes.length]);
    const shieldsLeft = currentLevel.waves.length - waveIndex;
    const shieldPips = '🛡️'.repeat(shieldsLeft);

    grid.className = 'w-100 d-flex justify-content-center';
    grid.innerHTML = `
      <div class="arcade-boss-wrap" id="arcade-boss-target" data-ship-id="boss">
        <div class="arcade-boss-hull">
          ${getBossMothershipSvg(currentLevel.isBoss)}
          <div class="arcade-boss-crew-row">
            ${featuredCrew.map(tr => `
              <div class="arcade-crew-avatar-wrap" title="${escapeHtml(tr.nombre)} (${escapeHtml(tr.sector)} · ${escapeHtml(tr.rol)})">
                ${getArcadeCrewAvatarHtml(tr)}
              </div>
            `).join('')}
          </div>
        </div>
        <div class="arcade-ship-plate px-3 py-1">
          <div class="arcade-ship-name">
            ${currentLevel.isBoss ? `👾 ${escapeHtml(currentLevel.title)}` : `🛸 FLOTA ${escapeHtml(currentLevel.clause)}`}
          </div>
          <div class="arcade-ship-meta">
            Escudos: ${shieldPips} · Tripulación: ${featuredCrew.map(c => escapeHtml(c.nombre)).join(', ')}
          </div>
        </div>
      </div>
    `;
  }

  // Vincular escáner hover para leer todos los atributos completos de cada nave
  grid.querySelectorAll('.arcade-ship-card[data-ship-id]').forEach(card => {
    card.addEventListener('mouseenter', () => {
      const id = Number(card.dataset.shipId);
      const tr = allTripulantes.find(t => t.id === id);
      if (tr && scanner) {
        scanner.textContent = wave.mode === 'scan' && !waveCleared
          ? `🛸 Nave #${tr.id} sin escanear · Usa SELECT para revelar sus columnas`
          : formatCrewScannerInfo(tr);
      }
    });
  });

  applyFleetTransform();
}

// ================================================================
// MOTOR EN TIEMPO REAL: ACERCAMIENTO DE NAVES + LÁSERES + BRECHA
// ================================================================
function startApproachLoop() {
  stopApproachLoop();
  lastFrameTs = performance.now();
  lastDangerBeepTs = 0;
  lastEnemyBoltTs = performance.now() + 1200;
  applyFleetTransform();
  updateProximityRadar();
  approachRafId = requestAnimationFrame(stepApproachLoop);
}

function stopApproachLoop() {
  if (approachRafId !== null) {
    cancelAnimationFrame(approachRafId);
    approachRafId = null;
  }
  lastFrameTs = null;
}

function stepApproachLoop(ts) {
  if (waveCleared || isWavePaused) {
    approachRafId = null;
    return;
  }

  const dt = lastFrameTs ? Math.min(0.1, (ts - lastFrameTs) / 1000) : 0;
  lastFrameTs = ts;

  approachProgress = Math.min(1, approachProgress + dt / waveDurationSec);
  swayTime += dt;

  applyFleetTransform();
  updateProximityRadar(ts);

  // Disparos decorativos esporádicos de las naves enemigas para dar sensación de ataque
  const boltInterval = Math.max(1100, 2900 - approachProgress * 1600);
  if (ts - lastEnemyBoltTs >= boltInterval) {
    lastEnemyBoltTs = ts;
    spawnDecorativeEnemyBolt();
  }

  if (approachProgress >= 1) {
    handleFleetBreach();
    if (waveCleared || lives <= 0) {
      approachRafId = null;
      return;
    }
  }

  approachRafId = requestAnimationFrame(stepApproachLoop);
}

function applyFleetTransform() {
  const stage = document.getElementById('play-stage');
  const layer = document.getElementById('play-fleet-layer');
  if (!stage || !layer) return;

  // Empiezan pequeñas y lejos (0.72) arriba y crecen hasta 1.04 al acercarse a tu nave
  const scale = 0.72 + approachProgress * 0.32;
  const stageH = stage.clientHeight || 445;
  const fleetBaseH = layer.offsetHeight || 190;
  const maxTravelY = Math.max(48, stageH - 76 - 38 - fleetBaseH * 0.96);
  const currentY = approachProgress * maxTravelY;

  const swayAmp = 14 * (1 - approachProgress * 0.35);
  const swaySpeed = 1.45 + approachProgress * 1.8;
  const currentX = Math.sin(swayTime * swaySpeed) * swayAmp;

  layer.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
}

function updateProximityRadar(ts = 0) {
  const fill = document.getElementById('stage-proximity-fill');
  const text = document.getElementById('stage-proximity-text');
  const stage = document.getElementById('play-stage');
  const defLabel = document.getElementById('stage-defense-label');
  if (!fill || !text || !stage) return;

  const pct = Math.round(approachProgress * 100);
  const secLeft = Math.max(0, Math.ceil((1 - approachProgress) * waveDurationSec));
  fill.style.width = `${pct}%`;

  fill.classList.remove('is-warn', 'is-danger');
  if (approachProgress >= 0.72) {
    fill.classList.add('is-danger');
    text.textContent = `⚠️ ¡CERCA! ${secLeft}s`;
    text.className = 'text-danger fw-bold';
    stage.classList.add('danger-alert');
    if (defLabel) defLabel.textContent = '⚠️ ¡IMPACTO INMINENTE!';
    if (ts && ts - lastDangerBeepTs > 1350) {
      lastDangerBeepTs = ts;
      playSfx('radar');
    }
  } else if (approachProgress >= 0.45) {
    fill.classList.add('is-warn');
    text.textContent = `ACERCÁNDOSE · ${secLeft}s`;
    text.className = 'text-warning fw-bold';
    stage.classList.remove('danger-alert');
    if (defLabel) defLabel.textContent = 'LÍNEA DE DEFENSA';
  } else {
    text.textContent = `LEJOS · ${secLeft}s`;
    text.className = 'text-info fw-bold';
    stage.classList.remove('danger-alert');
    if (defLabel) defLabel.textContent = 'LÍNEA DE DEFENSA';
  }
}

function spawnDecorativeEnemyBolt() {
  const stage = document.getElementById('play-stage');
  const fx = document.getElementById('play-fx-layer');
  if (!stage || !fx) return;

  const activeShips = [...stage.querySelectorAll('.arcade-ship-card:not(.ship-hit), #arcade-boss-target:not(.is-defeated)')];
  if (!activeShips.length) return;
  const shooter = activeShips[Math.floor(Math.random() * activeShips.length)];
  const stageRect = stage.getBoundingClientRect();
  const sRect = shooter.getBoundingClientRect();

  const x = sRect.left - stageRect.left + sRect.width * (0.35 + Math.random() * 0.3);
  const y = sRect.bottom - stageRect.top - 12;

  const bolt = document.createElement('div');
  bolt.className = 'arcade-enemy-bolt';
  bolt.style.left = `${x}px`;
  bolt.style.top = `${y}px`;
  fx.appendChild(bolt);
  setTimeout(() => bolt.remove(), 1100);
}

function handleFleetBreach() {
  const stage = document.getElementById('play-stage');
  const fx = document.getElementById('play-fx-layer');
  playSfx('breach');

  // Flash rojo y sacudida de pantalla
  if (fx) {
    const flash = document.createElement('div');
    flash.className = 'arcade-breach-flash';
    fx.appendChild(flash);
    setTimeout(() => flash.remove(), 580);
  }
  if (stage) {
    stage.classList.remove('stage-hit-shake');
    void stage.offsetWidth;
    stage.classList.add('stage-hit-shake');
  }

  if (currentLevel.practice) {
    // Modo práctica: rebotan hacia atrás sin quitar vida
    approachProgress = 0.06;
    applyFleetTransform();
    updateProximityRadar();
    showWaveFeedback(
      'warning',
      '<strong>💥 ¡Las naves alcanzaron tu nave!</strong> En Modo Práctica no pierdes vidas, pero intenta disparar antes de que lleguen a la línea de defensa.'
    );
    return;
  }

  // Nivel normal / jefe: pierdes una vida
  combo = 0;
  levelMisses += 1;
  lives = Math.max(0, lives - 1);
  renderHud();

  if (lives <= 0) {
    stopApproachLoop();
    showGameOverScreen('¡Las naves invasoras rompieron tu línea de defensa! Intenta disparar antes de que te alcancen.');
    return;
  }

  // Empujar la flota atrás para dar una segunda oportunidad en esta misma oleada
  approachProgress = 0.12;
  applyFleetTransform();
  updateProximityRadar();
  showWaveFeedback(
    'danger',
    `<strong>💥 ¡TE HAN PILLADO! (-1 VIDA)</strong> La flota enemiga alcanzó tu línea de defensa. Te quedan <strong>${lives}</strong> vida${lives === 1 ? '' : 's'}: ¡termina tu consulta SQL antes de que vuelvan a llegar!`
  );
}

/**
 * Dispara rayos láser desde el cañón del jugador hasta los objetivos indicados y opcionalmente los hace explotar.
 */
function fireLasersAtElements(elements, beamColor = '#22c55e', explode = true) {
  const stage = document.getElementById('play-stage');
  const svg = document.getElementById('play-laser-svg');
  const fx = document.getElementById('play-fx-layer');
  const playerShip = document.getElementById('play-player-ship');
  if (!stage || !svg || !playerShip) return;

  playSfx('laser');

  playerShip.classList.remove('is-firing');
  void playerShip.offsetWidth;
  playerShip.classList.add('is-firing');
  setTimeout(() => playerShip.classList.remove('is-firing'), 160);

  const stageRect = stage.getBoundingClientRect();
  const pRect = playerShip.getBoundingClientRect();
  const originX = pRect.left - stageRect.left + pRect.width / 2;
  const originY = pRect.top - stageRect.top + 6;

  const targets = Array.from(elements || []).filter(Boolean);
  if (!targets.length) {
    // Disparo al vacío hacia arriba si no alcanzó ninguna nave
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', originX);
    line.setAttribute('y1', originY);
    line.setAttribute('x2', originX);
    line.setAttribute('y2', 40);
    line.setAttribute('stroke', beamColor);
    line.setAttribute('class', 'arcade-laser-beam');
    svg.appendChild(line);
    setTimeout(() => line.remove(), 380);
    return;
  }

  targets.forEach(el => {
    const r = el.getBoundingClientRect();
    const tx = r.left - stageRect.left + r.width / 2;
    const ty = r.top - stageRect.top + r.height * 0.42;

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', originX);
    line.setAttribute('y1', originY);
    line.setAttribute('x2', tx);
    line.setAttribute('y2', ty);
    line.setAttribute('stroke', beamColor);
    line.setAttribute('class', 'arcade-laser-beam');
    svg.appendChild(line);
    setTimeout(() => line.remove(), 380);

    if (explode && fx) {
      const boom = document.createElement('div');
      boom.className = 'arcade-boom-burst';
      boom.style.left = `${tx}px`;
      boom.style.top = `${ty}px`;
      fx.appendChild(boom);
      setTimeout(() => boom.remove(), 480);
    }
  });
}

function toggleWavePause(forceState = null) {
  if (waveCleared) return;
  isWavePaused = forceState !== null ? Boolean(forceState) : !isWavePaused;
  const overlay = document.getElementById('play-pause-overlay');
  const stage = document.getElementById('play-stage');
  overlay?.classList.toggle('d-none', !isWavePaused);
  stage?.classList.toggle('is-paused', isWavePaused);
  updatePauseButtonUI();

  if (isWavePaused) {
    stopApproachLoop();
  } else {
    lastFrameTs = performance.now();
    approachRafId = requestAnimationFrame(stepApproachLoop);
  }
}

function updatePauseButtonUI() {
  const icon = document.getElementById('icon-pause');
  const lbl = document.getElementById('label-pause');
  if (icon) icon.className = isWavePaused ? 'fas fa-play' : 'fas fa-pause';
  if (lbl) lbl.textContent = isWavePaused ? 'Reanudar' : 'Pausa';
}

function buildStudentSql() {
  const wave = currentLevel.waves[waveIndex];
  const tokens = placedTileIndices.map(i => wave.tiles[i].text);
  const middle = tokens.join(' ').replace(/\s+,/g, ',');
  return `${wave.before}${middle}${wave.after}`.trim();
}

function renderQueryBox() {
  const wave = currentLevel.waves[waveIndex];
  const box = document.getElementById('play-query-box');

  let html = `<span class="arcade-fixed-sql">${escapeHtml(wave.before)}</span>`;
  if (placedTileIndices.length === 0) {
    html += `<span class="arcade-slot-placeholder">pulsa fichas aquí</span>`;
  } else {
    placedTileIndices.forEach((tileIdx, pos) => {
      const tile = wave.tiles[tileIdx];
      html += `<span class="arcade-placed-tile tile-${tile.type}" data-placed-pos="${pos}" title="Clic para quitar">${escapeHtml(tile.text)}</span>`;
    });
  }
  if (wave.after) {
    html += `<span class="arcade-fixed-sql">${escapeHtml(wave.after)}</span>`;
  }

  box.innerHTML = html;
  box.querySelectorAll('[data-placed-pos]').forEach(el => {
    el.addEventListener('click', () => {
      if (waveCleared) return;
      const pos = Number(el.dataset.placedPos);
      placedTileIndices.splice(pos, 1);
      playSfx('tile');
      renderQueryBox();
      renderTilesTray();
    });
  });
}

function renderTilesTray() {
  const wave = currentLevel.waves[waveIndex];
  const tray = document.getElementById('play-tiles-tray');
  const usedSet = new Set(placedTileIndices);

  tray.innerHTML = wave.tiles.map((tile, i) => `
    <button type="button" class="arcade-tile-btn tile-${tile.type}" data-tile-idx="${i}" ${usedSet.has(i) || waveCleared ? 'disabled' : ''}>
      ${escapeHtml(tile.text)}
    </button>
  `).join('');

  tray.querySelectorAll('button[data-tile-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (waveCleared) return;
      document.getElementById('play-result-overlay')?.classList.add('d-none');
      const idx = Number(btn.dataset.tileIdx);
      if (placedTileIndices.includes(idx)) return;
      placedTileIndices.push(idx);
      playSfx('tile');
      renderQueryBox();
      renderTilesTray();
    });
  });
}

function handleFire() {
  if (waveCleared) return;
  if (isWavePaused) toggleWavePause(false);
  const wave = currentLevel.waves[waveIndex];

  if (placedTileIndices.length === 0) {
    showWaveFeedback('warning', 'Coloca al menos una ficha para construir tu consulta.');
    return;
  }

  const studentSql = buildStudentSql();
  let studentRes = null;
  try {
    studentRes = execSql(studentSql);
  } catch (err) {
    // Error de sintaxis SQLite -> no quita vida, da feedback educativo
    playSfx('miss');
    showWaveFeedback(
      'warning',
      `<strong>¡El motor no disparó! (Sin pérdida de vida)</strong><br><span class="small">Error de sintaxis SQLite: <code>${escapeHtml(err.message)}</code></span>`
    );
    return;
  }

  const expectedRes = execSql(wave.solutionSql);

  if (wave.mode === 'scan') {
    validateScanWave(wave, studentRes, expectedRes);
  } else if (wave.mode === 'shoot') {
    validateShootWave(wave, studentRes, expectedRes);
  } else {
    validateResultWave(wave, studentRes, expectedRes);
  }
}

function validateScanWave(wave, studentRes, expectedRes) {
  const st = studentRes[0] || { columns: [], values: [] };
  const ex = expectedRes[0];

  // Mostrar en las 12 naves lo que realmente escaneó el alumno
  const grid = document.getElementById('play-ships-grid');
  st.values.forEach((row, idx) => {
    const card = grid.querySelector(`[data-ship-id="${allTripulantes[idx]?.id}"]`);
    if (!card) return;
    const summary = st.columns.map((c, ci) => `${c}: ${row[ci] ?? 'NULL'}`).slice(0, 4).join(' · ');
    card.querySelector('.arcade-ship-name').textContent = allTripulantes[idx]?.nombre || `Fila ${idx + 1}`;
    card.querySelector('.arcade-ship-meta').textContent = summary + (st.columns.length > 4 ? ' …' : '');
  });

  const stCols = st.columns.map(c => c.toLowerCase());
  const exCols = ex.columns.map(c => c.toLowerCase());
  const exactCols = stCols.length === exCols.length && stCols.every((c, i) => c === exCols[i]);

  const allCards = grid.querySelectorAll('.arcade-ship-card');
  if (exactCols) {
    fireLasersAtElements(allCards, '#38bdf8', false);
    allCards.forEach(c => c.classList.add('ship-scanned'));
    onWaveSuccess(wave);
  } else {
    fireLasersAtElements(allCards, '#facc15', false);
    onWaveMiss(`Escaneo incompleto: tu consulta devolvió ${stCols.length} columna(s) (${stCols.join(', ')}) y la misión pide ${exCols.length} (${exCols.join(', ')}).`);
  }
}

function validateShootWave(wave, studentRes, expectedRes) {
  const grid = document.getElementById('play-ships-grid');
  grid.querySelectorAll('.arcade-ship-card').forEach(c => c.classList.remove('ship-innocent', 'ship-hit'));

  const getIds = (res) => {
    if (!res || !res.length) return new Set();
    const idIdx = res[0].columns.findIndex(c => c.toLowerCase() === 'id');
    return new Set(res[0].values.map(r => Number(r[idIdx])));
  };

  const stIds = getIds(studentRes);
  const exIds = getIds(expectedRes);

  const innocentHits = [...stIds].filter(id => !exIds.has(id));
  const missedTargets = [...exIds].filter(id => !stIds.has(id));
  const hitEls = [...stIds].map(id => grid.querySelector(`[data-ship-id="${id}"]`)).filter(Boolean);

  if (innocentHits.length === 0 && missedTargets.length === 0) {
    fireLasersAtElements(hitEls, '#22c55e', true);
    hitEls.forEach(card => card.classList.add('ship-hit'));
    onWaveSuccess(wave);
  } else {
    fireLasersAtElements(hitEls, '#ef4444', false);
    innocentHits.forEach(id => {
      const card = grid.querySelector(`[data-ship-id="${id}"]`);
      if (card) card.classList.add('ship-innocent');
    });
    const innocentNames = innocentHits
      .map(id => allTripulantes.find(t => t.id === id)?.nombre)
      .filter(Boolean);

    let msg = '';
    if (innocentHits.length > 0) {
      msg = `<strong>¡Disparaste a inocentes!</strong> (${escapeHtml(innocentNames.join(', '))}). Afina tu cláusula WHERE.`;
    } else if (stIds.size === 0) {
      msg = `<strong>0 objetivos alcanzados.</strong> Tu condición devolvió 0 filas (revisa operadores o NULLs).`;
    } else {
      msg = `<strong>Faltaron ${missedTargets.length} objetivo(s).</strong> Tu condición dejó escapar naves que cumplían la misión.`;
    }
    onWaveMiss(msg);
  }
}

function validateResultWave(wave, studentRes, expectedRes) {
  const st = studentRes[0] || { columns: [], values: [] };
  const ex = expectedRes[0];

  const sameShape = st.columns.length === ex.columns.length && st.values.length === ex.values.length;
  let match = false;

  if (sameShape) {
    if (wave.orderMatters) {
      match = st.values.every((row, ri) =>
        row.every((cell, ci) => String(normalizeCell(cell)).toLowerCase() === String(normalizeCell(ex.values[ri][ci])).toLowerCase())
      );
    } else {
      const stKeys = st.values.map(rowToKey).sort();
      const exKeys = ex.values.map(rowToKey).sort();
      match = stKeys.every((k, i) => k === exKeys[i]);
    }
  }

  const bossEl = document.getElementById('arcade-boss-target');
  const overlay = document.getElementById('play-result-overlay');
  const overlayTitle = document.getElementById('result-overlay-title');
  const overlayBody = document.getElementById('play-result-overlay-body');

  if (match) {
    fireLasersAtElements(bossEl ? [bossEl] : [], '#22c55e', true);
    if (bossEl) bossEl.classList.add('is-defeated');
    if (overlay && overlayBody) {
      if (overlayTitle) overlayTitle.textContent = '✅ IMPACTO DIRECTO · RESULTADO SQLITE';
      overlayBody.innerHTML = renderResultTableHtml(st);
      setTimeout(() => overlay.classList.remove('d-none'), 340);
    }
    onWaveSuccess(wave);
  } else {
    fireLasersAtElements(bossEl ? [bossEl] : [], '#ef4444', false);
    if (overlay && overlayBody) {
      if (overlayTitle) overlayTitle.textContent = '❌ ESCUDO INTACTO · TU RESULTADO SQLITE';
      overlayBody.innerHTML = renderResultTableHtml(st);
      overlay.classList.remove('d-none');
    }
    onWaveMiss(
      `Resultado incorrecto: tu consulta devolvió <strong>${st.values.length} fila(s)</strong> con ${st.columns.length} columna(s), ` +
      `pero la misión esperaba <strong>${ex.values.length} fila(s)</strong> con ${ex.columns.length} columna(s) exactas.`
    );
  }
}

function renderResultTableHtml(resObj) {
  if (!resObj.columns.length) {
    return '<div class="text-center text-secondary py-3 small">La consulta devolvió 0 filas.</div>';
  }
  return `
    <div class="table-responsive" style="max-height:240px;">
      <table class="table table-sm table-bordered text-center align-middle mb-0 small" style="font-family:'Fira Code',monospace;">
        <thead>
          <tr>${resObj.columns.map(c => `<th>${escapeHtml(c)}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${resObj.values.map(r => `
            <tr>${r.map(v => v === null ? '<td class="text-warning fst-italic">NULL</td>' : `<td>${escapeHtml(v)}</td>`).join('')}</tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function onWaveSuccess(wave) {
  waveCleared = true;
  stopApproachLoop();
  document.getElementById('play-stage')?.classList.remove('danger-alert');

  combo += 1;
  const speedBonus = Math.max(0, Math.round((1 - approachProgress) * 200));
  const pts = Math.round((650 + (lives * 50) + speedBonus) * (combo >= 2 ? 1 + (combo - 1) * 0.2 : 1));
  score += pts;
  playSfx('hit');
  renderHud();
  renderTilesTray();

  document.getElementById('btn-fire-query').classList.add('d-none');
  const btnNext = document.getElementById('btn-next-wave');
  btnNext.classList.remove('d-none');
  btnNext.innerHTML = waveIndex + 1 < currentLevel.waves.length
    ? 'Siguiente Oleada <i class="fas fa-forward ms-1"></i>'
    : 'Completar Nivel <i class="fas fa-trophy ms-1"></i>';

  showWaveFeedback(
    'success',
    `<div><strong>¡OLEADA SUPERADA! +${pts} pts</strong> ${speedBonus > 0 ? `<span class="badge bg-info text-dark ms-1">⚡ Bono distancia +${speedBonus}</span>` : ''}<div class="small mt-1">${escapeHtml(wave.lesson)}</div></div>`
  );
}

function onWaveMiss(htmlMsg) {
  combo = 0;
  levelMisses += 1;
  if (!currentLevel.practice) {
    lives = Math.max(0, lives - 1);
  }
  playSfx('miss');
  renderHud();

  const stage = document.getElementById('play-stage');
  if (stage) {
    stage.classList.remove('stage-hit-shake');
    void stage.offsetWidth;
    stage.classList.add('stage-hit-shake');
  }

  if (!currentLevel.practice && lives <= 0) {
    stopApproachLoop();
    showGameOverScreen();
    return;
  }

  showWaveFeedback('danger', htmlMsg);
}

function showWaveFeedback(type, html) {
  const wrap = document.getElementById('play-feedback-wrap');
  const alertEl = document.getElementById('play-feedback-alert');
  alertEl.className = `alert alert-${type} mb-0 py-2 px-3 small`;
  alertEl.innerHTML = html;
  wrap.classList.remove('d-none');
}

// ================================================================
// FIN DE NIVEL, XP LOGARÍTMICA, MEDALLAS Y PERSISTENCIA
// ================================================================
function showGameOverScreen(customSubtitle = null) {
  stopApproachLoop();
  setView('view-end');
  document.getElementById('end-icon').textContent = '💥';
  document.getElementById('end-title').textContent = `GAME OVER · NIVEL ${currentLevel.id}`;
  document.getElementById('end-subtitle').textContent = customSubtitle || 'Te quedaste sin vidas. Revisa la tabla de referencia y las pistas antes de disparar.';
  document.getElementById('end-stars').textContent = '☆☆☆';
  document.getElementById('end-score').textContent = score;
  document.getElementById('end-misses').textContent = levelMisses;
  document.getElementById('end-xp').textContent = '+0';
  document.getElementById('end-medals').innerHTML = '';
  document.getElementById('btn-end-next').classList.add('d-none');
  document.getElementById('btn-end-replay').innerHTML = '<i class="fas fa-coins me-1"></i>Insert Coin (Reintentar)';

  saveArcadeAttemptToFirestore(false, 0, 0);
}

async function completeLevel() {
  playSfx('win');
  const stars = (levelMisses === 0 && levelHints === 0) ? 3 : (levelMisses <= 1 ? 2 : 1);

  const stats = getArcadeStats();
  const prevWins = Number(stats.victorias || 0);
  const newWins = prevWins + 1;
  const xpEarned = isTeacherPreview ? 0 : calculateArcadeLogarithmicXp(newWins);

  const prevNiveles = { ...(stats.niveles || {}) };
  const prevLvl = prevNiveles[currentLevel.id] || { estrellas: 0, mejorPuntos: 0 };
  prevNiveles[currentLevel.id] = {
    estrellas: Math.max(prevLvl.estrellas || 0, stars),
    mejorPuntos: Math.max(prevLvl.mejorPuntos || 0, score),
    ultimaFecha: new Date().toISOString()
  };

  const newHiScore = Math.max(Number(stats.hiScore || 0), score);
  const newlyUnlocked = [];

  if (!isTeacherPreview) {
    const userLogros = Array.isArray(userDoc.logros) ? [...userDoc.logros] : [];
    const tryUnlock = (id) => {
      if (userLogros.some(l => l.id === id)) return;
      const cat = (window.MEDALLAS_CATALOGO || []).find(m => m.id === id);
      if (!cat) return;
      const entry = { id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() };
      userLogros.push(entry);
      newlyUnlocked.push(entry);
    };

    tryUnlock('arcade_1');
    if (stars === 3) tryUnlock('arcade_perfect');

    const worldCleared = (wId) => isWorldCleared(wId, prevNiveles);
    if (worldCleared(1)) tryUnlock('arcade_m1');
    if (worldCleared(2)) tryUnlock('arcade_m2');
    if (worldCleared(3)) tryUnlock('arcade_m3');
    if (worldCleared(4)) tryUnlock('arcade_m4');
    if (worldCleared(5)) tryUnlock('arcade_m5');
    if (ARCADE_WORLDS.every(w => worldCleared(w.id))) tryUnlock('arcade_m6');

    try {
      const nextStats = { victorias: newWins, hiScore: newHiScore, niveles: prevNiveles };
      const payload = { sqlArcadeStats: nextStats };
      if (xpEarned > 0) payload.puntosTotal = fb.increment(xpEarned);
      if (newlyUnlocked.length > 0) payload.logros = userLogros;

      await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), payload);
      userDoc.sqlArcadeStats = nextStats;
      if (xpEarned > 0) {
        userDoc.puntosTotal = (userDoc.puntosTotal || 0) + xpEarned;
        const ptsEl = document.getElementById('user-points');
        if (ptsEl) ptsEl.textContent = userDoc.puntosTotal;
      }
      if (newlyUnlocked.length > 0) userDoc.logros = userLogros;
    } catch (e) {
      console.warn('[sql-arcade] Error guardando progreso del usuario:', e);
    }
  }

  await saveArcadeAttemptToFirestore(true, stars, xpEarned);

  // Pantalla de victoria
  setView('view-end');
  document.getElementById('end-icon').textContent = currentLevel.isBoss ? '👾🏆' : '🚀';
  document.getElementById('end-title').textContent = `¡NIVEL ${currentLevel.id} SUPERADO!`;
  document.getElementById('end-subtitle').textContent = `${currentLevel.title} (${currentLevel.clause}) completado.`;
  document.getElementById('end-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  document.getElementById('end-score').textContent = score;
  document.getElementById('end-misses').textContent = levelMisses;
  document.getElementById('end-xp').textContent = xpEarned > 0 ? `+${xpEarned}` : '0';
  document.getElementById('btn-end-replay').innerHTML = '<i class="fas fa-redo me-1"></i>Repetir Nivel';

  const medalsHtml = newlyUnlocked.map(m =>
    `<span class="badge bg-info text-dark fs-6 py-2 px-3">${m.icon} ¡Nueva medalla: ${escapeHtml(m.name)}!</span>`
  ).join('');
  document.getElementById('end-medals').innerHTML = medalsHtml;

  const all = getAllArcadeLevels();
  const nextLvl = all[all.findIndex(l => l.id === currentLevel.id) + 1];
  const btnNext = document.getElementById('btn-end-next');
  if (nextLvl) {
    btnNext.classList.remove('d-none');
    btnNext.onclick = () => openLevelIntro(nextLvl.id);
  } else {
    btnNext.classList.add('d-none');
  }

  if (typeof window.confetti === 'function') {
    window.confetti({ particleCount: 110, spread: 70, origin: { y: 0.6 } });
  }
}

async function saveArcadeAttemptToFirestore(victoria, estrellas, xpGanada) {
  try {
    const nombreAlumno = userDoc.apellidos
      ? `${userDoc.nombre || ''} ${userDoc.apellidos}`.trim()
      : (userDoc.nombre || user.displayName || user.email.split('@')[0]);

    await fb.addDoc(fb.collection(db, 'partidas_sql_arcade'), {
      uid: user.uid,
      email: user.email,
      nombreAlumno,
      claseId: claseId || null,
      nivelId: currentLevel.id,
      nivelTitulo: currentLevel.title,
      mundo: currentLevel.world,
      victoria,
      estrellas,
      puntuacion: score,
      fallos: levelMisses,
      pistas: levelHints,
      xpGanada,
      fecha: fb.serverTimestamp()
    });
  } catch (err) {
    console.warn('[sql-arcade] No se pudo registrar la partida en Firestore:', err);
  }
}

function renderReferenceTables() {
  const container = document.getElementById('play-tables-content');
  const html = currentLevel.tablesUsed.map(tbl => {
    const res = execSql(`SELECT * FROM ${tbl}`)[0];
    return `
      <div class="${currentLevel.tablesUsed.length > 1 ? 'col-lg-6' : 'col-12'}">
        <div class="small fw-bold text-info mb-1">Tabla: <code>${tbl}</code> (${res.values.length} filas)</div>
        ${renderResultTableHtml(res)}
      </div>
    `;
  }).join('');
  container.innerHTML = html;
}

// ================================================================
// EVENTOS
// ================================================================
function bindUIEvents() {
  document.getElementById('btn-open-map').addEventListener('click', showMapView);
  document.getElementById('btn-intro-map').addEventListener('click', showMapView);
  document.getElementById('btn-end-map').addEventListener('click', showMapView);
  document.getElementById('btn-staff-unlock-toggle')?.addEventListener('click', () => {
    staffUnlockAll = !staffUnlockAll;
    showMapView();
  });
  document.getElementById('btn-intro-start').addEventListener('click', () => startLevel(currentLevel));
  document.getElementById('btn-end-replay').addEventListener('click', () => startLevel(currentLevel));

  document.getElementById('btn-fire-query').addEventListener('click', handleFire);
  document.getElementById('btn-next-wave').addEventListener('click', () => {
    if (waveIndex + 1 < currentLevel.waves.length) {
      loadWave(waveIndex + 1);
    } else {
      completeLevel();
    }
  });

  document.getElementById('btn-tile-backspace').addEventListener('click', () => {
    if (waveCleared || !placedTileIndices.length) return;
    placedTileIndices.pop();
    playSfx('tile');
    renderQueryBox();
    renderTilesTray();
  });

  document.getElementById('btn-tile-clear').addEventListener('click', () => {
    if (waveCleared) return;
    placedTileIndices = [];
    renderQueryBox();
    renderTilesTray();
  });

  document.getElementById('btn-wave-hint').addEventListener('click', () => {
    if (waveCleared) return;
    const wave = currentLevel.waves[waveIndex];
    const hintBox = document.getElementById('play-hint-box');
    hintBox.innerHTML = `<i class="fas fa-lightbulb me-1"></i><strong>Pista:</strong> ${escapeHtml(wave.hint)}`;
    hintBox.classList.remove('d-none');
    if (!hintUsedInWave) {
      hintUsedInWave = true;
      levelHints += 1;
      score = Math.max(0, score - 100);
      renderHud();
    }
    document.getElementById('btn-wave-hint').disabled = true;
  });

  document.getElementById('btn-toggle-tables').addEventListener('click', () => {
    document.getElementById('play-tables-drawer').classList.toggle('d-none');
  });
  document.getElementById('btn-close-tables').addEventListener('click', () => {
    document.getElementById('play-tables-drawer').classList.add('d-none');
  });

  document.getElementById('btn-sound-toggle').addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    document.getElementById('icon-sound').className = soundEnabled ? 'fas fa-volume-up' : 'fas fa-volume-mute text-danger';
  });

  document.getElementById('btn-pause-wave')?.addEventListener('click', () => toggleWavePause());
  document.getElementById('btn-resume-wave')?.addEventListener('click', () => toggleWavePause(false));
  document.getElementById('btn-close-result-overlay')?.addEventListener('click', () => {
    document.getElementById('play-result-overlay')?.classList.add('d-none');
  });

  window.addEventListener('resize', () => {
    if (!document.getElementById('view-play')?.classList.contains('d-none')) {
      applyFleetTransform();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (document.getElementById('view-play').classList.contains('d-none')) return;
    if (e.key === 'Backspace' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      if (!waveCleared && placedTileIndices.length) {
        placedTileIndices.pop();
        renderQueryBox();
        renderTilesTray();
      }
    } else if (e.key === 'Enter' && !['INPUT', 'TEXTAREA', 'BUTTON'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      if (waveCleared) document.getElementById('btn-next-wave').click();
      else handleFire();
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
