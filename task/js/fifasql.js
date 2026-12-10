/**
 * task/js/fifasql.js — Integración nativa de FIFASQL 26: Mánager RA5 en AprenderSQL.
 * - Verifica juegosActivos.fifa_sql y soporta Vista Previa Docente (con botón Solución).
 * - Carga los compañeros reales de la clase desde Firestore para partidos PvP.
 * - Persiste club, formación, 11 titular, stats entrenadas y ejercicios resueltos en usuarios/{uid}.fifaSqlStats.
 * - Registra actividad en partidas_fifa_sql, otorga XP (hasta 1800 XP) y desbloquea 6 medallas RA5.
 */

import { initTaskPage, getGameBackUrl } from './auth.js';
import { FifaSqlController } from '../../fifasql/js/controller.js';
import { FIFA_MAX_EXERCISE_XP, RA5_EXERCISES, loadFifaExercises } from '../../fifasql/js/exercises.js';
import { buildParticipantSnapshot } from '../../fifasql/js/tournament-engine.js';

const FIFA_MAX_MATCH_XP = 240;
const FIFA_MAX_TOTAL_XP = FIFA_MAX_EXERCISE_XP + FIFA_MAX_MATCH_XP; // 1560 + 240 = 1800 XP

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function loadClassmateRivals(db, fb, claseData, myUid) {
  const rivals = [];
  const ids = (claseData?.alumnosIds || []).filter(id => id && id !== myUid);
  const docenteId = claseData?.docenteId && claseData.docenteId !== myUid ? claseData.docenteId : null;
  const allIds = docenteId ? [docenteId, ...ids] : ids;
  if (!allIds.length) return rivals;

  try {
    for (let i = 0; i < allIds.length; i += 10) {
      const chunk = allIds.slice(i, i + 10);
      const snap = await fb.getDocs(fb.query(fb.collection(db, 'usuarios'), fb.where('__name__', 'in', chunk)));
      snap.forEach(d => {
        const data = d.data();
        const st = data.fifaSqlStats;
        if (!st || !st.teamId) return;
        const nombre = data.nombre
          ? `${data.nombre}${data.apellidos ? ' ' + data.apellidos.split(' ')[0] : ''}`.trim()
          : (data.email ? data.email.split('@')[0] : 'Compañero');
        rivals.push({
          uid: d.id,
          nombre: d.id === docenteId ? `${nombre} (Profe)` : nombre,
          teamId: st.teamId,
          formation: st.formation || '4-4-2',
          xiIds: st.xiIds || [],
          trainedStats: st.trainedStats || {},
          solvedIds: st.solvedIds || [],
          victorias: st.victorias || 0,
          empates: st.empates || 0,
          derrotas: st.derrotas || 0
        });
      });
    }
  } catch (err) {
    console.warn('[fifasql] No se pudieron cargar rivales de clase:', err);
  }
  return rivals;
}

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
    let claseData = null;
    if (claseId) {
      const cSnap = await fb.getDoc(fb.doc(db, 'clases', claseId));
      if (cSnap.exists()) {
        claseData = cSnap.data();
        if (!claseNombre && claseData.nombre) claseNombre = claseData.nombre;
        gameEnabled = Boolean(claseData.juegosActivos?.fifa_sql);
      }
    }

    if (claseNombre) {
      document.getElementById('fifasql-navbar-subtitle').textContent = `${claseNombre} · LaLiga 26/27 · 120 Retos RA5`;
    }

    if (!gameEnabled && !isStaff) {
      document.getElementById('fifasql-loading').classList.add('d-none');
      document.getElementById('fifasql-disabled-alert').classList.remove('d-none');
      return;
    }

    await loadFifaExercises(fb);
    if (!RA5_EXERCISES.length) {
      document.getElementById('fifasql-loading').innerHTML = `
        <div class="alert alert-warning mx-auto" style="max-width:560px;">
          <i class="fas fa-cloud-upload-alt me-2"></i>
          El banco de ejercicios de <strong>FIFASQL 26</strong> aún no se ha subido a Firebase.<br>
          <span class="small">El administrador puede subirlo en 1 clic desde <strong>Admin → Ejercicios</strong>.</span>
        </div>`;
      return;
    }

    const isTeacherPreview = !gameEnabled && isStaff;
    if (isTeacherPreview) {
      document.getElementById('fifasql-preview-badge')?.classList.remove('d-none');
    }

    const remoteStats = userDoc?.fifaSqlStats || {};
    let xpPartidos = Number(remoteStats.xpPartidos || 0);

    const updateNavXp = (xpEjercicios, xpMatches) => {
      const el = document.getElementById('hud-fifa-xp-badge');
      if (!el) return;
      if (isTeacherPreview) {
        el.innerHTML = '<i class="fas fa-eye me-1"></i>Vista Previa (0 XP)';
      } else {
        const total = Math.min(FIFA_MAX_TOTAL_XP, (Number(xpEjercicios) || 0) + (Number(xpMatches) || 0));
        el.innerHTML = `<i class="fas fa-bolt me-1"></i>XP FIFASQL: ${total}/${FIFA_MAX_TOTAL_XP}`;
      }
    };

    const nombreAlumno = userDoc.apellidos
      ? `${userDoc.nombre || ''} ${userDoc.apellidos}`.trim()
      : (userDoc.nombre || user.displayName || user.email.split('@')[0]);

    const shortName = String(userDoc?.nombre || user.displayName || user.email.split('@')[0]).trim().split(/\s+/)[0] || 'Míster';
    const classmateRivals = claseData ? await loadClassmateRivals(db, fb, claseData, user.uid) : [];

    const unlockMedals = (stateSummary, extra = {}) => {
      const userLogros = Array.isArray(userDoc.logros) ? [...userDoc.logros] : [];
      const newlyUnlocked = [];
      const tryUnlock = (id) => {
        if (userLogros.some(l => l.id === id)) return;
        const cat = (window.MEDALLAS_CATALOGO || []).find(m => m.id === id);
        if (!cat) return;
        const entry = { id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() };
        userLogros.push(entry);
        newlyUnlocked.push(entry);
      };

      const solvedCount = stateSummary.solvedIds.length;
      if (solvedCount >= 1) tryUnlock('fifa_first_train');
      if (solvedCount >= 15) tryUnlock('fifa_sql_master');
      if (solvedCount >= 40) tryUnlock('fifa_index_pro');
      if (solvedCount >= 80) tryUnlock('fifa_ra5_legend');
      if (stateSummary.victorias >= 1) tryUnlock('fifa_first_win');
      if (extra.pvpWin) tryUnlock('fifa_pvp_champ');

      return { userLogros, newlyUnlocked };
    };

    const persistStats = async (stateSummary, xpEarned = 0, extra = {}) => {
      const nowIso = new Date().toISOString();
      const nextStats = {
        ...stateSummary,
        xpPartidos,
        xpGlobalJuego: Math.min(FIFA_MAX_TOTAL_XP, (stateSummary.xpTotal || 0) + xpPartidos),
        ultimaActividad: nowIso
      };

      const payload = { fifaSqlStats: nextStats };
      let userLogros = Array.isArray(userDoc.logros) ? [...userDoc.logros] : [];
      let newlyUnlocked = [];

      // En Vista Previa Docente guardamos igualmente el equipo (para PvP/Copa), pero sin otorgar XP ni medallas
      if (!isTeacherPreview) {
        const resMedals = unlockMedals(stateSummary, extra);
        userLogros = resMedals.userLogros;
        newlyUnlocked = resMedals.newlyUnlocked;
        if (xpEarned > 0) payload.puntosTotal = fb.increment(xpEarned);
        if (newlyUnlocked.length > 0) payload.logros = userLogros;
      }

      try {
        await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), payload);
        userDoc.fifaSqlStats = nextStats;
        if (!isTeacherPreview && xpEarned > 0) {
          userDoc.puntosTotal = (userDoc.puntosTotal || 0) + xpEarned;
          const ptsEl = document.getElementById('user-points');
          if (ptsEl) ptsEl.textContent = userDoc.puntosTotal;
        }
        if (!isTeacherPreview && newlyUnlocked.length > 0) {
          userDoc.logros = userLogros;
          if (window.confetti) window.confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
          newlyUnlocked.forEach(m => controller.toast(`🏅 ¡Medalla desbloqueada! <strong>${m.icon} ${escapeHtml(m.name)}</strong>`));
        }
        updateNavXp(stateSummary.xpTotal, xpPartidos);
        return { ok: true };
      } catch (err) {
        console.warn('[fifasql] Error guardando fifaSqlStats en Firestore:', err);
        return { ok: false, error: err.message };
      }
    };

    const controller = new FifaSqlController({
      rootEl: document.getElementById('fifasql-app'),
      teacherMode: isStaff,
      canManageTournament: isStaff && Boolean(claseId),
      className: claseNombre || 'Mi Clase',
      currentUid: user.uid,
      managerName: shortName,
      initialState: remoteStats,
      classmateRivals,
      classTournament: claseData?.fifaTorneo || null,
      onRefreshTournament: claseId ? async () => {
        const s = await fb.getDoc(fb.doc(db, 'clases', claseId));
        if (!s.exists()) return { torneo: null, rivals: [] };
        claseData = s.data();
        const freshRivals = await loadClassmateRivals(db, fb, claseData, user.uid);
        return { torneo: claseData.fifaTorneo || null, rivals: freshRivals };
      } : null,
      onLoadClassParticipants: (isStaff && claseId) ? async (includeTeacher) => {
        const s = await fb.getDoc(fb.doc(db, 'clases', claseId));
        if (s.exists()) claseData = s.data();
        const freshRivals = await loadClassmateRivals(db, fb, claseData, user.uid);
        const list = freshRivals.map(r => buildParticipantSnapshot({
          uid: r.uid,
          nombre: r.nombre,
          fifaSqlStats: r
        })).filter(Boolean);
        if (includeTeacher && userDoc?.fifaSqlStats?.teamId) {
          const mySnap = buildParticipantSnapshot({
            uid: user.uid,
            nombre: `${shortName} (Profe)`,
            fifaSqlStats: userDoc.fifaSqlStats
          });
          if (mySnap) list.unshift(mySnap);
        }
        return list;
      } : null,
      onSaveTournament: (isStaff && claseId) ? async (torneoObj) => {
        await fb.updateDoc(fb.doc(db, 'clases', claseId), { fifaTorneo: torneoObj });
        if (claseData) claseData.fifaTorneo = torneoObj;
      } : null,
      onRewardChampion: (isStaff && claseId) ? async (torneoObj) => {
        const champUid = torneoObj?.campeon?.uid;
        if (!champUid) return;
        const userRef = fb.doc(db, 'usuarios', champUid);
        const snap = await fb.getDoc(userRef);
        if (!snap.exists()) return;
        const data = snap.data();
        const logros = Array.isArray(data.logros) ? [...data.logros] : [];
        const cat = (window.MEDALLAS_CATALOGO || []).find(m => m.id === 'fifa_cup_winner');
        if (cat && !logros.some(l => l.id === cat.id)) {
          logros.push({ id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() });
        }
        await fb.updateDoc(userRef, { puntosTotal: fb.increment(50), logros });
      } : null,
      onSaveTeam: async (stateSummary) => persistStats(stateSummary, 0),
      onStateChange: async (stateSummary) => persistStats(stateSummary, 0),
      onExerciseSolved: async ({ exercise, player, statLabel, oldVal, newVal, gain, stateSummary }) => {
        const xpEarned = isTeacherPreview ? 0 : exercise.xp;
        await persistStats(stateSummary, xpEarned);

        if (!isTeacherPreview) {
          try {
            await fb.addDoc(fb.collection(db, 'partidas_fifa_sql'), {
              uid: user.uid,
              email: user.email,
              nombreAlumno,
              claseId: claseId || null,
              tipoEvento: 'entrenamiento',
              ejercicioId: exercise.id,
              ejercicioCodigo: exercise.code,
              ejercicioTitulo: exercise.title,
              categoria: exercise.category,
              deporte: exercise.sport,
              clubNombre: stateSummary.teamName || '',
              jugadorNombre: player.name,
              atributo: statLabel,
              valorAnterior: oldVal,
              valorNuevo: newVal,
              mejora: gain,
              ovrMedio: stateSummary.ovrMedio,
              xpGanada: xpEarned,
              fecha: fb.serverTimestamp()
            });
          } catch (err) {
            console.warn('[fifasql] Error registrando entrenamiento en partidas_fifa_sql:', err);
          }
        }
      },
      onMatchFinished: async ({ rival, isPvp, result, outcome, stateSummary }) => {
        let xpEarned = 0;
        if (!isTeacherPreview && outcome === 'win' && xpPartidos < FIFA_MAX_MATCH_XP) {
          const rawBonus = isPvp ? 20 : 10;
          xpEarned = Math.min(rawBonus, FIFA_MAX_MATCH_XP - xpPartidos);
          xpPartidos += xpEarned;
          if (xpEarned > 0) controller.toast(`🏆 Victoria ${isPvp ? 'PvP' : 'IA'}: <strong>+${xpEarned} XP</strong>`);
        }

        await persistStats(stateSummary, xpEarned, { pvpWin: isPvp && outcome === 'win' });

        if (!isTeacherPreview) {
          try {
            await fb.addDoc(fb.collection(db, 'partidas_fifa_sql'), {
              uid: user.uid,
              email: user.email,
              nombreAlumno,
              claseId: claseId || null,
              tipoEvento: isPvp ? 'partido_pvp' : 'partido_ia',
              clubNombre: stateSummary.teamName || '',
              formacion: stateSummary.formation,
              ovrMedio: stateSummary.ovrMedio,
              rivalNombre: rival.managerName || rival.team?.name || 'Rival',
              rivalClub: rival.team?.name || '',
              rivalFormacion: rival.formation || '',
              golesLocal: result.homeGoals,
              golesVisitante: result.awayGoals,
              resultado: outcome,
              xpGanada: xpEarned,
              fecha: fb.serverTimestamp()
            });
          } catch (err) {
            console.warn('[fifasql] Error registrando partido en partidas_fifa_sql:', err);
          }
        }
      }
    });

    document.getElementById('fifasql-loading').classList.add('d-none');
    document.getElementById('fifasql-root').classList.remove('d-none');
    updateNavXp(remoteStats.xpTotal || 0, xpPartidos);
  } catch (err) {
    console.error('[fifasql] Error:', err);
    document.getElementById('fifasql-loading').innerHTML = `
      <div class="alert alert-danger mx-auto" style="max-width:560px;">
        <strong>Error iniciando FIFASQL 26:</strong> ${escapeHtml(err.message)}
      </div>
    `;
  }
}

bootstrap();
