/**
 * engine.js — Motor SQLite en cliente (sql.js) y validador inteligente de misiones
 */

import { createFreshDatabase } from './database.js';

const SQL_WASM_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/';

export class SqlGameEngine {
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

  /**
   * Reinicia la base de datos en memoria para la misión indicada.
   */
  loadMissionDatabase(mission) {
    if (!this.SQL) throw new Error('Motor SQL no inicializado');
    if (this.db) {
      try { this.db.close(); } catch (_) {}
    }
    this.currentMission = mission;
    this.db = createFreshDatabase(this.SQL, mission?.setupQueries || []);
  }

  /**
   * Ejecuta una consulta de exploración rápida (por ejemplo desde el modal ERD)
   * sin alterar ni evaluar la misión.
   */
  previewTable(tableName, limit = 6) {
    if (!this.db) return null;
    const safeName = String(tableName).replace(/[^a-zA-Z0-9_]/g, '');
    const res = this.db.exec(`SELECT * FROM ${safeName} LIMIT ${limit};`);
    if (!res.length) return { columns: [], values: [] };
    return res[0];
  }

  /**
   * Normaliza un valor de celda para comparación robusta (ignorando diferencias 900000 vs 900000.0).
   */
  normalizeValue(val) {
    if (val === null || val === undefined) return '__NULL__';
    if (typeof val === 'number') {
      if (Number.isNaN(val)) return '__NAN__';
      return Number(val.toFixed(2));
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      return trimmed;
    }
    return String(val);
  }

  serializeRow(row) {
    return JSON.stringify(row.map((v) => this.normalizeValue(v)));
  }

  /**
   * Compara el ResultSet del jugador frente al esperado por solutionQuery.
   */
  compareResultSets(userRes, expectedRes, mission) {
    const uCols = userRes ? userRes.columns : [];
    const uVals = userRes ? userRes.values : [];
    const eCols = expectedRes ? expectedRes.columns : [];
    const eVals = expectedRes ? expectedRes.values : [];

    if (uCols.length !== eCols.length) {
      return {
        passed: false,
        reason: `Columnas incorrectas: tu consulta devuelve ${uCols.length} columna(s), pero la misión espera ${eCols.length}.`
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

    // Comparación como multiconjunto (sin importar orden)
    const uSorted = [...uSerialized].sort();
    const eSorted = [...eSerialized].sort();
    const sameSet = uSorted.every((rowStr, idx) => rowStr === eSorted[idx]);

    if (!sameSet) {
      return {
        passed: false,
        reason: 'Las filas o valores obtenidos no coinciden con los esperados. Revisa las condiciones WHERE, JOIN o agrupaciones.'
      };
    }

    // Validación de orden estricto si la misión lo exige
    if (mission.orderSensitive) {
      const sameOrder = uSerialized.every((rowStr, idx) => rowStr === eSerialized[idx]);
      if (!sameOrder) {
        return {
          passed: false,
          reason: 'Los datos son correctos, pero el orden de las filas no coincide con lo solicitado (revisa ORDER BY).'
        };
      }
    }

    // Validación de orden monotónico por columna concreta (ej. Misión 4 con empates permitidos)
    if (mission.orderCheck) {
      const { colIndex, dir } = mission.orderCheck;
      for (let i = 1; i < uVals.length; i++) {
        const prev = Number(uVals[i - 1][colIndex]);
        const curr = Number(uVals[i][colIndex]);
        if (dir === 'DESC' && curr > prev) {
          return {
            passed: false,
            reason: 'Los 5 personajes son correctos, pero deben estar ordenados de mayor a menor nivel_busqueda (ORDER BY ... DESC).'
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

    return { passed: true, reason: 'Consulta verificada con éxito.' };
  }

  /**
   * Ejecuta la consulta del jugador y valida la misión actual.
   */
  executeAndValidate(rawSql, mission) {
    const sql = (rawSql || '').trim();
    if (!sql) {
      return {
        ok: false,
        isError: true,
        errorMessage: 'Terminal vacío. Escribe una sentencia SQL antes de ejecutar.',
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
    // Ejecutamos la consulta del jugador sobre la BD de la misión
    const results = this.db.exec(sql);
    const elapsedMs = Math.max(1, Math.round(performance.now() - start));
    const userRes = results.length > 0 ? results[results.length - 1] : { columns: [], values: [] };

    // Calculamos el resultado esperado sobre una instancia limpia aislada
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

    // Verificamos el estado actual de la base de datos tras la operación DML
    const verResults = this.db.exec(mission.verificationQuery);
    const verRes = verResults.length > 0 ? verResults[0] : { columns: [], values: [] };

    const expectedStr = JSON.stringify(
      mission.expectedVerification.map((r) => r.map((v) => this.normalizeValue(v)))
    );
    const actualStr = JSON.stringify(
      verRes.values.map((r) => r.map((v) => this.normalizeValue(v)))
    );

    const passed = actualStr === expectedStr;

    // Si el usuario ejecutó un SELECT exploratorio durante una misión DML, mostramos su tabla
    const displayRes = results.length > 0 ? results[results.length - 1] : verRes;

    let feedback = '';
    if (passed) {
      feedback = `Modificación DML aplicada y verificada en el servidor policial (${rowsModified} fila(s) afectada(s)).`;
    } else if (results.length > 0 && rowsModified === 0) {
      feedback = 'Has ejecutado una consulta de lectura. Esta misión requiere modificar los datos con DELETE o UPDATE.';
    } else {
      feedback = `Operación ejecutada (${rowsModified} fila(s) modificada(s)), pero el estado resultante de la base de datos no coincide con el objetivo. Usa "Reiniciar BD de Misión" si alteraste filas por error.`;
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
