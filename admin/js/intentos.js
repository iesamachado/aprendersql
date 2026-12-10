import { initAdminPage, showAdminToast, getBadgeForDB } from './shared.js';

const { db, user, userDoc, fb } = await initAdminPage();

const PAGE_SIZE = 50;

// Estado en memoria
let allClases = [];
let allAlumnos = [];       // [{ id, nombre, email, claseIds: Set, claseNames: [] }]
let alumnosById = {};
let clasesById = {};
let exMap = {};
let rawIntentos = [];
let filteredIntentos = [];
let currentPage = 1;

// Referencias DOM
const elSearch   = document.getElementById('filter-search');
const elRange    = document.getElementById('filter-range');
const elClase    = document.getElementById('filter-clase');
const elAlumno   = document.getElementById('filter-alumno');
const elResult   = document.getElementById('filter-result');
const elTipo     = document.getElementById('filter-tipo');
const elBd       = document.getElementById('filter-bd');
const elSort     = document.getElementById('filter-sort');
const elTbody    = document.getElementById('intentos-tbody');
const elLoaded   = document.getElementById('intentos-loaded-info');
const elPagWrap  = document.getElementById('intentos-pagination');
const elPagInfo  = document.getElementById('pagination-info');
const btnPrev    = document.getElementById('btn-prev-page');
const btnNext    = document.getElementById('btn-next-page');
const btnClear   = document.getElementById('btn-clear-filters');
const btnCsv     = document.getElementById('btn-export-csv');

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getTipoBadge(tipo) {
  const map = {
    'DDL':         'bg-info text-dark',
    'DML Básico':  'bg-success',
    'DML Medio':   'bg-primary',
    'DML Difícil': 'bg-warning text-dark',
    'DCL':         'bg-danger'
  };
  const cls = map[tipo] || 'bg-secondary';
  return `<span class="badge ${cls}" style="font-size:0.7rem">${escapeHtml(tipo || 'Otro')}</span>`;
}

function getInlineDbBadge(bd) {
  if (!bd) return '<span class="badge bg-secondary" style="font-size:0.7rem">—</span>';
  return getBadgeForDB(bd).replace(' mb-2', '');
}

function formatDateShort(date) {
  if (!date) return '—';
  return date.toLocaleString('es-ES', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
  });
}

// ── Inicialización ──────────────────────────────────────────
init();

async function init() {
  // 1. Indexar ejercicios locales y poblar selector BBDD
  const exList = (typeof window.EJERCICIOS !== 'undefined') ? window.EJERCICIOS : [];
  const bdSet = new Set();
  exList.forEach(e => {
    exMap[e.id] = e;
    if (e.bd) bdSet.add(e.bd);
  });
  if (typeof window.EJERCICIOS_DB !== 'undefined') {
    Object.keys(window.EJERCICIOS_DB).forEach(b => bdSet.add(b));
  }
  Array.from(bdSet).sort().forEach(bd => {
    const opt = document.createElement('option');
    opt.value = bd;
    opt.textContent = bd.charAt(0).toUpperCase() + bd.slice(1);
    elBd.appendChild(opt);
  });

  // 2. Cargar clases y usuarios en paralelo
  try {
    const clasesQuery = userDoc.rol === 'docente'
      ? fb.query(fb.collection(db, 'clases'), fb.where('docenteId', '==', user.uid))
      : fb.collection(db, 'clases');

    const [clasesSnap, usuariosSnap] = await Promise.all([
      fb.getDocs(clasesQuery),
      fb.getDocs(fb.collection(db, 'usuarios'))
    ]);

    allClases = [];
    clasesById = {};
    clasesSnap.forEach(d => {
      const c = { id: d.id, ...d.data() };
      allClases.push(c);
      clasesById[d.id] = c;
    });
    allClases.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));

    // Poblar selector de clases
    allClases.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = `${c.nombre}${c.modulo ? ` (${c.modulo === '0377' ? '2º' : '1º'})` : ''}`;
      elClase.appendChild(opt);
    });

    // Mapear alumnos y sus clases
    allAlumnos = [];
    alumnosById = {};
    usuariosSnap.forEach(d => {
      const u = d.data();
      const emailLower = (u.email || '').toLowerCase();
      const claseIds = new Set();
      const claseNames = [];

      allClases.forEach(c => {
        const inIds = Array.isArray(c.alumnosIds) && c.alumnosIds.includes(d.id);
        const inEmails = Array.isArray(c.alumnosEmails) && c.alumnosEmails.some(em => String(em).toLowerCase() === emailLower);
        if (inIds || inEmails) {
          claseIds.add(c.id);
          claseNames.push(c.nombre);
        }
      });

      const fullName = [u.nombre, u.apellidos].filter(Boolean).join(' ').trim() || u.nombre || u.email || 'Alumno';
      const entry = {
        id: d.id,
        nombre: fullName,
        email: u.email || '',
        rol: u.rol || 'alumno',
        foto: u.foto || '',
        claseIds,
        claseNames
      };
      alumnosById[d.id] = entry;
      if (u.rol === 'alumno') {
        if (userDoc.rol !== 'docente' || claseIds.size > 0) {
          allAlumnos.push(entry);
        }
      }
    });
    allAlumnos.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

    // Leer parámetros iniciales de URL (si vienen prefiltrados)
    const params = new URLSearchParams(window.location.search);
    if (params.get('range') && ['1', '7', '30', 'all'].includes(params.get('range'))) elRange.value = params.get('range');
    if (params.get('claseId') && clasesById[params.get('claseId')]) elClase.value = params.get('claseId');
    populateAlumnosSelect(elClase.value);
    if (params.get('uid')) elAlumno.value = params.get('uid');
    if (params.get('result')) elResult.value = params.get('result');
    if (params.get('tipo')) elTipo.value = params.get('tipo');
    if (params.get('bd')) elBd.value = params.get('bd');
    if (params.get('q')) elSearch.value = params.get('q');

    bindEvents();
    await loadIntentosFromFirestore();
  } catch (e) {
    console.error(e);
    showAdminToast('❌', 'Error inicializando explorador: ' + e.message, 'error');
    elTbody.innerHTML = `<tr><td colspan="9" class="text-danger text-center py-4">${escapeHtml(e.message)}</td></tr>`;
  }
}

function populateAlumnosSelect(selectedClaseId) {
  const prevVal = elAlumno.value;
  elAlumno.innerHTML = '<option value="">Todos los alumnos</option>';
  const list = selectedClaseId
    ? allAlumnos.filter(a => a.claseIds.has(selectedClaseId))
    : allAlumnos;

  list.forEach(a => {
    const opt = document.createElement('option');
    opt.value = a.id;
    opt.textContent = a.nombre + (a.email && a.nombre !== a.email ? ` (${a.email.split('@')[0]})` : '');
    elAlumno.appendChild(opt);
  });

  if (prevVal && list.some(a => a.id === prevVal)) {
    elAlumno.value = prevVal;
  } else {
    elAlumno.value = '';
  }
}

function bindEvents() {
  elRange.addEventListener('change', loadIntentosFromFirestore);
  elClase.addEventListener('change', () => {
    populateAlumnosSelect(elClase.value);
    currentPage = 1;
    applyFiltersAndRender();
  });

  const instantControls = [elAlumno, elResult, elTipo, elBd, elSort];
  instantControls.forEach(ctrl => {
    ctrl.addEventListener('change', () => {
      currentPage = 1;
      applyFiltersAndRender();
    });
  });

  let searchTimer = null;
  elSearch.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      currentPage = 1;
      applyFiltersAndRender();
    }, 150);
  });

  btnPrev.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage--;
      renderTablePage();
    }
  });
  btnNext.addEventListener('click', () => {
    const totalPages = Math.max(1, Math.ceil(filteredIntentos.length / PAGE_SIZE));
    if (currentPage < totalPages) {
      currentPage++;
      renderTablePage();
    }
  });

  btnClear.addEventListener('click', async () => {
    const needReload = elRange.value !== '7';
    elSearch.value = '';
    elClase.value = '';
    populateAlumnosSelect('');
    elAlumno.value = '';
    elResult.value = '';
    elTipo.value = '';
    elBd.value = '';
    elSort.value = 'date_desc';
    elRange.value = '7';
    currentPage = 1;
    if (needReload) await loadIntentosFromFirestore();
    else applyFiltersAndRender();
  });

  btnCsv.addEventListener('click', exportFilteredCSV);
}

// ── Carga de intentos desde Firestore ───────────────────────
async function loadIntentosFromFirestore() {
  elTbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted py-5"><i class="fas fa-spinner fa-spin me-2"></i>Consultando intentos...</td></tr>';
  elLoaded.textContent = 'Cargando...';

  try {
    const rangeVal = elRange.value;
    let q;
    if (rangeVal === 'all') {
      q = fb.query(fb.collection(db, 'intentos'), fb.orderBy('timestamp', 'desc'), fb.limit(3000));
    } else {
      const days = parseInt(rangeVal, 10) || 7;
      const sinceDate = new Date(Date.now() - days * 86400000);
      q = fb.query(
        fb.collection(db, 'intentos'),
        fb.where('timestamp', '>=', sinceDate),
        fb.orderBy('timestamp', 'desc'),
        fb.limit(3000)
      );
    }

    const snap = await fb.getDocs(q);
    const allowedUids = userDoc.rol === 'docente'
      ? new Set(allAlumnos.map(a => a.id))
      : null;

    rawIntentos = [];
    snap.forEach(d => {
      const data = d.data();
      if (allowedUids && !allowedUids.has(data.uid)) return;

      const ex = exMap[data.ejercicioId] || null;
      const alumno = alumnosById[data.uid] || null;
      const tsDate = data.timestamp?.toDate ? data.timestamp.toDate() : null;

      rawIntentos.push({
        id: d.id,
        uid: data.uid || '',
        email: data.email || alumno?.email || '',
        alumnoNombre: alumno?.nombre || data.email || 'Desconocido',
        claseIds: alumno?.claseIds || new Set(),
        claseNames: alumno?.claseNames || [],
        ejercicioId: data.ejercicioId,
        exTitulo: ex?.titulo || `Ejercicio #${data.ejercicioId}`,
        exTipo: ex?.grupo || '',
        exBd: ex?.bd || '',
        exEnunciado: ex?.enunciado || '',
        exSolucion: ex?.query_solucion || '',
        success: Boolean(data.success),
        query: data.query || '',
        queryLength: data.queryLength || (data.query ? data.query.length : 0),
        puntosGanados: data.puntosGanados || 0,
        tsDate,
        tsMs: tsDate ? tsDate.getTime() : 0
      });
    });

    elLoaded.textContent = `${rawIntentos.length.toLocaleString('es-ES')} intentos cargados`;
    currentPage = 1;
    applyFiltersAndRender();
  } catch (e) {
    console.error(e);
    showAdminToast('❌', 'Error cargando intentos: ' + e.message, 'error');
    elTbody.innerHTML = `<tr><td colspan="9" class="text-danger text-center py-4">${escapeHtml(e.message)}</td></tr>`;
  }
}

// ── Filtrado, ordenación y KPIs ─────────────────────────────
function applyFiltersAndRender() {
  const qText  = (elSearch.value || '').trim().toLowerCase();
  const cId    = elClase.value;
  const aUid   = elAlumno.value;
  const resVal = elResult.value;
  const tipo   = elTipo.value;
  const bd     = elBd.value;
  const sortBy = elSort.value;

  filteredIntentos = rawIntentos.filter(it => {
    if (cId && !it.claseIds.has(cId)) return false;
    if (aUid && it.uid !== aUid) return false;
    if (resVal === 'ok' && !it.success) return false;
    if (resVal === 'fail' && it.success) return false;
    if (tipo && it.exTipo !== tipo) return false;
    if (bd && it.exBd !== bd) return false;
    if (qText) {
      const hay = `${it.alumnoNombre} ${it.email} #${it.ejercicioId} ${it.exTitulo} ${it.exBd} ${it.exTipo} ${it.query}`.toLowerCase();
      if (!hay.includes(qText)) return false;
    }
    return true;
  });

  // Ordenar
  if (sortBy === 'date_desc') filteredIntentos.sort((a, b) => b.tsMs - a.tsMs);
  else if (sortBy === 'date_asc') filteredIntentos.sort((a, b) => a.tsMs - b.tsMs);
  else if (sortBy === 'len_asc') filteredIntentos.sort((a, b) => (a.queryLength || 99999) - (b.queryLength || 99999));
  else if (sortBy === 'ex_asc') filteredIntentos.sort((a, b) => (Number(a.ejercicioId) || 0) - (Number(b.ejercicioId) || 0));

  // Calcular KPIs
  const total = filteredIntentos.length;
  let okCount = 0, failCount = 0, xpSum = 0;
  const uniqueAlumnos = new Set();
  const uniqueExs = new Set();

  filteredIntentos.forEach(it => {
    if (it.success) okCount++;
    else failCount++;
    xpSum += it.puntosGanados;
    if (it.uid) uniqueAlumnos.add(it.uid);
    if (it.ejercicioId !== undefined) uniqueExs.add(it.ejercicioId);
  });

  const rate = total > 0 ? Math.round((okCount / total) * 100) : null;

  document.getElementById('kpi-total').textContent = total.toLocaleString('es-ES');
  document.getElementById('kpi-alumnos-unicos').textContent = `${uniqueAlumnos.size} alumno${uniqueAlumnos.size !== 1 ? 's' : ''} distinto${uniqueAlumnos.size !== 1 ? 's' : ''}`;
  document.getElementById('kpi-ok').textContent = okCount.toLocaleString('es-ES');
  document.getElementById('kpi-xp').textContent = `+${xpSum.toLocaleString('es-ES')} XP ganados`;
  document.getElementById('kpi-fail').textContent = failCount.toLocaleString('es-ES');
  document.getElementById('kpi-ejercicios-unicos').textContent = `${uniqueExs.size} ejercicio${uniqueExs.size !== 1 ? 's' : ''} distinto${uniqueExs.size !== 1 ? 's' : ''}`;
  document.getElementById('kpi-rate').textContent = rate !== null ? `${rate}%` : '—';

  renderTablePage();
}

function renderTablePage() {
  const total = filteredIntentos.length;
  elTbody.innerHTML = '';

  if (total === 0) {
    elTbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted py-5">No hay intentos que coincidan con los filtros seleccionados.</td></tr>';
    elPagWrap.style.setProperty('display', 'none', 'important');
    return;
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (currentPage > totalPages) currentPage = totalPages;
  const start = (currentPage - 1) * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, total);
  const slice = filteredIntentos.slice(start, end);

  slice.forEach(it => {
    const tr = document.createElement('tr');
    tr.className = 'clickable-row';
    tr.title = 'Haz clic para ver la consulta completa y compararla con la solución';
    tr.addEventListener('click', () => openDetalleModal(it));

    const clasesLabel = it.claseNames.length > 0
      ? it.claseNames.map(n => `<span class="badge bg-dark border border-secondary text-light" style="font-size:0.66rem">${escapeHtml(n)}</span>`).join(' ')
      : '<span class="text-muted small">—</span>';

    const sqlPreview = it.query.replace(/\s+/g, ' ').trim();

    tr.innerHTML = `
      <td class="text-muted small text-nowrap" title="${it.tsDate ? it.tsDate.toLocaleString('es-ES') : ''}">${formatDateShort(it.tsDate)}</td>
      <td class="small fw-semibold text-truncate" style="max-width:165px" title="${escapeHtml(it.email)}">${escapeHtml(it.alumnoNombre)}</td>
      <td style="max-width:150px">${clasesLabel}</td>
      <td class="small text-truncate" style="max-width:185px" title="${escapeHtml(it.exTitulo)}">
        <span class="badge bg-secondary me-1">#${escapeHtml(it.ejercicioId)}</span>${escapeHtml(it.exTitulo)}
      </td>
      <td class="text-nowrap">${getTipoBadge(it.exTipo)}</td>
      <td class="text-nowrap">${getInlineDbBadge(it.exBd)}</td>
      <td class="font-monospace small text-secondary text-truncate" style="max-width:240px" title="${escapeHtml(sqlPreview)}">${escapeHtml(sqlPreview || '—')}</td>
      <td class="text-nowrap">${it.success
        ? '<span class="badge bg-success">✅ Acierto</span>'
        : '<span class="badge bg-danger">❌ Fallo</span>'}</td>
      <td class="text-end text-warning small fw-bold text-nowrap">${it.puntosGanados ? '+' + it.puntosGanados : '0'}</td>
    `;
    elTbody.appendChild(tr);
  });

  elPagWrap.style.setProperty('display', 'flex', 'important');
  elPagInfo.textContent = `Mostrando ${start + 1}–${end} de ${total.toLocaleString('es-ES')} intentos (Página ${currentPage} de ${totalPages})`;
  btnPrev.disabled = currentPage <= 1;
  btnNext.disabled = currentPage >= totalPages;
}

// ── Modal de Detalle del Intento ────────────────────────────
function openDetalleModal(it) {
  document.getElementById('detalle-titulo').innerHTML = `
    <i class="fas fa-code me-2"></i>Intento — #${escapeHtml(it.ejercicioId)} ${escapeHtml(it.exTitulo)}
  `;

  const btnAlumno = document.getElementById('detalle-btn-alumno');
  if (it.uid) {
    btnAlumno.href = `alumno.html?uid=${it.uid}`;
    btnAlumno.style.display = 'inline-block';
  } else {
    btnAlumno.style.display = 'none';
  }

  const body = document.getElementById('detalle-body');
  body.innerHTML = `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-3 mb-3 border-bottom border-secondary">
      <div>
        <div class="fw-bold fs-6 text-white">${escapeHtml(it.alumnoNombre)} <span class="text-muted small fw-normal">(${escapeHtml(it.email)})</span></div>
        <div class="small text-muted mt-1">
          <i class="far fa-clock me-1"></i>${it.tsDate ? it.tsDate.toLocaleString('es-ES') : '—'}
          ${it.claseNames.length ? ` &nbsp;·&nbsp; <i class="fas fa-chalkboard me-1"></i>${escapeHtml(it.claseNames.join(', '))}` : ''}
        </div>
      </div>
      <div class="d-flex align-items-center gap-2 flex-wrap">
        ${getTipoBadge(it.exTipo)}
        ${getInlineDbBadge(it.exBd)}
        ${it.success ? '<span class="badge bg-success fs-6">✅ Acierto</span>' : '<span class="badge bg-danger fs-6">❌ Fallo</span>'}
        <span class="badge bg-dark border border-secondary text-warning">⭐ +${it.puntosGanados} XP</span>
        <span class="badge bg-dark border border-secondary text-info">${it.queryLength} chars</span>
      </div>
    </div>

    ${it.exEnunciado ? `
      <div class="mb-3 p-3 rounded bg-black bg-opacity-50 border border-secondary border-opacity-50 small">
        <div class="text-info fw-bold mb-1"><i class="fas fa-align-left me-1"></i>Enunciado del ejercicio:</div>
        <div class="text-light">${it.exEnunciado}</div>
      </div>
    ` : ''}

    <div class="row g-3">
      <div class="col-md-6">
        <div class="small fw-bold mb-1 ${it.success ? 'text-success' : 'text-danger'}">
          <i class="fas fa-terminal me-1"></i>Consulta enviada por el alumno:
        </div>
        <pre class="bg-black p-3 rounded border ${it.success ? 'border-success' : 'border-danger'} text-light mb-0" style="font-size:0.85rem; white-space: pre-wrap; min-height: 110px;">${escapeHtml(it.query || '(vacía)')}</pre>
      </div>
      <div class="col-md-6">
        <div class="small fw-bold mb-1 text-success">
          <i class="fas fa-check-double me-1"></i>Solución oficial de referencia:
        </div>
        <pre class="bg-black p-3 rounded border border-secondary text-success mb-0" style="font-size:0.85rem; white-space: pre-wrap; min-height: 110px;">${escapeHtml(it.exSolucion || 'No disponible en el catálogo local')}</pre>
      </div>
    </div>
  `;

  new bootstrap.Modal(document.getElementById('modal-intento-detalle')).show();
}

// ── Exportar CSV ────────────────────────────────────────────
function exportFilteredCSV() {
  if (!filteredIntentos.length) {
    showAdminToast('⚠️', 'No hay intentos filtrados para exportar.', 'warning');
    return;
  }
  const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const headers = ['Fecha', 'Alumno', 'Email', 'Clases', 'EjercicioID', 'Titulo', 'Tipo', 'BBDD', 'Resultado', 'Puntos', 'LongitudSQL', 'Query'];
  const rows = [headers.join(';')];

  filteredIntentos.forEach(it => {
    rows.push([
      csvEsc(it.tsDate ? it.tsDate.toLocaleString('es-ES') : ''),
      csvEsc(it.alumnoNombre),
      csvEsc(it.email),
      csvEsc(it.claseNames.join(' | ')),
      csvEsc(it.ejercicioId),
      csvEsc(it.exTitulo),
      csvEsc(it.exTipo),
      csvEsc(it.exBd),
      csvEsc(it.success ? 'Acierto' : 'Fallo'),
      csvEsc(it.puntosGanados),
      csvEsc(it.queryLength),
      csvEsc(it.query.replace(/\r?\n/g, ' '))
    ].join(';'));
  });

  const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `intentos_sql_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showAdminToast('✅', `Exportados ${filteredIntentos.length} intentos a CSV.`, 'success');
}
