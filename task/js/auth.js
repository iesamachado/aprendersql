/**
 * task/js/auth.js
 * Módulo compartido por todas las páginas del área de alumnos.
 * Uso: import { initTaskPage, showToast } from './auth.js';
 *      const { user, userDoc, db } = await initTaskPage();
 */

import { initFirebase } from '../../js/shared-firebase.js';
import { initDiceBear, getUserAvatarUrl, openAvatarCustomizerModal } from '../../js/avatar-utils.js';

/**
 * Inicializa una página del área de alumnos:
 * 1. Verifica Firebase
 * 2. Comprueba sesión → redirige a index.html si no hay
 * 3. Si es docente/admin → redirige al panel admin
 * 4. Renderiza navbar (avatar, nombre, puntos)
 * 5. Devuelve { user, userDoc, db }
 */
export async function initTaskPage(options = {}) {
  const fb = await initFirebase();

  return new Promise((resolve, reject) => {
    fb.onAuthStateChanged(fb.auth, async (user) => {
      if (!user) {
        window.location.href = 'index.html';
        return;
      }

      try {
        const snap = await fb.getDoc(fb.doc(fb.db, 'usuarios', user.uid));

        // Usuario no registrado → redirigir al login
        if (!snap.exists()) {
          window.location.href = 'index.html';
          return;
        }

        const userDoc = snap.data();

        // Cargar banco de ejercicios desde Firestore automáticamente en páginas que lo necesitan
        const currentPage = (window.location.pathname.split('/').pop() || '').toLowerCase();
        const needsExercises = options.loadExercises === true ||
          (options.loadExercises !== false && ['tandas.html', 'ejercicio.html'].includes(currentPage));
        if (needsExercises && typeof window.loadGlobalExercisesDB === 'function') {
          await window.loadGlobalExercisesDB(fb);
        }

        // Allow teachers to preview student views without being kicked out.
        // The redirection at login is handled in task/index.html.

        // Actualizar última actividad (sin await para no bloquear)
        fb.updateDoc(fb.doc(fb.db, 'usuarios', user.uid), {
          ultimaActividad: fb.serverTimestamp()
        }).catch(() => {});

        // Autoasignación de clase por email si no tiene claseId
        if (!userDoc.claseId) {
          await autoAssignClass(fb, user, userDoc);
        }

        // Renderizar navbar, personalizador de avatar, acceso a Mi Gremio y acceso superior a Juegos SQL
        renderNavbar(user, userDoc);
        setupRoleAwareNavbar(userDoc);
        setupAvatarCustomizer(fb, user, userDoc);
        setupNavbarGremioLink(userDoc);
        setupNavbarJuegosLink(fb, userDoc);

        // Logout
        document.getElementById('btn-logout')?.addEventListener('click', async () => {
          await fb.signOut(fb.auth);
          window.location.href = '../index.html';
        });

        // Enlace admin para admin/docente
        const adminLink = document.getElementById('admin-link');
        if (adminLink) {
          if (['admin', 'docente'].includes(userDoc.rol)) {
            adminLink.style.display = 'block';
          } else {
            adminLink.style.display = 'none';
          }
        }

        resolve({ user, userDoc, db: fb.db, auth: fb.auth, fb });

      } catch (e) {
        reject(e);
      }
    });
  });
}

/**
 * Intenta autoasignar clase al alumno si su email está en alumnosEmails
 */
async function autoAssignClass(fb, user, userDoc) {
  try {
    const clasesSnap = await fb.getDocs(
      fb.query(
        fb.collection(fb.db, 'clases'),
        fb.where('alumnosEmails', 'array-contains', user.email)
      )
    );

    if (!clasesSnap.empty) {
      const claseDoc  = clasesSnap.docs[0];
      const claseId   = claseDoc.id;
      const claseData = claseDoc.data();

      await fb.updateDoc(fb.doc(fb.db, 'usuarios', user.uid), { claseId });
      userDoc.claseId = claseId;

      const nuevosUids = claseData.alumnosIds || [];
      if (!nuevosUids.includes(user.uid)) {
        nuevosUids.push(user.uid);
        await fb.updateDoc(fb.doc(fb.db, 'clases', claseId), { alumnosIds: nuevosUids });
      }
    }
  } catch (e) {
    console.warn('Error en autoasignación de clase:', e);
  }
}

/**
 * Renderiza los datos del usuario en la navbar.
 * Requiere elementos: #user-avatar, #user-name, #user-points
 */
function renderNavbar(user, userDoc) {
  const avatarEl = document.getElementById('user-avatar');
  const nameEl   = document.getElementById('user-name');
  const pointsEl = document.getElementById('user-points');

  if (avatarEl) {
    avatarEl.src = getUserAvatarUrl({ uid: user.uid, ...userDoc });
    initDiceBear().then(() => {
      avatarEl.src = getUserAvatarUrl({ uid: user.uid, ...userDoc });
    }).catch(() => {});
  }
  if (nameEl) nameEl.textContent = userDoc.nombre || user.email.split('@')[0];
  if (pointsEl) pointsEl.textContent = userDoc.puntosTotal || 0;
}

function setupAvatarCustomizer(fb, user, userDoc) {
  window._openAvatarCustomizer = () => {
    openAvatarCustomizerModal({
      user,
      userDoc,
      db: fb.db,
      fb,
      onSaved: () => {
        showToast('🎨', '¡Avatar actualizado y guardado!', 'success');
        window.dispatchEvent(new CustomEvent('avatarUpdated', { detail: userDoc.avatarConfig }));
      }
    });
  };

  // Inyectar acceso directo "Personalizar Avatar" en el menú desplegable del perfil si no existe
  const menu = document.querySelector('.user-profile .dropdown-menu');
  if (menu && !menu.querySelector('[data-avatar-menu-item]')) {
    const li = document.createElement('li');
    li.innerHTML = `<a class="dropdown-item" href="#" data-avatar-menu-item><i class="fas fa-palette me-2 text-info"></i>Personalizar Avatar</a>`;
    li.querySelector('a').addEventListener('click', (e) => {
      e.preventDefault();
      window._openAvatarCustomizer();
    });
    menu.insertBefore(li, menu.firstChild);
  }
}

/**
 * Inyecta acceso directo a la página privada del gremio del alumno en el menú de usuario.
 */
function setupNavbarGremioLink(userDoc) {
  if (!userDoc?.gremio) return;
  if (window.location.pathname.includes('gremio.html')) return;

  const menu = document.querySelector('.user-profile .dropdown-menu');
  if (menu && !menu.querySelector('[data-gremio-menu-item]')) {
    const li = document.createElement('li');
    const icon = userDoc.gremioIcono || '🛡️';
    li.innerHTML = `<a class="dropdown-item" href="gremio.html" data-gremio-menu-item><i class="fas fa-chess-rook me-2 text-warning"></i>Mi Gremio <span class="ms-1">${icon}</span></a>`;
    const avatarItem = menu.querySelector('[data-avatar-menu-item]')?.parentElement;
    if (avatarItem && avatarItem.nextSibling) menu.insertBefore(li, avatarItem.nextSibling);
    else menu.appendChild(li);
  }
}

/**
 * Muestra un acceso discreto "Juegos" en el menú superior (y en el desplegable de perfil)
 * cuando la clase del alumno tiene al menos un juego SQL habilitado.
 */
async function setupNavbarJuegosLink(fb, userDoc) {
  const path = window.location.pathname;
  // tandas.html gestiona su propio botón con la clase actual; juegos.html y los juegos ya están dentro
  if (path.includes('tandas.html') || path.includes('juegos.html') ||
      path.includes('whoiswho.html') || path.includes('whoiswho-live-host.html') || path.includes('sql-arcade.html') ||
      path.includes('query-fighter.html') || path.includes('gtasql.html') ||
      path.includes('pokesql.html') || path.includes('minesql.html') || path.includes('fifasql.html') || path.includes('oca-sql.html') || path.includes('oca-sql-live-host.html') || path.includes('archers-nand.html') || path.includes('ejercicio.html')) {
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const targetClaseId = params.get('claseId') || userDoc?.claseId;
  if (!targetClaseId) return;

  try {
    const snap = await fb.getDoc(fb.doc(fb.db, 'clases', targetClaseId));
    if (!snap.exists()) return;
    const clase = snap.data();
    const activos = clase.juegosActivos || {};
    const count = ['whoiswho_n1', 'sql_arcade', 'query_fighter', 'gta_sql', 'poke_sql', 'mine_sql', 'fifa_sql', 'oca_sql', 'archers_nand'].filter(k => activos[k] === true).length;
    const isStaff = ['docente', 'admin'].includes(userDoc?.rol);
    if (count === 0 && !isStaff) return;

    const juegosHref = `juegos.html?claseId=${encodeURIComponent(targetClaseId)}&cName=${encodeURIComponent(clase.nombre || '')}`;

    // Botón discreto en la barra superior (junto a la insignia de puntos)
    const rightGroup = document.querySelector('.task-navbar .points-badge')?.parentElement;
    if (rightGroup && !document.getElementById('btn-nav-juegos')) {
      const a = document.createElement('a');
      a.id = 'btn-nav-juegos';
      a.href = juegosHref;
      a.className = 'btn btn-sm btn-outline-warning';
      a.innerHTML = `<i class="fas fa-gamepad me-1"></i>Juegos${count > 0 ? ` <span class="badge bg-warning text-dark ms-1">${count}</span>` : ''}`;
      rightGroup.insertBefore(a, rightGroup.firstChild);
    }

    // También en el desplegable del perfil
    const menu = document.querySelector('.user-profile .dropdown-menu');
    if (menu && !menu.querySelector('[data-juegos-menu-item]')) {
      const li = document.createElement('li');
      li.innerHTML = `<a class="dropdown-item" href="${juegosHref}" data-juegos-menu-item><i class="fas fa-gamepad me-2 text-warning"></i>Juegos SQL</a>`;
      const avatarItem = menu.querySelector('[data-avatar-menu-item]')?.parentElement;
      if (avatarItem && avatarItem.nextSibling) menu.insertBefore(li, avatarItem.nextSibling);
      else menu.appendChild(li);
    }
  } catch (e) {}
}

/**
 * Helpers compartidos de navegación por rol (evitan mandar a docentes al dashboard de alumnos
 * o dejar a alumnos encerrados en bucles de history.back()).
 */
export function isStaffRole(userDoc) {
  return ['admin', 'docente'].includes(userDoc?.rol);
}

export function getHomeUrl(userDoc) {
  return isStaffRole(userDoc) ? '../admin/dashboard.html' : 'clases.html';
}

export function getClassUrl(userDoc, claseId, claseNombre = '') {
  if (isStaffRole(userDoc)) {
    return claseId
      ? `../admin/clase.html?id=${encodeURIComponent(claseId)}`
      : '../admin/dashboard.html';
  }
  if (claseId) {
    return `tandas.html?claseId=${encodeURIComponent(claseId)}${claseNombre ? `&cName=${encodeURIComponent(claseNombre)}` : ''}`;
  }
  return 'clases.html';
}

export function getGameBackUrl(userDoc, claseId, claseNombre = '') {
  const params = new URLSearchParams(window.location.search);
  const from = params.get('from') || '';
  let cameFromJuegos = from === 'juegos';
  if (!from && document.referrer) {
    try {
      const refUrl = new URL(document.referrer);
      if (refUrl.origin === window.location.origin && refUrl.pathname.includes('juegos.html')) {
        cameFromJuegos = true;
      }
    } catch (_) {}
  }

  if (isStaffRole(userDoc)) {
    if (cameFromJuegos && claseId) {
      return `juegos.html?claseId=${encodeURIComponent(claseId)}${claseNombre ? `&cName=${encodeURIComponent(claseNombre)}` : ''}`;
    }
    return getClassUrl(userDoc, claseId, claseNombre);
  }

  if (claseId) {
    return `juegos.html?claseId=${encodeURIComponent(claseId)}${claseNombre ? `&cName=${encodeURIComponent(claseNombre)}` : ''}`;
  }
  return 'clases.html';
}

export function resolveSafeBackUrl(fallbackUrl, { avoidPages = [] } = {}) {
  if (document.referrer) {
    try {
      const refUrl = new URL(document.referrer);
      const currentPath = window.location.pathname;
      const isSameOrigin = refUrl.origin === window.location.origin;
      const isSamePage = refUrl.pathname === currentPath;
      const isAvoided = avoidPages.some(p => refUrl.pathname.endsWith('/' + p) || refUrl.pathname.endsWith(p));
      if (isSameOrigin && !isSamePage && !isAvoided) {
        return refUrl.href;
      }
    } catch (_) {}
  }
  return fallbackUrl;
}

/**
 * Adapta los enlaces fijos del desplegable de usuario cuando entra un docente/admin
 * para que nunca acaben en task/clases.html (dashboard de alumnos).
 */
function setupRoleAwareNavbar(userDoc) {
  if (!isStaffRole(userDoc)) return;
  const menu = document.querySelector('.user-profile .dropdown-menu');
  if (!menu) return;

  const params = new URLSearchParams(window.location.search);
  const claseId = params.get('claseId');

  // Reemplazar enlaces a clases.html por Panel Docente (y evitar duplicados)
  let replacedFirst = false;
  menu.querySelectorAll('a.dropdown-item[href="clases.html"]').forEach(a => {
    if (!replacedFirst) {
      a.href = '../admin/dashboard.html';
      a.innerHTML = '<i class="fas fa-chalkboard-teacher me-2 text-warning"></i>Panel Docente';
      replacedFirst = true;
    } else {
      a.parentElement?.remove();
    }
  });

  if (claseId && !menu.querySelector('[data-admin-clase-item]')) {
    const li = document.createElement('li');
    li.innerHTML = `<a class="dropdown-item" href="../admin/clase.html?id=${encodeURIComponent(claseId)}" data-admin-clase-item><i class="fas fa-arrow-left me-2 text-info"></i>Volver a la Clase (Docente)</a>`;
    const firstItem = menu.firstChild;
    if (firstItem) menu.insertBefore(li, firstItem);
    else menu.appendChild(li);
  }
}

/**
 * Muestra un toast en la esquina inferior derecha.
 */
export function showToast(icon, msg, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const colors = { success: '#10b981', error: '#ef4444', warning: '#f59e0b', info: '#4f8ef7' };
  const toast  = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span class="toast-icon">${icon}</span><span class="toast-msg">${msg}</span>`;
  toast.style.borderColor = (colors[type] || colors.info) + '44';
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('fadeout');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}
