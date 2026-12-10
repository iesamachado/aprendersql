/**
 * task/js/gremio.js
 * Sede privada del gremio del usuario.
 * Control estricto de acceso: un usuario SOLO puede ver el ranking de su propio gremio.
 */

import { initTaskPage, isStaffRole, getHomeUrl, getClassUrl, resolveSafeBackUrl } from './auth.js';
import { GREMIOS_CONFIG, getLigaForPoints } from '../../js/gamification-config.js';
import { initDiceBear, getUserAvatarImgHtml, getAvatarHtmlFromConfig, resolveUserAvatarConfig } from '../../js/avatar-utils.js';

let user, userDoc, db, fb;

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const authData = await initTaskPage();
    if (!authData) return;
    ({ user, userDoc, db, fb } = authData);

    setupGremioNavigation();

    await initDiceBear();
    await loadMyGuildPage();

    window.addEventListener('avatarUpdated', () => {
      loadMyGuildPage();
    });
  } catch (err) {
    console.error('[gremio] Error inicializando:', err);
    document.getElementById('gremio-loading').innerHTML = `
      <div class="alert alert-danger mx-auto" style="max-width:560px;">
        Error cargando la sede del gremio: ${escapeHtml(err.message)}
      </div>
    `;
  }
});

function setupGremioNavigation() {
  const isStaff = isStaffRole(userDoc);
  const homeUrl = isStaff
    ? getHomeUrl(userDoc)
    : (userDoc?.claseId ? getClassUrl(userDoc, userDoc.claseId) : 'clases.html');

  const brandBackUrl = isStaff
    ? getHomeUrl(userDoc)
    : resolveSafeBackUrl(homeUrl, { avoidPages: ['gremio.html', 'gamificacion.html', 'index.html'] });

  const brandEl = document.getElementById('btn-gremio-brand');
  if (brandEl) {
    brandEl.addEventListener('click', () => {
      window.location.href = brandBackUrl;
    });
  }

  const backInicioEl = document.getElementById('btn-gremio-volver-inicio');
  if (backInicioEl) {
    backInicioEl.href = homeUrl;
    if (isStaff) {
      backInicioEl.innerHTML = '<i class="fas fa-arrow-left me-1"></i>Volver al Panel Docente';
    } else if (!userDoc?.claseId) {
      backInicioEl.innerHTML = '<i class="fas fa-arrow-left me-1"></i>Volver a Mis Clases';
    }
  }
}

async function loadMyGuildPage() {
  const myGuild = (userDoc?.gremio || '').trim();
  const params = new URLSearchParams(window.location.search);
  const requestedGuild = (params.get('gremio') || '').trim();
  const isStaff = isStaffRole(userDoc);
  const homeUrl = isStaff
    ? getHomeUrl(userDoc)
    : (userDoc?.claseId ? getClassUrl(userDoc, userDoc.claseId) : 'clases.html');
  const homeLabel = isStaff ? 'Volver al Panel Docente' : 'Volver a mi clase';

  // 1. Control de acceso: sin gremio asignado
  if (!myGuild) {
    showAccessDenied({
      icon: '🛡️',
      title: 'Todavía no perteneces a ningún gremio',
      message: 'Las sedes de gremio son exclusivas para sus miembros. Únete primero a una facción desde el apartado de Logros y Gremios.',
      actionsHtml: `
        <a href="medallero.html" class="btn btn-info text-dark fw-bold px-4"><i class="fas fa-shield-alt me-2"></i>Elegir mi Gremio</a>
        <a href="${homeUrl}" class="btn btn-outline-secondary px-3"><i class="fas fa-arrow-left me-1"></i>${homeLabel}</a>
      `
    });
    return;
  }

  // 2. Control estricto: un usuario SOLO puede entrar en la web de SU propio gremio
  if (requestedGuild && requestedGuild.toLowerCase() !== myGuild.toLowerCase()) {
    showAccessDenied({
      icon: '🔒',
      title: `Acceso exclusivo para miembros de «${requestedGuild}»`,
      message: `Solo puedes entrar en la sede privada de tu propio gremio (${myGuild}). No tienes permiso para consultar el ranking interno de otras facciones.`,
      actionsHtml: `
        <a href="gremio.html" class="btn btn-primary fw-bold px-4">
          <i class="fas fa-door-open me-2"></i>Ir a mi gremio (${escapeHtml(myGuild)})
        </a>
        <a href="medallero.html" class="btn btn-outline-secondary px-3">Logros y Gremios</a>
        <a href="${homeUrl}" class="btn btn-outline-primary px-3"><i class="fas fa-arrow-left me-1"></i>${homeLabel}</a>
      `
    });
    return;
  }

  // 3. Usuario autorizado -> cargar únicamente los miembros de SU gremio en su clase
  const guildMeta = GREMIOS_CONFIG[myGuild] || {
    icon: userDoc.gremioIcono || '🛡️',
    color: 'primary',
    accentHex: '#4f8ef7',
    lema: 'Unidos por el SQL.',
    desc: 'Sede privada de tu facción en AprenderSQL.'
  };

  // Aplicar identidad visual del gremio
  document.documentElement.style.setProperty('--gremio-accent', guildMeta.accentHex);
  document.getElementById('nav-gremio-title').textContent = myGuild;
  document.getElementById('nav-gremio-icon').innerHTML = `<span>${guildMeta.icon}</span>`;
  document.getElementById('gremio-lock-name').textContent = myGuild;
  document.getElementById('gremio-hero-icon').textContent = guildMeta.icon;
  document.getElementById('gremio-hero-name').textContent = myGuild;
  document.getElementById('gremio-hero-lema').textContent = `"${guildMeta.lema}"`;
  document.getElementById('gremio-hero-desc').textContent = guildMeta.desc;

  // Obtener compañeros de la misma clase
  const clasesSnap = await fb.getDocs(
    fb.query(fb.collection(db, 'clases'), fb.where('alumnosIds', 'array-contains', user.uid))
  );
  let claseMemberIds = [user.uid];
  if (!clasesSnap.empty) {
    claseMemberIds = clasesSnap.docs[0].data().alumnosIds || [user.uid];
  }
  if (!claseMemberIds.includes(user.uid)) claseMemberIds.push(user.uid);

  const classUsers = [];
  for (let i = 0; i < claseMemberIds.length; i += 10) {
    const chunk = claseMemberIds.slice(i, i + 10);
    const uSnap = await fb.getDocs(fb.query(fb.collection(db, 'usuarios'), fb.where('__name__', 'in', chunk)));
    uSnap.forEach(d => classUsers.push({ uid: d.id, ...d.data() }));
  }

  // Calcular puesto agregado del gremio en Guerra de Gremios (sin exponer miembros de otros gremios)
  const totalsByGuild = {};
  Object.keys(GREMIOS_CONFIG).forEach(g => { totalsByGuild[g] = 0; });
  classUsers.forEach(u => {
    if (u.gremio && totalsByGuild[u.gremio] !== undefined) {
      totalsByGuild[u.gremio] += Number(u.puntosTotal || 0);
    }
  });
  const sortedGuildTotals = Object.entries(totalsByGuild).sort((a, b) => b[1] - a[1]);
  const guildPos = sortedGuildTotals.findIndex(([name]) => name === myGuild) + 1;

  // Filtrar EXCLUSIVAMENTE los miembros de MI gremio
  const myMembers = classUsers
    .filter(u => u.gremio === myGuild)
    .sort((a, b) =>
      (Number(b.puntosTotal || 0) - Number(a.puntosTotal || 0)) ||
      (Number(b.ejerciciosOK || 0) - Number(a.ejerciciosOK || 0)) ||
      ((b.logros?.length || 0) - (a.logros?.length || 0))
    );

  const totalGuildXp = myMembers.reduce((acc, m) => acc + Number(m.puntosTotal || 0), 0);
  const myInternalRank = myMembers.findIndex(m => m.uid === user.uid) + 1;

  // KPIs
  document.getElementById('gremio-hero-rank-badge').textContent = guildPos === 1
    ? '👑 #1 en la Guerra de Gremios'
    : `Puesto #${guildPos} de ${sortedGuildTotals.length} en tu clase`;
  document.getElementById('kpi-gremio-pos').textContent = `#${guildPos} / ${sortedGuildTotals.length}`;
  document.getElementById('kpi-gremio-xp').textContent = `${totalGuildXp.toLocaleString('es-ES')} XP`;
  document.getElementById('kpi-gremio-members').textContent = myMembers.length;
  document.getElementById('kpi-gremio-my-rank').textContent = myInternalRank > 0 ? `#${myInternalRank} / ${myMembers.length}` : '—';
  document.getElementById('gremio-table-count').textContent = `${myMembers.length} miembro${myMembers.length === 1 ? '' : 's'}`;

  // Podio Top 3
  const podiumGrid = document.getElementById('gremio-podium-grid');
  const medals = ['🥇', '🥈', '🥉'];
  const top3 = myMembers.slice(0, 3);
  podiumGrid.innerHTML = top3.map((m, i) => {
    const liga = getLigaForPoints(m.puntosTotal || 0);
    const isMe = m.uid === user.uid;
    const displayName = m.nombre || m.displayName || m.email?.split('@')[0] || 'Miembro';
    const cfg = resolveUserAvatarConfig(m);
    return `
      <div class="col-md-4">
        <div class="gremio-podium-card ${i === 0 ? 'podium-1' : ''}">
          <div class="fs-2 mb-1">${medals[i]}</div>
          <div class="mx-auto mb-2" style="width:74px;height:74px;">
            ${getAvatarHtmlFromConfig(cfg, m.uid, 'w-100 h-100', displayName)}
          </div>
          <h6 class="fw-bold mb-1">
            ${escapeHtml(displayName)}
            ${isMe ? '<span class="badge bg-primary ms-1">Tú</span>' : ''}
          </h6>
          <div class="small mb-2" style="color:${liga.color}; font-weight:600;">${liga.icon} ${liga.name}</div>
          <span class="badge bg-warning text-dark fs-6 px-3 py-1">⭐ ${Number(m.puntosTotal || 0).toLocaleString('es-ES')} XP</span>
        </div>
      </div>
    `;
  }).join('');

  // Tabla completa interna del gremio
  const tbody = document.getElementById('gremio-ranking-tbody');
  tbody.innerHTML = myMembers.map((m, idx) => {
    const pos = idx + 1;
    const isMe = m.uid === user.uid;
    const pts = Number(m.puntosTotal || 0);
    const liga = getLigaForPoints(pts);
    const pct = totalGuildXp > 0 ? Math.round((pts / totalGuildXp) * 100) : 0;
    const displayName = m.nombre || m.displayName || m.email?.split('@')[0] || 'Miembro';
    const posLabel = pos <= 3 ? medals[pos - 1] : `#${pos}`;

    return `
      <tr class="${isMe ? 'gremio-row-self' : ''}">
        <td class="ps-3 fw-bold fs-6">${posLabel}</td>
        <td>
          <div class="d-flex align-items-center gap-2">
            ${getUserAvatarImgHtml(m, 34)}
            <div>
              <div class="fw-semibold">
                ${escapeHtml(displayName)}
                ${isMe ? '<span class="badge bg-primary ms-1" style="font-size:0.65rem;">Tú</span>' : ''}
              </div>
            </div>
          </div>
        </td>
        <td>
          <span class="badge border" style="background:rgba(255,255,255,0.05); border-color:${liga.color} !important; color:${liga.color};">
            ${liga.icon} ${liga.name}
          </span>
        </td>
        <td class="text-center"><span class="badge bg-success bg-opacity-25 text-success">${Number(m.ejerciciosOK || 0)}</span></td>
        <td class="text-center"><span class="badge bg-danger bg-opacity-25 text-danger">🏅 ${m.logros?.length || 0}</span></td>
        <td class="text-end fw-bold text-warning text-nowrap">⭐ ${pts.toLocaleString('es-ES')}</td>
        <td class="pe-3">
          <div class="d-flex align-items-center gap-2">
            <div class="progress flex-grow-1" style="height:7px; background:rgba(148,163,184,0.2);">
              <div class="progress-bar" style="width:${pct}%; background:${guildMeta.accentHex};"></div>
            </div>
            <span class="small text-secondary text-nowrap" style="min-width:34px;">${pct}%</span>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  document.getElementById('gremio-loading').classList.add('d-none');
  document.getElementById('gremio-access-denied').classList.add('d-none');
  document.getElementById('gremio-content').classList.remove('d-none');
}

function showAccessDenied({ icon, title, message, actionsHtml }) {
  document.getElementById('gremio-loading').classList.add('d-none');
  document.getElementById('gremio-content').classList.add('d-none');
  document.getElementById('denied-icon').textContent = icon;
  document.getElementById('denied-title').textContent = title;
  document.getElementById('denied-message').textContent = message;
  document.getElementById('denied-actions').innerHTML = actionsHtml;
  document.getElementById('gremio-access-denied').classList.remove('d-none');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
