import { initTaskPage, showToast, isStaffRole, getHomeUrl, getClassUrl } from './auth.js';
import { query, where, onSnapshot, collection } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const { user, userDoc, db, fb } = await initTaskPage();
window.currentBloquesFull = [];
window.currentTestExams = [];
window.userTestSubmissions = new Set();
window.userSubmittedExams = new Set();
window.userSubmittedExamDocs = {};
window.currentClase = null;
let claseRevisionListenerUnsub = null;
const urlParams = new URLSearchParams(window.location.search);
const claseId = urlParams.get('claseId');
const claseNombre = urlParams.get('cName') || 'Clase';

if (!claseId) window.location.href = getHomeUrl(userDoc);
document.getElementById('tanda-clase-nombre').textContent = claseNombre;
document.getElementById('btn-tandas-volver')?.addEventListener('click', () => {
  window.location.href = isStaffRole(userDoc)
    ? getClassUrl(userDoc, claseId, claseNombre)
    : 'clases.html';
});

async function fetchUserSubmittedExams() {
  window.userSubmittedExams.clear();
  window.userSubmittedExamDocs = {};
  try {
    const qExam = fb.query(fb.collection(db, 'usuarios', user.uid, 'examenes'));
    const examSnap = await fb.getDocs(qExam);
    examSnap.forEach(doc => {
      if (doc.id.startsWith('practica_')) return;
      const d = doc.data();
      if (d.tipoRegistro === 'practica' || d.modo === 'practica') return;
      if (d.completados !== undefined && d.total !== undefined && d.puntuacion === undefined) return;
      if (d.claseId && d.claseId !== claseId) return;
      if (d.tandaId) {
        window.userSubmittedExams.add(d.tandaId);
        window.userSubmittedExams.add(d.tandaId.toLowerCase());
        let canonicalKey = d.tandaKey || null;
        const match = d.tandaId.match(/Bloque\s*(\d+)\s*-\s*(.+)/i);
        if (match) {
          const bId = match[1];
          const bd = match[2].trim().toLowerCase();
          canonicalKey = `${bId}:${bd}`;
          window.userSubmittedExams.add(`${bId}:${bd}`);
          window.userSubmittedExams.add(`Bloque ${bId} - ${bd.toUpperCase()}`);
        } else if (d.tandaId.includes(':')) {
          const [bId, bd] = d.tandaId.split(':');
          canonicalKey = `${bId}:${bd.toLowerCase()}`;
          window.userSubmittedExams.add(`${bId}:${bd.toLowerCase()}`);
          window.userSubmittedExams.add(`Bloque ${bId} - ${bd.toUpperCase()}`);
        }
        if (canonicalKey) {
          const prev = window.userSubmittedExamDocs[canonicalKey];
          if (!prev || (d.fecha || '').localeCompare(prev.fecha || '') > 0) {
            window.userSubmittedExamDocs[canonicalKey] = d;
          }
        }
      }
    });
  } catch(e) {
    console.warn("Error cargando exámenes de usuario:", e);
  }

  try {
    const qIntentos = fb.query(fb.collection(db, 'intentos_tandas'), fb.where('uid', '==', user.uid));
    const intentosSnap = await fb.getDocs(qIntentos);
    intentosSnap.forEach(doc => {
      const d = doc.data();
      if (d.modo === 'examen') {
        if (d.tandaId) {
          window.userSubmittedExams.add(d.tandaId);
          window.userSubmittedExams.add(d.tandaId.replace(/^tanda:/, ''));
        }
        if (d.bloque && d.bd) {
          window.userSubmittedExams.add(`${d.bloque}:${d.bd.toLowerCase()}`);
          window.userSubmittedExams.add(`Bloque ${d.bloque} - ${d.bd.toUpperCase()}`);
        }
      }
    });
  } catch(e) {}
}

loadTandas();

async function loadTandas() {
  const container = document.getElementById('tandas-container');

  try {
    const snap = await fb.getDoc(fb.doc(db, 'clases', claseId));
    if (!snap.exists()) {
      container.innerHTML = '<div class="col-12"><div class="alert alert-danger">La clase no existe.</div></div>';
      return;
    }
    
    const clase = snap.data();
    // Aplicar personalizaciones de tareas offline de esta clase si existen
    if (clase.tareasOfflineConfig && window.BLOQUES) {
      window.BLOQUES.forEach(b => {
        const custom = clase.tareasOfflineConfig[b.id];
        if (custom) {
          if (custom.nombre !== undefined) b.nombre = custom.nombre;
          if (custom.desc !== undefined) b.desc = custom.desc;
          if (custom.rubricaDocente !== undefined) b.rubricaDocente = custom.rubricaDocente;
          if (custom.rubricaRaw !== undefined) b.rubricaRaw = custom.rubricaRaw;
        }
      });
    }

    // Migración de tandasIds y tandasModo (legacy) y bloquesActivos
    const tandasModo = clase.tandasModo || {};
    (clase.tandasIds || []).forEach(tId => { if(!tandasModo[tId]) tandasModo[tId] = 'practica'; });
    const bloquesActivos = clase.bloquesActivos || [];

    // Tareas legacy por BD y bloque (modo grid de admin/clase.html)
    // Mostramos si están en tandasModo
    
    const bloquesMap = {};
    if (window.BLOQUES) {
      window.BLOQUES.forEach(b => {
        if (b.tipo === 'ejercicios') {
          let name = b.nombre.replace('Ejercicios: ', '');
          if (name === 'Modelo Físico (DDL)') name = 'DDL';
          if (name === 'Seguridad y Control de Acceso (DCL)') name = 'DCL';
          bloquesMap[b.id] = `RA${b.ra}: ${name}`;
        }
      });
    }
    // Fallback
    if (!bloquesMap[1]) bloquesMap[1] = 'RA3: DDL';
    if (!bloquesMap[2]) bloquesMap[2] = 'RA4: DML Básico';
    if (!bloquesMap[3]) bloquesMap[3] = 'RA4: DML Medio';
    if (!bloquesMap[4]) bloquesMap[4] = 'RA4: DML Difícil';
    if (!bloquesMap[7]) bloquesMap[7] = 'RA3: DCL';

    const validBds = window.EJERCICIOS_DB ? Object.keys(window.EJERCICIOS_DB) : ['arepazo', 'nba', 'alquiler', 'pokemon'];
    const bdIcons = { arepazo: '🍽️', nba: '🏀', alquiler: '🚗', pokemon: '⚡', futbol: '⚽', refugio: '☢️', heroes: '🦸', hogwarts: '🧙', arkham: '🦇', dnd: '🎲', mmorpg: '⚔️', dungeon: '🐉', baloncesto: '🏀', cosmere: '🌌' };
    
    let html = '';
    
    // Primero, todos los bloques activos agrupados por Tema
    const bloquesActivosFull = window.BLOQUES ? window.BLOQUES.filter(b => bloquesActivos.includes(b.id)) : [];
    
    // Inyectar tareas legacy en la lista para que se agrupen por Tema
    for (const b of [1, 2, 3, 4, 5, 6, 7]) {
      validBds.forEach(bd => {
        const tId = `${b}:${bd}`;
        if (tandasModo[tId]) {
          const modo = tandasModo[tId];
          const bloqueRef = window.BLOQUES ? window.BLOQUES.find(bl => bl.id === b) : null;
          
          bloquesActivosFull.push({
            isLegacyTanda: true,
            tId: tId,
            modo: modo,
            bd: bd,
            nombre: bloquesMap[b] || `Bloque ${b}`,
            desc: `Base de datos: <strong>${bd.charAt(0).toUpperCase() + bd.slice(1)}</strong>`,
            temaRef: bloqueRef ? bloqueRef.temaRef : null,
            modulo: bloqueRef ? bloqueRef.modulo : '0372',
            tipo: 'ejercicios_legacy'
          });
        }
      });
    }

    await fetchUserSubmittedExams();
    window.currentBloquesFull = bloquesActivosFull;
    window.currentClase = clase;
    renderAllTandasUI();

    // Escuchar en vivo si el docente publica u oculta la revisión de algún examen
    if (!claseRevisionListenerUnsub) {
      claseRevisionListenerUnsub = onSnapshot(fb.doc(db, 'clases', claseId), async (liveSnap) => {
        if (!liveSnap.exists() || !window.currentClase) return;
        const liveData = liveSnap.data();
        const prevRev = JSON.stringify(window.currentClase.tandasRevision || {});
        const nextRev = JSON.stringify(liveData.tandasRevision || {});
        if (prevRev !== nextRev) {
          window.currentClase.tandasRevision = liveData.tandasRevision || {};
          await fetchUserSubmittedExams();
          renderAllTandasUI();
        }
      }, () => {});
    }

  } catch (e) {

    container.innerHTML = `<div class="col-12"><div class="alert alert-danger">Error: ${e.message}</div></div>`;
  }
}

window._showMyGrades = async function() {
  const modal = new bootstrap.Modal(document.getElementById('modal-my-grades'));
  modal.show();
  
  const container = document.getElementById('my-grades-list');
  container.innerHTML = '<div class="p-4 text-center text-muted"><i class="fas fa-spinner fa-spin"></i> Calculando...</div>';
  
  try {
    // We need the class curriculum and visibility config
    const claseSnap = await fb.getDoc(fb.doc(db, 'clases', claseId));
    if (!claseSnap.exists()) throw new Error("Clase no encontrada");
    const claseData = claseSnap.data();
    const claseModulo = claseData.modulo || '0372';
    
    let curriculum = claseData.curriculum;
    if (!curriculum) {
      const tmplSnap = await fb.getDoc(fb.doc(db, 'usuarios', claseData.docenteId, 'curriculum', 'plantilla'));
      if (tmplSnap.exists()) curriculum = tmplSnap.data();
    }
    if (!curriculum) {
      container.innerHTML = '<div class="p-4 text-center text-muted">Tu profesor aún no ha configurado el currículum.</div>';
      return;
    }
    
    const visSnap = await fb.getDoc(fb.doc(db, 'clases', claseId, 'config', 'visibilidad'));
    const visConfig = visSnap.exists() ? visSnap.data() : {};
    
    // Fetch manual grades
    const manualSnap = await fb.getDoc(fb.doc(db, 'clases', claseId, 'notas', user.uid));
    const manualGrades = manualSnap.exists() ? manualSnap.data() : {};
    
    // Limpiar notas espurias de exámenes web no habilitados en la clase
    Object.keys(manualGrades).forEach(k => {
      if (k.startsWith('tanda:') && k.endsWith(':examen')) {
        const parts = k.split(':');
        const b = parts[1];
        const isExamEnabled = (claseData.examenesActivos || []).includes(k) ||
          Object.entries(claseData.tandasModo || {}).some(([tid, m]) => tid.startsWith(`${b}:`) && m === 'examen');
        if (!isExamEnabled && (manualGrades[k] === 0 || manualGrades[k] === '0')) {
          delete manualGrades[k];
        }
      }
    });
    window.myStudentNotas = manualGrades;
    
    // Fetch tanda grades
    const tandaGrades = {};
    const q = fb.query(fb.collection(db, 'usuarios', user.uid, 'examenes'));
    const querySnapshot = await fb.getDocs(q);
    querySnapshot.forEach(doc => {
      if (doc.id.startsWith('practica_')) return;
      const data = doc.data();
      if (data.tipoRegistro === 'practica' || data.modo === 'practica') return;
      if (data.puntuacion === undefined && data.puntosMaximos === undefined) return;
      if (data.completados !== undefined && data.total !== undefined && data.puntuacion === undefined) return;
      if (data.cerradoAutomatico && (!data.respuestas || Object.keys(data.respuestas).length === 0)) return;
      if (data.claseId && data.claseId !== claseId) return;

      // data.tandaId is "Bloque 101 - AREPAZO"
      const match = data.tandaId?.match(/Bloque (\d+) - (.+)/i);
      if (match) {
        const bId = match[1];
        const bd = match[2].toLowerCase();
        
        // Comprobar si el examen está habilitado en la clase
        const isExamEnabled = (claseData.examenesActivos || []).includes(`tanda:${bId}:examen`) ||
          (claseData.tandasModo || {})[`${bId}:${bd}`] === 'examen';
        if (!isExamEnabled) return;

        // No mostrar ni contabilizar la puntuación al alumno hasta que el docente habilite la revisión
        const revMap = claseData.tandasRevision || {};
        const isRevisionPublished = revMap[`${bId}:${bd}`] === true || revMap[data.tandaId] === true;
        if (!isRevisionPublished) return;

        // Since activeTasks pushes `tanda:{mappedId}` where mappedId is e.g. `tanda:101:arepazo`
        const tId = `tanda:${bId}:${bd}`;
        const notaStr = data.puntosMaximos > 0 ? ((data.puntuacion / data.puntosMaximos) * 10).toFixed(2) : (typeof data.puntuacion === 'number' ? data.puntuacion : null);
        if (notaStr !== null) {
          const nota = parseFloat(notaStr);
          // For student view, we just take the max score they got across modes
          if (!tandaGrades[tId] || nota > tandaGrades[tId]) tandaGrades[tId] = nota;
        }
      }
    });

    // Fetch completed exercises for practice mode
    const userExsSnap = await fb.getDocs(fb.collection(db, 'usuarios', user.uid, 'ejercicios')).catch(e => ({ empty: true, docs: [] }));
    const completedExIds = new Set();
    if (userExsSnap && !userExsSnap.empty) {
      userExsSnap.forEach(d => {
        if (d.data().superado) {
          completedExIds.add(String(d.id));
          completedExIds.add(Number(d.id));
        }
      });
    }

    // Determine active tasks (similar to gradebook)
    const activeTasks = [];
    const currentTandasIds = claseData.tandasIds || [];
    const currentTandasModo = claseData.tandasModo || {};
    currentTandasIds.forEach(tId => {
      const [b, bd] = tId.split(':');
      const modo = currentTandasModo[tId] || 'practica';
      activeTasks.push({ id: `tanda:${tId}`, mappedId: `tanda:${b}:${modo}`, type: 'tanda', b: b, bd: bd, modo: modo });
    });
    
    // Add default web practices for 0372 / 0377 if not already added
    const webPractices = claseModulo === '0377'
      ? [{ b: '7', ra: 3 }]
      : [
          { b: '1', ra: 3 },
          { b: '2', ra: 4 },
          { b: '3', ra: 4 },
          { b: '4', ra: 4 }
        ];
    webPractices.forEach(wp => {
      if (!activeTasks.some(t => t.type === 'tanda' && t.b === wp.b && t.modo === 'practica')) {
        activeTasks.push({
          id: `tanda:${wp.b}:practica`,
          mappedId: `tanda:${wp.b}:practica`,
          type: 'tanda',
          b: wp.b,
          bd: null,
          modo: 'practica'
        });
      }
    });

    // Calculate grades for web practices
    activeTasks.forEach(t => {
      if (t.type === 'tanda' && t.modo === 'practica') {
        const bNum = parseInt(t.b);
        let targetExercises = [];
        if (t.bd) {
          targetExercises = (window.EJERCICIOS || []).filter(e => e.bloque_id === bNum && (e.bd === t.bd || e.tanda === t.bd));
        } else {
          const classBd = (claseData.tandasIds || [])
            .map(tid => tid.split(':'))
            .find(([b]) => b === String(bNum))?.[1];
          if (classBd) {
            targetExercises = (window.EJERCICIOS || []).filter(e => e.bloque_id === bNum && (e.bd === classBd || e.tanda === classBd));
          } else {
            targetExercises = (window.EJERCICIOS || []).filter(e => e.bloque_id === bNum);
          }
        }
        let totalRequired = 15;
        if (t.bd && targetExercises.length > 0) totalRequired = targetExercises.length;

        let completedCount = 0;
        if (t.bd || (claseData.tandasIds || []).some(tid => tid.startsWith(`${bNum}:`))) {
          completedCount = targetExercises.filter(e => completedExIds.has(e.id) || completedExIds.has(String(e.id))).length;
        } else {
          completedCount = targetExercises.filter(e => completedExIds.has(e.id) || completedExIds.has(String(e.id))).length;
        }

        if (completedCount === 0) {
          tandaGrades[t.id] = null;
        } else if (completedCount >= totalRequired) {
          tandaGrades[t.id] = 10;
        } else {
          tandaGrades[t.id] = parseFloat(((completedCount / totalRequired) * 10).toFixed(2));
        }
      }
    });
    
    const currentBloquesActivos = claseData.bloquesActivos || [];
    if (window.BLOQUES) {
      window.BLOQUES.filter(b => b.tipo === 'tarea' && currentBloquesActivos.includes(b.id)).forEach(b => {
        activeTasks.push({ id: `bloque:${b.id}`, mappedId: `bloque:${b.id}`, type: 'offline' });
      });
    }
    
    // Add custom mapped tasks
    if (curriculum && curriculum['0372'] && curriculum['0372'].mapeo) {
      const cMapeo = curriculum['0372'].mapeo;
      const defaultWebMappings = {
        'tanda:1:practica': { ra: '3', crits: ['b', 'c', 'd', 'e', 'h'] },
        'tanda:2:practica': { ra: '4', crits: ['a', 'b'] },
        'tanda:3:practica': { ra: '4', crits: ['c', 'd', 'e'] },
        'tanda:4:practica': { ra: '4', crits: ['f'] }
      };
      for (const [taskId, def] of Object.entries(defaultWebMappings)) {
        let isAlreadyMapped = false;
        for (const ra in cMapeo) {
          for (const crit in cMapeo[ra]) {
            if (cMapeo[ra][crit]?.includes(taskId)) {
              isAlreadyMapped = true;
              break;
            }
          }
          if (isAlreadyMapped) break;
        }
        if (!isAlreadyMapped) {
          if (!cMapeo[def.ra]) cMapeo[def.ra] = {};
          def.crits.forEach(c => {
            if (!cMapeo[def.ra][c]) cMapeo[def.ra][c] = [];
            if (!cMapeo[def.ra][c].includes(taskId)) cMapeo[def.ra][c].push(taskId);
          });
        }
      }
    }

    [claseModulo].forEach(mod => {
      if (curriculum[mod] && curriculum[mod].mapeo) {
        for (const ra in curriculum[mod].mapeo) {
          for (const c in curriculum[mod].mapeo[ra]) {
            curriculum[mod].mapeo[ra][c].forEach(taskId => {
              if (taskId.startsWith('examen:') || taskId.startsWith('custom_')) {
                if (!activeTasks.some(t => t.id === taskId)) {
                  activeTasks.push({ id: taskId, mappedId: taskId, type: 'other' });
                }
              }
            });
          }
        }
      }
    });

    // Add Test Exams
    const activeTestExams = window.currentTestExams || [];
    activeTestExams.forEach(ex => {
       const critSet = new Set();
       (ex.preguntas || []).forEach(p => { if (p.criterio && p.criterio !== 'N/A') critSet.add(p.criterio); });
       activeTasks.push({
         id: `test:${ex.id}`,
         mappedId: `test:${ex.id}`,
         type: 'examen_test_global',
         estado: ex.estado,
         criteriosEvaluados: Array.from(critSet)
       });
    });

    // Fetch test grades for student
    const testCriterioGrades = {};
    const testQ = fb.query(
      fb.collection(db, 'respuestas_test'),
      fb.where('uid', '==', user.uid),
      fb.where('claseId', '==', claseId)
    );
    const testSnap = await fb.getDocs(testQ);
    const bestAttempts = {};
    testSnap.forEach(docSnap => {
      const data = docSnap.data();
      if (!data.entregadoEn || !data.notasCriterios) return;
      if (!bestAttempts[data.examenId] || data.nota > bestAttempts[data.examenId].nota) {
         bestAttempts[data.examenId] = data;
      }
    });
    for (const exId in bestAttempts) {
      const examExists = activeTestExams.some(t => t.id === exId);
      if (!examExists) continue;
      const data = bestAttempts[exId];
      for (const crit in data.notasCriterios) {
        const nota = data.notasCriterios[crit];
        if (nota === null) continue;
        if (!testCriterioGrades[crit]) testCriterioGrades[crit] = [];
        testCriterioGrades[crit].push(nota);
      }
    }
    
    // Compute RAs
    let html = '';
    let globalScore = 0;
    let globalWeightTotal = 0;
    let allRAsPassed = true;
    let evaluatedAnyRA = false;
    const evalRAs = claseData.evalRAs || visConfig.evalRAs || null;
    const isRaEvaluated = (ra) => (!evalRAs || evalRAs.includes(String(ra)));

    // Identify active RAs (like in gradebook)
    const activeRAs = new Set();
      [claseModulo].forEach(mod => {
      if (curriculum[mod] && curriculum[mod].mapeo) {
        for (const ra in curriculum[mod].mapeo) {
          let hasActiveTaskForRA = false;
          for (const crit in curriculum[mod].mapeo[ra]) {
            const mappedTasks = curriculum[mod].mapeo[ra][crit];
            activeTasks.forEach(t => {
              if (mappedTasks.includes(t.mappedId)) {
                activeRAs.add(ra);
              }
            });
          }
        }
      }
    });
    activeTasks.forEach(t => {
       // Si es un test con preguntas asociadas a un RA
       if (t.type === 'examen_test_global' && t.criteriosEvaluados.length > 0) {
          const raHint = t.criteriosEvaluados[0].charAt(0);
          activeRAs.add(raHint);
       }
    });

      [claseModulo].forEach(mod => {
      if (!curriculum[mod]) return;
      
      const pesosGenerales = curriculum[mod].raPesos || curriculum[mod].pesos || {};
      const allModRAs = Object.keys({
        ...(curriculum[mod].raPesos || {}),
        ...(curriculum[mod].critPesos || {})
      }).sort((a,b) => parseInt(a) - parseInt(b));
      
      for (const ra of allModRAs) {
        if (visConfig[`ra_${ra}`] !== true) continue; // Not visible
        
        // Make sure this RA belongs to this module (we check critPesos)
        const critPesos = curriculum[mod].critPesos ? curriculum[mod].critPesos[ra] : null;
        if (!critPesos) continue;
        
        let raPesoGlobal = parseFloat(pesosGenerales[ra]) || 0;
        if (raPesoGlobal === 0) {
          const totalRAsCount = (window.BOJA_DATA && window.BOJA_DATA[mod] && window.BOJA_DATA[mod].ras)
            ? window.BOJA_DATA[mod].ras.length
            : (allModRAs.length || 1);
          raPesoGlobal = 100 / totalRAsCount;
        }
        const raPesoFormatted = Number.isInteger(raPesoGlobal) ? raPesoGlobal : parseFloat(raPesoGlobal.toFixed(1));
        
        let raScore = 0;
        let evaluatedWeightsSum = 0;
        let st_critDetails = {};
        
        for (const crit in critPesos) {
          const critWeight = critPesos[crit] || 0;
          const gradesForCrit = [];
          
          activeTasks.forEach(t => {
            if (curriculum[mod].mapeo && curriculum[mod].mapeo[ra] && curriculum[mod].mapeo[ra][crit] && curriculum[mod].mapeo[ra][crit].includes(t.mappedId)) {
              const manScore = manualGrades[t.id];
              
              if (t.type === 'examen_test_global') {
                if (manScore !== undefined && manScore !== '') {
                  gradesForCrit.push(parseFloat(manScore));
                } else {
                  const testCritId = ra + crit;
                  const testNotas = testCriterioGrades[testCritId] || [];
                  if (testNotas.length > 0) {
                    testNotas.forEach(n => gradesForCrit.push(n));
                  } else if (t.estado === 'cerrado') {
                    gradesForCrit.push(0);
                  }
                }
              } else {
                const autoScore = t.type === 'tanda' ? tandaGrades[t.id] : undefined;
                if (manScore !== undefined && manScore !== '') gradesForCrit.push(parseFloat(manScore));
                else if (autoScore !== undefined && autoScore !== null) gradesForCrit.push(parseFloat(autoScore));
              }
            }
          });
          
          if (gradesForCrit.length > 0) {
            const critAvg = gradesForCrit.reduce((a, b) => a + b, 0) / gradesForCrit.length;
            raScore += critAvg * (critWeight / 100);
            evaluatedWeightsSum += critWeight;
            st_critDetails[crit] = critAvg;
          }
        }
        
        const isIncludedInGlobal = isRaEvaluated(ra);

        let finalRaScore = null;
        if (evaluatedWeightsSum > 0) {
          finalRaScore = (raScore / (evaluatedWeightsSum / 100));
          if (isIncludedInGlobal) {
            globalScore += finalRaScore * (raPesoGlobal / 100);
            globalWeightTotal += raPesoGlobal;
          }
        } else {
          // Fallback
          let sumFallback = 0;
          let countFallback = 0;
          for (const c in st_critDetails) {
            sumFallback += st_critDetails[c];
            countFallback++;
          }
          if (countFallback > 0) {
            finalRaScore = sumFallback / countFallback;
            if (isIncludedInGlobal) {
              globalScore += finalRaScore * (raPesoGlobal / 100);
              globalWeightTotal += raPesoGlobal;
            }
          }
        }
        
        let raTitle = `Resultado de Aprendizaje ${ra}`;
        if (window.BOJA_DATA && window.BOJA_DATA[mod]) {
           const raObj = window.BOJA_DATA[mod].ras.find(r => r.id == ra);
           if (raObj) raTitle = raObj.descripcion;
        }
        
        if (finalRaScore !== null) {
          if (isIncludedInGlobal) {
            evaluatedAnyRA = true;
            const isPassed = finalRaScore >= 5;
            if (!isPassed) allRAsPassed = false;
          }

          const isPassed = finalRaScore >= 5;
          const scoreDisplay = isPassed ? finalRaScore.toFixed(2) : Math.trunc(finalRaScore);
          const badgeClass = isPassed ? 'bg-success' : 'bg-danger';
          const passText = isPassed ? 'Superado' : 'No superado';
          
          html += `
            <div class="list-group-item bg-dark border-secondary p-3">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <div>
                  <div class="fw-bold text-light mb-1"><span class="badge bg-secondary me-2">RA ${ra}</span>${raTitle}${!isIncludedInGlobal ? '<span class="badge bg-secondary bg-opacity-50 text-light border border-secondary ms-2 small fw-normal"><i class="fas fa-clock me-1"></i>En curso (No evaluado en módulo aún)</span>' : ''}</div>
                  <div class="small text-muted d-flex align-items-center gap-2 flex-wrap">
                    <span>Módulo ${mod}</span>
                    <span class="text-secondary">&bull;</span>
                    <span class="badge bg-info bg-opacity-10 text-info border border-info border-opacity-25">
                      <i class="fas fa-percentage me-1"></i>${raPesoFormatted}% de la nota final
                    </span>
                  </div>
                </div>
                <div class="text-end">
                  <div class="fs-5 fw-bold ${isPassed ? 'text-success' : 'text-danger'}">${scoreDisplay}</div>
                  <div class="badge ${badgeClass}">${passText}</div>
                </div>
              </div>
          `;
        } else {
          html += `
            <div class="list-group-item bg-dark border-secondary p-3">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <div>
                  <div class="fw-bold text-light mb-1"><span class="badge bg-secondary me-2">RA ${ra}</span>${raTitle}</div>
                  <div class="small text-muted d-flex align-items-center gap-2 flex-wrap">
                    <span>Módulo ${mod}</span>
                    <span class="text-secondary">&bull;</span>
                    <span class="badge bg-info bg-opacity-10 text-info border border-info border-opacity-25">
                      <i class="fas fa-percentage me-1"></i>${raPesoFormatted}% de la nota final
                    </span>
                  </div>
                </div>
                <div class="text-end">
                  <div class="fs-5 fw-bold text-muted">-</div>
                  <div class="badge bg-secondary">Pendiente de nota</div>
                </div>
              </div>
          `;
        }
          
        // Render visible tasks (aplica a todos los RAs, con o sin nota calculada)
        const visibleTasksHtml = activeTasks.map(t => {
          if (visConfig[t.id] !== true) return '';
          const autoScore = t.type === 'tanda' ? tandaGrades[t.id] : undefined;
          const manScore = manualGrades[t.id];
          let displayScore = '-';
          if (manScore !== undefined && manScore !== '') displayScore = parseFloat(manScore).toFixed(2);
          else if (autoScore !== undefined && autoScore !== null) displayScore = parseFloat(autoScore).toFixed(2);
          
          // Only show tasks that evaluate THIS RA
          let evaluatesThisRa = false;
          if (curriculum[mod].mapeo && curriculum[mod].mapeo[ra]) {
            for (const crit in curriculum[mod].mapeo[ra]) {
              if (curriculum[mod].mapeo[ra][crit].includes(t.mappedId)) evaluatesThisRa = true;
            }
          }
          if (!evaluatesThisRa) return '';
          
          let taskDisplayName = t.id;
          let taskIcon = 'fa-tasks';
          if (t.id.startsWith('tanda:')) {
            const parts = t.id.split(':'); // ['tanda','1','practica'] or ['tanda','1','arepazo']
            const bloqueId = parseInt(parts[1]);
            const bloque = (window.BLOQUES || []).find(b => b.id === bloqueId);
            let bName = bloque ? bloque.nombre : `Bloque ${parts[1]}`;
            if (parts[2] === 'practica') {
              taskDisplayName = `Práctica Web: ${bName}`;
            } else if (parts[2] === 'examen') {
              taskDisplayName = `Examen Web: ${bName}`;
            } else {
              taskDisplayName = `Tanda ${bName} (${parts[2]})`;
            }
            taskIcon = 'fa-laptop-code text-info';
          } else if (t.id.startsWith('bloque:')) {
            const bloqueId = parseInt(t.id.split(':')[1]);
            const bloque = (window.BLOQUES || []).find(b => b.id === bloqueId);
            taskDisplayName = bloque ? bloque.nombre : `Tarea ${t.id.split(':')[1]}`;
            taskIcon = 'fa-file-alt text-secondary';
          } else if (t.id.startsWith('examen:')) {
            const raNum = t.id.split(':')[2];
            taskDisplayName = `Examen RA${raNum}`;
            taskIcon = 'fa-file-signature text-warning';
          } else if (t.id.startsWith('custom_')) {
            const custom = (claseData.curriculum?.customTasks || []).find(x => x.id === t.id);
            if (custom) taskDisplayName = custom.nombre;
          } else if (t.type === 'examen_test_global') {
            const testExam = (window.currentTestExams || []).find(x => `test:${x.id}` === t.id);
            if (testExam) {
              taskDisplayName = `Test: ${testExam.titulo}`;
              taskIcon = 'fa-list-check text-info';
            }
          }

          let rubricaBtn = '';
          if (t.id.startsWith('bloque:')) {
            const bId = parseInt(t.id.split(':')[1]);
            const bloque = (window.BLOQUES || []).find(b => b.id === bId);
            if (bloque && bloque.rubricaDocente) {
              rubricaBtn = `<button class="btn btn-sm btn-outline-info ms-2 py-0 px-2" style="font-size:0.75rem" onclick="window._openStudentRubricaModal('${t.id}')" title="Ver rúbrica evaluada"><i class="fas fa-clipboard-check me-1"></i>Rúbrica</button>`;
            }
          }

          return `
            <div class="d-flex justify-content-between align-items-center small py-1 border-top border-secondary mt-1">
              <span class="text-secondary"><i class="fas ${taskIcon} me-1"></i> ${taskDisplayName} ${rubricaBtn}</span>
              <span class="text-light fw-bold">${displayScore}</span>
            </div>
          `;
        }).join('');
          
        html += visibleTasksHtml + `</div>`;
      }
    });
    
    // --- Tareas visibles sin criterios asignados (no cuentan para la nota) ---
    const noCountHtmlParts = [];
    activeTasks.forEach(t => {
      if (visConfig[t.id] !== true) return; // no visible

      // Comprobar si esta tarea tiene criterios en algún módulo y RA
      let hasCriteria = false;
        [claseModulo].forEach(mod => {
        if (!curriculum[mod] || !curriculum[mod].mapeo) return;
        for (const ra in curriculum[mod].mapeo) {
          for (const crit in curriculum[mod].mapeo[ra]) {
            if (curriculum[mod].mapeo[ra][crit].includes(t.mappedId || t.id)) {
              hasCriteria = true;
            }
          }
        }
      });
      if (hasCriteria) return; // ya aparece en algún RA

      // Calcular nota a mostrar
      const autoScore = t.type === 'tanda' ? tandaGrades[t.id] : undefined;
      const manScore = manualGrades[t.id];
      let displayScore = '-';
      if (manScore !== undefined && manScore !== '') displayScore = parseFloat(manScore).toFixed(2);
      else if (autoScore !== undefined && autoScore !== null) displayScore = parseFloat(autoScore).toFixed(2);

      // Nombre de la tarea
      let taskDisplayName = t.id;
      let taskIcon = 'fa-tasks';
      if (t.id.startsWith('tanda:')) {
        const parts = t.id.split(':');
        const bloque = (window.BLOQUES || []).find(b => b.id === parseInt(parts[1]));
        let bName = bloque ? bloque.nombre : `Bloque ${parts[1]}`;
        if (parts[2] === 'practica') {
          taskDisplayName = `Práctica Web: ${bName}`;
        } else if (parts[2] === 'examen') {
          taskDisplayName = `Examen Web: ${bName}`;
        } else {
          taskDisplayName = `Tanda ${bName} (${parts[2]})`;
        }
        taskIcon = 'fa-laptop-code text-info';
      } else if (t.id.startsWith('bloque:')) {
        const bloque = (window.BLOQUES || []).find(b => b.id === parseInt(t.id.split(':')[1]));
        taskDisplayName = bloque ? bloque.nombre : `Tarea ${t.id.split(':')[1]}`;
        taskIcon = 'fa-file-alt';
      } else if (t.id.startsWith('examen:')) {
        taskDisplayName = `Examen RA${t.id.split(':')[2]}`;
        taskIcon = 'fa-file-signature';
      } else if (t.id.startsWith('custom_')) {
        const custom = (claseData.curriculum?.customTasks || []).find(x => x.id === t.id);
        if (custom) taskDisplayName = custom.nombre;
      } else if (t.type === 'examen_test_global') {
        const testExam = (window.currentTestExams || []).find(x => `test:${x.id}` === t.id);
        if (testExam) { taskDisplayName = testExam.titulo; taskIcon = 'fa-list-check'; }
      }

      let rubricaBtn = '';
      if (t.id.startsWith('bloque:')) {
        const bId = parseInt(t.id.split(':')[1]);
        const bloque = (window.BLOQUES || []).find(b => b.id === bId);
        if (bloque && bloque.rubricaDocente) {
          rubricaBtn = `<button class="btn btn-sm btn-outline-info ms-2 py-0 px-2" style="font-size:0.75rem" onclick="window._openStudentRubricaModal('${t.id}')" title="Ver rúbrica evaluada"><i class="fas fa-clipboard-check me-1"></i>Rúbrica</button>`;
        }
      }

      noCountHtmlParts.push(`
        <div class="d-flex justify-content-between align-items-center small py-1 border-top border-secondary mt-1">
          <span class="text-muted"><i class="fas ${taskIcon} me-1"></i> ${taskDisplayName} ${rubricaBtn}</span>
          <span class="text-muted fw-bold">${displayScore}</span>
        </div>
      `);
    });

    if (noCountHtmlParts.length > 0) {
      html += `
        <div class="list-group-item bg-dark border-secondary p-3 opacity-75">
          <div class="d-flex align-items-center gap-2 mb-2">
            <i class="fas fa-eye-slash text-muted"></i>
            <span class="small fw-bold text-muted">No cuentan para la nota</span>
            <span class="badge bg-secondary ms-1" title="Estas actividades son visibles pero no tienen criterios de evaluación asignados (p.ej. simulacros).">
              <i class="fas fa-info-circle me-1"></i>Sin criterios asignados
            </span>
          </div>
          ${noCountHtmlParts.join('')}
        </div>
      `;
    }

    if (html === '') {
      container.innerHTML = '<div class="p-4 text-center text-muted">Tu docente aún no ha publicado ninguna calificación de RA para ti.</div>';

    } else {
      let globalHtml = '';
      if (evaluatedAnyRA && globalWeightTotal > 0) {
        if (visConfig['global'] === true) {
          const finalGlobal = (globalScore / (globalWeightTotal / 100));
          let globalDisplay = '-';
          let globalClass = 'text-warning';
          let globalLabel = 'Evaluación en Curso';
          
          if (allRAsPassed) {
            globalDisplay = finalGlobal.toFixed(2);
            globalClass = 'text-success';
            globalLabel = evalRAs ? `Media Global (${evalRAs.length} RAs evaluados)` : 'Media Global (Aprobado)';
          } else {
            globalDisplay = 'Suspenso';
            globalClass = 'text-danger';
            globalLabel = evalRAs ? `Módulo Suspenso (${evalRAs.length} RAs evaluados)` : 'Módulo Suspenso (Requiere RAs)';
          }
          
          globalHtml = `
            <div class="list-group-item bg-secondary bg-opacity-10 border-secondary p-3 mt-3 rounded-bottom border-top-0 border-bottom-0 border-start-0 border-end-0">
              <div class="d-flex justify-content-between align-items-center">
                <div>
                  <div class="fw-bold text-info">${globalLabel}</div>
                  <div class="small text-muted">Todos los RAs deben estar superados</div>
                </div>
                <div class="text-end">
                  <div class="fs-4 fw-bold ${globalClass}">${globalDisplay}</div>
                </div>
              </div>
            </div>
          `;
        } else {
          globalHtml = `
            <div class="list-group-item bg-secondary bg-opacity-10 border-secondary p-3 mt-3 rounded-bottom border-top-0 border-bottom-0 border-start-0 border-end-0">
              <div class="d-flex justify-content-between align-items-center">
                <div>
                  <div class="fw-bold text-info">Nota Final del Módulo</div>
                  <div class="small text-muted">El docente publicará la nota final cuando termine la evaluación.</div>
                </div>
                <div class="text-end">
                  <div class="fs-4 fw-bold text-muted"><i class="fas fa-lock" style="font-size: 1.2rem;"></i></div>
                </div>
              </div>
            </div>
          `;
        }
      }
      container.innerHTML = html + globalHtml;
    }
    
  } catch(e) {
    console.error(e);
    container.innerHTML = `<div class="p-4 text-center text-danger">Error al cargar notas: ${e.message}</div>`;
  }
};

// Fetch Active Test Exams
function loadActiveTestExams() {
  const targetClaseId = claseId || userDoc?.claseId;
  if (!targetClaseId) return;

  const exQuery = query(
    collection(db, "examenes_test"), 
    where("claseId", "==", targetClaseId),
  );

  onSnapshot(exQuery, (snap) => {
    let exams = [];
    if (!snap.empty) {
      snap.forEach(docSnap => {
        const d = docSnap.data();
        if (d.estado !== "oculto") {
          exams.push({ id: docSnap.id, ...d });
        }
      });
    }
    window.currentTestExams = exams;
    
    // Fetch submissions to know if the user already took the exams
    import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js").then(module => {
      const { query, collection, where, getDocs } = module;
      const subQuery = query(collection(db, "respuestas_test"), where("uid", "==", user.uid), where("claseId", "==", targetClaseId));
      getDocs(subQuery).then(async subSnap => {
        window.userTestSubmissions.clear();
        subSnap.forEach(s => {
          const d = s.data();
          if (d.entregadoEn || d.entregado || d.examenId) {
            window.userTestSubmissions.add(d.examenId);
          }
        });
        
        try {
          const { doc, getDoc } = module;
          const visSnap = await getDoc(doc(db, 'clases', targetClaseId, 'config', 'visibilidad'));
          window.visConfig = visSnap.exists() ? visSnap.data() : {};
          if (user && user.uid) {
            const notasSnap = await getDoc(doc(db, 'clases', targetClaseId, 'notas', user.uid));
            window.myStudentNotas = notasSnap.exists() ? notasSnap.data() : {};
          }
        } catch(err) {
          console.error("Error loading visibility config or student notas", err);
          window.visConfig = {};
          window.myStudentNotas = {};
        }

        if (window.userSubmittedExams.size === 0) {
          await fetchUserSubmittedExams();
        }
        
        renderAllTandasUI();
      }).catch(e => {
        console.error("Error cargando entregas de tests", e);
        renderAllTandasUI(); // render anyway
      });
    });
  });
}
// Run it after auth is ready
loadActiveTestExams();

function renderAllTandasUI() {
  const container = document.getElementById('tandas-container');
  if (!container || !window.currentClase) return;
  const clase = window.currentClase;
  
  let html = '';
  const groups = {};
  
  const getFriendlyTopicName = (temaStr, isRepasoGroup = false) => {
    const numMatch = temaStr.match(/Tema\s+(\d+)/i);
    const raMatch = temaStr.match(/RA\s*(\d+)/i);
    const isSegundo = clase.modulo === '0377';
    
    let numStr = null;
    if (numMatch) numStr = numMatch[1];
    else if (raMatch) numStr = raMatch[1];
    else return temaStr;
    
    const effectiveIsSegundo = isRepasoGroup ? false : isSegundo;
    let result = '';
    
    if (!effectiveIsSegundo) {
      if (numStr === '1') result = 'U1: Introducción a los SGBD';
      else if (numStr === '2') result = 'U2: Diseño Lógico y Conceptual';
      else if (numStr === '3') result = 'U3: Modelo Físico de Datos (DDL)';
      else if (numStr === '4') result = 'U4: Consultas en SQL (DML)';
      else if (numStr === '5') result = 'U5: Programación y Modificación de Datos';
      else result = `U${numStr}: Bases de Datos`;
    } else {
      if (numStr === '1') result = 'U1: Instalación de SGBD';
      else if (numStr === '2') result = 'U2: Configuración y Arquitectura';
      else if (numStr === '3') result = 'U3: Seguridad y Control de Acceso';
      else if (numStr === '4') result = 'U4: Automatización Avanzada';
      else if (numStr === '5') result = 'U5: Optimización de Rendimiento';
      else if (numStr === '6') result = 'U6: Alta Disponibilidad';
      else result = `U${numStr}: Administración SGBD`;
    }
    return isRepasoGroup ? `REPASO - ${result}` : result;
  };

  if (window.currentBloquesFull) {
    window.currentBloquesFull.forEach(bloque => {
      let groupName = 'Otros';
      let isRepasoGroup = false;
      if (clase.modulo && bloque.modulo && clase.modulo !== bloque.modulo) {
        isRepasoGroup = true;
      }
      
      let baseNombre = bloque.nombre || '';

      const match = baseNombre.match(/^(Tema\s+\d+|RA\s*\d+)/i);
      if (match) {
        groupName = match[1];
      } else if (bloque.temaRef) {
        const temaBloque = window.BLOQUES ? window.BLOQUES.find(b => b.id === bloque.temaRef) : null;
        if (temaBloque) {
           let refNombre = temaBloque.nombre || '';
           const m2 = refNombre.match(/^(Tema\s+\d+|RA\s*\d+)/i);
           if (m2) groupName = m2[1];
        }
      } else if (bloque.tipo === 'tarea' && baseNombre.toLowerCase().includes('tarea')) {
        groupName = 'Tareas Prácticas';
      }
      
      const friendlyName = getFriendlyTopicName(groupName, isRepasoGroup);
      if (!groups[friendlyName]) groups[friendlyName] = [];
      bloque.isRepasoBlock = isRepasoGroup;
      groups[friendlyName].push(bloque);
    });
  }

  if (window.currentTestExams) {
    window.currentTestExams.forEach(ex => {
      let groupName = 'Exámenes';
      let isRepasoGroup = false;
      
      let titulo = ex.titulo || '';
      if (titulo.toUpperCase().startsWith('REPASO_')) {
        isRepasoGroup = true;
      }

      if (ex.preguntas && ex.preguntas.length > 0 && ex.preguntas[0].ra) {
        groupName = `RA ${ex.preguntas[0].ra}`;
      } else {
        const titleMatch = titulo.match(/(RA\s*\d+|Tema\s*\d+)/i);
        if (titleMatch) groupName = titleMatch[1];
      }
      const friendlyName = getFriendlyTopicName(groupName, isRepasoGroup);
      if (!groups[friendlyName]) groups[friendlyName] = [];
      groups[friendlyName].push({ isNewTestExam: true, isRepasoBlock: isRepasoGroup, ...ex });
    });
  }

  // Inject Official Exams
  const visConfig = window.visConfig || {};
  if (clase.examenesActivos) {
    clase.examenesActivos.forEach(exId => {
      if (exId.startsWith('examen:')) {
        const [_, mod, ra] = exId.split(':');
        let groupName = `RA ${ra}`;
        const friendlyName = getFriendlyTopicName(groupName, false);
        if (!groups[friendlyName]) groups[friendlyName] = [];
        
        const fecha = (clase.examenesFechas && clase.examenesFechas[exId]) ? clase.examenesFechas[exId] : null;
        groups[friendlyName].push({
          isOfficialExam: true,
          id: exId,
          nombre: `Examen RA${ra}`,
          fecha: fecha,
          ra: ra,
          gradePublished: visConfig[exId] === true
        });
      }
    });
  }

  const groupKeys = Object.keys(groups).sort((a, b) => {
    const isRepasoA = a.startsWith('REPASO');
    const isRepasoB = b.startsWith('REPASO');
    if (isRepasoA && !isRepasoB) return 1;
    if (!isRepasoA && isRepasoB) return -1;

    if (a === 'Otros') return 1;
    if (b === 'Otros') return -1;
    if (a === 'Tareas Prácticas') return 1;
    if (b === 'Tareas Prácticas') return -1;
    if (a === 'Exámenes') return 1;
    if (b === 'Exámenes') return -1;
    const numA = parseInt(a.replace(/[^\d]/g, '')) || 0;
    const numB = parseInt(b.replace(/[^\d]/g, '')) || 0;
    return numA - numB;
  });

  if (groupKeys.length > 0) {
    html = `
      <div class="col-12 d-flex justify-content-end mb-3 gap-2">
        <button class="btn btn-sm btn-outline-secondary" onclick="document.querySelectorAll('.group-collapse').forEach(el => bootstrap.Collapse.getOrCreateInstance(el, {toggle: false}).show())">
          <i class="fas fa-expand-alt me-1"></i>Expandir todos
        </button>
        <button class="btn btn-sm btn-outline-secondary" onclick="document.querySelectorAll('.group-collapse').forEach(el => bootstrap.Collapse.getOrCreateInstance(el, {toggle: false}).hide())">
          <i class="fas fa-compress-alt me-1"></i>Comprimir todos
        </button>
      </div>
    ` + html;
  }

  // Actualizar botón discreto "Juegos" en la barra de navegación superior
  const activos = clase.juegosActivos || {};
  const enabledGamesCount = ['whoiswho_n1', 'sql_arcade', 'query_fighter', 'gta_sql', 'poke_sql', 'mine_sql', 'fifa_sql', 'oca_sql', 'archers_nand'].filter(k => activos[k] === true).length;
  const navJuegosBtn = document.getElementById('btn-nav-juegos');
  const navJuegosCount = document.getElementById('nav-juegos-count');
  if (navJuegosBtn) {
    const isStaff = ['docente', 'admin'].includes(userDoc?.rol);
    if (enabledGamesCount > 0 || isStaff) {
      navJuegosBtn.href = `juegos.html?claseId=${encodeURIComponent(claseId)}&cName=${encodeURIComponent(claseNombre)}`;
      navJuegosBtn.classList.remove('d-none');
      if (navJuegosCount) {
        navJuegosCount.textContent = enabledGamesCount;
        navJuegosCount.classList.toggle('d-none', enabledGamesCount === 0);
      }
    } else {
      navJuegosBtn.classList.add('d-none');
    }
  }

  // Identificar la última unidad didáctica con contenidos para que sea la única abierta por defecto
  let lastActiveUnitIndex = -1;
  for (let i = groupKeys.length - 1; i >= 0; i--) {
    const k = groupKeys[i];
    if (/^U\d+/i.test(k) && groups[k] && groups[k].length > 0) {
      lastActiveUnitIndex = i;
      break;
    }
  }
  if (lastActiveUnitIndex === -1) {
    for (let i = groupKeys.length - 1; i >= 0; i--) {
      const k = groupKeys[i];
      if (groups[k] && groups[k].length > 0) {
        lastActiveUnitIndex = i;
        break;
      }
    }
  }

  groupKeys.forEach((groupName, idx) => {
    const groupIsRepaso = groupName.startsWith('REPASO');
    const headerTitleClass = groupIsRepaso ? 'text-warning' : 'text-white';
    const collapseId = `collapse-group-${idx}`;
    const isOpen = (idx === lastActiveUnitIndex);
    
    html += `<div class="col-12 mt-4 mb-3">
               <h5 class="${headerTitleClass} border-bottom border-secondary pb-2 cursor-pointer d-flex justify-content-between align-items-center" data-bs-toggle="collapse" data-bs-target="#${collapseId}" style="cursor: pointer; user-select: none;">
                 <span><i class="fas fa-layer-group text-primary me-2"></i>${groupName}</span>
                 <i class="fas ${isOpen ? 'fa-chevron-down' : 'fa-chevron-right'} chevron-icon text-muted small"></i>
               </h5>
               <div id="${collapseId}" class="collapse ${isOpen ? 'show' : ''} group-collapse">
                 <div class="list-group list-group-flush w-100">`;
               
    groups[groupName].forEach(bloque => {
      if (bloque.isNewTestExam) {
        const isClosed = bloque.estado === 'cerrado';
        const hasSubmitted = window.userTestSubmissions.has(bloque.id);
        
        let cardClass = 'bg-dark border-warning border-start border-4 mb-2 rounded p-3';
        let iconClass = 'fa-exclamation-triangle text-warning';
        let btnText = 'Comenzar Examen';
        let btnClass = 'btn-dark';
        let badge = '<span class="badge bg-danger blink" style="font-size:0.7rem">Activo</span>';
        let btnDisabled = '';
        let titleColor = 'text-warning';

        if (isClosed) {
           cardClass = 'bg-dark border-secondary border-start border-4 mb-2 rounded p-3 text-light';
           iconClass = 'fa-lock text-secondary';
           badge = '<span class="badge bg-secondary" style="font-size:0.7rem">Cerrado</span>';
           titleColor = 'text-light';
           if (hasSubmitted) {
             btnText = 'Ver Resultados';
             btnClass = 'btn-outline-info';
           } else {
             btnText = 'No Entregado (0)';
             btnClass = 'btn-outline-danger';
             btnDisabled = 'disabled';
           }
        } else if (hasSubmitted) {
           cardClass = 'bg-dark border-success border-start border-4 mb-2 rounded p-3';
           iconClass = 'fa-check-circle text-success';
           badge = '<span class="badge bg-success" style="font-size:0.7rem">Entregado</span>';
           titleColor = 'text-success';
           btnText = 'Examen ya entregado';
           btnClass = 'btn-outline-success';
           btnDisabled = 'disabled';
        }
        
        let actionHtml = '';
        if (hasSubmitted && !isClosed) {
          actionHtml = `
            <span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-50 py-2 px-3 fw-semibold">
              <i class="fas fa-check-circle me-1"></i>Examen ya entregado
            </span>
          `;
        } else if (isClosed && hasSubmitted) {
          actionHtml = `
            <span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-50 py-2 px-3 fw-semibold">
              <i class="fas fa-check-circle me-1"></i>Examen ya entregado
            </span>
            <button class="btn btn-sm ${btnClass} text-nowrap" ${btnDisabled} onclick="window.location.href='examen.html?id=${bloque.id}'">
              <i class="fas fa-eye me-1"></i> ${btnText}
            </button>
          `;
        } else {
          actionHtml = `
            <button class="btn btn-sm ${btnClass} text-nowrap" ${btnDisabled} onclick="window.location.href='examen.html?id=${bloque.id}'">
              <i class="fas ${hasSubmitted ? 'fa-check' : 'fa-eye'} me-1"></i> ${btnText}
            </button>
          `;
        }

        html += `
          <div class="list-group-item d-flex flex-column flex-md-row justify-content-between align-items-md-center ${cardClass}" style="transition: all 0.2s;">
            <div class="flex-grow-1 pe-3 mb-3 mb-md-0">
              <div class="d-flex align-items-center gap-2 mb-1">
                <i class="fas ${iconClass} me-1 d-none d-md-inline"></i>
                ${badge}
                <h6 class="mb-0 ${titleColor}">${bloque.titulo}</h6>
              </div>
              <div class="text-muted small ms-md-4">Preguntas: <strong>${bloque.preguntas ? bloque.preguntas.length : 0}</strong> &nbsp;|&nbsp; Tiempo: <strong>${bloque.tiempoMinutos} min</strong></div>
            </div>
            <div class="d-flex align-items-center gap-2">
              ${actionHtml}
            </div>
          </div>
        `;
        return;
      }
      
      if (bloque.isOfficialExam) {
        const titleColor = 'text-warning';
        const cardClass = 'bg-dark border-warning border-start border-4 mb-2 rounded p-3 text-light';
        const badge = '<span class="badge bg-warning text-dark" style="font-size:0.7rem">Examen</span>';
        const iconClass = 'fa-file-signature text-warning';
        const fechaHtml = bloque.fecha ? `<div class="text-muted small ms-md-4"><i class="fas fa-calendar-alt me-1"></i>${new Date(bloque.fecha).toLocaleString()}</div>` : '';
        
        let buttonHtml = '';
        if (bloque.gradePublished) {
          buttonHtml = `
            <button class="btn btn-sm btn-warning text-nowrap fw-bold" onclick="window._showMyGrades()">
              <i class="fas fa-star me-1"></i> Ver Nota
            </button>
          `;
        } else {
          buttonHtml = `
            <button class="btn btn-sm btn-outline-warning text-nowrap disabled">
              <i class="fas fa-chalkboard-teacher me-1"></i> Presencial / Entregable
            </button>
          `;
        }

        html += `
          <div class="list-group-item d-flex flex-column flex-md-row justify-content-between align-items-md-center ${cardClass}" style="transition: all 0.2s;">
            <div class="flex-grow-1 pe-3 mb-3 mb-md-0">
              <div class="d-flex align-items-center gap-2 mb-1">
                <i class="fas ${iconClass} me-1 d-none d-md-inline"></i>
                ${badge}
                <h6 class="mb-0 ${titleColor}">${bloque.nombre}</h6>
              </div>
              ${fechaHtml}
            </div>
            <div class="d-flex align-items-center gap-2">
              ${buttonHtml}
            </div>
          </div>
        `;
        return;
      }

      const isTheory = bloque.tipo === 'teoria';
      const isTask = bloque.tipo === 'tarea';
      const isRepasoBlock = bloque.isRepasoBlock;
      
      let btnClass, btnText, iconClass, badgeClass, badgeText, borderColor;
      let linkHref = `teoria.html?bloqueId=${bloque.id}&claseId=${claseId}`;
      let namePrefixHtml = '';
      
      let isSubmittedExam = false;
      let isExamRevisionPublished = false;
      let submittedExamScoreBadge = '';
      if (bloque.isLegacyTanda) {
        const isExamen = bloque.modo === 'examen';
        const [bId, bd] = (bloque.tId || '').split(':');
        const tandaName = `Bloque ${bId} - ${(bd || '').toUpperCase()}`;
        isSubmittedExam = isExamen && (
          window.userSubmittedExams.has(bloque.tId) ||
          window.userSubmittedExams.has(tandaName) ||
          window.userSubmittedExams.has((bloque.tId || '').toLowerCase()) ||
          window.userSubmittedExams.has(tandaName.toLowerCase())
        );

        const revMap = clase.tandasRevision || {};
        isExamRevisionPublished = Boolean(
          revMap[bloque.tId] === true ||
          revMap[tandaName] === true ||
          revMap[(bloque.tId || '').toLowerCase()] === true
        );

        if (isSubmittedExam && isExamRevisionPublished) {
          const examDoc = window.userSubmittedExamDocs?.[(bloque.tId || '').toLowerCase()];
          if (examDoc && examDoc.puntosMaximos > 0 && examDoc.puntuacion !== undefined) {
            const notaVal = (examDoc.puntuacion / examDoc.puntosMaximos) * 10;
            const badgeTone = notaVal >= 5 ? 'bg-success' : 'bg-danger';
            submittedExamScoreBadge = `<span class="badge ${badgeTone} py-2 px-3 fw-bold">Nota: ${notaVal.toFixed(2)} / 10</span>`;
          }
        }

        if (isSubmittedExam) {
          btnClass = 'btn-outline-success';
          btnText = 'Examen ya entregado';
          iconClass = 'fa-check-circle text-success';
          badgeClass = 'bg-success';
          badgeText = 'ENTREGADO';
          borderColor = 'border-success';
        } else {
          btnClass = isExamen ? 'btn-danger' : 'btn-success';
          btnText = isExamen ? 'Iniciar' : 'Practicar';
          iconClass = isExamen ? 'fa-stopwatch text-danger' : 'fa-dumbbell text-success';
          badgeClass = isExamen ? 'bg-danger' : 'bg-success';
          badgeText = bloque.modo.toUpperCase();
          borderColor = isExamen ? 'border-danger' : 'border-success';
        }
        linkHref = `ejercicio.html?tandaId=${bloque.tId}&claseId=${claseId}&modo=${bloque.modo}`;
        namePrefixHtml = `<span style="font-size:1.1rem" class="d-none d-md-inline me-2">${{ arepazo: '🍽️', nba: '🏀', alquiler: '🚗', pokemon: '⚡', futbol: '⚽', refugio: '☢️', heroes: '🦸', hogwarts: '🧙', arkham: '🦇', dnd: '🎲', mmorpg: '⚔️', dungeon: '🐉', baloncesto: '🏀', cosmere: '🌌' }[bloque.bd] || '🗄️'}</span>`;
      } else if (isTheory) {
        btnClass = 'btn-outline-info';
        btnText = 'Ver Teoría';
        iconClass = 'fa-book-open text-info';
        badgeClass = 'bg-info';
        badgeText = 'Teoría';
        borderColor = 'border-info';
      } else if (isTask) {
        btnClass = 'btn-outline-warning';
        btnText = 'Ver Instrucciones';
        iconClass = 'fa-clipboard-list text-warning';
        badgeClass = 'bg-warning text-dark';
        badgeText = 'Tarea Offline';
        borderColor = 'border-warning';
      } else { // ejercicios
        btnClass = 'btn-primary text-dark fw-bold';
        btnText = 'Practicar';
        iconClass = 'fa-laptop-code text-primary';
        badgeClass = 'bg-primary';
        badgeText = 'Ejercicios';
        borderColor = 'border-primary';
        linkHref = `ejercicio.html?bloqueId=${bloque.id}&claseId=${claseId}&modo=practica`;
      }

      if (isRepasoBlock) {
        badgeClass = 'bg-warning text-dark';
        borderColor = 'border-warning';
      }

      const bgClass = isRepasoBlock ? 'bg-black' : 'bg-dark';
      const textClass = isRepasoBlock ? 'text-warning' : 'text-white';
      const opacityStyle = isRepasoBlock ? 'opacity: 0.85; font-size: 0.95rem;' : '';

      html += `
        <div class="list-group-item ${bgClass} border-secondary border-start border-4 ${borderColor} mb-2 rounded d-flex flex-column flex-md-row justify-content-between align-items-md-center p-3" style="transition: all 0.2s; ${opacityStyle}">
          <div class="flex-grow-1 pe-3 mb-3 mb-md-0">
            <div class="d-flex align-items-center gap-2 mb-1">
              ${namePrefixHtml}
              <i class="fas ${iconClass} me-1 d-none d-md-inline"></i>
              ${isRepasoBlock ? '<span class="badge bg-secondary text-light" style="font-size:0.6rem">REPASO</span>' : ''}
              <span class="badge ${badgeClass}" style="font-size:0.7rem">${badgeText}</span>
              <h6 class="mb-0 ${textClass}">${bloque.nombre}</h6>
            </div>
            <div class="text-muted small ms-md-4">${bloque.desc || ''}</div>
          </div>
          <div class="d-flex align-items-center gap-2 flex-wrap">
            ${isSubmittedExam ? `
              <span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-50 py-2 px-3 fw-semibold">
                <i class="fas fa-check-circle me-1"></i>Examen ya entregado
              </span>
              ${isExamRevisionPublished ? `
                ${submittedExamScoreBadge}
                <button class="btn btn-sm btn-info text-dark fw-bold text-nowrap" onclick="window.location.href='${linkHref}'" title="Ver puntuación y revisión del examen">
                  <i class="fas fa-eye me-1"></i> Ver Revisión
                </button>
              ` : `
                <span class="badge bg-secondary bg-opacity-50 text-light border border-secondary py-2 px-3" title="Tu docente aún no ha habilitado la revisión y publicación de notas">
                  <i class="fas fa-eye-slash me-1"></i> Revisión pendiente
                </span>
              `}
            ` : `
              ${isTask && visConfig['bloque:' + bloque.id] === true && window.myStudentNotas && window.myStudentNotas['bloque:' + bloque.id] !== undefined ? `
                <span class="badge bg-info bg-opacity-10 text-info border border-info border-opacity-25 py-2 px-3 fw-bold">
                  Nota: ${parseFloat(window.myStudentNotas['bloque:' + bloque.id]).toFixed(2)} / 10
                </span>
                ${bloque.rubricaDocente ? `
                  <button class="btn btn-sm btn-outline-info text-nowrap" onclick="window._openStudentRubricaModal('bloque:${bloque.id}')">
                    <i class="fas fa-clipboard-check me-1"></i> Ver Rúbrica
                  </button>
                ` : ''}
              ` : ''}
              <button class="btn btn-sm ${btnClass} text-nowrap" onclick="window.location.href='${linkHref}'">
                <i class="fas ${bloque.isLegacyTanda && bloque.modo === 'examen' ? 'fa-play' : 'fa-eye'} me-1"></i> ${btnText}
              </button>
            `}
          </div>
        </div>
      `;
    });
    
    html += `</div></div></div>`;
  });

  if (!html) {
    html = '<div class="col-12"><div class="empty-state"><div class="icon">📭</div><h5>No hay tareas</h5><p>Tu profesor no ha asignado ninguna tarea ni temario para esta clase todavía.</p></div></div>';
  }
  container.innerHTML = html;

  // Sincronizar iconos chevron con eventos de collapse
  container.querySelectorAll('.group-collapse').forEach(collapseEl => {
    collapseEl.addEventListener('show.bs.collapse', () => {
      const chevron = collapseEl.parentElement.querySelector('.chevron-icon');
      if (chevron) {
        chevron.classList.remove('fa-chevron-right');
        chevron.classList.add('fa-chevron-down');
      }
    });
    collapseEl.addEventListener('hide.bs.collapse', () => {
      const chevron = collapseEl.parentElement.querySelector('.chevron-icon');
      if (chevron) {
        chevron.classList.remove('fa-chevron-down');
        chevron.classList.add('fa-chevron-right');
      }
    });
  });
}

window._openStudentRubricaModal = function(taskId) {
  const bId = parseInt(taskId.split(':')[1]);
  const bDef = (window.BLOQUES || []).find(b => b.id === bId);
  if (!bDef) return;

  const clase = window.currentClase;
  let rubricaDocente = bDef.rubricaDocente;
  let nombreTarea = bDef.nombre;
  if (clase && clase.tareasOfflineConfig && clase.tareasOfflineConfig[bId]) {
    const custom = clase.tareasOfflineConfig[bId];
    if (custom.rubricaDocente !== undefined) rubricaDocente = custom.rubricaDocente;
    if (custom.nombre !== undefined) nombreTarea = custom.nombre;
  }
  if (!rubricaDocente || rubricaDocente.length === 0) return;

  const titleEl = document.getElementById('student-rubrica-tarea-nombre');
  if (titleEl) titleEl.innerText = nombreTarea;

  const notas = window.myStudentNotas || {};
  const studentGrade = notas[taskId] !== undefined ? notas[taskId] : null;
  const studentBreakdown = (notas._rubricas && notas._rubricas[taskId]) ? notas._rubricas[taskId] : null;

  const totalBadge = document.getElementById('student-rubrica-total-badge');
  if (totalBadge) {
    if (studentGrade !== null) {
      const gNum = parseFloat(studentGrade);
      totalBadge.innerText = `${gNum.toFixed(2)} / 10 pts`;
      totalBadge.className = gNum >= 9 ? 'badge fs-5 bg-success px-3 py-2' : gNum >= 5 ? 'badge fs-5 bg-primary px-3 py-2' : 'badge fs-5 bg-danger px-3 py-2';
    } else {
      totalBadge.innerText = 'Sin calificar';
      totalBadge.className = 'badge fs-5 bg-secondary px-3 py-2';
    }
  }

  const container = document.getElementById('student-rubrica-body');
  if (!container) return;

  const isStructured = Array.isArray(rubricaDocente) && typeof rubricaDocente[0] === 'object';
  let html = '';

  if (isStructured) {
    let lastBloque = null;
    rubricaDocente.forEach((c, idx) => {
      if (c.bloque && c.bloque !== lastBloque) {
        html += `
          <div class="bg-primary bg-opacity-25 text-info fw-bold px-3 py-2 rounded mt-3 mb-2 border border-primary border-opacity-25 d-flex justify-content-between align-items-center">
            <span><i class="fas fa-layer-group me-2"></i>${c.bloque}</span>
          </div>
        `;
        lastBloque = c.bloque;
      }
      
      const cod = c.codigo || `C${idx + 1}`;
      const savedPt = studentBreakdown ? (studentBreakdown[idx] ?? null) : null;
      
      let nivelesCardsHtml = '';
      if (c.niveles && c.niveles.length > 0) {
        nivelesCardsHtml = `
          <div class="row row-cols-1 row-cols-md-4 g-2 mt-2">
            ${c.niveles.map(n => {
              const isSelected = (savedPt !== null) && (Math.abs(n.pts - savedPt) < 0.001);
              let badgeColor = 'bg-secondary';
              const nl = n.nombre.toLowerCase();
              if (nl.includes('mal')) badgeColor = 'bg-danger';
              else if (nl.includes('reg')) badgeColor = 'bg-warning text-dark';
              else if (nl.includes('muy') || nl.includes('excel')) badgeColor = 'bg-success';
              else if (nl.includes('bien') || nl.includes('logrado')) badgeColor = 'bg-info text-dark';
              
              const activeClass = isSelected ? 'selected' : 'border-secondary bg-opacity-10';
              
              return `
                <div class="col">
                  <div class="p-2 rounded border bg-dark rubrica-level-card ${activeClass} h-100" style="font-size: 0.85rem;">
                    <div class="d-flex justify-content-between align-items-center mb-1">
                      <div class="d-flex align-items-center gap-1">
                        <span class="badge ${badgeColor}">${n.nombre}</span>
                        <span class="rubrica-check-badge"><i class="fas fa-check-circle me-1"></i>Obtenido</span>
                      </div>
                      <span class="fw-bold text-light">${Number(n.pts).toFixed(2)} pts</span>
                    </div>
                    <div class="text-light opacity-75 small" style="font-size: 0.8rem; line-height: 1.3;">
                      ${n.desc || '—'}
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      }
      
      html += `
        <div class="card bg-dark bg-opacity-25 border-secondary mb-3 p-3">
          <div class="d-flex justify-content-between align-items-start">
            <div>
              <span class="badge bg-secondary me-2">${cod}</span>
              <strong class="text-light">${c.criterio}</strong>
              ${c.orientacion ? `<div class="text-muted small mt-1 fst-italic"><i class="fas fa-info-circle me-1"></i>${c.orientacion}</div>` : ''}
            </div>
            <div class="d-flex align-items-center gap-2">
              ${savedPt !== null ? `<span class="badge bg-dark border border-secondary text-warning fs-6">${Number(savedPt).toFixed(2)} pts</span>` : ''}
              <span class="badge bg-secondary opacity-75 small">máx ${Number(c.maxPts).toFixed(2)}</span>
            </div>
          </div>
          ${nivelesCardsHtml}
        </div>
      `;
    });
  } else {
    html = `
      <ul class="list-group list-group-flush bg-transparent">
        ${rubricaDocente.map(r => `<li class="list-group-item bg-dark border-secondary text-light"><i class="fas fa-check-circle text-info me-2"></i>${r}</li>`).join('')}
      </ul>
    `;
  }

  container.innerHTML = html;
  const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-student-rubrica'));
  modal.show();
};
