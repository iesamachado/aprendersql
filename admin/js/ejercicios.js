import { initAdminPage, showAdminToast, getBadgeForDB } from './shared.js';
import { GAME_BANKS_CATALOG, loadGameBankMeta, invalidateGameBankCache } from '../../js/game-bank-loader.js';
import { 
  registerCustomFunctions, 
  adaptSqlScriptForSqlite, 
  adaptSqlForSqlite, 
  compareResults,
  isDCLQuery,
  validateDCL,
  DCL_CMD_LABELS
} from '../../js/sql-engine-utils.js?v=11';


const { db, user, userDoc, fb } = await initAdminPage();
const isAdmin = userDoc.rol === 'admin';

// Zona admin
if (isAdmin) {
  document.getElementById('propuestas-section').style.display = 'block';
  document.getElementById('cloud-bank-panel').style.display = 'block';
  setupCloudBankControls();
  loadPropuestasAdmin();
}

document.getElementById('btn-reload-cloud')?.addEventListener('click', async () => {
  const btn = document.getElementById('btn-reload-cloud');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Recargando...'; }
  try {
    if (window.invalidateExercisesCache) window.invalidateExercisesCache();
    invalidateGameBankCache();
    if (window.loadGlobalExercisesDB) await window.loadGlobalExercisesDB(fb, { forceRefresh: true });
    await updateCloudBankBadge({ forceRefresh: true });
    loadEjerciciosAdmin();
    showAdminToast('☁️', `Catálogo recargado (${window.EJERCICIOS.length} ejercicios)`, 'success');
  } catch (e) {
    showAdminToast('❌', 'Error recargando Firebase: ' + e.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-sync-alt me-1"></i> Recargar Firebase'; }
  }
});

updateCloudBankBadge();
loadEjerciciosAdmin();

// ── Gestión del Banco en Firebase (solo Admin) ───────────────
function getPackKey(ex) {
  return String(ex?.bd || 'otros').trim().toLowerCase() || 'otros';
}

async function updateCloudBankBadge({ forceRefresh = false } = {}) {
  const badge = document.getElementById('cloud-bank-badge');
  const desc = document.getElementById('cloud-bank-desc');
  const gamesWrap = document.getElementById('cloud-games-status');
  if (!badge) return;
  const count = (window.EJERCICIOS || []).length;
  const src = window._ejerciciosSource || 'empty';
  if (count > 0 && (src === 'packs' || src === 'packs-cache')) {
    const packsSet = new Set(window.EJERCICIOS.map(getPackKey));
    badge.className = 'badge bg-success';
    badge.textContent = `✅ ${count} ejercicios clase (${packsSet.size} packs)`;
    if (desc) desc.innerHTML = 'Ejercicios de clase en <code>banco_ejercicios_packs</code> y bancos de juegos en <code>banco_juegos</code> (0 soluciones en el repositorio público).';
  } else if (count > 0 && src === 'legacy') {
    badge.className = 'badge bg-warning text-dark';
    badge.textContent = `⚠️ ${count} ejercicios (colección legacy)`;
    if (desc) desc.innerHTML = 'Cargado desde <code>banco_ejercicios</code>. Sube <code>datos_privados/banco_completo_aprendersql.json</code> para migrar a packs optimizados y juegos.';
  } else {
    badge.className = 'badge bg-danger';
    badge.textContent = '⚠️ Banco vacío en Firebase';
    if (desc) desc.innerHTML = 'Sube tu archivo privado <code>datos_privados/banco_completo_aprendersql.json</code> (o los backups individuales) para poblar Firestore en 1 clic.';
  }

  if (gamesWrap && isAdmin) {
    try {
      const meta = await loadGameBankMeta(fb, { forceRefresh });
      const counts = meta?.counts || {};
      gamesWrap.innerHTML = GAME_BANKS_CATALOG.map(g => {
        const n = Number(counts[g.id] || 0);
        const ok = n > 0;
        return `<span class="badge ${ok ? 'bg-success bg-opacity-75' : 'bg-secondary bg-opacity-50 text-warning border border-warning'}" style="font-size:0.72rem" title="${g.label}">
          ${g.icon} ${g.label.split(':')[0]}: ${ok ? `${n} ${g.unit}` : 'pendiente'}
        </span>`;
      }).join('');
    } catch (_) {}
  }
}

async function uploadExerciseListToPacks(list, onProgress) {
  const grouped = {};
  for (const ex of list) {
    const key = getPackKey(ex);
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(ex);
  }
  const entries = Object.entries(grouped);
  const totalPacks = entries.length;
  for (let i = 0; i < totalPacks; i++) {
    const [packId, items] = entries[i];
    items.sort((a, b) => Number(a.id) - Number(b.id));
    if (onProgress) onProgress(i, totalPacks, packId, items.length);
    await fb.setDoc(fb.doc(db, 'banco_ejercicios_packs', packId), {
      bd: packId,
      count: items.length,
      updatedAt: fb.serverTimestamp(),
      updatedBy: user.email || user.uid,
      ejercicios: items
    });
  }
  const newVersion = Date.now();
  await fb.setDoc(fb.doc(db, 'banco_ejercicios_packs', '_meta'), {
    version: newVersion,
    total: list.length,
    packsCount: totalPacks,
    packs: entries.map(([k]) => k),
    updatedAt: fb.serverTimestamp(),
    updatedBy: user.email || user.uid
  });
  if (onProgress) onProgress(totalPacks, totalPacks, '_meta', list.length);
  if (window.invalidateExercisesCache) window.invalidateExercisesCache();
  return { total: list.length, packsCount: totalPacks, version: newVersion };
}

async function uploadGamesToFirestore(juegosMap, onProgress) {
  const entries = Object.entries(juegosMap).filter(([k, v]) => v && v.data !== undefined);
  const totalGames = entries.length;
  const nowVersion = Date.now();
  const existingMeta = await loadGameBankMeta(fb, { forceRefresh: true }).catch(() => null);
  const versions = { ...(existingMeta?.versions || {}) };
  const counts = { ...(existingMeta?.counts || {}) };

  for (let i = 0; i < totalGames; i++) {
    const [gameId, entry] = entries[i];
    const count = Number(entry.count || (Array.isArray(entry.data) ? entry.data.length : Object.keys(entry.data || {}).length));
    if (onProgress) onProgress(i, totalGames, entry.label || gameId, count);
    await fb.setDoc(fb.doc(db, 'banco_juegos', gameId), {
      gameId,
      label: entry.label || gameId,
      count,
      version: nowVersion,
      updatedAt: fb.serverTimestamp(),
      updatedBy: user.email || user.uid,
      // Serializado como JSON string porque Firestore no permite arrays anidados (ej. rows: [[...]])
      dataJson: JSON.stringify(entry.data)
    });
    versions[gameId] = nowVersion;
    counts[gameId] = count;
  }

  await fb.setDoc(fb.doc(db, 'banco_juegos', '_meta'), {
    version: nowVersion,
    versions,
    counts,
    updatedAt: fb.serverTimestamp(),
    updatedBy: user.email || user.uid
  }, { merge: true });

  if (onProgress) onProgress(totalGames, totalGames, '_meta', totalGames);
  invalidateGameBankCache();
  return { gamesCount: totalGames, version: nowVersion };
}

async function persistSingleExercisePack(ex) {
  const packId = getPackKey(ex);
  const packItems = (window.EJERCICIOS || [])
    .filter(e => getPackKey(e) === packId)
    .sort((a, b) => Number(a.id) - Number(b.id));
  await fb.setDoc(fb.doc(db, 'banco_ejercicios_packs', packId), {
    bd: packId,
    count: packItems.length,
    updatedAt: fb.serverTimestamp(),
    updatedBy: user.email || user.uid,
    ejercicios: packItems
  });
  await fb.setDoc(fb.doc(db, 'banco_ejercicios_packs', '_meta'), {
    version: Date.now(),
    total: (window.EJERCICIOS || []).length,
    updatedAt: fb.serverTimestamp(),
    updatedBy: user.email || user.uid
  }, { merge: true });
  if (window.invalidateExercisesCache) window.invalidateExercisesCache();
}

function setupCloudBankControls() {
  const fileInput = document.getElementById('input-import-exercises-json');
  const btnImport = document.getElementById('btn-import-exercises-json');
  const btnExport = document.getElementById('btn-export-exercises-json');
  const progWrap  = document.getElementById('cloud-upload-progress-wrap');
  const progBar   = document.getElementById('cloud-upload-bar');
  const progStat  = document.getElementById('cloud-upload-status');
  const progPct   = document.getElementById('cloud-upload-pct');

  btnImport?.addEventListener('click', () => fileInput?.click());

  fileInput?.addEventListener('change', async (ev) => {
    const file = ev.target.files?.[0];
    fileInput.value = '';
    if (!file) return;

    let parsed;
    try {
      const text = await file.text();
      parsed = JSON.parse(text);
    } catch (e) {
      showAdminToast('❌', 'Archivo JSON inválido: ' + e.message, 'error');
      return;
    }

    // Detectar automáticamente formato:
    // 1) Master bundle { ejercicios: [...], juegos: {...} }
    // 2) Solo ejercicios [...]
    // 3) Solo juegos { oca_sql: { data: ... }, ... }
    let exList = null;
    let juegosMap = null;

    if (Array.isArray(parsed)) {
      if (!parsed.length || parsed[0].id === undefined || !parsed[0].query_solucion) {
        showAdminToast('❌', 'El array JSON debe contener ejercicios con id, enunciado y query_solucion.', 'error');
        return;
      }
      exList = parsed;
    } else if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.ejercicios) && parsed.ejercicios.length) {
        exList = parsed.ejercicios;
      }
      if (parsed.juegos && typeof parsed.juegos === 'object') {
        juegosMap = parsed.juegos;
      } else if (!exList) {
        const knownIds = new Set(GAME_BANKS_CATALOG.map(g => g.id));
        const hasGames = Object.keys(parsed).some(k => knownIds.has(k) && parsed[k]?.data !== undefined);
        if (hasGames) juegosMap = parsed;
      }
    }

    if (!exList && !juegosMap) {
      showAdminToast('❌', 'Formato no reconocido. Usa banco_completo_aprendersql.json, banco_ejercicios_backup.json o banco_juegos_backup.json.', 'error');
      return;
    }

    const summaryParts = [];
    const exPacksCount = exList ? new Set(exList.map(getPackKey)).size : 0;
    const gameEntriesCount = juegosMap ? Object.keys(juegosMap).filter(k => juegosMap[k]?.data !== undefined).length : 0;
    if (exList) summaryParts.push(`• ${exList.length} ejercicios de clase (${exPacksCount} packs)`);
    if (gameEntriesCount) summaryParts.push(`• ${gameEntriesCount} juegos SQL en banco_juegos`);

    if (!confirm(`¿Subir a Firebase Firestore?\n\n${summaryParts.join('\n')}\n\nEsto sobrescribirá los documentos existentes en Firestore.`)) {
      return;
    }

    const totalSteps = exPacksCount + gameEntriesCount;
    let completedSteps = 0;
    const setProgress = (stepDelta, label) => {
      completedSteps += stepDelta;
      const pct = totalSteps > 0 ? Math.min(100, Math.round((completedSteps / totalSteps) * 100)) : 100;
      if (progBar) progBar.style.width = `${pct}%`;
      if (progPct) progPct.textContent = `${pct}%`;
      if (progStat) progStat.textContent = label;
    };

    btnImport.disabled = true;
    if (progWrap) progWrap.style.display = 'block';
    setProgress(0, 'Iniciando subida a Firebase...');

    try {
      if (exList) {
        await uploadExerciseListToPacks(exList, (done, total, packId, count) => {
          if (done < total) {
            setProgress(done === 0 ? 0 : 1, `Subiendo pack ejercicios ${done + 1}/${total}: ${packId} (${count} ej.)...`);
          } else {
            setProgress(1, `Packs de ejercicios sincronizados (${count} ej.)`);
          }
        });
      }
      if (juegosMap) {
        await uploadGamesToFirestore(juegosMap, (done, total, label, count) => {
          if (done < total) {
            setProgress(done === 0 ? 0 : 1, `Subiendo juego ${done + 1}/${total}: ${label} (${count} ítems)...`);
          } else {
            setProgress(1, `Juegos SQL sincronizados (${total} juegos)`);
          }
        });
      }
      setProgress(0, '✅ Todo sincronizado en Firebase Firestore.');
      if (window.loadGlobalExercisesDB) {
        await window.loadGlobalExercisesDB(fb, { forceRefresh: true });
      }
      await updateCloudBankBadge({ forceRefresh: true });
      loadEjerciciosAdmin();
      showAdminToast('☁️', `Subida completada: ${summaryParts.map(s => s.replace(/^• /, '')).join(' + ')}`, 'success');
    } catch (e) {
      console.error(e);
      showAdminToast('❌', 'Error subiendo a Firebase: ' + e.message, 'error');
    } finally {
      btnImport.disabled = false;
      setTimeout(() => { if (progWrap) progWrap.style.display = 'none'; }, 3500);
    }
  });

  btnExport?.addEventListener('click', async () => {
    const list = window.EJERCICIOS || [];
    btnExport.disabled = true;
    const origHtml = btnExport.innerHTML;
    btnExport.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Exportando...';
    try {
      const juegos = {};
      const snap = await fb.getDocs(fb.collection(db, 'banco_juegos'));
      snap.forEach(d => {
        if (d.id === '_meta') return;
        const dd = d.data();
        if (!dd) return;
        const parsedData = typeof dd.dataJson === 'string' ? JSON.parse(dd.dataJson) : dd.data;
        if (parsedData !== undefined) {
          juegos[d.id] = { label: dd.label || d.id, count: dd.count || 0, data: parsedData };
        }
      });

      if (!list.length && !Object.keys(juegos).length) {
        showAdminToast('⚠️', 'No hay datos en Firebase para exportar.', 'warning');
        return;
      }

      const payload = {
        format: 'aprendersql-master-bank-v1',
        exportedAt: new Date().toISOString(),
        ejercicios: list,
        juegos
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `banco_completo_aprendersql_${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showAdminToast('⬇️', `Backup completo descargado (${list.length} ejercicios + ${Object.keys(juegos).length} juegos).`, 'success');
    } catch (e) {
      showAdminToast('❌', 'Error exportando: ' + e.message, 'error');
    } finally {
      btnExport.disabled = false;
      btnExport.innerHTML = origHtml;
    }
  });
}

// ── Catálogo de ejercicios ───────────────────────────────────
function loadEjerciciosAdmin() {
  const container = document.getElementById('ejercicios-admin-list');
  container.innerHTML = '';

  if (typeof EJERCICIOS === 'undefined' || !EJERCICIOS.length) {
    container.innerHTML = `<div class="alert bg-dark border-warning text-warning">
      <i class="fas fa-cloud-upload-alt me-2"></i>
      El banco de ejercicios en Firebase está vacío.
      ${isAdmin ? 'Usa el botón <strong>"Subir / Importar JSON a Firebase"</strong> de arriba con tu archivo <code>datos_privados/banco_ejercicios_backup.json</code>.' : 'Contacta con el administrador para poblar el banco en Firestore.'}
    </div>`;
    return;
  }

  const bloquesMap = {};
  if (window.BLOQUES) {
    window.BLOQUES.forEach(b => {
      if (b.tipo === 'ejercicios') {
        let name = b.nombre.replace('Ejercicios: ', '');
        if (name === 'Modelo Físico (DDL)') name = 'DDL';
        if (name === 'Seguridad y Control de Acceso (DCL)') name = 'DCL (2º ASIR)';
        bloquesMap[b.id] = `RA${b.ra}: ${name}`;
      }
    });
  }
  if (!bloquesMap[1]) bloquesMap[1] = 'RA3: DDL';
  if (!bloquesMap[2]) bloquesMap[2] = 'RA4: DML Básico';
  if (!bloquesMap[3]) bloquesMap[3] = 'RA4: DML Medio';
  if (!bloquesMap[4]) bloquesMap[4] = 'RA4: DML Difícil';
  if (!bloquesMap[7]) bloquesMap[7] = 'RA3: DCL (2º ASIR)';

  const bloques = {};
  EJERCICIOS.forEach(e => {
    const grupo = (e.bloque_id && bloquesMap[e.bloque_id]) ? bloquesMap[e.bloque_id] : (e.grupo || 'Otros');
    const tanda = e.tanda || e.bd || 'General';
    if (!bloques[grupo]) bloques[grupo] = {};
    if (!bloques[grupo][tanda]) bloques[grupo][tanda] = [];
    bloques[grupo][tanda].push(e);
  });

  let bIdx = 0;
  Object.entries(bloques).forEach(([bloque, tandas]) => {
    const blockId = `collapse-block-${bIdx++}`;
    const section = document.createElement('div');
    section.className = 'mb-3';
    let html = `
      <button class="btn btn-outline-info w-100 text-start fw-bold" type="button"
              data-bs-toggle="collapse" data-bs-target="#${blockId}">
        <i class="fas fa-layer-group me-2"></i>${bloque}
      </button>
      <div class="collapse mt-2" id="${blockId}">
        <div class="card card-body bg-transparent border-info p-2">`;

    let tIdx = 0;
    Object.entries(tandas).forEach(([tanda, exs]) => {
      const tandaId = `${blockId}-tanda-${tIdx++}`;
      html += `
        <div class="mb-2">
          <div class="d-flex align-items-center gap-2">
            <button class="btn btn-sm btn-outline-secondary flex-grow-1 text-start" type="button"
                    data-bs-toggle="collapse" data-bs-target="#${tandaId}">
              <i class="fas fa-folder-open me-2"></i>${tanda.charAt(0).toUpperCase() + tanda.slice(1)}
              <span class="badge bg-secondary ms-2">${exs.length} ej.</span>
            </button>
            <button class="btn btn-sm btn-outline-warning" onclick="window._auditTanda('${tanda}')" title="Auditar esta tanda en SQLite">
              <i class="fas fa-stethoscope me-1"></i> Auditar Tanda
            </button>
          </div>
          <div class="collapse mt-2" id="${tandaId}">
            <div class="row g-2 p-2">`;
      exs.forEach(ex => {
        html += `
          <div class="col-md-6 col-lg-4">
            <div class="card bg-dark border-secondary h-100">
              <div class="card-body p-3 d-flex flex-column">
                <div class="d-flex justify-content-between align-items-start mb-2">
                  <span class="badge bg-secondary">#${ex.id}</span>
                  ${getBadgeForDB(ex.bd)}
                </div>
                <h6 class="card-title text-white small mb-1">${ex.titulo}</h6>
                <div class="text-muted small text-truncate mb-3" style="font-size:0.75rem">${ex.tema}</div>
                <div class="mt-auto d-flex gap-2">
                  <button class="btn btn-sm btn-outline-info flex-grow-1" onclick="window._previewEx(${ex.id})">
                    <i class="fas fa-eye"></i> Ver
                  </button>
                  <button class="btn btn-sm btn-${isAdmin ? 'warning' : 'primary'} flex-grow-1" onclick="window._openEditEx(${ex.id})">
                    <i class="fas fa-${isAdmin ? 'edit' : 'lightbulb'}"></i> ${isAdmin ? 'Editar' : 'Proponer'}
                  </button>
                </div>
              </div>
            </div>
          </div>`;
      });
      html += `</div></div></div>`;
    });
    html += `</div></div>`;
    section.innerHTML = html;
    container.appendChild(section);
  });
}

// ── Preview ──────────────────────────────────────────────────
window._previewEx = function(id) {
  const ex = window.EJERCICIOS?.find(e => e.id === id);
  if (!ex) return;
  document.getElementById('preview-modal-titulo').innerHTML = `<span class="text-secondary">#${ex.id}</span> ${ex.titulo}`;
  document.getElementById('preview-modal-test-practica-btn').href = `../task/ejercicio.html?testExId=${ex.id}&modo=practica`;
  document.getElementById('preview-modal-test-examen-btn').href = `../task/ejercicio.html?testExId=${ex.id}&modo=examen`;
  let html = `
    <div class="mb-3 border-bottom border-secondary pb-3">
      ${getBadgeForDB(ex.bd)}
      <div style="font-size:0.9rem">${ex.enunciado}</div>
    </div>
    <div class="mb-2"><strong class="text-info">Pista:</strong> <span class="text-secondary small">${ex.pista || 'Sin pista'}</span></div>
    <div><strong class="text-success">Solución:</strong>
      <pre class="bg-dark p-3 rounded mt-2 text-success" style="font-size:0.82rem">${ex.query_solucion}</pre>
    </div>`;
  if (ex.variaciones?.length) {
    html += `<div class="mt-4"><strong class="text-warning"><i class="fas fa-random"></i> ${ex.variaciones.length} Variaciones:</strong>
      <div class="mt-2" style="max-height:300px;overflow-y:auto">`;
    ex.variaciones.forEach((v, i) => {
      html += `<div class="card bg-dark border-secondary mb-2">
        <div class="card-header py-1 px-2 text-secondary" style="font-size:0.75rem">Variante ${i+1}</div>
        <div class="card-body py-2 px-3">
          <div style="font-size:0.85rem" class="mb-2">${v.enunciado}</div>
          <pre class="bg-black p-2 rounded mb-0 text-success" style="font-size:0.8rem">${v.query_solucion}</pre>
        </div>
      </div>`;
    });
    html += `</div></div>`;
  }
  document.getElementById('preview-modal-body').innerHTML = html;
  new bootstrap.Modal(document.getElementById('preview-modal')).show();
};

// ── Editar / Proponer ────────────────────────────────────────
window._openEditEx = function(id) {
  const ex = window.EJERCICIOS?.find(e => e.id === id);
  if (!ex) return;
  document.getElementById('edit-ex-id').value         = ex.id;
  document.getElementById('edit-ex-titulo').value     = ex.titulo;
  document.getElementById('edit-ex-enunciado').value  = ex.enunciado;
  document.getElementById('edit-ex-solucion').value   = ex.query_solucion;
  document.getElementById('edit-ex-variaciones').value = ex.variaciones ? JSON.stringify(ex.variaciones, null, 2) : '[]';
  document.getElementById('modal-edit-ex-title').textContent = (isAdmin ? 'Editar Ejercicio #' : 'Proponer Mejora #') + ex.id;
  document.getElementById('btn-save-ex').onclick = () => saveExercise(ex.id);
  new bootstrap.Modal(document.getElementById('modal-edit-ex')).show();
};

async function saveExercise(id) {
  const titulo     = document.getElementById('edit-ex-titulo').value;
  const enunciado  = document.getElementById('edit-ex-enunciado').value;
  const solucion   = document.getElementById('edit-ex-solucion').value;
  let variaciones;
  try {
    variaciones = JSON.parse(document.getElementById('edit-ex-variaciones').value);
    if (!Array.isArray(variaciones)) throw new Error('Debe ser un array JSON');
  } catch(e) { alert('JSON inválido: ' + e.message); return; }

  const btn = document.getElementById('btn-save-ex');
  btn.disabled = true; btn.textContent = 'Guardando...';

  try {
    if (isAdmin) {
      const local = window.EJERCICIOS?.find(e => e.id == id);
      if (local) {
        local.titulo = titulo;
        local.enunciado = enunciado;
        local.query_solucion = solucion;
        local.variaciones = variaciones;
        await persistSingleExercisePack(local);
        if (window._ejerciciosSource === 'legacy') {
          await fb.setDoc(fb.doc(db, 'banco_ejercicios', String(id)), local, { merge: true }).catch(() => {});
        }
      } else {
        throw new Error(`No se encontró el ejercicio #${id} en el catálogo cargado.`);
      }
      showAdminToast('✅', 'Ejercicio actualizado en Firebase');
      loadEjerciciosAdmin();
    } else {
      await fb.addDoc(fb.collection(db, 'propuestas_ejercicios'), {
        ejercicioId: id, docenteUid: user.uid, docenteEmail: user.email,
        titulo, enunciado, query_solucion: solucion, variaciones,
        estado: 'pendiente', createdAt: fb.serverTimestamp()
      });
      showAdminToast('📬', 'Propuesta enviada para revisión', 'info');
    }
    bootstrap.Modal.getInstance(document.getElementById('modal-edit-ex')).hide();
  } catch(e) {
    showAdminToast('❌', 'Error: ' + e.message, 'error');
  } finally {
    btn.disabled = false; btn.textContent = 'Guardar';
  }
}

// ── Propuestas (admin) ───────────────────────────────────────
async function loadPropuestasAdmin() {
  const container = document.getElementById('propuestas-admin-list');
  container.innerHTML = '<div class="text-center py-4 text-muted"><i class="fas fa-spinner fa-spin"></i></div>';

  try {
    const snap = await fb.getDocs(
      fb.query(fb.collection(db, 'propuestas_ejercicios'), fb.where('estado', '==', 'pendiente'))
    );
    if (snap.empty) {
      container.innerHTML = '<div class="alert bg-dark text-muted text-center border-secondary">No hay propuestas pendientes.</div>';
      return;
    }
    container.innerHTML = '';
    snap.forEach(d => {
      const data = d.data();
      const card = document.createElement('div');
      card.className = 'card bg-dark border-secondary mb-3';
      card.innerHTML = `
        <div class="card-body">
          <div class="d-flex justify-content-between">
            <h6 class="text-warning">Propuesta para Ejercicio #${data.ejercicioId}</h6>
            <span class="badge bg-secondary">${data.docenteEmail}</span>
          </div>
          <div class="row mt-3">
            <div class="col-md-6">
              <div class="small text-muted mb-1 fw-bold">Enunciado propuesto:</div>
              <div class="p-2 border border-secondary rounded" style="font-size:0.85rem">${data.enunciado}</div>
            </div>
            <div class="col-md-6">
              <div class="small text-muted mb-1 fw-bold">Solución propuesta:</div>
              <pre class="p-2 border border-secondary rounded text-success" style="font-size:0.85rem">${data.query_solucion}</pre>
            </div>
          </div>
          <div class="mt-3 d-flex gap-2">
            <button class="btn btn-sm btn-success" onclick="window._reviewPropuesta('${d.id}', true)"><i class="fas fa-check"></i> Aprobar</button>
            <button class="btn btn-sm btn-danger" onclick="window._reviewPropuesta('${d.id}', false)"><i class="fas fa-times"></i> Rechazar</button>
          </div>
        </div>`;
      container.appendChild(card);
    });
  } catch(e) {
    container.innerHTML = `<div class="alert bg-danger text-white">Error: ${e.message}</div>`;
  }
}

window._reviewPropuesta = async function(propuestaId, aprobar) {
  if (!confirm(`¿${aprobar ? 'Aprobar' : 'Rechazar'} esta propuesta?`)) return;
  try {
    const propRef  = fb.doc(db, 'propuestas_ejercicios', propuestaId);
    if (aprobar) {
      const propSnap = await fb.getDoc(propRef);
      const data     = propSnap.data();
      const local = window.EJERCICIOS?.find(e => e.id == data.ejercicioId);
      if (local) {
        local.titulo = data.titulo;
        local.enunciado = data.enunciado;
        local.query_solucion = data.query_solucion;
        local.variaciones = data.variaciones;
        await persistSingleExercisePack(local);
        if (window._ejerciciosSource === 'legacy') {
          await fb.setDoc(fb.doc(db, 'banco_ejercicios', String(data.ejercicioId)), local, { merge: true }).catch(() => {});
        }
      } else {
        await fb.setDoc(fb.doc(db, 'banco_ejercicios', String(data.ejercicioId)), {
          titulo: data.titulo, enunciado: data.enunciado,
          query_solucion: data.query_solucion, variaciones: data.variaciones
        }, { merge: true });
      }
    }
    await fb.updateDoc(propRef, { estado: aprobar ? 'aprobada' : 'rechazada' });
    showAdminToast('✅', `Propuesta ${aprobar ? 'aprobada' : 'rechazada'}`);
    loadPropuestasAdmin();
    if (aprobar) loadEjerciciosAdmin();
  } catch(e) {
    showAdminToast('❌', e.message, 'error');
  }
};

// ── Motor SQL & Diagnóstico de Ejercicios en el Navegador ────
let SQL_ENGINE = null;
const DB_CACHE = {}; // bdName -> Uint8Array

async function getSqlEngine() {
  if (!SQL_ENGINE) {
    if (!window.initSqlJs) throw new Error('sql.js no cargado');
    SQL_ENGINE = await window.initSqlJs({ locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}` });
  }
  return SQL_ENGINE;
}

async function getOrLoadDb(bdName) {
  const SQL = await getSqlEngine();
  if (DB_CACHE[bdName]) {
    const db = new SQL.Database(DB_CACHE[bdName]);
    registerCustomFunctions(db);
    return db;
  }
  const res = await fetch(`../bds/${bdName}.sql`);
  if (!res.ok) throw new Error(`No se pudo cargar el script bds/${bdName}.sql`);
  let text = await res.text();
  text = adaptSqlScriptForSqlite(text);
  const db = new SQL.Database();
  registerCustomFunctions(db);
  db.exec(text);
  DB_CACHE[bdName] = db.export();
  return db;
}

let auditCancelled = false;
let auditResults = [];

async function runAudit({ filterTanda = null } = {}) {
  const modalEl = document.getElementById('modal-audit');
  const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
  modal.show();

  const titleEl = document.getElementById('modal-audit-title');
  const statusEl = document.getElementById('audit-status-text');
  const counterEl = document.getElementById('audit-progress-counter');
  const barEl = document.getElementById('audit-progress-bar');
  const countTotalEl = document.getElementById('audit-count-total');
  const countPassEl = document.getElementById('audit-count-pass');
  const countWarnEl = document.getElementById('audit-count-warn');
  const countFailEl = document.getElementById('audit-count-fail');
  const tbody = document.getElementById('audit-results-tbody');
  const btnStop = document.getElementById('btn-stop-audit');

  btnStop.style.display = 'inline-block';
  auditCancelled = false;
  auditResults = [];

  let list = window.EJERCICIOS || [];
  if (filterTanda) {
    titleEl.innerHTML = `<i class="fas fa-stethoscope text-warning me-2"></i> Diagnóstico: Tanda ${filterTanda.toUpperCase()}`;
    list = list.filter(e => e.bd === filterTanda || e.tanda === filterTanda);
  } else {
    titleEl.innerHTML = `<i class="fas fa-stethoscope text-warning me-2"></i> Diagnóstico: Catálogo Completo (${list.length} ej.)`;
  }

  const total = list.length;
  let passed = 0, warns = 0, fails = 0;
  countTotalEl.textContent = '0';
  countPassEl.textContent = '0';
  countWarnEl.textContent = '0';
  countFailEl.textContent = '0';
  barEl.style.width = '0%';
  barEl.className = 'progress-bar progress-bar-striped progress-bar-animated bg-warning';
  tbody.innerHTML = '';

  for (let idx = 0; idx < list.length; idx++) {
    if (auditCancelled) {
      statusEl.textContent = 'Auditoría detenida por el usuario.';
      barEl.classList.remove('progress-bar-animated');
      break;
    }

    const ex = list[idx];
    statusEl.textContent = `Auditando #${ex.id}: ${ex.titulo} (${ex.bd})...`;
    counterEl.textContent = `${idx + 1} / ${total}`;
    barEl.style.width = `${Math.round(((idx + 1) / total) * 100)}%`;

    let status = 'pass';
    let message = 'OK';
    let rowCount = 0;

    try {
      const db = await getOrLoadDb(ex.bd);
      const isDCL = ex.bloque_id === 7 || ex.grupo === 'DCL' || isDCLQuery(ex.query_solucion);
      const isDML = !isDCL && /^\s*(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|RENAME|TRUNCATE)/i.test(ex.query_solucion);
      const adapted = adaptSqlForSqlite(ex.query_solucion);

      if (isDCL) {
        const dclCheck = validateDCL(ex.query_solucion, ex.query_solucion, db);
        if (dclCheck.valid) {
          status = 'pass';
          message = `DCL válido (${DCL_CMD_LABELS[dclCheck.commandType] || dclCheck.commandType})`;
        } else {
          throw new Error(dclCheck.error || 'Error de sintaxis DCL');
        }
      } else if (isDML) {
        try {
          db.exec(adapted);
          status = 'pass';
          message = 'DDL/DML ejecutado';
        } catch (dmlErr) {
          if (/^\s*ALTER\s+TABLE\s+\w+\s+(MODIFY|CHANGE|ALTER\s+COLUMN|RENAME\s+COLUMN|ADD\s+(CONSTRAINT|CHECK|FOREIGN\s+KEY|PRIMARY\s+KEY|UNIQUE)|DROP\s+(PRIMARY\s+KEY|FOREIGN\s+KEY|CONSTRAINT|INDEX)|ADD\s+.*,)/i.test(ex.query_solucion) || (dmlErr.message && dmlErr.message.includes('in foreign key definition'))) {
            status = 'pass';
            message = 'DDL aceptado (emulado)';
          } else {
            throw dmlErr;
          }
        }
      } else {
        const res = db.exec(adapted);
        if (!res.length || !res[0].values.length) {
          status = 'warn';
          message = 'Devuelve 0 filas';
        } else {
          status = 'pass';
          rowCount = res[0].values.length;
          message = `${rowCount} fila${rowCount !== 1 ? 's' : ''}`;
        }
      }
    } catch (err) {
      status = 'fail';
      message = err.message || 'Error SQL';
    }

    if (status === 'pass') passed++;
    else if (status === 'warn') warns++;
    else if (status === 'fail') fails++;

    countTotalEl.textContent = idx + 1;
    countPassEl.textContent = passed;
    countWarnEl.textContent = warns;
    countFailEl.textContent = fails;

    auditResults.push({ ex, status, message, rowCount });
    appendAuditRow(tbody, ex, status, message);

    if (idx % 2 === 0) {
      await new Promise(r => setTimeout(r, 0));
    }
  }

  btnStop.style.display = 'none';
  if (!auditCancelled) {
    statusEl.textContent = `Auditoría finalizada. (${passed} correctos, ${warns} con 0 filas, ${fails} errores).`;
    barEl.classList.remove('progress-bar-animated');
    barEl.className = fails > 0 ? 'progress-bar bg-danger' : (warns > 0 ? 'progress-bar bg-warning' : 'progress-bar bg-success');
  }
}

function appendAuditRow(tbody, ex, status, message) {
  const tr = document.createElement('tr');
  const badgeClass = status === 'pass' ? 'bg-success' : (status === 'warn' ? 'bg-warning text-dark' : 'bg-danger');
  const icon = status === 'pass' ? 'fa-check-circle' : (status === 'warn' ? 'fa-exclamation-triangle' : 'fa-times-circle');

  tr.innerHTML = `
    <td><span class="badge bg-secondary">#${ex.id}</span></td>
    <td><span class="badge bg-dark border border-secondary">${ex.bd}</span></td>
    <td>
      <div class="fw-bold text-light">${ex.titulo}</div>
      <div class="text-secondary small font-monospace text-truncate" style="max-width:400px" title="${ex.query_solucion.replace(/"/g, '&quot;')}">${ex.query_solucion}</div>
    </td>
    <td>
      <span class="badge ${badgeClass}"><i class="fas ${icon} me-1"></i>${message}</span>
    </td>
    <td class="text-end">
      <div class="btn-group btn-group-sm">
        <button class="btn btn-outline-info" onclick="window._previewEx(${ex.id})" title="Ver ejercicio"><i class="fas fa-eye"></i></button>
        <button class="btn btn-outline-warning" onclick="window._openEditEx(${ex.id})" title="Editar ejercicio"><i class="fas fa-edit"></i></button>
      </div>
    </td>
  `;
  tbody.appendChild(tr);
}

function filterAuditTable() {
  const activeBtn = document.querySelector('#audit-filter-buttons button.active');
  const filter = activeBtn ? activeBtn.getAttribute('data-filter') : 'all';
  const term = (document.getElementById('audit-search').value || '').toLowerCase().trim();
  const tbody = document.getElementById('audit-results-tbody');
  tbody.innerHTML = '';

  const filtered = auditResults.filter(item => {
    if (filter !== 'all' && item.status !== filter) return false;
    if (term) {
      const matchId = String(item.ex.id).includes(term);
      const matchTitle = (item.ex.titulo || '').toLowerCase().includes(term);
      const matchBd = (item.ex.bd || '').toLowerCase().includes(term);
      if (!matchId && !matchTitle && !matchBd) return false;
    }
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">No hay resultados para este filtro.</td></tr>';
    return;
  }
  filtered.forEach(item => appendAuditRow(tbody, item.ex, item.status, item.message));
}

// Event listeners de auditoría
window._auditCatalog = () => runAudit();
window._auditTanda = (tanda) => runAudit({ filterTanda: tanda });

const btnAuditCat = document.getElementById('btn-audit-catalog');
if (btnAuditCat) btnAuditCat.onclick = () => runAudit();

const btnStopAudit = document.getElementById('btn-stop-audit');
if (btnStopAudit) btnStopAudit.onclick = () => { auditCancelled = true; };

document.querySelectorAll('#audit-filter-buttons button').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('#audit-filter-buttons button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    filterAuditTable();
  };
});

const auditSearch = document.getElementById('audit-search');
if (auditSearch) auditSearch.oninput = filterAuditTable;

// Probar Solución en modal de edición
const btnTestEdit = document.getElementById('btn-test-edit-sol');
if (btnTestEdit) {
  btnTestEdit.onclick = async function() {
    const exId = parseInt(document.getElementById('edit-ex-id').value, 10);
    const ex = window.EJERCICIOS?.find(e => e.id === exId);
    if (!ex) return;
    const sql = document.getElementById('edit-ex-solucion').value.trim();
    const feedbackEl = document.getElementById('edit-ex-test-feedback');
    feedbackEl.style.display = 'block';

    if (!sql) {
      feedbackEl.className = 'alert alert-warning p-2 small';
      feedbackEl.innerHTML = '<i class="fas fa-exclamation-triangle me-1"></i> Escribe una consulta SQL para probar.';
      return;
    }

    feedbackEl.className = 'alert alert-secondary p-2 small';
    feedbackEl.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Evaluando en motor SQLite...';

    try {
      const db = await getOrLoadDb(ex.bd);
      const isDCL = ex.bloque_id === 7 || ex.grupo === 'DCL' || isDCLQuery(sql);
      const isDML = !isDCL && /^\s*(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|RENAME|TRUNCATE)/i.test(sql);
      const adapted = adaptSqlForSqlite(sql);

      if (isDCL) {
        const dclCheck = validateDCL(sql, sql, db);
        if (dclCheck.valid) {
          feedbackEl.className = 'alert alert-success p-2 small';
          feedbackEl.innerHTML = `<i class="fas fa-check-circle me-1"></i> Sintaxis DCL MariaDB válida: <b>${DCL_CMD_LABELS[dclCheck.commandType] || dclCheck.commandType}</b>.`;
        } else {
          throw new Error(dclCheck.error || 'Error de sintaxis DCL');
        }
      } else if (isDML) {
        try {
          db.exec(adapted);
          feedbackEl.className = 'alert alert-success p-2 small';
          feedbackEl.innerHTML = '<i class="fas fa-check-circle me-1"></i> Comando DDL/DML ejecutado correctamente en la BD.';
        } catch (dmlErr) {
          if (/^\s*ALTER\s+TABLE\s+\w+\s+(MODIFY|CHANGE|ALTER\s+COLUMN|RENAME\s+COLUMN|ADD\s+(CONSTRAINT|CHECK|FOREIGN\s+KEY|PRIMARY\s+KEY|UNIQUE)|DROP\s+(PRIMARY\s+KEY|FOREIGN\s+KEY|CONSTRAINT|INDEX)|ADD\s+.*,)/i.test(sql) || (dmlErr.message && dmlErr.message.includes('in foreign key definition'))) {
            feedbackEl.className = 'alert alert-info p-2 small';
            feedbackEl.innerHTML = '<i class="fas fa-info-circle me-1"></i> Sintaxis MariaDB válida (emulada por limitación de SQLite).';
          } else {
            throw dmlErr;
          }
        }
      } else {
        const res = db.exec(adapted);
        if (!res.length || !res[0].values.length) {
          feedbackEl.className = 'alert alert-warning p-2 small';
          feedbackEl.innerHTML = '<i class="fas fa-exclamation-triangle me-1"></i> Consulta sintácticamente correcta, pero <b>devuelve 0 filas</b> en la base de datos actual.';
        } else {
          const rows = res[0].values.length;
          const cols = res[0].columns.join(', ');
          feedbackEl.className = 'alert alert-success p-2 small';
          feedbackEl.innerHTML = `<i class="fas fa-check-circle me-1"></i> ¡Consulta correcta! Devuelve <b>${rows} fila${rows!==1?'s':''}</b>. Columnas: <code>${cols}</code>`;
        }
      }
    } catch (err) {
      feedbackEl.className = 'alert alert-danger p-2 small';
      feedbackEl.innerHTML = `<i class="fas fa-times-circle me-1"></i> <b>Error SQL:</b> ${err.message}`;
    }
  };
}
// (Código de migración inicial borrado)
