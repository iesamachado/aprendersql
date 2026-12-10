/**
 * fifasql/js/optimizer-engine.js
 * Motor simulador interactivo de Optimización de BBDD (2º ASIR RA5):
 * - Índices Clustered (PK) y Non-Clustered (CREATE/DROP INDEX, ALTER TABLE ADD PRIMARY KEY, SHOW INDEX)
 * - Motor EXPLAIN dinámico que cambia su plan (ALL -> ref/range/const, Using index, Using filesort) al crear índices
 * - Análisis de reescritura SQL (evitar SELECT *, WHERE selectivo, orden de OR, SARGability, vistas vs temp tables)
 * - Binary Logs (SHOW BINARY LOGS, FLUSH LOGS, PURGE BINARY LOGS TO/BEFORE, SHOW VARIABLES, SET GLOBAL)
 * - Monitorización performance_schema & sys (full_table_scans, unused_indexes, 95th_percentile, processlist, KILL)
 * - Optimización del SO Linux (sysctl -w, sysctl.conf, sysctl -p, swappiness, dirty_ratio, I/O scheduler, free/iotop)
 * + Efectos de sonido de estadio y entrenamiento (WebAudio API).
 */

function stripComments(input) {
  let out = '';
  let i = 0;
  let inS = false, inD = false;
  while (i < input.length) {
    const c = input[i];
    const n = input[i + 1];
    if (!inS && !inD) {
      if (c === '-' && n === '-') {
        while (i < input.length && input[i] !== '\n') i++;
        continue;
      }
      if (c === '/' && n === '*') {
        i += 2;
        while (i < input.length && !(input[i] === '*' && input[i + 1] === '/')) i++;
        i += 2;
        out += ' ';
        continue;
      }
    }
    if (c === "'" && !inD && input[i - 1] !== '\\') inS = !inS;
    else if (c === '"' && !inS && input[i - 1] !== '\\') inD = !inD;
    out += c;
    i++;
  }
  return out;
}

/** Divide en sentencias separadas por ';' o saltos de línea si son comandos shell Linux */
function splitCommands(raw) {
  const cleaned = stripComments(raw).trim();
  if (!cleaned) return [];

  // Si contiene comandos shell Linux (sin ';', línea por línea) o SQL separado por ';'
  const lines = cleaned.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  const isShellLike = lines.every(l =>
    /^(sudo\s+)?(sysctl|cat|echo|free|top|htop|iotop)\b/i.test(l)
  );
  if (isShellLike) {
    return lines.map(l => l.replace(/;$/, '').trim());
  }

  // División SQL estándar por ';'
  const stmts = [];
  let cur = '';
  let inS = false, inD = false, inB = false;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === "'" && !inD && !inB && cleaned[i - 1] !== '\\') inS = !inS;
    else if (ch === '"' && !inS && !inB && cleaned[i - 1] !== '\\') inD = !inD;
    else if (ch === '`' && !inS && !inD) inB = !inB;
    if (ch === ';' && !inS && !inD && !inB) {
      if (cur.trim()) stmts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) stmts.push(cur.trim());
  return stmts;
}

function unquote(s) {
  const t = String(s || '').trim();
  if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"')) || (t.startsWith('`') && t.endsWith('`'))) {
    return t.slice(1, -1);
  }
  return t;
}

function clone(o) {
  return JSON.parse(JSON.stringify(o));
}

export class OptimizerEngine {
  constructor(spec = {}) {
    this.reset(spec);
  }

  reset(spec = {}) {
    this.dbName = spec.dbName || 'fifa26';
    this.tables = {};
    for (const [tName, tDef] of Object.entries(spec.tables || {})) {
      this.tables[tName.toLowerCase()] = {
        name: tName.toLowerCase(),
        rows: tDef.rows || 120000,
        columns: (tDef.columns || []).map(c => c.toLowerCase()),
        pk: tDef.pk ? (Array.isArray(tDef.pk) ? tDef.pk.map(c => c.toLowerCase()) : [tDef.pk.toLowerCase()]) : null,
        indexes: clone(tDef.indexes || []).map(ix => ({
          name: ix.name.toLowerCase(),
          columns: ix.columns.map(c => c.toLowerCase()),
          unique: Boolean(ix.unique)
        })),
        optimized: false,
        analyzed: false
      };
    }

    this.views = new Map();
    for (const v of (spec.views || [])) {
      this.views.set(v.name.toLowerCase(), { name: v.name.toLowerCase(), sql: v.sql });
    }

    this.variables = {
      log_bin: 'ON',
      expire_logs_days: '0',
      binlog_expire_logs_seconds: '0',
      performance_schema: 'ON',
      innodb_buffer_pool_size: '134217728',
      slow_query_log: 'OFF',
      long_query_time: '10.000000',
      max_connections: '151',
      ...(spec.variables || {})
    };

    this.status = {
      Threads_connected: '18',
      Slow_queries: '142',
      Handler_read_rnd_next: '9842100',
      ...(spec.status || {})
    };

    this.binlogs = clone(spec.binlogs || [
      { name: 'mysql-bin.000001', sizeMb: 512, date: '2026-01-10' },
      { name: 'mysql-bin.000002', sizeMb: 640, date: '2026-01-20' },
      { name: 'mysql-bin.000003', sizeMb: 780, date: '2026-02-01' },
      { name: 'mysql-bin.000004', sizeMb: 890, date: '2026-02-15' }
    ]);
    this.flushedLogs = false;

    this.sysData = {
      slow95: clone(spec.sysSlow95 || [
        { query: 'SELECT * FROM jugadores WHERE nacionalidad = ?', exec_count: 4210, avg_latency: '480 ms', total_latency: '33.6 min', rows_examined_avg: 185000 },
        { query: 'SELECT * FROM partidos ORDER BY fecha_partido DESC', exec_count: 1920, avg_latency: '310 ms', total_latency: '9.9 min', rows_examined_avg: 95000 }
      ]),
      fullScans: clone(spec.sysFullScans || [
        { query: 'SELECT nombre_corto, media FROM jugadores WHERE equipo_id = ?', exec_count: 5830, total_latency: '41.2 min', no_index_used_count: 5830 }
      ]),
      unusedIndexes: clone(spec.sysUnusedIndexes || [
        { object_schema: this.dbName, object_name: 'jugadores', index_name: 'idx_peso_sin_uso' }
      ]),
      redundantIndexes: clone(spec.sysRedundantIndexes || [
        { table_schema: this.dbName, table_name: 'partidos', redundant_index_name: 'idx_liga_dup', dominant_index_name: 'idx_liga_fecha' }
      ]),
      processlist: clone(spec.processlist || [
        { Id: 12, User: 'app_web', Host: '192.168.1.20', db: this.dbName, Command: 'Query', Time: 1, State: 'executing', Info: 'SELECT nombre_corto FROM jugadores WHERE id = 252371' },
        { Id: 47, User: 'reportes', Host: '192.168.1.55', db: this.dbName, Command: 'Query', Time: 482, State: 'Sending data', Info: 'SELECT * FROM partidos CROSS JOIN jugadores' }
      ])
    };

    this.os = {
      swappiness: spec.os?.swappiness ?? 60,
      dirty_ratio: spec.os?.dirty_ratio ?? 20,
      dirty_background_ratio: spec.os?.dirty_background_ratio ?? 10,
      scheduler: spec.os?.scheduler ?? 'bfq',
      sysctlConf: clone(spec.os?.sysctlConf || []),
      sysctlApplied: false,
      inspected: new Set()
    };

    this.history = [];
    this.executedQueries = [];
    this.lastSelect = null;
    this.lastUpdate = null;
    this.explainedQueries = [];
    this.sysQueriesRun = new Set();
    this.killedIds = new Set();
    this.varsInspected = new Set();
    this.binlogsListed = false;
  }

  execute(rawInput) {
    const trimmed = String(rawInput || '').trim();
    if (!trimmed) {
      return { ok: false, error: 'Escribe un comando SQL o de sistema Linux antes de ejecutar.', logs: [], lastResultSet: null };
    }
    const cmds = splitCommands(trimmed);
    if (!cmds.length) {
      return { ok: false, error: 'Solo se encontraron comentarios. Escribe una sentencia ejecutable.', logs: [], lastResultSet: null };
    }

    const logs = [];
    let lastResultSet = null;
    for (const cmd of cmds) {
      try {
        const r = this._execSingle(cmd);
        this.history.push(cmd);
        logs.push({ cmd, message: r.message, type: r.type || 'ok' });
        if (r.resultSet) lastResultSet = r.resultSet;
      } catch (err) {
        return { ok: false, error: err.message, failedCmd: cmd, logs, lastResultSet };
      }
    }
    return { ok: true, logs, lastResultSet };
  }

  _execSingle(cmd) {
    const s = cmd.trim();

    // ─── Comandos Linux de Optimización del SO (Sección 7 RA5) ─────────
    if (/^(sudo\s+)?(sysctl|cat|echo|free|top|htop|iotop)\b/i.test(s)) {
      return this._execLinux(s);
    }

    // ─── Comandos SQL / MariaDB de Optimización ────────────────────────
    if (/^EXPLAIN\b/i.test(s)) return this._execExplain(s);
    if (/^CREATE\s+(UNIQUE\s+)?INDEX\b/i.test(s)) return this._execCreateIndex(s);
    if (/^DROP\s+INDEX\b/i.test(s)) return this._execDropIndex(s);
    if (/^ALTER\s+TABLE\b/i.test(s)) return this._execAlterTable(s);
    if (/^SHOW\s+INDEX(ES)?\b/i.test(s)) return this._execShowIndex(s);
    if (/^CREATE\s+(OR\s+REPLACE\s+)?VIEW\b/i.test(s)) return this._execCreateView(s);
    if (/^CREATE\s+TEMPORARY\s+TABLE\b/i.test(s)) {
      throw new Error('Anti-patrón RA5: evita CREATE TEMPORARY TABLE porque las tablas temporales no tienen índices. Utiliza CREATE VIEW en su lugar.');
    }
    if (/^SHOW\s+(BINARY|MASTER)\s+LOGS$/i.test(s)) return this._execShowBinaryLogs();
    if (/^FLUSH\s+LOGS$/i.test(s)) return this._execFlushLogs();
    if (/^PURGE\s+(BINARY|MASTER)\s+LOGS\b/i.test(s)) return this._execPurgeBinaryLogs(s);
    if (/^SHOW\s+(GLOBAL\s+|SESSION\s+)?VARIABLES\b/i.test(s)) return this._execShowVariables(s);
    if (/^SHOW\s+(GLOBAL\s+|SESSION\s+)?STATUS\b/i.test(s)) return this._execShowStatus(s);
    if (/^SET\s+GLOBAL\b/i.test(s)) return this._execSetGlobal(s);
    if (/^SHOW\s+DATABASES$/i.test(s)) return this._execShowDatabases();
    if (/^SHOW\s+(FULL\s+)?PROCESSLIST$/i.test(s)) return this._execShowProcesslist();
    if (/^KILL\b/i.test(s)) return this._execKill(s);
    if (/^OPTIMIZE\s+TABLE\b/i.test(s)) return this._execMaintainTable(s, 'optimized');
    if (/^ANALYZE\s+TABLE\b/i.test(s)) return this._execMaintainTable(s, 'analyzed');
    if (/^DELETE\s+FROM\b/i.test(s)) return this._execDelete(s);
    if (/^UPDATE\b/i.test(s)) return this._execUpdate(s);
    if (/^SELECT\b/i.test(s)) return this._execSelect(s);

    throw new Error(`ERROR 1064: Comando no reconocido cerca de '${s.slice(0, 50)}'. Revisa la Chuleta RA5.`);
  }

  _execLinux(s) {
    // cat /proc/sys/vm/swappiness
    if (/^cat\s+\/proc\/sys\/vm\/swappiness$/i.test(s)) {
      this.os.inspected.add('swappiness');
      return {
        type: 'query',
        message: `vm.swappiness actual: ${this.os.swappiness}`,
        resultSet: { columns: ['Archivo', 'Valor'], rows: [['/proc/sys/vm/swappiness', String(this.os.swappiness)]] }
      };
    }
    if (/^cat\s+\/proc\/sys\/vm\/dirty_ratio$/i.test(s)) {
      this.os.inspected.add('dirty_ratio');
      return {
        type: 'query',
        message: `vm.dirty_ratio actual: ${this.os.dirty_ratio}`,
        resultSet: { columns: ['Archivo', 'Valor'], rows: [['/proc/sys/vm/dirty_ratio', String(this.os.dirty_ratio)]] }
      };
    }
    const schedCat = s.match(/^cat\s+\/sys\/block\/([a-z0-9]+)\/queue\/scheduler$/i);
    if (schedCat) {
      this.os.inspected.add('scheduler');
      const disp = ['none', 'mq-deadline', 'bfq', 'kyber'].map(x => x === this.os.scheduler ? `[${x}]` : x).join(' ');
      return {
        type: 'query',
        message: `I/O Scheduler de /dev/${schedCat[1]}: ${disp}`,
        resultSet: { columns: ['Dispositivo', 'Scheduler activo'], rows: [[schedCat[1], disp]] }
      };
    }
    // sysctl -w param=val
    const sysW = s.match(/^(?:sudo\s+)?sysctl\s+-w\s+([a-z0-9_.]+)\s*=\s*([a-z0-9_-]+)$/i);
    if (sysW) {
      const param = sysW[1].toLowerCase();
      const val = Number.isNaN(Number(sysW[2])) ? sysW[2] : Number(sysW[2]);
      if (param === 'vm.swappiness') this.os.swappiness = val;
      else if (param === 'vm.dirty_ratio') this.os.dirty_ratio = val;
      else if (param === 'vm.dirty_background_ratio') this.os.dirty_background_ratio = val;
      else throw new Error(`sysctl: parámetro '${param}' no reconocido en este laboratorio.`);
      return { message: `${param} = ${val} (aplicado en caliente en el kernel Linux).` };
    }
    // echo "vm.swappiness=1" | sudo tee -a /etc/sysctl.conf
    const teeConf = s.match(/^echo\s+["']?([a-z0-9_.]+)\s*=\s*([0-9]+)["']?\s*\|\s*(?:sudo\s+)?tee\s+-a\s+\/etc\/sysctl\.conf$/i);
    if (teeConf) {
      const entry = `${teeConf[1].toLowerCase()}=${teeConf[2]}`;
      this.os.sysctlConf.push(entry);
      return { message: `Añadido '${entry}' a /etc/sysctl.conf (recuerda ejecutar 'sudo sysctl -p' para aplicarlo).` };
    }
    // sudo sysctl -p
    if (/^(?:sudo\s+)?sysctl\s+-p$/i.test(s)) {
      this.os.sysctlApplied = true;
      for (const line of this.os.sysctlConf) {
        const [k, v] = line.split('=');
        if (k === 'vm.swappiness') this.os.swappiness = Number(v);
        if (k === 'vm.dirty_ratio') this.os.dirty_ratio = Number(v);
        if (k === 'vm.dirty_background_ratio') this.os.dirty_background_ratio = Number(v);
      }
      return { message: `Configuración de /etc/sysctl.conf recargada sin reiniciar (${this.os.sysctlConf.join(', ') || 'sin cambios pendientes'}).` };
    }
    // echo mq-deadline | sudo tee /sys/block/sda/queue/scheduler
    const teeSched = s.match(/^echo\s+["']?(none|mq-deadline|cfq|noop|bfq)["']?\s*\|\s*(?:sudo\s+)?tee\s+\/sys\/block\/([a-z0-9]+)\/queue\/scheduler$/i);
    if (teeSched) {
      this.os.scheduler = teeSched[1].toLowerCase();
      return { message: `I/O Scheduler de /dev/${teeSched[2]} cambiado a '${this.os.scheduler}'.` };
    }
    // free -h / htop / top / iotop
    if (/^free(\s+-h|\s+-m)?$/i.test(s)) {
      this.os.inspected.add('free');
      return {
        type: 'query',
        message: 'Uso de memoria RAM y Swap del servidor MariaDB:',
        resultSet: {
          columns: ['Tipo', 'Total', 'Usada', 'Libre', 'Buff/Cache', 'Disponible'],
          rows: [
            ['Mem:', '16Gi', '11Gi', '1.2Gi', '3.8Gi', '4.6Gi'],
            ['Swap:', '4.0Gi', this.os.swappiness <= 5 ? '0B' : '2.1Gi', this.os.swappiness <= 5 ? '4.0Gi' : '1.9Gi', '-', '-']
          ]
        }
      };
    }
    if (/^(sudo\s+)?iotop(\b.*)?$/i.test(s)) {
      this.os.inspected.add('iotop');
      return {
        type: 'query',
        message: 'Monitorización de E/S de disco en tiempo real (iotop):',
        resultSet: {
          columns: ['TID', 'USER', 'DISK READ', 'DISK WRITE', 'COMMAND'],
          rows: [
            ['1842', 'mysql', '142.40 M/s', '88.10 M/s', 'mariadbd --basedir=/usr'],
            ['412', 'root', '0.00 B/s', '1.20 M/s', '[jbd2/sda1-8]']
          ]
        }
      };
    }
    if (/^(h?top)(\b.*)?$/i.test(s)) {
      this.os.inspected.add('top');
      return {
        type: 'query',
        message: 'Procesos activos en el servidor:',
        resultSet: {
          columns: ['PID', 'USER', 'CPU%', 'MEM%', 'COMMAND'],
          rows: [
            ['1842', 'mysql', '94.2%', '68.5%', 'mariadbd'],
            ['912', 'www-data', '6.1%', '4.2%', 'php-fpm']
          ]
        }
      };
    }

    throw new Error(`Comando Linux no reconocido en el simulador RA5: '${s}'. Ejemplos: cat /proc/sys/vm/swappiness, sudo sysctl -w vm.swappiness=1, free -h, iotop.`);
  }

  _resolveTableName(raw) {
    const clean = unquote(raw).toLowerCase();
    return clean.includes('.') ? clean.split('.').pop() : clean;
  }

  _execCreateIndex(s) {
    const m = s.match(/^CREATE\s+(UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([A-Za-z0-9_]+)`?\s+ON\s+`?([A-Za-z0-9_.]+)`?\s*\(([^)]+)\)$/i);
    if (!m) throw new Error('ERROR 1064: Sintaxis: CREATE [UNIQUE] INDEX nombre_indice ON tabla(col1, col2);');
    const unique = Boolean(m[1]);
    const idxName = m[2].toLowerCase();
    const tblName = this._resolveTableName(m[3]);
    const cols = m[4].split(',').map(c => unquote(c.replace(/\s+(ASC|DESC)$/i, '')).toLowerCase()).filter(Boolean);

    const tbl = this.tables[tblName];
    if (!tbl) throw new Error(`ERROR 1146: Table '${tblName}' doesn't exist en este escenario.`);
    for (const c of cols) {
      if (tbl.columns.length && !tbl.columns.includes(c)) {
        throw new Error(`ERROR 1072 (42000): Key column '${c}' doesn't exist in table '${tblName}'. Columnas: ${tbl.columns.join(', ')}`);
      }
    }
    if (tbl.indexes.some(ix => ix.name === idxName)) {
      throw new Error(`ERROR 1061 (42000): Duplicate key name '${idxName}' en '${tblName}'.`);
    }
    tbl.indexes.push({ name: idxName, columns: cols, unique });
    return { message: `Query OK — Índice ${unique ? 'UNIQUE ' : 'Non-Clustered '}'${idxName}' creado en ${tblName}(${cols.join(', ')}).` };
  }

  _execDropIndex(s) {
    const m = s.match(/^DROP\s+INDEX\s+(?:IF\s+EXISTS\s+)?`?([A-Za-z0-9_]+)`?\s+ON\s+`?([A-Za-z0-9_.]+)`?$/i);
    if (!m) throw new Error('ERROR 1064: Sintaxis: DROP INDEX nombre_indice ON tabla;');
    const idxName = m[1].toLowerCase();
    const tblName = this._resolveTableName(m[2]);
    const tbl = this.tables[tblName];
    if (!tbl) throw new Error(`ERROR 1146: Table '${tblName}' doesn't exist.`);
    const pos = tbl.indexes.findIndex(ix => ix.name === idxName);
    if (pos === -1) throw new Error(`ERROR 1091 (42000): Can't DROP INDEX '${idxName}' en '${tblName}'; comprueba con SHOW INDEX FROM ${tblName};`);
    tbl.indexes.splice(pos, 1);
    return { message: `Query OK — Índice '${idxName}' eliminado de '${tblName}' (escrituras más rápidas y menos disco).` };
  }

  _execAlterTable(s) {
    const pkM = s.match(/^ALTER\s+TABLE\s+`?([A-Za-z0-9_.]+)`?\s+ADD\s+PRIMARY\s+KEY\s*\(([^)]+)\)$/i);
    if (pkM) {
      const tblName = this._resolveTableName(pkM[1]);
      const cols = pkM[2].split(',').map(c => unquote(c).toLowerCase()).filter(Boolean);
      const tbl = this.tables[tblName];
      if (!tbl) throw new Error(`ERROR 1146: Table '${tblName}' doesn't exist.`);
      for (const c of cols) {
        if (tbl.columns.length && !tbl.columns.includes(c)) {
          throw new Error(`ERROR 1072: Columna '${c}' no existe en '${tblName}'.`);
        }
      }
      tbl.pk = cols;
      return { message: `Query OK — PRIMARY KEY (Clustered Index) añadida en ${tblName}(${cols.join(', ')}).` };
    }
    const addIdx = s.match(/^ALTER\s+TABLE\s+`?([A-Za-z0-9_.]+)`?\s+ADD\s+(UNIQUE\s+)?(?:INDEX|KEY)\s+(?:`?([A-Za-z0-9_]+)`?\s*)?\(([^)]+)\)$/i);
    if (addIdx) {
      const unique = Boolean(addIdx[2]);
      const tblName = this._resolveTableName(addIdx[1]);
      const cols = addIdx[4].split(',').map(c => unquote(c).toLowerCase()).filter(Boolean);
      const idxName = (addIdx[3] || `idx_${cols.join('_')}`).toLowerCase();
      return this._execCreateIndex(`CREATE ${unique ? 'UNIQUE ' : ''}INDEX ${idxName} ON ${tblName}(${cols.join(', ')})`);
    }
    const dropIdx = s.match(/^ALTER\s+TABLE\s+`?([A-Za-z0-9_.]+)`?\s+DROP\s+(?:INDEX|KEY)\s+`?([A-Za-z0-9_]+)`?$/i);
    if (dropIdx) {
      return this._execDropIndex(`DROP INDEX ${dropIdx[2]} ON ${dropIdx[1]}`);
    }
    throw new Error('ERROR 1064: ALTER TABLE soporta ADD PRIMARY KEY (...), ADD INDEX (...) y DROP INDEX ...');
  }

  _execShowIndex(s) {
    const m = s.match(/^SHOW\s+INDEX(?:ES)?\s+(?:FROM|IN)\s+(['`"]?[A-Za-z0-9_.]+['`"]?)$/i);
    if (!m) throw new Error('ERROR 1064: Sintaxis: SHOW INDEX FROM nombre_tabla;');
    const tblName = this._resolveTableName(m[1]);
    const tbl = this.tables[tblName];
    if (!tbl) throw new Error(`ERROR 1146: Table '${tblName}' doesn't exist.`);
    const rows = [];
    if (tbl.pk) {
      tbl.pk.forEach((col, i) => rows.push([tbl.name, 0, 'PRIMARY', i + 1, col, 'BTREE (Clustered)']));
    }
    for (const ix of tbl.indexes) {
      ix.columns.forEach((col, i) => rows.push([tbl.name, ix.unique ? 0 : 1, ix.name, i + 1, col, 'BTREE (Non-Clustered)']));
    }
    return {
      type: 'query',
      message: `${rows.length} entrada(s) de índice en '${tbl.name}'.`,
      resultSet: {
        columns: ['Table', 'Non_unique', 'Key_name', 'Seq_in_index', 'Column_name', 'Index_type'],
        rows
      }
    };
  }

  _execCreateView(s) {
    const m = s.match(/^CREATE\s+(?:OR\s+REPLACE\s+)?VIEW\s+`?([A-Za-z0-9_.]+)`?\s+AS\s+(SELECT\s+[\s\S]+)$/i);
    if (!m) throw new Error('ERROR 1064: Sintaxis: CREATE [OR REPLACE] VIEW nombre_vista AS SELECT ...;');
    const name = this._resolveTableName(m[1]);
    this.views.set(name, { name, sql: m[2].trim() });
    return { message: `Query OK — Vista '${name}' creada (evita tablas temporales sin índices).` };
  }

  _execExplain(s) {
    const inner = s.replace(/^EXPLAIN\s+(?:ANALYZE\s+)?/i, '').trim();
    this.explainedQueries.push(inner);
    const parsed = this._parseSelect(inner);
    const tbl = this.tables[parsed.table];
    if (!tbl) {
      return {
        type: 'query',
        message: 'Plan de ejecución EXPLAIN generado.',
        resultSet: {
          columns: ['id', 'select_type', 'table', 'type', 'possible_keys', 'key', 'rows', 'Extra'],
          rows: [[1, 'SIMPLE', parsed.table || 'tabla', 'ALL', 'NULL', 'NULL', 120000, 'Using where']]
        }
      };
    }

    const plan = this._simulateExplainForTable(tbl, parsed);
    return {
      type: 'query',
      message: `EXPLAIN ejecutado sobre '${tbl.name}': type=${plan.type}, key=${plan.key}, rows=${plan.rows}.`,
      resultSet: {
        columns: ['id', 'select_type', 'table', 'type', 'possible_keys', 'key', 'rows', 'Extra'],
        rows: [[1, 'SIMPLE', tbl.name, plan.type, plan.possibleKeys, plan.key, plan.rows, plan.extra]]
      }
    };
  }

  _simulateExplainForTable(tbl, parsed) {
    const whereCols = parsed.whereCols;
    const orderCols = parsed.orderCols;
    const selectCols = parsed.selectCols;
    const candidates = [];

    if (tbl.pk) candidates.push({ name: 'PRIMARY', columns: tbl.pk, unique: true });
    for (const ix of tbl.indexes) candidates.push(ix);

    // Buscar índice que cubra el prefijo izquierdo de WHERE (y comprobar funciones no SARGables)
    const nonSargable = /\b(YEAR|MONTH|UPPER|LOWER|SUBSTR|SUBSTRING|DATE)\s*\(/i.test(parsed.where) || /LIKE\s+['"]%/i.test(parsed.where);

    let chosen = null;
    if (!nonSargable) {
      for (const cand of candidates) {
        if (whereCols.includes(cand.columns[0])) {
          if (!chosen || cand.columns.length > chosen.columns.length) chosen = cand;
        }
      }
    }

    if (!chosen) {
      const extras = [];
      if (parsed.where) extras.push('Using where');
      if (orderCols.length) extras.push('Using filesort');
      if (parsed.groupCols.length) extras.push('Using temporary; Using filesort');
      return {
        type: 'ALL',
        possibleKeys: 'NULL',
        key: 'NULL',
        rows: tbl.rows,
        extra: extras.join('; ') || 'Full Table Scan'
      };
    }

    const isEq = new RegExp(`\\b${chosen.columns[0]}\\s*=`, 'i').test(parsed.where);
    const type = chosen.unique && isEq ? 'const' : isEq ? 'ref' : 'range';
    const estRows = type === 'const' ? 1 : type === 'ref' ? Math.max(8, Math.round(tbl.rows * 0.004)) : Math.max(25, Math.round(tbl.rows * 0.03));

    const extras = [];
    const coveredByIdx = !parsed.hasStar && selectCols.length > 0 && selectCols.every(c => chosen.columns.includes(c) || (tbl.pk && tbl.pk.includes(c)));
    if (coveredByIdx) extras.push('Using index');
    else if (parsed.where) extras.push('Using index condition');

    if (orderCols.length && !orderCols.every(c => chosen.columns.includes(c))) {
      extras.push('Using filesort');
    }

    return {
      type,
      possibleKeys: chosen.name,
      key: chosen.name,
      rows: estRows,
      extra: extras.join('; ') || 'Using index'
    };
  }

  _parseSelect(s) {
    const m = s.match(/^SELECT\s+(DISTINCT\s+)?([\s\S]+?)\s+FROM\s+`?([A-Za-z0-9_.]+)`?(?:\s+(?:AS\s+)?(?!WHERE\b|GROUP\b|ORDER\b|LIMIT\b|HAVING\b|INNER\b|LEFT\b|RIGHT\b|CROSS\b|JOIN\b|ON\b|UNION\b)([A-Za-z0-9_]+))?([\s\S]*)$/i);
    if (!m) return { raw: s, hasStar: false, selectCols: [], table: '', where: '', whereCols: [], orderCols: [], groupCols: [], limit: null };
    const distinct = Boolean(m[1]);
    const selRaw = m[2].trim();
    const hasStar = /(^|,|\.)\s*\*\s*(,|$)/.test(selRaw);
    const selectCols = hasStar
      ? ['*']
      : selRaw.split(',').map(c => {
          const clean = c.replace(/\s+AS\s+['`"]?[A-Za-z0-9_\sáéíóúñ()]+['`"]?$/i, '').trim();
          const lastDot = clean.lastIndexOf('.');
          return unquote(lastDot !== -1 ? clean.slice(lastDot + 1) : clean).toLowerCase();
        });
    const table = this._resolveTableName(m[3]);
    const rest = m[5] || '';

    const whereM = rest.match(/\bWHERE\s+([\s\S]+?)(?=\bGROUP\s+BY\b|\bORDER\s+BY\b|\bLIMIT\b|$)/i);
    const where = whereM ? whereM[1].trim() : '';
    const whereCols = [];
    for (const cm of where.matchAll(/\b(?:[a-z0-9_]+\.)?([a-z_][a-z0-9_]*)\s*(?:=|!=|<>|>=|<=|>|<|\bIN\b|\bBETWEEN\b|\bLIKE\b)/gi)) {
      const col = cm[1].toLowerCase();
      if (!['and', 'or', 'not', 'where', 'case', 'when'].includes(col)) whereCols.push(col);
    }

    const groupM = rest.match(/\bGROUP\s+BY\s+([\s\S]+?)(?=\bHAVING\b|\bORDER\s+BY\b|\bLIMIT\b|$)/i);
    const groupCols = groupM ? groupM[1].split(',').map(x => this._resolveTableName(x.trim())) : [];

    const orderM = rest.match(/\bORDER\s+BY\s+([\s\S]+?)(?=\bLIMIT\b|$)/i);
    const orderCols = orderM ? orderM[1].split(',').map(x => this._resolveTableName(x.trim().replace(/\s+(ASC|DESC)$/i, '').trim())) : [];

    const limitM = rest.match(/\bLIMIT\s+(\d+)/i);
    const limit = limitM ? Number(limitM[1]) : null;

    return { raw: s, distinct, hasStar, selectCols, table, fullFrom: m[3].toLowerCase(), where, whereCols, groupCols, orderCols, limit };
  }

  _execSelect(s) {
    const parsed = this._parseSelect(s);
    this.lastSelect = parsed;
    this.executedQueries.push(parsed);

    // Consultas a vistas sys.* (Monitorización RA5)
    if (parsed.fullFrom.startsWith('sys.')) {
      const view = parsed.fullFrom.slice(4);
      this.sysQueriesRun.add(view);
      if (view === 'statements_with_runtimes_in_95th_percentile') {
        const rows = this.sysData.slow95.slice(0, parsed.limit || 10);
        return {
          type: 'query',
          message: `${rows.length} consulta(s) en el percentil 95 de latencia (sys).`,
          resultSet: { columns: ['query', 'exec_count', 'avg_latency', 'total_latency', 'rows_examined_avg'], rows: rows.map(r => [r.query, r.exec_count, r.avg_latency, r.total_latency, r.rows_examined_avg]) }
        };
      }
      if (view === 'statements_with_full_table_scans') {
        const rows = this.sysData.fullScans.slice(0, parsed.limit || 10);
        return {
          type: 'query',
          message: `${rows.length} consulta(s) haciendo Full Table Scan detectadas.`,
          resultSet: { columns: ['query', 'exec_count', 'total_latency', 'no_index_used_count'], rows: rows.map(r => [r.query, r.exec_count, r.total_latency, r.no_index_used_count]) }
        };
      }
      if (view === 'schema_unused_indexes') {
        const rows = this.sysData.unusedIndexes;
        return {
          type: 'query',
          message: `${rows.length} índice(s) sin utilizar detectado(s) (candidatos a DROP INDEX).`,
          resultSet: { columns: ['object_schema', 'object_name', 'index_name'], rows: rows.map(r => [r.object_schema, r.object_name, r.index_name]) }
        };
      }
      if (view === 'schema_redundant_indexes') {
        const rows = this.sysData.redundantIndexes;
        return {
          type: 'query',
          message: `${rows.length} índice(s) redundante(s) detectado(s).`,
          resultSet: { columns: ['table_schema', 'table_name', 'redundant_index_name', 'dominant_index_name'], rows: rows.map(r => [r.table_schema, r.table_name, r.redundant_index_name, r.dominant_index_name]) }
        };
      }
      if (view === 'processlist') {
        return this._execShowProcesslist();
      }
      throw new Error(`Vista '${parsed.fullFrom}' no disponible. Vistas sys: statements_with_runtimes_in_95th_percentile, statements_with_full_table_scans, schema_unused_indexes, schema_redundant_indexes, processlist.`);
    }

    return {
      type: 'query',
      message: `Consulta SELECT analizada sobre '${parsed.table}' (${parsed.hasStar ? '⚠️ usa SELECT *' : `${parsed.selectCols.length} columna(s)`}).`,
      resultSet: {
        columns: ['Tabla', 'Proyección', 'WHERE', 'LIMIT'],
        rows: [[parsed.table || '-', parsed.hasStar ? '* (TODO)' : parsed.selectCols.join(', '), parsed.where || '(sin filtro)', parsed.limit ?? '(sin límite)']]
      }
    };
  }

  _execUpdate(s) {
    this.lastUpdate = s;
    return { message: 'Query OK — Operación UPDATE basada en conjuntos ejecutada sin cursores.' };
  }

  _execDelete(s) {
    // Al borrar filas en TablaPesada, los binlogs crecen aún más (escenario Bernat!)
    const last = this.binlogs[this.binlogs.length - 1];
    if (last) last.sizeMb += 120;
    return { message: 'Query OK — Filas eliminadas de la tabla (¡ojo! el binary log sigue ocupando espacio en disco).' };
  }

  _execShowBinaryLogs() {
    this.binlogsListed = true;
    return {
      type: 'query',
      message: `${this.binlogs.length} fichero(s) binary log activos en disco.`,
      resultSet: {
        columns: ['Log_name', 'File_size_MB', 'Date'],
        rows: this.binlogs.map(b => [b.name, `${b.sizeMb} MB`, b.date])
      }
    };
  }

  _execFlushLogs() {
    this.flushedLogs = true;
    const lastNum = this.binlogs.length ? Number(this.binlogs[this.binlogs.length - 1].name.split('.').pop()) : 0;
    const nextName = `mysql-bin.${String(lastNum + 1).padStart(6, '0')}`;
    this.binlogs.push({ name: nextName, sizeMb: 1, date: '2026-03-01' });
    return { message: `Query OK — Logs rotados. Nuevo fichero activo: '${nextName}'.` };
  }

  _execPurgeBinaryLogs(s) {
    const toM = s.match(/^PURGE\s+(?:BINARY|MASTER)\s+LOGS\s+TO\s+['"]([^'"]+)['"]$/i);
    if (toM) {
      const target = toM[1];
      const idx = this.binlogs.findIndex(b => b.name === target);
      if (idx === -1) throw new Error(`ERROR 1373: Target log '${target}' not found. Consulta primero SHOW BINARY LOGS;`);
      const removed = idx;
      this.binlogs = this.binlogs.slice(idx);
      return { message: `Query OK — ${removed} fichero(s) binario(s) anteriores a '${target}' purgados de forma segura.` };
    }
    const beforeM = s.match(/^PURGE\s+(?:BINARY|MASTER)\s+LOGS\s+BEFORE\s+(NOW\(\)|['"][^'"]+['"])$/i);
    if (beforeM) {
      if (this.binlogs.length <= 1) {
        return { message: 'Query OK — Solo queda el log activo actual (ejecuta FLUSH LOGS; primero si quieres rotar el actual).' };
      }
      const removed = this.binlogs.length - 1;
      this.binlogs = [this.binlogs[this.binlogs.length - 1]];
      return { message: `Query OK — ${removed} fichero(s) binario(s) purgados de forma segura. Espacio liberado.` };
    }
    throw new Error("ERROR 1064: Sintaxis: PURGE BINARY LOGS TO 'mysql-bin.00000X'; o PURGE BINARY LOGS BEFORE NOW();");
  }

  _execShowVariables(s) {
    const m = s.match(/LIKE\s+['"]([^'"]+)['"]/i);
    const pat = m ? m[1].toLowerCase().replace(/%/g, '.*') : '.*';
    const rx = new RegExp(`^${pat}$`, 'i');
    const matched = Object.entries(this.variables).filter(([k]) => rx.test(k));
    matched.forEach(([k]) => this.varsInspected.add(k));
    return {
      type: 'query',
      message: `${matched.length} variable(s) encontrada(s).`,
      resultSet: { columns: ['Variable_name', 'Value'], rows: matched }
    };
  }

  _execShowStatus(s) {
    const m = s.match(/LIKE\s+['"]([^'"]+)['"]/i);
    const pat = m ? m[1].toLowerCase().replace(/%/g, '.*') : '.*';
    const rx = new RegExp(`^${pat}$`, 'i');
    const matched = Object.entries(this.status).filter(([k]) => rx.test(k));
    matched.forEach(([k]) => this.varsInspected.add(k.toLowerCase()));
    return {
      type: 'query',
      message: `${matched.length} métrica(s) de estado.`,
      resultSet: { columns: ['Variable_name', 'Value'], rows: matched }
    };
  }

  _execSetGlobal(s) {
    const m = s.match(/^SET\s+GLOBAL\s+([A-Za-z0-9_]+)\s*=\s*(.+)$/i);
    if (!m) throw new Error('ERROR 1064: Sintaxis: SET GLOBAL nombre_variable = valor;');
    const k = m[1].toLowerCase();
    const v = unquote(m[2].trim());
    this.variables[k] = v;
    return { message: `Query OK — Variable global '${k}' establecida a '${v}'.` };
  }

  _execShowDatabases() {
    this.sysQueriesRun.add('show_databases');
    return {
      type: 'query',
      message: 'Bases de datos del servidor:',
      resultSet: { columns: ['Database'], rows: [[this.dbName], ['information_schema'], ['mysql'], ['performance_schema'], ['sys']] }
    };
  }

  _execShowProcesslist() {
    this.sysQueriesRun.add('processlist');
    return {
      type: 'query',
      message: `${this.sysData.processlist.length} conexión(es) activa(s).`,
      resultSet: {
        columns: ['Id', 'User', 'Host', 'db', 'Command', 'Time', 'State', 'Info'],
        rows: this.sysData.processlist.map(p => [p.Id, p.User, p.Host, p.db, p.Command, p.Time, p.State, p.Info])
      }
    };
  }

  _execKill(s) {
    const m = s.match(/^KILL\s+(?:QUERY\s+|CONNECTION\s+)?(\d+)$/i);
    if (!m) throw new Error('ERROR 1064: Sintaxis: KILL id_proceso;');
    const id = Number(m[1]);
    const idx = this.sysData.processlist.findIndex(p => p.Id === id);
    if (idx === -1) throw new Error(`ERROR 1094: Unknown thread id: ${id}. Consulta SHOW FULL PROCESSLIST;`);
    this.sysData.processlist.splice(idx, 1);
    this.killedIds.add(id);
    return { message: `Query OK — Hilo bloqueante #${id} terminado.` };
  }

  _execMaintainTable(s, field) {
    const m = s.match(/^(?:OPTIMIZE|ANALYZE)\s+TABLE\s+`?([A-Za-z0-9_.]+)`?$/i);
    if (!m) throw new Error('ERROR 1064: Sintaxis: OPTIMIZE TABLE nombre_tabla; o ANALYZE TABLE nombre_tabla;');
    const tblName = this._resolveTableName(m[1]);
    const tbl = this.tables[tblName];
    if (!tbl) throw new Error(`ERROR 1146: Table '${tblName}' doesn't exist.`);
    tbl[field] = true;
    return { message: `Query OK — ${field === 'optimized' ? 'Tabla desfragmentada y espacio recuperado' : 'Estadísticas de cardinalidad de índices actualizadas'} en '${tblName}'.` };
  }

  // Helpers para validadores de los 120 ejercicios
  hasIndexOn(table, cols, { unique = false } = {}) {
    const tbl = this.tables[table.toLowerCase()];
    if (!tbl) return false;
    const target = cols.map(c => c.toLowerCase());
    return tbl.indexes.some(ix => {
      if (unique && !ix.unique) return false;
      if (ix.columns.length < target.length) return false;
      return target.every((col, i) => ix.columns[i] === col);
    });
  }

  hasExactIndex(table, cols, { unique = false } = {}) {
    const tbl = this.tables[table.toLowerCase()];
    if (!tbl) return false;
    const target = cols.map(c => c.toLowerCase());
    return tbl.indexes.some(ix => (!unique || ix.unique) && ix.columns.length === target.length && target.every((c, i) => ix.columns[i] === c));
  }

  hasIndexNamed(table, name) {
    const tbl = this.tables[table.toLowerCase()];
    if (!tbl) return false;
    return tbl.indexes.some(ix => ix.name === name.toLowerCase());
  }

  hasPrimaryKey(table, cols) {
    const tbl = this.tables[table.toLowerCase()];
    if (!tbl || !tbl.pk) return false;
    const target = cols.map(c => c.toLowerCase());
    return tbl.pk.length === target.length && target.every((c, i) => tbl.pk[i] === c);
  }
}

export class StadiumSoundFX {
  constructor() {
    this.muted = false;
    this.ctx = null;
  }

  _ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  _tone(freq, dur, type = 'triangle', gainVal = 0.08, delay = 0, endFreq = null) {
    const ctx = this._ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
    g.gain.setValueAtTime(gainVal, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.01);
  }

  playWhistle() {
    this._tone(2450, 0.14, 'sine', 0.06, 0, 2650);
    this._tone(2650, 0.22, 'sine', 0.06, 0.16, 2350);
  }

  playGoal() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this._tone(n, 0.18, 'triangle', 0.1, i * 0.09));
  }

  playUpgrade() {
    [440, 554.37, 659.25, 880].forEach((n, i) => this._tone(n, 0.13, 'triangle', 0.08, i * 0.07));
  }

  playError() {
    this._tone(180, 0.14, 'sawtooth', 0.08, 0, 120);
  }

  playClick() {
    this._tone(520, 0.04, 'sine', 0.04);
  }
}
