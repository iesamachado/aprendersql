import { loadGameBank } from "../../js/game-bank-loader.js";

/**
 * fifasql/js/exercises.js
 * 120 ejercicios DISTINTOS de Optimización de Bases de Datos (2º ASIR · RA5)
 * ambientados en 6 deportes: Fútbol (LaLiga), Baloncesto (NBA), Fórmula 1, Tenis (ATP), Ciclismo y Atletismo.
 *
 * 6 Categorías × 20 ejercicios = 120 ejercicios únicos:
 *   1. sql_rewrite    (E001–E020): Evitar SELECT *, WHERE selectivo, orden OR, Vistas vs Temp Tables, SARGability, Cursores
 *   2. indexes_design (E021–E040): Primary Keys (Clustered), Índices Non-Clustered, Compuestos, Covering, UNIQUE, JOIN ON
 *   3. explain_clean  (E041–E060): EXPLAIN (ALL -> ref/range), SHOW INDEX + DROP INDEX redundantes, eliminar filesort/temporary
 *   4. sys_monitor    (E061–E080): performance_schema, sys.statements_with_*, unused/redundant_indexes, processlist + KILL
 *   5. binlogs_maint  (E081–E100): Binary Logs (SHOW/FLUSH/PURGE), variables expire_logs, TablaPesada, OPTIMIZE/ANALYZE TABLE
 *   6. os_innodb      (E101–E120): Linux Kernel (swappiness, dirty_ratio, sysctl.conf, I/O scheduler, free/iotop) y variables InnoDB
 */

export const OPT_CATEGORIES = [
  { id: 'sql_rewrite',    name: 'Buenas Prácticas SQL',       icon: '⚡', suggestedStat: 0, color: '#22c55e', desc: 'Evitar SELECT *, filtrar en WHERE, orden OR, vistas y SARGability' },
  { id: 'indexes_design', name: 'Diseño de Índices y PK',     icon: '🎯', suggestedStat: 1, color: '#38bdf8', desc: 'Clustered (PK), Non-Clustered, compuestos, covering, UNIQUE y JOIN ON' },
  { id: 'explain_clean',  name: 'EXPLAIN y Limpieza Índices', icon: '🧠', suggestedStat: 2, color: '#facc15', desc: 'Planes EXPLAIN, eliminar Full Table Scans, filesort e índices sobrantes' },
  { id: 'sys_monitor',    name: 'Monitorización sys / P_S',   icon: '🌀', suggestedStat: 3, color: '#a855f7', desc: 'performance_schema, sys schema, consultas lentas, índices sin uso y KILL' },
  { id: 'binlogs_maint',  name: 'Binary Logs y Mantenimiento',icon: '🛡️', suggestedStat: 4, color: '#f97316', desc: 'SHOW/FLUSH/PURGE BINARY LOGS, retención, TablaPesada y OPTIMIZE TABLE' },
  { id: 'os_innodb',      name: 'SO Linux y Motor InnoDB',    icon: '💪', suggestedStat: 5, color: '#ef4444', desc: 'vm.swappiness, vm.dirty_ratio, I/O Scheduler, iotop y slow_query_log' }
];

export const SPORTS = {
  futbol:    { label: '⚽ Fútbol (LaLiga)', db: 'fifa26' },
  nba:       { label: '🏀 Baloncesto (NBA)', db: 'nba_pro' },
  f1:        { label: '🏎️ Fórmula 1', db: 'f1_telemetria' },
  tenis:     { label: '🎾 Tenis (ATP)', db: 'atp_tour' },
  ciclismo:  { label: '🚴 Ciclismo', db: 'tour_datos' },
  atletismo: { label: '🏃 Atletismo', db: 'olimpiadas' }
};

function diffRewards(diff) {
  if (diff === 'Difícil') return { statBoost: 5, xp: 18 };
  if (diff === 'Medio')   return { statBoost: 4, xp: 14 };
  return { statBoost: 3, xp: 10 };
}

// ─── Constructores limpios para garantizar 120 escenarios únicos y verificables ───

function makeSelectRewrite({ id, sport, diff, title, table, tableCols, badSql, reqCols, reqWhereRx, reqWhereHint, extraCheck, extraHint, solutionSql, beforeMs, afterMs, narrative, objective }) {
  const sp = SPORTS[sport];
  const r = diffRewards(diff);
  return {
    id, code: `E${String(id).padStart(3, '0')}`, category: 'sql_rewrite', sport, sportLabel: sp.label,
    difficulty: diff, statBoost: r.statBoost, xp: r.xp, title, badSql,
    beforeMetric: `${beforeMs} ms · Full Scan / Exceso de columnas`,
    afterMetric: `${afterMs} ms · Consulta optimizada`,
    narrative, objective,
    initialState: { dbName: sp.db, tables: { [table]: { rows: 180000, columns: tableCols, pk: [tableCols[0]], indexes: [] } } },
    hints: [
      'Recuerda: jamás uses SELECT * cuando solo necesitas columnas concretas.',
      reqWhereHint || 'Asegúrate de filtrar con WHERE directamente en el servidor MariaDB.',
      `Solución de referencia: ${solutionSql}`
    ],
    solutionSql,
    validate(engine) {
      const q = engine.lastSelect;
      if (!q) return { passed: false, feedback: 'Ejecuta tu consulta SELECT optimizada.' };
      if (q.table !== table.toLowerCase()) return { passed: false, feedback: `La consulta debe leer de la tabla '${table}'.` };
      if (q.hasStar) return { passed: false, feedback: '¡Anti-patrón detectado! Sigue apareciendo SELECT *. Proyecta únicamente las columnas solicitadas.' };
      for (const col of reqCols) {
        if (!q.selectCols.includes(col.toLowerCase())) {
          return { passed: false, feedback: `Falta proyectar la columna '${col}' en el SELECT.` };
        }
      }
      if (q.selectCols.length > reqCols.length) {
        return { passed: false, feedback: `Solo debes proyectar las columnas pedidas (${reqCols.join(', ')}), sin columnas extra.` };
      }
      if (reqWhereRx && !reqWhereRx.test(q.raw)) {
        return { passed: false, feedback: reqWhereHint || 'Falta aplicar el filtro WHERE optimizado solicitado.' };
      }
      if (extraCheck) {
        const res = extraCheck(q, engine);
        if (!res.passed) return res;
      }
      return { passed: true, feedback: `¡Optimización conseguida! Reducción de ${beforeMs} ms a ${afterMs} ms.` };
    }
  };
}

function makeViewExercise({ id, sport, diff, title, table, tableCols, viewName, badSql, reqCols, whereRx, solutionSql, narrative, objective }) {
  const sp = SPORTS[sport];
  const r = diffRewards(diff);
  return {
    id, code: `E${String(id).padStart(3, '0')}`, category: 'sql_rewrite', sport, sportLabel: sp.label,
    difficulty: diff, statBoost: r.statBoost, xp: r.xp, title, badSql,
    beforeMetric: '1.920 ms · Tabla temporal sin índices',
    afterMetric: '18 ms · Vista reutilizable sobre índices base',
    narrative, objective,
    initialState: { dbName: sp.db, tables: { [table]: { rows: 140000, columns: tableCols, pk: [tableCols[0]], indexes: [] } } },
    hints: [
      'Las tablas temporales no tienen índices. En RA5 se sustituyen por Vistas: CREATE VIEW nombre AS SELECT ...;',
      `Proyecta las columnas (${reqCols.join(', ')}) sin usar SELECT *.`,
      `Solución: ${solutionSql}`
    ],
    solutionSql,
    validate(engine) {
      const v = engine.views.get(viewName.toLowerCase());
      if (!v) return { passed: false, feedback: `Falta crear la vista '${viewName}' con CREATE VIEW.` };
      if (/\bSELECT\s+\*/i.test(v.sql)) return { passed: false, feedback: 'Evita SELECT * dentro de la vista.' };
      for (const c of reqCols) {
        if (!new RegExp(`\\b${c}\\b`, 'i').test(v.sql)) return { passed: false, feedback: `Incluye la columna '${c}' en la vista.` };
      }
      if (whereRx && !whereRx.test(v.sql)) return { passed: false, feedback: 'Falta la condición WHERE solicitada en la vista.' };
      return { passed: true, feedback: `¡Vista '${viewName}' creada! Eliminada la sobrecarga de tablas temporales.` };
    }
  };
}

function makeUpdateNoCursor({ id, sport, diff, title, table, tableCols, badSql, setRx, whereRx, solutionSql, narrative, objective }) {
  const sp = SPORTS[sport];
  const r = diffRewards(diff);
  return {
    id, code: `E${String(id).padStart(3, '0')}`, category: 'sql_rewrite', sport, sportLabel: sp.label,
    difficulty: diff, statBoost: r.statBoost, xp: r.xp, title, badSql,
    beforeMetric: '14.500 ms · Cursor fila a fila en BBDD',
    afterMetric: '22 ms · UPDATE masivo en conjunto',
    narrative, objective,
    initialState: { dbName: sp.db, tables: { [table]: { rows: 110000, columns: tableCols, pk: [tableCols[0]], indexes: [] } } },
    hints: [
      'Los cursores en el servidor SQL son muy lentos. Sustituye el bucle por una única sentencia UPDATE ... SET ... WHERE ...;',
      `Solución: ${solutionSql}`
    ],
    solutionSql,
    validate(engine) {
      const u = engine.lastUpdate;
      if (!u) return { passed: false, feedback: 'Ejecuta una sentencia UPDATE basada en conjuntos (sin cursores).' };
      if (!new RegExp(`^UPDATE\\s+(?:[a-z0-9_]+\\.)?${table}\\b`, 'i').test(u)) return { passed: false, feedback: `El UPDATE debe aplicarse sobre la tabla '${table}'.` };
      if (!setRx.test(u)) return { passed: false, feedback: 'Revisa la asignación SET del UPDATE.' };
      if (!whereRx.test(u)) return { passed: false, feedback: 'Falta el filtro WHERE exacto en el UPDATE.' };
      return { passed: true, feedback: '¡Cursor eliminado! Operación vectorizada 650× más rápida.' };
    }
  };
}

function makePkExercise({ id, sport, diff, title, table, tableCols, pkCols, solutionSql, narrative, objective }) {
  const sp = SPORTS[sport];
  const r = diffRewards(diff);
  return {
    id, code: `E${String(id).padStart(3, '0')}`, category: 'indexes_design', sport, sportLabel: sp.label,
    difficulty: diff, statBoost: r.statBoost, xp: r.xp, title,
    badSql: `-- Tabla '${table}' creada sin Primary Key (sin Clustered Index)`,
    beforeMetric: '3.100 ms · Heap table sin Clustered Index',
    afterMetric: '2 ms · Clustered Index (PRIMARY KEY)',
    narrative, objective,
    initialState: { dbName: sp.db, tables: { [table]: { rows: 220000, columns: tableCols, pk: null, indexes: [] } } },
    hints: [
      'En MariaDB (InnoDB) el índice Clustered es siempre la PRIMARY KEY.',
      `Usa ALTER TABLE ${table} ADD PRIMARY KEY (${pkCols.join(', ')});`,
      `Solución: ${solutionSql}`
    ],
    solutionSql,
    validate(engine) {
      if (!engine.hasPrimaryKey(table, pkCols)) {
        return { passed: false, feedback: `Añade la PRIMARY KEY sobre (${pkCols.join(', ')}) en la tabla '${table}'.` };
      }
      return { passed: true, feedback: `¡Clustered Index creado! La tabla '${table}' queda ordenada físicamente por su PK.` };
    }
  };
}

function makeCreateIndexExercise({ id, category = 'indexes_design', sport, diff, title, table, tableCols, reqCols, unique = false, exact = false, initialIndexes = [], badSql, needExplain = false, solutionSql, beforeMs = 2400, afterMs = 6, narrative, objective }) {
  const sp = SPORTS[sport];
  const r = diffRewards(diff);
  return {
    id, code: `E${String(id).padStart(3, '0')}`, category, sport, sportLabel: sp.label,
    difficulty: diff, statBoost: r.statBoost, xp: r.xp, title, badSql,
    beforeMetric: `${beforeMs} ms · type=ALL (Full Table Scan)`,
    afterMetric: `${afterMs} ms · ${unique ? 'type=const' : 'type=ref / Using index'}`,
    narrative, objective,
    initialState: { dbName: sp.db, tables: { [table]: { rows: 250000, columns: tableCols, pk: [tableCols[0]], indexes: initialIndexes } } },
    hints: [
      needExplain ? 'Puedes lanzar primero EXPLAIN sobre la consulta lenta para comprobar el type = ALL.' : `Identifica las columnas clave en el orden correcto: (${reqCols.join(', ')}).`,
      `Sintaxis MariaDB: CREATE ${unique ? 'UNIQUE ' : ''}INDEX idx_nombre ON ${table}(${reqCols.join(', ')});`,
      `Solución: ${solutionSql}`
    ],
    solutionSql,
    validate(engine) {
      const ok = exact
        ? engine.hasExactIndex(table, reqCols, { unique })
        : engine.hasIndexOn(table, reqCols, { unique });
      if (!ok) {
        return { passed: false, feedback: `Falta crear el índice ${unique ? 'UNIQUE ' : ''}sobre ${table}(${reqCols.join(', ')}) respetando el orden de columnas.` };
      }
      return { passed: true, feedback: `¡Índice optimizado! Plan EXPLAIN acelerado de ${beforeMs} ms a ${afterMs} ms.` };
    }
  };
}

function makeDropIndexExercise({ id, category = 'explain_clean', sport, diff, title, table, tableCols, initialIndexes, dropIndexNames, keepIndexNames = [], extraCheck = null, badSql, solutionSql, narrative, objective, sysUnused = null, sysRedundant = null }) {
  const sp = SPORTS[sport];
  const r = diffRewards(diff);
  const initState = {
    dbName: sp.db,
    tables: { [table]: { rows: 190000, columns: tableCols, pk: [tableCols[0]], indexes: initialIndexes } }
  };
  if (sysUnused) initState.sysUnusedIndexes = sysUnused;
  if (sysRedundant) initState.sysRedundantIndexes = sysRedundant;
  return {
    id, code: `E${String(id).padStart(3, '0')}`, category, sport, sportLabel: sp.label,
    difficulty: diff, statBoost: r.statBoost, xp: r.xp, title, badSql,
    beforeMetric: 'INSERT/UPDATE lentos · Índices sobrantes en disco',
    afterMetric: 'Escrituras 3× más rápidas · Catálogo limpio',
    narrative, objective,
    initialState: initState,
    hints: [
      `Inspecciona los índices actuales con: SHOW INDEX FROM ${table};` + (sysUnused ? ' o SELECT * FROM sys.schema_unused_indexes;' : ''),
      `Usa DROP INDEX nombre_indice ON ${table}; (no elimines índices útiles).`,
      `Solución: ${solutionSql}`
    ],
    solutionSql,
    validate(engine) {
      for (const d of dropIndexNames) {
        if (engine.hasIndexNamed(table, d)) {
          return { passed: false, feedback: `El índice '${d}' sigue existiendo en '${table}'. Elimínalo con DROP INDEX.` };
        }
      }
      for (const k of keepIndexNames) {
        if (!engine.hasIndexNamed(table, k)) {
          return { passed: false, feedback: `¡Cuidado! Has borrado el índice útil '${k}'. Reinicia el laboratorio y elimina solo el innecesario.` };
        }
      }
      if (extraCheck) {
        const res = extraCheck(engine);
        if (!res.passed) return res;
      }
      return { passed: true, feedback: '¡Índices sobrantes purgados! Menos espacio en disco y escrituras mucho más ágiles.' };
    }
  };
}

function makeSysQueryExercise({ id, sport, diff, title, targetView, badSql, extraCheck, solutionSql, initialState = {}, narrative, objective }) {
  const sp = SPORTS[sport];
  const r = diffRewards(diff);
  return {
    id, code: `E${String(id).padStart(3, '0')}`, category: 'sys_monitor', sport, sportLabel: sp.label,
    difficulty: diff, statBoost: r.statBoost, xp: r.xp, title, badSql,
    beforeMetric: 'Diagnóstico ciego del servidor',
    afterMetric: 'Cuello de botella identificado con sys / P_S',
    narrative, objective,
    initialState: { dbName: sp.db, ...initialState },
    hints: [
      `Consulta la vista de diagnóstico correspondiente en el esquema sys o SHOW.`,
      `Solución: ${solutionSql}`
    ],
    solutionSql,
    validate(engine) {
      if (targetView && !engine.sysQueriesRun.has(targetView)) {
        return { passed: false, feedback: `Ejecuta la consulta de diagnóstico sobre '${targetView}'.` };
      }
      if (extraCheck) {
        const res = extraCheck(engine);
        if (!res.passed) return res;
      }
      return { passed: true, feedback: '¡Diagnóstico de monitorización RA5 completado!' };
    }
  };
}

function makeBinlogExercise({ id, sport, diff, title, badSql, initialState = {}, checkFn, hint1, hint2, solutionSql, narrative, objective }) {
  const sp = SPORTS[sport];
  const r = diffRewards(diff);
  return {
    id, code: `E${String(id).padStart(3, '0')}`, category: 'binlogs_maint', sport, sportLabel: sp.label,
    difficulty: diff, statBoost: r.statBoost, xp: r.xp, title, badSql,
    beforeMetric: 'Disco al 97% · Binary Logs sin control',
    afterMetric: 'Disco liberado de forma segura por SQL',
    narrative, objective,
    initialState: { dbName: sp.db, ...initialState },
    hints: [hint1, hint2, `Solución: ${solutionSql}`],
    solutionSql,
    validate: checkFn
  };
}

function makeOsExercise({ id, sport, diff, title, badSql, initialState = {}, checkFn, hint1, hint2, solutionSql, narrative, objective }) {
  const sp = SPORTS[sport];
  const r = diffRewards(diff);
  return {
    id, code: `E${String(id).padStart(3, '0')}`, category: 'os_innodb', sport, sportLabel: sp.label,
    difficulty: diff, statBoost: r.statBoost, xp: r.xp, title, badSql,
    beforeMetric: 'Latencia alta · Swapping / Configuración por defecto',
    afterMetric: 'Kernel Linux & MariaDB afinados para producción',
    narrative, objective,
    initialState: { dbName: sp.db, ...initialState },
    hints: [hint1, hint2, `Solución: ${solutionSql}`],
    solutionSql,
    validate: checkFn
  };
}


// =========================================================================
// CARGA DE LOS 120 EJERCICIOS RA5 DESDE FIREBASE FIRESTORE (banco_juegos/fifasql)
// =========================================================================

const BUILDERS = {
  makeSelectRewrite,
  makeViewExercise,
  makeUpdateNoCursor,
  makePkExercise,
  makeCreateIndexExercise,
  makeDropIndexExercise,
  makeSysQueryExercise,
  makeBinlogExercise,
  makeOsExercise
};

function reviveParam(val) {
  if (Array.isArray(val)) return val.map(reviveParam);
  if (val && typeof val === "object") {
    if (typeof val.__rx === "string") return new RegExp(val.__rx, val.flags || "");
    if (typeof val.__fn === "string") return new Function("return (" + val.__fn + ")")();
    const out = {};
    for (const [k, v] of Object.entries(val)) out[k] = reviveParam(v);
    return out;
  }
  return val;
}

export const RA5_EXERCISES = [];

export function hydrateFifaExercises(specs) {
  if (!Array.isArray(specs)) return RA5_EXERCISES;
  const built = specs.map(spec => {
    const fn = BUILDERS[spec.builder];
    if (!fn) throw new Error("Builder FIFASQL desconocido: " + spec.builder);
    return fn(reviveParam(spec.params));
  });
  RA5_EXERCISES.splice(0, RA5_EXERCISES.length, ...built);
  return RA5_EXERCISES;
}

export async function loadFifaExercises(fb = null, options = {}) {
  const data = await loadGameBank("fifasql", fb, options);
  if (Array.isArray(data)) {
    hydrateFifaExercises(data);
  }
  return RA5_EXERCISES;
}

export const FIFA_MAX_EXERCISE_XP = 1560;
