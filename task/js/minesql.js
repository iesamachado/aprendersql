/**
 * task/js/minesql.js — Integración nativa de MineSQL: Bastión DCL en AprenderSQL
 * Conecta el mundo voxel 2D + simulador MariaDB DCL con Firebase Auth,
 * XP progresiva por material (hasta 150 XP), 6 medallas y seguimiento docente (partidas_mine_sql).
 */

import { initTaskPage, getGameBackUrl } from './auth.js';
import { CHALLENGES, MINE_MAX_XP, getChallengeXp, getTierById, loadMineChallenges } from '../../minesql/js/challenges.js';
import { MineSqlController, computeMineXp, escapeHtml } from '../../minesql/js/controller.js';

async function bootstrap() {
  const { user, userDoc, db, fb } = await initTaskPage();

  const params = new URLSearchParams(window.location.search);
  let claseId = params.get('claseId') || userDoc.claseId || null;
  let claseNombre = params.get('cName') || '';
  const from = params.get('from') || '';
  const isStaff = ['admin', 'docente'].includes(userDoc?.rol);

  const backUrl = getGameBackUrl(userDoc, claseId, claseNombre, from);
  document.getElementById('btn-volver-clase')?.addEventListener('click', () => { window.location.href = backUrl; });
  const btnDisabledBack = document.getElementById('btn-disabled-back');
  if (btnDisabledBack) btnDisabledBack.href = backUrl;

  try {
    let gameEnabled = false;
    if (claseId) {
      const cSnap = await fb.getDoc(fb.doc(db, 'clases', claseId));
      if (cSnap.exists()) {
        const cData = cSnap.data();
        if (!claseNombre && cData.nombre) claseNombre = cData.nombre;
        gameEnabled = Boolean(cData.juegosActivos?.mine_sql);
      }
    }

    if (claseNombre) {
      document.getElementById('minesql-navbar-subtitle').textContent = `${claseNombre} · 75 Menas · 5 Puertas`;
    }

    if (!gameEnabled && !isStaff) {
      document.getElementById('minesql-loading').classList.add('d-none');
      document.getElementById('minesql-disabled-alert').classList.remove('d-none');
      return;
    }

    await loadMineChallenges(fb);
    if (!CHALLENGES.length) {
      document.getElementById('minesql-loading').innerHTML = `
        <div class="alert alert-warning mx-auto" style="max-width:560px;">
          <i class="fas fa-cloud-upload-alt me-2"></i>
          El banco de retos de <strong>MineSQL</strong> aún no se ha subido a Firebase.<br>
          <span class="small">El administrador puede subirlo en 1 clic desde <strong>Admin → Ejercicios</strong>.</span>
        </div>`;
      return;
    }

    const isTeacherPreview = !gameEnabled && isStaff;
    if (isTeacherPreview) {
      document.getElementById('minesql-preview-badge')?.classList.remove('d-none');
    }

    const remoteStats = userDoc?.mineSqlStats || {
      bloquesPicados: [],
      xpTotal: 0,
      picoNivel: 1,
      muertes: 0
    };

    const updateNavXp = (minedIds) => {
      const el = document.getElementById('hud-mine-xp-badge');
      if (!el) return;
      if (isTeacherPreview) {
        el.innerHTML = '<i class="fas fa-eye me-1"></i>Vista Previa (0 XP)';
      } else {
        el.innerHTML = `<i class="fas fa-bolt me-1"></i>XP MineSQL: ${computeMineXp(minedIds)}/${MINE_MAX_XP}`;
      }
    };

    const shortName = String(userDoc?.nombre || user.displayName || user.email.split('@')[0]).trim().split(/\s+/)[0] || 'Minero';

    const controller = new MineSqlController({
      storageKey: `minesql_bastion_dcl_v1_${user.uid}`,
      isStaff,
      playerName: shortName,
      initialRemoteMined: Array.isArray(remoteStats.bloquesPicados) ? remoteStats.bloquesPicados : [],
      initialRemoteDeaths: Number(remoteStats.muertes || 0),
      onChallengeMined: async ({ challenge, firstTime, cleanRun, hintsUsed, errorsCount, minedIds, deaths, pickaxeLevel }) => {
        if (isTeacherPreview) {
          return { xpEarned: 0, newlyUnlockedMedals: [] };
        }

        const xpEarned = firstTime ? getChallengeXp(challenge) : 0;
        const newlyUnlockedMedals = [];
        const userLogros = Array.isArray(userDoc.logros) ? [...userDoc.logros] : [];

        const tryUnlock = (id) => {
          if (userLogros.some(l => l.id === id)) return;
          const cat = (window.MEDALLAS_CATALOGO || []).find(m => m.id === id);
          if (!cat) return;
          const entry = { id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() };
          userLogros.push(entry);
          newlyUnlockedMedals.push(entry);
        };

        const minedSet = new Set(minedIds);
        const tierCleared = (tId) => CHALLENGES.filter(c => !c.isGate && c.tier === tId).every(c => minedSet.has(c.id));
        if (tierCleared(1)) tryUnlock('mine_t1');
        if (tierCleared(2)) tryUnlock('mine_t2');
        if (tierCleared(3)) tryUnlock('mine_t3');
        if (tierCleared(4)) tryUnlock('mine_t4');
        if (minedIds.length >= CHALLENGES.length) tryUnlock('mine_all');
        if (cleanRun && challenge.tier >= 4) tryUnlock('mine_clean');

        const nextStats = {
          bloquesPicados: [...minedIds],
          picoNivel: pickaxeLevel,
          muertes: deaths,
          xpTotal: computeMineXp(minedIds),
          ultimoBloque: challenge.code,
          ultimaFecha: new Date().toISOString(),
          ultimaActividad: new Date().toISOString()
        };

        try {
          const payload = { mineSqlStats: nextStats };
          if (xpEarned > 0) payload.puntosTotal = fb.increment(xpEarned);
          if (newlyUnlockedMedals.length > 0) payload.logros = userLogros;

          await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), payload);
          userDoc.mineSqlStats = nextStats;
          if (xpEarned > 0) {
            userDoc.puntosTotal = (userDoc.puntosTotal || 0) + xpEarned;
            const ptsEl = document.getElementById('user-points');
            if (ptsEl) ptsEl.textContent = userDoc.puntosTotal;
          }
          if (newlyUnlockedMedals.length > 0) userDoc.logros = userLogros;
        } catch (err) {
          console.warn('[minesql] Error guardando progreso en Firestore:', err);
        }

        try {
          const nombreAlumno = userDoc.apellidos
            ? `${userDoc.nombre || ''} ${userDoc.apellidos}`.trim()
            : (userDoc.nombre || user.displayName || user.email.split('@')[0]);
          const tier = getTierById(challenge.tier);

          await fb.addDoc(fb.collection(db, 'partidas_mine_sql'), {
            uid: user.uid,
            email: user.email,
            nombreAlumno,
            claseId: claseId || null,
            bloqueId: challenge.id,
            bloqueCodigo: challenge.code,
            bloqueTitulo: challenge.title,
            tier: challenge.tier,
            material: tier.name,
            tipo: challenge.type,
            pistasUsadas: hintsUsed,
            erroresPrevios: errorsCount,
            xpGanada: xpEarned,
            fecha: fb.serverTimestamp()
          });
        } catch (err) {
          console.warn('[minesql] No se pudo registrar partida en partidas_mine_sql:', err);
        }

        updateNavXp(minedIds);
        return { xpEarned, newlyUnlockedMedals };
      }
    });

    document.getElementById('minesql-loading').classList.add('d-none');
    document.getElementById('minesql-root').classList.remove('d-none');
    controller.init();
    updateNavXp(controller.state.minedIds);
  } catch (err) {
    console.error('[minesql] Error:', err);
    document.getElementById('minesql-loading').innerHTML = `
      <div class="alert alert-danger mx-auto" style="max-width:560px;">
        <strong>Error iniciando MineSQL: Bastión DCL:</strong> ${escapeHtml(err.message)}
      </div>
    `;
  }
}

bootstrap();
