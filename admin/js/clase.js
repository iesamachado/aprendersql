import { initAdminPage, showAdminToast } from './shared.js';
import { initGradebook } from './gradebook.js?v=7';
import { parseRubricaInput, rubricaToMarkdown, rubricaToCSV, validateRubrica } from './rubrica-parser.js';
import { initDiceBear, getUserAvatarImgHtml } from '../../js/avatar-utils.js';
import { ACTS as GTA_ACTS, MISSIONS as GTA_MISSIONS, loadGtaMissions } from '../../gtasql/js/missions.js';
import { ACTS as POKE_ACTS, MISSIONS as POKE_MISSIONS, loadPokeMissions } from '../../pokesql/js/missions.js';
import { TIERS as MINE_TIERS, CHALLENGES as MINE_CHALLENGES, PICKAXES as MINE_PICKAXES, MINE_MAX_XP, getChallengeXp, computePickaxeLevel, loadMineChallenges } from '../../minesql/js/challenges.js';
import { OPT_CATEGORIES as FIFA_CATEGORIES, RA5_EXERCISES as FIFA_EXERCISES, FIFA_MAX_EXERCISE_XP, loadFifaExercises } from '../../fifasql/js/exercises.js';
import { getTeamById as getFifaTeamById } from '../../fifasql/js/laliga-data.js';
import { renderClubJerseySvg as renderFifaJerseySvg } from '../../fifasql/js/match-engine.js';
import { StadiumSoundFX } from '../../fifasql/js/optimizer-engine.js';
import {
  buildParticipantSnapshot,
  createKnockoutTournament,
  simulateTournamentMatch,
  simulateCurrentRound,
  getNextPlayableMatch,
  renderBracketHtml
} from '../../fifasql/js/tournament-engine.js';

const GTA_ACT_XP = { 1: 10, 2: 20, 3: 30, 4: 40, 5: 50 };
const GTA_MAX_XP = 900;
const GTA_MEDAL_IDS = ['gta_act1', 'gta_act2', 'gta_act3', 'gta_act4', 'gta_all', 'gta_clean'];
let _gtaByStudentCache = new Map();

const POKE_ACT_XP = { 1: 10, 2: 20, 3: 30, 4: 40, 5: 50 };
const POKE_MAX_XP = 900;
const POKE_MEDAL_IDS = ['poke_act1', 'poke_act2', 'poke_act3', 'poke_act4', 'poke_all', 'poke_clean'];
let _pokeByStudentCache = new Map();

const MINE_MEDAL_IDS = ['mine_t1', 'mine_t2', 'mine_t3', 'mine_t4', 'mine_all', 'mine_clean'];
let _mineByStudentCache = new Map();

const FIFA_MAX_TOTAL_XP = FIFA_MAX_EXERCISE_XP + 240;
const FIFA_MEDAL_IDS = ['fifa_first_train', 'fifa_sql_master', 'fifa_index_pro', 'fifa_ra5_legend', 'fifa_first_win', 'fifa_pvp_champ', 'fifa_cup_winner'];
let _fifaByStudentCache = new Map();
let _fifaTorneoMatchTimer = null;
const _fifaTorneoSfx = new StadiumSoundFX();

// Exponer funciones globales para onclick inmediatamente (evita errores si el usuario hace click muy rápido)
window._syncPendingStudents = syncPendingStudents;
window._addAlumnoToClass = addAlumnoToClass;
window._removeFromClass = removeFromClass;
window._removePendingEmail = removePendingEmail;
window._saveBloques = saveBloques;
window._saveTandas = saveTandas;
window._verResultados = verResultados;
window._toggleTandaRevision = toggleTandaRevision;
window._openTeacherExamReview = openTeacherExamReview;
window._backToExamList = renderTeacherExamStudentList;
window._reevaluateExamAnswer = reevaluateExamAnswer;
window._restoreAutoExamAnswer = restoreAutoExamAnswer;
window._openEditTareaOffline = openEditTareaOffline;
window._openEditTareaModalSelector = openEditTareaModalSelector;
window._onTareaSelectChanged = onTareaSelectChanged;
window._saveTareaOfflineChanges = saveTareaOfflineChanges;
window._resetTareaOfflineOriginal = resetTareaOfflineOriginal;
window._switchRubricaTab = switchRubricaTab;
window._loadRubricaTemplate = loadRubricaTemplate;
window._clearRubricaText = clearRubricaText;
window._onRubricaInputChanged = onRubricaInputChanged;

let db, fb;
const claseId = new URLSearchParams(window.location.search).get('id');
if (!claseId) window.location.href = 'clases.html';

let claseActual = null;
let currentBloquesActivos = [];
let currentExamenesActivos = [];
let currentExamenesFechas = {};
let currentTandasModo = {};
let currentTandasIds = [];
let claseCurriculum = null;
let currentEditingTareaId = null;

// Backup de bloques originales para poder restablecer (clonación profunda)
if (!window._ORIGINAL_BLOQUES && window.BLOQUES) {
  window._ORIGINAL_BLOQUES = JSON.parse(JSON.stringify(window.BLOQUES));
}

function applyTareasOfflineConfig(config = {}) {
  if (!window.BLOQUES || !window._ORIGINAL_BLOQUES) return;
  window.BLOQUES.forEach(b => {
    const orig = window._ORIGINAL_BLOQUES.find(o => o.id === b.id);
    if (!orig) return;
    if (config && config[b.id]) {
      b.nombre = config[b.id].nombre !== undefined ? config[b.id].nombre : orig.nombre;
      b.desc = config[b.id].desc !== undefined ? config[b.id].desc : orig.desc;
      b.rubricaDocente = config[b.id].rubricaDocente !== undefined ? config[b.id].rubricaDocente : (orig.rubricaDocente ? JSON.parse(JSON.stringify(orig.rubricaDocente)) : undefined);
      b.rubricaRaw = config[b.id].rubricaRaw !== undefined ? config[b.id].rubricaRaw : orig.rubricaRaw;
      b.isCustomized = true;
    } else {
      b.nombre = orig.nombre;
      b.desc = orig.desc;
      b.rubricaDocente = orig.rubricaDocente ? JSON.parse(JSON.stringify(orig.rubricaDocente)) : undefined;
      b.rubricaRaw = orig.rubricaRaw;
      b.isCustomized = false;
    }
  });
}

window._openClassroomSyncModal = async () => {
  const token = localStorage.getItem('gclassroom_token');
  if (!token) {
    showAdminToast('⚠️', 'Falta autorización. Cierra sesión y entra con Google para dar permisos a Classroom.', 'warning');
    return;
  }
  
  const modalEl = document.getElementById('classroom-sync-modal');
  const modal = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
  modal.show();

  const coursesList = document.getElementById('classroom-sync-courses-list');
  coursesList.innerHTML = '<div class="text-center py-4 text-muted"><i class="fas fa-spinner fa-spin"></i> Cargando tus cursos...</div>';
  document.getElementById('classroom-sync-options').style.display = 'none';
  document.getElementById('btn-execute-sync').style.display = 'none';
  document.getElementById('classroom-sync-status').style.display = 'none';

  try {
    const res = await fetch('https://classroom.googleapis.com/v1/courses?teacherId=me&courseStates=ACTIVE', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Token expirado. Vuelve a iniciar sesión.');
    const data = await res.json();
    
    if (!data.courses || data.courses.length === 0) {
      coursesList.innerHTML = '<div class="text-muted p-2">No se encontraron cursos activos.</div>';
      return;
    }

    let html = '';
    data.courses.forEach(c => {
      html += `
        <label class="list-group-item bg-dark border-secondary text-white d-flex align-items-center gap-2" style="cursor:pointer">
          <input class="form-check-input" type="radio" name="classroom_course" value="${c.id}" onchange="window._selectClassroomCourse()">
          <div>
            <div>${c.name}</div>
            <div class="text-muted small">${c.section || ''}</div>
          </div>
        </label>
      `;
    });
    coursesList.innerHTML = html;
  } catch (e) {
    coursesList.innerHTML = `<div class="text-danger p-2">Error: ${e.message}</div>`;
  }
};

window._selectClassroomCourse = () => {
  document.getElementById('classroom-sync-options').style.display = 'block';
  document.getElementById('btn-execute-sync').style.display = 'block';
};

window._executeClassroomSync = async () => {
  const token = localStorage.getItem('gclassroom_token');
  const courseRadio = document.querySelector('input[name="classroom_course"]:checked');
  if (!courseRadio || !token) return;
  const courseId = courseRadio.value;
  const policy = document.getElementById('classroom-sync-policy').value;
  
  // Guardar el curso vinculado si no estaba
  if (claseActual.classroomCourseId !== courseId) {
    try {
      await fb.updateDoc(fb.doc(db, 'clases', claseId), { classroomCourseId: courseId });
      claseActual.classroomCourseId = courseId;
    } catch(e) { console.error(e); }
  }
  
  const statusDiv = document.getElementById('classroom-sync-status');
  statusDiv.style.display = 'block';
  statusDiv.className = 'alert alert-info mt-3';
  statusDiv.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Sincronizando notas...';

  try {
    if (!currentTandasIds || currentTandasIds.length === 0) {
       statusDiv.className = 'alert alert-warning mt-3';
       statusDiv.innerHTML = 'No hay tandas asignadas para sincronizar.';
       return;
    }
    
    let processed = 0;
    
    // Obtenemos los alumnos de Classroom para mapear email -> studentId
    const studentsRes = await fetch(`https://classroom.googleapis.com/v1/courses/${courseId}/students`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (studentsRes.status === 401) {
      statusDiv.style.display = 'none';
      if (confirm('La sesión de Google Classroom ha caducado. ¿Quieres renovarla ahora?')) {
        await window._renewClassroomToken();
      }
      return;
    }
    const studentsData = await studentsRes.json();
    const studentsMap = {};
    if (studentsData.students) {
      studentsData.students.forEach(s => {
        if (s.profile && s.profile.emailAddress) {
          studentsMap[s.profile.emailAddress.toLowerCase()] = s.userId;
        }
      });
    }

    // 1. Conseguir CourseWorks y Topics de Classroom
    const [cwRes, topRes] = await Promise.all([
      fetch(`https://classroom.googleapis.com/v1/courses/${courseId}/courseWork`, { headers: { Authorization: `Bearer ${token}` } }),
      fetch(`https://classroom.googleapis.com/v1/courses/${courseId}/topics`, { headers: { Authorization: `Bearer ${token}` } })
    ]);
    const cwData = await cwRes.json();
    const topData = await topRes.json();
    
    const existingCW = cwData.courseWork || [];
    const existingTopics = topData.topic || [];

    for (const tId of currentTandasIds) {
      const title = `AprenderSQL: Ejercicios ${tId}`;
      let cwId = null;
      
      const found = existingCW.find(c => c.title === title);
      if (found) {
        cwId = found.id;
      } else {
        // Encontrar/crear el Topic
        const bloqueData = window.BLOQUES.find(b => String(b.id) === String(tId));
        const topicName = getTopicNameForClassroom(bloqueData);
        let topicId = null;
        
        const foundTopic = existingTopics.find(t => t.name.toLowerCase() === topicName.toLowerCase());
        if (foundTopic) {
          topicId = foundTopic.topicId;
        } else {
          try {
            const createTopRes = await fetch(`https://classroom.googleapis.com/v1/courses/${courseId}/topics`, {
              method: 'POST',
              headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: topicName })
            });
            const createTopData = await createTopRes.json();
            if (createTopData.topicId) {
              topicId = createTopData.topicId;
              existingTopics.push({ name: topicName, topicId: topicId });
            }
          } catch(e) {}
        }

        // Crear CourseWork
        const bodyData = {
          title: title,
          description: `Tanda de ejercicios generada desde AprenderSQL.`,
          state: 'PUBLISHED',
          workType: 'ASSIGNMENT',
          maxPoints: 10
        };
        if (topicId) bodyData.topicId = topicId;

        const createRes = await fetch(`https://classroom.googleapis.com/v1/courses/${courseId}/courseWork`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyData)
        });
        const createData = await createRes.json();
        if (createData.id) cwId = createData.id;
      }

      if (!cwId) continue;

      // 2. Volcar notas
      const q = fb.query(fb.collection(db, 'intentos_tandas'), fb.where('claseId', '==', claseId), fb.where('tandaId', '==', tId));
      const snap = await fb.getDocs(q);
      const userGrades = {};
      
      snap.forEach(doc => {
        const d = doc.data();
        if (!userGrades[d.email]) userGrades[d.email] = [];
        userGrades[d.email].push(d);
      });

      for (const [email, intentos] of Object.entries(userGrades)) {
        const studentId = studentsMap[email.toLowerCase()];
        if (!studentId) continue;

        let notaToSync = 0;
        if (policy === 'best') {
           notaToSync = Math.max(...intentos.map(i => i.nota || 0));
        } else if (policy === 'first') {
           const sorted = intentos.sort((a,b) => (a.fecha?.seconds || 0) - (b.fecha?.seconds || 0));
           notaToSync = sorted[0].nota || 0;
        } else {
           const sorted = intentos.sort((a,b) => (b.fecha?.seconds || 0) - (a.fecha?.seconds || 0));
           notaToSync = sorted[0].nota || 0;
        }

        // Obtener la submission del alumno
        const subRes = await fetch(`https://classroom.googleapis.com/v1/courses/${courseId}/courseWork/${cwId}/studentSubmissions?userId=${studentId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const subData = await subRes.json();
        if (subData.studentSubmissions && subData.studentSubmissions.length > 0) {
          const subId = subData.studentSubmissions[0].id;
          // Actualizar nota (solo acepta updateMask)
          await fetch(`https://classroom.googleapis.com/v1/courses/${courseId}/courseWork/${cwId}/studentSubmissions/${subId}?updateMask=assignedGrade,draftGrade`, {
            method: 'PATCH',
            headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ assignedGrade: parseFloat(notaToSync.toFixed(2)), draftGrade: parseFloat(notaToSync.toFixed(2)) })
          });
        }
      }
      processed++;
    }

    statusDiv.className = 'alert alert-success mt-3';
    statusDiv.innerHTML = `<i class="fas fa-check-circle me-2"></i>Sincronizadas ${processed} tandas de ejercicios en Classroom.`;
  } catch (e) {
    statusDiv.className = 'alert alert-danger mt-3';
    statusDiv.innerHTML = `<i class="fas fa-exclamation-triangle me-2"></i>Error: ${e.message}`;
  }
};

function getTopicNameForClassroom(bloque) {
  if (!bloque) return 'General';
  let numStr = null;
  
  // Buscar a qué tema pertenece (Tema X.Y o a través de temaRef)
  const match = bloque.nombre.match(/^Tema\s+(\d+)/i);
  if (match) {
    numStr = match[1];
  } else if (bloque.temaRef) {
    const parent = window.BLOQUES.find(b => b.id === bloque.temaRef);
    if (parent) {
      const pMatch = parent.nombre.match(/^Tema\s+(\d+)/i);
      if (pMatch) numStr = pMatch[1];
    }
  }

  if (numStr) {
    const isSegundo = claseActual && claseActual.modulo === '0377';
    if (!isSegundo) { // 1º ASIR
      if (numStr === '1') return 'U1: Introducción a los SGBD';
      if (numStr === '2') return 'U2: Diseño Lógico y Conceptual';
      if (numStr === '3') return 'U3: Modelo Físico de Datos (DDL)';
      if (numStr === '4') return 'U4: Consultas en SQL (DML)';
      if (numStr === '5') return 'U5: Programación y Modificación de Datos';
      return `U${numStr}: Bases de Datos`;
    } else { // 2º ASIR
      if (numStr === '1') return 'U1: Instalación de SGBD';
      if (numStr === '2') return 'U2: Configuración y Arquitectura';
      if (numStr === '3') return 'U3: Seguridad y Control de Acceso';
      if (numStr === '4') return 'U4: Automatización Avanzada';
      if (numStr === '5') return 'U5: Optimización de Rendimiento';
      if (numStr === '6') return 'U6: Alta Disponibilidad';
      return `U${numStr}: Administración SGBD`;
    }
  }
  
  if (bloque.tipo === 'tarea') return 'Proyectos y Tareas';
  return 'Ejercicios Prácticos';
}
window._copyTaskToClipboard = (bloqueId) => {
  const bloque = window.BLOQUES.find(b => b.id == bloqueId);
  if (!bloque) return;
  
  const url = `https://iesamachado.github.io/aprendersql/task/teoria.html?bloqueId=${bloque.id}&claseId=${claseId}`;
  
  let text = `📋 ${bloque.nombre}\n\n`;
  const cleanDesc = (bloque.desc || '').replace(/<br\s*[\/]?>/gi, '\n').replace(/<[^>]*>/g, '');
  text += `${cleanDesc}\n\n`;
  
  if (bloque.rubricaDocente && bloque.rubricaDocente.length > 0) {
    text += `✅ RÚBRICA / OBJETIVOS:\n`;
    bloque.rubricaDocente.forEach(r => {
      if (typeof r === 'object' && r.criterio) {
        text += `• [${r.codigo || '•'}] ${r.criterio} (${Number(r.maxPts).toFixed(2)} pts)\n`;
      } else {
        text += `• ${r}\n`;
      }
    });
    text += `\n`;
  }
  
  text += `🔗 INSTRUCCIONES COMPLETAS:\n${url}`;
  
  const el = document.createElement('textarea');
  el.value = text;
  document.body.appendChild(el);
  el.select();
  document.execCommand('copy');
  document.body.removeChild(el);
  
  showAdminToast('✅', 'Enunciado copiado al portapapeles', 'success');
};

async function loadClase() {
  const snap = await fb.getDoc(fb.doc(db, 'clases', claseId));
  if (!snap.exists()) {
    showAdminToast('❌', 'Clase no encontrada', 'error');
    setTimeout(() => window.location.href = 'clases.html', 1500);
    return;
  }
  
  claseActual = snap.data();
  claseActual.id = claseId;
  currentBloquesActivos = claseActual.bloquesActivos || [];
  currentExamenesActivos = claseActual.examenesActivos || [];
  currentExamenesFechas = claseActual.examenesFechas || {};
  currentTandasModo = claseActual.tandasModo || {};
  currentTandasIds = claseActual.tandasIds || [];
  claseActual.tareasOfflineConfig = claseActual.tareasOfflineConfig || {};
  
  // Aplicar personalizaciones de tareas offline para esta clase
  applyTareasOfflineConfig(claseActual.tareasOfflineConfig);
  
  claseCurriculum = claseActual.curriculum;
  if (!claseCurriculum) {
    try {
      const tmplSnap = await fb.getDoc(fb.doc(db, 'usuarios', claseActual.docenteId, 'curriculum', 'plantilla'));
      if (tmplSnap.exists()) claseCurriculum = tmplSnap.data();
    } catch(e) { console.error("Could not load curriculum template", e); }
  }

  // Cargar configuración de visibilidad de notas y rúbricas
  try {
    const visSnap = await fb.getDoc(fb.doc(db, 'clases', claseId, 'config', 'visibilidad'));
    window.claseVisibilidad = visSnap.exists() ? visSnap.data() : {};
  } catch(e) {
    window.claseVisibilidad = {};
  }

  document.getElementById('clase-detalle-titulo').textContent = claseActual.nombre;
  document.getElementById('clase-detalle-id').value = claseId;

  await initDiceBear();
  await renderAlumnos(claseActual);
  renderBloques(claseActual);
  renderExamenes(claseActual);
  renderGrid(claseActual);
  renderJuegosTab(claseActual);
  
  // Iniciar Cuaderno de Notas
  await initGradebook(claseActual, claseCurriculum, currentTandasIds, currentTandasModo, currentBloquesActivos, currentExamenesActivos);
}

function isTaskMapped(taskId) {
  if (!claseCurriculum) return false;
  
  const mods = ['0372', '0377'];
  for (const mod of mods) {
    if (claseCurriculum[mod] && claseCurriculum[mod].mapeo) {
      for (const ra in claseCurriculum[mod].mapeo) {
        for (const c in claseCurriculum[mod].mapeo[ra]) {
          if (claseCurriculum[mod].mapeo[ra][c].includes(taskId)) return true;
        }
      }
    }
  }
  return false;
}

async function renderAlumnos(clase) {
  const container = document.getElementById('clase-detalle-alumnos');
  container.innerHTML = '';

  const registradosIds = clase.alumnosIds || [];
  if (registradosIds.length === 0 && (clase.alumnosEmails || []).length === 0) {
    container.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-4">No hay alumnos en esta clase.</td></tr>';
    return;
  }

  const registradosEmails = [];
  const alumnosDataMap = {};
  window._claseAlumnosMap = alumnosDataMap;
  
  // Optimizacion: Consultar usuarios de la clase en lotes de 10 (límite de 'in' de Firestore)
  for (let i = 0; i < registradosIds.length; i += 10) {
    const chunk = registradosIds.slice(i, i + 10);
    const snap = await fb.getDocs(fb.query(fb.collection(db, 'usuarios'), fb.where('__name__', 'in', chunk)));
    snap.forEach(d => {
      alumnosDataMap[d.id] = d.data();
    });
  }

  // Crear lista de alumnos registrados y ordenar alfabéticamente
  const listaAlumnosRegistrados = [];
  for (const uid of registradosIds) {
    const alumno = alumnosDataMap[uid];
    if (alumno) {
      listaAlumnosRegistrados.push({ uid, ...alumno });
      if (alumno.email) registradosEmails.push(alumno.email);
    }
  }

  listaAlumnosRegistrados.sort((a, b) => {
    let keyA = a.apellidos ? `${a.apellidos} ${a.nombre || ''}` : (a.nombre || a.email || '');
    let keyB = b.apellidos ? `${b.apellidos} ${b.nombre || ''}` : (b.nombre || b.email || '');
    return keyA.trim().localeCompare(keyB.trim(), 'es', { sensitivity: 'base' });
  });

  window.currentListaAlumnosRegistrados = listaAlumnosRegistrados;

  for (const alumno of listaAlumnosRegistrados) {
    const uid = alumno.uid;
    const tr = document.createElement('tr');
    
    let displayNameHtml = '';
    if (alumno.apellidos && alumno.nombre) {
      displayNameHtml = `<span class="fw-bold text-info">${alumno.apellidos}</span>, <span class="text-light">${alumno.nombre}</span>`;
    } else {
      displayNameHtml = `<span class="fw-bold text-info">${alumno.nombre || '—'}</span>`;
    }

    const gremioBadge = alumno.gremio 
      ? `<span class="badge bg-black border border-secondary text-light py-1 px-2 d-inline-flex align-items-center gap-1" title="Gremio: ${alumno.gremio}"><span class="fs-6">${alumno.gremioIcono || '🛡️'}</span><span>${alumno.gremio}</span></span>`
      : `<span class="badge bg-secondary bg-opacity-25 text-muted" style="font-size:0.75rem;">Sin gremio</span>`;

    tr.innerHTML = `
      <td>
        <div class="d-flex align-items-center gap-2">
          ${getUserAvatarImgHtml({ uid, ...alumno }, 34)}
          <div>
            <div class="small">${displayNameHtml}</div>
            <div class="text-muted" style="font-size:0.7rem">${alumno.email}</div>
          </div>
        </div>
      </td>
      <td>
        ${gremioBadge}
      </td>
      <td>
        <span class="badge bg-warning text-dark me-1" title="Puntos Totales">⭐ ${alumno.puntosTotal || 0}</span>
        <span class="badge bg-danger text-white" title="Medallas conseguidas">🏅 ${alumno.logros?.length || 0}</span>
      </td>
      <td class="small"><span class="badge bg-success">${alumno.ejerciciosOK || 0} ej. superados</span></td>
      <td>
        <a class="btn btn-sm btn-outline-info me-1" href="alumno.html?uid=${uid}&claseId=${clase.id}" title="Ver perfil y ejercicios completados"><i class="fas fa-eye"></i></a>
        <button class="btn btn-sm btn-outline-primary me-1" onclick="window._openEditAlumnoModal('${uid}')" title="Editar Nombre y Apellidos"><i class="fas fa-edit"></i></button>
        <button class="btn btn-sm btn-outline-warning me-1" onclick="window._showMedallas('${uid}')" title="Ver Medallas"><i class="fas fa-medal"></i></button>
        <button class="btn btn-sm btn-outline-danger" onclick="window._removeFromClass('${uid}')" title="Eliminar alumno de la clase"><i class="fas fa-trash"></i></button>
      </td>
    `;
    container.appendChild(tr);
  }

  const pendingEmails = (clase.alumnosEmails || []).filter(e => !registradosEmails.includes(e));
  pendingEmails.sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

  if (pendingEmails.length > 0) {
    const pendingRow = document.createElement('tr');
    pendingRow.innerHTML = `<td colspan="5" class="bg-dark text-muted small fw-bold py-2"><i class="fas fa-envelope me-2"></i>Pendientes de registro (${pendingEmails.length}):</td>`;
    container.appendChild(pendingRow);
    
    pendingEmails.forEach(email => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td colspan="5">
          <div class="d-flex align-items-center justify-content-between">
            <div class="d-flex align-items-center gap-2">
              <div style="width:28px;height:28px;border-radius:50%;background:#334155;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:0.7rem"><i class="fas fa-envelope"></i></div>
              <div class="text-muted small">${email} <span class="badge bg-secondary ms-2">Pendiente</span></div>
            </div>
            <button class="btn btn-sm btn-outline-danger" onclick="window._removePendingEmail('${email}')" title="Eliminar invitación pendiente"><i class="fas fa-trash"></i></button>
          </div>
        </td>
      `;
      container.appendChild(tr);
    });
  }

  // ----- RENDER PODIO Y GREMIOS -----
  const alumnosData = Object.entries(alumnosDataMap).map(([id, data]) => ({ uid: id, ...data }));
  
  // Render Podio (Top 5)
  const podioContainer = document.getElementById('admin-podio-container');
  if (podioContainer) {
    const topAlumnos = [...alumnosData].sort((a,b) => (b.puntosTotal||0) - (a.puntosTotal||0)).slice(0,5);
    if(topAlumnos.length === 0) {
      podioContainer.innerHTML = '<div class="text-muted text-center">No hay datos suficientes.</div>';
    } else {
      const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
      podioContainer.innerHTML = topAlumnos.map((a, i) => `
        <div class="d-flex align-items-center justify-content-between p-3 mb-2 bg-black border border-secondary rounded">
          <div class="d-flex align-items-center gap-3">
            <span class="fs-4">${medals[i]}</span>
            ${getUserAvatarImgHtml(a, 38)}
            <div>
              <div class="fw-bold text-light">${a.nombre || a.email.split('@')[0]}</div>
              <div class="small text-muted">${a.gremio || 'Sin gremio'}</div>
            </div>
          </div>
          <span class="badge bg-warning text-dark fs-6">${a.puntosTotal || 0} pts</span>
        </div>
      `).join('');
    }
  }

  // Render Gremios
  const gremiosContainer = document.getElementById('admin-gremios-container');
  if (gremiosContainer) {
    const scores = {
      'La Orden del JOIN': { icon: '🛡️', pts: 0, count: 0, color: 'bg-primary' },
      'El Cártel del SELECT': { icon: '🗡️', pts: 0, count: 0, color: 'bg-success' },
      'La Hermandad del DROP': { icon: '🧙‍♂️', pts: 0, count: 0, color: 'bg-danger' },
      'Los Ninjas del WHERE': { icon: '🦂', pts: 0, count: 0, color: 'bg-warning' }
    };
    let totalPts = 0;
    
    alumnosData.forEach(a => {
      if (a.gremio && scores[a.gremio]) {
        const uPts = a.puntosTotal || 0;
        scores[a.gremio].pts += uPts;
        scores[a.gremio].count += 1;
        totalPts += uPts;
        
        if (!scores[a.gremio].mvp || uPts > scores[a.gremio].mvp.pts) {
          scores[a.gremio].mvp = { name: a.nombre || a.email || 'Anónimo', pts: uPts, userObj: a };
        }
      }
    });

    const sortedGremios = Object.entries(scores).sort((a,b) => b[1].pts - a[1].pts);
    if(totalPts === 0) totalPts = 1;

    gremiosContainer.innerHTML = sortedGremios.map(([name, data], idx) => {
      let gapHtml = '';
      if (idx > 0) {
        const prevData = sortedGremios[idx - 1][1];
        const ptsNeeded = prevData.pts - data.pts + 1;
        gapHtml = `<div class="text-danger small mt-1" style="font-size: 0.8rem;"><i class="fas fa-arrow-up"></i> ${ptsNeeded} pts para superar a ${sortedGremios[idx - 1][0]}</div>`;
      }
      
      let mvpHtml = '';
      if (data.mvp) {
        mvpHtml = `<div class="text-muted small mt-1 d-flex align-items-center gap-1" style="font-size: 0.8rem;"><i class="fas fa-star text-warning"></i> MVP: ${getUserAvatarImgHtml(data.mvp.userObj, 20)}<strong class="text-light">${data.mvp.name}</strong> (${data.mvp.pts} pts)</div>`;
      }

      return `
      <div class="mb-4 p-3 rounded shadow-sm" style="background: rgba(255,255,255,0.05); border-left: 4px solid var(--bs-${data.color.replace('bg-', '')}); transition: transform 0.2s ease-in-out;">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="fs-5 fw-bold">${idx === 0 && data.pts > 0 ? '👑 ' : ''}${data.icon} <span class="text-light">${name}</span> <span class="badge bg-secondary ms-2 align-middle fs-6" style="font-size: 0.75rem !important;">${data.count} miembros</span></span>
          <span class="fs-5 fw-bold text-info">${data.pts} <span class="text-secondary fs-6">pts</span></span>
        </div>
        <div class="progress mb-2" style="height: 12px; background: #1e293b; border-radius: 6px;">
          <div class="progress-bar ${data.color} progress-bar-striped ${idx === 0 ? 'progress-bar-animated' : ''}" style="width: ${(data.pts / totalPts) * 100}%; border-radius: 6px;"></div>
        </div>
        <div class="d-flex justify-content-between">
          ${mvpHtml}
          ${gapHtml}
        </div>
      </div>
      `;
    }).join('');
  }
}

function renderBloques(clase) {
  const containerTeoria = document.getElementById('bloques-toggles-container');
  const containerTareas = document.getElementById('tareas-toggles-container');
  
  containerTeoria.innerHTML = '';
  containerTareas.innerHTML = '';
  
  if (typeof window.BLOQUES === 'undefined') {
    containerTeoria.innerHTML = '<div class="text-danger p-3">Error: data de bloques no cargada.</div>';
    return;
  }

  const mod = clase.modulo || '0372';
  let modBloques = window.BLOQUES.filter(b => b.modulo === mod);
  if (mod === '0377') {
    const bloques1o = window.BLOQUES.filter(b => b.modulo === '0372');
    modBloques = modBloques.concat(bloques1o);
  }
  
  if (modBloques.length === 0) {
    containerTeoria.innerHTML = '<div class="text-muted p-3">No hay bloques definidos para este módulo.</div>';
    return;
  }

  const theoryByRa = {};
  const tasksByRa = {};

  modBloques.forEach(bloque => {
    if (bloque.tipo !== 'teoria' && bloque.tipo !== 'tarea') return;
    let ra = bloque.ra || '0';
    if (bloque.modulo !== mod) {
      ra = `REPASO_${ra}`;
    }
    const targetMap = bloque.tipo === 'tarea' ? tasksByRa : theoryByRa;
    if (!targetMap[ra]) targetMap[ra] = [];
    targetMap[ra].push(bloque);
  });

  const buildListHTML = (groupedData, container, isTaskMode) => {
    if (Object.keys(groupedData).length === 0) {
      container.innerHTML = '<div class="text-muted p-3">No hay contenido configurado.</div>';
      return;
    }

    const ras = Object.keys(groupedData).sort((a,b) => {
      const isRepasoA = a.startsWith('REPASO');
      const isRepasoB = b.startsWith('REPASO');
      if (isRepasoA && !isRepasoB) return 1;
      if (!isRepasoA && isRepasoB) return -1;
      
      const numA = parseInt(a.replace('REPASO_', ''));
      const numB = parseInt(b.replace('REPASO_', ''));
      return numA - numB;
    });
    let html = '<div class="list-group list-group-flush w-100 px-2">';
    
    ras.forEach(ra => {
      const isRepasoGroup = ra.startsWith('REPASO');
      const displayRa = isRepasoGroup ? ra.replace('REPASO_', '') : ra;
      
      const headerHtml = isRepasoGroup
        ? `<h6 class="text-warning border-bottom border-warning pb-2 mb-3 mt-4" style="opacity: 0.8;"><i class="fas fa-history me-2"></i>Repaso (1º ASIR) — RA ${displayRa}</h6>`
        : `<h6 class="text-info border-bottom border-secondary pb-2 mb-3"><i class="fas fa-layer-group me-2"></i>RA ${displayRa}</h6>`;

      html += `
        <div class="mb-4">
          ${headerHtml}
          <div class="list-group">
      `;
      
      groupedData[ra].forEach(bloque => {
        const isRepaso = isRepasoGroup;
        const isActive = currentBloquesActivos.includes(bloque.id);
        const disabled = !bloque.implementado ? 'disabled' : '';
        const badgeColor = bloque.implementado ? (isRepaso ? 'warning' : 'success') : 'secondary';
        const badgeText = bloque.implementado ? 'Implementado' : 'En desarrollo';
        
        const btnClass = isTaskMode ? 'btn-outline-warning' : 'btn-outline-info';
        const btnText = isTaskMode ? 'Ver Tarea' : 'Ver Teoría';
        
        const activeClass = isActive 
           ? (isRepaso ? 'bg-warning bg-opacity-10 border-warning' : 'bg-primary bg-opacity-10 border-primary')
           : (isRepaso ? 'bg-black border-dark' : 'bg-dark border-secondary');
        
        const titleFontSize = isRepaso ? 'font-size: 0.95rem;' : '';
        
        let rubricaHtml = '';
        if ((bloque.rubricaDocente && bloque.rubricaDocente.length > 0) || bloque.solucionDocente) {
          const uniqueId = 'docenteContent_' + bloque.id;
          rubricaHtml += `
            <div class="mt-3">
              <button class="btn btn-sm btn-outline-secondary w-100 mb-2 text-start" type="button" data-bs-toggle="collapse" data-bs-target="#${uniqueId}" aria-expanded="false" aria-controls="${uniqueId}">
                <i class="fas fa-user-shield me-2"></i>Mostrar/Ocultar Info Docente
              </button>
              <div class="collapse" id="${uniqueId}">
                <div class="card card-body bg-black border-secondary p-3">
          `;

          if (bloque.rubricaDocente && bloque.rubricaDocente.length > 0) {
            const isStructured = typeof bloque.rubricaDocente[0] === 'object';
            let rubricaContent = '';
            if (isStructured) {
              let currentB = null;
              rubricaContent = bloque.rubricaDocente.map(c => {
                let bHeader = '';
                if (c.bloque && c.bloque !== currentB) {
                  currentB = c.bloque;
                  bHeader = `<div class="text-warning fw-bold mt-2 mb-1 border-bottom border-secondary pb-1"><i class="fas fa-layer-group me-1"></i>${c.bloque}</div>`;
                }
                const orient = c.orientacion ? `<div class="text-muted small fst-italic ms-3 mb-1"><i class="fas fa-info-circle me-1"></i>${c.orientacion}</div>` : '';
                return `${bHeader}<div class="mb-1 text-light small d-flex justify-content-between align-items-center"><div><span class="badge bg-secondary me-1">${c.codigo || '•'}</span> <strong>${c.criterio}</strong></div><span class="badge bg-dark border border-secondary text-warning">${Number(c.maxPts).toFixed(2)} pts</span></div>${orient}`;
              }).join('');
            } else {
              rubricaContent = `<ul class="mb-0 ps-3 mt-2 text-light opacity-75" style="list-style-type: square;">${bloque.rubricaDocente.map(r => `<li class="mb-1">${r}</li>`).join('')}</ul>`;
            }
            rubricaHtml += `
              <div class="mb-3 small">
                <strong class="text-warning"><i class="fas fa-clipboard-check me-1"></i> Rúbrica sugerida:</strong>
                <div class="mt-2">${rubricaContent}</div>
              </div>
            `;
          }
          
          if (bloque.solucionDocente) {
            rubricaHtml += `
              <div class="small">
                <strong class="text-info"><i class="fas fa-lightbulb me-1"></i> Solución sugerida:</strong>
                <div class="mt-2 text-light opacity-75 p-3 bg-dark rounded border border-secondary" style="font-family: monospace; white-space: pre-wrap; font-size: 0.85em; overflow-x: auto; max-height: 400px; overflow-y: auto;">
                  ${bloque.solucionDocente.trim()}
                </div>
              </div>
            `;
          }

          rubricaHtml += `
                </div>
              </div>
            </div>
          `;
        }
        
        const previewBtn = bloque.implementado ? 
          `<a href="../task/teoria.html?bloqueId=${bloque.id}&claseId=${claseId}" class="btn btn-sm ${btnClass} text-nowrap">
             <i class="fas fa-eye"></i> ${btnText}
           </a>` : '';
           
        const classroomBtn = (bloque.implementado) ? 
          `<button class="btn btn-sm btn-outline-info text-nowrap ms-2" onclick="window._copyTaskToClipboard('${bloque.id}')" title="Copiar enunciado para Classroom">
             <i class="far fa-copy"></i> Copiar Enunciado
           </button>` : '';

        const editBtn = (isTaskMode) ? 
          `<button class="btn btn-sm btn-outline-warning text-nowrap ms-2" onclick="window._openEditTareaOffline('${bloque.id}')" title="Modificar título y descripción de esta tarea para esta clase">
             <i class="fas fa-edit"></i> Modificar
           </button>` : '';

        const mappedWarning = (bloque.implementado && bloque.tipo === 'tarea' && !isTaskMapped(`bloque:${bloque.id}`))
          ? `<i class="fas fa-exclamation-triangle text-warning ms-2" title="Esta tarea no tiene criterios BOJA asignados en tu Mapeo Curricular"></i>`
          : '';

        const customBadge = bloque.isCustomized ? 
          `<span class="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-50" style="font-size:0.65rem;" title="Esta tarea ha sido modificada para esta clase"><i class="fas fa-pen me-1"></i>Modificada</span>` : '';

        const taskId = `bloque:${bloque.id}`;
        const isVis = (window.claseVisibilidad && window.claseVisibilidad[taskId] === true);
        const visBtn = (isTaskMode) ? 
          `<button class="btn btn-sm ${isVis ? 'btn-success text-white' : 'btn-outline-secondary text-light'} text-nowrap ms-2 btn-task-vis" 
                   data-task-id="${taskId}" 
                   onclick="window._toggleTaskVisibility('${taskId}')" 
                   title="${isVis ? 'Rúbrica y notas VISIBLES para alumnos (clic para ocultar)' : 'Rúbrica y notas OCULTAS para alumnos (clic para mostrar)'}">
             <i class="fas ${isVis ? 'fa-eye' : 'fa-eye-slash'} me-1"></i> ${isVis ? 'Rúbrica Visible' : 'Rúbrica Oculta'}
           </button>` : '';

        html += `
          <div class="list-group-item ${activeClass} ${disabled} border-start border-4 mb-2 rounded d-flex flex-column flex-md-row justify-content-between align-items-md-center p-3" style="transition: all 0.2s;">
            <div class="flex-grow-1 pe-3 mb-3 mb-md-0" ${isRepaso ? 'style="font-size: 0.85rem; opacity: 0.85;"' : ''}>
              <div class="d-flex align-items-center gap-2 mb-1">
                ${isRepaso ? '<span class="badge bg-secondary text-light" style="font-size:0.6rem">REPASO</span>' : ''}
                <span class="badge bg-${badgeColor}" style="font-size:0.7rem">${badgeText}</span>
                ${customBadge}
                <h6 class="mb-0 text-white" style="${titleFontSize}">${bloque.nombre}${mappedWarning}</h6>
              </div>
              <div class="text-muted ${isRepaso ? '' : 'small'}">${bloque.desc}</div>
              ${rubricaHtml}
            </div>
            <div class="d-flex align-items-center gap-2 ${isRepaso ? 'opacity-75' : ''}">
              ${previewBtn}
              ${classroomBtn}
              ${editBtn}
              ${visBtn}
              <div class="form-check form-switch m-0 fs-4 ms-2">
                <input class="form-check-input block-toggle-input" type="checkbox" role="switch" 
                       value="${bloque.id}" ${isActive ? 'checked' : ''} ${disabled}
                       style="cursor:pointer;" onchange="
                         const item = this.closest('.list-group-item');
                         if(this.checked) {
                           item.classList.remove('bg-dark', 'border-secondary', 'bg-black', 'border-dark');
                           item.classList.add('${isRepaso ? 'bg-warning' : 'bg-primary'}', 'bg-opacity-10', '${isRepaso ? 'border-warning' : 'border-primary'}');
                         } else {
                           item.classList.remove('bg-primary', 'bg-warning', 'bg-opacity-10', 'border-primary', 'border-warning');
                           item.classList.add('${isRepaso ? 'bg-black' : 'bg-dark'}', '${isRepaso ? 'border-dark' : 'border-secondary'}');
                         }
                       ">
              </div>
            </div>
          </div>
        `;
      });
      html += `</div></div>`;
    });
    html += '</div>';
    container.innerHTML = html;
  };

  buildListHTML(theoryByRa, containerTeoria, false);
  buildListHTML(tasksByRa, containerTareas, true);
}

async function saveBloques() {
  const checkboxes = document.querySelectorAll('.block-toggle-input:checked');
  const nuevosActivos = Array.from(checkboxes).map(cb => parseInt(cb.value));
  
  try {
    await fb.updateDoc(fb.doc(db, 'clases', claseId), { bloquesActivos: nuevosActivos });
    currentBloquesActivos = nuevosActivos;
    claseActual.bloquesActivos = nuevosActivos;
    showAdminToast('✅', 'Bloques actualizados correctamente');
    renderBloques(claseActual);
  } catch (e) {
    showAdminToast('❌', 'Error al guardar bloques: ' + e.message, 'error');
  }
}

// --- Funciones para Modificar Tareas Offline ---
function openEditTareaOffline(bloqueId) {
  const modalEl = document.getElementById('modalEditTareaOffline');
  if (!modalEl) return;
  
  populateEditTareaSelect(bloqueId);
  loadTareaIntoEditModal(bloqueId);
  
  const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
  modal.show();
}

function openEditTareaModalSelector() {
  const modalEl = document.getElementById('modalEditTareaOffline');
  if (!modalEl) return;

  const mod = claseActual?.modulo || '0372';
  let modBloques = (window.BLOQUES || []).filter(b => b.tipo === 'tarea' && (b.modulo === mod || (mod === '0377' && b.modulo === '0372')));
  const firstId = modBloques.length > 0 ? modBloques[0].id : null;

  populateEditTareaSelect(firstId);
  if (firstId) {
    loadTareaIntoEditModal(firstId);
  }
  
  const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
  modal.show();
}

function populateEditTareaSelect(selectedId) {
  const select = document.getElementById('edit-tarea-select');
  if (!select) return;
  
  const mod = claseActual?.modulo || '0372';
  let modBloques = (window.BLOQUES || []).filter(b => b.tipo === 'tarea' && (b.modulo === mod || (mod === '0377' && b.modulo === '0372')));
  
  select.innerHTML = modBloques.map(b => {
    const isRepaso = b.modulo !== mod;
    const prefix = isRepaso ? '[Repaso 1º] ' : `[RA ${b.ra || '?'}] `;
    const customSuffix = b.isCustomized ? ' ✏️ (Modificada)' : '';
    const sel = String(b.id) === String(selectedId) ? 'selected' : '';
    return `<option value="${b.id}" ${sel}>${prefix}${b.nombre}${customSuffix}</option>`;
  }).join('');
}

const SGBD_RUBRICA_TEMPLATE_MD = `# Rúbrica de Evaluación: Investigación y Presentación de SGBD

**Módulo**: Gestión de Bases de Datos (1º ASIR)  
**Actividad**: Tema 1 - Tarea: Investigación y Presentación de SGBD Relacional Alternativo  
**Puntuación Total**: 10,00 Puntos  
- **Parte A: Documento / Presentación PDF (7,00 Puntos)**  
- **Parte B: Exposición Oral en Clase (3,00 Puntos)**

---

## 1. Estructura General y Ponderación por Niveles

| Bloque | Criterio | Mal | Regular | Bien | Muy bien | Peso Máx. |
|---|---|:---:|:---:|:---:|:---:|:---:|
| **A. Presentación PDF (7,0 pts)** | **C1.** Selección del SGBD y adecuación al enunciado | 0,00 | 0,15 | 0,35 | 0,50 | **0,50 pts** |
| | **C2.** Diferenciación técnica con los SGBD Top 5 | 0,20 | 0,50 | 0,75 | 1,00 | **1,00 pt** |
| | **C3.** Historia, origen y desarrolladores/empresa | 0,20 | 0,50 | 0,75 | 1,00 | **1,00 pt** |
| | **C4.** Casos de uso y características principales | 0,25 | 0,60 | 0,95 | 1,25 | **1,25 pts** |
| | **C5.** Plan de precios y modelo económico ("¿Cuánto vale?") | 0,00 | 0,25 | 0,50 | 0,75 | **0,75 pts** |
| | **C6.** Tipo de software y Licencia (Open Source / Privativo) | 0,00 | 0,25 | 0,50 | 0,75 | **0,75 pts** |
| | **C7.** Anécdota o curiosidad histórica/técnica | 0,00 | 0,25 | 0,50 | 0,75 | **0,75 pts** |
| | **C8.** Calidad formal, diseño esquemático y entrega | 0,25 | 0,50 | 0,75 | 1,00 | **1,00 pt** |
| **B. Exposición Oral (3,0 pts)** | **C9.** Control y ajuste estricto del tiempo (5 minutos) | 0,20 | 0,50 | 0,75 | 1,00 | **1,00 pt** |
| | **C10.** Claridad expositiva, soltura y comunicación | 0,20 | 0,50 | 0,75 | 1,00 | **1,00 pt** |
| | **C11.** Dominio técnico y respuesta a preguntas | 0,20 | 0,50 | 0,75 | 1,00 | **1,00 pt** |
| **TOTAL** | | | | | | **10,00 pts** |

---

## 2. Desglose Cualitativo de los Criterios

### PARTE A: Presentación en Formato PDF (7,00 Puntos)

#### Criterio 1: Selección del SGBD y adecuación al enunciado (0,50 pts)
*El enunciado exige investigar un SGBD relacional y excluye expresamente a los 5 más conocidos (MariaDB, MySQL, Oracle, PostgreSQL, Microsoft SQL Server).*
- **Mal (0,00 pts)**: Elige uno de los 5 grandes prohibidos o una tecnología no relacional/sin soporte SQL.
- **Regular (0,15 pts)**: Selecciona un motor no estrictamente relacional sin justificar su encuadre o adecuación.
- **Bien (0,35 pts)**: SGBD relacional o NewSQL fuera de los 5 grandes, con justificación válida.
- **Muy bien (0,50 pts)**: SGBD relacional/SQL de indudable pertinencia, plenamente fuera del Top 5 y bien justificado.

#### Criterio 2: Diferenciación técnica con los SGBD Top 5 (1,00 pt)
*Explica en qué se diferencia tu SGBD con alguno de los 5 más conocidos.*
- **Mal (0,20 pts)**: No compara con ninguno de los 5 grandes o deja frases truncadas/incompletas.
- **Regular (0,50 pts)**: Comparativa con errores conceptuales severos (ej. citar "Microsoft Store" por Azure) o generalidades sin nombrar a ningún Top 5.
- **Bien (0,75 pts)**: Compara con al menos uno de los 5 grandes identificando ventajas y diferencias técnicas en puntos esquemáticos.
- **Muy bien (1,00 pt)**: Comparativa técnica sólida y clara frente a uno o varios del Top 5 (arquitectura, almacenamiento, streaming vs batch, concurrencia o tablas comparativas directas).

#### Criterio 3: Historia, origen y desarrolladores/empresa (1,00 pt)
*Explica de dónde viene, algo de su historia, creadores o empresa que lo mantiene.*
- **Mal (0,20 pts)**: No aporta contexto histórico ni referencias a los creadores o empresa.
- **Regular (0,50 pts)**: Datos históricos incompletos u omisión de las empresas/creadores principales.
- **Bien (0,75 pts)**: Resume adecuadamente en viñetas el año de creación, origen y creadores o empresa impulsora.
- **Muy bien (1,00 pt)**: Historia sintetizada con precisión: año, fundadores/desarrolladores originales, empresa impulsora, hitos y contexto de surgimiento.

#### Criterio 4: Casos de uso y características principales (1,25 pts)
*Explica para qué suele usarse y cuáles son sus características técnicas clave.*
- **Mal (0,25 pts)**: No explica para qué sirve, diapositivas totalmente en blanco o solo generalidades vacías.
- **Regular (0,60 pts)**: Enuncia características mínimas de forma incompleta o sin identificar escenarios reales.
- **Bien (0,95 pts)**: Sintetiza de forma clara en viñetas las características técnicas clave y los escenarios de uso habituales.
- **Muy bien (1,25 pts)**: Presentación esquemática impecable de características arquitectónicas y casos de uso prácticos (con ejemplos reales de sectores, aplicaciones o empresas usuarias).

#### Criterio 5: Plan de precios y modelo económico ("¿Cuánto vale?") (0,75 pts)
*Explica su plan de precios. ¿Cuánto vale?*
- **Mal (0,00 pts)**: Omite totalmente el plan de precios y la pregunta "¿cuánto vale?".
- **Regular (0,25 pts)**: Se limita a indicar "es de pago" o "según tamaño" sin detallar modalidades ni tiers.
- **Bien (0,50 pts)**: Sintetiza los tipos de planes (Community gratis, Cloud, Enterprise) y su modelo de coste (por nodo, por uso o bajo cotización).
- **Muy bien (0,75 pts)**: Detalla con precisión el modelo económico: gratuidad comunitaria/open-source, costes por núcleo/vCPU o tarifas de consumo en la nube con rangos y cifras reales contrastables.

#### Criterio 6: Tipo de software y Licencia (0,75 pts)
*¿Es software libre? ¿Qué licencia tiene?*
- **Mal (0,00 pts)**: No aborda la naturaleza del software ni menciona la licencia.
- **Regular (0,25 pts)**: Cita genéricamente "es libre" o "es privado" sin especificar la licencia concreta.
- **Bien (0,50 pts)**: Identifica el tipo de software y menciona la licencia correspondiente (GPL, MIT, Apache 2.0, comercial propietaria).
- **Muy bien (0,75 pts)**: Identifica con exactitud la licencia oficial, sus implicaciones y si coexisten licencias duales u open-core.

#### Criterio 7: Anécdota o curiosidad histórica/técnica (0,75 pts)
*Si encuentras alguna anécdota, cuéntala.*
- **Mal (0,00 pts)**: No incluye ninguna anécdota, curiosidad ni dato singular.
- **Regular (0,25 pts)**: Cita un dato menor sin trasfondo o menciona una disputa solo en la bibliografía sin narrarla.
- **Bien (0,50 pts)**: Aporta una curiosidad o dato técnico singular verídico y de interés.
- **Muy bien (0,75 pts)**: Anécdota histórica o técnica contrastada, fascinante y bien sintetizada (origen de nombres, disputas de marcas, reescrituras de código o hitos de la industria).

#### Criterio 8: Calidad formal, diseño esquemático y entrega (1,00 pt)
*Presentación concebida para 5 minutos: esquemática, con poco texto, en PDF, y entrega de los miembros.*
- **Mal (0,25 pts)**: Formato incorrecto (no PDF), diapositivas descuidadas o no entregado por miembros del equipo.
- **Regular (0,50 pts)**: Entregado en PDF pero con fallos serios de maquetación (textos cortados, diapositivas vacías o desmaquetadas) o exceso de diapositivas repetidas.
- **Bien (0,75 pts)**: Buena presentación esquemática en PDF, con viñetas ágiles y poco texto, concebida adecuadamente para soporte oral.
- **Muy bien (1,00 pt)**: Presentación de diseño sobresaliente para apoyo oral (muy visual, jerarquía limpia, síntesis perfecta para 5 min) y entrega en PDF por los integrantes.

### PARTE B: Exposición Oral en Clase (3,00 Puntos)

#### Criterio 9: Control y ajuste estricto del tiempo (5 minutos) (1,00 pt)
*El enunciado remarca: "La presentación en clase debe durar 5 minutos. No 2, ni 10. Haced la presentación y calculad cuánto tardáis en exponerla."*
- **Mal (0,20 pts)**: Menos de 3 minutos o más de 7 minutos ("no 2, ni 10").
- **Regular (0,50 pts)**: Duración entre 3:00 y 3:59 min, o entre 6:01 y 7:00 min.
- **Bien (0,75 pts)**: Duración entre 4:00 y 4:29 min, o entre 5:31 y 6:00 min.
- **Muy bien (1,00 pt)**: Ajuste impecable al tiempo marcado: entre 4:30 y 5:30 minutos, con cierre ordenado.

#### Criterio 10: Claridad expositiva, soltura y comunicación (1,00 pt)
*Capacidad de comunicación oral, lenguaje técnico y soltura expositiva.*
- **Mal (0,20 pts)**: Lectura continua de las diapositivas, tono monótono, titubeos constantes o lenguaje inadecuado.
- **Regular (0,50 pts)**: Exposición dependiente de las notas, lenguaje técnico impreciso.
- **Bien (0,75 pts)**: Exposición fluida, explica con sus propias palabras apoyándose en las viñetas esquemáticas.
- **Muy bien (1,00 pt)**: Comunicación excelente, gran soltura, tono divulgativo y profesional, contacto visual y dominio del ritmo.

#### Criterio 11: Dominio técnico y respuesta a preguntas (1,00 pt)
*Dominio real del tema, coordinación de equipo y solvencia ante preguntas de control del profesor.*
- **Mal (0,20 pts)**: Incapaz de responder a las preguntas del docente; evidencia falta de comprensión de lo expuesto.
- **Regular (0,50 pts)**: Respuestas dubitativas o evasivas.
- **Bien (0,75 pts)**: Responde adecuadamente a las preguntas del profesor demostrando comprensión de los conceptos.
- **Muy bien (1,00 pt)**: Seguridad técnica total, respuestas precisas y razonadas, demostrando asimilación profunda del SGBD investigado.`;

function loadTareaIntoEditModal(bloqueId) {
  currentEditingTareaId = parseInt(bloqueId);
  const bloque = (window.BLOQUES || []).find(b => b.id === currentEditingTareaId);
  if (!bloque) return;
  
  const nombreInput = document.getElementById('edit-tarea-nombre');
  const descInput = document.getElementById('edit-tarea-desc');
  const rubricaInput = document.getElementById('edit-tarea-rubrica');
  const customAlert = document.getElementById('edit-tarea-custom-alert');
  const resetBtn = document.getElementById('btn-reset-tarea-offline');
  
  if (nombreInput) nombreInput.value = bloque.nombre || '';
  if (descInput) {
    let formattedDesc = (bloque.desc || '').replace(/<br\s*[\/]?>/gi, '\n');
    descInput.value = formattedDesc;
  }
  
  // Cargar Rúbrica en el área de edición
  let initialRubricaRaw = '';
  if (bloque.rubricaRaw) {
    initialRubricaRaw = bloque.rubricaRaw;
  } else if (bloque.rubricaDocente && bloque.rubricaDocente.length > 0) {
    if (typeof bloque.rubricaDocente[0] === 'object') {
      initialRubricaRaw = rubricaToMarkdown(bloque.rubricaDocente, { title: `Rúbrica: ${bloque.nombre}` });
    } else {
      initialRubricaRaw = bloque.rubricaDocente.join('\n');
    }
  }
  if (rubricaInput) rubricaInput.value = initialRubricaRaw;
  
  switchRubricaTab('preview');
  onRubricaInputChanged();
  
  const isCustom = !!(claseActual?.tareasOfflineConfig?.[bloque.id]);
  if (customAlert) {
    if (isCustom) customAlert.classList.remove('d-none');
    else customAlert.classList.add('d-none');
  }
  if (resetBtn) {
    resetBtn.disabled = !isCustom;
  }
}

function onTareaSelectChanged(newId) {
  loadTareaIntoEditModal(newId);
}

function switchRubricaTab(tab) {
  const previewTab = document.getElementById('rubrica-tab-preview');
  const editTab = document.getElementById('rubrica-tab-edit');
  const btnPreview = document.getElementById('tab-btn-rubrica-preview');
  const btnEdit = document.getElementById('tab-btn-rubrica-edit');
  
  if (tab === 'preview') {
    previewTab?.classList.remove('d-none');
    editTab?.classList.add('d-none');
    btnPreview?.classList.add('active', 'btn-outline-warning');
    btnPreview?.classList.remove('btn-outline-secondary');
    btnEdit?.classList.remove('active', 'btn-outline-warning');
    btnEdit?.classList.add('btn-outline-secondary');
    
    // Generar vista previa con el contenido actual
    const text = document.getElementById('edit-tarea-rubrica')?.value || '';
    const criteria = parseRubricaInput(text);
    renderRubricaPreviewInModal(criteria);
  } else {
    previewTab?.classList.add('d-none');
    editTab?.classList.remove('d-none');
    btnEdit?.classList.add('active', 'btn-outline-warning');
    btnEdit?.classList.remove('btn-outline-secondary');
    btnPreview?.classList.remove('active', 'btn-outline-warning');
    btnPreview?.classList.add('btn-outline-secondary');
  }
}

function loadRubricaTemplate(type) {
  const rubricaInput = document.getElementById('edit-tarea-rubrica');
  if (!rubricaInput) return;
  
  if (type === 'sgbd') {
    rubricaInput.value = SGBD_RUBRICA_TEMPLATE_MD;
  } else if (type === 'md') {
    rubricaInput.value = `# Rúbrica de Evaluación\n\n### Parte A: Trabajo Escrito (6,0 pts)\n\n#### C1: Calidad del Contenido (3,00 pts)\n*Enfoque y profundidad técnica del documento.*\n- **Mal (0,00 pts)**: Contenido incompleto o erróneo.\n- **Regular (1,00 pts)**: Tratamiento superficial con fallos menores.\n- **Bien (2,00 pts)**: Contenido correcto y bien explicado.\n- **Muy bien (3,00 pts)**: Riguroso, exhaustivo y bien estructurado.\n\n#### C2: Formato y Presentación (3,00 pts)\n- **Mal (0,00 pts)**: Desordenado y sin maquetar.\n- **Regular (1,00 pts)**: Formato básico mejorable.\n- **Bien (2,00 pts)**: Buena estructura y legibilidad.\n- **Muy bien (3,00 pts)**: Impecable, limpio y profesional.\n\n### Parte B: Exposición Oral (4,0 pts)\n\n#### C3: Claridad y Soltura (4,00 pts)\n- **Mal (0,50 pts)**: Lectura continua y sin comprensión.\n- **Regular (2,00 pts)**: Exposición con dudas frecuentes.\n- **Bien (3,00 pts)**: Fluido y ordenado.\n- **Muy bien (4,00 pts)**: Comunicación excelente y dominio total.`;
  } else if (type === 'csv') {
    rubricaInput.value = `Bloque;Codigo;Criterio;Peso_Maximo;Puntos_Mal;Desc_Mal;Puntos_Regular;Desc_Regular;Puntos_Bien;Desc_Bien;Puntos_Muy_Bien;Desc_Muy_Bien;Orientacion_Enunciado\nParte A (6,0 pts);C1;Calidad del Contenido;3,00;0,00;Incompleto;1,00;Superficial;2,00;Correcto;3,00;Exhaustivo;Enfoque técnico\nParte A (6,0 pts);C2;Formato y Presentación;3,00;0,00;Desordenado;1,00;Básico;2,00;Bueno;3,00;Profesional;Entrega en PDF\nParte B (4,0 pts);C3;Exposición Oral;4,00;0,50;Lectura;2,00;Dudas;3,00;Fluido;4,00;Excelente;Soltura y tiempo`;
  }
  
  onRubricaInputChanged();
  switchRubricaTab('preview');
}

function clearRubricaText() {
  const rubricaInput = document.getElementById('edit-tarea-rubrica');
  if (rubricaInput) {
    rubricaInput.value = '';
    onRubricaInputChanged();
    switchRubricaTab('preview');
  }
}

function onRubricaInputChanged() {
  const text = document.getElementById('edit-tarea-rubrica')?.value || '';
  const badge = document.getElementById('edit-rubrica-status-badge');
  const feedback = document.getElementById('edit-rubrica-feedback');
  
  if (!text.trim()) {
    if (badge) { badge.className = 'badge bg-secondary'; badge.innerText = 'Sin rúbrica personalizada'; }
    if (feedback) feedback.innerHTML = '<span class="text-muted"><i class="fas fa-info-circle me-1"></i>No hay rúbrica definida (se usará la original si existe).</span>';
    return;
  }
  
  const criteria = parseRubricaInput(text);
  const val = validateRubrica(criteria);
  
  if (badge) {
    badge.innerText = `Total: ${val.total.toFixed(2)} pts (${criteria.length} criterios)`;
    if (Math.abs(val.total - 10) < 0.01) {
      badge.className = 'badge bg-success';
    } else {
      badge.className = 'badge bg-warning text-dark';
    }
  }
  
  if (feedback) {
    let msg = '';
    if (val.errors.length > 0) {
      msg += `<div class="text-danger"><i class="fas fa-exclamation-triangle me-1"></i>${val.errors.join('<br>')}</div>`;
    }
    if (val.warnings.length > 0) {
      msg += `<div class="text-warning"><i class="fas fa-exclamation-circle me-1"></i>${val.warnings.join('<br>')}</div>`;
    }
    if (val.valid && val.warnings.length === 0) {
      msg = `<div class="text-success"><i class="fas fa-check-circle me-1"></i>Rúbrica válida: suma exactamente 10,00 pts con ${criteria.length} criterios.</div>`;
    }
    feedback.innerHTML = msg;
  }
}

function renderRubricaPreviewInModal(criteria) {
  const container = document.getElementById('rubrica-preview-container');
  if (!container) return;
  
  if (!criteria || criteria.length === 0) {
    container.innerHTML = `
      <div class="text-center py-4 text-muted">
        <i class="fas fa-clipboard-list fa-2x mb-2 opacity-50"></i>
        <div>No hay rúbrica configurada para esta tarea.</div>
        <div class="small mt-1">Haz clic en <b>"Editar / Pegar"</b> para introducirla en Markdown o CSV.</div>
      </div>
    `;
    return;
  }
  
  let html = '';
  let lastBloque = null;
  
  criteria.forEach((c, idx) => {
    if (c.bloque && c.bloque !== lastBloque) {
      html += `
        <div class="bg-primary bg-opacity-25 text-info fw-bold px-3 py-2 rounded mt-3 mb-2 border border-primary border-opacity-25 d-flex justify-content-between align-items-center">
          <span><i class="fas fa-layer-group me-2"></i>${c.bloque}</span>
        </div>
      `;
      lastBloque = c.bloque;
    }
    
    const cod = c.codigo || `C${idx + 1}`;
    const hasLevels = c.niveles && c.niveles.length > 0;
    
    let nivelesHtml = '';
    if (hasLevels) {
      nivelesHtml = `
        <div class="row row-cols-1 row-cols-md-4 g-2 mt-2">
          ${c.niveles.map(n => {
            let badgeColor = 'bg-secondary';
            const nl = n.nombre.toLowerCase();
            if (nl.includes('mal')) badgeColor = 'bg-danger';
            else if (nl.includes('reg')) badgeColor = 'bg-warning text-dark';
            else if (nl.includes('muy') || nl.includes('excel')) badgeColor = 'bg-success';
            else if (nl.includes('bien') || nl.includes('logrado')) badgeColor = 'bg-info text-dark';
            
            return `
              <div class="col">
                <div class="p-2 rounded border border-secondary bg-dark bg-opacity-50 h-100" style="font-size: 0.8rem;">
                  <div class="d-flex justify-content-between align-items-center mb-1">
                    <span class="badge ${badgeColor}">${n.nombre}</span>
                    <span class="fw-bold text-light">${Number(n.pts).toFixed(2)} pts</span>
                  </div>
                  <div class="text-light opacity-75">${n.desc || '—'}</div>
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
          <span class="badge bg-warning text-dark fs-6">${Number(c.maxPts).toFixed(2)} pts</span>
        </div>
        ${nivelesHtml}
      </div>
    `;
  });
  
  container.innerHTML = html;
}

async function saveTareaOfflineChanges() {
  if (!currentEditingTareaId) return;
  const nombreInput = document.getElementById('edit-tarea-nombre');
  const descInput = document.getElementById('edit-tarea-desc');
  const rubricaInput = document.getElementById('edit-tarea-rubrica');
  
  const nombre = (nombreInput ? nombreInput.value : '').trim();
  let desc = (descInput ? descInput.value : '').trim();
  const rubricaText = (rubricaInput ? rubricaInput.value : '').trim();
  
  if (!nombre) {
    showAdminToast('⚠️', 'El título de la tarea no puede estar vacío', 'warning');
    return;
  }
  
  // Convertir saltos de línea a <br> si el usuario escribió líneas normales
  if (desc.includes('\n')) {
    desc = desc.replace(/\r\n/g, '\n').replace(/\n/g, '<br>');
  }
  
  let parsedRubrica = null;
  if (rubricaText) {
    parsedRubrica = parseRubricaInput(rubricaText);
  }
  
  const saveBtn = document.getElementById('btn-save-tarea-offline');
  const originalHtml = saveBtn ? saveBtn.innerHTML : '';
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i>Guardando...';
  }
  
  try {
    if (!claseActual.tareasOfflineConfig) claseActual.tareasOfflineConfig = {};
    const taskConfig = {
      nombre: nombre,
      desc: desc
    };
    
    if (parsedRubrica && parsedRubrica.length > 0) {
      taskConfig.rubricaDocente = parsedRubrica;
      taskConfig.rubricaRaw = rubricaText;
    } else if (rubricaText === '') {
      taskConfig.rubricaDocente = [];
      taskConfig.rubricaRaw = '';
    }
    
    claseActual.tareasOfflineConfig[String(currentEditingTareaId)] = taskConfig;
    
    await fb.updateDoc(fb.doc(db, 'clases', claseId), {
      tareasOfflineConfig: claseActual.tareasOfflineConfig
    });
    
    // Aplicar cambios en memoria para BLOQUES
    applyTareasOfflineConfig(claseActual.tareasOfflineConfig);
    
    // Redibujar bloques en pantalla
    renderBloques(claseActual);
    
    // Actualizar Cuaderno de Notas si está disponible
    if (typeof initGradebook === 'function') {
      await initGradebook(claseActual, claseCurriculum, currentTandasIds, currentTandasModo, currentBloquesActivos, currentExamenesActivos);
    }
    
    showAdminToast('✅', 'Tarea offline modificada correctamente');
    
    const modalEl = document.getElementById('modalEditTareaOffline');
    if (modalEl) {
      const modal = bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();
    }
  } catch(e) {
    console.error("Error al guardar tarea offline:", e);
    showAdminToast('❌', 'Error al guardar tarea: ' + e.message, 'error');
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.innerHTML = originalHtml;
    }
  }
}

async function resetTareaOfflineOriginal() {
  if (!currentEditingTareaId) return;
  const orig = (window._ORIGINAL_BLOQUES || []).find(b => b.id === currentEditingTareaId);
  if (!orig) return;
  
  if (!confirm(`¿Restablecer el título, descripción y rúbrica originales para "${orig.nombre}"?`)) {
    return;
  }
  
  const resetBtn = document.getElementById('btn-reset-tarea-offline');
  const originalHtml = resetBtn ? resetBtn.innerHTML : '';
  if (resetBtn) {
    resetBtn.disabled = true;
    resetBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i>Restableciendo...';
  }
  
  try {
    if (claseActual?.tareasOfflineConfig) {
      delete claseActual.tareasOfflineConfig[String(currentEditingTareaId)];
      delete claseActual.tareasOfflineConfig[currentEditingTareaId];
      await fb.updateDoc(fb.doc(db, 'clases', claseId), {
        tareasOfflineConfig: claseActual.tareasOfflineConfig
      });
    }
    
    applyTareasOfflineConfig(claseActual.tareasOfflineConfig);
    renderBloques(claseActual);
    
    if (typeof initGradebook === 'function') {
      await initGradebook(claseActual, claseCurriculum, currentTandasIds, currentTandasModo, currentBloquesActivos, currentExamenesActivos);
    }
    
    showAdminToast('✅', 'Tarea restablecida a los valores originales');
    
    const modalEl = document.getElementById('modalEditTareaOffline');
    if (modalEl) {
      const modal = bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();
    }
  } catch(e) {
    console.error("Error al restablecer tarea:", e);
    showAdminToast('❌', 'Error al restablecer: ' + e.message, 'error');
  } finally {
    if (resetBtn) {
      resetBtn.disabled = false;
      resetBtn.innerHTML = originalHtml;
    }
  }
}

async function addAlumnoToClass() {
  const email = document.getElementById('clase-modal-add-email').value.trim().toLowerCase();
  if (!email) return;

  try {
    const claseRef = fb.doc(db, 'clases', claseId);
    const q = fb.query(fb.collection(db, 'usuarios'), fb.where('email', '==', email));
    const snap = await fb.getDocs(q);

    if (!snap.empty) {
      const uid = snap.docs[0].id;
      if (!claseActual.alumnosIds?.includes(uid)) {
        const nuevosIds = [...(claseActual.alumnosIds || []), uid];
        await fb.updateDoc(claseRef, { alumnosIds: nuevosIds });
        await fb.updateDoc(fb.doc(db, 'usuarios', uid), { claseId });
        showAdminToast('✅', 'Alumno vinculado a la clase');
      }
    } else {
      if (!claseActual.alumnosEmails?.includes(email)) {
        const nuevosEmails = [...(claseActual.alumnosEmails || []), email];
        await fb.updateDoc(claseRef, { alumnosEmails: nuevosEmails });
        showAdminToast('📧', 'Invitación enviada por email');
      }
    }
    document.getElementById('clase-modal-add-email').value = '';
    loadClase();
  } catch (e) {
    showAdminToast('❌', e.message, 'error');
  }
}

async function removeFromClass(uid) {
  if (!confirm('¿Eliminar a este alumno de la clase? Sus intentos y notas no se borrarán, pero perderá acceso a la clase.')) return;
  try {
    const nuevosIds = (claseActual.alumnosIds || []).filter(id => id !== uid);
    
    // Obtener correo del alumno si es posible para limpiar también alumnosEmails si estaba ahí
    let alumnoEmail = null;
    try {
      const snapU = await fb.getDoc(fb.doc(db, 'usuarios', uid));
      if (snapU.exists()) alumnoEmail = snapU.data()?.email;
    } catch (_) {}

    const payloadClase = { alumnosIds: nuevosIds };
    if (alumnoEmail && Array.isArray(claseActual.alumnosEmails) && claseActual.alumnosEmails.includes(alumnoEmail)) {
      payloadClase.alumnosEmails = claseActual.alumnosEmails.filter(e => e.toLowerCase() !== alumnoEmail.toLowerCase());
    }

    await fb.updateDoc(fb.doc(db, 'clases', claseId), payloadClase);
    claseActual.alumnosIds = nuevosIds;
    if (payloadClase.alumnosEmails) claseActual.alumnosEmails = payloadClase.alumnosEmails;

    // Intentar desvincular claseId en usuarios/{uid}
    try {
      if (fb.deleteField) {
        await fb.updateDoc(fb.doc(db, 'usuarios', uid), { claseId: fb.deleteField() });
      } else {
        await fb.updateDoc(fb.doc(db, 'usuarios', uid), { claseId: null });
      }
    } catch (eUser) {
      console.warn('No se pudo limpiar claseId en usuarios/' + uid, eUser);
    }

    showAdminToast('✅', 'Alumno eliminado de la clase');
    loadClase();
  } catch (e) {
    showAdminToast('❌', e.message, 'error');
  }
}

async function removePendingEmail(email) {
  if (!confirm(`¿Eliminar la invitación pendiente para ${email}?`)) return;
  try {
    const nuevosEmails = (claseActual.alumnosEmails || []).filter(e => e.toLowerCase() !== email.toLowerCase());
    await fb.updateDoc(fb.doc(db, 'clases', claseId), { alumnosEmails: nuevosEmails });
    claseActual.alumnosEmails = nuevosEmails;
    showAdminToast('✅', 'Invitación eliminada');
    loadClase();
  } catch (e) {
    showAdminToast('❌', e.message, 'error');
  }
}

async function syncPendingStudents() {
  if (!claseActual || !(claseActual.alumnosEmails?.length)) {
    showAdminToast('ℹ️', 'No hay correos pendientes', 'info');
    return;
  }
  
  showAdminToast('⏳', 'Buscando usuarios...', 'info');
  let count = 0;
  try {
    const registrados = claseActual.alumnosIds || [];
    for (const email of claseActual.alumnosEmails) {
      const q = fb.query(fb.collection(db, 'usuarios'), fb.where('email', '==', email));
      const snap = await fb.getDocs(q);
      if (!snap.empty) {
        const uid = snap.docs[0].id;
        if (!registrados.includes(uid)) {
          registrados.push(uid);
          await fb.updateDoc(fb.doc(db, 'usuarios', uid), { claseId });
          count++;
        }
      }
    }
    
    if (count > 0) {
      await fb.updateDoc(fb.doc(db, 'clases', claseId), { alumnosIds: registrados });
      showAdminToast('✅', `${count} alumnos vinculados`);
      loadClase();
    } else {
      showAdminToast('ℹ️', 'Ningún alumno nuevo ha accedido', 'info');
    }
  } catch (e) {
    showAdminToast('❌', e.message, 'error');
  }
}


function renderGrid(clase) {
  const thead = document.getElementById('grid-header');
  const tbody = document.getElementById('grid-body');
  if (!thead || !tbody) return;

  const bdsDisponibles = new Set();
  const matrizEjercicios = {};
  
  for (const i of [1, 2, 3, 4, 5, 6, 7]) {
    matrizEjercicios[i] = {};
  }

  if (window.EJERCICIOS) {
    window.EJERCICIOS.forEach(ex => {
      if (!ex.bloque_id || !ex.bd) return;
      bdsDisponibles.add(ex.bd);
      if (!matrizEjercicios[ex.bloque_id]) matrizEjercicios[ex.bloque_id] = {};
      if (!matrizEjercicios[ex.bloque_id][ex.bd]) matrizEjercicios[ex.bloque_id][ex.bd] = 0;
      matrizEjercicios[ex.bloque_id][ex.bd]++;
    });
  }

  const bds = Array.from(bdsDisponibles).sort();
  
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
  if (!bloquesMap[1]) bloquesMap[1] = 'RA3: DDL';
  if (!bloquesMap[2]) bloquesMap[2] = 'RA4: DML Básico';
  if (!bloquesMap[3]) bloquesMap[3] = 'RA4: DML Medio';
  if (!bloquesMap[4]) bloquesMap[4] = 'RA4: DML Difícil';
  if (!bloquesMap[5]) bloquesMap[5] = 'RA5: Modificación DML';
  if (!bloquesMap[6]) bloquesMap[6] = 'RA5: Programación SQL';
  if (!bloquesMap[7]) bloquesMap[7] = 'RA3: DCL';

  const isSegundoCurso = clase.modulo === '0377';
  const gridTitleContainer = thead.closest('.admin-table-wrapper').querySelector('h5');
  
  if (isSegundoCurso) {
    if (gridTitleContainer) {
      gridTitleContainer.innerHTML = '<i class="fas fa-tasks me-2 text-primary"></i>Tandas de Ejercicios (2º ASIR: DCL y Repaso 1º ASIR)';
      gridTitleContainer.classList.remove('text-warning');
      gridTitleContainer.classList.add('text-primary');
      gridTitleContainer.style.opacity = '1';
    }
  } else {
    if (gridTitleContainer) {
      gridTitleContainer.innerHTML = '<i class="fas fa-tasks me-2 text-primary"></i>Asignar Tandas de Ejercicios (BD específicas)';
      gridTitleContainer.classList.remove('text-warning');
      gridTitleContainer.classList.add('text-primary');
      gridTitleContainer.style.opacity = '1';
    }
  }

  thead.innerHTML = '<th class="align-middle border-bottom border-2 text-start px-3">Bloque de Ejercicios</th>' + bds.map(bd => `<th class="align-middle border-bottom border-2">${bd.toUpperCase()}</th>`).join('');

  // En 2º ASIR (0377) mostramos primero DCL (bloque 7) como propio y luego los bloques 1..6 como repaso
  const orderedBloques = isSegundoCurso ? [7, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6];

  let tbodyHtml = '';
  for (const b of orderedBloques) {
    const isRepasoRow = isSegundoCurso && b !== 7;
    const rowBgClass = isRepasoRow ? 'bg-black opacity-75' : '';
    const nameColorClass = isRepasoRow ? 'text-warning' : 'text-light';
    
    tbodyHtml += `<tr class="${rowBgClass} border-bottom border-secondary"><td class="fw-bold text-start text-nowrap align-middle ps-3 ${nameColorClass}" ${isRepasoRow ? 'style="font-size:0.9rem;"' : ''}>${isRepasoRow ? '<span class="badge bg-secondary text-light me-2" style="font-size:0.6rem">REPASO</span>' : ''}${bloquesMap[b]}</td>`;
    
    bds.forEach(bd => {
      const count = matrizEjercicios[b][bd] || 0;
      const tId = `${b}:${bd}`;
      const isActivo = currentTandasIds.includes(tId);
      const modo = currentTandasModo[tId] || 'practica';
      
      const mappedWarning = isTaskMapped(`tanda:${b}:${modo}`) 
        ? '' 
        : `<i class="fas fa-exclamation-triangle text-warning ms-1" title="Esta tanda no tiene criterios BOJA asignados en tu Mapeo Curricular para el modo ${modo}"></i>`;

      tbodyHtml += `
        <td style="min-width: 150px; padding: 0.5rem; vertical-align: top;" class="${isRepasoRow ? 'border-dark' : ''}">
          <div class="d-flex flex-column gap-1 align-items-center">
            <div class="form-check form-switch m-0 d-flex justify-content-center w-100 align-items-center mb-1">
              <input class="form-check-input tanda-toggle" type="checkbox" data-tid="${tId}" ${isActivo ? 'checked' : ''}>
              ${mappedWarning}
            </div>
            
            <select class="form-select form-select-sm dark-input text-center w-100 tanda-modo" data-tid="${tId}" ${isActivo ? '' : 'disabled'}>
              <option value="practica" ${modo === 'practica' ? 'selected' : ''}>Práctica</option>
              <option value="examen" ${modo === 'examen' ? 'selected' : ''}>Examen</option>
            </select>
            
            ${isActivo ? `
            <button class="btn btn-sm btn-outline-info w-100 mt-1" onclick="window._verResultados('${tId}')">
              <i class="fas ${modo === 'examen' ? 'fa-clipboard-check' : 'fa-chart-bar'}"></i> ${modo === 'examen' ? 'Revisar / Notas' : 'Ver Notas'}
            </button>
            ${modo === 'examen' ? (() => {
              const revOn = Boolean(claseActual?.tandasRevision?.[tId]);
              return `<button class="btn btn-sm ${revOn ? 'btn-success' : 'btn-outline-secondary'} w-100 mt-1" style="font-size:0.72rem;" onclick="window._toggleTandaRevision('${tId}')" title="${revOn ? 'Los alumnos pueden ver su puntuación y revisión (clic para ocultar)' : 'Puntuación y revisión ocultas para alumnos (clic para publicar)'}">
                <i class="fas ${revOn ? 'fa-eye' : 'fa-eye-slash'} me-1"></i>${revOn ? 'Revisión visible' : 'Revisión oculta'}
              </button>`;
            })() : ''}
            <div class="d-flex gap-1 w-100 mt-1">
              <button class="btn btn-sm btn-outline-success flex-grow-1 p-1" onclick="window._publishTanda('${tId}', '${bloquesMap[b]}', '${bd}')" title="Publicar Tarea en Classroom">
                <i class="fab fa-google"></i> Pub.
              </button>
              <button class="btn btn-sm btn-outline-warning flex-grow-1 p-1" onclick="window._syncTanda('${tId}', '${bloquesMap[b]}', '${bd}')" title="Volcar Notas a Classroom">
                <i class="fas fa-sync-alt"></i> Sync
              </button>
            </div>` : ''}
            
            <div class="small text-muted mt-1 text-center" style="font-size: 0.75rem;">
              ${count > 0 ? `${count} ej.` : `<i class="fas fa-hammer"></i> En constr.`}
            </div>
          </div>
        </td>
      `;
    });
    tbodyHtml += `</tr>`;
  }
  tbody.innerHTML = tbodyHtml;

  document.querySelectorAll('.tanda-toggle').forEach(el => {
    el.addEventListener('change', (e) => {
      const select = document.querySelector(`.tanda-modo[data-tid="${e.target.dataset.tid}"]`);
      if (select) select.disabled = !e.target.checked;
    });
  });
}

async function saveTandas() {
  const toggles = document.querySelectorAll('.tanda-toggle:checked');
  const nuevosIds = [];
  const nuevosModos = {};
  
  toggles.forEach(t => {
    const tId = t.dataset.tid;
    nuevosIds.push(tId);
    const select = document.querySelector(`.tanda-modo[data-tid="${tId}"]`);
    nuevosModos[tId] = select ? select.value : 'practica';
  });
  
  try {
    await fb.updateDoc(fb.doc(db, 'clases', claseId), { 
      tandasIds: nuevosIds,
      tandasModo: nuevosModos
    });
    currentTandasIds = nuevosIds;
    currentTandasModo = nuevosModos;
    claseActual.tandasIds = nuevosIds; // Update the local state
    claseActual.tandasModo = nuevosModos;
    showAdminToast('✅', 'Tandas guardadas correctamente');
    renderGrid(claseActual);
  } catch(e) {
    showAdminToast('❌', 'Error al guardar tandas: ' + e.message, 'error');
  }
}

let _examReviewState = null;

function renderResultadosModalHeaderActions(tId, modo) {
  const actionsEl = document.getElementById('resultados-tanda-actions');
  if (!actionsEl) return;
  if (modo !== 'examen') {
    actionsEl.innerHTML = '';
    return;
  }
  const revOn = Boolean(claseActual?.tandasRevision?.[tId]);
  actionsEl.innerHTML = `
    <span class="badge ${revOn ? 'bg-success' : 'bg-warning text-dark'} py-2 px-2">
      <i class="fas ${revOn ? 'fa-eye' : 'fa-lock'} me-1"></i>${revOn ? 'Revisión visible para alumnos' : 'Revisión oculta'}
    </span>
    <button class="btn btn-sm ${revOn ? 'btn-outline-warning' : 'btn-success fw-bold'}" id="btn-modal-toggle-revision" onclick="window._toggleTandaRevision('${tId}')">
      <i class="fas ${revOn ? 'fa-eye-slash' : 'fa-eye'} me-1"></i>${revOn ? 'Ocultar Revisión a Alumnos' : 'Permitir Revisión a Alumnos'}
    </button>
  `;
}

async function toggleTandaRevision(tId) {
  if (!claseId || !claseActual) return;
  const currentMap = { ...(claseActual.tandasRevision || {}) };
  const nuevoVal = !Boolean(currentMap[tId]);
  currentMap[tId] = nuevoVal;

  const btn = document.getElementById('btn-modal-toggle-revision');
  if (btn) btn.disabled = true;

  try {
    await fb.updateDoc(fb.doc(db, 'clases', claseId), {
      tandasRevision: currentMap
    });
    claseActual.tandasRevision = currentMap;

    // Sincronizar también la visibilidad de la tarea en el cuaderno de notas
    try {
      const taskVisKey = `tanda:${tId}`;
      await fb.setDoc(fb.doc(db, 'clases', claseId, 'config', 'visibilidad'), {
        [taskVisKey]: nuevoVal
      }, { merge: true });
      if (window.claseVisibilidad) window.claseVisibilidad[taskVisKey] = nuevoVal;
    } catch (visErr) {
      console.warn('No se pudo sincronizar visibilidad del cuaderno:', visErr);
    }

    // Al publicar la revisión, otorgar los puntos XP pendientes de los exámenes entregados (una sola vez)
    if (nuevoVal) {
      const [bId, bd] = tId.split(':');
      const tandaName = `Bloque ${bId} - ${bd.toUpperCase()}`;
      const registradosIds = claseActual.alumnosIds || [];
      let xpRepartidos = 0;

      for (const uid of registradosIds) {
        try {
          const qEx = fb.query(fb.collection(db, 'usuarios', uid, 'examenes'), fb.where('tandaId', '==', tandaName));
          const snapEx = await fb.getDocs(qEx);
          const validExams = snapEx.docs.filter(d => !d.id.startsWith('practica_') && d.data().tipoRegistro !== 'practica' && d.data().modo !== 'practica');
          if (validExams.length === 0) continue;

          validExams.sort((a, b) => (b.data().fecha || '').localeCompare(a.data().fecha || ''));
          const latestDoc = validExams[0];
          const examData = latestDoc.data();
          if (examData.puntosOtorgados === true) continue;

          const ptsGanados = Math.max(0, Math.round(Number(examData.puntuacion || 0)));
          if (ptsGanados > 0) {
            const uSnap = await fb.getDoc(fb.doc(db, 'usuarios', uid));
            if (uSnap.exists()) {
              const prevPts = Number(uSnap.data().puntosTotal || 0);
              await fb.updateDoc(fb.doc(db, 'usuarios', uid), {
                puntosTotal: prevPts + ptsGanados
              });
            }
          }
          await fb.updateDoc(fb.doc(db, 'usuarios', uid, 'examenes', latestDoc.id), {
            puntosOtorgados: true
          });
          // Actualizar caché local si está abierto el modal
          if (_examReviewState && _examReviewState.tId === tId) {
            const entry = _examReviewState.students.find(s => s.uid === uid);
            if (entry && entry.examData) entry.examData.puntosOtorgados = true;
          }
          xpRepartidos++;
        } catch (xpErr) {
          console.warn(`No se pudo otorgar XP de examen a ${uid}:`, xpErr?.message);
        }
      }
      if (xpRepartidos > 0) {
        showAdminToast('⭐', `Revisión publicada y XP acreditado a ${xpRepartidos} alumnos.`, 'success');
      } else {
        showAdminToast('✅', 'Revisión y puntuaciones publicadas para los alumnos.', 'success');
      }
    } else {
      showAdminToast('🔒', 'Revisión y puntuaciones ocultadas a los alumnos.', 'info');
    }

    renderGrid(claseActual);
    if (_examReviewState && _examReviewState.tId === tId) {
      renderResultadosModalHeaderActions(tId, 'examen');
    }
    if (typeof window._refreshGradebookTasks === 'function') {
      window._refreshGradebookTasks().catch(() => {});
    }
  } catch (e) {
    console.error('Error cambiando estado de revisión:', e);
    showAdminToast('❌', 'Error al actualizar visibilidad de revisión: ' + e.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

function getExerciseGrade10(r, ex) {
  if (!r) return 0;
  if (typeof r.nota10 === 'number') {
    return Math.max(0, Math.min(10, Math.round(r.nota10 * 100) / 100));
  }
  const origMax = Number(r.puntosMax || ex?.puntos || 10);
  if (typeof r.puntos === 'number') {
    if (origMax > 0 && origMax !== 10) {
      return Math.max(0, Math.min(10, Math.round((r.puntos / origMax) * 10 * 100) / 100));
    }
    return Math.max(0, Math.min(10, Math.round(r.puntos * 100) / 100));
  }
  return r.isCorrect ? 10 : 0;
}

function normalizeRespuestasToBase10(rawRespuestas, ejerciciosTanda) {
  const out = {};
  const src = rawRespuestas || {};
  ejerciciosTanda.forEach(ex => {
    const key = String(ex.id);
    const prev = src[key] || src[ex.id];
    if (!prev) return;
    const g10 = getExerciseGrade10(prev, ex);
    out[key] = {
      ...prev,
      query: prev.query ?? prev.sql ?? '',
      nota10: g10,
      puntos: g10,
      puntosMax: 10
    };
  });
  return out;
}

function computeExamStats(examData, ejerciciosTanda) {
  const respuestas = examData?.respuestas || {};
  let puntosObtenidos = 0;
  let puntosMaximos = 0;
  let correctas = 0;
  let parciales = 0;
  let fallos = 0;
  let blancos = 0;
  let reevaluadas = 0;

  ejerciciosTanda.forEach(ex => {
    const r = respuestas[String(ex.id)] || respuestas[ex.id] || null;
    const maxPts = 10;
    const queryStr = String(r?.query ?? r?.sql ?? '');
    const hasText = queryStr.trim().length > 0;
    const pts = getExerciseGrade10(r, ex);

    puntosMaximos += maxPts;
    puntosObtenidos += pts;
    if (r?.evaluacionManual) reevaluadas++;

    if (pts >= maxPts) correctas++;
    else if (pts > 0) parciales++;
    else if (hasText) fallos++;
    else blancos++;
  });

  puntosObtenidos = Math.round(puntosObtenidos * 100) / 100;
  const nota10 = puntosMaximos > 0 ? (puntosObtenidos / puntosMaximos) * 10 : 0;
  return { puntosObtenidos, puntosMaximos, nota10, correctas, parciales, fallos, blancos, reevaluadas };
}

function renderTeacherExamStudentList() {
  if (!_examReviewState) return;
  const { tId, currentTandaName, ejerciciosTanda, students } = _examReviewState;
  const bodyEl = document.getElementById('resultados-tanda-body');
  if (!bodyEl) return;

  const entregadosCount = students.filter(s => Boolean(s.examDocId)).length;
  const revOn = Boolean(claseActual?.tandasRevision?.[tId]);

  let html = `
    <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 p-3 rounded bg-black border border-secondary gap-2">
      <div class="small text-light">
        <i class="fas fa-info-circle text-info me-2"></i>
        <strong>${entregadosCount}</strong> de <strong>${students.length}</strong> alumnos han entregado <strong>${escapeHtmlAdmin(currentTandaName)}</strong>
        (${ejerciciosTanda.length} ejercicios ordenados por ID).
      </div>
      <div class="small ${revOn ? 'text-success' : 'text-warning'}">
        <i class="fas ${revOn ? 'fa-unlock' : 'fa-lock'} me-1"></i>
        ${revOn
          ? 'Los alumnos ya pueden ver su puntuación y la revisión.'
          : 'Los alumnos NO ven su puntuación hasta que pulses «Permitir Revisión a Alumnos».'}
      </div>
    </div>
    <div class="table-responsive">
      <table class="table table-dark table-sm table-striped table-hover mb-0 align-middle">
        <thead>
          <tr>
            <th>Alumno</th>
            <th>Entrega</th>
            <th class="text-center">Resumen (✓ / ~ / ✗ / —)</th>
            <th class="text-center">Puntuación</th>
            <th class="text-end">Acciones</th>
          </tr>
        </thead>
        <tbody>
  `;

  students.forEach((st, idx) => {
    const nombreDisplay = (st.alumno.apellidos && st.alumno.nombre)
      ? `<span class="fw-bold text-info">${escapeHtmlAdmin(st.alumno.apellidos)}</span>, ${escapeHtmlAdmin(st.alumno.nombre)}`
      : `<span class="fw-bold text-info">${escapeHtmlAdmin(st.alumno.nombre || '—')}</span>`;

    if (!st.examDocId) {
      html += `
        <tr>
          <td>
            <div>${nombreDisplay}</div>
            <div class="text-secondary" style="font-size:0.75rem">${escapeHtmlAdmin(st.alumno.email || '')}</div>
          </td>
          <td><span class="badge bg-secondary">Sin entregar</span></td>
          <td class="text-center text-muted small">—</td>
          <td class="text-center text-muted small">—</td>
          <td class="text-end">
            <button class="btn btn-sm btn-outline-secondary" disabled><i class="fas fa-eye-slash me-1"></i>Sin entrega</button>
          </td>
        </tr>
      `;
      return;
    }

    const stats = computeExamStats(st.examData, ejerciciosTanda);
    const fechaStr = st.examData.fecha ? new Date(st.examData.fecha).toLocaleString('es-ES') : '—';
    const notaColor = stats.nota10 >= 5 ? 'text-success' : 'text-danger';
    const barColor = stats.nota10 >= 5 ? 'bg-success' : (stats.nota10 > 0 ? 'bg-warning' : 'bg-danger');
    const pct = stats.puntosMaximos > 0 ? (stats.puntosObtenidos / stats.puntosMaximos) * 100 : 0;

    html += `
      <tr>
        <td>
          <div>${nombreDisplay}</div>
          <div class="text-secondary" style="font-size:0.75rem">${escapeHtmlAdmin(st.alumno.email || '')}</div>
        </td>
        <td class="small">
          <div>${escapeHtmlAdmin(fechaStr)}</div>
          <div class="d-flex flex-wrap gap-1 mt-1">
            ${st.examData.cerradoAutomatico ? '<span class="badge bg-danger" title="Auto-cerrado por cambio de ventana"><i class="fas fa-shield-alt me-1"></i>Anti-trampas</span>' : ''}
            ${stats.reevaluadas > 0 ? `<span class="badge bg-info text-dark"><i class="fas fa-user-edit me-1"></i>${stats.reevaluadas} reeval.</span>` : ''}
            ${st.totalIntentos > 1 ? `<span class="badge bg-secondary">${st.totalIntentos} intentos</span>` : ''}
          </div>
        </td>
        <td class="text-center small text-nowrap">
          <span class="badge bg-success" title="Correctas">${stats.correctas}</span>
          ${stats.parciales > 0 ? `<span class="badge bg-warning text-dark" title="Parciales">${stats.parciales}</span>` : ''}
          <span class="badge bg-danger" title="Incorrectas">${stats.fallos}</span>
          <span class="badge bg-secondary" title="En blanco">${stats.blancos}</span>
        </td>
        <td class="text-center" style="min-width: 145px;">
          <div class="fw-bold fs-6 ${notaColor}">${stats.nota10.toFixed(2)} / 10</div>
          <div class="text-muted" style="font-size:0.72rem">${stats.puntosObtenidos} / ${stats.puntosMaximos} pts</div>
          <div class="progress mt-1" style="height: 4px; background:#1e293b;">
            <div class="progress-bar ${barColor}" style="width: ${pct}%"></div>
          </div>
        </td>
        <td class="text-end">
          <button class="btn btn-sm btn-info text-dark fw-bold text-nowrap" onclick="window._openTeacherExamReview(${idx})">
            <i class="fas fa-search me-1"></i>Revisar Examen
          </button>
        </td>
      </tr>
    `;
  });

  html += '</tbody></table></div>';
  bodyEl.innerHTML = html;
}

function openTeacherExamReview(studentIdx) {
  if (!_examReviewState) return;
  const { ejerciciosTanda, students } = _examReviewState;
  const st = students[studentIdx];
  if (!st || !st.examDocId) return;

  _examReviewState.activeStudentIdx = studentIdx;
  const bodyEl = document.getElementById('resultados-tanda-body');
  if (!bodyEl) return;

  // Buscar índice anterior y siguiente con entrega
  let prevIdx = -1;
  for (let i = studentIdx - 1; i >= 0; i--) {
    if (students[i].examDocId) { prevIdx = i; break; }
  }
  let nextIdx = -1;
  for (let i = studentIdx + 1; i < students.length; i++) {
    if (students[i].examDocId) { nextIdx = i; break; }
  }

  const stats = computeExamStats(st.examData, ejerciciosTanda);
  const fullName = (st.alumno.apellidos && st.alumno.nombre)
    ? `${st.alumno.apellidos}, ${st.alumno.nombre}`
    : (st.alumno.nombre || st.alumno.email || 'Alumno');
  const fechaStr = st.examData.fecha ? new Date(st.examData.fecha).toLocaleString('es-ES') : '—';
  const notaColor = stats.nota10 >= 5 ? 'bg-success' : 'bg-danger';

  let html = `
    <div class="sticky-top bg-dark pb-3 pt-1 border-bottom border-secondary mb-3" style="z-index: 10;">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <div class="d-flex align-items-center gap-2">
          <button class="btn btn-sm btn-outline-secondary" onclick="window._backToExamList()">
            <i class="fas fa-arrow-left me-1"></i>Volver al listado
          </button>
          <div class="btn-group btn-group-sm">
            <button class="btn btn-outline-info" ${prevIdx === -1 ? 'disabled' : `onclick="window._openTeacherExamReview(${prevIdx})"`} title="Alumno anterior">
              <i class="fas fa-chevron-left"></i>
            </button>
            <button class="btn btn-outline-info" ${nextIdx === -1 ? 'disabled' : `onclick="window._openTeacherExamReview(${nextIdx})"`} title="Siguiente alumno">
              <i class="fas fa-chevron-right"></i>
            </button>
          </div>
        </div>
        <div class="d-flex align-items-center gap-2 flex-wrap">
          <span class="badge bg-success">${stats.correctas} correctas</span>
          ${stats.parciales > 0 ? `<span class="badge bg-warning text-dark">${stats.parciales} parciales</span>` : ''}
          <span class="badge bg-danger">${stats.fallos} fallos</span>
          <span class="badge bg-secondary">${stats.blancos} en blanco</span>
          <span class="badge ${notaColor} fs-6 px-3 py-2" id="teacher-review-grade-pill">
            Nota: ${stats.nota10.toFixed(2)} / 10 (${stats.puntosObtenidos}/${stats.puntosMaximos} pts)
          </span>
        </div>
      </div>
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h6 class="mb-0 text-white fw-bold"><i class="fas fa-user-graduate text-info me-2"></i>${escapeHtmlAdmin(fullName)}</h6>
          <div class="small text-muted">${escapeHtmlAdmin(st.alumno.email || '')} &middot; Entregado: ${escapeHtmlAdmin(fechaStr)}</div>
        </div>
        <div class="small text-info">
          <i class="fas fa-sort-numeric-down me-1"></i>Preguntas ordenadas canónicamente (1 a ${ejerciciosTanda.length})
        </div>
      </div>
      ${st.examData.cerradoAutomatico ? `<div class="alert alert-danger py-2 px-3 small mt-2 mb-0"><i class="fas fa-shield-alt me-2"></i><strong>Cierre automático anti-trampas:</strong> ${escapeHtmlAdmin(st.examData.motivoCierre || 'Cambio de ventana reiterado.')}</div>` : ''}
    </div>
  `;

  const respuestas = st.examData.respuestas || {};

  // Recorrer TODOS los ejercicios de la tanda en orden canónico (ascendente por ID)
  ejerciciosTanda.forEach((ex, orderIdx) => {
    const r = respuestas[String(ex.id)] || respuestas[ex.id] || null;
    const maxPts = 10;
    const pts = getExerciseGrade10(r, ex);
    const studentQuery = String(r?.query ?? r?.sql ?? '');
    const hasText = studentQuery.trim().length > 0;
    const isFull = pts >= maxPts;
    const isPartial = pts > 0 && pts < maxPts;
    const isManual = Boolean(r?.evaluacionManual);
    const autoOrig = r?.autoIsCorrect !== undefined ? Boolean(r.autoIsCorrect) : Boolean(r?.isCorrect);
    const ordenAlumnoBadge = r?.ordenAlumno
      ? `<span class="badge bg-dark border border-secondary text-secondary ms-1" title="Posición en la que apareció al alumno al barajar">Orden alumno: #${r.ordenAlumno}</span>`
      : '';

    let borderClass = 'border-secondary';
    let statusBadge = '<span class="badge bg-secondary"><i class="fas fa-minus-circle me-1"></i>Sin responder</span>';
    if (isFull) {
      borderClass = 'border-success';
      statusBadge = '<span class="badge bg-success"><i class="fas fa-check-circle me-1"></i>Correcta</span>';
    } else if (isPartial) {
      borderClass = 'border-warning';
      statusBadge = '<span class="badge bg-warning text-dark"><i class="fas fa-adjust me-1"></i>Parcial</span>';
    } else if (hasText) {
      borderClass = 'border-danger';
      statusBadge = '<span class="badge bg-danger"><i class="fas fa-times-circle me-1"></i>Incorrecta</span>';
    }

    const manualBadge = isManual
      ? `<span class="badge bg-info text-dark ms-1" title="Evaluación automática original: ${autoOrig ? 'Correcta' : 'Incorrecta'}"><i class="fas fa-user-edit me-1"></i>Reevaluado (auto: ${autoOrig ? '✓' : '✗'})</span>`
      : '';

    const ptsInputId = `reeval-pts-${studentIdx}-${ex.id}`;
    const commentInputId = `reeval-comment-${studentIdx}-${ex.id}`;

    html += `
      <div class="card bg-dark ${borderClass} mb-3 shadow-sm" id="review-card-${ex.id}">
        <div class="card-header bg-black border-secondary d-flex flex-wrap justify-content-between align-items-center gap-2 py-2">
          <div class="d-flex align-items-center flex-wrap gap-1">
            <span class="badge bg-primary me-1">Pregunta ${orderIdx + 1}</span>
            <span class="text-secondary small me-1">#${ex.id}</span>
            <strong class="text-light">${escapeHtmlAdmin(ex.titulo || '')}</strong>
            ${ordenAlumnoBadge}
          </div>
          <div class="d-flex align-items-center flex-wrap gap-1">
            ${statusBadge}
            ${manualBadge}
            <span class="badge ${isFull ? 'bg-success' : (isPartial ? 'bg-warning text-dark' : 'bg-danger')} ms-1">${pts} / 10</span>
          </div>
        </div>
        <div class="card-body p-3">
          <div class="small text-light bg-secondary bg-opacity-10 border border-secondary border-opacity-25 rounded p-2 mb-3">
            ${ex.enunciado || ''}
          </div>
          <div class="row g-3">
            <div class="col-md-6">
              <div class="h-100 d-flex flex-column rounded border ${hasText ? (isFull ? 'border-success' : 'border-warning') : 'border-secondary'} bg-black">
                <div class="px-3 py-2 border-bottom border-secondary d-flex justify-content-between align-items-center">
                  <span class="small fw-bold text-warning"><i class="fas fa-user-pen me-1"></i>Respuesta del alumno</span>
                  ${r?.errorSql ? `<span class="badge bg-danger bg-opacity-75 text-truncate" style="max-width: 240px;" title="${escapeHtmlAdmin(r.errorSql)}"><i class="fas fa-bug me-1"></i>Error SQL</span>` : ''}
                </div>
                <div class="p-3 flex-grow-1">
                  ${hasText
                    ? `<pre class="mb-0 text-light" style="font-family: 'Fira Code', monospace; font-size: 0.85rem; white-space: pre-wrap; word-break: break-word;">${escapeHtmlAdmin(studentQuery)}</pre>`
                    : '<div class="text-muted fst-italic small">El alumno no escribió ninguna respuesta.</div>'}
                  ${r?.errorSql ? `<div class="mt-2 pt-2 border-top border-secondary text-danger small" style="font-family: monospace; font-size: 0.75rem;">${escapeHtmlAdmin(r.errorSql)}</div>` : ''}
                </div>
              </div>
            </div>
            <div class="col-md-6">
              <div class="h-100 d-flex flex-column rounded border border-success border-opacity-50 bg-black">
                <div class="px-3 py-2 border-bottom border-secondary">
                  <span class="small fw-bold text-success"><i class="fas fa-check-double me-1"></i>Respuesta esperada (Solución)</span>
                </div>
                <div class="p-3 flex-grow-1">
                  <pre class="mb-0 text-success" style="font-family: 'Fira Code', monospace; font-size: 0.85rem; white-space: pre-wrap; word-break: break-word;">${escapeHtmlAdmin(ex.query_solucion || 'Solución no disponible')}</pre>
                </div>
              </div>
            </div>
          </div>

          <div class="mt-3 pt-3 border-top border-secondary d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div class="d-flex flex-wrap align-items-center gap-2">
              <button class="btn btn-sm ${isFull ? 'btn-success' : 'btn-outline-success'}" onclick="window._reevaluateExamAnswer(${studentIdx}, ${ex.id}, 10, true)">
                <i class="fas fa-check me-1"></i>Dar por Correcta (10)
              </button>
              <button class="btn btn-sm ${(!isFull && !isPartial) ? 'btn-danger' : 'btn-outline-danger'}" onclick="window._reevaluateExamAnswer(${studentIdx}, ${ex.id}, 0, false)">
                <i class="fas fa-times me-1"></i>Dar por Incorrecta (0)
              </button>
              <div class="input-group input-group-sm" style="width: 195px;">
                <span class="input-group-text bg-black border-secondary text-secondary">Nota</span>
                <input type="number" id="${ptsInputId}" class="form-control bg-black text-light border-secondary text-center" min="0" max="10" step="0.5" value="${pts}">
                <span class="input-group-text bg-black border-secondary text-secondary">/ 10</span>
                <button class="btn btn-outline-info" type="button" onclick="window._reevaluateExamAnswer(${studentIdx}, ${ex.id}, parseFloat(document.getElementById('${ptsInputId}').value), null)" title="Aplicar nota sobre 10">
                  OK
                </button>
              </div>
              ${isManual ? `<button class="btn btn-sm btn-outline-secondary" onclick="window._restoreAutoExamAnswer(${studentIdx}, ${ex.id})" title="Restaurar evaluación automática del sistema"><i class="fas fa-undo me-1"></i>Restaurar auto</button>` : ''}
            </div>
            <div class="flex-grow-1" style="min-width: 220px; max-width: 420px;">
              <div class="input-group input-group-sm">
                <span class="input-group-text bg-black border-secondary text-secondary"><i class="fas fa-comment-dots"></i></span>
                <input type="text" id="${commentInputId}" class="form-control bg-black text-light border-secondary" placeholder="Comentario opcional para el alumno..." value="${escapeHtmlAdmin(r?.comentarioDocente || '')}">
                <button class="btn btn-outline-secondary" type="button" onclick="window._reevaluateExamAnswer(${studentIdx}, ${ex.id}, parseFloat(document.getElementById('${ptsInputId}').value), null)" title="Guardar comentario y puntuación"><i class="fas fa-save"></i></button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  });

  bodyEl.innerHTML = html;
}

async function reevaluateExamAnswer(studentIdx, exId, newPtsRaw, explicitIsCorrect) {
  if (!_examReviewState) return;
  const { ejerciciosTanda, students } = _examReviewState;
  const st = students[studentIdx];
  if (!st || !st.examDocId) return;

  const ex = ejerciciosTanda.find(e => e.id == exId);
  if (!ex) return;

  const key = String(ex.id);
  const respuestas = normalizeRespuestasToBase10(st.examData.respuestas, ejerciciosTanda);
  const prev = respuestas[key] || (st.examData.respuestas || {})[key] || (st.examData.respuestas || {})[ex.id] || {};
  const maxPts = 10;

  let newPts = Number(newPtsRaw);
  if (isNaN(newPts)) newPts = 0;
  newPts = Math.max(0, Math.min(10, Math.round(newPts * 100) / 100));

  const isCorrect = explicitIsCorrect !== null && explicitIsCorrect !== undefined
    ? Boolean(explicitIsCorrect)
    : (newPts >= 10);

  const commentInput = document.getElementById(`reeval-comment-${studentIdx}-${ex.id}`);
  const comentarioDocente = commentInput ? commentInput.value.trim() : (prev.comentarioDocente || '');

  const autoIsCorrect = prev.autoIsCorrect !== undefined
    ? Boolean(prev.autoIsCorrect)
    : Boolean(prev.isCorrect);

  const oldTotal = Number(st.examData.puntuacion || 0);

  respuestas[key] = {
    ...prev,
    query: prev.query ?? prev.sql ?? '',
    isCorrect,
    autoIsCorrect,
    nota10: newPts,
    puntos: newPts,
    puntosMax: 10,
    evaluacionManual: true,
    comentarioDocente,
    reevaluadoEn: new Date().toISOString()
  };

  const updatedExamPreview = { ...st.examData, respuestas };
  const newStats = computeExamStats(updatedExamPreview, ejerciciosTanda);

  try {
    await fb.updateDoc(fb.doc(db, 'usuarios', st.uid, 'examenes', st.examDocId), {
      respuestas,
      puntuacion: newStats.puntosObtenidos,
      puntosMaximos: newStats.puntosMaximos,
      reevaluadoEn: new Date().toISOString()
    });

    // Si los puntos XP ya habían sido acreditados al alumno, ajustar la diferencia
    if (st.examData.puntosOtorgados === true) {
      const deltaPts = Math.round(newStats.puntosObtenidos - oldTotal);
      if (deltaPts !== 0) {
        try {
          const uSnap = await fb.getDoc(fb.doc(db, 'usuarios', st.uid));
          if (uSnap.exists()) {
            const nextTotal = Math.max(0, Number(uSnap.data().puntosTotal || 0) + deltaPts);
            await fb.updateDoc(fb.doc(db, 'usuarios', st.uid), { puntosTotal: nextTotal });
          }
        } catch (xpErr) {
          console.warn('No se pudo ajustar XP tras reevaluación:', xpErr?.message);
        }
      }
    }

    st.examData.respuestas = respuestas;
    st.examData.puntuacion = newStats.puntosObtenidos;
    st.examData.puntosMaximos = newStats.puntosMaximos;

    openTeacherExamReview(studentIdx);
    showAdminToast('✅', `Pregunta #${ex.id} reevaluada (${newPts}/10). Nueva nota: ${newStats.nota10.toFixed(2)} / 10`, 'success');

    if (typeof window._refreshGradebookTasks === 'function') {
      window._refreshGradebookTasks().catch(() => {});
    }
  } catch (e) {
    console.error('Error guardando reevaluación:', e);
    showAdminToast('❌', `Error al guardar reevaluación: ${e.message}. Asegúrate de desplegar firestore.rules.`, 'error');
  }
}

async function restoreAutoExamAnswer(studentIdx, exId) {
  if (!_examReviewState) return;
  const { ejerciciosTanda, students } = _examReviewState;
  const st = students[studentIdx];
  if (!st || !st.examDocId) return;

  const ex = ejerciciosTanda.find(e => e.id == exId);
  if (!ex) return;

  const key = String(ex.id);
  const respuestas = normalizeRespuestasToBase10(st.examData.respuestas, ejerciciosTanda);
  const prev = respuestas[key] || (st.examData.respuestas || {})[key] || (st.examData.respuestas || {})[ex.id] || {};
  const autoIsCorrect = prev.autoIsCorrect !== undefined ? Boolean(prev.autoIsCorrect) : false;
  const restoredPts = autoIsCorrect ? 10 : 0;
  const oldTotal = Number(st.examData.puntuacion || 0);

  respuestas[key] = {
    ...prev,
    query: prev.query ?? prev.sql ?? '',
    isCorrect: autoIsCorrect,
    autoIsCorrect,
    nota10: restoredPts,
    puntos: restoredPts,
    puntosMax: 10,
    evaluacionManual: false,
    comentarioDocente: ''
  };

  const updatedExamPreview = { ...st.examData, respuestas };
  const newStats = computeExamStats(updatedExamPreview, ejerciciosTanda);

  try {
    await fb.updateDoc(fb.doc(db, 'usuarios', st.uid, 'examenes', st.examDocId), {
      respuestas,
      puntuacion: newStats.puntosObtenidos,
      puntosMaximos: newStats.puntosMaximos,
      reevaluadoEn: new Date().toISOString()
    });

    if (st.examData.puntosOtorgados === true) {
      const deltaPts = Math.round(newStats.puntosObtenidos - oldTotal);
      if (deltaPts !== 0) {
        try {
          const uSnap = await fb.getDoc(fb.doc(db, 'usuarios', st.uid));
          if (uSnap.exists()) {
            const nextTotal = Math.max(0, Number(uSnap.data().puntosTotal || 0) + deltaPts);
            await fb.updateDoc(fb.doc(db, 'usuarios', st.uid), { puntosTotal: nextTotal });
          }
        } catch (_) {}
      }
    }

    st.examData.respuestas = respuestas;
    st.examData.puntuacion = newStats.puntosObtenidos;
    st.examData.puntosMaximos = newStats.puntosMaximos;

    openTeacherExamReview(studentIdx);
    showAdminToast('↩️', `Evaluación automática restaurada para #${ex.id}. Nota: ${newStats.nota10.toFixed(2)} / 10`, 'info');

    if (typeof window._refreshGradebookTasks === 'function') {
      window._refreshGradebookTasks().catch(() => {});
    }
  } catch (e) {
    console.error('Error restaurando evaluación automática:', e);
    showAdminToast('❌', 'Error al restaurar evaluación: ' + e.message, 'error');
  }
}

async function verResultados(tId) {
  const modo = currentTandasModo[tId] || 'practica';
  const [bId, bd] = tId.split(':');
  const currentTandaName = `Bloque ${bId} - ${bd.toUpperCase()}`;

  document.getElementById('resultados-tanda-title').textContent =
    modo === 'examen' ? `Revisión Examen: ${currentTandaName}` : `Resultados Práctica: ${currentTandaName}`;
  renderResultadosModalHeaderActions(tId, modo);
  document.getElementById('resultados-tanda-body').innerHTML = '<div class="text-center py-5"><i class="fas fa-spinner fa-spin fa-2x text-primary"></i><div class="small text-muted mt-2">Cargando entregas...</div></div>';
  
  const modalEl = document.getElementById('modal-resultados');
  const modal = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
  modal.show();

  try {
    // Obtener los ejercicios que componen esta tanda, SIEMPRE ordenados canónicamente por ID
    const ejerciciosTanda = window.EJERCICIOS
      .filter(e => e.bloque_id == parseInt(bId) && (e.bd === bd || e.tanda === bd))
      .sort((a, b) => Number(a.id) - Number(b.id));
    
    const registradosIds = claseActual.alumnosIds || [];
    if (registradosIds.length === 0) {
      document.getElementById('resultados-tanda-body').innerHTML = '<div class="alert alert-info">No hay alumnos en la clase.</div>';
      return;
    }

    if (modo === 'examen') {
      // Cargar todos los alumnos y sus entregas de examen en paralelo
      const studentsRaw = await Promise.all(registradosIds.map(async uid => {
        const [snapUser, snapEx] = await Promise.all([
          fb.getDoc(fb.doc(db, 'usuarios', uid)),
          fb.getDocs(fb.query(fb.collection(db, 'usuarios', uid, 'examenes'), fb.where('tandaId', '==', currentTandaName)))
        ]);
        if (!snapUser.exists()) return null;
        const alumno = snapUser.data();

        const validExams = snapEx.docs.filter(d =>
          !d.id.startsWith('practica_') &&
          d.data().tipoRegistro !== 'practica' &&
          d.data().modo !== 'practica' &&
          (!d.data().claseId || d.data().claseId === claseId)
        );

        let examDocId = null;
        let examData = null;
        if (validExams.length > 0) {
          validExams.sort((a, b) => (b.data().fecha || '').localeCompare(a.data().fecha || ''));
          examDocId = validExams[0].id;
          examData = validExams[0].data();
        }

        return {
          uid,
          alumno,
          examDocId,
          examData,
          totalIntentos: validExams.length
        };
      }));

      const studentsList = studentsRaw.filter(Boolean).sort((a, b) => {
        const keyA = a.alumno.apellidos ? `${a.alumno.apellidos} ${a.alumno.nombre || ''}` : (a.alumno.nombre || a.alumno.email || '');
        const keyB = b.alumno.apellidos ? `${b.alumno.apellidos} ${b.alumno.nombre || ''}` : (b.alumno.nombre || b.alumno.email || '');
        return keyA.trim().localeCompare(keyB.trim(), 'es', { sensitivity: 'base' });
      });

      _examReviewState = {
        tId,
        currentTandaName,
        ejerciciosTanda,
        students: studentsList,
        activeStudentIdx: null
      };

      renderTeacherExamStudentList();
      return;
    }

    // Modo práctica
    _examReviewState = null;
    let html = `
      <div class="table-responsive">
        <table class="table table-dark table-sm table-striped table-hover mb-0" style="vertical-align: middle;">
          <thead>
            <tr>
              <th>Alumno</th>
              <th>Progreso / Nota</th>
              <th>Detalle de Consultas</th>
            </tr>
          </thead>
          <tbody>
    `;

    for (const uid of registradosIds) {
      const snapUser = await fb.getDoc(fb.doc(db, 'usuarios', uid));
      if (!snapUser.exists()) continue;
      const alumno = snapUser.data();
      
      let nota = 0;
      let completados = 0;
      let queries = {};

      const snapExs = await fb.getDocs(fb.collection(db, 'usuarios', uid, 'ejercicios'));
      snapExs.forEach(d => {
        const exData = d.data();
        if (exData.superado && ejerciciosTanda.find(e => e.id == d.id)) {
          completados++;
          nota += (exData.puntosObtenidos || 10);
          queries[d.id] = exData.respuesta_sql || '(Consulta no guardada)';
        }
      });

      const totalEj = ejerciciosTanda.length;
      const progressPct = totalEj === 0 ? 0 : (completados / totalEj) * 100;
      const progressColor = progressPct === 100 ? 'bg-success' : (progressPct > 0 ? 'bg-warning' : 'bg-secondary');
      
      let queriesHtml = '';
      if (completados > 0) {
        ejerciciosTanda.forEach((e, idx) => {
          if (queries[e.id]) {
             queriesHtml += `<div class="mb-2 pb-2 border-bottom border-secondary">
               <div class="small text-info fw-bold mb-1">${idx + 1}. Ej #${e.id}: ${escapeHtmlAdmin(e.titulo)}</div>
               <pre class="mb-0 bg-black p-2 rounded text-light" style="font-size:0.75rem; white-space: pre-wrap;">${escapeHtmlAdmin(queries[e.id])}</pre>
             </div>`;
          }
        });
      } else {
        queriesHtml = '<span class="text-muted small">Sin actividad</span>';
      }

      html += `
        <tr>
          <td style="min-width: 150px;">
            <div class="fw-bold">${escapeHtmlAdmin(alumno.nombre || '—')}</div>
            <div class="text-secondary" style="font-size:0.7rem">${escapeHtmlAdmin(alumno.email || '')}</div>
          </td>
          <td style="min-width: 150px;">
            <div class="d-flex align-items-center gap-2 mb-1">
              <span class="badge ${progressColor}">${completados}/${totalEj} ej.</span>
              <span class="badge bg-primary">${nota} pts</span>
            </div>
            <div class="progress" style="height: 4px;">
              <div class="progress-bar ${progressColor}" role="progressbar" style="width: ${progressPct}%"></div>
            </div>
          </td>
          <td>
            <button class="btn btn-sm btn-outline-secondary" type="button" data-bs-toggle="collapse" data-bs-target="#queries-${uid}-${bId}-${bd}">
              Ver Consultas <i class="fas fa-chevron-down ms-1"></i>
            </button>
            <div class="collapse mt-2" id="queries-${uid}-${bId}-${bd}">
              <div class="card card-body bg-dark border-secondary p-2">
                ${queriesHtml}
              </div>
            </div>
          </td>
        </tr>
      `;
    }
    
    html += '</tbody></table></div>';
    document.getElementById('resultados-tanda-body').innerHTML = html;
  } catch (e) {
    document.getElementById('resultados-tanda-body').innerHTML = `<div class="alert alert-danger">Error: ${escapeHtmlAdmin(e.message)}</div>`;
  }
}

window._publishTanda = async (tId, bName, bd) => {
  const token = localStorage.getItem('gclassroom_token');
  if (!token) { showAdminToast('⚠️', 'Inicia sesión con Google.', 'warning'); return; }
  
  let courseId = claseActual.classroomCourseId;
  if (!courseId) {
    showAdminToast('⚠️', 'Primero debes vincular la clase en el panel principal (Sincronizar Notas).', 'warning');
    return;
  }

  const title = `AprenderSQL: ${bName} (${bd.toUpperCase()})`;
  document.getElementById('publish-tanda-name').textContent = title;
  
  const modalEl = document.getElementById('modal-publish-date');
  const modal = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
  document.getElementById('publish-due-date').value = '';
  modal.show();

  const btnConfirm = document.getElementById('btn-confirm-publish');
  
  btnConfirm.onclick = async () => {
    btnConfirm.disabled = true;
    btnConfirm.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Publicando...';

    const modo = currentTandasModo[tId] || 'practica';
    const url = `https://iesamachado.github.io/aprendersql/task/ejercicio.html?tandaId=${tId}&claseId=${claseId}&modo=${modo}`;
    
    const dueDateStr = document.getElementById('publish-due-date').value;
    let dueDate = null;
    let dueTime = null;
    if (dueDateStr) {
      const parts = dueDateStr.split('-');
      if (parts.length === 3) {
        dueDate = { year: parseInt(parts[0]), month: parseInt(parts[1]), day: parseInt(parts[2]) };
        dueTime = { hours: 23, minutes: 59, seconds: 59 };
      }
    }

    try {
      const bodyData = {
        title: title,
        description: `Tanda de ${modo} generada desde AprenderSQL.\n\nAccede a la plataforma para realizarla.`,
        state: 'PUBLISHED',
        workType: 'ASSIGNMENT',
        maxPoints: 10,
        materials: [{ link: { url: url } }]
      };
      if (dueDate) {
        bodyData.dueDate = dueDate;
        bodyData.dueTime = dueTime;
      }

      const res = await fetch(`https://classroom.googleapis.com/v1/courses/${courseId}/courseWork`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData)
      });
      
      if (res.status === 401) {
        if (confirm('La sesión de Google Classroom ha caducado. ¿Quieres renovarla ahora?')) {
          await window._renewClassroomToken();
        }
        return;
      }
      
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(`No se pudo publicar. ${errData.error?.message || res.statusText}`);
      }
      
      showAdminToast('✅', `Publicado en Classroom exitosamente.`, 'success');
      modal.hide();
    } catch(e) {
      showAdminToast('❌', e.message, 'error');
    } finally {
      btnConfirm.disabled = false;
      btnConfirm.innerHTML = '<i class="fas fa-check me-2"></i>Publicar en Classroom';
    }
  };
};

window._syncTanda = async (tId, bName, bd) => {
  const token = localStorage.getItem('gclassroom_token');
  if (!token) { showAdminToast('⚠️', 'Inicia sesión con Google.', 'warning'); return; }
  let courseId = claseActual.classroomCourseId;
  if (!courseId) { showAdminToast('⚠️', 'No hay clase vinculada.', 'warning'); return; }

  const title = `AprenderSQL: ${bName} (${bd.toUpperCase()})`;
  const modo = currentTandasModo[tId] || 'practica';
  
  try {
    showAdminToast('🔄', 'Sincronizando...', 'info');
    // Buscar la tarea en Classroom
    const cwRes = await fetch(`https://classroom.googleapis.com/v1/courses/${courseId}/courseWork`, { headers: { Authorization: `Bearer ${token}` } });
    if (cwRes.status === 401) {
      if (confirm('La sesión de Google Classroom ha caducado. ¿Quieres renovarla ahora?')) {
        await window._renewClassroomToken();
      }
      return;
    }
    const cwData = await cwRes.json();
    const foundCW = (cwData.courseWork || []).find(c => c.title === title || c.title === `AprenderSQL: Ejercicios ${tId}`);
    
    if (!foundCW) {
      alert("No se ha encontrado esta tarea en Classroom. Pulsa el botón 'Pub.' primero.");
      return;
    }

    // Obtener submissions
    const subsRes = await fetch(`https://classroom.googleapis.com/v1/courses/${courseId}/courseWork/${foundCW.id}/studentSubmissions`, { headers: { Authorization: `Bearer ${token}` } });
    const subsData = await subsRes.json();
    const submissions = subsData.studentSubmissions || [];

    // Mapear alumnos del classroom
    const studentsRes = await fetch(`https://classroom.googleapis.com/v1/courses/${courseId}/students`, { headers: { Authorization: `Bearer ${token}` } });
    const studentsData = await studentsRes.json();
    const studentsMap = {};
    (studentsData.students || []).forEach(s => {
      if (s.profile && s.profile.emailAddress) studentsMap[s.profile.emailAddress.toLowerCase()] = s.userId;
    });

    const [bId, bdd] = tId.split(':');
    const ejerciciosTanda = window.EJERCICIOS.filter(e => e.bloque_id == parseInt(bId) && (e.bd === bd || e.tanda === bd));
    const maxPts = ejerciciosTanda.reduce((acc, e) => acc + (e.puntos || 10), 0);
    const registradosIds = claseActual.alumnosIds || [];
    
    let volcados = 0;

    for (const uid of registradosIds) {
      const snapUser = await fb.getDoc(fb.doc(db, 'usuarios', uid));
      if (!snapUser.exists()) continue;
      const alumno = snapUser.data();
      const cUserId = studentsMap[alumno.email.toLowerCase()];
      if (!cUserId) continue; // No está en classroom
      
      const sub = submissions.find(s => s.userId === cUserId);
      if (!sub) continue;

      let nota = 0;
      if (modo === 'examen') {
        const qEx = fb.query(fb.collection(db, 'usuarios', uid, 'examenes'), fb.where('tandaId', '==', `Bloque ${bId} - ${bd.toUpperCase()}`));
        const snapEx = await fb.getDocs(qEx);
        const validExams = snapEx.docs.filter(d => !d.id.startsWith('practica_') && d.data().tipoRegistro !== 'practica' && d.data().modo !== 'practica');
        if (validExams.length > 0) {
          const lastExam = validExams.sort((a,b) => (b.data().fecha || '').localeCompare(a.data().fecha || ''))[0].data();
          nota = lastExam.puntuacion || 0;
        }
      } else {
        const snapExs = await fb.getDocs(fb.collection(db, 'usuarios', uid, 'ejercicios'));
        snapExs.forEach(d => {
          const exData = d.data();
          if (exData.superado && ejerciciosTanda.find(e => e.id == d.id)) {
            nota += (exData.puntosObtenidos || 10);
          }
        });
      }

      // Convertir nota sobre 10 a maxPoints del assignment de Classroom (100 por defecto pero pusimos 10 al publicar)
      let finalGrade = (nota / maxPts) * (foundCW.maxPoints || 10);
      if (isNaN(finalGrade)) finalGrade = 0;
      
      await fetch(`https://classroom.googleapis.com/v1/courses/${courseId}/courseWork/${foundCW.id}/studentSubmissions/${sub.id}?updateMask=assignedGrade,draftGrade`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignedGrade: finalGrade, draftGrade: finalGrade })
      });
      volcados++;
    }
    showAdminToast('✅', `Notas volcadas con éxito para ${volcados} alumnos.`, 'success');
  } catch (e) {
    showAdminToast('❌', e.message, 'error');
  }
};

window._renewClassroomToken = async () => {
  try {
    const provider = new fb.GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/classroom.courses.readonly');
    provider.addScope('https://www.googleapis.com/auth/classroom.coursework.students');
    provider.addScope('https://www.googleapis.com/auth/classroom.coursework.me');
    provider.addScope('https://www.googleapis.com/auth/classroom.topics');
    
    const result = await fb.signInWithPopup(fb.auth, provider);
    const credential = fb.GoogleAuthProvider.credentialFromResult(result);
    if (credential && credential.accessToken) {
      localStorage.setItem('gclassroom_token', credential.accessToken);
      showAdminToast('✅', 'Sesión renovada. Ya puedes reintentar la acción.', 'success');
      return true;
    }
    return false;
  } catch(e) {
    showAdminToast('❌', 'Error al renovar sesión: ' + e.message, 'error');
    return false;
  }
};

function renderExamenes(clase) {
  const container = document.getElementById('examenes-toggles-container');
  if (!claseCurriculum) {
    container.innerHTML = '<div class="col-12"><div class="alert alert-warning">No hay currículum configurado. Configura el mapeo primero.</div></div>';
    return;
  }
  
  const allMapped = new Set();
  ['0372', '0377'].forEach(mod => {
    if (claseCurriculum[mod] && claseCurriculum[mod].mapeo) {
      for (const ra in claseCurriculum[mod].mapeo) {
        for (const c in claseCurriculum[mod].mapeo[ra]) {
          claseCurriculum[mod].mapeo[ra][c].forEach(t => allMapped.add(t));
        }
      }
    }
  });

  const exams = [];
  allMapped.forEach(taskId => {
    if (taskId.startsWith('examen:')) {
      const [_, mod, ra] = taskId.split(':');
      exams.push({ id: taskId, label: `Examen RA${ra}` });
    }
    if (taskId.startsWith('custom_')) {
      const custom = (claseCurriculum.customTasks || []).find(t => t.id === taskId);
      exams.push({ id: taskId, label: custom ? custom.nombre : taskId });
    }
  });

  if (exams.length === 0) {
    container.innerHTML = '<div class="col-12"><div class="alert bg-dark text-muted">No hay exámenes ni tareas personalizadas en el currículum.</div></div>';
    return;
  }

  container.innerHTML = exams.map(ex => {
    const isChecked = currentExamenesActivos.includes(ex.id) ? 'checked' : '';
    const dateVal = currentExamenesFechas[ex.id] || '';
    return `
      <div class="col-md-6 col-lg-4">
        <div class="card bg-dark border-secondary h-100">
          <div class="card-body p-3">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <div>
                <h6 class="mb-1 text-light">${ex.label}</h6>
                <div class="text-muted small">${ex.id.startsWith('custom_') ? 'Tarea Personalizada' : 'Examen Oficial BOJA'}</div>
              </div>
              <div class="form-check form-switch ms-3">
                <input class="form-check-input" type="checkbox" style="transform: scale(1.3);" 
                       id="chk_ex_${ex.id}" ${isChecked}>
              </div>
            </div>
            ${ex.id.startsWith('examen:') ? `
              <div class="mt-2">
                <label class="small text-muted mb-1"><i class="fas fa-calendar-alt me-1"></i>Fecha y hora</label>
                <input type="datetime-local" class="form-control form-control-sm bg-black text-light border-secondary" id="date_ex_${ex.id}" value="${dateVal}">
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

window._saveExamenes = async function() {
  if (!claseId) return;
  const btn = document.querySelector('button[onclick="window._saveExamenes()"]');
  const originalHtml = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Guardando...';
  btn.disabled = true;

  try {
    const checks = document.querySelectorAll('input[id^="chk_ex_"]');
    const nuevos = [];
    const fechas = {};
    checks.forEach(chk => {
      const exId = chk.id.replace('chk_ex_', '');
      if (chk.checked) nuevos.push(exId);
      
      if (exId.startsWith('examen:')) {
        const dateInput = document.getElementById('date_ex_' + exId);
        if (dateInput && dateInput.value) {
          fechas[exId] = dateInput.value;
        }
      }
    });
    
    await fb.updateDoc(fb.doc(db, 'clases', claseId), { examenesActivos: nuevos, examenesFechas: fechas });
    currentExamenesActivos = nuevos;
    currentExamenesFechas = fechas;
    showAdminToast('✅', 'Exámenes activados actualizados');
    
    // Refresh gradebook to reflect changes
    await window._refreshGradebookTasks();
  } catch(e) {
    console.error(e);
    showAdminToast('❌', 'Error al guardar', 'error');
  } finally {
    btn.innerHTML = originalHtml;
    btn.disabled = false;
  }
};

// === INICIALIZACIÓN (Ejecutada al final para asegurar que window.* estén definidos) ===
(async () => {
  try {
    const adminCtx = await initAdminPage();
    db = adminCtx.db;
    fb = adminCtx.fb;
    await Promise.all([
      loadGtaMissions(fb),
      loadPokeMissions(fb),
      loadMineChallenges(fb),
      loadFifaExercises(fb)
    ]).catch(e => console.warn('[admin/clase] Aviso cargando bancos de juegos:', e));
    await loadClase();
    
    // Recuperar pestaña activa desde la URL
    const hash = window.location.hash;
    if (hash) {
      const tabTrigger = document.querySelector(`button[data-bs-target="${hash}"]`);
      if (tabTrigger) {
        new bootstrap.Tab(tabTrigger).show();
      }
    }

    // Guardar la pestaña activa en la URL sin recargar
    const tabEls = document.querySelectorAll('button[data-bs-toggle="tab"]');
    tabEls.forEach(el => {
      el.addEventListener('shown.bs.tab', function (event) {
        const targetPane = event.target.getAttribute('data-bs-target');
        if (history.replaceState) {
          history.replaceState(null, null, targetPane);
        } else {
          window.location.hash = targetPane;
        }
      });
    });
  } catch(e) {
    console.error("Error al inicializar clase:", e);
    if(typeof showAdminToast === 'function') showAdminToast('❌', 'Error al cargar los datos', 'error');
  }
})();

window._showMedallas = async function(uid) {
  try {
    const snap = await fb.getDoc(fb.doc(db, 'usuarios', uid));
    if (!snap.exists()) return;
    const alumno = snap.data();
    
    document.getElementById('medallas-alumno-nombre').textContent = alumno.nombre || alumno.email.split('@')[0];
    
    const container = document.getElementById('medallas-alumno-list');
    const userLogros = alumno.logros || [];
    const catalogo = window.MEDALLAS_CATALOGO || [];
    
    const hasLogro = (id) => userLogros.some(l => l.id === id);
    
    // Para el docente, mostramos TODO el catálogo. Lo desbloqueado a color y con fecha. Lo bloqueado atenuado.
    if (catalogo.length === 0) {
      container.innerHTML = '<div class="text-center text-muted">No hay medallas configuradas en el sistema.</div>';
    } else {
      container.innerHTML = catalogo.map(m => {
        const unlocked = hasLogro(m.id);
        const dateStr = unlocked ? new Date(userLogros.find(l => l.id === m.id).ts).toLocaleDateString() : 'Bloqueado';
        
        return `
          <div class="d-flex align-items-center p-3 border rounded ${unlocked ? 'border-warning bg-black' : 'border-secondary opacity-50'}">
            <div class="fs-1 me-3" style="${unlocked ? '' : 'filter: grayscale(1); opacity: 0.5;'}">${m.icon}</div>
            <div class="flex-grow-1">
              <div class="d-flex justify-content-between align-items-center">
                <h6 class="mb-1 fw-bold ${unlocked ? 'text-warning' : 'text-secondary'}">${m.name} ${m.public ? '<span class="badge bg-secondary ms-2" style="font-size:0.6rem">Pública</span>' : '<span class="badge bg-danger ms-2" style="font-size:0.6rem">Oculta</span>'}</h6>
                <span class="badge bg-dark text-muted" style="font-size:0.7rem">${dateStr}</span>
              </div>
              <div class="small ${unlocked ? 'text-light' : 'text-muted'}">${m.desc}</div>
            </div>
          </div>
        `;
      }).join('');
    }
    
    new bootstrap.Modal(document.getElementById('modal-medallas')).show();
  } catch (e) {
    showAdminToast('❌', 'Error al cargar medallas del alumno.', 'error');
  }
};

window._toggleTaskVisibility = async function(taskId) {
  if (!window.claseVisibilidad) window.claseVisibilidad = {};
  window.claseVisibilidad[taskId] = !window.claseVisibilidad[taskId];
  const isVis = window.claseVisibilidad[taskId];

  document.querySelectorAll(`.btn-task-vis[data-task-id="${taskId}"]`).forEach(btn => {
    btn.className = `btn btn-sm ${isVis ? 'btn-success text-white' : 'btn-outline-secondary text-light'} text-nowrap ms-2 btn-task-vis`;
    btn.innerHTML = `<i class="fas ${isVis ? 'fa-eye' : 'fa-eye-slash'} me-1"></i> ${isVis ? 'Rúbrica Visible' : 'Rúbrica Oculta'}`;
    btn.title = isVis ? 'Rúbrica y notas VISIBLES para alumnos (clic para ocultar)' : 'Rúbrica y notas OCULTAS para alumnos (clic para mostrar)';
  });

  try {
    await fb.setDoc(fb.doc(db, 'clases', claseId, 'config', 'visibilidad'), window.claseVisibilidad, { merge: true });
    showAdminToast('✅', isVis ? 'Rúbrica y notas ahora VISIBLES para alumnos' : 'Rúbrica y notas ahora OCULTAS para alumnos');
    if (typeof window.syncVisibilityFromClase === 'function') {
      window.syncVisibilityFromClase(window.claseVisibilidad);
    }
  } catch(err) {
    console.error("Error toggling task visibility:", err);
    showAdminToast('❌', 'Error al guardar la visibilidad', 'error');
  }
};

window._openEditAlumnoModal = async function(uid) {
  let alumno = (window.currentListaAlumnosRegistrados || []).find(a => a.uid === uid);
  if (!alumno) {
    try {
      const snap = await fb.getDoc(fb.doc(db, 'usuarios', uid));
      if (snap.exists()) alumno = { uid, ...snap.data() };
    } catch(e) {}
  }
  if (!alumno) return;

  document.getElementById('edit-alumno-uid').value = uid;
  document.getElementById('edit-alumno-email').value = alumno.email || '';

  const nombreInput = document.getElementById('edit-alumno-nombre');
  const apellidosInput = document.getElementById('edit-alumno-apellidos');

  if (alumno.apellidos !== undefined && alumno.apellidos !== '') {
    nombreInput.value = alumno.nombre || '';
    apellidosInput.value = alumno.apellidos || '';
  } else if (alumno.nombre && alumno.nombre.includes(',')) {
    const parts = alumno.nombre.split(',');
    apellidosInput.value = parts[0].trim();
    nombreInput.value = (parts[1] || '').trim();
  } else {
    nombreInput.value = (alumno.nombre || '').trim();
    apellidosInput.value = '';
  }

  const gremioIconEl = document.getElementById('edit-alumno-gremio-icon');
  const gremioNameEl = document.getElementById('edit-alumno-gremio-name');
  if (gremioIconEl) gremioIconEl.textContent = alumno.gremioIcono || '🛡️';
  if (gremioNameEl) gremioNameEl.textContent = alumno.gremio || 'Sin gremio';

  const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-edit-alumno'));
  modal.show();
};

window._saveAlumnoEdit = async function() {
  const uid = document.getElementById('edit-alumno-uid').value;
  if (!uid) return;

  const nombre = document.getElementById('edit-alumno-nombre').value.trim();
  const apellidos = document.getElementById('edit-alumno-apellidos').value.trim();

  if (!nombre && !apellidos) {
    alert("Por favor, introduce al menos el nombre o los apellidos del alumno.");
    return;
  }

  const btn = document.querySelector('#modal-edit-alumno .btn-primary');
  const originalHtml = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i>Guardando...';
  btn.disabled = true;

  try {
    const displayName = (apellidos && nombre) ? `${apellidos}, ${nombre}` : (nombre || apellidos);
    await fb.updateDoc(fb.doc(db, 'usuarios', uid), {
      nombre: nombre,
      apellidos: apellidos,
      displayName: displayName
    });

    // Actualizar datos locales en memoria
    if (window.currentListaAlumnosRegistrados) {
      const item = window.currentListaAlumnosRegistrados.find(a => a.uid === uid);
      if (item) {
        item.nombre = nombre;
        item.apellidos = apellidos;
        item.displayName = displayName;
      }
    }

    if (window.students) {
      const st = window.students.find(s => s.uid === uid);
      if (st) {
        st.nombre = nombre;
        st.apellidos = apellidos;
        st.displayName = displayName;
      }
      if (typeof window.sortStudentsList === 'function') {
        window.sortStudentsList();
      }
    }

    // Re-renderizar lista de alumnos
    if (claseActual) {
      await initDiceBear();
  await renderAlumnos(claseActual);
    }

    // Re-renderizar gradebook si existe
    if (typeof window.renderGradebookTasks === 'function') {
      window.renderGradebookTasks();
    }
    if (typeof window.renderGradebookRAs === 'function') {
      window.renderGradebookRAs();
    }

    const modal = bootstrap.Modal.getInstance(document.getElementById('modal-edit-alumno'));
    if (modal) modal.hide();

    showAdminToast('✅', 'Nombre y apellidos actualizados correctamente');
  } catch(err) {
    console.error("Error al actualizar alumno:", err);
    alert("Hubo un error al guardar los cambios: " + err.message);
  } finally {
    btn.innerHTML = originalHtml;
    btn.disabled = false;
  }
};

// ================================================================
// PESTAÑA: JUEGOS SQL (¿QUIÉN ES QUIÉN?, SQL ARCADE, QUERY FIGHTER, GTASQL)
// ================================================================
let _whoiswhoGamesCache = [];
let _whoiswhoByStudentCache = new Map();

const JUEGOS_LABELS = {
  whoiswho_n1: '¿Quién es Quién SQL?',
  sql_arcade: 'SQL Arcade',
  query_fighter: 'Query Fighter',
  gta_sql: 'GTASQL: Neo-Sevilla',
  poke_sql: 'PokéSQL: Aventura en Kanto',
  mine_sql: 'MineSQL: Bastión DCL',
  fifa_sql: 'FIFASQL 26: Mánager RA5',
  oca_sql: 'La Oca SQL: Consultas Básicas',
  archers_nand: 'Archers of Nand (1 vs 1)'
};

function renderJuegosTab(clase) {
  const cName = encodeURIComponent(clase.nombre || '');
  const cId = encodeURIComponent(claseId);

  ['whoiswho_n1', 'sql_arcade', 'query_fighter', 'gta_sql', 'poke_sql', 'mine_sql', 'fifa_sql', 'oca_sql', 'archers_nand'].forEach(key => {
    const toggleEl = document.getElementById(`toggle-juego-${key}`);
    const badgeEl = document.getElementById(`badge-estado-${key}`);
    const isActive = Boolean(clase.juegosActivos?.[key]);
    if (toggleEl) toggleEl.checked = isActive;
    if (badgeEl) {
      badgeEl.textContent = isActive ? 'Activo' : 'Inactivo';
      badgeEl.className = isActive ? 'badge bg-success ms-1' : 'badge bg-secondary ms-1';
    }
  });

  const pWiw = document.getElementById('btn-preview-whoiswho');
  if (pWiw) pWiw.href = `../task/whoiswho.html?claseId=${cId}&cName=${cName}&nivel=1&from=admin`;
  const liveWiw = document.getElementById('btn-live-whoiswho');
  if (liveWiw) liveWiw.href = `../task/whoiswho-live-host.html?claseId=${cId}&cName=${cName}`;
  const pArc = document.getElementById('btn-preview-sql-arcade');
  if (pArc) pArc.href = `../task/sql-arcade.html?claseId=${cId}&cName=${cName}&from=admin`;
  const pQf = document.getElementById('btn-preview-query-fighter');
  if (pQf) pQf.href = `../task/query-fighter.html?claseId=${cId}&cName=${cName}&from=admin`;
  const pGta = document.getElementById('btn-preview-gtasql');
  if (pGta) pGta.href = `../task/gtasql.html?claseId=${cId}&cName=${cName}&from=admin`;
  const pPoke = document.getElementById('btn-preview-pokesql');
  if (pPoke) pPoke.href = `../task/pokesql.html?claseId=${cId}&cName=${cName}&from=admin`;
  const pMine = document.getElementById('btn-preview-minesql');
  if (pMine) pMine.href = `../task/minesql.html?claseId=${cId}&cName=${cName}&from=admin`;
  const pFifa = document.getElementById('btn-preview-fifasql');
  if (pFifa) pFifa.href = `../task/fifasql.html?claseId=${cId}&cName=${cName}&from=admin`;
  const pOca = document.getElementById('btn-preview-ocasql');
  if (pOca) pOca.href = `../task/oca-sql.html?claseId=${cId}&cName=${cName}&from=admin`;
  const liveOca = document.getElementById('btn-live-ocasql');
  if (liveOca) liveOca.href = `../task/oca-sql-live-host.html?claseId=${cId}&cName=${cName}`;
  const pNand = document.getElementById('btn-preview-archers-nand');
  if (pNand) pNand.href = `../task/archers-nand.html?claseId=${cId}&cName=${cName}&from=admin`;
  const gamifLink = document.getElementById('btn-link-admin-gamificacion');
  if (gamifLink) gamifLink.href = `../gamificacion.html?from=admin&claseId=${cId}`;

  window._reloadAllJuegosStats();
}

window._toggleJuegoClase = async function(gameKey, isEnabled) {
  const badgeEl = document.getElementById(`badge-estado-${gameKey}`);
  const toggleEl = document.getElementById(`toggle-juego-${gameKey}`);
  const label = JUEGOS_LABELS[gameKey] || gameKey;
  try {
    const nextJuegos = { ...(claseActual.juegosActivos || {}), [gameKey]: Boolean(isEnabled) };
    await fb.updateDoc(fb.doc(db, 'clases', claseId), { juegosActivos: nextJuegos });
    claseActual.juegosActivos = nextJuegos;
    if (badgeEl) {
      badgeEl.textContent = isEnabled ? 'Activo' : 'Inactivo';
      badgeEl.className = isEnabled ? 'badge bg-success ms-1' : 'badge bg-secondary ms-1';
    }
    showAdminToast(isEnabled ? '🎮' : '🔒', isEnabled ? `${label} activado para la clase` : `${label} desactivado en la clase`);
  } catch (err) {
    console.error('Error actualizando estado del juego:', err);
    if (toggleEl) toggleEl.checked = !isEnabled;
    showAdminToast('❌', 'Error guardando configuración del juego: ' + err.message, 'error');
  }
};

window._switchJuegoStatsTab = function(tabKey) {
  ['wiw', 'arcade', 'qf', 'gta', 'poke', 'mine', 'fifa', 'oca', 'nand'].forEach(k => {
    const panel = document.getElementById(`stats-panel-${k}`);
    const btn = document.getElementById(`btn-stats-tab-${k}`);
    if (panel) panel.classList.toggle('d-none', k !== tabKey);
    if (btn) {
      btn.className = k === tabKey ? 'btn btn-info text-dark fw-semibold' : 'btn btn-outline-secondary';
    }
  });
};

window._reloadWhoiswhoStats = function() {
  loadWhoiswhoClassStats();
};

window._reloadAllJuegosStats = function() {
  loadWhoiswhoClassStats();
  loadSqlArcadeClassStats();
  loadQueryFighterClassStats();
  loadGtaSqlClassStats();
  loadPokeSqlClassStats();
  loadMineSqlClassStats();
  loadFifaSqlClassStats();
  loadOcaSqlClassStats();
  loadArchersNandClassStats();
};

async function loadGtaSqlClassStats() {
  const tbody = document.getElementById('gta-stats-tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin"></i> Cargando progreso de GTASQL...</td></tr>';

  try {
    // Refrescar datos de usuarios de la clase para ver gtaSqlStats.misionActual y logros en tiempo real
    const regIds = claseActual?.alumnosIds || [];
    if (regIds.length > 0) {
      window._claseAlumnosMap = window._claseAlumnosMap || {};
      for (let i = 0; i < regIds.length; i += 10) {
        const chunk = regIds.slice(i, i + 10);
        const uSnap = await fb.getDocs(fb.query(fb.collection(db, 'usuarios'), fb.where('__name__', 'in', chunk)));
        uSnap.forEach(d => { window._claseAlumnosMap[d.id] = d.data(); });
      }
    }

    const q = fb.query(fb.collection(db, 'partidas_gta_sql'), fb.where('claseId', '==', claseId));
    const snap = await fb.getDocs(q);
    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));

    const partidasByUid = new Map();
    items.forEach(g => {
      if (!partidasByUid.has(g.uid)) partidasByUid.set(g.uid, []);
      partidasByUid.get(g.uid).push(g);
    });

    // Unir todos los alumnos matriculados de la clase + cualquier uid presente en partidas_gta_sql
    const allUids = new Set([
      ...Object.keys(window._claseAlumnosMap || {}),
      ...Array.from(partidasByUid.keys())
    ]);

    _gtaByStudentCache = new Map();
    const romanActs = { 1: 'Acto I', 2: 'Acto II', 3: 'Acto III', 4: 'Acto IV', 5: 'Acto V' };
    const catalog = window.MEDALLAS_CATALOGO || [];

    const rows = Array.from(allUids).map(uid => {
      const uData = window._claseAlumnosMap?.[uid] || {};
      const games = partidasByUid.get(uid) || [];
      const gtaStats = uData.gtaSqlStats || {};

      const doneSet = new Set([
        ...(Array.isArray(gtaStats.misionesCompletadas) ? gtaStats.misionesCompletadas.map(Number) : []),
        ...games.map(g => Number(g.misionId)).filter(Boolean)
      ]);
      const completedIds = Array.from(doneSet).filter(n => n >= 1 && n <= 30).sort((a, b) => a - b);

      const perMissionLogs = new Map();
      let totalPistas = 0;
      let totalErrores = 0;
      games.forEach(g => {
        totalPistas += Number(g.pistasUsadas || 0);
        totalErrores += Number(g.erroresPrevios || 0);
        const mid = Number(g.misionId);
        if (mid && !perMissionLogs.has(mid)) {
          perMissionLogs.set(mid, g);
        }
      });

      const distinctMissions = completedIds.length;
      const xpEarned = GTA_MISSIONS.reduce((sum, m) => sum + (doneSet.has(m.id) ? (GTA_ACT_XP[m.act] || 10) : 0), 0);

      // Calcular exactamente por qué misión va el alumno
      const nextMissionId = distinctMissions >= 30
        ? 30
        : (Number(gtaStats.misionActual) || (distinctMissions > 0 ? Math.min(30, Math.max(...completedIds) + 1) : 1));
      const currentMission = GTA_MISSIONS.find(m => m.id === nextMissionId) || GTA_MISSIONS[0];
      const hasStarted = distinctMissions > 0 || Boolean(gtaStats.ultimaActividad || gtaStats.ultimaFecha);

      const userLogros = Array.isArray(uData.logros) ? uData.logros : [];
      const gtaMedals = userLogros.filter(l => GTA_MEDAL_IDS.includes(l.id));

      const nombre = uData.apellidos
        ? `${uData.nombre || ''} ${uData.apellidos}`.trim()
        : (uData.nombre || games[0]?.nombreAlumno || uData.email || 'Alumno');
      const email = uData.email || games[0]?.email || '';

      const rowObj = {
        uid,
        nombre,
        email,
        uData,
        completedIds,
        doneSet,
        distinctMissions,
        currentMission,
        hasStarted,
        xpEarned,
        dinero: Number(gtaStats.dinero || 0),
        gtaMedals,
        totalPistas,
        totalErrores,
        perMissionLogs,
        games
      };
      _gtaByStudentCache.set(uid, rowObj);
      return rowObj;
    }).sort((a, b) => b.distinctMissions - a.distinctMissions || b.xpEarned - a.xpEarned || a.nombre.localeCompare(b.nombre));

    const totalMisionesDistintas = rows.reduce((acc, r) => acc + r.distinctMissions, 0);
    const alumnosIniciados = rows.filter(r => r.hasStarted).length;
    const campanasCompletas = rows.filter(r => r.distinctMissions >= 30).length;
    const totalXpClase = rows.reduce((acc, r) => acc + r.xpEarned, 0);

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('gta-kpi-misiones', totalMisionesDistintas);
    setTxt('gta-kpi-alumnos', `${alumnosIniciados} / ${rows.length}`);
    setTxt('gta-kpi-completas', campanasCompletas);
    setTxt('gta-kpi-xp', `${totalXpClase} XP`);

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">No hay alumnos registrados en esta clase todavía.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(r => {
      const uObj = { uid: r.uid, ...r.uData, nombre: r.nombre, email: r.email };
      const pct = Math.round((r.distinctMissions / 30) * 100);

      let whereHtml = '';
      if (r.distinctMissions >= 30) {
        whereHtml = `<span class="badge bg-warning text-dark">👑 Campaña 30/30 completada</span>`;
      } else if (!r.hasStarted) {
        whereHtml = `<span class="badge bg-secondary">Sin iniciar</span> <span class="small text-muted">M01 · ${escapeHtmlAdmin(GTA_MISSIONS[0]?.title || 'Pendiente de cargar')}</span>`;
      } else {
        whereHtml = `
          <div class="d-flex align-items-center gap-1 flex-wrap">
            <span class="badge bg-info text-dark">${romanActs[r.currentMission.act]}</span>
            <span class="small fw-semibold text-light">M${String(r.currentMission.id).padStart(2, '0')} · ${escapeHtmlAdmin(r.currentMission.title)}</span>
          </div>
          <div class="small text-muted" style="font-size:0.72rem;">📍 ${escapeHtmlAdmin(r.currentMission.barrio)}</div>
        `;
      }

      const medalsHtml = r.gtaMedals.length
        ? r.gtaMedals.map(m => {
            const cat = catalog.find(c => c.id === m.id) || m;
            return `<span title="${escapeHtmlAdmin(cat.name)}: ${escapeHtmlAdmin(cat.desc || '')}" style="font-size:1.1rem;cursor:help;">${cat.icon || '🏅'}</span>`;
          }).join(' ')
        : '<span class="text-muted small">—</span>';

      return `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-2">
            ${getUserAvatarImgHtml(uObj, 32)}
            <div>
              <div class="fw-semibold">${escapeHtmlAdmin(r.nombre)}</div>
              <div class="small text-muted">${escapeHtmlAdmin(r.email)}</div>
            </div>
          </div>
        </td>
        <td>${whereHtml}</td>
        <td class="text-center" style="min-width:130px;">
          <div class="d-flex align-items-center gap-2 justify-content-center">
            <div class="progress flex-grow-1" style="height:7px;max-width:78px;background:rgba(255,255,255,0.1);">
              <div class="progress-bar ${r.distinctMissions >= 30 ? 'bg-warning' : 'bg-success'}" style="width:${pct}%"></div>
            </div>
            <span class="badge ${r.distinctMissions >= 30 ? 'bg-warning text-dark' : r.distinctMissions > 0 ? 'bg-success' : 'bg-secondary'}">${r.distinctMissions}/30</span>
          </div>
        </td>
        <td class="text-center">
          <span class="fw-bold text-info">${r.xpEarned}</span><span class="text-muted small"> / ${GTA_MAX_XP}</span>
        </td>
        <td class="text-center">${medalsHtml}</td>
        <td class="text-center small">
          <span class="text-warning" title="Pistas usadas">📞 ${r.totalPistas}</span>
          <span class="text-muted mx-1">/</span>
          <span class="text-danger" title="Errores SQL">🚨 ${r.totalErrores}</span>
        </td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-warning" onclick="window._verDetalleGtaSqlAlumno('${r.uid}')">
            <i class="fas fa-route me-1"></i>Ver detalle
          </button>
        </td>
      </tr>
    `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-warning py-4 small">No se pudieron cargar las partidas de GTASQL (${escapeHtmlAdmin(err.message)}). Despliega las reglas actualizadas de <code>firestore.rules</code>.</td></tr>`;
  }
}

window._verDetalleGtaSqlAlumno = function(uid) {
  const st = _gtaByStudentCache.get(uid);
  if (!st) return;

  const titleEl = document.getElementById('gta-detalle-alumno-nombre');
  const bodyEl = document.getElementById('gta-detalle-body');
  if (titleEl) titleEl.textContent = st.nombre;

  const catalog = (window.MEDALLAS_CATALOGO || []).filter(m => GTA_MEDAL_IDS.includes(m.id));
  const ownedMedalIds = new Set(st.gtaMedals.map(m => m.id));

  const actsHtml = GTA_ACTS.map(act => {
    const actMissions = GTA_MISSIONS.filter(m => m.act === act.id);
    const doneInAct = actMissions.filter(m => st.doneSet.has(m.id)).length;
    const xpPerMission = GTA_ACT_XP[act.id];

    const cells = actMissions.map(m => {
      const done = st.doneSet.has(m.id);
      const isCurrent = !done && st.hasStarted && st.currentMission?.id === m.id;
      const log = st.perMissionLogs.get(m.id);
      const dt = log?.fecha?.toDate ? log.fecha.toDate().toLocaleDateString('es-ES') : '';
      const borderCls = done ? 'border-success bg-success bg-opacity-10' : isCurrent ? 'border-warning bg-warning bg-opacity-10' : 'border-secondary opacity-50';
      const statusBadge = done
        ? `<span class="badge bg-success">✓ +${xpPerMission} XP</span>`
        : isCurrent
          ? `<span class="badge bg-warning text-dark">⏳ En curso</span>`
          : `<span class="badge bg-secondary">Pendiente</span>`;

      return `
        <div class="col-md-6 col-lg-4">
          <div class="p-2 rounded border ${borderCls} h-100">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <strong class="small text-white">M${String(m.id).padStart(2, '0')} · ${escapeHtmlAdmin(m.title)}</strong>
              ${statusBadge}
            </div>
            <div class="small text-muted" style="font-size:0.74rem;">
              ${m.concepts.join(' · ')}
              ${log ? `<br>📞 ${log.pistasUsadas || 0} pistas · 🚨 ${log.erroresPrevios || 0} errores ${dt ? `· ${dt}` : ''}` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="mb-3">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <h6 class="mb-0 fw-bold text-warning">Acto ${act.roman}: ${escapeHtmlAdmin(act.title)} <span class="badge bg-info text-dark ms-1">+${xpPerMission} XP/misión</span></h6>
          <span class="badge ${doneInAct === 6 ? 'bg-success' : 'bg-secondary'}">${doneInAct} / 6</span>
        </div>
        <div class="row g-2">${cells}</div>
      </div>
    `;
  }).join('');

  const medalButtons = catalog.map(m => {
    const owned = ownedMedalIds.has(m.id);
    return `
      <button type="button" class="btn btn-sm ${owned ? 'btn-success' : 'btn-outline-warning'}"
              ${owned ? 'disabled' : `onclick="window._docenteOtorgarGtaMedalla('${st.uid}', '${m.id}')"`}
              title="${escapeHtmlAdmin(m.desc)}">
        ${m.icon} ${escapeHtmlAdmin(m.name)} ${owned ? '✓' : '+ Dar'}
      </button>
    `;
  }).join('');

  bodyEl.innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-md-4">
        <div class="p-3 rounded border border-secondary bg-black">
          <div class="small text-muted">Progreso Total</div>
          <div class="fs-5 fw-bold text-success">${st.distinctMissions} / 30 misiones · ${st.xpEarned}/${GTA_MAX_XP} XP</div>
          <div class="small text-info mt-1">Actual: ${st.distinctMissions >= 30 ? '👑 Completada' : `M${String(st.currentMission.id).padStart(2, '0')} · ${escapeHtmlAdmin(st.currentMission.title)}`}</div>
        </div>
      </div>
      <div class="col-md-8">
        <div class="p-3 rounded border border-warning bg-black h-100">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <span class="small fw-bold text-warning"><i class="fas fa-award me-1"></i>Acciones Docentes: Bonificar XP y Medallas GTASQL</span>
            <div class="btn-group btn-group-sm">
              <button type="button" class="btn btn-outline-info" onclick="window._docenteDarXpExtra('${st.uid}', 5)">+5 XP</button>
              <button type="button" class="btn btn-outline-info" onclick="window._docenteDarXpExtra('${st.uid}', 10)">+10 XP</button>
              <button type="button" class="btn btn-outline-info" onclick="window._docenteDarXpExtra('${st.uid}', 20)">+20 XP</button>
            </div>
          </div>
          <div class="d-flex flex-wrap gap-1">${medalButtons}</div>
        </div>
      </div>
    </div>
    ${actsHtml}
  `;

  const modalEl = document.getElementById('modal-gtasql-detalle');
  if (modalEl && window.bootstrap) {
    window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }
};

window._docenteDarXpExtra = async function(uid, amount) {
  const st = _gtaByStudentCache.get(uid) || _pokeByStudentCache.get(uid);
  const nombre = st?.nombre || window._claseAlumnosMap?.[uid]?.nombre || 'el alumno';
  try {
    await fb.updateDoc(fb.doc(db, 'usuarios', uid), {
      puntosTotal: fb.increment(amount)
    });
    if (window._claseAlumnosMap?.[uid]) {
      window._claseAlumnosMap[uid].puntosTotal = Number(window._claseAlumnosMap[uid].puntosTotal || 0) + amount;
    }
    showAdminToast('⚡', `+${amount} XP otorgados a ${nombre}`);
  } catch (err) {
    showAdminToast('❌', 'Error otorgando XP: ' + err.message, 'error');
  }
};

async function loadPokeSqlClassStats() {
  const tbody = document.getElementById('poke-stats-tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin"></i> Cargando progreso de PokéSQL...</td></tr>';

  try {
    const regIds = claseActual?.alumnosIds || [];
    if (regIds.length > 0) {
      window._claseAlumnosMap = window._claseAlumnosMap || {};
      for (let i = 0; i < regIds.length; i += 10) {
        const chunk = regIds.slice(i, i + 10);
        const uSnap = await fb.getDocs(fb.query(fb.collection(db, 'usuarios'), fb.where('__name__', 'in', chunk)));
        uSnap.forEach(d => { window._claseAlumnosMap[d.id] = d.data(); });
      }
    }

    const q = fb.query(fb.collection(db, 'partidas_poke_sql'), fb.where('claseId', '==', claseId));
    const snap = await fb.getDocs(q);
    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));

    const partidasByUid = new Map();
    items.forEach(g => {
      if (!partidasByUid.has(g.uid)) partidasByUid.set(g.uid, []);
      partidasByUid.get(g.uid).push(g);
    });

    const allUids = new Set([
      ...Object.keys(window._claseAlumnosMap || {}),
      ...Array.from(partidasByUid.keys())
    ]);

    _pokeByStudentCache = new Map();
    const romanActs = { 1: 'Acto I', 2: 'Acto II', 3: 'Acto III', 4: 'Acto IV', 5: 'Acto V' };
    const catalog = window.MEDALLAS_CATALOGO || [];

    const rows = Array.from(allUids).map(uid => {
      const uData = window._claseAlumnosMap?.[uid] || {};
      const games = partidasByUid.get(uid) || [];
      const pokeStats = uData.pokeSqlStats || {};

      const doneSet = new Set([
        ...(Array.isArray(pokeStats.misionesCompletadas) ? pokeStats.misionesCompletadas.map(Number) : []),
        ...games.map(g => Number(g.misionId)).filter(Boolean)
      ]);
      const completedIds = Array.from(doneSet).filter(n => n >= 1 && n <= 30).sort((a, b) => a - b);

      const perMissionLogs = new Map();
      let totalPistas = 0;
      let totalErrores = 0;
      games.forEach(g => {
        totalPistas += Number(g.pistasUsadas || 0);
        totalErrores += Number(g.erroresPrevios || 0);
        const mid = Number(g.misionId);
        if (mid && !perMissionLogs.has(mid)) perMissionLogs.set(mid, g);
      });

      const distinctMissions = completedIds.length;
      const xpEarned = POKE_MISSIONS.reduce((sum, m) => sum + (doneSet.has(m.id) ? (POKE_ACT_XP[m.act] || 10) : 0), 0);
      const nextMissionId = distinctMissions >= 30
        ? 30
        : (Number(pokeStats.misionActual) || (distinctMissions > 0 ? Math.min(30, Math.max(...completedIds) + 1) : 1));
      const currentMission = POKE_MISSIONS.find(m => m.id === nextMissionId) || POKE_MISSIONS[0];
      const hasStarted = distinctMissions > 0 || Boolean(pokeStats.ultimaActividad || pokeStats.ultimaFecha);

      const userLogros = Array.isArray(uData.logros) ? uData.logros : [];
      const pokeMedals = userLogros.filter(l => POKE_MEDAL_IDS.includes(l.id));

      const nombre = uData.apellidos
        ? `${uData.nombre || ''} ${uData.apellidos}`.trim()
        : (uData.nombre || games[0]?.nombreAlumno || uData.email || 'Alumno');
      const email = uData.email || games[0]?.email || '';

      const rowObj = {
        uid, nombre, email, uData, completedIds, doneSet, distinctMissions,
        currentMission, hasStarted, xpEarned, pokeMedals, totalPistas, totalErrores, perMissionLogs
      };
      _pokeByStudentCache.set(uid, rowObj);
      return rowObj;
    }).sort((a, b) => b.distinctMissions - a.distinctMissions || b.xpEarned - a.xpEarned || a.nombre.localeCompare(b.nombre));

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('poke-kpi-misiones', rows.reduce((acc, r) => acc + r.distinctMissions, 0));
    setTxt('poke-kpi-alumnos', `${rows.filter(r => r.hasStarted).length} / ${rows.length}`);
    setTxt('poke-kpi-completas', rows.filter(r => r.distinctMissions >= 30).length);
    setTxt('poke-kpi-xp', `${rows.reduce((acc, r) => acc + r.xpEarned, 0)} XP`);

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">No hay alumnos registrados en esta clase todavía.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(r => {
      const uObj = { uid: r.uid, ...r.uData, nombre: r.nombre, email: r.email };
      const pct = Math.round((r.distinctMissions / 30) * 100);

      let whereHtml = '';
      if (r.distinctMissions >= 30) {
        whereHtml = `<span class="badge bg-warning text-dark">🏆 Campeón de Kanto (30/30)</span>`;
      } else if (!r.hasStarted) {
        whereHtml = `<span class="badge bg-secondary">Sin iniciar</span> <span class="small text-muted">M01 · ${escapeHtmlAdmin(POKE_MISSIONS[0]?.title || 'Pendiente de cargar')}</span>`;
      } else {
        whereHtml = `
          <div class="d-flex align-items-center gap-1 flex-wrap">
            <span class="badge bg-danger">${romanActs[r.currentMission.act]}</span>
            <span class="small fw-semibold text-light">M${String(r.currentMission.id).padStart(2, '0')} · ${escapeHtmlAdmin(r.currentMission.title)}</span>
          </div>
          <div class="small text-muted" style="font-size:0.72rem;">📍 ${escapeHtmlAdmin(r.currentMission.location)}</div>
        `;
      }

      const medalsHtml = r.pokeMedals.length
        ? r.pokeMedals.map(m => {
            const cat = catalog.find(c => c.id === m.id) || m;
            return `<span title="${escapeHtmlAdmin(cat.name)}: ${escapeHtmlAdmin(cat.desc || '')}" style="font-size:1.1rem;cursor:help;">${cat.icon || '🏅'}</span>`;
          }).join(' ')
        : '<span class="text-muted small">—</span>';

      return `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-2">
            ${getUserAvatarImgHtml(uObj, 32)}
            <div>
              <div class="fw-semibold">${escapeHtmlAdmin(r.nombre)}</div>
              <div class="small text-muted">${escapeHtmlAdmin(r.email)}</div>
            </div>
          </div>
        </td>
        <td>${whereHtml}</td>
        <td class="text-center" style="min-width:130px;">
          <div class="d-flex align-items-center gap-2 justify-content-center">
            <div class="progress flex-grow-1" style="height:7px;max-width:78px;background:rgba(255,255,255,0.1);">
              <div class="progress-bar ${r.distinctMissions >= 30 ? 'bg-warning' : 'bg-danger'}" style="width:${pct}%"></div>
            </div>
            <span class="badge ${r.distinctMissions >= 30 ? 'bg-warning text-dark' : r.distinctMissions > 0 ? 'bg-success' : 'bg-secondary'}">${r.distinctMissions}/30</span>
          </div>
        </td>
        <td class="text-center">
          <span class="fw-bold text-info">${r.xpEarned}</span><span class="text-muted small"> / ${POKE_MAX_XP}</span>
        </td>
        <td class="text-center">${medalsHtml}</td>
        <td class="text-center small">
          <span class="text-warning" title="Pistas del Prof. Oak">🧪 ${r.totalPistas}</span>
          <span class="text-muted mx-1">/</span>
          <span class="text-danger" title="Errores SQL">⚠️ ${r.totalErrores}</span>
        </td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-danger" onclick="window._verDetallePokeSqlAlumno('${r.uid}')">
            <i class="fas fa-route me-1"></i>Ver detalle
          </button>
        </td>
      </tr>
    `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-warning py-4 small">No se pudieron cargar las partidas de PokéSQL (${escapeHtmlAdmin(err.message)}). Despliega las reglas actualizadas de <code>firestore.rules</code>.</td></tr>`;
  }
}

window._verDetallePokeSqlAlumno = function(uid) {
  const st = _pokeByStudentCache.get(uid);
  if (!st) return;

  const titleEl = document.getElementById('poke-detalle-alumno-nombre');
  const bodyEl = document.getElementById('poke-detalle-body');
  if (titleEl) titleEl.textContent = st.nombre;

  const catalog = (window.MEDALLAS_CATALOGO || []).filter(m => POKE_MEDAL_IDS.includes(m.id));
  const ownedMedalIds = new Set(st.pokeMedals.map(m => m.id));

  const actsHtml = POKE_ACTS.map(act => {
    const actMissions = POKE_MISSIONS.filter(m => m.act === act.id);
    const doneInAct = actMissions.filter(m => st.doneSet.has(m.id)).length;
    const xpPerMission = POKE_ACT_XP[act.id];

    const cells = actMissions.map(m => {
      const done = st.doneSet.has(m.id);
      const isCurrent = !done && st.hasStarted && st.currentMission?.id === m.id;
      const log = st.perMissionLogs.get(m.id);
      const dt = log?.fecha?.toDate ? log.fecha.toDate().toLocaleDateString('es-ES') : '';
      const borderCls = done ? 'border-success bg-success bg-opacity-10' : isCurrent ? 'border-warning bg-warning bg-opacity-10' : 'border-secondary opacity-50';
      const statusBadge = done
        ? `<span class="badge bg-success">✓ +${xpPerMission} XP</span>`
        : isCurrent
          ? `<span class="badge bg-warning text-dark">⏳ En curso</span>`
          : `<span class="badge bg-secondary">Pendiente</span>`;

      return `
        <div class="col-md-6 col-lg-4">
          <div class="p-2 rounded border ${borderCls} h-100">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <strong class="small text-white">M${String(m.id).padStart(2, '0')} · ${escapeHtmlAdmin(m.title)}</strong>
              ${statusBadge}
            </div>
            <div class="small text-muted" style="font-size:0.74rem;">
              ${m.concepts.join(' · ')}
              ${log ? `<br>🧪 ${log.pistasUsadas || 0} pistas · ⚠️ ${log.erroresPrevios || 0} errores ${dt ? `· ${dt}` : ''}` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="mb-3">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <h6 class="mb-0 fw-bold text-danger">Acto ${act.roman}: ${escapeHtmlAdmin(act.title)} <span class="badge bg-info text-dark ms-1">+${xpPerMission} XP/misión</span></h6>
          <span class="badge ${doneInAct === 6 ? 'bg-success' : 'bg-secondary'}">${doneInAct} / 6</span>
        </div>
        <div class="row g-2">${cells}</div>
      </div>
    `;
  }).join('');

  const medalButtons = catalog.map(m => {
    const owned = ownedMedalIds.has(m.id);
    return `
      <button type="button" class="btn btn-sm ${owned ? 'btn-success' : 'btn-outline-danger'}"
              ${owned ? 'disabled' : `onclick="window._docenteOtorgarPokeMedalla('${st.uid}', '${m.id}')"`}
              title="${escapeHtmlAdmin(m.desc)}">
        ${m.icon} ${escapeHtmlAdmin(m.name)} ${owned ? '✓' : '+ Dar'}
      </button>
    `;
  }).join('');

  bodyEl.innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-md-4">
        <div class="p-3 rounded border border-secondary bg-black">
          <div class="small text-muted">Progreso en Kanto</div>
          <div class="fs-5 fw-bold text-success">${st.distinctMissions} / 30 misiones · ${st.xpEarned}/${POKE_MAX_XP} XP</div>
          <div class="small text-info mt-1">Actual: ${st.distinctMissions >= 30 ? '🏆 Campeón' : `M${String(st.currentMission.id).padStart(2, '0')} · ${escapeHtmlAdmin(st.currentMission.title)}`}</div>
        </div>
      </div>
      <div class="col-md-8">
        <div class="p-3 rounded border border-danger bg-black h-100">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <span class="small fw-bold text-danger"><i class="fas fa-award me-1"></i>Acciones Docentes: Bonificar XP y Medallas PokéSQL</span>
            <div class="btn-group btn-group-sm">
              <button type="button" class="btn btn-outline-info" onclick="window._docenteDarXpExtra('${st.uid}', 5)">+5 XP</button>
              <button type="button" class="btn btn-outline-info" onclick="window._docenteDarXpExtra('${st.uid}', 10)">+10 XP</button>
              <button type="button" class="btn btn-outline-info" onclick="window._docenteDarXpExtra('${st.uid}', 20)">+20 XP</button>
            </div>
          </div>
          <div class="d-flex flex-wrap gap-1">${medalButtons}</div>
        </div>
      </div>
    </div>
    ${actsHtml}
  `;

  const modalEl = document.getElementById('modal-pokesql-detalle');
  if (modalEl && window.bootstrap) {
    window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }
};

window._docenteOtorgarPokeMedalla = async function(uid, medalId) {
  const st = _pokeByStudentCache.get(uid);
  const cat = (window.MEDALLAS_CATALOGO || []).find(m => m.id === medalId);
  if (!st || !cat) return;
  try {
    const userRef = fb.doc(db, 'usuarios', uid);
    const snap = await fb.getDoc(userRef);
    const data = snap.exists() ? snap.data() : {};
    const logros = Array.isArray(data.logros) ? [...data.logros] : [];
    if (logros.some(l => l.id === medalId)) {
      showAdminToast('ℹ️', `${st.nombre} ya tiene esta medalla`);
      return;
    }
    logros.push({ id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() });
    await fb.updateDoc(userRef, { logros });
    if (window._claseAlumnosMap?.[uid]) window._claseAlumnosMap[uid].logros = logros;
    showAdminToast(cat.icon, `Medalla "${cat.name}" concedida a ${st.nombre}`);
    await loadPokeSqlClassStats();
    window._verDetallePokeSqlAlumno(uid);
  } catch (err) {
    showAdminToast('❌', 'Error otorgando medalla: ' + err.message, 'error');
  }
};

async function loadMineSqlClassStats() {
  const tbody = document.getElementById('mine-stats-tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin"></i> Cargando progreso de MineSQL DCL...</td></tr>';

  try {
    const regIds = claseActual?.alumnosIds || [];
    if (regIds.length > 0) {
      window._claseAlumnosMap = window._claseAlumnosMap || {};
      for (let i = 0; i < regIds.length; i += 10) {
        const chunk = regIds.slice(i, i + 10);
        const uSnap = await fb.getDocs(fb.query(fb.collection(db, 'usuarios'), fb.where('__name__', 'in', chunk)));
        uSnap.forEach(d => { window._claseAlumnosMap[d.id] = d.data(); });
      }
    }

    const q = fb.query(fb.collection(db, 'partidas_mine_sql'), fb.where('claseId', '==', claseId));
    const snap = await fb.getDocs(q);
    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));

    const partidasByUid = new Map();
    items.forEach(g => {
      if (!partidasByUid.has(g.uid)) partidasByUid.set(g.uid, []);
      partidasByUid.get(g.uid).push(g);
    });

    const allUids = new Set([
      ...Object.keys(window._claseAlumnosMap || {}),
      ...Array.from(partidasByUid.keys())
    ]);

    _mineByStudentCache = new Map();
    const catalog = window.MEDALLAS_CATALOGO || [];

    const rows = Array.from(allUids).map(uid => {
      const uData = window._claseAlumnosMap?.[uid] || {};
      const games = partidasByUid.get(uid) || [];
      const mineStats = uData.mineSqlStats || {};

      const doneSet = new Set([
        ...(Array.isArray(mineStats.bloquesPicados) ? mineStats.bloquesPicados.map(Number) : []),
        ...games.map(g => Number(g.bloqueId)).filter(Boolean)
      ]);
      const completedIds = Array.from(doneSet).filter(n => n >= 1 && n <= MINE_CHALLENGES.length).sort((a, b) => a - b);

      const perBlockLogs = new Map();
      let totalPistas = 0;
      let totalErrores = 0;
      games.forEach(g => {
        totalPistas += Number(g.pistasUsadas || 0);
        totalErrores += Number(g.erroresPrevios || 0);
        const bid = Number(g.bloqueId);
        if (bid && !perBlockLogs.has(bid)) perBlockLogs.set(bid, g);
      });

      const distinctBlocks = completedIds.length;
      const xpEarned = MINE_CHALLENGES.reduce((sum, c) => sum + (doneSet.has(c.id) ? getChallengeXp(c) : 0), 0);
      const pickLevel = computePickaxeLevel(completedIds, false);
      const pick = MINE_PICKAXES[pickLevel - 1] || MINE_PICKAXES[0];
      const hasStarted = distinctBlocks > 0 || Boolean(mineStats.ultimaActividad || mineStats.ultimaFecha);

      const userLogros = Array.isArray(uData.logros) ? uData.logros : [];
      const mineMedals = userLogros.filter(l => MINE_MEDAL_IDS.includes(l.id));

      const nombre = uData.apellidos
        ? `${uData.nombre || ''} ${uData.apellidos}`.trim()
        : (uData.nombre || games[0]?.nombreAlumno || uData.email || 'Alumno');
      const email = uData.email || games[0]?.email || '';

      const rowObj = {
        uid, nombre, email, uData, completedIds, doneSet, distinctBlocks,
        pick, hasStarted, xpEarned, mineMedals, totalPistas, totalErrores, perBlockLogs,
        deaths: Number(mineStats.muertes || 0)
      };
      _mineByStudentCache.set(uid, rowObj);
      return rowObj;
    }).sort((a, b) => b.distinctBlocks - a.distinctBlocks || b.xpEarned - a.xpEarned || a.nombre.localeCompare(b.nombre));

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('mine-kpi-bloques', rows.reduce((acc, r) => acc + r.distinctBlocks, 0));
    setTxt('mine-kpi-alumnos', `${rows.filter(r => r.hasStarted).length} / ${rows.length}`);
    setTxt('mine-kpi-completas', rows.filter(r => r.distinctBlocks >= MINE_CHALLENGES.length).length);
    setTxt('mine-kpi-xp', `${rows.reduce((acc, r) => acc + r.xpEarned, 0)} XP`);

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">No hay alumnos registrados en esta clase todavía.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(r => {
      const uObj = { uid: r.uid, ...r.uData, nombre: r.nombre, email: r.email };
      const pct = Math.round((r.distinctBlocks / MINE_CHALLENGES.length) * 100);
      const statusHtml = r.distinctBlocks >= MINE_CHALLENGES.length
        ? `<span class="badge bg-warning text-dark">🟣 Bastión Conquistado (${MINE_CHALLENGES.length}/${MINE_CHALLENGES.length})</span>`
        : !r.hasStarted
          ? '<span class="badge bg-secondary">Sin iniciar</span>'
          : `<span class="badge bg-dark border border-secondary">${r.pick.icon} ${escapeHtmlAdmin(r.pick.name)}</span> <span class="small text-muted ms-1">💀 ${r.deaths}</span>`;

      const medalsHtml = r.mineMedals.length
        ? r.mineMedals.map(m => {
            const cat = catalog.find(c => c.id === m.id) || m;
            return `<span title="${escapeHtmlAdmin(cat.name)}: ${escapeHtmlAdmin(cat.desc || '')}" style="font-size:1.1rem;cursor:help;">${cat.icon || '🏅'}</span>`;
          }).join(' ')
        : '<span class="text-muted small">—</span>';

      return `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-2">
            ${getUserAvatarImgHtml(uObj, 32)}
            <div>
              <div class="fw-semibold">${escapeHtmlAdmin(r.nombre)}</div>
              <div class="small text-muted">${escapeHtmlAdmin(r.email)}</div>
            </div>
          </div>
        </td>
        <td>${statusHtml}</td>
        <td class="text-center" style="min-width:130px;">
          <div class="d-flex align-items-center gap-2 justify-content-center">
            <div class="progress flex-grow-1" style="height:7px;max-width:78px;background:rgba(255,255,255,0.1);">
              <div class="progress-bar ${r.distinctBlocks >= MINE_CHALLENGES.length ? 'bg-warning' : 'bg-success'}" style="width:${pct}%"></div>
            </div>
            <span class="badge ${r.distinctBlocks >= MINE_CHALLENGES.length ? 'bg-warning text-dark' : r.distinctBlocks > 0 ? 'bg-success' : 'bg-secondary'}">${r.distinctBlocks}/${MINE_CHALLENGES.length}</span>
          </div>
        </td>
        <td class="text-center"><span class="fw-bold text-info">${r.xpEarned}</span><span class="text-muted small"> / ${MINE_MAX_XP}</span></td>
        <td class="text-center">${medalsHtml}</td>
        <td class="text-center small">
          <span class="text-warning">💡 ${r.totalPistas}</span>
          <span class="text-muted mx-1">/</span>
          <span class="text-danger">⚠️ ${r.totalErrores}</span>
        </td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-success" onclick="window._verDetalleMineSqlAlumno('${r.uid}')">
            <i class="fas fa-cubes me-1"></i>Ver detalle
          </button>
        </td>
      </tr>`;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-warning py-4 small">No se pudieron cargar las partidas de MineSQL (${escapeHtmlAdmin(err.message)}). Despliega las reglas actualizadas de <code>firestore.rules</code>.</td></tr>`;
  }
}

window._verDetalleMineSqlAlumno = function(uid) {
  const st = _mineByStudentCache.get(uid);
  if (!st) return;

  const titleEl = document.getElementById('mine-detalle-alumno-nombre');
  const bodyEl = document.getElementById('mine-detalle-body');
  if (titleEl) titleEl.textContent = st.nombre;

  const catalog = (window.MEDALLAS_CATALOGO || []).filter(m => MINE_MEDAL_IDS.includes(m.id));
  const ownedMedalIds = new Set(st.mineMedals.map(m => m.id));

  const tiersHtml = MINE_TIERS.map(t => {
    const list = MINE_CHALLENGES.filter(c => c.tier === t.id);
    const doneInTier = list.filter(c => st.doneSet.has(c.id)).length;
    const cells = list.map(c => {
      const done = st.doneSet.has(c.id);
      const log = st.perBlockLogs.get(c.id);
      const dt = log?.fecha?.toDate ? log.fecha.toDate().toLocaleDateString('es-ES') : '';
      return `
        <div class="col-md-6 col-lg-4">
          <div class="p-2 rounded border ${done ? 'border-success bg-success bg-opacity-10' : 'border-secondary opacity-50'} h-100">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <strong class="small text-white">${c.isGate ? '🚪 ' : ''}${c.code} · ${escapeHtmlAdmin(c.title)}</strong>
              <span class="badge ${done ? 'bg-success' : 'bg-secondary'}">${done ? `✓ +${getChallengeXp(c)} XP` : 'Pendiente'}</span>
            </div>
            <div class="small text-muted" style="font-size:0.74rem;">
              ${c.concepts.join(' · ')}
              ${log ? `<br>💡 ${log.pistasUsadas || 0} pistas · ⚠️ ${log.erroresPrevios || 0} errores ${dt ? `· ${dt}` : ''}` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');
    return `
      <div class="mb-3">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <h6 class="mb-0 fw-bold" style="color:${t.color}">${t.icon} ${escapeHtmlAdmin(t.name)} (${escapeHtmlAdmin(t.topic)}) <span class="badge bg-info text-dark ms-1">+${t.xp} XP/bloque</span></h6>
          <span class="badge ${doneInTier === list.length ? 'bg-success' : 'bg-secondary'}">${doneInTier} / ${list.length}</span>
        </div>
        <div class="row g-2">${cells}</div>
      </div>
    `;
  }).join('');

  const medalButtons = catalog.map(m => {
    const owned = ownedMedalIds.has(m.id);
    return `
      <button type="button" class="btn btn-sm ${owned ? 'btn-success' : 'btn-outline-success'}"
              ${owned ? 'disabled' : `onclick="window._docenteOtorgarMineMedalla('${st.uid}', '${m.id}')"`}
              title="${escapeHtmlAdmin(m.desc)}">
        ${m.icon} ${escapeHtmlAdmin(m.name)} ${owned ? '✓' : '+ Dar'}
      </button>
    `;
  }).join('');

  bodyEl.innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-md-4">
        <div class="p-3 rounded border border-secondary bg-black">
          <div class="small text-muted">Progreso en MineSQL DCL</div>
          <div class="fs-5 fw-bold text-success">${st.distinctBlocks} / ${MINE_CHALLENGES.length} bloques · ${st.xpEarned}/${MINE_MAX_XP} XP</div>
          <div class="small text-info mt-1">${st.pick.icon} ${escapeHtmlAdmin(st.pick.name)} · 💀 ${st.deaths} muertes</div>
        </div>
      </div>
      <div class="col-md-8">
        <div class="p-3 rounded border border-success bg-black h-100">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <span class="small fw-bold text-success"><i class="fas fa-award me-1"></i>Acciones Docentes: Bonificar XP y Medallas MineSQL</span>
            <div class="btn-group btn-group-sm">
              <button type="button" class="btn btn-outline-info" onclick="window._docenteDarXpExtra('${st.uid}', 5)">+5 XP</button>
              <button type="button" class="btn btn-outline-info" onclick="window._docenteDarXpExtra('${st.uid}', 10)">+10 XP</button>
              <button type="button" class="btn btn-outline-info" onclick="window._docenteDarXpExtra('${st.uid}', 20)">+20 XP</button>
            </div>
          </div>
          <div class="d-flex flex-wrap gap-1">${medalButtons}</div>
        </div>
      </div>
    </div>
    ${tiersHtml}
  `;

  const modalEl = document.getElementById('modal-minesql-detalle');
  if (modalEl && window.bootstrap) {
    window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }
};

window._docenteOtorgarMineMedalla = async function(uid, medalId) {
  const st = _mineByStudentCache.get(uid);
  const cat = (window.MEDALLAS_CATALOGO || []).find(m => m.id === medalId);
  if (!st || !cat) return;
  try {
    const userRef = fb.doc(db, 'usuarios', uid);
    const snap = await fb.getDoc(userRef);
    const data = snap.exists() ? snap.data() : {};
    const logros = Array.isArray(data.logros) ? [...data.logros] : [];
    if (logros.some(l => l.id === medalId)) {
      showAdminToast('ℹ️', `${st.nombre} ya tiene esta medalla`);
      return;
    }
    logros.push({ id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() });
    await fb.updateDoc(userRef, { logros });
    if (window._claseAlumnosMap?.[uid]) window._claseAlumnosMap[uid].logros = logros;
    showAdminToast(cat.icon, `Medalla "${cat.name}" concedida a ${st.nombre}`);
    await loadMineSqlClassStats();
    window._verDetalleMineSqlAlumno(uid);
  } catch (err) {
    showAdminToast('❌', 'Error otorgando medalla: ' + err.message, 'error');
  }
};

async function loadFifaSqlClassStats() {
  const tbody = document.getElementById('fifa-stats-tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin"></i> Cargando progreso de FIFASQL 26...</td></tr>';

  try {
    const regIds = claseActual?.alumnosIds || [];
    if (regIds.length > 0) {
      window._claseAlumnosMap = window._claseAlumnosMap || {};
      for (let i = 0; i < regIds.length; i += 10) {
        const chunk = regIds.slice(i, i + 10);
        const uSnap = await fb.getDocs(fb.query(fb.collection(db, 'usuarios'), fb.where('__name__', 'in', chunk)));
        uSnap.forEach(d => { window._claseAlumnosMap[d.id] = d.data(); });
      }
    }

    const q = fb.query(fb.collection(db, 'partidas_fifa_sql'), fb.where('claseId', '==', claseId));
    const snap = await fb.getDocs(q);
    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));

    const logsByUid = new Map();
    items.forEach(g => {
      if (!logsByUid.has(g.uid)) logsByUid.set(g.uid, []);
      logsByUid.get(g.uid).push(g);
    });

    const allUids = new Set([
      ...Object.keys(window._claseAlumnosMap || {}),
      ...Array.from(logsByUid.keys())
    ]);

    _fifaByStudentCache = new Map();
    const catalog = window.MEDALLAS_CATALOGO || [];

    const rows = Array.from(allUids).map(uid => {
      const uData = window._claseAlumnosMap?.[uid] || {};
      const logs = logsByUid.get(uid) || [];
      const st = uData.fifaSqlStats || {};

      const solvedSet = new Set([
        ...(Array.isArray(st.solvedIds) ? st.solvedIds.map(Number) : []),
        ...logs.filter(l => l.tipoEvento === 'entrenamiento' && l.ejercicioId).map(l => Number(l.ejercicioId))
      ]);
      const solvedIds = Array.from(solvedSet).filter(n => n >= 1 && n <= FIFA_EXERCISES.length).sort((a, b) => a - b);
      const team = st.teamId ? getFifaTeamById(st.teamId) : null;
      const clubName = st.teamName || team?.name || null;
      const formation = st.formation || '4-4-2';
      const ovrMedio = Number(st.ovrMedio || 0);
      const partidos = Number(st.partidosJugados || 0);
      const victorias = Number(st.victorias || 0);
      const empates = Number(st.empates || 0);
      const derrotas = Number(st.derrotas || 0);
      const xpEarned = Math.min(FIFA_MAX_TOTAL_XP, Number(st.xpGlobalJuego || st.xpTotal || 0));
      const hasStarted = Boolean(clubName || solvedIds.length > 0 || partidos > 0);

      const userLogros = Array.isArray(uData.logros) ? uData.logros : [];
      const fifaMedals = userLogros.filter(l => FIFA_MEDAL_IDS.includes(l.id));

      const nombre = uData.apellidos
        ? `${uData.nombre || ''} ${uData.apellidos}`.trim()
        : (uData.nombre || logs[0]?.nombreAlumno || uData.email || 'Alumno');
      const email = uData.email || logs[0]?.email || '';

      const rowObj = {
        uid, nombre, email, uData, clubName, formation, ovrMedio,
        solvedIds, solvedSet, partidos, victorias, empates, derrotas,
        xpEarned, fifaMedals, hasStarted, logs
      };
      _fifaByStudentCache.set(uid, rowObj);
      return rowObj;
    }).sort((a, b) => b.solvedIds.length - a.solvedIds.length || b.ovrMedio - a.ovrMedio || a.nombre.localeCompare(b.nombre));

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('fifa-kpi-retos', rows.reduce((acc, r) => acc + r.solvedIds.length, 0));
    setTxt('fifa-kpi-alumnos', `${rows.filter(r => r.hasStarted).length} / ${rows.length}`);
    setTxt('fifa-kpi-partidos', rows.reduce((acc, r) => acc + r.partidos, 0));
    setTxt('fifa-kpi-xp', `${rows.reduce((acc, r) => acc + r.xpEarned, 0)} XP`);

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">No hay alumnos registrados en esta clase todavía.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(r => {
      const uObj = { uid: r.uid, ...r.uData, nombre: r.nombre, email: r.email };
      const pct = Math.round((r.solvedIds.length / FIFA_EXERCISES.length) * 100);
      const clubHtml = r.clubName
        ? `<span class="fw-semibold text-warning">${escapeHtmlAdmin(r.clubName)}</span> <span class="badge bg-dark border border-secondary ms-1">${escapeHtmlAdmin(r.formation)}</span>`
        : '<span class="badge bg-secondary">Sin club</span>';

      const medalsHtml = r.fifaMedals.length
        ? r.fifaMedals.map(m => {
            const cat = catalog.find(c => c.id === m.id) || m;
            return `<span title="${escapeHtmlAdmin(cat.name)}: ${escapeHtmlAdmin(cat.desc || '')}" style="font-size:1.05rem;cursor:help;">${cat.icon || '🏅'}</span>`;
          }).join(' ')
        : '<span class="text-muted small">—</span>';

      return `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-2">
            ${getUserAvatarImgHtml(uObj, 32)}
            <div>
              <div class="fw-semibold">${escapeHtmlAdmin(r.nombre)}</div>
              <div class="small text-muted">${escapeHtmlAdmin(r.email)}</div>
            </div>
          </div>
        </td>
        <td>${clubHtml}</td>
        <td class="text-center"><span class="badge ${r.ovrMedio >= 70 ? 'bg-warning text-dark' : r.ovrMedio > 0 ? 'bg-info text-dark' : 'bg-secondary'} fs-6">${r.ovrMedio || '—'}</span></td>
        <td class="text-center" style="min-width:130px;">
          <div class="d-flex align-items-center gap-2 justify-content-center">
            <div class="progress flex-grow-1" style="height:7px;max-width:74px;background:rgba(255,255,255,0.1);">
              <div class="progress-bar bg-warning" style="width:${pct}%"></div>
            </div>
            <span class="badge ${r.solvedIds.length > 0 ? 'bg-success' : 'bg-secondary'}">${r.solvedIds.length}/${FIFA_EXERCISES.length}</span>
          </div>
        </td>
        <td class="text-center small">
          <span class="text-success fw-bold">${r.victorias}V</span> ·
          <span class="text-warning">${r.empates}E</span> ·
          <span class="text-danger">${r.derrotas}D</span>
        </td>
        <td class="text-center">
          <div class="fw-bold text-info small">${r.xpEarned} / ${FIFA_MAX_TOTAL_XP} XP</div>
          <div>${medalsHtml}</div>
        </td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-warning" onclick="window._verDetalleFifaSqlAlumno('${r.uid}')">
            <i class="fas fa-futbol me-1"></i>Ver detalle
          </button>
        </td>
      </tr>`;
    }).join('');
    renderFifaTorneoPanel();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-warning py-4 small">No se pudieron cargar las partidas de FIFASQL 26 (${escapeHtmlAdmin(err.message)}). Despliega las reglas actualizadas de <code>firestore.rules</code>.</td></tr>`;
    renderFifaTorneoPanel();
  }
}

// ─── Copa FIFASQL 26: Torneo de Eliminatorias de Clase (Control Docente) ───
async function persistFifaTorneo(torneoObj) {
  await fb.updateDoc(fb.doc(db, 'clases', claseId), { fifaTorneo: torneoObj });
  claseActual.fifaTorneo = torneoObj;
}

function getReadyFifaParticipants(includeTeacher = false) {
  const list = [];
  const seen = new Set();
  for (const r of _fifaByStudentCache.values()) {
    const st = r.uData?.fifaSqlStats;
    if (!st || !st.teamId) continue;
    const snap = buildParticipantSnapshot({ uid: r.uid, nombre: r.nombre, fifaSqlStats: st });
    if (snap && !seen.has(snap.uid)) {
      seen.add(snap.uid);
      list.push(snap);
    }
  }
  if (includeTeacher && typeof userDoc !== 'undefined' && userDoc?.fifaSqlStats?.teamId) {
    const tUid = auth?.currentUser?.uid || userDoc.uid || 'docente';
    if (!seen.has(tUid)) {
      const tName = `${userDoc.nombre || 'Docente'} (Profe)`;
      const snap = buildParticipantSnapshot({ uid: tUid, nombre: tName, fifaSqlStats: userDoc.fifaSqlStats });
      if (snap) list.push(snap);
    }
  }
  return list;
}

function buildFifaTorneoControlButtons(torneo) {
  const nextM = getNextPlayableMatch(torneo);
  const curRound = torneo.rounds?.[torneo.rondaActual];
  const btns = [];

  if (nextM) {
    btns.push(`
      <button type="button" class="btn btn-sm btn-warning text-dark fw-bold" onclick="window._fifaSimularSiguientePartido()">
        <i class="fas fa-play me-1"></i>Simular Siguiente Partido
      </button>
    `);
    btns.push(`
      <button type="button" class="btn btn-sm btn-success fw-bold" onclick="window._fifaSimularRondaCompleta()">
        <i class="fas fa-forward-fast me-1"></i>Simular Ronda (${escapeHtmlAdmin(curRound?.name || '')})
      </button>
    `);
  }

  if (torneo.estado === 'finalizado' && torneo.campeon) {
    if (torneo.recompensaOtorgada) {
      btns.push('<span class="badge bg-success d-inline-flex align-items-center px-2"><i class="fas fa-check me-1"></i>Campeón Premiado (+50 XP y 🏆)</span>');
    } else {
      btns.push(`
        <button type="button" class="btn btn-sm btn-warning text-dark fw-bold" onclick="window._fifaPremiarCampeonTorneo()">
          <i class="fas fa-crown me-1"></i>Premiar Campeón (+50 XP y 🏆)
        </button>
      `);
    }
  }

  btns.push(`
    <button type="button" class="btn btn-sm btn-outline-info" onclick="window._fifaAbrirProyectorTorneo()">
      <i class="fas fa-tv me-1"></i>Modo Proyector
    </button>
  `);
  btns.push(`
    <button type="button" class="btn btn-sm btn-outline-danger" onclick="window._fifaReiniciarTorneo()" title="Borrar cuadro actual y sortear uno nuevo">
      <i class="fas fa-rotate-right me-1"></i>Nuevo Torneo
    </button>
  `);

  return btns.join('');
}

function renderFifaTorneoPanel() {
  const actionsEl = document.getElementById('fifa-torneo-header-actions');
  const bodyEl = document.getElementById('fifa-torneo-body');
  if (!bodyEl || !actionsEl) return;

  const torneo = claseActual?.fifaTorneo || null;
  if (!torneo) {
    actionsEl.innerHTML = '';
    const ready = getReadyFifaParticipants(false);
    const teacherHasTeam = Boolean(typeof userDoc !== 'undefined' && userDoc?.fifaSqlStats?.teamId);
    const defaultName = `Copa FIFASQL 26 — ${claseActual?.nombre || 'Clase'}`;

    bodyEl.innerHTML = `
      <div class="row g-2 align-items-end">
        <div class="col-md-5">
          <label class="form-label small text-secondary mb-1">Nombre del torneo</label>
          <input type="text" class="form-control form-control-sm bg-dark text-light border-secondary" id="fifa-torneo-nombre-input" value="${escapeHtmlAdmin(defaultName)}">
        </div>
        <div class="col-md-3">
          <label class="form-label small text-secondary mb-1">Tipo de sorteo</label>
          <select class="form-select form-select-sm bg-dark text-light border-secondary" id="fifa-torneo-seeding">
            <option value="ovr">🏆 Cabezas de serie por OVR</option>
            <option value="random">🔀 Sorteo puro aleatorio</option>
          </select>
        </div>
        <div class="col-md-4 d-flex flex-column gap-1">
          ${teacherHasTeam ? `
            <label class="small text-info mb-0" style="cursor:pointer;">
              <input type="checkbox" id="fifa-torneo-include-teacher" class="form-check-input me-1">Incluir también mi equipo (Docente)
            </label>` : ''}
          <button type="button" class="btn btn-sm btn-warning text-dark fw-bold w-100" onclick="window._fifaCrearTorneo()" ${ready.length < 2 && !teacherHasTeam ? 'disabled' : ''}>
            <i class="fas fa-sitemap me-1"></i>Sortear Eliminatorias (${ready.length} equipos listos)
          </button>
        </div>
      </div>
      <div class="small text-muted mt-2">
        ${ready.length >= 2
          ? `<span class="text-success"><i class="fas fa-circle-check me-1"></i>${ready.length} alumnos tienen club configurado y entrenado.</span> Si no es potencia de 2, se asignan pases directos (BYE) automáticamente.`
          : '<span class="text-warning"><i class="fas fa-circle-info me-1"></i>Se necesitan al menos 2 alumnos con equipo elegido en FIFASQL 26 para sortear la copa.</span>'}
      </div>
    `;
    return;
  }

  const controlsHtml = buildFifaTorneoControlButtons(torneo);
  actionsEl.innerHTML = controlsHtml;
  const bracketHtml = renderBracketHtml(torneo, {
    isTeacher: true,
    onSimulateAttr: 'window._fifaSimularPartidoTorneo',
    onInspectAttr: 'window._fifaVerCronicaTorneo'
  });

  bodyEl.innerHTML = `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 small">
      <span class="text-info fw-bold"><i class="fas fa-medal me-1"></i>${escapeHtmlAdmin(torneo.nombre)} · ${torneo.totalParticipantes} equipos (Cuadro de ${torneo.bracketSize})</span>
      <span class="badge ${torneo.estado === 'finalizado' ? 'bg-warning text-dark' : 'bg-success'}">${torneo.estado === 'finalizado' ? 'Torneo Finalizado' : `Ronda actual: ${escapeHtmlAdmin(torneo.rounds?.[torneo.rondaActual]?.name || '')}`}</span>
    </div>
    ${bracketHtml}
  `;

  // Si el Modo Proyector está abierto, sincronizarlo también al instante
  const proyBody = document.getElementById('fifa-proyector-body');
  const proyCtrl = document.getElementById('fifa-proyector-controls');
  const proyTitle = document.getElementById('fifa-proyector-title');
  const proySub = document.getElementById('fifa-proyector-sub');
  if (proyBody && proyCtrl) {
    if (proyTitle) proyTitle.textContent = torneo.nombre;
    if (proySub) proySub.textContent = `${torneo.totalParticipantes} equipos · ${torneo.estado === 'finalizado' ? '🏆 Campeón: ' + (torneo.campeon?.nombre || '') : 'Ronda actual: ' + (torneo.rounds?.[torneo.rondaActual]?.name || '')}`;
    proyCtrl.innerHTML = controlsHtml;
    proyBody.innerHTML = bracketHtml;
  }
}

window._fifaCrearTorneo = async function() {
  const includeTeacher = Boolean(document.getElementById('fifa-torneo-include-teacher')?.checked);
  const seeding = document.getElementById('fifa-torneo-seeding')?.value || 'ovr';
  const nombre = (document.getElementById('fifa-torneo-nombre-input')?.value || '').trim() || `Copa FIFASQL 26 — ${claseActual?.nombre || 'Clase'}`;

  const participants = getReadyFifaParticipants(includeTeacher);
  if (participants.length < 2) {
    showAdminToast('⚠️', 'Se necesitan al menos 2 equipos con club en FIFASQL 26 para crear la copa.', 'error');
    return;
  }

  try {
    const torneo = createKnockoutTournament({ nombre, participants, seeding });
    await persistFifaTorneo(torneo);
    renderFifaTorneoPanel();
    showAdminToast('🏆', `¡Cuadro sorteado con ${participants.length} equipos! Los alumnos ya pueden verlo en FIFASQL.`);
  } catch (err) {
    showAdminToast('❌', 'Error creando torneo: ' + err.message, 'error');
  }
};

window._fifaSimularSiguientePartido = function() {
  const torneo = claseActual?.fifaTorneo;
  if (!torneo) return;
  const next = getNextPlayableMatch(torneo);
  if (!next) {
    showAdminToast('🏆', 'Todos los partidos del torneo ya se han disputado.');
    return;
  }
  window._fifaSimularPartidoTorneo(next.roundIdx, next.matchIdx);
};

window._fifaSimularPartidoTorneo = async function(roundIdx, matchIdx) {
  const torneo = claseActual?.fifaTorneo;
  if (!torneo) return;

  try {
    const torneoClone = JSON.parse(JSON.stringify(torneo));
    const { match, winnerObj } = simulateTournamentMatch(torneoClone, roundIdx, matchIdx);
    await persistFifaTorneo(torneoClone);
    renderFifaTorneoPanel();

    const roundName = torneoClone.rounds?.[roundIdx]?.name || 'Eliminatoria';
    openFifaTorneoMatchModal(match, roundName, true);

    if (torneoClone.estado === 'finalizado' && window.confetti) {
      setTimeout(() => window.confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } }), 450);
    }
    showAdminToast('⚽', `${roundName}: gana ${winnerObj.nombre} (${winnerObj.shortName})`);
  } catch (err) {
    showAdminToast('❌', 'Error simulando partido: ' + err.message, 'error');
  }
};

window._fifaSimularRondaCompleta = async function() {
  const torneo = claseActual?.fifaTorneo;
  if (!torneo || torneo.estado === 'finalizado') return;
  const roundName = torneo.rounds?.[torneo.rondaActual]?.name || 'Ronda';

  try {
    const torneoClone = JSON.parse(JSON.stringify(torneo));
    const played = simulateCurrentRound(torneoClone);
    if (!played.length) {
      showAdminToast('ℹ️', 'No quedan partidos pendientes en esta ronda.');
      return;
    }
    await persistFifaTorneo(torneoClone);
    renderFifaTorneoPanel();
    _fifaTorneoSfx.playWhistle();

    if (torneoClone.estado === 'finalizado') {
      if (window.confetti) window.confetti({ particleCount: 120, spread: 85, origin: { y: 0.6 } });
      showAdminToast('🏆', `¡${torneoClone.campeon.nombre} (${torneoClone.campeon.clubName}) es el CAMPEÓN de la Copa!`);
    } else {
      showAdminToast('⏩', `${roundName} simulada (${played.length} partido/s). ¡Lista la siguiente ronda!`);
    }
  } catch (err) {
    showAdminToast('❌', 'Error simulando ronda: ' + err.message, 'error');
  }
};

window._fifaVerCronicaTorneo = function(roundIdx, matchIdx) {
  const torneo = claseActual?.fifaTorneo;
  const round = torneo?.rounds?.[roundIdx];
  const match = round?.matches?.[matchIdx];
  if (!match) return;
  openFifaTorneoMatchModal(match, round.name, false);
};

function openFifaTorneoMatchModal(match, roundName, liveAnimate = false) {
  if (_fifaTorneoMatchTimer) {
    clearInterval(_fifaTorneoMatchTimer);
    _fifaTorneoMatchTimer = null;
  }

  const titleEl = document.getElementById('fifa-torneo-match-title');
  const bodyEl = document.getElementById('fifa-torneo-match-body');
  const modalEl = document.getElementById('modal-fifasql-torneo-match');
  if (!bodyEl || !modalEl) return;

  const hTeam = getFifaTeamById(match.home.teamId);
  const aTeam = getFifaTeamById(match.away.teamId);
  if (titleEl) titleEl.textContent = `${roundName}: ${match.home.nombre} vs ${match.away.nombre}`;

  const events = Array.isArray(match.events) ? match.events : [];
  const penBadge = match.penalties ? `<div class="small text-warning fw-bold mt-1">Penaltis: ${match.penalties.home} - ${match.penalties.away}</div>` : '';
  const winnerObj = match.winnerSide === 'home' ? match.home : match.away;

  bodyEl.innerHTML = `
    <div class="p-3 rounded-3 mb-3 text-center" style="background: linear-gradient(135deg, #091224, #172554); border: 1.5px solid rgba(245,158,11,0.45);">
      <div class="row align-items-center g-2">
        <div class="col-4">
          ${renderFifaJerseySvg(hTeam, 52)}
          <div class="fw-bold text-white mt-1">${escapeHtmlAdmin(match.home.nombre)}</div>
          <div class="small text-info">${escapeHtmlAdmin(match.home.clubName)} · ${escapeHtmlAdmin(match.home.formation)} (OVR ${match.home.ovr})</div>
        </div>
        <div class="col-4">
          <div class="badge bg-success mb-1" id="ftm-clock">${liveAnimate ? "00'" : "FINAL"}</div>
          <div class="fs-1 fw-bold font-monospace text-warning lh-1" id="ftm-score">${liveAnimate ? '0 - 0' : `${match.homeGoals} - ${match.awayGoals}`}</div>
          <div id="ftm-pen-slot">${liveAnimate ? '' : penBadge}</div>
        </div>
        <div class="col-4">
          ${renderFifaJerseySvg(aTeam, 52)}
          <div class="fw-bold text-white mt-1">${escapeHtmlAdmin(match.away.nombre)}</div>
          <div class="small text-warning">${escapeHtmlAdmin(match.away.clubName)} · ${escapeHtmlAdmin(match.away.formation)} (OVR ${match.away.ovr})</div>
        </div>
      </div>
    </div>

    ${liveAnimate ? `
      <div class="position-relative rounded-3 mb-3 overflow-hidden" style="height: 115px; background: linear-gradient(90deg, #0d5e2f 0%, #15803d 50%, #0d5e2f 100%); border: 2px solid rgba(255,255,255,0.35);">
        <div style="position:absolute;left:50%;top:0;bottom:0;width:2px;background:rgba(255,255,255,0.35);"></div>
        <div style="position:absolute;left:50%;top:50%;width:48px;height:48px;border-radius:50%;border:2px solid rgba(255,255,255,0.35);transform:translate(-50%,-50%);"></div>
        <div id="ftm-ball" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);transition:left 0.4s ease,top 0.4s ease;font-size:1.15rem;">⚽</div>
      </div>
      <div class="d-flex justify-content-end gap-2 mb-2">
        <button type="button" class="btn btn-sm btn-warning text-dark fw-bold" id="ftm-skip-btn">⚡ Saltar al Resultado Final</button>
      </div>
    ` : ''}

    <div id="ftm-summary-slot" class="${liveAnimate ? 'd-none' : ''} mb-3 p-3 rounded-3 bg-black border border-secondary">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <span class="badge bg-success fs-6">👑 Clasificado: ${escapeHtmlAdmin(winnerObj.nombre)} (${escapeHtmlAdmin(winnerObj.clubName)})</span>
        <span class="small text-warning fw-bold"><i class="fas fa-medal me-1"></i>MVP: ${escapeHtmlAdmin(match.mvp || '')}</span>
      </div>
      <div class="row g-2 text-center small mb-2">
        <div class="col-4"><span class="text-muted">Posesión:</span> <strong>${match.possessionHome ?? 50}% - ${100 - (match.possessionHome ?? 50)}%</strong></div>
        <div class="col-4"><span class="text-muted">Tiros:</span> <strong>${match.shotsHome ?? 0} - ${match.shotsAway ?? 0}</strong></div>
        <div class="col-4"><span class="text-muted">xG:</span> <strong class="text-info">${match.xgHome ?? 0} - ${match.xgAway ?? 0}</strong></div>
      </div>
      <div class="small text-info"><i class="fas fa-chalkboard-user me-1"></i><strong>Análisis Táctico:</strong> ${escapeHtmlAdmin(match.tacticalSummary || '')}</div>
    </div>

    <div id="ftm-feed" class="d-flex flex-column gap-1" style="max-height: 240px; overflow-y: auto;"></div>
  `;

  const feedEl = bodyEl.querySelector('#ftm-feed');
  const renderEventRow = (ev) => {
    const div = document.createElement('div');
    const isGoal = ev.kind === 'goal';
    div.className = 'p-2 rounded small';
    div.style.background = isGoal ? 'rgba(245,158,11,0.18)' : 'rgba(15,23,42,0.85)';
    div.style.borderLeft = `3px solid ${isGoal ? '#f59e0b' : ev.kind === 'save' ? '#38bdf8' : '#10b981'}`;
    div.innerHTML = `<span class="badge bg-dark text-warning me-2">${ev.min}'</span>${escapeHtmlAdmin(ev.text)}`;
    return div;
  };

  if (window.bootstrap) {
    window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  if (!liveAnimate) {
    [...events].reverse().forEach(ev => feedEl.appendChild(renderEventRow(ev)));
    return;
  }

  _fifaTorneoSfx.playWhistle();
  let idx = 0;
  let curH = 0;
  let curA = 0;
  const clockEl = bodyEl.querySelector('#ftm-clock');
  const scoreEl = bodyEl.querySelector('#ftm-score');
  const ballEl = bodyEl.querySelector('#ftm-ball');
  const penSlot = bodyEl.querySelector('#ftm-pen-slot');
  const summarySlot = bodyEl.querySelector('#ftm-summary-slot');

  const finishAnim = () => {
    if (_fifaTorneoMatchTimer) {
      clearInterval(_fifaTorneoMatchTimer);
      _fifaTorneoMatchTimer = null;
    }
    clockEl.textContent = match.penalties ? "120' PEN" : "90' FINAL";
    clockEl.className = 'badge bg-warning text-dark mb-1';
    scoreEl.textContent = `${match.homeGoals} - ${match.awayGoals}`;
    penSlot.innerHTML = penBadge;
    summarySlot.classList.remove('d-none');
    bodyEl.querySelector('#ftm-skip-btn')?.classList.add('d-none');
    _fifaTorneoSfx.playGoal();
  };

  const pushEv = (ev) => {
    clockEl.textContent = `${ev.min}'`;
    if (ballEl) {
      ballEl.style.left = `${Math.max(8, Math.min(92, 100 - (ev.zoneY ?? 50)))}%`;
      ballEl.style.top = `${Math.max(15, Math.min(85, ev.zoneX ?? 50))}%`;
    }
    if (ev.kind === 'goal' && ev.min <= 90) {
      if (ev.side === 'home') curH++; else curA++;
      scoreEl.textContent = `${curH} - ${curA}`;
      _fifaTorneoSfx.playGoal();
    }
    feedEl.prepend(renderEventRow(ev));
  };

  bodyEl.querySelector('#ftm-skip-btn')?.addEventListener('click', () => {
    while (idx < events.length) pushEv(events[idx++]);
    finishAnim();
  });

  modalEl.addEventListener('hidden.bs.modal', () => {
    if (_fifaTorneoMatchTimer) {
      clearInterval(_fifaTorneoMatchTimer);
      _fifaTorneoMatchTimer = null;
    }
  }, { once: true });

  if (events.length) pushEv(events[idx++]);
  _fifaTorneoMatchTimer = setInterval(() => {
    if (idx >= events.length) { finishAnim(); return; }
    pushEv(events[idx++]);
    if (idx >= events.length) finishAnim();
  }, 520);
}

window._fifaAbrirProyectorTorneo = function() {
  renderFifaTorneoPanel();
  const modalEl = document.getElementById('modal-fifasql-torneo-proyector');
  if (modalEl && window.bootstrap) {
    window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }
};

window._irACopaFifaSql = function() {
  window._switchJuegoStatsTab('fifa');
  const el = document.getElementById('fifa-torneo-panel');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

window._fifaPremiarCampeonTorneo = async function() {
  const torneo = claseActual?.fifaTorneo;
  if (!torneo || !torneo.campeon || torneo.recompensaOtorgada) return;
  const champUid = torneo.campeon.uid;
  const champName = torneo.campeon.nombre;

  try {
    const userRef = fb.doc(db, 'usuarios', champUid);
    const snap = await fb.getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      const logros = Array.isArray(data.logros) ? [...data.logros] : [];
      const cat = (window.MEDALLAS_CATALOGO || []).find(m => m.id === 'fifa_cup_winner');
      if (cat && !logros.some(l => l.id === cat.id)) {
        logros.push({ id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() });
      }
      await fb.updateDoc(userRef, { puntosTotal: fb.increment(50), logros });
      if (window._claseAlumnosMap?.[champUid]) {
        window._claseAlumnosMap[champUid].logros = logros;
      }
    }

    const torneoClone = JSON.parse(JSON.stringify(torneo));
    torneoClone.recompensaOtorgada = true;
    await persistFifaTorneo(torneoClone);
    renderFifaTorneoPanel();
    await loadFifaSqlClassStats();
    showAdminToast('👑', `¡+50 XP y Medalla Copa FIFASQL otorgados a ${champName}!`);
  } catch (err) {
    showAdminToast('❌', 'Error premiando al campeón: ' + err.message, 'error');
  }
};

window._fifaReiniciarTorneo = async function() {
  if (!confirm('¿Reiniciar y borrar el cuadro de eliminatorias actual para poder sortear uno nuevo?')) return;
  try {
    await persistFifaTorneo(null);
    renderFifaTorneoPanel();
    const proyEl = document.getElementById('modal-fifasql-torneo-proyector');
    if (proyEl && window.bootstrap) window.bootstrap.Modal.getInstance(proyEl)?.hide();
    showAdminToast('🗑️', 'Cuadro reiniciado. Ya puedes lanzar un nuevo sorteo.');
  } catch (err) {
    showAdminToast('❌', 'Error reiniciando torneo: ' + err.message, 'error');
  }
};

window._verDetalleFifaSqlAlumno = function(uid) {
  const st = _fifaByStudentCache.get(uid);
  if (!st) return;

  const titleEl = document.getElementById('fifa-detalle-alumno-nombre');
  const bodyEl = document.getElementById('fifa-detalle-body');
  if (titleEl) titleEl.textContent = st.nombre;

  const catalog = (window.MEDALLAS_CATALOGO || []).filter(m => FIFA_MEDAL_IDS.includes(m.id));
  const ownedMedalIds = new Set(st.fifaMedals.map(m => m.id));

  const catSummaryHtml = FIFA_CATEGORIES.map(cat => {
    const list = FIFA_EXERCISES.filter(e => e.category === cat.id);
    const done = list.filter(e => st.solvedSet.has(e.id)).length;
    const pct = Math.round((done / list.length) * 100);
    return `
      <div class="col-md-6 col-lg-4">
        <div class="p-3 rounded border ${done === list.length ? 'border-success bg-success bg-opacity-10' : 'border-secondary bg-black'} h-100">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <strong class="small text-white">${cat.icon} ${escapeHtmlAdmin(cat.name)}</strong>
            <span class="badge ${done > 0 ? 'bg-warning text-dark' : 'bg-secondary'}">${done}/${list.length}</span>
          </div>
          <div class="progress mb-1" style="height:6px;background:rgba(255,255,255,0.1);">
            <div class="progress-bar bg-warning" style="width:${pct}%"></div>
          </div>
          <div class="small text-muted" style="font-size:0.74rem;">${escapeHtmlAdmin(cat.desc)}</div>
        </div>
      </div>
    `;
  }).join('');

  const matchLogs = st.logs.filter(l => l.tipoEvento === 'partido_pvp' || l.tipoEvento === 'partido_ia').slice(0, 12);
  const matchesHtml = matchLogs.length
    ? `<div class="mt-3"><h6 class="text-info fw-bold small text-uppercase mb-2">Últimos partidos simulados</h6><div class="table-responsive"><table class="table table-dark table-sm small mb-0"><thead><tr><th>Modo</th><th>Club Local</th><th>Marcador</th><th>Rival</th></tr></thead><tbody>${matchLogs.map(m => `<tr><td><span class="badge ${m.tipoEvento === 'partido_pvp' ? 'bg-warning text-dark' : 'bg-secondary'}">${m.tipoEvento === 'partido_pvp' ? 'PvP Clase' : 'IA'}</span></td><td>${escapeHtmlAdmin(m.clubNombre || '')} (${escapeHtmlAdmin(m.formacion || '')})</td><td class="fw-bold text-warning">${m.golesLocal ?? 0} - ${m.golesVisitante ?? 0}</td><td>${escapeHtmlAdmin(m.rivalNombre || '')} · ${escapeHtmlAdmin(m.rivalClub || '')}</td></tr>`).join('')}</tbody></table></div></div>`
    : '';

  const medalButtons = catalog.map(m => {
    const owned = ownedMedalIds.has(m.id);
    return `
      <button type="button" class="btn btn-sm ${owned ? 'btn-warning text-dark' : 'btn-outline-warning'}"
              ${owned ? 'disabled' : `onclick="window._docenteOtorgarFifaMedalla('${st.uid}', '${m.id}')"`}
              title="${escapeHtmlAdmin(m.desc)}">
        ${m.icon} ${escapeHtmlAdmin(m.name)} ${owned ? '✓' : '+ Dar'}
      </button>
    `;
  }).join('');

  bodyEl.innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-md-4">
        <div class="p-3 rounded border border-secondary bg-black">
          <div class="small text-muted">Club y Progreso RA5</div>
          <div class="fs-5 fw-bold text-warning">${escapeHtmlAdmin(st.clubName || 'Sin club')} (${escapeHtmlAdmin(st.formation)})</div>
          <div class="small text-info mt-1">OVR XI: <strong>${st.ovrMedio || '—'}</strong> · ${st.solvedIds.length}/${FIFA_EXERCISES.length} retos · ${st.xpEarned}/${FIFA_MAX_TOTAL_XP} XP</div>
          <div class="small text-muted mt-1">Partidos: ${st.victorias}V · ${st.empates}E · ${st.derrotas}D</div>
        </div>
      </div>
      <div class="col-md-8">
        <div class="p-3 rounded border border-warning bg-black h-100">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <span class="small fw-bold text-warning"><i class="fas fa-award me-1"></i>Acciones Docentes: Bonificar XP y Medallas FIFASQL 26</span>
            <div class="btn-group btn-group-sm">
              <button type="button" class="btn btn-outline-info" onclick="window._docenteDarXpExtra('${st.uid}', 5)">+5 XP</button>
              <button type="button" class="btn btn-outline-info" onclick="window._docenteDarXpExtra('${st.uid}', 10)">+10 XP</button>
              <button type="button" class="btn btn-outline-info" onclick="window._docenteDarXpExtra('${st.uid}', 20)">+20 XP</button>
            </div>
          </div>
          <div class="d-flex flex-wrap gap-1">${medalButtons}</div>
        </div>
      </div>
    </div>
    <h6 class="text-warning fw-bold small text-uppercase mb-2">Progreso por Bloque Temático RA5 (120 Ejercicios)</h6>
    <div class="row g-2">${catSummaryHtml}</div>
    ${matchesHtml}
  `;

  const modalEl = document.getElementById('modal-fifasql-detalle');
  if (modalEl && window.bootstrap) {
    window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }
};

window._docenteOtorgarFifaMedalla = async function(uid, medalId) {
  const st = _fifaByStudentCache.get(uid);
  const cat = (window.MEDALLAS_CATALOGO || []).find(m => m.id === medalId);
  if (!st || !cat) return;
  try {
    const userRef = fb.doc(db, 'usuarios', uid);
    const snap = await fb.getDoc(userRef);
    const data = snap.exists() ? snap.data() : {};
    const logros = Array.isArray(data.logros) ? [...data.logros] : [];
    if (logros.some(l => l.id === medalId)) {
      showAdminToast('ℹ️', `${st.nombre} ya tiene esta medalla`);
      return;
    }
    logros.push({ id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() });
    await fb.updateDoc(userRef, { logros });
    if (window._claseAlumnosMap?.[uid]) window._claseAlumnosMap[uid].logros = logros;
    showAdminToast(cat.icon, `Medalla "${cat.name}" concedida a ${st.nombre}`);
    await loadFifaSqlClassStats();
    window._verDetalleFifaSqlAlumno(uid);
  } catch (err) {
    showAdminToast('❌', 'Error otorgando medalla: ' + err.message, 'error');
  }
};

window._docenteOtorgarGtaMedalla = async function(uid, medalId) {
  const st = _gtaByStudentCache.get(uid);
  const cat = (window.MEDALLAS_CATALOGO || []).find(m => m.id === medalId);
  if (!st || !cat) return;
  try {
    const userRef = fb.doc(db, 'usuarios', uid);
    const snap = await fb.getDoc(userRef);
    const data = snap.exists() ? snap.data() : {};
    const logros = Array.isArray(data.logros) ? [...data.logros] : [];
    if (logros.some(l => l.id === medalId)) {
      showAdminToast('ℹ️', `${st.nombre} ya tiene esta medalla`);
      return;
    }
    logros.push({ id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() });
    await fb.updateDoc(userRef, { logros });
    if (window._claseAlumnosMap?.[uid]) {
      window._claseAlumnosMap[uid].logros = logros;
    }
    showAdminToast(cat.icon, `Medalla "${cat.name}" concedida a ${st.nombre}`);
    await loadGtaSqlClassStats();
    window._verDetalleGtaSqlAlumno(uid);
  } catch (err) {
    showAdminToast('❌', 'Error otorgando medalla: ' + err.message, 'error');
  }
};

async function loadSqlArcadeClassStats() {
  const tbody = document.getElementById('arcade-stats-tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin"></i> Cargando estadísticas...</td></tr>';

  try {
    const q = fb.query(fb.collection(db, 'partidas_sql_arcade'), fb.where('claseId', '==', claseId));
    const snap = await fb.getDocs(q);
    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));

    const byStudent = new Map();
    items.forEach(g => {
      if (!byStudent.has(g.uid)) {
        byStudent.set(g.uid, { uid: g.uid, nombre: g.nombreAlumno || g.email, email: g.email || '', games: [] });
      }
      byStudent.get(g.uid).games.push(g);
    });

    const wonAll = items.filter(g => g.victoria);
    const avgStars = wonAll.length
      ? (wonAll.reduce((a, g) => a + (g.estrellas || 0), 0) / wonAll.length).toFixed(1) + ' ★'
      : '—';
    const maxScore = items.length ? Math.max(...items.map(g => g.puntuacion || 0)) : '—';

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('arcade-kpi-ganadas', wonAll.length);
    setTxt('arcade-kpi-alumnos', byStudent.size);
    setTxt('arcade-kpi-estrellas', avgStars);
    setTxt('arcade-kpi-record', maxScore);

    if (byStudent.size === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">Ningún alumno ha jugado a SQL Arcade en esta clase todavía.</td></tr>';
      return;
    }

    const rows = Array.from(byStudent.values()).map(st => {
      const won = st.games.filter(g => g.victoria);
      const bestByLevel = {};
      won.forEach(g => {
        bestByLevel[g.nivelId] = Math.max(bestByLevel[g.nivelId] || 0, g.estrellas || 0);
      });
      const distinctLevels = Object.keys(bestByLevel).length;
      const totalStars = Object.values(bestByLevel).reduce((a, b) => a + b, 0);
      const bestScore = Math.max(...st.games.map(g => g.puntuacion || 0), 0);
      const totalMisses = st.games.reduce((a, g) => a + (g.fallos || 0), 0);
      return { ...st, distinctLevels, wins: won.length, totalStars, bestScore, totalMisses };
    }).sort((a, b) => b.distinctLevels - a.distinctLevels || b.totalStars - a.totalStars);

    tbody.innerHTML = rows.map(r => {
      const uObj = { uid: r.uid, ...(window._claseAlumnosMap?.[r.uid] || {}), nombre: r.nombre, email: r.email };
      return `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-2">
            ${getUserAvatarImgHtml(uObj, 30)}
            <div>
              <div class="fw-semibold">${escapeHtmlAdmin(r.nombre)}</div>
              <div class="small text-muted">${escapeHtmlAdmin(r.email)}</div>
            </div>
          </div>
        </td>
        <td class="text-center"><span class="badge bg-primary">${r.distinctLevels} / 24</span></td>
        <td class="text-center"><span class="badge bg-success">${r.wins}</span></td>
        <td class="text-center text-warning fw-bold">${r.totalStars} ★</td>
        <td class="text-center fw-bold text-info">${r.bestScore}</td>
        <td class="text-center">${r.totalMisses}</td>
      </tr>
    `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-warning py-4 small">No se pudieron cargar las partidas de SQL Arcade (${escapeHtmlAdmin(err.message)}). Despliega las reglas actualizadas de <code>firestore.rules</code>.</td></tr>`;
  }
}

async function loadQueryFighterClassStats() {
  const tbody = document.getElementById('qf-stats-tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin"></i> Cargando estadísticas...</td></tr>';

  try {
    const q = fb.query(fb.collection(db, 'partidas_query_fighter'), fb.where('claseId', '==', claseId));
    const snap = await fb.getDocs(q);
    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));

    const byStudent = new Map();
    items.forEach(g => {
      if (!byStudent.has(g.uid)) {
        byStudent.set(g.uid, { uid: g.uid, nombre: g.nombreAlumno || g.email, email: g.email || '', games: [] });
      }
      byStudent.get(g.uid).games.push(g);
    });

    const wonAll = items.filter(g => g.victoria);
    const rankSAll = wonAll.filter(g => g.rango === 'S').length;
    const rushAll = wonAll.filter(g => g.esBossRush).length;

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('qf-kpi-ganadas', wonAll.length);
    setTxt('qf-kpi-alumnos', byStudent.size);
    setTxt('qf-kpi-ranks', rankSAll);
    setTxt('qf-kpi-rush', rushAll);

    if (byStudent.size === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">Ningún alumno ha combatido en Query Fighter en esta clase todavía.</td></tr>';
      return;
    }

    const rOrder = { S: 4, A: 3, B: 2, C: 1 };
    const rows = Array.from(byStudent.values()).map(st => {
      const won = st.games.filter(g => g.victoria);
      const distinctBosses = new Set(won.filter(g => !g.esBossRush && !g.esDueloClase).map(g => g.jefeId)).size;
      let bestRank = '—';
      won.forEach(g => {
        if ((rOrder[g.rango] || 0) > (rOrder[bestRank] || 0)) bestRank = g.rango;
      });
      const maxCombo = Math.max(...st.games.map(g => g.comboMax || 0), 0);
      const rushOk = won.some(g => g.esBossRush);
      const bestScore = Math.max(...st.games.map(g => g.puntuacion || 0), 0);
      return { ...st, distinctBosses, wins: won.length, attempts: st.games.length, bestRank, maxCombo, rushOk, bestScore };
    }).sort((a, b) => b.distinctBosses - a.distinctBosses || b.bestScore - a.bestScore);

    tbody.innerHTML = rows.map(r => {
      const uObj = { uid: r.uid, ...(window._claseAlumnosMap?.[r.uid] || {}), nombre: r.nombre, email: r.email };
      return `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-2">
            ${getUserAvatarImgHtml(uObj, 30)}
            <div>
              <div class="fw-semibold">${escapeHtmlAdmin(r.nombre)}</div>
              <div class="small text-muted">${escapeHtmlAdmin(r.email)}</div>
            </div>
          </div>
        </td>
        <td class="text-center"><span class="badge bg-danger">${r.distinctBosses} / 6</span></td>
        <td class="text-center"><span class="badge bg-success">${r.wins}</span> / ${r.attempts}</td>
        <td class="text-center"><span class="badge ${r.bestRank === 'S' ? 'bg-warning text-dark' : 'bg-secondary'}">${r.bestRank}</span></td>
        <td class="text-center fw-bold text-warning">×${r.maxCombo}</td>
        <td class="text-center">${r.rushOk ? '<span class="badge bg-danger">💀 SÍ</span>' : '<span class="text-muted">—</span>'}</td>
        <td class="text-center fw-bold text-info">${r.bestScore}</td>
      </tr>
    `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-warning py-4 small">No se pudieron cargar las partidas de Query Fighter (${escapeHtmlAdmin(err.message)}). Despliega las reglas actualizadas de <code>firestore.rules</code>.</td></tr>`;
  }
}

async function loadWhoiswhoClassStats() {
  const tbody = document.getElementById('whoiswho-stats-tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin"></i> Cargando estadísticas...</td></tr>';

  try {
    const q = fb.query(
      fb.collection(db, 'partidas_whoiswho'),
      fb.where('claseId', '==', claseId)
    );
    const snap = await fb.getDocs(q);
    _whoiswhoGamesCache = [];
    snap.forEach(d => _whoiswhoGamesCache.push({ id: d.id, ...d.data() }));

    // Agrupar por alumno
    _whoiswhoByStudentCache = new Map();
    _whoiswhoGamesCache.forEach(g => {
      if (!_whoiswhoByStudentCache.has(g.uid)) {
        _whoiswhoByStudentCache.set(g.uid, {
          uid: g.uid,
          nombre: g.nombreAlumno || g.email || g.uid,
          email: g.email || '',
          games: []
        });
      }
      _whoiswhoByStudentCache.get(g.uid).games.push(g);
    });

    const wonAll = _whoiswhoGamesCache.filter(g => g.estado === 'ganada');
    const avgMoves = wonAll.length
      ? (wonAll.reduce((acc, g) => acc + (g.totalConsultas || 0), 0) / wonAll.length).toFixed(1)
      : '—';
    const avgPrecision = _whoiswhoGamesCache.length
      ? Math.round(_whoiswhoGamesCache.reduce((acc, g) => acc + (g.precisionPct ?? 100), 0) / _whoiswhoGamesCache.length) + '%'
      : '—';

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setTxt('wiw-kpi-ganadas', wonAll.length);
    setTxt('wiw-kpi-alumnos', _whoiswhoByStudentCache.size);
    setTxt('wiw-kpi-media', avgMoves);
    setTxt('wiw-kpi-precision', avgPrecision);

    if (_whoiswhoByStudentCache.size === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted py-4">Ningún alumno ha jugado todavía en esta clase.</td></tr>';
      return;
    }

    const rows = Array.from(_whoiswhoByStudentCache.values()).sort((a, b) => {
      const aWon = a.games.filter(g => g.estado === 'ganada').length;
      const bWon = b.games.filter(g => g.estado === 'ganada').length;
      return bWon - aWon || a.nombre.localeCompare(b.nombre, 'es');
    });

    tbody.innerHTML = rows.map(st => {
      const won = st.games.filter(g => g.estado === 'ganada');
      const other = st.games.length - won.length;
      const best = won.length ? Math.min(...won.map(g => g.totalConsultas || 999)) : null;
      const media = won.length
        ? (won.reduce((acc, g) => acc + (g.totalConsultas || 0), 0) / won.length).toFixed(1)
        : '—';
      const prec = Math.round(st.games.reduce((acc, g) => acc + (g.precisionPct ?? 100), 0) / st.games.length);
      const deletes = st.games.reduce((acc, g) => acc + (g.numDeletes || 0), 0);

      const uObj = { uid: st.uid, ...(window._claseAlumnosMap?.[st.uid] || {}), nombre: st.nombre, email: st.email };
      return `
        <tr>
          <td>
            <div class="d-flex align-items-center gap-2">
              ${getUserAvatarImgHtml(uObj, 30)}
              <div>
                <div class="fw-semibold">${escapeHtmlAdmin(st.nombre)}</div>
                <div class="small text-muted">${escapeHtmlAdmin(st.email)}</div>
              </div>
            </div>
          </td>
          <td class="text-center"><span class="badge bg-success">${won.length}</span></td>
          <td class="text-center"><span class="badge bg-secondary">${other}</span></td>
          <td class="text-center fw-bold text-info">${best !== null ? `${best} cons.` : '—'}</td>
          <td class="text-center">${media}</td>
          <td class="text-center">
            <span class="badge ${prec >= 80 ? 'bg-success' : prec >= 50 ? 'bg-warning text-dark' : 'bg-danger'}">${prec}%</span>
          </td>
          <td class="text-center">${deletes > 0 ? `<span class="badge bg-danger">🎵 ${deletes}</span>` : '<span class="text-muted">0</span>'}</td>
          <td class="text-end">
            <button class="btn btn-sm btn-outline-info" onclick="window._verDetalleWhoiswhoAlumno('${st.uid}')">
              <i class="fas fa-search me-1"></i>Ver consultas
            </button>
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    console.warn('Error cargando estadísticas de ¿Quién es Quién SQL?:', err);
    tbody.innerHTML = `
      <tr>
        <td colspan="8" class="text-center text-warning py-4 small">
          <i class="fas fa-exclamation-triangle me-1"></i>
          No se pudieron cargar las partidas (${escapeHtmlAdmin(err.message)}). Si acabas de añadir la colección <code>partidas_whoiswho</code>, recuerda desplegar las reglas de <code>firestore.rules</code>.
        </td>
      </tr>
    `;
  }
}

window._verDetalleWhoiswhoAlumno = function(uid) {
  const st = _whoiswhoByStudentCache.get(uid);
  if (!st) return;

  const titleEl = document.getElementById('wiw-detalle-alumno-nombre');
  const bodyEl = document.getElementById('wiw-detalle-body');
  if (titleEl) titleEl.textContent = st.nombre;

  const sortedGames = [...st.games].sort((a, b) => (b.startedAt?.seconds || 0) - (a.startedAt?.seconds || 0));
  bodyEl.innerHTML = sortedGames.map((g, idx) => {
    const dt = g.startedAt?.toDate ? g.startedAt.toDate().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '—';
    const estadoBadge = g.estado === 'ganada'
      ? '<span class="badge bg-success">Ganada</span>'
      : g.estado === 'en_curso'
        ? '<span class="badge bg-primary">En curso</span>'
        : '<span class="badge bg-secondary">Abandonada</span>';

    const moves = Array.isArray(g.movimientos) ? g.movimientos : [];
    const movesHtml = moves.length
      ? moves.map((m, mi) => {
          const colorCls = m.tipo === 'verde' ? 'border-success text-success' : m.tipo === 'amarillo' ? 'border-warning text-warning' : 'border-danger text-danger';
          return `
            <div class="p-2 mb-1 rounded border-start border-3 ${colorCls}" style="background:rgba(255,255,255,0.03); font-size:0.82rem;">
              <div class="d-flex justify-content-between">
                <span class="fw-semibold">#${mi + 1} · ${escapeHtmlAdmin(m.mensaje || '')}</span>
                <span class="small text-muted">${m.tipo === 'verde' ? `Quedan ${m.result}` : m.tipo === 'amarillo' ? 'Descartado' : 'Error'}</span>
              </div>
              <code class="d-block mt-1 text-light" style="white-space:pre-wrap;">${escapeHtmlAdmin(m.query || '')}</code>
            </div>
          `;
        }).join('')
      : '<div class="text-muted small">Sin consultas registradas.</div>';

    return `
      <div class="card bg-black bg-opacity-50 border-secondary mb-3">
        <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 border-secondary">
          <div>
            <strong>Partida #${sortedGames.length - idx}</strong> · ${dt} · Personaje: <span class="text-info fw-semibold">${escapeHtmlAdmin(g.personajeSecretoNombre || '—')}</span>
          </div>
          <div class="d-flex align-items-center gap-2 small">
            ${g.modo === 'live' ? '<span class="badge bg-danger">🔴 En Vivo</span>' : ''}
            ${estadoBadge}
            <span class="badge bg-secondary">${g.totalConsultas || 0} consultas</span>
            <span class="badge bg-info text-dark">${g.precisionPct ?? 100}% precisión</span>
            ${g.scoreLive ? `<span class="badge bg-primary">${g.scoreLive} pts</span>` : ''}
            ${g.xpGanada ? `<span class="badge bg-warning text-dark">+${g.xpGanada} XP</span>` : ''}
          </div>
        </div>
        <div class="card-body p-2">
          ${movesHtml}
        </div>
      </div>
    `;
  }).join('');

  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-whoiswho-detalle')).show();
};

async function loadOcaSqlClassStats() {
  const tbody = document.getElementById('oca-stats-tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin"></i> Cargando estadísticas de La Oca SQL...</td></tr>';

  try {
    const q = fb.query(fb.collection(db, 'partidas_oca_sql'), fb.where('claseId', '==', claseId));
    const snap = await fb.getDocs(q);
    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));

    const byStudent = new Map();
    items.forEach(g => {
      if (!byStudent.has(g.uid)) {
        byStudent.set(g.uid, { uid: g.uid, nombre: g.nombreAlumno || g.email, email: g.email || '', games: [] });
      }
      byStudent.get(g.uid).games.push(g);
    });

    const wonAll = items.filter(g => g.victoria);
    const totalConsultas = items.reduce((a, g) => a + Number(g.consultasResueltas || 0), 0);
    const avgPrecision = items.length
      ? Math.round(items.reduce((a, g) => a + Number(g.precision ?? 100), 0) / items.length) + '%'
      : '—';

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('oca-kpi-ganadas', wonAll.length);
    setTxt('oca-kpi-alumnos', byStudent.size);
    setTxt('oca-kpi-consultas', totalConsultas);
    setTxt('oca-kpi-precision', avgPrecision);

    if (byStudent.size === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">Ningún alumno ha completado todavía una partida de La Oca SQL en esta clase.</td></tr>';
      return;
    }

    const rows = Array.from(byStudent.values()).map(st => {
      const won = st.games.filter(g => g.victoria);
      const bestRolls = won.length ? Math.min(...won.map(g => Number(g.tiradas || 999))) : null;
      const solved = st.games.reduce((a, g) => a + Number(g.consultasResueltas || 0), 0);
      const fails = st.games.reduce((a, g) => a + Number(g.fallos || 0), 0);
      const avgPrec = st.games.length
        ? Math.round(st.games.reduce((a, g) => a + Number(g.precision ?? 100), 0) / st.games.length)
        : 100;
      return { ...st, wins: won.length, bestRolls, solved, fails, avgPrec };
    }).sort((a, b) => b.wins - a.wins || (a.bestRolls ?? 999) - (b.bestRolls ?? 999));

    tbody.innerHTML = rows.map(r => {
      const uObj = { uid: r.uid, ...(window._claseAlumnosMap?.[r.uid] || {}), nombre: r.nombre, email: r.email };
      return `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-2">
            ${getUserAvatarImgHtml(uObj, 30)}
            <div>
              <div class="fw-semibold">${escapeHtmlAdmin(r.nombre)}</div>
              <div class="small text-muted">${escapeHtmlAdmin(r.email)}</div>
            </div>
          </div>
        </td>
        <td class="text-center"><span class="badge bg-success">${r.wins}</span></td>
        <td class="text-center text-warning fw-bold">${r.bestRolls ? `${r.bestRolls} tiradas` : '—'}</td>
        <td class="text-center text-info fw-bold">${r.solved}</td>
        <td class="text-center">${r.fails}</td>
        <td class="text-center"><span class="badge bg-primary">${r.avgPrec}%</span></td>
      </tr>
    `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-warning py-4 small">No se pudieron cargar las partidas de La Oca SQL (${escapeHtmlAdmin(err.message)}). Despliega las reglas actualizadas de <code>firestore.rules</code>.</td></tr>`;
  }
}

async function loadArchersNandClassStats() {
  const tbody = document.getElementById('nand-stats-tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin"></i> Cargando estadísticas de Archers of Nand...</td></tr>';

  try {
    const q = fb.query(fb.collection(db, 'partidas_archers_nand'), fb.where('claseId', '==', claseId));
    const snap = await fb.getDocs(q);
    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));

    const byStudent = new Map();
    items.forEach(g => {
      if (!byStudent.has(g.uid)) {
        byStudent.set(g.uid, { uid: g.uid, nombre: g.nombreAlumno || g.email, email: g.email || '', games: [] });
      }
      byStudent.get(g.uid).games.push(g);
    });

    const archersWins = items.filter(g => g.ganador === 'archers').length;
    const orcsWins = items.filter(g => g.ganador === 'orcs').length;

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('nand-kpi-partidas', items.length);
    setTxt('nand-kpi-alumnos', byStudent.size);
    setTxt('nand-kpi-archers', archersWins);
    setTxt('nand-kpi-orcs', orcsWins);

    if (byStudent.size === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">Ningún alumno ha jugado a Archers of Nand en esta clase todavía.</td></tr>';
      return;
    }

    const rows = Array.from(byStudent.values()).map(st => {
      const wins = st.games.filter(g => g.victoria).length;
      const onlineWins = st.games.filter(g => g.modo === 'online' && g.victoria).length;
      const xp = st.games.reduce((a, g) => a + Number(g.xpGanada || 0), 0);
      return { ...st, total: st.games.length, wins, onlineWins, xp };
    }).sort((a, b) => b.wins - a.wins || b.xp - a.xp);

    tbody.innerHTML = rows.map(r => {
      const uObj = { uid: r.uid, ...(window._claseAlumnosMap?.[r.uid] || {}), nombre: r.nombre, email: r.email };
      return `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-2">
            ${getUserAvatarImgHtml(uObj, 30)}
            <div>
              <div class="fw-semibold">${escapeHtmlAdmin(r.nombre)}</div>
              <div class="small text-muted">${escapeHtmlAdmin(r.email)}</div>
            </div>
          </div>
        </td>
        <td class="text-center">${r.total}</td>
        <td class="text-center"><span class="badge bg-success">${r.wins}</span></td>
        <td class="text-center text-warning fw-bold">${r.onlineWins}</td>
        <td class="text-center text-info fw-bold">+${r.xp} XP</td>
      </tr>
    `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center text-warning py-4 small">No se pudieron cargar las partidas de Archers of Nand (${escapeHtmlAdmin(err.message)}). Despliega las reglas actualizadas de <code>firestore.rules</code>.</td></tr>`;
  }
}

function escapeHtmlAdmin(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
