/**
 * fifasql/js/app.js — Modo autónomo (sin Firebase, con guardado en localStorage y 3 rivales de demostración).
 */
import { FifaSqlController } from './controller.js';
import { LALIGA_TEAMS, getPlayersByTeam } from './laliga-data.js';
import { autoPickBestXI } from './match-engine.js';

const STORAGE_KEY = 'fifasql26_standalone_2627_v2';

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocal(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('localStorage save error:', e);
  }
}

// 3 compañeros de demostración con estilos tácticos distintos para probar el modo PvP en standalone
function buildDemoClassmates() {
  const specs = [
    { uid: 'demo_1', nombre: 'Lucía (2º ASIR)', teamId: 241, formation: '4-3-3', boost: 12, solved: 18, v: 4, e: 1, d: 2 },
    { uid: 'demo_2', nombre: 'Marc (2º ASIR)', teamId: 240, formation: '5-3-2', boost: 16, solved: 29, v: 6, e: 2, d: 1 },
    { uid: 'demo_3', nombre: 'Sofía (2º ASIR)', teamId: 243, formation: '3-5-2', boost: 8, solved: 11, v: 2, e: 3, d: 2 }
  ];
  return specs.map(sp => {
    const squad = getPlayersByTeam(sp.teamId);
    const trainedStats = {};
    squad.slice(0, 14).forEach(p => {
      trainedStats[String(p.id)] = [sp.boost, sp.boost, sp.boost, sp.boost, sp.boost, sp.boost];
    });
    const xiIds = autoPickBestXI(squad, trainedStats, sp.formation);
    return {
      uid: sp.uid,
      nombre: sp.nombre,
      teamId: sp.teamId,
      formation: sp.formation,
      xiIds,
      trainedStats,
      solvedIds: Array.from({ length: sp.solved }, (_, i) => i + 1),
      victorias: sp.v,
      empates: sp.e,
      derrotas: sp.d
    };
  });
}

const params = new URLSearchParams(window.location.search);
const teacherMode = params.get('teacher') === '1';

const rootEl = document.getElementById('fifasql-app');
const initialState = loadLocal();

new FifaSqlController({
  rootEl,
  teacherMode,
  currentUid: 'local_player',
  managerName: teacherMode ? 'Docente (Preview)' : 'Míster Local',
  initialState,
  classmateRivals: buildDemoClassmates(),
  allowLocalTournamentDemo: true,
  onSaveTeam: (summary) => { saveLocal(summary); return { ok: true }; },
  onStateChange: (summary) => { saveLocal(summary); return { ok: true }; },
  onExerciseSolved: ({ stateSummary }) => saveLocal(stateSummary),
  onMatchFinished: ({ stateSummary }) => saveLocal(stateSummary)
});

document.getElementById('btn-reset-standalone')?.addEventListener('click', () => {
  if (!confirm('¿Reiniciar tu club y todos los entrenamientos locales de FIFASQL 26?')) return;
  localStorage.removeItem(STORAGE_KEY);
  window.location.reload();
});
