import { initAdminPage, showAdminToast } from './shared.js';

let db, fb;
let currentClase = null;
let currentCurriculum = null;
let activeTasks = []; // list of { id, label, type, ra, maxScore }
let students = []; // list of { uid, name, email }
let manualGrades = {}; // uid -> { taskId: score }
let tandaGrades = {}; // uid -> { taskId: score }
let testCriterioGrades = {}; // uid -> { criterio: [nota1, nota2, ...] } (de exámenes test online)
let visibilityConfig = {};
let examenesActivos = []; // "RA1": true, "tanda:1:arepazo": true
let collapsedRAs = new Set(); // Conjunto de números de RA plegados horizontalmente
let studentSortBy = localStorage.getItem('gradebook_student_sort') || 'apellidos'; // 'apellidos' | 'nombre'
let evalRAs = null; // null (todos los RAs) o Array de strings ['1', '2', ...]

function getStudentSortKeys(st) {
  let apellidos = (st.apellidos || '').trim();
  let nombre = (st.nombre || '').trim();
  if (!apellidos && nombre.includes(',')) {
    const parts = nombre.split(',');
    apellidos = parts[0].trim();
    nombre = parts.slice(1).join(',').trim();
  }
  return { apellidos, nombre };
}

function getStudentFullName(st) {
  const { apellidos, nombre } = getStudentSortKeys(st);
  if (apellidos && nombre) return `${apellidos}, ${nombre}`;
  return apellidos || nombre || st.email || 'Sin Nombre';
}

function getStudentDisplayNameHtml(st) {
  const { apellidos, nombre } = getStudentSortKeys(st);
  const icon = st.gremioIcono ? `<span title="${st.gremio || 'Gremio'}" class="me-1">${st.gremioIcono}</span>` : '';
  if (studentSortBy === 'apellidos') {
    if (apellidos && nombre) {
      return `${icon}<span class="text-info fw-bold">${apellidos}</span>, <span class="text-light">${nombre}</span>`;
    }
    return `${icon}<span class="text-info fw-bold">${apellidos || nombre || st.email || 'Sin Nombre'}</span>`;
  } else {
    if (apellidos && nombre) {
      return `${icon}<span class="text-info fw-bold">${nombre}</span> <span class="text-light fw-normal">${apellidos}</span>`;
    }
    return `${icon}<span class="text-info fw-bold">${nombre || apellidos || st.email || 'Sin Nombre'}</span>`;
  }
}

function sortStudentsList() {
  students.sort((a, b) => {
    const keyA = getStudentSortKeys(a);
    const keyB = getStudentSortKeys(b);
    if (studentSortBy === 'apellidos') {
      const apA = (keyA.apellidos || keyA.nombre || a.email || '').trim();
      const apB = (keyB.apellidos || keyB.nombre || b.email || '').trim();
      const cmp = apA.localeCompare(apB, 'es', { sensitivity: 'base' });
      if (cmp !== 0) return cmp;
      return (keyA.nombre || '').localeCompare((keyB.nombre || ''), 'es', { sensitivity: 'base' });
    } else {
      const nomA = (keyA.nombre || keyA.apellidos || a.email || '').trim();
      const nomB = (keyB.nombre || keyB.apellidos || b.email || '').trim();
      const cmp = nomA.localeCompare(nomB, 'es', { sensitivity: 'base' });
      if (cmp !== 0) return cmp;
      return (keyA.apellidos || '').localeCompare((keyB.apellidos || ''), 'es', { sensitivity: 'base' });
    }
  });
}

function setStudentSort(type) {
  if (type !== 'apellidos' && type !== 'nombre') return;
  studentSortBy = type;
  try {
    localStorage.setItem('gradebook_student_sort', type);
  } catch (e) {}
  sortStudentsList();
  renderGradebookTasks();
  renderGradebookRAs();
}

window._setStudentSort = setStudentSort;
window._toggleStudentSort = () => {
  setStudentSort(studentSortBy === 'apellidos' ? 'nombre' : 'apellidos');
};
window.sortStudentsList = sortStudentsList;

function getTestExamenTema(ex) {
  if (ex.tema && !isNaN(parseInt(ex.tema))) return parseInt(ex.tema);
  if (ex.ra && !isNaN(parseInt(ex.ra))) return parseInt(ex.ra);
  
  if (Array.isArray(ex.preguntas) && ex.preguntas.length > 0) {
    const counts = {};
    ex.preguntas.forEach(p => {
      const t = parseInt(p.ra || p.tema);
      if (!isNaN(t) && t >= 1 && t <= 6) {
        counts[t] = (counts[t] || 0) + 1;
      }
    });
    let bestTema = null;
    let maxCount = 0;
    for (const t in counts) {
      if (counts[t] > maxCount) {
        maxCount = counts[t];
        bestTema = parseInt(t);
      }
    }
    if (bestTema) return bestTema;
  }
  
  const match = (ex.titulo || '').match(/(?:Tema|RA|T)\s*(\d+)/i);
  if (match) {
    const t = parseInt(match[1]);
    if (!isNaN(t) && t >= 1 && t <= 6) return t;
  }
  
  return 1;
}

export async function initGradebook(claseActual, curriculum, currentTandasIds, currentTandasModo, currentBloquesActivos, currentExamenesActivos = []) {
  const admin = await initAdminPage();
  db = admin.db;
  fb = admin.fb;
  currentClase = claseActual;
  currentCurriculum = curriculum;
  examenesActivos = currentExamenesActivos;
  evalRAs = null;
  if (currentClase?.evalRAs && Array.isArray(currentClase.evalRAs)) {
    evalRAs = currentClase.evalRAs.map(String);
  } else if (currentClase?.id) {
    try {
      const local = localStorage.getItem(`gradebook_eval_ras_${currentClase.id}`);
      if (local) evalRAs = JSON.parse(local);
    } catch (e) {}
  }

  // 1. Identify active tasks
  activeTasks = [];
  
  // A) Tandas Interactivas (1..6 para 0372 y bloque 7 DCL para 0377)
  currentTandasIds.forEach(tId => {
    // tId is "b:bd" e.g. "1:arepazo" or "7:arepazo"
    const [b, bd] = tId.split(':');
    if (currentClase?.modulo === '0377' && b !== '7') return;
    if (currentClase?.modulo !== '0377' && b === '7') return;
    const modo = currentTandasModo[tId] || 'practica';
    const mappedId = `tanda:${b}:${modo}`;
    
    let bLabel = '';
    if (b==='1') bLabel = 'DDL (Creación Tablas)';
    if (b==='2') bLabel = 'DML Básico';
    if (b==='3') bLabel = 'DML Medio';
    if (b==='4') bLabel = 'DML Difícil';
    if (b==='5') bLabel = 'Modificación (DML)';
    if (b==='6') bLabel = 'Programación';
    if (b==='7') bLabel = 'DCL (Seguridad y Control de Acceso)';

    activeTasks.push({
      id: `tanda:${tId}`, // Unique ID for this specific run
      mappedId: mappedId, // ID used in curriculum mapping
      label: `Tanda ${bLabel} (${bd}) [${modo}]`,
      type: 'tanda',
      b: b,
      bd: bd,
      modo: modo,
      raHint: (b === '1' || b === '7' ? 3 : (b === '5' || b === '6' ? 5 : 4))
    });
  });

  // B) Tareas Offline
  if (window.BLOQUES) {
    window.BLOQUES.filter(b => b.tipo === 'tarea' && currentBloquesActivos.includes(b.id)).forEach(b => {
      activeTasks.push({
        id: `bloque:${b.id}`,
        mappedId: `bloque:${b.id}`,
        label: `Tarea: ${b.nombre}`,
        type: 'offline'
      });
    });
  }

  // C) Custom Tasks / Exámenes Oficiales / Exámenes Test / Prácticas Mapeadas
  const allMapped = new Set();
  if (curriculum) {
    const mod = currentClase?.modulo || '0372';

    // Asignar mapeo curricular por defecto a las 4 prácticas web si no están mapeadas en 0372
    if (curriculum['0372'] && curriculum['0372'].mapeo) {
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

    const targetMods = [mod];
    targetMods.forEach(m => {
      if (curriculum[m] && curriculum[m].mapeo) {
        for (const ra in curriculum[m].mapeo) {
          for (const c in curriculum[m].mapeo[ra]) {
            (curriculum[m].mapeo[ra][c] || []).forEach(t => allMapped.add(t));
          }
        }
      }
    });
    
    allMapped.forEach(taskId => {
      if (taskId.startsWith('tanda:')) {
        const parts = taskId.split(':');
        if (parts.length >= 3) {
          const b = parts[1];
          const modo = parts[2] === 'examen' ? 'examen' : 'practica';
          let bLabel = '';
          if (b==='1') bLabel = 'DDL (Modelo Físico)';
          if (b==='2') bLabel = 'DML Básico';
          if (b==='3') bLabel = 'DML Medio';
          if (b==='4') bLabel = 'DML Difícil';
          if (b==='5') bLabel = 'Modificación (DML)';
          if (b==='6') bLabel = 'Programación SQL';
          if (b==='7') bLabel = 'DCL (Seguridad y Control de Acceso)';

          if (!activeTasks.some(t => t.id === taskId || (t.type === 'tanda' && t.b === b && t.modo === modo))) {
            activeTasks.push({
              id: taskId,
              mappedId: `tanda:${b}:${modo}`,
              label: modo === 'examen' ? `Examen Web: ${bLabel}` : `Práctica Web: ${bLabel}`,
              type: 'tanda',
              b: b,
              bd: null,
              modo: modo,
              raHint: (b === '1' || b === '7' ? 3 : (b === '5' || b === '6' ? 5 : 4))
            });
          }
        }
      }
      if (taskId.startsWith('examen:')) {
        const [_, mod, ra] = taskId.split(':');
        activeTasks.push({
          id: taskId,
          mappedId: taskId,
          label: `Examen Oficial RA${ra}`,
          type: 'examen',
          raHint: parseInt(ra)
        });
      }
      if (taskId.startsWith('test:')) {
        const parts = taskId.split(':');
        if (parts.length === 3) {
          const [_, mod, tema] = parts;
          activeTasks.push({
            id: taskId,
            mappedId: taskId,
            label: `Examen Test Tema ${tema}`,
            type: 'test_tema',
            tema: parseInt(tema),
            mod: mod,
            raHint: parseInt(tema)
          });
        }
      }
      if (taskId.startsWith('custom_')) {
        const custom = (curriculum.customTasks || []).find(t => t.id === taskId);
        activeTasks.push({
          id: taskId,
          mappedId: taskId,
          label: custom ? custom.nombre : taskId,
          type: 'custom'
        });
      }
    });
  }

  // Asegurar que las prácticas clave en la web estén presentes para 0372 y 0377
  const webPractices = currentClase?.modulo === '0377'
    ? [
        { b: '7', label: 'Práctica Web: DCL (Seguridad y Control de Acceso)', ra: 3 }
      ]
    : [
        { b: '1', label: 'Práctica Web: DDL (Modelo Físico)', ra: 3 },
        { b: '2', label: 'Práctica Web: DML Básico', ra: 4 },
        { b: '3', label: 'Práctica Web: DML Medio', ra: 4 },
        { b: '4', label: 'Práctica Web: DML Difícil', ra: 4 }
      ];
  webPractices.forEach(wp => {
    if (!activeTasks.some(t => t.type === 'tanda' && t.b === wp.b && t.modo === 'practica')) {
      activeTasks.push({
        id: `tanda:${wp.b}:practica`,
        mappedId: `tanda:${wp.b}:practica`,
        label: wp.label,
        type: 'tanda',
        b: wp.b,
        bd: null,
        modo: 'practica',
        raHint: wp.ra
      });
    }
  });

  // D) Exámenes Test Activos (creados específicamente para esta clase)
  // Agrupados por tema (1 a 6) para calcular una única nota por tema mediante media aritmética
  window.classTestsByTema = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  window.classTestExams = [];
  try {
    const qTest = fb.query(fb.collection(db, 'examenes_test'), fb.where('claseId', '==', currentClase.id));
    const testSnap = await fb.getDocs(qTest);
    testSnap.forEach(snap => {
      const ex = snap.data();
      const exId = snap.id;
      const tema = getTestExamenTema(ex);
      const item = { id: exId, tema, ...ex };
      window.classTestExams.push(item);
      if (window.classTestsByTema[tema]) {
        window.classTestsByTema[tema].push(item);
      }
    });
  } catch (e) {
    console.error("Error loading test exams in gradebook:", e);
  }

  // Si hay exámenes test de un tema en esta clase o mapeados en el currículum, asegurar que el slot unificado existe en activeTasks
  const modActual = currentClase?.modulo || '0372';
  for (let tema = 1; tema <= 6; tema++) {
    const testTaskId = `test:${modActual}:${tema}`;
    const isMapped = allMapped.has(testTaskId);
    const hasExamsInClass = (window.classTestsByTema[tema] && window.classTestsByTema[tema].length > 0);
    if (isMapped || hasExamsInClass) {
      if (!activeTasks.some(t => t.id === testTaskId)) {
        activeTasks.push({
          id: testTaskId,
          mappedId: testTaskId,
          label: `Examen Test Tema ${tema}`,
          type: 'test_tema',
          tema: tema,
          mod: modActual,
          raHint: tema
        });
      }
    }
  }

  // 2. Fetch students
  students = [];
  const registradosIds = currentClase.alumnosIds || [];
  for (const uid of registradosIds) {
    const snap = await fb.getDoc(fb.doc(db, 'usuarios', uid));
    if (snap.exists()) {
      students.push({ uid, ...snap.data() });
    }
  }

  // Ordenar alumnos por orden alfabético según studentSortBy
  sortStudentsList();

  window.students = students;
  window.manualGrades = manualGrades;
  window.rubricaBreakdowns = rubricaBreakdowns;
  window.renderGradebookTasks = renderGradebookTasks;
  window.renderGradebookRAs = renderGradebookRAs;

  // 3. Fetch Grades
  await fetchGrades();
  
  // 4. Render
  renderGradebookTasks();
  renderGradebookRAs();
  
  // Attach event listeners
  window._toggleGradebookView = toggleGradebookView;
  window._saveGrades = saveGrades;
}

async function fetchGrades() {
  manualGrades = {};
  tandaGrades = {};
  testCriterioGrades = {};
  visibilityConfig = {};
  if (!window.tandaProgress) window.tandaProgress = {};

  try {
    // Cargar datos de todos los alumnos en paralelo
    await Promise.all(students.map(async st => {
      tandaGrades[st.uid] = {};
      window.tandaProgress[st.uid] = {};
      testCriterioGrades[st.uid] = {};
      if (typeof window.testTemaGrades === 'undefined') window.testTemaGrades = {};
      if (typeof window.testGradesGlobal === 'undefined') window.testGradesGlobal = {};
      if (typeof window.testGradesCrit === 'undefined') window.testGradesCrit = {};
      window.testTemaGrades[st.uid] = {};
      window.testGradesGlobal[st.uid] = {};
      window.testGradesCrit[st.uid] = {};

      let manSnap, exsSnap, examsSnap, intentosSnap, testSnap;
      try {
        [manSnap, exsSnap, examsSnap, intentosSnap, testSnap] = await Promise.all([
          fb.getDoc(fb.doc(db, 'clases', currentClase.id, 'notas', st.uid)),
          fb.getDocs(fb.collection(db, 'usuarios', st.uid, 'ejercicios')).catch(e => ({ empty: true, docs: [] })),
          fb.getDocs(fb.collection(db, 'usuarios', st.uid, 'examenes')).catch(e => ({ empty: true, docs: [] })),
          fb.getDocs(fb.query(fb.collection(db, 'intentos_tandas'), fb.where('uid', '==', st.uid))).catch(e => ({ empty: true, docs: [] })),
          fb.getDocs(fb.query(fb.collection(db, 'respuestas_test'), fb.where('uid', '==', st.uid), fb.where('claseId', '==', currentClase.id))).catch(e => ({ empty: true, docs: [] }))
        ]);
      } catch (err) {
        console.warn(`Error fetching subcollections for student ${st.uid}:`, err);
        return;
      }

      // 1. Notas manuales y desglose de rúbricas
      if (manSnap && manSnap.exists()) {
        const data = manSnap.data();
        manualGrades[st.uid] = data;
        if (data && data._rubricas) {
          if (!rubricaBreakdowns[st.uid]) rubricaBreakdowns[st.uid] = {};
          Object.assign(rubricaBreakdowns[st.uid], data._rubricas);
        }
      } else {
        manualGrades[st.uid] = {};
      }

      // 2. Ejercicios superados en la web
      const completedExIds = new Set();
      if (exsSnap && !exsSnap.empty) {
        exsSnap.forEach(docSnap => {
          const d = docSnap.data();
          if (d.superado) {
            completedExIds.add(String(docSnap.id));
            completedExIds.add(Number(docSnap.id));
          }
        });
      }

      // 3. Exámenes entregados e Intentos Tandas
      const studentExams = [];
      if (examsSnap && !examsSnap.empty) {
        examsSnap.forEach(d => studentExams.push({ id: d.id, ...d.data() }));
      }
      const studentIntentos = [];
      if (intentosSnap && !intentosSnap.empty) {
        intentosSnap.forEach(d => studentIntentos.push(d.data()));
      }

      // 4. Calcular notas de tareas tipo tanda / prácticas web
      activeTasks.forEach(t => {
        if (t.type !== 'tanda') return;

        const bNum = parseInt(t.b);
        if (t.modo === 'practica') {
          let targetExercises = [];
          if (t.bd) {
            targetExercises = (window.EJERCICIOS || []).filter(e => e.bloque_id === bNum && (e.bd === t.bd || e.tanda === t.bd));
          } else {
            const classBd = (currentClase?.tandasIds || [])
              .map(tid => tid.split(':'))
              .find(([b]) => b === String(bNum))?.[1];

            if (classBd) {
              targetExercises = (window.EJERCICIOS || []).filter(e => e.bloque_id === bNum && (e.bd === classBd || e.tanda === classBd));
            } else {
              targetExercises = (window.EJERCICIOS || []).filter(e => e.bloque_id === bNum);
            }
          }

          let totalRequired = 15;
          if (t.bd && targetExercises.length > 0) {
            totalRequired = targetExercises.length;
          }

          let completedCount = 0;
          if (t.bd || (currentClase?.tandasIds || []).some(tid => tid.startsWith(`${bNum}:`))) {
            completedCount = targetExercises.filter(e => completedExIds.has(e.id) || completedExIds.has(String(e.id))).length;
          } else {
            completedCount = targetExercises.filter(e => completedExIds.has(e.id) || completedExIds.has(String(e.id))).length;
          }

          window.tandaProgress[st.uid][t.id] = {
            completados: completedCount,
            total: totalRequired
          };

          // Requisito solicitado: 10 si ha completado el ejercicio, nada si no lo ha empezado
          if (completedCount === 0) {
            tandaGrades[st.uid][t.id] = null; // Nada si no lo ha empezado (no penaliza en la media)
          } else if (completedCount >= totalRequired) {
            tandaGrades[st.uid][t.id] = 10;
          } else {
            // Nota proporcional si ha completado parte de la práctica
            tandaGrades[st.uid][t.id] = parseFloat(((completedCount / totalRequired) * 10).toFixed(2));
          }
        } else {
          // Modo examen
          let bestScore = null;
          const isExamEnabled = (currentClase?.examenesActivos || []).includes(t.id) ||
            (currentClase?.examenesActivos || []).includes(t.mappedId) ||
            Object.entries(currentClase?.tandasModo || {}).some(([tid, m]) => tid.startsWith(`${t.b}:`) && m === 'examen');

          if (isExamEnabled) {
            studentIntentos.forEach(att => {
              if (att.modo === 'examen' && String(att.bloque) === String(t.b) && (t.bd ? att.bd === t.bd : true)) {
                if (att.nota !== undefined && att.nota !== null) {
                  if (bestScore === null || att.nota > bestScore) bestScore = att.nota;
                }
              }
            });
            studentExams.forEach(ex => {
              if (ex.id?.startsWith('practica_') || ex.tipoRegistro === 'practica' || ex.modo === 'practica') return;
              if (ex.puntuacion === undefined && ex.puntosMaximos === undefined) return;
              if (ex.completados !== undefined && ex.total !== undefined && ex.puntuacion === undefined) return;
              if (ex.cerradoAutomatico && (!ex.respuestas || Object.keys(ex.respuestas).length === 0)) return;
              if (ex.claseId && currentClase?.id && ex.claseId !== currentClase.id) return;

              const match = ex.tandaId?.match(/Bloque\s*(\d+)\s*-\s*(.+)/i);
              let bMatch = null, bdMatch = null;
              if (match) {
                bMatch = match[1];
                bdMatch = match[2].trim().toLowerCase();
              } else if (ex.tandaId?.includes(':')) {
                const parts = ex.tandaId.split(':');
                bMatch = parts[0];
                bdMatch = parts[1]?.toLowerCase();
              }
              if (bMatch === String(t.b) && (t.bd ? bdMatch === t.bd?.toLowerCase() : true)) {
                const score = ex.puntosMaximos > 0 ? (ex.puntuacion / ex.puntosMaximos) * 10 : (typeof ex.puntuacion === 'number' ? ex.puntuacion : null);
                if (score !== null && (bestScore === null || score > bestScore)) bestScore = parseFloat(score.toFixed(2));
              }
            });
          }
          tandaGrades[st.uid][t.id] = bestScore;

          // Limpiar de manualGrades cualquier 0 espurio generado por sincronización previa si el examen no está habilitado
          if (!isExamEnabled && manualGrades[st.uid] && (manualGrades[st.uid][t.id] === 0 || manualGrades[st.uid][t.id] === '0')) {
            delete manualGrades[st.uid][t.id];
          }
        }
      });

      // 5. Exámenes test
      if (testSnap && !testSnap.empty) {
        const bestAttempts = {};
        testSnap.forEach(docSnap => {
          const data = docSnap.data();
          if (!data.entregadoEn) return;
          if (!bestAttempts[data.examenId] || (data.nota !== undefined && data.nota > (bestAttempts[data.examenId].nota || 0))) {
            bestAttempts[data.examenId] = data;
          }
        });

        const modActual = currentClase?.modulo || '0372';
        for (let tema = 1; tema <= 6; tema++) {
          const examsInTema = window.classTestsByTema?.[tema] || [];
          const scores = [];
          examsInTema.forEach(ex => {
            const att = bestAttempts[ex.id];
            if (att && att.nota !== undefined && att.nota !== null) {
              scores.push(att.nota);
            }
          });
          const testTaskId = `test:${modActual}:${tema}`;
          if (scores.length > 0) {
            const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
            window.testTemaGrades[st.uid][testTaskId] = avg;
          }
        }

        for (const exId in bestAttempts) {
          const data = bestAttempts[exId];
          window.testGradesGlobal[st.uid][`test:${data.examenId}`] = data.nota;
          if (data.notasCriterios) {
            for (const crit in data.notasCriterios) {
              const nota = data.notasCriterios[crit];
              if (nota === null) continue;
              window.testGradesCrit[st.uid][`test:${data.examenId}:${crit}`] = nota;
              if (!testCriterioGrades[st.uid][crit]) testCriterioGrades[st.uid][crit] = [];
              testCriterioGrades[st.uid][crit].push(nota);
            }
          }
        }
      }
    }));

    // Fetch visibility config
    const visSnap = await fb.getDoc(fb.doc(db, 'clases', currentClase.id, 'config', 'visibilidad'));
    if (visSnap.exists()) {
      visibilityConfig = visSnap.data();
      if (visibilityConfig.evalRAs && Array.isArray(visibilityConfig.evalRAs)) {
        evalRAs = visibilityConfig.evalRAs.map(String);
      }
    }
    if (currentClase?.evalRAs && Array.isArray(currentClase.evalRAs)) {
      evalRAs = currentClase.evalRAs.map(String);
    }
  } catch (e) {
    console.error("Error fetching grades", e);
  }
}

let entryMode = 'student'; // 'student' or 'task'
let selectedTaskId = null;

function getTaskWeightInRA(task, raId, currentCurriculum, activeTasks, tasksByRA) {
  if (!currentCurriculum) return 0;

  let mod = '0372';
  if (currentCurriculum['0377']?.critPesos?.[raId] || currentCurriculum['0377']?.mapeo?.[raId]) {
    mod = '0377';
  } else if (currentCurriculum['0372']?.critPesos?.[raId] || currentCurriculum['0372']?.mapeo?.[raId]) {
    mod = '0372';
  }

  const modData = currentCurriculum[mod];
  if (!modData || !modData.mapeo || !modData.mapeo[raId]) {
    const countInRa = (tasksByRA && tasksByRA[raId]) ? tasksByRA[raId].length : 0;
    if (countInRa > 0) return Math.round((100 / countInRa) * 10) / 10;
    return 0;
  }

  const mapeoRa = modData.mapeo[raId]; // crit -> [mappedTaskIds]
  const critPesos = modData.critPesos?.[raId] || {};

  const allCritKeys = Object.keys(mapeoRa);
  if (allCritKeys.length === 0) {
    const countInRa = (tasksByRA && tasksByRA[raId]) ? tasksByRA[raId].length : 0;
    if (countInRa > 0) return Math.round((100 / countInRa) * 10) / 10;
    return 0;
  }

  let hasConfiguredCritPesos = false;
  for (const c in critPesos) {
    if (parseFloat(critPesos[c]) > 0) {
      hasConfiguredCritPesos = true;
      break;
    }
  }

  let taskWeightSum = 0;
  let totalEvaluatedCritWeights = 0;

  allCritKeys.forEach(crit => {
    const mappedTaskIds = mapeoRa[crit] || [];
    const activeTasksForCrit = activeTasks.filter(at => mappedTaskIds.includes(at.mappedId));
    if (activeTasksForCrit.length === 0) return;

    let critWeight = 0;
    if (hasConfiguredCritPesos) {
      critWeight = parseFloat(critPesos[crit]) || 0;
    } else {
      critWeight = 100 / allCritKeys.length;
    }

    totalEvaluatedCritWeights += critWeight;

    const isThisTaskEvaluatingCrit = activeTasksForCrit.some(at => at.id === task.id || at.mappedId === task.mappedId);
    if (isThisTaskEvaluatingCrit) {
      taskWeightSum += (critWeight / activeTasksForCrit.length);
    }
  });

  if (totalEvaluatedCritWeights > 0) {
    const normalizedPct = (taskWeightSum / totalEvaluatedCritWeights) * 100;
    const rounded = Math.round(normalizedPct * 10) / 10;
    return (rounded % 1 === 0) ? rounded : rounded.toFixed(1);
  }

  const countInRa = (tasksByRA && tasksByRA[raId]) ? tasksByRA[raId].length : 0;
  if (countInRa > 0) return Math.round((100 / countInRa) * 10) / 10;
  return 0;
}

function getRaWeightInModule(raId, currentCurriculum, currentClase) {
  if (!currentCurriculum) return 0;
  const mod = currentClase?.modulo || (currentCurriculum['0377']?.raPesos?.[raId] !== undefined ? '0377' : '0372');
  const modData = currentCurriculum[mod];
  if (!modData || !modData.raPesos) return 0;
  const peso = parseFloat(modData.raPesos[raId]);
  return isNaN(peso) ? 0 : peso;
}

function syncCurrentInputsToMemory() {
  const inputs = document.querySelectorAll('.grade-input');
  inputs.forEach(inp => {
    const val = inp.value.trim();
    const uid = inp.dataset.uid;
    const tid = inp.dataset.tid;
    const isManual = inp.dataset.isManual === 'true' || inp.classList.contains('border-warning');
    const isOffline = inp.dataset.taskType === 'offline';
    if (uid && tid) {
      if (!manualGrades[uid]) manualGrades[uid] = {};
      if (isManual || isOffline) {
        if (val !== '') {
          manualGrades[uid][tid] = parseFloat(val);
        } else {
          delete manualGrades[uid][tid];
        }
      } else {
        if (val === '') {
          delete manualGrades[uid][tid];
        }
      }
    }
  });
}

function getTaskScoreForStudent(t, stUid) {
  const manScore = manualGrades[stUid]?.[t.id];
  if (manScore !== undefined && manScore !== '') {
    const parsed = parseFloat(manScore);
    if (!isNaN(parsed)) return parsed;
  }
  if (t.type === 'tanda') {
    const auto = tandaGrades[stUid]?.[t.id];
    if (auto !== undefined && auto !== '') return parseFloat(auto);
  } else if (t.type === 'test_tema') {
    const auto = window.testTemaGrades?.[stUid]?.[t.id];
    if (auto !== undefined && auto !== '') return parseFloat(auto);
  } else if (t.type === 'examen_test_global') {
    const auto = window.testGradesGlobal?.[stUid]?.[t.id];
    if (auto !== undefined && auto !== '') return parseFloat(auto);
  } else if (t.type === 'examen_test_crit') {
    const auto = window.testGradesCrit?.[stUid]?.[t.id];
    if (auto !== undefined && auto !== '') return parseFloat(auto);
  }
  return null;
}

function getStudentRaGrade(st, raNum, tasksByRA) {
  const raStr = String(raNum);
  const mod = currentClase?.modulo || (currentCurriculum?.['0377']?.raPesos?.[raStr] !== undefined ? '0377' : '0372');
  const modData = currentCurriculum?.[mod];
  let finalRaScore = null;

  if (modData && modData.critPesos && modData.mapeo && modData.mapeo[raStr]) {
    const critPesos = modData.critPesos[raStr] || {};
    let raScore = 0;
    let evaluatedWeightsSum = 0;
    let fallbackSum = 0;
    let fallbackCount = 0;

    for (const crit in critPesos) {
      const critWeight = critPesos[crit] || 0;
      const gradesForCrit = [];

      activeTasks.forEach(t => {
        if (modData.mapeo[raStr]?.[crit]?.includes(t.mappedId)) {
          const score = getTaskScoreForStudent(t, st.uid);
          if (score !== null && !isNaN(score)) {
            gradesForCrit.push(score);
          } else if (t.type === 'examen_test_global' && t.estado === 'cerrado') {
            gradesForCrit.push(0);
          }
        }
      });

      if (gradesForCrit.length > 0) {
        const critAvg = gradesForCrit.reduce((a, b) => a + b, 0) / gradesForCrit.length;
        if (critWeight > 0) {
          raScore += critAvg * (critWeight / 100);
          evaluatedWeightsSum += critWeight;
        }
        fallbackSum += critAvg;
        fallbackCount++;
      }
    }

    if (evaluatedWeightsSum > 0) {
      finalRaScore = raScore / (evaluatedWeightsSum / 100);
    } else if (fallbackCount > 0) {
      finalRaScore = fallbackSum / fallbackCount;
    }
  }

  // Fallback: media de tareas de este RA si no hay criterios configurados
  if (finalRaScore === null && tasksByRA && tasksByRA[raNum]) {
    let taskSum = 0;
    let taskCount = 0;
    tasksByRA[raNum].forEach(t => {
      const score = getTaskScoreForStudent(t, st.uid);
      if (score !== null && !isNaN(score)) {
        taskSum += score;
        taskCount++;
      }
    });
    if (taskCount > 0) {
      finalRaScore = taskSum / taskCount;
    }
  }

  return finalRaScore;
}

function renderGradebookTasks() {
  const container = document.getElementById('gradebook-tasks-view');
  
  if (!currentCurriculum) {
    container.innerHTML = '<div class="alert alert-warning m-4"><i class="fas fa-exclamation-triangle me-2"></i><strong>No has configurado el Mapeo Curricular.</strong><br>El Cuaderno de Notas necesita saber qué tareas evalúan qué Resultados de Aprendizaje. Ve a la pestaña "Criterios Evaluación" en el menú lateral y guarda tu plantilla curricular.</div>';
    return;
  }

  if (students.length === 0) {
    container.innerHTML = '<div class="text-center text-muted py-4">No hay alumnos para calificar.</div>';
    return;
  }

  // Agrupar tareas por RA principal (el más bajo)
  const tasksByRA = {};
  for (let i = 1; i <= 6; i++) tasksByRA[i] = [];
  const taskOtherRAs = {}; // taskId -> string of other RAs

  activeTasks.forEach(t => {
    let primaryRa = 6;
    let allRas = new Set();
    if (currentCurriculum) {
      ['0372', '0377'].forEach(mod => {
        if (currentCurriculum[mod] && currentCurriculum[mod].mapeo) {
          for (const ra in currentCurriculum[mod].mapeo) {
            for (const crit in currentCurriculum[mod].mapeo[ra]) {
              if (currentCurriculum[mod].mapeo[ra][crit].includes(t.mappedId)) {
                allRas.add(parseInt(ra));
                if (parseInt(ra) < primaryRa) primaryRa = parseInt(ra);
              }
            }
          }
        }
      });
    }
    // Si no está mapeada y no tiene un RA implícito (como los tests), NO la mostramos (petición del usuario)
    if (allRas.size === 0) {
      if (t.raHint) {
        primaryRa = t.raHint;
      } else {
        return; // ¡Ocultar tarea no mapeada!
      }
    }
    
    allRas.delete(primaryRa);
    if (allRas.size > 0) {
      taskOtherRAs[t.id] = Array.from(allRas).sort().join(', ');
    }
    tasksByRA[primaryRa].push(t);
  });

  // Selector HTML
  let html = `
    <style>
      .ra-collapsible-th {
        cursor: pointer;
        user-select: none;
        transition: background-color 0.15s ease-in-out;
      }
      .ra-collapsible-th:hover {
        background-color: rgba(255, 193, 7, 0.25) !important;
      }
      /* Quitar flechitas (spinners) de inputs de notas y permitir números de dos decimales sin corte */
      input.grade-input::-webkit-outer-spin-button,
      input.grade-input::-webkit-inner-spin-button {
        -webkit-appearance: none !important;
        margin: 0 !important;
      }
      input.grade-input[type="number"] {
        -moz-appearance: textfield !important;
        appearance: textfield !important;
      }
      input.grade-input {
        padding-left: 4px !important;
        padding-right: 4px !important;
        font-variant-numeric: tabular-nums;
      }
    </style>
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div class="d-flex align-items-center gap-2">
        <div class="btn-group btn-group-sm">
          <input type="radio" class="btn-check" name="entryMode" id="mode-student" ${entryMode === 'student' ? 'checked' : ''} onchange="window._setEntryMode('student')">
          <label class="btn btn-outline-primary" for="mode-student"><i class="fas fa-users me-1"></i>Por Alumno</label>

          <input type="radio" class="btn-check" name="entryMode" id="mode-task" ${entryMode === 'task' ? 'checked' : ''} onchange="window._setEntryMode('task')">
          <label class="btn btn-outline-primary" for="mode-task"><i class="fas fa-tasks me-1"></i>Por Tarea</label>
        </div>

        ${entryMode === 'student' ? `
          <div class="btn-group btn-group-sm ms-2">
            <button class="btn btn-outline-secondary" onclick="window._collapseAllRAs()" title="Plegar todos los RAs para vista compacta">
              <i class="fas fa-compress-alt me-1"></i>Plegar todos
            </button>
            <button class="btn btn-outline-secondary" onclick="window._expandAllRAs()" title="Desplegar todas las tareas de todos los RAs">
              <i class="fas fa-expand-alt me-1"></i>Desplegar todos
            </button>
          </div>
        ` : ''}

        <div class="d-flex align-items-center gap-1 ms-2 bg-dark bg-opacity-50 p-1 px-2 rounded border border-secondary border-opacity-50">
          <span class="small text-muted me-1"><i class="fas fa-sort me-1"></i>Ordenar:</span>
          <div class="btn-group btn-group-sm">
            <button type="button" class="btn ${studentSortBy === 'apellidos' ? 'btn-info text-dark fw-bold' : 'btn-outline-secondary text-light'}" onclick="window._setStudentSort('apellidos')" title="Ordenar alumnos por Apellidos">
              Apellidos
            </button>
            <button type="button" class="btn ${studentSortBy === 'nombre' ? 'btn-info text-dark fw-bold' : 'btn-outline-secondary text-light'}" onclick="window._setStudentSort('nombre')" title="Ordenar alumnos por Nombre">
              Nombre
            </button>
          </div>
        </div>
      </div>
  `;

  if (entryMode === 'task') {
    html += `<select class="form-select form-select-sm dark-input w-auto" onchange="window._setSelectedTask(this.value)">
      <option value="">-- Selecciona una tarea --</option>`;
    for (let i = 1; i <= 6; i++) {
      if (tasksByRA[i].length > 0) {
        const raPeso = getRaWeightInModule(i, currentCurriculum, currentClase);
        const raPesoText = raPeso > 0 ? ` (${raPeso}% del módulo)` : '';
        html += `<optgroup label="Resultado de Aprendizaje ${i}${raPesoText}">`;
        tasksByRA[i].forEach(t => {
          const taskPct = getTaskWeightInRA(t, i, currentCurriculum, activeTasks, tasksByRA);
          html += `<option value="${t.id}" ${selectedTaskId === t.id ? 'selected' : ''}>${t.label} — [${taskPct}% de RA ${i}]</option>`;
        });
        html += `</optgroup>`;
      }
    }
    html += `</select>`;
  }
  html += `</div>`;

  html += `<div class="table-responsive">
    <table class="table table-dark table-sm mb-0 table-bordered text-center align-middle" id="gradebook-table">
      <thead>`;

  if (entryMode === 'student') {
    // 1. Super headers
    html += `<tr><th rowspan="2" style="width: 220px; cursor: pointer;" class="text-start sticky-left align-middle border-end user-select-none" onclick="window._toggleStudentSort()" title="Clic para alternar ordenación (Apellidos / Nombre)">Alumno <span class="badge bg-secondary ms-1 fw-normal text-info" style="font-size: 0.72rem;"><i class="fas fa-sort me-1"></i>${studentSortBy === 'apellidos' ? 'Apellidos' : 'Nombre'}</span></th>`;
    for (let i = 1; i <= 6; i++) {
      if (tasksByRA[i].length > 0) {
        const isCollapsed = collapsedRAs.has(i);
        const colSpan = isCollapsed ? 1 : tasksByRA[i].length;
        const raPeso = getRaWeightInModule(i, currentCurriculum, currentClase);
        const raPesoBadge = raPeso > 0 
          ? `<span class="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-50 ms-1 fw-semibold" style="font-size: 0.72rem;" title="El RA ${i} vale un ${raPeso}% de la nota final del módulo">${raPeso}%</span>`
          : '';
        const chevronIcon = isCollapsed 
          ? '<i class="fas fa-chevron-right text-warning me-1"></i>' 
          : '<i class="fas fa-chevron-down text-warning me-1"></i>';
        const tasksBadge = isCollapsed 
          ? `<span class="badge bg-secondary ms-1 fw-normal" style="font-size: 0.65rem;" title="${tasksByRA[i].length} tareas plegadas">${tasksByRA[i].length} t.</span>` 
          : '';
        const titleTooltip = isCollapsed 
          ? `RA ${i} plegado (${tasksByRA[i].length} tareas). Haz clic para desplegar horizontalmente.` 
          : `Haz clic para plegar horizontalmente las tareas del RA ${i}`;

        html += `
          <th colspan="${colSpan}" 
              class="text-center align-middle bg-secondary ${isCollapsed ? 'bg-opacity-50 border border-warning border-opacity-50' : 'bg-opacity-25'} border-bottom-0 ra-collapsible-th" 
              onclick="window._toggleCollapseRA(${i})" 
              title="${titleTooltip}">
            <div class="d-inline-flex align-items-center justify-content-center">
              ${chevronIcon}
              <span class="fw-bold">RA ${i}</span>
              ${raPesoBadge}
              ${tasksBadge}
            </div>
          </th>`;
      }
    }
    html += `</tr><tr>`;

    // 2. Task headers
    for (let i = 1; i <= 6; i++) {
      if (tasksByRA[i].length === 0) continue;

      const isCollapsed = collapsedRAs.has(i);
      if (isCollapsed) {
        html += `
          <th style="min-width: 85px; width: 85px;" 
              class="text-center align-middle bg-secondary bg-opacity-25 ra-collapsible-th border-bottom"
              onclick="window._toggleCollapseRA(${i})"
              title="RA ${i} plegado. Haz clic para desplegar sus ${tasksByRA[i].length} tareas">
            <div class="text-warning small fw-bold"><i class="fas fa-layer-group me-1"></i>Nota RA</div>
            <div class="text-muted" style="font-size: 0.65rem;"><i class="fas fa-chevron-right me-1"></i>(Plegado)</div>
          </th>
        `;
      } else {
        tasksByRA[i].forEach(t => {
          const isVisible = visibilityConfig[t.id] === true;
          const eyeIcon = isVisible ? 'fa-eye text-success' : 'fa-eye-slash text-muted';
          const taskPct = getTaskWeightInRA(t, i, currentCurriculum, activeTasks, tasksByRA);
          const raPeso = getRaWeightInModule(i, currentCurriculum, currentClase);
          const globalContrib = raPeso > 0 ? ` (${Math.round((parseFloat(taskPct) * raPeso / 100) * 10) / 10}% del módulo global)` : '';
          const otherRasInfo = taskOtherRAs[t.id] ? ` · También evalúa: RA ${taskOtherRAs[t.id]}` : '';
          const tooltip = `title="Pondera ${taskPct}% en la nota del RA ${i}${globalContrib}${otherRasInfo}"`;
          html += `
            <th style="min-width: 140px;" class="text-center align-middle bg-secondary bg-opacity-10">
              <div class="small fw-normal mb-1 text-wrap"${tooltip}>${t.label} ${taskOtherRAs[t.id] ? '<sup>*</sup>' : ''}</div>
              <div class="d-flex justify-content-center align-items-center gap-2 mb-1">
                <span class="badge bg-info bg-opacity-25 text-info border border-info border-opacity-50 fw-semibold" style="font-size: 0.72rem;" ${tooltip}>
                  ${taskPct}% del RA
                </span>
                <button class="btn btn-xs ${isVisible ? 'btn-success text-white' : 'btn-outline-secondary text-muted'} py-0 px-2 fw-semibold" style="font-size: 0.72rem;" onclick="window._toggleVisibility('${t.id}')" title="${isVisible ? 'Visible para alumnos (clic para ocultar)' : 'Oculto para alumnos (clic para mostrar)'}">
                  <i class="fas ${isVisible ? 'fa-eye' : 'fa-eye-slash'} me-1"></i>${isVisible ? 'Visible' : 'Oculto'}
                </button>
              </div>
            </th>
          `;
        });
      }
    }
    html += `</tr></thead><tbody>`;

    students.forEach(st => {
      html += `<tr><td class="text-start sticky-left bg-dark text-nowrap border-end"><div class="small" title="${getStudentFullName(st)}">${getStudentDisplayNameHtml(st)}</div></td>`;
      for (let i = 1; i <= 6; i++) {
        if (tasksByRA[i].length === 0) continue;

        const isCollapsed = collapsedRAs.has(i);
        if (isCollapsed) {
          const raGrade = getStudentRaGrade(st, i, tasksByRA);
          let gradeHtml = '<span class="text-muted small">-</span>';
          if (raGrade !== null && !isNaN(raGrade)) {
            const pass = raGrade >= 5;
            const badgeClass = pass ? 'bg-success bg-opacity-75 text-white' : 'bg-danger bg-opacity-75 text-white';
            const displayScore = pass ? raGrade.toFixed(2) : Math.trunc(raGrade);
            gradeHtml = `<span class="badge ${badgeClass} font-monospace fs-6" title="Nota calculada del RA ${i}: ${raGrade.toFixed(2)}">${displayScore}</span>`;
          }
          html += `<td class="text-center align-middle bg-black bg-opacity-25 border-secondary" style="width: 85px;">${gradeHtml}</td>`;
        } else {
          tasksByRA[i].forEach(t => {
            let score = '';
            let isManual = false;
            let placeholder = '-';
            let cellTitle = '';
            if (t.type === 'tanda') {
              const autoScore = tandaGrades[st.uid]?.[t.id];
              const manScore = manualGrades[st.uid]?.[t.id];
              if (manScore !== undefined && manScore !== '') {
                score = manScore;
                isManual = true;
              } else if (autoScore !== undefined && autoScore !== null) {
                score = autoScore;
              }
              placeholder = 'Auto';
              const prog = window.tandaProgress?.[st.uid]?.[t.id];
              if (prog) {
                cellTitle = `Progreso: ${prog.completados}/${prog.total} ejercicios completados${autoScore !== null && autoScore !== undefined ? ` (Nota: ${autoScore})` : ' (Sin empezar)'}`;
              }
            } else if (t.type === 'test_tema') {
              const autoScore = window.testTemaGrades?.[st.uid]?.[t.id];
              const manScore = manualGrades[st.uid]?.[t.id];
              if (manScore !== undefined && manScore !== '') { score = manScore; isManual = true; }
              else if (autoScore !== undefined) { score = autoScore.toFixed(2); }
              placeholder = autoScore !== undefined ? 'Auto' : '-';
            } else if (t.type === 'examen_test_global') {
              const autoScore = window.testGradesGlobal[st.uid]?.[t.id];
              const manScore = manualGrades[st.uid]?.[t.id];
              if (manScore !== undefined && manScore !== '') { score = manScore; isManual = true; }
              else if (autoScore !== undefined) { score = autoScore.toFixed(2); }
              placeholder = 'Auto';
            } else if (t.type === 'examen_test_crit') {
              const autoScore = window.testGradesCrit[st.uid]?.[t.id];
              const manScore = manualGrades[st.uid]?.[t.id];
              if (manScore !== undefined && manScore !== '') { score = manScore; isManual = true; }
              else if (autoScore !== undefined) { score = autoScore.toFixed(2); }
              placeholder = 'Auto';
            } else {
              const manScore = manualGrades[st.uid]?.[t.id];
              if (manScore !== undefined) score = manScore;
            }
            
            let hasRubrica = false;
            if (t.type === 'offline' && window.BLOQUES) {
              const bId = t.id.split(':')[1];
              const bDef = window.BLOQUES.find(x => x.id == bId);
              if (bDef && bDef.rubricaDocente && bDef.rubricaDocente.length > 0) {
                hasRubrica = true;
              }
            }
            
            if (hasRubrica) {
              html += `<td>
                <div class="d-flex align-items-center justify-content-center">
                  <input type="number" step="0.01" min="0" max="10" class="form-control form-control-sm text-center dark-input grade-input ${isManual ? 'border-warning' : ''}" placeholder="${placeholder}" data-uid="${st.uid}" data-tid="${t.id}" data-task-type="${t.type}" data-is-manual="${isManual ? 'true' : 'false'}" value="${score !== '' && score !== null ? score : ''}" style="width: 75px;" title="${cellTitle || (isManual ? 'Nota manual del profesor' : '')}">
                  <button class="btn btn-sm btn-outline-primary ms-1" onclick="window._openRubricaModal('${st.uid}', '${t.id}', '${escape(getStudentFullName(st))}')" title="Evaluar con Rúbrica">
                    <i class="fas fa-tasks"></i>
                  </button>
                </div>
              </td>`;
            } else {
              html += `<td><input type="number" step="0.01" min="0" max="10" class="form-control form-control-sm text-center dark-input grade-input ${isManual ? 'border-warning' : ''}" placeholder="${placeholder}" data-uid="${st.uid}" data-tid="${t.id}" data-task-type="${t.type}" data-is-manual="${isManual ? 'true' : 'false'}" value="${score !== '' && score !== null ? score : ''}" style="width: 78px; margin: 0 auto;" title="${cellTitle || (isManual ? 'Nota manual del profesor' : '')}"></td>`;
            }
          });
        }
      }
      html += `</tr>`;
    });
    
    // Add Class Average Row
    html += `</tbody><tfoot><tr class="bg-black fw-bold border-top border-secondary">
               <td class="text-end pe-3 sticky-left bg-black border-end">MEDIA DE LA CLASE:</td>`;
    for (let i = 1; i <= 6; i++) {
      if (tasksByRA[i].length === 0) continue;

      const isCollapsed = collapsedRAs.has(i);
      if (isCollapsed) {
        let raSum = 0;
        let raCount = 0;
        students.forEach(st => {
          const g = getStudentRaGrade(st, i, tasksByRA);
          if (g !== null && !isNaN(g)) {
            raSum += g;
            raCount++;
          }
        });
        const avg = raCount > 0 ? (raSum / raCount).toFixed(2) : '-';
        const color = avg === '-' ? 'text-muted' : (parseFloat(avg) >= 5 ? 'text-success' : 'text-danger');
        html += `<td class="text-center align-middle font-monospace fs-6 ${color}" style="width: 85px;" title="Media de la clase en RA ${i}: ${avg}">${avg}</td>`;
      } else {
        tasksByRA[i].forEach(t => {
          let sum = 0;
          let count = 0;
          students.forEach(st => {
            let val = undefined;
            if (t.type === 'tanda') {
              val = manualGrades[st.uid]?.[t.id];
              if (val === undefined || val === '') val = tandaGrades[st.uid]?.[t.id];
            } else if (t.type === 'test_tema') {
              val = manualGrades[st.uid]?.[t.id];
              if (val === undefined || val === '') val = window.testTemaGrades?.[st.uid]?.[t.id];
            } else if (t.type === 'examen_test_global') {
              val = manualGrades[st.uid]?.[t.id];
              if (val === undefined || val === '') val = window.testGradesGlobal[st.uid]?.[t.id];
            } else if (t.type === 'examen_test_crit') {
              val = manualGrades[st.uid]?.[t.id];
              if (val === undefined || val === '') val = window.testGradesCrit[st.uid]?.[t.id];
            } else {
              val = manualGrades[st.uid]?.[t.id];
            }
            if (val !== undefined && val !== null && val !== '') {
              sum += parseFloat(val);
              count++;
            }
          });
          const avg = count > 0 ? (sum / count).toFixed(2) : '-';
          const color = avg === '-' ? 'text-muted' : (avg >= 5 ? 'text-success' : 'text-danger');
          html += `<td class="text-center align-middle fs-6 ${color}">${avg}</td>`;
        });
      }
    }
    html += `</tr></tfoot>`;
  } else {
    // Mode: Por Tarea
    const selectedTask = activeTasks.find(t => t.id === selectedTaskId);
    if (!selectedTask) {
      html += `<tr><th class="text-start">Selecciona una tarea para calificar</th></tr></thead><tbody><tr><td class="text-muted text-center py-4">Utiliza el desplegable superior para elegir una tarea.</td></tr>`;
    } else {
      const isVisible = visibilityConfig[selectedTask.id] === true;
      let taskRa = 1;
      for (let i = 1; i <= 6; i++) {
        if (tasksByRA[i].some(t => t.id === selectedTask.id)) {
          taskRa = i;
          break;
        }
      }
      const taskPct = getTaskWeightInRA(selectedTask, taskRa, currentCurriculum, activeTasks, tasksByRA);
      const otherRasInfo = taskOtherRAs[selectedTask.id] ? ` · También en RA: ${taskOtherRAs[selectedTask.id]}` : '';
      const tooltip = `title="Pondera ${taskPct}% en el RA ${taskRa}${otherRasInfo}"`;
      html += `<tr><th style="width: 250px; cursor: pointer;" class="text-start sticky-left border-end user-select-none" onclick="window._toggleStudentSort()" title="Clic para alternar ordenación (Apellidos / Nombre)">Alumno <span class="badge bg-secondary ms-1 fw-normal text-info" style="font-size: 0.72rem;"><i class="fas fa-sort me-1"></i>${studentSortBy === 'apellidos' ? 'Apellidos' : 'Nombre'}</span></th>
        <th class="text-center">
          <div class="mb-1">${selectedTask.label}</div>
          <div class="d-flex justify-content-center align-items-center gap-2">
            <span class="badge bg-info bg-opacity-25 text-info border border-info border-opacity-50" ${tooltip}>
              ${taskPct}% del RA ${taskRa}
            </span>
            <button class="btn btn-sm ${isVisible ? 'btn-success text-white' : 'btn-outline-secondary text-muted'} ms-2" onclick="window._toggleVisibility('${selectedTask.id}')" title="${isVisible ? 'Visible para alumnos (clic para ocultar)' : 'Oculto para alumnos (clic para mostrar)'}">
              <i class="fas ${isVisible ? 'fa-eye' : 'fa-eye-slash'} me-1"></i> ${isVisible ? 'Visible para alumnos' : 'Oculto para alumnos'}
            </button>
          </div>
        </th></tr></thead><tbody>`;

      
      students.forEach(st => {
        let score = '';
        let isManual = false;
        let placeholder = '-';
        let tandaBadge = '';
        if (selectedTask.type === 'tanda') {
          const autoScore = tandaGrades[st.uid]?.[selectedTask.id];
          const manScore = manualGrades[st.uid]?.[selectedTask.id];
          if (manScore !== undefined && manScore !== '') { score = manScore; isManual = true; }
          else if (autoScore !== undefined && autoScore !== null) { score = autoScore; }
          placeholder = 'Auto';

          const prog = window.tandaProgress?.[st.uid]?.[selectedTask.id];
          if (prog) {
            const badgeClass = prog.completados >= prog.total ? 'bg-success text-white' : (prog.completados > 0 ? 'bg-warning text-dark' : 'bg-secondary text-white');
            tandaBadge = `<span class="badge ${badgeClass} ms-2 fw-normal" style="font-size: 0.75rem;" title="${prog.completados}/${prog.total} ejercicios completados en la web">${prog.completados}/${prog.total} ej.</span>`;
          }
        } else if (selectedTask.type === 'test_tema') {
          const autoScore = window.testTemaGrades?.[st.uid]?.[selectedTask.id];
          const manScore = manualGrades[st.uid]?.[selectedTask.id];
          if (manScore !== undefined && manScore !== '') { score = manScore; isManual = true; }
          else if (autoScore !== undefined) { score = autoScore.toFixed(2); }
          placeholder = autoScore !== undefined ? 'Auto' : '-';
        } else {
          const manScore = manualGrades[st.uid]?.[selectedTask.id];
          if (manScore !== undefined) score = manScore;
        }
        
        let hasRubrica = false;
        if (selectedTask.type === 'offline' && window.BLOQUES) {
          const bId = selectedTask.id.split(':')[1];
          const bDef = window.BLOQUES.find(x => x.id == bId);
          if (bDef && bDef.rubricaDocente && bDef.rubricaDocente.length > 0) {
            hasRubrica = true;
          }
        }

        html += `<tr><td class="text-start sticky-left bg-dark border-end"><div class="small" title="${getStudentFullName(st)}">${getStudentDisplayNameHtml(st)}</div></td>`;
        if (hasRubrica) {
          html += `<td>
            <div class="d-flex align-items-center justify-content-center">
              <input type="number" step="0.01" min="0" max="10" class="form-control form-control-sm text-center dark-input grade-input ${isManual ? 'border-warning' : ''}" placeholder="${placeholder}" data-uid="${st.uid}" data-tid="${selectedTask.id}" data-task-type="${selectedTask.type}" data-is-manual="${isManual ? 'true' : 'false'}" value="${score !== '' && score !== null ? score : ''}" style="width: 85px;">
              <button class="btn btn-sm btn-outline-primary ms-2" onclick="window._openRubricaModal('${st.uid}', '${selectedTask.id}', '${escape(getStudentFullName(st))}')" title="Evaluar con Rúbrica">
                <i class="fas fa-tasks"></i>
              </button>
            </div>
          </td></tr>`;
        } else {
          html += `<td>
            <div class="d-flex align-items-center justify-content-center">
              <input type="number" step="0.01" min="0" max="10" class="form-control form-control-sm text-center dark-input grade-input ${isManual ? 'border-warning' : ''}" placeholder="${placeholder}" data-uid="${st.uid}" data-tid="${selectedTask.id}" data-task-type="${selectedTask.type}" data-is-manual="${isManual ? 'true' : 'false'}" value="${score !== '' && score !== null ? score : ''}" style="width: 85px;">
              ${tandaBadge}
            </div>
          </td></tr>`;
        }
      });
      
      // Calculate average for the selected task
      let sum = 0;
      let count = 0;
      students.forEach(st => {
        let val = undefined;
        if (selectedTask.type === 'tanda') {
          val = manualGrades[st.uid]?.[selectedTask.id];
          if (val === undefined || val === '') val = tandaGrades[st.uid]?.[selectedTask.id];
        } else if (selectedTask.type === 'test_tema') {
          val = manualGrades[st.uid]?.[selectedTask.id];
          if (val === undefined || val === '') val = window.testTemaGrades?.[st.uid]?.[selectedTask.id];
        } else if (selectedTask.type === 'examen_test_global') {
          val = manualGrades[st.uid]?.[selectedTask.id];
          if (val === undefined || val === '') val = window.testGradesGlobal[st.uid]?.[selectedTask.id];
        } else if (selectedTask.type === 'examen_test_crit') {
          val = manualGrades[st.uid]?.[selectedTask.id];
          if (val === undefined || val === '') val = window.testGradesCrit[st.uid]?.[selectedTask.id];
        } else {
          val = manualGrades[st.uid]?.[selectedTask.id];
        }
        if (val !== undefined && val !== null && val !== '') {
          sum += parseFloat(val);
          count++;
        }
      });
      const avg = count > 0 ? (sum / count).toFixed(2) : '-';
      const color = avg === '-' ? 'text-muted' : (avg >= 5 ? 'text-success' : 'text-danger');
      
      html += `</tbody><tfoot><tr class="bg-black fw-bold border-top border-secondary">
                 <td class="text-end pe-3 sticky-left bg-black border-end">MEDIA DE LA TAREA:</td>
                 <td class="text-center fs-5 ${color}">${avg}</td>
               </tr></tfoot>`;
    }
  }

  if (entryMode === 'student') {
     html += `</table></div>`;
  } else {
     html += `</table></div>`;
  }

  container.innerHTML = html;
}

window._setEntryMode = function(mode) {
  syncCurrentInputsToMemory();
  entryMode = mode;
  renderGradebookTasks();
};

window._setSelectedTask = function(taskId) {
  syncCurrentInputsToMemory();
  selectedTaskId = taskId;
  renderGradebookTasks();
};

window._toggleCollapseRA = function(raNum) {
  syncCurrentInputsToMemory();
  const num = parseInt(raNum);
  if (collapsedRAs.has(num)) {
    collapsedRAs.delete(num);
  } else {
    collapsedRAs.add(num);
  }
  renderGradebookTasks();
};

window._collapseAllRAs = function() {
  syncCurrentInputsToMemory();
  for (let i = 1; i <= 6; i++) {
    collapsedRAs.add(i);
  }
  renderGradebookTasks();
};

window._expandAllRAs = function() {
  syncCurrentInputsToMemory();
  collapsedRAs.clear();
  renderGradebookTasks();
};

window._toggleVisibility = async function(id) {
  visibilityConfig[id] = !visibilityConfig[id];
  renderGradebookTasks();
  renderGradebookRAs();
  try {
    if (typeof fb !== 'undefined' && fb && typeof db !== 'undefined' && db && typeof currentClase !== 'undefined' && currentClase && currentClase.id) {
      await fb.setDoc(fb.doc(db, 'clases', currentClase.id, 'config', 'visibilidad'), visibilityConfig, { merge: true });
      showAdminToast('✅', visibilityConfig[id] ? 'Notas y rúbrica marcadas como VISIBLES para alumnos' : 'Notas y rúbrica OCULTAS para alumnos');
      if (window.claseVisibilidad) {
        window.claseVisibilidad[id] = visibilityConfig[id];
        document.querySelectorAll(`.btn-task-vis[data-task-id="${id}"]`).forEach(btn => {
          const isV = visibilityConfig[id];
          btn.className = `btn btn-sm ${isV ? 'btn-success text-white' : 'btn-outline-secondary text-light'} text-nowrap ms-2 btn-task-vis`;
          btn.innerHTML = `<i class="fas ${isV ? 'fa-eye' : 'fa-eye-slash'} me-1"></i> ${isV ? 'Rúbrica Visible' : 'Rúbrica Oculta'}`;
          btn.title = isV ? 'Rúbrica y notas VISIBLES para alumnos (clic para ocultar)' : 'Rúbrica y notas OCULTAS para alumnos (clic para mostrar)';
        });
      }
    }
  } catch(e) {
    console.warn("Error guardando visibilidad directa:", e);
    showAdminToast('info', 'Visibilidad cambiada localmente. Recuerda Guardar Notas.');
  }
};

async function saveGrades() {
  const btn = document.querySelector('#notas-pane .btn-danger');
  const originalHtml = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Guardando...';
  btn.disabled = true;

  try {
    // 1. Gather all manual inputs and preserve existing manual grades
    syncCurrentInputsToMemory();
    const newManualGrades = {};
    students.forEach(st => {
      const payload = { ...(manualGrades[st.uid] || {}) };
      if (rubricaBreakdowns[st.uid]) {
        payload._rubricas = rubricaBreakdowns[st.uid];
      }
      newManualGrades[st.uid] = payload;
    });

    // 2. Save per student
    for (const st of students) {
      await fb.setDoc(fb.doc(db, 'clases', currentClase.id, 'notas', st.uid), newManualGrades[st.uid]);
    }
    manualGrades = newManualGrades;

    // 3. Save visibility & eval config
    visibilityConfig.evalRAs = evalRAs;
    await fb.setDoc(fb.doc(db, 'clases', currentClase.id, 'config', 'visibilidad'), visibilityConfig);
    if (evalRAs !== undefined) {
      await fb.updateDoc(fb.doc(db, 'clases', currentClase.id), { evalRAs }).catch(() => {});
    }

    showAdminToast('✅', 'Notas guardadas correctamente');
    
    // Re-render to update highlights and calc RAs
    renderGradebookTasks();
    renderGradebookRAs();
  } catch (e) {
    console.error(e);
    showAdminToast('❌', 'Error al guardar notas', 'error');
  } finally {
    btn.innerHTML = originalHtml;
    btn.disabled = false;
  }
}

function renderGradebookRAs() {
  const header = document.getElementById('ra-summary-header');
  const body = document.getElementById('ra-summary-body');
  
  if (!currentCurriculum) {
    body.innerHTML = '<tr><td colspan="10" class="text-center text-warning py-4"><i class="fas fa-exclamation-triangle me-2"></i>No hay currículum configurado para calcular RAs.</td></tr>';
    return;
  }

  if (students.length === 0) {
    body.innerHTML = '<tr><td class="text-center text-muted py-4">No hay alumnos para calificar.</td></tr>';
    return;
  }

  // 1. Identify which RAs are active based on the mapped active tasks
  const activeRAs = new Set();
  const raModules = {}; // RA -> Mod (0372 or 0377)
  const taskToRAs = {}; // taskId -> list of { mod, ra, crit }
  
  if (currentCurriculum) {
    ['0372', '0377'].forEach(mod => {
      if (currentCurriculum[mod] && currentCurriculum[mod].mapeo) {
        for (const ra in currentCurriculum[mod].mapeo) {
          let hasActiveTaskForRA = false;
          for (const crit in currentCurriculum[mod].mapeo[ra]) {
            const mappedTasks = currentCurriculum[mod].mapeo[ra][crit];
            activeTasks.forEach(t => {
              if (mappedTasks.includes(t.mappedId)) {
                hasActiveTaskForRA = true;
                activeRAs.add(ra);
                raModules[ra] = mod;
                if (!taskToRAs[t.id]) taskToRAs[t.id] = [];
                taskToRAs[t.id].push({ mod, ra, crit });
              }
            });
          }
        }
      }
    });
  }
  
  // Incluir RAs implícitos de exámenes test y otras tareas
  activeTasks.forEach(t => {
    if (t.raHint) {
       activeRAs.add(t.raHint.toString());
       if (!raModules[t.raHint.toString()]) raModules[t.raHint.toString()] = currentClase?.modulo || (currentCurriculum?.['0377'] ? '0377' : '0372');
    }
  });

  const sortedRAs = Array.from(activeRAs).sort((a, b) => parseInt(a) - parseInt(b));
  window._currentGradebookSortedRAs = sortedRAs;

  const isRaEvaluated = (ra) => (!evalRAs || evalRAs.includes(String(ra)));

  // Actualizar botones de conmutación de RAs en la barra de herramientas
  const togglesContainer = document.getElementById('eval-ras-toggles');
  if (togglesContainer) {
    const allSelected = !evalRAs || sortedRAs.every(r => evalRAs.includes(String(r)));
    const noneSelected = evalRAs && evalRAs.length === 0;
    let tHtml = `
      <button type="button" class="btn btn-xs ${allSelected ? 'btn-info text-dark' : 'btn-outline-secondary text-light'} py-0 px-2 rounded-pill me-1 fw-bold" onclick="window._setAllRAsEval(true)" title="Incluir todos los RAs en la nota del módulo">
        Todos
      </button>
      <button type="button" class="btn btn-xs ${noneSelected ? 'btn-danger' : 'btn-outline-secondary text-muted'} py-0 px-2 rounded-pill me-2" onclick="window._setAllRAsEval(false)" title="Excluir todos los RAs de la nota del módulo">
        Ninguno
      </button>
    `;
    sortedRAs.forEach(ra => {
      const isInc = isRaEvaluated(ra);
      const btnClass = isInc ? 'btn-success fw-bold' : 'btn-outline-secondary text-muted';
      const icon = isInc ? 'fa-check' : 'fa-times';
      tHtml += `
        <button type="button" class="btn btn-xs ${btnClass} py-0 px-2 rounded-pill me-1" onclick="window._toggleRaEval('${ra}')" title="Clic para alternar inclusión del RA ${ra} en la nota del módulo">
          <i class="fas ${icon} me-1"></i>RA ${ra}
        </button>
      `;
    });
    togglesContainer.innerHTML = tHtml;
  }

  // 2. Build Header
  let thHtml = `<th style="width: 220px; cursor: pointer;" class="text-start sticky-left user-select-none" onclick="window._toggleStudentSort()" title="Clic para alternar ordenación (Apellidos / Nombre)">Alumno <span class="badge bg-secondary ms-1 fw-normal text-info" style="font-size: 0.72rem;"><i class="fas fa-sort me-1"></i>${studentSortBy === 'apellidos' ? 'Apellidos' : 'Nombre'}</span></th>`;
  sortedRAs.forEach(ra => {
    const mod = raModules[ra];
    const raPesoGlobal = currentCurriculum[mod]?.raPesos?.[ra] || 0;
    const isVisible = visibilityConfig[`ra_${ra}`] === true;
    const eyeIcon = isVisible ? 'fa-eye text-success' : 'fa-eye-slash text-muted';
    const pesoHtml = raPesoGlobal > 0 ? `<div class="small text-muted fw-normal" style="font-size: 0.72rem;">(${raPesoGlobal}% del módulo)</div>` : '';
    
    const isIncludedInGlobal = isRaEvaluated(ra);
    const inclBadge = isIncludedInGlobal
      ? `<span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-50 mt-1 d-inline-block" style="font-size: 0.65rem;" title="Clic para excluir del cálculo de la Nota del Módulo"><i class="fas fa-check-circle me-1"></i>En Nota Módulo</span>`
      : `<span class="badge bg-secondary bg-opacity-25 text-muted border border-secondary mt-1 d-inline-block" style="font-size: 0.65rem;" title="Clic para incluir en el cálculo de la Nota del Módulo"><i class="fas fa-ban me-1"></i>Excluido de Módulo</span>`;
    const colStyle = isIncludedInGlobal ? '' : 'opacity: 0.7;';

    thHtml += `
      <th class="text-center align-middle" style="min-width: 125px; ${colStyle}">
        <div class="fw-bold mb-1">RA ${ra}</div>
        ${pesoHtml}
        <div>
          <button type="button" class="btn btn-link p-0 text-decoration-none" onclick="window._toggleRaEval('${ra}')" title="Alternar inclusión en la Nota del Módulo">
            ${inclBadge}
          </button>
        </div>
        <button class="btn btn-sm btn-link p-0 text-decoration-none mt-1" onclick="window._toggleVisibility('ra_${ra}')">
          <i class="fas ${eyeIcon}" title="Alternar visibilidad del RA ${ra} para alumnos"></i>
        </button>
      </th>
    `;
  });

  const isGlobalVisible = visibilityConfig['global'] === true;
  const globalEyeIcon = isGlobalVisible ? 'fa-eye text-success' : 'fa-eye-slash text-muted';
  thHtml += `
    <th class="text-center align-middle" style="min-width: 120px;">
      <div class="fw-bold mb-1">Nota Módulo</div>
      <button class="btn btn-sm btn-link p-0 text-decoration-none" onclick="window._toggleVisibility('global')">
        <i class="fas ${globalEyeIcon}" title="Alternar visibilidad de la Nota Módulo"></i>
      </button>
    </th>
  `;
  header.innerHTML = thHtml;

  // 3. Build Body and Calculate Grades
  let tbHtml = '';
  students.forEach(st => {
    tbHtml += `<tr><td class="text-start sticky-left bg-dark text-nowrap"><div class="small" title="${getStudentFullName(st)}">${getStudentDisplayNameHtml(st)}</div></td>`;
    
    let allRAsPassed = true;
    let globalScore = 0;
    let globalWeightTotal = 0;

    sortedRAs.forEach(ra => {
      const isIncludedInGlobal = isRaEvaluated(ra);
      const mod = raModules[ra];
      const critPesos = currentCurriculum[mod]?.critPesos?.[ra] || {};
      const raPesoGlobal = currentCurriculum[mod]?.raPesos?.[ra] || 0;
      
      // Calculate each criterion score
      let raScore = 0;
      let evaluatedWeightsSum = 0;
      
      for (const crit in critPesos) {
        const critWeight = critPesos[crit] || 0;
        
        // Find tasks that evaluate this criterion and get their grades
        const gradesForCrit = [];
        activeTasks.forEach(t => {
          if (currentCurriculum[mod]?.mapeo?.[ra] && currentCurriculum[mod].mapeo[ra][crit] && currentCurriculum[mod].mapeo[ra][crit].includes(t.mappedId)) {
            const score = getTaskScoreForStudent(t, st.uid);
            if (score !== null && !isNaN(score)) {
              gradesForCrit.push(score);
            }
          }
        });
        
        if (gradesForCrit.length > 0) {
          // Average the grades for this criterion
          const critAvg = gradesForCrit.reduce((a, b) => a + b, 0) / gradesForCrit.length;
          raScore += critAvg * (critWeight / 100);
          evaluatedWeightsSum += critWeight;
          if (typeof st._critDetails === 'undefined') st._critDetails = {};
          if (typeof st._critDetails[ra] === 'undefined') st._critDetails[ra] = {};
          st._critDetails[ra][ra + crit] = critAvg;
        }
      }
      
      // Re-normalize if not all criteria were evaluated
      let finalRaScore = null;
      if (evaluatedWeightsSum > 0) {
        finalRaScore = (raScore / (evaluatedWeightsSum / 100));
        if (isIncludedInGlobal) {
          globalScore += finalRaScore * (raPesoGlobal / 100);
          globalWeightTotal += raPesoGlobal;
        }
      } else {
        // Fallback: Si el profe no ha configurado pesos, hacemos media aritmética simple de los criterios evaluados
        let sumFallback = 0;
        let countFallback = 0;
        if (st._critDetails && st._critDetails[ra]) {
          for (const c in st._critDetails[ra]) {
            sumFallback += st._critDetails[ra][c];
            countFallback++;
          }
        }
        if (countFallback > 0) {
          finalRaScore = sumFallback / countFallback;
          if (isIncludedInGlobal) {
            globalScore += finalRaScore * (raPesoGlobal > 0 ? raPesoGlobal / 100 : 1 / sortedRAs.length);
            globalWeightTotal += (raPesoGlobal > 0 ? raPesoGlobal : 100 / sortedRAs.length);
          }
        }
      }
      
      const cellStyle = isIncludedInGlobal ? '' : 'style="opacity: 0.7;"';
      if (finalRaScore === null) {
        tbHtml += `<td class="text-muted text-center" ${cellStyle}>-</td>`;
      } else {
        const passClass = finalRaScore >= 5 ? 'btn-outline-success' : 'btn-outline-danger fw-bold';
        if (isIncludedInGlobal && finalRaScore < 5) allRAsPassed = false;
        
        const displayScore = finalRaScore >= 5 ? finalRaScore.toFixed(2) : Math.trunc(finalRaScore);
        const critDataJson = encodeURIComponent(JSON.stringify(st._critDetails[ra] || {}));
        tbHtml += `<td class="text-center" ${cellStyle}>
                     <button class="btn btn-sm ${passClass} w-100 fw-bold" onclick="window._showRaDetails('${escape(getStudentFullName(st))}', '${ra}', '${displayScore}', '${critDataJson}')">
                       ${displayScore}
                     </button>
                   </td>`;
      }
    });
    
    // Global Score
    let finalGlobal = null;
    if (globalWeightTotal > 0) {
      finalGlobal = (globalScore / (globalWeightTotal / 100));
    }
    
    if (finalGlobal === null) {
      tbHtml += `<td class="text-muted">-</td>`;
    } else if (!allRAsPassed) {
      const displayGlobal = finalGlobal >= 5 ? finalGlobal.toFixed(2) : Math.trunc(finalGlobal);
      tbHtml += `<td><span class="badge bg-danger">Suspenso (${displayGlobal})</span></td>`;
    } else {
      tbHtml += `<td class="text-success fw-bold">${finalGlobal.toFixed(2)}</td>`;
    }

    tbHtml += `</tr>`;
  });
  
  body.innerHTML = tbHtml;
}

window._toggleRaEval = async function(ra) {
  const raStr = String(ra);
  const activeRAsList = window._currentGradebookSortedRAs || [];
  
  if (!evalRAs) {
    evalRAs = activeRAsList.map(String);
  }
  
  if (evalRAs.includes(raStr)) {
    evalRAs = evalRAs.filter(r => r !== raStr);
  } else {
    evalRAs = [...evalRAs, raStr];
  }
  
  if (activeRAsList.length > 0 && activeRAsList.every(r => evalRAs.includes(String(r)))) {
    evalRAs = null;
  }
  
  await saveEvalRAs();
  renderGradebookRAs();
};

window._setAllRAsEval = async function(includeAll) {
  if (includeAll) {
    evalRAs = null;
  } else {
    evalRAs = [];
  }
  await saveEvalRAs();
  renderGradebookRAs();
};

async function saveEvalRAs() {
  if (currentClase?.id) {
    localStorage.setItem(`gradebook_eval_ras_${currentClase.id}`, JSON.stringify(evalRAs));
    currentClase.evalRAs = evalRAs;
    visibilityConfig.evalRAs = evalRAs;
    try {
      await Promise.all([
        fb.updateDoc(fb.doc(db, 'clases', currentClase.id), { evalRAs: evalRAs }),
        fb.setDoc(fb.doc(db, 'clases', currentClase.id, 'config', 'visibilidad'), visibilityConfig, { merge: true })
      ]);
    } catch (err) {
      console.warn('Error guardando evalRAs en Firestore:', err);
    }
  }
  const msg = !evalRAs
    ? 'Evaluando todos los RAs en la Nota del Módulo'
    : (evalRAs.length === 0 ? 'Ningún RA seleccionado para la Nota del Módulo' : `RAs evaluados en Módulo: ${evalRAs.slice().sort((a,b)=>parseInt(a)-parseInt(b)).join(', ')}`);
  showAdminToast('info', msg);
}

function toggleGradebookView() {
  const tView = document.getElementById('gradebook-tasks-view');
  const rView = document.getElementById('gradebook-ras-view');
  const btn = document.querySelector('button[onclick="window._toggleGradebookView()"]');
  if (tView.style.display === 'none') {
    tView.style.display = 'block';
    rView.style.display = 'none';
    btn.innerHTML = '<i class="fas fa-exchange-alt me-1"></i>Ver Resumen RAs';
  } else {
    tView.style.display = 'none';
    rView.style.display = 'block';
    btn.innerHTML = '<i class="fas fa-exchange-alt me-1"></i>Ver Matriz de Tareas';
    renderGradebookRAs(); // Ensure fresh calc
  }
}

window._refreshGradebookTasks = async function() {
  if (currentClase) {
    const snap = await fb.getDoc(fb.doc(db, 'clases', currentClase.id));
    if (snap.exists()) {
      const data = snap.data();
      // Re-init Gradebook with fresh data
      await initGradebook(currentClase, currentCurriculum, data.tandasIds || [], data.tandasModo || {}, data.bloquesActivos || [], data.examenesActivos || []);
    }
  }
};


window._showRaDetails = function(studentName, ra, raScore, critDataStr) {
  studentName = unescape(studentName);
  const critData = JSON.parse(decodeURIComponent(critDataStr));
  let modal = document.getElementById('ra-details-modal');
  if (!modal) {
    const html = `
    <div class="modal fade" id="ra-details-modal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content bg-dark text-light border-info">
          <div class="modal-header border-info bg-black">
            <h5 class="modal-title text-info"><i class="fas fa-search-plus me-2"></i>Detalle RA <span id="modal-ra-id"></span></h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Cerrar"></button>
          </div>
          <div class="modal-body">
            <h6 class="text-white mb-3" id="modal-ra-student"></h6>
            <div class="table-responsive">
              <table class="table table-dark table-sm table-striped border-secondary text-center align-middle">
                <thead>
                  <tr>
                    <th class="text-start">Criterio</th>
                    <th>Nota</th>
                  </tr>
                </thead>
                <tbody id="modal-ra-body">
                </tbody>
                <tfoot>
                  <tr class="table-active border-top border-secondary">
                    <td class="text-start fw-bold">Nota Final RA</td>
                    <td class="fw-bold fs-5" id="modal-ra-score"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p class="small text-muted mt-2 mb-0"><i class="fas fa-info-circle me-1"></i>Las notas por criterio se ponderan según los pesos configurados en tu Mapeo Curricular para calcular la nota final del RA.</p>
          </div>
        </div>
      </div>
    </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
    modal = document.getElementById('ra-details-modal');
  }
  
  document.getElementById('modal-ra-id').innerText = ra;
  document.getElementById('modal-ra-student').innerText = studentName;
  document.getElementById('modal-ra-score').innerText = raScore;
  
  let tb = '';
  const crits = Object.keys(critData).sort();
  if (crits.length === 0) {
    tb = '<tr><td colspan="2" class="text-muted py-3">No hay datos de criterios evaluados.</td></tr>';
  } else {
    crits.forEach(c => {
      const v = critData[c];
      const color = v >= 5 ? 'text-success' : 'text-danger fw-bold';
      tb += `<tr><td class="text-start fw-bold">Crit ${c}</td><td class="${color}">${v.toFixed(2)}</td></tr>`;
    });
  }
  document.getElementById('modal-ra-body').innerHTML = tb;
  
  const bsModal = new bootstrap.Modal(modal);
  bsModal.show();
};


// Almacenamiento local de desgloses de rúbrica para recordar selecciones por alumno
let rubricaBreakdowns = {};
try {
  const stored = localStorage.getItem('gradebook_rubrica_breakdowns');
  if (stored) rubricaBreakdowns = JSON.parse(stored);
} catch (e) {}

window._updateRubricaTotal = function() {
  const inputs = document.querySelectorAll('.rubrica-pt-input');
  let total = 0;
  inputs.forEach(inp => {
    const v = parseFloat(inp.value);
    if (!isNaN(v)) total += v;
  });
  if (total > 10) total = 10;
  const finalVal = parseFloat(total.toFixed(2));
  const finalInput = document.getElementById('rubrica-nota-final');
  if (finalInput) finalInput.value = finalVal;
  
  const displayBadge = document.getElementById('rubrica-total-display-badge');
  if (displayBadge) {
    displayBadge.innerText = `${finalVal.toFixed(2)} / 10 pts`;
    if (finalVal >= 9) {
      displayBadge.className = 'badge fs-5 bg-success px-3 py-2';
    } else if (finalVal >= 5) {
      displayBadge.className = 'badge fs-5 bg-primary px-3 py-2';
    } else {
      displayBadge.className = 'badge fs-5 bg-danger px-3 py-2';
    }
  }
};

window._selectRubricaLevel = function(critIdx, lvlIdx, pts) {
  const inputEl = document.getElementById(`rubrica-val-${critIdx}`);
  if (inputEl) inputEl.value = pts;
  
  const rowEl = document.getElementById(`rubrica-row-${critIdx}`);
  if (rowEl) {
    const cards = rowEl.querySelectorAll('.rubrica-level-card');
    cards.forEach((card, idx) => {
      if (idx === lvlIdx) {
        card.classList.add('selected');
        card.classList.remove('border-secondary', 'bg-opacity-10', 'border-primary', 'bg-primary');
      } else {
        card.classList.remove('selected', 'border-primary', 'bg-primary', 'bg-opacity-25', 'shadow-sm');
        card.classList.add('border-secondary', 'bg-opacity-10');
      }
    });
    const ptsBadge = rowEl.querySelector('.rubrica-selected-pts');
    if (ptsBadge) ptsBadge.innerText = `${Number(pts).toFixed(2)} pts`;
  }
  
  window._updateRubricaTotal();
};

window._setRubricaRowGrade = function(rowIdx, val, clickedBox) {
  const rowEl = document.getElementById(`rubrica-row-${rowIdx}`);
  const inputEl = document.getElementById(`rubrica-val-${rowIdx}`);
  if (inputEl) inputEl.value = val;
  
  if (rowEl) {
    const boxes = rowEl.querySelectorAll('.rubrica-box');
    boxes.forEach(box => {
      const boxVal = parseFloat(box.getAttribute('data-val') || 0);
      if (boxVal <= val && boxVal > 0) {
        box.classList.remove('text-muted', 'border-secondary', 'bg-dark');
        box.classList.add('bg-primary', 'text-white', 'border-primary');
      } else if (boxVal === 0 && val === 0) {
        box.classList.remove('text-muted', 'border-secondary', 'bg-dark');
        box.classList.add('bg-danger', 'text-white', 'border-danger');
      } else {
        box.classList.add('text-muted', 'border-secondary');
        box.classList.remove('bg-primary', 'bg-danger', 'text-white', 'border-primary', 'border-danger');
      }
    });
  }
  
  window._updateRubricaTotal();
};

window._setRubricaAllMax = function() {
  const ctx = window.currentRubricaContext;
  if (!ctx) return;
  const bId = ctx.taskId.split(':')[1];
  const bDef = window.BLOQUES.find(x => x.id == bId);
  if (!bDef || !bDef.rubricaDocente) return;
  
  const isStructured = typeof bDef.rubricaDocente[0] === 'object';
  if (isStructured) {
    bDef.rubricaDocente.forEach((c, idx) => {
      const highestNivelIdx = (c.niveles && c.niveles.length > 0) ? (c.niveles.length - 1) : -1;
      const pts = highestNivelIdx !== -1 ? c.niveles[highestNivelIdx].pts : c.maxPts;
      window._selectRubricaLevel(idx, highestNivelIdx, pts);
    });
  } else {
    bDef.rubricaDocente.forEach((r, idx) => {
      let maxPts = 10;
      const match = r.match(/\((\d+(?:\.\d+)?)\s*pts?\)/i);
      if (match) maxPts = parseFloat(match[1]);
      const rowEl = document.getElementById(`rubrica-row-${idx}`);
      const lastBox = rowEl ? rowEl.querySelector(`.rubrica-box[data-val="${maxPts}"]`) : null;
      window._setRubricaRowGrade(idx, maxPts, lastBox);
    });
  }
};

window._clearRubricaSelection = function() {
  const ctx = window.currentRubricaContext;
  if (!ctx) return;
  const bId = ctx.taskId.split(':')[1];
  const bDef = window.BLOQUES.find(x => x.id == bId);
  if (!bDef || !bDef.rubricaDocente) return;
  
  const isStructured = typeof bDef.rubricaDocente[0] === 'object';
  if (isStructured) {
    bDef.rubricaDocente.forEach((c, idx) => {
      const inputEl = document.getElementById(`rubrica-val-${idx}`);
      if (inputEl) inputEl.value = 0;
      const rowEl = document.getElementById(`rubrica-row-${idx}`);
      if (rowEl) {
        rowEl.querySelectorAll('.rubrica-level-card').forEach(card => {
          card.classList.remove('selected', 'border-primary', 'bg-primary', 'bg-opacity-25', 'shadow-sm');
          card.classList.add('border-secondary', 'bg-opacity-10');
        });
        const ptsBadge = rowEl.querySelector('.rubrica-selected-pts');
        if (ptsBadge) ptsBadge.innerText = '0.00 pts';
      }
    });
  } else {
    bDef.rubricaDocente.forEach((r, idx) => {
      const rowEl = document.getElementById(`rubrica-row-${idx}`);
      const firstBox = rowEl ? rowEl.querySelector(`.rubrica-box:first-child`) : null;
      window._setRubricaRowGrade(idx, 0, firstBox);
    });
  }
  window._updateRubricaTotal();
};

window._saveRubricaGrade = async function() {
  const ctx = window.currentRubricaContext;
  if (!ctx) return;
  const finalScore = document.getElementById('rubrica-nota-final')?.value;
  if (finalScore === undefined || finalScore === '') return;
  
  // Guardar estado del desglose de criterios para este alumno
  const breakdown = {};
  document.querySelectorAll('.rubrica-pt-input').forEach((inp, idx) => {
    breakdown[idx] = parseFloat(inp.value) || 0;
  });
  if (!rubricaBreakdowns[ctx.uid]) rubricaBreakdowns[ctx.uid] = {};
  rubricaBreakdowns[ctx.uid][ctx.taskId] = breakdown;
  try {
    localStorage.setItem('gradebook_rubrica_breakdowns', JSON.stringify(rubricaBreakdowns));
  } catch(e) {}

  if (!manualGrades[ctx.uid]) manualGrades[ctx.uid] = {};
  manualGrades[ctx.uid][ctx.taskId] = parseFloat(finalScore);
  manualGrades[ctx.uid]._rubricas = rubricaBreakdowns[ctx.uid];

  // Persistir en Firestore de inmediato
  try {
    if (typeof currentClase !== 'undefined' && currentClase && currentClase.id && typeof fb !== 'undefined' && fb && typeof db !== 'undefined' && db) {
      await fb.setDoc(fb.doc(db, 'clases', currentClase.id, 'notas', ctx.uid), {
        [ctx.taskId]: parseFloat(finalScore),
        _rubricas: {
          [ctx.taskId]: breakdown
        }
      }, { merge: true });
    }
  } catch(err) {
    console.warn('Persistencia directa a Firestore en _saveRubricaGrade diferida:', err);
  }
  
  const inputEl = document.querySelector(`input.grade-input[data-uid="${ctx.uid}"][data-tid="${ctx.taskId}"]`);
  if (inputEl) {
    inputEl.value = finalScore;
    inputEl.classList.add('border-warning');
    if (window._saveManualGrade) {
       window._saveManualGrade(inputEl);
    } else {
       inputEl.dispatchEvent(new Event('input', { bubbles: true }));
       inputEl.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  
  const modal = bootstrap.Modal.getInstance(document.getElementById('modalRubrica'));
  if (modal) modal.hide();
};

window.currentRubricaContext = null;

window._toggleVisibilityFromModal = async function(taskId) {
  await window._toggleVisibility(taskId);
  const visContainer = document.getElementById('rubrica-modal-vis-container');
  if (visContainer) {
    const isVis = visibilityConfig[taskId] === true;
    visContainer.innerHTML = `
      <button type="button" class="btn btn-sm ${isVis ? 'btn-success text-white' : 'btn-outline-secondary text-light'} text-nowrap" 
              onclick="window._toggleVisibilityFromModal('${taskId}')" 
              title="${isVis ? 'Rúbrica y nota VISIBLES para alumnos (clic para ocultar)' : 'Rúbrica y nota OCULTAS para alumnos (clic para mostrar)'}">
        <i class="fas ${isVis ? 'fa-eye' : 'fa-eye-slash'} me-1"></i> ${isVis ? 'Rúbrica Visible' : 'Rúbrica Oculta'}
      </button>
    `;
  }
};

window.syncVisibilityFromClase = function(newVis) {
  visibilityConfig = { ...newVis };
  renderGradebookTasks();
  renderGradebookRAs();
};

window._openRubricaModal = function(uid, taskId, stNombre) {
  stNombre = unescape(stNombre);
  const bId = taskId.split(':')[1];
  const bDef = window.BLOQUES.find(x => x.id == bId);
  if (!bDef || !bDef.rubricaDocente) return;
  
  window.currentRubricaContext = { uid, taskId };
  document.getElementById('rubrica-alumno-name').innerText = `Alumno: ${stNombre} | Tarea: ${bDef.nombre}`;
  
  const visContainer = document.getElementById('rubrica-modal-vis-container');
  if (visContainer) {
    const isVis = visibilityConfig[taskId] === true;
    visContainer.innerHTML = `
      <button type="button" class="btn btn-sm ${isVis ? 'btn-success text-white' : 'btn-outline-secondary text-light'} text-nowrap" 
              onclick="window._toggleVisibilityFromModal('${taskId}')" 
              title="${isVis ? 'Rúbrica y nota VISIBLES para alumnos (clic para ocultar)' : 'Rúbrica y nota OCULTAS para alumnos (clic para mostrar)'}">
        <i class="fas ${isVis ? 'fa-eye' : 'fa-eye-slash'} me-1"></i> ${isVis ? 'Rúbrica Visible' : 'Rúbrica Oculta'}
      </button>
    `;
  }
  
  const container = document.getElementById('rubrica-criterios-container');
  const isStructured = Array.isArray(bDef.rubricaDocente) && typeof bDef.rubricaDocente[0] === 'object';
  
  // Desglose previamente guardado para este alumno
  const savedBreakdown = rubricaBreakdowns[uid]?.[taskId] || null;
  const existingGrade = document.querySelector(`input.grade-input[data-uid="${uid}"][data-tid="${taskId}"]`)?.value || '';
  
  let html = '';
  
  if (isStructured) {
    let lastBloque = null;
    bDef.rubricaDocente.forEach((c, idx) => {
      if (c.bloque && c.bloque !== lastBloque) {
        html += `
          <div class="bg-primary bg-opacity-25 text-info fw-bold px-3 py-2 rounded mt-3 mb-2 border border-primary border-opacity-25 d-flex justify-content-between align-items-center">
            <span><i class="fas fa-layer-group me-2"></i>${c.bloque}</span>
          </div>
        `;
        lastBloque = c.bloque;
      }
      
      const cod = c.codigo || `C${idx + 1}`;
      const savedPt = savedBreakdown ? (savedBreakdown[idx] ?? 0) : 0;
      
      let nivelesCardsHtml = '';
      if (c.niveles && c.niveles.length > 0) {
        nivelesCardsHtml = `
          <div class="row row-cols-1 row-cols-md-4 g-2 mt-2">
            ${c.niveles.map((n, nIdx) => {
              const isSelected = savedBreakdown ? (Math.abs(n.pts - savedPt) < 0.001) : false;
              let badgeColor = 'bg-secondary';
              const nl = n.nombre.toLowerCase();
              if (nl.includes('mal')) badgeColor = 'bg-danger';
              else if (nl.includes('reg')) badgeColor = 'bg-warning text-dark';
              else if (nl.includes('muy') || nl.includes('excel')) badgeColor = 'bg-success';
              else if (nl.includes('bien') || nl.includes('logrado')) badgeColor = 'bg-info text-dark';
              
              const activeClass = isSelected ? 'selected' : 'border-secondary bg-opacity-10';
              
              return `
                <div class="col">
                  <div class="p-2 rounded border bg-dark rubrica-level-card ${activeClass} h-100" 
                       style="cursor: pointer; transition: all 0.2s;"
                       onclick="window._selectRubricaLevel(${idx}, ${nIdx}, ${n.pts})"
                       title="Seleccionar ${n.nombre} (${n.pts} pts)">
                    <div class="d-flex justify-content-between align-items-center mb-1">
                      <div class="d-flex align-items-center gap-1">
                        <span class="badge ${badgeColor}">${n.nombre}</span>
                        <span class="rubrica-check-badge"><i class="fas fa-check-circle me-1"></i>Elegido</span>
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
        <div class="card bg-dark bg-opacity-25 border-secondary mb-3 p-3 rubrica-row" id="rubrica-row-${idx}">
          <div class="d-flex justify-content-between align-items-start">
            <div>
              <span class="badge bg-secondary me-2">${cod}</span>
              <strong class="text-light">${c.criterio}</strong>
              ${c.orientacion ? `<div class="text-muted small mt-1 fst-italic"><i class="fas fa-info-circle me-1"></i>${c.orientacion}</div>` : ''}
            </div>
            <div class="d-flex align-items-center gap-2">
              <span class="badge bg-dark border border-secondary text-warning fs-6 rubrica-selected-pts">${Number(savedPt).toFixed(2)} pts</span>
              <span class="badge bg-secondary opacity-75 small">máx ${Number(c.maxPts).toFixed(2)}</span>
            </div>
          </div>
          ${nivelesCardsHtml}
          <input type="hidden" class="rubrica-pt-input" id="rubrica-val-${idx}" value="${savedPt}">
        </div>
      `;
    });
  } else {
    // Formato clásico con casillas 0, 0.25, 0.50...
    bDef.rubricaDocente.forEach((r, idx) => {
      let maxPts = 10;
      const match = r.match(/\((\d+(?:\.\d+)?)\s*pts?\)/i);
      if (match) {
        maxPts = parseFloat(match[1]);
      }
      const numBoxes = Math.round(maxPts / 0.25);
      
      let boxesHtml = '';
      boxesHtml += `<div class="rubrica-box text-muted border border-secondary rounded-1 d-inline-block text-center me-1 mb-1" 
                         style="width: 30px; height: 30px; line-height: 28px; cursor: pointer; font-size: 0.8rem;"
                         onclick="window._setRubricaRowGrade(${idx}, 0, this)" title="0 pts">0</div>`;
                         
      for(let i=1; i<=numBoxes; i++) {
        const val = i * 0.25;
        boxesHtml += `<div class="rubrica-box text-muted border border-secondary rounded-1 d-inline-block text-center me-1 mb-1" 
                           style="width: 35px; height: 30px; line-height: 28px; cursor: pointer; font-size: 0.8rem;"
                           data-val="${val}"
                           onclick="window._setRubricaRowGrade(${idx}, ${val}, this)" title="${val} pts">${val}</div>`;
      }
      
      const savedPt = savedBreakdown ? (savedBreakdown[idx] ?? 0) : 0;
      
      html += `
        <div class="mb-3 border-bottom border-secondary pb-2 rubrica-row" id="rubrica-row-${idx}">
          <label class="form-label text-light mb-1">${r}</label>
          <div class="d-flex flex-wrap align-items-center mt-1">
            ${boxesHtml}
            <input type="hidden" class="rubrica-pt-input" id="rubrica-val-${idx}" value="${savedPt}">
          </div>
        </div>
      `;
    });
  }
  
  container.innerHTML = html;
  
  const finalInput = document.getElementById('rubrica-nota-final');
  if (finalInput) finalInput.value = existingGrade || '';
  
  window._updateRubricaTotal();
  if (existingGrade && (!savedBreakdown || Object.keys(savedBreakdown).length === 0)) {
    // Si tenía nota pero sin desglose previo, mantener la nota asignada
    if (finalInput) finalInput.value = existingGrade;
    const displayBadge = document.getElementById('rubrica-total-display-badge');
    if (displayBadge) displayBadge.innerText = `${parseFloat(existingGrade).toFixed(2)} / 10 pts`;
  }
  
  const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('modalRubrica'));
  modal.show();
};

// ============================================================================
// NAVEGACIÓN Y COMPORTAMIENTO DE INPUTS DE NOTAS (TABULADOR VERTICAL ENTRE ALUMNOS)
// ============================================================================
function handleGradeInputNavigation(currentInput, isShift = false) {
  if (!currentInput) return;

  // 1. Sincronizar inmediatamente el valor en memoria y destacar visualmente si es manual
  const val = currentInput.value.trim();
  const uid = currentInput.dataset.uid;
  const tid = currentInput.dataset.tid;
  if (uid && tid) {
    if (!manualGrades[uid]) manualGrades[uid] = {};
    if (val !== '') {
      manualGrades[uid][tid] = parseFloat(val);
      currentInput.dataset.isManual = 'true';
      currentInput.classList.add('border-warning');
    } else {
      delete manualGrades[uid][tid];
      currentInput.dataset.isManual = 'false';
      currentInput.classList.remove('border-warning');
    }
  }

  // 2. Localizar todos los inputs de la misma columna (misma tarea) en orden visual (top-down)
  const colInputs = Array.from(document.querySelectorAll(`input.grade-input[data-tid="${CSS.escape(tid)}"]`));
  if (colInputs.length === 0) return;

  const currentIndex = colInputs.indexOf(currentInput);
  if (currentIndex === -1) return;

  let targetInput = null;

  if (!isShift) {
    // Tabulador o Enter: BAJAR al siguiente alumno en la misma columna
    if (currentIndex + 1 < colInputs.length) {
      targetInput = colInputs[currentIndex + 1];
    } else {
      // Si llegó al último alumno de la columna:
      // Si estamos en la vista 'Por Alumno', pasar al primer alumno de la siguiente columna/tarea
      const firstRow = document.querySelector('#gradebook-tasks-container tbody tr');
      const firstRowInputs = Array.from(firstRow ? firstRow.querySelectorAll('input.grade-input') : []);
      const taskIds = firstRowInputs.map(inp => inp.dataset.tid);
      const curTaskIdx = taskIds.indexOf(tid);
      if (curTaskIdx !== -1 && curTaskIdx + 1 < taskIds.length) {
        const nextTid = taskIds[curTaskIdx + 1];
        const nextColInputs = Array.from(document.querySelectorAll(`input.grade-input[data-tid="${CSS.escape(nextTid)}"]`));
        if (nextColInputs.length > 0) targetInput = nextColInputs[0];
      }
      if (!targetInput) {
        targetInput = colInputs[0]; // volver al inicio de la columna
      }
    }
  } else {
    // Shift + Tabulador: SUBIR al alumno anterior en la misma columna
    if (currentIndex - 1 >= 0) {
      targetInput = colInputs[currentIndex - 1];
    } else {
      // Si está en el primer alumno, subir al último alumno de la columna anterior
      const firstRow = document.querySelector('#gradebook-tasks-container tbody tr');
      const firstRowInputs = Array.from(firstRow ? firstRow.querySelectorAll('input.grade-input') : []);
      const taskIds = firstRowInputs.map(inp => inp.dataset.tid);
      const curTaskIdx = taskIds.indexOf(tid);
      if (curTaskIdx > 0) {
        const prevTid = taskIds[curTaskIdx - 1];
        const prevColInputs = Array.from(document.querySelectorAll(`input.grade-input[data-tid="${CSS.escape(prevTid)}"]`));
        if (prevColInputs.length > 0) targetInput = prevColInputs[prevColInputs.length - 1];
      }
      if (!targetInput) {
        targetInput = colInputs[colInputs.length - 1]; // ir al final de la columna
      }
    }
  }

  if (targetInput) {
    targetInput.focus();
    targetInput.select();
    targetInput.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

if (!window._gradebookKeydownAttached) {
  window._gradebookKeydownAttached = true;

  // Interceptar Tabulador y Enter para bajar al siguiente alumno
  document.addEventListener('keydown', (e) => {
    if (!e.target || !e.target.matches('input.grade-input')) return;
    if (e.key === 'Tab' || e.key === 'Enter') {
      e.preventDefault();
      handleGradeInputNavigation(e.target, e.shiftKey);
    }
  });

  // Evitar que la rueda del ratón cambie la nota accidentalmente al hacer scroll
  document.addEventListener('wheel', (e) => {
    if (e.target && e.target.matches('input.grade-input') && document.activeElement === e.target) {
      e.preventDefault();
    }
  }, { passive: false });

  // Sincronizar en memoria y marcar borde amarillo al teclear
  document.addEventListener('input', (e) => {
    if (!e.target || !e.target.matches('input.grade-input')) return;
    const inp = e.target;
    const val = inp.value.trim();
    const uid = inp.dataset.uid;
    const tid = inp.dataset.tid;
    if (uid && tid) {
      if (!manualGrades[uid]) manualGrades[uid] = {};
      if (val !== '') {
        manualGrades[uid][tid] = parseFloat(val);
        inp.dataset.isManual = 'true';
        inp.classList.add('border-warning');
      } else {
        delete manualGrades[uid][tid];
        inp.dataset.isManual = 'false';
        inp.classList.remove('border-warning');
      }
    }
  });
}

