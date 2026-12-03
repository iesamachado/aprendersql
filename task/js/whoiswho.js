/**
 * whoiswho.js
 * Motor del juego ¿Quién es Quién SQL? — Nivel 1 (WHERE) · Modo Individual
 * Ejecuta consultas SQL reales en cliente con sql.js (SQLite WASM),
 * renderiza rostros con DiceBear v9 y persiste partidas/logros en Firestore.
 */

import { initTaskPage, showToast, getGameBackUrl } from './auth.js';
import { registerCustomFunctions, adaptSqlScriptForSqlite, adaptSqlForSqlite } from '../../js/sql-engine-utils.js';
import { initFaceEngine, getCharacterAvatarHtml } from './whoiswho-faces.js';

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

    if (!gameEnabled && !isStaff) {
      document.getElementById('wiw-loading').classList.add('d-none');
      document.getElementById('wiw-disabled-alert').classList.remove('d-none');
      return;
    }

    if (isStaff && !gameEnabled) {
      isTeacherPreview = true;
      document.getElementById('wiw-preview-badge').classList.remove('d-none');
    }

    // Cargar en paralelo: motor SQLite + BD Nivel 1 + motor DiceBear
    await Promise.all([
      initSqliteDatabase(),
      initFaceEngine()
    ]);

    renderQuickColumnChips();
    bindUIEvents();
    updateNextXpBadge();

    // Intentar reanudar partida en curso o iniciar una nueva
    const resumed = await tryResumeActiveGame();
    if (!resumed) {
      await startNewGame(false);
    }

    document.getElementById('wiw-loading').classList.add('d-none');
    document.getElementById('wiw-game-root').classList.remove('d-none');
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

    // Elegir la partida más reciente de esta clase y nivel
    const candidates = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.nivel === NIVEL_ACTUAL && (data.claseId || null) === (claseId || null)) {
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
    await persistCurrentGame();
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

    body.innerHTML = `
      <div class="d-flex flex-wrap gap-3 mb-3">
        <span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-50 py-2 px-3">
          <i class="fas fa-trophy me-1"></i>Ganadas: ${wonGames.length}
        </span>
        <span class="badge bg-info bg-opacity-25 text-info border border-info border-opacity-50 py-2 px-3">
          <i class="fas fa-bullseye me-1"></i>Mejor marca: ${bestMoves} consultas
        </span>
        <span class="badge bg-secondary py-2 px-3">
          Total partidas: ${games.length}
        </span>
      </div>
      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle small">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Estado</th>
              <th>Personaje</th>
              <th class="text-center">Consultas</th>
              <th class="text-center">Precisión</th>
              <th class="text-center">XP</th>
            </tr>
          </thead>
          <tbody>
            ${games.slice(0, 30).map(g => {
              const dt = g.startedAt?.toDate ? g.startedAt.toDate().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '—';
              const estadoBadge = g.estado === 'ganada'
                ? '<span class="badge bg-success">Ganada</span>'
                : g.estado === 'en_curso'
                  ? '<span class="badge bg-primary">En curso</span>'
                  : '<span class="badge bg-secondary">Abandonada</span>';
              const nombreMostrar = g.estado === 'ganada' ? escapeHtml(g.personajeSecretoNombre || '—') : '<span class="text-secondary fst-italic">Oculto</span>';
              return `
                <tr>
                  <td>${dt}</td>
                  <td>${estadoBadge}</td>
                  <td>${nombreMostrar}</td>
                  <td class="text-center fw-bold">${g.totalConsultas || 0}</td>
                  <td class="text-center">${g.precisionPct ?? 100}%</td>
                  <td class="text-center">${g.xpGanada ? `+${g.xpGanada}` : '0'}</td>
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
