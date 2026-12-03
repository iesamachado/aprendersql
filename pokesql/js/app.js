/**
 * app.js — Controlador standalone de PokéSQL: Aventura en Kanto
 * Incluye renderizado automático de sprites reales de GitHub PokeAPI
 * cuando una consulta SQL devuelve numero_pokedex (o id_pokemon).
 */

import { TABLE_METADATA, POKE_SPRITE_URL, POKE_ARTWORK_URL } from './database.js';
import { ACTS, CONTACTS, KANTO_BADGES, MISSIONS } from './missions.js';
import { PokeSqlEngine, RetroSoundFX } from './engine.js';
import {
  KantoMap,
  ensurePokeAvatarsReady,
  getPokeContactAvatarHtml,
  renderBadgesShowcase
} from './map.js';
import { PokedexModal, getPokemonName } from './pokedex.js';

const STORAGE_KEY = 'pokesql_kanto_save_v1';

const FALLBACK_POKEBALL_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/><path d="M2,16 A14,14 0 0,1 30,16 Z" fill="#dc0a2d"/><line x1="2" y1="16" x2="30" y2="16" stroke="#0f172a" stroke-width="3"/><circle cx="16" cy="16" r="4" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/></svg>'
);

const DEFAULT_STATE = {
  completedMissions: [],
  discoveredDex: [],
  teacherMode: false,
  muted: false,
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

function getTrainerRank(completedCount) {
  if (completedCount >= 30) return 'Campeón de Kanto';
  if (completedCount >= 24) return 'Alto Mando SQL';
  if (completedCount >= 18) return 'Héroe de Silph S.A.';
  if (completedCount >= 12) return 'Cazador Rocket';
  if (completedCount >= 6)  return 'Retador de Gimnasio';
  return 'Entrenador Novato';
}

export function isPokedexColumn(colName) {
  const c = String(colName || '').toLowerCase().trim();
  return c === 'numero_pokedex' || c === 'id_pokemon' || c.endsWith('.numero_pokedex') || c.endsWith('.id_pokemon');
}

export function renderVisualResultTableHtml(resultSet, compact = false) {
  if (!resultSet || !resultSet.columns || resultSet.columns.length === 0) {
    return '<div class="empty-results"><span>La sentencia se ejecutó correctamente pero no devolvió filas.</span></div>';
  }

  const spriteColIndices = new Set();
  resultSet.columns.forEach((col, idx) => {
    if (isPokedexColumn(col)) spriteColIndices.add(idx);
  });

  const head = resultSet.columns.map((col) => `<th>${escapeHtml(col)}</th>`).join('');
  const rows = resultSet.values.length === 0
    ? `<tr><td colspan="${resultSet.columns.length}" class="empty-row-cell">0 filas devueltas</td></tr>`
    : resultSet.values.map((row) => {
        const cells = row.map((val, idx) => {
          if (val === null || val === undefined) {
            return '<td><span class="null-badge">NULL</span></td>';
          }
          if (spriteColIndices.has(idx) && Number.isInteger(Number(val)) && Number(val) >= 1 && Number(val) <= 151) {
            const num = Number(val);
            return `
              <td>
                <span class="pokedex-cell">
                  <img class="poke-sprite-thumb" src="${POKE_SPRITE_URL(num)}" alt="#${num}" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_POKEBALL_SVG}'">
                  <span class="pokedex-num-label">#${String(num).padStart(3, '0')}</span>
                </span>
              </td>
            `;
          }
          return `<td>${escapeHtml(val)}</td>`;
        }).join('');
        return `<tr>${cells}</tr>`;
      }).join('');

  return `
    <table class="sql-results-table ${compact ? 'compact' : ''}">
      <thead><tr>${head}</tr></thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

class PokeSqlApp {
  constructor() {
    this.engine = new PokeSqlEngine();
    this.sfx = new RetroSoundFX();
    this.state = this._loadState();
    this.sfx.muted = Boolean(this.state.muted);
    this.activeActFilter = 'all';
    this.currentHintsShown = 0;
    this.map = null;

    this.els = {
      loadingOverlay: document.getElementById('loading-overlay'),
      loadingMessage: document.getElementById('loading-message'),
      hudRank: document.getElementById('hud-rank'),
      hudProgressText: document.getElementById('hud-progress-text'),
      hudProgressFill: document.getElementById('hud-progress-fill'),
      badgesCase: document.getElementById('badges-case'),
      btnOpenPokedex: document.getElementById('btn-open-pokedex'),
      hudDexCounter: document.getElementById('hud-dex-counter'),
      btnOpenErd: document.getElementById('btn-open-erd'),
      btnSoundToggle: document.getElementById('btn-sound-toggle'),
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
      bannerSubtext: document.getElementById('banner-subtext'),
      btnBannerNext: document.getElementById('btn-banner-next'),
      btnBannerPokedex: document.getElementById('btn-banner-pokedex'),
      btnBannerStay: document.getElementById('btn-banner-stay'),
      toast: document.getElementById('poke-toast')
    };
  }

  async start() {
    try {
      await ensurePokeAvatarsReady();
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

      await this.engine.init();

      const unlockedMax = this._getUnlockedMaxId();
      let initialId = this.state.currentMissionId || 1;
      if (!this.state.teacherMode && initialId > unlockedMax) initialId = unlockedMax;

      this.selectMission(initialId, { silent: true });
      this._updateHud();
      this.els.loadingOverlay.classList.add('hidden');
    } catch (err) {
      this.els.loadingMessage.textContent = `Error iniciando la Pokédex SQL: ${err.message}`;
      this.els.loadingMessage.style.color = '#fb7185';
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
        discoveredDex: Array.isArray(parsed.discoveredDex) ? parsed.discoveredDex : [],
        savedQueries: parsed.savedQueries && typeof parsed.savedQueries === 'object' ? parsed.savedQueries : {}
      };
    } catch (_) {
      return { ...DEFAULT_STATE, savedQueries: {} };
    }
  }

  _saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); } catch (_) {}
  }

  _getUnlockedMaxId() {
    if (this.state.teacherMode) return MISSIONS.length;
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
      ...ACTS.map((a) => `<button type="button" class="act-tab" data-act="${a.id}" style="--act-color:${CONTACTS[a.contactId].color}">Acto ${a.roman}</button>`)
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
      const isUnlocked = this.state.teacherMode || m.id <= unlockedMax || isDone;
      const isSelected = m.id === this.state.currentMissionId;
      const cls = ['mission-list-item', isSelected ? 'active' : '', isDone ? 'completed' : '', !isUnlocked ? 'locked' : ''].filter(Boolean).join(' ');

      const blipInner = (isUnlocked || isDone)
        ? `<img src="${POKE_SPRITE_URL(m.featuredPokemon)}" alt="#${m.featuredPokemon}" class="mli-sprite-img" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_POKEBALL_SVG}'">${isDone ? '<span class="mli-done-check" title="Capturado"></span>' : ''}`
        : '<span style="font-size:0.72rem;color:#64748b;">🔒</span>';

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
          <span class="mli-tag">${isDone ? '✓' : `#${String(m.featuredPokemon).padStart(3, '0')}`}</span>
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
      this._showToast('Ruta bloqueada. Completa las misiones anteriores o activa el Modo Profesor.', 'warning');
      return;
    }

    this.state.currentMissionId = mission.id;
    this.currentHintsShown = 0;
    this._saveState();
    this.engine.loadMissionDatabase(mission);

    this._renderBriefing(mission);
    this._renderHints(mission);
    this.els.sqlEditor.value = this.state.savedQueries[mission.id] || '';
    this._resetOutputPanel(mission);
    this._refreshMapAndList();

    if (!silent) this.els.sqlEditor.focus();
  }

  _renderBriefing(mission) {
    const contact = CONTACTS[mission.contactId];
    const speaker = CONTACTS[mission.speakerId || mission.contactId] || contact;
    const act = ACTS.find((a) => a.id === mission.act);
    const isDone = this.state.completedMissions.includes(mission.id);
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

    // No revelar los conceptos SQL (GROUP BY, JOIN...) al alumno antes de resolver la misión
    if (this.state.teacherMode || isDone) {
      this.els.missionConcepts.innerHTML = mission.concepts.map((c) => `<span class="concept-tag">${escapeHtml(c)}</span>`).join('');
    } else {
      this.els.missionConcepts.innerHTML = '';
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
      <div class="hint-item">
        <span class="hint-level">PISTA ${i + 1}/3</span>
        <span class="hint-text">${escapeHtml(h)}</span>
      </div>
    `).join('');
    this.els.hintsContainer.innerHTML = `
      <div class="hints-header">
        <span>🧪 VIDEOCONFERENCIA · PROFESOR OAK</span>
        <span class="hints-signal">● LABORATORIO PALETA</span>
      </div>
      ${items}
    `;
    this.els.hintsContainer.classList.remove('hidden');
  }

  _resetOutputPanel(mission) {
    this.els.outputFeedback.className = 'output-feedback neutral';
    this.els.outputFeedback.innerHTML = mission.type === 'DML'
      ? '⚡ <strong>Modo Escritura Pokédex (DML):</strong> Ejecuta tu <code>INSERT</code>, <code>UPDATE</code> o <code>DELETE</code>. Si cometes un error, pulsa <em>Reiniciar BD de Misión</em>.'
      : '🔴 Pokédex lista. Escribe tu consulta SQL y pulsa <strong>Ctrl+Enter</strong>. Si incluyes <code>numero_pokedex</code>, aparecerán los sprites reales.';
    this.els.outputMeta.textContent = '';
    this.els.resultsWrapper.innerHTML = '<div class="empty-results"><span>Sin resultados todavía. Ejecuta una consulta para escanear la base de datos de Kanto.</span></div>';
  }

  _updateHud() {
    const done = this.state.completedMissions.length;
    const pct = Math.round((done / MISSIONS.length) * 100);
    this.els.hudRank.textContent = getTrainerRank(done);
    this.els.hudProgressText.textContent = `${done}/${MISSIONS.length}`;
    this.els.hudProgressFill.style.width = `${pct}%`;

    renderBadgesShowcase(this.els.badgesCase, done);
    this.els.hudDexCounter.textContent = `${done}/${MISSIONS.length}`;

    this.els.btnSoundToggle.textContent = this.sfx.muted ? '🔇' : '🔊';
    this.els.btnSoundToggle.classList.toggle('muted', this.sfx.muted);
    this.els.toggleTeacher.checked = this.state.teacherMode;
    this.els.btnTeacherSolution.classList.toggle('hidden', !this.state.teacherMode);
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

  _handleRunQuery() {
    const mission = this._getMissionById(this.state.currentMissionId);
    const sql = this.els.sqlEditor.value;
    this.state.savedQueries[mission.id] = sql;
    this._saveState();

    const outcome = this.engine.executeAndValidate(sql, mission);

    if (outcome.isError) {
      this.sfx.playError();
      this.els.outputFeedback.className = 'output-feedback error-alert';
      this.els.outputFeedback.innerHTML = `
        <div class="alert-title">⚠️ ERROR DE LECTURA POKÉDEX</div>
        <div class="alert-msg">${escapeHtml(outcome.errorMessage)}</div>
      `;
      this.els.outputMeta.textContent = outcome.elapsedMs ? `${outcome.elapsedMs} ms` : '';
      this.els.resultsWrapper.innerHTML = `<div class="error-box"><code>${escapeHtml(outcome.errorMessage)}</code><p>Revisa los nombres exactos de las tablas en <strong>Esquema Pokédex (ERD)</strong>.</p></div>`;
      return;
    }

    this.els.resultsWrapper.innerHTML = renderVisualResultTableHtml(outcome.resultSet, false);
    const rowCount = outcome.resultSet ? outcome.resultSet.values.length : 0;
    const modInfo = typeof outcome.rowsModified === 'number' ? ` · ${outcome.rowsModified} fila(s) modificada(s)` : '';
    this.els.outputMeta.textContent = `${rowCount} fila(s)${modInfo} · ${outcome.elapsedMs} ms`;

    if (outcome.passed) {
      const prevCount = this.state.completedMissions.length;
      const firstTime = !this.state.completedMissions.includes(mission.id);
      if (firstTime) {
        this.state.completedMissions.push(mission.id);
        this.state.completedMissions.sort((a, b) => a - b);
      }
      this._registerDiscoveredSprites(outcome.resultSet, mission);
      this._saveState();

      const newCount = this.state.completedMissions.length;
      const newBadge = KANTO_BADGES.find((b) => prevCount < b.unlockAt && newCount >= b.unlockAt) || null;
      if (newBadge) this.sfx.playBadge();
      else this.sfx.playCapture();

      this._updateHud();
      this._renderBriefing(mission);
      this._refreshMapAndList();

      this.els.outputFeedback.className = 'output-feedback success';
      this.els.outputFeedback.innerHTML = `✅ <strong>¡DATOS REGISTRADOS EN LA POKÉDEX!</strong> ${escapeHtml(outcome.feedback)}`;
      this._showBanner(mission, newBadge);
    } else {
      this.sfx.playError();
      this.els.outputFeedback.className = 'output-feedback mismatch';
      this.els.outputFeedback.innerHTML = `⚠️ <strong>Objetivo aún no cumplido:</strong> ${escapeHtml(outcome.feedback)}`;
    }
  }

  _showBanner(mission, newBadge) {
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

    if (newBadge) {
      this.els.bannerBadgeAlert.textContent = `🏅 ¡${newBadge.name.toUpperCase()} OBTENIDA!`;
      this.els.bannerBadgeAlert.classList.remove('hidden');
    } else {
      this.els.bannerBadgeAlert.classList.add('hidden');
    }

    this.els.bannerSubtext.textContent = isComplete
      ? 'Has vencido al Team Rocket, registrado a Mew y entrado en el Hall de la Fama de Kanto.'
      : next
        ? `Siguiente destino en Kanto: Misión ${next.id} — ${next.title} (${next.location})`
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
          <div>
            <h4>${t.icon} ${escapeHtml(t.name)}</h4>
            <p>${escapeHtml(t.desc)}</p>
          </div>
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
        const end = this.els.sqlEditor.selectionEnd;
        const v = this.els.sqlEditor.value;
        this.els.sqlEditor.value = v.substring(0, s) + '  ' + v.substring(end);
        this.els.sqlEditor.selectionStart = this.els.sqlEditor.selectionEnd = s + 2;
      }
    });
    this.els.sqlEditor.addEventListener('input', () => {
      this.state.savedQueries[this.state.currentMissionId] = this.els.sqlEditor.value;
      this._saveState();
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
      const m = this._getMissionById(this.state.currentMissionId);
      this.els.sqlEditor.value = m.solutionQuery;
      this.state.savedQueries[m.id] = m.solutionQuery;
      this._saveState();
      this.els.sqlEditor.focus();
      this._showToast('Solución cargada en el editor.', 'info');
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
      this._saveState();
      this._updateHud();
      if (!this.sfx.muted) this.sfx.playClick();
    });

    this.els.toggleTeacher.addEventListener('change', (e) => {
      this.state.teacherMode = e.target.checked;
      this._saveState();
      this._updateHud();
      this._renderBriefing(this._getMissionById(this.state.currentMissionId));
      this._refreshMapAndList();
      this._showToast(this.state.teacherMode ? 'Modo Profesor ACTIVADO.' : 'Modo Profesor desactivado.', 'info');
    });

    this.els.btnResetSave.addEventListener('click', () => {
      if (!window.confirm('¿Reiniciar tu aventura, medallas y Pokédex en Kanto?')) return;
      this.state = { ...DEFAULT_STATE, savedQueries: {} };
      this._saveState();
      this._updateHud();
      this.selectMission(1);
      this._showToast('Aventura reiniciada en Pueblo Paleta.', 'warning');
    });

    const openDex = (focusMissionId = null) => {
      this.sfx.playClick();
      this.pokedex.open({
        completedMissions: this.state.completedMissions,
        unlockedMaxId: this._getUnlockedMaxId(),
        teacherMode: this.state.teacherMode,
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

document.addEventListener('DOMContentLoaded', () => {
  new PokeSqlApp().start();
});
