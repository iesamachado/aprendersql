/**
 * engine.js — Motor SQLite en cliente (sql.js), validador inteligente de misiones
 * y sintetizador de efectos 8-bit estilo Game Boy (Web Audio API).
 */

import { createFreshDatabase } from './database.js';

const SQL_WASM_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/';

/**
 * Sintetizador ligero 8-bit estilo Game Boy usando Web Audio API (sin archivos externos).
 */
export class RetroSoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensureCtx() {
    if (this.muted) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  _playSequence(notes, type = 'square', volume = 0.06) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    let t = ctx.currentTime;
    for (const [freq, dur, gap = 0.02] of notes) {
      if (freq > 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(volume, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur);
      }
      t += dur + gap;
    }
  }

  playCapture() {
    // Fanfarria clásica corta tipo captura Pokémon
    this._playSequence([
      [523.25, 0.09],
      [659.25, 0.09],
      [783.99, 0.09],
      [1046.5, 0.28]
    ], 'square', 0.055);
  }

  playBadge() {
    // Melodía épica al obtener medalla de gimnasio
    this._playSequence([
      [523.25, 0.1],
      [659.25, 0.1],
      [783.99, 0.1],
      [659.25, 0.08],
      [783.99, 0.12],
      [1046.5, 0.36]
    ], 'square', 0.06);
  }

  playError() {
    this._playSequence([
      [220, 0.11],
      [165, 0.18]
    ], 'sawtooth', 0.05);
  }

  playClick() {
    this._playSequence([[880, 0.04, 0]], 'triangle', 0.035);
  }
}

export class PokeSqlEngine {
  constructor() {
    this.SQL = null;
    this.db = null;
    this.currentMission = null;
  }

  async init() {
    if (this.SQL) return;
    if (typeof window.initSqlJs !== 'function') {
      throw new Error('No se pudo cargar sql.js desde el CDN. Verifica tu conexión a internet.');
    }
    this.SQL = await window.initSqlJs({
      locateFile: (file) => `${SQL_WASM_CDN}${file}`
    });
  }

  loadMissionDatabase(mission) {
    if (!this.SQL) throw new Error('Motor SQL no inicializado');
    if (this.db) {
      try { this.db.close(); } catch (_) {}
    }
    this.currentMission = mission;
    this.db = createFreshDatabase(this.SQL, mission?.setupQueries || []);
  }

  previewTable(tableName, limit = 6) {
    if (!this.db) return null;
    const safeName = String(tableName).replace(/[^a-zA-Z0-9_]/g, '');
    const res = this.db.exec(`SELECT * FROM ${safeName} LIMIT ${limit};`);
    if (!res.length) return { columns: [], values: [] };
    return res[0];
  }

  normalizeValue(val) {
    if (val === null || val === undefined) return '__NULL__';
    if (typeof val === 'number') {
      if (Number.isNaN(val)) return '__NAN__';
      return Number(val.toFixed(2));
    }
    if (typeof val === 'string') return val.trim();
    return String(val);
  }

  serializeRow(row) {
    return JSON.stringify(row.map((v) => this.normalizeValue(v)));
  }

  compareResultSets(userRes, expectedRes, mission) {
    const uCols = userRes ? userRes.columns : [];
    const uVals = userRes ? userRes.values : [];
    const eCols = expectedRes ? expectedRes.columns : [];
    const eVals = expectedRes ? expectedRes.values : [];

    if (uCols.length !== eCols.length) {
      return {
        passed: false,
        reason: `Columnas incorrectas: tu consulta devuelve ${uCols.length} columna(s), pero se esperan ${eCols.length}.`
      };
    }

    if (uVals.length !== eVals.length) {
      return {
        passed: false,
        reason: `Número de filas incorrecto: tu consulta devuelve ${uVals.length} fila(s), pero se esperan ${eVals.length}.`
      };
    }

    const uSerialized = uVals.map((r) => this.serializeRow(r));
    const eSerialized = eVals.map((r) => this.serializeRow(r));

    const uSorted = [...uSerialized].sort();
    const eSorted = [...eSerialized].sort();
    const sameSet = uSorted.every((rowStr, idx) => rowStr === eSorted[idx]);

    if (!sameSet) {
      return {
        passed: false,
        reason: 'Los datos obtenidos no coinciden con el objetivo de la Pokédex. Revisa tus filtros WHERE, JOIN o agrupaciones.'
      };
    }

    if (mission.orderSensitive) {
      const sameOrder = uSerialized.every((rowStr, idx) => rowStr === eSerialized[idx]);
      if (!sameOrder) {
        return {
          passed: false,
          reason: 'Las filas son correctas, pero el orden no coincide con el solicitado (revisa ORDER BY).'
        };
      }
    }

    if (mission.orderCheck) {
      const { colIndex, dir } = mission.orderCheck;
      for (let i = 1; i < uVals.length; i++) {
        const prev = Number(uVals[i - 1][colIndex]);
        const curr = Number(uVals[i][colIndex]);
        if (dir === 'DESC' && curr > prev) {
          return {
            passed: false,
            reason: 'Las filas son correctas, pero deben estar ordenadas de mayor a menor (ORDER BY ... DESC).'
          };
        }
        if (dir === 'ASC' && curr < prev) {
          return {
            passed: false,
            reason: 'Las filas son correctas, pero deben estar ordenadas de menor a mayor (ORDER BY ... ASC).'
          };
        }
      }
    }

    return { passed: true, reason: '¡Lectura de la Pokédex verificada con éxito!' };
  }

  executeAndValidate(rawSql, mission) {
    const sql = (rawSql || '').trim();
    if (!sql) {
      return {
        ok: false,
        isError: true,
        errorMessage: 'Terminal Pokédex vacío. Escribe una consulta SQL antes de ejecutar.',
        passed: false
      };
    }

    const start = performance.now();
    try {
      if (mission.type === 'DML') {
        return this._executeDmlMission(sql, mission, start);
      }
      return this._executeSelectMission(sql, mission, start);
    } catch (err) {
      const elapsedMs = Math.max(1, Math.round(performance.now() - start));
      return {
        ok: false,
        isError: true,
        errorMessage: err.message || String(err),
        elapsedMs,
        passed: false
      };
    }
  }

  _executeSelectMission(sql, mission, start) {
    const results = this.db.exec(sql);
    const elapsedMs = Math.max(1, Math.round(performance.now() - start));
    const userRes = results.length > 0 ? results[results.length - 1] : { columns: [], values: [] };

    const refDb = createFreshDatabase(this.SQL, mission.setupQueries || []);
    let expectedRes = { columns: [], values: [] };
    try {
      const refResults = refDb.exec(mission.solutionQuery);
      expectedRes = refResults.length > 0 ? refResults[refResults.length - 1] : { columns: [], values: [] };
    } finally {
      refDb.close();
    }

    const comparison = this.compareResultSets(userRes, expectedRes, mission);
    return {
      ok: true,
      isError: false,
      resultSet: userRes,
      elapsedMs,
      passed: comparison.passed,
      feedback: comparison.reason
    };
  }

  _executeDmlMission(sql, mission, start) {
    const results = this.db.exec(sql);
    const rowsModified = this.db.getRowsModified();
    const elapsedMs = Math.max(1, Math.round(performance.now() - start));

    const verResults = this.db.exec(mission.verificationQuery);
    const verRes = verResults.length > 0 ? verResults[0] : { columns: [], values: [] };

    const expectedStr = JSON.stringify(
      mission.expectedVerification.map((r) => r.map((v) => this.normalizeValue(v)))
    );
    const actualStr = JSON.stringify(
      verRes.values.map((r) => r.map((v) => this.normalizeValue(v)))
    );

    const passed = actualStr === expectedStr;
    const displayRes = results.length > 0 ? results[results.length - 1] : verRes;

    let feedback = '';
    if (passed) {
      feedback = `Actualización DML registrada en la Pokédex (${rowsModified} fila(s) afectada(s)).`;
    } else if (results.length > 0 && rowsModified === 0) {
      feedback = 'Has ejecutado un SELECT. Esta misión requiere modificar los datos con INSERT, UPDATE o DELETE.';
    } else {
      feedback = `Sentencia ejecutada (${rowsModified} fila(s) modificada(s)), pero el estado resultante en SQLite no coincide con el objetivo. Usa "Reiniciar BD de Misión" si alteraste filas por error.`;
    }

    return {
      ok: true,
      isError: false,
      resultSet: displayRes,
      rowsModified,
      elapsedMs,
      passed,
      feedback
    };
  }
}
