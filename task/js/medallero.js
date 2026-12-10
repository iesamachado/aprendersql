import { initTaskPage, isStaffRole, getHomeUrl, getClassUrl, resolveSafeBackUrl } from './auth.js';
import { initDiceBear, getAvatarHtmlFromConfig, resolveUserAvatarConfig, getUserAvatarImgHtml } from '../../js/avatar-utils.js';
import { LIGAS_CONFIG, GREMIOS_CONFIG, getLigaForPoints } from '../../js/gamification-config.js';

let user, userDoc, db, fb;

document.addEventListener('DOMContentLoaded', async () => {
  const authData = await initTaskPage();
  if (!authData) return;
  ({ user, userDoc, db, fb } = authData);

  setupMedalleroBackNavigation();

  await initDiceBear();
  renderSelfProfileCard();
  renderMedallero();
  renderLigaHorizontal();
  renderGremioPodium();

  window.addEventListener('avatarUpdated', () => {
    renderSelfProfileCard();
    renderGremioPodium();
  });
});

function setupMedalleroBackNavigation() {
  const params = new URLSearchParams(window.location.search);
  const claseId = params.get('claseId') || userDoc?.claseId || null;
  const isStaff = isStaffRole(userDoc);

  // Nunca volver a gremio.html ni gamificacion.html ni medallero.html para evitar bucles infinitos
  const fallbackUrl = isStaff
    ? getClassUrl(userDoc, params.get('claseId') || null)
    : (claseId ? `tandas.html?claseId=${encodeURIComponent(claseId)}` : 'clases.html');

  const safeBackUrl = isStaff
    ? fallbackUrl
    : resolveSafeBackUrl(fallbackUrl, { avoidPages: ['gremio.html', 'medallero.html', 'gamificacion.html', 'index.html'] });

  const btnBack = document.getElementById('btn-volver-medallero');
  if (btnBack) {
    if (isStaff) {
      btnBack.innerHTML = `<i class="fas fa-arrow-left me-2"></i>${params.get('claseId') ? 'Volver a la Clase (Docente)' : 'Volver al Panel Docente'}`;
    }
    btnBack.addEventListener('click', () => {
      window.location.href = safeBackUrl;
    });
  }

  const brandEl = document.getElementById('btn-medallero-brand');
  if (brandEl) {
    brandEl.addEventListener('click', () => {
      window.location.href = getHomeUrl(userDoc);
    });
  }

  const gamifLink = document.getElementById('btn-link-medallero-gamificacion');
  if (gamifLink && params.get('claseId')) {
    gamifLink.href = `../gamificacion.html?from=medallero&claseId=${encodeURIComponent(params.get('claseId'))}`;
  }
}

function renderSelfProfileCard() {
  const avatarSlot = document.getElementById('medallero-self-avatar');
  const nameEl = document.getElementById('medallero-self-name');
  const subEl = document.getElementById('medallero-self-subtitle');
  if (avatarSlot) {
    const cfg = resolveUserAvatarConfig({ uid: user.uid, ...userDoc });
    avatarSlot.innerHTML = getAvatarHtmlFromConfig(cfg, user.uid, 'w-100 h-100', userDoc.nombre || 'Tu Avatar');
  }
  if (nameEl) nameEl.textContent = userDoc.nombre || user.displayName || user.email.split('@')[0];
  if (subEl) {
    const gremioTxt = userDoc.gremio ? `${userDoc.gremioIcono || '🛡️'} ${userDoc.gremio}` : 'Sin gremio todavía';
    subEl.textContent = `${gremioTxt} · ⭐ ${userDoc.puntosTotal || 0} pts · Tu avatar se muestra en el medallero, rankings y duelos de Query Fighter.`;
  }
}

function renderMedallero() {
  const grid = document.getElementById('medallero-grid');
  const countSpan = document.getElementById('medals-count');
  
  const userLogros = userDoc.logros || [];
  const catalogo = window.MEDALLAS_CATALOGO || [];
  
  const unlockedIds = new Set(userLogros.map(l => l.id));
  countSpan.textContent = `${unlockedIds.size} / ${catalogo.length}`;

  if (catalogo.length === 0) {
    grid.innerHTML = '<div class="col-12 text-center text-muted">No hay medallas configuradas.</div>';
    return;
  }

  let html = '';
  catalogo.forEach(m => {
    const isUnlocked = unlockedIds.has(m.id);
    let icon = m.icon;
    let name = m.name;
    let desc = m.desc;
    
    let borderClass = 'border-secondary opacity-75';
    let bgClass = 'bg-transparent';
    let textClass = 'text-muted';
    let filterStyle = 'filter: grayscale(1); opacity: 0.5;';
    let typeBadge = m.public ? '<span class="badge bg-secondary ms-2" style="font-size:0.6rem">Pública</span>' : '';
    let dateStr = '';

    if (isUnlocked) {
      borderClass = 'border-warning shadow-sm';
      bgClass = 'bg-dark';
      textClass = 'text-warning';
      filterStyle = '';
      typeBadge = m.public ? '' : '<span class="badge bg-danger ms-2" style="font-size:0.6rem">Oculta</span>';
      const userL = userLogros.find(l => l.id === m.id);
      dateStr = userL ? `<div class="badge bg-secondary mt-2" style="font-size:0.7rem"><i class="fas fa-calendar-alt me-1"></i>${new Date(userL.ts).toLocaleDateString()}</div>` : '';
    } else {
      // Si está bloqueada y es oculta, escondemos la info
      if (!m.public) {
        icon = '❓';
        name = 'Logro Oculto';
        desc = 'Sigue practicando para descubrir cómo desbloquear esta medalla secreta.';
        typeBadge = '<span class="badge bg-danger ms-2" style="font-size:0.6rem">Oculta</span>';
      }
    }

    html += `
      <div class="col-12 col-md-6 col-lg-4">
        <div class="d-flex align-items-center p-3 border rounded h-100 ${borderClass} ${bgClass}" style="transition: all 0.3s;">
          <div class="fs-1 me-3" style="${filterStyle}">${icon}</div>
          <div class="flex-grow-1">
            <h6 class="mb-1 fw-bold ${textClass}">${name} ${typeBadge}</h6>
            <div class="small ${isUnlocked ? 'text-light' : 'text-muted'}">${desc}</div>
            ${dateStr}
          </div>
        </div>
      </div>
    `;
  });

  grid.innerHTML = html;
}

// --- RENDERIZAR LIGAS (0 a 10.000 XP) ---
function renderLigaHorizontal() {
  const container = document.getElementById('liga-container');
  const pts = userDoc.puntosTotal || 0;
  const ligas = LIGAS_CONFIG;
  const currentInfo = getLigaForPoints(pts);
  const currentLigaIndex = currentInfo.index;

  let html = `
    <div class="d-flex justify-content-between align-items-center mb-3 p-2 px-3 rounded border border-info border-opacity-25" style="background:rgba(13,202,240,0.06);">
      <div class="d-flex align-items-center gap-2">
        <span class="fs-3">${currentInfo.icon}</span>
        <div>
          <div class="small text-secondary lh-1">Tu Liga Actual</div>
          <div class="fw-bold" style="color:${currentInfo.color};">${currentInfo.name}</div>
        </div>
      </div>
      <span class="badge bg-warning text-dark fs-6">${pts.toLocaleString('es-ES')} XP</span>
    </div>
  `;

  html += `<div class="row g-2 mt-1">`;
  ligas.forEach((liga, i) => {
    const isUnlocked = pts >= liga.pts;
    const isCurrent = (i === currentLigaIndex);
    html += `
      <div class="col-4 col-sm-3 col-md-2">
        <div class="text-center p-2 rounded h-100 ${isCurrent ? 'border border-2 border-info shadow-sm' : 'border border-secondary border-opacity-25'}"
             style="background:${isCurrent ? 'rgba(13,202,240,0.14)' : isUnlocked ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.35)'}; opacity:${isUnlocked ? '1' : '0.48'};">
          <div class="fs-5" style="${!isUnlocked ? 'filter:grayscale(1);' : ''}">${liga.icon}</div>
          <div class="fw-bold text-truncate" style="font-size:0.68rem; color:${isUnlocked ? liga.color : '#64748b'};" title="${liga.name}">${liga.name}</div>
          <div class="text-secondary" style="font-size:0.62rem;">${liga.pts.toLocaleString('es-ES')}</div>
        </div>
      </div>
    `;
  });
  html += `</div>`;

  // Progress to next
  if (currentInfo.next) {
    const nextL = currentInfo.next;
    const pct = Math.min(100, Math.max(0, ((pts - currentInfo.pts) / (nextL.pts - currentInfo.pts)) * 100));
    html += `
      <div class="mt-3 px-1">
        <div class="d-flex justify-content-between small text-muted mb-1">
          <span>Progreso a <strong style="color:${nextL.color};">${nextL.icon} ${nextL.name}</strong></span>
          <span>${pts.toLocaleString('es-ES')} / ${nextL.pts.toLocaleString('es-ES')} XP</span>
        </div>
        <div class="progress" style="height: 8px; background: #1e293b;">
          <div class="progress-bar" style="width: ${pct}%; background-color: ${nextL.color};"></div>
        </div>
      </div>
    `;
  } else {
    html += `<div class="mt-3 px-2 text-center text-warning fw-bold small">👑 ¡Has alcanzado la liga máxima (Leyenda SQL — 10.000+ XP)!</div>`;
  }

  container.innerHTML = html;
}

// --- RENDERIZAR GREMIOS ---
window.joinGremio = async function(nombre, icono) {
  try {
    await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), { gremio: nombre, gremioIcono: icono });
    userDoc.gremio = nombre;
    userDoc.gremioIcono = icono;
    renderGremioPodium();
  } catch(e) { console.error(e); }
}
window.leaveGremio = async function() {
  if (!confirm('¿Seguro que quieres abandonar tu facción actual? Perderán tus puntos y tendrás que buscar hueco en otra.')) return;
  try {
    await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), { 
      gremio: null, 
      gremioIcono: null 
    });
    userDoc.gremio = null;
    userDoc.gremioIcono = null;
    renderGremioPodium();
  } catch(e) { console.error(e); }
}

async function renderGremioPodium() {
  const container = document.getElementById('gremio-container');
  
  const snap = await fb.getDocs(fb.query(fb.collection(db, 'clases'), fb.where('alumnosIds', 'array-contains', user.uid)));
  let claseIds = [user.uid];
  if (!snap.empty) {
    claseIds = snap.docs[0].data().alumnosIds || [user.uid];
  }
  
  container.innerHTML = '<div class="text-muted"><i class="fas fa-spinner fa-spin"></i> Calculando plazas...</div>';

  const allUsers = [];
  for (let i = 0; i < claseIds.length; i += 10) {
    const chunk = claseIds.slice(i, i + 10);
    const uSnap = await fb.getDocs(fb.query(fb.collection(db, 'usuarios'), fb.where('__name__', 'in', chunk)));
    uSnap.forEach(d => allUsers.push({ id: d.id, ...d.data() }));
  }

  const maxPerGuild = Math.ceil(claseIds.length / 4);
  
  const guildMembers = {
    'La Orden del JOIN': { icon: '🛡️', color: 'primary', pts: 0, members: [] },
    'El Cártel del SELECT': { icon: '🗡️', color: 'success', pts: 0, members: [] },
    'La Hermandad del DROP': { icon: '🧙‍♂️', color: 'danger', pts: 0, members: [] },
    'Los Ninjas del WHERE': { icon: '🦂', color: 'warning', pts: 0, members: [] }
  };
  
  let totalGlobalPts = 0;
  
  allUsers.forEach(u => {
    if (claseIds.includes(u.id) && u.gremio && guildMembers[u.gremio]) {
      const uPts = u.puntosTotal || 0;
      guildMembers[u.gremio].pts += uPts;
      totalGlobalPts += uPts;
      guildMembers[u.gremio].members.push({
        name: u.displayName || u.nombre || u.email || 'Anónimo',
        userObj: u
      });
      
      if (!guildMembers[u.gremio].mvp || uPts > guildMembers[u.gremio].mvp.pts) {
        guildMembers[u.gremio].mvp = { name: u.displayName || u.nombre || u.email || 'Anónimo', pts: uPts, userObj: u };
      }
    }
  });

  if (!userDoc.gremio) {
    let html = `
      <div class="small text-light mb-3">No tienes gremio. ¡Únete a una facción!</div>
      <div class="row g-3 text-start">
    `;
    
    Object.entries(guildMembers).forEach(([name, data]) => {
      const count = data.members.length;
      const isFull = count >= maxPerGuild;
      
      const memberList = data.members.length > 0 
        ? data.members.map(m => `<li class="d-flex align-items-center gap-1 mb-1">${getUserAvatarImgHtml(m.userObj, 20)}<span>${m.name}</span></li>`).join('') 
        : `<li class="text-muted fst-italic">Sin miembros</li>`;
      
      html += `
        <div class="col-12">
          <div class="card bg-dark shadow-sm h-100" style="border: 1px solid var(--bs-${data.color}); border-left: 4px solid var(--bs-${data.color}); background: rgba(255,255,255,0.02) !important;">
            <div class="card-body p-2 d-flex flex-column">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <h6 class="card-title fw-bold text-${data.color} mb-0" style="font-size: 0.9rem;">
                  ${data.icon} ${name}
                </h6>
                <span class="badge bg-secondary" style="font-size: 0.7rem;">${count}/${maxPerGuild} <i class="fas fa-users"></i></span>
              </div>
              <div class="small mb-2 text-light overflow-auto flex-grow-1" style="max-height: 70px; font-size: 0.75rem;">
                <ul class="list-unstyled mb-0">${memberList}</ul>
              </div>
              <div class="d-flex gap-2 mt-auto">
                <button class="btn btn-sm btn-outline-${data.color} fw-bold flex-grow-1" 
                  onclick="joinGremio('${name}', '${data.icon}')" 
                  ${isFull ? 'disabled' : ''}>
                  ${isFull ? 'LLENO' : 'UNIRSE'}
                </button>
                <button class="btn btn-sm btn-outline-secondary px-2" onclick="window.showGremioLore('${name}')" title="Historia"><i class="fas fa-info-circle"></i></button>
              </div>
            </div>
          </div>
        </div>
      `;
    });
    html += `</div>`;
    container.innerHTML = html;
    
  } else {
    // Ya tiene gremio, cargar ranking local de la clase
    const sorted = Object.entries(guildMembers).sort((a,b) => b[1].pts - a[1].pts);
    if (totalGlobalPts === 0) totalGlobalPts = 1; 
    
    let html = `
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div class="small fw-bold">Perteneces a: <span class="fs-5">${userDoc.gremioIcono || '🛡️'}</span> <span class="text-warning">${userDoc.gremio}</span></div>
        <div class="d-flex align-items-center gap-2">
          <a href="gremio.html" class="btn btn-sm btn-warning text-dark fw-bold">
            <i class="fas fa-chess-rook me-1"></i>Sede de mi Gremio
          </a>
          <button class="btn btn-sm btn-outline-danger" onclick="leaveGremio()" title="Abandonar Gremio"><i class="fas fa-sign-out-alt"></i></button>
        </div>
      </div>
    `;
    
    html += `<div class="d-flex flex-column gap-3">`;
    sorted.forEach(([name, data], idx) => {
      const isMine = (name === userDoc.gremio);
      const pct = (data.pts / totalGlobalPts) * 100;
      const count = data.members.length;
      const plazasBadge = `<span class="badge bg-dark border border-secondary text-secondary ms-2" style="font-size:0.65rem">${count}/${maxPerGuild} <i class="fas fa-users"></i></span>`;
      
      let gapHtml = '';
      if (idx > 0) {
        const prevData = sorted[idx - 1][1];
        const ptsNeeded = prevData.pts - data.pts + 1;
        gapHtml = `<div class="text-danger mt-1" style="font-size: 0.7rem;"><i class="fas fa-arrow-up"></i> ${ptsNeeded} pts para superar a ${sorted[idx - 1][0]}</div>`;
      }
      
      let mvpHtml = '';
      if (data.mvp) {
        mvpHtml = `<div class="text-muted mt-1 d-flex align-items-center gap-1" style="font-size: 0.72rem;"><i class="fas fa-star text-warning"></i> MVP: ${getUserAvatarImgHtml(data.mvp.userObj, 18)}<strong class="text-light">${data.mvp.name}</strong> (${data.mvp.pts})</div>`;
      }

      html += `
        <div class="p-2 rounded shadow-sm" style="background: rgba(255,255,255,0.03); border-left: 3px solid var(--bs-${data.color});">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <span>
              <span class="small fw-bold ${isMine ? 'text-light' : 'text-secondary'}">${idx === 0 && data.pts > 0 ? '👑 ' : ''}${data.icon} ${name} ${isMine ? '(Tú)' : ''}</span>
              <i class="fas fa-info-circle text-secondary ms-1 cursor-pointer" onclick="window.showGremioLore('${name}')" title="Leer historia" style="cursor:pointer"></i>
              ${plazasBadge}
            </span>
            <span class="text-info small fw-bold">${data.pts} pts</span>
          </div>
          <div class="progress" style="height: 10px; background: #1e293b; border-radius: 4px;">
            <div class="progress-bar bg-${data.color} ${idx === 0 ? 'progress-bar-striped progress-bar-animated' : ''}" style="width: ${pct}%; border-radius: 4px;"></div>
          </div>
          <div class="d-flex justify-content-between">
            ${mvpHtml}
            ${gapHtml}
          </div>
        </div>
      `;
    });
    html += `</div>`;
    container.innerHTML = html;
  }
}

window.showGremioLore = function(nombre) {
  const lores = {
    'La Orden del JOIN': {
      icon: '🛡️',
      lema: "Nuestra fuerza reside en la unión.",
      desc: "Paladines de la integridad referencial. Creen que ningún dato debe estar aislado. Su misión sagrada es enlazar tablas separadas para revelar la verdad completa que yace en la base de datos. Maestros de la clave primaria y foránea, defienden que juntos, los datos son invencibles."
    },
    'El Cártel del SELECT': {
      icon: '🗡️',
      lema: "Si existe, nosotros lo encontramos.",
      desc: "Mercenarios de la extracción de datos. Son rápidos, letales y muy precisos. Nadie extrae información de forma más eficiente que ellos. Se especializan en llevarse solo las columnas y datos exactos que necesitan sin dejar rastro, dominando el arte de las proyecciones complejas."
    },
    'La Hermandad del DROP': {
      icon: '🧙‍♂️',
      lema: "De las cenizas, construimos el futuro.",
      desc: "Temidos y respetados a partes iguales. Magos del caos que creen que para mantener una base de datos limpia, a veces hay que destruirla y empezar de cero. Son los señores del DDL, aquellos que no tiemblan al alterar esquemas de producción. Un solo error suyo puede ser fatal."
    },
    'Los Ninjas del WHERE': {
      icon: '🦂',
      lema: "Silenciosos, exactos e infalibles.",
      desc: "Asesinos en la sombra especializados en el filtrado de datos. Capaces de aislar un único registro de entre millones en milisegundos. Sus armas favoritas son los operadores lógicos. Cuando un dato intenta esconderse, un ninja siempre lo encuentra con un predicado letal."
    }
  };
  
  const data = lores[nombre];
  if (!data) return;
  
  document.getElementById('lore-title').textContent = nombre;
  document.getElementById('lore-icon').textContent = data.icon;
  document.getElementById('lore-lema').textContent = `"${data.lema}"`;
  document.getElementById('lore-desc').textContent = data.desc;
  
  new bootstrap.Modal(document.getElementById('modal-gremio-lore')).show();
}
