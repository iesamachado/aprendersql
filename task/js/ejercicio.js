import { initTaskPage, showToast, isStaffRole, getHomeUrl, getClassUrl } from './auth.js';
import { evaluarLogros } from './medal-logic.js';
import { LIGAS_CONFIG, getLigaForPoints } from '../../js/gamification-config.js';
import { 
  registerCustomFunctions, 
  adaptSqlScriptForSqlite, 
  adaptSqlForSqlite, 
  compareResults,
  compareAlter,
  hasSqlSyntaxTypos,
  validateMariaDbSyntax,
  isDCLQuery,
  validateDCL,
  DCL_CMD_LABELS
} from '../../js/sql-engine-utils.js?v=11';


let user, userDoc, db, fb;
let currentClase = null;
let currentClaseId = null;
let currentTanda = null;
let currentTandaKey = null;
let currentTandaRestarts = 0;
let currentModo = 'practica'; // o 'examen'
let currentEjercicios = [];
let currentDatabaseName = '';
let currentExId = null;
let isExamRevisionEnabled = false;
let submittedExamDoc = null;
let claseRevisionUnsub = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveCanonicalTandaKey(tandaKeyParam, tandaName) {
  if (tandaKeyParam) return tandaKeyParam;
  const m = (tandaName || '').match(/Bloque\s*(\d+)\s*-\s*(.+)/i);
  if (m) return `${m[1]}:${m[2].trim().toLowerCase()}`;
  return tandaName || null;
}

function isTandaRevisionEnabled(claseData, tandaKeyParam, tandaName) {
  if (!claseData || !claseData.tandasRevision) return false;
  const revMap = claseData.tandasRevision;
  if (tandaKeyParam && revMap[tandaKeyParam] === true) return true;
  if (tandaName && revMap[tandaName] === true) return true;
  const canonical = resolveCanonicalTandaKey(tandaKeyParam, tandaName);
  if (canonical && revMap[canonical] === true) return true;
  return false;
}

function getExamAnswerForEx(exId) {
  if (!window.examAnswers) return null;
  return window.examAnswers[exId] || window.examAnswers[String(exId)] || null;
}

function getExamExerciseGrade10(ans, ex) {
  if (!ans) return 0;
  if (typeof ans.nota10 === 'number') {
    return Math.max(0, Math.min(10, Math.round(ans.nota10 * 100) / 100));
  }
  const origMax = Number(ans.puntosMax || ex?.puntos || 10);
  if (typeof ans.puntos === 'number') {
    if (origMax > 0 && origMax !== 10) {
      return Math.max(0, Math.min(10, Math.round((ans.puntos / origMax) * 10 * 100) / 100));
    }
    return Math.max(0, Math.min(10, Math.round(ans.puntos * 100) / 100));
  }
  return ans.isCorrect ? 10 : 0;
}

function updateExamSidebarItemIndicator(exId) {
  if (currentModo !== 'examen' || isExamSubmitted) return;
  const btn = document.getElementById(`btn-ex-${exId}`);
  const ans = getExamAnswerForEx(exId);
  const hasAnswer = Boolean(ans && (ans.query || ans.sql || '').trim().length > 0);
  if (btn) {
    btn.classList.toggle('border-primary', hasAnswer);
    btn.classList.toggle('border-2', hasAnswer);
    const icon = btn.querySelector('.exam-status-icon');
    if (icon) {
      icon.className = hasAnswer
        ? 'fas fa-pen-square text-info me-2 exam-status-icon'
        : 'far fa-circle text-secondary me-2 exam-status-icon';
    }
  }
  const total = currentEjercicios.length;
  let respondidas = 0;
  currentEjercicios.forEach(e => {
    const a = getExamAnswerForEx(e.id);
    if (a && (a.query || a.sql || '').trim().length > 0) respondidas++;
  });
  const counterEl = document.getElementById('tanda-counter');
  if (counterEl) counterEl.textContent = `${respondidas}/${total}`;
  const barEl = document.getElementById('tanda-progress-bar');
  if (barEl) barEl.style.width = `${total > 0 ? (respondidas / total) * 100 : 0}%`;
}

function saveCurrentEditorDraft() {
  if (currentModo !== 'examen' || isExamSubmitted || !currentExId || !sqlEditor) return;
  if (!window.examAnswers) window.examAnswers = {};
  const rawVal = sqlEditor.value;
  const trimmed = rawVal.trim();
  const ex = currentEjercicios.find(e => e.id === currentExId);
  const maxPts = ex?.puntos || 10;

  if (!trimmed) {
    if (window.examAnswers[currentExId]) {
      delete window.examAnswers[currentExId];
      updateExamSidebarItemIndicator(currentExId);
    }
    return;
  }

  const prev = window.examAnswers[currentExId];
  if (!prev || (prev.query || '').trim() !== trimmed) {
    window.examAnswers[currentExId] = {
      query: rawVal,
      isCorrect: false,
      autoIsCorrect: false,
      puntos: 0,
      puntosMax: 10,
      sinEjecutar: true
    };
    updateExamSidebarItemIndicator(currentExId);
  }
}

function getSafeTandaKey(tandaId) {
  if (!tandaId) return 'default_tanda';
  return String(tandaId)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .toLowerCase();
}

function calculateTandaXP(basePts, restartCount) {
  if (!restartCount || restartCount <= 0) return basePts;
  let pts = basePts;
  for (let i = 0; i < restartCount; i++) {
    pts = Math.floor(pts / 2);
    if (pts <= 0) return 0;
  }
  return pts;
}

let isExamSubmitted = false;
let isConfirmingSubmit = false;
let isWarningModalOpen = false;
let antiCheatInitialized = false;

let sqlDb = null;
let sqlWorker = null;
let SQL_ENGINE = null;
const DB_CACHE = {};

// Referencias DOM
const exListEl = document.getElementById('ex-list');
const titleBadge = document.getElementById('ex-title-badge');
const modoBadge = document.getElementById('header-modo-badge');
const exTitleEl = document.getElementById('current-ex-title');
const exTextEl = document.getElementById('current-ex-text');
const exBadgeEl = document.getElementById('current-ex-badge');
const sqlEditor = document.getElementById('sql-editor');
const btnRun = document.getElementById('btn-run');
const resultsContainer = document.getElementById('results-container');
const rowCountBadge = document.getElementById('row-count');

// Init
initTaskPage().then(res => {
  user = res.user; userDoc = res.userDoc; db = res.db; fb = res.fb;
  initEditorPage();
}).catch(console.error);

async function initEditorPage() {
  const params = new URLSearchParams(window.location.search);
  const claseId = params.get('claseId');
  currentClaseId = claseId;
  const tandaId = params.get('tandaId');
  const bloqueId = params.get('bloqueId'); // Si viene por bloque (nuevo sistema)
  const testExId = params.get('testExId') || params.get('testId');
  currentModo = params.get('modo') || 'practica';

  if (testExId && userDoc.rol !== 'alumno') {
    const ex = window.EJERCICIOS.find(e => e.id == testExId);
    if (!ex) { alert('Ejercicio no encontrado'); return; }
    
    const tandaName = ex.tanda || ex.bd;
    currentEjercicios = window.EJERCICIOS.filter(e => (e.tanda || e.bd) === tandaName && e.bloque_id === ex.bloque_id);
    
    currentTanda = 'Test Docente - ' + (tandaName || 'Tanda');
    titleBadge.textContent = currentTanda;
    
    const closeOrAdminUrl = claseId
      ? `../admin/clase.html?id=${encodeURIComponent(claseId)}`
      : '../admin/dashboard.html';
    document.getElementById('btn-volver-tandas').onclick = () => {
      window.close();
      window.location.href = closeOrAdminUrl;
    };
    
    modoBadge.textContent = currentModo === 'examen' ? 'TEST (EXAMEN)' : 'TEST (PRÁCTICA)';
    modoBadge.className = currentModo === 'examen' ? 'badge bg-danger text-white' : 'badge bg-warning text-dark';
    
    if (currentModo === 'examen') {
      document.getElementById('btn-submit-tanda').style.display = 'block';
      document.getElementById('btn-submit-tanda').onclick = () => {
        alert('En un examen real, aquí se entregarían las respuestas.');
        window.close();
        window.location.href = closeOrAdminUrl;
      };
      document.getElementById('btn-hint').style.display = 'none';
    }
    
    await updateProgressUI();
    loadExercise(ex.id);
    
    btnRun.onclick = runQuery;
    document.getElementById('btn-show-schema').onclick = showSchema;
    const nomnomlBtnTest = document.getElementById('btn-show-nomnoml');
    if (nomnomlBtnTest) nomnomlBtnTest.onclick = showSchema;
    const btnResetTest = document.getElementById('btn-reset-db');
    if (btnResetTest) btnResetTest.onclick = resetCurrentDatabase;
    return;
  }
  
  if (!claseId) { window.location.href = getHomeUrl(userDoc); return; }
  if (!tandaId && !bloqueId) { window.location.href = getClassUrl(userDoc, claseId); return; }

  // Cargar clase
  try {
    const snap = await fb.getDoc(fb.doc(db, 'clases', claseId));
    if (!snap.exists()) throw new Error('Clase no encontrada');
    currentClase = snap.data();
    
    // Validar acceso (si es alumno, debe estar en la clase)
    if (userDoc.rol === 'alumno' && !currentClase.alumnosIds?.includes(user.uid)) {
      throw new Error('No estás en esta clase');
    }
  } catch(e) {
    alert(e.message); window.location.href = getHomeUrl(userDoc); return;
  }

  // Setup UI general
  const volverUrl = (isStaffRole(userDoc) && params.get('from') === 'admin')
    ? `../admin/clase.html?id=${encodeURIComponent(claseId)}`
    : `tandas.html?claseId=${encodeURIComponent(claseId)}`;
  document.getElementById('btn-volver-tandas').onclick = () => window.location.href = volverUrl;
  modoBadge.textContent = currentModo.toUpperCase();
  modoBadge.className = `badge ${currentModo === 'examen' ? 'bg-danger' : 'bg-success'}`;
  
  if (currentModo === 'examen') {
    document.getElementById('btn-submit-tanda').style.display = 'block';
    document.getElementById('btn-submit-tanda').onclick = () => submitExam(false);
    document.getElementById('btn-hint').style.display = 'none';
    const btnGolf = document.getElementById('btn-golf');
    if (btnGolf) btnGolf.style.display = 'none';
  }

  // Cargar Ejercicios (siempre ordenados canónicamente por ID inicialmente)
  if (bloqueId) {
    // Nuevo sistema: por bloque entero
    const bloque = window.BLOQUES?.find(b => b.id == parseInt(bloqueId));
    if(!bloque) { alert('Bloque no encontrado'); return; }
    currentTanda = bloque.nombre;
    currentTandaKey = `bloque:${bloqueId}`;
    titleBadge.textContent = bloque.nombre;
    currentEjercicios = window.EJERCICIOS.filter(e => 
      e.bloque_id == parseInt(bloqueId) || 
      e.grupo === bloque.nombre || 
      (bloque.nombre && bloque.nombre.includes(e.grupo))
    ).sort((a, b) => Number(a.id) - Number(b.id));
  } else if (tandaId) {
    // Sistema legacy: por bd (ej: "1:nba")
    const [bId, bd] = tandaId.split(':');
    currentTanda = `Bloque ${bId} - ${bd.toUpperCase()}`;
    currentTandaKey = tandaId;
    titleBadge.textContent = currentTanda;
    currentEjercicios = window.EJERCICIOS
      .filter(e => e.bloque_id == parseInt(bId) && (e.bd === bd || e.tanda === bd))
      .sort((a, b) => Number(a.id) - Number(b.id));
  }

  if (currentEjercicios.length === 0) {
    const emptyMsg = window._ejerciciosSource === 'empty'
      ? 'El banco de ejercicios en Firebase aún no ha sido cargado por el administrador.'
      : 'No hay ejercicios para esta selección.';
    exListEl.innerHTML = `<div class="p-3 text-warning">${emptyMsg}</div>`;
    return;
  }
  
  if (currentModo === 'examen' && userDoc.rol === 'alumno') {
    try {
      const qEx = fb.query(fb.collection(db, 'usuarios', user.uid, 'examenes'), fb.where('tandaId', '==', currentTanda));
      const snapEx = await fb.getDocs(qEx);
      const validExams = snapEx.docs.filter(d => !d.id.startsWith('practica_') && d.data().tipoRegistro !== 'practica' && d.data().modo !== 'practica' && (d.data().puntuacion !== undefined || d.data().puntosMaximos !== undefined));
      if (validExams.length > 0) {
        // Ya lo entregó -> Un examen NUNCA puede repetirse
        isExamSubmitted = true;
        submittedExamDoc = validExams.sort((a,b) => (b.data().fecha || '').localeCompare(a.data().fecha || ''))[0].data();
        window.examAnswers = submittedExamDoc.respuestas || {};
        isExamRevisionEnabled = isTandaRevisionEnabled(currentClase, currentTandaKey, currentTanda);

        const btnSubmit = document.getElementById('btn-submit-tanda');
        btnSubmit.disabled = true;
        btnSubmit.innerHTML = '<i class="fas fa-lock"></i> Examen Entregado';
        btnSubmit.classList.replace('btn-success', 'btn-secondary');

        if (!isExamRevisionEnabled) {
          // Ocultar puntuación y revisión hasta que el docente pulse el botón de publicar revisión
          showPendingRevisionOverlay(claseId, false);
          listenForExamRevisionUnlock(claseId);
          return;
        }

        // Revisión habilitada por el docente -> mostrar banner resumen con nota oficial
        renderExamReviewBanner();
        showToast('📋', 'Estás viendo la revisión publicada de tu examen.', 'info');
      } else {
        // Examen activo sin entregar -> activar detector anti-trampas
        setupExamAntiCheat(claseId, currentTanda);
      }
    } catch(e) { console.error('Error cargando examen previo:', e); }
  }

  // Calcular reinicios previos de esta tanda para reducción progresiva de XP
  const safeTandaKey = getSafeTandaKey(currentTanda);
  currentTandaRestarts = 0;
  if (userDoc?.tandasReinicios && typeof userDoc.tandasReinicios[safeTandaKey] === 'number') {
    currentTandaRestarts = userDoc.tandasReinicios[safeTandaKey];
  } else if (userDoc?.rol === 'alumno') {
    try {
      const qSnap = fb.query(
        fb.collection(db, 'usuarios', user.uid, 'examenes'),
        fb.where('tandaId', '==', currentTanda),
        fb.where('tipoRegistro', '==', 'practica')
      );
      const snap = await fb.getDocs(qSnap);
      currentTandaRestarts = snap.size;
      if (!userDoc.tandasReinicios) userDoc.tandasReinicios = {};
      userDoc.tandasReinicios[safeTandaKey] = currentTandaRestarts;
    } catch (e) {
      currentTandaRestarts = 0;
    }
  }

  // El reinicio SOLO está disponible en modo práctica
  const btnReiniciar = document.getElementById('btn-reiniciar-tanda');
  if (btnReiniciar) {
    if (currentModo === 'practica') {
      btnReiniciar.style.display = 'inline-block';
      btnReiniciar.disabled = true; // Se activará en updateProgressUI si la tanda está 100% completada
      const btnReiniciarText = document.getElementById('btn-reiniciar-tanda-text');
      if (btnReiniciarText) btnReiniciarText.textContent = 'Reiniciar Tanda';
      btnReiniciar.onclick = reiniciarTandaPractica;
    } else {
      btnReiniciar.style.display = 'none';
    }
  }

  if (currentModo === 'examen' && !isExamSubmitted) {
    // Si son ejercicios de DDL (bloque 1), el orden es estricto porque unas tablas dependen de otras.
    const isDDL = currentEjercicios.some(e => e.bloque_id == 1 || e.grupo === 'DDL');
    if (!isDDL) {
      // Barajar aleatoriamente los ejercicios en modo examen
      for (let i = currentEjercicios.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [currentEjercicios[i], currentEjercicios[j]] = [currentEjercicios[j], currentEjercicios[i]];
      }
    }
  }

  // Guardar borrador de texto en memoria automáticamente en modo examen para no perder ninguna respuesta (p.ej. "Hola")
  if (sqlEditor && !sqlEditor.dataset.draftListenerAttached) {
    sqlEditor.dataset.draftListenerAttached = '1';
    sqlEditor.addEventListener('input', saveCurrentEditorDraft);
  }

  // Comprobar estado del usuario en estos ejercicios (si ya superó alguno)
  await updateProgressUI();
  
  // Seleccionar el primero o el primer no superado
  let firstPending = currentModo === 'practica' ? currentEjercicios.find(e => !e._superado) : null;
  loadExercise(firstPending ? firstPending.id : currentEjercicios[0].id);

  btnRun.onclick = runQuery;
  document.getElementById('btn-show-schema').onclick = showSchema;
  
  const nomnomlBtn = document.getElementById('btn-show-nomnoml');
  if(nomnomlBtn) nomnomlBtn.onclick = showSchema;

  const btnReset = document.getElementById('btn-reset-db');
  if (btnReset) btnReset.onclick = resetCurrentDatabase;
}

async function reiniciarTandaPractica() {
  const isAlumno = userDoc?.rol === 'alumno';
  const completados = currentEjercicios.filter(e => e._superado).length;
  const total = currentEjercicios.length;
  const isComplete = total > 0 && completados === total;

  if (isAlumno && !isComplete) {
    alert(`Solo puedes reiniciar la tanda cuando la hayas completado al 100% (${completados}/${total} ejercicios completados).`);
    return;
  }

  const nextRestarts = currentTandaRestarts + 1;
  const nextXP = calculateTandaXP(10, nextRestarts);
  const tieneProgreso = completados > 0;
  const msg = isAlumno
    ? (nextXP > 0
        ? `¿Deseas volver a iniciar esta tanda desde cero? Al ser el reinicio #${nextRestarts}, la experiencia que ganarás por ejercicio se reducirá a la mitad (+${nextXP} XP por ejercicio).`
        : `¿Deseas volver a iniciar esta tanda desde cero? Al haber completado esta tanda varias veces, este nuevo intento otorgará 0 XP.`)
    : (tieneProgreso
        ? '¿Deseas volver a iniciar esta tanda de práctica desde cero? Tu progreso anterior quedará guardado en tu historial.'
        : '¿Deseas reiniciar esta tanda de ejercicios de práctica?');

  if (!confirm(msg)) return;

  const btnReiniciar = document.getElementById('btn-reiniciar-tanda');
  if (btnReiniciar) btnReiniciar.disabled = true;

  try {
    // 1. Guardar constancia del intento anterior en el historial si es alumno y tenía progreso
    if (userDoc.rol === 'alumno' && tieneProgreso) {
      const snapEjercicios = currentEjercicios.map(e => ({
        id: e.id,
        titulo: e.titulo,
        superado: !!e._superado,
        respuesta_sql: e._respuesta_sql || ''
      }));
      const completados = currentEjercicios.filter(e => e._superado).length;
      const total = currentEjercicios.length;
      const nowIso = new Date().toISOString();

      const attemptDocId = `practica_${Date.now()}`;
      const snapshotData = {
        claseId: currentClaseId || null,
        tandaId: currentTanda,
        fecha: nowIso,
        modo: 'practica',
        tipoRegistro: 'practica',
        completados,
        total,
        ejercicios: snapEjercicios
      };

      // Guardar en la subcolección 'examenes' (que tiene 'allow write: if isSelf(uid)' en Firestore Rules garantizado)
      try {
        await fb.setDoc(fb.doc(db, 'usuarios', user.uid, 'examenes', attemptDocId), snapshotData);
      } catch (eExam) {
        console.warn('No se pudo guardar en usuarios/.../examenes:', eExam);
      }

      // Intentar también en tandas_historial e intentos_tandas de forma no bloqueante
      try {
        await fb.addDoc(fb.collection(db, 'usuarios', user.uid, 'tandas_historial'), snapshotData);
      } catch (eHist) {
        console.warn('tandas_historial no disponible en cloud:', eHist?.message);
      }

      try {
        await fb.addDoc(fb.collection(db, 'intentos_tandas'), {
          uid: user.uid,
          email: user.email,
          tandaId: currentTanda,
          claseId: currentClaseId || null,
          modo: 'practica',
          fecha: nowIso,
          completados,
          total
        });
      } catch (eIntentos) {
        console.warn('intentos_tandas no disponible en cloud:', eIntentos?.message);
      }

      // 1.5. Incrementar y persistir contador de reinicios de esta tanda
      const safeKey = getSafeTandaKey(currentTanda);
      currentTandaRestarts++;
      if (!userDoc.tandasReinicios) userDoc.tandasReinicios = {};
      userDoc.tandasReinicios[safeKey] = currentTandaRestarts;

      try {
        await fb.setDoc(fb.doc(db, 'usuarios', user.uid), {
          tandasReinicios: userDoc.tandasReinicios
        }, { merge: true });
      } catch (eDoc) {
        console.warn('Error guardando tandasReinicios en usuarios:', eDoc?.message);
      }
    }

    // 2. Limpiar superado y respuesta_sql en Firestore para los ejercicios de esta tanda
    if (userDoc.rol === 'alumno') {
      for (const ex of currentEjercicios) {
        try {
          const exRef = fb.doc(db, 'usuarios', user.uid, 'ejercicios', String(ex.id));
          await fb.setDoc(exRef, { superado: false, respuesta_sql: '' }, { merge: true });
        } catch (eEx) {
          console.warn(`No se pudo resetear el ejercicio ${ex.id} en Firestore:`, eEx?.message);
        }
      }
    }

    // 3. Resetear memoria y estado local
    currentEjercicios.forEach(e => {
      e._superado = false;
      e._respuesta_sql = '';
    });

    if (sqlEditor) sqlEditor.value = '';
    await resetCurrentDatabase();
    await updateProgressUI();

    // Asegurar que la interfaz muestre el reinicio inmediatamente en memoria
    currentEjercicios.forEach(e => {
      e._superado = false;
      e._respuesta_sql = '';
      const btn = document.getElementById(`btn-ex-${e.id}`);
      if (btn) {
        btn.classList.remove('opacity-75');
        const icon = btn.querySelector('.fa-check-circle');
        if (icon) {
          icon.className = 'far fa-circle text-secondary me-2';
        }
      }
    });
    const counterEl = document.getElementById('tanda-counter');
    if (counterEl) counterEl.textContent = `0/${currentEjercicios.length}`;
    const barEl = document.getElementById('tanda-progress-bar');
    if (barEl) barEl.style.width = '0%';

    if (currentEjercicios.length > 0) {
      await loadExercise(currentEjercicios[0].id);
    }

    const nextXP = calculateTandaXP(10, currentTandaRestarts);
    const xpMsg = nextXP > 0 ? `XP por ejercicio ahora: +${nextXP} XP` : 'Límite de XP alcanzado (0 XP)';
    showToast('🔄', `Tanda reiniciada (intento #${currentTandaRestarts + 1}). ${xpMsg}.`, 'success');
  } catch (err) {
    console.error('Error al reiniciar tanda:', err);
    alert('Error al reiniciar la tanda: ' + err.message);
  } finally {
    // El estado disabled del botón lo actualiza updateProgressUI
  }
}

async function updateProgressUI() {
  const userExs = {};
  if (currentModo !== 'examen') {
    const q = fb.query(fb.collection(db, 'usuarios', user.uid, 'ejercicios'));
    const snap = await fb.getDocs(q);
    snap.forEach(d => userExs[d.id] = d.data());
  }

  let completados = 0;
  exListEl.innerHTML = '';
  
  currentEjercicios.forEach((ex, idx) => {
    const estado = userExs[ex.id];
    ex._superado = currentModo === 'examen' ? false : (estado?.superado || false);
    ex._respuesta_sql = currentModo === 'examen' ? '' : (estado?.respuesta_sql || '');
    
    // Agrupar por BD (útil si vienen varios en modo bloque)
    if (idx === 0 || currentEjercicios[idx-1].bd !== ex.bd) {
      const header = document.createElement('div');
      header.className = 'text-uppercase text-secondary small fw-bold px-3 py-2 mt-2 bg-black';
      header.textContent = `BD: ${ex.bd}`;
      exListEl.appendChild(header);
    }
    
    const btn = document.createElement('button');
    btn.id = `btn-ex-${ex.id}`;
    btn.onclick = () => loadExercise(ex.id);

    if (currentModo === 'examen' && isExamSubmitted && isExamRevisionEnabled) {
      const ans = getExamAnswerForEx(ex.id);
      const maxPts = 10;
      const pts = getExamExerciseGrade10(ans, ex);
      const hasText = Boolean((ans?.query || ans?.sql || '').trim());
      const isFull = pts >= maxPts;
      const isPartial = pts > 0 && pts < maxPts;
      if (isFull) completados++;

      let icon = '<i class="fas fa-minus-circle text-secondary me-2"></i>';
      let ptsBadgeClass = 'bg-secondary';
      if (isFull) {
        icon = '<i class="fas fa-check-circle text-success me-2"></i>';
        ptsBadgeClass = 'bg-success';
      } else if (isPartial) {
        icon = '<i class="fas fa-adjust text-warning me-2"></i>';
        ptsBadgeClass = 'bg-warning text-dark';
      } else if (hasText) {
        icon = '<i class="fas fa-times-circle text-danger me-2"></i>';
        ptsBadgeClass = 'bg-danger';
      }

      btn.className = 'list-group-item list-group-item-action bg-transparent text-white border-bottom border-secondary p-3';
      btn.innerHTML = `
        <div class="d-flex align-items-center justify-content-between gap-2">
          <div class="d-flex align-items-center min-w-0">
            ${icon}
            <div class="text-truncate">
              <div class="small fw-bold text-truncate">${idx + 1}. ${escapeHtml(ex.titulo)}</div>
              ${ans?.evaluacionManual ? '<span class="badge bg-info text-dark" style="font-size:0.65rem">Reevaluado</span>' : ''}
            </div>
          </div>
          <span class="badge ${ptsBadgeClass} text-nowrap">${pts}/${maxPts}</span>
        </div>
      `;
    } else if (currentModo === 'examen') {
      const ans = getExamAnswerForEx(ex.id);
      const hasAnswer = Boolean(ans && (ans.query || ans.sql || '').trim().length > 0);
      if (hasAnswer) completados++;
      const icon = hasAnswer
        ? '<i class="fas fa-pen-square text-info me-2 exam-status-icon"></i>'
        : '<i class="far fa-circle text-secondary me-2 exam-status-icon"></i>';
      btn.className = `list-group-item list-group-item-action bg-transparent text-white border-bottom border-secondary p-3 ${hasAnswer ? 'border-primary border-2' : ''}`;
      btn.innerHTML = `
        <div class="d-flex align-items-center">
          ${icon}
          <div>
            <div class="small fw-bold">Ejercicio ${idx + 1}</div>
          </div>
        </div>
      `;
    } else {
      if (ex._superado) completados++;
      btn.className = `list-group-item list-group-item-action bg-transparent text-white border-bottom border-secondary p-3 ${ex._superado ? 'opacity-75' : ''}`;
      const displayTitle = `#${ex.id} - ${ex.titulo}`;
      const subtitleHtml = `<div class="text-muted" style="font-size:0.7rem">${ex.tema || ''}</div>`;
      const icon = ex._superado ? '<i class="fas fa-check-circle text-success me-2"></i>' : '<i class="far fa-circle text-secondary me-2"></i>';
      btn.innerHTML = `
        <div class="d-flex align-items-center">
          ${icon}
          <div>
            <div class="small fw-bold mb-1">${displayTitle}</div>
            ${subtitleHtml}
          </div>
        </div>
      `;
    }
    exListEl.appendChild(btn);
  });

  const total = currentEjercicios.length;
  document.getElementById('tanda-counter').textContent = `${completados}/${total}`;
  document.getElementById('tanda-progress-bar').style.width = `${total > 0 ? (completados/total)*100 : 0}%`;

  const btnReiniciar = document.getElementById('btn-reiniciar-tanda');
  if (btnReiniciar && currentModo === 'practica') {
    const isAlumno = userDoc?.rol === 'alumno';
    const isComplete = total > 0 && completados === total;
    const canRestart = !isAlumno || isComplete;
    btnReiniciar.disabled = !canRestart;
    if (canRestart) {
      btnReiniciar.classList.remove('opacity-50', 'disabled');
      btnReiniciar.style.cursor = 'pointer';
      const nextXP = calculateTandaXP(10, currentTandaRestarts + 1);
      btnReiniciar.title = isComplete
        ? (nextXP > 0
            ? `Tanda completada al 100%. Haz clic para reiniciar (el próximo intento otorgará +${nextXP} XP por ejercicio).`
            : `Tanda completada al 100%. Haz clic para reiniciar (este nuevo intento otorgará 0 XP).`)
        : 'Reiniciar tanda de práctica (Modo profesor/admin)';
    } else {
      btnReiniciar.classList.add('opacity-50', 'disabled');
      btnReiniciar.style.cursor = 'not-allowed';
      btnReiniciar.title = `Debes completar todos los ejercicios de la tanda (${completados}/${total}) para poder reiniciarla.`;
    }
  }
  
  const totalPts = userDoc.puntosTotal || 0;
  document.getElementById('puntos-actuales').textContent = totalPts;
  
  const rank = getUserRank(totalPts);
  const rankIcon = document.getElementById('user-rank-icon');
  const rankText = document.getElementById('user-rank-text');
  if(rankIcon && rankText) {
    rankIcon.textContent = rank.icon;
    rankText.textContent = rank.name;
    rankText.style.color = rank.color;
  }
  
  if (userDoc.gremio) {
    document.getElementById('user-gremio-icon').textContent = userDoc.gremioIcono || '🛡️';
    document.getElementById('user-gremio-text').textContent = userDoc.gremio;
  }
  
  renderLigasUI(totalPts);
  renderLogrosUI();
}

function getUserRank(points) {
  return getLigaForPoints(points);
}

function renderLigasUI(puntos) {
  const container = document.getElementById('ligas-list');
  if (!container) return;
  
  const ligas = [...LIGAS_CONFIG].reverse();
  
  container.innerHTML = ligas.map((liga, i) => {
    const isCurrent = puntos >= liga.pts && (i === 0 || puntos < ligas[i-1].pts);
    const isUnlocked = puntos >= liga.pts;
    const nextPts = i > 0 ? ligas[i-1].pts : liga.pts;
    let progressHtml = '';
    
    if (isCurrent && i > 0) {
      const needed = nextPts - puntos;
      const pct = ((puntos - liga.pts) / (nextPts - liga.pts)) * 100;
      progressHtml = `
        <div class="mt-2">
          <div class="d-flex justify-content-between small text-muted mb-1" style="font-size:0.7rem">
            <span>Progreso hacia ${ligas[i-1].name}</span>
            <span>Te faltan ${needed} pts</span>
          </div>
          <div class="progress" style="height: 6px; background:#1e293b">
            <div class="progress-bar" style="width: ${pct}%; background-color: ${ligas[i-1].color}"></div>
          </div>
        </div>
      `;
    }
    
    return `
      <div class="d-flex flex-column p-2 border rounded ${isCurrent ? 'border-info bg-dark' : 'border-secondary'} ${!isUnlocked ? 'opacity-50' : ''}" style="${isCurrent ? 'box-shadow: 0 0 10px rgba(13,202,240,0.2)' : ''}">
        <div class="d-flex justify-content-between align-items-center">
          <div>
            <span class="fs-5 me-2">${liga.icon}</span>
            <span class="fw-bold" style="color: ${isUnlocked ? liga.color : '#6c757d'}">${liga.name}</span>
            ${isCurrent ? '<span class="badge bg-info ms-2">Actual</span>' : ''}
          </div>
          <div class="small fw-bold text-secondary">${liga.pts} pts</div>
        </div>
        ${progressHtml}
      </div>
    `;
  }).join('');
}

function renderLogrosUI() {
  const container = document.getElementById('logros-list');
  if (!container) return;
  
  const userLogros = userDoc.logros || [];
  const catalogo = window.MEDALLAS_CATALOGO || [];
  
  const hasLogro = (id) => userLogros.some(l => l.id === id);
  
  // Filtramos: 
  // - Queremos mostrar todas las medallas públicas.
  // - De las medallas ocultas, SOLO mostramos las que el alumno ya haya desbloqueado.
  const aMostrar = catalogo.filter(m => m.public || hasLogro(m.id));
  
  if (aMostrar.length === 0) {
    container.innerHTML = '<div class="text-center text-muted">Aún no hay medallas disponibles.</div>';
    return;
  }
  
  container.innerHTML = aMostrar.map(m => {
    const unlocked = hasLogro(m.id);
    const dateStr = unlocked ? new Date(userLogros.find(l => l.id === m.id).ts).toLocaleDateString() : '';
    
    return `
      <div class="d-flex align-items-center p-3 border rounded ${unlocked ? 'border-warning bg-black' : 'border-secondary opacity-50'}">
        <div class="fs-1 me-3" style="${unlocked ? '' : 'filter: grayscale(1); opacity: 0.5;'}">${m.icon}</div>
        <div class="flex-grow-1">
          <div class="d-flex justify-content-between align-items-center">
            <h6 class="mb-1 fw-bold ${unlocked ? 'text-warning' : 'text-secondary'}">${m.name} ${m.public && !unlocked ? '<span class="badge bg-secondary ms-2" style="font-size:0.6rem">Pública</span>' : ''} ${!m.public && unlocked ? '<span class="badge bg-danger ms-2" style="font-size:0.6rem">Oculta</span>' : ''}</h6>
            ${unlocked ? `<span class="badge bg-dark text-muted" style="font-size:0.7rem">${dateStr}</span>` : ''}
          </div>
          <div class="small ${unlocked ? 'text-light' : 'text-muted'}">${m.desc}</div>
        </div>
      </div>
    `;
  }).join('');
}



window.showGolfLeaderboard = async function() {
  if (!currentExId) return;
  const tbody = document.getElementById('golf-tbody');
  tbody.innerHTML = '<tr><td colspan="3" class="text-muted py-4"><i class="fas fa-spinner fa-spin"></i> Cargando podio...</td></tr>';
  new bootstrap.Modal(document.getElementById('golf-modal')).show();
  
  try {
    const claseIds = currentClase?.alumnosIds || [user.uid];
    
    // Optimizamos consultando el top global y filtrando en memoria por los alumnos de la clase.
    // Hacerlo directamente con 'in' requeriría índices compuestos complejos en Firebase.
    const q = fb.query(
      fb.collection(db, 'intentos'),
      fb.where('ejercicioId', '==', currentExId),
      fb.where('success', '==', true),
      fb.orderBy('queryLength', 'asc'),
      fb.limit(100) // Límite razonable para no saturar lecturas
    );
    const snap = await fb.getDocs(q);
    
    const usersSeen = new Set();
    const top3 = [];
    
    snap.forEach(d => {
      const data = d.data();
      if (!usersSeen.has(data.uid) && claseIds.includes(data.uid)) {
        usersSeen.add(data.uid);
        if (top3.length < 3) {
          top3.push(data);
        }
      }
    });
    
    if (top3.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" class="text-muted py-4">Ningún alumno de esta clase ha superado el ejercicio aún.</td></tr>';
      return;
    }
    
    tbody.innerHTML = top3.map((d, i) => {
      const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉';
      const name = d.email ? d.email.split('@')[0] : 'Alumno';
      return `
        <tr>
          <td>${medal}</td>
          <td class="fw-bold">${name}</td>
          <td><span class="badge bg-secondary">${d.queryLength} carácteres</span></td>
        </tr>
      `;
    }).join('');
    
  } catch(e) {
    console.error('Error fetching golf leaderboard:', e);
    tbody.innerHTML = '<tr><td colspan="3" class="text-danger py-4">Error al cargar el ranking.</td></tr>';
  }
}


function showPendingRevisionOverlay(claseIdParam, forced = false, forcedReason = '') {
  const overlay = document.getElementById('success-overlay');
  if (!overlay) return;
  const volverHref = `tandas.html?claseId=${encodeURIComponent(claseIdParam || currentClaseId || '')}`;

  if (forced) {
    overlay.innerHTML = `
      <i class="fas fa-exclamation-triangle text-danger mb-3" style="font-size: 5rem; text-shadow: 0 4px 15px rgba(239, 68, 68, 0.5)"></i>
      <h2 class="text-white fw-bold">Examen Finalizado</h2>
      <div class="alert alert-danger mx-auto my-3 text-start px-4 py-3" style="max-width: 540px; background: rgba(220, 38, 38, 0.25); border-color: #ef4444;">
        <h6 class="fw-bold text-danger mb-2"><i class="fas fa-shield-alt me-2"></i>Examen cerrado por cambio de ventana (2 avisos)</h6>
        <p class="mb-0 small text-light">${escapeHtml(forcedReason || 'Has salido de la pantalla del examen en dos ocasiones. Se ha cerrado el examen y se han entregado automáticamente tus respuestas registradas hasta este momento.')}</p>
      </div>
      <div class="alert alert-secondary mx-auto mb-4 px-4 py-3 text-light" style="max-width: 540px; background: rgba(30, 41, 59, 0.85); border-color: #475569;">
        <i class="fas fa-lock text-warning me-2"></i>
        La puntuación y la revisión permanecerán ocultas hasta que tu docente habilite la revisión del examen.
      </div>
      <div id="pending-revision-action-row" class="d-flex gap-3 flex-wrap justify-content-center">
        <button class="btn btn-danger btn-lg fw-bold px-5 rounded-pill shadow" onclick="window.location.href='${volverHref}'">
          Volver a la clase <i class="fas fa-arrow-right ms-2"></i>
        </button>
      </div>
    `;
    overlay.style.background = 'rgba(15, 23, 42, 0.98)';
  } else {
    overlay.innerHTML = `
      <i class="fas fa-clipboard-check text-success mb-3" style="font-size: 5rem; text-shadow: 0 4px 15px rgba(16, 185, 129, 0.35)"></i>
      <h2 class="text-white fw-bold">Examen Entregado</h2>
      <p class="text-light fs-5 mb-3">Tus respuestas han sido registradas correctamente.</p>
      <div class="alert alert-info mx-auto mb-4 px-4 py-3 text-light" style="max-width: 540px; background: rgba(14, 165, 233, 0.15); border-color: rgba(56, 189, 248, 0.45);">
        <i class="fas fa-eye-slash text-info me-2"></i>
        Podrás ver tu puntuación y la revisión detallada en cuanto tu docente habilite la revisión.
      </div>
      <div id="pending-revision-action-row" class="d-flex gap-3 flex-wrap justify-content-center">
        <button class="btn btn-light btn-lg fw-bold px-5 rounded-pill shadow" onclick="window.location.href='${volverHref}'">
          Volver a la clase <i class="fas fa-arrow-right ms-2"></i>
        </button>
      </div>
    `;
    overlay.style.background = 'rgba(15, 23, 42, 0.96)';
  }
  overlay.style.position = 'fixed';
  overlay.style.top = '60px';
  overlay.style.left = '0';
  overlay.style.width = '100vw';
  overlay.style.height = 'calc(100vh - 60px)';
  overlay.style.zIndex = '1050';
  overlay.style.setProperty('display', 'flex', 'important');
}

function listenForExamRevisionUnlock(claseIdParam) {
  if (!claseIdParam || !fb?.onSnapshot) return;
  if (claseRevisionUnsub) {
    try { claseRevisionUnsub(); } catch (_) {}
  }
  claseRevisionUnsub = fb.onSnapshot(fb.doc(db, 'clases', claseIdParam), (snap) => {
    if (!snap.exists()) return;
    const claseData = snap.data();
    if (isTandaRevisionEnabled(claseData, currentTandaKey, currentTanda)) {
      if (claseRevisionUnsub) {
        try { claseRevisionUnsub(); } catch (_) {}
        claseRevisionUnsub = null;
      }
      const actionRow = document.getElementById('pending-revision-action-row');
      if (actionRow && !document.getElementById('btn-open-live-revision')) {
        const btn = document.createElement('button');
        btn.id = 'btn-open-live-revision';
        btn.className = 'btn btn-info text-dark btn-lg fw-bold px-5 rounded-pill shadow';
        btn.innerHTML = '<i class="fas fa-eye me-2"></i>Ver Revisión y Nota';
        btn.onclick = () => window.location.reload();
        actionRow.prepend(btn);
        showToast('🎉', '¡Tu docente acaba de publicar la revisión del examen!', 'success');
      }
    }
  }, () => {});
}

function renderExamReviewBanner() {
  const banner = document.getElementById('exam-review-banner');
  if (!banner) return;

  let ptsObtenidos = 0;
  let ptsMaximos = 0;
  let cCorrect = 0;
  let cPartial = 0;
  let cWrong = 0;
  let cBlank = 0;
  let hasManualReeval = false;

  currentEjercicios.forEach(ex => {
    const ans = getExamAnswerForEx(ex.id);
    const maxPts = 10;
    const pts = getExamExerciseGrade10(ans, ex);
    const hasText = Boolean((ans?.query || ans?.sql || '').trim());
    ptsMaximos += maxPts;
    ptsObtenidos += pts;
    if (ans?.evaluacionManual) hasManualReeval = true;
    if (pts >= maxPts) cCorrect++;
    else if (pts > 0) cPartial++;
    else if (hasText) cWrong++;
    else cBlank++;
  });

  ptsObtenidos = Math.round(ptsObtenidos * 100) / 100;
  const nota = ptsMaximos > 0 ? (ptsObtenidos / ptsMaximos) * 10 : 0;
  const gradeBadge = document.getElementById('exam-review-grade-badge');
  if (gradeBadge) {
    gradeBadge.className = `badge px-3 py-2 fs-6 ${nota >= 5 ? 'bg-success' : 'bg-danger'}`;
    gradeBadge.textContent = `Nota: ${nota.toFixed(2)} / 10`;
  }

  const metaEl = document.getElementById('exam-review-meta');
  if (metaEl) {
    const fechaStr = submittedExamDoc?.fecha ? new Date(submittedExamDoc.fecha).toLocaleString('es-ES') : '';
    metaEl.innerHTML = `${fechaStr ? `Entregado: <strong>${escapeHtml(fechaStr)}</strong>` : ''}${hasManualReeval ? ' <span class="badge bg-info text-dark ms-2"><i class="fas fa-user-edit me-1"></i>Incluye reevaluación docente</span>' : ''}`;
  }

  const countsEl = document.getElementById('exam-review-counts');
  if (countsEl) {
    countsEl.innerHTML = `
      <span class="badge bg-success me-1">${cCorrect} correctas</span>
      ${cPartial > 0 ? `<span class="badge bg-warning text-dark me-1">${cPartial} parciales</span>` : ''}
      <span class="badge bg-danger me-1">${cWrong} fallos</span>
      <span class="badge bg-secondary">${cBlank} en blanco</span>
    `;
  }

  banner.classList.remove('d-none');
}

async function loadExercise(id) {
  // Guardar lo que el alumno haya escrito en el ejercicio anterior antes de cambiar
  saveCurrentEditorDraft();

  const ex = currentEjercicios.find(e => e.id === id);
  if (!ex) return;
  currentExId = id;

  // Activar btn list
  document.querySelectorAll('#ex-list button').forEach(b => b.classList.remove('active', 'bg-primary'));
  const activeBtn = document.getElementById(`btn-ex-${id}`);
  if (activeBtn) activeBtn.classList.add('active');

  // UI
  const idx = currentEjercicios.findIndex(e => e.id === id);
  const inReviewMode = currentModo === 'examen' && isExamSubmitted && isExamRevisionEnabled;

  exTitleEl.textContent = inReviewMode
    ? `${idx + 1}. ${ex.titulo}`
    : (currentModo === 'examen' ? `Ejercicio ${idx + 1}` : ex.titulo);
  exBadgeEl.textContent = inReviewMode
    ? `Ejercicio #${ex.id}`
    : (currentModo === 'examen' ? `Oculto` : `Ejercicio #${ex.id}`);
  exTextEl.innerHTML = ex.enunciado;

  const editorSection = document.getElementById('sql-editor-section');
  const reviewCompare = document.getElementById('exam-review-compare');
  const resultsSection = document.getElementById('results-panel-section');

  if (inReviewMode && reviewCompare && editorSection) {
    editorSection.classList.add('d-none');
    if (resultsSection) resultsSection.classList.add('d-none');
    reviewCompare.classList.remove('d-none');

    const ans = getExamAnswerForEx(ex.id);
    const maxPts = 10;
    const pts = getExamExerciseGrade10(ans, ex);
    const studentQuery = ans?.query ?? ans?.sql ?? '';
    const hasText = Boolean(studentQuery.trim());
    const isFull = pts >= maxPts;
    const isPartial = pts > 0 && pts < maxPts;

    let statusBadge = '<span class="badge bg-secondary fs-6"><i class="fas fa-minus-circle me-1"></i>Sin responder</span>';
    if (isFull) statusBadge = '<span class="badge bg-success fs-6"><i class="fas fa-check-circle me-1"></i>Correcta</span>';
    else if (isPartial) statusBadge = '<span class="badge bg-warning text-dark fs-6"><i class="fas fa-adjust me-1"></i>Puntuación parcial</span>';
    else if (hasText) statusBadge = '<span class="badge bg-danger fs-6"><i class="fas fa-times-circle me-1"></i>Incorrecta</span>';

    const manualBadge = ans?.evaluacionManual
      ? '<span class="badge bg-info text-dark ms-2"><i class="fas fa-user-edit me-1"></i>Reevaluado por el docente</span>'
      : '';

    const statusBar = document.getElementById('review-ex-status-bar');
    if (statusBar) {
      statusBar.innerHTML = `
        <div>${statusBadge}${manualBadge}</div>
        <div class="fw-bold text-light">Nota ejercicio: <span class="badge ${isFull ? 'bg-success' : (isPartial ? 'bg-warning text-dark' : 'bg-danger')} fs-6">${pts} / 10</span></div>
      `;
    }

    const studentSqlEl = document.getElementById('review-student-sql');
    if (studentSqlEl) {
      if (hasText) {
        studentSqlEl.textContent = studentQuery;
        studentSqlEl.classList.remove('text-muted', 'fst-italic');
      } else {
        studentSqlEl.textContent = '(No se escribió ninguna respuesta en este ejercicio)';
        studentSqlEl.classList.add('text-muted', 'fst-italic');
      }
    }

    const studentMetaEl = document.getElementById('review-student-meta');
    if (studentMetaEl) {
      studentMetaEl.textContent = ans?.errorSql ? `Error SQL: ${ans.errorSql}` : '';
    }

    const expectedSqlEl = document.getElementById('review-expected-sql');
    if (expectedSqlEl) {
      expectedSqlEl.textContent = ex.query_solucion || '(Solución no disponible)';
    }

    const commentEl = document.getElementById('review-teacher-comment');
    if (commentEl) {
      if (ans?.comentarioDocente && ans.comentarioDocente.trim()) {
        commentEl.innerHTML = `<i class="fas fa-comment-dots me-2"></i><strong>Comentario del docente:</strong> ${escapeHtml(ans.comentarioDocente)}`;
        commentEl.classList.remove('d-none');
      } else {
        commentEl.classList.add('d-none');
      }
    }

    document.getElementById('feedback-panel').style.display = 'none';
    await loadDatabase(ex.bd);
    currentDatabaseName = ex.bd;
    return;
  }

  if (editorSection) editorSection.classList.remove('d-none');
  if (resultsSection) resultsSection.classList.remove('d-none');
  if (reviewCompare) reviewCompare.classList.add('d-none');

  let previousSql = '';
  const savedAns = getExamAnswerForEx(ex.id);
  if (currentModo === 'examen' && savedAns) {
    previousSql = savedAns.query ?? savedAns.sql ?? '';
  } else if (currentModo === 'practica' && ex._respuesta_sql) {
    previousSql = ex._respuesta_sql;
  }
  sqlEditor.value = previousSql;
  const isDclEx = ex.bloque_id === 7 || ex.grupo === 'DCL' || isDCLQuery(ex.query_solucion);
  sqlEditor.placeholder = isDclEx
    ? 'Escribe aquí tu comando DCL de MariaDB (CREATE USER, GRANT, REVOKE, CREATE ROLE, CREATE VIEW, CREATE SYNONYM...)'
    : 'Escribe aquí tu consulta SQL...';
  resultsContainer.innerHTML = isDclEx
    ? '<div class="text-center text-muted mt-4 small">Ejecuta tu sentencia DCL para comprobar la sintaxis MariaDB y validar el comando.</div>'
    : '<div class="text-center text-muted mt-4 small">Ejecuta tu consulta SQL.</div>';
  rowCountBadge.textContent = '0 filas';
  document.getElementById('feedback-panel').style.display = 'none';

  btnRun.disabled = true;
  document.getElementById('run-spinner').style.display = 'inline-block';

  // Restaurar la base de datos limpia para este ejercicio
  await loadDatabase(ex.bd);
  currentDatabaseName = ex.bd;
  
  btnRun.disabled = isExamSubmitted ? true : false;
  if (isExamSubmitted) sqlEditor.disabled = true;
  document.getElementById('run-spinner').style.display = 'none';
}

async function resetCurrentDatabase() {
  const ex = currentEjercicios.find(e => e.id === currentExId);
  const bd = ex?.bd || currentDatabaseName;
  if (!bd) return;
  await loadDatabase(bd);
  showToast('🔄', 'Base de datos reiniciada al estado inicial.', 'info');
}

async function loadDatabase(bdName, forceFetch = false) {
  try {
    if (!window.initSqlJs) throw new Error('sql.js no cargado');
    if (!SQL_ENGINE) {
      SQL_ENGINE = await window.initSqlJs({ locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}` });
    }

    if (DB_CACHE[bdName] && !forceFetch) {
      sqlDb = new SQL_ENGINE.Database(DB_CACHE[bdName]);
      registerCustomFunctions(sqlDb);
      updateSchemaSidebar();
      return;
    }
    
    // Cargar desde los scripts .sql en la carpeta bds
    const path = `bds/${bdName}.sql`;
    
    const res = await fetch(`../${path}`);
    sqlDb = new SQL_ENGINE.Database(); // Siempre inicializar vacía
    registerCustomFunctions(sqlDb);
    
    if (!res.ok) {
      console.warn(`No se encontró el script ${path}, iniciando la BD totalmente vacía (ideal para DDL).`);
    } else {
      let sqlText = await res.text();
      
      // Adaptar sintaxis MySQL a SQLite
      sqlText = adaptSqlScriptForSqlite(sqlText);

      try {
        sqlDb.exec(sqlText); // Volcar el script SQL a la base de datos en memoria
      } catch (sqlErr) {
        console.error(`Error ejecutando el script ${path}:`, sqlErr);
      }
    }
    
    DB_CACHE[bdName] = sqlDb.export();
    updateSchemaSidebar();
  } catch (e) {
    showToast('❌', 'Error cargando BD: ' + e.message, 'error');
  }
}

let currentNomnomlSource = '';

function updateSchemaSidebar() {
  if (!sqlDb) return;
  const listEl = document.getElementById('schema-tables-list');
  if(!listEl) return;
  
  listEl.innerHTML = '';
  currentNomnomlSource = '#direction: right\n#spacing: 40\n#padding: 12\n#fill: #ffffff\n#stroke: #333333\n';

  const tablesRes = sqlDb.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
  if (!tablesRes.length) {
    listEl.innerHTML = '<div class="text-center text-muted p-3">Base de datos vacía</div>';
    return;
  }

  const tables = tablesRes[0].values.map(row => row[0]);
  
  tables.forEach(tableName => {
    const colRes = sqlDb.exec(`PRAGMA table_info('${tableName}')`);
    if (!colRes.length) return;
    
    const tableDiv = document.createElement('div');
    tableDiv.className = 'mb-3';
    let html = `<div class="fw-bold text-info border-bottom border-secondary mb-1 pb-1"><i class="fas fa-table me-1"></i>${tableName}</div>`;
    
    currentNomnomlSource += `[${tableName}|\n`;
    
    const cols = colRes[0].values;
    cols.forEach((col, idx) => {
      const name = col[1];
      const type = col[2];
      const isPk = col[5] > 0;
      
      html += `<div class="d-flex justify-content-between text-light px-1">
                 <span>${isPk ? '<i class="fas fa-key text-warning me-1" style="font-size:0.7rem"></i>' : '<span style="width:14px;display:inline-block"></span>'} ${name}</span>
                 <span class="text-secondary" style="font-size:0.75rem">${type.toLowerCase()}</span>
               </div>`;
      
      currentNomnomlSource += `  ${isPk ? '*' : ''}${name}: ${type}${idx < cols.length - 1 ? ';\n' : ''}`;
    });
    
    currentNomnomlSource += ']\n';
    tableDiv.innerHTML = html;
    listEl.appendChild(tableDiv);
    
    const fkRes = sqlDb.exec(`PRAGMA foreign_key_list('${tableName}')`);
    if (fkRes.length) {
      fkRes[0].values.forEach(fk => {
        const targetTable = fk[2];
        currentNomnomlSource += `[${tableName}] -:> [${targetTable}]\n`;
      });
    }
  });
}

function showSchema() {
  if (!currentNomnomlSource) return;
  const canvas = document.getElementById('schema-canvas');
  try {
    nomnoml.draw(canvas, currentNomnomlSource);
  } catch(e) {
    console.error("Nomnoml error", e);
  }
  new bootstrap.Modal(document.getElementById('schema-modal')).show();
}

async function runQuery() {
  if (isExamSubmitted) {
    showToast('🔒', 'El examen ya ha sido entregado.', 'warning');
    return;
  }
  if (!sqlDb || !currentExId) return;
  const query = sqlEditor.value.trim();
  if (!query) return;

  const ex = currentEjercicios.find(e => e.id === currentExId);
  // isDCL: comandos de seguridad / control de acceso MariaDB (Tema 3 - 2º ASIR)
  // isDDL: CREATE/ALTER/DROP/RENAME/TRUNCATE  → estructura de tabla
  // isDML: INSERT/UPDATE/DELETE               → aceptar si no hay error SQL
  const isDCL = ex.bloque_id === 7 || ex.grupo === 'DCL' || isDCLQuery(ex.query_solucion) || isDCLQuery(query);
  const isDDL = !isDCL && /^\s*(CREATE|ALTER|DROP|RENAME|TRUNCATE)/i.test(query);
  const isDML = !isDCL && !isDDL && /^\s*(INSERT|UPDATE|DELETE)/i.test(query);

  btnRun.disabled = true;
  try {
    // Rama DCL: validación léxica, sintáctica y semántica MariaDB sobre JS (+ SQLite para vistas)
    if (isDCL) {
      const dclRes = validateDCL(query, ex.query_solucion, sqlDb);
      if (!dclRes.syntaxOk) {
        window._lastSqlError = true;
        throw new Error(dclRes.error || 'Error de sintaxis en el comando DCL.');
      }

      const cmdLabel = DCL_CMD_LABELS[dclRes.commandType] || dclRes.commandType || 'DCL';
      const isCorrect = dclRes.valid;

      if (currentModo === 'examen') {
        renderResults([{
          columns: ['Estado', 'Comando detectado', 'Detalle'],
          values: [['💾 Registrado', cmdLabel, 'Respuesta guardada para corrección.']]
        }]);
      } else if (isCorrect) {
        renderResults([{
          columns: ['Estado', 'Comando MariaDB', 'Detalle'],
          values: [['✅ Comando válido', cmdLabel, 'Sintaxis MariaDB y parámetros verificados correctamente.']]
        }]);
      } else {
        renderResults([{
          columns: ['Estado', 'Comando detectado', 'Diagnóstico'],
          values: [[
            '⚠️ Sintaxis correcta, comando incorrecto',
            cmdLabel,
            dclRes.error || 'El comando no coincide con lo solicitado en el enunciado.'
          ]]
        }]);
      }

      if (currentModo === 'practica') {
        if (isCorrect) {
          let msgSuccess = 'Sintaxis MariaDB correcta y comando validado.';
          if (currentTandaRestarts > 0) {
            const xpGained = calculateTandaXP(ex.puntos || 10, currentTandaRestarts);
            msgSuccess = xpGained > 0
              ? `Tanda rejugada (${currentTandaRestarts}ª repetición): +${xpGained} XP conseguidos.`
              : `Tanda rejugada: Has alcanzado el límite de XP de esta tanda (+0 XP).`;
          }
          showFeedback(true, '¡Comando DCL Correcto!', msgSuccess);
          if (!ex._superado && userDoc.rol === 'alumno') {
            await registerAttempt(true);
            showConfetti();
          }
        } else {
          showFeedback(false, 'Comando DCL Incorrecto', dclRes.error || 'Revisa los permisos, usuario, host u objeto indicados.');
          if (userDoc.rol === 'alumno') await registerAttempt(false);
        }
      } else if (currentModo === 'examen') {
        if (!window.examAnswers) window.examAnswers = {};
        window.examAnswers[ex.id] = {
          query,
          isCorrect,
          autoIsCorrect: isCorrect,
          puntos: isCorrect ? 10 : 0,
          puntosMax: 10,
          sinEjecutar: false
        };
        showToast('💾', 'Respuesta guardada temporalmente', 'success');
        updateExamSidebarItemIndicator(ex.id);
      }
      return;
    }

    // 0. Validación estricta de sintaxis MariaDB antes de ejecutar en SQLite (detecta tipos inválidos como varcahr y erratas)
    if (isDDL || isDML) {
      const mariaCheckPre = validateMariaDbSyntax(query);
      if (!mariaCheckPre.valid) {
        window._lastSqlError = true;
        throw new Error(mariaCheckPre.error);
      }
    } else if (hasSqlSyntaxTypos(query)) {
      window._lastSqlError = true;
      throw new Error("Error de sintaxis MariaDB: posible errata en una palabra clave SQL (revisa NOT NULL, VARCHAR, INTEGER).");
    }

    // 1. Ejecutar query del alumno
    // Para DDL guardamos el estado inicial limpio ANTES de mutar sqlDb, para que compareDDL ejecute
    // la solución oficial sobre el estado previo y los reintentos del alumno sean siempre idempotentes.
    let baseDbBytes = null;
    if (isDDL) {
      baseDbBytes = DB_CACHE[ex.bd] || sqlDb.export();
      if (SQL_ENGINE && DB_CACHE[ex.bd]) {
        sqlDb = new SQL_ENGINE.Database(DB_CACHE[ex.bd]);
        registerCustomFunctions(sqlDb);
      }
    }

    let resAlumno = [];
    const adaptedQuery = adaptSqlForSqlite(query);
    if (isDDL || isDML) {
      // Validación estricta de sintaxis MariaDB antes de ejecutar en SQLite
      const mariaCheck = validateMariaDbSyntax(query);
      if (!mariaCheck.valid) {
        window._lastSqlError = true;
        throw new Error(mariaCheck.error);
      }

      try {
        sqlDb.exec(adaptedQuery);
        resAlumno = [{ columns: ['Resultado'], values: [['Comando ejecutado correctamente']] }];
      } catch (err) {
        const isAlterStmt = /^\s*ALTER\s+TABLE\b/i.test(query);
        if (isAlterStmt || (err.message && err.message.includes('in foreign key definition'))) {
          // Validar semánticamente contra la solución oficial o sus variaciones (MariaDB)
          const solutions = [ex.query_solucion, ...(ex.variaciones || []).map(v => v.query_solucion)].filter(Boolean);
          const isAlterValid = solutions.some(sol => compareAlter(query, sol, { enunciado: ex.enunciado }));
          if (isAlterValid) {
            resAlumno = [{ columns: ['Resultado', 'Aviso'], values: [['Comando aceptado', 'El comando es válido en MariaDB/MySQL, pero no se modificará la tabla por limitación del motor de SQLite en el navegador.']] }];
            showToast('⚠️', 'Comando correcto. No se modifica la BD por limitación del motor.', 'warning');
          } else {
            window._lastSqlError = true;
            throw new Error('La sintaxis MariaDB del ALTER TABLE no coincide con los parámetros pedidos en el enunciado (revisa tabla, columna, tipo de dato, NOT NULL, DEFAULT o restricción).');
          }
        } else {
          window._lastSqlError = true;
          throw err;
        }
      }
    } else {
      try {
        resAlumno = sqlDb.exec(adaptedQuery);
      } catch (err) {
        window._lastSqlError = true;
        throw err;
      }
    }
    
    renderResults(resAlumno);

    // Para SELECT/DML: dbCopy con el estado tras la query del alumno para ejecutar la solución
    // Para DDL: compareDDL recibe baseDbBytes (estado limpio ANTES de ejecutar la query del alumno)
    const dbCopy = new sqlDb.constructor(sqlDb.export());
    registerCustomFunctions(dbCopy);
    let resSolucion = [];
    if (!isDDL) {
      try {
        const adaptedSolucion = adaptSqlForSqlite(ex.query_solucion);
        resSolucion = dbCopy.exec(adaptedSolucion);
      } catch(e) { console.error('Error en solución oficial:', e); }
    }

    const isCorrect = compareResults(resAlumno, resSolucion, isDML, isDDL, sqlDb, ex.query_solucion, query, baseDbBytes, { enunciado: ex.enunciado });
    
    if (currentModo === 'practica') {
      if (isCorrect) {
        let msgSuccess = 'Buen trabajo.';
        if (currentTandaRestarts > 0) {
          const xpGained = calculateTandaXP(ex.puntos || 10, currentTandaRestarts);
          msgSuccess = xpGained > 0
            ? `Tanda rejugada (${currentTandaRestarts}ª repetición): +${xpGained} XP conseguidos.`
            : `Tanda rejugada: Has alcanzado el límite de XP de esta tanda (+0 XP).`;
        }
        showFeedback(true, '¡Consulta Correcta!', msgSuccess);
        if (!ex._superado && userDoc.rol === 'alumno') {
          await registerAttempt(true);
          showConfetti();
        }
      } else {
        showFeedback(false, 'Consulta Incorrecta', 'Revisa tu sintaxis y los datos devueltos.');
        if (userDoc.rol === 'alumno') await registerAttempt(false);
      }
    } else if (currentModo === 'examen') {
      if (!window.examAnswers) window.examAnswers = {};
      window.examAnswers[ex.id] = {
        query,
        isCorrect,
        autoIsCorrect: isCorrect,
        puntos: isCorrect ? 10 : 0,
        puntosMax: 10,
        sinEjecutar: false
      };
      showToast('💾', 'Respuesta guardada temporalmente', 'success');
      updateExamSidebarItemIndicator(ex.id);
    }
    
  } catch (e) {
    renderError(e.message);
    if (currentModo === 'practica') {
      showFeedback(false, 'Error SQL', e.message);
      if (userDoc.rol === 'alumno') await registerAttempt(false);
    } else {
      if (!window.examAnswers) window.examAnswers = {};
      window.examAnswers[currentExId] = {
        query,
        isCorrect: false,
        autoIsCorrect: false,
        puntos: 0,
        puntosMax: 10,
        errorSql: e.message || 'Error SQL',
        sinEjecutar: false
      };
      showToast('💾', 'Respuesta guardada con error sintáctico', 'warning');
      updateExamSidebarItemIndicator(currentExId);
      const btnLista = document.getElementById(`btn-ex-${currentExId}`);
      if (btnLista) btnLista.classList.add('border-warning', 'border-2');
    }
  } finally {
    if (isDDL || isDML) updateSchemaSidebar();
    btnRun.disabled = false;
  }
}

function renderResults(res) {
  if (!res || res.length === 0) {
    resultsContainer.innerHTML = '<div class="text-center text-muted mt-4">La consulta no devolvió resultados.</div>';
    rowCountBadge.textContent = '0 filas';
    return;
  }
  const { columns, values } = res[0];
  rowCountBadge.textContent = `${values.length} fila${values.length!==1?'s':''}`;
  
  let html = '<table class="table table-dark table-sm table-bordered text-center align-middle" style="font-size:0.85rem"><thead><tr>';
  columns.forEach(c => html += `<th class="text-info">${c}</th>`);
  html += '</tr></thead><tbody>';
  values.forEach(row => {
    html += '<tr>';
    row.forEach(val => html += `<td>${val === null ? '<span class="text-muted">NULL</span>' : val}</td>`);
    html += '</tr>';
  });
  html += '</tbody></table>';
  resultsContainer.innerHTML = html;
}

function renderError(msg) {
  resultsContainer.innerHTML = `<div class="alert alert-danger mx-2 mt-2" style="font-family:monospace; font-size:0.85rem">${msg}</div>`;
  rowCountBadge.textContent = 'Error';
}

function showFeedback(isSuccess, title, msg) {
  const p = document.getElementById('feedback-panel');
  p.style.display = 'block';
  p.className = `alert mt-3 mb-0 border ${isSuccess ? 'bg-success border-success text-white' : 'bg-danger border-danger text-white'}`;
  p.style.setProperty('--bs-bg-opacity', '0.2');
  
  document.getElementById('feedback-icon').innerHTML = isSuccess ? '<i class="fas fa-check-circle text-success"></i>' : '<i class="fas fa-times-circle text-danger"></i>';
  document.getElementById('feedback-title').textContent = title;
  document.getElementById('feedback-title').className = `d-block ${isSuccess ? 'text-success' : 'text-danger'}`;
  document.getElementById('feedback-message').textContent = msg;
}

window._consecutiveSuccess = window._consecutiveSuccess || 0;
window._consecutiveFails = window._consecutiveFails || 0;
window._lastExId = window._lastExId || null;

async function registerAttempt(isSuccess) {
  try {
    const ex = currentEjercicios.find(e => e.id === currentExId);
    const basePts = ex?.puntos || 10;
    const pts = isSuccess ? calculateTandaXP(basePts, currentTandaRestarts) : 0;
    const ts = fb.serverTimestamp();
    const queryTxt = sqlEditor.value.trim();
    
    // Seguimiento para rachas
    if (window._lastExId !== currentExId) {
      window._consecutiveFails = 0;
      window._lastExId = currentExId;
    }

    if (isSuccess) {
      window._consecutiveSuccess++;
      window._consecutiveFails = 0;
    } else {
      window._consecutiveSuccess = 0;
      window._consecutiveFails++;
    }
    
    // Lógica medallas delegada a script externo
    window._lastSqlError = false; // asumiendo sin errores
    const resultLogros = evaluarLogros(isSuccess, queryTxt, ex, userDoc, window);
    let nuevosLogros = resultLogros.nuevosLogros;
    let userLogros = resultLogros.userLogros;

    // Registrar intento
    await fb.addDoc(fb.collection(db, 'intentos'), {
      ejercicioId: currentExId, uid: user.uid, email: user.email,
      success: isSuccess, query: queryTxt, queryLength: queryTxt.length,
      puntosGanados: pts, timestamp: ts
    });

    if (nuevosLogros.length > 0) {
      userDoc.logros = userLogros;
      await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), { logros: userLogros });
      if(typeof renderLogrosUI === 'function') renderLogrosUI();
      
      // Mostrar modal súper chulo para la primera medalla ganada en este intento
      const med = nuevosLogros[0]; 
      document.getElementById('medalla-ganada-icon').textContent = med.icon;
      document.getElementById('medalla-ganada-name').textContent = med.name;
      document.getElementById('medalla-ganada-desc').textContent = med.desc;
      new bootstrap.Modal(document.getElementById('modal-medalla-ganada')).show();
      
      // Si hay más de una, las otras salen por toast normal para no saturar modals
      for (let i = 1; i < nuevosLogros.length; i++) {
        showToast(nuevosLogros[i].icon, `¡Logro Desbloqueado! ${nuevosLogros[i].name}`, 'success');
      }
    }

    if (isSuccess) {
      // Actualizar estado usuario
      const exRef = fb.doc(db, 'usuarios', user.uid, 'ejercicios', String(currentExId));
      await fb.setDoc(exRef, { superado: true, puntosObtenidos: pts, fecha: ts, respuesta_sql: sqlEditor.value.trim() }, { merge:true });
      
      const incrPts = (userDoc.puntosTotal || 0) + pts;
      const incrExs = (userDoc.ejerciciosOK || 0) + (currentTandaRestarts === 0 ? 1 : 0);
      await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), { puntosTotal: incrPts, ejerciciosOK: incrExs });
      
      userDoc.puntosTotal = incrPts; userDoc.ejerciciosOK = incrExs;
      await updateProgressUI(); // refrescar ui

      if (pts > 0) {
        if (currentTandaRestarts > 0) {
          showToast('⭐', `¡+${pts} XP conseguidos! (intento #${currentTandaRestarts + 1}, XP reducido al 50%)`, 'success');
        } else {
          showToast('⭐', `¡+${pts} XP conseguidos!`, 'success');
        }
      } else {
        showToast('ℹ️', 'Has alcanzado el límite de XP para esta tanda rejugada (+0 XP).', 'info');
      }
    }
  } catch(e) { console.error('Error registrando intento:', e); }
}

function showConfetti() {
  const overlay = document.getElementById('success-overlay');
  overlay.style.setProperty('display', 'flex', 'important');
  confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
  
  const btnNext = document.getElementById('btn-next-overlay');
  btnNext.onclick = () => {
    overlay.style.setProperty('display', 'none', 'important');
    const idx = currentEjercicios.findIndex(e => e.id === currentExId);
    if (idx < currentEjercicios.length - 1) loadExercise(currentEjercicios[idx+1].id);
  };
}

function setupExamAntiCheat(claseId, tandaIdentifier) {
  if (antiCheatInitialized) return;
  antiCheatInitialized = true;

  if (currentModo !== 'examen' || userDoc?.rol !== 'alumno' || isExamSubmitted) return;

  const storageKey = `cheat_warn_${user.uid}_${claseId || 'clase'}_${tandaIdentifier || currentTanda}`;
  let warnings = parseInt(sessionStorage.getItem(storageKey) || '0', 10);

  if (warnings >= 2) {
    submitExam(true, 'Examen cerrado por cambio de ventana reiterado (2 avisos acumulados).');
    return;
  }

  let lastViolationTs = 0;

  const handleViolation = () => {
    if (isExamSubmitted || isWarningModalOpen || isConfirmingSubmit) return;
    if (currentModo !== 'examen' || userDoc?.rol !== 'alumno') return;

    const now = Date.now();
    if (now - lastViolationTs < 2500) return; // Debounce 2.5s para no contar blur y visibilitychange juntos
    lastViolationTs = now;

    warnings = parseInt(sessionStorage.getItem(storageKey) || '0', 10) + 1;
    sessionStorage.setItem(storageKey, warnings.toString());

    if (warnings === 1) {
      isWarningModalOpen = true;
      const modalEl = document.getElementById('modal-anti-cheat-warning');
      if (modalEl) {
        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modalEl.addEventListener('hidden.bs.modal', () => {
          setTimeout(() => { isWarningModalOpen = false; }, 1000);
        }, { once: true });
        modal.show();
      } else {
        alert('⚠️ PRIMER AVISO: Está prohibido cambiar de ventana o pestaña durante el examen. Si sales de la pantalla una segunda vez, tu examen se cerrará y se entregará automáticamente.');
        setTimeout(() => { isWarningModalOpen = false; }, 1000);
      }
    } else if (warnings >= 2) {
      const modalEl = document.getElementById('modal-anti-cheat-warning');
      if (modalEl) {
        const modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();
      }
      submitExam(true, 'Examen cerrado y entregado automáticamente por cambio de ventana (2 avisos).');
    }
  };

  setTimeout(() => {
    window.addEventListener('blur', handleViolation);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        handleViolation();
      }
    });
  }, 1500);
}

function evaluateSingleExerciseSilent(ex, rawQuery) {
  const query = (rawQuery || '').trim();
  const maxPts = 10;
  if (!query) {
    return { isCorrect: false, puntos: 0, errorSql: null };
  }
  try {
    const isDCL = ex.bloque_id === 7 || ex.grupo === 'DCL' || isDCLQuery(ex.query_solucion) || isDCLQuery(query);
    if (isDCL) {
      let tempDb = null;
      if (SQL_ENGINE && DB_CACHE[ex.bd]) {
        tempDb = new SQL_ENGINE.Database(DB_CACHE[ex.bd]);
        registerCustomFunctions(tempDb);
      }
      const dclRes = validateDCL(query, ex.query_solucion, tempDb || sqlDb);
      if (!dclRes.syntaxOk) {
        return { isCorrect: false, puntos: 0, errorSql: dclRes.error || 'Error de sintaxis DCL' };
      }
      return { isCorrect: Boolean(dclRes.valid), puntos: dclRes.valid ? maxPts : 0, errorSql: null };
    }

    const isDDL = /^\s*(CREATE|ALTER|DROP|RENAME|TRUNCATE)/i.test(query);
    const isDML = !isDDL && /^\s*(INSERT|UPDATE|DELETE)/i.test(query);

    if (isDDL || isDML) {
      const mariaCheck = validateMariaDbSyntax(query);
      if (!mariaCheck.valid) {
        return { isCorrect: false, puntos: 0, errorSql: mariaCheck.error };
      }
    } else if (hasSqlSyntaxTypos(query)) {
      return { isCorrect: false, puntos: 0, errorSql: 'Error de sintaxis MariaDB: posible errata en una palabra clave SQL.' };
    }

    if (!SQL_ENGINE || !DB_CACHE[ex.bd]) {
      return { isCorrect: false, puntos: 0, errorSql: null };
    }

    const baseDbBytes = DB_CACHE[ex.bd];
    const evalDb = new SQL_ENGINE.Database(baseDbBytes);
    registerCustomFunctions(evalDb);

    const adaptedQuery = adaptSqlForSqlite(query);
    let resAlumno = [];

    if (isDDL || isDML) {
      try {
        evalDb.exec(adaptedQuery);
        resAlumno = [{ columns: ['Resultado'], values: [['Comando ejecutado correctamente']] }];
      } catch (err) {
        const isAlterStmt = /^\s*ALTER\s+TABLE\b/i.test(query);
        if (isAlterStmt || (err.message && err.message.includes('in foreign key definition'))) {
          const solutions = [ex.query_solucion, ...(ex.variaciones || []).map(v => v.query_solucion)].filter(Boolean);
          const isAlterValid = solutions.some(sol => compareAlter(query, sol, { enunciado: ex.enunciado }));
          if (isAlterValid) {
            return { isCorrect: true, puntos: maxPts, errorSql: null };
          }
          return { isCorrect: false, puntos: 0, errorSql: 'Sintaxis ALTER TABLE incorrecta' };
        }
        return { isCorrect: false, puntos: 0, errorSql: err.message || 'Error SQL' };
      }
    } else {
      resAlumno = evalDb.exec(adaptedQuery);
    }

    const dbCopy = new evalDb.constructor(evalDb.export());
    registerCustomFunctions(dbCopy);
    let resSolucion = [];
    if (!isDDL) {
      try {
        resSolucion = dbCopy.exec(adaptSqlForSqlite(ex.query_solucion));
      } catch (_) {}
    }

    const isCorrect = compareResults(resAlumno, resSolucion, isDML, isDDL, evalDb, ex.query_solucion, query, baseDbBytes, { enunciado: ex.enunciado });
    return { isCorrect: Boolean(isCorrect), puntos: isCorrect ? maxPts : 0, errorSql: null };
  } catch (err) {
    return { isCorrect: false, puntos: 0, errorSql: err?.message || 'Error SQL' };
  }
}

async function submitExam(forced = false, forcedReason = '') {
  if (isExamSubmitted) return;
  forced = (forced === true);

  // Asegurar que lo escrito en el ejercicio actual quede capturado antes de confirmar/entregar
  saveCurrentEditorDraft();

  if (!forced) {
    isConfirmingSubmit = true;
    let respondidas = 0;
    currentEjercicios.forEach(ex => {
      const a = getExamAnswerForEx(ex.id);
      if (a && (a.query || a.sql || '').trim().length > 0) respondidas++;
    });
    if (respondidas < currentEjercicios.length) {
      const conf = confirm(`Faltan ${currentEjercicios.length - respondidas} preguntas por responder. ¿Seguro que quieres entregar?`);
      setTimeout(() => { isConfirmingSubmit = false; }, 600);
      if (!conf) return;
    } else {
      const conf = confirm('¿Seguro que quieres entregar el examen? No podrás cambiar las respuestas.');
      setTimeout(() => { isConfirmingSubmit = false; }, 600);
      if (!conf) return;
    }
  }

  isExamSubmitted = true;
  if (!window.examAnswers) window.examAnswers = {};

  // Mapa con el orden en el que el alumno recibió cada pregunta (1..N)
  const studentOrderMap = {};
  currentEjercicios.forEach((ex, idx) => {
    studentOrderMap[ex.id] = idx + 1;
  });

  // Ordenar ejercicios canónicamente por ID para guardar todas las respuestas ordenadas
  const canonicalEjercicios = [...currentEjercicios].sort((a, b) => Number(a.id) - Number(b.id));

  let totalPuntosPosibles = 0;
  let puntosConseguidos = 0;
  const respuestasCompletas = {};

  for (const ex of canonicalEjercicios) {
    const maxPts = 10;
    totalPuntosPosibles += maxPts;

    const existing = getExamAnswerForEx(ex.id);
    const rawQuery = existing ? (existing.query ?? existing.sql ?? '') : '';
    const trimmed = rawQuery.trim();

    if (!trimmed) {
      respuestasCompletas[String(ex.id)] = {
        query: '',
        isCorrect: false,
        autoIsCorrect: false,
        puntos: 0,
        puntosMax: maxPts,
        ordenAlumno: studentOrderMap[ex.id] || null
      };
    } else if (existing?.sinEjecutar) {
      // Evaluar silenciosamente lo que el alumno escribió sin pulsar "Ejecutar" (p.ej. "Hola" o una consulta SQL)
      const evalRes = evaluateSingleExerciseSilent(ex, rawQuery);
      respuestasCompletas[String(ex.id)] = {
        query: rawQuery,
        isCorrect: evalRes.isCorrect,
        autoIsCorrect: evalRes.isCorrect,
        puntos: evalRes.isCorrect ? maxPts : 0,
        puntosMax: maxPts,
        ordenAlumno: studentOrderMap[ex.id] || null,
        ...(evalRes.errorSql ? { errorSql: evalRes.errorSql } : {})
      };
      if (evalRes.isCorrect) puntosConseguidos += maxPts;
    } else {
      const isOk = Boolean(existing.isCorrect);
      const pts = isOk ? maxPts : 0;
      respuestasCompletas[String(ex.id)] = {
        query: rawQuery,
        isCorrect: isOk,
        autoIsCorrect: existing.autoIsCorrect !== undefined ? Boolean(existing.autoIsCorrect) : isOk,
        puntos: pts,
        puntosMax: maxPts,
        ordenAlumno: studentOrderMap[ex.id] || null,
        ...(existing.errorSql ? { errorSql: existing.errorSql } : {})
      };
      puntosConseguidos += pts;
    }
  }

  window.examAnswers = respuestasCompletas;

  const btnSubmit = document.getElementById('btn-submit-tanda');
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Entregando...';
  }

  if (sqlEditor) sqlEditor.disabled = true;
  if (btnRun) btnRun.disabled = true;

  const claseIdParam = new URLSearchParams(window.location.search).get('claseId');

  // Guardar en firestore si es alumno (SIN revelar ni sumar puntuación hasta que el docente publique la revisión)
  if (userDoc.rol === 'alumno') {
    try {
      const examData = {
        claseId: claseIdParam,
        tandaId: currentTanda,
        tandaKey: resolveCanonicalTandaKey(currentTandaKey, currentTanda),
        modo: 'examen',
        fecha: new Date().toISOString(),
        ordenMostrado: currentEjercicios.map(e => e.id),
        respuestas: respuestasCompletas,
        puntuacion: puntosConseguidos,
        puntosMaximos: totalPuntosPosibles,
        puntosOtorgados: false,
        ...(forced ? { cerradoAutomatico: true, motivoCierre: forcedReason } : {})
      };
      await fb.setDoc(fb.doc(db, 'usuarios', user.uid, 'examenes', `examen_${Date.now()}`), examData);
    } catch(e) {
      console.error(e);
      if (!forced) alert('Error guardando el examen: ' + e.message);
    }
  }

  if (btnSubmit) {
    btnSubmit.innerHTML = '<i class="fas fa-lock"></i> Examen Entregado';
    btnSubmit.classList.replace('btn-success', 'btn-secondary');
  }

  // Ocultar puntuación al entregar hasta que el docente pulse el botón de permitir revisión
  showPendingRevisionOverlay(claseIdParam, forced, forcedReason);
  listenForExamRevisionUnlock(claseIdParam);
}
async function loadGremioLeaderboard() {
  const container = document.getElementById('gremio-bars');
  container.innerHTML = '<div class="text-center text-muted"><i class="fas fa-spinner fa-spin"></i> Calculando puntos globales...</div>';
  
  try {
    const claseIds = currentClase?.alumnosIds || [user.uid];
    const allUsers = [];
    
    // Batch queries of 10 for users in the class
    for (let i = 0; i < claseIds.length; i += 10) {
      const chunk = claseIds.slice(i, i + 10);
      const snap = await fb.getDocs(fb.query(fb.collection(db, 'usuarios'), fb.where('__name__', 'in', chunk)));
      snap.forEach(d => allUsers.push({ id: d.id, ...d.data() }));
    }
    
    const scores = {
      'La Orden del JOIN': { icon: '🛡️', pts: 0, color: 'bg-primary', mvp: null },
      'El Cártel del SELECT': { icon: '🗡️', pts: 0, color: 'bg-success', mvp: null },
      'La Hermandad del DROP': { icon: '🧙‍♂️', pts: 0, color: 'bg-danger', mvp: null },
      'Los Ninjas del WHERE': { icon: '🦂', pts: 0, color: 'bg-warning', mvp: null }
    };
    
    let totalGlobalPts = 0;
    
    allUsers.forEach(u => {
      if (u.gremio && scores[u.gremio]) {
        const uPts = u.puntosTotal || 0;
        scores[u.gremio].pts += uPts;
        totalGlobalPts += uPts;
        
        if (!scores[u.gremio].mvp || uPts > scores[u.gremio].mvp.pts) {
          scores[u.gremio].mvp = { name: u.displayName || u.email || 'Anónimo', pts: uPts };
        }
      }
    });
    
    const sorted = Object.entries(scores).sort((a,b) => b[1].pts - a[1].pts);
    
    if (totalGlobalPts === 0) totalGlobalPts = 1; 
    
    container.innerHTML = sorted.map(([name, data], idx) => {
      let gapHtml = '';
      if (idx > 0) {
        const prevData = sorted[idx - 1][1];
        const ptsNeeded = prevData.pts - data.pts + 1; // +1 to surpass
        gapHtml = `<div class="text-danger small mt-1" style="font-size: 0.8rem;"><i class="fas fa-arrow-up"></i> ${ptsNeeded} pts para superar a ${sorted[idx - 1][0]}</div>`;
      }
      
      let mvpHtml = '';
      if (data.mvp) {
        mvpHtml = `<div class="text-muted small mt-1" style="font-size: 0.8rem;"><i class="fas fa-star text-warning"></i> MVP: <strong class="text-light">${data.mvp.name}</strong> (${data.mvp.pts} pts)</div>`;
      }

      return `
      <div class="mb-4 p-3 rounded shadow-sm" style="background: rgba(255,255,255,0.05); border-left: 4px solid var(--bs-${data.color.replace('bg-', '')}); transition: transform 0.2s ease-in-out;">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="fs-5 fw-bold">${idx === 0 && data.pts > 0 ? '👑 ' : ''}${data.icon} <span class="text-light">${name}</span></span>
          <span class="fs-5 fw-bold text-info">${data.pts} <span class="text-secondary fs-6">pts</span></span>
        </div>
        <div class="progress mb-2" style="height: 12px; background: #1e293b; border-radius: 6px;">
          <div class="progress-bar ${data.color} progress-bar-striped ${idx === 0 ? 'progress-bar-animated' : ''}" style="width: ${(data.pts / totalGlobalPts) * 100}%; border-radius: 6px;"></div>
        </div>
        <div class="d-flex justify-content-between">
          ${mvpHtml}
          ${gapHtml}
        </div>
      </div>
      `;
    }).join('') + (userDoc.gremio ? `
      <div class="mt-3 pt-2 border-top border-secondary text-center">
        <a href="gremio.html" class="btn btn-sm btn-warning text-dark fw-bold w-100">
          <i class="fas fa-chess-rook me-2"></i>Entrar en la sede privada de ${userDoc.gremio}
        </a>
      </div>
    ` : '');
  } catch(e) { console.error('Error leaderboard gremios:', e); }
}
window.showGremioModal = async function() {
  const modal = new bootstrap.Modal(document.getElementById('gremio-modal'));
  modal.show();
  
  if (!userDoc.gremio) {
    document.getElementById('gremio-selector').style.display = 'block';
    document.getElementById('gremio-leaderboard').style.display = 'none';
    
    const selectorDiv = document.getElementById('gremio-selector');
    const container = document.getElementById('gremio-cards-container');
    if(container) container.innerHTML = '<div class="col-12 text-center py-4"><i class="fas fa-spinner fa-spin fa-2x text-primary"></i><p class="text-muted mt-2">Cargando facciones...</p></div>';

    try {
      const claseIds = currentClase?.alumnosIds || [user.uid];
      const maxPerGuild = Math.ceil(claseIds.length / 4);
      
      const allUsers = [];
      for (let i = 0; i < claseIds.length; i += 10) {
        const chunk = claseIds.slice(i, i + 10);
        const uSnap = await fb.getDocs(fb.query(fb.collection(db, 'usuarios'), fb.where('__name__', 'in', chunk)));
        uSnap.forEach(d => allUsers.push({ id: d.id, ...d.data() }));
      }
      
      const guildMembers = {
        'La Orden del JOIN': { icon: '🛡️', color: 'primary', members: [] },
        'El Cártel del SELECT': { icon: '🗡️', color: 'success', members: [] },
        'La Hermandad del DROP': { icon: '🧙‍♂️', color: 'danger', members: [] },
        'Los Ninjas del WHERE': { icon: '🦂', color: 'warning', members: [] }
      };

      allUsers.forEach(u => {
        if (claseIds.includes(u.id) && u.gremio && guildMembers[u.gremio]) {
          guildMembers[u.gremio].members.push(u.displayName || u.nombre || u.email || 'Anónimo');
        }
      });

      const container = document.getElementById('gremio-cards-container');
      container.innerHTML = Object.entries(guildMembers).map(([name, data]) => {
        const count = data.members.length;
        const isFull = count >= maxPerGuild;
        
        const memberList = data.members.length > 0 
          ? data.members.map(m => `<li><i class="fas fa-user text-secondary me-2" style="font-size:0.7rem;"></i>${m}</li>`).join('') 
          : `<li class="text-muted fst-italic">Sin miembros aún</li>`;

        return `
        <div class="col-md-6">
          <div class="card bg-dark shadow-sm border-${data.color} h-100" style="border-color: var(--bs-${data.color}) !important; background: rgba(255,255,255,0.02) !important;">
            <div class="card-body d-flex flex-column">
              <h6 class="card-title fw-bold text-${data.color} mb-3 border-bottom border-secondary pb-2">
                ${data.icon} ${name}
                <span class="badge bg-secondary float-end">${count}/${maxPerGuild}</span>
              </h6>
              <ul class="small mb-3 text-light list-unstyled flex-grow-1" style="min-height: 50px;">
                ${memberList}
              </ul>
              <button class="btn btn-outline-${data.color} w-100 fw-bold" 
                onclick="joinGremio('${name}', '${data.icon}')" 
                ${isFull ? 'disabled' : ''}>
                ${isFull ? 'FACCION LLENA' : 'UNIRSE A ESTA FACCIÓN'}
              </button>
            </div>
          </div>
        </div>
        `;
      }).join('');
      
    } catch(e) {
      console.error('Error calculando límites de gremio:', e);
      document.getElementById('gremio-cards-container').innerHTML = '<div class="text-danger">Error al cargar las facciones.</div>';
    }
  } else {
    document.getElementById('gremio-selector').style.display = 'none';
    document.getElementById('gremio-leaderboard').style.display = 'block';
    await loadGremioLeaderboard();
  }
}
window.joinGremio = async function(nombre, icono) {
  try {
    await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), { gremio: nombre, gremioIcono: icono });
    userDoc.gremio = nombre;
    userDoc.gremioIcono = icono;
    document.getElementById('user-gremio-icon').textContent = icono;
    document.getElementById('user-gremio-text').textContent = nombre;
    showToast(icono, `¡Te has unido a ${nombre}!`, 'success');
    
    document.getElementById('gremio-selector').style.display = 'none';
    document.getElementById('gremio-leaderboard').style.display = 'block';
    await loadGremioLeaderboard();
  } catch(e) { console.error('Error al unirse al gremio:', e); }
}
