/**
 * query-fighter.js
 * Motor de combate de Query Fighter (Duelo de Trampas SQL) para AprenderSQL.
 * 6 Jefes SQL + Modo Boss Rush, temporizador por ronda, combos, rangos S/A/B/C,
 * curva de XP logarítmica decreciente, medallas y persistencia en Firestore.
 */

import { initTaskPage, getGameBackUrl } from './auth.js';
import { QF_BOSSES, buildPixelStreetFighterStageSvg, loadQueryFighterBosses } from './query-fighter-data.js?v=5';
import {
  initDiceBear,
  getFirstName,
  getAvatarHtmlFromConfig,
  resolveUserAvatarConfig
} from '../../js/avatar-utils.js';

const MAX_XP_WINS = 10;
const BASE_XP = 80;
const ROUND_SECONDS = 22;
const PLAYER_DAMAGE_ON_MISS = 25;

let user, userDoc, db, fb;
let claseId = null;
let claseNombre = '';
let isTeacherPreview = false;
let soundEnabled = true;

// Estado del combate
let isBossRush = false;
let isClassmateDuel = false;
let activeClassmate = null;
let classmatesList = [];
let activeBoss = null;
let rushBossIndex = 0;
let battleRounds = [];
let roundIdx = 0;
let playerHp = 100;
let bossHp = 100;
let score = 0;
let combo = 0;
let maxCombo = 0;
let hits = 0;
let misses = 0;
let missedReview = [];
let battleStartTs = 0;
let roundAnswered = false;
let timerInterval = null;
let timeLeftMs = ROUND_SECONDS * 1000;

let audioCtx = null;
function playSfx(type) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'hit') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.12);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'ouch') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.25);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      osc.start(now);
      osc.stop(now + 0.27);
    } else if (type === 'ko') {
      [440, 554, 659, 880].forEach((freq, i) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = 'triangle';
        o.connect(g);
        g.connect(audioCtx.destination);
        o.frequency.setValueAtTime(freq, now + i * 0.08);
        g.gain.setValueAtTime(0.08, now + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.18);
        o.start(now + i * 0.08);
        o.stop(now + i * 0.08 + 0.18);
      });
    }
  } catch (e) {}
}

export function calculateQfLogarithmicXp(winNumber) {
  if (winNumber < 1 || winNumber > MAX_XP_WINS) return 0;
  return Math.max(1, Math.round(BASE_XP * (1 - Math.log(winNumber) / Math.log(MAX_XP_WINS + 1))));
}

function getQfStats() {
  return userDoc?.queryFighterStats || { victorias: 0, jefes: {}, bossRushCompletado: false };
}

function computeRank(missCount) {
  if (missCount === 0) return 'S';
  if (missCount === 1) return 'A';
  if (missCount === 2) return 'B';
  return 'C';
}

function rankOrder(r) {
  return { S: 4, A: 3, B: 2, C: 1 }[r] || 0;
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
    document.getElementById('btn-volver-clase').addEventListener('click', () => {
      stopTimer();
      window.location.href = backUrl;
    });
    const disBack = document.getElementById('btn-disabled-back');
    if (disBack) disBack.href = backUrl;

    let gameEnabled = false;
    let claseData = null;
    if (claseId) {
      const snap = await fb.getDoc(fb.doc(db, 'clases', claseId));
      if (snap.exists()) {
        claseData = snap.data();
        if (!claseNombre && claseData.nombre) {
          claseNombre = claseData.nombre;
          backUrl = getGameBackUrl(userDoc, claseId, claseNombre);
          if (disBack) disBack.href = backUrl;
        }
        gameEnabled = Boolean(claseData.juegosActivos?.query_fighter);
      }
    }

    if (claseNombre) {
      document.getElementById('qf-navbar-subtitle').textContent = `${claseNombre} · Duelo de Trampas SQL`;
    }

    if (!gameEnabled && !isStaff) {
      document.getElementById('qf-loading').classList.add('d-none');
      document.getElementById('qf-disabled-alert').classList.remove('d-none');
      return;
    }

    await loadQueryFighterBosses(fb);
    if (!QF_BOSSES.length) {
      document.getElementById('qf-loading').innerHTML = `
        <div class="alert alert-warning mx-auto" style="max-width:560px;">
          <i class="fas fa-cloud-upload-alt me-2"></i>
          El banco de jefes y rondas de <strong>Query Fighter</strong> aún no se ha subido a Firebase.<br>
          <span class="small">El administrador puede subirlo en 1 clic desde <strong>Admin → Ejercicios</strong>.</span>
        </div>`;
      return;
    }

    if (isStaff && !gameEnabled) {
      isTeacherPreview = true;
      document.getElementById('qf-preview-badge').classList.remove('d-none');
    }

    await initDiceBear();
    await loadClassmates(claseData);

    bindUIEvents();
    renderPixelStageBackdrop();
    renderSelfFighterIdentity();
    window.addEventListener('avatarUpdated', () => renderSelfFighterIdentity());
    window.addEventListener('themeChanged', () => renderPixelStageBackdrop());

    document.getElementById('qf-loading').classList.add('d-none');
    document.getElementById('qf-root').classList.remove('d-none');
    showRosterView();
  } catch (err) {
    console.error('[query-fighter] Error:', err);
    document.getElementById('qf-loading').innerHTML = `
      <div class="alert alert-danger mx-auto" style="max-width:560px;">
        <strong>Error iniciando Query Fighter:</strong> ${escapeHtml(err.message)}
      </div>
    `;
  }
});

function setView(viewId) {
  stopTimer();
  ['view-roster', 'view-battle', 'view-result'].forEach(id => {
    document.getElementById(id).classList.toggle('d-none', id !== viewId);
  });
}

// ================================================================
// VISTA 1: SELECTOR DE JEFES
// ================================================================
function showRosterView() {
  setView('view-roster');
  const stats = getQfStats();
  const wins = Number(stats.victorias || 0);
  const nextXp = calculateQfLogarithmicXp(wins + 1);
  const defeatedCount = QF_BOSSES.filter(b => Boolean(stats.jefes?.[b.id])).length;

  document.getElementById('roster-defeated-badge').innerHTML = `<i class="fas fa-crown me-1"></i>${defeatedCount} / ${QF_BOSSES.length} Jefes`;
  document.getElementById('roster-xp-badge').innerHTML = nextXp > 0
    ? `<i class="fas fa-bolt me-1"></i>Próxima victoria: +${nextXp} XP (${wins}/${MAX_XP_WINS})`
    : `<i class="fas fa-medal me-1"></i>XP completada (${wins} victorias) · Modo Rangos y Medallas`;

  const grid = document.getElementById('qf-bosses-grid');
  grid.innerHTML = QF_BOSSES.map((boss, i) => {
    const rec = stats.jefes?.[boss.id];
    const rankBadge = rec
      ? `<span class="qf-rank-pill ${rec.rango === 'S' ? 'bg-warning text-dark' : 'bg-success text-white'}">RANGO ${rec.rango}</span>`
      : `<span class="qf-rank-pill bg-secondary text-white">PENDIENTE</span>`;
    const portraitHtml = boss.portrait
      ? `<img src="${boss.portrait}" alt="${escapeHtml(boss.name)}" class="qf-boss-portrait-img" loading="lazy">`
      : escapeHtml(boss.icon || '👾');
    return `
      <div class="col-12 col-md-6 col-lg-4">
        <div class="qf-boss-card" style="--boss-color:${boss.color};" data-boss-id="${boss.id}">
          <div>
            <div class="d-flex justify-content-between align-items-start mb-3">
              <div class="qf-boss-avatar-badge" style="--boss-color:${boss.color};">${portraitHtml}</div>
              ${rankBadge}
            </div>
            <div class="small text-secondary fw-semibold mb-1">JEFE #${i + 1}</div>
            <h5 class="fw-bold mb-1">${escapeHtml(boss.name)}</h5>
            <div class="small mb-2" style="font-family:'Fira Code',monospace; color:${boss.color};">${escapeHtml(boss.subtitle)}</div>
            <p class="small text-secondary fst-italic mb-3">${escapeHtml(boss.introQuote)}</p>
          </div>
          <div class="d-flex justify-content-between align-items-center pt-2 border-top border-secondary border-opacity-25">
            <span class="small text-secondary">${boss.rounds.length} rondas</span>
            <span class="btn btn-sm btn-outline-danger fw-bold">¡LUCHAR! <i class="fas fa-bolt ms-1"></i></span>
          </div>
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-boss-id]').forEach(card => {
    card.addEventListener('click', () => startSingleBossBattle(card.dataset.bossId));
  });

  renderClassmatesGrid();
}

async function loadClassmates(claseData) {
  classmatesList = [];
  const ids = (claseData?.alumnosIds || []).filter(id => id && id !== user.uid);
  const docenteId = claseData?.docenteId && claseData.docenteId !== user.uid ? claseData.docenteId : null;
  const allIds = docenteId ? [docenteId, ...ids] : ids;
  if (!allIds.length) return;

  try {
    for (let i = 0; i < allIds.length; i += 10) {
      const chunk = allIds.slice(i, i + 10);
      const snap = await fb.getDocs(fb.query(fb.collection(db, 'usuarios'), fb.where('__name__', 'in', chunk)));
      snap.forEach(d => {
        const data = d.data();
        classmatesList.push({
          uid: d.id,
          ...data,
          isTeacherRival: d.id === docenteId,
          firstName: getFirstName({ uid: d.id, ...data })
        });
      });
    }
    classmatesList.sort((a, b) => {
      if (a.isTeacherRival && !b.isTeacherRival) return -1;
      if (!a.isTeacherRival && b.isTeacherRival) return 1;
      return a.firstName.localeCompare(b.firstName, 'es', { sensitivity: 'base' });
    });
  } catch (err) {
    console.warn('[query-fighter] No se pudieron cargar los compañeros de clase:', err);
  }
}

function renderSelfFighterIdentity() {
  const myFirst = getFirstName({ uid: user.uid, ...userDoc });
  const cfg = resolveUserAvatarConfig({ uid: user.uid, ...userDoc });
  const spriteEl = document.getElementById('arena-player-sprite');
  if (spriteEl) {
    spriteEl.innerHTML = getAvatarHtmlFromConfig(cfg, user.uid, 'w-100 h-100', myFirst);
  }
  const tagEl = document.getElementById('arena-player-tag');
  if (tagEl) tagEl.textContent = myFirst;
  const hudNameEl = document.getElementById('hud-player-name');
  if (hudNameEl) hudNameEl.textContent = myFirst.toUpperCase();
}

function renderClassmatesGrid() {
  const grid = document.getElementById('qf-classmates-grid');
  const randomBtn = document.getElementById('btn-random-classmate');
  if (!grid) return;

  if (!classmatesList.length) {
    grid.innerHTML = '<div class="text-secondary small py-2">Aún no hay otros compañeros matriculados en esta clase para retar.</div>';
    if (randomBtn) randomBtn.classList.add('d-none');
    return;
  }

  if (randomBtn) randomBtn.classList.remove('d-none');
  grid.innerHTML = classmatesList.map(cm => {
    const cfg = resolveUserAvatarConfig(cm);
    const badgeHtml = cm.isTeacherRival
      ? `<span class="badge bg-warning text-dark mt-1" style="font-size:0.65rem;">🎓 Profe</span>`
      : `<span class="badge bg-info bg-opacity-25 text-info mt-1" style="font-size:0.68rem;">⚔️ Retar</span>`;
    return `
      <div class="qf-classmate-card" data-classmate-uid="${cm.uid}" title="Retar a ${escapeAttr(cm.firstName)} (duelo simulado)">
        <div class="qf-classmate-avatar">${getAvatarHtmlFromConfig(cfg, cm.uid, 'w-100 h-100', cm.firstName)}</div>
        <div class="fw-bold small text-truncate">${escapeHtml(cm.firstName)}</div>
        ${badgeHtml}
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-classmate-uid]').forEach(card => {
    card.addEventListener('click', () => {
      const target = classmatesList.find(c => c.uid === card.dataset.classmateUid);
      if (target) startClassmateDuel(target);
    });
  });
}

// ================================================================
// INICIO DE COMBATE (JEFE INDIVIDUAL, BOSS RUSH O DUELO DE CLASE)
// ================================================================
function startSingleBossBattle(bossId) {
  isBossRush = false;
  isClassmateDuel = false;
  activeClassmate = null;
  activeBoss = QF_BOSSES.find(b => b.id === bossId) || QF_BOSSES[0];
  battleRounds = activeBoss.rounds.map(r => ({ ...r, _boss: activeBoss }));
  beginBattleLoop();
}

function startBossRushBattle() {
  isBossRush = true;
  isClassmateDuel = false;
  activeClassmate = null;
  rushBossIndex = 0;
  // 3 rondas representativas de cada uno de los 6 jefes = 18 rondas seguidas
  battleRounds = QF_BOSSES.flatMap(boss =>
    boss.rounds.slice(0, 3).map(r => ({ ...r, _boss: boss }))
  );
  activeBoss = QF_BOSSES[0];
  beginBattleLoop();
}

function startClassmateDuel(classmate) {
  isBossRush = false;
  isClassmateDuel = true;
  activeClassmate = classmate;

  const rivalFirst = classmate.firstName;
  const virtualBoss = {
    id: `classmate_${classmate.uid}`,
    name: rivalFirst,
    subtitle: 'Duelo Amistoso de Clase (Simulado)',
    icon: null,
    isClassmate: true,
    classmateObj: classmate,
    color: '#38bdf8',
    introQuote: `«¡Hola! Soy ${rivalFirst}. ¡A ver si superas mis 8 consultas SQL!»`,
    hitQuotes: [
      '¡Buena consulta! ¡Esa me ha dolido!',
      '¡Uff, qué dominio del SQL!',
      '¡Me pillaste la trampa!'
    ],
    tauntQuotes: [
      '¡Jaja, caíste en mi trampa SQL!',
      '¡Revisa esa consulta, casi la tienes!',
      '¡Buen intento, pero punto para mí!'
    ]
  };

  // Mezclar rondas variadas de los 6 jefes y tomar 8
  const pool = QF_BOSSES.flatMap(b => b.rounds.map(r => ({ ...r, _boss: virtualBoss })));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  activeBoss = virtualBoss;
  activeBoss.rounds = pool.slice(0, 8);
  battleRounds = activeBoss.rounds;
  beginBattleLoop();
}

function beginBattleLoop() {
  roundIdx = 0;
  playerHp = 100;
  bossHp = 100;
  score = 0;
  combo = 0;
  maxCombo = 0;
  hits = 0;
  misses = 0;
  missedReview = [];
  battleStartTs = Date.now();

  setView('view-battle');
  loadRound(0);
}

function loadRound(idx) {
  roundIdx = idx;
  roundAnswered = false;
  const round = battleRounds[roundIdx];
  activeBoss = round._boss;

  // En Boss Rush, si cambia de jefe, rellena la barra del nuevo jefe
  if (isBossRush && roundIdx > 0 && battleRounds[roundIdx - 1]._boss.id !== activeBoss.id) {
    bossHp = 100;
    rushBossIndex += 1;
  }

  updateBattleHud();
  renderSelfFighterIdentity();
  const bossSpriteEl = document.getElementById('arena-boss-sprite');
  if (activeBoss.isClassmate && activeBoss.classmateObj) {
    const rivalCfg = resolveUserAvatarConfig(activeBoss.classmateObj);
    bossSpriteEl.innerHTML = getAvatarHtmlFromConfig(rivalCfg, activeBoss.classmateObj.uid, 'w-100 h-100', activeBoss.name);
  } else if (activeBoss.portrait) {
    bossSpriteEl.innerHTML = `<img src="${activeBoss.portrait}" alt="${escapeHtml(activeBoss.name)}" class="qf-boss-portrait-img">`;
  } else {
    bossSpriteEl.textContent = activeBoss.icon;
  }
  bossSpriteEl.style.setProperty('--boss-color', activeBoss.color);
  document.getElementById('arena-boss-tag').textContent = activeBoss.name;
  document.getElementById('arena-boss-bubble').textContent = roundIdx === 0 || (isBossRush && roundIdx % 3 === 0)
    ? activeBoss.introQuote
    : `«Ronda ${roundIdx + 1}: ¿caerás en esta trampa?»`;

  document.getElementById('round-feedback-panel').classList.add('d-none');

  // Renderizar enunciado y SQL
  const typeBadge = document.getElementById('round-type-badge');
  const promptEl = document.getElementById('round-prompt');
  const sqlBlock = document.getElementById('round-sql-block');

  if (round.type === 'verdict') {
    typeBadge.textContent = 'VEREDICTO DE TRAMPA';
    promptEl.textContent = round.goal;
    sqlBlock.textContent = round.sql;
    sqlBlock.classList.remove('d-none');
  } else if (round.type === 'predict') {
    typeBadge.textContent = 'PREDICE LA SALIDA';
    promptEl.textContent = round.question;
    sqlBlock.textContent = round.sql;
    sqlBlock.classList.remove('d-none');
  } else {
    typeBadge.textContent = 'ELIGE LA CONSULTA CORRECTA';
    promptEl.textContent = round.goal;
    sqlBlock.classList.add('d-none');
  }

  // Renderizar mini-tablas
  const tablesWrap = document.getElementById('round-tables-wrap');
  tablesWrap.innerHTML = (round.tables || []).map(tbl => `
    <div class="${round.tables.length > 1 ? 'col-md-6' : 'col-12'}">
      <div class="small fw-bold text-info mb-1">Tabla <code>${escapeHtml(tbl.name)}</code></div>
      <div class="table-responsive">
        <table class="table table-sm table-bordered text-center align-middle qf-mini-table">
          <thead><tr>${tbl.cols.map(c => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
          <tbody>
            ${tbl.rows.map(r => `
              <tr>${r.map(v => v === null ? '<td class="text-warning fst-italic">NULL</td>' : `<td>${escapeHtml(v)}</td>`).join('')}</tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `).join('');

  // Renderizar botones de opciones
  const choicesEl = document.getElementById('round-choices');
  if (round.type === 'verdict') {
    const verdictOptions = [
      { key: 'error', label: '❌ DA ERROR', sub: 'No llega a ejecutarse' },
      { key: 'wrong', label: '⚠️ MAL RESULTADO', sub: 'Ejecuta, pero no devuelve lo pedido' },
      { key: 'right', label: '✅ CORRECTA', sub: 'Devuelve exactamente lo pedido' }
    ];
    choicesEl.innerHTML = verdictOptions.map(opt => `
      <div class="col-md-4">
        <button class="qf-choice-btn" data-choice-val="${opt.key}">
          <div>${opt.label}</div>
          <div class="small fw-normal text-secondary mt-1">${opt.sub}</div>
        </button>
      </div>
    `).join('');
  } else if (round.type === 'predict') {
    choicesEl.innerHTML = round.options.map(opt => `
      <div class="col-md-4">
        <button class="qf-choice-btn" data-choice-val="${escapeAttr(opt)}">${escapeHtml(opt)}</button>
      </div>
    `).join('');
  } else {
    choicesEl.innerHTML = round.options.map((sqlOpt, i) => `
      <div class="col-12">
        <button class="qf-choice-btn sql-choice" data-choice-idx="${i}">
          <span class="badge bg-secondary me-2">${String.fromCharCode(65 + i)}</span>${escapeHtml(sqlOpt)}
        </button>
      </div>
    `).join('');
  }

  choicesEl.querySelectorAll('.qf-choice-btn').forEach(btn => {
    btn.addEventListener('click', () => handleAnswer(btn));
  });

  startRoundTimer();
}

function startRoundTimer() {
  stopTimer();
  timeLeftMs = ROUND_SECONDS * 1000;
  const bar = document.getElementById('battle-timer-bar');
  const txt = document.getElementById('round-timer-text');

  const renderTick = () => {
    const secs = Math.max(0, Math.ceil(timeLeftMs / 1000));
    const pct = Math.max(0, (timeLeftMs / (ROUND_SECONDS * 1000)) * 100);
    bar.style.width = `${pct}%`;
    bar.classList.toggle('warn', pct <= 50 && pct > 22);
    bar.classList.toggle('danger', pct <= 22);
    txt.innerHTML = `<i class="fas fa-stopwatch me-1"></i>${secs}s`;
    const bigTimer = document.getElementById('round-big-timer');
    if (bigTimer) {
      bigTimer.textContent = String(secs).padStart(2, '0');
      bigTimer.classList.toggle('warn', pct <= 50 && pct > 22);
      bigTimer.classList.toggle('danger', pct <= 22);
    }
  };
  renderTick();

  timerInterval = setInterval(() => {
    timeLeftMs -= 100;
    renderTick();
    if (timeLeftMs <= 0) {
      stopTimer();
      if (!roundAnswered) handleTimeout();
    }
  }, 100);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function handleTimeout() {
  roundAnswered = true;
  applyRoundOutcome(false, null, true);
}

function handleAnswer(clickedBtn) {
  if (roundAnswered) return;
  roundAnswered = true;
  stopTimer();

  const round = battleRounds[roundIdx];
  let isCorrect = false;
  if (round.type === 'pick_query') {
    isCorrect = Number(clickedBtn.dataset.choiceIdx) === round.answerIndex;
  } else {
    isCorrect = String(clickedBtn.dataset.choiceVal) === String(round.answer);
  }

  applyRoundOutcome(isCorrect, clickedBtn, false);
}

function applyRoundOutcome(isCorrect, clickedBtn, wasTimeout) {
  const round = battleRounds[roundIdx];
  const buttons = document.querySelectorAll('#round-choices .qf-choice-btn');
  buttons.forEach(btn => {
    btn.disabled = true;
    const isRightBtn = round.type === 'pick_query'
      ? Number(btn.dataset.choiceIdx) === round.answerIndex
      : String(btn.dataset.choiceVal) === String(round.answer);
    if (isRightBtn) btn.classList.add('choice-correct');
    else if (btn === clickedBtn && !isCorrect) btn.classList.add('choice-wrong');
  });

  const panel = document.getElementById('round-feedback-panel');
  const titleEl = document.getElementById('round-feedback-title');
  const descEl = document.getElementById('round-feedback-desc');

  if (isCorrect) {
    hits += 1;
    combo += 1;
    if (combo > maxCombo) maxCombo = combo;

    const speedBonus = Math.round((timeLeftMs / 1000) * 15);
    const pts = 200 + speedBonus + (combo > 1 ? combo * 35 : 0);
    score += pts;

    const roundsForThisBoss = isBossRush ? 3 : activeBoss.rounds.length;
    const dmg = Math.ceil(100 / roundsForThisBoss);
    bossHp = Math.max(0, bossHp - dmg);

    playSfx('hit');
    triggerAnim('arena-player-box', 'qf-lunge-right');
    triggerShake('arena-boss-box');
    const hitQuote = activeBoss.hitQuotes[hits % activeBoss.hitQuotes.length];
    document.getElementById('arena-boss-bubble').textContent = `«${hitQuote}»`;

    panel.className = 'alert alert-success mt-3 mb-0';
    titleEl.textContent = `¡IMPACTO! (+${pts} pts · -${dmg} HP al Jefe)`;
    descEl.textContent = round.explanation;
  } else {
    misses += 1;
    combo = 0;
    playerHp = Math.max(0, playerHp - PLAYER_DAMAGE_ON_MISS);

    playSfx('ouch');
    triggerAnim('arena-boss-box', 'qf-lunge-left');
    triggerShake('arena-player-box');
    const taunt = activeBoss.tauntQuotes[misses % activeBoss.tauntQuotes.length];
    document.getElementById('arena-boss-bubble').textContent = `«${taunt}»`;

    missedReview.push({
      boss: activeBoss.name,
      prompt: round.goal || round.question,
      explanation: round.explanation
    });

    panel.className = 'alert alert-danger mt-3 mb-0';
    titleEl.textContent = wasTimeout
      ? `¡TIEMPO AGOTADO! (-${PLAYER_DAMAGE_ON_MISS} HP)`
      : `¡GOLPE RECIBIDO! (-${PLAYER_DAMAGE_ON_MISS} HP)`;
    descEl.textContent = round.explanation;
  }

  updateBattleHud();
  panel.classList.remove('d-none');

  const btnNext = document.getElementById('btn-next-round');
  const battleOver = playerHp <= 0 || roundIdx + 1 >= battleRounds.length;
  btnNext.innerHTML = battleOver
    ? (playerHp <= 0 ? 'Ver Derrota <i class="fas fa-skull ms-1"></i>' : '¡Ver Victoria K.O.! <i class="fas fa-trophy ms-1"></i>')
    : 'Siguiente Ronda <i class="fas fa-arrow-right ms-1"></i>';
}

function updateBattleHud() {
  const p1Bar = document.getElementById('hud-player-hp');
  const p1Ghost = document.getElementById('hud-player-hp-ghost');
  const p2Bar = document.getElementById('hud-boss-hp');
  const p2Ghost = document.getElementById('hud-boss-hp-ghost');

  p1Bar.style.width = `${playerHp}%`;
  p1Bar.classList.toggle('hp-critical', playerHp <= 30);
  if (p1Ghost) p1Ghost.style.width = `${playerHp}%`;
  document.getElementById('hud-player-hp-text').textContent = `${playerHp}`;

  p2Bar.style.width = `${bossHp}%`;
  p2Bar.classList.toggle('hp-critical', bossHp <= 30);
  if (p2Ghost) p2Ghost.style.width = `${bossHp}%`;
  document.getElementById('hud-boss-hp-text').textContent = `${bossHp}`;

  document.getElementById('hud-boss-name').textContent = isBossRush
    ? `${activeBoss.name.toUpperCase()} (${rushBossIndex + 1}/6)`
    : activeBoss.name.toUpperCase();
  document.getElementById('hud-round-label').textContent = `ROUND ${roundIdx + 1}/${battleRounds.length}`;

  const superFill = document.getElementById('hud-super-fill');
  if (superFill) {
    superFill.style.width = `${Math.min(100, combo * 20)}%`;
  }

  const comboEl = document.getElementById('arena-combo');
  if (combo >= 2) {
    comboEl.textContent = `COMBO ×${combo}`;
    comboEl.classList.remove('d-none');
  } else {
    comboEl.classList.add('d-none');
  }
}

function triggerAnim(elementId, cls) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.classList.remove('qf-shake', 'qf-lunge-right', 'qf-lunge-left');
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 420);
}

function triggerShake(elementId) {
  triggerAnim(elementId, 'qf-shake');
}

function renderPixelStageBackdrop() {
  const slot = document.getElementById('qf-stage-backdrop');
  if (!slot) return;
  const isLight = document.documentElement.getAttribute('data-bs-theme') === 'light';
  slot.innerHTML = buildPixelStreetFighterStageSvg(isLight);
}

// ================================================================
// RESULTADO FINAL, XP LOGARÍTMICA, MEDALLAS Y FIRESTORE
// ================================================================
async function finishBattle() {
  const victory = playerHp > 0;
  const elapsedSec = Math.max(1, Math.round((Date.now() - battleStartTs) / 1000));
  const rank = victory ? computeRank(misses) : 'K.O.';

  let xpEarned = 0;
  const newlyUnlocked = [];

  if (victory) {
    playSfx('ko');
    const stats = getQfStats();
    const prevWins = Number(stats.victorias || 0);
    const newWins = prevWins + 1;
    xpEarned = isTeacherPreview ? 0 : calculateQfLogarithmicXp(newWins);

    const nextJefes = { ...(stats.jefes || {}) };
    if (!isBossRush && !isClassmateDuel) {
      const prevRec = nextJefes[activeBoss.id];
      nextJefes[activeBoss.id] = {
        rango: prevRec && rankOrder(prevRec.rango) > rankOrder(rank) ? prevRec.rango : rank,
        mejorPuntos: Math.max(prevRec?.mejorPuntos || 0, score),
        ultimaFecha: new Date().toISOString()
      };
    }

    const nextBossRush = Boolean(stats.bossRushCompletado || isBossRush);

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

      tryUnlock('qf_1');
      if (rank === 'S') tryUnlock('qf_rank_s');
      if (isBossRush) tryUnlock('qf_boss_rush');

      const defeatedDistinct = QF_BOSSES.filter(b => Boolean(nextJefes[b.id])).length;
      if (defeatedDistinct >= 3) tryUnlock('qf_3');
      if (defeatedDistinct >= QF_BOSSES.length) tryUnlock('qf_all');

      try {
        const nextStats = {
          victorias: newWins,
          jefes: nextJefes,
          bossRushCompletado: nextBossRush
        };
        const payload = { queryFighterStats: nextStats };
        if (xpEarned > 0) payload.puntosTotal = fb.increment(xpEarned);
        if (newlyUnlocked.length > 0) payload.logros = userLogros;

        await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), payload);
        userDoc.queryFighterStats = nextStats;
        if (xpEarned > 0) {
          userDoc.puntosTotal = (userDoc.puntosTotal || 0) + xpEarned;
          const ptsEl = document.getElementById('user-points');
          if (ptsEl) ptsEl.textContent = userDoc.puntosTotal;
        }
        if (newlyUnlocked.length > 0) userDoc.logros = userLogros;
      } catch (e) {
        console.warn('[query-fighter] Error guardando stats del usuario:', e);
      }
    }
  }

  // Registrar combate en Firestore
  try {
    const nombreAlumno = userDoc.apellidos
      ? `${userDoc.nombre || ''} ${userDoc.apellidos}`.trim()
      : (userDoc.nombre || user.displayName || user.email.split('@')[0]);

    await fb.addDoc(fb.collection(db, 'partidas_query_fighter'), {
      uid: user.uid,
      email: user.email,
      nombreAlumno,
      claseId: claseId || null,
      jefeId: isBossRush ? 'boss_rush' : isClassmateDuel ? 'duelo_clase' : activeBoss.id,
      jefeNombre: isBossRush ? 'Boss Rush (6 Jefes)' : isClassmateDuel ? `Duelo vs ${activeBoss.name}` : activeBoss.name,
      esBossRush: isBossRush,
      esDueloClase: isClassmateDuel,
      rivalNombre: isClassmateDuel ? activeBoss.name : null,
      victoria: victory,
      rango: rank,
      puntuacion: score,
      comboMax: maxCombo,
      aciertos: hits,
      fallos: misses,
      tiempoSeg: elapsedSec,
      xpGanada: xpEarned,
      erroresRepaso: missedReview,
      fecha: fb.serverTimestamp()
    });
  } catch (err) {
    console.warn('[query-fighter] Error guardando partida en Firestore:', err);
  }

  // Mostrar pantalla final
  setView('view-result');
  document.getElementById('res-icon').textContent = victory ? (isBossRush ? '👑💀' : isClassmateDuel ? '🤝🏆' : '🏆') : '💥';
  document.getElementById('res-title').textContent = victory
    ? (isBossRush
        ? '¡BOSS RUSH COMPLETADO!'
        : isClassmateDuel
          ? `¡VICTORIA AMISTOSA VS ${activeBoss.name.toUpperCase()}!`
          : `¡${activeBoss.name.toUpperCase()} DERROTADO!`)
    : `DERROTA ANTE ${activeBoss.name.toUpperCase()}`;
  document.getElementById('res-subtitle').textContent = victory
    ? `Combate ganado en ${elapsedSec}s (${hits} aciertos · ${misses} fallo${misses === 1 ? '' : 's'}).${isClassmateDuel ? ` Duelo simulado: no afecta a los puntos de ${activeBoss.name}.` : ''}`
    : `Te quedaste sin HP tras ${hits} aciertos y ${misses} fallos (${elapsedSec}s). ¡Revisa las trampas y pide la revancha!`;

  document.getElementById('res-rank').textContent = rank;
  document.getElementById('res-score').textContent = score;
  document.getElementById('res-combo').textContent = `×${maxCombo}`;
  document.getElementById('res-xp').textContent = xpEarned > 0 ? `+${xpEarned}` : '0';

  document.getElementById('res-medals').innerHTML = newlyUnlocked.map(m =>
    `<span class="badge bg-info text-dark fs-6 py-2 px-3">${m.icon} ¡Nueva medalla: ${escapeHtml(m.name)}!</span>`
  ).join('');

  const reviewBox = document.getElementById('res-review-box');
  const reviewList = document.getElementById('res-review-list');
  if (missedReview.length > 0) {
    reviewList.innerHTML = missedReview.map(item => `
      <div class="p-2 px-3 rounded border border-warning border-opacity-50 small" style="background:rgba(245,158,11,0.08);">
        <div class="fw-bold">${escapeHtml(item.boss)} — ${escapeHtml(item.prompt)}</div>
        <div class="text-secondary mt-1">${escapeHtml(item.explanation)}</div>
      </div>
    `).join('');
    reviewBox.classList.remove('d-none');
  } else {
    reviewBox.classList.add('d-none');
  }

  const nextBossBtn = document.getElementById('btn-res-next-boss');
  if (isClassmateDuel && classmatesList.length > 1) {
    nextBossBtn.innerHTML = 'Otro Compañero <i class="fas fa-shuffle ms-1"></i>';
    nextBossBtn.classList.remove('d-none');
    nextBossBtn.onclick = () => {
      const others = classmatesList.filter(c => c.uid !== activeClassmate?.uid);
      const nextCm = others[Math.floor(Math.random() * others.length)] || classmatesList[0];
      startClassmateDuel(nextCm);
    };
  } else if (!isBossRush && !isClassmateDuel && victory) {
    const idx = QF_BOSSES.findIndex(b => b.id === activeBoss.id);
    const nextBoss = QF_BOSSES[idx + 1];
    if (nextBoss) {
      nextBossBtn.innerHTML = 'Siguiente Jefe <i class="fas fa-arrow-right ms-1"></i>';
      nextBossBtn.classList.remove('d-none');
      nextBossBtn.onclick = () => startSingleBossBattle(nextBoss.id);
    } else {
      nextBossBtn.classList.add('d-none');
    }
  } else {
    nextBossBtn.classList.add('d-none');
  }

  if (victory && typeof window.confetti === 'function') {
    window.confetti({ particleCount: 120, spread: 75, origin: { y: 0.55 } });
  }
}

// ================================================================
// EVENTOS
// ================================================================
function bindUIEvents() {
  document.getElementById('btn-open-roster').addEventListener('click', showRosterView);
  document.getElementById('btn-res-roster').addEventListener('click', showRosterView);
  document.getElementById('btn-start-boss-rush').addEventListener('click', startBossRushBattle);

  document.getElementById('btn-random-classmate')?.addEventListener('click', () => {
    if (!classmatesList.length) return;
    const rnd = classmatesList[Math.floor(Math.random() * classmatesList.length)];
    startClassmateDuel(rnd);
  });

  document.getElementById('btn-res-rematch').addEventListener('click', () => {
    if (isBossRush) startBossRushBattle();
    else if (isClassmateDuel && activeClassmate) startClassmateDuel(activeClassmate);
    else startSingleBossBattle(activeBoss.id);
  });

  document.getElementById('btn-next-round').addEventListener('click', () => {
    if (playerHp <= 0 || roundIdx + 1 >= battleRounds.length) {
      finishBattle();
    } else {
      loadRound(roundIdx + 1);
    }
  });

  document.getElementById('btn-sound-toggle').addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    document.getElementById('icon-sound').className = soundEnabled ? 'fas fa-volume-up' : 'fas fa-volume-mute text-danger';
  });

  document.addEventListener('keydown', (e) => {
    if (document.getElementById('view-battle').classList.contains('d-none')) return;
    if ((e.key === 'Enter' || e.key === ' ') && roundAnswered) {
      e.preventDefault();
      document.getElementById('btn-next-round').click();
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

function escapeAttr(str) {
  return escapeHtml(str);
}
