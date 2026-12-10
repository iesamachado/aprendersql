/**
 * fifasql/js/controller.js
 * Controlador completo de FIFASQL 26: Mánager RA5.
 * Gestiona: Selección de club LaLiga 2025/26, campo táctico con 11 cartas FIFA animadas,
 * 6 formaciones, plantilla completa + sustituciones, Centro de Entrenamiento con 120 ejercicios RA5
 * (MariaDB + Linux), Estadio PvP contra compañeros de clase y Clubes IA, y Chuleta RA5.
 */

import { LALIGA_TEAMS, LALIGA_PLAYERS, getTeamById, getPlayersByTeam } from './laliga-data.js';
import { OptimizerEngine, StadiumSoundFX } from './optimizer-engine.js';
import { RA5_EXERCISES, OPT_CATEGORIES, SPORTS } from './exercises.js';
import {
  FORMATIONS,
  POS_ES,
  getPlayerLine,
  getStatMeta,
  computeTrainingGain,
  getPlayerEffectiveStats,
  computePlayerOvr,
  getPositionFit,
  getCardTier,
  autoPickBestXI,
  renderClubJerseySvg,
  evaluateLineup,
  buildAiClubSquad,
  simulateMatch
} from './match-engine.js';
import {
  buildParticipantSnapshot,
  createKnockoutTournament,
  simulateTournamentMatch,
  simulateCurrentRound,
  getNextPlayableMatch,
  renderBracketHtml
} from './tournament-engine.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class FifaSqlController {
  constructor(opts = {}) {
    this.rootEl = opts.rootEl;
    this.teacherMode = Boolean(opts.teacherMode);
    this.managerName = opts.managerName || 'Míster';
    this.onStateChange = opts.onStateChange || null;
    this.onSaveTeam = opts.onSaveTeam || null;
    this.onExerciseSolved = opts.onExerciseSolved || null;
    this.onMatchFinished = opts.onMatchFinished || null;
    this.onRefreshTournament = opts.onRefreshTournament || null;
    this.onSaveTournament = opts.onSaveTournament || null;
    this.onLoadClassParticipants = opts.onLoadClassParticipants || null;
    this.onRewardChampion = opts.onRewardChampion || null;
    this.currentUid = opts.currentUid || 'local_player';
    this.className = opts.className || 'Clase';
    this.classTournament = opts.classTournament || null;
    this.canManageTournament = Boolean(opts.canManageTournament || opts.allowLocalTournamentDemo);
    this.allowLocalTournamentDemo = Boolean(opts.allowLocalTournamentDemo);
    this.classmateRivals = Array.isArray(opts.classmateRivals) ? opts.classmateRivals : [];
    this.saveStatus = 'saved'; // 'saved' | 'saving' | 'unsaved' | 'error'
    this.lastSavedAt = null;

    this.sfx = new StadiumSoundFX();
    this.engine = new OptimizerEngine();

    // Estado persistible del mánager
    const init = opts.initialState || {};
    this.state = {
      teamId: init.teamId || null,
      formation: FORMATIONS[init.formation] ? init.formation : '4-4-2',
      xiIds: Array.isArray(init.xiIds) && init.xiIds.length === 11 ? init.xiIds.map(Number) : [],
      trainedStats: init.trainedStats && typeof init.trainedStats === 'object' ? JSON.parse(JSON.stringify(init.trainedStats)) : {},
      solvedIds: Array.isArray(init.solvedIds) ? [...new Set(init.solvedIds.map(Number))] : [],
      xpTotal: Number(init.xpTotal) || 0,
      partidosJugados: Number(init.partidosJugados) || 0,
      victorias: Number(init.victorias) || 0,
      empates: Number(init.empates) || 0,
      derrotas: Number(init.derrotas) || 0
    };

    // Estado UI local
    this.selectedPlayerId = null;
    this.swapSourceSlot = null; // índice 0..10 si estamos intercambiando un titular
    this.rosterFilter = 'ALL';

    // Estado del modal de Entrenamiento
    this.trainPlayerId = null;
    this.trainStatIdx = 0;
    this.trainCatFilter = 'all';
    this.trainSportFilter = 'all';
    this.trainOnlyUnsolved = true;
    this.currentExercise = null;
    this.hintLevel = 0;

    // Estado del modal de Estadio / Partido
    this.arenaTab = 'pvp'; // 'pvp' | 'ai'
    this.aiTier = 'cantera';
    this.matchTimer = null;
    this.matchSpeed = 1; // 1 o 4

    this._ensureValidTeamAndXI();
    this.renderShell();
    this.refreshMainUI();

    // Si el usuario aún no eligió club, abrir selector de clubes LaLiga
    if (!this.state.teamId) {
      this.openClubModal(true);
    }
  }

  setClassmateRivals(rivals = []) {
    this.classmateRivals = Array.isArray(rivals) ? rivals : [];
    const modal = this.rootEl.querySelector('#fs-match-modal');
    if (modal && modal.classList.contains('open') && this.arenaTab === 'pvp') {
      this._renderArenaBody();
    }
  }

  _ensureValidTeamAndXI() {
    if (!this.state.teamId) return;
    const team = getTeamById(this.state.teamId);
    if (!team) {
      this.state.teamId = null;
      return;
    }
    const squad = getPlayersByTeam(team.id);
    const validIds = new Set(squad.map(p => p.id));
    const currentValid = this.state.xiIds.length === 11 &&
      this.state.xiIds.every(id => validIds.has(id)) &&
      new Set(this.state.xiIds).size === 11;

    if (!currentValid) {
      this.state.xiIds = autoPickBestXI(squad, this.state.trainedStats, this.state.formation);
    }
    if (!this.selectedPlayerId || !validIds.has(this.selectedPlayerId)) {
      this.selectedPlayerId = this.state.xiIds[9] || this.state.xiIds[0] || squad[0]?.id || null;
    }
  }

  getTeam() {
    return this.state.teamId ? getTeamById(this.state.teamId) : null;
  }

  getSquad() {
    return this.state.teamId ? getPlayersByTeam(this.state.teamId) : [];
  }

  getLineupEval() {
    const team = this.getTeam();
    if (!team) return null;
    const squad = this.getSquad();
    const byId = new Map(squad.map(p => [p.id, p]));
    const xiPlayers = this.state.xiIds.map(id => byId.get(id)).filter(Boolean);
    return evaluateLineup(team, this.state.formation, xiPlayers, this.state.trainedStats);
  }

  getStateSummary() {
    const ev = this.getLineupEval();
    return {
      teamId: this.state.teamId,
      teamName: ev?.team?.name || null,
      formation: this.state.formation,
      xiIds: [...this.state.xiIds],
      trainedStats: JSON.parse(JSON.stringify(this.state.trainedStats)),
      solvedIds: [...this.state.solvedIds],
      xpTotal: this.state.xpTotal,
      partidosJugados: this.state.partidosJugados,
      victorias: this.state.victorias,
      empates: this.state.empates,
      derrotas: this.state.derrotas,
      ovrMedio: ev?.ovrMedio || 0
    };
  }

  async _notifyStateChange(explicit = false) {
    const fn = explicit && typeof this.onSaveTeam === 'function' ? this.onSaveTeam : this.onStateChange;
    if (typeof fn !== 'function') return;
    this.saveStatus = 'saving';
    this._updateSaveButtonUi();
    try {
      const res = await fn(this.getStateSummary());
      if (res && res.ok === false) {
        this.saveStatus = 'error';
        if (explicit) this.toast(`⚠️ No se pudo guardar el equipo: ${esc(res.error || 'Error de conexión')}`);
      } else {
        this.saveStatus = 'saved';
        this.lastSavedAt = new Date();
        if (explicit) {
          const ev = this.getLineupEval();
          this.toast(`💾 <strong>Equipo guardado</strong> (${esc(ev?.team?.name || '')} · ${this.state.formation} · OVR ${ev?.ovrMedio || '--'})`);
        }
      }
    } catch (e) {
      console.warn('onStateChange error:', e);
      this.saveStatus = 'error';
      if (explicit) this.toast('⚠️ Error guardando el equipo. Inténtalo de nuevo.');
    }
    this._updateSaveButtonUi();
  }

  _updateSaveButtonUi() {
    const btn = this.rootEl?.querySelector('#fs-btn-save-team');
    if (!btn) return;
    if (this.saveStatus === 'saving') {
      btn.className = 'btn btn-sm btn-info text-dark fw-bold';
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Guardando...';
    } else if (this.saveStatus === 'error') {
      btn.className = 'btn btn-sm btn-danger fw-bold';
      btn.innerHTML = '<i class="fa-solid fa-triangle-exclamation me-1"></i>Reintentar Guardar';
    } else if (this.lastSavedAt) {
      btn.className = 'btn btn-sm btn-outline-success fw-bold';
      btn.innerHTML = '<i class="fa-solid fa-floppy-disk me-1"></i>Guardado ✓';
    } else {
      btn.className = 'btn btn-sm btn-primary fw-bold';
      btn.innerHTML = '<i class="fa-solid fa-floppy-disk me-1"></i>Guardar Equipo';
    }
  }

  toast(msg) {
    const stack = this.rootEl.querySelector('#fs-toast-stack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'fs-toast';
    el.innerHTML = msg;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  // ─── Render Base Shell ─────────────────────────────────────────────────
  renderShell() {
    this.rootEl.innerHTML = `
      <div class="fifasql-root">
        <!-- Top HUD -->
        <div class="fs-topbar" id="fs-topbar"></div>

        <!-- Main Workspace: Tactical Pitch + Squad Panel -->
        <div class="fs-workspace">
          <!-- Left: Formations + Pitch -->
          <div>
            <div class="fs-formation-bar">
              <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div class="d-flex align-items-center gap-2">
                  <span class="small fw-bold text-uppercase text-info"><i class="fa-solid fa-chess-board me-1"></i>Formación Táctica</span>
                  <div class="fs-formation-btns" id="fs-formation-btns"></div>
                </div>
                <button class="btn btn-sm btn-outline-warning fw-bold" id="fs-btn-best-xi" title="Alinear automáticamente los mejores jugadores para esta formación">
                  <i class="fa-solid fa-wand-magic-sparkles me-1"></i>Mejor XI
                </button>
              </div>
              <div class="fs-form-desc" id="fs-form-desc"></div>
            </div>

            <div class="fs-pitch-wrap" id="fs-pitch-wrap">
              <svg class="fs-pitch-svg" viewBox="0 0 600 720" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="20" y="20" width="560" height="680" fill="none" stroke="#ffffff" stroke-width="3"/>
                <line x1="20" y1="360" x2="580" y2="360" stroke="#ffffff" stroke-width="3"/>
                <circle cx="300" cy="360" r="76" fill="none" stroke="#ffffff" stroke-width="3"/>
                <circle cx="300" cy="360" r="5" fill="#ffffff"/>
                <!-- Top Penalty Box (Rival) -->
                <rect x="140" y="20" width="320" height="118" fill="none" stroke="#ffffff" stroke-width="3"/>
                <rect x="220" y="20" width="160" height="48" fill="none" stroke="#ffffff" stroke-width="3"/>
                <path d="M 240 138 A 68 68 0 0 0 360 138" fill="none" stroke="#ffffff" stroke-width="3"/>
                <!-- Bottom Penalty Box (Propia) -->
                <rect x="140" y="582" width="320" height="118" fill="none" stroke="#ffffff" stroke-width="3"/>
                <rect x="220" y="652" width="160" height="48" fill="none" stroke="#ffffff" stroke-width="3"/>
                <path d="M 240 582 A 68 68 0 0 1 360 582" fill="none" stroke="#ffffff" stroke-width="3"/>
              </svg>
              <div id="fs-swap-banner-slot"></div>
              <div id="fs-pitch-cards"></div>
            </div>
          </div>

          <!-- Right: Inspector + Full Real Squad -->
          <div class="fs-side-panel">
            <div class="fs-sectors" id="fs-sectors"></div>

            <div class="fs-selected-inspector" id="fs-selected-inspector"></div>

            <div>
              <div class="d-flex align-items-center justify-content-between mb-2 flex-wrap gap-1">
                <span class="small fw-bold text-uppercase text-warning"><i class="fa-solid fa-users me-1"></i>Plantilla LaLiga 26/27</span>
                <div class="btn-group btn-group-sm" id="fs-roster-filters">
                  <button class="btn btn-outline-light active" data-rf="ALL">Todos</button>
                  <button class="btn btn-outline-light" data-rf="GK">POR</button>
                  <button class="btn btn-outline-light" data-rf="DEF">DEF</button>
                  <button class="btn btn-outline-light" data-rf="MID">MED</button>
                  <button class="btn btn-outline-light" data-rf="FWD">DEL</button>
                </div>
              </div>
              <div class="fs-roster-list" id="fs-roster-list"></div>
            </div>
          </div>
        </div>

        <!-- Modal: Selección de Club LaLiga -->
        <div class="fs-modal-backdrop" id="fs-club-modal">
          <div class="fs-modal">
            <div class="fs-modal-header">
              <div>
                <h5 class="mb-0 fw-bold text-warning"><i class="fa-solid fa-shield-halved me-2"></i>Elige tu Club de LaLiga EA Sports 2026/27</h5>
                <div class="small text-secondary">Todos los equipos arrancan en pretemporada con estadísticas bajas (~46-54). ¡Entrena a tus estrellas con retos RA5!</div>
              </div>
              <button class="btn btn-sm btn-outline-light" id="fs-club-close"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div class="fs-modal-body">
              <div class="fs-club-grid" id="fs-club-grid"></div>
            </div>
          </div>
        </div>

        <!-- Modal: Centro de Entrenamiento RA5 (120 ejercicios) -->
        <div class="fs-modal-backdrop" id="fs-train-modal">
          <div class="fs-modal">
            <div class="fs-modal-header">
              <div>
                <h5 class="mb-0 fw-bold text-success"><i class="fa-solid fa-dumbbell me-2"></i>Centro de Entrenamiento — Optimización RA5</h5>
                <div class="small text-secondary" id="fs-train-subtitle">Resuelve ejercicios reales de MariaDB / Linux para subir estadísticas de tu jugador.</div>
              </div>
              <div class="d-flex align-items-center gap-2">
                <button class="btn btn-sm btn-outline-info" id="fs-open-chuleta-from-train"><i class="fa-solid fa-book me-1"></i>Chuleta RA5</button>
                <button class="btn btn-sm btn-outline-light" id="fs-train-close"><i class="fa-solid fa-xmark"></i></button>
              </div>
            </div>
            <div class="fs-modal-body" id="fs-train-body"></div>
          </div>
        </div>

        <!-- Modal: Estadio (PvP Clase + Clubes IA) -->
        <div class="fs-modal-backdrop" id="fs-match-modal">
          <div class="fs-modal">
            <div class="fs-modal-header">
              <div>
                <h5 class="mb-0 fw-bold text-warning"><i class="fa-solid fa-futbol me-2"></i>Estadio FIFASQL — Jugar Partido</h5>
                <div class="small text-secondary">Reta a tus compañeros de clase o a cualquier club de LaLiga. Tu formación y stats entrenadas deciden cada duelo.</div>
              </div>
              <button class="btn btn-sm btn-outline-light" id="fs-match-close"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div class="fs-modal-body" id="fs-match-body"></div>
          </div>
        </div>

        <!-- Modal: Chuleta RA5 -->
        <div class="fs-modal-backdrop" id="fs-chuleta-modal">
          <div class="fs-modal" style="max-width: 900px;">
            <div class="fs-modal-header">
              <h5 class="mb-0 fw-bold text-info"><i class="fa-solid fa-book-open me-2"></i>Chuleta Rápida — 2º ASIR RA5 Optimización de BBDD</h5>
              <button class="btn btn-sm btn-outline-light" id="fs-chuleta-close"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div class="fs-modal-body" id="fs-chuleta-body"></div>
          </div>
        </div>

        <div class="fs-toast-stack" id="fs-toast-stack"></div>
      </div>
    `;

    this._bindStaticEvents();
    this._renderChuleta();
  }

  _bindStaticEvents() {
    this.rootEl.querySelector('#fs-btn-best-xi').addEventListener('click', () => {
      if (!this.state.teamId) return;
      this.sfx.playClick();
      this.state.xiIds = autoPickBestXI(this.getSquad(), this.state.trainedStats, this.state.formation);
      this.swapSourceSlot = null;
      this.refreshMainUI();
      this._notifyStateChange();
      this.toast('✨ Mejor XI alineado automáticamente para ' + this.state.formation);
    });

    this.rootEl.querySelectorAll('#fs-roster-filters button').forEach(btn => {
      btn.addEventListener('click', () => {
        this.rosterFilter = btn.dataset.rf;
        this.rootEl.querySelectorAll('#fs-roster-filters button').forEach(b => b.classList.toggle('active', b === btn));
        this._renderRosterList();
      });
    });

    // Cerrar modales
    this.rootEl.querySelector('#fs-club-close').addEventListener('click', () => {
      if (!this.state.teamId) {
        this.toast('Elige primero un club de LaLiga para comenzar.');
        return;
      }
      this._closeModal('#fs-club-modal');
    });
    this.rootEl.querySelector('#fs-train-close').addEventListener('click', () => this._closeModal('#fs-train-modal'));
    this.rootEl.querySelector('#fs-match-close').addEventListener('click', () => {
      this._stopMatchTimer();
      this._closeModal('#fs-match-modal');
    });
    this.rootEl.querySelector('#fs-chuleta-close').addEventListener('click', () => this._closeModal('#fs-chuleta-modal'));
    this.rootEl.querySelector('#fs-open-chuleta-from-train').addEventListener('click', () => this._openModal('#fs-chuleta-modal'));
  }

  _openModal(sel) {
    this.rootEl.querySelector(sel)?.classList.add('open');
  }

  _closeModal(sel) {
    this.rootEl.querySelector(sel)?.classList.remove('open');
  }

  // ─── Main UI Refresh ───────────────────────────────────────────────────
  refreshMainUI() {
    this._renderTopBar();
    this._renderFormationBar();
    this._renderPitch();
    this._renderSectors();
    this._renderSelectedInspector();
    this._renderRosterList();
  }

  _renderTopBar() {
    const bar = this.rootEl.querySelector('#fs-topbar');
    const ev = this.getLineupEval();
    const team = ev?.team;

    bar.innerHTML = `
      <div class="fs-club-badge">
        ${team ? renderClubJerseySvg(team, 46) : '<span class="fs-2">⚽</span>'}
        <div>
          <div class="fs-club-name">${team ? esc(team.name) : 'Sin club seleccionado'}</div>
          <div class="fs-club-sub">Mánager: <strong>${esc(this.managerName)}</strong> · ${team ? `${this.getSquad().length} jugadores reales 26/27` : 'Elige tu club de LaLiga'}</div>
        </div>
      </div>

      <div class="fs-hud-pills">
        <span class="fs-pill fs-pill-ovr" title="Media global del 11 titular"><i class="fa-solid fa-star"></i>OVR XI: ${ev ? ev.ovrMedio : '--'}</span>
        <span class="fs-pill fs-pill-xp" title="Ejercicios RA5 completados"><i class="fa-solid fa-bolt"></i>${this.state.solvedIds.length} / ${RA5_EXERCISES.length} Retos</span>
        <span class="fs-pill fs-pill-rec" title="Victorias - Empates - Derrotas"><i class="fa-solid fa-trophy"></i>${this.state.victorias}V · ${this.state.empates}E · ${this.state.derrotas}D</span>
      </div>

      <div class="d-flex flex-wrap gap-2">
        <button class="btn btn-sm btn-primary fw-bold" id="fs-btn-save-team" title="Guardar club, formación y 11 titular en tu perfil (se guarda automáticamente al hacer cambios)">
          <i class="fa-solid fa-floppy-disk me-1"></i>Guardar Equipo
        </button>
        <button class="btn btn-sm btn-success fw-bold px-3" id="fs-btn-open-train">
          <i class="fa-solid fa-dumbbell me-1"></i>Entrenar RA5
        </button>
        <button class="btn btn-sm btn-warning fw-bold px-3 text-dark" id="fs-btn-open-match">
          <i class="fa-solid fa-futbol me-1"></i>Jugar Partido
        </button>
        <button class="btn btn-sm ${this.classTournament ? 'btn-warning text-dark' : 'btn-outline-warning'} fw-bold" id="fs-btn-open-cup" title="${this.canManageTournament ? 'Crear y simular el Torneo de Eliminatorias de tu clase' : 'Ver la Copa de Eliminatorias de tu clase'}">
          <i class="fa-solid fa-trophy me-1"></i>${this.canManageTournament && !this.classTournament ? 'Crear Copa' : 'Copa'}
        </button>
        <button class="btn btn-sm btn-outline-info" id="fs-btn-open-chuleta" title="Guía rápida RA5">
          <i class="fa-solid fa-book"></i>
        </button>
        <button class="btn btn-sm btn-outline-light" id="fs-btn-change-club" title="Cambiar club de LaLiga">
          <i class="fa-solid fa-shirt me-1"></i>Club
        </button>
        <button class="btn btn-sm btn-outline-secondary" id="fs-btn-mute" title="Sonido">
          <i class="fa-solid ${this.sfx.muted ? 'fa-volume-xmark' : 'fa-volume-high'}"></i>
        </button>
      </div>
    `;

    this._updateSaveButtonUi();
    bar.querySelector('#fs-btn-save-team').addEventListener('click', () => {
      if (!this.state.teamId) return this.openClubModal(true);
      this.sfx.playClick();
      this._notifyStateChange(true);
    });
    bar.querySelector('#fs-btn-open-train').addEventListener('click', () => {
      if (!this.state.teamId) return this.openClubModal(true);
      this.openTrainingModal(this.selectedPlayerId || this.state.xiIds[0]);
    });
    bar.querySelector('#fs-btn-open-match').addEventListener('click', () => {
      if (!this.state.teamId) return this.openClubModal(true);
      this.openMatchModal('pvp');
    });
    bar.querySelector('#fs-btn-open-cup')?.addEventListener('click', () => {
      if (!this.state.teamId) return this.openClubModal(true);
      this.openMatchModal('cup');
    });
    bar.querySelector('#fs-btn-open-chuleta').addEventListener('click', () => this._openModal('#fs-chuleta-modal'));
    bar.querySelector('#fs-btn-change-club').addEventListener('click', () => this.openClubModal(false));
    bar.querySelector('#fs-btn-mute').addEventListener('click', () => {
      this.sfx.muted = !this.sfx.muted;
      this._renderTopBar();
    });
  }

  _renderFormationBar() {
    const wrap = this.rootEl.querySelector('#fs-formation-btns');
    const desc = this.rootEl.querySelector('#fs-form-desc');
    const cur = FORMATIONS[this.state.formation] || FORMATIONS['4-4-2'];

    wrap.innerHTML = Object.keys(FORMATIONS).map(k => `
      <button class="fs-form-btn ${k === this.state.formation ? 'active' : ''}" data-form="${k}">${k}</button>
    `).join('');

    desc.innerHTML = `<strong>${cur.name} (${cur.badge}):</strong> ${cur.desc} <span class="text-secondary ms-1">[${cur.counts.DEF} DEF · ${cur.counts.MID} MED · ${cur.counts.FWD} DEL]</span>`;

    wrap.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextF = btn.dataset.form;
        if (nextF === this.state.formation) return;
        this.sfx.playClick();
        this.state.formation = nextF;
        // Reacomodamos inteligentemente el 11 si el usuario quiere mantener sus titulares o reordenar
        if (this.state.teamId) {
          this.state.xiIds = autoPickBestXI(this.getSquad(), this.state.trainedStats, nextF);
        }
        this.swapSourceSlot = null;
        this.refreshMainUI();
        this._notifyStateChange();
      });
    });
  }

  _renderSectors() {
    const el = this.rootEl.querySelector('#fs-sectors');
    const ev = this.getLineupEval();
    if (!ev) { el.innerHTML = ''; return; }
    el.innerHTML = `
      <div class="fs-sector-box"><div class="fs-sector-label">ATA (${ev.counts.FWD})</div><div class="fs-sector-val text-danger">${ev.attRating}</div></div>
      <div class="fs-sector-box"><div class="fs-sector-label">MED (${ev.counts.MID})</div><div class="fs-sector-val text-info">${ev.midRating}</div></div>
      <div class="fs-sector-box"><div class="fs-sector-label">DEF (${ev.counts.DEF})</div><div class="fs-sector-val text-success">${ev.defRating}</div></div>
      <div class="fs-sector-box"><div class="fs-sector-label">POR (1)</div><div class="fs-sector-val text-warning">${ev.gkRating}</div></div>
    `;
  }

  _renderPitch() {
    const cardsHost = this.rootEl.querySelector('#fs-pitch-cards');
    const bannerSlot = this.rootEl.querySelector('#fs-swap-banner-slot');
    const team = this.getTeam();
    if (!team) {
      cardsHost.innerHTML = '<div class="text-center text-light pt-5">Elige un club de LaLiga para ver tus cartas en el campo.</div>';
      bannerSlot.innerHTML = '';
      return;
    }

    const squad = this.getSquad();
    const byId = new Map(squad.map(p => [p.id, p]));
    const form = FORMATIONS[this.state.formation];

    if (this.swapSourceSlot !== null) {
      const sp = byId.get(this.state.xiIds[this.swapSourceSlot]);
      bannerSlot.innerHTML = `
        <div class="fs-swap-banner">
          <span><i class="fa-solid fa-right-left me-1"></i>Sustituyendo a <strong>${esc(sp?.name || '')}</strong>: haz clic en otra carta o en un suplente</span>
          <button class="btn btn-xs btn-dark py-0 px-2" id="fs-cancel-swap">Cancelar</button>
        </div>`;
      bannerSlot.querySelector('#fs-cancel-swap').addEventListener('click', () => {
        this.swapSourceSlot = null;
        this._renderPitch();
        this._renderRosterList();
      });
    } else {
      bannerSlot.innerHTML = '';
    }

    cardsHost.innerHTML = form.slots.map((slot, idx) => {
      const p = byId.get(this.state.xiIds[idx]);
      if (!p) return '';
      const { stats, totalBoost } = getPlayerEffectiveStats(p, this.state.trainedStats);
      const ovr = computePlayerOvr(p, stats);
      const tier = getCardTier(ovr);
      const fit = getPositionFit(p, slot);
      const meta = getStatMeta(p);
      const isSelected = p.id === this.selectedPlayerId;
      const isSwapTarget = this.swapSourceSlot !== null && this.swapSourceSlot !== idx;

      // 2 stats más relevantes para la mini-carta
      const line = getPlayerLine(p.pos);
      const pair = line === 'GK' ? [3, 0] : line === 'DEF' ? [4, 5] : line === 'MID' ? [2, 3] : [1, 0];

      return `
        <div class="fut-card tier-${tier} ${isSelected ? 'is-selected' : ''} ${isSwapTarget ? 'is-swap-target' : ''}"
             style="left: ${slot.x}%; top: ${slot.y}%;"
             data-slot-idx="${idx}" data-player-id="${p.id}"
             title="${esc(p.name)} (${POS_ES[p.pos] || p.pos}) · OVR ${ovr} · ${fit.label}">
          ${totalBoost > 0 ? `<span class="fut-boost-badge">+${totalBoost}</span>` : ''}
          <div class="fut-card-top">
            <div class="fut-ovr-col">
              <span class="fut-ovr">${ovr}</span>
              <span class="fut-pos">${POS_ES[p.pos] || p.pos}</span>
              <span class="fut-fit-dot ${fit.status}" title="${fit.label}"></span>
            </div>
            <div class="fut-jersey-box">${renderClubJerseySvg(team, 40)}</div>
          </div>
          <div class="fut-divider"></div>
          <div class="fut-name">${esc(p.name)}</div>
          <div class="fut-mini-stats">
            <span>${stats[pair[0]]} ${meta[pair[0]].short}</span>
            <span>${stats[pair[1]]} ${meta[pair[1]].short}</span>
          </div>
          <div class="fut-slot-tag">${slot.role}</div>
        </div>
      `;
    }).join('');

    cardsHost.querySelectorAll('.fut-card').forEach(card => {
      card.addEventListener('click', () => {
        const slotIdx = Number(card.dataset.slotIdx);
        const pid = Number(card.dataset.playerId);
        this.sfx.playClick();

        if (this.swapSourceSlot !== null) {
          if (this.swapSourceSlot !== slotIdx) {
            const tmp = this.state.xiIds[this.swapSourceSlot];
            this.state.xiIds[this.swapSourceSlot] = this.state.xiIds[slotIdx];
            this.state.xiIds[slotIdx] = tmp;
            this.toast('🔄 Posiciones intercambiadas en el campo.');
            this._notifyStateChange();
          }
          this.swapSourceSlot = null;
          this.selectedPlayerId = pid;
          this.refreshMainUI();
          return;
        }

        this.selectedPlayerId = pid;
        this._renderPitch();
        this._renderSelectedInspector();
      });

      card.addEventListener('dblclick', () => {
        const pid = Number(card.dataset.playerId);
        this.openTrainingModal(pid);
      });
    });
  }

  _renderSelectedInspector() {
    const box = this.rootEl.querySelector('#fs-selected-inspector');
    const team = this.getTeam();
    const squad = this.getSquad();
    const p = squad.find(x => x.id === this.selectedPlayerId) || squad[0];
    if (!team || !p) {
      box.innerHTML = '<div class="small text-secondary">Selecciona una carta del campo para ver sus estadísticas y entrenarla.</div>';
      return;
    }

    const { stats, deltas, totalBoost } = getPlayerEffectiveStats(p, this.state.trainedStats);
    const ovr = computePlayerOvr(p, stats);
    const meta = getStatMeta(p);
    const xiIdx = this.state.xiIds.indexOf(p.id);
    const slot = xiIdx >= 0 ? FORMATIONS[this.state.formation].slots[xiIdx] : null;
    const fit = slot ? getPositionFit(p, slot) : null;

    box.innerHTML = `
      <div class="d-flex align-items-center justify-content-between gap-2">
        <div class="d-flex align-items-center gap-2">
          ${renderClubJerseySvg(team, 42)}
          <div>
            <div class="fw-bold text-white">${esc(p.name)} <span class="badge bg-warning text-dark ms-1">${ovr}</span></div>
            <div class="small text-secondary">${POS_ES[p.pos] || p.pos} · ${p.age} años · ${esc(p.nat)}</div>
            ${fit ? `<div class="small ${fit.status === 'natural' ? 'text-success' : fit.status === 'secondary' ? 'text-warning' : 'text-danger'}">${fit.label}</div>` : '<div class="small text-info">En el banquillo</div>'}
          </div>
        </div>
        ${totalBoost > 0 ? `<span class="badge bg-success">+${totalBoost} pts entrenados</span>` : ''}
      </div>

      <div class="fs-stat-grid">
        ${meta.map((m, i) => `
          <div class="fs-stat-chip">
            <div class="s-lbl">${m.icon} ${m.short}</div>
            <div class="s-val ${stats[i] >= 80 ? 'text-warning' : stats[i] >= 65 ? 'text-info' : 'text-light'}">${stats[i]}</div>
            ${deltas[i] > 0 ? `<div class="s-delta">+${deltas[i]}</div>` : ''}
          </div>
        `).join('')}
      </div>

      <div class="d-flex gap-2 mt-2">
        <button class="btn btn-sm btn-success fw-bold flex-fill" id="fs-insp-train">
          <i class="fa-solid fa-dumbbell me-1"></i>Entrenar Jugador
        </button>
        ${xiIdx >= 0 ? `
          <button class="btn btn-sm btn-outline-info fw-bold" id="fs-insp-swap">
            <i class="fa-solid fa-right-left me-1"></i>Cambiar
          </button>` : ''}
      </div>
    `;

    box.querySelector('#fs-insp-train').addEventListener('click', () => this.openTrainingModal(p.id));
    box.querySelector('#fs-insp-swap')?.addEventListener('click', () => {
      this.swapSourceSlot = xiIdx;
      this._renderPitch();
      this._renderRosterList();
    });
  }

  _renderRosterList() {
    const list = this.rootEl.querySelector('#fs-roster-list');
    const squad = this.getSquad();
    if (!squad.length) { list.innerHTML = ''; return; }

    const xiSet = new Set(this.state.xiIds);
    const enriched = squad
      .filter(p => this.rosterFilter === 'ALL' || getPlayerLine(p.pos) === this.rosterFilter)
      .map(p => {
        const { stats, totalBoost } = getPlayerEffectiveStats(p, this.state.trainedStats);
        return { p, ovr: computePlayerOvr(p, stats), totalBoost, isXi: xiSet.has(p.id) };
      })
      .sort((a, b) => (b.isXi - a.isXi) || (b.ovr - a.ovr));

    list.innerHTML = enriched.map(({ p, ovr, totalBoost, isXi }) => `
      <div class="fs-roster-row ${isXi ? 'is-xi' : ''}" data-pid="${p.id}">
        <div class="d-flex align-items-center gap-2 min-w-0">
          <div class="fs-roster-ovr tier-${getCardTier(ovr)}">${ovr}</div>
          <div class="min-w-0">
            <div class="fw-bold small text-truncate text-white">
              ${esc(p.name)}
              ${totalBoost > 0 ? `<span class="text-success ms-1" style="font-size:0.7rem;">+${totalBoost}</span>` : ''}
            </div>
            <div style="font-size:0.7rem;" class="text-secondary">
              <span class="badge bg-dark border border-secondary me-1">${POS_ES[p.pos] || p.pos}</span>
              ${isXi ? '<span class="text-success fw-bold">Titular</span>' : 'Suplente'}
            </div>
          </div>
        </div>
        <div class="d-flex gap-1 flex-shrink-0">
          ${!isXi ? `<button class="btn btn-sm btn-outline-info py-0 px-2 fs-btn-sub-in" data-pid="${p.id}" title="${this.swapSourceSlot !== null ? 'Meter por el titular seleccionado' : 'Alinear en el 11 titular'}">${this.swapSourceSlot !== null ? 'Entrar' : 'Alinear'}</button>` : ''}
          <button class="btn btn-sm btn-outline-success py-0 px-2 fs-btn-row-train" data-pid="${p.id}" title="Entrenar"><i class="fa-solid fa-dumbbell"></i></button>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('.fs-roster-row').forEach(row => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        this.selectedPlayerId = Number(row.dataset.pid);
        this._renderPitch();
        this._renderSelectedInspector();
      });
    });

    list.querySelectorAll('.fs-btn-row-train').forEach(btn => {
      btn.addEventListener('click', () => this.openTrainingModal(Number(btn.dataset.pid)));
    });

    list.querySelectorAll('.fs-btn-sub-in').forEach(btn => {
      btn.addEventListener('click', () => {
        const subId = Number(btn.dataset.pid);
        const subP = squad.find(x => x.id === subId);
        if (!subP) return;
        this.sfx.playClick();

        let targetSlot = this.swapSourceSlot;
        if (targetSlot === null) {
          // Busca el mejor hueco natural en la formación actual
          const form = FORMATIONS[this.state.formation];
          let bestFit = -1;
          form.slots.forEach((sl, idx) => {
            const f = getPositionFit(subP, sl).factor;
            if (f > bestFit) { bestFit = f; targetSlot = idx; }
          });
        }
        const outP = squad.find(x => x.id === this.state.xiIds[targetSlot]);
        this.state.xiIds[targetSlot] = subId;
        this.swapSourceSlot = null;
        this.selectedPlayerId = subId;
        this.refreshMainUI();
        this._notifyStateChange();
        this.toast(`🔄 <strong>${esc(subP.name)}</strong> entra al XI titular por ${esc(outP?.name || '')}.`);
      });
    });
  }

  // ─── Modal 1: Selección de Club LaLiga 2025/26 ─────────────────────────
  openClubModal(mandatory = false) {
    const grid = this.rootEl.querySelector('#fs-club-grid');
    grid.innerHTML = LALIGA_TEAMS.map(t => {
      const count = getPlayersByTeam(t.id).length;
      const isCur = t.id === this.state.teamId;
      return `
        <div class="fs-club-card ${isCur ? 'active' : ''}" data-tid="${t.id}">
          <div class="mb-2">${renderClubJerseySvg(t, 64)}</div>
          <div class="fw-bold text-white small">${esc(t.name)}</div>
          <div class="text-secondary" style="font-size:0.72rem;">${count} jugadores reales</div>
          ${isCur ? '<span class="badge bg-success mt-1">Tu Club</span>' : '<span class="badge bg-dark border border-secondary mt-1">Elegir</span>'}
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.fs-club-card').forEach(card => {
      card.addEventListener('click', () => {
        const tid = Number(card.dataset.tid);
        this.sfx.playClick();
        this.state.teamId = tid;
        this.state.xiIds = autoPickBestXI(getPlayersByTeam(tid), this.state.trainedStats, this.state.formation);
        this.selectedPlayerId = this.state.xiIds[9] || this.state.xiIds[0];
        this.swapSourceSlot = null;
        this._closeModal('#fs-club-modal');
        this.refreshMainUI();
        this._notifyStateChange();
        const t = getTeamById(tid);
        this.toast(`🏟️ ¡Bienvenido al banquillo de <strong>${esc(t.name)}</strong>!`);
      });
    });

    this.rootEl.querySelector('#fs-club-close').style.display = mandatory ? 'none' : '';
    this._openModal('#fs-club-modal');
  }

  // ─── Modal 2: Centro de Entrenamiento RA5 (120 ejercicios) ─────────────
  openTrainingModal(playerId) {
    const squad = this.getSquad();
    const p = squad.find(x => x.id === playerId) || squad.find(x => x.id === this.state.xiIds[0]) || squad[0];
    if (!p) return;

    this.trainPlayerId = p.id;
    // Selecciona por defecto la stat más importante para su línea
    const line = getPlayerLine(p.pos);
    this.trainStatIdx = line === 'GK' ? 3 : line === 'DEF' ? 4 : line === 'MID' ? 2 : 1;

    if (!this.currentExercise || this.state.solvedIds.includes(this.currentExercise.id)) {
      this._pickNextExercise();
    } else {
      this._loadExerciseIntoEngine(this.currentExercise);
    }

    this._renderTrainingBody();
    this._openModal('#fs-train-modal');
  }

  _getFilteredExercises() {
    return RA5_EXERCISES.filter(ex => {
      if (this.trainCatFilter !== 'all' && ex.category !== this.trainCatFilter) return false;
      if (this.trainSportFilter !== 'all' && ex.sport !== this.trainSportFilter) return false;
      if (this.trainOnlyUnsolved && this.state.solvedIds.includes(ex.id)) return false;
      return true;
    });
  }

  _pickNextExercise(random = false) {
    let list = this._getFilteredExercises();
    if (!list.length) {
      // Si no quedan pendientes con ese filtro, busca cualquier pendiente global
      list = RA5_EXERCISES.filter(ex => !this.state.solvedIds.includes(ex.id));
    }
    if (!list.length) list = RA5_EXERCISES;
    const chosen = random ? list[Math.floor(Math.random() * list.length)] : list[0];
    this._loadExerciseIntoEngine(chosen);
  }

  _loadExerciseIntoEngine(ex) {
    this.currentExercise = ex;
    this.hintLevel = 0;
    this.engine.reset(ex.initialState || {});
  }

  _renderTrainingBody() {
    const body = this.rootEl.querySelector('#fs-train-body');
    const team = this.getTeam();
    const squad = this.getSquad();
    const p = squad.find(x => x.id === this.trainPlayerId) || squad[0];
    if (!p || !this.currentExercise) return;

    const ex = this.currentExercise;
    const { stats, deltas } = getPlayerEffectiveStats(p, this.state.trainedStats);
    const ovr = computePlayerOvr(p, stats);
    const meta = getStatMeta(p);
    const alreadySolved = this.state.solvedIds.includes(ex.id);
    const predictedGain = computeTrainingGain(stats[this.trainStatIdx], ex.statBoost);
    const filteredList = this._getFilteredExercises();
    const catInfo = OPT_CATEGORIES.find(c => c.id === ex.category);

    this.rootEl.querySelector('#fs-train-subtitle').innerHTML =
      `Progreso RA5: <strong class="text-warning">${this.state.solvedIds.length} / ${RA5_EXERCISES.length}</strong> ejercicios únicos resueltos · XP acumulado: <strong class="text-success">${this.state.xpTotal} XP</strong>`;

    body.innerHTML = `
      <div class="fs-train-grid">
        <!-- Columna Izquierda: Jugador + Selector de Estadística -->
        <div>
          <div class="p-3 rounded-3 mb-2" style="background: rgba(15,23,42,0.88); border: 1px solid rgba(245,158,11,0.3);">
            <div class="d-flex align-items-center gap-2 mb-2">
              ${renderClubJerseySvg(team, 46)}
              <div class="min-w-0 flex-fill">
                <select class="form-select form-select-sm bg-dark text-white border-secondary fw-bold" id="fs-train-player-sel">
                  ${squad.map(sp => {
                    const st = getPlayerEffectiveStats(sp, this.state.trainedStats).stats;
                    const o = computePlayerOvr(sp, st);
                    return `<option value="${sp.id}" ${sp.id === p.id ? 'selected' : ''}>[${o}] ${esc(sp.name)} (${POS_ES[sp.pos] || sp.pos})</option>`;
                  }).join('')}
                </select>
                <div class="small text-warning fw-bold mt-1">OVR actual: ${ovr} · ${POS_ES[p.pos] || p.pos}</div>
              </div>
            </div>

            <div class="small text-secondary fw-bold mb-2">Elige qué atributo entrenar con este reto:</div>
            <div id="fs-train-stat-btns">
              ${meta.map((m, idx) => {
                const gain = computeTrainingGain(stats[idx], ex.statBoost);
                return `
                  <button class="fs-stat-pick-btn ${idx === this.trainStatIdx ? 'active' : ''}" data-sidx="${idx}">
                    <span>${m.icon} <strong>${m.short}</strong> <span class="small text-secondary">${m.name}</span></span>
                    <span>
                      <strong class="font-monospace">${stats[idx]}</strong>
                      ${deltas[idx] > 0 ? `<span class="small text-info">(+${deltas[idx]})</span>` : ''}
                      ${!alreadySolved ? `<span class="badge bg-success ms-1">+${gain}</span>` : ''}
                    </span>
                  </button>
                `;
              }).join('')}
            </div>
            <div class="small text-secondary mt-2" style="font-size:0.72rem;">
              <i class="fa-solid fa-circle-info text-info me-1"></i>
              A partir de 78/88/94 los incrementos tienen rendimientos decrecientes (tope 99). ¡Planifica bien a quién entrenas!
            </div>
          </div>
        </div>

        <!-- Columna Derecha: Catálogo 120 Retos + Consola MariaDB / Linux -->
        <div class="d-flex flex-column gap-2">
          <!-- Filtros de 120 Ejercicios -->
          <div class="d-flex flex-wrap align-items-center gap-2">
            <select class="form-select form-select-sm bg-dark text-light border-secondary" id="fs-cat-filter" style="max-width: 230px;">
              <option value="all">Todas las categorías (120)</option>
              ${OPT_CATEGORIES.map(c => `<option value="${c.id}" ${this.trainCatFilter === c.id ? 'selected' : ''}>${c.icon} ${esc(c.name)}</option>`).join('')}
            </select>
            <select class="form-select form-select-sm bg-dark text-light border-secondary" id="fs-sport-filter" style="max-width: 175px;">
              <option value="all">Todos los deportes</option>
              ${Object.entries(SPORTS).map(([k, sp]) => `<option value="${k}" ${this.trainSportFilter === k ? 'selected' : ''}>${esc(sp.label)}</option>`).join('')}
            </select>
            <label class="small text-light d-flex align-items-center gap-1 mb-0 ms-1" style="cursor:pointer;">
              <input type="checkbox" id="fs-only-unsolved" ${this.trainOnlyUnsolved ? 'checked' : ''}> Solo pendientes
            </label>
            <button class="btn btn-sm btn-outline-warning ms-auto fw-bold" id="fs-btn-rand-ex">
              <i class="fa-solid fa-shuffle me-1"></i>Reto Aleatorio
            </button>
          </div>

          <!-- Lista compacta de ejercicios -->
          <div class="fs-ex-list" id="fs-ex-list">
            ${filteredList.length ? filteredList.map(item => {
              const isS = this.state.solvedIds.includes(item.id);
              const isA = item.id === ex.id;
              return `
                <button class="fs-ex-item ${isA ? 'active' : ''} ${isS ? 'solved' : ''}" data-exid="${item.id}">
                  <div class="d-flex justify-content-between align-items-center">
                    <strong class="text-warning">${item.code}</strong>
                    <span class="badge ${item.difficulty === 'Difícil' ? 'bg-danger' : item.difficulty === 'Medio' ? 'bg-primary' : 'bg-secondary'}" style="font-size:0.62rem;">${item.difficulty}</span>
                  </div>
                  <div class="text-truncate fw-semibold mt-1">${esc(item.title)}</div>
                  <div class="d-flex justify-content-between text-secondary mt-1" style="font-size:0.65rem;">
                    <span>${esc(item.sportLabel)}</span>
                    <span>${isS ? '✅ Resuelto' : `+${item.xp} XP`}</span>
                  </div>
                </button>
              `;
            }).join('') : '<div class="small text-secondary p-2">No hay retos pendientes con este filtro. Desmarca "Solo pendientes" o cambia de categoría.</div>'}
          </div>

          <!-- Tarjeta del Ejercicio Activo -->
          <div class="p-3 rounded-3" style="background: rgba(15,23,42,0.92); border: 1px solid rgba(56,189,248,0.32);">
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
              <div class="d-flex align-items-center gap-2 flex-wrap">
                <span class="badge bg-warning text-dark fw-bold">${ex.code}</span>
                <span class="badge bg-dark border border-info text-info">${catInfo ? `${catInfo.icon} ${esc(catInfo.name)}` : ''}</span>
                <span class="badge bg-dark border border-secondary">${esc(ex.sportLabel)}</span>
                ${alreadySolved ? '<span class="badge bg-success"><i class="fa-solid fa-check me-1"></i>Ya resuelto (práctica)</span>' : `<span class="badge bg-success">+${predictedGain} ${meta[this.trainStatIdx].short} · +${ex.xp} XP</span>`}
              </div>
              <span class="small text-secondary">BD: <code class="text-info">${esc(ex.initialState?.dbName || 'deportes')}</code></span>
            </div>

            <h6 class="fw-bold text-white mt-1 mb-1">${esc(ex.title)}</h6>
            <p class="small text-secondary mb-2">${esc(ex.narrative)}</p>
            <div class="alert alert-info py-2 px-3 small mb-2" style="background: rgba(14,165,233,0.12); border-color: rgba(56,189,248,0.35); color: #e0f2fe;">
              <strong><i class="fa-solid fa-bullseye me-1"></i>Objetivo:</strong> ${ex.objective}
            </div>

            <div class="d-flex flex-wrap gap-2 mb-2 small">
              <span class="badge bg-danger bg-opacity-25 text-danger border border-danger border-opacity-50"><i class="fa-solid fa-turtle me-1"></i>Antes: ${esc(ex.beforeMetric)}</span>
              <span class="badge bg-success bg-opacity-25 text-success border border-success border-opacity-50"><i class="fa-solid fa-gauge-high me-1"></i>Meta: ${esc(ex.afterMetric)}</span>
            </div>

            ${ex.badSql ? `
              <div class="mb-2">
                <div class="small text-secondary mb-1">Consulta / Escenario inicial:</div>
                <pre class="p-2 rounded mb-0 font-monospace" style="background:#020617; color:#fca5a5; font-size:0.77rem; white-space:pre-wrap; border:1px solid rgba(244,63,94,0.28);">${esc(ex.badSql)}</pre>
              </div>
            ` : ''}

            <label class="small fw-bold text-info mb-1">Tu solución SQL (MariaDB) o comando Linux:</label>
            <textarea class="fs-terminal-input" id="fs-sql-input" spellcheck="false" placeholder="Escribe aquí tu sentencia SQL (CREATE INDEX, EXPLAIN, SELECT optimizado, PURGE BINARY LOGS...) o comando Linux (sysctl, echo...) — Ctrl+Enter para ejecutar"></textarea>

            <div class="d-flex flex-wrap align-items-center gap-2 mt-2">
              <button class="btn btn-sm btn-success fw-bold px-3" id="fs-btn-run-sql">
                <i class="fa-solid fa-play me-1"></i>Ejecutar y Validar (Ctrl+Enter)
              </button>
              <button class="btn btn-sm btn-outline-secondary" id="fs-btn-reset-lab">
                <i class="fa-solid fa-rotate-left me-1"></i>Reiniciar Lab
              </button>
              <button class="btn btn-sm btn-outline-warning" id="fs-btn-hint">
                <i class="fa-solid fa-lightbulb me-1"></i>Pista (<span id="fs-hint-cnt">0</span>/${ex.hints.length})
              </button>
              ${this.teacherMode ? `
                <button class="btn btn-sm btn-outline-info ms-auto" id="fs-btn-teacher-sol">
                  <i class="fa-solid fa-key me-1"></i>Solución (Docente)
                </button>` : ''}
            </div>

            <div id="fs-hint-box" class="mt-2"></div>
            <div class="fs-console-out mt-2" id="fs-console-out">
              <span class="text-secondary">Listo. Puedes ejecutar comandos diagnósticos (EXPLAIN, SHOW INDEX, SHOW BINARY LOGS, cat /proc/sys/vm/...) antes de enviar la solución definitiva.</span>
            </div>
          </div>
        </div>
      </div>
    `;

    // Listeners dentro del Modal de Entrenamiento
    body.querySelector('#fs-train-player-sel').addEventListener('change', (e) => {
      this.trainPlayerId = Number(e.target.value);
      this._renderTrainingBody();
    });

    body.querySelectorAll('#fs-train-stat-btns button').forEach(btn => {
      btn.addEventListener('click', () => {
        this.trainStatIdx = Number(btn.dataset.sidx);
        this.sfx.playClick();
        this._renderTrainingBody();
      });
    });

    body.querySelector('#fs-cat-filter').addEventListener('change', (e) => {
      this.trainCatFilter = e.target.value;
      this._renderTrainingBody();
    });
    body.querySelector('#fs-sport-filter').addEventListener('change', (e) => {
      this.trainSportFilter = e.target.value;
      this._renderTrainingBody();
    });
    body.querySelector('#fs-only-unsolved').addEventListener('change', (e) => {
      this.trainOnlyUnsolved = e.target.checked;
      this._renderTrainingBody();
    });
    body.querySelector('#fs-btn-rand-ex').addEventListener('click', () => {
      this.sfx.playClick();
      this._pickNextExercise(true);
      this._renderTrainingBody();
    });

    body.querySelectorAll('.fs-ex-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const chosen = RA5_EXERCISES.find(x => x.id === Number(btn.dataset.exid));
        if (!chosen) return;
        this.sfx.playClick();
        this._loadExerciseIntoEngine(chosen);
        this._renderTrainingBody();
      });
    });

    const inputEl = body.querySelector('#fs-sql-input');
    inputEl.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        this._runTrainingSql();
      }
    });

    body.querySelector('#fs-btn-run-sql').addEventListener('click', () => this._runTrainingSql());
    body.querySelector('#fs-btn-reset-lab').addEventListener('click', () => {
      this._loadExerciseIntoEngine(this.currentExercise);
      this._renderTrainingBody();
    });
    body.querySelector('#fs-btn-hint').addEventListener('click', () => {
      if (this.hintLevel < ex.hints.length) this.hintLevel++;
      body.querySelector('#fs-hint-cnt').textContent = String(this.hintLevel);
      const hb = body.querySelector('#fs-hint-box');
      hb.innerHTML = ex.hints.slice(0, this.hintLevel).map((h, i) => `
        <div class="alert alert-warning py-1 px-2 small mb-1" style="background:rgba(245,158,11,0.12); border-color:rgba(245,158,11,0.4); color:#fde68a;">
          <strong>Pista ${i + 1}:</strong> ${esc(h)}
        </div>
      `).join('');
    });

    body.querySelector('#fs-btn-teacher-sol')?.addEventListener('click', () => {
      inputEl.value = ex.solutionSql;
      inputEl.focus();
    });
  }

  _runTrainingSql() {
    const inputEl = this.rootEl.querySelector('#fs-sql-input');
    const outEl = this.rootEl.querySelector('#fs-console-out');
    const ex = this.currentExercise;
    if (!inputEl || !outEl || !ex) return;

    const sql = inputEl.value.trim();
    const res = this.engine.execute(sql);

    let html = '';
    if (!res.ok) {
      this.sfx.playError();
      html = `<div class="text-danger fw-bold"><i class="fa-solid fa-triangle-exclamation me-1"></i>${esc(res.error)}</div>`;
      outEl.innerHTML = html;
      return;
    }

    html += res.logs.map(l => `<div class="text-info">▸ ${esc(l.message)}</div>`).join('');

    if (res.lastResultSet) {
      const rs = res.lastResultSet;
      html += `
        <table class="fs-console-table">
          <thead><tr>${rs.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
          <tbody>${rs.rows.map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
      `;
    }

    // Validar contra objetivo RA5
    const check = ex.validate(this.engine);
    if (!check.passed) {
      html += `<div class="mt-2 p-2 rounded border border-warning text-warning small"><i class="fa-solid fa-hourglass-half me-1"></i>${esc(check.feedback)}</div>`;
      outEl.innerHTML = html;
      return;
    }

    // ¡EJERCICIO RESUELTO!
    this.sfx.playUpgrade();
    const alreadySolved = this.state.solvedIds.includes(ex.id);
    const squad = this.getSquad();
    const p = squad.find(x => x.id === this.trainPlayerId) || squad[0];
    const meta = getStatMeta(p);
    const statLabel = meta[this.trainStatIdx];

    if (!alreadySolved) {
      const pidKey = String(p.id);
      if (!this.state.trainedStats[pidKey]) this.state.trainedStats[pidKey] = [0, 0, 0, 0, 0, 0];
      const curVal = Math.min(99, p.startStats[this.trainStatIdx] + (this.state.trainedStats[pidKey][this.trainStatIdx] || 0));
      const gain = computeTrainingGain(curVal, ex.statBoost);
      this.state.trainedStats[pidKey][this.trainStatIdx] = (this.state.trainedStats[pidKey][this.trainStatIdx] || 0) + gain;
      const newVal = Math.min(99, curVal + gain);

      this.state.solvedIds.push(ex.id);
      this.state.xpTotal += ex.xp;

      const subEl = this.rootEl.querySelector('#fs-train-subtitle');
      if (subEl) {
        subEl.innerHTML = `Progreso RA5: <strong class="text-warning">${this.state.solvedIds.length} / ${RA5_EXERCISES.length}</strong> ejercicios únicos resueltos · XP acumulado: <strong class="text-success">${this.state.xpTotal} XP</strong>`;
      }

      html += `
        <div class="mt-2 p-3 rounded border border-success" style="background: rgba(16,185,129,0.16); color: #d1fae5;">
          <div class="fw-bold fs-6"><i class="fa-solid fa-circle-check me-1 text-success"></i>¡OPTIMIZACIÓN COMPLETADA! (+${ex.xp} XP)</div>
          <div class="small mt-1">${esc(check.feedback)}</div>
          <div class="mt-2 fw-bold text-warning">
            🏋️ ${esc(p.name)}: ${statLabel.icon} ${statLabel.short} ${curVal} → ${newVal} (+${gain})
          </div>
          <button class="btn btn-sm btn-warning text-dark fw-bold mt-2" id="fs-btn-next-drill">
            <i class="fa-solid fa-forward me-1"></i>Siguiente Reto RA5
          </button>
        </div>
      `;
      outEl.innerHTML = html;
      this.refreshMainUI();

      if (typeof this.onExerciseSolved === 'function') {
        try {
          this.onExerciseSolved({
            exercise: ex,
            player: p,
            statIndex: this.trainStatIdx,
            statLabel: statLabel.short,
            oldVal: curVal,
            newVal,
            gain,
            stateSummary: this.getStateSummary()
          });
        } catch (err) {
          console.warn('onExerciseSolved error:', err);
        }
      } else {
        this._notifyStateChange();
      }

      this.toast(`⚡ <strong>${esc(p.name)}</strong> sube <strong>${statLabel.short} +${gain}</strong> · +${ex.xp} XP`);
    } else {
      html += `
        <div class="mt-2 p-2 rounded border border-info text-info small">
          <i class="fa-solid fa-check-double me-1"></i>${esc(check.feedback)} (Ejercicio ya completado anteriormente: modo repaso sin duplicar stats).
          <button class="btn btn-xs btn-outline-warning ms-2 py-0 px-2" id="fs-btn-next-drill">Siguiente reto</button>
        </div>
      `;
      outEl.innerHTML = html;
    }

    outEl.querySelector('#fs-btn-next-drill')?.addEventListener('click', () => {
      this._pickNextExercise(false);
      this._renderTrainingBody();
    });
  }

  // ─── Modal 3: Estadio — Partidos PvP Clase, Clubes IA y Copa Eliminatoria ──
  openMatchModal(defaultTab = null) {
    this._stopMatchTimer();
    if (defaultTab) this.arenaTab = defaultTab;
    this._renderArenaBody();
    this._openModal('#fs-match-modal');
  }

  _stopMatchTimer() {
    if (this.matchTimer) {
      clearInterval(this.matchTimer);
      this.matchTimer = null;
    }
  }

  _buildClassmateEval(r) {
    const team = getTeamById(r.teamId) || LALIGA_TEAMS[0];
    const squad = getPlayersByTeam(team.id);
    const byId = new Map(squad.map(p => [p.id, p]));
    const form = FORMATIONS[r.formation] ? r.formation : '4-4-2';
    let xiPlayers = Array.isArray(r.xiIds) && r.xiIds.length === 11
      ? r.xiIds.map(id => byId.get(Number(id))).filter(Boolean)
      : [];
    if (xiPlayers.length !== 11) {
      const autoIds = autoPickBestXI(squad, r.trainedStats || {}, form);
      xiPlayers = autoIds.map(id => byId.get(id)).filter(Boolean);
    }
    const ev = evaluateLineup(team, form, xiPlayers, r.trainedStats || {});
    return {
      ...ev,
      uid: r.uid,
      managerName: r.nombre || 'Compañero',
      victorias: r.victorias || 0,
      empates: r.empates || 0,
      derrotas: r.derrotas || 0,
      solvedCount: Array.isArray(r.solvedIds) ? r.solvedIds.length : 0,
      isPvp: true
    };
  }

  _renderArenaBody() {
    const body = this.rootEl.querySelector('#fs-match-body');
    const myEval = this.getLineupEval();
    if (!myEval) return;

    body.innerHTML = `
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div class="btn-group">
          <button class="btn btn-sm ${this.arenaTab === 'pvp' ? 'btn-warning text-dark fw-bold' : 'btn-outline-light'}" id="fs-tab-pvp">
            <i class="fa-solid fa-people-arrows me-1"></i>Compañeros de Clase (${this.classmateRivals.length})
          </button>
          <button class="btn btn-sm ${this.arenaTab === 'ai' ? 'btn-warning text-dark fw-bold' : 'btn-outline-light'}" id="fs-tab-ai">
            <i class="fa-solid fa-robot me-1"></i>Clubes de LaLiga (IA)
          </button>
          <button class="btn btn-sm ${this.arenaTab === 'cup' ? 'btn-warning text-dark fw-bold' : 'btn-outline-light'}" id="fs-tab-cup">
            <i class="fa-solid fa-trophy me-1"></i>Copa de Clase
          </button>
        </div>
        <div class="small text-info">
          Tu XI: <strong>${esc(myEval.team.shortName)} (${myEval.formation})</strong> · OVR <strong>${myEval.ovrMedio}</strong> [ATA ${myEval.attRating} · MED ${myEval.midRating} · DEF ${myEval.defRating} · POR ${myEval.gkRating}]
        </div>
      </div>

      <div id="fs-arena-content"></div>
    `;

    body.querySelector('#fs-tab-pvp').addEventListener('click', () => { this.arenaTab = 'pvp'; this._renderArenaBody(); });
    body.querySelector('#fs-tab-ai').addEventListener('click', () => { this.arenaTab = 'ai'; this._renderArenaBody(); });
    body.querySelector('#fs-tab-cup').addEventListener('click', () => { this.arenaTab = 'cup'; this._renderArenaBody(); });

    const content = body.querySelector('#fs-arena-content');
    if (this.arenaTab === 'cup') {
      this._renderCupTab(content);
      return;
    }
    if (this.arenaTab === 'pvp') {
      if (!this.classmateRivals.length) {
        content.innerHTML = `
          <div class="alert alert-info small mb-0" style="background:rgba(14,165,233,0.12); border-color:rgba(56,189,248,0.35); color:#e0f2fe;">
            <i class="fa-solid fa-users me-2"></i>Todavía no hay otros compañeros de tu clase con plantilla guardada en FIFASQL 26.
            En cuanto un compañero elija club y entrene a sus jugadores, aparecerá aquí para que puedas retarle. Mientras tanto, ¡prueba los <strong>Clubes de LaLiga (IA)</strong>!
          </div>
        `;
        return;
      }

      const rivalsEval = this.classmateRivals.map(r => this._buildClassmateEval(r)).sort((a, b) => b.ovrMedio - a.ovrMedio);
      content.innerHTML = `
        <div class="fs-rival-grid">
          ${rivalsEval.map((rv, i) => `
            <div class="fs-rival-card">
              <div class="d-flex align-items-center gap-2">
                ${renderClubJerseySvg(rv.team, 46)}
                <div class="min-w-0 flex-fill">
                  <div class="fw-bold text-white text-truncate">${esc(rv.managerName)}</div>
                  <div class="small text-warning">${esc(rv.team.name)} · ${rv.formation}</div>
                  <div class="small text-secondary">${rv.solvedCount}/120 retos · ${rv.victorias}V-${rv.empates}E-${rv.derrotas}D</div>
                </div>
                <span class="badge bg-warning text-dark fs-6">${rv.ovrMedio}</span>
              </div>
              <div class="d-flex justify-content-between small font-monospace px-1 text-secondary">
                <span>ATA <strong class="text-danger">${rv.attRating}</strong></span>
                <span>MED <strong class="text-info">${rv.midRating}</strong></span>
                <span>DEF <strong class="text-success">${rv.defRating}</strong></span>
                <span>POR <strong class="text-warning">${rv.gkRating}</strong></span>
              </div>
              <button class="btn btn-sm btn-success fw-bold fs-play-pvp" data-ridx="${i}">
                <i class="fa-solid fa-futbol me-1"></i>Jugar Partido contra ${esc(rv.managerName)}
              </button>
            </div>
          `).join('')}
        </div>
      `;

      content.querySelectorAll('.fs-play-pvp').forEach(btn => {
        btn.addEventListener('click', () => {
          const rv = rivalsEval[Number(btn.dataset.ridx)];
          this._startMatchBroadcast(myEval, rv, true);
        });
      });
    } else {
      // Tab IA
      content.innerHTML = `
        <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
          <span class="small fw-bold text-secondary">Nivel del rival IA:</span>
          <div class="btn-group btn-group-sm" id="fs-ai-tier-group">
            <button class="btn ${this.aiTier === 'cantera' ? 'btn-success' : 'btn-outline-light'}" data-tier="cantera">Cantera (~54 OVR)</button>
            <button class="btn ${this.aiTier === 'profesional' ? 'btn-primary' : 'btn-outline-light'}" data-tier="profesional">Profesional (~67 OVR)</button>
            <button class="btn ${this.aiTier === 'champions' ? 'btn-danger' : 'btn-outline-light'}" data-tier="champions">Champions (~79 OVR)</button>
          </div>
        </div>
        <div class="fs-rival-grid">
          ${LALIGA_TEAMS.filter(t => t.id !== myEval.team.id).map(t => {
            const aiSq = buildAiClubSquad(t, getPlayersByTeam(t.id), this.aiTier);
            return `
              <div class="fs-rival-card">
                <div class="d-flex align-items-center gap-2">
                  ${renderClubJerseySvg(t, 44)}
                  <div class="min-w-0 flex-fill">
                    <div class="fw-bold text-white text-truncate">${esc(t.name)}</div>
                    <div class="small text-info">Formación ${aiSq.formation} · IA ${esc(this.aiTier)}</div>
                  </div>
                  <span class="badge bg-info text-dark fs-6">${aiSq.ovrMedio}</span>
                </div>
                <div class="d-flex justify-content-between small font-monospace px-1 text-secondary">
                  <span>ATA ${aiSq.attRating}</span><span>MED ${aiSq.midRating}</span><span>DEF ${aiSq.defRating}</span><span>POR ${aiSq.gkRating}</span>
                </div>
                <button class="btn btn-sm btn-outline-warning fw-bold fs-play-ai" data-tid="${t.id}">
                  <i class="fa-solid fa-play me-1"></i>Jugar Amistoso
                </button>
              </div>
            `;
          }).join('')}
        </div>
      `;

      content.querySelectorAll('#fs-ai-tier-group button').forEach(b => {
        b.addEventListener('click', () => { this.aiTier = b.dataset.tier; this._renderArenaBody(); });
      });

      content.querySelectorAll('.fs-play-ai').forEach(btn => {
        btn.addEventListener('click', () => {
          const t = getTeamById(Number(btn.dataset.tid));
          const aiSq = buildAiClubSquad(t, getPlayersByTeam(t.id), this.aiTier);
          this._startMatchBroadcast(myEval, aiSq, false);
        });
      });
    }
  }

  async _persistTournamentIfNeeded(torneoObj) {
    this.classTournament = torneoObj;
    if (typeof this.onSaveTournament === 'function') {
      await this.onSaveTournament(torneoObj);
    }
    this._renderTopBar();
  }

  _renderCupTab(content) {
    // Exponer hooks para botones internos del bracket en el visor del alumno / docente
    window._fsLocalInspectCupMatch = (rIdx, mIdx) => {
      const m = this.classTournament?.rounds?.[rIdx]?.matches?.[mIdx];
      if (!m) return;
      this._showCupMatchChronicle(content, m, this.classTournament.rounds[rIdx].name);
    };
    window._fsLocalSimCupMatch = async (rIdx, mIdx) => {
      if (!this.canManageTournament || !this.classTournament) return;
      try {
        const torneoClone = JSON.parse(JSON.stringify(this.classTournament));
        const { match, winnerObj } = simulateTournamentMatch(torneoClone, rIdx, mIdx);
        await this._persistTournamentIfNeeded(torneoClone);
        this.sfx.playGoal();
        this.toast(`⚽ ${torneoClone.rounds[rIdx].name}: gana <strong>${esc(winnerObj.nombre)}</strong> (${esc(winnerObj.shortName)})`);
        this._showCupMatchChronicle(content, match, torneoClone.rounds[rIdx].name);
      } catch (err) {
        this.toast(`⚠️ Error simulando partido: ${esc(err.message)}`);
      }
    };

    const torneo = this.classTournament;
    if (!torneo) {
      const readyCount = this.classmateRivals.length;
      const defaultTitle = this.allowLocalTournamentDemo
        ? 'Copa Demo FIFASQL 26 — Eliminatorias'
        : `Copa FIFASQL 26 — ${this.className}`;

      if (this.canManageTournament) {
        content.innerHTML = `
          <div class="p-4 rounded-3" style="background:rgba(15,23,42,0.92); border:1.5px solid rgba(245,158,11,0.4);">
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <div>
                <h6 class="fw-bold text-warning mb-1"><i class="fa-solid fa-trophy me-2"></i>Iniciar Torneo de Eliminatorias de Clase (Control Docente)</h6>
                <div class="small text-secondary">
                  ${this.allowLocalTournamentDemo
                    ? 'Modo demo local: sortea una eliminatoria con tu club y los 3 rivales de ejemplo.'
                    : `Actualmente hay <strong class="text-info">${readyCount}</strong> compañero(s) con equipo guardado en esta clase (+ tu equipo si marcas la casilla).`}
                </div>
              </div>
              ${this.onRefreshTournament ? '<button class="btn btn-sm btn-outline-info" id="fs-cup-refresh"><i class="fa-solid fa-rotate me-1"></i>Actualizar equipos</button>' : ''}
            </div>

            <div class="row g-2 align-items-end">
              <div class="col-md-5">
                <label class="small text-secondary mb-1">Nombre del torneo</label>
                <input type="text" class="form-control form-control-sm bg-dark text-light border-secondary" id="fs-cup-name-input" value="${esc(defaultTitle)}">
              </div>
              <div class="col-md-3">
                <label class="small text-secondary mb-1">Tipo de sorteo</label>
                <select class="form-select form-select-sm bg-dark text-light border-secondary" id="fs-cup-seeding">
                  <option value="ovr">🏆 Cabezas de serie por OVR</option>
                  <option value="random">🔀 Sorteo puro aleatorio</option>
                </select>
              </div>
              <div class="col-md-4 d-flex flex-column gap-1">
                <label class="small text-info mb-0" style="cursor:pointer;">
                  <input type="checkbox" id="fs-cup-include-me" class="form-check-input me-1" checked>Incluir también mi equipo (${esc(this.getTeam()?.shortName || 'Profe')})
                </label>
                <button class="btn btn-sm btn-warning text-dark fw-bold w-100" id="fs-cup-create-btn">
                  <i class="fa-solid fa-sitemap me-1"></i>Sortear e Iniciar Torneo
                </button>
              </div>
            </div>
            <div class="small text-secondary mt-2">
              <i class="fa-solid fa-circle-info text-info me-1"></i>
              Una vez sorteado, el cuadro se publica al instante para toda la clase y podrás simular <strong>partido a partido en directo</strong> o <strong>ronda a ronda</strong> pulsando un botón (también disponible en <em>Panel Docente → Juegos SQL → FIFASQL 26</em>).
            </div>
          </div>
        `;

        content.querySelector('#fs-cup-refresh')?.addEventListener('click', async () => {
          const updated = await this.onRefreshTournament();
          if (updated && updated.rivals) this.classmateRivals = updated.rivals;
          this.classTournament = updated && 'torneo' in updated ? updated.torneo : updated;
          this._renderTopBar();
          this._renderArenaBody();
          this.toast('🔄 Equipos de la clase actualizados.');
        });

        content.querySelector('#fs-cup-create-btn')?.addEventListener('click', async () => {
          const title = (content.querySelector('#fs-cup-name-input')?.value || '').trim() || defaultTitle;
          const seeding = content.querySelector('#fs-cup-seeding')?.value || 'ovr';
          const includeMe = Boolean(content.querySelector('#fs-cup-include-me')?.checked);

          try {
            let participants = [];
            if (typeof this.onLoadClassParticipants === 'function') {
              // Aseguramos guardar el equipo del profe primero si se incluye
              if (includeMe && this.state.teamId) {
                await this._notifyStateChange(false);
              }
              participants = await this.onLoadClassParticipants(includeMe);
            } else {
              if (includeMe && this.state.teamId) {
                const mySnap = buildParticipantSnapshot({
                  uid: this.currentUid,
                  nombre: this.managerName,
                  fifaSqlStats: this.state
                });
                if (mySnap) participants.push(mySnap);
              }
              this.classmateRivals.forEach(r => {
                const sn = buildParticipantSnapshot({ uid: r.uid, nombre: r.nombre, fifaSqlStats: r });
                if (sn) participants.push(sn);
              });
            }

            if (participants.length < 2) {
              this.toast('⚠️ Se necesitan al menos 2 equipos guardados en la clase para sortear el torneo.');
              return;
            }

            const newTorneo = createKnockoutTournament({ nombre: title, participants, seeding });
            await this._persistTournamentIfNeeded(newTorneo);
            this.sfx.playWhistle();
            this._renderArenaBody();
            this.toast(`🏆 ¡Torneo sorteado con ${participants.length} equipos! Todos los alumnos ya pueden verlo.`);
          } catch (err) {
            this.toast(`⚠️ Error creando torneo: ${esc(err.message)}`);
          }
        });
        return;
      }

      content.innerHTML = `
        <div class="p-4 rounded-3 text-center" style="background:rgba(15,23,42,0.88); border:1px solid rgba(245,158,11,0.35);">
          <div class="fs-2 mb-2">🏆</div>
          <h6 class="fw-bold text-warning">Copa FIFASQL 26 — Eliminatorias de Clase</h6>
          <p class="small text-secondary mb-3">
            Cuando tu docente sortee la Copa de Clase, aquí verás el cuadro de eliminatorias, tus cruces y las crónicas de cada ronda en directo.
          </p>
          <div class="d-flex justify-content-center gap-2 flex-wrap">
            ${this.onRefreshTournament ? '<button class="btn btn-sm btn-outline-info" id="fs-cup-refresh"><i class="fa-solid fa-rotate me-1"></i>Comprobar si hay torneo activo</button>' : ''}
          </div>
        </div>
      `;

      content.querySelector('#fs-cup-refresh')?.addEventListener('click', async () => {
        const updated = await this.onRefreshTournament();
        this.classTournament = updated && 'torneo' in updated ? updated.torneo : updated;
        this._renderTopBar();
        this._renderArenaBody();
        this.toast(this.classTournament ? '🏆 ¡Torneo cargado!' : 'Aún no hay ningún torneo activo en tu clase.');
      });
      return;
    }

    const nextM = getNextPlayableMatch(torneo);
    const curRoundName = torneo.rounds?.[torneo.rondaActual]?.name || '';
    const bracketHtml = renderBracketHtml(torneo, {
      isTeacher: this.canManageTournament,
      highlightUid: this.currentUid,
      onSimulateAttr: 'window._fsLocalSimCupMatch',
      onInspectAttr: 'window._fsLocalInspectCupMatch'
    });

    content.innerHTML = `
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <span class="fw-bold text-warning"><i class="fa-solid fa-trophy me-1"></i>${esc(torneo.nombre)}</span>
          <span class="badge ${torneo.estado === 'finalizado' ? 'bg-warning text-dark' : 'bg-success'} ms-2">${torneo.estado === 'finalizado' ? 'Finalizado' : `Ronda actual: ${esc(curRoundName)}`}</span>
        </div>
        <div class="d-flex flex-wrap gap-2">
          ${this.onRefreshTournament ? '<button class="btn btn-sm btn-outline-info" id="fs-cup-refresh"><i class="fa-solid fa-rotate me-1"></i>Actualizar</button>' : ''}
          ${this.canManageTournament && nextM ? `
            <button class="btn btn-sm btn-warning text-dark fw-bold" id="fs-cup-sim-next"><i class="fa-solid fa-play me-1"></i>Siguiente Partido</button>
            <button class="btn btn-sm btn-success fw-bold" id="fs-cup-sim-round"><i class="fa-solid fa-forward-fast me-1"></i>Simular Ronda (${esc(curRoundName)})</button>` : ''}
          ${this.canManageTournament && torneo.estado === 'finalizado' && torneo.campeon && typeof this.onRewardChampion === 'function' ? (
            torneo.recompensaOtorgada
              ? '<span class="badge bg-success d-inline-flex align-items-center px-2">✓ Campeón premiado</span>'
              : '<button class="btn btn-sm btn-warning text-dark fw-bold" id="fs-cup-reward"><i class="fa-solid fa-crown me-1"></i>Premiar Campeón (+50 XP y 🏆)</button>'
          ) : ''}
          ${this.canManageTournament ? '<button class="btn btn-sm btn-outline-danger" id="fs-cup-reset"><i class="fa-solid fa-rotate-right me-1"></i>Nuevo Sorteo</button>' : ''}
        </div>
      </div>
      ${bracketHtml}
    `;

    content.querySelector('#fs-cup-refresh')?.addEventListener('click', async () => {
      const updated = await this.onRefreshTournament();
      if (updated && updated.rivals) this.classmateRivals = updated.rivals;
      this.classTournament = updated && 'torneo' in updated ? updated.torneo : updated;
      this._renderTopBar();
      this._renderArenaBody();
      this.toast('🔄 Cuadro de eliminatorias actualizado.');
    });

    content.querySelector('#fs-cup-sim-next')?.addEventListener('click', () => {
      if (nextM) window._fsLocalSimCupMatch(nextM.roundIdx, nextM.matchIdx);
    });

    content.querySelector('#fs-cup-sim-round')?.addEventListener('click', async () => {
      try {
        const torneoClone = JSON.parse(JSON.stringify(this.classTournament));
        simulateCurrentRound(torneoClone);
        await this._persistTournamentIfNeeded(torneoClone);
        this.sfx.playWhistle();
        this._renderArenaBody();
        if (torneoClone.estado === 'finalizado' && torneoClone.campeon) {
          if (window.confetti) window.confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } });
          this.toast(`🏆 ¡<strong>${esc(torneoClone.campeon.nombre)}</strong> (${esc(torneoClone.campeon.clubName)}) gana la Copa!`);
        } else {
          this.toast(`⏩ Ronda <strong>${esc(curRoundName)}</strong> simulada.`);
        }
      } catch (err) {
        this.toast(`⚠️ Error simulando ronda: ${esc(err.message)}`);
      }
    });

    content.querySelector('#fs-cup-reward')?.addEventListener('click', async () => {
      try {
        await this.onRewardChampion(this.classTournament);
        this.classTournament.recompensaOtorgada = true;
        await this._persistTournamentIfNeeded(this.classTournament);
        this._renderArenaBody();
        this.toast(`👑 +50 XP y Medalla Copa FIFASQL entregados a <strong>${esc(this.classTournament.campeon.nombre)}</strong>.`);
      } catch (err) {
        this.toast(`⚠️ Error premiando al campeón: ${esc(err.message)}`);
      }
    });

    content.querySelector('#fs-cup-reset')?.addEventListener('click', async () => {
      if (!confirm('¿Reiniciar el cuadro actual para poder lanzar un nuevo sorteo?')) return;
      await this._persistTournamentIfNeeded(null);
      this._renderArenaBody();
      this.toast('🗑️ Cuadro reiniciado.');
    });
  }

  _showCupMatchChronicle(content, match, roundName) {
    const hTeam = getTeamById(match.home.teamId);
    const aTeam = getTeamById(match.away.teamId);
    const winnerObj = match.winnerSide === 'home' ? match.home : match.away;
    const penHtml = match.penalties ? `<div class="small text-warning fw-bold">Penaltis: ${match.penalties.home} - ${match.penalties.away}</div>` : '';
    const events = [...(match.events || [])].reverse();

    content.innerHTML = `
      <div class="d-flex justify-content-between align-items-center mb-2">
        <span class="badge bg-warning text-dark">${esc(roundName)}</span>
        <button class="btn btn-sm btn-outline-light" id="fs-cup-back-bracket"><i class="fa-solid fa-arrow-left me-1"></i>Volver al Cuadro</button>
      </div>
      <div class="fs-scoreboard mb-3">
        <div>
          ${renderClubJerseySvg(hTeam, 50)}
          <div class="fw-bold text-white mt-1">${esc(match.home.nombre)}</div>
          <div class="small text-info">${esc(match.home.clubName)} · ${esc(match.home.formation)} (OVR ${match.home.ovr})</div>
        </div>
        <div>
          <div class="badge bg-warning text-dark mb-1">${match.penalties ? 'PENALTIS' : 'FINAL'}</div>
          <div class="fs-score-digits">${match.homeGoals} - ${match.awayGoals}</div>
          ${penHtml}
        </div>
        <div>
          ${renderClubJerseySvg(aTeam, 50)}
          <div class="fw-bold text-white mt-1">${esc(match.away.nombre)}</div>
          <div class="small text-warning">${esc(match.away.clubName)} · ${esc(match.away.formation)} (OVR ${match.away.ovr})</div>
        </div>
      </div>
      <div class="p-3 rounded-3 mb-3" style="background:rgba(15,23,42,0.9); border:1px solid rgba(245,158,11,0.35);">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
          <span class="badge bg-success">👑 Pasa: ${esc(winnerObj.nombre)} (${esc(winnerObj.clubName)})</span>
          <span class="small text-warning fw-bold">MVP: ${esc(match.mvp || '')}</span>
        </div>
        <div class="small text-info"><strong>Análisis Táctico:</strong> ${esc(match.tacticalSummary || '')}</div>
      </div>
      <div class="fs-feed">
        ${events.map(ev => `<div class="fs-feed-item kind-${ev.kind}"><span class="badge bg-dark text-warning me-2">${ev.min}'</span>${esc(ev.text)}</div>`).join('')}
      </div>
    `;
    content.querySelector('#fs-cup-back-bracket').addEventListener('click', () => this._renderCupTab(content));
  }

  _startMatchBroadcast(homeEval, awayEval, isPvp) {
    this._stopMatchTimer();
    this.sfx.playWhistle();
    const res = simulateMatch(homeEval, awayEval);

    const body = this.rootEl.querySelector('#fs-match-body');
    body.innerHTML = `
      <div class="fs-scoreboard mb-3">
        <div>
          ${renderClubJerseySvg(homeEval.team, 54)}
          <div class="fw-bold text-white mt-1">${esc(homeEval.team.name)}</div>
          <div class="small text-info">${esc(this.managerName)} · ${homeEval.formation} (OVR ${homeEval.ovrMedio})</div>
        </div>
        <div>
          <div class="badge bg-success mb-1" id="fs-live-clock">00'</div>
          <div class="fs-score-digits" id="fs-live-score">0 - 0</div>
          <div class="small text-secondary mt-1">${isPvp ? '⚔️ Duelo PvP de Clase' : '🏟️ Amistoso LaLiga IA'}</div>
        </div>
        <div>
          ${renderClubJerseySvg(awayEval.team, 54)}
          <div class="fw-bold text-white mt-1">${esc(awayEval.team.name)}</div>
          <div class="small text-warning">${esc(awayEval.managerName || 'Rival')} · ${awayEval.formation} (OVR ${awayEval.ovrMedio})</div>
        </div>
      </div>

      <div class="fs-minipitch mb-3" id="fs-minipitch">
        <div style="position:absolute;left:50%;top:0;bottom:0;width:2px;background:rgba(255,255,255,0.35);"></div>
        <div style="position:absolute;left:50%;top:50%;width:56px;height:56px;border-radius:50%;border:2px solid rgba(255,255,255,0.35);transform:translate(-50%,-50%);"></div>
        <div class="fs-minipitch-ball" id="fs-ball" style="left:50%;top:50%;">⚽</div>
      </div>

      <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
        <span class="small fw-bold text-uppercase text-info"><i class="fa-solid fa-microphone-lines me-1"></i>Retransmisión Minuto a Minuto</span>
        <div class="d-flex gap-2">
          <button class="btn btn-sm btn-outline-light" id="fs-speed-toggle">Velocidad: ${this.matchSpeed}×</button>
          <button class="btn btn-sm btn-warning text-dark fw-bold" id="fs-skip-match">⚡ Ver Resultado Final</button>
        </div>
      </div>

      <div class="fs-feed mb-3" id="fs-feed"></div>
      <div id="fs-postmatch-box"></div>
    `;

    let idx = 0;
    let curHome = 0;
    let curAway = 0;
    let finished = false;

    const clockEl = body.querySelector('#fs-live-clock');
    const scoreEl = body.querySelector('#fs-live-score');
    const ballEl = body.querySelector('#fs-ball');
    const feedEl = body.querySelector('#fs-feed');
    const postEl = body.querySelector('#fs-postmatch-box');

    const finishMatch = () => {
      if (finished) return;
      finished = true;
      this._stopMatchTimer();
      clockEl.textContent = "90' FINAL";
      clockEl.className = 'badge bg-warning text-dark mb-1';
      scoreEl.textContent = `${res.homeGoals} - ${res.awayGoals}`;

      const outcome = res.homeGoals > res.awayGoals ? 'win' : res.homeGoals === res.awayGoals ? 'draw' : 'loss';
      this.state.partidosJugados++;
      if (outcome === 'win') this.state.victorias++;
      else if (outcome === 'draw') this.state.empates++;
      else this.state.derrotas++;
      this.refreshMainUI();

      if (outcome === 'win') this.sfx.playGoal();
      else this.sfx.playWhistle();

      const outcomeBadge = outcome === 'win'
        ? '<span class="badge bg-success fs-6 px-3">🏆 ¡VICTORIA!</span>'
        : outcome === 'draw'
          ? '<span class="badge bg-warning text-dark fs-6 px-3">🤝 EMPATE</span>'
          : '<span class="badge bg-danger fs-6 px-3">📉 DERROTA — ¡Entrena más en RA5!</span>';

      postEl.innerHTML = `
        <div class="p-3 rounded-3" style="background: rgba(15,23,42,0.92); border: 1px solid rgba(245,158,11,0.35);">
          <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
            ${outcomeBadge}
            <span class="small text-warning fw-bold"><i class="fa-solid fa-medal me-1"></i>MVP: ${esc(res.mvp)}</span>
          </div>
          <div class="row g-2 text-center small mb-2">
            <div class="col-3"><div class="text-secondary">Posesión</div><div class="fw-bold text-white">${res.possessionHome}% - ${res.possessionAway}%</div></div>
            <div class="col-3"><div class="text-secondary">Tiros (Puerta)</div><div class="fw-bold text-white">${res.shotsHome} (${res.onTargetHome}) - ${res.shotsAway} (${res.onTargetAway})</div></div>
            <div class="col-3"><div class="text-secondary">Duelos Ganados</div><div class="fw-bold text-white">${res.duelsWonHome} - ${res.duelsWonAway}</div></div>
            <div class="col-3"><div class="text-secondary">xG Esperado</div><div class="fw-bold text-info">${res.xgHome} - ${res.xgAway}</div></div>
          </div>
          <div class="small text-info p-2 rounded" style="background:rgba(14,165,233,0.1);">
            <i class="fa-solid fa-chalkboard-user me-1"></i><strong>Análisis Táctico:</strong> ${esc(res.tacticalSummary)}
          </div>
          <div class="d-flex gap-2 mt-3">
            <button class="btn btn-sm btn-warning text-dark fw-bold" id="fs-rematch"><i class="fa-solid fa-rotate-right me-1"></i>Revancha</button>
            <button class="btn btn-sm btn-outline-light" id="fs-back-arena"><i class="fa-solid fa-arrow-left me-1"></i>Elegir otro rival</button>
          </div>
        </div>
      `;

      postEl.querySelector('#fs-rematch').addEventListener('click', () => this._startMatchBroadcast(homeEval, awayEval, isPvp));
      postEl.querySelector('#fs-back-arena').addEventListener('click', () => this._renderArenaBody());

      if (typeof this.onMatchFinished === 'function') {
        try {
          this.onMatchFinished({
            rival: awayEval,
            isPvp,
            result: res,
            outcome,
            stateSummary: this.getStateSummary()
          });
        } catch (err) {
          console.warn('onMatchFinished error:', err);
        }
      } else {
        this._notifyStateChange();
      }
    };

    const pushEvent = (ev) => {
      clockEl.textContent = `${String(ev.min).padStart(2, '0')}'`;
      // Map vertical pitch zoneY (0..100) to horizontal minipitch X (home left -> away right)
      const ballX = Math.max(8, Math.min(92, 100 - ev.zoneY));
      const ballY = Math.max(14, Math.min(86, ev.zoneX));
      ballEl.style.left = `${ballX}%`;
      ballEl.style.top = `${ballY}%`;

      if (ev.kind === 'goal') {
        if (ev.side === 'home') curHome++; else curAway++;
        scoreEl.textContent = `${curHome} - ${curAway}`;
        this.sfx.playGoal();
      }
      const row = document.createElement('div');
      row.className = `fs-feed-item kind-${ev.kind}`;
      row.innerHTML = `<span class="badge bg-dark text-warning me-2">${ev.min}'</span>${esc(ev.text)}`;
      feedEl.prepend(row);
    };

    const startTicker = () => {
      this._stopMatchTimer();
      const delay = this.matchSpeed === 4 ? 190 : 620;
      this.matchTimer = setInterval(() => {
        if (idx >= res.events.length) {
          finishMatch();
          return;
        }
        pushEvent(res.events[idx++]);
        if (idx >= res.events.length) finishMatch();
      }, delay);
    };

    body.querySelector('#fs-speed-toggle').addEventListener('click', (e) => {
      this.matchSpeed = this.matchSpeed === 1 ? 4 : 1;
      e.target.textContent = `Velocidad: ${this.matchSpeed}×`;
      if (!finished) startTicker();
    });

    body.querySelector('#fs-skip-match').addEventListener('click', () => {
      while (idx < res.events.length) pushEvent(res.events[idx++]);
      finishMatch();
    });

    // Arranca inmediatamente el primer evento
    pushEvent(res.events[idx++]);
    startTicker();
  }

  // ─── Modal 4: Chuleta RA5 ──────────────────────────────────────────────
  _renderChuleta() {
    const body = this.rootEl.querySelector('#fs-chuleta-body');
    body.innerHTML = `
      <div class="row g-3 small">
        <div class="col-md-6">
          <div class="p-3 rounded-3 bg-dark border border-secondary h-100">
            <h6 class="text-warning fw-bold">1. Reescritura SQL Eficiente</h6>
            <ul class="mb-0 ps-3 text-light">
              <li>Evita <code>SELECT *</code>: pide solo las columnas necesarias.</li>
              <li>Filtra siempre en <code>WHERE</code> y limita tops con <code>ORDER BY ... LIMIT N</code>.</li>
              <li>En <code>OR</code>, coloca primero la condición barata antes de <code>funcionCompleja()</code>.</li>
              <li><strong>SARGability</strong>: nunca envuelvas columnas indexadas en <code>YEAR(fecha)</code> o <code>edad + 5 &gt; 35</code>; usa rangos directos (<code>&gt;=</code> y <code>&lt;</code>).</li>
              <li>Prefiere <code>CREATE VIEW</code> frente a tablas temporales sin índices.</li>
            </ul>
          </div>
        </div>
        <div class="col-md-6">
          <div class="p-3 rounded-3 bg-dark border border-secondary h-100">
            <h6 class="text-info fw-bold">2. Índices Clustered, Non-Clustered y EXPLAIN</h6>
            <ul class="mb-0 ps-3 text-light">
              <li><strong>PK (Clustered):</strong> <code>ALTER TABLE t ADD PRIMARY KEY (id);</code></li>
              <li><strong>Crear índice:</strong> <code>CREATE [UNIQUE] INDEX idx_x ON tabla(col1, col2);</code></li>
              <li><strong>Orden compuesto:</strong> primero columnas de igualdad (<code>=</code>), luego rangos (<code>&gt;</code>, <code>BETWEEN</code>) u <code>ORDER BY</code>.</li>
              <li><strong>Diagnosticar:</strong> <code>EXPLAIN SELECT ...;</code> (evita <code>type=ALL</code> y <code>Using filesort</code>).</li>
              <li><strong>Limpiar:</strong> <code>SHOW INDEX FROM tabla;</code> y <code>DROP INDEX idx ON tabla;</code></li>
            </ul>
          </div>
        </div>
        <div class="col-md-6">
          <div class="p-3 rounded-3 bg-dark border border-secondary h-100">
            <h6 class="text-success fw-bold">3. Monitorización: performance_schema &amp; sys</h6>
            <ul class="mb-0 ps-3 text-light">
              <li><code>SHOW VARIABLES LIKE 'performance_schema';</code></li>
              <li><code>SELECT * FROM sys.statements_with_runtimes_in_95th_percentile;</code></li>
              <li><code>SELECT * FROM sys.statements_with_full_table_scans;</code></li>
              <li><code>SELECT * FROM sys.schema_unused_indexes;</code></li>
              <li><code>SELECT * FROM sys.schema_redundant_indexes;</code></li>
              <li><code>SHOW FULL PROCESSLIST;</code> → <code>KILL id_hilo;</code></li>
            </ul>
          </div>
        </div>
        <div class="col-md-6">
          <div class="p-3 rounded-3 bg-dark border border-secondary h-100">
            <h6 class="text-danger fw-bold">4. Binary Logs, Mantenimiento y Linux</h6>
            <ul class="mb-0 ps-3 text-light">
              <li><strong>Binlogs:</strong> <code>SHOW BINARY LOGS;</code> → <code>FLUSH LOGS;</code> → <code>PURGE BINARY LOGS TO '...';</code> o <code>BEFORE NOW();</code></li>
              <li><strong>Retención:</strong> <code>SET GLOBAL expire_logs_days = 7;</code></li>
              <li><strong>Tablas:</strong> <code>OPTIMIZE TABLE t;</code> / <code>ANALYZE TABLE t;</code></li>
              <li><strong>Linux RAM/Swap:</strong> <code>sudo sysctl -w vm.swappiness=1</code> · persistir en <code>/etc/sysctl.conf</code> + <code>sudo sysctl -p</code></li>
              <li><strong>I/O Scheduler:</strong> <code>echo mq-deadline | sudo tee /sys/block/sda/queue/scheduler</code></li>
            </ul>
          </div>
        </div>
      </div>
    `;
  }
}
