let currentUser = null;
let userDoc = null;
const urlParams = new URLSearchParams(window.location.search);
const uid = urlParams.get('uid');
const claseId = urlParams.get('claseId');
const _alumnoExamCache = {};

function escapeHtmlAlumno(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getOrderedExercisesForExam(tanda) {
  const allEx = window.EJERCICIOS || [];
  let bId = null, bd = null;
  if (tanda.tandaKey && tanda.tandaKey.includes(':')) {
    const parts = tanda.tandaKey.split(':');
    if (parts[0] !== 'bloque') {
      bId = parseInt(parts[0]);
      bd = parts[1].toLowerCase();
    }
  }
  if (bId === null && tanda.tandaId) {
    const m = tanda.tandaId.match(/Bloque\s*(\d+)\s*-\s*(.+)/i);
    if (m) {
      bId = parseInt(m[1]);
      bd = m[2].trim().toLowerCase();
    }
  }
  if (bId !== null && bd) {
    const list = allEx
      .filter(e => e.bloque_id == bId && (e.bd === bd || e.tanda === bd))
      .sort((a, b) => Number(a.id) - Number(b.id));
    if (list.length > 0) return list;
  }
  // Fallback: ordenar las claves guardadas numéricamente
  const keys = Object.keys(tanda.respuestas || {}).sort((a, b) => {
    const na = Number(a), nb = Number(b);
    if (!isNaN(na) && !isNaN(nb)) return na - nb;
    return String(a).localeCompare(String(b));
  });
  return keys.map(k => allEx.find(e => e.id == k) || { id: k, titulo: `Ejercicio #${k}`, enunciado: tanda.respuestas[k]?.enunciado || '', query_solucion: '', puntos: tanda.respuestas[k]?.puntosMax || 10 });
}

function getExerciseGrade10Alumno(r, ex) {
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

function normalizeRespuestasToBase10Alumno(rawRespuestas, orderedExercises) {
  const out = {};
  const src = rawRespuestas || {};
  orderedExercises.forEach(ex => {
    const key = String(ex.id);
    const prev = src[key] || src[ex.id];
    if (!prev) return;
    const g10 = getExerciseGrade10Alumno(prev, ex);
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

function buildExamDetailHtmlAlumno(tanda) {
  const orderedExercises = getOrderedExercisesForExam(tanda);
  if (orderedExercises.length === 0) {
    return '<div class="text-muted small mt-2">No hay respuestas registradas (tanda vacía o antigua).</div>';
  }
  const respuestas = tanda.respuestas || {};
  const examIdEsc = escapeHtmlAlumno(tanda.id);

  return `
    <div class="d-flex justify-content-between align-items-center mb-3 small text-info">
      <span><i class="fas fa-sort-numeric-down me-1"></i>Respuestas ordenadas canónicamente (1 a ${orderedExercises.length})</span>
      <span class="text-muted">Puedes reevaluar cualquier ejercicio sobre 10 directamente aquí</span>
    </div>
    ${orderedExercises.map((ex, orderIdx) => {
      const r = respuestas[String(ex.id)] || respuestas[ex.id] || null;
      const maxPts = 10;
      const pts = getExerciseGrade10Alumno(r, ex);
      const studentQuery = String(r?.query ?? r?.sql ?? '');
      const hasText = studentQuery.trim().length > 0;
      const isFull = pts >= maxPts;
      const isPartial = pts > 0 && pts < maxPts;
      const isManual = Boolean(r?.evaluacionManual);
      const autoOrig = r?.autoIsCorrect !== undefined ? Boolean(r.autoIsCorrect) : Boolean(r?.isCorrect);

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

      const ptsInputId = `alumno-reeval-pts-${tanda.id}-${ex.id}`;
      const commentInputId = `alumno-reeval-comment-${tanda.id}-${ex.id}`;

      return `
        <div class="card bg-black ${borderClass} mb-3">
          <div class="card-header bg-dark border-secondary d-flex flex-wrap justify-content-between align-items-center gap-2 py-2">
            <div>
              <span class="badge bg-primary me-1">Pregunta ${orderIdx + 1}</span>
              <span class="text-secondary small me-1">#${ex.id}</span>
              <strong class="text-light">${escapeHtmlAlumno(ex.titulo || '')}</strong>
              ${r?.ordenAlumno ? `<span class="badge bg-black border border-secondary text-secondary ms-1">Orden alumno: #${r.ordenAlumno}</span>` : ''}
            </div>
            <div class="d-flex align-items-center gap-1 flex-wrap">
              ${statusBadge}
              ${isManual ? `<span class="badge bg-info text-dark">Reevaluado (auto: ${autoOrig ? '✓' : '✗'})</span>` : ''}
              <span class="badge ${isFull ? 'bg-success' : (isPartial ? 'bg-warning text-dark' : 'bg-danger')}">${pts} / 10</span>
            </div>
          </div>
          <div class="card-body p-3">
            ${ex.enunciado ? `<div class="small text-light bg-secondary bg-opacity-10 border border-secondary border-opacity-25 rounded p-2 mb-3">${ex.enunciado}</div>` : ''}
            <div class="row g-3">
              <div class="col-md-6">
                <div class="h-100 rounded border ${hasText ? (isFull ? 'border-success' : 'border-warning') : 'border-secondary'} bg-dark">
                  <div class="px-3 py-1 border-bottom border-secondary small fw-bold text-warning">
                    <i class="fas fa-user-pen me-1"></i>Respuesta del alumno
                  </div>
                  <div class="p-2">
                    ${hasText
                      ? `<pre class="mb-0 text-light" style="font-family:monospace; font-size:0.82rem; white-space:pre-wrap; word-break:break-word;">${escapeHtmlAlumno(studentQuery)}</pre>`
                      : '<span class="text-muted fst-italic small">Sin respuesta.</span>'}
                    ${r?.errorSql ? `<div class="mt-2 pt-1 border-top border-secondary text-danger small" style="font-family:monospace; font-size:0.75rem;">${escapeHtmlAlumno(r.errorSql)}</div>` : ''}
                  </div>
                </div>
              </div>
              <div class="col-md-6">
                <div class="h-100 rounded border border-success border-opacity-50 bg-dark">
                  <div class="px-3 py-1 border-bottom border-secondary small fw-bold text-success">
                    <i class="fas fa-check-double me-1"></i>Respuesta esperada (Solución)
                  </div>
                  <div class="p-2">
                    <pre class="mb-0 text-success" style="font-family:monospace; font-size:0.82rem; white-space:pre-wrap; word-break:break-word;">${escapeHtmlAlumno(ex.query_solucion || 'Solución no disponible')}</pre>
                  </div>
                </div>
              </div>
            </div>
            <div class="mt-3 pt-2 border-top border-secondary d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div class="d-flex flex-wrap align-items-center gap-2">
                <button class="btn btn-sm ${isFull ? 'btn-success' : 'btn-outline-success'}" onclick="window._reevaluateAlumnoExam('${examIdEsc}', '${escapeHtmlAlumno(String(ex.id))}', 10, true)">
                  <i class="fas fa-check me-1"></i>Correcta (10)
                </button>
                <button class="btn btn-sm ${(!isFull && !isPartial) ? 'btn-danger' : 'btn-outline-danger'}" onclick="window._reevaluateAlumnoExam('${examIdEsc}', '${escapeHtmlAlumno(String(ex.id))}', 0, false)">
                  <i class="fas fa-times me-1"></i>Incorrecta (0)
                </button>
                <div class="input-group input-group-sm" style="width:185px;">
                  <span class="input-group-text bg-dark border-secondary text-secondary">Nota</span>
                  <input type="number" id="${ptsInputId}" class="form-control bg-dark text-light border-secondary text-center" min="0" max="10" step="0.5" value="${pts}">
                  <span class="input-group-text bg-dark border-secondary text-secondary">/ 10</span>
                  <button class="btn btn-outline-info" type="button" onclick="window._reevaluateAlumnoExam('${examIdEsc}', '${escapeHtmlAlumno(String(ex.id))}', parseFloat(document.getElementById('${ptsInputId}').value), null)">OK</button>
                </div>
                ${isManual ? `<button class="btn btn-sm btn-outline-secondary" onclick="window._restoreAlumnoExamAuto('${examIdEsc}', '${escapeHtmlAlumno(String(ex.id))}')"><i class="fas fa-undo me-1"></i>Auto</button>` : ''}
              </div>
              <div class="flex-grow-1" style="min-width:200px; max-width:380px;">
                <div class="input-group input-group-sm">
                  <input type="text" id="${commentInputId}" class="form-control bg-dark text-light border-secondary" placeholder="Comentario opcional..." value="${escapeHtmlAlumno(r?.comentarioDocente || '')}">
                  <button class="btn btn-outline-secondary" type="button" onclick="window._reevaluateAlumnoExam('${examIdEsc}', '${escapeHtmlAlumno(String(ex.id))}', parseFloat(document.getElementById('${ptsInputId}').value), null)" title="Guardar comentario y nota"><i class="fas fa-save"></i></button>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('')}
  `;
}

window._reevaluateAlumnoExam = async function(examDocId, exId, newPtsRaw, explicitIsCorrect) {
  const tanda = _alumnoExamCache[examDocId];
  if (!tanda) return;
  const orderedExercises = getOrderedExercisesForExam(tanda);
  const ex = orderedExercises.find(e => e.id == exId);
  if (!ex) return;

  const key = String(ex.id);
  const respuestas = normalizeRespuestasToBase10Alumno(tanda.respuestas, orderedExercises);
  const prev = respuestas[key] || (tanda.respuestas || {})[key] || (tanda.respuestas || {})[ex.id] || {};

  let newPts = Number(newPtsRaw);
  if (isNaN(newPts)) newPts = 0;
  newPts = Math.max(0, Math.min(10, Math.round(newPts * 100) / 100));

  const isCorrect = explicitIsCorrect !== null && explicitIsCorrect !== undefined
    ? Boolean(explicitIsCorrect)
    : (newPts >= 10);

  const commentInput = document.getElementById(`alumno-reeval-comment-${examDocId}-${ex.id}`);
  const comentarioDocente = commentInput ? commentInput.value.trim() : (prev.comentarioDocente || '');
  const autoIsCorrect = prev.autoIsCorrect !== undefined ? Boolean(prev.autoIsCorrect) : Boolean(prev.isCorrect);
  const oldTotal = Number(tanda.puntuacion || 0);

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

  let totalPts = 0, totalMax = 0;
  orderedExercises.forEach(item => {
    const r = respuestas[String(item.id)] || respuestas[item.id];
    totalMax += 10;
    totalPts += getExerciseGrade10Alumno(r, item);
  });
  totalPts = Math.round(totalPts * 100) / 100;

  try {
    const { db, doc, getDoc, updateDoc } = window._fb;
    await updateDoc(doc(db, 'usuarios', uid, 'examenes', examDocId), {
      respuestas,
      puntuacion: totalPts,
      puntosMaximos: totalMax,
      reevaluadoEn: new Date().toISOString()
    });

    if (tanda.puntosOtorgados === true) {
      const deltaPts = Math.round(totalPts - oldTotal);
      if (deltaPts !== 0) {
        const uSnap = await getDoc(doc(db, 'usuarios', uid));
        if (uSnap.exists()) {
          const nextTotal = Math.max(0, Number(uSnap.data().puntosTotal || 0) + deltaPts);
          await updateDoc(doc(db, 'usuarios', uid), { puntosTotal: nextTotal });
        }
      }
    }

    tanda.respuestas = respuestas;
    tanda.puntuacion = totalPts;
    tanda.puntosMaximos = totalMax;

    const detailBox = document.getElementById(`exam-detail-container-${examDocId}`);
    if (detailBox) detailBox.innerHTML = buildExamDetailHtmlAlumno(tanda);

    const notaBadge = document.getElementById(`exam-nota-badge-${examDocId}`);
    if (notaBadge) {
      const notaVal = totalMax > 0 ? (totalPts / totalMax) * 10 : 0;
      notaBadge.className = `badge bg-${notaVal >= 5 ? 'success' : 'danger'} fs-6`;
      notaBadge.textContent = `Nota: ${notaVal.toFixed(2)}`;
    }
  } catch (e) {
    console.error('Error guardando reevaluación:', e);
    alert('Error guardando reevaluación: ' + e.message);
  }
};

window._restoreAlumnoExamAuto = async function(examDocId, exId) {
  const tanda = _alumnoExamCache[examDocId];
  if (!tanda) return;
  const orderedExercises = getOrderedExercisesForExam(tanda);
  const ex = orderedExercises.find(e => e.id == exId);
  if (!ex) return;

  const key = String(ex.id);
  const respuestas = normalizeRespuestasToBase10Alumno(tanda.respuestas, orderedExercises);
  const prev = respuestas[key] || (tanda.respuestas || {})[key] || (tanda.respuestas || {})[ex.id] || {};
  const autoIsCorrect = prev.autoIsCorrect !== undefined ? Boolean(prev.autoIsCorrect) : false;
  const restoredPts = autoIsCorrect ? 10 : 0;
  const oldTotal = Number(tanda.puntuacion || 0);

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

  let totalPts = 0, totalMax = 0;
  orderedExercises.forEach(item => {
    const r = respuestas[String(item.id)] || respuestas[item.id];
    totalMax += 10;
    totalPts += getExerciseGrade10Alumno(r, item);
  });
  totalPts = Math.round(totalPts * 100) / 100;

  try {
    const { db, doc, getDoc, updateDoc } = window._fb;
    await updateDoc(doc(db, 'usuarios', uid, 'examenes', examDocId), {
      respuestas,
      puntuacion: totalPts,
      puntosMaximos: totalMax,
      reevaluadoEn: new Date().toISOString()
    });

    if (tanda.puntosOtorgados === true) {
      const deltaPts = Math.round(totalPts - oldTotal);
      if (deltaPts !== 0) {
        const uSnap = await getDoc(doc(db, 'usuarios', uid));
        if (uSnap.exists()) {
          const nextTotal = Math.max(0, Number(uSnap.data().puntosTotal || 0) + deltaPts);
          await updateDoc(doc(db, 'usuarios', uid), { puntosTotal: nextTotal });
        }
      }
    }

    tanda.respuestas = respuestas;
    tanda.puntuacion = totalPts;
    tanda.puntosMaximos = totalMax;

    const detailBox = document.getElementById(`exam-detail-container-${examDocId}`);
    if (detailBox) detailBox.innerHTML = buildExamDetailHtmlAlumno(tanda);

    const notaBadge = document.getElementById(`exam-nota-badge-${examDocId}`);
    if (notaBadge) {
      const notaVal = totalMax > 0 ? (totalPts / totalMax) * 10 : 0;
      notaBadge.className = `badge bg-${notaVal >= 5 ? 'success' : 'danger'} fs-6`;
      notaBadge.textContent = `Nota: ${notaVal.toFixed(2)}`;
    }
  } catch (e) {
    console.error('Error restaurando evaluación automática:', e);
    alert('Error restaurando evaluación automática: ' + e.message);
  }
};

document.addEventListener('DOMContentLoaded', async () => {
  if (!uid) {
    window.location.href = 'index.html';
    return;
  }
  
  if (!window.FIREBASE_CONFIG || window.FIREBASE_CONFIG.apiKey.includes('TU-API-KEY')) {
    document.body.innerHTML = '<h2>Firebase no configurado</h2>';
    return;
  }

  const { initializeApp }   = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js');
  const { getAuth, onAuthStateChanged, signOut } =
    await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js');
  const { getFirestore, doc, getDoc, setDoc, updateDoc, collection, query, where, getDocs } =
    await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');

  const firebaseApp = initializeApp(window.FIREBASE_CONFIG);
  const auth = getAuth(firebaseApp);
  const db   = getFirestore(firebaseApp);

  window._fb = { doc, getDoc, setDoc, updateDoc, collection, query, where, getDocs, signOut, auth, db };

  onAuthStateChanged(auth, async (user) => {
    if (user) {
      currentUser = user;
      const snap = await window._fb.getDoc(window._fb.doc(window._fb.db, 'usuarios', user.uid));
      if (snap.exists()) {
        userDoc = snap.data();
        if (userDoc.rol === 'admin' || userDoc.rol === 'docente') {
          if (typeof window.loadGlobalExercisesDB === 'function') {
            await window.loadGlobalExercisesDB(window._fb);
            const totalEl = document.getElementById('total-ex-count');
            if (totalEl) totalEl.textContent = (window.EJERCICIOS || []).length;
          }
          document.getElementById('admin-user-name').textContent = userDoc.nombre || 'Docente';
          document.getElementById('admin-user-email').textContent = userDoc.email;
          const adminAvatarEl = document.getElementById('admin-user-avatar');
          if (adminAvatarEl) {
            adminAvatarEl.setAttribute('data-self-avatar', '');
            adminAvatarEl.style.cursor = 'pointer';
            adminAvatarEl.title = 'Haz clic para personalizar tu avatar DiceBear';
            import('../../js/avatar-utils.js').then(async ({ initDiceBear, getUserAvatarUrl, openAvatarCustomizerModal }) => {
              await initDiceBear();
              adminAvatarEl.src = getUserAvatarUrl({ uid: user.uid, ...userDoc });
              adminAvatarEl.addEventListener('click', () => {
                openAvatarCustomizerModal({
                  user,
                  userDoc,
                  db: window._fb.db,
                  fb: window._fb,
                  onSaved: () => {
                    adminAvatarEl.src = getUserAvatarUrl({ uid: user.uid, ...userDoc });
                  }
                });
              });
            }).catch(() => {});
          }
          
          document.getElementById('admin-app').classList.add('visible');
          loadAlumno();
          
          document.getElementById('btn-admin-logout').addEventListener('click', async () => {
            await window._fb.signOut(window._fb.auth);
            window.location.href = 'index.html';
          });
          return;
        }
      }
    }
    window.location.href = 'index.html';
  });
});

async function loadAlumno() {
  const { doc, getDoc, setDoc, collection, getDocs, query, where } = window._fb;
  const { db } = window._fb;

  const btnVolver = document.getElementById('btn-volver-clase');
  if (claseId) {
    btnVolver.href = `clase.html?id=${claseId}`;
  } else {
    btnVolver.href = `index.html`;
  }
  
  // Note: we can't use onclick with href if we want standard behavior, or we remove onclick if href exists.
  // We used an anchor in the HTML? No, btnVolver is a button in the HTML.
  // Wait, in admin/index.html it was <button id="btn-volver-clase">. We'll set an onclick.
  btnVolver.onclick = () => {
    window.location.href = claseId ? `clase.html?id=${claseId}` : 'index.html';
  };

  try {
    const userSnap = await getDoc(doc(db, 'usuarios', uid));
    if (!userSnap.exists()) {
      showAdminToast('❌', 'Usuario no encontrado', 'error');
      setTimeout(() => window.location.href = 'index.html', 1500);
      return;
    }
    const userData = userSnap.data();

    document.getElementById('alumno-detalle-nombre').textContent = userData.nombre || userData.email;
    const avatarDetEl = document.getElementById('alumno-detalle-avatar');
    if (avatarDetEl) {
      import('../../js/avatar-utils.js').then(async ({ initDiceBear, getUserAvatarUrl }) => {
        await initDiceBear();
        avatarDetEl.src = getUserAvatarUrl({ uid, ...userData });
        avatarDetEl.style.display = 'inline-block';
      }).catch(() => {});
    }
    document.getElementById('alumno-detalle-email').textContent  = userData.email;
    document.getElementById('alumno-detalle-puntos').textContent = `⭐ ${userData.puntosTotal || 0}`;
    document.getElementById('alumno-detalle-ejercicios').textContent = userData.ejerciciosOK || 0;
    
    if (typeof renderMedalleroAlumno === 'function') {
      renderMedalleroAlumno(userData);
    }

    const exsSnap = await getDocs(collection(db, 'usuarios', uid, 'ejercicios'));
    const exDataMap = {};
    exsSnap.forEach(d => {
      const data = d.data();
      exDataMap[data.ejercicioId] = data;
    });

    const intentosSnap = await getDocs(query(collection(db, 'intentos'), where('uid', '==', uid)));
    
    const intentosPorEx = {};
    intentosSnap.forEach(d => {
      const data = d.data();
      if (!intentosPorEx[data.ejercicioId]) intentosPorEx[data.ejercicioId] = [];
      intentosPorEx[data.ejercicioId].push(data);
    });

    Object.keys(intentosPorEx).forEach(exId => {
      intentosPorEx[exId].sort((a, b) => {
        const timeA = a.timestamp?.toMillis ? a.timestamp.toMillis() : 0;
        const timeB = b.timestamp?.toMillis ? b.timestamp.toMillis() : 0;
        return timeB - timeA;
      });
    });

    // Calcular notas por bloque
    const ptsPorBloque = {};
    window.BLOQUES?.forEach(b => {
      let maxPts = 0;
      window.EJERCICIOS?.forEach(e => {
        if (e.bloque_id == b.id) maxPts += (e.puntos || 10);
      });
      ptsPorBloque[b.id] = { conseguidos: 0, max: maxPts, nombre: b.nombre };
    });

    Object.keys(exDataMap).forEach(exId => {
      const exMeta = exDataMap[exId];
      const exData = window.EJERCICIOS.find(e => e.id == exId);
      if (exData && ptsPorBloque[exData.bloque_id]) {
        ptsPorBloque[exData.bloque_id].conseguidos += (exMeta.puntoObtenido || 0);
      }
    });

    // Renderizar notas por bloque
    const gradesContainer = document.getElementById('notas-bloques-container');
    if (gradesContainer && window.BLOQUES) {
      let gradesHtml = '<h5 class="text-warning mb-3"><i class="fas fa-chart-pie me-2"></i>Notas por Bloque (SQL)</h5><div class="row g-2">';
      window.BLOQUES.forEach(b => {
        const stats = ptsPorBloque[b.id];
        if (!stats || stats.max === 0) return;
        const nota = stats.max > 0 ? ((stats.conseguidos / stats.max) * 10).toFixed(1) : '0.0';
        gradesHtml += `
          <div class="col-md-6 col-lg-3">
            <div class="bg-dark border border-secondary rounded p-3 text-center h-100">
              <div class="small text-muted mb-1 text-truncate" title="${b.nombre}">${b.nombre}</div>
              <div class="fs-4 fw-bold text-${nota >= 5 ? 'success' : 'danger'}">${nota}</div>
              <div class="small text-secondary mt-1">${stats.conseguidos} / ${stats.max} pts</div>
            </div>
          </div>
        `;
      });
      gradesHtml += '</div>';
      gradesContainer.innerHTML = gradesHtml;
    }

    
    // Cargar Intentos de Tandas (Exámenes e Historial de Prácticas)
    const [tandasSnap, historialSnap] = await Promise.all([
      getDocs(query(collection(db, 'usuarios', uid, 'examenes'))),
      getDocs(query(collection(db, 'usuarios', uid, 'tandas_historial'))).catch(() => ({ empty: true, forEach: () => {} }))
    ]);
    const accordionTandas = document.getElementById('accordion-tandas');
    accordionTandas.innerHTML = '';

    const allAttempts = [];

    // 1. Procesar exámenes y prácticas guardadas en la subcolección 'examenes'
    const seenIds = new Set();
    if (!tandasSnap.empty) {
      const examDocs = [];
      tandasSnap.forEach(d => {
        const data = d.data();
        const isPractica = data.modo === 'practica' || data.tipoRegistro === 'practica' || d.id.startsWith('practica_');
        seenIds.add(d.id);
        examDocs.push({
          id: d.id,
          ...data,
          tipoRegistro: isPractica ? 'practica' : 'examen'
        });
      });
      // Ordenar asc para numerar intentos
      examDocs.sort((a,b) => (a.fecha || '').localeCompare(b.fecha || ''));
      const counts = {};
      examDocs.forEach(e => {
        const key = e.tandaId || 'Tanda';
        counts[key] = (counts[key] || 0) + 1;
        e.attemptNum = counts[key];
      });
      examDocs.forEach(e => {
        e.totalAttempts = counts[e.tandaId || 'Tanda'];
        allAttempts.push(e);
      });
    }

    // 2. Procesar historial de prácticas reiniciadas (si tandas_historial fue usado)
    if (historialSnap && !historialSnap.empty) {
      const histDocs = [];
      historialSnap.forEach(d => {
        if (!seenIds.has(d.id)) {
          seenIds.add(d.id);
          histDocs.push({ id: d.id, ...d.data(), tipoRegistro: 'practica' });
        }
      });
      histDocs.sort((a,b) => (a.fecha || '').localeCompare(b.fecha || ''));
      const counts = {};
      histDocs.forEach(h => {
        const key = h.tandaId || 'Tanda';
        counts[key] = (counts[key] || 0) + 1;
        h.attemptNum = counts[key];
      });
      histDocs.forEach(h => {
        h.totalAttempts = counts[h.tandaId || 'Tanda'];
        allAttempts.push(h);
      });
    }

    if (allAttempts.length === 0) {
      accordionTandas.innerHTML = '<div class="alert bg-dark text-muted border-secondary text-center">No hay intentos de tandas registrados.</div>';
    } else {
      allAttempts.sort((a,b) => (b.fecha || '').localeCompare(a.fecha || '')); // sort desc

      allAttempts.forEach((tanda, i) => {
        const idCol = `tanda-col-${i}`;
        const fecha = tanda.fecha ? new Date(tanda.fecha).toLocaleString('es-ES') : 'Desconocida';
        const isExam = tanda.tipoRegistro === 'examen';

        let badgeTipo = isExam
          ? '<span class="badge bg-danger me-2">EXAMEN</span>'
          : '<span class="badge bg-success me-2">PRÁCTICA</span>';
        let badgeIntento = tanda.totalAttempts > 1
          ? `<span class="badge bg-secondary me-2">Intento ${tanda.attemptNum}/${tanda.totalAttempts}</span>`
          : '';

        let badgeNota = '';
        if (isExam) {
          _alumnoExamCache[tanda.id] = tanda;
          const notaVal = tanda.puntosMaximos > 0 ? ((tanda.puntuacion / tanda.puntosMaximos) * 10) : (Number(tanda.puntuacion) || 0);
          const color = notaVal >= 5 ? 'success' : 'danger';
          badgeNota = `<span class="badge bg-${color} fs-6" id="exam-nota-badge-${escapeHtmlAlumno(tanda.id)}">Nota: ${notaVal.toFixed(2)}</span>`;
        } else {
          badgeNota = `<span class="badge bg-info text-dark fs-6">${tanda.completados || 0}/${tanda.total || 0} completados</span>`;
        }

        let detalleHtml = '';
        if (isExam) {
          detalleHtml = `<div id="exam-detail-container-${escapeHtmlAlumno(tanda.id)}">${buildExamDetailHtmlAlumno(tanda)}</div>`;
        } else {
          // Práctica historial
          if (tanda.ejercicios && tanda.ejercicios.length > 0) {
            detalleHtml = `<div class="small text-muted mb-2">Instantánea guardada al reiniciar la tanda:</div>
            <table class="table table-dark table-sm mt-2">
              <thead><tr><th>Ejercicio</th><th>Estado</th><th>Query Alumno</th></tr></thead>
              <tbody>
                ${tanda.ejercicios.map(e => `
                  <tr>
                    <td>#${e.id} - ${e.titulo || ''}</td>
                    <td>${e.superado ? '<span class="text-success"><i class="fas fa-check"></i> Superado</span>' : '<span class="text-secondary"><i class="far fa-circle"></i> Pendiente</span>'}</td>
                    <td><code class="text-muted small">${e.respuesta_sql ? e.respuesta_sql.substring(0,80) + (e.respuesta_sql.length>80?'...':'') : '—'}</code></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>`;
          } else {
            detalleHtml = '<div class="text-muted small mt-2">Intento de práctica guardado.</div>';
          }
        }

        accordionTandas.innerHTML += `
          <div class="accordion-item bg-dark border-secondary mb-2 rounded">
            <h2 class="accordion-header">
              <button class="accordion-button collapsed bg-dark text-light border-0 rounded shadow-none" type="button" data-bs-toggle="collapse" data-bs-target="#${idCol}">
                <div class="d-flex align-items-center w-100 me-3">
                  ${badgeTipo}
                  ${badgeIntento}
                  <span class="fw-bold me-auto">${tanda.tandaId || 'Tanda'}</span>
                  <span class="text-muted small me-3">${fecha}</span>
                  ${badgeNota}
                </div>
              </button>
            </h2>
            <div id="${idCol}" class="accordion-collapse collapse" data-bs-parent="#accordion-tandas">
              <div class="accordion-body p-3 border-top border-secondary">
                ${tanda.cerradoAutomatico ? `<div class="alert alert-danger py-1 px-2 small mb-2"><i class="fas fa-shield-alt me-1"></i>${tanda.motivoCierre || 'Examen auto-cerrado por cambio de ventana.'}</div>` : ''}
                ${detalleHtml}
              </div>
            </div>
          </div>
        `;
      });
    }

    const accordion = document.getElementById('accordion-intentos');
    accordion.innerHTML = '';

    // Reunir todos los IDs de ejercicios (tanto superados como solo intentados)
    const allExIds = new Set([...Object.keys(exDataMap), ...Object.keys(intentosPorEx)]);
    
    if (allExIds.size === 0) {
      accordion.innerHTML = '<div class="alert bg-dark text-muted border-secondary text-center">Este alumno aún no ha intentado ningún ejercicio.</div>';
      return;
    }

    // Sort by exercise ID string (or numeric if possible)
    const sortedExIds = Array.from(allExIds).sort((a,b) => {
      const numA = parseInt(a);
      const numB = parseInt(b);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return a.localeCompare(b);
    });

    sortedExIds.forEach((exId) => {
      if (exId === "undefined" || exId === "null" || !exId) return;
      
      const exMeta = exDataMap[exId];
      const intentos = intentosPorEx[exId] || [];
      const isSuperado = exMeta?.superado || false;
      
      const headerClass = isSuperado ? 'text-success' : 'text-warning';
      const headerIcon = isSuperado ? '✅' : '⏳';
      
      let baseEx = window.EJERCICIOS?.find(e => e.id == exId);
      let expectedSolution = 'Solución no disponible';
      let expectedTitle = exMeta?.titulo || baseEx?.enunciado || 'Ejercicio ' + exId;
      if (baseEx && window.getVariationForStudent) {
        baseEx = window.getVariationForStudent(baseEx, uid);
        expectedSolution = baseEx.query_solucion;
        // Optionally show the student's variation title
      }

      const accordionItem = document.createElement('div');
      accordionItem.className = 'accordion-item bg-dark border-secondary mb-2 rounded';
      accordionItem.innerHTML = `
        <h2 class="accordion-header" id="heading-${exId}">
          <button class="accordion-button collapsed bg-dark text-light border-0 rounded shadow-none" type="button" data-bs-toggle="collapse" data-bs-target="#collapse-${exId}">
            <div class="d-flex align-items-center w-100 me-3">
              <span class="badge bg-secondary me-2">#${exId}</span>
              <span class="${headerClass} fw-bold me-auto">${headerIcon} ${expectedTitle}</span>
              <span class="text-muted small me-3">${intentos.length} intentos</span>
              <span class="badge ${isSuperado ? 'bg-success' : 'bg-secondary'} me-3">Pts: ${exMeta?.puntoObtenido || 0}</span>
              <button class="btn btn-sm btn-outline-danger ms-2 reset-btn" onclick="resetearEjercicio('${uid}', '${exId}', ${exMeta?.puntoObtenido || 0}); event.stopPropagation();" title="Borrar intentos y resetear estado">
                <i class="fas fa-undo-alt"></i> Reset
              </button>
            </div>
          </button>
        </h2>
        <div id="collapse-${exId}" class="accordion-collapse collapse" data-bs-parent="#accordion-intentos">
          <div class="accordion-body p-0 border-top border-secondary">
            <div class="bg-dark p-3 border-bottom border-secondary">
              <div class="text-success small fw-bold mb-2"><i class="fas fa-check-circle me-1"></i>Solución del sistema (variación asignada):</div>
              <pre class="bg-black p-2 rounded border border-secondary text-success mb-0" style="font-size:0.85rem;white-space:pre-wrap;word-break:break-all;">${expectedSolution}</pre>
            </div>
            ${intentos.length === 0 ? '<div class="p-3 text-muted small">No hay registro detallado de intentos.</div>' : ''}
            <div class="list-group list-group-flush rounded-bottom">
              ${intentos.map((intento, i) => {
                const date = intento.timestamp?.toDate ? intento.timestamp.toDate().toLocaleString('es-ES') : 'Fecha desconocida';
                let successBadge = intento.success 
                  ? '<span class="badge bg-success">✅ Éxito</span>' 
                  : '<span class="badge bg-danger">❌ Fallo</span>';
                
                let reasonHtml = '';
                if (!intento.success && intento.reason) {
                  reasonHtml = `<div class="text-danger small mt-2 bg-danger bg-opacity-10 p-2 rounded"><i class="fas fa-exclamation-triangle me-1"></i>${intento.reason}</div>`;
                }

                let hintBadge = '';
                if (intento.reason === 'requested_hint') {
                  hintBadge = '<span class="badge bg-info text-dark ms-2"><i class="fas fa-lightbulb"></i> Pidió pista</span>';
                  successBadge = ''; 
                  reasonHtml = '';
                }

                return `
                  <div class="list-group-item bg-dark border-secondary p-3">
                    <div class="d-flex justify-content-between align-items-center mb-2">
                      <div>
                        <span class="text-muted small fw-bold">Intento ${intentos.length - i}</span>
                        <span class="text-secondary small ms-2">${date}</span>
                      </div>
                      <div>
                        ${successBadge}
                        ${hintBadge}
                      </div>
                    </div>
                    <div class="bg-black p-2 rounded border border-secondary" style="font-family:monospace;font-size:0.85rem;color:#a78bfa;white-space:pre-wrap;word-break:break-all;">${intento.query || '—'}</div>
                    ${reasonHtml}
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      `;
      accordion.appendChild(accordionItem);
    });

  } catch (e) {
    document.getElementById('accordion-intentos').innerHTML = `<div class="alert alert-danger">${e.message}</div>`;
  }
}

function showAdminToast(icon, msg, type = 'info') {
  const colors = { success:'#10b981', error:'#ef4444', warning:'#f59e0b', info:'#4f8ef7' };
  const toast = document.createElement('div');
  toast.style.cssText = `
    position:fixed; bottom:1.5rem; right:1.5rem; z-index:9999;
    background:rgba(15,23,42,0.95); border:1px solid ${colors[type]}44;
    border-radius:10px; padding:0.75rem 1.25rem;
    display:flex; align-items:center; gap:10px;
    backdrop-filter:blur(12px); box-shadow:0 8px 30px rgba(0,0,0,0.4);
    font-family:Inter,sans-serif; color:#f1f5f9;
    font-size:0.85rem; min-width:220px;
    animation: slideIn 0.3s ease-out;
  `;
  toast.innerHTML = `<span style="font-size:1.1rem">${icon}</span><span>${msg}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => { toast.style.opacity='0'; toast.style.transition='opacity 0.3s'; setTimeout(() => toast.remove(), 300); }, 3500);
}

window.resetearEjercicio = async function(alumnoUid, exId, puntosARestar) {
  if (!confirm(`¿Estás seguro de resetear el ejercicio #${exId} para este alumno? Perderá los puntos y se borrarán todos sus intentos.`)) return;

  const { doc, deleteDoc, collection, query, where, getDocs, updateDoc, increment } = window._fb;
  const { db } = window._fb;

  try {
    showAdminToast('⏳', 'Borrando intentos...', 'info');

    // 1. Borrar documento de progreso del ejercicio
    await deleteDoc(doc(db, 'usuarios', alumnoUid, 'ejercicios', String(exId)));

    // 2. Borrar todos los intentos de la colección global `intentos`
    const intentosSnap = await getDocs(query(collection(db, 'intentos'), where('uid', '==', alumnoUid), where('ejercicioId', '==', exId)));
    const batch = [];
    intentosSnap.forEach(d => {
      batch.push(deleteDoc(d.ref));
    });
    await Promise.all(batch);

    // 3. Restar puntos y ejercicios completados del total del usuario
    if (puntosARestar > 0) {
      await updateDoc(doc(db, 'usuarios', alumnoUid), {
        puntosTotal: increment(-puntosARestar),
        ejerciciosOK: increment(-1)
      });
    }

    showAdminToast('✅', 'Ejercicio reseteado correctamente', 'success');
    loadAlumno(); // Recargar la vista
  } catch (e) {
    console.error(e);
    showAdminToast('❌', 'Error al resetear: ' + e.message, 'error');
  }
};

// --- LÓGICA DEL MEDALLERO EN ALUMNO ---
function renderMedalleroAlumno(alumno) {
  const container = document.getElementById('alumno-detalle-medals-list');
  const countBadge = document.getElementById('alumno-detalle-medals-count');
  if (!container) return;
  
  const userLogros = alumno.logros || [];
  const catalogo = window.MEDALLAS_CATALOGO || [];
  
  if (catalogo.length === 0) {
    container.innerHTML = '<div class="text-muted">No hay medallas en el sistema.</div>';
    return;
  }

  const unlockedIds = new Set(userLogros.map(l => l.id));
  if(countBadge) countBadge.textContent = `${unlockedIds.size} / ${catalogo.length}`;

  container.innerHTML = catalogo.map(m => {
    const isUnlocked = unlockedIds.has(m.id);
    const lockedClass = isUnlocked ? '' : 'opacity-50 grayscale';
    const borderClass = isUnlocked ? 'border-warning shadow-sm' : 'border-secondary';
    const bgClass = isUnlocked ? 'bg-dark text-warning' : 'bg-transparent text-secondary';
    const typeBadge = m.public ? '' : '<i class="fas fa-eye-slash text-danger" title="Oculta" style="font-size:0.6rem; position:absolute; top:4px; right:4px;"></i>';
    
    return `
      <div class="border rounded p-2 text-center position-relative ${borderClass} ${bgClass} ${lockedClass}" style="width:110px; transition:all 0.2s" title="${m.desc}">
        ${typeBadge}
        <div class="fs-2 mb-1" style="${isUnlocked ? '' : 'filter: grayscale(1);'}">${m.icon}</div>
        <div class="small fw-bold lh-sm" style="font-size:0.7rem">${m.name}</div>
      </div>
    `;
  }).join('');
}
