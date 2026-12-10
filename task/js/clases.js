import { initTaskPage, isStaffRole } from './auth.js';
import { initDiceBear, getUserAvatarImgHtml } from '../../js/avatar-utils.js';

const { user, userDoc, db, fb } = await initTaskPage();
await initDiceBear();
loadClases();

async function loadClases() {
  const container = document.getElementById('clases-container');
  const noClassAlert = document.getElementById('no-class-alert');

  if (isStaffRole(userDoc)) {
    const staffBanner = document.createElement('div');
    staffBanner.className = 'alert alert-info d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4';
    staffBanner.innerHTML = `
      <div>
        <i class="fas fa-chalkboard-teacher me-2"></i>
        <strong>Estás en la vista de alumnos.</strong> Puedes volver en cualquier momento a tu panel de gestión docente.
      </div>
      <a href="../admin/dashboard.html" class="btn btn-sm btn-primary fw-bold">
        <i class="fas fa-arrow-left me-1"></i>Ir al Panel Docente
      </a>
    `;
    noClassAlert?.parentElement?.insertBefore(staffBanner, noClassAlert);
  }
  
  if (!userDoc.claseId) {
    container.innerHTML = '';
    noClassAlert.style.display = 'block';
    return;
  }

  try {
    const q = fb.query(fb.collection(db, 'clases'), fb.where('alumnosIds', 'array-contains', user.uid));
    const snap = await fb.getDocs(q);

    if (snap.empty) {
      container.innerHTML = '';
      noClassAlert.style.display = 'block';
      // Limpiar claseId si la clase ya no existe o lo han quitado
      await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), { claseId: fb.deleteField() });
      return;
    }

    container.innerHTML = '';
    const docentesCache = new Map();
    for (const d of snap.docs) {
      const c = d.data();
      let docenteObj = { uid: c.docenteId || c.docenteEmail, email: c.docenteEmail, nombre: c.docenteEmail || 'Profesor' };
      if (c.docenteId) {
        if (!docentesCache.has(c.docenteId)) {
          try {
            const docSnap = await fb.getDoc(fb.doc(db, 'usuarios', c.docenteId));
            if (docSnap.exists()) docentesCache.set(c.docenteId, { uid: c.docenteId, ...docSnap.data() });
          } catch (e) {}
        }
        if (docentesCache.has(c.docenteId)) docenteObj = docentesCache.get(c.docenteId);
      }

      const col = document.createElement('div');
      col.className = 'col-md-6 col-lg-4';
      col.innerHTML = `
        <div class="task-card h-100 cursor-pointer" onclick="window.location.href='tandas.html?claseId=${d.id}&cName=${encodeURIComponent(c.nombre)}'">
          <div class="icon-circle mb-3"><i class="fas fa-chalkboard text-primary"></i></div>
          <h5 class="text-white fw-bold mb-1">${c.nombre}</h5>
          <div class="text-secondary small mb-3 d-flex align-items-center gap-2">
            ${getUserAvatarImgHtml(docenteObj, 24)}
            <span>${docenteObj.nombre || c.docenteEmail || 'Profesor'}</span>
          </div>
          
          <div class="d-flex justify-content-between align-items-center mt-auto pt-3 border-top" style="border-color:rgba(255,255,255,0.1)!important">
            <span class="badge bg-primary text-dark fw-bold">Entrar a la clase</span>
            <i class="fas fa-arrow-right text-muted"></i>
          </div>
        </div>
      `;
      container.appendChild(col);
    }
  } catch (e) {
    container.innerHTML = `<div class="col-12"><div class="alert alert-danger">Error cargando clases: ${e.message}</div></div>`;
  }
}
