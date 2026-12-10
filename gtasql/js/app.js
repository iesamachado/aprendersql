/**
 * app.js — Controlador principal de GTASQL: Neo-Sevilla
 * Coordina estado persistente (localStorage), HUD, Mapa SVG, Terminal SQL,
 * Pistas de Contactos, Modal ERD y animaciones estilo GTA.
 */

import { TABLE_METADATA } from './database.js';
import { ACTS, CONTACTS, MISSIONS } from './missions.js';
import { SqlGameEngine } from './engine.js';
import {
  NeoSevillaMap,
  ensureGtaAvatarsReady,
  getContactAvatarHtml,
  getContactAvatarUrl
} from './map.js';

const STORAGE_KEY = 'gtasql_neo_sevilla_save_v1';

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

class GtaSqlApp {
  constructor() {
    this.engine = new SqlGameEngine();
    this.state = this._loadState();
    this.activeActFilter = 'all';
    this.currentHintsShown = 0;
    this.map = null;

    this.els = {
      loadingOverlay: document.getElementById('loading-overlay'),
      loadingMessage: document.getElementById('loading-message'),
      // HUD
      hudRank: document.getElementById('hud-rank'),
      hudCash: document.getElementById('hud-cash'),
      hudRespect: document.getElementById('hud-respect'),
      hudProgressText: document.getElementById('hud-progress-text'),
      hudProgressFill: document.getElementById('hud-progress-fill'),
      wantedStars: document.getElementById('wanted-stars'),
      btnBribePolice: document.getElementById('btn-bribe-police'),
      btnOpenErd: document.getElementById('btn-open-erd'),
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
      bannerTitle: document.getElementById('banner-mission-title'),
      bannerReward: document.getElementById('banner-reward'),
      bannerSubtext: document.getElementById('banner-subtext'),
      btnBannerNext: document.getElementById('btn-banner-next'),
      btnBannerStay: document.getElementById('btn-banner-stay'),
      toast: document.getElementById('gta-toast')
    };
  }

  async start() {
    try {
      await ensureGtaAvatarsReady();
      this._initMap();
      this._renderTableChips();
      this._renderActTabs();
      this._renderErdModal();
      this._bindEvents();

      await this.engine.init();

      // Cargar misión guardada (o la primera desbloqueada)
      const unlockedMax = this._getUnlockedMaxId();
      let initialId = this.state.currentMissionId || 1;
      if (!this.state.teacherMode && initialId > unlockedMax) {
        initialId = unlockedMax;
      }
      this.selectMission(initialId, { silent: true });
      this._updateHud();

      this.els.loadingOverlay.classList.add('hidden');
    } catch (err) {
      this.els.loadingMessage.textContent = `Error al iniciar el motor SQL: ${err.message}`;
      this.els.loadingMessage.style.color = '#e74c3c';
    }
  }

  _loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_STATE, savedQueries: {} };
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_STATE,
        ...parsed,
        completedMissions: Array.isArray(parsed.completedMissions) ? parsed.completedMissions : [],
        savedQueries: parsed.savedQueries && typeof parsed.savedQueries === 'object' ? parsed.savedQueries : {}
      };
    } catch (_) {
      return { ...DEFAULT_STATE, savedQueries: {} };
    }
  }

  _saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (_) {}
  }

  _getUnlockedMaxId() {
    if (this.state.teacherMode) return MISSIONS.length;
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
        return `<button type="button" class="act-tab" data-act="${a.id}" style="--act-color: ${contact.color}">Acto ${a.roman}</button>`;
      })
    ];
    this.els.actTabs.innerHTML = tabs.join('');
  }

  _renderMissionList() {
    const unlockedMax = this._getUnlockedMaxId();
    const filtered = this.activeActFilter === 'all'
      ? MISSIONS
      : MISSIONS.filter((m) => m.act === Number(this.activeActFilter));

    this.els.missionList.innerHTML = filtered.map((m) => {
      const contact = CONTACTS[m.contactId];
      const isCompleted = this.state.completedMissions.includes(m.id);
      const isUnlocked = this.state.teacherMode || m.id <= unlockedMax || isCompleted;
      const isSelected = m.id === this.state.currentMissionId;
      const cls = [
        'mission-list-item',
        isSelected ? 'active' : '',
        isCompleted ? 'completed' : '',
        !isUnlocked ? 'locked' : ''
      ].filter(Boolean).join(' ');

      const avatarUrl = getContactAvatarUrl(m.contactId);
      const blipInner = (isUnlocked || isCompleted)
        ? `<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(contact.alias)}" class="mli-avatar-img">${isCompleted ? '<span class="mli-done-check">✓</span>' : ''}`
        : '<span class="mli-lock-icon">🔒</span>';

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
          <span class="mli-reward">+$${m.reward.toLocaleString('es-ES')}</span>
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
      teacherMode: this.state.teacherMode,
      activeActFilter: this.activeActFilter
    });
    this._renderMissionList();
  }

  selectMission(missionId, { silent = false } = {}) {
    const mission = this._getMissionById(missionId);
    const unlockedMax = this._getUnlockedMaxId();
    const isUnlocked = this.state.teacherMode || mission.id <= unlockedMax || this.state.completedMissions.includes(mission.id);
    if (!isUnlocked) {
      this._showToast('Misión bloqueada. Completa las misiones anteriores o activa el Modo Profesor.', 'warning');
      return;
    }

    this.state.currentMissionId = mission.id;
    this.currentHintsShown = 0;
    this._saveState();

    // Inicializar BD limpia para esta misión
    this.engine.loadMissionDatabase(mission);

    // Si el jugador entra al Acto V (hackeo a comisaría) con 0 estrellas, sube alerta mínima policial
    if (mission.act === 5 && this.state.wantedLevel === 0 && !this.state.completedMissions.includes(mission.id)) {
      this.state.wantedLevel = 1;
      this._saveState();
      this._updateHud();
    }

    this._renderBriefing(mission);
    this._renderHints(mission);

    // Restaurar borrador de consulta guardado para esta misión
    this.els.sqlEditor.value = this.state.savedQueries[mission.id] || '';

    // Limpiar salida anterior
    this._resetOutputPanel(mission);
    this._refreshMapAndList();

    if (!silent) {
      this.els.sqlEditor.focus();
    }
  }

  _renderBriefing(mission) {
    const contact = CONTACTS[mission.contactId];
    const act = ACTS.find((a) => a.id === mission.act);
    const isDone = this.state.completedMissions.includes(mission.id);

    this.els.briefingCard.style.setProperty('--contact-color', contact.color);
    this.els.contactAvatar.innerHTML = getContactAvatarHtml(mission.contactId);
    this.els.missionActBadge.textContent = `ACTO ${act.roman} · ${act.title.toUpperCase()}`;
    this.els.missionNumberTitle.textContent = `MISIÓN ${String(mission.id).padStart(2, '0')} — ${mission.title}`;
    this.els.missionBarrio.textContent = `📍 ${mission.barrio}`;
    this.els.missionReward.textContent = `+$${mission.reward.toLocaleString('es-ES')}`;
    this.els.contactNameRole.innerHTML = `📞 <strong>${escapeHtml(contact.alias)}</strong> <span>· ${escapeHtml(contact.role)}</span>`;
    this.els.missionNarrative.textContent = mission.narrative;
    this.els.missionObjective.innerHTML = mission.objective;

    // No revelar las cláusulas SQL (GROUP BY, JOIN...) al alumno antes de resolver el encargo
    if (this.state.teacherMode || isDone) {
      this.els.missionConcepts.innerHTML = mission.concepts
        .map((c) => `<span class="concept-tag">${escapeHtml(c)}</span>`)
        .join('');
    } else {
      this.els.missionConcepts.innerHTML = '';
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

    this.els.hudRank.textContent = getRankTitle(doneCount);
    this.els.hudCash.textContent = `$${this.state.cash.toLocaleString('es-ES')}`;
    this.els.hudRespect.textContent = `${this.state.respect} RESPETO`;
    this.els.hudProgressText.textContent = `${doneCount}/${MISSIONS.length}`;
    this.els.hudProgressFill.style.width = `${pct}%`;

    // Estrellas de búsqueda (1 a 5)
    let starsHtml = '';
    for (let i = 1; i <= 5; i++) {
      const active = i <= this.state.wantedLevel;
      starsHtml += `<span class="wanted-star ${active ? 'active' : ''}" aria-hidden="true">★</span>`;
    }
    this.els.wantedStars.innerHTML = starsHtml;
    this.els.wantedStars.classList.toggle('alert-flashing', this.state.wantedLevel > 0);
    this.els.wantedStars.title = `Nivel de búsqueda policial: ${this.state.wantedLevel}/5 estrellas`;

    // Botón sobornar policía si hay estrellas
    if (this.state.wantedLevel > 0) {
      this.els.btnBribePolice.classList.remove('hidden');
    } else {
      this.els.btnBribePolice.classList.add('hidden');
    }

    // Modo profesor
    this.els.toggleTeacher.checked = this.state.teacherMode;
    this.els.btnTeacherSolution.classList.toggle('hidden', !this.state.teacherMode);
  }

  _handleRunQuery() {
    const mission = this._getMissionById(this.state.currentMissionId);
    const sql = this.els.sqlEditor.value;

    // Guardar borrador
    this.state.savedQueries[mission.id] = sql;
    this._saveState();

    const outcome = this.engine.executeAndValidate(sql, mission);

    if (outcome.isError) {
      this.state.consecutiveErrors += 1;
      let starMsg = '';
      if (this.state.consecutiveErrors >= 2 && this.state.wantedLevel < 5) {
        this.state.wantedLevel += 1;
        this.state.consecutiveErrors = 0;
        starMsg = ' (+1 ★ Nivel de Búsqueda Policial)';
      }
      this._saveState();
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

    // Consulta sintácticamente válida: renderizamos la tabla de resultados
    this._renderResultTable(outcome.resultSet);
    const rowCount = outcome.resultSet ? outcome.resultSet.values.length : 0;
    const modInfo = typeof outcome.rowsModified === 'number' ? ` · ${outcome.rowsModified} fila(s) modificada(s)` : '';
    this.els.outputMeta.textContent = `${rowCount} fila(s)${modInfo} · ${outcome.elapsedMs} ms`;

    if (outcome.passed) {
      this.state.consecutiveErrors = 0;
      const firstTime = !this.state.completedMissions.includes(mission.id);
      if (firstTime) {
        this.state.completedMissions.push(mission.id);
        this.state.cash += mission.reward;
        this.state.respect += 100 + mission.act * 50;
      }
      // Reducir 1 estrella de búsqueda al completar misión con éxito
      if (this.state.wantedLevel > 0) {
        this.state.wantedLevel = Math.max(0, this.state.wantedLevel - 1);
      }
      this._saveState();
      this._updateHud();
      this._renderBriefing(mission);
      this._refreshMapAndList();

      this.els.outputFeedback.className = 'output-feedback success';
      this.els.outputFeedback.innerHTML = `✅ <strong>¡MISIÓN VERIFICADA!</strong> ${escapeHtml(outcome.feedback)}`;

      this._showMissionPassedBanner(mission, firstTime);
    } else {
      // Consulta ejecutó sin error SQL pero no cumple el objetivo
      this.state.consecutiveErrors += 1;
      let starNotice = '';
      if (this.state.consecutiveErrors >= 3 && this.state.wantedLevel < 5) {
        this.state.wantedLevel += 1;
        this.state.consecutiveErrors = 0;
        starNotice = ' · La policía ha rastreado tus intentos fallidos (+1 ★).';
        this._saveState();
        this._updateHud();
      }

      this.els.outputFeedback.className = 'output-feedback mismatch';
      this.els.outputFeedback.innerHTML = `⚠️ <strong>Objetivo aún no cumplido:</strong> ${escapeHtml(outcome.feedback)}${starNotice}`;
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

    const headCells = resultSet.columns
      .map((col) => `<th>${escapeHtml(col)}</th>`)
      .join('');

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

  _showMissionPassedBanner(mission, firstTime) {
    const isCampaignComplete = mission.id === MISSIONS.length && this.state.completedMissions.length === MISSIONS.length;
    const nextMission = MISSIONS.find((m) => m.id === mission.id + 1);

    this.els.bannerTitle.textContent = isCampaignComplete
      ? 'NEO-SEVILLA ES TUYA — 30/30 MISIONES'
      : `M${String(mission.id).padStart(2, '0')} · ${mission.title}`;

    const respectGain = 100 + mission.act * 50;
    this.els.bannerReward.textContent = firstTime
      ? `+$${mission.reward.toLocaleString('es-ES')}  /  +${respectGain} RESPETO`
      : 'MISIÓN REPETIDA CON ÉXITO';

    this.els.bannerSubtext.textContent = isCampaignComplete
      ? 'El Comisario Méndez ha caído y controlas toda la red de datos de la ciudad. ¡Enhorabuena, maestro SQL!'
      : nextMission
        ? `Siguiente objetivo desbloqueado: Misión ${nextMission.id} — ${nextMission.title} (${nextMission.barrio})`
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
    // Ejecutar consulta
    this.els.btnRunSql.addEventListener('click', () => this._handleRunQuery());

    // Atajos en editor SQL (Ctrl+Enter para ejecutar, Tab para indentar)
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

    // Guardar borrador al escribir
    this.els.sqlEditor.addEventListener('input', () => {
      this.state.savedQueries[this.state.currentMissionId] = this.els.sqlEditor.value;
      this._saveState();
    });

    // Reiniciar BD de la misión actual
    this.els.btnResetDb.addEventListener('click', () => {
      const mission = this._getMissionById(this.state.currentMissionId);
      this.engine.loadMissionDatabase(mission);
      this._resetOutputPanel(mission);
      this._showToast(`Base de datos de Misión ${mission.id} restaurada al estado inicial.`, 'info');
    });

    // Llamar a contacto (pistas progresivas 1 -> 2 -> 3)
    this.els.btnHint.addEventListener('click', () => {
      const mission = this._getMissionById(this.state.currentMissionId);
      if (this.currentHintsShown < mission.hints.length) {
        this.currentHintsShown += 1;
        this._renderHints(mission);
      } else {
        this._showToast('Ya has desbloqueado las 3 pistas de este contacto.', 'warning');
      }
    });

    // Solución (solo visible en Modo Profesor)
    this.els.btnTeacherSolution.addEventListener('click', () => {
      const mission = this._getMissionById(this.state.currentMissionId);
      this.els.sqlEditor.value = mission.solutionQuery;
      this.state.savedQueries[mission.id] = mission.solutionQuery;
      this._saveState();
      this.els.sqlEditor.focus();
      this._showToast('Solución docente cargada en el editor.', 'info');
    });

    // Chips rápidos de tablas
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

    // Filtros de Acto
    this.els.actTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.act-tab');
      if (!tab) return;
      this.activeActFilter = tab.dataset.act;
      this.els.actTabs.querySelectorAll('.act-tab').forEach((el) => el.classList.remove('active'));
      tab.classList.add('active');
      this._refreshMapAndList();
    });

    // Lista de misiones
    this.els.missionList.addEventListener('click', (e) => {
      const item = e.target.closest('.mission-list-item');
      if (!item || item.disabled) return;
      this.selectMission(Number(item.dataset.missionId));
    });

    // Modo Profesor
    this.els.toggleTeacher.addEventListener('change', (e) => {
      this.state.teacherMode = e.target.checked;
      this._saveState();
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

    // Sobornar policía para quitar estrellas
    this.els.btnBribePolice.addEventListener('click', () => {
      if (this.state.wantedLevel <= 0) return;
      const cost = 1000;
      if (this.state.cash >= cost) {
        this.state.cash -= cost;
        this.state.wantedLevel = 0;
        this.state.consecutiveErrors = 0;
        this._saveState();
        this._updateHud();
        this._showToast('Has sobornado a la patrulla (-$1.000). Nivel de búsqueda a 0 ★.', 'success');
      } else {
        this.state.wantedLevel = Math.max(0, this.state.wantedLevel - 1);
        this.state.consecutiveErrors = 0;
        this._saveState();
        this._updateHud();
        this._showToast('Te escondiste en un callejón de Los Muelles (-1 ★).', 'info');
      }
    });

    // Reiniciar todo el progreso
    this.els.btnResetSave.addEventListener('click', () => {
      if (!window.confirm('¿Seguro que quieres borrar todo tu progreso, dinero y misiones completadas en Neo-Sevilla?')) {
        return;
      }
      this.state = { ...DEFAULT_STATE, savedQueries: {} };
      this._saveState();
      this._updateHud();
      this.selectMission(1);
      this._showToast('Partida reiniciada desde cero.', 'warning');
    });

    // Modal ERD
    this.els.btnOpenErd.addEventListener('click', () => {
      this.els.erdModal.classList.add('visible');
    });
    this.els.btnCloseErd.addEventListener('click', () => {
      this.els.erdModal.classList.remove('visible');
    });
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

    // Banner Misión Superada
    this.els.btnBannerNext.addEventListener('click', () => {
      const nextId = Number(this.els.btnBannerNext.dataset.nextId);
      this.els.missionBanner.classList.remove('visible');
      if (nextId) {
        this.selectMission(nextId);
      }
    });
    this.els.btnBannerStay.addEventListener('click', () => {
      this.els.missionBanner.classList.remove('visible');
    });
    this.els.missionBanner.addEventListener('click', (e) => {
      if (e.target === this.els.missionBanner) {
        this.els.missionBanner.classList.remove('visible');
      }
    });

    // Tecla Escape cierra modales
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.els.erdModal.classList.remove('visible');
        this.els.missionBanner.classList.remove('visible');
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const app = new GtaSqlApp();
  app.start();
});
