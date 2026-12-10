import { initAdminPage, showAdminToast, getFavoriteClasses, toggleFavoriteClass } from './shared.js';
import { initDiceBear, getUserAvatarImgHtml } from '../../js/avatar-utils.js';

const { db, user, userDoc, fb } = await initAdminPage();
await initDiceBear();

// Estado en memoria del dashboard
let allClasesList = [];
let allUsersMap = {};
let favClasesSet = getFavoriteClasses(userDoc, user.uid);
let currentClassFilter = 'all';
let currentClassSearch = '';

// Catálogo SQL stat
const exList = (typeof EJERCICIOS !== 'undefined') ? EJERCICIOS : [];
document.getElementById('stat-ejercicios').textContent = exList.length || '—';
if (exList.length) {
  const bdsCount = (typeof EJERCICIOS_DB !== 'undefined') ? Object.keys(EJERCICIOS_DB).length : 12;
  document.getElementById('stat-ejercicios-sub').textContent = `DDL · DML · DCL (${bdsCount} BDs)`;
}

await loadDashboard(db, fb, user, userDoc);

function formatRelativeTime(date) {
  if (!date) return '—';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Hace instantes';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Hace ${diffHr} h`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 7) return `Hace ${diffDays} días`;
  return date.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function loadDashboard(db, fb, user, userDoc) {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = startOfToday - (6 * 86400000);
    const sevenDaysAgoDate = new Date(sevenDaysAgo);

    // 1. Cargar usuarios, clases, todos los intentos de los últimos 7 días y exámenes test en paralelo
    const clasesQuery = userDoc.rol === 'docente'
      ? fb.query(fb.collection(db, 'clases'), fb.where('docenteId', '==', user.uid))
      : fb.collection(db, 'clases');

    let [usuariosSnap, clasesSnap, intentosSnap, testsSnap] = await Promise.all([
      fb.getDocs(fb.collection(db, 'usuarios')),
      fb.getDocs(clasesQuery),
      fb.getDocs(fb.query(
        fb.collection(db, 'intentos'),
        fb.where('timestamp', '>=', sevenDaysAgoDate),
        fb.orderBy('timestamp', 'desc'),
        fb.limit(3000)
      )),
      fb.getDocs(fb.collection(db, 'examenes_test')).catch(() => ({ empty: true, size: 0, forEach: () => {} }))
    ]);

    // Si en los últimos 7 días no hubo actividad (p. ej. vacaciones), traer los últimos 12 históricos para la tabla
    if (intentosSnap.empty) {
      intentosSnap = await fb.getDocs(
        fb.query(fb.collection(db, 'intentos'), fb.orderBy('timestamp', 'desc'), fb.limit(12))
      );
    }

    // ── Procesar Usuarios ─────────────────────────────────────
    let totalAlumnos = 0, alumnosActivos = 0, totalDocentes = 0;
    let totalEjOk = 0, totalMedallas = 0, totalXp = 0;
    const allUsers = [];
    allUsersMap = {};

    usuariosSnap.forEach(d => {
      const data = d.data();
      const obj = { id: d.id, ...data };
      allUsers.push(obj);
      allUsersMap[d.id] = obj;

      if (data.rol === 'alumno') {
        totalAlumnos++;
        const ok = data.ejerciciosOK || 0;
        if (ok > 0) alumnosActivos++;
        totalEjOk += ok;
        totalMedallas += (data.logros?.length || 0);
        totalXp += (data.puntosTotal || 0);
      }
      if (data.rol === 'docente' || data.rol === 'admin') {
        if (data.rol === 'docente') totalDocentes++;
      }
    });

    // ── Procesar Clases ───────────────────────────────────────
    allClasesList = [];
    let clases1o = 0, clases2o = 0;
    clasesSnap.forEach(d => {
      const data = d.data();
      if (data.modulo === '0377') clases2o++;
      else clases1o++;
      allClasesList.push({ id: d.id, ...data });
    });

    // ── Procesar Exámenes Test ────────────────────────────────
    let totalTests = 0, activeTests = 0;
    const myClassIds = new Set(allClasesList.map(c => c.id));
    testsSnap.forEach(d => {
      const data = d.data();
      if (userDoc.rol === 'docente' && data.claseId && !myClassIds.has(data.claseId) && data.creadoPor !== user.uid) return;
      totalTests++;
      if (data.estado === 'activo') activeTests++;
    });

    // ── Procesar Intentos de los últimos 7 días ───────────────
    const recentIntentos = [];
    let okCount = 0, count7d = 0, countToday = 0;
    const dayBuckets = {};
    const orderedDays = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(startOfToday - i * 86400000);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const label = i === 0 ? 'Hoy' : dt.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '');
      dayBuckets[key] = { key, label, ok: 0, fail: 0 };
      orderedDays.push(dayBuckets[key]);
    }

    intentosSnap.forEach(d => {
      const data = d.data();
      recentIntentos.push({ id: d.id, ...data });
      if (data.success) okCount++;

      const tsDate = data.timestamp?.toDate ? data.timestamp.toDate() : null;
      if (tsDate) {
        const ms = tsDate.getTime();
        if (ms >= startOfToday) countToday++;
        if (ms >= sevenDaysAgo) {
          count7d++;
          const key = `${tsDate.getFullYear()}-${String(tsDate.getMonth() + 1).padStart(2, '0')}-${String(tsDate.getDate()).padStart(2, '0')}`;
          if (dayBuckets[key]) {
            if (data.success) dayBuckets[key].ok++;
            else dayBuckets[key].fail++;
          }
        }
      }
    });

    const accuracyPct = recentIntentos.length > 0
      ? Math.round((okCount / recentIntentos.length) * 100)
      : null;

    // ── Pintar KPIs ───────────────────────────────────────────
    document.getElementById('stat-alumnos').textContent = totalAlumnos;
    document.getElementById('stat-alumnos-sub').textContent = `${alumnosActivos} activos (${totalAlumnos > 0 ? Math.round((alumnosActivos / totalAlumnos) * 100) : 0}%)`;

    document.getElementById('stat-clases').textContent = allClasesList.length;
    document.getElementById('stat-clases-sub').textContent = `${clases1o} de 1º · ${clases2o} de 2º`;

    document.getElementById('stat-acierto').textContent = accuracyPct !== null ? `${accuracyPct}%` : '—';
    document.getElementById('stat-acierto-sub').textContent = count7d > 0
      ? `${okCount} OK de ${recentIntentos.length} (7 días)`
      : `${okCount} OK de ${recentIntentos.length} últimos`;

    document.getElementById('stat-actividad').textContent = count7d;
    document.getElementById('stat-actividad-sub').textContent = `${countToday} intentos hoy`;

    document.getElementById('stat-ej-ok').textContent = totalEjOk;
    const avgEj = totalAlumnos > 0 ? (totalEjOk / totalAlumnos).toFixed(1) : '0';
    document.getElementById('stat-ej-ok-sub').textContent = `Media: ${avgEj} ej. / alumno`;

    document.getElementById('stat-medallas').textContent = totalMedallas;
    document.getElementById('stat-medallas-sub').textContent = `XP global: ${totalXp.toLocaleString('es-ES')}`;

    document.getElementById('stat-tests').textContent = totalTests;
    document.getElementById('stat-tests-sub').textContent = activeTests > 0
      ? `${activeTests} activo${activeTests > 1 ? 's' : ''} ahora`
      : 'Ninguno activo ahora';

    const docBadge = document.getElementById('dash-docentes-badge');
    if (docBadge) docBadge.textContent = `Docentes: ${totalDocentes}`;

    // ── Pintar Clases (con Favoritas y tarjetas clicables) ────
    setupClassesControls();
    renderClassesGrid();

    // ── Pintar Gráfica de Actividad 7 días ────────────────────
    renderActivityChart(orderedDays);

    // ── Pintar Guerra de Gremios ──────────────────────────────
    renderGremiosWidget(allUsers);

    // ── Pintar Últimos 12 Intentos ────────────────────────────
    renderRecentIntentos(recentIntentos.slice(0, 12));

    // ── Pintar Ranking Top 10 ─────────────────────────────────
    renderRanking(allUsers);

  } catch (e) {
    showAdminToast('❌', 'Error cargando dashboard: ' + e.message, 'error');
    console.error(e);
  }
}

// ── Controles y Render de Clases ──────────────────────────────
function setupClassesControls() {
  const filterBtns = document.querySelectorAll('#dash-clases-filters button');
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentClassFilter = btn.dataset.filter;
      renderClassesGrid();
    });
  });

  const searchEl = document.getElementById('dash-clases-search');
  if (searchEl) {
    searchEl.addEventListener('input', (e) => {
      currentClassSearch = (e.target.value || '').trim().toLowerCase();
      renderClassesGrid();
    });
  }
}

function renderClassesGrid() {
  const container = document.getElementById('dash-clases-grid');
  const countBadge = document.getElementById('dash-clases-count');
  const favBadge = document.getElementById('dash-fav-count');
  if (!container) return;

  const favCount = allClasesList.filter(c => favClasesSet.has(c.id)).length;
  if (favBadge) favBadge.textContent = favCount;

  // Filtrar
  let list = allClasesList.filter(c => {
    if (currentClassFilter === 'fav' && !favClasesSet.has(c.id)) return false;
    if (currentClassFilter === '0372' && (c.modulo || '0372') !== '0372') return false;
    if (currentClassFilter === '0377' && c.modulo !== '0377') return false;
    if (currentClassSearch) {
      const hay = `${c.nombre || ''} ${c.curso || ''} ${c.docenteEmail || ''} ${c.modulo || ''}`.toLowerCase();
      if (!hay.includes(currentClassSearch)) return false;
    }
    return true;
  });

  // Ordenar: favoritas primero, luego alfabéticamente
  list.sort((a, b) => {
    const fA = favClasesSet.has(a.id) ? 0 : 1;
    const fB = favClasesSet.has(b.id) ? 0 : 1;
    if (fA !== fB) return fA - fB;
    return (a.nombre || '').localeCompare(b.nombre || '', 'es');
  });

  if (countBadge) countBadge.textContent = list.length;

  if (list.length === 0) {
    container.innerHTML = currentClassFilter === 'fav'
      ? `<div class="text-center text-muted py-4" style="grid-column: 1 / -1;">
           <i class="far fa-star fs-3 mb-2 d-block text-warning opacity-50"></i>
           Aún no tienes clases favoritas. Pulsa la estrella <i class="far fa-star text-warning"></i> en cualquier clase para fijarla aquí.
         </div>`
      : `<div class="text-center text-muted py-4" style="grid-column: 1 / -1;">
           No se encontraron clases para este filtro.
         </div>`;
    return;
  }

  container.innerHTML = '';
  list.forEach(c => {
    const isFav = favClasesSet.has(c.id);
    const registr = (c.alumnosIds || []).length;
    const total = (c.alumnosEmails || []).length;
    const pendient = total > registr ? total - registr : 0;
    const tandasCount = (c.tandasIds || []).length;
    const bloquesCount = (c.bloquesActivos || []).length;

    // Calcular XP medio de los alumnos registrados en esta clase
    let sumXp = 0;
    (c.alumnosIds || []).forEach(uid => {
      if (allUsersMap[uid]) sumXp += (allUsersMap[uid].puntosTotal || 0);
    });
    const avgXp = registr > 0 ? Math.round(sumXp / registr) : 0;

    const moduloBadge = c.modulo === '0377'
      ? '<span class="badge" style="background:rgba(167,139,250,0.2);color:#a78bfa;border:1px solid rgba(167,139,250,0.4)">0377 · 2º</span>'
      : '<span class="badge" style="background:rgba(79,142,247,0.2);color:#4f8ef7;border:1px solid rgba(79,142,247,0.4)">0372 · 1º</span>';

    const card = document.createElement('div');
    card.className = `class-card ${isFav ? 'is-favorite' : ''}`;
    card.setAttribute('role', 'link');
    card.setAttribute('tabindex', '0');
    card.title = `Abrir clase: ${c.nombre}`;

    card.addEventListener('click', () => {
      window.location.href = `clase.html?id=${c.id}`;
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        window.location.href = `clase.html?id=${c.id}`;
      }
    });

    card.innerHTML = `
      <div>
        <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
          <div class="d-flex align-items-center gap-2 flex-wrap">
            ${moduloBadge}
            ${c.curso ? `<span class="small text-muted">${escapeHtml(c.curso)}</span>` : ''}
          </div>
          <button type="button" class="btn-fav-star ${isFav ? 'active' : ''}" data-clase-id="${c.id}"
                  title="${isFav ? 'Quitar de favoritas' : 'Marcar como favorita'}" aria-label="Favorita">
            <i class="${isFav ? 'fas' : 'far'} fa-star"></i>
          </button>
        </div>
        <h6 class="fw-bold text-info mb-1 text-truncate" title="${escapeHtml(c.nombre)}">${escapeHtml(c.nombre)}</h6>
        ${userDoc.rol === 'admin' && c.docenteEmail ? `<div class="text-muted mb-2 text-truncate" style="font-size:0.72rem"><i class="fas fa-user-tie me-1"></i>${escapeHtml(c.docenteEmail)}</div>` : '<div class="mb-2"></div>'}
      </div>

      <div class="pt-2 border-top border-secondary border-opacity-25 d-flex justify-content-between align-items-center gap-2 flex-wrap">
        <div class="d-flex align-items-center gap-2 flex-wrap" style="font-size:0.75rem">
          <span class="badge bg-primary bg-opacity-75"><i class="fas fa-users me-1"></i>${registr}</span>
          ${pendient > 0 ? `<span class="badge bg-warning text-dark" title="${pendient} alumnos pendientes de acceder">${pendient} pend.</span>` : ''}
          <span class="text-muted" title="Tandas de ejercicios activas"><i class="fas fa-dumbbell me-1"></i>${tandasCount}</span>
          <span class="text-muted" title="Bloques de teoría/tareas activos"><i class="fas fa-book-open me-1"></i>${bloquesCount}</span>
          ${registr > 0 ? `<span class="text-warning" title="XP medio de la clase"><i class="fas fa-star me-1"></i>${avgXp}</span>` : ''}
        </div>
        <span class="class-card-arrow small fw-semibold">
          Entrar <i class="fas fa-arrow-right ms-1"></i>
        </span>
      </div>
    `;

    // Toggle favorita sin disparar la navegación de la tarjeta
    const starBtn = card.querySelector('.btn-fav-star');
    starBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const { isFav: nowFav, favSet } = await toggleFavoriteClass(db, fb, user, userDoc, c.id);
      favClasesSet = favSet;
      renderClassesGrid();
      showAdminToast(nowFav ? '⭐' : '☆', nowFav ? `"${c.nombre}" añadida a favoritas` : `"${c.nombre}" quitada de favoritas`, 'info');
    });

    container.appendChild(card);
  });
}

// ── Gráfica de Actividad 7 días ───────────────────────────────
function renderActivityChart(orderedDays) {
  const container = document.getElementById('dash-activity-chart');
  if (!container) return;

  const maxTotal = Math.max(1, ...orderedDays.map(d => d.ok + d.fail));
  container.innerHTML = orderedDays.map(d => {
    const total = d.ok + d.fail;
    const okPct = Math.round((d.ok / maxTotal) * 100);
    const failPct = Math.round((d.fail / maxTotal) * 100);
    return `
      <div class="activity-day" title="${d.key}: ${d.ok} éxitos, ${d.fail} fallos (${total} total)">
        <div class="activity-day-count">${total > 0 ? total : ''}</div>
        <div class="activity-bar-track">
          ${d.fail > 0 ? `<div class="activity-bar-fail" style="height:${Math.max(4, failPct)}%"></div>` : ''}
          ${d.ok > 0 ? `<div class="activity-bar-ok" style="height:${Math.max(4, okPct)}%"></div>` : ''}
        </div>
        <div class="activity-day-label text-capitalize">${d.label}</div>
      </div>
    `;
  }).join('');
}

// ── Guerra de Gremios Global ──────────────────────────────────
function renderGremiosWidget(allUsers) {
  const container = document.getElementById('dash-gremios-container');
  if (!container) return;

  const gremios = {
    'La Orden del JOIN':    { icon: '🛡️', color: 'bg-primary', pts: 0, count: 0 },
    'El Cártel del SELECT': { icon: '🗡️', color: 'bg-success', pts: 0, count: 0 },
    'La Hermandad del DROP':{ icon: '🧙‍♂️', color: 'bg-danger',  pts: 0, count: 0 },
    'Los Ninjas del WHERE': { icon: '🦂', color: 'bg-warning', pts: 0, count: 0 }
  };

  allUsers.forEach(u => {
    if (u.rol === 'alumno' && u.gremio && gremios[u.gremio]) {
      gremios[u.gremio].pts += (u.puntosTotal || 0);
      gremios[u.gremio].count++;
    }
  });

  const sorted = Object.entries(gremios).sort((a, b) => b[1].pts - a[1].pts);
  const maxPts = Math.max(1, sorted[0][1].pts);

  container.innerHTML = sorted.map(([name, g], idx) => {
    const pct = Math.round((g.pts / maxPts) * 100);
    return `
      <div class="${idx < sorted.length - 1 ? 'mb-2 pb-1' : ''}">
        <div class="d-flex justify-content-between align-items-center small mb-1">
          <span class="fw-semibold text-truncate">${idx === 0 && g.pts > 0 ? '👑 ' : ''}${g.icon} ${name} <span class="text-muted" style="font-size:0.7rem">(${g.count})</span></span>
          <span class="fw-bold text-info ms-2">${g.pts.toLocaleString('es-ES')} pts</span>
        </div>
        <div class="progress" style="height: 6px; background: rgba(255,255,255,0.08);">
          <div class="progress-bar ${g.color}" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');
}

// ── Últimos Intentos ──────────────────────────────────────────
function renderRecentIntentos(list) {
  const tbody = document.getElementById('dash-intentos-tbody');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">Sin intentos registrados</td></tr>';
    return;
  }

  const exMap = {};
  exList.forEach(e => { exMap[e.id] = e; });

  list.forEach(data => {
    const tr = document.createElement('tr');
    const exInfo = exMap[data.ejercicioId];
    const exLabel = exInfo
      ? `<span class="badge bg-secondary me-1">#${data.ejercicioId}</span><span class="small text-muted d-none d-xl-inline">${escapeHtml(exInfo.bd)}</span>`
      : `<span class="badge bg-secondary">#${data.ejercicioId}</span>`;
    const tsDate = data.timestamp?.toDate ? data.timestamp.toDate() : null;
    const studentName = allUsersMap[data.uid]?.nombre || data.email || '—';

    if (data.uid) {
      tr.className = 'clickable-row';
      tr.title = `Ver intentos de ${studentName} en el explorador`;
      tr.addEventListener('click', () => {
        window.location.href = `intentos.html?uid=${encodeURIComponent(data.uid)}`;
      });
    }

    tr.innerHTML = `
      <td class="text-secondary small text-truncate" style="max-width:170px" title="${escapeHtml(data.email || studentName)}">${escapeHtml(studentName)}</td>
      <td title="${escapeHtml(exInfo ? `${exInfo.titulo} (${exInfo.bd})` : '')}">${exLabel}</td>
      <td>${data.success
        ? '<span class="badge bg-success">✅ Éxito</span>'
        : '<span class="badge bg-danger">❌ Fallo</span>'}</td>
      <td class="text-warning small fw-semibold">${data.puntosGanados ? '+' + data.puntosGanados : '0'}</td>
      <td class="text-muted small text-nowrap" title="${tsDate ? tsDate.toLocaleString('es-ES') : ''}">${formatRelativeTime(tsDate)}</td>
    `;
    tbody.appendChild(tr);
  });
}

// ── Ranking Alumnos ───────────────────────────────────────────
function renderRanking(allUsers) {
  const top = allUsers
    .filter(u => u.rol === 'alumno')
    .sort((a, b) => (b.puntosTotal || 0) - (a.puntosTotal || 0))
    .slice(0, 10);

  const rankBody = document.getElementById('dash-ranking-tbody');
  if (!rankBody) return;
  rankBody.innerHTML = '';

  if (top.length === 0) {
    rankBody.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-3">Sin alumnos</td></tr>';
    return;
  }

  top.forEach((u, i) => {
    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
    const tr = document.createElement('tr');
    tr.className = 'clickable-row';
    tr.title = `Ver ficha de ${u.nombre || u.email}`;
    tr.addEventListener('click', () => {
      window.location.href = `alumno.html?uid=${u.id}`;
    });
    tr.innerHTML = `
      <td>${medal}</td>
      <td>
        <div class="d-flex align-items-center gap-2">
          ${getUserAvatarImgHtml(u, 28)}
          <span class="small text-truncate" style="max-width:145px">${escapeHtml(u.nombre || u.email)}</span>
        </div>
      </td>
      <td class="text-warning fw-bold text-nowrap">⭐ ${u.puntosTotal || 0} <span class="badge bg-danger ms-1 text-white" style="font-size:0.6rem">🏅 ${u.logros?.length || 0}</span></td>
      <td class="text-success fw-semibold">${u.ejerciciosOK || 0}</td>
    `;
    rankBody.appendChild(tr);
  });
}

// --- Lógica del Pop-up de Sincronización ---
const btnSync = document.getElementById('btn-sync-medallas');
if (btnSync) {
  btnSync.addEventListener('click', async () => {
    if (!confirm('¿Seguro que quieres revisar todos los alumnos y asignarles las medallas de Hitos de forma retroactiva?')) return;
    
    const syncModal = new bootstrap.Modal(document.getElementById('modal-sync'));
    const logBox = document.getElementById('sync-log');
    const progressBar = document.getElementById('sync-progress-bar');
    const statusText = document.getElementById('sync-status-text');
    const footer = document.getElementById('sync-footer');
    
    // Reset modal
    logBox.innerHTML = '';
    progressBar.style.width = '0%';
    progressBar.textContent = '0%';
    progressBar.classList.add('progress-bar-animated');
    statusText.textContent = 'Obteniendo lista de usuarios...';
    footer.style.display = 'none';
    
    const addLog = (msg, color='text-secondary') => {
      const p = document.createElement('div');
      p.className = color;
      p.textContent = `> ${msg}`;
      logBox.appendChild(p);
      logBox.scrollTop = logBox.scrollHeight;
    };
    
    syncModal.show();
    addLog('Conectando con la base de datos...', 'text-info');
    
    try {
      const snap = await fb.getDocs(fb.collection(db, 'usuarios'));
      const alumnos = snap.docs.filter(d => d.data().rol === 'alumno');
      const total = alumnos.length;
      
      addLog(`Se encontraron ${total} alumnos. Evaluando medallas...`, 'text-success');
      
      const catalogo = window.MEDALLAS_CATALOGO || [];
      let updatedCount = 0;
      
      for (let i = 0; i < total; i++) {
        const userDocSnap = alumnos[i];
        const u = userDocSnap.data();
        const uid = userDocSnap.id;
        let modified = false;
        let gainedStr = [];
        
        const userLogros = u.logros || [];
        const hasLogro = (id) => userLogros.some(l => l.id === id);
        
        const checkAdd = (id) => {
          if (!hasLogro(id)) {
            const cat = catalogo.find(m => m.id === id);
            if (cat) {
              userLogros.push({ id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() });
              gainedStr.push(cat.name);
              modified = true;
            }
          }
        };

        // 1. XP y Medallas de Ejercicios
        const exs = u.ejerciciosOK || 0;
        if (exs >= 1) checkAdd('first_blood');
        if (exs >= 10) checkAdd('novato_sql');
        if (exs >= 25) checkAdd('aprendiz_sql');
        if (exs >= 50) checkAdd('experto_sql');
        if (exs >= 100) checkAdd('maestro_sql');
        
        let calculatedXp = 0;
        const ejSnap = await fb.getDocs(fb.collection(db, `usuarios/${uid}/ejercicios`));
        ejSnap.forEach(d => {
           if (d.data().superado) calculatedXp += (d.data().puntosObtenidos || 5);
        });

        // 2. XP y Medallas de Exámenes
        const exSnap = await fb.getDocs(fb.query(fb.collection(db, 'respuestas_test'), fb.where('uid', '==', uid)));
        let examenesCompletados = 0;
        let examenesPerfectos = 0;
        
        exSnap.forEach(d => {
           const data = d.data();
           if (data.entregadoEn && data.puntosOtorgados) {
               examenesCompletados++;
               calculatedXp += 5; // por entregar
               if (data.nota !== undefined) {
                   if (data.nota >= 5) calculatedXp += 5; // por aprobar
                   if (data.nota >= 9) { calculatedXp += 5; examenesPerfectos++; } // por sobresaliente
               }
           }
        });
        
        if (examenesCompletados >= 1) checkAdd('examen_test');
        if (examenesCompletados >= 3) checkAdd('examen_3');
        if (examenesCompletados >= 5) checkAdd('examen_5');
        if (examenesPerfectos >= 1) checkAdd('examen_perfecto');
        if (examenesPerfectos >= 3) checkAdd('examen_perfecto_3');

        // 3. XP y Medallas de Repaso
        const repSnap = await fb.getDocs(fb.collection(db, `usuarios/${uid}/examenes`));
        let repasosCount = 0;
        let repasosAprobados = new Set();
        
        const repasos = [];
        repSnap.forEach(d => repasos.push(d.data()));
        repasos.sort((a,b) => new Date(a.fecha) - new Date(b.fecha)); // Orden cronológico para bonus 1ra vez
        
        repasos.forEach(data => {
            if (data.puntuacion !== undefined) {
                repasosCount++;
                let nota = data.puntuacion / 10;
                if (nota >= 5) {
                    if (!repasosAprobados.has(data.tandaId)) {
                        calculatedXp += 5; // pass first time
                        if (nota >= 9) calculatedXp += 5; // excellent first time
                        repasosAprobados.add(data.tandaId);
                    } else {
                        calculatedXp += 3; // pass repetition
                    }
                }
            }
        });
        
        if (repasosCount >= 1) checkAdd('repaso_test');
        if (repasosCount >= 5) checkAdd('repaso_5');
        if (repasosCount >= 10) checkAdd('repaso_10');
        if (repasosCount >= 25) checkAdd('repaso_25');

        let updatePayload = {};
        if (modified) {
            updatePayload.logros = userLogros;
        }
        
        if ((u.puntosTotal || 0) !== calculatedXp) {
            updatePayload.puntosTotal = calculatedXp;
            modified = true;
            addLog(`XP recalculado para ${u.nombre || u.email}: ${u.puntosTotal || 0} -> ${calculatedXp}`, 'text-info');
        }
        
        if ((u.repasosCount || 0) !== repasosCount) {
            updatePayload.repasosCount = repasosCount;
            modified = true;
        }

        if (modified) {
          await fb.updateDoc(fb.doc(db, 'usuarios', uid), updatePayload);
          updatedCount++;
          if (gainedStr.length > 0) {
              addLog(`${u.nombre || u.email} ha ganado medallas: ${gainedStr.join(', ')}`, 'text-warning');
          }
        }
        
        // Actualizar progreso
        const pct = Math.round(((i + 1) / total) * 100);
        progressBar.style.width = pct + '%';
        progressBar.textContent = pct + '%';
        statusText.textContent = `Evaluando: ${i+1} de ${total}`;
      }
      
      progressBar.classList.remove('progress-bar-animated');
      progressBar.classList.add('bg-success');
      statusText.textContent = '¡Sincronización Completada!';
      statusText.classList.add('text-success');
      addLog('---', 'text-light');
      addLog(`Proceso finalizado. ${updatedCount} alumnos han recibido nuevas medallas.`, 'text-success');
      
    } catch (e) {
      console.error(e);
      addLog(`ERROR FATAL: ${e.message}`, 'text-danger');
      statusText.textContent = 'Error durante la sincronización';
      statusText.classList.add('text-danger');
      progressBar.classList.remove('progress-bar-animated');
      progressBar.classList.replace('bg-warning', 'bg-danger');
    } finally {
      footer.style.display = 'block'; // Mostrar botón de cerrar
    }
  });
}
