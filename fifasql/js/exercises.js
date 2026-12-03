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
// LOS 120 EJERCICIOS ÚNICOS DE OPTIMIZACIÓN (RA5)
// =========================================================================

export const RA5_EXERCISES = [
  // ─── CATEGORÍA 1: BUENAS PRÁCTICAS SQL (E001–E020) ────────────────────
  makeSelectRewrite({
    id: 1, sport: 'futbol', diff: 'Básico', title: 'Evitar SELECT * en Plantilla LaLiga',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'media', 'salario_eur', 'equipo_id', 'posicion', 'edad'],
    badSql: 'SELECT * FROM jugadores WHERE equipo_id = 243;',
    reqCols: ['nombre_corto', 'posicion', 'media'], reqWhereRx: /WHERE\s+equipo_id\s*=\s*243\b/i,
    reqWhereHint: 'Mantén el filtro WHERE equipo_id = 243.',
    solutionSql: 'SELECT nombre_corto, posicion, media FROM jugadores WHERE equipo_id = 243;',
    beforeMs: 420, afterMs: 14,
    narrative: 'La app de ojeadores trae las 21 columnas de jugadores con SELECT * cuando solo pinta la tarjeta básica.',
    objective: 'Reescribe la consulta para proyectar solo <code>nombre_corto, posicion, media</code> de <code>jugadores</code> filtrando <code>WHERE equipo_id = 243</code>.'
  }),
  makeSelectRewrite({
    id: 2, sport: 'nba', diff: 'Básico', title: 'Evitar SELECT * en Roster NBA',
    table: 'jugadores_nba', tableCols: ['id', 'nombre', 'equipo', 'puntos_pp', 'altura_cm', 'salario'],
    badSql: 'SELECT * FROM jugadores_nba WHERE equipo = \'Lakers\';',
    reqCols: ['nombre', 'puntos_pp'], reqWhereRx: /WHERE\s+equipo\s*=\s*'Lakers'/i,
    reqWhereHint: "Filtra WHERE equipo = 'Lakers'.",
    solutionSql: "SELECT nombre, puntos_pp FROM jugadores_nba WHERE equipo = 'Lakers';",
    beforeMs: 380, afterMs: 11,
    narrative: 'El marcador en directo solo necesita nombre y promedio de puntos de los Lakers, no toda la ficha física y salarial.',
    objective: "Optimiza proyectando únicamente <code>nombre, puntos_pp</code> de <code>jugadores_nba</code> con <code>WHERE equipo = 'Lakers'</code>."
  }),
  makeSelectRewrite({
    id: 3, sport: 'f1', diff: 'Básico', title: 'Filtrar Telemetría en Servidor SQL',
    table: 'vueltas', tableCols: ['id', 'piloto_id', 'circuito', 'tiempo_ms', 'neumatico'],
    badSql: 'SELECT piloto_id, tiempo_ms FROM vueltas; -- luego se filtra Mónaco en Excel',
    reqCols: ['piloto_id', 'tiempo_ms'], reqWhereRx: /WHERE\s+circuito\s*=\s*'Monaco'/i,
    reqWhereHint: "Añade WHERE circuito = 'Monaco' directamente en SQL.",
    solutionSql: "SELECT piloto_id, tiempo_ms FROM vueltas WHERE circuito = 'Monaco';",
    beforeMs: 2150, afterMs: 32,
    narrative: 'El ingeniero de pista descargaba millones de vueltas de toda la temporada para filtrar Mónaco en una hoja de cálculo.',
    objective: "Trae solo <code>piloto_id, tiempo_ms</code> de <code>vueltas</code> filtrando en servidor con <code>WHERE circuito = 'Monaco'</code>."
  }),
  makeSelectRewrite({
    id: 4, sport: 'tenis', diff: 'Básico', title: 'Limitar Top 10 Ranking ATP',
    table: 'rankings_atp', tableCols: ['id', 'tenista', 'pais', 'puntos', 'semanas_num1'],
    badSql: 'SELECT * FROM rankings_atp ORDER BY puntos DESC;',
    reqCols: ['tenista', 'puntos'],
    extraCheck: (q) => q.limit === 10 && q.orderCols.includes('puntos')
      ? { passed: true }
      : { passed: false, feedback: 'Ordena por puntos DESC y añade LIMIT 10 para no transferir miles de jugadores.' },
    solutionSql: 'SELECT tenista, puntos FROM rankings_atp ORDER BY puntos DESC LIMIT 10;',
    beforeMs: 890, afterMs: 9,
    narrative: 'La portada web solo enseña el Top 10 ATP, pero la consulta devolvía 5.000 tenistas ordenados con todas sus columnas.',
    objective: 'Proyecta únicamente <code>tenista, puntos</code> de <code>rankings_atp</code> ordenados por <code>puntos DESC</code> con <code>LIMIT 10</code>.'
  }),
  makeSelectRewrite({
    id: 5, sport: 'futbol', diff: 'Medio', title: 'Ordenar OR antes de funcionCompleja()',
    table: 'partidos', tableCols: ['id', 'liga_id', 'equipo_local_id', 'goles_local', 'fecha_partido'],
    badSql: 'SELECT id, goles_local FROM partidos WHERE funcionCompleja() = 1 OR liga_id <> 999;',
    reqCols: ['id', 'goles_local'],
    extraCheck: (q) => {
      const idxCheap = q.where.search(/liga_id\s*(<>|!=)\s*999/i);
      const idxFunc = q.where.search(/funcionCompleja\s*\(\s*\)\s*=\s*1/i);
      if (idxCheap === -1 || idxFunc === -1) return { passed: false, feedback: 'Mantén ambas condiciones (liga_id <> 999 y funcionCompleja() = 1) unidas por OR.' };
      if (idxCheap > idxFunc) return { passed: false, feedback: 'Pon PRIMERO la condición barata/verdadera (liga_id <> 999) antes de OR funcionCompleja() = 1.' };
      return { passed: true };
    },
    solutionSql: 'SELECT id, goles_local FROM partidos WHERE liga_id <> 999 OR funcionCompleja() = 1;',
    beforeMs: 18400, afterMs: 15,
    narrative: 'Clásico del temario RA5: al evaluar primero funcionCompleja() en un OR, MariaDB pierde 1 segundo por fila innecesariamente.',
    objective: 'Reordena el <code>WHERE</code> poniendo primero <code>liga_id &lt;&gt; 999</code> antes de <code>OR funcionCompleja() = 1</code> (proyectando <code>id, goles_local</code> de <code>partidos</code>).'
  }),
  makeSelectRewrite({
    id: 6, sport: 'ciclismo', diff: 'Medio', title: 'Ordenar OR en Etapas de Montaña',
    table: 'etapas', tableCols: ['id', 'nombre', 'tipo', 'distancia_km'],
    badSql: "SELECT id, nombre FROM etapas WHERE calcularDesnivelComplejo() = 1 OR tipo = 'Montana';",
    reqCols: ['id', 'nombre'],
    extraCheck: (q) => {
      const i1 = q.where.search(/tipo\s*=\s*'Montana'/i);
      const i2 = q.where.search(/calcularDesnivelComplejo\s*\(\s*\)\s*=\s*1/i);
      if (i1 === -1 || i2 === -1 || i1 > i2) return { passed: false, feedback: "Pon primero tipo = 'Montana' antes de OR calcularDesnivelComplejo() = 1." };
      return { passed: true };
    },
    solutionSql: "SELECT id, nombre FROM etapas WHERE tipo = 'Montana' OR calcularDesnivelComplejo() = 1;",
    beforeMs: 9200, afterMs: 12,
    narrative: 'El cortocircuito lógico del OR evita ejecutar funciones costosas si la primera condición ya es verdadera.',
    objective: "Reescribe proyectando <code>id, nombre</code> de <code>etapas</code> con <code>WHERE tipo = 'Montana' OR calcularDesnivelComplejo() = 1</code>."
  }),
  makeSelectRewrite({
    id: 7, sport: 'futbol', diff: 'Medio', title: 'Consulta SARGable: Evitar YEAR(fecha)',
    table: 'partidos', tableCols: ['id', 'fecha_partido', 'goles_local', 'goles_visitante'],
    badSql: 'SELECT id, fecha_partido FROM partidos WHERE YEAR(fecha_partido) = 2025;',
    reqCols: ['id', 'fecha_partido'],
    extraCheck: (q) => {
      if (/\bYEAR\s*\(/i.test(q.where)) return { passed: false, feedback: 'Elimina YEAR(fecha_partido): aplicar funciones a la columna impide usar su índice.' };
      if (!/fecha_partido\s*(>=|BETWEEN)\s*'2025-01-01'/i.test(q.where)) return { passed: false, feedback: "Usa un rango directo SARGable: fecha_partido >= '2025-01-01' AND fecha_partido < '2026-01-01' (o BETWEEN)." };
      return { passed: true };
    },
    solutionSql: "SELECT id, fecha_partido FROM partidos WHERE fecha_partido >= '2025-01-01' AND fecha_partido < '2026-01-01';",
    beforeMs: 1450, afterMs: 19,
    narrative: 'Envolver una columna indexada con YEAR(fecha_partido) obliga a MariaDB a hacer Full Table Scan.',
    objective: "Reescribe sin usar <code>YEAR()</code>: selecciona <code>id, fecha_partido</code> de <code>partidos</code> filtrando el año 2025 mediante rango directo sobre <code>fecha_partido</code>."
  }),
  makeSelectRewrite({
    id: 8, sport: 'atletismo', diff: 'Medio', title: 'Evitar Comodín Inicial en LIKE',
    table: 'atletas', tableCols: ['id', 'nombre', 'pais', 'prueba'],
    badSql: "SELECT * FROM atletas WHERE nombre LIKE '%Bolt%';",
    reqCols: ['id', 'nombre'],
    extraCheck: (q) => {
      if (/LIKE\s+'%/i.test(q.where)) return { passed: false, feedback: "LIKE '%...' impide usar índices B-Tree. Usa prefijo: LIKE 'Usain%'." };
      if (!/LIKE\s+'Usain%'/i.test(q.where)) return { passed: false, feedback: "Filtra con WHERE nombre LIKE 'Usain%'." };
      return { passed: true };
    },
    solutionSql: "SELECT id, nombre FROM atletas WHERE nombre LIKE 'Usain%';",
    beforeMs: 1120, afterMs: 8,
    narrative: 'Un patrón LIKE con comodín al principio (%texto) invalida los índices B-Tree al no poder buscar por prefijo.',
    objective: "Optimiza proyectando <code>id, nombre</code> de <code>atletas</code> con búsqueda por prefijo <code>WHERE nombre LIKE 'Usain%'</code>."
  }),
  makeSelectRewrite({
    id: 9, sport: 'nba', diff: 'Medio', title: 'Consulta SARGable: Despejar Aritmética en WHERE',
    table: 'jugadores_nba', tableCols: ['id', 'nombre', 'edad', 'equipo'],
    badSql: 'SELECT * FROM jugadores_nba WHERE edad + 5 > 35;',
    reqCols: ['id', 'nombre', 'edad'],
    extraCheck: (q) => {
      if (/edad\s*\+/i.test(q.where)) return { passed: false, feedback: 'Despeja la operación: pon edad > 30 en lugar de edad + 5 > 35.' };
      if (!/edad\s*>\s*30\b/i.test(q.where)) return { passed: false, feedback: 'Usa el filtro despejado WHERE edad > 30.' };
      return { passed: true };
    },
    solutionSql: 'SELECT id, nombre, edad FROM jugadores_nba WHERE edad > 30;',
    beforeMs: 780, afterMs: 12,
    narrative: 'Operar aritméticamente sobre la columna (edad + 5 > 35) impide que el optimizador aproveche el índice sobre edad.',
    objective: 'Proyecta <code>id, nombre, edad</code> de <code>jugadores_nba</code> despejando el filtro a <code>WHERE edad &gt; 30</code>.'
  }),
  makeSelectRewrite({
    id: 10, sport: 'futbol', diff: 'Básico', title: 'Sustituir Cadena de OR por IN()',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'nacionalidad', 'media'],
    badSql: "SELECT * FROM jugadores WHERE nacionalidad = 'Spain' OR nacionalidad = 'France' OR nacionalidad = 'Brazil';",
    reqCols: ['nombre_corto', 'nacionalidad'],
    extraCheck: (q) => {
      if (/\bOR\b/i.test(q.where)) return { passed: false, feedback: 'Sustituye los múltiples OR por una cláusula IN (...).' };
      if (!/nacionalidad\s+IN\s*\(/i.test(q.where)) return { passed: false, feedback: "Usa WHERE nacionalidad IN ('Spain', 'France', 'Brazil')." };
      return { passed: true };
    },
    solutionSql: "SELECT nombre_corto, nacionalidad FROM jugadores WHERE nacionalidad IN ('Spain', 'France', 'Brazil');",
    beforeMs: 640, afterMs: 16,
    narrative: 'El operador IN() se ordena internamente mediante búsqueda binaria en MariaDB, siendo más limpio y eficiente que múltiples OR.',
    objective: "Selecciona <code>nombre_corto, nacionalidad</code> de <code>jugadores</code> usando <code>WHERE nacionalidad IN ('Spain', 'France', 'Brazil')</code>."
  }),
  makeViewExercise({
    id: 11, sport: 'futbol', diff: 'Medio', title: 'Sustituir Tabla Temporal por Vista (Goleadores)',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'equipo_id', 'media', 'posicion'],
    viewName: 'vista_estrellas_laliga',
    badSql: 'CREATE TEMPORARY TABLE tmp_estrellas AS SELECT * FROM jugadores WHERE media >= 85;',
    reqCols: ['id', 'nombre_corto', 'media'], whereRx: /media\s*>=\s*85\b/i,
    solutionSql: 'CREATE VIEW vista_estrellas_laliga AS SELECT id, nombre_corto, media FROM jugadores WHERE media >= 85;',
    narrative: 'El módulo de scouting creaba tablas temporales en cada petición, desperdiciando RAM y perdiendo índices.',
    objective: 'Reemplaza la tabla temporal creando la vista <code>vista_estrellas_laliga</code> con <code>id, nombre_corto, media</code> de <code>jugadores</code> donde <code>media &gt;= 85</code>.'
  }),
  makeViewExercise({
    id: 12, sport: 'f1', diff: 'Medio', title: 'Sustituir Tabla Temporal por Vista (Vueltas Rápidas)',
    table: 'vueltas', tableCols: ['id', 'piloto_id', 'circuito', 'tiempo_ms'],
    viewName: 'vista_vueltas_rapidas',
    badSql: 'CREATE TEMPORARY TABLE tmp_fast AS SELECT * FROM vueltas WHERE tiempo_ms < 80000;',
    reqCols: ['piloto_id', 'circuito', 'tiempo_ms'], whereRx: /tiempo_ms\s*<\s*80000\b/i,
    solutionSql: 'CREATE VIEW vista_vueltas_rapidas AS SELECT piloto_id, circuito, tiempo_ms FROM vueltas WHERE tiempo_ms < 80000;',
    narrative: 'Las tablas temporales en telemetría F1 bloquean memoria y carecen de índices para filtros posteriores.',
    objective: 'Crea la vista <code>vista_vueltas_rapidas</code> proyectando <code>piloto_id, circuito, tiempo_ms</code> de <code>vueltas</code> con <code>WHERE tiempo_ms &lt; 80000</code>.'
  }),
  makeViewExercise({
    id: 13, sport: 'nba', diff: 'Medio', title: 'Sustituir Tabla Temporal por Vista (Anotadores NBA)',
    table: 'boxscores', tableCols: ['id', 'jugador_id', 'temporada', 'puntos', 'rebotes'],
    viewName: 'vista_anotadores_30',
    badSql: 'CREATE TEMPORARY TABLE tmp_30pts AS SELECT * FROM boxscores WHERE puntos >= 30;',
    reqCols: ['jugador_id', 'temporada', 'puntos'], whereRx: /puntos\s*>=\s*30\b/i,
    solutionSql: 'CREATE VIEW vista_anotadores_30 AS SELECT jugador_id, temporada, puntos FROM boxscores WHERE puntos >= 30;',
    narrative: 'El panel estadístico NBA creaba tablas temporales por cada usuario conectado.',
    objective: 'Crea la vista <code>vista_anotadores_30</code> con <code>jugador_id, temporada, puntos</code> de <code>boxscores</code> donde <code>puntos &gt;= 30</code>.'
  }),
  makeViewExercise({
    id: 14, sport: 'tenis', diff: 'Medio', title: 'Sustituir Tabla Temporal por Vista (Grand Slams)',
    table: 'partidos_tenis', tableCols: ['id', 'ganador_id', 'torneo', 'superficie', 'duracion_min'],
    viewName: 'vista_tierra_batida',
    badSql: "CREATE TEMPORARY TABLE tmp_clay AS SELECT * FROM partidos_tenis WHERE superficie = 'Tierra';",
    reqCols: ['id', 'ganador_id', 'torneo'], whereRx: /superficie\s*=\s*'Tierra'/i,
    solutionSql: "CREATE VIEW vista_tierra_batida AS SELECT id, ganador_id, torneo FROM partidos_tenis WHERE superficie = 'Tierra';",
    narrative: 'Sustituye la tabla temporal de partidos en tierra batida por una vista ligera.',
    objective: "Crea la vista <code>vista_tierra_batida</code> proyectando <code>id, ganador_id, torneo</code> de <code>partidos_tenis</code> con <code>WHERE superficie = 'Tierra'</code>."
  }),
  makeUpdateNoCursor({
    id: 15, sport: 'futbol', diff: 'Difícil', title: 'Eliminar Cursor en Actualización de Primas',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'media', 'salario_eur'],
    badSql: '-- DECLARE cur CURSOR FOR SELECT id FROM jugadores WHERE media >= 88; LOOP UPDATE ... END LOOP;',
    setRx: /SET\s+salario_eur\s*=\s*salario_eur\s*\*\s*1\.10?/i, whereRx: /WHERE\s+media\s*>=\s*88\b/i,
    solutionSql: 'UPDATE jugadores SET salario_eur = salario_eur * 1.1 WHERE media >= 88;',
    narrative: 'Un procedimiento almacenado recorría toda la plantilla con un CURSOR fila a fila para subir el sueldo un 10% a las estrellas.',
    objective: 'Sustituye el cursor por un único <code>UPDATE jugadores SET salario_eur = salario_eur * 1.1 WHERE media &gt;= 88;</code>.'
  }),
  makeUpdateNoCursor({
    id: 16, sport: 'nba', diff: 'Difícil', title: 'Eliminar Cursor en Renovación de Contratos NBA',
    table: 'jugadores_nba', tableCols: ['id', 'nombre', 'puntos_pp', 'salario'],
    badSql: '-- CURSOR bucle fila a fila para sumar 500000 al salario si puntos_pp >= 25',
    setRx: /SET\s+salario\s*=\s*salario\s*\+\s*500000\b/i, whereRx: /WHERE\s+puntos_pp\s*>=\s*25\b/i,
    solutionSql: 'UPDATE jugadores_nba SET salario = salario + 500000 WHERE puntos_pp >= 25;',
    narrative: 'Regla RA5: los cursores en BBDD están mal optimizados; sustitúyelos siempre por operaciones en conjunto.',
    objective: 'Reemplaza el cursor con un solo <code>UPDATE jugadores_nba SET salario = salario + 500000 WHERE puntos_pp &gt;= 25;</code>.'
  }),
  makeSelectRewrite({
    id: 17, sport: 'ciclismo', diff: 'Básico', title: 'Evitar SELECT * y Filtrar Equipo Ciclista',
    table: 'ciclistas', tableCols: ['id', 'nombre', 'equipo_id', 'vatios_kg', 'edad'],
    badSql: 'SELECT * FROM ciclistas;',
    reqCols: ['nombre', 'vatios_kg'], reqWhereRx: /WHERE\s+equipo_id\s*=\s*7\b/i,
    reqWhereHint: 'Filtra WHERE equipo_id = 7 y proyecta solo nombre, vatios_kg.',
    solutionSql: 'SELECT nombre, vatios_kg FROM ciclistas WHERE equipo_id = 7;',
    beforeMs: 530, afterMs: 10,
    narrative: 'La app del director deportivo solo muestra nombre y relación vatios/kg de su escuadra (equipo_id = 7).',
    objective: 'Optimiza seleccionando solo <code>nombre, vatios_kg</code> de <code>ciclistas</code> con <code>WHERE equipo_id = 7</code>.'
  }),
  makeSelectRewrite({
    id: 18, sport: 'atletismo', diff: 'Básico', title: 'Evitar SELECT * y Limitar Top 5 Marcas',
    table: 'marcas', tableCols: ['id', 'atleta_id', 'prueba', 'tiempo_seg', 'viento'],
    badSql: "SELECT * FROM marcas WHERE prueba = '100m' ORDER BY tiempo_seg ASC;",
    reqCols: ['atleta_id', 'tiempo_seg'], reqWhereRx: /WHERE\s+prueba\s*=\s*'100m'/i,
    extraCheck: (q) => q.limit === 5 && q.orderCols.includes('tiempo_seg')
      ? { passed: true }
      : { passed: false, feedback: 'Ordena por tiempo_seg ASC y añade LIMIT 5.' },
    solutionSql: "SELECT atleta_id, tiempo_seg FROM marcas WHERE prueba = '100m' ORDER BY tiempo_seg ASC LIMIT 5;",
    beforeMs: 970, afterMs: 11,
    narrative: 'El podio histórico solo muestra los 5 mejores tiempos de 100m lisos.',
    objective: "Selecciona solo <code>atleta_id, tiempo_seg</code> de <code>marcas</code> donde <code>prueba = '100m'</code>, ordenado por <code>tiempo_seg ASC</code> con <code>LIMIT 5</code>."
  }),
  makeSelectRewrite({
    id: 19, sport: 'f1', diff: 'Medio', title: 'Consulta SARGable en Sensores F1 (Sin DATE())',
    table: 'telemetria_sensores', tableCols: ['id', 'piloto_id', 'timestamp_dato', 'temp_frenos'],
    badSql: "SELECT * FROM telemetria_sensores WHERE DATE(timestamp_dato) = '2026-03-01';",
    reqCols: ['piloto_id', 'temp_frenos'],
    extraCheck: (q) => {
      if (/\bDATE\s*\(/i.test(q.where)) return { passed: false, feedback: 'Elimina DATE(timestamp_dato) para poder aprovechar el índice temporal.' };
      if (!/timestamp_dato\s*(>=|BETWEEN)\s*'2026-03-01/i.test(q.where)) return { passed: false, feedback: "Filtra con rango directo sobre timestamp_dato >= '2026-03-01 00:00:00' AND timestamp_dato < '2026-03-02 00:00:00'." };
      return { passed: true };
    },
    solutionSql: "SELECT piloto_id, temp_frenos FROM telemetria_sensores WHERE timestamp_dato >= '2026-03-01 00:00:00' AND timestamp_dato < '2026-03-02 00:00:00';",
    beforeMs: 4200, afterMs: 24,
    narrative: 'Millones de muestras de sensores de frenos hacían Full Table Scan por usar DATE(timestamp_dato).',
    objective: "Proyecta <code>piloto_id, temp_frenos</code> de <code>telemetria_sensores</code> filtrando el día <code>2026-03-01</code> sin funciones sobre <code>timestamp_dato</code>."
  }),
  makeSelectRewrite({
    id: 20, sport: 'tenis', diff: 'Medio', title: 'Eliminar DISTINCT Innecesario sobre Clave Única',
    table: 'tenistas', tableCols: ['id', 'nombre', 'pais', 'ranking'],
    badSql: 'SELECT DISTINCT id, nombre FROM tenistas WHERE ranking <= 50;',
    reqCols: ['id', 'nombre'], reqWhereRx: /WHERE\s+ranking\s*<=\s*50\b/i,
    extraCheck: (q) => q.distinct
      ? { passed: false, feedback: 'Elimina DISTINCT: al incluir la clave primaria id ya no puede haber duplicados y DISTINCT fuerza ordenación extra.' }
      : { passed: true },
    solutionSql: 'SELECT id, nombre FROM tenistas WHERE ranking <= 50;',
    beforeMs: 480, afterMs: 8,
    narrative: 'Usar DISTINCT cuando ya proyectas la Primary Key obliga al motor a ordenar o construir tablas hash inútiles.',
    objective: 'Reescribe eliminando <code>DISTINCT</code>: selecciona <code>id, nombre</code> de <code>tenistas</code> con <code>WHERE ranking &lt;= 50</code>.'
  }),

  // ─── CATEGORÍA 2: DISEÑO DE ÍNDICES Y PRIMARY KEYS (E021–E040) ─────────
  makePkExercise({
    id: 21, sport: 'futbol', diff: 'Básico', title: 'Clustered Index (PK) en Tabla Fichajes',
    table: 'fichajes', tableCols: ['fichaje_id', 'jugador_id', 'club_origen', 'club_destino', 'importe_eur'],
    pkCols: ['fichaje_id'], solutionSql: 'ALTER TABLE fichajes ADD PRIMARY KEY (fichaje_id);',
    narrative: 'La tabla fichajes fue importada desde CSV sin Primary Key, dejando los datos sin índice Clustered en InnoDB.',
    objective: 'Añade la clave primaria (Clustered Index) sobre <code>fichaje_id</code> en la tabla <code>fichajes</code>.'
  }),
  makePkExercise({
    id: 22, sport: 'f1', diff: 'Básico', title: 'Clustered Index (PK) en Tabla Paradas Box',
    table: 'pitstops', tableCols: ['pitstop_id', 'carrera_id', 'piloto_id', 'duracion_ms'],
    pkCols: ['pitstop_id'], solutionSql: 'ALTER TABLE pitstops ADD PRIMARY KEY (pitstop_id);',
    narrative: 'Sin PK, InnoDB crea un row-id oculto y las búsquedas por pitstop_id hacen escaneo completo.',
    objective: 'Añade <code>PRIMARY KEY (pitstop_id)</code> en la tabla <code>pitstops</code>.'
  }),
  makePkExercise({
    id: 23, sport: 'nba', diff: 'Medio', title: 'PK Compuesta en Participaciones NBA',
    table: 'participaciones', tableCols: ['partido_id', 'jugador_id', 'minutos', 'puntos'],
    pkCols: ['partido_id', 'jugador_id'], solutionSql: 'ALTER TABLE participaciones ADD PRIMARY KEY (partido_id, jugador_id);',
    narrative: 'En una tabla intermedia N:M, la clave primaria compuesta actúa como Clustered Index ordenado por partido y jugador.',
    objective: 'Añade la <code>PRIMARY KEY (partido_id, jugador_id)</code> en <code>participaciones</code>.'
  }),
  makePkExercise({
    id: 24, sport: 'ciclismo', diff: 'Básico', title: 'Clustered Index (PK) en Tiempos de Etapa',
    table: 'tiempos_etapa', tableCols: ['registro_id', 'etapa_id', 'ciclista_id', 'segundos'],
    pkCols: ['registro_id'], solutionSql: 'ALTER TABLE tiempos_etapa ADD PRIMARY KEY (registro_id);',
    narrative: 'La tabla de cronometraje oficial llegó sin clave primaria, disparando el I/O en cada clasificación.',
    objective: 'Configura el Clustered Index añadiendo <code>PRIMARY KEY (registro_id)</code> en <code>tiempos_etapa</code>.'
  }),
  makeCreateIndexExercise({
    id: 25, sport: 'futbol', diff: 'Básico', title: 'Índice Non-Clustered en equipo_id (JOIN)',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'equipo_id', 'media', 'nacionalidad'],
    reqCols: ['equipo_id'],
    badSql: 'SELECT j.nombre_corto, e.nombre FROM jugadores j JOIN equipos e ON j.equipo_id = e.id;',
    solutionSql: 'CREATE INDEX idx_jugadores_equipo ON jugadores(equipo_id);',
    narrative: 'Diapositiva clave de RA5: asegúrate siempre de indexar las columnas que participan en los ON de tus JOIN.',
    objective: 'Crea un índice Non-Clustered sobre <code>jugadores(equipo_id)</code> para acelerar el JOIN con <code>equipos</code>.'
  }),
  makeCreateIndexExercise({
    id: 26, sport: 'futbol', diff: 'Básico', title: 'Índice Non-Clustered por Nacionalidad',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'nacionalidad', 'edad', 'media'],
    reqCols: ['nacionalidad'],
    badSql: "SELECT nombre_corto, media FROM jugadores WHERE nacionalidad = 'Spain';",
    solutionSql: 'CREATE INDEX idx_jugadores_nac ON jugadores(nacionalidad);',
    narrative: 'El seleccionador filtra constantemente por nacionalidad y la tabla sufre Full Table Scan.',
    objective: 'Crea un índice sobre <code>jugadores(nacionalidad)</code>.'
  }),
  makeCreateIndexExercise({
    id: 27, sport: 'futbol', diff: 'Básico', title: 'Índice en Fecha de Partidos',
    table: 'partidos', tableCols: ['id', 'liga_id', 'equipo_local_id', 'equipo_visitante_id', 'fecha_partido'],
    reqCols: ['fecha_partido'],
    badSql: "SELECT id, equipo_local_id FROM partidos WHERE fecha_partido >= '2026-01-01';",
    solutionSql: 'CREATE INDEX idx_partidos_fecha ON partidos(fecha_partido);',
    narrative: 'Las consultas del calendario por rango de fechas recorren todo el histórico desde 1990.',
    objective: 'Crea un índice sobre <code>partidos(fecha_partido)</code>.'
  }),
  makeCreateIndexExercise({
    id: 28, sport: 'nba', diff: 'Básico', title: 'Índice en Franquicia NBA',
    table: 'jugadores_nba', tableCols: ['id', 'nombre', 'franquicia_id', 'puntos_pp', 'salario'],
    reqCols: ['franquicia_id'],
    badSql: 'SELECT nombre, puntos_pp FROM jugadores_nba WHERE franquicia_id = 14;',
    solutionSql: 'CREATE INDEX idx_nba_franquicia ON jugadores_nba(franquicia_id);',
    narrative: 'Cada página de franquicia en la web de la NBA provoca un escaneo completo de todos los jugadores.',
    objective: 'Crea un índice sobre <code>jugadores_nba(franquicia_id)</code>.'
  }),
  makeCreateIndexExercise({
    id: 29, sport: 'f1', diff: 'Básico', title: 'Índice en Piloto de Telemetría F1',
    table: 'vueltas', tableCols: ['id', 'piloto_id', 'carrera_id', 'tiempo_ms', 'sector1_ms'],
    reqCols: ['piloto_id'],
    badSql: 'SELECT carrera_id, tiempo_ms FROM vueltas WHERE piloto_id = 14;',
    solutionSql: 'CREATE INDEX idx_vueltas_piloto ON vueltas(piloto_id);',
    narrative: 'Consultar todas las vueltas de Fernando Alonso tarda 2,4 segundos sin índice en piloto_id.',
    objective: 'Crea un índice sobre <code>vueltas(piloto_id)</code>.'
  }),
  makeCreateIndexExercise({
    id: 30, sport: 'tenis', diff: 'Básico', title: 'Índice en Clave Foránea torneo_id',
    table: 'partidos_tenis', tableCols: ['id', 'torneo_id', 'ganador_id', 'perdedor_id', 'ronda'],
    reqCols: ['torneo_id'],
    badSql: 'SELECT p.id, t.nombre FROM partidos_tenis p JOIN torneos t ON p.torneo_id = t.id;',
    solutionSql: 'CREATE INDEX idx_ptenis_torneo ON partidos_tenis(torneo_id);',
    narrative: 'El JOIN entre partidos_tenis y torneos carece de índice en la columna del ON.',
    objective: 'Crea un índice sobre <code>partidos_tenis(torneo_id)</code>.'
  }),
  makeCreateIndexExercise({
    id: 31, sport: 'futbol', diff: 'Medio', title: 'Índice Compuesto (Igualdad + Rango)',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'equipo_id', 'media', 'edad'],
    reqCols: ['equipo_id', 'media'], exact: true,
    badSql: 'SELECT nombre_corto, media FROM jugadores WHERE equipo_id = 241 AND media >= 80;',
    solutionSql: 'CREATE INDEX idx_jug_equipo_media ON jugadores(equipo_id, media);',
    narrative: 'Regla de oro de índices compuestos: la columna filtrada por igualdad (=) va PRIMERO y la de rango (>=) va SEGUNDA.',
    objective: 'Crea un índice compuesto en el orden óptimo <code>jugadores(equipo_id, media)</code>.'
  }),
  makeCreateIndexExercise({
    id: 32, sport: 'nba', diff: 'Medio', title: 'Índice Compuesto (Temporada + Puntos)',
    table: 'boxscores', tableCols: ['id', 'jugador_id', 'temporada', 'puntos', 'asistencias'],
    reqCols: ['temporada', 'puntos'], exact: true,
    badSql: 'SELECT jugador_id, puntos FROM boxscores WHERE temporada = 2026 AND puntos > 35;',
    solutionSql: 'CREATE INDEX idx_box_temp_pts ON boxscores(temporada, puntos);',
    narrative: 'Filtramos por temporada exacta y rango de puntos. El orden de las columnas en el índice determina si se aprovecha completo.',
    objective: 'Crea el índice compuesto <code>boxscores(temporada, puntos)</code>.'
  }),
  makeCreateIndexExercise({
    id: 33, sport: 'f1', diff: 'Medio', title: 'Índice Compuesto en Carrera y Piloto',
    table: 'vueltas', tableCols: ['id', 'carrera_id', 'piloto_id', 'numero_vuelta', 'tiempo_ms'],
    reqCols: ['carrera_id', 'piloto_id', 'numero_vuelta'], exact: true,
    badSql: 'SELECT tiempo_ms FROM vueltas WHERE carrera_id = 5 AND piloto_id = 55 AND numero_vuelta >= 20;',
    solutionSql: 'CREATE INDEX idx_vueltas_cpn ON vueltas(carrera_id, piloto_id, numero_vuelta);',
    narrative: 'Dos filtros por igualdad seguidos de un rango sobre numero_vuelta requieren un índice compuesto de 3 columnas en orden.',
    objective: 'Crea el índice compuesto <code>vueltas(carrera_id, piloto_id, numero_vuelta)</code>.'
  }),
  makeCreateIndexExercise({
    id: 34, sport: 'futbol', diff: 'Difícil', title: 'Covering Index (Using index sin leer tabla)',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'posicion', 'media', 'salario_eur'],
    reqCols: ['posicion', 'media', 'nombre_corto'], exact: true,
    badSql: "SELECT nombre_corto, media FROM jugadores WHERE posicion = 'ST' AND media >= 82;",
    solutionSql: 'CREATE INDEX idx_cov_pos_media_nom ON jugadores(posicion, media, nombre_corto);',
    narrative: 'Un Covering Index incluye también las columnas del SELECT para que MariaDB responda directamente desde el índice sin acceder a la tabla.',
    objective: 'Crea un Covering Index exacto sobre <code>jugadores(posicion, media, nombre_corto)</code>.'
  }),
  makeCreateIndexExercise({
    id: 35, sport: 'tenis', diff: 'Difícil', title: 'Covering Index para Rankings ATP',
    table: 'rankings_atp', tableCols: ['id', 'pais', 'puntos', 'tenista', 'edad'],
    reqCols: ['pais', 'puntos', 'tenista'], exact: true,
    badSql: "SELECT tenista, puntos FROM rankings_atp WHERE pais = 'Spain' ORDER BY puntos DESC;",
    solutionSql: 'CREATE INDEX idx_cov_pais_pts_ten ON rankings_atp(pais, puntos, tenista);',
    narrative: 'Incluyendo tenista al final del índice compuesto (pais, puntos), la consulta se resuelve 100% en memoria de índice.',
    objective: 'Crea el Covering Index sobre <code>rankings_atp(pais, puntos, tenista)</code>.'
  }),
  makeCreateIndexExercise({
    id: 36, sport: 'futbol', diff: 'Medio', title: 'Índice UNIQUE sobre Licencia Federativa',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'codigo_fifa', 'equipo_id'],
    reqCols: ['codigo_fifa'], unique: true,
    badSql: "SELECT nombre_corto FROM jugadores WHERE codigo_fifa = 'FIFA-252371';",
    solutionSql: 'CREATE UNIQUE INDEX idx_jug_codigo_fifa ON jugadores(codigo_fifa);',
    narrative: 'Cada jugador posee un codigo_fifa irrepetible. Un índice UNIQUE garantiza unicidad y consigue búsquedas tipo const.',
    objective: 'Crea un índice <code>UNIQUE</code> sobre <code>jugadores(codigo_fifa)</code>.'
  }),
  makeCreateIndexExercise({
    id: 37, sport: 'atletismo', diff: 'Medio', title: 'Índice UNIQUE sobre Dorsal Olímpico',
    table: 'atletas', tableCols: ['id', 'nombre', 'dorsal_olimpico', 'pais'],
    reqCols: ['dorsal_olimpico'], unique: true,
    badSql: "SELECT nombre FROM atletas WHERE dorsal_olimpico = 'ESP-402';",
    solutionSql: 'CREATE UNIQUE INDEX idx_atleta_dorsal ON atletas(dorsal_olimpico);',
    narrative: 'El dorsal olímpico identifica inequívocamente a cada atleta y se busca en cada control de meta.',
    objective: 'Crea un índice <code>UNIQUE</code> sobre <code>atletas(dorsal_olimpico)</code>.'
  }),
  makeCreateIndexExercise({
    id: 38, sport: 'ciclismo', diff: 'Medio', title: 'Índice Compuesto para Clasificación por Etapa',
    table: 'tiempos_etapa', tableCols: ['id', 'etapa_id', 'segundos', 'ciclista_id'],
    reqCols: ['etapa_id', 'segundos'], exact: true,
    badSql: 'SELECT ciclista_id, segundos FROM tiempos_etapa WHERE etapa_id = 14 ORDER BY segundos ASC;',
    solutionSql: 'CREATE INDEX idx_etapa_seg ON tiempos_etapa(etapa_id, segundos);',
    narrative: 'Un índice (etapa_id, segundos) filtra la etapa y entrega las filas ya ordenadas por tiempo.',
    objective: 'Crea el índice compuesto <code>tiempos_etapa(etapa_id, segundos)</code>.'
  }),
  makeCreateIndexExercise({
    id: 39, sport: 'futbol', diff: 'Medio', title: 'Índice en Clave Foránea equipo_visitante_id',
    table: 'partidos', tableCols: ['id', 'liga_id', 'equipo_local_id', 'equipo_visitante_id', 'goles_visitante'],
    reqCols: ['equipo_visitante_id'],
    initialIndexes: [{ name: 'idx_local', columns: ['equipo_local_id'], unique: false }],
    badSql: 'SELECT p.id, e.nombre FROM partidos p JOIN equipos e ON p.equipo_visitante_id = e.id;',
    solutionSql: 'CREATE INDEX idx_partidos_visitante ON partidos(equipo_visitante_id);',
    narrative: 'equipo_local_id ya estaba indexado, pero el JOIN por equipo_visitante_id sigue bloqueando el servidor.',
    objective: 'Crea un índice sobre <code>partidos(equipo_visitante_id)</code>.'
  }),
  makeCreateIndexExercise({
    id: 40, sport: 'atletismo', diff: 'Medio', title: 'Índice Compuesto (Prueba + Marca)',
    table: 'marcas', tableCols: ['id', 'atleta_id', 'prueba', 'tiempo_seg', 'fecha'],
    reqCols: ['prueba', 'tiempo_seg'], exact: true,
    badSql: "SELECT atleta_id, tiempo_seg FROM marcas WHERE prueba = 'Maraton' ORDER BY tiempo_seg ASC;",
    solutionSql: 'CREATE INDEX idx_marcas_prueba_tiempo ON marcas(prueba, tiempo_seg);',
    narrative: 'Indexar primero la prueba (igualdad) y luego el tiempo permite calcular récords al instante.',
    objective: 'Crea el índice compuesto <code>marcas(prueba, tiempo_seg)</code>.'
  }),

  // ─── CATEGORÍA 3: EXPLAIN Y LIMPIEZA DE ÍNDICES (E041–E060) ────────────
  makeCreateIndexExercise({
    id: 41, category: 'explain_clean', sport: 'futbol', diff: 'Básico', title: 'EXPLAIN: Eliminar type=ALL en Posición',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'posicion', 'media'],
    reqCols: ['posicion'], needExplain: true,
    badSql: "EXPLAIN SELECT nombre_corto, media FROM jugadores WHERE posicion = 'GK';",
    solutionSql: 'CREATE INDEX idx_jug_pos ON jugadores(posicion);',
    narrative: 'Al ejecutar EXPLAIN ves type=ALL y 250.000 filas escaneadas. Crea el índice que convierta el plan a type=ref.',
    objective: "Comprueba con <code>EXPLAIN</code> la consulta lenta y crea un índice sobre <code>jugadores(posicion)</code> para eliminar el Full Table Scan."
  }),
  makeCreateIndexExercise({
    id: 42, category: 'explain_clean', sport: 'futbol', diff: 'Medio', title: 'EXPLAIN: Eliminar Using filesort en Valor',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'equipo_id', 'valor_eur'],
    reqCols: ['equipo_id', 'valor_eur'], exact: true, needExplain: true,
    badSql: 'EXPLAIN SELECT nombre_corto, valor_eur FROM jugadores WHERE equipo_id = 240 ORDER BY valor_eur DESC;',
    solutionSql: 'CREATE INDEX idx_jug_eq_valor ON jugadores(equipo_id, valor_eur);',
    narrative: 'EXPLAIN avisa de Extra: Using filesort porque MariaDB tiene que ordenar en memoria/disco tras filtrar.',
    objective: 'Crea el índice compuesto <code>jugadores(equipo_id, valor_eur)</code> para eliminar <code>Using filesort</code>.'
  }),
  makeCreateIndexExercise({
    id: 43, category: 'explain_clean', sport: 'nba', diff: 'Medio', title: 'EXPLAIN: Eliminar Using filesort en Asistencias',
    table: 'boxscores', tableCols: ['id', 'jugador_id', 'temporada', 'asistencias'],
    reqCols: ['temporada', 'asistencias'], exact: true, needExplain: true,
    badSql: 'EXPLAIN SELECT jugador_id, asistencias FROM boxscores WHERE temporada = 2026 ORDER BY asistencias DESC;',
    solutionSql: 'CREATE INDEX idx_box_temp_ast ON boxscores(temporada, asistencias);',
    narrative: 'El ranking de asistentes NBA provoca Using filesort en cada recarga de página.',
    objective: 'Crea el índice <code>boxscores(temporada, asistencias)</code> y verifica con <code>EXPLAIN</code> que desaparece el filesort.'
  }),
  makeCreateIndexExercise({
    id: 44, category: 'explain_clean', sport: 'f1', diff: 'Medio', title: 'EXPLAIN: Optimizar GROUP BY sin Using temporary',
    table: 'vueltas', tableCols: ['id', 'escuderia_id', 'piloto_id', 'tiempo_ms'],
    reqCols: ['escuderia_id'], needExplain: true,
    badSql: 'EXPLAIN SELECT escuderia_id, MIN(tiempo_ms) FROM vueltas GROUP BY escuderia_id;',
    solutionSql: 'CREATE INDEX idx_vueltas_escuderia ON vueltas(escuderia_id);',
    narrative: 'Agrupar por escuderia_id sin índice obliga al motor a crear tablas temporales internas.',
    objective: 'Crea un índice sobre <code>vueltas(escuderia_id)</code> para acelerar el <code>GROUP BY</code>.'
  }),
  makeCreateIndexExercise({
    id: 45, category: 'explain_clean', sport: 'tenis', diff: 'Básico', title: 'EXPLAIN: Eliminar Table Scan en Superficie',
    table: 'partidos_tenis', tableCols: ['id', 'torneo_id', 'superficie', 'duracion_min'],
    reqCols: ['superficie'], needExplain: true,
    badSql: "EXPLAIN SELECT id, duracion_min FROM partidos_tenis WHERE superficie = 'Hierba';",
    solutionSql: 'CREATE INDEX idx_ptenis_superficie ON partidos_tenis(superficie);',
    narrative: 'Las estadísticas de Wimbledon (Hierba) escanean el 100% de la tabla partidos_tenis.',
    objective: 'Crea un índice sobre <code>partidos_tenis(superficie)</code> para pasar de <code>ALL</code> a <code>ref</code>.'
  }),
  makeDropIndexExercise({
    id: 46, sport: 'futbol', diff: 'Básico', title: 'Eliminar Índice Duplicado en Jugadores',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'equipo_id', 'media'],
    initialIndexes: [
      { name: 'idx_equipo', columns: ['equipo_id'], unique: false },
      { name: 'idx_equipo_copia', columns: ['equipo_id'], unique: false }
    ],
    dropIndexNames: ['idx_equipo_copia'], keepIndexNames: ['idx_equipo'],
    badSql: 'SHOW INDEX FROM jugadores; -- Hay dos índices idénticos sobre equipo_id',
    solutionSql: 'DROP INDEX idx_equipo_copia ON jugadores;',
    narrative: 'Dos desarrolladores crearon el mismo índice sobre equipo_id. Cada UPDATE en jugadores paga doble penalización.',
    objective: 'Inspecciona con <code>SHOW INDEX FROM jugadores;</code> y elimina el índice duplicado <code>idx_equipo_copia</code>.'
  }),
  makeDropIndexExercise({
    id: 47, sport: 'nba', diff: 'Medio', title: 'Purgar Índice Redundante por Prefijo Izquierdo',
    table: 'boxscores', tableCols: ['id', 'temporada', 'jugador_id', 'puntos'],
    initialIndexes: [
      { name: 'idx_temp_solo', columns: ['temporada'], unique: false },
      { name: 'idx_temp_jugador', columns: ['temporada', 'jugador_id'], unique: false }
    ],
    dropIndexNames: ['idx_temp_solo'], keepIndexNames: ['idx_temp_jugador'],
    badSql: 'SHOW INDEX FROM boxscores; -- idx_temp_solo es redundante frente a idx_temp_jugador',
    solutionSql: 'DROP INDEX idx_temp_solo ON boxscores;',
    narrative: 'Como idx_temp_jugador empieza por temporada, ya cubre las búsquedas por temporada; idx_temp_solo solo ralentiza inserciones.',
    objective: 'Elimina el índice redundante <code>idx_temp_solo</code> en <code>boxscores</code> manteniendo <code>idx_temp_jugador</code>.'
  }),
  makeDropIndexExercise({
    id: 48, sport: 'f1', diff: 'Medio', title: 'No Abusar de Índices en Tabla de Alta Escritura',
    table: 'telemetria_sensores', tableCols: ['id', 'piloto_id', 'temp_frenos', 'presion_neumatico', 'humedad'],
    initialIndexes: [
      { name: 'idx_piloto', columns: ['piloto_id'], unique: false },
      { name: 'idx_humedad_inutil', columns: ['humedad'], unique: false },
      { name: 'idx_presion_inutil', columns: ['presion_neumatico'], unique: false }
    ],
    dropIndexNames: ['idx_humedad_inutil', 'idx_presion_inutil'], keepIndexNames: ['idx_piloto'],
    badSql: 'SHOW INDEX FROM telemetria_sensores; -- 10.000 INSERT/seg frenados por índices sin uso',
    solutionSql: 'DROP INDEX idx_humedad_inutil ON telemetria_sensores;\nDROP INDEX idx_presion_inutil ON telemetria_sensores;',
    narrative: 'Los sensores F1 insertan miles de filas por segundo y los índices inútiles están colapsando los INSERT.',
    objective: 'Elimina <code>idx_humedad_inutil</code> e <code>idx_presion_inutil</code> en <code>telemetria_sensores</code> conservando <code>idx_piloto</code>.'
  }),
  makeDropIndexExercise({
    id: 49, sport: 'futbol', diff: 'Medio', title: 'Borrar Índice sobre Columna de Baja Cardinalidad',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'pie_preferido', 'equipo_id'],
    initialIndexes: [
      { name: 'idx_pie_preferido', columns: ['pie_preferido'], unique: false },
      { name: 'idx_equipo', columns: ['equipo_id'], unique: false }
    ],
    dropIndexNames: ['idx_pie_preferido'], keepIndexNames: ['idx_equipo'],
    badSql: 'SHOW INDEX FROM jugadores; -- pie_preferido solo tiene 2 valores (Left/Right)',
    solutionSql: 'DROP INDEX idx_pie_preferido ON jugadores;',
    narrative: 'Un índice sobre una columna booleana o con 2 valores (Left/Right) tiene baja selectividad y apenas se usa.',
    objective: 'Elimina el índice <code>idx_pie_preferido</code> en <code>jugadores</code> manteniendo <code>idx_equipo</code>.'
  }),
  makeDropIndexExercise({
    id: 50, sport: 'ciclismo', diff: 'Básico', title: 'Limpiar Índice Redundante en Ciclistas',
    table: 'ciclistas', tableCols: ['id', 'nombre', 'equipo_id', 'pais'],
    initialIndexes: [
      { name: 'idx_eq_pais', columns: ['equipo_id', 'pais'], unique: false },
      { name: 'idx_eq_viejo', columns: ['equipo_id'], unique: false }
    ],
    dropIndexNames: ['idx_eq_viejo'], keepIndexNames: ['idx_eq_pais'],
    badSql: 'SHOW INDEX FROM ciclistas;',
    solutionSql: 'DROP INDEX idx_eq_viejo ON ciclistas;',
    narrative: 'idx_eq_pais ya cubre las consultas que filtran solo por equipo_id gracias a la regla del prefijo izquierdo.',
    objective: 'Elimina <code>idx_eq_viejo</code> de la tabla <code>ciclistas</code>.'
  }),
  makeCreateIndexExercise({
    id: 51, category: 'explain_clean', sport: 'futbol', diff: 'Medio', title: 'EXPLAIN: Acelerar Consulta de Cláusulas',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'release_clause_eur', 'edad'],
    reqCols: ['release_clause_eur'], needExplain: true,
    badSql: 'EXPLAIN SELECT nombre_corto, release_clause_eur FROM jugadores WHERE release_clause_eur <= 30000000;',
    solutionSql: 'CREATE INDEX idx_jug_clausula ON jugadores(release_clause_eur);',
    narrative: 'En el cierre de mercado, los clubes buscan gangas por cláusula de rescisión y la consulta hace Full Scan.',
    objective: 'Crea el índice sobre <code>jugadores(release_clause_eur)</code> para pasar el <code>EXPLAIN</code> a <code>range</code>.'
  }),
  makeCreateIndexExercise({
    id: 52, category: 'explain_clean', sport: 'atletismo', diff: 'Medio', title: 'EXPLAIN: Optimizar Sesiones GPS por Atleta y Fecha',
    table: 'sesiones_gps', tableCols: ['id', 'atleta_id', 'fecha', 'distancia_km'],
    reqCols: ['atleta_id', 'fecha'], exact: true, needExplain: true,
    badSql: "EXPLAIN SELECT fecha, distancia_km FROM sesiones_gps WHERE atleta_id = 12 AND fecha >= '2026-01-01' ORDER BY fecha;",
    solutionSql: 'CREATE INDEX idx_gps_atleta_fecha ON sesiones_gps(atleta_id, fecha);',
    narrative: 'EXPLAIN muestra type=ALL y Using filesort al consultar el historial GPS de un corredor.',
    objective: 'Crea el índice compuesto <code>sesiones_gps(atleta_id, fecha)</code> para eliminar tanto el Full Scan como el filesort.'
  }),
  makeCreateIndexExercise({
    id: 53, category: 'explain_clean', sport: 'tenis', diff: 'Difícil', title: 'EXPLAIN: Índice para JOIN + Filtro de Ronda',
    table: 'partidos_tenis', tableCols: ['id', 'torneo_id', 'ronda', 'ganador_id'],
    reqCols: ['torneo_id', 'ronda'], exact: true, needExplain: true,
    badSql: "EXPLAIN SELECT ganador_id FROM partidos_tenis WHERE torneo_id = 3 AND ronda = 'Final';",
    solutionSql: 'CREATE INDEX idx_ptenis_torneo_ronda ON partidos_tenis(torneo_id, ronda);',
    narrative: 'Filtrar las finales de un Grand Slam concreto recorre todos los partidos históricos desde 1970.',
    objective: 'Crea el índice compuesto <code>partidos_tenis(torneo_id, ronda)</code>.'
  }),
  makeDropIndexExercise({
    id: 54, sport: 'tenis', diff: 'Medio', title: 'Eliminar Índice Duplicado de PK',
    table: 'tenistas', tableCols: ['id', 'nombre', 'pais', 'ranking'],
    initialIndexes: [
      { name: 'idx_id_duplicado', columns: ['id'], unique: false },
      { name: 'idx_ranking', columns: ['ranking'], unique: false }
    ],
    dropIndexNames: ['idx_id_duplicado'], keepIndexNames: ['idx_ranking'],
    badSql: 'SHOW INDEX FROM tenistas; -- id ya es PRIMARY KEY (Clustered)',
    solutionSql: 'DROP INDEX idx_id_duplicado ON tenistas;',
    narrative: 'Crear un índice manual sobre una columna que ya es PRIMARY KEY es un desperdicio clásico de memoria y disco.',
    objective: 'Elimina el índice redundante <code>idx_id_duplicado</code> en <code>tenistas</code> (ya cubierto por <code>PRIMARY</code>).'
  }),
  makeCreateIndexExercise({
    id: 55, category: 'explain_clean', sport: 'futbol', diff: 'Difícil', title: 'EXPLAIN: Eliminar filesort en Jornadas de Liga',
    table: 'partidos', tableCols: ['id', 'liga_id', 'numero_jornada', 'goles_local'],
    reqCols: ['liga_id', 'numero_jornada'], exact: true, needExplain: true,
    badSql: 'EXPLAIN SELECT id, goles_local FROM partidos WHERE liga_id = 53 ORDER BY numero_jornada DESC;',
    solutionSql: 'CREATE INDEX idx_partidos_liga_jor ON partidos(liga_id, numero_jornada);',
    narrative: 'El calendario de LaLiga (liga_id = 53) ordenado por jornada sufre Using filesort en cada consulta.',
    objective: 'Crea el índice compuesto <code>partidos(liga_id, numero_jornada)</code>.'
  }),
  makeCreateIndexExercise({
    id: 56, category: 'explain_clean', sport: 'nba', diff: 'Básico', title: 'EXPLAIN: Indexar Salario en Tope Salarial',
    table: 'jugadores_nba', tableCols: ['id', 'nombre', 'equipo', 'salario'],
    reqCols: ['salario'], needExplain: true,
    badSql: 'EXPLAIN SELECT nombre, salario FROM jugadores_nba WHERE salario > 40000000;',
    solutionSql: 'CREATE INDEX idx_nba_salario ON jugadores_nba(salario);',
    narrative: 'Las consultas del impuesto de lujo NBA hacen Full Table Scan sobre salario.',
    objective: 'Crea el índice sobre <code>jugadores_nba(salario)</code>.'
  }),
  makeDropIndexExercise({
    id: 57, sport: 'atletismo', diff: 'Medio', title: 'Limpieza de 2 Índices Inútiles en Marcas',
    table: 'marcas', tableCols: ['id', 'atleta_id', 'prueba', 'tiempo_seg', 'viento', 'calle'],
    initialIndexes: [
      { name: 'idx_prueba_tiempo', columns: ['prueba', 'tiempo_seg'], unique: false },
      { name: 'idx_viento_tmp', columns: ['viento'], unique: false },
      { name: 'idx_calle_tmp', columns: ['calle'], unique: false }
    ],
    dropIndexNames: ['idx_viento_tmp', 'idx_calle_tmp'], keepIndexNames: ['idx_prueba_tiempo'],
    badSql: 'SHOW INDEX FROM marcas;',
    solutionSql: 'DROP INDEX idx_viento_tmp ON marcas;\nDROP INDEX idx_calle_tmp ON marcas;',
    narrative: 'Alguien indexó viento y calle sin que ninguna consulta filtre por ellas.',
    objective: 'Elimina <code>idx_viento_tmp</code> e <code>idx_calle_tmp</code> en <code>marcas</code> manteniendo <code>idx_prueba_tiempo</code>.'
  }),
  makeCreateIndexExercise({
    id: 58, category: 'explain_clean', sport: 'ciclismo', diff: 'Difícil', title: 'EXPLAIN: Covering Index en Clasificación General',
    table: 'ciclistas', tableCols: ['id', 'pais', 'vatios_kg', 'nombre', 'edad'],
    reqCols: ['pais', 'vatios_kg', 'nombre'], exact: true, needExplain: true,
    badSql: "EXPLAIN SELECT nombre, vatios_kg FROM ciclistas WHERE pais = 'Spain' ORDER BY vatios_kg DESC;",
    solutionSql: 'CREATE INDEX idx_cov_cic_pais ON ciclistas(pais, vatios_kg, nombre);',
    narrative: 'Queremos ver Extra: Using index en el EXPLAIN sin tocar las páginas de datos de la tabla.',
    objective: 'Crea el Covering Index <code>ciclistas(pais, vatios_kg, nombre)</code>.'
  }),
  makeCreateIndexExercise({
    id: 59, category: 'explain_clean', sport: 'f1', diff: 'Medio', title: 'EXPLAIN: Indexar Neumático y Tiempo en Vueltas',
    table: 'vueltas', tableCols: ['id', 'neumatico', 'tiempo_ms', 'piloto_id'],
    reqCols: ['neumatico', 'tiempo_ms'], exact: true, needExplain: true,
    badSql: "EXPLAIN SELECT piloto_id, tiempo_ms FROM vueltas WHERE neumatico = 'Soft' ORDER BY tiempo_ms ASC;",
    solutionSql: 'CREATE INDEX idx_vueltas_neum_t ON vueltas(neumatico, tiempo_ms);',
    narrative: 'Comparar degradación de neumáticos Soft genera filesort sobre cientos de miles de vueltas.',
    objective: 'Crea el índice compuesto <code>vueltas(neumatico, tiempo_ms)</code>.'
  }),
  makeDropIndexExercise({
    id: 60, sport: 'futbol', diff: 'Difícil', title: 'Refactorización de Índice: Quitar Mal Orden y Crear Bueno',
    table: 'partidos', tableCols: ['id', 'liga_id', 'fecha_partido', 'goles_local'],
    initialIndexes: [{ name: 'idx_mal_orden', columns: ['fecha_partido', 'liga_id'], unique: false }],
    dropIndexNames: ['idx_mal_orden'],
    extraCheck: (e) => e.hasExactIndex('partidos', ['liga_id', 'fecha_partido'])
      ? { passed: true }
      : { passed: false, feedback: 'Tras borrar idx_mal_orden, crea el índice compuesto óptimo sobre partidos(liga_id, fecha_partido).' },
    badSql: "EXPLAIN SELECT id, goles_local FROM partidos WHERE liga_id = 53 AND fecha_partido >= '2026-01-01';",
    solutionSql: 'DROP INDEX idx_mal_orden ON partidos;\nCREATE INDEX idx_liga_fecha ON partidos(liga_id, fecha_partido);',
    narrative: 'El índice existente puso primero el rango (fecha_partido) y luego la igualdad (liga_id). ¡Hay que invertirlo!',
    objective: 'Elimina <code>idx_mal_orden</code> en <code>partidos</code> y crea un índice compuesto óptimo sobre <code>partidos(liga_id, fecha_partido)</code>.'
  }),

  // ─── CATEGORÍA 4: MONITORIZACIÓN performance_schema & sys (E061–E080) ───
  makeSysQueryExercise({
    id: 61, sport: 'futbol', diff: 'Básico', title: 'Verificar performance_schema Activo',
    badSql: '-- Comprueba si performance_schema está habilitado en MariaDB',
    solutionSql: "SHOW VARIABLES LIKE 'performance_schema';",
    extraCheck: (e) => e.varsInspected.has('performance_schema') ? { passed: true } : { passed: false, feedback: "Ejecuta SHOW VARIABLES LIKE 'performance_schema';" },
    narrative: 'Antes de usar las vistas del esquema sys, todo DBA debe confirmar que performance_schema está encendido.',
    objective: "Comprueba el estado de la variable <code>performance_schema</code> con <code>SHOW VARIABLES LIKE 'performance_schema';</code>."
  }),
  makeSysQueryExercise({
    id: 62, sport: 'nba', diff: 'Básico', title: 'Comprobar Presencia de sys y performance_schema',
    targetView: 'show_databases',
    badSql: '-- Lista los esquemas del servidor para verificar performance_schema y sys',
    solutionSql: 'SHOW DATABASES;',
    narrative: 'Verificamos qué bases de datos de monitorización tiene desplegadas el servidor de estadísticas NBA.',
    objective: 'Ejecuta <code>SHOW DATABASES;</code> para confirmar que existen <code>performance_schema</code> y <code>sys</code>.'
  }),
  makeSysQueryExercise({
    id: 63, sport: 'futbol', diff: 'Básico', title: 'Top Consultas más Lentas (Percentil 95)',
    targetView: 'statements_with_runtimes_in_95th_percentile',
    badSql: '-- El estadio reporta lentitud en las consultas de LaLiga',
    solutionSql: 'SELECT query, exec_count, avg_latency, total_latency FROM sys.statements_with_runtimes_in_95th_percentile LIMIT 10;',
    narrative: 'El esquema sys ofrece vistas legibles construidas sobre performance_schema para cazar el 5% de consultas más lentas.',
    objective: 'Consulta la vista <code>sys.statements_with_runtimes_in_95th_percentile</code> para identificar las consultas más costosas.'
  }),
  makeSysQueryExercise({
    id: 64, sport: 'f1', diff: 'Básico', title: 'Detectar Consultas con Full Table Scan',
    targetView: 'statements_with_full_table_scans',
    badSql: '-- Localiza las consultas de telemetría F1 que no usan índices',
    solutionSql: 'SELECT query, exec_count, no_index_used_count FROM sys.statements_with_full_table_scans ORDER BY no_index_used_count DESC LIMIT 10;',
    narrative: 'La vista sys.statements_with_full_table_scans delata inmediatamente qué consultas están barriendo tablas enteras.',
    objective: 'Consulta <code>sys.statements_with_full_table_scans</code> para localizar consultas sin índice.'
  }),
  makeSysQueryExercise({
    id: 65, sport: 'tenis', diff: 'Básico', title: 'Listar Conexiones Activas con sys.processlist',
    targetView: 'processlist',
    badSql: '-- Revisa quién está conectado ahora mismo al servidor ATP',
    solutionSql: 'SELECT * FROM sys.processlist;',
    narrative: 'Cuando la CPU sube al 100%, el primer paso es ver las conexiones y consultas en curso.',
    objective: 'Inspecciona las sesiones activas con <code>SELECT * FROM sys.processlist;</code> o <code>SHOW FULL PROCESSLIST;</code>.'
  }),
  makeSysQueryExercise({
    id: 66, sport: 'futbol', diff: 'Medio', title: 'Auditar Índices Sin Uso con sys',
    targetView: 'schema_unused_indexes',
    badSql: '-- Localiza índices que nadie ha consultado nunca en fifa26',
    solutionSql: "SELECT * FROM sys.schema_unused_indexes WHERE object_schema NOT IN ('performance_schema', 'sys', 'information_schema', 'mysql');",
    narrative: 'sys.schema_unused_indexes muestra índices muertos que solo lastran los INSERT y UPDATE.',
    objective: 'Consulta <code>sys.schema_unused_indexes</code> para detectar índices candidatos a borrado.'
  }),
  makeSysQueryExercise({
    id: 67, sport: 'futbol', diff: 'Medio', title: 'Cazar y Matar Consulta Colgada (CROSS JOIN)',
    targetView: 'processlist',
    badSql: '-- Un reporte mal hecho lleva 482s bloqueando el servidor fifa26',
    solutionSql: 'SHOW FULL PROCESSLIST;\nKILL 47;',
    extraCheck: (e) => e.killedIds.has(47) ? { passed: true } : { passed: false, feedback: 'Inspecciona SHOW FULL PROCESSLIST; para ver el Id del CROSS JOIN (47) y termínalo con KILL 47;' },
    narrative: 'Una consulta CROSS JOIN de un analista lleva más de 8 minutos ahogando el servidor en día de partido.',
    objective: 'Inspecciona <code>SHOW FULL PROCESSLIST;</code> (o <code>sys.processlist</code>) y finaliza el hilo bloqueante con <code>KILL</code>.'
  }),
  makeSysQueryExercise({
    id: 68, sport: 'nba', diff: 'Medio', title: 'Detectar Full Scan en sys y Crear Índice',
    targetView: 'statements_with_full_table_scans',
    initialState: {
      tables: { boxscores: { rows: 310000, columns: ['id', 'jugador_id', 'temporada', 'puntos'], pk: ['id'], indexes: [] } },
      sysFullScans: [{ query: 'SELECT jugador_id, puntos FROM boxscores WHERE jugador_id = ?', exec_count: 8400, total_latency: '52 min', no_index_used_count: 8400 }]
    },
    badSql: '-- 1) Consulta sys.statements_with_full_table_scans  2) Crea el índice que falta',
    solutionSql: 'SELECT * FROM sys.statements_with_full_table_scans;\nCREATE INDEX idx_box_jugador ON boxscores(jugador_id);',
    extraCheck: (e) => e.hasIndexOn('boxscores', ['jugador_id']) ? { passed: true } : { passed: false, feedback: 'Tras ver el full scan en boxscores(jugador_id), crea el índice sobre boxscores(jugador_id).' },
    narrative: 'Flujo completo de DBA RA5: monitorizar en sys y remediar con un índice.',
    objective: 'Consulta <code>sys.statements_with_full_table_scans</code> y crea el índice faltante sobre <code>boxscores(jugador_id)</code>.'
  }),
  makeDropIndexExercise({
    id: 69, category: 'sys_monitor', sport: 'futbol', diff: 'Medio', title: 'Detectar Índice Sin Uso en sys y Purgarlo',
    table: 'jugadores', tableCols: ['id', 'nombre_corto', 'peso_kg', 'equipo_id'],
    initialIndexes: [
      { name: 'idx_equipo', columns: ['equipo_id'], unique: false },
      { name: 'idx_peso_sin_uso', columns: ['peso_kg'], unique: false }
    ],
    sysUnused: [{ object_schema: 'fifa26', object_name: 'jugadores', index_name: 'idx_peso_sin_uso' }],
    dropIndexNames: ['idx_peso_sin_uso'], keepIndexNames: ['idx_equipo'],
    badSql: '-- Consulta sys.schema_unused_indexes y borra el índice muerto',
    solutionSql: 'SELECT * FROM sys.schema_unused_indexes;\nDROP INDEX idx_peso_sin_uso ON jugadores;',
    narrative: 'El monitoreo de sys.schema_unused_indexes detecta un índice sobre peso_kg que jamás se utilizó.',
    objective: 'Audita <code>sys.schema_unused_indexes</code> y elimina <code>idx_peso_sin_uso</code> de <code>jugadores</code>.'
  }),
  makeDropIndexExercise({
    id: 70, category: 'sys_monitor', sport: 'f1', diff: 'Medio', title: 'Detectar Índice Redundante en sys y Borrarlo',
    table: 'vueltas', tableCols: ['id', 'carrera_id', 'piloto_id', 'tiempo_ms'],
    initialIndexes: [
      { name: 'idx_carrera_dup', columns: ['carrera_id'], unique: false },
      { name: 'idx_carrera_piloto', columns: ['carrera_id', 'piloto_id'], unique: false }
    ],
    sysRedundant: [{ table_schema: 'f1_telemetria', table_name: 'vueltas', redundant_index_name: 'idx_carrera_dup', dominant_index_name: 'idx_carrera_piloto' }],
    dropIndexNames: ['idx_carrera_dup'], keepIndexNames: ['idx_carrera_piloto'],
    badSql: '-- Consulta sys.schema_redundant_indexes y elimina el redundante',
    solutionSql: 'SELECT * FROM sys.schema_redundant_indexes;\nDROP INDEX idx_carrera_dup ON vueltas;',
    narrative: 'sys.schema_redundant_indexes te señala automáticamente índices que están cubiertos por otro índice dominante.',
    objective: 'Consulta <code>sys.schema_redundant_indexes</code> y elimina <code>idx_carrera_dup</code> de <code>vueltas</code>.'
  }),
  makeSysQueryExercise({
    id: 71, sport: 'ciclismo', diff: 'Medio', title: 'Matar Proceso de Exportación Bloqueante',
    targetView: 'processlist',
    initialState: {
      processlist: [
        { Id: 18, User: 'app', Host: '10.0.0.5', db: 'tour_datos', Command: 'Query', Time: 0, State: 'executing', Info: 'SELECT nombre FROM ciclistas WHERE id = 5' },
        { Id: 93, User: 'etl_legacy', Host: '10.0.0.99', db: 'tour_datos', Command: 'Query', Time: 915, State: 'Locked', Info: 'LOCK TABLES tiempos_etapa WRITE' }
      ]
    },
    badSql: '-- La clasificación del Tour está congelada por un LOCK TABLES en proceso #93',
    solutionSql: 'SELECT * FROM sys.processlist;\nKILL 93;',
    extraCheck: (e) => e.killedIds.has(93) ? { passed: true } : { passed: false, feedback: 'Localiza el proceso bloqueante en sys.processlist (#93) y ejecútale KILL 93;' },
    narrative: 'Un proceso ETL heredado mantiene bloqueada la tabla tiempos_etapa durante 15 minutos.',
    objective: 'Revisa <code>sys.processlist</code> y libera el bloqueo ejecutando <code>KILL 93;</code>.'
  }),
  makeSysQueryExercise({
    id: 72, sport: 'atletismo', diff: 'Medio', title: 'Cazar Full Scan de Olimpiadas e Indexar',
    targetView: 'statements_with_full_table_scans',
    initialState: {
      tables: { marcas: { rows: 400000, columns: ['id', 'atleta_id', 'prueba', 'tiempo_seg'], pk: ['id'], indexes: [] } },
      sysFullScans: [{ query: 'SELECT prueba, tiempo_seg FROM marcas WHERE atleta_id = ?', exec_count: 11200, total_latency: '1.2 h', no_index_used_count: 11200 }]
    },
    badSql: '-- Revisa sys.statements_with_full_table_scans y remedia la tabla marcas',
    solutionSql: 'SELECT * FROM sys.statements_with_full_table_scans;\nCREATE INDEX idx_marcas_atleta ON marcas(atleta_id);',
    extraCheck: (e) => e.hasIndexOn('marcas', ['atleta_id']) ? { passed: true } : { passed: false, feedback: 'Crea el índice sobre marcas(atleta_id) que delata sys.statements_with_full_table_scans.' },
    narrative: 'Las fichas de atletas olímpicos se han desplomado por 11.200 full table scans en la tabla marcas.',
    objective: 'Audita <code>sys.statements_with_full_table_scans</code> y crea el índice sobre <code>marcas(atleta_id)</code>.'
  }),
  makeDropIndexExercise({
    id: 73, category: 'sys_monitor', sport: 'tenis', diff: 'Medio', title: 'Limpiar Índice Muerto en Tenis ATP',
    table: 'partidos_tenis', tableCols: ['id', 'torneo_id', 'arbitro', 'ganador_id'],
    initialIndexes: [
      { name: 'idx_torneo', columns: ['torneo_id'], unique: false },
      { name: 'idx_arbitro_muerto', columns: ['arbitro'], unique: false }
    ],
    sysUnused: [{ object_schema: 'atp_tour', object_name: 'partidos_tenis', index_name: 'idx_arbitro_muerto' }],
    dropIndexNames: ['idx_arbitro_muerto'], keepIndexNames: ['idx_torneo'],
    badSql: '-- Consulta sys.schema_unused_indexes y elimina el índice muerto',
    solutionSql: 'SELECT * FROM sys.schema_unused_indexes;\nDROP INDEX idx_arbitro_muerto ON partidos_tenis;',
    narrative: 'El índice sobre arbitro jamás ha recibido una sola lectura desde el año pasado.',
    objective: 'Revisa <code>sys.schema_unused_indexes</code> y borra <code>idx_arbitro_muerto</code> de <code>partidos_tenis</code>.'
  }),
  makeSysQueryExercise({
    id: 74, sport: 'futbol', diff: 'Difícil', title: 'Diagnóstico 95th Percentile + Remedio de Índice',
    targetView: 'statements_with_runtimes_in_95th_percentile',
    initialState: {
      tables: { jugadores: { rows: 260000, columns: ['id', 'nombre_corto', 'nacionalidad', 'media'], pk: ['id'], indexes: [] } },
      sysSlow95: [{ query: 'SELECT nombre_corto, media FROM jugadores WHERE nacionalidad = ?', exec_count: 9100, avg_latency: '620 ms', total_latency: '94 min', rows_examined_avg: 260000 }]
    },
    badSql: '-- Investiga sys.statements_with_runtimes_in_95th_percentile y optimiza la columna culpable',
    solutionSql: 'SELECT * FROM sys.statements_with_runtimes_in_95th_percentile LIMIT 5;\nCREATE INDEX idx_jug_nacionalidad ON jugadores(nacionalidad);',
    extraCheck: (e) => e.hasIndexOn('jugadores', ['nacionalidad']) ? { passed: true } : { passed: false, feedback: 'Tras consultar la vista del percentil 95, crea el índice sobre jugadores(nacionalidad).' },
    narrative: 'Combina monitorización en tiempo real con creación de índice dirigido.',
    objective: 'Consulta <code>sys.statements_with_runtimes_in_95th_percentile</code> y crea el índice sobre <code>jugadores(nacionalidad)</code>.'
  }),
  makeSysQueryExercise({
    id: 75, sport: 'f1', diff: 'Básico', title: 'Revisar Estado de Slow Queries',
    badSql: '-- Comprueba cuántas consultas lentas acumula el servidor F1',
    solutionSql: "SHOW GLOBAL STATUS LIKE 'Slow_queries';",
    extraCheck: (e) => e.varsInspected.has('slow_queries') ? { passed: true } : { passed: false, feedback: "Ejecuta SHOW GLOBAL STATUS LIKE 'Slow_queries';" },
    narrative: 'El contador Slow_queries te indica de un vistazo si hay un brote de consultas lentas tras un despliegue.',
    objective: "Ejecuta <code>SHOW GLOBAL STATUS LIKE 'Slow_queries';</code>."
  }),
  makeSysQueryExercise({
    id: 76, sport: 'nba', diff: 'Básico', title: 'Medir Escaneos Secuenciales (Handler_read_rnd_next)',
    badSql: '-- Comprueba el contador global de lecturas secuenciales sin índice',
    solutionSql: "SHOW GLOBAL STATUS LIKE 'Handler_read_rnd_next';",
    extraCheck: (e) => e.varsInspected.has('handler_read_rnd_next') ? { passed: true } : { passed: false, feedback: "Ejecuta SHOW GLOBAL STATUS LIKE 'Handler_read_rnd_next';" },
    narrative: 'Un valor disparado en Handler_read_rnd_next confirma que las tablas están siendo escaneadas secuencialmente.',
    objective: "Inspecciona el estado con <code>SHOW GLOBAL STATUS LIKE 'Handler_read_rnd_next';</code>."
  }),
  makeSysQueryExercise({
    id: 77, sport: 'futbol', diff: 'Difícil', title: 'Emergencia en Directo: Matar 2 Consultas Bloqueantes',
    targetView: 'processlist',
    initialState: {
      processlist: [
        { Id: 10, User: 'app', Host: '192.168.1.5', db: 'fifa26', Command: 'Query', Time: 0, State: 'executing', Info: 'SELECT nombre_corto FROM jugadores WHERE id = 1' },
        { Id: 61, User: 'bi', Host: '192.168.1.80', db: 'fifa26', Command: 'Query', Time: 620, State: 'Sending data', Info: 'SELECT * FROM partidos CROSS JOIN estadisticas_jugadores' },
        { Id: 62, User: 'bi', Host: '192.168.1.80', db: 'fifa26', Command: 'Query', Time: 590, State: 'Sending data', Info: 'SELECT * FROM jugadores CROSS JOIN partidos' }
      ]
    },
    badSql: '-- Dos consultas CROSS JOIN (#61 y #62) han tumbado el servidor en pleno Clásico',
    solutionSql: 'SHOW FULL PROCESSLIST;\nKILL 61;\nKILL 62;',
    extraCheck: (e) => e.killedIds.has(61) && e.killedIds.has(62) ? { passed: true } : { passed: false, feedback: 'Identifica ambos CROSS JOIN en SHOW FULL PROCESSLIST y ejecútales KILL 61; y KILL 62;' },
    narrative: 'En pleno Real Madrid - FC Barcelona, dos reportes BI con producto cartesiano saturan todos los núcleos.',
    objective: 'Revisa <code>SHOW FULL PROCESSLIST;</code> y detén ambos hilos críticos (<code>KILL 61;</code> y <code>KILL 62;</code>).'
  }),
  makeDropIndexExercise({
    id: 78, category: 'sys_monitor', sport: 'ciclismo', diff: 'Medio', title: 'Auditar sys.schema_redundant_indexes en Ciclismo',
    table: 'tiempos_etapa', tableCols: ['id', 'etapa_id', 'ciclista_id', 'segundos'],
    initialIndexes: [
      { name: 'idx_etapa_old', columns: ['etapa_id'], unique: false },
      { name: 'idx_etapa_seg', columns: ['etapa_id', 'segundos'], unique: false }
    ],
    sysRedundant: [{ table_schema: 'tour_datos', table_name: 'tiempos_etapa', redundant_index_name: 'idx_etapa_old', dominant_index_name: 'idx_etapa_seg' }],
    dropIndexNames: ['idx_etapa_old'], keepIndexNames: ['idx_etapa_seg'],
    badSql: '-- Revisa sys.schema_redundant_indexes y elimina idx_etapa_old',
    solutionSql: 'SELECT * FROM sys.schema_redundant_indexes;\nDROP INDEX idx_etapa_old ON tiempos_etapa;',
    narrative: 'Mantener índices redundantes multiplica el coste de registrar miles de pasos por puerto de montaña.',
    objective: 'Consulta <code>sys.schema_redundant_indexes</code> y elimina <code>idx_etapa_old</code> en <code>tiempos_etapa</code>.'
  }),
  makeSysQueryExercise({
    id: 79, sport: 'f1', diff: 'Difícil', title: 'Full Scan F1 + Índice Compuesto Correctivo',
    targetView: 'statements_with_full_table_scans',
    initialState: {
      tables: { vueltas: { rows: 520000, columns: ['id', 'circuito', 'piloto_id', 'tiempo_ms'], pk: ['id'], indexes: [] } },
      sysFullScans: [{ query: 'SELECT tiempo_ms FROM vueltas WHERE circuito = ? AND piloto_id = ?', exec_count: 14000, total_latency: '2.1 h', no_index_used_count: 14000 }]
    },
    badSql: '-- Detecta el full scan en sys y crea el índice compuesto exacto',
    solutionSql: 'SELECT * FROM sys.statements_with_full_table_scans;\nCREATE INDEX idx_vueltas_circ_pil ON vueltas(circuito, piloto_id);',
    extraCheck: (e) => e.hasExactIndex('vueltas', ['circuito', 'piloto_id']) ? { passed: true } : { passed: false, feedback: 'Crea el índice compuesto vueltas(circuito, piloto_id).' },
    narrative: 'La telemetría en vivo sufre 14.000 escaneos completos por carrera.',
    objective: 'Consulta <code>sys.statements_with_full_table_scans</code> y crea <code>vueltas(circuito, piloto_id)</code>.'
  }),
  makeSysQueryExercise({
    id: 80, sport: 'futbol', diff: 'Básico', title: 'Comprobar Conexiones Simultáneas Actuales',
    badSql: '-- Revisa cuántas conexiones abiertas soporta el servidor en este instante',
    solutionSql: "SHOW STATUS LIKE 'Threads_connected';",
    extraCheck: (e) => e.varsInspected.has('threads_connected') ? { passed: true } : { passed: false, feedback: "Ejecuta SHOW STATUS LIKE 'Threads_connected';" },
    narrative: 'Vigilar Threads_connected evita sorpresas de "Too many connections" durante los partidos de Champions.',
    objective: "Ejecuta <code>SHOW STATUS LIKE 'Threads_connected';</code>."
  }),

  // ─── CATEGORÍA 5: BINARY LOGS Y MANTENIMIENTO (E081–E100) ──────────────
  makeBinlogExercise({
    id: 81, sport: 'futbol', diff: 'Básico', title: 'Verificar si el Binary Log está Activo',
    badSql: '-- Comprueba la variable log_bin en MariaDB',
    hint1: "Usa SHOW VARIABLES LIKE 'nombre_variable';",
    hint2: "La variable se llama exactamente 'log_bin'.",
    solutionSql: "SHOW VARIABLES LIKE 'log_bin';",
    checkFn: (e) => e.varsInspected.has('log_bin') ? { passed: true, feedback: '¡Variable log_bin verificada!' } : { passed: false, feedback: "Ejecuta SHOW VARIABLES LIKE 'log_bin';" },
    narrative: 'Primer paso de auditoría de almacenamiento en RA5: confirmar si el binary log está habilitado.',
    objective: "Verifica si el binary log está encendido con <code>SHOW VARIABLES LIKE 'log_bin';</code>."
  }),
  makeBinlogExercise({
    id: 82, sport: 'nba', diff: 'Básico', title: 'Inspeccionar Retención expire_logs_days',
    badSql: '-- Comprueba cuántos días se conservan los binlogs antes de borrarse',
    hint1: "Si expire_logs_days = 0, los logs crecen hasta llenar el disco.",
    hint2: "Usa SHOW VARIABLES LIKE 'expire_logs_days';",
    solutionSql: "SHOW VARIABLES LIKE 'expire_logs_days';",
    checkFn: (e) => e.varsInspected.has('expire_logs_days') ? { passed: true, feedback: '¡Detectado expire_logs_days = 0 (crecimiento infinito)!' } : { passed: false, feedback: "Ejecuta SHOW VARIABLES LIKE 'expire_logs_days';" },
    narrative: 'El disco del servidor NBA se está llenando misteriosamente. Comprueba la retención de logs.',
    objective: "Consulta la variable con <code>SHOW VARIABLES LIKE 'expire_logs_days';</code>."
  }),
  makeBinlogExercise({
    id: 83, sport: 'f1', diff: 'Básico', title: 'Listar Ficheros Binary Logs en Disco',
    badSql: '-- Muestra todos los ficheros mysql-bin.* y su tamaño en MB',
    hint1: 'Recuerda: jamás los borres desde Linux/Windows directamente.',
    hint2: 'Usa el comando SQL SHOW BINARY LOGS;',
    solutionSql: 'SHOW BINARY LOGS;',
    checkFn: (e) => e.binlogsListed ? { passed: true, feedback: '¡Listado de binary logs inspeccionado correctamente!' } : { passed: false, feedback: 'Ejecuta SHOW BINARY LOGS;' },
    narrative: 'Antes de purgar nada, inspecciona qué ficheros binarios ocupan gigabytes en el servidor de telemetría.',
    objective: 'Lista los ficheros binarios actuales con <code>SHOW BINARY LOGS;</code>.'
  }),
  makeBinlogExercise({
    id: 84, sport: 'futbol', diff: 'Básico', title: 'Rotar Logs de Forma Segura (FLUSH LOGS)',
    badSql: '-- Cierra el binary log actual y abre uno nuevo limpio',
    hint1: 'Para poder purgar el log más reciente primero hay que rotarlo.',
    hint2: 'El comando SQL es FLUSH LOGS;',
    solutionSql: 'FLUSH LOGS;',
    checkFn: (e) => e.flushedLogs ? { passed: true, feedback: '¡Log rotado! Nuevo fichero mysql-bin activo creado.' } : { passed: false, feedback: 'Ejecuta FLUSH LOGS; para rotar el binary log.' },
    narrative: 'Un binary log actual ha crecido a 890 MB y debemos cerrarlo y abrir uno nuevo.',
    objective: 'Rota los logs ejecutando <code>FLUSH LOGS;</code>.'
  }),
  makeBinlogExercise({
    id: 85, sport: 'futbol', diff: 'Medio', title: 'Purgar Binary Logs hasta un Fichero Concreto',
    badSql: "-- Libera los binlogs anteriores a 'mysql-bin.000004'",
    hint1: 'Consulta primero SHOW BINARY LOGS; para ver los nombres.',
    hint2: "Usa PURGE BINARY LOGS TO 'mysql-bin.000004';",
    solutionSql: "PURGE BINARY LOGS TO 'mysql-bin.000004';",
    checkFn: (e) => e.binlogs.length === 1 && e.binlogs[0].name === 'mysql-bin.000004'
      ? { passed: true, feedback: '¡Más de 1,9 GB liberados de forma 100% segura por SQL!' }
      : { passed: false, feedback: "Ejecuta PURGE BINARY LOGS TO 'mysql-bin.000004';" },
    narrative: 'Ya tenemos backup completo verificado y necesitamos borrar los ficheros mysql-bin.000001 al 000003 sin corromper MariaDB.',
    objective: "Purga los binlogs anteriores al 000004 usando <code>PURGE BINARY LOGS TO 'mysql-bin.000004';</code>."
  }),
  makeBinlogExercise({
    id: 86, sport: 'tenis', diff: 'Medio', title: 'Purgar Todos los Binlogs Anteriores a Hoy',
    badSql: '-- Purga los ficheros binarios anteriores al instante actual con NOW()',
    hint1: 'MariaDB permite purgar por fecha usando BEFORE NOW().',
    hint2: 'Sintaxis: PURGE BINARY LOGS BEFORE NOW();',
    solutionSql: 'PURGE BINARY LOGS BEFORE NOW();',
    checkFn: (e) => e.binlogs.length === 1
      ? { passed: true, feedback: '¡Binary logs históricos purgados correctamente!' }
      : { passed: false, feedback: 'Ejecuta PURGE BINARY LOGS BEFORE NOW();' },
    narrative: 'Tras completar el backup nocturno del torneo ATP, purga todos los binary logs antiguos hasta hoy.',
    objective: 'Ejecuta <code>PURGE BINARY LOGS BEFORE NOW();</code>.'
  }),
  makeBinlogExercise({
    id: 87, sport: 'futbol', diff: 'Difícil', title: 'Escenario "TablaPesada": Rotar y Purgar el Caos',
    initialState: {
      binlogs: [
        { name: 'mysql-bin.000001', sizeMb: 1024, date: '2026-02-20' },
        { name: 'mysql-bin.000002', sizeMb: 2048, date: '2026-02-28' }
      ]
    },
    badSql: '-- Tras borrar filas en TablaPesada, mysql-bin.000002 sigue ocupando 2 GB. ¡Rota y purga!',
    hint1: 'Si purgas sin rotar antes, mysql-bin.000002 es el log activo y NO se borrará.',
    hint2: '1) FLUSH LOGS; (abre el 000003)  2) PURGE BINARY LOGS BEFORE NOW(); (o TO mysql-bin.000003)',
    solutionSql: 'FLUSH LOGS;\nPURGE BINARY LOGS BEFORE NOW();',
    checkFn: (e) => e.flushedLogs && e.binlogs.length === 1 && e.binlogs[0].name === 'mysql-bin.000003'
      ? { passed: true, feedback: '¡Caos de TablaPesada resuelto! 3 GB liberados rotando primero y purgando después.' }
      : { passed: false, feedback: 'Primero rota con FLUSH LOGS; para cerrar mysql-bin.000002 y luego purga con PURGE BINARY LOGS BEFORE NOW();' },
    narrative: 'Práctica clásica de Bernat (diapositivas 26-28): aunque borres las filas de la tabla, el binary log activo sigue pesando 2 GB.',
    objective: 'Rota el binary log actual con <code>FLUSH LOGS;</code> y purga los logs pesados con <code>PURGE BINARY LOGS BEFORE NOW();</code>.'
  }),
  makeBinlogExercise({
    id: 88, sport: 'nba', diff: 'Medio', title: 'Configurar Retención Automática (7 Días)',
    badSql: '-- Evita el crecimiento infinito configurando expire_logs_days a 7 en caliente',
    hint1: 'Usa SET GLOBAL nombre_variable = valor;',
    hint2: 'Solución: SET GLOBAL expire_logs_days = 7;',
    solutionSql: 'SET GLOBAL expire_logs_days = 7;',
    checkFn: (e) => Number(e.variables.expire_logs_days) === 7
      ? { passed: true, feedback: '¡Retención automática configurada a 7 días!' }
      : { passed: false, feedback: 'Establece SET GLOBAL expire_logs_days = 7;' },
    narrative: 'Con expire_logs_days = 0 el disco volverá a llenarse la próxima semana. Fija una retención de 7 días.',
    objective: 'Configura en caliente <code>SET GLOBAL expire_logs_days = 7;</code>.'
  }),
  makeBinlogExercise({
    id: 89, sport: 'f1', diff: 'Medio', title: 'Retención Precisa en Segundos (3 Días)',
    badSql: '-- Configura binlog_expire_logs_seconds a 259200 (3 días)',
    hint1: '3 días × 86400 segundos = 259200.',
    hint2: 'Usa SET GLOBAL binlog_expire_logs_seconds = 259200;',
    solutionSql: 'SET GLOBAL binlog_expire_logs_seconds = 259200;',
    checkFn: (e) => Number(e.variables.binlog_expire_logs_seconds) === 259200
      ? { passed: true, feedback: '¡binlog_expire_logs_seconds configurado a 3 días (259200 s)!' }
      : { passed: false, feedback: 'Ejecuta SET GLOBAL binlog_expire_logs_seconds = 259200;' },
    narrative: 'En MariaDB moderno se recomienda controlar la caducidad en segundos con binlog_expire_logs_seconds.',
    objective: 'Aplica <code>SET GLOBAL binlog_expire_logs_seconds = 259200;</code>.'
  }),
  makeBinlogExercise({
    id: 90, sport: 'futbol', diff: 'Básico', title: 'Desfragmentar Tabla tras Borrado Masivo',
    initialState: { tables: { partidos: { rows: 50000, columns: ['id', 'liga_id'], pk: ['id'], indexes: [] } } },
    badSql: '-- Tras purgar 500.000 registros históricos, recupera el espacio fragmentado de partidos',
    hint1: 'OPTIMIZE TABLE reconstruye la tabla y libera espacio sin usar.',
    hint2: 'Solución: OPTIMIZE TABLE partidos;',
    solutionSql: 'OPTIMIZE TABLE partidos;',
    checkFn: (e) => e.tables.partidos?.optimized
      ? { passed: true, feedback: '¡Tabla partidos desfragmentada y espacio recuperado!' }
      : { passed: false, feedback: 'Ejecuta OPTIMIZE TABLE partidos;' },
    narrative: 'Tras borrar medio millón de amistosos antiguos, el fichero .ibd sigue fragmentado en disco.',
    objective: 'Desfragmenta y compacta la tabla ejecutando <code>OPTIMIZE TABLE partidos;</code>.'
  }),
  makeBinlogExercise({
    id: 91, sport: 'nba', diff: 'Básico', title: 'Actualizar Estadísticas del Optimizador (ANALYZE)',
    initialState: { tables: { boxscores: { rows: 220000, columns: ['id', 'jugador_id'], pk: ['id'], indexes: [] } } },
    badSql: '-- Tras una carga masiva de temporada, actualiza las estadísticas de cardinalidad de boxscores',
    hint1: 'ANALYZE TABLE recalcula la distribución de claves para que EXPLAIN elija el mejor índice.',
    hint2: 'Solución: ANALYZE TABLE boxscores;',
    solutionSql: 'ANALYZE TABLE boxscores;',
    checkFn: (e) => e.tables.boxscores?.analyzed
      ? { passed: true, feedback: '¡Cardinalidad de índices recalculada para el optimizador!' }
      : { passed: false, feedback: 'Ejecuta ANALYZE TABLE boxscores;' },
    narrative: 'Después de importar 200.000 boxscores, el optimizador toma malas decisiones por estadísticas obsoletas.',
    objective: 'Recalcula las estadísticas de distribución con <code>ANALYZE TABLE boxscores;</code>.'
  }),
  makeBinlogExercise({
    id: 92, sport: 'ciclismo', diff: 'Básico', title: 'Inspeccionar binlog_expire_logs_seconds',
    badSql: '-- Consulta el valor actual de binlog_expire_logs_seconds',
    hint1: "Usa SHOW VARIABLES LIKE 'binlog_expire_logs_seconds';",
    hint2: 'Verifica si está a 0.',
    solutionSql: "SHOW VARIABLES LIKE 'binlog_expire_logs_seconds';",
    checkFn: (e) => e.varsInspected.has('binlog_expire_logs_seconds')
      ? { passed: true, feedback: '¡Variable binlog_expire_logs_seconds inspeccionada!' }
      : { passed: false, feedback: "Ejecuta SHOW VARIABLES LIKE 'binlog_expire_logs_seconds';" },
    narrative: 'Audita la caducidad en segundos del servidor del Tour antes de iniciar la etapa reina.',
    objective: "Ejecuta <code>SHOW VARIABLES LIKE 'binlog_expire_logs_seconds';</code>."
  }),
  makeBinlogExercise({
    id: 93, sport: 'atletismo', diff: 'Medio', title: 'Compactar Tabla de Sesiones GPS',
    initialState: { tables: { sesiones_gps: { rows: 90000, columns: ['id', 'atleta_id'], pk: ['id'], indexes: [] } } },
    badSql: '-- Reconstruye índices y recupera espacio en sesiones_gps',
    hint1: 'Usa OPTIMIZE TABLE nombre_tabla;',
    hint2: 'Solución: OPTIMIZE TABLE sesiones_gps;',
    solutionSql: 'OPTIMIZE TABLE sesiones_gps;',
    checkFn: (e) => e.tables.sesiones_gps?.optimized
      ? { passed: true, feedback: '¡sesiones_gps optimizada y compactada!' }
      : { passed: false, feedback: 'Ejecuta OPTIMIZE TABLE sesiones_gps;' },
    narrative: 'Tras archivar sesiones GPS de la temporada pasada, compacta el almacenamiento.',
    objective: 'Ejecuta <code>OPTIMIZE TABLE sesiones_gps;</code>.'
  }),
  makeBinlogExercise({
    id: 94, sport: 'f1', diff: 'Difícil', title: 'Mantenimiento Completo de Binlogs F1',
    initialState: {
      binlogs: [
        { name: 'mysql-bin.000001', sizeMb: 900, date: '2026-01-01' },
        { name: 'mysql-bin.000002', sizeMb: 1100, date: '2026-01-15' },
        { name: 'mysql-bin.000003', sizeMb: 1400, date: '2026-02-01' }
      ]
    },
    badSql: '-- 1) Rota logs  2) Purga todos los antiguos  3) Fija expire_logs_days = 5',
    hint1: 'Combina FLUSH LOGS;, PURGE BINARY LOGS BEFORE NOW(); y SET GLOBAL expire_logs_days = 5;',
    hint2: 'Puedes ejecutar las 3 sentencias separadas por punto y coma.',
    solutionSql: 'FLUSH LOGS;\nPURGE BINARY LOGS BEFORE NOW();\nSET GLOBAL expire_logs_days = 5;',
    checkFn: (e) => e.flushedLogs && e.binlogs.length === 1 && Number(e.variables.expire_logs_days) === 5
      ? { passed: true, feedback: '¡Plan completo de saneamiento y retención de binlogs completado!' }
      : { passed: false, feedback: 'Debes rotar (FLUSH LOGS), purgar (PURGE BINARY LOGS BEFORE NOW()) y fijar expire_logs_days = 5.' },
    narrative: 'Tras el GP de Baréin el disco ha llegado al 96%. Aplica la remediación integral en una sola intervención.',
    objective: 'Rota con <code>FLUSH LOGS;</code>, purga con <code>PURGE BINARY LOGS BEFORE NOW();</code> y fija <code>SET GLOBAL expire_logs_days = 5;</code>.'
  }),
  makeBinlogExercise({
    id: 95, sport: 'tenis', diff: 'Medio', title: 'Purgar Binlogs hasta el Fichero 000003',
    initialState: {
      binlogs: [
        { name: 'mysql-bin.000001', sizeMb: 400, date: '2026-01-05' },
        { name: 'mysql-bin.000002', sizeMb: 550, date: '2026-01-18' },
        { name: 'mysql-bin.000003', sizeMb: 600, date: '2026-02-02' },
        { name: 'mysql-bin.000004', sizeMb: 120, date: '2026-02-20' }
      ]
    },
    badSql: "-- La réplica ya procesó hasta 'mysql-bin.000003'; purga los anteriores sin tocar el 000003 ni el 000004",
    hint1: "PURGE BINARY LOGS TO 'nombre' borra todos los estrictamente anteriores al indicado.",
    hint2: "Solución: PURGE BINARY LOGS TO 'mysql-bin.000003';",
    solutionSql: "PURGE BINARY LOGS TO 'mysql-bin.000003';",
    checkFn: (e) => e.binlogs.length === 2 && e.binlogs[0].name === 'mysql-bin.000003'
      ? { passed: true, feedback: '¡Purgado respetando exactamente el punto de replicación 000003!' }
      : { passed: false, feedback: "Usa PURGE BINARY LOGS TO 'mysql-bin.000003'; para conservar 000003 y 000004." },
    narrative: 'El servidor réplica todavía está leyendo mysql-bin.000003; solo puedes borrar los anteriores.',
    objective: "Ejecuta <code>PURGE BINARY LOGS TO 'mysql-bin.000003';</code>."
  }),
  makeBinlogExercise({
    id: 96, sport: 'futbol', diff: 'Básico', title: 'Actualizar Estadísticas de Jugadores LaLiga',
    initialState: { tables: { jugadores: { rows: 150000, columns: ['id', 'equipo_id'], pk: ['id'], indexes: [] } } },
    badSql: '-- Tras el mercado de fichajes de invierno, actualiza estadísticas de jugadores',
    hint1: 'Usa ANALYZE TABLE jugadores;',
    hint2: 'No bloquea el acceso como una reconstrucción completa.',
    solutionSql: 'ANALYZE TABLE jugadores;',
    checkFn: (e) => e.tables.jugadores?.analyzed
      ? { passed: true, feedback: '¡Estadísticas de jugadores actualizadas!' }
      : { passed: false, feedback: 'Ejecuta ANALYZE TABLE jugadores;' },
    narrative: 'Cientos de traspasos han cambiado la distribución de equipo_id en la tabla jugadores.',
    objective: 'Ejecuta <code>ANALYZE TABLE jugadores;</code>.'
  }),
  makeBinlogExercise({
    id: 97, sport: 'ciclismo', diff: 'Medio', title: 'Retención de Binlogs a 14 Días',
    badSql: '-- Configura una ventana de recuperación de 14 días en expire_logs_days',
    hint1: 'Usa SET GLOBAL expire_logs_days = 14;',
    hint2: 'Permite Point-in-Time Recovery de 2 semanas sin saturar disco.',
    solutionSql: 'SET GLOBAL expire_logs_days = 14;',
    checkFn: (e) => Number(e.variables.expire_logs_days) === 14
      ? { passed: true, feedback: '¡Ventana de 14 días configurada!' }
      : { passed: false, feedback: 'Ejecuta SET GLOBAL expire_logs_days = 14;' },
    narrative: 'Durante las 3 semanas del Tour necesitamos 14 días de binlogs con purgado automático.',
    objective: 'Ejecuta <code>SET GLOBAL expire_logs_days = 14;</code>.'
  }),
  makeBinlogExercise({
    id: 98, sport: 'f1', diff: 'Medio', title: 'Desfragmentar y Analizar Tabla Vueltas',
    initialState: { tables: { vueltas: { rows: 340000, columns: ['id', 'piloto_id'], pk: ['id'], indexes: [] } } },
    badSql: '-- Ejecuta tanto OPTIMIZE TABLE como ANALYZE TABLE sobre vueltas',
    hint1: 'Ejecuta las dos sentencias separadas por punto y coma.',
    hint2: 'OPTIMIZE TABLE vueltas; ANALYZE TABLE vueltas;',
    solutionSql: 'OPTIMIZE TABLE vueltas;\nANALYZE TABLE vueltas;',
    checkFn: (e) => e.tables.vueltas?.optimized && e.tables.vueltas?.analyzed
      ? { passed: true, feedback: '¡Tabla vueltas compactada y con estadísticas frescas!' }
      : { passed: false, feedback: 'Ejecuta tanto OPTIMIZE TABLE vueltas; como ANALYZE TABLE vueltas;' },
    narrative: 'Puesta a punto completa de la tabla de tiempos antes de la clasificación del sábado.',
    objective: 'Ejecuta <code>OPTIMIZE TABLE vueltas;</code> y <code>ANALYZE TABLE vueltas;</code>.'
  }),
  makeBinlogExercise({
    id: 99, sport: 'atletismo', diff: 'Medio', title: 'Retención en Segundos (1 Día = 86400s)',
    badSql: '-- Configura binlog_expire_logs_seconds a 24 horas exactas (86400)',
    hint1: '24 × 3600 = 86400 segundos.',
    hint2: 'SET GLOBAL binlog_expire_logs_seconds = 86400;',
    solutionSql: 'SET GLOBAL binlog_expire_logs_seconds = 86400;',
    checkFn: (e) => Number(e.variables.binlog_expire_logs_seconds) === 86400
      ? { passed: true, feedback: '¡Retención de 24 horas exactas activada!' }
      : { passed: false, feedback: 'Ejecuta SET GLOBAL binlog_expire_logs_seconds = 86400;' },
    narrative: 'El servidor de pruebas olímpicas tiene disco limitado y solo debe retener 24 horas de binlog.',
    objective: 'Configura <code>SET GLOBAL binlog_expire_logs_seconds = 86400;</code>.'
  }),
  makeBinlogExercise({
    id: 100, sport: 'futbol', diff: 'Difícil', title: 'Auditoría + Rotación + Purga Completa LaLiga',
    badSql: '-- 1) Lista binlogs  2) Rota con FLUSH LOGS  3) Purga con BEFORE NOW()',
    hint1: 'SHOW BINARY LOGS; FLUSH LOGS; PURGE BINARY LOGS BEFORE NOW();',
    hint2: 'Lanza las 3 instrucciones en orden.',
    solutionSql: 'SHOW BINARY LOGS;\nFLUSH LOGS;\nPURGE BINARY LOGS BEFORE NOW();',
    checkFn: (e) => e.binlogsListed && e.flushedLogs && e.binlogs.length === 1
      ? { passed: true, feedback: '¡Mantenimiento integral de Binary Logs completado!' }
      : { passed: false, feedback: 'Ejecuta SHOW BINARY LOGS;, FLUSH LOGS; y PURGE BINARY LOGS BEFORE NOW();' },
    narrative: 'Protocolo oficial de cierre de jornada en producción para mantener el volumen /var/lib/mysql sano.',
    objective: 'Inspecciona con <code>SHOW BINARY LOGS;</code>, rota con <code>FLUSH LOGS;</code> y purga con <code>PURGE BINARY LOGS BEFORE NOW();</code>.'
  }),

  // ─── CATEGORÍA 6: SO LINUX Y MOTOR INNODB (E101–E120) ──────────────────
  makeOsExercise({
    id: 101, sport: 'futbol', diff: 'Básico', title: 'Consultar vm.swappiness en Linux',
    badSql: '# Comprueba el valor actual de swappiness en el kernel Linux',
    hint1: 'Los parámetros del kernel se consultan bajo /proc/sys/vm/.',
    hint2: 'Ejecuta: cat /proc/sys/vm/swappiness',
    solutionSql: 'cat /proc/sys/vm/swappiness',
    checkFn: (e) => e.os.inspected.has('swappiness')
      ? { passed: true, feedback: '¡Detectado vm.swappiness = 60 (demasiado alto para MariaDB)!' }
      : { passed: false, feedback: 'Ejecuta: cat /proc/sys/vm/swappiness' },
    narrative: 'Antes de ajustar el kernel del servidor de LaLiga, comprueba qué agresividad de swap tiene Linux.',
    objective: 'Consulta el valor actual ejecutando <code>cat /proc/sys/vm/swappiness</code>.'
  }),
  makeOsExercise({
    id: 102, sport: 'futbol', diff: 'Básico', title: 'Reducir vm.swappiness a 1 en Caliente',
    badSql: '# Evita que MariaDB haga swap ajustando vm.swappiness=1 con sysctl',
    hint1: 'Usa sudo sysctl -w parametro=valor',
    hint2: 'Solución: sudo sysctl -w vm.swappiness=1',
    solutionSql: 'sudo sysctl -w vm.swappiness=1',
    checkFn: (e) => e.os.swappiness === 1
      ? { passed: true, feedback: '¡vm.swappiness = 1! MariaDB mantendrá sus buffers en RAM.' }
      : { passed: false, feedback: 'Aplica: sudo sysctl -w vm.swappiness=1' },
    narrative: 'Si Linux mueve páginas de MariaDB al swap del disco, la latencia se multiplica por 100.',
    objective: 'Cambia swappiness temporalmente a 1 con <code>sudo sysctl -w vm.swappiness=1</code>.'
  }),
  makeOsExercise({
    id: 103, sport: 'nba', diff: 'Medio', title: 'Hacer Permanente vm.swappiness=1',
    badSql: '# Guarda vm.swappiness=1 en /etc/sysctl.conf y aplica sin reiniciar',
    hint1: 'Paso 1: echo "vm.swappiness=1" | sudo tee -a /etc/sysctl.conf',
    hint2: 'Paso 2: sudo sysctl -p',
    solutionSql: 'echo "vm.swappiness=1" | sudo tee -a /etc/sysctl.conf\nsudo sysctl -p',
    checkFn: (e) => e.os.sysctlConf.includes('vm.swappiness=1') && e.os.sysctlApplied
      ? { passed: true, feedback: '¡Configuración persistente en /etc/sysctl.conf y recargada con sysctl -p!' }
      : { passed: false, feedback: 'Añade vm.swappiness=1 a /etc/sysctl.conf con tee -a y recarga con sudo sysctl -p.' },
    narrative: 'Un sysctl -w se pierde al reiniciar el servidor NBA. Hay que persistirlo y aplicarlo en caliente.',
    objective: 'Ejecuta <code>echo "vm.swappiness=1" | sudo tee -a /etc/sysctl.conf</code> y aplica con <code>sudo sysctl -p</code>.'
  }),
  makeOsExercise({
    id: 104, sport: 'f1', diff: 'Básico', title: 'Ajustar vm.dirty_ratio a 10',
    badSql: '# Evita flushes masivos que bloqueen MariaDB bajando vm.dirty_ratio a 10',
    hint1: 'En servidores de BBDD conviene un dirty_ratio de 10 (en vez de 20).',
    hint2: 'Solución: sudo sysctl -w vm.dirty_ratio=10',
    solutionSql: 'sudo sysctl -w vm.dirty_ratio=10',
    checkFn: (e) => e.os.dirty_ratio === 10
      ? { passed: true, feedback: '¡vm.dirty_ratio = 10! Escrituras a disco suaves y constantes.' }
      : { passed: false, feedback: 'Ejecuta: sudo sysctl -w vm.dirty_ratio=10' },
    narrative: 'Con dirty_ratio alto, Linux acumula demasiada RAM sucia y de repente congela el servidor al volcarla a disco.',
    objective: 'Configura <code>sudo sysctl -w vm.dirty_ratio=10</code>.'
  }),
  makeOsExercise({
    id: 105, sport: 'tenis', diff: 'Medio', title: 'Persistir vm.dirty_ratio=10 en sysctl.conf',
    badSql: '# Persiste vm.dirty_ratio=10 en /etc/sysctl.conf y recarga con sysctl -p',
    hint1: 'echo "vm.dirty_ratio=10" | sudo tee -a /etc/sysctl.conf',
    hint2: 'A continuación: sudo sysctl -p',
    solutionSql: 'echo "vm.dirty_ratio=10" | sudo tee -a /etc/sysctl.conf\nsudo sysctl -p',
    checkFn: (e) => e.os.sysctlConf.includes('vm.dirty_ratio=10') && e.os.sysctlApplied
      ? { passed: true, feedback: '¡vm.dirty_ratio=10 guardado y aplicado!' }
      : { passed: false, feedback: 'Persiste vm.dirty_ratio=10 en /etc/sysctl.conf y ejecuta sudo sysctl -p.' },
    narrative: 'Asegura que el ajuste de páginas sucias sobreviva a cualquier reinicio del servidor ATP.',
    objective: 'Guarda <code>vm.dirty_ratio=10</code> en <code>/etc/sysctl.conf</code> y recarga con <code>sudo sysctl -p</code>.'
  }),
  makeOsExercise({
    id: 106, sport: 'ciclismo', diff: 'Básico', title: 'Consultar el I/O Scheduler del Disco SSD',
    badSql: '# Comprueba qué algoritmo I/O Scheduler usa el disco sda',
    hint1: 'Se consulta en /sys/block/sda/queue/scheduler',
    hint2: 'Solución: cat /sys/block/sda/queue/scheduler',
    solutionSql: 'cat /sys/block/sda/queue/scheduler',
    checkFn: (e) => e.os.inspected.has('scheduler')
      ? { passed: true, feedback: '¡Scheduler inspeccionado! Actualmente usa [bfq] en un SSD.' }
      : { passed: false, feedback: 'Ejecuta: cat /sys/block/sda/queue/scheduler' },
    narrative: 'El servidor de etapas usa discos SSD pero sospechamos que tiene un planificador pensado para discos mecánicos.',
    objective: 'Inspecciona el planificador con <code>cat /sys/block/sda/queue/scheduler</code>.'
  }),
  makeOsExercise({
    id: 107, sport: 'f1', diff: 'Medio', title: 'Cambiar I/O Scheduler a mq-deadline para SSD',
    badSql: '# Configura mq-deadline en /sys/block/sda/queue/scheduler',
    hint1: 'En RA5 para SSD se recomienda none o mq-deadline.',
    hint2: 'echo mq-deadline | sudo tee /sys/block/sda/queue/scheduler',
    solutionSql: 'echo mq-deadline | sudo tee /sys/block/sda/queue/scheduler',
    checkFn: (e) => e.os.scheduler === 'mq-deadline' || e.os.scheduler === 'none'
      ? { passed: true, feedback: `¡I/O Scheduler optimizado a '${e.os.scheduler}' para SSD!` }
      : { passed: false, feedback: 'Ejecuta: echo mq-deadline | sudo tee /sys/block/sda/queue/scheduler' },
    narrative: 'Ajusta el I/O Scheduler del SSD de telemetría para minimizar la latencia de escritura InnoDB.',
    objective: 'Establece <code>mq-deadline</code> (o <code>none</code>) con <code>echo mq-deadline | sudo tee /sys/block/sda/queue/scheduler</code>.'
  }),
  makeOsExercise({
    id: 108, sport: 'futbol', diff: 'Básico', title: 'Inspeccionar RAM y Swap con free -h',
    badSql: '# Comprueba la memoria libre, caché y uso de swap en formato legible',
    hint1: 'El comando clásico de memoria en Linux con unidades legibles es free -h.',
    hint2: 'Solución: free -h',
    solutionSql: 'free -h',
    checkFn: (e) => e.os.inspected.has('free')
      ? { passed: true, feedback: '¡Diagnóstico de RAM/Swap realizado!' }
      : { passed: false, feedback: 'Ejecuta: free -h' },
    narrative: 'Verifica si el servidor está empezando a tirar de Swap en hora punta.',
    objective: 'Ejecuta <code>free -h</code> para auditar la memoria del sistema.'
  }),
  makeOsExercise({
    id: 109, sport: 'nba', diff: 'Básico', title: 'Detectar Saturación de Disco con iotop',
    badSql: '# Identifica qué proceso está devorando el I/O de disco',
    hint1: 'En el tema RA5 la herramienta específica para I/O por proceso es iotop.',
    hint2: 'Solución: iotop',
    solutionSql: 'iotop',
    checkFn: (e) => e.os.inspected.has('iotop')
      ? { passed: true, feedback: '¡Detectado mariadbd consumiendo 142 MB/s de lectura!' }
      : { passed: false, feedback: 'Ejecuta: iotop (o sudo iotop)' },
    narrative: 'El disco está al 100% de utilización. Comprueba qué proceso lo está saturando.',
    objective: 'Ejecuta <code>iotop</code> para monitorizar el I/O de disco en tiempo real.'
  }),
  makeOsExercise({
    id: 110, sport: 'atletismo', diff: 'Básico', title: 'Monitorizar CPU y Procesos con htop',
    badSql: '# Revisa el consumo de CPU y RAM de mariadbd en tiempo real',
    hint1: 'Usa htop (o top).',
    hint2: 'Solución: htop',
    solutionSql: 'htop',
    checkFn: (e) => e.os.inspected.has('top')
      ? { passed: true, feedback: '¡Consumo de CPU de mariadbd diagnosticado (94.2%)!' }
      : { passed: false, feedback: 'Ejecuta: htop' },
    narrative: 'Los tiempos de respuesta de la web olímpica se han disparado. Revisa la CPU en tiempo real.',
    objective: 'Ejecuta <code>htop</code> para inspeccionar los procesos.'
  }),
  makeOsExercise({
    id: 111, sport: 'futbol', diff: 'Básico', title: 'Activar el Slow Query Log en MariaDB',
    badSql: '-- Habilita el registro de consultas lentas en caliente',
    hint1: "Usa SET GLOBAL slow_query_log = 'ON';",
    hint2: 'Permite capturar automáticamente las consultas que superen el umbral.',
    solutionSql: "SET GLOBAL slow_query_log = 'ON';",
    checkFn: (e) => String(e.variables.slow_query_log).toUpperCase() === 'ON' || String(e.variables.slow_query_log) === '1'
      ? { passed: true, feedback: '¡Slow Query Log activado para capturar cuellos de botella!' }
      : { passed: false, feedback: "Ejecuta: SET GLOBAL slow_query_log = 'ON';" },
    narrative: 'Queremos registrar automáticamente todas las consultas lentas de la jornada de LaLiga.',
    objective: "Activa el log de consultas lentas con <code>SET GLOBAL slow_query_log = 'ON';</code>."
  }),
  makeOsExercise({
    id: 112, sport: 'nba', diff: 'Medio', title: 'Fijar Umbral de Consulta Lenta a 1 Segundo',
    badSql: '-- Baja long_query_time de 10s a 1s y activa slow_query_log',
    hint1: 'Por defecto 10 segundos es demasiado alto para detectar consultas problemáticas.',
    hint2: "SET GLOBAL slow_query_log = 'ON'; SET GLOBAL long_query_time = 1;",
    solutionSql: "SET GLOBAL slow_query_log = 'ON';\nSET GLOBAL long_query_time = 1;",
    checkFn: (e) => (String(e.variables.slow_query_log).toUpperCase() === 'ON' || String(e.variables.slow_query_log) === '1') && Number(e.variables.long_query_time) === 1
      ? { passed: true, feedback: '¡Cualquier consulta > 1 s quedará registrada en el slow query log!' }
      : { passed: false, feedback: "Activa slow_query_log = 'ON' y establece long_query_time = 1." },
    narrative: 'En una app interactiva de resultados NBA, cualquier consulta de más de 1 segundo ya degrada la experiencia.',
    objective: "Activa <code>slow_query_log = 'ON'</code> y fija <code>SET GLOBAL long_query_time = 1;</code>."
  }),
  makeOsExercise({
    id: 113, sport: 'f1', diff: 'Básico', title: 'Revisar Tamaño del InnoDB Buffer Pool',
    badSql: '-- Inspecciona cuánta RAM tiene asignada innodb_buffer_pool_size',
    hint1: "Usa SHOW VARIABLES LIKE 'innodb_buffer_pool_size';",
    hint2: 'En servidores dedicados se recomienda 60–75% de la RAM.',
    solutionSql: "SHOW VARIABLES LIKE 'innodb_buffer_pool_size';",
    checkFn: (e) => e.varsInspected.has('innodb_buffer_pool_size')
      ? { passed: true, feedback: '¡Detectado buffer pool en solo 128 MB (134217728 bytes)!' }
      : { passed: false, feedback: "Ejecuta SHOW VARIABLES LIKE 'innodb_buffer_pool_size';" },
    narrative: 'El servidor tiene 16 GB de RAM pero sospechamos que MariaDB sigue con el buffer pool por defecto de 128 MB.',
    objective: "Inspecciona <code>SHOW VARIABLES LIKE 'innodb_buffer_pool_size';</code>."
  }),
  makeOsExercise({
    id: 114, sport: 'futbol', diff: 'Medio', title: 'Ampliar InnoDB Buffer Pool a 8 GB en Caliente',
    badSql: '-- Sube innodb_buffer_pool_size a 8589934592 bytes (8 GB)',
    hint1: '8 × 1024 × 1024 × 1024 = 8589934592.',
    hint2: 'Solución: SET GLOBAL innodb_buffer_pool_size = 8589934592;',
    solutionSql: 'SET GLOBAL innodb_buffer_pool_size = 8589934592;',
    checkFn: (e) => Number(e.variables.innodb_buffer_pool_size) === 8589934592
      ? { passed: true, feedback: '¡Buffer Pool ampliado a 8 GB! Tablas e índices ahora residen en RAM.' }
      : { passed: false, feedback: 'Ejecuta SET GLOBAL innodb_buffer_pool_size = 8589934592;' },
    narrative: 'Con 16 GB de RAM dedicados a MariaDB, ampliar el InnoDB Buffer Pool a 8 GB elimina el 90% de lecturas a disco.',
    objective: 'Aplica <code>SET GLOBAL innodb_buffer_pool_size = 8589934592;</code>.'
  }),
  makeOsExercise({
    id: 115, sport: 'tenis', diff: 'Básico', title: 'Ampliar Límite de Conexiones Simultáneas',
    badSql: '-- Sube max_connections a 400 para la final de Roland Garros',
    hint1: 'Por defecto MariaDB permite 151 conexiones.',
    hint2: 'Solución: SET GLOBAL max_connections = 400;',
    solutionSql: 'SET GLOBAL max_connections = 400;',
    checkFn: (e) => Number(e.variables.max_connections) === 400
      ? { passed: true, feedback: '¡max_connections ampliado a 400!' }
      : { passed: false, feedback: 'Ejecuta SET GLOBAL max_connections = 400;' },
    narrative: 'En la final del torneo el tráfico se triplica y los usuarios reciben "Too many connections".',
    objective: 'Ajusta en caliente <code>SET GLOBAL max_connections = 400;</code>.'
  }),
  makeOsExercise({
    id: 116, sport: 'ciclismo', diff: 'Medio', title: 'Ajustar vm.dirty_background_ratio a 5',
    badSql: '# Empieza el volcado en segundo plano al 5% de RAM sucia',
    hint1: 'Usa sudo sysctl -w vm.dirty_background_ratio=5',
    hint2: 'Evita picos de latencia iniciando el flush antes.',
    solutionSql: 'sudo sysctl -w vm.dirty_background_ratio=5',
    checkFn: (e) => e.os.dirty_background_ratio === 5
      ? { passed: true, feedback: '¡vm.dirty_background_ratio = 5 configurado!' }
      : { passed: false, feedback: 'Ejecuta: sudo sysctl -w vm.dirty_background_ratio=5' },
    narrative: 'Comenzar a volcar páginas sucias en segundo plano al 5% evita bloqueos repentinos en escritura.',
    objective: 'Ejecuta <code>sudo sysctl -w vm.dirty_background_ratio=5</code>.'
  }),
  makeOsExercise({
    id: 117, sport: 'atletismo', diff: 'Medio', title: 'Scheduler "none" para Disco NVMe de Alto Rendimiento',
    badSql: '# En discos NVMe el scheduler óptimo es none',
    hint1: 'Redirige none al fichero /sys/block/nvme0n1/queue/scheduler',
    hint2: 'echo none | sudo tee /sys/block/nvme0n1/queue/scheduler',
    solutionSql: 'echo none | sudo tee /sys/block/nvme0n1/queue/scheduler',
    checkFn: (e) => e.os.scheduler === 'none'
      ? { passed: true, feedback: '¡I/O Scheduler en modo none para máxima velocidad NVMe!' }
      : { passed: false, feedback: 'Ejecuta: echo none | sudo tee /sys/block/nvme0n1/queue/scheduler' },
    narrative: 'Los discos NVMe gestionan sus propias colas paralelas en hardware; usar none ahorra sobrecarga de CPU.',
    objective: 'Aplica <code>echo none | sudo tee /sys/block/nvme0n1/queue/scheduler</code>.'
  }),
  makeOsExercise({
    id: 118, sport: 'futbol', diff: 'Difícil', title: 'Afinado Completo de Kernel para MariaDB',
    badSql: '# Aplica vm.swappiness=1 y vm.dirty_ratio=10 en caliente',
    hint1: 'Lanza dos líneas: sudo sysctl -w vm.swappiness=1 y sudo sysctl -w vm.dirty_ratio=10',
    hint2: 'Puedes poner un comando en cada línea.',
    solutionSql: 'sudo sysctl -w vm.swappiness=1\nsudo sysctl -w vm.dirty_ratio=10',
    checkFn: (e) => e.os.swappiness === 1 && e.os.dirty_ratio === 10
      ? { passed: true, feedback: '¡Kernel afinado para BBDD (swappiness=1, dirty_ratio=10)!' }
      : { passed: false, feedback: 'Aplica ambos ajustes: sudo sysctl -w vm.swappiness=1 y sudo sysctl -w vm.dirty_ratio=10.' },
    narrative: 'Prepara el nodo de producción de LaLiga aplicando los dos parámetros estrella de memoria del RA5.',
    objective: 'Aplica <code>sudo sysctl -w vm.swappiness=1</code> y <code>sudo sysctl -w vm.dirty_ratio=10</code>.'
  }),
  makeOsExercise({
    id: 119, sport: 'f1', diff: 'Difícil', title: 'Auditoría Linux Completa (RAM + Disco + Swappiness)',
    badSql: '# Inspecciona RAM (free -h), disco (iotop) y swappiness actual',
    hint1: 'Ejecuta los 3 comandos de diagnóstico uno por línea.',
    hint2: 'free -h / iotop / cat /proc/sys/vm/swappiness',
    solutionSql: 'free -h\niotop\ncat /proc/sys/vm/swappiness',
    checkFn: (e) => e.os.inspected.has('free') && e.os.inspected.has('iotop') && e.os.inspected.has('swappiness')
      ? { passed: true, feedback: '¡Radiografía completa de recursos del servidor Linux completada!' }
      : { passed: false, feedback: 'Ejecuta los 3 comandos: free -h, iotop y cat /proc/sys/vm/swappiness.' },
    narrative: 'Regla de oro del RA5: antes de tocar nada en el SO, mide y documenta el estado real.',
    objective: 'Ejecuta <code>free -h</code>, <code>iotop</code> y <code>cat /proc/sys/vm/swappiness</code>.'
  }),
  makeOsExercise({
    id: 120, sport: 'futbol', diff: 'Difícil', title: 'Despliegue Final de Producción (Kernel + SSD)',
    badSql: '# Persiste vm.swappiness=1 y vm.dirty_ratio=10, recarga sysctl -p y pon mq-deadline en sda',
    hint1: 'Añade ambos a /etc/sysctl.conf con tee -a, ejecuta sudo sysctl -p y ajusta /sys/block/sda/queue/scheduler.',
    hint2: 'Revisa las 4 líneas de solución.',
    solutionSql: 'echo "vm.swappiness=1" | sudo tee -a /etc/sysctl.conf\necho "vm.dirty_ratio=10" | sudo tee -a /etc/sysctl.conf\nsudo sysctl -p\necho mq-deadline | sudo tee /sys/block/sda/queue/scheduler',
    checkFn: (e) => e.os.swappiness === 1 && e.os.dirty_ratio === 10 && e.os.sysctlApplied && (e.os.scheduler === 'mq-deadline' || e.os.scheduler === 'none')
      ? { passed: true, feedback: '¡SERVIDOR DE PRODUCCIÓN BLINDADO AL 100%! Has dominado todo el RA5.' }
      : { passed: false, feedback: 'Persiste vm.swappiness=1 y vm.dirty_ratio=10 en /etc/sysctl.conf, ejecuta sudo sysctl -p y cambia el scheduler de sda a mq-deadline.' },
    narrative: 'Prueba maestra de optimización del sistema operativo para soportar un Clásico con millones de usuarios concurrentes.',
    objective: 'Persiste <code>vm.swappiness=1</code> y <code>vm.dirty_ratio=10</code> en <code>/etc/sysctl.conf</code>, recarga con <code>sudo sysctl -p</code> y configura el scheduler de <code>sda</code> a <code>mq-deadline</code>.'
  })
];

export const FIFA_MAX_EXERCISE_XP = RA5_EXERCISES.reduce((s, e) => s + e.xp, 0);
