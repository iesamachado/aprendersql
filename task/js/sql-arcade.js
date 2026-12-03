/**
 * sql-arcade.js
 * Motor completo de SQL Arcade (Query Invaders) para AprenderSQL.
 * Ejecuta todas las consultas en SQLite WASM (sql.js), valida escaneos, disparos WHERE
 * y agrupaciones/JOINs, otorga XP logarítmica decreciente + medallas y persiste en Firestore.
 */

import { initTaskPage, showToast, getGameBackUrl } from './auth.js';
import { registerCustomFunctions, normalizeCell, rowToKey } from '../../js/sql-engine-utils.js';
import { initDiceBear, getArcadeCrewAvatarHtml } from '../../js/avatar-utils.js';
import { ARCADE_DB_SQL, ARCADE_WORLDS, getAllArcadeLevels, getArcadeLevelById } from './sql-arcade-data.js';

const MAX_XP_WINS = 12;
const BASE_XP = 80;

let user, userDoc, db, fb;
let claseId = null;
let claseNombre = '';
let isTeacherPreview = false;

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
  ['view-map', 'view-intro', 'view-play', 'view-end'].forEach(id => {
    document.getElementById(id).classList.toggle('d-none', id !== viewId);
  });
}

function isLevelUnlocked(levelId) {
  if (isTeacherPreview || ['docente', 'admin'].includes(userDoc.rol)) return true;
  const all = getAllArcadeLevels();
  const idx = all.findIndex(l => l.id === levelId);
  if (idx <= 0) return true;
  const prevId = all[idx - 1].id;
  return Boolean(getArcadeStats().niveles?.[prevId]);
}

function showMapView() {
  setView('view-map');
  const stats = getArcadeStats();
  const wins = Number(stats.victorias || 0);
  const nextXp = calculateArcadeLogarithmicXp(wins + 1);

  document.getElementById('map-hiscore').textContent = padScore(stats.hiScore || 0);
  const xpBadge = document.getElementById('map-xp-badge');
  xpBadge.innerHTML = nextXp > 0
    ? `<i class="fas fa-bolt me-1"></i>Próxima victoria: +${nextXp} XP (${wins}/${MAX_XP_WINS})`
    : `<i class="fas fa-medal me-1"></i>XP completada (${wins} victorias) · Modo Estrellas y Medallas`;

  const container = document.getElementById('map-worlds-container');
  container.innerHTML = ARCADE_WORLDS.map(world => {
    const clearedCount = world.levels.filter(l => Boolean(stats.niveles?.[l.id])).length;
    return `
      <div class="arcade-world-card">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <span class="badge me-2" style="background:${world.accent}; color:#0f172a; font-weight:800;">${world.code}</span>
            <strong class="fs-5">${escapeHtml(world.name)}</strong>
            <span class="text-secondary small ms-2">${escapeHtml(world.subtitle)}</span>
          </div>
          <span class="badge bg-secondary">${clearedCount} / ${world.levels.length} completados</span>
        </div>
        <div class="row g-3">
          ${world.levels.map(lvl => {
            const unlocked = isLevelUnlocked(lvl.id);
            const rec = stats.niveles?.[lvl.id];
            const stars = rec ? rec.estrellas : 0;
            const starsStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
            const cls = [
              'arcade-level-btn',
              lvl.isBoss ? 'is-boss' : '',
              rec ? 'is-cleared' : ''
            ].filter(Boolean).join(' ');
            return `
              <div class="col-12 col-sm-6 col-lg-3">
                <button class="${cls}" ${unlocked ? '' : 'disabled'} data-level-id="${lvl.id}">
                  <div class="d-flex justify-content-between align-items-center mb-1">
                    <span class="badge ${lvl.isBoss ? 'bg-danger' : 'bg-primary bg-opacity-25 text-info'}">${lvl.isBoss ? '👾 JEFE' : lvl.id}</span>
                    <span class="${rec ? 'text-warning' : 'text-secondary'} small">${unlocked ? starsStr : '🔒'}</span>
                  </div>
                  <div class="fw-bold small mb-1">${escapeHtml(lvl.title)}</div>
                  <div class="text-secondary" style="font-size:0.75rem; font-family:'Fira Code',monospace;">${escapeHtml(lvl.clause)}</div>
                </button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('button[data-level-id]').forEach(btn => {
    btn.addEventListener('click', () => openLevelIntro(btn.dataset.levelId));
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

function loadWave(idx) {
  waveIndex = idx;
  placedTileIndices = [];
  waveCleared = false;
  hintUsedInWave = false;

  const wave = currentLevel.waves[waveIndex];
  document.getElementById('play-mission-text').textContent = wave.mission;
  document.getElementById('btn-fire-label').textContent = currentLevel.actionLabel || 'DISPARAR ▲';
  document.getElementById('hud-weapon-name').textContent = currentLevel.weapon;
  document.getElementById('btn-fire-query').classList.remove('d-none');
  document.getElementById('btn-next-wave').classList.add('d-none');
  document.getElementById('play-feedback-wrap').classList.add('d-none');
  document.getElementById('play-hint-box').classList.add('d-none');
  document.getElementById('btn-wave-hint').disabled = false;

  renderHud();
  renderInitialStage(wave);
  renderQueryBox();
  renderTilesTray();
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

function getShipSvg(color = '#38bdf8') {
  return `
    <svg class="arcade-ship-icon" viewBox="0 0 44 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="14" y="4" width="16" height="4" fill="${color}"/>
      <rect x="10" y="8" width="24" height="4" fill="${color}"/>
      <rect x="6" y="12" width="32" height="8" fill="${color}"/>
      <rect x="12" y="14" width="5" height="4" fill="#0f172a"/>
      <rect x="27" y="14" width="5" height="4" fill="#0f172a"/>
      <rect x="2" y="16" width="4" height="8" fill="${color}"/>
      <rect x="38" y="16" width="4" height="8" fill="${color}"/>
      <rect x="10" y="20" width="6" height="4" fill="${color}"/>
      <rect x="28" y="20" width="6" height="4" fill="${color}"/>
      <rect x="16" y="24" width="12" height="4" fill="${color}" opacity="0.7"/>
    </svg>
  `;
}

function renderInitialStage(wave) {
  const grid = document.getElementById('play-ships-grid');

  if (wave.mode === 'scan') {
    grid.className = 'arcade-ships-grid';
    grid.innerHTML = allTripulantes.map(tr => `
      <div class="arcade-ship-card" data-ship-id="${tr.id}">
        <div class="arcade-crew-avatar-wrap">${getArcadeCrewAvatarHtml(tr)}</div>
        <div class="arcade-ship-name">FILA #${tr.id}</div>
        <div class="arcade-ship-meta">Sin escanear</div>
      </div>
    `).join('');
  } else if (wave.mode === 'shoot') {
    grid.className = 'arcade-ships-grid';
    grid.innerHTML = allTripulantes.map(tr => `
      <div class="arcade-ship-card" data-ship-id="${tr.id}">
        <div class="arcade-crew-avatar-wrap">${getArcadeCrewAvatarHtml(tr)}</div>
        <div class="arcade-ship-name">${escapeHtml(tr.nombre)}</div>
        <div class="arcade-ship-meta">
          ${tr.edad}a · ${escapeHtml(tr.sector)} · ${escapeHtml(tr.rol)}<br>
          ${tr.creditos}cr · ${tr.licencia ? escapeHtml(tr.licencia) : '<span class="text-warning">NULL</span>'}
        </div>
      </div>
    `).join('');
  } else {
    // Modo resultado (GROUP BY, SUM/AVG, ORDER BY, HAVING, JOIN)
    const sampleCrew = allTripulantes.slice(0, 3).map(tr =>
      `<div style="width:52px;height:52px;">${getArcadeCrewAvatarHtml(tr)}</div>`
    ).join('');
    grid.className = 'w-100';
    grid.innerHTML = `
      <div class="text-center py-4 text-secondary">
        <div class="d-flex justify-content-center gap-2 mb-2">${sampleCrew}</div>
        <div class="fw-semibold">Radar Relacional en espera</div>
        <div class="small">Construye tu consulta con las fichas y pulsa <strong>${escapeHtml(currentLevel.actionLabel)}</strong> para ver el resultado en SQLite.</div>
      </div>
    `;
  }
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

  if (exactCols) {
    grid.querySelectorAll('.arcade-ship-card').forEach(c => c.classList.add('ship-scanned'));
    onWaveSuccess(wave);
  } else {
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

  if (innocentHits.length === 0 && missedTargets.length === 0) {
    stIds.forEach(id => {
      const card = grid.querySelector(`[data-ship-id="${id}"]`);
      if (card) card.classList.add('ship-hit');
    });
    onWaveSuccess(wave);
  } else {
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

  // Renderizar resultado real en el escenario
  const grid = document.getElementById('play-ships-grid');
  grid.className = 'w-100';
  grid.innerHTML = renderResultTableHtml(st);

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

  if (match) {
    onWaveSuccess(wave);
  } else {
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
  combo += 1;
  const pts = Math.round((650 + (lives * 50)) * (combo >= 2 ? 1 + (combo - 1) * 0.2 : 1));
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
    `<div><strong>¡OLEADA SUPERADA! +${pts} pts</strong><div class="small mt-1">${escapeHtml(wave.lesson)}</div></div>`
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

  if (!currentLevel.practice && lives <= 0) {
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
function showGameOverScreen() {
  setView('view-end');
  document.getElementById('end-icon').textContent = '💥';
  document.getElementById('end-title').textContent = `GAME OVER · NIVEL ${currentLevel.id}`;
  document.getElementById('end-subtitle').textContent = 'Te quedaste sin vidas. Revisa la tabla de referencia y las pistas antes de disparar.';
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

    const worldCleared = (wId) => ARCADE_WORLDS.find(w => w.id === wId).levels.every(l => Boolean(prevNiveles[l.id]));
    if (worldCleared(1)) tryUnlock('arcade_m1');
    if (worldCleared(2)) tryUnlock('arcade_m2');
    if (worldCleared(1) && worldCleared(2) && worldCleared(3)) tryUnlock('arcade_m3');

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
