/**
 * minesql/js/controller.js
 * Controlador compartido para MineSQL: Bastión DCL (usado tanto en standalone como en task/minesql.html).
 */

import { MariaDBDclEngine, MineSoundFX } from './dcl-engine.js';
import {
  TIERS,
  PICKAXES,
  CHALLENGES,
  MAP_GATES,
  MINE_MAX_XP,
  getChallengeXp,
  computePickaxeLevel,
  isGateOpen,
  getTierById
} from './challenges.js';
import { MineWorld, MAX_HP } from './world.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function computeMineXp(minedIds) {
  const set = new Set((minedIds || []).map(Number));
  return CHALLENGES.reduce((sum, c) => sum + (set.has(c.id) ? getChallengeXp(c) : 0), 0);
}

const QUICK_SNIPPETS = [
  { label: 'SELECT mysql.user', code: 'SELECT User, Host, account_locked, ssl_type, Super_priv, File_priv, Grant_priv FROM mysql.user;\n' },
  { label: 'SHOW GRANTS', code: "SHOW GRANTS FOR 'usuario'@'%';\n" },
  { label: 'CREATE USER', code: "CREATE USER 'usuario'@'localhost' IDENTIFIED BY 'Clave2026!';\n" },
  { label: 'GRANT', code: "GRANT SELECT ON arepazo.tabla TO 'usuario'@'%';\n" },
  { label: 'REVOKE', code: "REVOKE DROP ON arepazo.tabla FROM 'usuario'@'%';\n" },
  { label: 'CREATE ROLE', code: "CREATE ROLE 'rol_nombre';\n" },
  { label: 'SET DEFAULT ROLE', code: "SET DEFAULT ROLE 'rol_nombre' FOR 'usuario'@'%';\n" },
  { label: 'CREATE VIEW', code: 'CREATE VIEW arepazo.vista_nombre AS SELECT id, nombre FROM arepazo.menu;\n' }
];

const DEFAULT_STATE = {
  minedIds: [],
  deaths: 0,
  teacherMode: false,
  muted: false,
  savedDrafts: {}
};

export class MineSqlController {
  constructor(options = {}) {
    this.storageKey = options.storageKey || 'minesql_bastion_dcl_v1';
    this.isStaff = Boolean(options.isStaff);
    this.playerName = options.playerName || 'Minero';
    this.initialRemoteMined = Array.isArray(options.initialRemoteMined) ? options.initialRemoteMined : [];
    this.initialRemoteDeaths = Number(options.initialRemoteDeaths || 0);
    this.onChallengeMined = options.onChallengeMined || null;
    this.onPlayerDeathCallback = options.onPlayerDeath || null;

    this.engine = new MariaDBDclEngine();
    this.sfx = new MineSoundFX();
    this.state = this._loadState();
    this.sfx.muted = Boolean(this.state.muted);

    this.activeTierFilter = 'all';
    this.activeChallenge = null;
    this.currentHintsShown = 0;
    this.currentErrors = 0;
    this.activeInspectorTab = 'terminal';

    this.els = {
      canvas: document.getElementById('mine-world-canvas'),
      minimap: document.getElementById('mine-minimap'),
      heartsBar: document.getElementById('mine-hearts-bar'),
      pickaxePill: document.getElementById('mine-pickaxe-pill'),
      progressPill: document.getElementById('mine-progress-pill'),
      biomeBadge: document.getElementById('mine-biome-badge'),
      interactPrompt: document.getElementById('mine-interact-prompt'),
      deathOverlay: document.getElementById('mine-death-overlay'),
      deathKiller: document.getElementById('mine-death-killer'),
      btnRespawn: document.getElementById('btn-mine-respawn'),
      hotbarSlots: document.getElementById('mine-hotbar-slots'),
      tierTabs: document.getElementById('mine-tier-tabs'),
      challengeList: document.getElementById('mine-challenge-list'),
      btnSound: document.getElementById('btn-mine-sound'),
      btnCheatsheet: document.getElementById('btn-mine-cheatsheet'),
      btnCamp: document.getElementById('btn-mine-camp'),
      btnResetLocal: document.getElementById('btn-mine-reset'),
      teacherWrap: document.getElementById('mine-teacher-wrap'),
      toggleTeacher: document.getElementById('toggle-mine-teacher'),

      // Modal Terminal DCL
      modal: document.getElementById('dcl-modal'),
      btnCloseModal: document.getElementById('btn-close-dcl-modal'),
      modalPills: document.getElementById('dcl-modal-pills'),
      modalTitle: document.getElementById('dcl-modal-title'),
      modalNarrative: document.getElementById('dcl-modal-narrative'),
      modalObjective: document.getElementById('dcl-modal-objective'),
      snippetsBar: document.getElementById('dcl-snippets-bar'),
      editor: document.getElementById('dcl-editor'),
      btnRun: document.getElementById('btn-dcl-run'),
      btnResetServer: document.getElementById('btn-dcl-reset-server'),
      btnHint: document.getElementById('btn-dcl-hint'),
      hintCounter: document.getElementById('dcl-hint-counter'),
      btnSolution: document.getElementById('btn-dcl-solution'),
      hintsBox: document.getElementById('dcl-hints-box'),
      tabTerminal: document.getElementById('tab-insp-terminal'),
      tabState: document.getElementById('tab-insp-state'),
      inspectorBody: document.getElementById('dcl-inspector-body'),

      // Modal Chuleta
      cheatModal: document.getElementById('cheatsheet-modal'),
      btnCloseCheat: document.getElementById('btn-close-cheatsheet'),

      // Banner Victoria
      victoryBanner: document.getElementById('mine-victory-banner'),
      victoryIcon: document.getElementById('victory-icon'),
      victoryStamp: document.getElementById('victory-stamp'),
      victoryTitle: document.getElementById('victory-title'),
      victoryPills: document.getElementById('victory-pills'),
      victorySub: document.getElementById('victory-sub'),
      btnVictoryContinue: document.getElementById('btn-victory-continue'),

      toast: document.getElementById('mine-toast')
    };

    this._lastTerminalHtml = '';
  }

  _loadState() {
    let local = { ...DEFAULT_STATE, savedDrafts: {} };
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        local = {
          ...DEFAULT_STATE,
          ...parsed,
          minedIds: Array.isArray(parsed.minedIds) ? parsed.minedIds : [],
          savedDrafts: parsed.savedDrafts && typeof parsed.savedDrafts === 'object' ? parsed.savedDrafts : {}
        };
      }
    } catch (_) {}

    const mergedMined = Array.from(new Set([
      ...local.minedIds,
      ...this.initialRemoteMined
    ])).map(Number).filter(n => n >= 1 && n <= CHALLENGES.length).sort((a, b) => a - b);

    return {
      ...local,
      minedIds: mergedMined,
      deaths: Math.max(Number(local.deaths || 0), this.initialRemoteDeaths),
      teacherMode: this.isStaff ? Boolean(local.teacherMode) : false
    };
  }

  _saveState() {
    try { localStorage.setItem(this.storageKey, JSON.stringify(this.state)); } catch (_) {}
  }

  init() {
    if (this.isStaff && this.els.teacherWrap) {
      this.els.teacherWrap.classList.remove('d-none');
      this.els.teacherWrap.style.display = 'inline-flex';
    }

    this._renderSnippets();
    this._renderTierTabs();

    this.world = new MineWorld(this.els.canvas, this.els.minimap, {
      onOpenChallenge: (c) => this.openChallenge(c),
      onTalkDba: () => this.openCheatsheet(),
      onPickaxeHit: () => this.sfx.playPickaxeHit(),
      onStep: () => this.sfx.playStep(),
      onHeal: () => this.sfx.playHeal(),
      onHpChange: (hp) => this._renderHearts(hp),
      onDamage: (mob, hp) => {
        this.sfx.playDamage();
        this._renderHearts(hp);
        if (mob.kind === 'lava') {
          this.showToast('🔥 ¡Cuidado! La lava te quema (-1 ❤️). Sal de ella cuanto antes.', 'danger');
        } else {
          this.showToast(`💥 ¡${mob.name} te ha golpeado! Regresa a la hoguera o recoge 🍎 para curarte.`, 'danger');
        }
      },
      onPlayerDeath: (mob) => {
        this.sfx.playDamage();
        this.state.deaths += 1;
        this._saveState();
        if (this.els.deathKiller) {
          this.els.deathKiller.textContent = `${mob.name} acabó con tus corazones. ¡Tu progreso, pico y bloques picados están a salvo!`;
        }
        this.els.deathOverlay?.classList.remove('hidden');
        this.onPlayerDeathCallback?.(this.state.deaths, mob);
      },
      onHudTick: ({ biome, promptText }) => {
        if (this.els.biomeBadge) this.els.biomeBadge.textContent = `🧭 ${biome}`;
        if (this.els.interactPrompt) {
          if (promptText) {
            this.els.interactPrompt.textContent = promptText;
            this.els.interactPrompt.classList.remove('hidden');
          } else {
            this.els.interactPrompt.classList.add('hidden');
          }
        }
      },
      onToast: (msg, type) => this.showToast(msg, type)
    });

    this.world.setPlayerName(this.playerName);
    this._syncWorldAndHud();
    this._bindEvents();
    this._renderHearts(MAX_HP);
    this.world.start();
  }

  _syncWorldAndHud() {
    const pickLevel = computePickaxeLevel(this.state.minedIds, this.isStaff && this.state.teacherMode);
    const pick = PICKAXES[pickLevel - 1] || PICKAXES[0];

    this.world.syncProgress({
      minedIds: this.state.minedIds,
      pickaxeLevel: pickLevel,
      teacherMode: this.isStaff && this.state.teacherMode
    });

    if (this.els.pickaxePill) {
      this.els.pickaxePill.innerHTML = `<span style="color:${pick.color}">${pick.icon} ${escapeHtml(pick.name)}</span>`;
      this.els.pickaxePill.style.borderColor = pick.color;
    }
    if (this.els.progressPill) {
      const xp = computeMineXp(this.state.minedIds);
      this.els.progressPill.textContent = `⛏️ ${this.state.minedIds.length}/${CHALLENGES.length} · ⚡ ${xp}/${MINE_MAX_XP} XP`;
    }
    if (this.els.btnSound) {
      this.els.btnSound.textContent = this.sfx.muted ? '🔇' : '🔊';
    }
    if (this.els.toggleTeacher && this.isStaff) {
      this.els.toggleTeacher.checked = this.state.teacherMode;
    }
    if (this.els.btnSolution) {
      this.els.btnSolution.classList.toggle('d-none', !(this.isStaff && this.state.teacherMode));
    }

    this._renderHotbar(pick);
    this._renderChallengeList(pickLevel);
  }

  _renderHearts(hp) {
    if (!this.els.heartsBar) return;
    let html = '';
    for (let i = 0; i < 10; i++) {
      const rem = hp - i * 2;
      if (rem >= 2) html += '<span class="pixel-heart" title="Corazón completo">❤️</span>';
      else if (rem === 1) html += '<span class="pixel-heart half" title="Medio corazón">💔</span>';
      else html += '<span class="pixel-heart empty" title="Vacío">🖤</span>';
    }
    this.els.heartsBar.innerHTML = html;
  }

  _renderHotbar(pick) {
    if (!this.els.hotbarSlots) return;
    const set = new Set(this.state.minedIds);
    const tierSlots = TIERS.map(t => {
      const total = CHALLENGES.filter(c => !c.isGate && c.tier === t.id).length;
      const done = CHALLENGES.filter(c => !c.isGate && c.tier === t.id && set.has(c.id)).length;
      return `
        <button type="button" class="hotbar-slot" data-hotbar-tier="${t.id}" title="Filtrar y localizar siguiente bloque de ${t.name}">
          <span>${t.icon}</span>
          <span style="color:${t.color}">${t.name}</span>
          <span class="slot-count">${done}/${total}</span>
        </button>
      `;
    }).join('');

    const gatesTotal = MAP_GATES.length;
    const gatesDone = MAP_GATES.filter(g => set.has(g.challengeId)).length;

    this.els.hotbarSlots.innerHTML = `
      <div class="hotbar-slot active-pick" title="Pico equipado actualmente">
        <span>⛏️</span>
        <span style="color:${pick.color};font-weight:700">${escapeHtml(pick.short)}</span>
      </div>
      ${tierSlots}
      <button type="button" class="hotbar-slot" data-hotbar-tier="gates" title="Localizar siguiente Bloque Puerta destructible">
        <span>🚪</span>
        <span style="color:#fde047">Puertas</span>
        <span class="slot-count">${gatesDone}/${gatesTotal}</span>
      </button>
    `;
  }

  _renderTierTabs() {
    if (!this.els.tierTabs) return;
    this.els.tierTabs.innerHTML = [
      `<button type="button" class="tier-tab active" data-tier="all">Todos (${CHALLENGES.length})</button>`,
      `<button type="button" class="tier-tab" data-tier="gates">🚪 Puertas (${MAP_GATES.length})</button>`,
      ...TIERS.map(t => `<button type="button" class="tier-tab" data-tier="${t.id}">${t.icon} ${t.name}</button>`)
    ].join('');
  }

  _renderChallengeList(pickLevel) {
    if (!this.els.challengeList) return;
    const set = new Set(this.state.minedIds);
    const list = this.activeTierFilter === 'all'
      ? CHALLENGES
      : this.activeTierFilter === 'gates'
        ? CHALLENGES.filter(c => c.isGate)
        : CHALLENGES.filter(c => !c.isGate && c.tier === Number(this.activeTierFilter));

    this.els.challengeList.innerHTML = list.map(c => {
      const tier = getTierById(c.tier);
      const xp = getChallengeXp(c);
      const mined = set.has(c.id);
      const locked = !c.isGate && !(this.isStaff && this.state.teacherMode) && pickLevel < tier.pickaxeRequired && !mined;
      const cls = ['challenge-item', mined ? 'mined' : '', locked ? 'locked' : ''].filter(Boolean).join(' ');
      return `
        <button type="button" class="${cls}" data-ch-id="${c.id}" style="--tier-color:${c.isGate ? '#facc15' : tier.color}">
          <span class="ci-badge">${mined ? '✓' : locked ? '🔒' : c.code}</span>
          <span class="ci-body">
            <div class="ci-title">${c.isGate ? '🚪 ' : ''}${escapeHtml(c.title)}</div>
            <div class="ci-sub">${c.isGate ? 'Bloque Puerta Destructible' : `${tier.icon} ${tier.name}`} · ${c.type} · ${tier.difficulty}</div>
          </span>
          <span class="ci-xp">${mined ? (c.isGate ? 'ABIERTA' : 'PICADO') : `+${xp} XP`}</span>
        </button>
      `;
    }).join('');
  }

  _renderSnippets() {
    if (!this.els.snippetsBar) return;
    this.els.snippetsBar.innerHTML = QUICK_SNIPPETS.map((s, idx) =>
      `<button type="button" class="snippet-chip" data-snip-idx="${idx}">${escapeHtml(s.label)}</button>`
    ).join('');
  }

  openChallenge(challenge) {
    this.activeChallenge = challenge;
    this.currentHintsShown = 0;
    this.currentErrors = 0;
    this.activeInspectorTab = 'terminal';

    this.world.setPaused(true);
    this.engine.reset(challenge.initialState || {});

    const tier = getTierById(challenge.tier);
    const xp = getChallengeXp(challenge);
    const mined = this.state.minedIds.includes(challenge.id);

    this.els.modalPills.innerHTML = `
      <span class="tier-pill" style="border-color:${challenge.isGate ? '#facc15' : tier.color};color:${challenge.isGate ? '#fde047' : tier.accent}">${challenge.isGate ? '🚪 Bloque Puerta' : `${tier.icon} ${tier.name}`} (${tier.difficulty})</span>
      <span class="tier-pill ${challenge.type === 'VULNERABILIDAD' || challenge.type === 'INCIDENTE' ? 'vuln' : ''}">${escapeHtml(challenge.type)}</span>
      <span class="tier-pill xp">${mined ? `✓ +${xp} XP cobrados` : `⚡ +${xp} XP`}</span>
    `;
    this.els.modalTitle.textContent = `${challenge.code} — ${challenge.title}`;
    this.els.modalNarrative.textContent = challenge.narrative;
    this.els.modalObjective.innerHTML = `🎯 <strong>Objetivo MariaDB DCL:</strong> ${challenge.objective}`;

    this.els.editor.value = this.state.savedDrafts[challenge.id] || '';
    this._renderHints();

    this._lastTerminalHtml = `
      <div class="dcl-feedback neutral">
        🐧 <strong>Consola MariaDB 10.11 lista (BD activa: <code>arepazo</code>).</strong><br>
        Puedes ejecutar primero consultas de auditoría (<code>SELECT User, Host FROM mysql.user;</code> o <code>SHOW GRANTS FOR ...;</code>) o lanzar varias sentencias DCL separadas por <code>;</code>.
      </div>
    `;
    this._renderInspector();
    this.els.modal.classList.add('open');
    setTimeout(() => this.els.editor.focus(), 60);
  }

  closeChallengeModal() {
    this.els.modal.classList.remove('open');
    this.activeChallenge = null;
    if (!this.world.isDead && !this.els.cheatModal.classList.contains('open') && !this.els.victoryBanner.classList.contains('open')) {
      this.world.setPaused(false);
    }
  }

  openCheatsheet() {
    this.sfx.playClick();
    this.world.setPaused(true);
    this.els.cheatModal.classList.add('open');
  }

  closeCheatsheet() {
    this.els.cheatModal.classList.remove('open');
    if (!this.world.isDead && !this.activeChallenge && !this.els.victoryBanner.classList.contains('open')) {
      this.world.setPaused(false);
    }
  }

  _renderHints() {
    if (!this.activeChallenge) return;
    const hints = this.activeChallenge.hints || [];
    this.els.hintCounter.textContent = `${this.currentHintsShown}/${hints.length}`;
    if (this.currentHintsShown === 0) {
      this.els.hintsBox.classList.add('hidden');
      this.els.hintsBox.innerHTML = '';
      return;
    }
    this.els.hintsBox.innerHTML = hints.slice(0, this.currentHintsShown).map((h, i) =>
      `<div class="hint-row"><strong>💡 Pista ${i + 1}/${hints.length}:</strong> ${escapeHtml(h)}</div>`
    ).join('');
    this.els.hintsBox.classList.remove('hidden');
  }

  _renderInspector() {
    this.els.tabTerminal.classList.toggle('active', this.activeInspectorTab === 'terminal');
    this.els.tabState.classList.toggle('active', this.activeInspectorTab === 'state');

    if (this.activeInspectorTab === 'terminal') {
      this.els.inspectorBody.innerHTML = this._lastTerminalHtml;
      return;
    }

    const snap = this.engine.getLiveSnapshot();
    const usersHtml = snap.users.map(u => `
      <div class="state-card">
        <div><strong>${escapeHtml(u.account)}</strong>
          ${u.locked ? '<span class="badge bg-danger ms-1">LOCKED</span>' : ''}
          ${u.requireSSL ? '<span class="badge bg-info text-dark ms-1">SSL</span>' : ''}
          ${u.passwordExpired ? '<span class="badge bg-warning text-dark ms-1">EXPIRED</span>' : ''}
          ${u.defaultRole ? `<span class="badge bg-secondary ms-1">DEF ROLE: ${escapeHtml(u.defaultRole)}</span>` : ''}
        </div>
        ${u.grantsText.map(g => `<div style="margin-top:2px"><code>${escapeHtml(g)}</code></div>`).join('')}
      </div>
    `).join('');

    const rolesHtml = snap.roles.length
      ? snap.roles.map(r => `
          <div class="state-card">
            <div><strong>ROL '${escapeHtml(r.name)}'</strong></div>
            ${r.grantsText.map(g => `<div style="margin-top:2px"><code>${escapeHtml(g)}</code></div>`).join('')}
          </div>
        `).join('')
      : '<div class="text-secondary small">Ningún rol creado todavía.</div>';

    const viewsHtml = snap.views.length
      ? snap.views.map(v => `
          <div class="state-card">
            <div><strong>${escapeHtml(v.db)}.${escapeHtml(v.name)}</strong> ${v.withCheckOption ? '<span class="badge bg-success ms-1">CHECK OPTION</span>' : '<span class="badge bg-warning text-dark ms-1">SIN CHECK OPTION</span>'}</div>
            <div><code>${escapeHtml(v.sql)}</code></div>
          </div>
        `).join('')
      : '<div class="text-secondary small">Ninguna vista creada todavía.</div>';

    const synHtml = snap.synonyms.length
      ? snap.synonyms.map(s => `<div class="state-card"><code>${escapeHtml(s.name)}</code> → <code>${escapeHtml(s.target)}</code></div>`).join('')
      : '<div class="text-secondary small">Ningún sinónimo creado.</div>';

    const tablesHtml = Object.entries(snap.tablesByDb)
      .filter(([db]) => db !== 'mysql')
      .map(([db, info]) => {
        const tbls = Object.entries(info.tables).map(([t, cols]) => `<div><code>${db}.${t}</code> (${cols.join(', ')})</div>`).join('');
        const procs = info.procedures?.length ? `<div>Procedimientos: <code>${info.procedures.map(p => `${db}.${p}`).join(', ')}</code></div>` : '';
        const funcs = info.functions?.length ? `<div>Funciones: <code>${info.functions.map(f => `${db}.${f}`).join(', ')}</code></div>` : '';
        return `<div class="state-card"><strong>BD: ${escapeHtml(db)}</strong>${tbls}${procs}${funcs}</div>`;
      }).join('');

    this.els.inspectorBody.innerHTML = `
      <div class="live-state-section"><h6>👥 Cuentas en mysql.user (${snap.users.length})</h6>${usersHtml}</div>
      <div class="live-state-section"><h6>🎭 Roles RBAC (${snap.roles.length})</h6>${rolesHtml}</div>
      <div class="live-state-section"><h6>👁️ Vistas (${snap.views.length})</h6>${viewsHtml}</div>
      <div class="live-state-section"><h6>🔗 Sinónimos (${snap.synonyms.length})</h6>${synHtml}</div>
      <div class="live-state-section"><h6>🗄️ Esquema y Tablas</h6>${tablesHtml}</div>
    `;
  }

  _renderResultTable(rs) {
    if (!rs || !rs.columns?.length) return '';
    const ths = rs.columns.map(c => `<th>${escapeHtml(c)}</th>`).join('');
    const trs = rs.rows.length
      ? rs.rows.map(r => `<tr>${r.map(v => `<td>${escapeHtml(v === '' ? "'' (vacío)" : v)}</td>`).join('')}</tr>`).join('')
      : `<tr><td colspan="${rs.columns.length}" style="text-align:center;color:#94a3b8;">Empty set (0 rows)</td></tr>`;
    return `<div class="mariadb-table-wrap"><table class="mariadb-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
  }

  async _handleExecuteDcl() {
    if (!this.activeChallenge) return;
    const challenge = this.activeChallenge;
    const sql = this.els.editor.value;
    this.state.savedDrafts[challenge.id] = sql;
    this._saveState();

    const execRes = this.engine.execute(sql);
    this.activeInspectorTab = 'terminal';

    if (!execRes.ok) {
      this.currentErrors += 1;
      this.sfx.playError();
      const logsHtml = execRes.logs.map(l => `<div class="small text-success mb-1">✓ ${escapeHtml(l.message)}</div>`).join('');
      this._lastTerminalHtml = `
        ${logsHtml}
        <div class="dcl-feedback error">
          <strong>❌ Error de sintaxis / ejecución MariaDB:</strong><br>
          <code>${escapeHtml(execRes.error)}</code>
        </div>
        ${this._renderResultTable(execRes.lastResultSet)}
      `;
      this._renderInspector();
      return;
    }

    const logsHtml = execRes.logs.map(l => `<div class="small text-info mb-1">▸ ${escapeHtml(l.message)}</div>`).join('');
    const tableHtml = this._renderResultTable(execRes.lastResultSet);

    // Evaluar el estado resultante contra el objetivo de seguridad del bloque
    const verdict = challenge.validate(this.engine);

    if (verdict.passed) {
      this._lastTerminalHtml = `
        <div class="dcl-feedback success">✅ <strong>¡BLOQUE PICADO!</strong> ${escapeHtml(verdict.feedback)}</div>
        ${logsHtml}
        ${tableHtml}
      `;
      this._renderInspector();
      await this._onBlockSolved(challenge, verdict.feedback);
    } else {
      const onlyDiagnostic = execRes.logs.every(l => l.type === 'query');
      if (!onlyDiagnostic) this.currentErrors += 1;
      this.sfx.playClick();
      this._lastTerminalHtml = `
        <div class="dcl-feedback ${onlyDiagnostic ? 'neutral' : 'warn'}">
          ${onlyDiagnostic ? '🔍 <strong>Consulta de auditoría ejecutada.</strong> Aún falta aplicar el cambio DCL:' : '⚠️ <strong>Sentencia ejecutada, pero el objetivo aún no está completo:</strong>'}
          <br>${escapeHtml(verdict.feedback)}
        </div>
        ${logsHtml}
        ${tableHtml}
      `;
      this._renderInspector();
    }
  }

  async _onBlockSolved(challenge, feedback) {
    const prevPickLevel = computePickaxeLevel(this.state.minedIds, this.isStaff && this.state.teacherMode);
    const prevOpenGateIds = new Set(MAP_GATES.filter(g => isGateOpen(g, this.state.minedIds, this.isStaff && this.state.teacherMode)).map(g => g.id));
    const firstTime = !this.state.minedIds.includes(challenge.id);
    const cleanRun = this.currentHintsShown === 0 && this.currentErrors === 0;

    if (firstTime) {
      this.state.minedIds.push(challenge.id);
      this.state.minedIds.sort((a, b) => a - b);
      this._saveState();
    }

    const newPickLevel = computePickaxeLevel(this.state.minedIds, this.isStaff && this.state.teacherMode);
    const pickUpgraded = newPickLevel > prevPickLevel ? PICKAXES[newPickLevel - 1] : null;
    const newlyOpenedGates = MAP_GATES.filter(
      g => !prevOpenGateIds.has(g.id) && isGateOpen(g, this.state.minedIds, this.isStaff && this.state.teacherMode)
    );

    if (pickUpgraded || newlyOpenedGates.length > 0) this.sfx.playPickaxeUpgrade();
    else this.sfx.playBlockBreak();

    let extraResult = { xpEarned: firstTime ? getChallengeXp(challenge) : 0, newlyUnlockedMedals: [] };
    if (this.onChallengeMined) {
      try {
        const res = await this.onChallengeMined({
          challenge,
          firstTime,
          cleanRun,
          hintsUsed: this.currentHintsShown,
          errorsCount: this.currentErrors,
          minedIds: [...this.state.minedIds],
          deaths: this.state.deaths,
          pickaxeLevel: newPickLevel
        });
        if (res) extraResult = res;
      } catch (err) {
        console.warn('[minesql] Error en callback onChallengeMined:', err);
      }
    }

    this._syncWorldAndHud();
    this.els.modal.classList.remove('open');
    this.activeChallenge = null;
    this.world.celebrateBlockMined(challenge, newlyOpenedGates);

    // Mostrar banner de bloque minado / puerta destruida
    const tier = getTierById(challenge.tier);
    const allDone = this.state.minedIds.length >= CHALLENGES.length;
    this.els.victoryIcon.textContent = allDone ? '👑' : challenge.isGate ? '🚪' : tier.icon;
    this.els.victoryStamp.textContent = allDone
      ? `¡BASTIÓN CONQUISTADO (${CHALLENGES.length}/${CHALLENGES.length})!`
      : challenge.isGate
        ? `¡BLOQUE PUERTA ${challenge.code} DESTRUIDO!`
        : `¡${tier.name.toUpperCase()} PICADO!`;
    this.els.victoryTitle.textContent = `${challenge.code} · ${challenge.title}`;

    const pills = [];
    if (extraResult.xpEarned > 0) {
      pills.push(`<span class="badge bg-warning text-dark fs-6 px-3 py-2">⚡ +${extraResult.xpEarned} XP</span>`);
    }
    pills.push(`<span class="badge bg-success fs-6 px-3 py-2">+1 ❤️ Curación</span>`);
    if (pickUpgraded) {
      pills.push(`<span class="badge bg-info text-dark fs-6 px-3 py-2">⛏️ ¡Nuevo ${escapeHtml(pickUpgraded.name)} forjado!</span>`);
    }
    newlyOpenedGates.forEach(g => {
      pills.push(`<span class="badge bg-warning text-dark fs-6 px-3 py-2">🚪 ¡${escapeHtml(g.name)} abierta!</span>`);
    });
    (extraResult.newlyUnlockedMedals || []).forEach(m => {
      pills.push(`<span class="badge bg-warning text-dark fs-6 px-3 py-2">${m.icon} Medalla: ${escapeHtml(m.name)}</span>`);
    });
    this.els.victoryPills.innerHTML = pills.join('');
    this.els.victorySub.textContent = feedback;

    this.els.victoryBanner.classList.add('open');
    if (typeof window.confetti === 'function' && (firstTime || pickUpgraded || newlyOpenedGates.length > 0)) {
      window.confetti({ particleCount: (pickUpgraded || newlyOpenedGates.length > 0 || allDone) ? 120 : 65, spread: 70, origin: { y: 0.6 } });
    }
  }

  showToast(msg, type = 'info') {
    if (!this.els.toast) return;
    this.els.toast.textContent = msg;
    this.els.toast.className = `mine-toast visible ${type}`;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.els.toast.classList.remove('visible'), 3600);
  }

  _bindEvents() {
    this.els.interactPrompt?.addEventListener('click', () => this.world.tryInteractNearest());
    this.els.btnRespawn?.addEventListener('click', () => {
      this.els.deathOverlay.classList.add('hidden');
      this.world.respawnAtCamp();
    });

    this.els.btnCamp?.addEventListener('click', () => {
      this.sfx.playClick();
      this.world.player.x = 4.5;
      this.world.player.y = 6.5;
      this.world.clickTarget = null;
      this.showToast('🏕️ Teletransportado al Campamento Seguro junto a la hoguera.', 'info');
    });

    this.els.btnCheatsheet?.addEventListener('click', () => this.openCheatsheet());
    this.els.btnCloseCheat?.addEventListener('click', () => this.closeCheatsheet());
    this.els.cheatModal?.addEventListener('click', (e) => {
      if (e.target === this.els.cheatModal) this.closeCheatsheet();
    });

    this.els.btnSound?.addEventListener('click', () => {
      this.sfx.muted = !this.sfx.muted;
      this.state.muted = this.sfx.muted;
      this._saveState();
      this.els.btnSound.textContent = this.sfx.muted ? '🔇' : '🔊';
    });

    this.els.toggleTeacher?.addEventListener('change', (e) => {
      if (!this.isStaff) return;
      this.state.teacherMode = e.target.checked;
      this._saveState();
      this._syncWorldAndHud();
      this.showToast(this.state.teacherMode ? '🔑 Modo Profesor activado: todos los picos y soluciones desbloqueados.' : 'Modo alumno restaurado.', 'info');
    });

    this.els.btnResetLocal?.addEventListener('click', () => {
      if (!confirm('¿Reiniciar los borradores locales de código DCL? (Tu progreso guardado en tu cuenta se conservará).')) return;
      this.state.savedDrafts = {};
      if (!this.onChallengeMined) {
        this.state.minedIds = [];
        this.state.deaths = 0;
      }
      this._saveState();
      this._syncWorldAndHud();
      this.showToast('↺ Borradores locales reiniciados.', 'info');
    });

    // Hotbar: clic en un material o Puertas -> filtra y marca el siguiente bloque sin picar
    this.els.hotbarSlots?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hotbar-tier]');
      if (!btn) return;
      const tierKey = btn.dataset.hotbarTier;
      this.activeTierFilter = String(tierKey);
      this.els.tierTabs?.querySelectorAll('.tier-tab').forEach(t => t.classList.toggle('active', t.dataset.tier === String(tierKey)));
      const pickLevel = computePickaxeLevel(this.state.minedIds, this.isStaff && this.state.teacherMode);
      this._renderChallengeList(pickLevel);
      const nextUnmined = tierKey === 'gates'
        ? CHALLENGES.find(c => c.isGate && !this.state.minedIds.includes(c.id))
        : CHALLENGES.find(c => !c.isGate && c.tier === Number(tierKey) && !this.state.minedIds.includes(c.id));
      if (nextUnmined) {
        this.world.setBeacon(nextUnmined.id);
        this.showToast(`🧭 Brújula fijada en ${nextUnmined.code} · ${nextUnmined.title}`, 'info');
      }
    });

    // Pestañas del Radar
    this.els.tierTabs?.addEventListener('click', (e) => {
      const btn = e.target.closest('.tier-tab');
      if (!btn) return;
      this.activeTierFilter = btn.dataset.tier;
      this.els.tierTabs.querySelectorAll('.tier-tab').forEach(t => t.classList.toggle('active', t === btn));
      const pickLevel = computePickaxeLevel(this.state.minedIds, this.isStaff && this.state.teacherMode);
      this._renderChallengeList(pickLevel);
    });

    // Lista de retos en Radar: clic fija brújula (y en Modo Profesor teletransporta y abre)
    this.els.challengeList?.addEventListener('click', (e) => {
      const btn = e.target.closest('.challenge-item');
      if (!btn) return;
      const id = Number(btn.dataset.chId);
      const c = CHALLENGES.find(ch => ch.id === id);
      if (!c) return;
      this.sfx.playClick();
      this.world.setBeacon(c.id);
      if (this.isStaff && this.state.teacherMode) {
        this.world.teleportToChallenge(c.id);
        this.openChallenge(c);
      } else {
        const tier = getTierById(c.tier);
        const pickLevel = computePickaxeLevel(this.state.minedIds, false);
        if (pickLevel < tier.pickaxeRequired && !this.state.minedIds.includes(c.id)) {
          this.showToast(`🔒 ${c.code} requiere ${tier.pickaxeName}: ${tier.unlockHint}`, 'warning');
        } else {
          this.showToast(`🧭 Brújula activada hacia ${c.code} · ${c.title} (sigue la flecha amarilla).`, 'info');
        }
      }
    });

    // Modal Terminal DCL
    this.els.btnCloseModal?.addEventListener('click', () => this.closeChallengeModal());
    this.els.btnRun?.addEventListener('click', () => this._handleExecuteDcl());
    this.els.editor?.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        this._handleExecuteDcl();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const s = this.els.editor.selectionStart;
        const v = this.els.editor.value;
        this.els.editor.value = v.substring(0, s) + '  ' + v.substring(this.els.editor.selectionEnd);
        this.els.editor.selectionStart = this.els.editor.selectionEnd = s + 2;
      } else if (e.key === 'Escape') {
        this.closeChallengeModal();
      }
    });

    this.els.btnResetServer?.addEventListener('click', () => {
      if (!this.activeChallenge) return;
      this.engine.reset(this.activeChallenge.initialState || {});
      this._lastTerminalHtml = '<div class="dcl-feedback neutral">↺ Servidor MariaDB restaurado al estado inicial de este bloque.</div>';
      this._renderInspector();
      this.showToast('↺ Estado del servidor MariaDB restaurado.', 'info');
    });

    this.els.btnHint?.addEventListener('click', () => {
      if (!this.activeChallenge) return;
      if (this.currentHintsShown < this.activeChallenge.hints.length) {
        this.currentHintsShown += 1;
        this.sfx.playClick();
        this._renderHints();
      } else {
        this.showToast('Ya has desbloqueado todas las pistas de este bloque.', 'warning');
      }
    });

    this.els.btnSolution?.addEventListener('click', () => {
      if (!this.isStaff || !this.state.teacherMode || !this.activeChallenge) return;
      this.els.editor.value = this.activeChallenge.solutionSql;
      this.els.editor.focus();
      this.showToast('🔑 Solución docente cargada en el terminal.', 'info');
    });

    this.els.snippetsBar?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-snip-idx]');
      if (!btn) return;
      const snip = QUICK_SNIPPETS[Number(btn.dataset.snipIdx)];
      if (!snip) return;
      const ed = this.els.editor;
      const s = ed.selectionStart ?? ed.value.length;
      ed.value = ed.value.slice(0, s) + snip.code + ed.value.slice(ed.selectionEnd ?? s);
      ed.focus();
    });

    this.els.tabTerminal?.addEventListener('click', () => {
      this.activeInspectorTab = 'terminal';
      this._renderInspector();
    });
    this.els.tabState?.addEventListener('click', () => {
      this.activeInspectorTab = 'state';
      this._renderInspector();
    });

    this.els.btnVictoryContinue?.addEventListener('click', () => {
      this.els.victoryBanner.classList.remove('open');
      this.world.setPaused(false);
    });

    // D-Pad táctil
    document.querySelectorAll('[data-dpad]').forEach(btn => {
      const dir = btn.dataset.dpad;
      const startMove = (e) => {
        e.preventDefault();
        if (dir === 'up') this.world.setVirtualDirection(0, -1);
        else if (dir === 'down') this.world.setVirtualDirection(0, 1);
        else if (dir === 'left') this.world.setVirtualDirection(-1, 0);
        else if (dir === 'right') this.world.setVirtualDirection(1, 0);
        else if (dir === 'act') this.world.tryInteractNearest();
      };
      const stopMove = () => { if (dir !== 'act') this.world.setVirtualDirection(0, 0); };
      btn.addEventListener('pointerdown', startMove);
      btn.addEventListener('pointerup', stopMove);
      btn.addEventListener('pointerleave', stopMove);
      btn.addEventListener('pointercancel', stopMove);
    });
  }
}
