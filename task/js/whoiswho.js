/**
 * whoiswho.js
 * Motor del juego ¿Quién es Quién SQL? — Nivel 1 (WHERE) · Modo Individual
 * Ejecuta consultas SQL reales en cliente con sql.js (SQLite WASM),
 * renderiza rostros con DiceBear v9 y persiste partidas/logros en Firestore.
 */

import { initTaskPage, showToast, getGameBackUrl } from './auth.js';
import { registerCustomFunctions, adaptSqlScriptForSqlite, adaptSqlForSqlite } from '../../js/sql-engine-utils.js';
import { initDiceBear, getUserAvatarUrl, getAvatarHtmlFromConfig, resolveUserAvatarConfig } from '../../js/avatar-utils.js';
import { initFaceEngine, getCharacterAvatarHtml } from './whoiswho-faces.js';
import {
  normalizePin,
  formatPin,
  formatElapsedTime,
  calculateLivePlayerScore,
  sortLivePlayers,
  computeLiveRankingsWithRewards,
  renderLivePodiumAndTableHtml
} from './whoiswho-live-scoring.js';

const NIVEL_ACTUAL = 1;
const INITIAL_QUERY = 'SELECT * FROM Personajes';
const MAX_XP_WINS = 10;
const BASE_XP = 55;

const QUICK_COLUMNS = [
  'barba', 'calvo', 'gafas', 'gorro', 'color_gorro',
  'color_piel', 'pelo_largo', 'color_pelo', 'color_camiseta',
  'AND', 'OR', 'NOT', 'IS NULL', 'IS NOT NULL'
];

const VISIBLE_TABLE_COLUMNS = [
  'nombre', 'barba', 'calvo', 'gafas', 'gorro',
  'color_gorro', 'color_piel', 'pelo_largo', 'color_pelo', 'color_camiseta'
];

// Estado global de la sesión
let user, userDoc, db, fb;
let claseId = null;
let claseNombre = '';
let isTeacherPreview = false;

let SQL_ENGINE = null;
let dbSnapshot = null;
let allCharacters = [];
let charactersById = new Map();
let charactersByName = new Map();

// Estado de la partida activa
let currentGameId = null;
let currentGame = null;
let activeIds = new Set();
let lastValidQuery = INITIAL_QUERY;
let lastValidResult = null;
let isGameFinished = false;
let isExecuting = false;

// Estado del Modo En Vivo (PIN)
let isLiveMode = false;
let liveRoomId = null;
let liveRoomData = null;
let livePlayers = [];
let liveUnsubRoom = null;
let liveUnsubPlayers = null;
let liveClassUnsub = null;
let liveTimerInterval = null;
let liveBoardPreparedRoomId = null;
let livePodiumCelebratedRoomId = null;
let liveRecordSavedRoomId = null;

/**
 * Curva logarítmica decreciente de XP:
 * Victoria 1: +55 XP, 2: +39, 3: +30, 4: +23, 5: +18, 6: +14, 7: +10, 8: +7, 9: +5, 10: +2, 11+: 0 XP.
 * Máximo acumulado posible: 203 XP totales (~1 tanda básica).
 */
export function calculateLogarithmicXp(winNumber) {
  if (winNumber < 1 || winNumber > MAX_XP_WINS) return 0;
  return Math.max(1, Math.round(BASE_XP * (1 - Math.log(winNumber) / Math.log(MAX_XP_WINS + 1))));
}

function getCurrentWinsCount() {
  return Number(userDoc?.whoiswhoStats?.n1?.ganadas || 0);
}

function updateNextXpBadge() {
  const wins = getCurrentWinsCount();
  const nextXp = calculateLogarithmicXp(wins + 1);
  const el = document.getElementById('kpi-next-xp');
  const pill = document.getElementById('kpi-next-xp-pill');
  if (!el || !pill) return;

  if (nextXp > 0) {
    el.textContent = `Próxima victoria: +${nextXp} XP (${wins}/${MAX_XP_WINS})`;
    pill.title = `Curva logarítmica de XP: has cobrado XP en ${wins} de ${MAX_XP_WINS} victorias recompensadas.`;
  } else {
    el.textContent = `XP completada (${wins} victorias) · Modo Medallas`;
    pill.title = 'Ya has alcanzado el tope de XP en Nivel 1. ¡Sigue jugando para mejorar tu récord y desbloquear medallas!';
  }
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

    // Configurar enlace de vuelta (docente vuelve a su clase admin salvo si vino de juegos.html)
    let backUrl = getGameBackUrl(userDoc, claseId, claseNombre);
    document.getElementById('btn-volver-clase').addEventListener('click', () => {
      window.location.href = backUrl;
    });
    const disabledBack = document.getElementById('btn-disabled-back');
    if (disabledBack) disabledBack.href = backUrl;

    // Verificar si el juego está activo en la clase
    let gameEnabled = false;
    if (claseId) {
      const claseSnap = await fb.getDoc(fb.doc(db, 'clases', claseId));
      if (claseSnap.exists()) {
        const claseData = claseSnap.data();
        if (!claseNombre && claseData.nombre) {
          claseNombre = claseData.nombre;
          backUrl = getGameBackUrl(userDoc, claseId, claseNombre);
          if (disabledBack) disabledBack.href = backUrl;
        }
        gameEnabled = Boolean(claseData.juegosActivos?.whoiswho_n1);
      }
    }

    if (claseNombre) {
      document.getElementById('wiw-navbar-subtitle').textContent = `${claseNombre} · Nivel 1 (WHERE)`;
    }

    const hasLiveParam = Boolean(params.get('livePin') || params.get('roomId') || params.get('joinLive'));
    if (!gameEnabled && !isStaff && !hasLiveParam) {
      document.getElementById('wiw-loading').classList.add('d-none');
      document.getElementById('wiw-disabled-alert').classList.remove('d-none');
      return;
    }

    if (isStaff) {
      const hostBtn = document.getElementById('btn-open-live-host');
      if (hostBtn) {
        hostBtn.classList.remove('d-none');
        const hostParams = new URLSearchParams();
        if (claseId) hostParams.set('claseId', claseId);
        if (claseNombre) hostParams.set('cName', claseNombre);
        const qs = hostParams.toString();
        hostBtn.href = `whoiswho-live-host.html${qs ? `?${qs}` : ''}`;
      }
    }

    if (isStaff && !gameEnabled) {
      isTeacherPreview = true;
      document.getElementById('wiw-preview-badge').classList.remove('d-none');
    }

    // Cargar en paralelo: motor SQLite + BD Nivel 1 + motor DiceBear (personajes y avatares)
    await Promise.all([
      initSqliteDatabase(),
      initFaceEngine(),
      initDiceBear()
    ]);

    renderQuickColumnChips();
    bindUIEvents();
    updateNextXpBadge();
    watchActiveClassLiveRooms();

    const urlRoomId = params.get('roomId');
    const urlLivePin = params.get('livePin');
    const urlJoinLive = params.get('joinLive');

    let enteredLive = false;
    if (urlRoomId) {
      enteredLive = await enterLiveRoom(urlRoomId, { silentMissing: true });
    } else if (urlLivePin) {
      enteredLive = await joinLiveRoomByPin(urlLivePin, { silentModal: true });
    }

    if (!enteredLive) {
      // Intentar reanudar partida individual en curso o iniciar una nueva
      const resumed = await tryResumeActiveGame();
      if (!resumed) {
        await startNewGame(false);
      }
    }

    document.getElementById('wiw-loading').classList.add('d-none');
    document.getElementById('wiw-game-root').classList.remove('d-none');

    if (!enteredLive && urlJoinLive === '1') {
      const modalEl = document.getElementById('modal-wiw-join-live');
      if (modalEl) bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
  } catch (err) {
    console.error('[whoiswho] Error inicializando:', err);
    document.getElementById('wiw-loading').innerHTML = `
      <div class="alert alert-danger mx-auto" style="max-width:560px">
        <i class="fas fa-exclamation-triangle me-2"></i>
        <strong>Error iniciando el juego:</strong> ${escapeHtml(err.message)}
      </div>
    `;
  }
});

async function initSqliteDatabase() {
  if (!window.initSqlJs) {
    throw new Error('No se pudo cargar sql.js (motor SQLite).');
  }
  SQL_ENGINE = await window.initSqlJs({
    locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}`
  });

  const resp = await fetch('../bds/wiw_classic1.sql?v=1');
  if (!resp.ok) throw new Error('No se pudo cargar la base de datos wiw_classic1.sql');
  const rawSql = await resp.text();
  const cleanSql = adaptSqlScriptForSqlite(rawSql);

  const tmpDb = new SQL_ENGINE.Database();
  registerCustomFunctions(tmpDb);
  tmpDb.exec(cleanSql);
  dbSnapshot = tmpDb.export();

  const res = tmpDb.exec(INITIAL_QUERY);
  tmpDb.close();

  if (!res || !res.length) throw new Error('La tabla Personajes está vacía.');
  const { columns, values } = res[0];
  allCharacters = values.map(row => {
    const obj = {};
    columns.forEach((col, i) => { obj[col] = row[i]; });
    return obj;
  });

  charactersById = new Map(allCharacters.map(c => [Number(c.Id), c]));
  charactersByName = new Map(allCharacters.map(c => [String(c.nombre).toLowerCase(), c]));
}

function createFreshSqliteInstance() {
  const instance = new SQL_ENGINE.Database(dbSnapshot);
  registerCustomFunctions(instance);
  return instance;
}

// ================================================================
// GESTIÓN DE PARTIDAS (FIRESTORE)
// ================================================================
async function tryResumeActiveGame() {
  try {
    const q = fb.query(
      fb.collection(db, 'partidas_whoiswho'),
      fb.where('uid', '==', user.uid),
      fb.where('estado', '==', 'en_curso')
    );
    const snap = await fb.getDocs(q);
    if (snap.empty) return false;

    // Elegir la partida individual más reciente de esta clase y nivel
    const candidates = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.nivel === NIVEL_ACTUAL && (data.modo || 'individual') === 'individual' && (data.claseId || null) === (claseId || null)) {
        candidates.push({ id: d.id, data });
      }
    });
    if (!candidates.length) return false;

    candidates.sort((a, b) => (b.data.startedAt?.seconds || 0) - (a.data.startedAt?.seconds || 0));
    const chosen = candidates[0];
    const secretChar = charactersById.get(Number(chosen.data.personajeSecretoId));
    if (!secretChar) return false;

    currentGameId = chosen.id;
    currentGame = {
      ...chosen.data,
      movimientos: Array.isArray(chosen.data.movimientos) ? chosen.data.movimientos : []
    };
    isGameFinished = false;

    // Reconstruir estado visual a partir de la última jugada verde
    const lastGreen = [...currentGame.movimientos].reverse().find(m => m.tipo === 'verde');
    lastValidQuery = lastGreen ? lastGreen.query : INITIAL_QUERY;
    rebuildStateFromQuery(lastValidQuery);
    renderFullGameUI();
    return true;
  } catch (err) {
    console.warn('[whoiswho] No se pudo comprobar partida en curso (se iniciará una nueva):', err);
    return false;
  }
}

async function startNewGame(confirmIfActive = true) {
  if (confirmIfActive && currentGame && !isGameFinished && (currentGame.totalConsultas || 0) > 0) {
    if (!confirm('Tienes una partida en curso. ¿Seguro que quieres abandonarla y empezar con un personaje nuevo?')) {
      return;
    }
  }

  // Si había una partida en curso con consultas, marcarla como abandonada
  if (currentGameId && currentGame && !isGameFinished) {
    try {
      await fb.updateDoc(fb.doc(db, 'partidas_whoiswho', currentGameId), {
        estado: 'abandonada',
        finishedAt: fb.serverTimestamp()
      });
    } catch (e) {
      console.warn('[whoiswho] No se pudo marcar partida anterior como abandonada:', e);
    }
  }

  // Selección uniforme de 1..24 (corrigiendo el bug 1..23 del original)
  const randomIndex = Math.floor(Math.random() * allCharacters.length);
  const secretChar = allCharacters[randomIndex];

  const nombreAlumno = userDoc.apellidos
    ? `${userDoc.nombre || ''} ${userDoc.apellidos}`.trim()
    : (userDoc.nombre || user.displayName || user.email.split('@')[0]);

  currentGame = {
    uid: user.uid,
    email: user.email,
    nombreAlumno,
    claseId: claseId || null,
    nivel: NIVEL_ACTUAL,
    modo: 'individual',
    estado: 'en_curso',
    personajeSecretoId: Number(secretChar.Id),
    personajeSecretoNombre: secretChar.nombre,
    tiradasVerdes: 0,
    tiradasAmarillas: 0,
    tiradasRojas: 0,
    numDeletes: 0,
    totalConsultas: 0,
    precisionPct: 100,
    xpGanada: 0,
    movimientos: []
  };

  currentGameId = null;
  isGameFinished = false;
  lastValidQuery = INITIAL_QUERY;
  rebuildStateFromQuery(INITIAL_QUERY);

  try {
    const ref = await fb.addDoc(fb.collection(db, 'partidas_whoiswho'), {
      ...currentGame,
      startedAt: fb.serverTimestamp(),
      finishedAt: null
    });
    currentGameId = ref.id;
  } catch (err) {
    console.warn('[whoiswho] Error guardando nueva partida en Firestore (se jugará en local hasta guardar):', err);
    showToast('⚠️', 'Aviso: no se pudo sincronizar la partida con Firestore. Comprueba las reglas.', 'warning');
  }

  hideDeleteEgg();
  hideFeedbackAlert();
  document.getElementById('wiw-victory-banner').classList.add('d-none');
  renderFullGameUI();
  showToast('🕵️', '¡Nueva partida iniciada! Adivina el personaje oculto con SQL.', 'info');
}

function rebuildStateFromQuery(sqlQuery) {
  const dbInst = createFreshSqliteInstance();
  try {
    const res = dbInst.exec(adaptSqlForSqlite(sqlQuery));
    if (res && res.length > 0) {
      lastValidResult = res[0];
      activeIds = extractMatchedCharacterIds(res[0]);
    } else {
      activeIds = new Set(allCharacters.map(c => Number(c.Id)));
      lastValidResult = null;
    }
  } catch (e) {
    activeIds = new Set(allCharacters.map(c => Number(c.Id)));
    lastValidResult = null;
  } finally {
    dbInst.close();
  }
}

// ================================================================
// MOTOR DE EVALUACIÓN DE CONSULTAS SQL
// ================================================================
function stripSqlCommentsAndStrings(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n]*/g, ' ')
    .replace(/'(?:''|[^'])*'/g, "''")
    .replace(/"(?:""|[^"])*"/g, '""');
}

function extractMatchedCharacterIds(resultObj) {
  const { columns, values } = resultObj;
  const lowerCols = columns.map(c => String(c).toLowerCase());
  const idIdx = lowerCols.indexOf('id');
  const nameIdx = lowerCols.indexOf('nombre');

  const ids = new Set();
  if (idIdx !== -1) {
    for (const row of values) {
      const idNum = Number(row[idIdx]);
      if (charactersById.has(idNum)) ids.add(idNum);
    }
    return ids;
  }
  if (nameIdx !== -1) {
    for (const row of values) {
      const ch = charactersByName.get(String(row[nameIdx] || '').toLowerCase());
      if (ch) ids.add(Number(ch.Id));
    }
    return ids;
  }
  return null; // No se incluyó ni Id ni nombre
}

async function handleSubmitQuery() {
  if (isExecuting || isGameFinished) return;
  const textarea = document.getElementById('wiw-sql-input');
  const rawQuery = (textarea.value || '').trim();

  if (!rawQuery) {
    showFeedbackAlert('warning', 'Escribe una consulta SQL antes de ejecutar.');
    return;
  }

  isExecuting = true;
  const btnRun = document.getElementById('btn-run-query');
  btnRun.disabled = true;

  try {
    const cleanedNoTrailingSemi = rawQuery.replace(/;+\s*$/, '').trim();
    const strippedForInspection = stripSqlCommentsAndStrings(cleanedNoTrailingSemi);

    // 1. Detectar Easter Egg DELETE
    if (/\bDELETE\b/i.test(strippedForInspection)) {
      currentGame.numDeletes = (currentGame.numDeletes || 0) + 1;
      showDeleteEgg();
      await unlockSingleMedal('wiw_delete_egg');
      await recordMove({
        query: rawQuery,
        tipo: 'rojo',
        result: -1,
        mensaje: '¡Comando DELETE bloqueado! Solo se permiten consultas SELECT.'
      });
      showFeedbackAlert('danger', '¡Pillado intentando un DELETE! Solo puedes usar consultas SELECT.');
      return;
    }

    // 2. Bloquear múltiples sentencias separadas por ';'
    if (strippedForInspection.includes(';')) {
      await recordMove({
        query: rawQuery,
        tipo: 'rojo',
        result: -1,
        mensaje: 'Solo se permite ejecutar una única consulta SELECT cada vez.'
      });
      showFeedbackAlert('danger', 'Solo puedes enviar una consulta SELECT por turno (sin múltiples sentencias).');
      return;
    }

    // 3. Bloquear cualquier comando distinto a SELECT
    if (!/^\s*SELECT\b/i.test(strippedForInspection) ||
        /\b(INSERT|UPDATE|DROP|ALTER|CREATE|TRUNCATE|REPLACE|ATTACH|DETACH|PRAGMA|VACUUM)\b/i.test(strippedForInspection)) {
      await recordMove({
        query: rawQuery,
        tipo: 'rojo',
        result: -1,
        mensaje: 'Solo se permiten consultas de lectura (SELECT).'
      });
      showFeedbackAlert('danger', 'Solo se permiten consultas de lectura (SELECT) sobre la tabla Personajes.');
      return;
    }

    // 4. Regla pedagógica original: no permitir ORDER BY, GROUP BY, LIMIT, HAVING
    if (/\b(ORDER\s+BY|GROUP\s+BY|LIMIT|OFFSET|HAVING)\b/i.test(strippedForInspection)) {
      await recordMove({
        query: rawQuery,
        tipo: 'rojo',
        result: -2,
        mensaje: 'No necesitas ordenar (ORDER BY), agrupar (GROUP BY) ni limitar (LIMIT) los resultados.'
      });
      showFeedbackAlert('danger', 'Revisa tu consulta: no necesitas ORDER BY, GROUP BY ni LIMIT para jugar.');
      return;
    }

    // 5. Ejecutar en SQLite WASM aislado
    const dbInst = createFreshSqliteInstance();
    let execRes = null;
    try {
      execRes = dbInst.exec(adaptSqlForSqlite(cleanedNoTrailingSemi));
    } catch (sqlErr) {
      await recordMove({
        query: rawQuery,
        tipo: 'rojo',
        result: -1,
        mensaje: `Error SQL: ${sqlErr.message}`
      });
      showFeedbackAlert('danger', `Revisa tu consulta SQL: ${sqlErr.message}`);
      return;
    } finally {
      dbInst.close();
    }

    // 6. Sin filas -> consulta válida pero descartó al personaje secreto (tirada amarilla)
    if (!execRes || execRes.length === 0 || execRes[0].values.length === 0) {
      await recordMove({
        query: rawQuery,
        tipo: 'amarillo',
        result: 0,
        mensaje: 'Consulta bien escrita, pero devuelve 0 filas y descarta al personaje oculto.'
      });
      showFeedbackAlert('warning', 'Consulta válida, pero devuelve 0 personajes y descarta al personaje oculto. ¡Prueba la condición contraria!');
      return;
    }

    const resObj = execRes[0];
    const matchedIds = extractMatchedCharacterIds(resObj);
    if (matchedIds === null) {
      await recordMove({
        query: rawQuery,
        tipo: 'rojo',
        result: -1,
        mensaje: 'Debes usar SELECT * FROM Personajes ... (o incluir Id / nombre) para filtrar el tablero.'
      });
      showFeedbackAlert('danger', 'Incluye todas las columnas usando <code>SELECT * FROM Personajes WHERE ...</code> para poder filtrar los personajes.');
      return;
    }

    const secretId = Number(currentGame.personajeSecretoId);
    if (!matchedIds.has(secretId)) {
      // Tirada amarilla: SQL correcto, pero excluye al personaje secreto
      await recordMove({
        query: rawQuery,
        tipo: 'amarillo',
        result: 0,
        mensaje: `Consulta bien escrita (${matchedIds.size} coincidencia${matchedIds.size === 1 ? '' : 's'}), pero estás descartando al personaje oculto.`
      });
      showFeedbackAlert(
        'warning',
        `<strong>¡Casi!</strong> Tu SQL es válido, pero <strong>estás descartando al personaje oculto</strong>. Ya sabes que cumple la condición contraria.`
      );
      return;
    }

    // Tirada verde: SQL correcto y contiene al personaje secreto
    activeIds = matchedIds;
    lastValidQuery = cleanedNoTrailingSemi;
    lastValidResult = resObj;

    const won = matchedIds.size === 1;
    await recordMove({
      query: rawQuery,
      tipo: 'verde',
      result: matchedIds.size,
      mensaje: won
        ? `¡HAS ACERTADO! El personaje oculto era ${currentGame.personajeSecretoNombre}.`
        : `¡Consulta correcta! Quedan ${matchedIds.size} sospechosos.`
    }, won);

    if (won) {
      await handleVictory();
    } else {
      showFeedbackAlert(
        'success',
        `<strong>¡Consulta correcta!</strong> El personaje oculto sigue entre los <strong>${matchedIds.size}</strong> sospechosos activos.`
      );
    }
  } finally {
    isExecuting = false;
    btnRun.disabled = isGameFinished;
  }
}

async function recordMove(moveInfo, isVictory = false) {
  const moveObj = {
    query: moveInfo.query,
    tipo: moveInfo.tipo, // 'verde' | 'amarillo' | 'rojo'
    result: moveInfo.result,
    mensaje: moveInfo.mensaje,
    ts: new Date().toISOString()
  };

  currentGame.movimientos.push(moveObj);
  currentGame.totalConsultas = currentGame.movimientos.length;
  if (moveInfo.tipo === 'verde') currentGame.tiradasVerdes += 1;
  else if (moveInfo.tipo === 'amarillo') currentGame.tiradasAmarillas += 1;
  else currentGame.tiradasRojas += 1;

  const validSyntaxMoves = currentGame.tiradasVerdes + currentGame.tiradasAmarillas;
  currentGame.precisionPct = currentGame.totalConsultas > 0
    ? Math.round((validSyntaxMoves / currentGame.totalConsultas) * 100)
    : 100;

  if (!isVictory) {
    if (isLiveMode) {
      await syncLivePlayerProgress(false);
    } else {
      await persistCurrentGame();
    }
    renderFullGameUI();
  }
}

async function persistCurrentGame(extraFields = {}) {
  if (!currentGameId) return;
  try {
    await fb.updateDoc(fb.doc(db, 'partidas_whoiswho', currentGameId), {
      estado: currentGame.estado,
      tiradasVerdes: currentGame.tiradasVerdes,
      tiradasAmarillas: currentGame.tiradasAmarillas,
      tiradasRojas: currentGame.tiradasRojas,
      numDeletes: currentGame.numDeletes || 0,
      totalConsultas: currentGame.totalConsultas,
      precisionPct: currentGame.precisionPct,
      xpGanada: currentGame.xpGanada || 0,
      movimientos: currentGame.movimientos,
      ...extraFields
    });
  } catch (err) {
    console.warn('[whoiswho] Error actualizando partida en Firestore:', err);
  }
}

// ================================================================
// VICTORIA, XP LOGARÍTMICA Y MEDALLAS
// ================================================================
async function handleVictory() {
  if (isLiveMode) {
    await handleLiveVictory();
    return;
  }

  isGameFinished = true;
  currentGame.estado = 'ganada';

  const prevWins = getCurrentWinsCount();
  const newWins = prevWins + 1;
  const xpEarned = isTeacherPreview ? 0 : calculateLogarithmicXp(newWins);
  currentGame.xpGanada = xpEarned;

  const prevBest = userDoc?.whoiswhoStats?.n1?.mejorConsultas;
  const bestMoves = prevBest ? Math.min(prevBest, currentGame.totalConsultas) : currentGame.totalConsultas;

  // Evaluar medallas nuevas
  const newlyUnlocked = [];
  if (!isTeacherPreview) {
    const userLogros = Array.isArray(userDoc.logros) ? [...userDoc.logros] : [];
    const tryUnlock = (medalId) => {
      if (userLogros.some(l => l.id === medalId)) return;
      const cat = (window.MEDALLAS_CATALOGO || []).find(m => m.id === medalId);
      if (!cat) return;
      const entry = { id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() };
      userLogros.push(entry);
      newlyUnlocked.push(entry);
    };

    if (newWins >= 1) tryUnlock('wiw_1');
    if (newWins >= 3) tryUnlock('wiw_3');
    if (newWins >= 5) tryUnlock('wiw_5');
    if (newWins >= 10) tryUnlock('wiw_10');
    if (newWins >= 20) tryUnlock('wiw_20');
    if (currentGame.tiradasRojas === 0) tryUnlock('wiw_sin_errores');
    if (currentGame.totalConsultas <= 5 && currentGame.tiradasRojas === 0) tryUnlock('wiw_eficiente');

    // Actualizar perfil del usuario en Firestore
    try {
      const updatePayload = {
        'whoiswhoStats.n1': {
          ganadas: newWins,
          mejorConsultas: bestMoves,
          ultimaPartida: new Date().toISOString()
        }
      };
      if (xpEarned > 0) {
        updatePayload.puntosTotal = fb.increment(xpEarned);
      }
      if (newlyUnlocked.length > 0) {
        updatePayload.logros = userLogros;
      }
      await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), updatePayload);

      // Reflejar en memoria y navbar
      userDoc.whoiswhoStats = { ...(userDoc.whoiswhoStats || {}), n1: updatePayload['whoiswhoStats.n1'] };
      if (xpEarned > 0) {
        userDoc.puntosTotal = (userDoc.puntosTotal || 0) + xpEarned;
        const ptsEl = document.getElementById('user-points');
        if (ptsEl) ptsEl.textContent = userDoc.puntosTotal;
      }
      if (newlyUnlocked.length > 0) {
        userDoc.logros = userLogros;
      }
    } catch (err) {
      console.warn('[whoiswho] Error actualizando XP/medallas del usuario:', err);
    }
  }

  await persistCurrentGame({ finishedAt: fb.serverTimestamp() });
  updateNextXpBadge();
  renderFullGameUI();
  renderVictoryBanner(xpEarned, newWins, newlyUnlocked);

  if (typeof window.confetti === 'function') {
    window.confetti({ particleCount: 130, spread: 75, origin: { y: 0.55 } });
  }
}

async function unlockSingleMedal(medalId) {
  if (isTeacherPreview) return;
  const userLogros = Array.isArray(userDoc.logros) ? [...userDoc.logros] : [];
  if (userLogros.some(l => l.id === medalId)) return;
  const cat = (window.MEDALLAS_CATALOGO || []).find(m => m.id === medalId);
  if (!cat) return;

  const entry = { id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() };
  userLogros.push(entry);
  try {
    await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), { logros: userLogros });
    userDoc.logros = userLogros;
    showToast(cat.icon, `¡Medalla secreta desbloqueada: ${cat.name}!`, 'warning');
  } catch (e) {
    console.warn('[whoiswho] No se pudo guardar medalla secreta:', e);
  }
}

// ================================================================
// RENDERIZADO DE INTERFAZ
// ================================================================
function renderFullGameUI() {
  renderKpis();
  renderBoard();
  renderHistory();
  renderResultsTable();

  const textarea = document.getElementById('wiw-sql-input');
  if (textarea && !textarea.value.trim()) {
    textarea.value = lastValidQuery;
  }
  const btnRun = document.getElementById('btn-run-query');
  if (btnRun) btnRun.disabled = isGameFinished;
  const statusBadge = document.getElementById('wiw-status-badge');
  if (statusBadge) {
    statusBadge.textContent = isGameFinished ? '¡Partida ganada!' : 'Partida en curso';
    statusBadge.className = isGameFinished
      ? 'badge bg-success bg-opacity-25 text-success border border-success border-opacity-50'
      : 'badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25';
  }
  const lastOkHint = document.getElementById('wiw-last-ok-hint');
  if (lastOkHint) {
    lastOkHint.textContent = `Última válida: ${lastValidQuery.length > 52 ? lastValidQuery.slice(0, 52) + '…' : lastValidQuery}`;
  }
}

function renderKpis() {
  document.getElementById('kpi-remaining').textContent = activeIds.size;
  document.getElementById('kpi-moves').textContent = currentGame?.totalConsultas || 0;
  document.getElementById('kpi-green').textContent = currentGame?.tiradasVerdes || 0;
  document.getElementById('kpi-yellow').textContent = currentGame?.tiradasAmarillas || 0;
  document.getElementById('kpi-red').textContent = currentGame?.tiradasRojas || 0;
}

function renderBoard() {
  const grid = document.getElementById('wiw-board-grid');
  if (!grid) return;

  const html = allCharacters.map(ch => {
    const id = Number(ch.Id);
    const isActive = activeIds.has(id);
    const isWinner = isGameFinished && isActive && id === Number(currentGame.personajeSecretoId);
    const cls = [
      'wiw-card',
      !isActive ? 'is-discarded' : '',
      isWinner ? 'is-winner' : ''
    ].filter(Boolean).join(' ');

    const avatarHtml = getCharacterAvatarHtml(ch, 'wiw-avatar-svg');
    return `
      <div class="${cls}" data-char-id="${id}" title="${escapeHtml(ch.nombre)}">
        <div class="wiw-avatar-wrap">${avatarHtml}</div>
        <p class="wiw-card-name">${escapeHtml(ch.nombre)}</p>
      </div>
    `;
  }).join('');

  grid.innerHTML = html;
}

function renderHistory() {
  const list = document.getElementById('wiw-history-list');
  const countEl = document.getElementById('wiw-history-count');
  const moves = currentGame?.movimientos || [];
  countEl.textContent = `${moves.length} jugada${moves.length === 1 ? '' : 's'}`;

  if (moves.length === 0) {
    list.innerHTML = `
      <div class="text-center text-secondary small py-4">
        <i class="fas fa-magnifying-glass fa-lg mb-2 d-block opacity-50"></i>
        Aún no has enviado ninguna consulta.<br>Prueba a filtrar por <code>gafas = 1</code>, <code>barba = 1</code> o <code>pelo_largo = 1</code>.
      </div>
    `;
    return;
  }

  // Mostrar de más reciente a más antigua
  const reversed = [...moves].reverse();
  list.innerHTML = reversed.map((m, revIdx) => {
    const num = moves.length - revIdx;
    const cls = m.tipo === 'verde' ? 'move-green' : m.tipo === 'amarillo' ? 'move-yellow' : 'move-red';
    const badge = m.tipo === 'verde'
      ? `<span class="badge bg-success">${m.result} queda${m.result === 1 ? '' : 'n'}</span>`
      : m.tipo === 'amarillo'
        ? `<span class="badge bg-warning text-dark">Descartado</span>`
        : `<span class="badge bg-danger">Error SQL</span>`;

    return `
      <div class="wiw-move-item ${cls}">
        <div class="d-flex justify-content-between align-items-center gap-2">
          <span class="fw-semibold small">#${num} · ${escapeHtml(m.mensaje)}</span>
          ${badge}
        </div>
        <div class="wiw-move-sql">${escapeHtml(m.query)}</div>
      </div>
    `;
  }).join('');
}

function renderResultsTable() {
  const thead = document.getElementById('wiw-results-thead');
  const tbody = document.getElementById('wiw-results-tbody');
  const countBadge = document.getElementById('wiw-table-count');

  const activeChars = allCharacters.filter(c => activeIds.has(Number(c.Id)));
  countBadge.textContent = `${activeChars.length} fila${activeChars.length === 1 ? '' : 's'}`;

  thead.innerHTML = VISIBLE_TABLE_COLUMNS.map(col => `<th>${escapeHtml(col)}</th>`).join('');
  tbody.innerHTML = activeChars.map(ch => `
    <tr>
      ${VISIBLE_TABLE_COLUMNS.map(col => {
        const val = ch[col];
        if (val === null || val === undefined) return '<td><span class="text-secondary fst-italic">NULL</span></td>';
        if (col === 'nombre') return `<td class="fw-bold">${escapeHtml(val)}</td>`;
        return `<td>${escapeHtml(val)}</td>`;
      }).join('')}
    </tr>
  `).join('');
}

function renderVictoryBanner(xpEarned, totalWins, newlyUnlocked) {
  const banner = document.getElementById('wiw-victory-banner');
  const secretChar = charactersById.get(Number(currentGame.personajeSecretoId));
  document.getElementById('victory-avatar').innerHTML = secretChar ? getCharacterAvatarHtml(secretChar, 'wiw-avatar-svg') : '';
  document.getElementById('victory-name').textContent = currentGame.personajeSecretoNombre;
  document.getElementById('victory-summary').textContent =
    `Descubierto en ${currentGame.totalConsultas} consulta${currentGame.totalConsultas === 1 ? '' : 's'} ` +
    `(${currentGame.precisionPct}% de sintaxis correcta · ${currentGame.tiradasVerdes} verdes, ${currentGame.tiradasAmarillas} amarillas, ${currentGame.tiradasRojas} rojas).`;

  const rewards = document.getElementById('victory-rewards');
  let html = '';
  if (isTeacherPreview) {
    html += `<span class="badge bg-secondary py-2 px-3">Vista previa docente (sin XP)</span>`;
  } else if (xpEarned > 0) {
    html += `<span class="badge bg-warning text-dark fs-6 py-2 px-3"><i class="fas fa-star me-1"></i>+${xpEarned} XP (Victoria #${totalWins} de ${MAX_XP_WINS})</span>`;
  } else {
    html += `<span class="badge bg-secondary py-2 px-3"><i class="fas fa-check me-1"></i>Victoria #${totalWins} (0 XP — límite logarítmico alcanzado)</span>`;
  }

  newlyUnlocked.forEach(m => {
    html += `<span class="badge bg-info text-dark fs-6 py-2 px-3">${m.icon} ¡Nueva medalla: ${escapeHtml(m.name)}!</span>`;
  });

  rewards.innerHTML = html;
  banner.classList.remove('d-none');
  banner.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function renderQuickColumnChips() {
  const wrap = document.getElementById('wiw-column-chips');
  if (!wrap) return;
  QUICK_COLUMNS.forEach(token => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wiw-chip';
    btn.textContent = token;
    btn.addEventListener('click', () => insertTokenIntoTextarea(token));
    wrap.appendChild(btn);
  });
}

function insertTokenIntoTextarea(token) {
  const ta = document.getElementById('wiw-sql-input');
  if (!ta) return;
  const start = ta.selectionStart ?? ta.value.length;
  const end = ta.selectionEnd ?? ta.value.length;
  const before = ta.value.slice(0, start);
  const after = ta.value.slice(end);
  const prefix = before && !/\s$/.test(before) ? ' ' : '';
  ta.value = `${before}${prefix}${token} ${after}`;
  const cursor = start + prefix.length + token.length + 1;
  ta.focus();
  ta.setSelectionRange(cursor, cursor);
}

// ================================================================
// HISTORIAL DE PARTIDAS DEL ALUMNO (MODAL)
// ================================================================
async function loadMyGamesHistoryModal() {
  const body = document.getElementById('wiw-my-games-body');
  body.innerHTML = '<div class="text-center text-secondary py-4"><i class="fas fa-spinner fa-spin"></i> Cargando partidas...</div>';

  try {
    const q = fb.query(
      fb.collection(db, 'partidas_whoiswho'),
      fb.where('uid', '==', user.uid)
    );
    const snap = await fb.getDocs(q);
    const games = [];
    snap.forEach(d => games.push({ id: d.id, ...d.data() }));
    games.sort((a, b) => (b.startedAt?.seconds || 0) - (a.startedAt?.seconds || 0));

    if (games.length === 0) {
      body.innerHTML = '<div class="text-center text-secondary py-4">Aún no has jugado ninguna partida.</div>';
      return;
    }

    const wonGames = games.filter(g => g.estado === 'ganada');
    const bestMoves = wonGames.length ? Math.min(...wonGames.map(g => g.totalConsultas || 999)) : '-';
    const liveStats = userDoc?.whoiswhoStats?.live || {};

    body.innerHTML = `
      <div class="d-flex flex-wrap gap-2 mb-3">
        <span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-50 py-2 px-3">
          <i class="fas fa-trophy me-1"></i>Ganadas: ${wonGames.length}
        </span>
        <span class="badge bg-info bg-opacity-25 text-info border border-info border-opacity-50 py-2 px-3">
          <i class="fas fa-bullseye me-1"></i>Mejor marca: ${bestMoves} consultas
        </span>
        <span class="badge bg-secondary py-2 px-3">
          Total partidas: ${games.length}
        </span>
        ${Number(liveStats.partidas || 0) > 0 ? `
          <span class="badge bg-danger bg-opacity-25 text-danger border border-danger border-opacity-50 py-2 px-3">
            🔴 En Vivo: 🥇${liveStats.oros || 0} · 🥈${liveStats.platas || 0} · 🥉${liveStats.bronces || 0}
          </span>
        ` : ''}
      </div>
      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle small">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Modo / Estado</th>
              <th>Personaje</th>
              <th class="text-center">Consultas</th>
              <th class="text-center">Precisión</th>
              <th class="text-center">XP / Pts</th>
            </tr>
          </thead>
          <tbody>
            ${games.slice(0, 30).map(g => {
              const dt = g.startedAt?.toDate ? g.startedAt.toDate().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '—';
              const modoBadge = g.modo === 'live' ? '<span class="badge bg-danger me-1">En Vivo</span>' : '';
              const estadoBadge = g.estado === 'ganada'
                ? '<span class="badge bg-success">Ganada</span>'
                : g.estado === 'en_curso'
                  ? '<span class="badge bg-primary">En curso</span>'
                  : '<span class="badge bg-secondary">Abandonada</span>';
              const nombreMostrar = g.estado === 'ganada' ? escapeHtml(g.personajeSecretoNombre || '—') : '<span class="text-secondary fst-italic">Oculto</span>';
              const xpCol = g.modo === 'live' && g.scoreLive
                ? `<span class="text-info fw-bold">${g.scoreLive} pts</span>`
                : (g.xpGanada ? `+${g.xpGanada}` : '0');
              return `
                <tr>
                  <td>${dt}</td>
                  <td>${modoBadge}${estadoBadge}</td>
                  <td>${nombreMostrar}</td>
                  <td class="text-center fw-bold">${g.totalConsultas || 0}</td>
                  <td class="text-center">${g.precisionPct ?? 100}%</td>
                  <td class="text-center">${xpCol}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    body.innerHTML = `<div class="alert alert-danger small mb-0">Error cargando historial: ${escapeHtml(err.message)}</div>`;
  }
}

// ================================================================
// EVENTOS Y UTILIDADES UI
// ================================================================
function bindUIEvents() {
  document.getElementById('btn-run-query').addEventListener('click', handleSubmitQuery);
  document.getElementById('btn-new-game').addEventListener('click', () => startNewGame(true));
  document.getElementById('btn-play-again').addEventListener('click', () => startNewGame(false));

  document.getElementById('btn-restore-last-ok').addEventListener('click', () => {
    const ta = document.getElementById('wiw-sql-input');
    ta.value = lastValidQuery;
    ta.focus();
  });

  document.getElementById('wiw-sql-input').addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmitQuery();
    }
  });

  document.getElementById('toggle-hide-discarded').addEventListener('change', (e) => {
    const grid = document.getElementById('wiw-board-grid');
    if (grid) grid.classList.toggle('hide-discarded', e.target.checked);
  });

  document.getElementById('btn-close-delete-egg').addEventListener('click', hideDeleteEgg);

  const histModal = document.getElementById('modal-wiw-history');
  if (histModal) {
    histModal.addEventListener('show.bs.modal', loadMyGamesHistoryModal);
  }

  // Eventos del Modo En Vivo (PIN)
  const pinInput = document.getElementById('input-live-pin');
  const btnJoinPin = document.getElementById('btn-submit-live-pin');
  if (btnJoinPin) {
    btnJoinPin.addEventListener('click', () => joinLiveRoomByPin(pinInput?.value || ''));
  }
  if (pinInput) {
    pinInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        joinLiveRoomByPin(pinInput.value);
      }
    });
  }
  const joinModalEl = document.getElementById('modal-wiw-join-live');
  if (joinModalEl) {
    joinModalEl.addEventListener('shown.bs.modal', () => {
      const errEl = document.getElementById('join-live-error');
      if (errEl) errEl.classList.add('d-none');
      if (pinInput) {
        pinInput.focus();
        pinInput.select();
      }
    });
  }

  document.getElementById('btn-leave-live-lobby')?.addEventListener('click', () => exitLiveMode(true));
  document.getElementById('btn-leave-live-playing')?.addEventListener('click', () => {
    if (confirm('¿Seguro que quieres salir de la partida En Vivo?')) {
      exitLiveMode(false);
    }
  });
  document.getElementById('btn-podium-return-individual')?.addEventListener('click', () => exitLiveMode(false));
}

// ================================================================
// MODO EN VIVO (PIN, LOBBY, SINCRONIZACIÓN Y PODIO)
// ================================================================
function getStudentDisplayName() {
  return userDoc.apellidos
    ? `${userDoc.nombre || ''} ${userDoc.apellidos}`.trim()
    : (userDoc.nombre || user.displayName || user.email.split('@')[0]);
}

function getLiveElapsedSec() {
  const startMs = liveRoomData?.startedAt?.toMillis
    ? liveRoomData.startedAt.toMillis()
    : (liveRoomData?.startedAtMs || Date.now());
  return Math.max(1, Math.round((Date.now() - startMs) / 1000));
}

function setUrlLiveRoom(roomId) {
  const url = new URL(window.location.href);
  if (roomId) {
    url.searchParams.set('roomId', roomId);
    url.searchParams.delete('livePin');
    url.searchParams.delete('joinLive');
  } else {
    url.searchParams.delete('roomId');
    url.searchParams.delete('livePin');
    url.searchParams.delete('joinLive');
  }
  window.history.replaceState({}, '', url.toString());
}

function watchActiveClassLiveRooms() {
  if (!claseId || !fb.onSnapshot) return;
  try {
    const q = fb.query(fb.collection(db, 'whoiswho_live'), fb.where('claseId', '==', claseId));
    liveClassUnsub = fb.onSnapshot(q, (snap) => {
      const activeRooms = [];
      snap.forEach(d => {
        const data = d.data();
        if (data.estado === 'lobby' || (data.estado === 'playing' && data.allowLateJoin !== false)) {
          activeRooms.push({ id: d.id, ...data });
        }
      });
      const banner = document.getElementById('wiw-class-live-alert');
      if (!banner) return;
      if (!isLiveMode && activeRooms.length > 0) {
        activeRooms.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        const r = activeRooms[0];
        const sub = document.getElementById('wiw-class-live-alert-sub');
        if (sub) {
          sub.textContent = r.estado === 'lobby'
            ? `${r.docenteNombre || 'Tu docente'} está esperando en la sala de espera. Introduce el PIN proyectado para unirte.`
            : `${r.docenteNombre || 'Tu docente'} tiene una partida en curso. Todavía puedes entrar con el PIN proyectado.`;
        }
        banner.classList.remove('d-none');
      } else {
        banner.classList.add('d-none');
      }
    }, () => {});
  } catch (_) {}
}

function showJoinPinError(msg) {
  const el = document.getElementById('join-live-error');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('d-none');
}

async function joinLiveRoomByPin(rawPin, { silentModal = false } = {}) {
  const cleanPin = normalizePin(rawPin);
  if (cleanPin.length !== 6) {
    if (!silentModal) showJoinPinError('El PIN debe tener exactamente 6 dígitos.');
    return false;
  }

  const btn = document.getElementById('btn-submit-live-pin');
  if (btn) btn.disabled = true;

  try {
    const q = fb.query(fb.collection(db, 'whoiswho_live'), fb.where('pin', '==', cleanPin));
    const snap = await fb.getDocs(q);
    if (snap.empty) {
      if (!silentModal) showJoinPinError('No existe ninguna partida activa con ese PIN. Revísalo en el proyector.');
      return false;
    }

    const rooms = [];
    snap.forEach(d => rooms.push({ id: d.id, ...d.data() }));
    rooms.sort((a, b) => (b.createdAtMs || b.createdAt?.toMillis?.() || 0) - (a.createdAtMs || a.createdAt?.toMillis?.() || 0));

    const openRoom = rooms.find(r => r.estado === 'lobby' || r.estado === 'playing');
    if (!openRoom) {
      if (!silentModal) showJoinPinError('Esa partida ya ha finalizado.');
      return false;
    }

    if (openRoom.estado === 'playing' && openRoom.allowLateJoin === false) {
      // Comprobar si el alumno ya estaba dentro (reconexión)
      const meSnap = await fb.getDoc(fb.doc(db, 'whoiswho_live', openRoom.id, 'jugadores', user.uid));
      if (!meSnap.exists()) {
        if (!silentModal) showJoinPinError('La partida ya ha comenzado y no admite nuevos jugadores.');
        return false;
      }
    }

    const modalEl = document.getElementById('modal-wiw-join-live');
    if (modalEl) bootstrap.Modal.getInstance(modalEl)?.hide();

    return await enterLiveRoom(openRoom.id);
  } catch (err) {
    console.error('[whoiswho] Error uniéndose por PIN:', err);
    if (!silentModal) showJoinPinError(`Error conectando a la sala: ${err.message}`);
    return false;
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function enterLiveRoom(roomId, { silentMissing = false } = {}) {
  try {
    const roomRef = fb.doc(db, 'whoiswho_live', roomId);
    const roomSnap = await fb.getDoc(roomRef);
    if (!roomSnap.exists()) {
      if (!silentMissing) showToast('⚠️', 'La sala En Vivo ya no existe.', 'warning');
      setUrlLiveRoom(null);
      return false;
    }

    const rData = roomSnap.data();
    const playerRef = fb.doc(db, 'whoiswho_live', roomId, 'jugadores', user.uid);
    const playerSnap = await fb.getDoc(playerRef);

    // Registrar al jugador si la sala no ha terminado y todavía no existe
    if (!playerSnap.exists() && rData.estado !== 'finished') {
      await fb.setDoc(playerRef, {
        uid: user.uid,
        nombre: getStudentDisplayName(),
        email: user.email || '',
        rol: userDoc.rol || 'alumno',
        avatarConfig: userDoc.avatarConfig || null,
        joinedAtMs: Date.now(),
        encontrado: false,
        restantes: allCharacters.length || 24,
        tiradasVerdes: 0,
        tiradasAmarillas: 0,
        tiradasRojas: 0,
        numDeletes: 0,
        totalConsultas: 0,
        precisionPct: 100,
        elapsedSec: 0,
        solvedAtMs: null,
        score: 0,
        scoreBreakdown: {},
        movimientos: []
      });
    } else if (playerSnap.exists() && rData.estado !== 'finished') {
      // Actualizar nombre/avatar si el alumno los cambió, manteniendo su progreso intacto
      await fb.updateDoc(playerRef, {
        nombre: getStudentDisplayName(),
        avatarConfig: userDoc.avatarConfig || null
      }).catch(() => {});
    }

    // Limpiar suscripciones anteriores si las hubiera
    detachLiveListeners();

    isLiveMode = true;
    liveRoomId = roomId;
    liveRoomData = { id: roomId, ...rData };
    livePlayers = [];
    liveBoardPreparedRoomId = null;
    livePodiumCelebratedRoomId = null;
    liveRecordSavedRoomId = null;
    setUrlLiveRoom(roomId);

    // Ocultar aviso de clase mientras estamos dentro
    document.getElementById('wiw-class-live-alert')?.classList.add('d-none');

    // Suscribirse en tiempo real a la sala y a los jugadores
    liveUnsubRoom = fb.onSnapshot(roomRef, (docSnap) => {
      if (!docSnap.exists()) {
        showToast('ℹ️', 'El profesor cerró la sala.', 'info');
        exitLiveMode(false);
        return;
      }
      liveRoomData = { id: docSnap.id, ...docSnap.data() };
      handleLiveRoomUpdate();
    }, (err) => {
      console.error('[whoiswho] Error en snapshot de sala:', err);
    });

    liveUnsubPlayers = fb.onSnapshot(fb.collection(db, 'whoiswho_live', roomId, 'jugadores'), (qSnap) => {
      livePlayers = [];
      qSnap.forEach(d => livePlayers.push({ uid: d.id, ...d.data() }));
      handleLiveRoomUpdate();
    }, (err) => {
      console.error('[whoiswho] Error en snapshot de jugadores:', err);
    });

    handleLiveRoomUpdate();
    return true;
  } catch (err) {
    console.error('[whoiswho] Error entrando en sala En Vivo:', err);
    if (!silentMissing) showToast('❌', `No se pudo entrar a la sala: ${err.message}`, 'error');
    return false;
  }
}

function detachLiveListeners() {
  if (liveUnsubRoom) { liveUnsubRoom(); liveUnsubRoom = null; }
  if (liveUnsubPlayers) { liveUnsubPlayers(); liveUnsubPlayers = null; }
  if (liveTimerInterval) { clearInterval(liveTimerInterval); liveTimerInterval = null; }
}

function handleLiveRoomUpdate() {
  if (!isLiveMode || !liveRoomData) return;

  const lobbyView = document.getElementById('wiw-live-lobby-view');
  const podiumView = document.getElementById('wiw-live-podium-view');
  const activeBanner = document.getElementById('wiw-live-active-banner');
  const boardArea = document.getElementById('wiw-board-area');
  const subtitle = document.getElementById('wiw-navbar-subtitle');

  if (subtitle) {
    subtitle.textContent = `🔴 EN VIVO · PIN ${formatPin(liveRoomData.pin)}`;
  }

  if (liveRoomData.estado === 'lobby') {
    if (liveTimerInterval) { clearInterval(liveTimerInterval); liveTimerInterval = null; }
    lobbyView?.classList.remove('d-none');
    podiumView?.classList.add('d-none');
    activeBanner?.classList.add('d-none');
    boardArea?.classList.add('d-none');
    renderStudentLobby();
    return;
  }

  if (liveRoomData.estado === 'playing') {
    lobbyView?.classList.add('d-none');
    podiumView?.classList.add('d-none');
    activeBanner?.classList.remove('d-none');
    boardArea?.classList.remove('d-none');

    // Ocultar controles exclusivos del modo individual
    document.getElementById('kpi-next-xp-pill')?.classList.add('d-none');
    document.getElementById('btn-new-game')?.classList.add('d-none');

    if (liveBoardPreparedRoomId !== liveRoomId && liveRoomData.personajeSecretoId) {
      prepareStudentLiveBoard();
    }
    updateStudentLiveTopBanner();
    return;
  }

  if (liveRoomData.estado === 'finished') {
    if (liveTimerInterval) { clearInterval(liveTimerInterval); liveTimerInterval = null; }
    lobbyView?.classList.add('d-none');
    activeBanner?.classList.add('d-none');
    boardArea?.classList.add('d-none');
    podiumView?.classList.remove('d-none');
    renderStudentLivePodium();
  }
}

function renderStudentLobby() {
  document.getElementById('student-lobby-pin').textContent = formatPin(liveRoomData.pin);
  document.getElementById('student-lobby-self-name').textContent = getStudentDisplayName();

  const selfAvatarSlot = document.getElementById('student-lobby-self-avatar');
  if (selfAvatarSlot) {
    const cfg = resolveUserAvatarConfig({ uid: user.uid, ...userDoc });
    selfAvatarSlot.innerHTML = getAvatarHtmlFromConfig(cfg, user.uid, 'w-100 h-100', getStudentDisplayName());
  }

  const teacherInfo = document.getElementById('student-lobby-teacher-info');
  if (teacherInfo) {
    const parts = [];
    if (liveRoomData.docenteNombre) parts.push(`Docente: ${liveRoomData.docenteNombre}`);
    if (liveRoomData.claseNombre) parts.push(liveRoomData.claseNombre);
    teacherInfo.textContent = parts.length
      ? `${parts.join(' · ')} — Esperando a que comience la partida...`
      : 'Esperando a que el profesor inicie la partida...';
  }

  const countEl = document.getElementById('student-lobby-count');
  if (countEl) countEl.textContent = livePlayers.length;

  const grid = document.getElementById('student-lobby-players');
  if (!grid) return;

  const ordered = [...livePlayers].sort((a, b) => (a.joinedAtMs || 0) - (b.joinedAtMs || 0));
  grid.innerHTML = ordered.map(p => {
    const avatarUrl = getUserAvatarUrl({ uid: p.uid, nombre: p.nombre, email: p.email, avatarConfig: p.avatarConfig });
    const isMe = p.uid === user.uid;
    return `
      <div class="wiw-lobby-player-chip" style="${isMe ? 'border-color:rgba(59,130,246,0.75);' : ''}">
        <img src="${avatarUrl}" alt="${escapeHtml(p.nombre)}">
        <div class="overflow-hidden">
          <div class="fw-bold text-truncate small">${escapeHtml(p.nombre || 'Alumno')} ${isMe ? '<span class="badge bg-primary ms-1">Tú</span>' : ''}</div>
        </div>
      </div>
    `;
  }).join('');
}

function prepareStudentLiveBoard() {
  const secretChar = charactersById.get(Number(liveRoomData.personajeSecretoId));
  if (!secretChar) return;

  liveBoardPreparedRoomId = liveRoomId;

  const existingMe = livePlayers.find(p => p.uid === user.uid);
  const existingMoves = Array.isArray(existingMe?.movimientos) ? existingMe.movimientos : [];

  currentGameId = null;
  currentGame = {
    uid: user.uid,
    email: user.email,
    nombreAlumno: getStudentDisplayName(),
    claseId: liveRoomData.claseId || claseId || null,
    nivel: NIVEL_ACTUAL,
    modo: 'live',
    roomId: liveRoomId,
    pin: liveRoomData.pin,
    estado: existingMe?.encontrado ? 'ganada' : 'en_curso',
    personajeSecretoId: Number(secretChar.Id),
    personajeSecretoNombre: secretChar.nombre,
    tiradasVerdes: Number(existingMe?.tiradasVerdes || 0),
    tiradasAmarillas: Number(existingMe?.tiradasAmarillas || 0),
    tiradasRojas: Number(existingMe?.tiradasRojas || 0),
    numDeletes: Number(existingMe?.numDeletes || 0),
    totalConsultas: existingMoves.length,
    precisionPct: existingMe?.precisionPct ?? 100,
    xpGanada: 0,
    movimientos: existingMoves
  };

  isGameFinished = Boolean(existingMe?.encontrado);
  const lastGreen = [...existingMoves].reverse().find(m => m.tipo === 'verde');
  lastValidQuery = lastGreen ? lastGreen.query : INITIAL_QUERY;
  rebuildStateFromQuery(lastValidQuery);

  const ta = document.getElementById('wiw-sql-input');
  if (ta) ta.value = lastValidQuery;

  hideDeleteEgg();
  hideFeedbackAlert();
  document.getElementById('wiw-victory-banner')?.classList.add('d-none');

  renderFullGameUI();

  if (isGameFinished) {
    const scored = calculateLivePlayerScore({
      ...currentGame,
      encontrado: true,
      restantes: 1,
      elapsedSec: existingMe?.elapsedSec || getLiveElapsedSec()
    });
    renderLiveVictoryBanner(scored, existingMe?.elapsedSec || getLiveElapsedSec());
  } else {
    showToast('🚀', '¡LA PARTIDA EN VIVO HA COMENZADO! Descubre al personaje secreto.', 'success');
  }
}

function updateStudentLiveTopBanner() {
  const pinEl = document.getElementById('student-live-pin');
  if (pinEl) pinEl.textContent = formatPin(liveRoomData.pin);

  if (!liveTimerInterval) {
    const tick = () => {
      const tEl = document.getElementById('student-live-timer');
      if (tEl) tEl.textContent = formatElapsedTime(getLiveElapsedSec());
    };
    tick();
    liveTimerInterval = setInterval(tick, 1000);
  }

  const sorted = sortLivePlayers(livePlayers);
  const myIdx = sorted.findIndex(p => p.uid === user.uid);
  const me = myIdx !== -1 ? sorted[myIdx] : null;

  const rankEl = document.getElementById('student-live-rank');
  const totEl = document.getElementById('student-live-total-players');
  const scoreEl = document.getElementById('student-live-score');
  if (rankEl) rankEl.textContent = myIdx !== -1 ? `#${myIdx + 1}` : '—';
  if (totEl) totEl.textContent = sorted.length;
  if (scoreEl) scoreEl.textContent = me ? Number(me.score || 0).toLocaleString('es-ES') : '0';
}

async function syncLivePlayerProgress(isVictory) {
  if (!isLiveMode || !liveRoomId) return;
  const elapsedSec = getLiveElapsedSec();
  const restantes = isVictory ? 1 : activeIds.size;
  const scored = calculateLivePlayerScore({
    encontrado: isVictory,
    restantes,
    tiradasVerdes: currentGame.tiradasVerdes,
    tiradasAmarillas: currentGame.tiradasAmarillas,
    tiradasRojas: currentGame.tiradasRojas,
    elapsedSec
  });

  const payload = {
    restantes,
    encontrado: isVictory,
    tiradasVerdes: currentGame.tiradasVerdes,
    tiradasAmarillas: currentGame.tiradasAmarillas,
    tiradasRojas: currentGame.tiradasRojas,
    numDeletes: currentGame.numDeletes || 0,
    totalConsultas: currentGame.totalConsultas,
    precisionPct: currentGame.precisionPct,
    score: scored.total,
    scoreBreakdown: scored.breakdown,
    lastQueryAtMs: Date.now(),
    movimientos: currentGame.movimientos
  };

  if (isVictory) {
    payload.elapsedSec = elapsedSec;
    payload.solvedAtMs = Date.now();
  }

  try {
    await fb.updateDoc(fb.doc(db, 'whoiswho_live', liveRoomId, 'jugadores', user.uid), payload);
  } catch (err) {
    console.warn('[whoiswho] Error sincronizando progreso En Vivo:', err);
  }

  return { scored, elapsedSec };
}

async function handleLiveVictory() {
  isGameFinished = true;
  currentGame.estado = 'ganada';

  const result = await syncLivePlayerProgress(true);
  const scored = result?.scored || calculateLivePlayerScore({ ...currentGame, encontrado: true, restantes: 1, elapsedSec: getLiveElapsedSec() });
  const elapsedSec = result?.elapsedSec || getLiveElapsedSec();

  // Guardar también en el historial general partidas_whoiswho (solo 1 vez por sala)
  if (liveRecordSavedRoomId !== liveRoomId) {
    liveRecordSavedRoomId = liveRoomId;
    try {
      await fb.addDoc(fb.collection(db, 'partidas_whoiswho'), {
        ...currentGame,
        modo: 'live',
        roomId: liveRoomId,
        pin: liveRoomData.pin,
        scoreLive: scored.total,
        elapsedSec,
        startedAt: fb.serverTimestamp(),
        finishedAt: fb.serverTimestamp()
      });
    } catch (e) {
      console.warn('[whoiswho] No se pudo guardar copia en historial partidas_whoiswho:', e);
    }
  }

  renderFullGameUI();
  renderLiveVictoryBanner(scored, elapsedSec);

  if (typeof window.confetti === 'function') {
    window.confetti({ particleCount: 130, spread: 80, origin: { y: 0.55 } });
  }
}

function renderLiveVictoryBanner(scored, elapsedSec) {
  const banner = document.getElementById('wiw-victory-banner');
  const secretChar = charactersById.get(Number(currentGame.personajeSecretoId));
  document.getElementById('victory-avatar').innerHTML = secretChar ? getCharacterAvatarHtml(secretChar, 'wiw-avatar-svg') : '';
  document.getElementById('victory-name').textContent = currentGame.personajeSecretoNombre;

  const b = scored.breakdown || {};
  document.getElementById('victory-summary').textContent =
    `¡Lo descubriste en ${formatElapsedTime(elapsedSec)} y ${currentGame.totalConsultas} consulta${currentGame.totalConsultas === 1 ? '' : 's'} ` +
    `(${currentGame.tiradasVerdes} verdes, ${currentGame.tiradasAmarillas} amarillas, ${currentGame.tiradasRojas} rojas)! Esperando al cierre del profesor para el podio y medallas.`;

  const rewards = document.getElementById('victory-rewards');
  rewards.innerHTML = `
    <span class="badge bg-info text-dark fs-6 py-2 px-3">
      <i class="fas fa-bolt me-1"></i>Puntuación: ${scored.total.toLocaleString('es-ES')} pts
    </span>
    <span class="badge bg-secondary py-2 px-3">
      Base ${b.base} · Efic. +${b.eficiencia} · Limpio +${b.precision} · Vel. +${b.velocidad}${b.penalizacionRojas ? ` · Rojas -${b.penalizacionRojas}` : ''}
    </span>
  `;

  document.getElementById('btn-play-again')?.classList.add('d-none');
  banner.classList.remove('d-none');
  banner.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function renderStudentLivePodium() {
  const sub = document.getElementById('student-podium-subtitle');
  if (sub) {
    sub.textContent = `PIN ${formatPin(liveRoomData.pin)}${liveRoomData.claseNombre ? ` · ${liveRoomData.claseNombre}` : ''}`;
  }

  const secretChar = charactersById.get(Number(liveRoomData.personajeSecretoId));
  const secretBox = document.getElementById('student-podium-secret-box');
  if (secretChar && secretBox) {
    secretBox.innerHTML = `
      <div class="wiw-secret-reveal-avatar">${getCharacterAvatarHtml(secretChar, 'wiw-avatar-svg')}</div>
      <div class="text-start">
        <div class="small text-info fw-bold text-uppercase">El personaje secreto era</div>
        <h4 class="fw-bold mb-0">${escapeHtml(secretChar.nombre)}</h4>
      </div>
    `;
  }

  const rankings = Array.isArray(liveRoomData.rankings) && liveRoomData.rankings.length > 0
    ? liveRoomData.rankings
    : computeLiveRankingsWithRewards(livePlayers);

  const me = rankings.find(p => p.uid === user.uid);
  const personalBox = document.getElementById('student-podium-personal-box');
  if (me && personalBox) {
    const medalTxt = me.medalTier === 'oro' ? '🥇 ¡1º PUESTO — MEDALLA DE ORO!'
      : me.medalTier === 'plata' ? '🥈 ¡2º PUESTO — MEDALLA DE PLATA!'
        : me.medalTier === 'bronce' ? '🥉 ¡3º PUESTO — MEDALLA DE BRONCE!'
          : me.encontrado ? `✅ ¡Has quedado en posición #${me.rank}!`
            : `⏳ Posición #${me.rank} (no llegaste a aislar al personaje)`;

    const unlockedBadges = (me.newlyUnlockedMedals || []).map(m =>
      `<span class="badge bg-warning text-dark ms-1">${m.icon} ${escapeHtml(m.name)}</span>`
    ).join('');

    personalBox.className = `alert ${me.medalTier ? 'alert-warning' : me.encontrado ? 'alert-success' : 'alert-secondary'} text-center mb-3`;
    personalBox.innerHTML = `
      <div class="fw-bold fs-5 mb-1">${medalTxt}</div>
      <div class="small">
        Puntuación: <strong>${Number(me.score || 0).toLocaleString('es-ES')} pts</strong>
        ${me.xpEarned > 0 && !['docente', 'admin'].includes(me.rol) ? ` · <span class="badge bg-warning text-dark fw-bold">+${me.xpEarned} XP sumados</span>` : ''}
      </div>
      ${unlockedBadges ? `<div class="mt-2">Nuevas medallas: ${unlockedBadges}</div>` : ''}
    `;
    personalBox.classList.remove('d-none');
  }

  document.getElementById('student-podium-container').innerHTML = renderLivePodiumAndTableHtml(rankings, {
    currentUid: user.uid
  });

  if (livePodiumCelebratedRoomId !== liveRoomId) {
    livePodiumCelebratedRoomId = liveRoomId;

    // Refrescar XP y medallas del usuario en la barra superior
    try {
      const freshUserSnap = await fb.getDoc(fb.doc(db, 'usuarios', user.uid));
      if (freshUserSnap.exists()) {
        userDoc = freshUserSnap.data();
        const ptsEl = document.getElementById('user-points');
        if (ptsEl) ptsEl.textContent = userDoc.puntosTotal || 0;
      }
    } catch (_) {}

    if (me?.medalTier && typeof window.confetti === 'function') {
      window.confetti({ particleCount: 140, spread: 85, origin: { y: 0.55 } });
    }
  }
}

async function exitLiveMode(removeFromLobby = false) {
  const prevRoomId = liveRoomId;
  const prevState = liveRoomData?.estado;
  detachLiveListeners();

  if (removeFromLobby && prevRoomId && prevState === 'lobby') {
    try {
      await fb.deleteDoc(fb.doc(db, 'whoiswho_live', prevRoomId, 'jugadores', user.uid));
    } catch (_) {}
  }

  isLiveMode = false;
  liveRoomId = null;
  liveRoomData = null;
  livePlayers = [];
  liveBoardPreparedRoomId = null;
  livePodiumCelebratedRoomId = null;
  liveRecordSavedRoomId = null;
  setUrlLiveRoom(null);

  document.getElementById('wiw-live-lobby-view')?.classList.add('d-none');
  document.getElementById('wiw-live-podium-view')?.classList.add('d-none');
  document.getElementById('wiw-live-active-banner')?.classList.add('d-none');
  document.getElementById('wiw-board-area')?.classList.remove('d-none');
  document.getElementById('kpi-next-xp-pill')?.classList.remove('d-none');
  document.getElementById('btn-new-game')?.classList.remove('d-none');
  document.getElementById('btn-play-again')?.classList.remove('d-none');
  document.getElementById('wiw-victory-banner')?.classList.add('d-none');

  const subtitle = document.getElementById('wiw-navbar-subtitle');
  if (subtitle) {
    subtitle.textContent = claseNombre ? `${claseNombre} · Nivel 1 (WHERE)` : 'Nivel 1 · WHERE (Modo Individual)';
  }

  const resumed = await tryResumeActiveGame();
  if (!resumed) {
    await startNewGame(false);
  }
}

function showFeedbackAlert(type, htmlMessage) {
  const el = document.getElementById('wiw-feedback-alert');
  if (!el) return;
  el.className = `alert alert-${type} py-2 px-3 small mb-3`;
  el.innerHTML = htmlMessage;
  el.classList.remove('d-none');
}

function hideFeedbackAlert() {
  const el = document.getElementById('wiw-feedback-alert');
  if (el) el.classList.add('d-none');
}

function showDeleteEgg() {
  const box = document.getElementById('wiw-delete-egg');
  const slot = document.getElementById('wiw-delete-video-slot');
  if (!box || !slot) return;
  if (!slot.innerHTML.trim()) {
    slot.innerHTML = `<iframe src="https://www.youtube.com/embed/i_cVJgIz_Cs" title="No te olvides de poner el WHERE en el DELETE FROM" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  }
  box.classList.remove('d-none');
}

function hideDeleteEgg() {
  const box = document.getElementById('wiw-delete-egg');
  const slot = document.getElementById('wiw-delete-video-slot');
  if (box) box.classList.add('d-none');
  if (slot) slot.innerHTML = '';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
