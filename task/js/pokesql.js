/**
 * task/js/pokesql.js — Integración nativa de PokéSQL: Aventura en Kanto en AprenderSQL
 * Conecta el motor SQLite + sprites PokeAPI + mapa SVG de Kanto con autenticación,
 * avatar real del usuario, XP progresiva creciente por Acto (180 XP), 6 medallas,
 * sonido Game Boy 8-bit y seguimiento en tiempo real para docentes (partidas_poke_sql).
 */

import { initTaskPage, getGameBackUrl } from './auth.js';
import { getUserAvatarUrl } from '../../js/avatar-utils.js';
import { TABLE_METADATA, POKE_SPRITE_URL, POKE_ARTWORK_URL } from '../../pokesql/js/database.js';
import { ACTS, CONTACTS, KANTO_BADGES, MISSIONS, loadPokeMissions } from '../../pokesql/js/missions.js';
import { PokeSqlEngine, RetroSoundFX } from '../../pokesql/js/engine.js';
import {
  KantoMap,
  ensurePokeAvatarsReady,
  getPokeContactAvatarHtml,
  renderBadgesShowcase
} from '../../pokesql/js/map.js';
import { PokedexModal, getPokemonName } from '../../pokesql/js/pokedex.js';

export const POKE_ACT_XP = { 1: 10, 2: 20, 3: 30, 4: 40, 5: 50 };
export const POKE_MAX_XP = 900;

const FALLBACK_POKEBALL_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/><path d="M2,16 A14,14 0 0,1 30,16 Z" fill="#dc0a2d"/><line x1="2" y1="16" x2="30" y2="16" stroke="#0f172a" stroke-width="3"/><circle cx="16" cy="16" r="4" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/></svg>'
);

function getMissionXp(m) { return POKE_ACT_XP[m?.act] || 10; }
function computeXpFromCompleted(ids) {
  const set = new Set((ids || []).map(Number));
  return MISSIONS.reduce((s, m) => s + (set.has(m.id) ? getMissionXp(m) : 0), 0);
}
function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function getTrainerRank(n) {
  if (n >= 30) return 'Campeón de Kanto';
  if (n >= 24) return 'Alto Mando SQL';
  if (n >= 18) return 'Héroe de Silph S.A.';
  if (n >= 12) return 'Cazador Rocket';
  if (n >= 6)  return 'Retador de Gimnasio';
  return 'Entrenador Novato';
}
function isPokedexColumn(colName) {
  const c = String(colName || '').toLowerCase().trim();
  return c === 'numero_pokedex' || c === 'id_pokemon' || c.endsWith('.numero_pokedex') || c.endsWith('.id_pokemon');
}
function renderVisualResultTableHtml(resultSet, compact = false) {
  if (!resultSet || !resultSet.columns || resultSet.columns.length === 0) {
    return '<div class="empty-results"><span>La sentencia se ejecutó correctamente pero no devolvió filas.</span></div>';
  }
  const spriteCols = new Set();
  resultSet.columns.forEach((col, i) => { if (isPokedexColumn(col)) spriteCols.add(i); });

  const head = resultSet.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
  const rows = resultSet.values.length === 0
    ? `<tr><td colspan="${resultSet.columns.length}" class="empty-row-cell">0 filas devueltas</td></tr>`
    : resultSet.values.map((row) => `<tr>${row.map((val, idx) => {
        if (val === null || val === undefined) return '<td><span class="null-badge">NULL</span></td>';
        if (spriteCols.has(idx) && Number.isInteger(Number(val)) && Number(val) >= 1 && Number(val) <= 151) {
          const num = Number(val);
          return `<td><span class="pokedex-cell"><img class="poke-sprite-thumb" src="${POKE_SPRITE_URL(num)}" alt="#${num}" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_POKEBALL_SVG}'"><span class="pokedex-num-label">#${String(num).padStart(3, '0')}</span></span></td>`;
        }
        return `<td>${escapeHtml(val)}</td>`;
      }).join('')}</tr>`).join('');

  return `<table class="sql-results-table ${compact ? 'compact' : ''}"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
}

const DEFAULT_STATE = {
  completedMissions: [],
  discoveredDex: [],
  teacherMode: false,
  muted: false,
  currentMissionId: 1,
  savedQueries: {}
};

class IntegratedPokeSqlApp {
  constructor({ user, userDoc, db, fb, claseId, claseNombre, isStaff, isTeacherPreview }) {
    this.user = user;
    this.userDoc = userDoc;
    this.db = db;
    this.fb = fb;
    this.claseId = claseId;
    this.claseNombre = claseNombre;
    this.isStaff = isStaff;
    this.isTeacherPreview = isTeacherPreview;

    this.storageKey = `pokesql_kanto_save_v1_${user.uid}`;
    this.engine = new PokeSqlEngine();
    this.sfx = new RetroSoundFX();
    this.state = this._loadMergedState();
    this.sfx.muted = Boolean(this.state.muted);
    this.activeActFilter = 'all';
    this.currentHintsShown = 0;
    this.missionErrorsCount = 0;
    this.map = null;

    this.els = {
      hudTrainerAvatar: document.getElementById('hud-trainer-avatar-img'),
      hudTrainerName: document.getElementById('hud-trainer-name'),
      hudRank: document.getElementById('hud-rank'),
      hudProgressText: document.getElementById('hud-progress-text'),
      hudProgressFill: document.getElementById('hud-progress-fill'),
      hudNextXpBadge: document.getElementById('hud-next-xp-badge'),
      badgesCase: document.getElementById('badges-case'),
      btnOpenPokedex: document.getElementById('btn-open-pokedex'),
      hudDexCounter: document.getElementById('hud-dex-counter'),
      btnOpenErd: document.getElementById('btn-open-erd'),
      btnSoundToggle: document.getElementById('btn-sound-toggle'),
      teacherSwitchWrap: document.getElementById('teacher-switch-wrap'),
      toggleTeacher: document.getElementById('toggle-teacher-mode'),
      btnResetSave: document.getElementById('btn-reset-save'),
      mapContainer: document.getElementById('map-svg-container'),
      mapTooltip: document.getElementById('map-tooltip'),
      actTabs: document.getElementById('act-tabs'),
      missionList: document.getElementById('mission-list'),
      briefingCard: document.getElementById('briefing-card'),
      contactAvatar: document.getElementById('contact-avatar'),
      btnMissionPokemon: document.getElementById('btn-mission-pokemon'),
      missionArtwork: document.getElementById('mission-artwork'),
      missionPokeTag: document.getElementById('mission-poke-tag'),
      missionActBadge: document.getElementById('mission-act-badge'),
      missionNumberTitle: document.getElementById('mission-number-title'),
      missionLocation: document.getElementById('mission-location'),
      missionXpPill: document.getElementById('mission-xp-pill'),
      missionConcepts: document.getElementById('mission-concepts'),
      contactNameRole: document.getElementById('contact-name-role'),
      missionNarrative: document.getElementById('mission-narrative'),
      missionObjective: document.getElementById('mission-objective'),
      missionStatusPill: document.getElementById('mission-status-pill'),
      sqlEditor: document.getElementById('sql-editor'),
      tableQuickChips: document.getElementById('table-quick-chips'),
      btnRunSql: document.getElementById('btn-run-sql'),
      btnResetDb: document.getElementById('btn-reset-db'),
      btnHint: document.getElementById('btn-hint'),
      hintCounter: document.getElementById('hint-counter'),
      btnTeacherSolution: document.getElementById('btn-teacher-solution'),
      hintsContainer: document.getElementById('hints-container'),
      outputFeedback: document.getElementById('output-feedback'),
      outputMeta: document.getElementById('output-meta'),
      resultsWrapper: document.getElementById('results-table-wrapper'),
      erdModal: document.getElementById('erd-modal'),
      btnCloseErd: document.getElementById('btn-close-erd'),
      erdGrid: document.getElementById('erd-grid'),
      erdPreviewBox: document.getElementById('erd-preview-box'),
      pokedexModal: document.getElementById('pokedex-modal'),
      missionBanner: document.getElementById('mission-passed-banner'),
      bannerArtwork: document.getElementById('banner-artwork'),
      bannerTitle: document.getElementById('banner-mission-title'),
      bannerCapturedPill: document.getElementById('banner-captured-pill'),
      bannerBadgeAlert: document.getElementById('banner-badge-alert'),
      bannerXpPill: document.getElementById('banner-xp-pill'),
      bannerMedals: document.getElementById('banner-medals'),
      bannerSubtext: document.getElementById('banner-subtext'),
      btnBannerNext: document.getElementById('btn-banner-next'),
      btnBannerPokedex: document.getElementById('btn-banner-pokedex'),
      btnBannerStay: document.getElementById('btn-banner-stay'),
      toast: document.getElementById('poke-toast')
    };
  }

  _getShortName() {
    const full = this.userDoc?.nombre || this.user.displayName || this.user.email.split('@')[0];
    return String(full).trim().split(/\s+/)[0] || 'Red';
  }

  _refreshTrainerAvatar() {
    const url = getUserAvatarUrl({ uid: this.user.uid, ...this.userDoc });
    if (this.els.hudTrainerAvatar) this.els.hudTrainerAvatar.src = url;
    if (this.els.hudTrainerName) this.els.hudTrainerName.textContent = this._getShortName();
  }

  async init() {
    if (this.isStaff) this.els.teacherSwitchWrap.classList.remove('hidden');
    else this.state.teacherMode = false;

    await ensurePokeAvatarsReady();
    this._refreshTrainerAvatar();
    this._initMap();
    this.pokedex = new PokedexModal(this.els.pokedexModal, {
      onSelectMission: (id) => {
        this.sfx.playClick();
        this.selectMission(id);
      }
    });
    this._renderTableChips();
    this._renderActTabs();
    this._renderErdModal();
    this._bindEvents();

    window.addEventListener('avatarUpdated', (evt) => {
      if (evt?.detail) this.userDoc.avatarConfig = evt.detail;
      this._refreshTrainerAvatar();
    });

    await this.engine.init();

    const unlockedMax = this._getUnlockedMaxId();
    let initialId = this.state.currentMissionId || 1;
    if (!this.state.teacherMode && initialId > unlockedMax) initialId = unlockedMax;

    this.selectMission(initialId, { silent: true });
    this._updateHud();
  }

  _getRemoteStats() {
    return this.userDoc?.pokeSqlStats || {
      misionesCompletadas: [],
      misionActual: 1,
      discoveredDex: [],
      xpTotal: 0,
      victorias: 0
    };
  }

  _loadMergedState() {
    let local = { ...DEFAULT_STATE, savedQueries: {} };
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw) {
        const p = JSON.parse(raw);
        local = {
          ...DEFAULT_STATE,
          ...p,
          completedMissions: Array.isArray(p.completedMissions) ? p.completedMissions : [],
          discoveredDex: Array.isArray(p.discoveredDex) ? p.discoveredDex : [],
          savedQueries: p.savedQueries && typeof p.savedQueries === 'object' ? p.savedQueries : {}
        };
      }
    } catch (_) {}

    const remote = this._getRemoteStats();
    const mergedDone = Array.from(new Set([
      ...local.completedMissions,
      ...(Array.isArray(remote.misionesCompletadas) ? remote.misionesCompletadas : [])
    ])).map(Number).filter((n) => n >= 1 && n <= MISSIONS.length).sort((a, b) => a - b);

    const mergedDex = Array.from(new Set([
      ...local.discoveredDex,
      ...(Array.isArray(remote.discoveredDex) ? remote.discoveredDex : [])
    ])).map(Number).filter((n) => n >= 1 && n <= 151).sort((a, b) => a - b);

    const nextUnlocked = mergedDone.length ? Math.min(MISSIONS.length, Math.max(...mergedDone) + 1) : 1;

    return {
      ...local,
      completedMissions: mergedDone,
      discoveredDex: mergedDex,
      currentMissionId: Number(remote.misionActual || local.currentMissionId || nextUnlocked),
      teacherMode: this.isStaff ? Boolean(local.teacherMode) : false
    };
  }

  _saveLocalState() {
    try { localStorage.setItem(this.storageKey, JSON.stringify(this.state)); } catch (_) {}
  }

  _getUnlockedMaxId() {
    if (this.isStaff && this.state.teacherMode) return MISSIONS.length;
    if (!this.state.completedMissions.length) return 1;
    return Math.min(MISSIONS.length, Math.max(...this.state.completedMissions) + 1);
  }

  _getMissionById(id) {
    return MISSIONS.find((m) => m.id === Number(id)) || MISSIONS[0];
  }

  _initMap() {
    this.map = new KantoMap(this.els.mapContainer, this.els.mapTooltip, {
      onSelectMission: (id) => {
        this.sfx.playClick();
        this.selectMission(id);
      }
    });
  }

  _renderTableChips() {
    this.els.tableQuickChips.innerHTML = TABLE_METADATA.map(
      (t) => `<button type="button" class="table-chip" data-table="${t.name}" title="Clic: insertar tabla · Shift+Clic: SELECT * LIMIT 5">${t.icon} ${t.name}</button>`
    ).join('');
  }

  _renderActTabs() {
    this.els.actTabs.innerHTML = [
      '<button type="button" class="act-tab active" data-act="all">Todos (30)</button>',
      ...ACTS.map((a) => `<button type="button" class="act-tab" data-act="${a.id}" style="--act-color:${CONTACTS[a.contactId].color}">Acto ${a.roman} (+${POKE_ACT_XP[a.id]} XP)</button>`)
    ].join('');
  }

  _renderMissionList() {
    const unlockedMax = this._getUnlockedMaxId();
    const filtered = this.activeActFilter === 'all'
      ? MISSIONS
      : MISSIONS.filter((m) => m.act === Number(this.activeActFilter));

    this.els.missionList.innerHTML = filtered.map((m) => {
      const contact = CONTACTS[m.contactId];
      const isDone = this.state.completedMissions.includes(m.id);
      const isUnlocked = (this.isStaff && this.state.teacherMode) || m.id <= unlockedMax || isDone;
      const isSelected = m.id === this.state.currentMissionId;
      const cls = ['mission-list-item', isSelected ? 'active' : '', isDone ? 'completed' : '', !isUnlocked ? 'locked' : ''].filter(Boolean).join(' ');

      const blipInner = (isUnlocked || isDone)
        ? `<img src="${POKE_SPRITE_URL(m.featuredPokemon)}" alt="#${m.featuredPokemon}" class="mli-sprite-img" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_POKEBALL_SVG}'">${isDone ? '<span class="mli-done-check" title="Capturado"></span>' : ''}`
        : '<i class="fas fa-lock" style="font-size:0.72rem;color:#64748b;"></i>';

      const subLabel = isDone
        ? `${escapeHtml(m.location)} · 🔴 ${escapeHtml(getPokemonName(m.featuredPokemon))}`
        : `${escapeHtml(m.location)} · Pokémon por capturar`;

      return `
        <button type="button" class="${cls}" data-mission-id="${m.id}" ${!isUnlocked ? 'disabled' : ''}>
          <span class="mli-blip" style="border-color:${isDone ? '#22c55e' : isUnlocked ? contact.color : '#334155'};">${blipInner}</span>
          <span class="mli-body">
            <span class="mli-top">
              <span class="mli-id">M${String(m.id).padStart(2, '0')}</span>
              <span class="mli-title">${escapeHtml(m.title)}</span>
            </span>
            <span class="mli-sub">${subLabel}</span>
          </span>
          <span class="mli-tag">${isDone ? '✓ XP' : `+${getMissionXp(m)} XP`}</span>
        </button>
      `;
    }).join('');
  }

  _refreshMapAndList() {
    this.map.renderNodes({
      missions: MISSIONS,
      completedIds: this.state.completedMissions,
      unlockedMaxId: this._getUnlockedMaxId(),
      selectedMissionId: this.state.currentMissionId,
      teacherMode: this.isStaff && this.state.teacherMode,
      activeActFilter: this.activeActFilter
    });
    this._renderMissionList();
  }

  async _syncCurrentMissionToFirestore(mission) {
    if (this.isTeacherPreview) return;
    try {
      const remoteStats = this._getRemoteStats();
      const nextStats = {
        ...remoteStats,
        misionesCompletadas: [...this.state.completedMissions],
        discoveredDex: [...this.state.discoveredDex],
        misionActual: mission.id,
        actoActual: mission.act,
        xpTotal: computeXpFromCompleted(this.state.completedMissions),
        ultimaActividad: new Date().toISOString()
      };
      await this.fb.updateDoc(this.fb.doc(this.db, 'usuarios', this.user.uid), { pokeSqlStats: nextStats });
      this.userDoc.pokeSqlStats = nextStats;
    } catch (_) {}
  }

  selectMission(missionId, { silent = false } = {}) {
    const mission = this._getMissionById(missionId);
    const unlockedMax = this._getUnlockedMaxId();
    const isUnlocked = (this.isStaff && this.state.teacherMode) || mission.id <= unlockedMax || this.state.completedMissions.includes(mission.id);
    if (!isUnlocked) {
      this._showToast('Ruta bloqueada. Completa las misiones anteriores para avanzar.', 'warning');
      return;
    }

    this.state.currentMissionId = mission.id;
    this.currentHintsShown = 0;
    this.missionErrorsCount = 0;
    this._saveLocalState();
    this.engine.loadMissionDatabase(mission);

    this._renderBriefing(mission);
    this._renderHints(mission);
    this.els.sqlEditor.value = this.state.savedQueries[mission.id] || '';
    this._resetOutputPanel(mission);
    this._refreshMapAndList();
    this._updateHud();
    this._syncCurrentMissionToFirestore(mission);

    if (!silent) this.els.sqlEditor.focus();
  }

  _renderBriefing(mission) {
    const contact = CONTACTS[mission.contactId];
    const speaker = CONTACTS[mission.speakerId || mission.contactId] || contact;
    const act = ACTS.find((a) => a.id === mission.act);
    const isDone = this.state.completedMissions.includes(mission.id);
    const xp = getMissionXp(mission);
    const pokeName = getPokemonName(mission.featuredPokemon);

    this.els.briefingCard.style.setProperty('--contact-color', speaker.color);
    this.els.contactAvatar.innerHTML = getPokeContactAvatarHtml(mission.speakerId || mission.contactId);
    this.els.missionArtwork.src = POKE_ARTWORK_URL(mission.featuredPokemon);
    this.els.missionArtwork.onerror = () => {
      this.els.missionArtwork.onerror = null;
      this.els.missionArtwork.src = POKE_SPRITE_URL(mission.featuredPokemon);
    };
    if (this.els.missionPokeTag) {
      this.els.missionPokeTag.textContent = isDone ? `🔴 ${pokeName}` : `#${String(mission.featuredPokemon).padStart(3, '0')}`;
    }

    this.els.missionActBadge.textContent = `ACTO ${act.roman} · ${act.title.toUpperCase()}`;
    this.els.missionNumberTitle.textContent = `MISIÓN ${String(mission.id).padStart(2, '0')} — ${mission.title}`;
    this.els.missionLocation.textContent = `📍 ${mission.location}`;
    this.els.contactNameRole.innerHTML = `<span>💬 ${escapeHtml(speaker.name)}</span><span class="speaker-role">· ${escapeHtml(speaker.role)}</span>`;
    this.els.missionNarrative.textContent = mission.narrative;
    this.els.missionObjective.innerHTML = mission.objective;

    // No revelar las cláusulas SQL (GROUP BY, JOIN...) al alumno antes de completar la misión
    if ((this.isStaff && this.state.teacherMode) || isDone) {
      this.els.missionConcepts.innerHTML = mission.concepts.map((c) => `<span class="concept-tag">${escapeHtml(c)}</span>`).join('');
    } else {
      this.els.missionConcepts.innerHTML = '';
    }

    if (this.els.missionXpPill) {
      this.els.missionXpPill.textContent = isDone ? `✓ +${xp} XP cobrados` : `⚡ +${xp} XP`;
      this.els.missionXpPill.className = isDone ? 'mission-xp-pill earned' : 'mission-xp-pill';
    }

    if (isDone) {
      this.els.missionStatusPill.textContent = '✓ CAPTURADO';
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
    const items = mission.hints.slice(0, this.currentHintsShown).map((h, i) => `
      <div class="hint-item"><span class="hint-level">PISTA ${i + 1}/3</span><span class="hint-text">${escapeHtml(h)}</span></div>
    `).join('');
    this.els.hintsContainer.innerHTML = `
      <div class="hints-header"><span>🧪 VIDEOCONFERENCIA · PROFESOR OAK</span><span class="hints-signal">● LABORATORIO PALETA</span></div>
      ${items}
    `;
    this.els.hintsContainer.classList.remove('hidden');
  }

  _resetOutputPanel(mission) {
    this.els.outputFeedback.className = 'output-feedback neutral';
    this.els.outputFeedback.innerHTML = mission.type === 'DML'
      ? '⚡ <strong>Modo Escritura Pokédex (DML):</strong> Ejecuta tu <code>INSERT</code>, <code>UPDATE</code> o <code>DELETE</code>. Usa <em>Reiniciar BD de Misión</em> si te equivocas.'
      : '🔴 Pokédex lista. Escribe tu consulta SQL y pulsa <strong>Ctrl+Enter</strong>. Si incluyes <code>numero_pokedex</code>, aparecerán los sprites reales.';
    this.els.outputMeta.textContent = '';
    this.els.resultsWrapper.innerHTML = '<div class="empty-results"><span>Sin resultados todavía. Ejecuta una consulta para escanear la base de datos de Kanto.</span></div>';
  }

  _updateHud() {
    const done = this.state.completedMissions.length;
    const pct = Math.round((done / MISSIONS.length) * 100);
    const curr = this._getMissionById(this.state.currentMissionId);
    const currDone = this.state.completedMissions.includes(curr.id);
    const totalXp = computeXpFromCompleted(this.state.completedMissions);

    this.els.hudRank.textContent = getTrainerRank(done);
    this.els.hudProgressText.textContent = `${done}/${MISSIONS.length}`;
    this.els.hudProgressFill.style.width = `${pct}%`;

    renderBadgesShowcase(this.els.badgesCase, done);
    this.els.hudDexCounter.textContent = `${done}/${MISSIONS.length}`;

    if (this.els.hudNextXpBadge) {
      if (this.isTeacherPreview) {
        this.els.hudNextXpBadge.innerHTML = `<i class="fas fa-eye me-1"></i>Vista Previa (0 XP)`;
      } else if (currDone) {
        this.els.hudNextXpBadge.innerHTML = `<i class="fas fa-check me-1"></i>XP PokéSQL: ${totalXp}/${POKE_MAX_XP}`;
      } else {
        this.els.hudNextXpBadge.innerHTML = `<i class="fas fa-bolt me-1"></i>Misión M${String(curr.id).padStart(2, '0')}: +${getMissionXp(curr)} XP`;
      }
    }

    this.els.btnSoundToggle.textContent = this.sfx.muted ? '🔇' : '🔊';
    this.els.btnSoundToggle.classList.toggle('muted', this.sfx.muted);

    if (this.isStaff) {
      this.els.toggleTeacher.checked = this.state.teacherMode;
      this.els.btnTeacherSolution.classList.toggle('hidden', !this.state.teacherMode);
    } else {
      this.els.btnTeacherSolution.classList.add('hidden');
    }
  }

  _registerDiscoveredSprites(resultSet, mission) {
    const dexSet = new Set(this.state.discoveredDex);
    if (mission?.featuredPokemon) dexSet.add(mission.featuredPokemon);
    if (resultSet?.columns?.length) {
      resultSet.columns.forEach((col, idx) => {
        if (isPokedexColumn(col)) {
          resultSet.values.forEach((row) => {
            const n = Number(row[idx]);
            if (Number.isInteger(n) && n >= 1 && n <= 151) dexSet.add(n);
          });
        }
      });
    }
    this.state.discoveredDex = Array.from(dexSet).sort((a, b) => a - b);
  }

  async _handleRunQuery() {
    const mission = this._getMissionById(this.state.currentMissionId);
    const sql = this.els.sqlEditor.value;
    this.state.savedQueries[mission.id] = sql;
    this._saveLocalState();

    const outcome = this.engine.executeAndValidate(sql, mission);

    if (outcome.isError) {
      this.missionErrorsCount += 1;
      this.sfx.playError();
      this.els.outputFeedback.className = 'output-feedback error-alert';
      this.els.outputFeedback.innerHTML = `<div class="alert-title">⚠️ ERROR DE LECTURA POKÉDEX</div><div class="alert-msg">${escapeHtml(outcome.errorMessage)}</div>`;
      this.els.outputMeta.textContent = outcome.elapsedMs ? `${outcome.elapsedMs} ms` : '';
      this.els.resultsWrapper.innerHTML = `<div class="error-box"><code>${escapeHtml(outcome.errorMessage)}</code><p>Revisa los nombres exactos de las tablas en <strong>Esquema Pokédex</strong>.</p></div>`;
      return;
    }

    this.els.resultsWrapper.innerHTML = renderVisualResultTableHtml(outcome.resultSet, false);
    const rowCount = outcome.resultSet ? outcome.resultSet.values.length : 0;
    const modInfo = typeof outcome.rowsModified === 'number' ? ` · ${outcome.rowsModified} fila(s) modificada(s)` : '';
    this.els.outputMeta.textContent = `${rowCount} fila(s)${modInfo} · ${outcome.elapsedMs} ms`;

    if (outcome.passed) {
      await this._onMissionPassed(mission, outcome);
    } else {
      this.missionErrorsCount += 1;
      this.sfx.playError();
      this.els.outputFeedback.className = 'output-feedback mismatch';
      this.els.outputFeedback.innerHTML = `⚠️ <strong>Objetivo aún no cumplido:</strong> ${escapeHtml(outcome.feedback)}`;
    }
  }

  async _onMissionPassed(mission, outcome) {
    const prevCount = this.state.completedMissions.length;
    const firstTime = !this.state.completedMissions.includes(mission.id);
    const usedCleanRun = this.currentHintsShown === 0 && this.missionErrorsCount === 0;

    if (firstTime) {
      this.state.completedMissions.push(mission.id);
      this.state.completedMissions.sort((a, b) => a - b);
    }
    this._registerDiscoveredSprites(outcome.resultSet, mission);
    this._saveLocalState();

    const newCount = this.state.completedMissions.length;
    const newGymBadge = KANTO_BADGES.find((b) => prevCount < b.unlockAt && newCount >= b.unlockAt) || null;
    if (newGymBadge) this.sfx.playBadge();
    else this.sfx.playCapture();

    let xpEarned = 0;
    const newlyUnlocked = [];

    if (!this.isTeacherPreview) {
      const remoteStats = this._getRemoteStats();
      const prevWins = Number(remoteStats.victorias || 0);
      const newWins = firstTime ? prevWins + 1 : prevWins;
      xpEarned = firstTime ? getMissionXp(mission) : 0;

      const userLogros = Array.isArray(this.userDoc.logros) ? [...this.userDoc.logros] : [];
      const tryUnlock = (id) => {
        if (userLogros.some((l) => l.id === id)) return;
        const cat = (window.MEDALLAS_CATALOGO || []).find((m) => m.id === id);
        if (!cat) return;
        const entry = { id: cat.id, name: cat.name, desc: cat.desc, icon: cat.icon, ts: new Date().toISOString() };
        userLogros.push(entry);
        newlyUnlocked.push(entry);
      };

      const actCleared = (actId) => MISSIONS.filter((m) => m.act === actId).every((m) => this.state.completedMissions.includes(m.id));
      if (actCleared(1)) tryUnlock('poke_act1');
      if (actCleared(2)) tryUnlock('poke_act2');
      if (actCleared(3)) tryUnlock('poke_act3');
      if (actCleared(4)) tryUnlock('poke_act4');
      if (this.state.completedMissions.length >= MISSIONS.length) tryUnlock('poke_all');
      if (usedCleanRun) tryUnlock('poke_clean');

      const nextUnlockedId = Math.min(MISSIONS.length, Math.max(...this.state.completedMissions, 0) + 1);
      const nextStats = {
        misionesCompletadas: [...this.state.completedMissions],
        discoveredDex: [...this.state.discoveredDex],
        misionActual: this.state.completedMissions.length >= MISSIONS.length ? MISSIONS.length : nextUnlockedId,
        actoActual: this._getMissionById(nextUnlockedId).act,
        medallasKanto: KANTO_BADGES.filter((b) => newCount >= b.unlockAt).length,
        xpTotal: computeXpFromCompleted(this.state.completedMissions),
        victorias: newWins,
        ultimaFecha: new Date().toISOString(),
        ultimaActividad: new Date().toISOString()
      };

      try {
        const payload = { pokeSqlStats: nextStats };
        if (xpEarned > 0) payload.puntosTotal = this.fb.increment(xpEarned);
        if (newlyUnlocked.length > 0) payload.logros = userLogros;

        await this.fb.updateDoc(this.fb.doc(this.db, 'usuarios', this.user.uid), payload);
        this.userDoc.pokeSqlStats = nextStats;
        if (xpEarned > 0) {
          this.userDoc.puntosTotal = (this.userDoc.puntosTotal || 0) + xpEarned;
          const ptsEl = document.getElementById('user-points');
          if (ptsEl) ptsEl.textContent = this.userDoc.puntosTotal;
        }
        if (newlyUnlocked.length > 0) this.userDoc.logros = userLogros;
      } catch (err) {
        console.warn('[pokesql] Error guardando progreso en Firestore:', err);
      }

      try {
        const nombreAlumno = this.userDoc.apellidos
          ? `${this.userDoc.nombre || ''} ${this.userDoc.apellidos}`.trim()
          : (this.userDoc.nombre || this.user.displayName || this.user.email.split('@')[0]);

        await this.fb.addDoc(this.fb.collection(this.db, 'partidas_poke_sql'), {
          uid: this.user.uid,
          email: this.user.email,
          nombreAlumno,
          claseId: this.claseId || null,
          misionId: mission.id,
          misionTitulo: mission.title,
          acto: mission.act,
          ubicacion: mission.location,
          tipo: mission.type,
          pistasUsadas: this.currentHintsShown,
          erroresPrevios: this.missionErrorsCount,
          xpGanada: xpEarned,
          fecha: this.fb.serverTimestamp()
        });
      } catch (err) {
        console.warn('[pokesql] No se pudo registrar la partida en Firestore:', err);
      }
    }

    this._updateHud();
    this._renderBriefing(mission);
    this._refreshMapAndList();

    this.els.outputFeedback.className = 'output-feedback success';
    this.els.outputFeedback.innerHTML = `✅ <strong>¡DATOS REGISTRADOS EN LA POKÉDEX!</strong> ${escapeHtml(outcome.feedback)}`;
    this._showBanner(mission, newGymBadge, xpEarned, newlyUnlocked);

    if (typeof window.confetti === 'function' && (firstTime || newlyUnlocked.length > 0 || newGymBadge)) {
      window.confetti({ particleCount: newGymBadge ? 120 : 70, spread: 70, origin: { y: 0.6 } });
    }
  }

  _showBanner(mission, newGymBadge, xpEarned, newlyUnlocked) {
    const isComplete = mission.id === MISSIONS.length && this.state.completedMissions.length === MISSIONS.length;
    const next = MISSIONS.find((m) => m.id === mission.id + 1);
    const pokeName = getPokemonName(mission.featuredPokemon);
    const pokeNum = String(mission.featuredPokemon).padStart(3, '0');

    this.els.bannerArtwork.src = POKE_ARTWORK_URL(mission.featuredPokemon);
    this.els.bannerTitle.textContent = isComplete
      ? '¡CAMPEÓN DE LA LIGA POKÉMON! (30/30)'
      : `M${String(mission.id).padStart(2, '0')} · ${mission.title}`;

    if (this.els.bannerCapturedPill) {
      this.els.bannerCapturedPill.textContent = `🔴 ¡${pokeName} (#${pokeNum}) registrado en tu Pokédex!`;
    }
    if (this.els.btnBannerPokedex) {
      this.els.btnBannerPokedex.dataset.missionId = String(mission.id);
    }

    if (newGymBadge) {
      this.els.bannerBadgeAlert.textContent = `🏅 ¡${newGymBadge.name.toUpperCase()} OBTENIDA!`;
      this.els.bannerBadgeAlert.classList.remove('hidden');
    } else {
      this.els.bannerBadgeAlert.classList.add('hidden');
    }

    if (xpEarned > 0) {
      this.els.bannerXpPill.textContent = `⚡ +${xpEarned} XP Progresiva (Acto ${ACTS[mission.act - 1].roman})`;
      this.els.bannerXpPill.classList.remove('hidden');
    } else {
      this.els.bannerXpPill.classList.add('hidden');
    }

    this.els.bannerMedals.innerHTML = newlyUnlocked.map(
      (m) => `<span class="badge bg-warning text-dark fs-6 py-2 px-3">${m.icon} ¡Medalla: ${escapeHtml(m.name)}!</span>`
    ).join('');

    this.els.bannerSubtext.textContent = isComplete
      ? 'Has vencido al Team Rocket, registrado a Mew y entrado en el Hall de la Fama de Kanto.'
      : next
        ? `Siguiente destino: Misión ${next.id} — ${next.title} (${next.location}) · +${getMissionXp(next)} XP`
        : 'Has completado todas las misiones del mapa.';

    if (next) {
      this.els.btnBannerNext.classList.remove('hidden');
      this.els.btnBannerNext.dataset.nextId = String(next.id);
    } else {
      this.els.btnBannerNext.classList.add('hidden');
    }
    this.els.missionBanner.classList.add('visible');
  }

  _renderErdModal() {
    this.els.erdGrid.innerHTML = TABLE_METADATA.map((t) => `
      <div class="erd-card">
        <div class="erd-card-header">
          <div><h4>${t.icon} ${escapeHtml(t.name)}</h4><p>${escapeHtml(t.desc)}</p></div>
          <button type="button" class="btn-erd-preview" data-preview-table="${t.name}">Ver datos</button>
        </div>
        <ul class="erd-col-list">
          ${t.columns.map((c) => `
            <li class="erd-col">
              <span class="erd-col-name">${escapeHtml(c.name)}</span>
              <span class="erd-col-meta">
                ${c.key ? `<span class="erd-key ${c.key.startsWith('PK') ? 'pk' : 'fk'}">${escapeHtml(c.key)}</span>` : ''}
                <span class="erd-type">${escapeHtml(c.type)}</span>
              </span>
            </li>
          `).join('')}
        </ul>
      </div>
    `).join('');
  }

  _previewTableInErd(tableName) {
    const res = this.engine.previewTable(tableName, 6);
    if (!res || !res.columns.length) return;
    this.els.erdPreviewBox.innerHTML = `
      <div class="erd-preview-header">
        <span>👁️ Muestra rápida: <code>SELECT * FROM ${escapeHtml(tableName)} LIMIT 6;</code></span>
        <button type="button" class="btn-erd-insert" data-insert-query="SELECT * FROM ${escapeHtml(tableName)} LIMIT 10;">Cargar en Terminal</button>
      </div>
      <div class="erd-preview-scroll">${renderVisualResultTableHtml(res, true)}</div>
    `;
    this.els.erdPreviewBox.classList.remove('hidden');
  }

  _showToast(msg, type = 'info') {
    this.els.toast.textContent = msg;
    this.els.toast.className = `poke-toast visible ${type}`;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.els.toast.classList.remove('visible'), 3000);
  }

  _bindEvents() {
    this.els.btnRunSql.addEventListener('click', () => this._handleRunQuery());
    this.els.sqlEditor.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        this._handleRunQuery();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const s = this.els.sqlEditor.selectionStart;
        const v = this.els.sqlEditor.value;
        this.els.sqlEditor.value = v.substring(0, s) + '  ' + v.substring(this.els.sqlEditor.selectionEnd);
        this.els.sqlEditor.selectionStart = this.els.sqlEditor.selectionEnd = s + 2;
      }
    });
    this.els.sqlEditor.addEventListener('input', () => {
      this.state.savedQueries[this.state.currentMissionId] = this.els.sqlEditor.value;
      this._saveLocalState();
    });

    this.els.btnResetDb.addEventListener('click', () => {
      const m = this._getMissionById(this.state.currentMissionId);
      this.engine.loadMissionDatabase(m);
      this._resetOutputPanel(m);
      this._showToast(`Base de datos de Misión ${m.id} restaurada.`, 'info');
    });

    this.els.btnHint.addEventListener('click', () => {
      const m = this._getMissionById(this.state.currentMissionId);
      if (this.currentHintsShown < m.hints.length) {
        this.currentHintsShown += 1;
        this.sfx.playClick();
        this._renderHints(m);
      } else {
        this._showToast('El Profesor Oak ya te ha dado las 3 pistas de esta misión.', 'warning');
      }
    });

    this.els.btnTeacherSolution.addEventListener('click', () => {
      if (!this.isStaff || !this.state.teacherMode) return;
      const m = this._getMissionById(this.state.currentMissionId);
      this.els.sqlEditor.value = m.solutionQuery;
      this.state.savedQueries[m.id] = m.solutionQuery;
      this._saveLocalState();
      this.els.sqlEditor.focus();
      this._showToast('Solución docente cargada en el editor.', 'info');
    });

    this.els.tableQuickChips.addEventListener('click', (e) => {
      const btn = e.target.closest('.table-chip');
      if (!btn) return;
      const tbl = btn.dataset.table;
      if (e.shiftKey) {
        this.els.sqlEditor.value = `SELECT * FROM ${tbl} LIMIT 5;`;
        this._handleRunQuery();
        return;
      }
      const ed = this.els.sqlEditor;
      const s = ed.selectionStart;
      ed.value = ed.value.substring(0, s) + tbl + ed.value.substring(ed.selectionEnd);
      ed.selectionStart = ed.selectionEnd = s + tbl.length;
      ed.focus();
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
      this.sfx.playClick();
      this.selectMission(Number(item.dataset.missionId));
    });

    this.els.btnSoundToggle.addEventListener('click', () => {
      this.sfx.muted = !this.sfx.muted;
      this.state.muted = this.sfx.muted;
      this._saveLocalState();
      this._updateHud();
      if (!this.sfx.muted) this.sfx.playClick();
    });

    if (this.isStaff) {
      this.els.toggleTeacher.addEventListener('change', (e) => {
        this.state.teacherMode = e.target.checked;
        this._saveLocalState();
        this._updateHud();
        this._renderBriefing(this._getMissionById(this.state.currentMissionId));
        this._refreshMapAndList();
        this._showToast(this.state.teacherMode ? 'Modo Profesor ACTIVADO.' : 'Modo Profesor desactivado.', 'info');
      });
    }

    const openDex = (focusMissionId = null) => {
      this.sfx.playClick();
      this.pokedex.open({
        completedMissions: this.state.completedMissions,
        unlockedMaxId: this._getUnlockedMaxId(),
        teacherMode: this.isStaff && this.state.teacherMode,
        focusMissionId
      });
    };
    if (this.els.btnOpenPokedex) {
      this.els.btnOpenPokedex.addEventListener('click', () => openDex(null));
    }
    if (this.els.btnMissionPokemon) {
      this.els.btnMissionPokemon.addEventListener('click', () => openDex(this.state.currentMissionId));
    }
    if (this.els.btnBannerPokedex) {
      this.els.btnBannerPokedex.addEventListener('click', () => {
        const mid = Number(this.els.btnBannerPokedex.dataset.missionId) || this.state.currentMissionId;
        this.els.missionBanner.classList.remove('visible');
        openDex(mid);
      });
    }

    this.els.btnResetSave.addEventListener('click', () => {
      if (!window.confirm('¿Limpiar tus borradores locales? (Tu progreso, medallas y XP guardados en AprenderSQL se conservan).')) return;
      this.state.savedQueries = {};
      this._saveLocalState();
      this.selectMission(this.state.currentMissionId);
      this._showToast('Borradores locales limpiados.', 'info');
    });

    this.els.btnOpenErd.addEventListener('click', () => this.els.erdModal.classList.add('visible'));
    this.els.btnCloseErd.addEventListener('click', () => this.els.erdModal.classList.remove('visible'));
    this.els.erdModal.addEventListener('click', (e) => {
      if (e.target === this.els.erdModal) { this.els.erdModal.classList.remove('visible'); return; }
      const pBtn = e.target.closest('.btn-erd-preview');
      if (pBtn) { this._previewTableInErd(pBtn.dataset.previewTable); return; }
      const iBtn = e.target.closest('.btn-erd-insert');
      if (iBtn) {
        this.els.sqlEditor.value = iBtn.dataset.insertQuery;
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
        if (this.pokedex) this.pokedex.close();
      }
    });
  }
}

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
    document.getElementById('btn-volver-clase').addEventListener('click', () => { window.location.href = backUrl; });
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
        gameEnabled = Boolean(cData.juegosActivos?.poke_sql);
      }
    }

    if (claseNombre) {
      document.getElementById('pokesql-navbar-subtitle').textContent = `${claseNombre} · 5 Actos · 30 Misiones`;
    }

    if (!gameEnabled && !isStaff) {
      document.getElementById('pokesql-loading').classList.add('d-none');
      document.getElementById('pokesql-disabled-alert').classList.remove('d-none');
      return;
    }

    await loadPokeMissions(fb);
    if (!MISSIONS.length) {
      document.getElementById('pokesql-loading').innerHTML = `
        <div class="alert alert-warning mx-auto" style="max-width:560px;">
          <i class="fas fa-cloud-upload-alt me-2"></i>
          El banco de misiones de <strong>PokéSQL</strong> aún no se ha subido a Firebase.<br>
          <span class="small">El administrador puede subirlo en 1 clic desde <strong>Admin → Ejercicios</strong>.</span>
        </div>`;
      return;
    }

    const isTeacherPreview = isStaff && !gameEnabled;
    if (isTeacherPreview) {
      document.getElementById('pokesql-preview-badge').classList.remove('d-none');
    }

    const app = new IntegratedPokeSqlApp({ user, userDoc, db, fb, claseId, claseNombre, isStaff, isTeacherPreview });
    await app.init();

    document.getElementById('pokesql-loading').classList.add('d-none');
    document.getElementById('pokesql-root').classList.remove('d-none');
  } catch (err) {
    console.error('[pokesql] Error:', err);
    document.getElementById('pokesql-loading').innerHTML = `
      <div class="alert alert-danger mx-auto" style="max-width:560px;">
        <strong>Error iniciando PokéSQL: Aventura en Kanto:</strong> ${escapeHtml(err.message)}
      </div>
    `;
  }
});
