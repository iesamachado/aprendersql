/**
 * task/js/juegos.js
 * Página dedicada a los Juegos SQL habilitados en la clase del alumno.
 */

import { initTaskPage, isStaffRole, getClassUrl, getHomeUrl } from './auth.js';

const { user, userDoc, db, fb } = await initTaskPage();

const params = new URLSearchParams(window.location.search);
let claseId = params.get('claseId') || userDoc.claseId || null;
let claseNombre = params.get('cName') || '';
const isStaff = isStaffRole(userDoc);

const backToClass = () => {
  window.location.href = getClassUrl(userDoc, claseId, claseNombre);
};

document.getElementById('btn-volver-temario')?.addEventListener('click', backToClass);

// Ajustar enlace inicial del botón "Volver" según rol
const initBackLink = document.getElementById('btn-volver-temario-link');
if (initBackLink) {
  initBackLink.href = getClassUrl(userDoc, claseId, claseNombre);
  if (isStaff) {
    initBackLink.innerHTML = '<i class="fas fa-arrow-left me-1"></i>Volver a la Clase (Docente)';
  }
}

async function loadJuegosHub() {
  const container = document.getElementById('juegos-container');

  if (!claseId) {
    container.innerHTML = `
      <div class="col-12">
        <div class="empty-state">
          <div class="icon">🎮</div>
          <h3>Sin clase asignada</h3>
          <p>${isStaff ? 'Selecciona una clase desde tu panel docente para gestionar o probar los juegos SQL.' : 'Tu docente debe añadirte a una clase para acceder a los juegos SQL.'}</p>
          <a href="${getHomeUrl(userDoc)}" class="btn btn-primary mt-2">${isStaff ? 'Ir al Panel Docente' : 'Ir a Mis Clases'}</a>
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
      backLink.href = getClassUrl(userDoc, claseId, claseNombre);
      if (isStaff) {
        backLink.innerHTML = '<i class="fas fa-arrow-left me-1"></i>Volver a la Clase (Docente)';
      }
    }
    const gamifLink = document.getElementById('btn-link-gamificacion');
    if (gamifLink) {
      gamifLink.href = `../gamificacion.html?from=juegos&claseId=${encodeURIComponent(claseId)}&cName=${encodeURIComponent(claseNombre)}`;
    }

    const activos = clase.juegosActivos || {};
    const encodedId = encodeURIComponent(claseId);
    const encodedName = encodeURIComponent(claseNombre);

    const wiwStats = userDoc?.whoiswhoStats?.n1 || {};
    const wiwLiveStats = userDoc?.whoiswhoStats?.live || {};
    const arcStats = userDoc?.sqlArcadeStats || {};
    const qfStats = userDoc?.queryFighterStats || {};
    const gtaStats = userDoc?.gtaSqlStats || {};
    const gtaDoneCount = Array.isArray(gtaStats.misionesCompletadas) ? gtaStats.misionesCompletadas.length : 0;
    const pokeStats = userDoc?.pokeSqlStats || {};
    const pokeDoneCount = Array.isArray(pokeStats.misionesCompletadas) ? pokeStats.misionesCompletadas.length : 0;
    const mineStats = userDoc?.mineSqlStats || {};
    const mineDoneCount = Array.isArray(mineStats.bloquesPicados) ? mineStats.bloquesPicados.length : 0;
    const fifaStats = userDoc?.fifaSqlStats || {};
    const fifaDoneCount = Array.isArray(fifaStats.solvedIds) ? fifaStats.solvedIds.length : 0;
    const fifaXpTotal = Number(fifaStats.xpGlobalJuego || fifaStats.xpTotal || 0);
    const ocaStats = userDoc?.ocaSqlStats || {};
    const ocaLiveStats = ocaStats.live || {};
    const ocaUniqueCount = Array.isArray(ocaStats.preguntasUnicasResueltas) ? ocaStats.preguntasUnicasResueltas.length : 0;
    const nandStats = userDoc?.archersNandStats || {};

    const catalog = [
      {
        key: 'whoiswho_n1',
        enabled: activos.whoiswho_n1 === true,
        badge: 'Nivel 1 · WHERE · Individual y En Vivo',
        title: '¿Quién es Quién SQL?',
        desc: 'Descubre al personaje secreto entre 24 sospechosos escribiendo consultas <code>SELECT * FROM Personajes WHERE ...</code> en modo individual o compitiendo <strong>En Vivo con PIN</strong>.',
        cover: '../img/juegos/whoiswho.jpg',
        icon: 'fa-user-secret',
        accent: 'info',
        borderColor: '#0dcaf0',
        url: `whoiswho.html?claseId=${encodedId}&cName=${encodedName}&nivel=1&from=juegos`,
        secondaryAction: isStaff
          ? {
              url: `whoiswho-live-host.html?claseId=${encodedId}&cName=${encodedName}`,
              label: 'Proyectar Partida En Vivo (PIN)',
              icon: 'fa-broadcast-tower',
              btnClass: 'btn-danger'
            }
          : {
              url: `whoiswho.html?claseId=${encodedId}&cName=${encodedName}&nivel=1&from=juegos&joinLive=1`,
              label: 'Unirse En Vivo (PIN)',
              icon: 'fa-key',
              btnClass: 'btn-outline-danger'
            },
        pills: [
          `<span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-25"><i class="fas fa-trophy me-1"></i>Ganadas: ${Number(wiwStats.ganadas || 0)}</span>`,
          `<span class="badge bg-secondary bg-opacity-25 text-secondary border border-secondary border-opacity-25"><i class="fas fa-bullseye me-1"></i>Mejor: ${wiwStats.mejorConsultas ? `${wiwStats.mejorConsultas} consultas` : 'Sin récord'}</span>`,
          ...(Number(wiwLiveStats.podios || 0) > 0
            ? [`<span class="badge bg-danger bg-opacity-25 text-danger border border-danger border-opacity-25">🔴 En Vivo: 🥇${wiwLiveStats.oros || 0} 🥈${wiwLiveStats.platas || 0} 🥉${wiwLiveStats.bronces || 0}</span>`]
            : [])
        ]
      },
      {
        key: 'sql_arcade',
        enabled: activos.sql_arcade === true,
        badge: '6 Mundos · 24 Niveles · Retro 16-bit',
        title: 'SQL Arcade',
        desc: 'Cabina arcade con naves invasoras que se acercan en tiempo real: supera 72 oleadas progresivas desde <code>SELECT</code> y <code>WHERE</code> hasta <code>GROUP BY</code>, <code>HAVING</code>, <code>JOIN</code> y subconsultas.',
        cover: '../img/juegos/sql-arcade.jpg',
        icon: 'fa-gamepad',
        accent: 'primary',
        borderColor: '#4f8ef7',
        url: `sql-arcade.html?claseId=${encodedId}&cName=${encodedName}&from=juegos`,
        pills: [
          `<span class="badge bg-primary bg-opacity-25 text-info border border-primary border-opacity-25"><i class="fas fa-flag-checkered me-1"></i>Niveles: ${Object.keys(arcStats.niveles || {}).length}/24</span>`,
          `<span class="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-25"><i class="fas fa-star me-1"></i>Récord: ${Number(arcStats.hiScore || 0)}</span>`
        ]
      },
      {
        key: 'query_fighter',
        enabled: activos.query_fighter === true,
        badge: '6 Jefes · Duelo de Clase · Boss Rush',
        title: 'Query Fighter',
        desc: 'Combates estilo Street Fighter 16-bit contra trampas clásicas de SQL (<code>NULL</code>, <code>HAVING</code>, <code>LEFT JOIN</code>, subconsultas) o contra el avatar de tus compañeros.',
        cover: '../img/juegos/query-fighter.jpg',
        icon: 'fa-bolt',
        accent: 'danger',
        borderColor: '#ef4444',
        url: `query-fighter.html?claseId=${encodedId}&cName=${encodedName}&from=juegos`,
        pills: [
          `<span class="badge bg-danger bg-opacity-25 text-danger border border-danger border-opacity-25"><i class="fas fa-crown me-1"></i>Jefes: ${Object.keys(qfStats.jefes || {}).length}/6</span>`,
          `<span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-25"><i class="fas fa-fist-raised me-1"></i>K.O.s: ${Number(qfStats.victorias || 0)}</span>`
        ]
      },
      {
        key: 'gta_sql',
        enabled: activos.gta_sql === true,
        badge: '5 Actos · 30 Misiones · Mundo Abierto',
        title: 'GTASQL: Neo-Sevilla',
        desc: 'Mapa táctico interactivo y terminal hacker sobre SQLite real: domina desde <code>SELECT</code> y <code>JOIN</code> hasta subconsultas, CTEs, Window Functions y <code>UPDATE/DELETE</code>.',
        cover: '../img/juegos/gtasql.jpg',
        icon: 'fa-map-marked-alt',
        accent: 'warning',
        borderColor: '#f1c40f',
        url: `gtasql.html?claseId=${encodedId}&cName=${encodedName}&from=juegos`,
        pills: [
          `<span class="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-25"><i class="fas fa-flag-checkered me-1"></i>Misiones: ${gtaDoneCount}/30</span>`,
          `<span class="badge bg-info bg-opacity-25 text-info border border-info border-opacity-25"><i class="fas fa-bolt me-1"></i>XP: ${Number(gtaStats.xpTotal || 0)}/900</span>`
        ]
      },
      {
        key: 'poke_sql',
        enabled: activos.poke_sql === true,
        badge: '5 Actos · 30 Misiones · Sprites Kanto',
        title: 'PokéSQL: Aventura en Kanto',
        desc: 'Explora Kanto con tu Pokédex SQL y sprites reales: desde <code>SELECT</code> y <code>JOIN</code> hasta CTEs, Window Functions e <code>INSERT/UPDATE/DELETE</code>.',
        cover: '../img/juegos/pokesql.jpg',
        icon: 'fa-dragon',
        accent: 'danger',
        borderColor: '#dc0a2d',
        url: `pokesql.html?claseId=${encodedId}&cName=${encodedName}&from=juegos`,
        pills: [
          `<span class="badge bg-danger bg-opacity-25 text-danger border border-danger border-opacity-25"><i class="fas fa-flag-checkered me-1"></i>Misiones: ${pokeDoneCount}/30</span>`,
          `<span class="badge bg-info bg-opacity-25 text-info border border-info border-opacity-25"><i class="fas fa-bolt me-1"></i>XP: ${Number(pokeStats.xpTotal || 0)}/900</span>`
        ]
      },
      {
        key: 'mine_sql',
        enabled: activos.mine_sql === true,
        badge: '75 Menas · 5 Bloques Puerta · RA3',
        title: 'MineSQL: Bastión DCL',
        desc: 'Explora una mina voxel con 5 puertas tapiadas por bloques destructibles, enemigos y lava ardiente: resuelve 80 retos de <code>CREATE USER</code>, <code>GRANT</code>, <code>ROLES</code>, Vistas y vulnerabilidades MariaDB.',
        cover: '../img/juegos/minesql.jpg',
        icon: 'fa-cubes',
        accent: 'success',
        borderColor: '#22c55e',
        url: `minesql.html?claseId=${encodedId}&cName=${encodedName}&from=juegos`,
        pills: [
          `<span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-25"><i class="fas fa-cubes me-1"></i>Bloques: ${mineDoneCount}/80</span>`,
          `<span class="badge bg-info bg-opacity-25 text-info border border-info border-opacity-25"><i class="fas fa-bolt me-1"></i>XP: ${Number(mineStats.xpTotal || 0)}/1580</span>`
        ]
      },
      {
        key: 'fifa_sql',
        enabled: activos.fifa_sql === true,
        badge: '20 Clubes LaLiga · 120 Retos · RA5',
        title: 'FIFASQL 26: Mánager RA5',
        desc: 'Dirige un club real de LaLiga 2026/27, elige formación (<code>4-4-2</code>, <code>4-3-3</code>, <code>5-3-2</code>…), entrena tus cartas resolviendo 120 retos de optimización (<code>INDEX</code>, <code>EXPLAIN</code>, <code>sys</code>, binlogs, Linux) y juega partidos PvP contra tu clase.',
        cover: '../img/juegos/fifasql.jpg',
        icon: 'fa-futbol',
        accent: 'warning',
        borderColor: '#f59e0b',
        url: `fifasql.html?claseId=${encodedId}&cName=${encodedName}&from=juegos`,
        pills: [
          `<span class="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-25"><i class="fas fa-dumbbell me-1"></i>Retos: ${fifaDoneCount}/120</span>`,
          `<span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-25"><i class="fas fa-trophy me-1"></i>OVR: ${fifaStats.ovrMedio || '--'} · ${Number(fifaStats.victorias || 0)}V</span>`,
          `<span class="badge bg-info bg-opacity-25 text-info border border-info border-opacity-25"><i class="fas fa-bolt me-1"></i>XP: ${fifaXpTotal}/1800</span>`
        ]
      },
      {
        key: 'oca_sql',
        enabled: activos.oca_sql === true,
        badge: '63 Casillas · 6 Temáticas · Individual y En Vivo',
        title: 'La Oca SQL: Consultas Básicas',
        desc: 'Recorre el tablero espiral de la Oca resolviendo <strong>120 consultas únicas de una sola tabla</strong> (sin <code>GROUP BY</code> ni <code>HAVING</code>) en modo individual o compitiendo a pura velocidad <strong>En Vivo con PIN</strong>.',
        cover: '../img/juegos/oca-sql.jpg',
        icon: 'fa-dice',
        accent: 'success',
        borderColor: '#10b981',
        url: `oca-sql.html?claseId=${encodedId}&cName=${encodedName}&from=juegos`,
        secondaryAction: isStaff
          ? {
              url: `oca-sql-live-host.html?claseId=${encodedId}&cName=${encodedName}`,
              label: 'Proyectar Carrera En Vivo (PIN)',
              icon: 'fa-broadcast-tower',
              btnClass: 'btn-danger'
            }
          : {
              url: `oca-sql.html?claseId=${encodedId}&cName=${encodedName}&from=juegos&joinLive=1`,
              label: 'Unirse En Vivo (PIN)',
              icon: 'fa-key',
              btnClass: 'btn-outline-danger'
            },
        pills: [
          `<span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-25"><i class="fas fa-trophy me-1"></i>Ganadas: ${Number(ocaStats.victorias || 0)}</span>`,
          `<span class="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-25"><i class="fas fa-dice me-1"></i>Récord: ${ocaStats.mejorTiradas ? `${ocaStats.mejorTiradas} tiradas` : 'Sin récord'}</span>`,
          `<span class="badge bg-info bg-opacity-25 text-info border border-info border-opacity-25"><i class="fas fa-database me-1"></i>Únicas: ${ocaUniqueCount}/120</span>`,
          ...(Number(ocaLiveStats.podios || 0) > 0
            ? [`<span class="badge bg-danger bg-opacity-25 text-danger border border-danger border-opacity-25">🔴 En Vivo: 🥇${ocaLiveStats.oros || 0} 🥈${ocaLiveStats.platas || 0} 🥉${ocaLiveStats.bronces || 0}</span>`]
            : [])
        ]
      },
      {
        key: 'archers_nand',
        enabled: activos.archers_nand === true,
        badge: 'Duelo 1 vs 1 · Online, Local e IA · Lógica SQL',
        title: 'Archers of Nand (Arqueras de Nand)',
        desc: 'Adaptación del juego de mesa de Pablo Garaizar: duelo asimétrico <strong>1 vs 1</strong> (🏹 Arqueras vs 👹 Horda Orca) sobre 7 hexágonos usando cartas <code>AND</code>, <code>OR</code>, <code>XOR</code>, <code>NOT</code>, <code>COUNT</code>, <code>LIKE</code> y <code>BENGALA</code>.',
        cover: '../img/juegos/archers-nand.jpg',
        icon: 'fa-bullseye',
        accent: 'warning',
        borderColor: '#d4a24c',
        url: `archers-nand.html?claseId=${encodedId}&cName=${encodedName}&from=juegos`,
        pills: [
          `<span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-25"><i class="fas fa-trophy me-1"></i>Victorias: ${Number(nandStats.victorias || 0)}</span>`,
          `<span class="badge bg-warning bg-opacity-25 text-warning border border-warning border-opacity-25"><i class="fas fa-swords me-1"></i>Online 1v1: ${Number(nandStats.duelosOnlineGanados || 0)}V</span>`,
          `<span class="badge bg-info bg-opacity-25 text-info border border-info border-opacity-25"><i class="fas fa-bullseye me-1"></i>Partidas: ${Number(nandStats.partidas || 0)}</span>`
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
            <a href="${getClassUrl(userDoc, claseId, claseNombre)}" class="btn btn-outline-primary mt-2">
              <i class="fas fa-arrow-left me-1"></i>${isStaff ? 'Volver a la Clase' : 'Volver al Temario'}
            </a>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = visibleGames.map(g => `
      <div class="col-md-6 col-lg-4">
        <div class="task-card game-cover-card h-100 d-flex flex-column justify-content-between" style="cursor:default; border-top: 3px solid ${g.borderColor}; ${!g.enabled ? 'opacity:0.82;' : ''}">
          <div>
            <div class="game-cover-media">
              <img src="${g.cover}" alt="Carátula de ${g.title}" loading="lazy">
              ${!g.enabled && isStaff ? '<div class="game-cover-badges-top"><span class="badge bg-warning text-dark shadow-sm"><i class="fas fa-eye me-1"></i>Inactivo (Vista Previa)</span></div>' : ''}
              <div class="game-cover-badge-bottom">
                <span class="badge bg-${g.accent} ${(g.accent === 'info' || g.accent === 'warning') ? 'text-dark' : ''} shadow-sm">${g.badge}</span>
              </div>
            </div>
            <div class="game-cover-body pb-2">
              <h5 class="text-white fw-bold mb-2">${g.title}</h5>
              <p class="text-secondary small mb-3">${g.desc}</p>
            </div>
          </div>
          <div class="game-cover-body pt-0">
            <div class="d-flex flex-wrap gap-2 small mb-3">${g.pills.join('')}</div>
            <div class="d-flex flex-column gap-2">
              <a href="${g.url}" class="btn btn-${g.accent} ${(g.accent === 'info' || g.accent === 'warning') ? 'text-dark' : ''} fw-bold w-100 rounded-pill">
                <i class="fas fa-play me-2"></i>${g.enabled ? 'Jugar ahora' : 'Probar (Vista Previa)'}
              </a>
              ${g.secondaryAction ? `
                <a href="${g.secondaryAction.url}" class="btn ${g.secondaryAction.btnClass} btn-sm fw-bold w-100 rounded-pill">
                  <i class="fas ${g.secondaryAction.icon} me-1"></i>${g.secondaryAction.label}
                </a>
              ` : ''}
            </div>
          </div>
        </div>
      </div>
    `).join('');
  } catch (err) {
    container.innerHTML = `<div class="col-12"><div class="alert alert-danger">Error cargando juegos: ${err.message}</div></div>`;
  }
}

loadJuegosHub();
