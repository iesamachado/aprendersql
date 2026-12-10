/**
 * task/js/gtasql.js — Integración nativa de GTASQL: Neo-Sevilla en AprenderSQL
 * Conecta el motor SQLite + mapa SVG de ../gtasql/js/ con autenticación,
 * avatar real del usuario, XP progresiva creciente por Acto, medallas,
 * activación por clase, Vista Previa Docente y seguimiento en tiempo real
 * para el docente (usuarios.gtaSqlStats + partidas_gta_sql).
 */

import { initTaskPage, getGameBackUrl } from './auth.js';
import { getUserAvatarUrl } from '../../js/avatar-utils.js';
import { TABLE_METADATA } from '../../gtasql/js/database.js';
import { ACTS, CONTACTS, MISSIONS, loadGtaMissions } from '../../gtasql/js/missions.js';
import { SqlGameEngine } from '../../gtasql/js/engine.js';
import {
  NeoSevillaMap,
  ensureGtaAvatarsReady,
  getContactAvatarHtml,
  getContactAvatarUrl
} from '../../gtasql/js/map.js';

/**
 * XP progresiva creciente según el Acto de la misión (solo primera vez por misión).
 * Acto I: +10 XP | Acto II: +20 XP | Acto III: +30 XP | Acto IV: +40 XP | Acto V: +50 XP
 * Total campaña completa (30 misiones): 900 XP (equivalente a ~2,5 tandas completas).
 */
export const ACT_XP_REWARDS = { 1: 10, 2: 20, 3: 30, 4: 40, 5: 50 };
export const MAX_CAMPAIGN_XP = 900;

export function getMissionProgressiveXp(mission) {
  return ACT_XP_REWARDS[mission?.act] || 10;
}

function computeTotalXpFromCompleted(completedIds) {
  const set = new Set((completedIds || []).map(Number));
  return MISSIONS.reduce((sum, m) => sum + (set.has(m.id) ? getMissionProgressiveXp(m) : 0), 0);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getRankTitle(completedCount) {
  if (completedCount >= 30) return 'Rey de Neo-Sevilla';
  if (completedCount >= 24) return 'Fantasma Root';
  if (completedCount >= 18) return 'Cerebro del Sindicato';
  if (completedCount >= 12) return 'Capo del Puerto';
  if (completedCount >= 6)  return 'Sicario SQL';
  return 'Novato de Los Muelles';
}

const DEFAULT_STATE = {
  completedMissions: [],
  cash: 0,
  respect: 0,
  wantedLevel: 0,
  consecutiveErrors: 0,
  teacherMode: false,
  currentMissionId: 1,
  savedQueries: {}
};

class IntegratedGtaSqlApp {
  constructor({ user, userDoc, db, fb, claseId, claseNombre, isStaff, isTeacherPreview }) {
    this.user = user;
    this.userDoc = userDoc;
    this.db = db;
    this.fb = fb;
    this.claseId = claseId;
    this.claseNombre = claseNombre;
    this.isStaff = isStaff;
    this.isTeacherPreview = isTeacherPreview;

    this.storageKey = `gtasql_neo_sevilla_save_v1_${user.uid}`;
    this.engine = new SqlGameEngine();
    this.state = this._loadMergedState();
    this.activeActFilter = 'all';
    this.currentHintsShown = 0;
    this.missionErrorsCount = 0;
    this.map = null;

    this.els = {
      hudPlayerAvatar: document.getElementById('hud-player-avatar'),
      hudPlayerHandle: document.getElementById('hud-player-handle'),
      hudRank: document.getElementById('hud-rank'),
      hudCash: document.getElementById('hud-cash'),
      hudRespect: document.getElementById('hud-respect'),
      hudProgressText: document.getElementById('hud-progress-text'),
      hudProgressFill: document.getElementById('hud-progress-fill'),
      hudNextXpBadge: document.getElementById('hud-next-xp-badge'),
      wantedStars: document.getElementById('wanted-stars'),
      btnBribePolice: document.getElementById('btn-bribe-police'),
      btnOpenErd: document.getElementById('btn-open-erd'),
      teacherSwitchWrap: document.getElementById('teacher-switch-wrap'),
      toggleTeacher: document.getElementById('toggle-teacher-mode'),
      btnResetSave: document.getElementById('btn-reset-save'),
      // Map & Mission List
      mapContainer: document.getElementById('map-svg-container'),
      mapTooltip: document.getElementById('map-tooltip'),
      actTabs: document.getElementById('act-tabs'),
      missionList: document.getElementById('mission-list'),
      // Briefing
      briefingCard: document.getElementById('briefing-card'),
      contactAvatar: document.getElementById('contact-avatar'),
      missionActBadge: document.getElementById('mission-act-badge'),
      missionNumberTitle: document.getElementById('mission-number-title'),
      missionBarrio: document.getElementById('mission-barrio'),
      missionXpPill: document.getElementById('mission-xp-pill'),
      missionReward: document.getElementById('mission-reward'),
      missionConcepts: document.getElementById('mission-concepts'),
      contactNameRole: document.getElementById('contact-name-role'),
      missionNarrative: document.getElementById('mission-narrative'),
      missionObjective: document.getElementById('mission-objective'),
      missionStatusPill: document.getElementById('mission-status-pill'),
      // Terminal
      sqlEditor: document.getElementById('sql-editor'),
      tableQuickChips: document.getElementById('table-quick-chips'),
      btnRunSql: document.getElementById('btn-run-sql'),
      btnResetDb: document.getElementById('btn-reset-db'),
      btnHint: document.getElementById('btn-hint'),
      hintCounter: document.getElementById('hint-counter'),
      btnTeacherSolution: document.getElementById('btn-teacher-solution'),
      hintsContainer: document.getElementById('hints-container'),
      // Output
      outputFeedback: document.getElementById('output-feedback'),
      outputMeta: document.getElementById('output-meta'),
      resultsWrapper: document.getElementById('results-table-wrapper'),
      // Modals & Banners
      erdModal: document.getElementById('erd-modal'),
      btnCloseErd: document.getElementById('btn-close-erd'),
      erdGrid: document.getElementById('erd-grid'),
      erdPreviewBox: document.getElementById('erd-preview-box'),
      missionBanner: document.getElementById('mission-passed-banner'),
      bannerUserAvatar: document.getElementById('banner-user-avatar'),
      bannerTitle: document.getElementById('banner-mission-title'),
      bannerReward: document.getElementById('banner-reward'),
      bannerXpPill: document.getElementById('banner-xp-pill'),
      bannerMedals: document.getElementById('banner-medals'),
      bannerSubtext: document.getElementById('banner-subtext'),
      btnBannerNext: document.getElementById('btn-banner-next'),
      btnBannerStay: document.getElementById('btn-banner-stay'),
      toast: document.getElementById('gta-toast')
    };
  }

  _getCurrentUserAvatarUrl() {
    return getUserAvatarUrl({ uid: this.user.uid, ...this.userDoc });
  }

  _getShortDisplayName() {
    const full = this.userDoc?.nombre || this.user.displayName || this.user.email.split('@')[0];
    return String(full).trim().split(/\s+/)[0] || 'V';
  }

  _refreshUserAvatars() {
    const url = this._getCurrentUserAvatarUrl();
    if (this.els.hudPlayerAvatar) this.els.hudPlayerAvatar.src = url;
    if (this.els.bannerUserAvatar) this.els.bannerUserAvatar.src = url;
    if (this.els.hudPlayerHandle) {
      const shortName = this._getShortDisplayName();
      this.els.hudPlayerHandle.textContent = `${shortName} ("V")`;
    }
    // Si estamos en el Acto V (V — Terminal Root), refrescar también retrato, mapa y lista
    const currMission = this._getMissionById(this.state.currentMissionId);
    if (currMission?.contactId === 'root') {
      this._renderBriefingAvatar(currMission);
    }
    if (this.map) {
      this._refreshMapAndList();
    }
  }

  async init() {
    if (this.isStaff) {
      this.els.teacherSwitchWrap.classList.remove('hidden');
    } else {
      this.state.teacherMode = false;
    }

    await ensureGtaAvatarsReady();

    this._refreshUserAvatars();
    this._initMap();
    this._renderTableChips();
    this._renderActTabs();
    this._renderErdModal();
    this._bindEvents();

    // Actualizar avatar en vivo si el usuario lo cambia desde el personalizador de la web
    window.addEventListener('avatarUpdated', (evt) => {
      if (evt?.detail) {
        this.userDoc.avatarConfig = evt.detail;
      }
      this._refreshUserAvatars();
    });

    await this.engine.init();

    const unlockedMax = this._getUnlockedMaxId();
    let initialId = this.state.currentMissionId || 1;
    if (!this.state.teacherMode && initialId > unlockedMax) {
      initialId = unlockedMax;
    }
    this.selectMission(initialId, { silent: true });
    this._updateHud();
  }

  _getRemoteStats() {
    return this.userDoc?.gtaSqlStats || {
      misionesCompletadas: [],
      misionActual: 1,
      dinero: 0,
      respeto: 0,
      xpTotal: 0,
      victorias: 0
    };
  }

  _loadMergedState() {
    let local = { ...DEFAULT_STATE, savedQueries: {} };
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        local = {
          ...DEFAULT_STATE,
          ...parsed,
          completedMissions: Array.isArray(parsed.completedMissions) ? parsed.completedMissions : [],
          savedQueries: parsed.savedQueries && typeof parsed.savedQueries === 'object' ? parsed.savedQueries : {}
        };
      }
    } catch (_) {}

    const remote = this._getRemoteStats();
    const remoteDone = Array.isArray(remote.misionesCompletadas) ? remote.misionesCompletadas : [];
    const mergedDone = Array.from(new Set([...local.completedMissions, ...remoteDone]))
      .map(Number)
      .filter((n) => n >= 1 && n <= MISSIONS.length)
      .sort((a, b) => a - b);

    const nextUnlocked = mergedDone.length
      ? Math.min(MISSIONS.length, Math.max(...mergedDone) + 1)
      : 1;

    return {
      ...local,
      completedMissions: mergedDone,
      currentMissionId: Number(remote.misionActual || local.currentMissionId || nextUnlocked),
      cash: Math.max(Number(local.cash || 0), Number(remote.dinero || 0)),
      respect: Math.max(Number(local.respect || 0), Number(remote.respeto || 0)),
      teacherMode: this.isStaff ? Boolean(local.teacherMode) : false
    };
  }

  _saveLocalState() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.state));
    } catch (_) {}
  }

  _getUnlockedMaxId() {
    if (this.isStaff && this.state.teacherMode) return MISSIONS.length;
    if (!this.state.completedMissions.length) return 1;
    const maxDone = Math.max(...this.state.completedMissions);
    return Math.min(MISSIONS.length, maxDone + 1);
  }

  _getMissionById(id) {
    return MISSIONS.find((m) => m.id === Number(id)) || MISSIONS[0];
  }

  _initMap() {
    this.map = new NeoSevillaMap(this.els.mapContainer, this.els.mapTooltip, {
      onSelectMission: (missionId) => this.selectMission(missionId)
    });
  }

  _renderTableChips() {
    this.els.tableQuickChips.innerHTML = TABLE_METADATA.map(
      (t) => `<button type="button" class="table-chip" data-table="${t.name}" title="Clic: insertar nombre · Shift+Clic: SELECT * LIMIT 5">${t.icon} ${t.name}</button>`
    ).join('');
  }

  _renderActTabs() {
    const tabs = [
      `<button type="button" class="act-tab active" data-act="all">Todos (30)</button>`,
      ...ACTS.map((a) => {
        const contact = CONTACTS[a.contactId];
        const xpAct = ACT_XP_REWARDS[a.id];
        return `<button type="button" class="act-tab" data-act="${a.id}" style="--act-color: ${contact.color}">Acto ${a.roman} (+${xpAct} XP)</button>`;
      })
    ];
    this.els.actTabs.innerHTML = tabs.join('');
  }

  _renderMissionList() {
    const unlockedMax = this._getUnlockedMaxId();
    const userAvatarUrl = this._getCurrentUserAvatarUrl();
    const filtered = this.activeActFilter === 'all'
      ? MISSIONS
      : MISSIONS.filter((m) => m.act === Number(this.activeActFilter));

    this.els.missionList.innerHTML = filtered.map((m) => {
      const contact = CONTACTS[m.contactId];
      const isCompleted = this.state.completedMissions.includes(m.id);
      const isUnlocked = (this.isStaff && this.state.teacherMode) || m.id <= unlockedMax || isCompleted;
      const isSelected = m.id === this.state.currentMissionId;
      const mXp = getMissionProgressiveXp(m);
      const avatarUrl = getContactAvatarUrl(m.contactId, userAvatarUrl);
      const cls = [
        'mission-list-item',
        isSelected ? 'active' : '',
        isCompleted ? 'completed' : '',
        !isUnlocked ? 'locked' : ''
      ].filter(Boolean).join(' ');

      const blipInner = (isUnlocked || isCompleted)
        ? `<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(contact.alias)}" class="mli-avatar-img">${isCompleted ? '<span class="mli-done-check">✓</span>' : ''}`
        : '<i class="fas fa-lock mli-lock-icon" aria-hidden="true"></i>';

      return `
        <button type="button" class="${cls}" data-mission-id="${m.id}" ${!isUnlocked ? 'disabled' : ''}>
          <span class="mli-blip" style="border-color: ${isCompleted ? '#2ecc71' : isUnlocked ? contact.color : '#334155'}; color: ${isCompleted ? '#2ecc71' : isUnlocked ? contact.color : '#64748b'};">
            ${blipInner}
          </span>
          <span class="mli-body">
            <span class="mli-top">
              <span class="mli-id">M${String(m.id).padStart(2, '0')}</span>
              <span class="mli-title">${escapeHtml(m.title)}</span>
            </span>
            <span class="mli-sub">${escapeHtml(contact.alias)} · 📍 ${escapeHtml(m.barrio)}</span>
          </span>
          <span class="mli-reward">${isCompleted ? '✓ XP' : `+${mXp} XP`}</span>
        </button>
      `;
    }).join('');
  }

  _refreshMapAndList() {
    const unlockedMax = this._getUnlockedMaxId();
    this.map.renderBlips({
      missions: MISSIONS,
      completedIds: this.state.completedMissions,
      unlockedMaxId: unlockedMax,
      selectedMissionId: this.state.currentMissionId,
      teacherMode: this.isStaff && this.state.teacherMode,
      activeActFilter: this.activeActFilter,
      userAvatarUrl: this._getCurrentUserAvatarUrl()
    });
    this._renderMissionList();
  }

  /**
   * Sincroniza la misión actual en Firestore (sin tocar XP ni medallas) para que el docente
   * pueda saber en tiempo real por qué misión exacta va cada alumno.
   */
  async _syncCurrentMissionToFirestore(mission) {
    if (this.isTeacherPreview) return;
    try {
      const remoteStats = this._getRemoteStats();
      const nextStats = {
        ...remoteStats,
        misionesCompletadas: [...this.state.completedMissions],
        misionActual: mission.id,
        actoActual: mission.act,
        dinero: this.state.cash,
        respeto: this.state.respect,
        xpTotal: computeTotalXpFromCompleted(this.state.completedMissions),
        ultimaActividad: new Date().toISOString()
      };
      await this.fb.updateDoc(this.fb.doc(this.db, 'usuarios', this.user.uid), {
        gtaSqlStats: nextStats
      });
      this.userDoc.gtaSqlStats = nextStats;
    } catch (_) {
      // Silencioso para no interrumpir la experiencia de juego
    }
  }

  selectMission(missionId, { silent = false } = {}) {
    const mission = this._getMissionById(missionId);
    const unlockedMax = this._getUnlockedMaxId();
    const isUnlocked = (this.isStaff && this.state.teacherMode) || mission.id <= unlockedMax || this.state.completedMissions.includes(mission.id);
    if (!isUnlocked) {
      this._showToast('Misión bloqueada. Completa las misiones anteriores para desbloquearla.', 'warning');
      return;
    }

    this.state.currentMissionId = mission.id;
    this.currentHintsShown = 0;
    this.missionErrorsCount = 0;
    this._saveLocalState();

    this.engine.loadMissionDatabase(mission);

    if (mission.act === 5 && this.state.wantedLevel === 0 && !this.state.completedMissions.includes(mission.id)) {
      this.state.wantedLevel = 1;
      this._saveLocalState();
    }

    this._renderBriefing(mission);
    this._renderHints(mission);
    this.els.sqlEditor.value = this.state.savedQueries[mission.id] || '';
    this._resetOutputPanel(mission);
    this._refreshMapAndList();
    this._updateHud();

    // Informar al docente en qué misión se encuentra el alumno
    this._syncCurrentMissionToFirestore(mission);

    if (!silent) {
      this.els.sqlEditor.focus();
    }
  }

  _renderBriefingAvatar(mission) {
    this.els.contactAvatar.innerHTML = getContactAvatarHtml(
      mission.contactId,
      this._getCurrentUserAvatarUrl()
    );
  }

  _renderBriefing(mission) {
    const contact = CONTACTS[mission.contactId];
    const act = ACTS.find((a) => a.id === mission.act);
    const isDone = this.state.completedMissions.includes(mission.id);
    const missionXp = getMissionProgressiveXp(mission);

    this.els.briefingCard.style.setProperty('--contact-color', contact.color);
    this._renderBriefingAvatar(mission);
    this.els.missionActBadge.textContent = `ACTO ${act.roman} · ${act.title.toUpperCase()}`;
    this.els.missionNumberTitle.textContent = `MISIÓN ${String(mission.id).padStart(2, '0')} — ${mission.title}`;
    this.els.missionBarrio.textContent = `📍 ${mission.barrio}`;
    this.els.missionReward.textContent = `+$${mission.reward.toLocaleString('es-ES')}`;

    const displayContactAlias = mission.contactId === 'root'
      ? `${this._getShortDisplayName()} ("V")`
      : contact.alias;
    this.els.contactNameRole.innerHTML = `📞 <strong>${escapeHtml(displayContactAlias)}</strong> <span>· ${escapeHtml(contact.role)}</span>`;
    this.els.missionNarrative.textContent = mission.narrative;
    this.els.missionObjective.innerHTML = mission.objective;

    // No revelar las cláusulas SQL (GROUP BY, JOIN...) al alumno antes de resolver el encargo
    if ((this.isStaff && this.state.teacherMode) || isDone) {
      this.els.missionConcepts.innerHTML = mission.concepts
        .map((c) => `<span class="concept-tag">${escapeHtml(c)}</span>`)
        .join('');
    } else {
      this.els.missionConcepts.innerHTML = '';
    }

    if (this.els.missionXpPill) {
      if (isDone) {
        this.els.missionXpPill.textContent = `✓ +${missionXp} XP cobrados`;
        this.els.missionXpPill.className = 'mission-xp-pill earned';
      } else {
        this.els.missionXpPill.textContent = `⚡ +${missionXp} XP`;
        this.els.missionXpPill.className = 'mission-xp-pill';
      }
    }

    if (isDone) {
      this.els.missionStatusPill.textContent = '✓ SUPERADA';
      this.els.missionStatusPill.className = 'mission-status-pill completed';
    } else if (mission.type === 'DML') {
      this.els.missionStatusPill.textContent = '⚡ MODIFICACIÓN BD';
      this.els.missionStatusPill.className = 'mission-status-pill dml';
    } else {
      this.els.missionStatusPill.textContent = '● ACTIVA';
      this.els.missionStatusPill.className = 'mission-status-pill active';
    }
  }

  _renderHints(mission) {
    this.els.hintCounter.textContent = `${this.currentHintsShown}/${mission.hints.length}`;
    if (this.currentHintsShown === 0) {
      this.els.hintsContainer.innerHTML = '';
      this.els.hintsContainer.classList.add('hidden');
      return;
    }

    const contact = CONTACTS[mission.contactId];
    const items = mission.hints.slice(0, this.currentHintsShown).map((hint, idx) => `
      <div class="hint-item">
        <span class="hint-level">PISTA ${idx + 1}/3</span>
        <span class="hint-text">${escapeHtml(hint)}</span>
      </div>
    `).join('');

    this.els.hintsContainer.innerHTML = `
      <div class="hints-header">
        <span>📞 LLAMADA CIFRADA · ${escapeHtml(contact.alias.toUpperCase())}</span>
        <span class="hints-signal">● EN LÍNEA</span>
      </div>
      ${items}
    `;
    this.els.hintsContainer.classList.remove('hidden');
  }

  _resetOutputPanel(mission) {
    this.els.outputFeedback.className = 'output-feedback neutral';
    this.els.outputFeedback.innerHTML = mission.type === 'DML'
      ? '⚡ <strong>Modo Escritura BD:</strong> Modifica los registros según el objetivo del encargo. Si alteras filas por error, pulsa <em>Reiniciar BD de Misión</em>.'
      : '💻 Listo para ejecutar consulta SQL sobre la base de datos de Neo-Sevilla. Pulsa <strong>Ctrl+Enter</strong> para enviar.';
    this.els.outputMeta.textContent = '';
    this.els.resultsWrapper.innerHTML = `
      <div class="empty-results">
        <span>Sin resultados todavía. Escribe tu consulta SQL arriba y ejecútala.</span>
      </div>
    `;
  }

  _updateHud() {
    const doneCount = this.state.completedMissions.length;
    const pct = Math.round((doneCount / MISSIONS.length) * 100);
    const currMission = this._getMissionById(this.state.currentMissionId);
    const currDone = this.state.completedMissions.includes(currMission.id);
    const currXp = getMissionProgressiveXp(currMission);
    const totalXpEarned = computeTotalXpFromCompleted(this.state.completedMissions);

    this.els.hudRank.textContent = getRankTitle(doneCount);
    this.els.hudCash.textContent = `$${this.state.cash.toLocaleString('es-ES')}`;
    this.els.hudRespect.textContent = `${this.state.respect} RESPETO · ${totalXpEarned}/${MAX_CAMPAIGN_XP} XP`;
    this.els.hudProgressText.textContent = `${doneCount}/${MISSIONS.length}`;
    this.els.hudProgressFill.style.width = `${pct}%`;

    if (this.els.hudNextXpBadge) {
      if (this.isTeacherPreview) {
        this.els.hudNextXpBadge.innerHTML = `<i class="fas fa-eye me-1"></i>Modo Vista Previa (0 XP)`;
      } else if (currDone) {
        this.els.hudNextXpBadge.innerHTML = `<i class="fas fa-check me-1"></i>XP GTASQL: ${totalXpEarned}/${MAX_CAMPAIGN_XP}`;
      } else {
        this.els.hudNextXpBadge.innerHTML = `<i class="fas fa-bolt me-1"></i>Misión M${String(currMission.id).padStart(2, '0')}: +${currXp} XP`;
      }
    }

    let starsHtml = '';
    for (let i = 1; i <= 5; i++) {
      const active = i <= this.state.wantedLevel;
      starsHtml += `<span class="wanted-star ${active ? 'active' : ''}" aria-hidden="true">★</span>`;
    }
    this.els.wantedStars.innerHTML = starsHtml;
    this.els.wantedStars.classList.toggle('alert-flashing', this.state.wantedLevel > 0);
    this.els.wantedStars.title = `Nivel de búsqueda policial: ${this.state.wantedLevel}/5 estrellas`;

    this.els.btnBribePolice.classList.toggle('hidden', this.state.wantedLevel <= 0);

    if (this.isStaff) {
      this.els.toggleTeacher.checked = this.state.teacherMode;
      this.els.btnTeacherSolution.classList.toggle('hidden', !this.state.teacherMode);
    } else {
      this.els.btnTeacherSolution.classList.add('hidden');
    }
  }

  async _handleRunQuery() {
    const mission = this._getMissionById(this.state.currentMissionId);
    const sql = this.els.sqlEditor.value;

    this.state.savedQueries[mission.id] = sql;
    this._saveLocalState();

    const outcome = this.engine.executeAndValidate(sql, mission);

    if (outcome.isError) {
      this.state.consecutiveErrors += 1;
      this.missionErrorsCount += 1;
      let starMsg = '';
      if (this.state.consecutiveErrors >= 2 && this.state.wantedLevel < 5) {
        this.state.wantedLevel += 1;
        this.state.consecutiveErrors = 0;
        starMsg = ' (+1 ★ Nivel de Búsqueda Policial)';
      }
      this._saveLocalState();
      this._updateHud();

      this.els.outputFeedback.className = 'output-feedback police-alert';
      this.els.outputFeedback.innerHTML = `
        <div class="alert-title">🚨 ALERTA POLICIAL — ERROR SQL${starMsg}</div>
        <div class="alert-msg">${escapeHtml(outcome.errorMessage)}</div>
      `;
      this.els.outputMeta.textContent = outcome.elapsedMs ? `${outcome.elapsedMs} ms` : '';
      this.els.resultsWrapper.innerHTML = `
        <div class="police-error-box">
          <code>${escapeHtml(outcome.errorMessage)}</code>
          <p>Comprueba los nombres de tablas y columnas en el botón <strong>Esquema BD (ERD)</strong>.</p>
        </div>
      `;
      return;
    }

    this._renderResultTable(outcome.resultSet);
    const rowCount = outcome.resultSet ? outcome.resultSet.values.length : 0;
    const modInfo = typeof outcome.rowsModified === 'number' ? ` · ${outcome.rowsModified} fila(s) modificada(s)` : '';
    this.els.outputMeta.textContent = `${rowCount} fila(s)${modInfo} · ${outcome.elapsedMs} ms`;

    if (outcome.passed) {
      await this._onMissionPassed(mission, outcome);
    } else {
      this.state.consecutiveErrors += 1;
      this.missionErrorsCount += 1;
      let starNotice = '';
      if (this.state.consecutiveErrors >= 3 && this.state.wantedLevel < 5) {
        this.state.wantedLevel += 1;
        this.state.consecutiveErrors = 0;
        starNotice = ' · La policía ha rastreado tus intentos fallidos (+1 ★).';
        this._saveLocalState();
        this._updateHud();
      }

      this.els.outputFeedback.className = 'output-feedback mismatch';
      this.els.outputFeedback.innerHTML = `⚠️ <strong>Objetivo aún no cumplido:</strong> ${escapeHtml(outcome.feedback)}${starNotice}`;
    }
  }

  async _onMissionPassed(mission, outcome) {
    this.state.consecutiveErrors = 0;
    const firstTime = !this.state.completedMissions.includes(mission.id);
    const usedCleanRun = this.currentHintsShown === 0 && this.missionErrorsCount === 0 && this.state.wantedLevel === 0;

    if (firstTime) {
      this.state.completedMissions.push(mission.id);
      this.state.completedMissions.sort((a, b) => a - b);
      this.state.cash += mission.reward;
      this.state.respect += 100 + mission.act * 50;
    }
    if (this.state.wantedLevel > 0) {
      this.state.wantedLevel = Math.max(0, this.state.wantedLevel - 1);
    }
    this._saveLocalState();

    // Persistencia en Firestore + XP progresiva por Acto + Medallas (fuera de Vista Previa Docente)
    let xpEarned = 0;
    const newlyUnlocked = [];

    if (!this.isTeacherPreview) {
      const remoteStats = this._getRemoteStats();
      const prevWins = Number(remoteStats.victorias || 0);
      const newWins = firstTime ? prevWins + 1 : prevWins;
      xpEarned = firstTime ? getMissionProgressiveXp(mission) : 0;

      const userLogros = Array.isArray(this.userDoc.logros) ? [...this.userDoc.logros] : [];
      const tryUnlock = (id) => {
        if (userLogros.some((l) => l.id === id)) return;
        const cat = (window.MEDALLAS_CATALOGO || []).find((m) => m.id === id);
        if (!cat) return;
        const entry = { id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() };
        userLogros.push(entry);
        newlyUnlocked.push(entry);
      };

      const actCleared = (actId) =>
        MISSIONS.filter((m) => m.act === actId).every((m) => this.state.completedMissions.includes(m.id));

      if (actCleared(1)) tryUnlock('gta_act1');
      if (actCleared(2)) tryUnlock('gta_act2');
      if (actCleared(3)) tryUnlock('gta_act3');
      if (actCleared(4)) tryUnlock('gta_act4');
      if (this.state.completedMissions.length >= MISSIONS.length) tryUnlock('gta_all');
      if (usedCleanRun) tryUnlock('gta_clean');

      const nextUnlockedId = Math.min(MISSIONS.length, Math.max(...this.state.completedMissions, 0) + 1);
      const nextStats = {
        misionesCompletadas: [...this.state.completedMissions],
        misionActual: this.state.completedMissions.length >= MISSIONS.length ? MISSIONS.length : nextUnlockedId,
        actoActual: this._getMissionById(nextUnlockedId).act,
        dinero: this.state.cash,
        respeto: this.state.respect,
        xpTotal: computeTotalXpFromCompleted(this.state.completedMissions),
        victorias: newWins,
        ultimaFecha: new Date().toISOString(),
        ultimaActividad: new Date().toISOString()
      };

      try {
        const payload = { gtaSqlStats: nextStats };
        if (xpEarned > 0) payload.puntosTotal = this.fb.increment(xpEarned);
        if (newlyUnlocked.length > 0) payload.logros = userLogros;

        await this.fb.updateDoc(this.fb.doc(this.db, 'usuarios', this.user.uid), payload);
        this.userDoc.gtaSqlStats = nextStats;
        if (xpEarned > 0) {
          this.userDoc.puntosTotal = (this.userDoc.puntosTotal || 0) + xpEarned;
          const ptsEl = document.getElementById('user-points');
          if (ptsEl) ptsEl.textContent = this.userDoc.puntosTotal;
        }
        if (newlyUnlocked.length > 0) {
          this.userDoc.logros = userLogros;
        }
      } catch (err) {
        console.warn('[gtasql] Error guardando progreso del usuario en Firestore:', err);
      }

      await this._saveMissionAttemptToFirestore(mission, firstTime ? mission.reward : 0, xpEarned);
    }

    this._updateHud();
    this._renderBriefing(mission);
    this._refreshMapAndList();

    this.els.outputFeedback.className = 'output-feedback success';
    this.els.outputFeedback.innerHTML = `✅ <strong>¡MISIÓN VERIFICADA!</strong> ${escapeHtml(outcome.feedback)}`;

    this._showMissionPassedBanner(mission, firstTime, xpEarned, newlyUnlocked);

    if (typeof window.confetti === 'function' && (firstTime || newlyUnlocked.length > 0)) {
      window.confetti({ particleCount: newlyUnlocked.length > 0 ? 110 : 65, spread: 70, origin: { y: 0.6 } });
    }
  }

  async _saveMissionAttemptToFirestore(mission, dineroGanado, xpGanada) {
    try {
      const nombreAlumno = this.userDoc.apellidos
        ? `${this.userDoc.nombre || ''} ${this.userDoc.apellidos}`.trim()
        : (this.userDoc.nombre || this.user.displayName || this.user.email.split('@')[0]);

      await this.fb.addDoc(this.fb.collection(this.db, 'partidas_gta_sql'), {
        uid: this.user.uid,
        email: this.user.email,
        nombreAlumno,
        claseId: this.claseId || null,
        misionId: mission.id,
        misionTitulo: mission.title,
        acto: mission.act,
        barrio: mission.barrio,
        tipo: mission.type,
        dineroGanado,
        pistasUsadas: this.currentHintsShown,
        erroresPrevios: this.missionErrorsCount,
        xpGanada,
        fecha: this.fb.serverTimestamp()
      });
    } catch (err) {
      console.warn('[gtasql] No se pudo registrar la partida en Firestore:', err);
    }
  }

  _renderResultTable(resultSet) {
    if (!resultSet || !resultSet.columns || resultSet.columns.length === 0) {
      this.els.resultsWrapper.innerHTML = `
        <div class="empty-results">
          <span>La sentencia se ejecutó correctamente pero no devolvió filas.</span>
        </div>
      `;
      return;
    }

    const headCells = resultSet.columns.map((col) => `<th>${escapeHtml(col)}</th>`).join('');
    const bodyRows = resultSet.values.length === 0
      ? `<tr><td colspan="${resultSet.columns.length}" class="empty-row-cell">0 filas devueltas</td></tr>`
      : resultSet.values.map((row) => {
          const cells = row.map((val) => {
            if (val === null || val === undefined) {
              return `<td><span class="null-badge">NULL</span></td>`;
            }
            return `<td>${escapeHtml(val)}</td>`;
          }).join('');
          return `<tr>${cells}</tr>`;
        }).join('');

    this.els.resultsWrapper.innerHTML = `
      <table class="sql-results-table">
        <thead><tr>${headCells}</tr></thead>
        <tbody>${bodyRows}</tbody>
      </table>
    `;
  }

  _showMissionPassedBanner(mission, firstTime, xpEarned, newlyUnlocked) {
    const isCampaignComplete = mission.id === MISSIONS.length && this.state.completedMissions.length === MISSIONS.length;
    const nextMission = MISSIONS.find((m) => m.id === mission.id + 1);

    if (this.els.bannerUserAvatar) {
      this.els.bannerUserAvatar.src = this._getCurrentUserAvatarUrl();
    }

    this.els.bannerTitle.textContent = isCampaignComplete
      ? 'NEO-SEVILLA ES TUYA — 30/30 MISIONES'
      : `M${String(mission.id).padStart(2, '0')} · ${mission.title}`;

    const respectGain = 100 + mission.act * 50;
    this.els.bannerReward.textContent = firstTime
      ? `+$${mission.reward.toLocaleString('es-ES')}  /  +${respectGain} RESPETO`
      : 'MISIÓN REPETIDA CON ÉXITO';

    if (xpEarned > 0) {
      this.els.bannerXpPill.textContent = `⚡ +${xpEarned} XP Progresiva (Acto ${ACTS[mission.act - 1].roman})`;
      this.els.bannerXpPill.classList.remove('hidden');
    } else {
      this.els.bannerXpPill.classList.add('hidden');
    }

    this.els.bannerMedals.innerHTML = newlyUnlocked.map(
      (m) => `<span class="badge bg-warning text-dark fs-6 py-2 px-3">${m.icon} ¡Medalla: ${escapeHtml(m.name)}!</span>`
    ).join('');

    this.els.bannerSubtext.textContent = isCampaignComplete
      ? 'El Comisario Méndez ha caído y controlas toda la red de datos de la ciudad. ¡Enhorabuena, Rey de Neo-Sevilla!'
      : nextMission
        ? `Siguiente objetivo desbloqueado: Misión ${nextMission.id} — ${nextMission.title} (${nextMission.barrio}) · +${getMissionProgressiveXp(nextMission)} XP`
        : 'Todas las misiones del mapa han sido completadas.';

    if (nextMission) {
      this.els.btnBannerNext.classList.remove('hidden');
      this.els.btnBannerNext.dataset.nextId = String(nextMission.id);
    } else {
      this.els.btnBannerNext.classList.add('hidden');
    }

    this.els.missionBanner.classList.add('visible');
  }

  _renderErdModal() {
    this.els.erdGrid.innerHTML = TABLE_METADATA.map((t) => {
      const colsHtml = t.columns.map((c) => `
        <li class="erd-col">
          <span class="erd-col-name">${escapeHtml(c.name)}</span>
          <span class="erd-col-meta">
            ${c.key ? `<span class="erd-key ${c.key.startsWith('PK') ? 'pk' : 'fk'}">${escapeHtml(c.key)}</span>` : ''}
            <span class="erd-type">${escapeHtml(c.type)}</span>
          </span>
        </li>
      `).join('');

      return `
        <div class="erd-card">
          <div class="erd-card-header">
            <div>
              <h4>${t.icon} ${escapeHtml(t.name)}</h4>
              <p>${escapeHtml(t.desc)}</p>
            </div>
            <button type="button" class="btn-erd-preview" data-preview-table="${t.name}">Ver datos</button>
          </div>
          <ul class="erd-col-list">${colsHtml}</ul>
        </div>
      `;
    }).join('');
  }

  _previewTableInErd(tableName) {
    const res = this.engine.previewTable(tableName, 6);
    if (!res || !res.columns.length) return;
    const head = res.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
    const rows = res.values.map((r) => `<tr>${r.map((v) => `<td>${v === null ? '<span class="null-badge">NULL</span>' : escapeHtml(v)}</td>`).join('')}</tr>`).join('');

    this.els.erdPreviewBox.innerHTML = `
      <div class="erd-preview-header">
        <span>👁️ Muestra rápida: <code>SELECT * FROM ${escapeHtml(tableName)} LIMIT 6;</code></span>
        <button type="button" class="btn-erd-insert" data-insert-query="SELECT * FROM ${escapeHtml(tableName)} LIMIT 10;">Cargar en Terminal</button>
      </div>
      <div class="erd-preview-scroll">
        <table class="sql-results-table compact">
          <thead><tr>${head}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
    this.els.erdPreviewBox.classList.remove('hidden');
  }

  _showToast(message, type = 'info') {
    this.els.toast.textContent = message;
    this.els.toast.className = `gta-toast visible ${type}`;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.els.toast.classList.remove('visible');
    }, 3200);
  }

  _bindEvents() {
    this.els.btnRunSql.addEventListener('click', () => this._handleRunQuery());

    this.els.sqlEditor.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        this._handleRunQuery();
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = this.els.sqlEditor.selectionStart;
        const end = this.els.sqlEditor.selectionEnd;
        const val = this.els.sqlEditor.value;
        this.els.sqlEditor.value = val.substring(0, start) + '  ' + val.substring(end);
        this.els.sqlEditor.selectionStart = this.els.sqlEditor.selectionEnd = start + 2;
      }
    });

    this.els.sqlEditor.addEventListener('input', () => {
      this.state.savedQueries[this.state.currentMissionId] = this.els.sqlEditor.value;
      this._saveLocalState();
    });

    this.els.btnResetDb.addEventListener('click', () => {
      const mission = this._getMissionById(this.state.currentMissionId);
      this.engine.loadMissionDatabase(mission);
      this._resetOutputPanel(mission);
      this._showToast(`Base de datos de Misión ${mission.id} restaurada al estado inicial.`, 'info');
    });

    this.els.btnHint.addEventListener('click', () => {
      const mission = this._getMissionById(this.state.currentMissionId);
      if (this.currentHintsShown < mission.hints.length) {
        this.currentHintsShown += 1;
        this._renderHints(mission);
      } else {
        this._showToast('Ya has desbloqueado las 3 pistas de este contacto.', 'warning');
      }
    });

    this.els.btnTeacherSolution.addEventListener('click', () => {
      if (!this.isStaff || !this.state.teacherMode) return;
      const mission = this._getMissionById(this.state.currentMissionId);
      this.els.sqlEditor.value = mission.solutionQuery;
      this.state.savedQueries[mission.id] = mission.solutionQuery;
      this._saveLocalState();
      this.els.sqlEditor.focus();
      this._showToast('Solución docente cargada en el editor.', 'info');
    });

    this.els.tableQuickChips.addEventListener('click', (e) => {
      const btn = e.target.closest('.table-chip');
      if (!btn) return;
      const table = btn.dataset.table;
      if (e.shiftKey) {
        this.els.sqlEditor.value = `SELECT * FROM ${table} LIMIT 5;`;
        this._handleRunQuery();
        return;
      }
      const editor = this.els.sqlEditor;
      const start = editor.selectionStart;
      const end = editor.selectionEnd;
      editor.value = editor.value.substring(0, start) + table + editor.value.substring(end);
      editor.selectionStart = editor.selectionEnd = start + table.length;
      editor.focus();
    });

    this.els.actTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.act-tab');
      if (!tab) return;
      this.activeActFilter = tab.dataset.act;
      this.els.actTabs.querySelectorAll('.act-tab').forEach((el) => el.classList.remove('active'));
      tab.classList.add('active');
      this._refreshMapAndList();
    });

    this.els.missionList.addEventListener('click', (e) => {
      const item = e.target.closest('.mission-list-item');
      if (!item || item.disabled) return;
      this.selectMission(Number(item.dataset.missionId));
    });

    if (this.isStaff) {
      this.els.toggleTeacher.addEventListener('change', (e) => {
        this.state.teacherMode = e.target.checked;
        this._saveLocalState();
        this._updateHud();
        this._renderBriefing(this._getMissionById(this.state.currentMissionId));
        this._refreshMapAndList();
        this._showToast(
          this.state.teacherMode
            ? 'Modo Profesor ACTIVADO: las 30 misiones y soluciones están desbloqueadas.'
            : 'Modo Profesor desactivado.',
          'info'
        );
      });
    }

    this.els.btnBribePolice.addEventListener('click', () => {
      if (this.state.wantedLevel <= 0) return;
      const cost = 1000;
      if (this.state.cash >= cost) {
        this.state.cash -= cost;
        this.state.wantedLevel = 0;
        this.state.consecutiveErrors = 0;
        this._saveLocalState();
        this._updateHud();
        this._showToast('Has sobornado a la patrulla (-$1.000). Nivel de búsqueda a 0 ★.', 'success');
      } else {
        this.state.wantedLevel = Math.max(0, this.state.wantedLevel - 1);
        this.state.consecutiveErrors = 0;
        this._saveLocalState();
        this._updateHud();
        this._showToast('Te escondiste en un callejón de Los Muelles (-1 ★).', 'info');
      }
    });

    this.els.btnResetSave.addEventListener('click', () => {
      if (!window.confirm('¿Reiniciar los borradores locales y tu nivel de búsqueda actual? (Tus misiones registradas, XP y medallas en AprenderSQL se conservan).')) {
        return;
      }
      this.state.savedQueries = {};
      this.state.wantedLevel = 0;
      this.state.consecutiveErrors = 0;
      this._saveLocalState();
      this._updateHud();
      this.selectMission(this.state.currentMissionId);
      this._showToast('Borradores y alertas policiales reiniciados.', 'info');
    });

    this.els.btnOpenErd.addEventListener('click', () => this.els.erdModal.classList.add('visible'));
    this.els.btnCloseErd.addEventListener('click', () => this.els.erdModal.classList.remove('visible'));
    this.els.erdModal.addEventListener('click', (e) => {
      if (e.target === this.els.erdModal) {
        this.els.erdModal.classList.remove('visible');
        return;
      }
      const prevBtn = e.target.closest('.btn-erd-preview');
      if (prevBtn) {
        this._previewTableInErd(prevBtn.dataset.previewTable);
        return;
      }
      const insBtn = e.target.closest('.btn-erd-insert');
      if (insBtn) {
        this.els.sqlEditor.value = insBtn.dataset.insertQuery;
        this.els.erdModal.classList.remove('visible');
        this._handleRunQuery();
      }
    });

    this.els.btnBannerNext.addEventListener('click', () => {
      const nextId = Number(this.els.btnBannerNext.dataset.nextId);
      this.els.missionBanner.classList.remove('visible');
      if (nextId) this.selectMission(nextId);
    });
    this.els.btnBannerStay.addEventListener('click', () => this.els.missionBanner.classList.remove('visible'));
    this.els.missionBanner.addEventListener('click', (e) => {
      if (e.target === this.els.missionBanner) this.els.missionBanner.classList.remove('visible');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.els.erdModal.classList.remove('visible');
        this.els.missionBanner.classList.remove('visible');
      }
    });
  }
}

// ================================================================
// ARRANQUE INTEGRADO CON AUTENTICACIÓN DE APRENDERSQL
// ================================================================
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const authCtx = await initTaskPage();
    if (!authCtx) return;
    const { user, userDoc, db, fb } = authCtx;

    const params = new URLSearchParams(window.location.search);
    const claseId = params.get('claseId') || userDoc.claseId || null;
    let claseNombre = params.get('cName') || '';
    const isStaff = ['docente', 'admin'].includes(userDoc.rol);

    let backUrl = getGameBackUrl(userDoc, claseId, claseNombre);
    document.getElementById('btn-volver-clase').addEventListener('click', () => {
      window.location.href = backUrl;
    });
    const disBack = document.getElementById('btn-disabled-back');
    if (disBack) disBack.href = backUrl;

    let gameEnabled = false;
    if (claseId) {
      const snap = await fb.getDoc(fb.doc(db, 'clases', claseId));
      if (snap.exists()) {
        const cData = snap.data();
        if (!claseNombre && cData.nombre) {
          claseNombre = cData.nombre;
          backUrl = getGameBackUrl(userDoc, claseId, claseNombre);
          if (disBack) disBack.href = backUrl;
        }
        gameEnabled = Boolean(cData.juegosActivos?.gta_sql);
      }
    }

    if (claseNombre) {
      document.getElementById('gtasql-navbar-subtitle').textContent = `${claseNombre} · 5 Actos · 30 Misiones`;
    }

    if (!gameEnabled && !isStaff) {
      document.getElementById('gtasql-loading').classList.add('d-none');
      document.getElementById('gtasql-disabled-alert').classList.remove('d-none');
      return;
    }

    await loadGtaMissions(fb);
    if (!MISSIONS.length) {
      document.getElementById('gtasql-loading').innerHTML = `
        <div class="alert alert-warning mx-auto" style="max-width:560px;">
          <i class="fas fa-cloud-upload-alt me-2"></i>
          El banco de misiones de <strong>GTASQL</strong> aún no se ha subido a Firebase.<br>
          <span class="small">El administrador puede subirlo en 1 clic desde <strong>Admin → Ejercicios</strong>.</span>
        </div>`;
      return;
    }

    const isTeacherPreview = isStaff && !gameEnabled;
    if (isTeacherPreview) {
      document.getElementById('gtasql-preview-badge').classList.remove('d-none');
    }

    const app = new IntegratedGtaSqlApp({
      user,
      userDoc,
      db,
      fb,
      claseId,
      claseNombre,
      isStaff,
      isTeacherPreview
    });
    await app.init();

    document.getElementById('gtasql-loading').classList.add('d-none');
    document.getElementById('gtasql-root').classList.remove('d-none');
  } catch (err) {
    console.error('[gtasql] Error:', err);
    document.getElementById('gtasql-loading').innerHTML = `
      <div class="alert alert-danger mx-auto" style="max-width:560px;">
        <strong>Error iniciando GTASQL: Neo-Sevilla:</strong> ${escapeHtml(err.message)}
      </div>
    `;
  }
});
