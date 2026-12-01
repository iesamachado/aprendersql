/**
 * task/js/juegos.js
 * Página dedicada a los Juegos SQL habilitados en la clase del alumno.
 */

import { initTaskPage } from './auth.js';

const { user, userDoc, db, fb } = await initTaskPage();

const params = new URLSearchParams(window.location.search);
let claseId = params.get('claseId') || userDoc.claseId || null;
let claseNombre = params.get('cName') || '';
const isStaff = ['docente', 'admin'].includes(userDoc.rol);

const backToClass = () => {
  if (claseId) {
    window.location.href = `tandas.html?claseId=${encodeURIComponent(claseId)}${claseNombre ? `&cName=${encodeURIComponent(claseNombre)}` : ''}`;
  } else {
    window.location.href = 'clases.html';
  }
};

document.getElementById('btn-volver-temario')?.addEventListener('click', backToClass);

async function loadJuegosHub() {
  const container = document.getElementById('juegos-container');

  if (!claseId) {
    container.innerHTML = `
      <div class="col-12">
        <div class="empty-state">
          <div class="icon">🎮</div>
          <h3>Sin clase asignada</h3>
          <p>Tu docente debe añadirte a una clase para acceder a los juegos SQL.</p>
          <a href="clases.html" class="btn btn-primary mt-2">Ir a Mis Clases</a>
        </div>
      </div>
    `;
    return;
  }

  try {
    const snap = await fb.getDoc(fb.doc(db, 'clases', claseId));
    if (!snap.exists()) {
      container.innerHTML = '<div class="col-12"><div class="alert alert-danger">No se encontró la clase seleccionada.</div></div>';
      return;
    }

    const clase = snap.data();
    if (!claseNombre && clase.nombre) claseNombre = clase.nombre;

    document.getElementById('juegos-clase-subtitle').textContent = claseNombre || 'Mi Clase';
    document.getElementById('juegos-header-class').textContent = `Juegos habilitados en ${claseNombre || 'tu clase'}`;
    const backLink = document.getElementById('btn-volver-temario-link');
    if (backLink) {
      backLink.href = `tandas.html?claseId=${encodeURIComponent(claseId)}&cName=${encodeURIComponent(claseNombre)}`;
    }

    const activos = clase.juegosActivos || {};
    const encodedId = encodeURIComponent(claseId);
    const encodedName = encodeURIComponent(claseNombre);

    const wiwStats = userDoc?.whoiswhoStats?.n1 || {};
    const arcStats = userDoc?.sqlArcadeStats || {};
    const qfStats = userDoc?.queryFighterStats || {};

    const catalog = [
      {
        key: 'whoiswho_n1',
        enabled: activos.whoiswho_n1 === true,
        badge: 'Nivel 1 · WHERE',
        title: '¿Quién es Quién SQL?',
        desc: 'Descubre al personaje secreto entre 24 sospechosos escribiendo consultas <code>SELECT * FROM Personajes WHERE ...</code> sobre SQLite.',
        icon: 'fa-user-secret',
        accent: 'info',
        borderColor: '#0dcaf0',
        url: `whoiswho.html?claseId=${encodedId}&cName=${encodedName}&nivel=1`,
        pills: [
          `<span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-25"><i class="fas fa-trophy me-1"></i>Ganadas: ${Number(wiwStats.ganadas || 0)}</span>`,
          `<span class="badge bg-secondary bg-opacity-25 text-secondary border border-secondary border-opacity-25"><i class="fas fa-bullseye me-1"></i>Mejor: ${wiwStats.mejorConsultas ? `${wiwStats.mejorConsultas} consultas` : 'Sin récord'}</span>`
        ]
      },
      {
        key: 'sql_arcade',
        enabled: activos.sql_arcade === true,
        badge: '3 Mundos · 12 Niveles · Retro 16-bit',
        title: 'SQL Arcade',
        desc: 'Cabina arcade con fichas SQL sobre SQLite real: supera 36 oleadas aprendiendo <code>SELECT</code>, <code>WHERE</code>, <code>GROUP BY</code>, <code>HAVING</code> y <code>JOIN</code>.',
        icon: 'fa-gamepad',
        accent: 'primary',
        borderColor: '#4f8ef7',
        url: `sql-arcade.html?claseId=${encodedId}&cName=${encodedName}`,
        pills: [
          `<span class="badge bg-primary bg-opacity-25 text-info border border-primary border-opacity-25"><i class="fas fa-flag-checkered me-1"></i>Niveles: ${Object.keys(arcStats.niveles || {}).length}/12</span>`,
          `<span class="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-25"><i class="fas fa-star me-1"></i>Récord: ${Number(arcStats.hiScore || 0)}</span>`
        ]
      },
      {
        key: 'query_fighter',
        enabled: activos.query_fighter === true,
        badge: '6 Jefes · Duelo de Clase · Boss Rush',
        title: 'Query Fighter',
        desc: 'Combates estilo Street Fighter 16-bit contra trampas clásicas de SQL (<code>NULL</code>, <code>HAVING</code>, <code>LEFT JOIN</code>, subconsultas) o contra el avatar de tus compañeros.',
        icon: 'fa-bolt',
        accent: 'danger',
        borderColor: '#ef4444',
        url: `query-fighter.html?claseId=${encodedId}&cName=${encodedName}`,
        pills: [
          `<span class="badge bg-danger bg-opacity-25 text-danger border border-danger border-opacity-25"><i class="fas fa-crown me-1"></i>Jefes: ${Object.keys(qfStats.jefes || {}).length}/6</span>`,
          `<span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-25"><i class="fas fa-fist-raised me-1"></i>K.O.s: ${Number(qfStats.victorias || 0)}</span>`
        ]
      }
    ];

    const visibleGames = isStaff ? catalog : catalog.filter(g => g.enabled);

    if (visibleGames.length === 0) {
      container.innerHTML = `
        <div class="col-12">
          <div class="empty-state">
            <div class="icon">🔒</div>
            <h3>No hay juegos habilitados todavía</h3>
            <p>Tu docente aún no ha activado ningún juego SQL para esta clase.</p>
            <a href="tandas.html?claseId=${encodedId}&cName=${encodedName}" class="btn btn-outline-primary mt-2">
              <i class="fas fa-arrow-left me-1"></i>Volver al Temario
            </a>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = visibleGames.map(g => `
      <div class="col-md-6 col-lg-4">
        <div class="task-card h-100 d-flex flex-column justify-content-between border-start border-4 p-4" style="cursor:default; border-left-color: ${g.borderColor} !important; ${!g.enabled ? 'opacity:0.78;' : ''}">
          <div>
            <div class="d-flex justify-content-between align-items-start gap-2 mb-3">
              <div class="icon-circle flex-shrink-0" style="background: rgba(255,255,255,0.06); border-color: ${g.borderColor};">
                <i class="fas ${g.icon} text-${g.accent}"></i>
              </div>
              ${!g.enabled && isStaff ? '<span class="badge bg-warning text-dark"><i class="fas fa-eye me-1"></i>Inactivo (Vista Previa)</span>' : ''}
            </div>
            <span class="badge bg-${g.accent} ${g.accent === 'info' ? 'text-dark' : ''} mb-2">${g.badge}</span>
            <h5 class="text-white fw-bold mb-2">${g.title}</h5>
            <p class="text-secondary small mb-3">${g.desc}</p>
          </div>
          <div>
            <div class="d-flex flex-wrap gap-2 small mb-3">${g.pills.join('')}</div>
            <a href="${g.url}" class="btn btn-${g.accent} ${g.accent === 'info' ? 'text-dark' : ''} fw-bold w-100 rounded-pill">
              <i class="fas fa-play me-2"></i>${g.enabled ? 'Jugar ahora' : 'Probar (Vista Previa)'}
            </a>
          </div>
        </div>
      </div>
    `).join('');
  } catch (err) {
    container.innerHTML = `<div class="col-12"><div class="alert alert-danger">Error cargando juegos: ${err.message}</div></div>`;
  }
}

loadJuegosHub();
