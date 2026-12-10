// js/sql-engine-utils.js
// Utilidades compartidas de compatibilidad y evaluación SQL (SQLite / sql.js)
// Usado por task/js/ejercicio.js, admin/js/ejercicios.js y scripts/audit_ejercicios.js

/**
 * Registra funciones de compatibilidad con MariaDB / MySQL en la instancia de SQLite.
 */
export function registerCustomFunctions(db) {
  if (!db || !db.create_function) return;

  // CONCAT: Si algún argumento es NULL en MariaDB devuelve NULL
  const concatCore = (...args) => {
    if (args.some(a => a === null || a === undefined)) return null;
    return args.map(String).join('');
  };

  // Registrar con aridad -1 (variadic nativo de SQLite)
  try {
    const varConcat = (...args) => concatCore(...args);
    Object.defineProperty(varConcat, 'length', { value: -1 });
    db.create_function('CONCAT', varConcat);
  } catch(e) {}

  // Registrar sobrecargas de aridad explícitas (1 a 8 argumentos) para sql.js
  db.create_function('CONCAT', (a) => concatCore(a));
  db.create_function('CONCAT', (a, b) => concatCore(a, b));
  db.create_function('CONCAT', (a, b, c) => concatCore(a, b, c));
  db.create_function('CONCAT', (a, b, c, d) => concatCore(a, b, c, d));
  db.create_function('CONCAT', (a, b, c, d, e) => concatCore(a, b, c, d, e));
  db.create_function('CONCAT', (a, b, c, d, e, f) => concatCore(a, b, c, d, e, f));
  db.create_function('CONCAT', (a, b, c, d, e, f, g) => concatCore(a, b, c, d, e, f, g));
  db.create_function('CONCAT', (a, b, c, d, e, f, g, h) => concatCore(a, b, c, d, e, f, g, h));

  // CONCAT_WS: Ignora NULLs y concatena con el separador
  const concatWsCore = (sep, ...args) => {
    if (sep === null || sep === undefined) return null;
    return args.filter(a => a !== null && a !== undefined).map(String).join(String(sep));
  };

  try {
    const varConcatWs = (...args) => concatWsCore(...args);
    Object.defineProperty(varConcatWs, 'length', { value: -1 });
    db.create_function('CONCAT_WS', varConcatWs);
  } catch(e) {}

  db.create_function('CONCAT_WS', (s, a) => concatWsCore(s, a));
  db.create_function('CONCAT_WS', (s, a, b) => concatWsCore(s, a, b));
  db.create_function('CONCAT_WS', (s, a, b, c) => concatWsCore(s, a, b, c));
  db.create_function('CONCAT_WS', (s, a, b, c, d) => concatWsCore(s, a, b, c, d));
  db.create_function('CONCAT_WS', (s, a, b, c, d, e) => concatWsCore(s, a, b, c, d, e));
  db.create_function('CONCAT_WS', (s, a, b, c, d, e, f) => concatWsCore(s, a, b, c, d, e, f));

  // MONTH: Extrae el mes de una fecha (1-12)
  db.create_function('MONTH', (dateStr) => {
    if (!dateStr) return null;
    const m = String(dateStr).match(/\d{4}-(\d{2})/);
    if (m) return parseInt(m[1], 10);
    const d = new Date(dateStr);
    return isNaN(d) ? null : d.getMonth() + 1;
  });

  // YEAR: Extrae el año (4 dígitos)
  db.create_function('YEAR', (dateStr) => {
    if (!dateStr) return null;
    const m = String(dateStr).match(/^(\d{4})/);
    if (m) return parseInt(m[1], 10);
    const d = new Date(dateStr);
    return isNaN(d) ? null : d.getFullYear();
  });

  // DAY / DAYOFMONTH: Extrae el día del mes (1-31)
  const dayFn = (dateStr) => {
    if (!dateStr) return null;
    const m = String(dateStr).match(/\d{4}-\d{2}-(\d{2})/);
    if (m) return parseInt(m[1], 10);
    const d = new Date(dateStr);
    return isNaN(d) ? null : d.getDate();
  };
  db.create_function('DAY', dayFn);
  db.create_function('DAYOFMONTH', dayFn);

  // NOW / CURRENT_TIMESTAMP
  const nowFn = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
  db.create_function('NOW', nowFn);

  // CURDATE / CURRENT_DATE
  const curdateFn = () => new Date().toISOString().slice(0, 10);
  db.create_function('CURDATE', curdateFn);

  // DATEDIFF: Diferencia en días entre d1 y d2
  db.create_function('DATEDIFF', (d1, d2) => {
    if (!d1 || !d2) return null;
    const t1 = new Date(d1).getTime();
    const t2 = new Date(d2).getTime();
    return Math.round((t1 - t2) / (1000 * 60 * 60 * 24));
  });

  // IF: Operador condicional escalar
  db.create_function('IF', (cond, trueVal, falseVal) => {
    return cond ? trueVal : falseVal;
  });

  // IFNULL: Devuelve defaultVal si val es NULL
  db.create_function('IFNULL', (val, defaultVal) => {
    return (val !== null && val !== undefined) ? val : defaultVal;
  });

  // LENGTH / CHAR_LENGTH
  db.create_function('LENGTH', (str) => (str !== null && str !== undefined) ? String(str).length : null);
  db.create_function('CHAR_LENGTH', (str) => (str !== null && str !== undefined) ? String(str).length : null);

  // DATE_FORMAT básico para formatos habituales
  db.create_function('DATE_FORMAT', (dateStr, format) => {
    if (!dateStr || !format) return null;
    const d = new Date(dateStr);
    if (isNaN(d)) return String(dateStr);
    const y = String(d.getFullYear());
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return String(format).replace(/%Y/g, y).replace(/%m/g, m).replace(/%d/g, day);
  });
}

/**
 * Adapta sentencias de carga DDL desde scripts .sql MySQL a SQLite.
 */
export function adaptSqlScriptForSqlite(sqlText) {
  if (!sqlText) return '';
  return sqlText
    .replace(/drop\s+database\s+if\s+exists\s+\w+\s*;/gi, '')
    .replace(/CREATE\s+DATABASE\s+(IF\s+NOT\s+EXISTS\s+)?\w+\s*;/gi, '')
    .replace(/use\s+\w+\s*;/gi, '')
    .replace(/(INT|INTEGER)\s+AUTO_INCREMENT\s+PRIMARY\s+KEY/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT')
    .replace(/(INT|INTEGER)\s+PRIMARY\s+KEY\s+AUTO_INCREMENT/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT')
    .replace(/INT\s+AUTO_INCREMENT/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT')
    .replace(/AUTO_INCREMENT/gi, '')
    .replace(/UNIQUE\s+KEY\s+\w+\s*\(([^)]+)\)/gi, 'UNIQUE($1)')
    .replace(/ENGINE\s*=\s*\w+/gi, '')
    .replace(/DEFAULT\s+CHARSET\s*=\s*[\w-]+/gi, '')
    .replace(/COLLATE\s*=\s*[\w-]+/gi, '');
}

/**
 * Transforma operadores MariaDB/MySQL no nativos en SQLite (ej. subconsultas ALL/ANY).
 */
export function adaptSqlForSqlite(sql) {
  if (!sql) return sql;
  
  // Adaptar RENAME TABLE a ALTER TABLE RENAME TO (soportado por SQLite)
  sql = sql.replace(/RENAME\s+TABLE\s+(\w+)\s+TO\s+(\w+)/gi, 'ALTER TABLE $1 RENAME TO $2');
  // Adaptar ALTER TABLE CHANGE [COLUMN] a RENAME COLUMN (soportado por SQLite 3.25+)
  sql = sql.replace(/ALTER\s+TABLE\s+([a-zA-Z0-9_`"']+)\s+CHANGE(?:\s+COLUMN)?\s+([a-zA-Z0-9_`"']+)\s+([a-zA-Z0-9_`"']+)(?:\s+[^;]*)?/gi, 'ALTER TABLE $1 RENAME COLUMN $2 TO $3');
  // Adaptar TRUNCATE TABLE a DELETE FROM
  sql = sql.replace(/TRUNCATE\s+(TABLE\s+)?(\w+)/gi, 'DELETE FROM $2');
  // Adaptar AUTO_INCREMENT para CREATE TABLE
  sql = sql
    .replace(/(INT|INTEGER)\s+AUTO_INCREMENT\s+PRIMARY\s+KEY/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT')
    .replace(/(INT|INTEGER)\s+PRIMARY\s+KEY\s+AUTO_INCREMENT/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT')
    .replace(/INT\s+AUTO_INCREMENT/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT')
    .replace(/AUTO_INCREMENT/gi, '');

  // Si es un CREATE TABLE sin IF NOT EXISTS, anteponer DROP TABLE IF EXISTS para permitir idempotencia en ejercicios DDL aislados
  const createMatch = sql.match(/^\s*CREATE\s+TABLE\s+(?!IF\s+NOT\s+EXISTS\s+)([a-zA-Z0-9_`"']+)/i);
  if (createMatch) {
    const tbl = createMatch[1].replace(/[`"']/g, '');
    sql = `DROP TABLE IF EXISTS ${tbl};\n` + sql;
  }

  let res = '';
  let i = 0;
  const regex = /([><]=?|!=|=)\s*(ALL|ANY|SOME)\s*\(/gi;
  let match;
  while ((match = regex.exec(sql)) !== null) {
    res += sql.slice(i, match.index);
    const op = match[1].trim();
    const quantifier = match[2].toUpperCase();
    const startIdx = match.index + match[0].length;
    let depth = 1;
    let endIdx = startIdx;
    while (endIdx < sql.length && depth > 0) {
      if (sql[endIdx] === '(') depth++;
      else if (sql[endIdx] === ')') depth--;
      endIdx++;
    }
    if (depth !== 0) {
      res += match[0];
      i = startIdx;
      continue;
    }
    const subquery = sql.slice(startIdx, endIdx - 1).trim();
    i = endIdx;
    regex.lastIndex = endIdx;
    if ((op === '=' || op === '==') && (quantifier === 'ANY' || quantifier === 'SOME')) {
      res += 'IN (' + subquery + ')';
    } else if ((op === '!=' || op === '<>') && quantifier === 'ALL') {
      res += 'NOT IN (' + subquery + ')';
    } else {
      let orderDir = 'DESC';
      if (op === '>' || op === '>=') {
        orderDir = (quantifier === 'ALL') ? 'DESC' : 'ASC';
      } else if (op === '<' || op === '<=') {
        orderDir = (quantifier === 'ALL') ? 'ASC' : 'DESC';
      }
      res += op + ' (SELECT * FROM (' + subquery + ') AS _sub ORDER BY 1 ' + orderDir + ' LIMIT 1)';
    }
  }
  res += sql.slice(i);
  return res;
}

/**
 * Normaliza valores de celda para comparación robusta.
 */
export function normalizeCell(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') {
    return Math.round(val * 10000) / 10000;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
      const num = parseFloat(trimmed);
      if (!isNaN(num)) return Math.round(num * 10000) / 10000;
    }
    return trimmed;
  }
  return val;
}

export function cellEquals(c1, c2) {
  const n1 = normalizeCell(c1);
  const n2 = normalizeCell(c2);
  if (n1 === null && n2 === null) return true;
  if (n1 === null || n2 === null) return false;
  if (typeof n1 === 'number' && typeof n2 === 'number') {
    return Math.abs(n1 - n2) < 0.0001;
  }
  return String(n1).toLowerCase() === String(n2).toLowerCase();
}

export function rowToKey(row) {
  return row.map(normalizeCell).map(c => {
    if (c === null) return '__NULL__';
    if (typeof c === 'number') return `N:${c}`;
    return `S:${String(c).toLowerCase()}`;
  }).join('|||');
}

/**
 * Desglosa un tipo SQL para análisis y comparación tolerante.
 * Categorías canónicas: integer, real, datetime, time, text, varchar.
 * Detecta si un varchar es "grande" (>= 190 caracteres o sin longitud especificada).
 */
export function parseSqlType(type) {
  if (!type) return { category: '', len: null, isLargeVarchar: false, raw: '' };
  const t = String(type).trim().toLowerCase();

  if (/^(int|integer|tinyint|smallint|mediumint|bigint|boolean|bool)(\s*\(\s*\d+\s*\))?(\s+unsigned)?$/i.test(t)) {
    return { category: 'integer', len: null, isLargeVarchar: false, raw: t };
  }
  if (/^(decimal|numeric|float|double|real)(\s*\(\s*\d+(?:\s*,\s*\d+)?\s*\))?(\s+unsigned)?$/i.test(t)) {
    return { category: 'real', len: null, isLargeVarchar: false, raw: t };
  }
  // DATE, DATETIME y TIMESTAMP se normalizan al tipo temporal 'datetime'
  if (/^(date|datetime|timestamp)$/i.test(t)) {
    return { category: 'datetime', len: null, isLargeVarchar: false, raw: t };
  }
  if (/^(time)$/i.test(t)) {
    return { category: 'time', len: null, isLargeVarchar: false, raw: t };
  }
  if (/^(text|longtext|mediumtext|tinytext)$/i.test(t)) {
    return { category: 'text', len: null, isLargeVarchar: false, raw: t };
  }
  const m = t.match(/^(?:varchar|char)\s*(?:\(\s*(\d+)\s*\))?$/i);
  if (m) {
    const len = m[1] ? parseInt(m[1], 10) : null;
    const isLarge = (len === null || len >= 190);
    return { category: 'varchar', len: len, isLargeVarchar: isLarge, raw: t };
  }
  return { category: t.replace(/\(.*\)/, '').trim(), len: null, isLargeVarchar: false, raw: t };
}

/**
 * Normaliza un tipo SQL a su categoría canónica para compatibilidad.
 */
export function normalizeSqlType(type) {
  return parseSqlType(type).category;
}

/**
 * Comprueba si dos tipos SQL son compatibles en ejercicios DDL:
 * 1. date, datetime y timestamp son equivalentes (se acepta datetime donde la solución pida date).
 * 2. varchar grande (>= 190 caracteres o sin longitud) y text son equivalentes (se acepta varchar grande como text y viceversa).
 * 3. Si se especifica un varchar estándar (len < 190), el tamaño DEBE coincidir con el esperado.
 * 4. Tipos dentro de la misma categoría canónica (integer, real, etc.) son compatibles.
 */
export function areTypesCompatible(typeA, typeB) {
  const pA = parseSqlType(typeA);
  const pB = parseSqlType(typeB);

  // Aceptar varchar grande como text (y viceversa)
  if ((pA.category === 'text' && pB.category === 'varchar' && pB.isLargeVarchar) ||
      (pB.category === 'text' && pA.category === 'varchar' && pA.isLargeVarchar)) {
    return true;
  }

  // Si ambos son varchar: verificar longitud exacta
  if (pA.category === 'varchar' && pB.category === 'varchar') {
    // Si ambos son varchars grandes (ej. 200 y 255), se aceptan como equivalentes a texto largo
    if (pA.isLargeVarchar && pB.isLargeVarchar) return true;
    // Si son varchars estándar, sus longitudes deben coincidir exactamente
    if (pA.len !== null && pB.len !== null) {
      return pA.len === pB.len;
    }
    return pA.len === pB.len;
  }

  if (pA.category === pB.category) return true;

  return false;
}

/**
 * Normaliza valores por defecto para comparaciones en DDL.
 */
function normalizeDefaultValue(val) {
  if (val === null || val === undefined) return null;
  let s = String(val).trim().toLowerCase().replace(/^'|'$/g, '');
  if (s === 'true') return '1';
  if (s === 'false') return '0';
  if (/^(now\(\)|current_timestamp\(\)|current_timestamp)$/i.test(s)) return 'current_timestamp';
  return s;
}

/**
 * Detecta errores tipográficos frecuentes en sentencias SQL que SQLite acepta erróneamente
 * por su tipado dinámico o permisivo (ej. 'nou null', 'no null', 'not nul' en lugar de 'NOT NULL').
 */
export function hasSqlSyntaxTypos(sql) {
  if (!sql) return false;
  return /\b(?:nou|no|non)\s+null\b/i.test(sql)
    || /\bnot\s+nul\b/i.test(sql)
    || /\bnot\s+null{2,}\b/i.test(sql)
    || /\b(?:vachar|varcahr|varchr|vachr|vrchar|varchra)\b/i.test(sql)
    || /\binterger\b/i.test(sql);
}

// Tipos de dato válidos en MariaDB / MySQL (incluyendo alias estándar SQL)
const VALID_MARIADB_TYPES = new Set([
  // Enteros / bits / booleanos
  'TINYINT', 'SMALLINT', 'MEDIUMINT', 'INT', 'INTEGER', 'BIGINT',
  'INT1', 'INT2', 'INT3', 'INT4', 'INT8',
  'BIT', 'BOOL', 'BOOLEAN', 'SERIAL',
  // Decimales / coma flotante
  'DECIMAL', 'DEC', 'NUMERIC', 'FIXED', 'NUMBER',
  'FLOAT', 'DOUBLE', 'DOUBLE PRECISION', 'REAL',
  // Cadenas / binarios / JSON / UUID / ENUM / SET
  'CHAR', 'CHARACTER', 'NCHAR', 'VARCHAR', 'NVARCHAR',
  'CHARACTER VARYING', 'CHAR VARYING', 'NATIONAL CHAR', 'NATIONAL VARCHAR',
  'BINARY', 'VARBINARY',
  'TINYBLOB', 'BLOB', 'MEDIUMBLOB', 'LONGBLOB',
  'TINYTEXT', 'TEXT', 'MEDIUMTEXT', 'LONGTEXT',
  'ENUM', 'SET', 'JSON', 'UUID',
  // Fecha y hora
  'DATE', 'TIME', 'DATETIME', 'TIMESTAMP', 'YEAR',
  // Espaciales
  'GEOMETRY', 'POINT', 'LINESTRING', 'POLYGON',
  'MULTIPOINT', 'MULTILINESTRING', 'MULTIPOLYGON', 'GEOMETRYCOLLECTION'
]);

const COMMON_SUGGESTION_TYPES = [
  'VARCHAR', 'CHAR', 'TEXT', 'INT', 'INTEGER', 'BIGINT', 'TINYINT', 'SMALLINT',
  'DECIMAL', 'NUMERIC', 'FLOAT', 'DOUBLE', 'BOOLEAN', 'BOOL',
  'DATE', 'DATETIME', 'TIMESTAMP', 'TIME', 'YEAR', 'ENUM', 'BLOB', 'JSON'
];

function levenshteinDist(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function suggestMariaDbType(rawType) {
  const upper = String(rawType || '').toUpperCase().trim();
  if (!upper) return null;
  let best = null;
  let bestDist = Infinity;
  for (const candidate of COMMON_SUGGESTION_TYPES) {
    const d = levenshteinDist(upper, candidate);
    if (d < bestDist) {
      bestDist = d;
      best = candidate;
    }
  }
  return bestDist <= 3 ? best : null;
}

/**
 * Divide múltiples sentencias SQL separadas por ';' fuera de cadenas de texto.
 */
function splitSqlStatements(sql) {
  const stmts = [];
  let cur = '';
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && !inDouble && !inBacktick && sql[i - 1] !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && !inBacktick && sql[i - 1] !== '\\') inDouble = !inDouble;
    else if (ch === '`' && !inSingle && !inDouble) inBacktick = !inBacktick;

    if (ch === ';' && !inSingle && !inDouble && !inBacktick) {
      if (cur.trim()) stmts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) stmts.push(cur.trim());
  return stmts;
}

/**
 * Valida que la definición de tipo de una columna comience por un tipo de dato válido en MariaDB.
 */
function validateColumnDataType(colName, typeSpecRaw) {
  const spec = String(typeSpecRaw || '').trim();
  if (!spec) {
    return {
      valid: false,
      error: `Error de sintaxis MariaDB: falta el tipo de dato para la columna "${colName}".`
    };
  }

  // Comprobar tipos compuestos de dos palabras (ej. DOUBLE PRECISION, CHARACTER VARYING)
  const twoWordM = spec.match(/^([A-Za-z_][A-Za-z0-9_]*)\s+([A-Za-z_][A-Za-z0-9_]*)/);
  if (twoWordM) {
    const pair = `${twoWordM[1].toUpperCase()} ${twoWordM[2].toUpperCase()}`;
    if (VALID_MARIADB_TYPES.has(pair)) {
      return { valid: true };
    }
  }

  const oneWordM = spec.match(/^([A-Za-z_][A-Za-z0-9_]*)/);
  if (!oneWordM) {
    return {
      valid: false,
      error: `Error de sintaxis MariaDB: tipo de dato no válido en la columna "${colName}".`
    };
  }

  const baseType = oneWordM[1].toUpperCase();
  if (!VALID_MARIADB_TYPES.has(baseType)) {
    const suggestion = suggestMariaDbType(baseType);
    const hint = suggestion ? ` ¿Quisiste escribir ${suggestion}?` : '';
    return {
      valid: false,
      error: `Error de sintaxis MariaDB: tipo de dato desconocido "${oneWordM[1]}" en la columna "${colName}".${hint}`
    };
  }

  return { valid: true };
}

/**
 * Extrae el bloque entre paréntesis de un CREATE TABLE (...) respetando comillas y paréntesis anidados.
 */
function extractCreateTableBody(stmt) {
  const headerM = stmt.match(/^\s*CREATE\s+(?:TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[`"']?[\w\u00C0-\u024F$]+[`"']?\.)?[`"']?[\w\u00C0-\u024F$]+[`"']?\s*\(/i);
  if (!headerM) return null;
  const openIdx = headerM[0].length - 1;
  let depth = 1;
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  for (let i = openIdx + 1; i < stmt.length; i++) {
    const ch = stmt[i];
    if (ch === "'" && !inDouble && !inBacktick && stmt[i - 1] !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && !inBacktick && stmt[i - 1] !== '\\') inDouble = !inDouble;
    else if (ch === '`' && !inSingle && !inDouble) inBacktick = !inBacktick;
    else if (!inSingle && !inDouble && !inBacktick) {
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0) {
          return stmt.slice(openIdx + 1, i);
        }
      }
    }
  }
  return null;
}

// Identificador SQL compatible con Unicode (ñ, tildes) y comillas/backticks
const SQL_IDENT = '[`"\']?[\\w\\u00C0-\\u024F$]+[`"\']?';
const SQL_IDENT_CAPTURE = '([`"\']?[\\w\\u00C0-\\u024F$]+[`"\']?)';
const RESERVED_CONSTRAINT_KW = new Set(['CHECK', 'FOREIGN', 'PRIMARY', 'UNIQUE', 'INDEX', 'KEY', 'CONSTRAINT']);

function cleanIdent(raw) {
  return String(raw || '').replace(/[`"'\s]/g, '').toLowerCase();
}

function splitTopLevelCommas(str) {
  const parts = [];
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let cur = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "'" && !inDouble && str[i - 1] !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && str[i - 1] !== '\\') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
    }
    if (ch === ',' && depth === 0 && !inSingle && !inDouble) {
      parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

/**
 * Extrae tipo de dato, NOT NULL y DEFAULT de una definición de columna MariaDB
 * limpiando modificadores válidos opcionales (FIRST, AFTER col, UNSIGNED, AUTO_INCREMENT, COMMENT '...').
 */
function parseColumnSpec(typeRestRaw) {
  const typeRest = String(typeRestRaw || '').trim();
  const notNull = /\bNOT\s+NULL\b/i.test(typeRest);
  let defaultVal = null;
  const defM = typeRest.match(/\bDEFAULT\s+('([^']*)'|"([^"]*)"|([^\s,;]+))/i);
  if (defM) {
    defaultVal = (defM[2] !== undefined ? defM[2] : (defM[3] !== undefined ? defM[3] : defM[4])).toLowerCase();
  }
  const colType = typeRest
    .replace(/\bNOT\s+NULL\b/gi, '')
    .replace(/\bNULL\b/gi, '')
    .replace(/\bDEFAULT\s+('([^']*)'|"([^"]*)"|([^\s,;]+))/gi, '')
    .replace(/\bCOMMENT\s+('([^']*)'|"([^"]*)")/gi, '')
    .replace(/\bAFTER\s+[`"']?[\w\u00C0-\u024F$]+[`"']?/gi, '')
    .replace(/\b(FIRST|UNSIGNED|ZEROFILL|AUTO_INCREMENT|PRIMARY\s+KEY|UNIQUE(?:\s+KEY)?)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return { colType, notNull, defaultVal };
}

/**
 * Valida reglas estrictas de sintaxis DDL de MariaDB (antes de ejecutar o comparar en SQLite).
 * Devuelve { valid: true } o { valid: false, error: '...' }.
 */
export function validateMariaDbSyntax(sql) {
  if (!sql || !String(sql).trim()) return { valid: true };
  const stripped = stripSqlComments(String(sql));
  const statements = splitSqlStatements(stripped);

  for (const stmtRaw of statements) {
    const clean = stmtRaw.trim().replace(/;+$/, '').trim();
    if (!clean) continue;

    // 0. Validación de tipos de dato en CREATE TABLE (...)
    const createBody = extractCreateTableBody(clean);
    if (createBody !== null) {
      const items = splitTopLevelCommas(createBody);
      for (const itemRaw of items) {
        const item = itemRaw.trim();
        if (!item) continue;
        // Saltar restricciones / índices a nivel de tabla
        if (/^(?:CONSTRAINT|PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE(?:\s+(?:KEY|INDEX))?|CHECK|INDEX|KEY|FULLTEXT|SPATIAL)\b/i.test(item)) {
          continue;
        }
        const colM = item.match(new RegExp(`^${SQL_IDENT_CAPTURE}\\s+(.+)$`, 'is'));
        if (!colM) {
          return {
            valid: false,
            error: `Error de sintaxis MariaDB: definición de columna incompleta "${item}".`
          };
        }
        const colName = colM[1].replace(/[`"']/g, '');
        const typeCheck = validateColumnDataType(colName, colM[2]);
        if (!typeCheck.valid) return typeCheck;
      }
    }

    // Validación de CONSTRAINT sin nombre en CREATE TABLE o ALTER TABLE
    if (/\bCONSTRAINT\s+(CHECK|FOREIGN\s+KEY|PRIMARY\s+KEY|UNIQUE(?:\s+KEY|\s+INDEX)?)\b/i.test(clean)) {
      return {
        valid: false,
        error: 'Error de sintaxis MariaDB: después de CONSTRAINT es obligatorio especificar un nombre para la restricción (ej. ADD CONSTRAINT uq_nombre UNIQUE (columna)), o bien omitir la palabra CONSTRAINT.'
      };
    }

    // Validación específica de acciones ALTER TABLE según sintaxis oficial de MariaDB
    const alterMatch = clean.match(new RegExp(`^\\s*ALTER\\s+TABLE\\s+${SQL_IDENT_CAPTURE}\\s+(.+)$`, 'is'));
    if (alterMatch) {
      const actions = splitTopLevelCommas(alterMatch[2].trim());
      for (const act of actions) {
        const a = act.trim();
        if (!a) {
          return { valid: false, error: 'Error de sintaxis MariaDB: cláusula vacía tras coma en ALTER TABLE.' };
        }

        // 1. ADD CONSTRAINT sin tipo o sin nombre
        if (/^ADD\s+CONSTRAINT\b/i.test(a)) {
          const mNamed = a.match(new RegExp(`^ADD\\s+CONSTRAINT\\s+${SQL_IDENT_CAPTURE}\\s+(CHECK|FOREIGN\\s+KEY|PRIMARY\\s+KEY|UNIQUE(?:\\s+KEY|\\s+INDEX)?)\\b`, 'i'));
          if (!mNamed) {
            return {
              valid: false,
              error: 'Error de sintaxis MariaDB: ADD CONSTRAINT requiere un nombre de restricción seguido de PRIMARY KEY, FOREIGN KEY, UNIQUE o CHECK (ej. ADD CONSTRAINT fk_nombre FOREIGN KEY (...) REFERENCES ...).'
            };
          }
          const rawName = cleanIdent(mNamed[1]).toUpperCase();
          if (RESERVED_CONSTRAINT_KW.has(rawName)) {
            return {
              valid: false,
              error: `Error de sintaxis MariaDB: "${mNamed[1]}" es una palabra reservada; debes indicar un nombre válido tras ADD CONSTRAINT.`
            };
          }
        } else if (/^ADD\b/i.test(a) && !/^ADD\s+(?:PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE(?:\s+(?:KEY|INDEX))?|CHECK|INDEX|KEY|FULLTEXT|SPATIAL|PARTITION)\b/i.test(a)) {
          // 1b. ADD [COLUMN] col tipo ... (validar tipo de dato MariaDB)
          const addColM = a.match(new RegExp(`^ADD(?:\\s+COLUMN)?\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?${SQL_IDENT_CAPTURE}\\s+(.+)$`, 'is'));
          if (addColM) {
            const colName = addColM[1].replace(/[`"']/g, '');
            const typeCheck = validateColumnDataType(colName, addColM[2]);
            if (!typeCheck.valid) return typeCheck;
          }
        }

        // 2. ALTER [COLUMN] en MariaDB SOLO permite SET DEFAULT o DROP DEFAULT (no cambiar tipo ni NOT NULL)
        if (/^ALTER(?:\s+COLUMN)?\b/i.test(a)) {
          const okMariaAlterCol = new RegExp(`^ALTER(?:\\s+COLUMN)?\\s+${SQL_IDENT}\\s+(SET\\s+DEFAULT\\s+.+|DROP\\s+DEFAULT)$`, 'i').test(a);
          if (!okMariaAlterCol) {
            return {
              valid: false,
              error: 'Error de sintaxis MariaDB: ALTER COLUMN en MariaDB solo permite SET DEFAULT <valor> o DROP DEFAULT. Para cambiar el tipo de dato o NOT NULL usa MODIFY COLUMN (ej. MODIFY COLUMN col VARCHAR(100) NOT NULL).'
            };
          }
        }

        // 3. MODIFY [COLUMN] en MariaDB exige tipo de dato válido (no acepta SET DEFAULT ni omitir tipo)
        if (/^MODIFY(?:\s+COLUMN)?\b/i.test(a)) {
          if (/^MODIFY(?:\s+COLUMN)?\s+[^\s]+\s+(SET\s+DEFAULT|DROP\s+DEFAULT)\b/i.test(a)) {
            return {
              valid: false,
              error: 'Error de sintaxis MariaDB: MODIFY COLUMN no usa SET DEFAULT; escribe el tipo de dato seguido de DEFAULT (ej. MODIFY COLUMN nivel INT DEFAULT 5).'
            };
          }
          const modM = a.match(new RegExp(`^MODIFY(?:\\s+COLUMN)?\\s+${SQL_IDENT_CAPTURE}\\s+(.+)$`, 'i'));
          if (!modM) {
            return {
              valid: false,
              error: 'Error de sintaxis MariaDB: MODIFY COLUMN requiere nombre de columna y tipo de dato (ej. MODIFY COLUMN col VARCHAR(100)).'
            };
          }
          const colName = modM[1].replace(/[`"']/g, '');
          const spec = parseColumnSpec(modM[2]);
          if (!spec.colType) {
            return {
              valid: false,
              error: 'Error de sintaxis MariaDB: MODIFY COLUMN requiere especificar el tipo de dato de la columna (ej. INT, VARCHAR(100), DECIMAL(10,2)).'
            };
          }
          const typeCheck = validateColumnDataType(colName, modM[2]);
          if (!typeCheck.valid) return typeCheck;
        }

        // 4. CHANGE [COLUMN] exige nombre antiguo, nombre nuevo y tipo de dato válido
        if (/^CHANGE(?:\s+COLUMN)?\b/i.test(a)) {
          const chM = a.match(new RegExp(`^CHANGE(?:\\s+COLUMN)?\\s+${SQL_IDENT_CAPTURE}\\s+${SQL_IDENT_CAPTURE}\\s+(.+)$`, 'i'));
          if (!chM || !parseColumnSpec(chM[3]).colType) {
            return {
              valid: false,
              error: 'Error de sintaxis MariaDB: CHANGE COLUMN requiere nombre_antiguo, nombre_nuevo y tipo de dato (ej. CHANGE COLUMN viejo nuevo VARCHAR(100)).'
            };
          }
          const newColName = chM[2].replace(/[`"']/g, '');
          const typeCheck = validateColumnDataType(newColName, chM[3]);
          if (!typeCheck.valid) return typeCheck;
        }
      }
    }

    // Errores tipográficos frecuentes en palabras clave (ej. 'nou null', 'not nul', etc.)
    if (hasSqlSyntaxTypos(clean)) {
      return {
        valid: false,
        error: 'Error de sintaxis MariaDB: posible errata en una palabra clave (revisa NOT NULL, VARCHAR, INTEGER).'
      };
    }
  }

  return { valid: true };
}

/**
 * Parsea una acción individual de un comando ALTER TABLE.
 */
function parseSingleAction(actionStr) {
  const rest = actionStr.trim();
  let match;

  // 1a. ADD CONSTRAINT nombre (CHECK | FOREIGN KEY | PRIMARY KEY | UNIQUE [KEY|INDEX]) ...
  match = rest.match(new RegExp(`^ADD\\s+CONSTRAINT\\s+${SQL_IDENT_CAPTURE}\\s+(CHECK|FOREIGN\\s+KEY|PRIMARY\\s+KEY|UNIQUE(?:\\s+KEY|\\s+INDEX)?)\\s*(.*)$`, 'is'));
  if (match) {
    const cName = cleanIdent(match[1]);
    const cType = match[2].toUpperCase().replace(/\s+/g, ' ').replace(/^UNIQUE\s+(KEY|INDEX)$/, 'UNIQUE');
    const body = match[3].trim().toLowerCase().replace(/\s+/g, ' ');
    return { kind: 'ADD_CONSTRAINT', cName, cType, body, hasConstraintKw: true };
  }

  // 1b. ADD CONSTRAINT sin nombre (se marca como inválido en MariaDB, pero se parsea si viene de una solución legacy)
  match = rest.match(/^ADD\s+CONSTRAINT\s+(CHECK|FOREIGN\s+KEY|PRIMARY\s+KEY|UNIQUE(?:\s+KEY|\s+INDEX)?)\s*(.*)$/is);
  if (match) {
    const cType = match[1].toUpperCase().replace(/\s+/g, ' ').replace(/^UNIQUE\s+(KEY|INDEX)$/, 'UNIQUE');
    const body = match[2].trim().toLowerCase().replace(/\s+/g, ' ');
    return { kind: 'ADD_CONSTRAINT', cName: null, cType, body, hasConstraintKw: true, missingConstraintName: true };
  }

  // 1c. ADD (CHECK | FOREIGN KEY | PRIMARY KEY | UNIQUE [KEY|INDEX]) ... (sin palabra CONSTRAINT -> válido en MariaDB)
  match = rest.match(/^ADD\s+(CHECK|FOREIGN\s+KEY|PRIMARY\s+KEY|UNIQUE(?:\s+KEY|\s+INDEX)?)\s*(.*)$/is);
  if (match) {
    const cType = match[1].toUpperCase().replace(/\s+/g, ' ').replace(/^UNIQUE\s+(KEY|INDEX)$/, 'UNIQUE');
    const body = match[2].trim().toLowerCase().replace(/\s+/g, ' ');
    return { kind: 'ADD_CONSTRAINT', cName: null, cType, body, hasConstraintKw: false };
  }

  // 2. DROP FOREIGN KEY / DROP CONSTRAINT / DROP CHECK / DROP INDEX
  match = rest.match(new RegExp(`^DROP\\s+(FOREIGN\\s+KEY|CONSTRAINT|CHECK|INDEX)\\s+${SQL_IDENT_CAPTURE}$`, 'i'));
  if (match) {
    const dropType = match[1].toUpperCase().replace(/\s+/g, ' ');
    const target = cleanIdent(match[2]);
    return { kind: 'DROP_CONSTRAINT', dropType, target };
  }

  if (/^DROP\s+PRIMARY\s+KEY$/i.test(rest)) {
    return { kind: 'DROP_PK' };
  }

  // 3. DROP [COLUMN]
  match = rest.match(new RegExp(`^DROP(?:\\s+COLUMN)?\\s+${SQL_IDENT_CAPTURE}$`, 'i'));
  if (match) {
    return { kind: 'DROP_COLUMN', colName: cleanIdent(match[1]) };
  }

  // 4. RENAME COLUMN old TO new
  match = rest.match(new RegExp(`^RENAME\\s+COLUMN\\s+${SQL_IDENT_CAPTURE}\\s+TO\\s+${SQL_IDENT_CAPTURE}$`, 'i'));
  if (match) {
    return {
      kind: 'RENAME_COLUMN',
      oldCol: cleanIdent(match[1]),
      newCol: cleanIdent(match[2])
    };
  }

  // 5a. ALTER [COLUMN] col SET DEFAULT val
  match = rest.match(new RegExp(`^ALTER(?:\\s+COLUMN)?\\s+${SQL_IDENT_CAPTURE}\\s+SET\\s+DEFAULT\\s+(.*)$`, 'i'));
  if (match) {
    return {
      kind: 'SET_DEFAULT',
      colName: cleanIdent(match[1]),
      defaultVal: match[2].trim().replace(/^['"]|['"]$/g, '').toLowerCase()
    };
  }

  // 5b. ALTER [COLUMN] col DROP DEFAULT
  match = rest.match(new RegExp(`^ALTER(?:\\s+COLUMN)?\\s+${SQL_IDENT_CAPTURE}\\s+DROP\\s+DEFAULT$`, 'i'));
  if (match) {
    return { kind: 'DROP_DEFAULT', colName: cleanIdent(match[1]) };
  }

  // 6. CHANGE [COLUMN] old new type ...
  match = rest.match(new RegExp(`^CHANGE(?:\\s+COLUMN)?\\s+${SQL_IDENT_CAPTURE}\\s+${SQL_IDENT_CAPTURE}\\s+([^;]+)$`, 'i'));
  if (match) {
    const oldCol = cleanIdent(match[1]);
    const newCol = cleanIdent(match[2]);
    const { colType, notNull, defaultVal } = parseColumnSpec(match[3]);
    return { kind: 'CHANGE_COLUMN', oldCol, newCol, colType, notNull, defaultVal };
  }

  // 7. MODIFY [COLUMN] col type ...
  match = rest.match(new RegExp(`^MODIFY(?:\\s+COLUMN)?\\s+${SQL_IDENT_CAPTURE}\\s+([^;]+)$`, 'i'));
  if (match) {
    const colName = cleanIdent(match[1]);
    const { colType, notNull, defaultVal } = parseColumnSpec(match[2]);
    return { kind: 'MODIFY_COLUMN', colName, colType, notNull, defaultVal };
  }

  // 8. ADD [COLUMN] col type ...
  match = rest.match(new RegExp(`^ADD(?:\\s+COLUMN)?\\s+${SQL_IDENT_CAPTURE}\\s+([^;]+)$`, 'i'));
  if (match) {
    const colName = cleanIdent(match[1]);
    const { colType, notNull, defaultVal } = parseColumnSpec(match[2]);
    return { kind: 'ADD_COLUMN', colName, colType, notNull, defaultVal };
  }

  return { kind: 'RAW', raw: rest };
}

/**
 * Descompone una sentencia ALTER TABLE en su tabla y lista de acciones.
 */
export function parseAlter(sql) {
  if (!sql) return null;
  const clean = sql.trim().replace(/;+$/, '').trim();
  const m = clean.match(new RegExp(`^\\s*ALTER\\s+TABLE\\s+${SQL_IDENT_CAPTURE}\\s+(.+)$`, 'is'));
  if (!m) return null;
  const table = cleanIdent(m[1]);
  const actionsStr = m[2].trim();
  const parts = splitTopLevelCommas(actionsStr);
  const actions = parts.map(parseSingleAction);
  return { table, actions };
}

function compareAction(actA, actS, options = {}) {
  // Equivalencia MariaDB: MODIFY COLUMN col tipo [NOT NULL] DEFAULT val === ALTER COLUMN col SET DEFAULT val
  if (actA.kind === 'MODIFY_COLUMN' && actS.kind === 'SET_DEFAULT') {
    return actA.colName === actS.colName
      && Boolean(actA.colType)
      && actA.defaultVal !== null
      && normalizeDefaultValue(actA.defaultVal) === normalizeDefaultValue(actS.defaultVal);
  }
  // Equivalencia MariaDB: CHANGE COLUMN col col tipo ... === MODIFY COLUMN col tipo ...
  if (actA.kind === 'CHANGE_COLUMN' && actS.kind === 'MODIFY_COLUMN' && actA.oldCol === actA.newCol) {
    if (actA.newCol !== actS.colName) return false;
    if (actA.notNull !== actS.notNull) return false;
    if (!areTypesCompatible(actA.colType, actS.colType)) return false;
    if (actS.defaultVal !== null && normalizeDefaultValue(actA.defaultVal) !== normalizeDefaultValue(actS.defaultVal)) return false;
    return true;
  }
  if (actA.kind === 'CHANGE_COLUMN' && actS.kind === 'SET_DEFAULT' && actA.oldCol === actA.newCol) {
    return actA.newCol === actS.colName
      && Boolean(actA.colType)
      && actA.defaultVal !== null
      && normalizeDefaultValue(actA.defaultVal) === normalizeDefaultValue(actS.defaultVal);
  }
  // Equivalencia MariaDB: RENAME COLUMN viejo TO nuevo <-> CHANGE COLUMN viejo nuevo tipo
  if (actA.kind === 'CHANGE_COLUMN' && actS.kind === 'RENAME_COLUMN') {
    return actA.oldCol === actS.oldCol && actA.newCol === actS.newCol && Boolean(actA.colType);
  }
  if (actA.kind === 'RENAME_COLUMN' && actS.kind === 'CHANGE_COLUMN') {
    return actA.oldCol === actS.oldCol && actA.newCol === actS.newCol;
  }

  if (actA.kind !== actS.kind) return false;

  if (actA.kind === 'MODIFY_COLUMN' || actA.kind === 'ADD_COLUMN') {
    if (actA.colName !== actS.colName) return false;
    if (actA.notNull !== actS.notNull) return false;
    if (!areTypesCompatible(actA.colType, actS.colType)) return false;
    if (actS.defaultVal !== null) {
      if (normalizeDefaultValue(actA.defaultVal) !== normalizeDefaultValue(actS.defaultVal)) return false;
    }
    return true;
  }
  if (actA.kind === 'CHANGE_COLUMN') {
    if (actA.oldCol !== actS.oldCol || actA.newCol !== actS.newCol) return false;
    if (actA.notNull !== actS.notNull) return false;
    if (!areTypesCompatible(actA.colType, actS.colType)) return false;
    if (actS.defaultVal !== null) {
      if (normalizeDefaultValue(actA.defaultVal) !== normalizeDefaultValue(actS.defaultVal)) return false;
    }
    return true;
  }
  if (actA.kind === 'DROP_COLUMN' || actA.kind === 'DROP_DEFAULT') {
    return actA.colName === actS.colName;
  }
  if (actA.kind === 'RENAME_COLUMN') {
    return actA.oldCol === actS.oldCol && actA.newCol === actS.newCol;
  }
  if (actA.kind === 'DROP_PK') {
    return true;
  }
  if (actA.kind === 'DROP_CONSTRAINT') {
    return actA.target === actS.target;
  }
  if (actA.kind === 'SET_DEFAULT') {
    return actA.colName === actS.colName && normalizeDefaultValue(actA.defaultVal) === normalizeDefaultValue(actS.defaultVal);
  }
  if (actA.kind === 'ADD_CONSTRAINT') {
    // Sintaxis MariaDB: si el alumno escribe ADD CONSTRAINT, debe incluir un nombre válido
    if (actA.missingConstraintName) return false;
    if (actS.cType && actA.cType && actS.cType !== actA.cType) return false;

    // Solo exigir el nombre exacto de constraint si el enunciado del ejercicio lo pidió explícitamente
    const enunciado = String(options.enunciado || '').toLowerCase();
    const enunciadoExigeNombre = Boolean(actS.cName && enunciado && enunciado.includes(actS.cName));
    if (enunciadoExigeNombre && actA.cName !== actS.cName) return false;

    const normalizeBody = (b) => String(b || '')
      .replace(/[`"']/g, '')
      .replace(/\s+/g, '')
      .toLowerCase();
    return normalizeBody(actA.body) === normalizeBody(actS.body);
  }
  return (actA.raw || '').replace(/\s+/g, ' ').toLowerCase() === (actS.raw || '').replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Compara semánticamente dos sentencias ALTER TABLE (query alumno vs solución).
 * Valida sintaxis MariaDB, tabla, acciones (en cualquier orden), tipos compatibles, NOT NULL y DEFAULT.
 */
export function compareAlter(queryAlumno, querySolucion, options = {}) {
  if (!queryAlumno || !querySolucion) return false;
  if (!validateMariaDbSyntax(queryAlumno).valid) return false;

  const pA = parseAlter(queryAlumno);
  const pS = parseAlter(querySolucion);
  if (!pA || !pS) return false;
  if (pA.table !== pS.table) return false;
  if (pA.actions.length !== pS.actions.length) return false;

  // Emparejar acciones independientemente del orden cuando hay varias cláusulas separadas por coma
  const used = new Set();
  for (let i = 0; i < pS.actions.length; i++) {
    let matched = false;
    for (let j = 0; j < pA.actions.length; j++) {
      if (used.has(j)) continue;
      if (compareAction(pA.actions[j], pS.actions[i], options)) {
        used.add(j);
        matched = true;
        break;
      }
    }
    if (!matched) return false;
  }
  return true;
}

/**
 * Detecta el tipo de acción DDL principal de una sentencia SQL.
 */
export function extractCommandType(sql) {
  if (!sql) return '';
  const s = String(sql).trim();
  if (/^\s*CREATE\s+TABLE/i.test(s)) return 'CREATE_TABLE';
  if (/^\s*DROP\s+TABLE/i.test(s)) return 'DROP_TABLE';
  if (/^\s*RENAME\s+TABLE/i.test(s)) return 'RENAME_TABLE';
  if (/^\s*ALTER\s+TABLE\s+[^\s]+\s+RENAME(?!\s+(?:COLUMN|INDEX|KEY)\b)/i.test(s)) return 'RENAME_TABLE';
  if (/^\s*ALTER\s+TABLE/i.test(s)) return 'ALTER_TABLE';
  if (/^\s*TRUNCATE\s+(?:TABLE\s+)?/i.test(s)) return 'TRUNCATE_TABLE';
  return '';
}

/**
 * Obtiene todos los nombres de tablas de usuario en una base de datos SQLite.
 */
export function getAllUserTables(db) {
  if (!db || !db.exec) return [];
  try {
    const res = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
    if (!res.length || !res[0].values.length) return [];
    return res[0].values.map(r => String(r[0]).toLowerCase());
  } catch (e) {
    return [];
  }
}

/**
 * Extrae los nombres de tablas mencionados en una query DDL (CREATE/ALTER/DROP TABLE).
 */
function extractTableNames(sql) {
  const tables = new Set();
  const patterns = [
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"']?[\w]+[`"']?)/gi,
    /ALTER\s+TABLE\s+([`"']?[\w]+[`"']?)/gi,
    /DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?([`"']?[\w]+[`"']?)/gi,
    /RENAME\s+TABLE\s+([`"']?[\w]+[`"']?)/gi,
    /ALTER\s+TABLE\s+([`"']?[\w]+[`"']?)\s+RENAME\s+TO\s+([`"']?[\w]+[`"']?)/gi,
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(sql)) !== null) {
      // m[1] es siempre la tabla; m[2] existe en RENAME TO
      [m[1], m[2]].filter(Boolean).forEach(t => tables.add(t.replace(/[`"']/g, '')));
    }
  }
  return [...tables];
}

/**
 * Obtiene la info de columnas de una tabla con PRAGMA table_info.
 * Devuelve null si la tabla no existe.
 */
function getTableInfo(db, tableName) {
  try {
    const res = db.exec(`PRAGMA table_info("${tableName}")`);
    if (!res.length || !res[0].values.length) return null;
    // columns: cid, name, type, notnull, dflt_value, pk
    return res[0].values.map(row => ({
      name: String(row[1]).toLowerCase(),
      type: normalizeSqlType(row[2]),
      rawType: String(row[2] || '').trim(),
      notnull: Number(row[3]),
      dflt_value: row[4] !== null && row[4] !== undefined ? String(row[4]).trim() : null,
      pk: Number(row[5]),
    }));
  } catch (e) {
    return null;
  }
}

/**
 * Compara la estructura DDL resultante en dbAlumno vs dbSolucion.
 * Ejecuta la query_solucion en una copia limpia (dbBase, antes de ejecutar la query del alumno) y compara:
 * 1. Tipo de comando esperado (ej. DROP vs RENAME).
 * 2. Estructura y nombres de todas las tablas de la base de datos (sqlite_master).
 * 3. PRAGMA table_info (columnas, tipos con tamaños de varchar, nullabilidad, pk, defaults) de cada tabla.
 * @param {object} dbAlumno - BD tras ejecutar la query del alumno.
 * @param {string} querySolucion - Sentencia DDL oficial.
 * @param {string} alumnoQuery - Sentencia DDL escrita por el alumno.
 * @param {object|Uint8Array|null} dbBase - Estado inicial de la BD ANTES de ejecutar la query del alumno.
 */
export function compareDDL(dbAlumno, querySolucion, alumnoQuery, dbBase = null, options = {}) {
  if (!dbAlumno || !querySolucion) return false;
  if (alumnoQuery && !validateMariaDbSyntax(alumnoQuery).valid) return false;

  // 1. Validar que la acción DDL solicitada coincida con la ejecutada por el alumno
  if (alumnoQuery) {
    const typeSol = extractCommandType(querySolucion);
    const typeAlum = extractCommandType(alumnoQuery);
    if (typeSol && typeAlum && typeSol !== typeAlum) {
      console.warn(`Acción DDL no coincide: esperada ${typeSol}, recibida ${typeAlum}`);
      return false;
    }
  }

  // 2. Crear una BD limpia (estado previo a la query del alumno) donde ejecutar la solución oficial
  let dbSol;
  try {
    if (dbBase instanceof Uint8Array) {
      dbSol = new dbAlumno.constructor(dbBase);
    } else if (dbBase && typeof dbBase.export === 'function') {
      dbSol = new dbAlumno.constructor(dbBase.export());
    } else if (typeof dbAlumno.export === 'function') {
      dbSol = new dbAlumno.constructor(dbAlumno.export());
    } else {
      dbSol = new dbAlumno.constructor();
    }
    registerCustomFunctions(dbSol);
  } catch (e) {
    dbSol = new dbAlumno.constructor();
  }

  try {
    const adaptedSol = adaptSqlForSqlite(querySolucion);
    dbSol.exec(adaptedSol);
  } catch (e) {
    console.warn('Ejecución solución DDL en SQLite falló (posible sintaxis MySQL/MariaDB no soportada):', e);
    // Si la solución oficial no puede ejecutarse en SQLite pero es un ALTER TABLE, comparar semánticamente
    if (/^\s*ALTER\s+TABLE/i.test(querySolucion)) {
      return compareAlter(alumnoQuery, querySolucion, options);
    }
    return false;
  }

  // 3. Comparar las tablas completas en ambas bases de datos
  const allTablesAlumno = getAllUserTables(dbAlumno);
  const allTablesSol = getAllUserTables(dbSol);

  // Si la cantidad de tablas no coincide, se creó una tabla extra o se renombró en vez de borrar
  if (allTablesAlumno.length !== allTablesSol.length) {
    return false;
  }

  const setAlumno = new Set(allTablesAlumno);
  for (const t of allTablesSol) {
    if (!setAlumno.has(t)) return false;
  }

  // 4. Comparar columnas y restricciones de cada tabla existente
  for (const table of allTablesSol) {
    const colsAlumno = getTableInfo(dbAlumno, table);
    const colsSol = getTableInfo(dbSol, table);

    if (!colsAlumno && colsSol) return false;
    if (!colsAlumno && !colsSol) continue;
    if (colsAlumno && !colsSol) return false;

    // Comparar columnas (conjunto, insensible al orden)
    if (colsAlumno.length !== colsSol.length) return false;

    const byName = arr => Object.fromEntries(arr.map(c => [c.name, c]));
    const mapA = byName(colsAlumno);
    const mapS = byName(colsSol);

    for (const name of Object.keys(mapS)) {
      const cA = mapA[name];
      const cS = mapS[name];
      if (!cA) return false; // columna de la solución no existe en el alumno
      if (!areTypesCompatible(cA.rawType || cA.type, cS.rawType || cS.type)) return false;
      if (cA.notnull !== cS.notnull) return false;
      if (cA.pk !== cS.pk) return false;
      // dflt_value: comparar como strings normalizados
      const dA = normalizeDefaultValue(cA.dflt_value);
      const dS = normalizeDefaultValue(cS.dflt_value);
      if (dA !== dS) return false;
    }
  }
  return true;
}

// ============================================================================
// VALIDADOR SINTÁCTICO Y SEMÁNTICO DE COMANDOS DCL (MariaDB / MySQL)
// ============================================================================

/**
 * Detecta si una sentencia SQL pertenece al ámbito DCL / Seguridad (Tema 3 - 2º ASIR):
 * Usuarios, Privilegios (GRANT/REVOKE/SHOW GRANTS/FLUSH PRIVILEGES), Roles,
 * Vistas de seguridad (CREATE/DROP VIEW) y Sinónimos (CREATE/DROP SYNONYM).
 */
export function isDCLQuery(sql) {
  if (!sql) return false;
  const clean = stripSqlComments(sql).trim();
  if (!clean) return false;
  return /^(CREATE\s+(OR\s+REPLACE\s+)?(PUBLIC\s+)?SYNONYM\b|DROP\s+(PUBLIC\s+)?SYNONYM\b|CREATE\s+(OR\s+REPLACE\s+)?(SQL\s+SECURITY\s+(DEFINER|INVOKER)\s+)?VIEW\b|DROP\s+VIEW\b|CREATE\s+USER\b|ALTER\s+USER\b|RENAME\s+USER\b|DROP\s+USER\b|GRANT\b|REVOKE\b|SHOW\s+GRANTS\b|FLUSH\s+PRIVILEGES\b|CREATE\s+(OR\s+REPLACE\s+)?ROLE\b|DROP\s+ROLE\b|SET\s+(DEFAULT\s+)?ROLE\b)/i.test(clean);
}

/**
 * Elimina comentarios SQL (-- línea y /* bloque *\/) respetando cadenas entre comillas.
 */
function stripSqlComments(sql) {
  let out = '';
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (inSingle) {
      out += ch;
      if (ch === '\\' && i + 1 < sql.length) { out += next; i += 2; continue; }
      if (ch === "'" && next === "'") { out += next; i += 2; continue; }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }
    if (inDouble) {
      out += ch;
      if (ch === '\\' && i + 1 < sql.length) { out += next; i += 2; continue; }
      if (ch === '"' && next === '"') { out += next; i += 2; continue; }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }
    if (inBacktick) {
      out += ch;
      if (ch === '`') inBacktick = false;
      i++;
      continue;
    }
    if (ch === "'") { inSingle = true; out += ch; i++; continue; }
    if (ch === '"') { inDouble = true; out += ch; i++; continue; }
    if (ch === '`') { inBacktick = true; out += ch; i++; continue; }
    if (ch === '-' && next === '-') {
      i += 2;
      while (i < sql.length && sql[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

/**
 * Tokenizador léxico para comandos DCL de MariaDB.
 */
function tokenizeDCL(sql) {
  const clean = stripSqlComments(sql).trim();
  if (!clean) return { error: 'La sentencia SQL está vacía.' };
  const tokens = [];
  let i = 0;
  while (i < clean.length) {
    const ch = clean[i];
    if (/\s/.test(ch)) { i++; continue; }

    // Cadenas entre comillas simples o dobles
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i++;
      let val = '';
      let closed = false;
      while (i < clean.length) {
        if (clean[i] === '\\' && i + 1 < clean.length) {
          val += clean[i + 1];
          i += 2;
          continue;
        }
        if (clean[i] === quote) {
          if (clean[i + 1] === quote) {
            val += quote;
            i += 2;
            continue;
          }
          closed = true;
          i++;
          break;
        }
        val += clean[i];
        i++;
      }
      if (!closed) {
        return { error: `Error de sintaxis: cadena entre comillas (${quote}) sin cerrar.` };
      }
      tokens.push({ type: 'STRING', value: val, quote });
      continue;
    }

    // Identificadores entre backticks
    if (ch === '`') {
      i++;
      let val = '';
      let closed = false;
      while (i < clean.length) {
        if (clean[i] === '`') {
          closed = true;
          i++;
          break;
        }
        val += clean[i];
        i++;
      }
      if (!closed) {
        return { error: 'Error de sintaxis: identificador entre comillas invertidas (`) sin cerrar.' };
      }
      tokens.push({ type: 'IDENT', value: val, quoted: true });
      continue;
    }

    // Símbolos de 2 caracteres
    if ((ch === '<' && (clean[i + 1] === '=' || clean[i + 1] === '>')) ||
        (ch === '>' && clean[i + 1] === '=') ||
        (ch === '!' && clean[i + 1] === '=')) {
      tokens.push({ type: 'SYMBOL', value: ch + clean[i + 1] });
      i += 2;
      continue;
    }

    // Símbolos de 1 carácter
    if ('*.,@();=<>'.includes(ch)) {
      tokens.push({ type: 'SYMBOL', value: ch });
      i++;
      continue;
    }

    // Números
    if (/\d/.test(ch)) {
      let val = '';
      while (i < clean.length && /[\d.]/.test(clean[i])) {
        val += clean[i++];
      }
      tokens.push({ type: 'NUMBER', value: val });
      continue;
    }

    // Palabras clave / Identificadores
    if (/[a-zA-ZáéíóúñÁÉÍÓÚÑüÜ_$]/.test(ch)) {
      let val = '';
      while (i < clean.length && /[a-zA-Z0-9áéíóúñÁÉÍÓÚÑüÜ_$]/.test(clean[i])) {
        val += clean[i++];
      }
      tokens.push({ type: 'IDENT', value: val, upper: val.toUpperCase() });
      continue;
    }

    return { error: `Error de sintaxis: carácter inesperado '${ch}'.` };
  }

  // Quitar punto y coma final opcional (solo uno)
  if (tokens.length && tokens[tokens.length - 1].type === 'SYMBOL' && tokens[tokens.length - 1].value === ';') {
    tokens.pop();
  }
  if (!tokens.length) return { error: 'La sentencia SQL está vacía.' };
  // Rechazar múltiples sentencias separadas por ';'
  if (tokens.some(t => t.type === 'SYMBOL' && t.value === ';')) {
    return { error: 'Error de sintaxis: introduce una única sentencia SQL válida.' };
  }
  return { tokens, clean };
}

const VALID_SINGLE_PRIVS = new Set([
  'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'EXECUTE',
  'CREATE', 'ALTER', 'DROP', 'INDEX', 'TRIGGER', 'EVENT', 'REFERENCES',
  'PROCESS', 'RELOAD', 'SHUTDOWN', 'SUPER', 'FILE', 'USAGE', 'ALL'
]);

const VALID_MULTI_PRIVS = [
  ['CREATE', 'TEMPORARY', 'TABLES'],
  ['ALL', 'PRIVILEGES'],
  ['CREATE', 'VIEW'],
  ['SHOW', 'VIEW'],
  ['CREATE', 'ROUTINE'],
  ['ALTER', 'ROUTINE'],
  ['CREATE', 'USER'],
  ['GRANT', 'OPTION'],
  ['SHOW', 'DATABASES'],
  ['LOCK', 'TABLES']
];

const COLUMN_PRIVS = new Set(['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']);

export const DCL_CMD_LABELS = {
  CREATE_USER: 'CREATE USER',
  ALTER_USER: 'ALTER USER',
  RENAME_USER: 'RENAME USER',
  DROP_USER: 'DROP USER',
  GRANT_PRIVS: 'GRANT (privilegios)',
  GRANT_ROLE: 'GRANT (asignación de rol)',
  REVOKE_PRIVS: 'REVOKE (privilegios)',
  REVOKE_ALL: 'REVOKE ALL PRIVILEGES, GRANT OPTION',
  REVOKE_ROLE: 'REVOKE (revocación de rol)',
  SHOW_GRANTS: 'SHOW GRANTS',
  FLUSH_PRIVILEGES: 'FLUSH PRIVILEGES',
  CREATE_ROLE: 'CREATE ROLE',
  DROP_ROLE: 'DROP ROLE',
  SET_ROLE: 'SET ROLE',
  SET_DEFAULT_ROLE: 'SET DEFAULT ROLE',
  CREATE_VIEW: 'CREATE VIEW',
  DROP_VIEW: 'DROP VIEW',
  CREATE_SYNONYM: 'CREATE SYNONYM',
  DROP_SYNONYM: 'DROP SYNONYM'
};

/**
 * Parsea una sentencia DCL de MariaDB y devuelve un AST estructurado o un error sintáctico detallado.
 */
export function parseDCL(sql) {
  if (!sql || !String(sql).trim()) {
    return { ok: false, error: 'La sentencia SQL está vacía.' };
  }

  const cleanNoComments = stripSqlComments(String(sql)).trim().replace(/;\s*$/, '').trim();
  if (!cleanNoComments) {
    return { ok: false, error: 'La sentencia SQL está vacía.' };
  }

  // Caso especial: CREATE [OR REPLACE] [SQL SECURITY DEFINER|INVOKER] VIEW ... AS SELECT ... [WITH [CASCADED|LOCAL] CHECK OPTION]
  // Se analiza cabecera + sufijo con precisión y se extrae el SELECT interno para validarlo en SQLite
  if (/^CREATE\s+(?:OR\s+REPLACE\s+)?(?:SQL\s+SECURITY\s+(?:DEFINER|INVOKER)\s+)?VIEW\b/i.test(cleanNoComments)) {
    return parseCreateViewDCL(cleanNoComments);
  }

  const lex = tokenizeDCL(cleanNoComments);
  if (lex.error) return { ok: false, error: lex.error };
  const tokens = lex.tokens;
  let pos = 0;

  const peek = (offset = 0) => tokens[pos + offset] || null;
  const eof = () => pos >= tokens.length;
  const isKw = (word, offset = 0) => {
    const t = peek(offset);
    return !!(t && t.type === 'IDENT' && !t.quoted && t.upper === word);
  };
  const isSym = (sym, offset = 0) => {
    const t = peek(offset);
    return !!(t && t.type === 'SYMBOL' && t.value === sym);
  };
  const matchKw = (...words) => {
    for (let k = 0; k < words.length; k++) {
      if (!isKw(words[k], k)) return false;
    }
    pos += words.length;
    return true;
  };
  const expectKw = (word) => {
    if (!isKw(word)) {
      const got = peek() ? `'${peek().value}'` : 'fin de sentencia';
      throw new Error(`Error de sintaxis: se esperaba '${word}' y se encontró ${got}.`);
    }
    pos++;
  };
  const expectEnd = () => {
    if (!eof()) {
      throw new Error(`Error de sintaxis: elemento inesperado '${peek().value}' al final de la sentencia.`);
    }
  };

  // Parsea 'usuario'@'host' (o usuario@host, o solo 'nombre' si allowNoHost)
  const parseAccount = (allowNoHost = false) => {
    const t = peek();
    if (!t || (t.type !== 'STRING' && t.type !== 'IDENT')) {
      throw new Error("Error de sintaxis: se esperaba un nombre de cuenta (ej. 'usuario'@'host').");
    }
    if (t.type === 'STRING' && t.value.includes('@')) {
      throw new Error("Error de sintaxis: el usuario y el host deben ir entre comillas por separado: 'usuario'@'host' (no 'usuario@host').");
    }
    pos++;
    const user = t.value;
    if (isSym('@')) {
      pos++;
      const h = peek();
      if (!h || (h.type !== 'STRING' && h.type !== 'IDENT')) {
        throw new Error("Error de sintaxis: falta especificar el host tras '@' (ej. 'localhost', '%' o '192.168.1.%').");
      }
      pos++;
      return { user: user.toLowerCase(), host: h.value.toLowerCase(), hasHost: true };
    }
    if (!allowNoHost) {
      throw new Error(`Error de sintaxis: falta especificar el host (@'...') para la cuenta '${user}'.`);
    }
    return { user: user.toLowerCase(), host: null, hasHost: false };
  };

  // Parsea un nombre de rol ('rol_x' o rol_x)
  const parseRoleName = () => {
    const t = peek();
    if (!t || (t.type !== 'STRING' && t.type !== 'IDENT')) {
      throw new Error("Error de sintaxis: se esperaba un nombre de rol (ej. 'rol_ejemplo').");
    }
    if (t.type === 'STRING' && t.value.includes('@')) {
      throw new Error("Error de sintaxis: un nombre de rol no debe llevar '@host'.");
    }
    pos++;
    return t.value.toLowerCase();
  };

  // Parsea un identificador de objeto (db.tabla, tabla, etc.)
  const parseIdentName = (label = 'identificador') => {
    const t = peek();
    if (!t || (t.type !== 'IDENT' && t.type !== 'STRING')) {
      throw new Error(`Error de sintaxis: se esperaba un ${label}.`);
    }
    if (t.type === 'STRING') {
      throw new Error(`Error de sintaxis: el ${label} '${t.value}' no debe ir entre comillas simples; usa el identificador directamente o con comillas invertidas (\`).`);
    }
    pos++;
    return t.value.toLowerCase();
  };

  // Parsea una lista de privilegios (incluyendo privilegios por columna)
  const parsePrivList = () => {
    const privs = [];
    while (true) {
      let matchedPriv = null;
      for (const multi of VALID_MULTI_PRIVS) {
        if (multi.every((w, idx) => isKw(w, idx))) {
          pos += multi.length;
          matchedPriv = multi.join(' ');
          break;
        }
      }
      if (!matchedPriv) {
        const t = peek();
        if (!t || t.type !== 'IDENT' || t.quoted) {
          throw new Error(`Error de sintaxis: se esperaba un privilegio válido y se encontró ${t ? `'${t.value}'` : 'fin de sentencia'}.`);
        }
        if (!VALID_SINGLE_PRIVS.has(t.upper)) {
          throw new Error(`Error de sintaxis: privilegio MariaDB no reconocido '${t.value}'.`);
        }
        pos++;
        matchedPriv = t.upper;
      }

      if (matchedPriv === 'ALL') matchedPriv = 'ALL PRIVILEGES';

      let columns = null;
      if (isSym('(')) {
        if (!COLUMN_PRIVS.has(matchedPriv)) {
          throw new Error(`Error de sintaxis: el privilegio ${matchedPriv} no admite lista de columnas.`);
        }
        pos++; // consumir '('
        columns = [];
        while (true) {
          const col = parseIdentName('nombre de columna');
          columns.push(col);
          if (isSym(',')) { pos++; continue; }
          if (isSym(')')) { pos++; break; }
          throw new Error("Error de sintaxis: se esperaba ',' o ')' en la lista de columnas.");
        }
        if (!columns.length) {
          throw new Error('Error de sintaxis: la lista de columnas no puede estar vacía.');
        }
        columns = [...new Set(columns)].sort();
      }

      privs.push({ name: matchedPriv, columns });

      if (isSym(',')) {
        pos++;
        continue;
      }
      break;
    }
    return privs;
  };

  // Parsea el objetivo tras ON: [PROCEDURE|FUNCTION] (*.* | db.* | db.tabla | tabla)
  const parseObjectTarget = () => {
    let routineType = null;
    if (matchKw('PROCEDURE')) routineType = 'PROCEDURE';
    else if (matchKw('FUNCTION')) routineType = 'FUNCTION';

    if (isSym('*')) {
      pos++;
      if (!isSym('.') || !isSym('*', 1)) {
        throw new Error('Error de sintaxis: para nivel global debes escribir ON *.*');
      }
      pos += 2;
      if (routineType) {
        throw new Error(`Error de sintaxis: ${routineType} requiere un nombre concreto (bd.rutina), no *.*.`);
      }
      return { routineType: null, scope: 'GLOBAL', db: '*', table: '*' };
    }

    const first = parseIdentName('nombre de base de datos o tabla');
    if (isSym('.')) {
      pos++;
      if (isSym('*')) {
        pos++;
        if (routineType) {
          throw new Error(`Error de sintaxis: ${routineType} requiere un nombre de rutina concreto, no *.`);
        }
        return { routineType: null, scope: 'DB', db: first, table: '*' };
      }
      const second = parseIdentName('nombre de tabla, vista o rutina');
      return { routineType, scope: routineType ? 'ROUTINE' : 'TABLE', db: first, table: second };
    }
    return { routineType, scope: routineType ? 'ROUTINE_UNQUALIFIED' : 'TABLE_UNQUALIFIED', db: null, table: first };
  };

  // Parsea opciones de usuario (IDENTIFIED BY, REQUIRE SSL, ACCOUNT LOCK/UNLOCK, PASSWORD EXPIRE)
  const parseUserOptions = (requiredAtLeastOne = false) => {
    const opts = { password: null, requireSsl: null, accountLock: null, passwordExpire: false };
    let count = 0;
    while (!eof()) {
      if (matchKw('IDENTIFIED', 'BY')) {
        const p = peek();
        if (!p || p.type !== 'STRING') {
          throw new Error("Error de sintaxis: la contraseña tras IDENTIFIED BY debe ir entre comillas simples (ej. IDENTIFIED BY 'Clave123!').");
        }
        pos++;
        opts.password = p.value;
        count++;
        continue;
      }
      if (matchKw('ACCOUNT', 'LOCK')) { opts.accountLock = 'LOCK'; count++; continue; }
      if (matchKw('ACCOUNT', 'UNLOCK')) { opts.accountLock = 'UNLOCK'; count++; continue; }
      if (matchKw('REQUIRE', 'SSL')) { opts.requireSsl = 'SSL'; count++; continue; }
      if (matchKw('REQUIRE', 'NONE')) { opts.requireSsl = 'NONE'; count++; continue; }
      if (matchKw('PASSWORD', 'EXPIRE')) { opts.passwordExpire = true; count++; continue; }
      break;
    }
    if (requiredAtLeastOne && count === 0) {
      throw new Error('Error de sintaxis: falta indicar la modificación a aplicar (IDENTIFIED BY, ACCOUNT LOCK/UNLOCK, REQUIRE SSL o PASSWORD EXPIRE).');
    }
    return opts;
  };

  try {
    // 1. CREATE ...
    if (matchKw('CREATE')) {
      const orReplace = matchKw('OR', 'REPLACE');

      // CREATE USER
      if (matchKw('USER')) {
        const ifNotExists = matchKw('IF', 'NOT', 'EXISTS');
        const account = parseAccount(false);
        const options = parseUserOptions(false);
        expectEnd();
        return { ok: true, kind: 'CREATE_USER', orReplace, ifNotExists, account, options };
      }

      // CREATE ROLE
      if (matchKw('ROLE')) {
        const ifNotExists = matchKw('IF', 'NOT', 'EXISTS');
        const role = parseRoleName();
        expectEnd();
        return { ok: true, kind: 'CREATE_ROLE', orReplace, ifNotExists, role };
      }

      // CREATE [PUBLIC] SYNONYM
      const isPublic = matchKw('PUBLIC');
      if (matchKw('SYNONYM')) {
        const ifNotExists = matchKw('IF', 'NOT', 'EXISTS');
        const synonym = parseIdentName('nombre del sinónimo');
        expectKw('FOR');
        const target = parseObjectTarget();
        if (target.scope === 'GLOBAL' || target.scope === 'DB') {
          throw new Error('Error de sintaxis: un sinónimo debe apuntar a un objeto concreto (bd.tabla o tabla).');
        }
        expectEnd();
        return { ok: true, kind: 'CREATE_SYNONYM', orReplace, isPublic, ifNotExists, synonym, target };
      }

      const got = peek() ? `'${peek().value}'` : 'fin de sentencia';
      throw new Error(`Error de sintaxis: tras CREATE se esperaba USER, ROLE, VIEW o SYNONYM (se encontró ${got}).`);
    }

    // 2. ALTER USER
    if (matchKw('ALTER')) {
      expectKw('USER');
      const ifExists = matchKw('IF', 'EXISTS');
      const account = parseAccount(false);
      const options = parseUserOptions(true);
      expectEnd();
      return { ok: true, kind: 'ALTER_USER', ifExists, account, options };
    }

    // 3. RENAME USER
    if (matchKw('RENAME')) {
      expectKw('USER');
      const oldAccount = parseAccount(false);
      expectKw('TO');
      const newAccount = parseAccount(false);
      expectEnd();
      return { ok: true, kind: 'RENAME_USER', oldAccount, newAccount };
    }

    // 4. DROP ...
    if (matchKw('DROP')) {
      // DROP USER
      if (matchKw('USER')) {
        const ifExists = matchKw('IF', 'EXISTS');
        const accounts = [parseAccount(false)];
        while (isSym(',')) { pos++; accounts.push(parseAccount(false)); }
        expectEnd();
        return { ok: true, kind: 'DROP_USER', ifExists, accounts };
      }
      // DROP ROLE
      if (matchKw('ROLE')) {
        const ifExists = matchKw('IF', 'EXISTS');
        const roles = [parseRoleName()];
        while (isSym(',')) { pos++; roles.push(parseRoleName()); }
        expectEnd();
        return { ok: true, kind: 'DROP_ROLE', ifExists, roles };
      }
      // DROP VIEW
      if (matchKw('VIEW')) {
        const ifExists = matchKw('IF', 'EXISTS');
        const target = parseObjectTarget();
        expectEnd();
        return { ok: true, kind: 'DROP_VIEW', ifExists, target };
      }
      // DROP [PUBLIC] SYNONYM
      const isPublic = matchKw('PUBLIC');
      if (matchKw('SYNONYM')) {
        const ifExists = matchKw('IF', 'EXISTS');
        const synonym = parseIdentName('nombre del sinónimo');
        expectEnd();
        return { ok: true, kind: 'DROP_SYNONYM', isPublic, ifExists, synonym };
      }
      const got = peek() ? `'${peek().value}'` : 'fin de sentencia';
      throw new Error(`Error de sintaxis: tras DROP se esperaba USER, ROLE, VIEW o SYNONYM (se encontró ${got}).`);
    }

    // 5. GRANT (privilegios O asignación de rol)
    if (matchKw('GRANT')) {
      // Determinar si hay cláusula ON antes de TO (privilegios) o solo TO (asignación de rol)
      let hasOn = false;
      let hasTo = false;
      for (let k = pos; k < tokens.length; k++) {
        if (tokens[k].type === 'IDENT' && !tokens[k].quoted) {
          if (tokens[k].upper === 'ON') { hasOn = true; break; }
          if (tokens[k].upper === 'TO') { hasTo = true; break; }
        }
      }

      if (hasOn) {
        const privs = parsePrivList();
        expectKw('ON');
        const target = parseObjectTarget();
        if (isKw('FROM')) {
          throw new Error('Error de sintaxis: en GRANT debes usar TO (no FROM) para indicar el destinatario.');
        }
        expectKw('TO');
        const grantees = [parseAccount(true)];
        while (isSym(',')) { pos++; grantees.push(parseAccount(true)); }
        let password = null;
        if (matchKw('IDENTIFIED', 'BY')) {
          const p = peek();
          if (!p || p.type !== 'STRING') {
            throw new Error("Error de sintaxis: la contraseña tras IDENTIFIED BY debe ir entre comillas simples.");
          }
          pos++;
          password = p.value;
        }
        let withGrantOption = false;
        if (matchKw('WITH', 'GRANT', 'OPTION')) {
          withGrantOption = true;
        } else if (isKw('WITH')) {
          throw new Error('Error de sintaxis: tras WITH en GRANT de privilegios se esperaba GRANT OPTION.');
        }
        expectEnd();
        return { ok: true, kind: 'GRANT_PRIVS', privs, target, grantees, password, withGrantOption };
      }

      if (hasTo) {
        const roles = [parseRoleName()];
        while (isSym(',')) { pos++; roles.push(parseRoleName()); }
        expectKw('TO');
        const grantees = [parseAccount(true)];
        while (isSym(',')) { pos++; grantees.push(parseAccount(true)); }
        let withAdminOption = false;
        if (matchKw('WITH', 'ADMIN', 'OPTION')) {
          withAdminOption = true;
        } else if (matchKw('WITH', 'GRANT', 'OPTION')) {
          throw new Error('Error de sintaxis: para delegar la administración de un ROL debes usar WITH ADMIN OPTION (no WITH GRANT OPTION).');
        } else if (isKw('WITH')) {
          throw new Error('Error de sintaxis: tras WITH al asignar un rol se esperaba ADMIN OPTION.');
        }
        expectEnd();
        return { ok: true, kind: 'GRANT_ROLE', roles, grantees, withAdminOption };
      }

      throw new Error("Error de sintaxis en GRANT: falta la cláusula ON ... TO ... (para privilegios) o TO ... (para roles).");
    }

    // 6. REVOKE (privilegios, ALL PRIVILEGES GRANT OPTION, o rol)
    if (matchKw('REVOKE')) {
      // Caso especial: REVOKE ALL [PRIVILEGES], GRANT OPTION FROM user
      const savePos = pos;
      if (matchKw('ALL')) {
        matchKw('PRIVILEGES');
        if (isSym(',')) {
          pos++;
          if (matchKw('GRANT', 'OPTION')) {
            if (isKw('TO')) {
              throw new Error('Error de sintaxis: en REVOKE debes usar FROM en lugar de TO.');
            }
            expectKw('FROM');
            const grantees = [parseAccount(true)];
            while (isSym(',')) { pos++; grantees.push(parseAccount(true)); }
            expectEnd();
            return { ok: true, kind: 'REVOKE_ALL', grantees };
          }
        }
      }
      pos = savePos;

      let hasOn = false;
      let hasFrom = false;
      let hasWrongTo = false;
      for (let k = pos; k < tokens.length; k++) {
        if (tokens[k].type === 'IDENT' && !tokens[k].quoted) {
          if (tokens[k].upper === 'ON') { hasOn = true; break; }
          if (tokens[k].upper === 'FROM') { hasFrom = true; break; }
          if (tokens[k].upper === 'TO') { hasWrongTo = true; }
        }
      }

      if (hasOn) {
        const privs = parsePrivList();
        expectKw('ON');
        const target = parseObjectTarget();
        if (isKw('TO')) {
          throw new Error('Error de sintaxis: en REVOKE debes usar FROM en lugar de TO.');
        }
        expectKw('FROM');
        const grantees = [parseAccount(true)];
        while (isSym(',')) { pos++; grantees.push(parseAccount(true)); }
        expectEnd();
        return { ok: true, kind: 'REVOKE_PRIVS', privs, target, grantees };
      }

      if (hasFrom) {
        const roles = [parseRoleName()];
        while (isSym(',')) { pos++; roles.push(parseRoleName()); }
        expectKw('FROM');
        const grantees = [parseAccount(true)];
        while (isSym(',')) { pos++; grantees.push(parseAccount(true)); }
        expectEnd();
        return { ok: true, kind: 'REVOKE_ROLE', roles, grantees };
      }

      if (hasWrongTo) {
        throw new Error('Error de sintaxis: en REVOKE debes usar FROM en lugar de TO.');
      }
      throw new Error('Error de sintaxis en REVOKE: falta la cláusula FROM.');
    }

    // 7. SHOW GRANTS [FOR user]
    if (matchKw('SHOW')) {
      expectKw('GRANTS');
      let account = null;
      if (matchKw('FOR')) {
        account = parseAccount(true);
      }
      expectEnd();
      return { ok: true, kind: 'SHOW_GRANTS', account };
    }

    // 8. FLUSH PRIVILEGES
    if (matchKw('FLUSH')) {
      expectKw('PRIVILEGES');
      expectEnd();
      return { ok: true, kind: 'FLUSH_PRIVILEGES' };
    }

    // 9. SET [DEFAULT] ROLE ...
    if (matchKw('SET')) {
      if (matchKw('DEFAULT', 'ROLE')) {
        let mode = 'ROLE';
        let role = null;
        if (matchKw('ALL')) mode = 'ALL';
        else if (matchKw('NONE')) mode = 'NONE';
        else role = parseRoleName();

        let account = null;
        if (matchKw('FOR')) {
          account = parseAccount(false);
        } else if (isKw('TO')) {
          throw new Error("Error de sintaxis en MariaDB: en SET DEFAULT ROLE debes usar FOR 'usuario'@'host' (no TO).");
        }
        expectEnd();
        return { ok: true, kind: 'SET_DEFAULT_ROLE', mode, role, account };
      }

      if (matchKw('ROLE')) {
        let mode = 'ROLE';
        let role = null;
        if (matchKw('ALL')) mode = 'ALL';
        else if (matchKw('NONE')) mode = 'NONE';
        else if (matchKw('DEFAULT')) mode = 'DEFAULT';
        else role = parseRoleName();
        expectEnd();
        return { ok: true, kind: 'SET_ROLE', mode, role };
      }

      throw new Error('Error de sintaxis: tras SET se esperaba ROLE o DEFAULT ROLE.');
    }

    const firstTok = peek();
    throw new Error(`Comando DCL no reconocido: '${firstTok ? firstTok.value : ''}'. Revisa la palabra clave inicial (CREATE USER, ALTER USER, DROP USER, RENAME USER, GRANT, REVOKE, SHOW GRANTS, CREATE ROLE, SET ROLE, SET DEFAULT ROLE, CREATE VIEW, CREATE SYNONYM, FLUSH PRIVILEGES).`);
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/**
 * Parser especializado para CREATE [OR REPLACE] [SQL SECURITY DEFINER|INVOKER] VIEW ... AS SELECT ... [WITH CHECK OPTION]
 */
function parseCreateViewDCL(cleanSql) {
  const headerRe = /^CREATE\s+(OR\s+REPLACE\s+)?(?:SQL\s+SECURITY\s+(DEFINER|INVOKER)\s+)?VIEW\s+(IF\s+NOT\s+EXISTS\s+)?(?:([`"']?[a-zA-Z0-9_áéíóúñÁÉÍÓÚÑ]+[`"']?)\.)?([`"']?[a-zA-Z0-9_áéíóúñÁÉÍÓÚÑ]+[`"']?)\s+AS\s+([\s\S]+)$/i;
  const m = cleanSql.match(headerRe);
  if (!m) {
    return { ok: false, error: 'Error de sintaxis en CREATE VIEW. Formato esperado: CREATE [OR REPLACE] VIEW nombre_vista AS SELECT ... [WITH CHECK OPTION];' };
  }
  const orReplace = Boolean(m[1]);
  const sqlSecurity = m[2] ? m[2].toUpperCase() : null;
  const ifNotExists = Boolean(m[3]);
  const dbName = m[4] ? m[4].replace(/[`"']/g, '').toLowerCase() : null;
  const viewName = m[5].replace(/[`"']/g, '').toLowerCase();
  let body = m[6].trim();

  let withCheckOption = false;
  let checkOptionMode = null;
  const checkRe = /\s+WITH\s+(?:(CASCADED|LOCAL)\s+)?CHECK\s+OPTION\s*$/i;
  const cm = body.match(checkRe);
  if (cm) {
    withCheckOption = true;
    checkOptionMode = cm[1] ? cm[1].toUpperCase() : 'CASCADED';
    body = body.replace(checkRe, '').trim();
  }

  if (!/^SELECT\b/i.test(body)) {
    return { ok: false, error: 'Error de sintaxis en CREATE VIEW: tras AS debe ir una consulta SELECT válida.' };
  }
  if (/;/.test(body.replace(/'[^']*'/g, '').replace(/"[^"]*"/g, ''))) {
    return { ok: false, error: 'Error de sintaxis: introduce una única sentencia CREATE VIEW.' };
  }

  return {
    ok: true,
    kind: 'CREATE_VIEW',
    orReplace,
    sqlSecurity,
    ifNotExists,
    dbName,
    viewName,
    selectSql: body,
    withCheckOption,
    checkOptionMode
  };
}

function normalizePrivKey(p) {
  return p.columns ? `${p.name}(${p.columns.join(',')})` : p.name;
}

function accountsEqual(a, b) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  if (a.user !== b.user) return false;
  if (b.hasHost) {
    return a.hasHost && a.host === b.host;
  }
  return !a.hasHost || a.host === b.host;
}

function accountListsEqual(listA, listB) {
  if (listA.length !== listB.length) return false;
  const key = a => `${a.user}@${a.hasHost ? a.host : ''}`;
  const sA = listA.map(key).sort();
  const sB = listB.map(key).sort();
  return sA.every((v, i) => v === sB[i]);
}

function targetsEqual(tA, tB) {
  if ((tA.routineType || null) !== (tB.routineType || null)) return false;
  if (tB.scope === 'GLOBAL') return tA.scope === 'GLOBAL';
  if (tB.scope === 'DB') return tA.scope === 'DB' && tA.db === tB.db;
  if (tB.scope === 'TABLE' || tB.scope === 'ROUTINE') {
    return tA.db === tB.db && tA.table === tB.table;
  }
  return tA.table === tB.table && (!tB.db || tA.db === tB.db);
}

/**
 * Valida una sentencia DCL del alumno frente a la solución oficial (y opcionalmente contra dbAlumno en SQLite).
 * Devuelve: { valid, syntaxOk, commandType, error, parsedAlumno, parsedSolucion }
 */
export function validateDCL(queryAlumno, querySolucion, dbAlumno = null) {
  const parsedA = parseDCL(queryAlumno);
  if (!parsedA.ok) {
    return {
      valid: false,
      syntaxOk: false,
      commandType: null,
      error: parsedA.error,
      parsedAlumno: null,
      parsedSolucion: null
    };
  }

  // Si es CREATE VIEW, comprobar primero que el SELECT interno ejecuta sin errores en SQLite
  let viewResA = null;
  if (parsedA.kind === 'CREATE_VIEW' && dbAlumno) {
    try {
      const dbCopyA = new dbAlumno.constructor(dbAlumno.export());
      registerCustomFunctions(dbCopyA);
      viewResA = dbCopyA.exec(adaptSqlForSqlite(parsedA.selectSql));
    } catch (sqlErr) {
      return {
        valid: false,
        syntaxOk: false,
        commandType: parsedA.kind,
        error: `Error SQL en el SELECT de la vista: ${sqlErr.message}`,
        parsedAlumno: parsedA,
        parsedSolucion: null
      };
    }
  }

  if (!querySolucion) {
    return {
      valid: true,
      syntaxOk: true,
      commandType: parsedA.kind,
      error: null,
      parsedAlumno: parsedA,
      parsedSolucion: null
    };
  }

  const parsedS = parseDCL(querySolucion);
  if (!parsedS.ok) {
    return {
      valid: false,
      syntaxOk: true,
      commandType: parsedA.kind,
      error: `Error interno al analizar la solución de referencia: ${parsedS.error}`,
      parsedAlumno: parsedA,
      parsedSolucion: null
    };
  }

  // 1. Comparar tipo de comando
  if (parsedA.kind !== parsedS.kind) {
    return {
      valid: false,
      syntaxOk: true,
      commandType: parsedA.kind,
      error: `La sintaxis es válida (${DCL_CMD_LABELS[parsedA.kind] || parsedA.kind}), pero este ejercicio requiere un comando ${DCL_CMD_LABELS[parsedS.kind] || parsedS.kind}.`,
      parsedAlumno: parsedA,
      parsedSolucion: parsedS
    };
  }

  const fail = (msg) => ({
    valid: false,
    syntaxOk: true,
    commandType: parsedA.kind,
    error: msg,
    parsedAlumno: parsedA,
    parsedSolucion: parsedS
  });

  const ok = () => ({
    valid: true,
    syntaxOk: true,
    commandType: parsedA.kind,
    error: null,
    parsedAlumno: parsedA,
    parsedSolucion: parsedS
  });

  switch (parsedS.kind) {
    case 'CREATE_USER': {
      if (!accountsEqual(parsedA.account, parsedS.account)) {
        return fail("La cuenta de usuario o el host no coinciden con lo solicitado (formato 'usuario'@'host').");
      }
      if (parsedS.options.password !== null && parsedA.options.password !== parsedS.options.password) {
        return fail('La contraseña indicada en IDENTIFIED BY no coincide exactamente con la solicitada (respeta mayúsculas, minúsculas y símbolos).');
      }
      if (parsedS.options.requireSsl !== parsedA.options.requireSsl) {
        return fail('Revisa la cláusula REQUIRE SSL solicitada.');
      }
      if (parsedS.options.accountLock !== parsedA.options.accountLock) {
        return fail('Revisa la cláusula ACCOUNT LOCK / UNLOCK.');
      }
      if (parsedS.options.passwordExpire !== parsedA.options.passwordExpire) {
        return fail('Revisa la cláusula PASSWORD EXPIRE.');
      }
      return ok();
    }

    case 'ALTER_USER': {
      if (!accountsEqual(parsedA.account, parsedS.account)) {
        return fail("La cuenta de usuario o el host en ALTER USER no coinciden con lo solicitado.");
      }
      if (parsedS.options.password !== parsedA.options.password) {
        return fail('La contraseña en IDENTIFIED BY no coincide con la solicitada (respeta mayúsculas y minúsculas).');
      }
      if (parsedS.options.accountLock !== parsedA.options.accountLock) {
        return fail('Revisa la opción de bloqueo/desbloqueo de cuenta (ACCOUNT LOCK / ACCOUNT UNLOCK).');
      }
      if (parsedS.options.requireSsl !== parsedA.options.requireSsl) {
        return fail('Revisa la exigencia de cifrado (REQUIRE SSL).');
      }
      if (parsedS.options.passwordExpire !== parsedA.options.passwordExpire) {
        return fail('Revisa la cláusula de caducidad de contraseña (PASSWORD EXPIRE).');
      }
      return ok();
    }

    case 'RENAME_USER': {
      if (!accountsEqual(parsedA.oldAccount, parsedS.oldAccount)) {
        return fail('La cuenta de usuario original en RENAME USER no coincide.');
      }
      if (!accountsEqual(parsedA.newAccount, parsedS.newAccount)) {
        return fail('El nuevo nombre de usuario o host tras TO no coincide.');
      }
      return ok();
    }

    case 'DROP_USER': {
      if (parsedS.ifExists && !parsedA.ifExists) {
        return fail('El ejercicio pide evitar errores si la cuenta no existe: incluye IF EXISTS.');
      }
      if (!accountListsEqual(parsedA.accounts, parsedS.accounts)) {
        return fail('La cuenta de usuario o el host a eliminar no coinciden con lo solicitado.');
      }
      return ok();
    }

    case 'GRANT_PRIVS': {
      const privsA = parsedA.privs.map(normalizePrivKey).sort();
      const privsS = parsedS.privs.map(normalizePrivKey).sort();
      if (privsA.length !== privsS.length || !privsA.every((v, i) => v === privsS[i])) {
        return fail('Los privilegios (o columnas específicas) concedidos no coinciden con los solicitados.');
      }
      if (!targetsEqual(parsedA.target, parsedS.target)) {
        return fail('El nivel de granularidad u objeto en la cláusula ON (ej. *.*, bd.* o bd.tabla) no coincide.');
      }
      if (!accountListsEqual(parsedA.grantees, parsedS.grantees)) {
        return fail('El destinatario (usuario@host o rol) tras TO no coincide con lo solicitado.');
      }
      if (parsedS.password !== parsedA.password) {
        return fail('La contraseña en IDENTIFIED BY no coincide.');
      }
      if (parsedS.withGrantOption !== parsedA.withGrantOption) {
        return fail(parsedS.withGrantOption
          ? 'Falta la cláusula WITH GRANT OPTION para permitir la delegación de privilegios.'
          : 'No debes incluir WITH GRANT OPTION en este ejercicio (principio de mínimo privilegio).');
      }
      return ok();
    }

    case 'GRANT_ROLE': {
      const rA = [...parsedA.roles].sort();
      const rS = [...parsedS.roles].sort();
      if (rA.length !== rS.length || !rA.every((v, i) => v === rS[i])) {
        return fail('El nombre del rol concedido no coincide con el solicitado.');
      }
      if (!accountListsEqual(parsedA.grantees, parsedS.grantees)) {
        return fail('La cuenta destinataria tras TO no coincide con lo solicitado.');
      }
      if (parsedS.withAdminOption !== parsedA.withAdminOption) {
        return fail(parsedS.withAdminOption
          ? 'Falta la cláusula WITH ADMIN OPTION para delegar la administración del rol.'
          : 'No debes incluir WITH ADMIN OPTION en este ejercicio.');
      }
      return ok();
    }

    case 'REVOKE_PRIVS': {
      const privsA = parsedA.privs.map(normalizePrivKey).sort();
      const privsS = parsedS.privs.map(normalizePrivKey).sort();
      if (privsA.length !== privsS.length || !privsA.every((v, i) => v === privsS[i])) {
        return fail('Los privilegios a revocar no coinciden con los solicitados.');
      }
      if (!targetsEqual(parsedA.target, parsedS.target)) {
        return fail('El objeto o nivel en la cláusula ON no coincide con lo solicitado.');
      }
      if (!accountListsEqual(parsedA.grantees, parsedS.grantees)) {
        return fail('La cuenta o rol tras FROM no coincide con lo solicitado.');
      }
      return ok();
    }

    case 'REVOKE_ALL': {
      if (!accountListsEqual(parsedA.grantees, parsedS.grantees)) {
        return fail('La cuenta tras FROM no coincide con lo solicitado.');
      }
      return ok();
    }

    case 'REVOKE_ROLE': {
      const rA = [...parsedA.roles].sort();
      const rS = [...parsedS.roles].sort();
      if (rA.length !== rS.length || !rA.every((v, i) => v === rS[i])) {
        return fail('El rol a revocar no coincide con el solicitado.');
      }
      if (!accountListsEqual(parsedA.grantees, parsedS.grantees)) {
        return fail('La cuenta de usuario tras FROM no coincide.');
      }
      return ok();
    }

    case 'SHOW_GRANTS': {
      if (!accountsEqual(parsedA.account, parsedS.account)) {
        return fail(parsedS.account
          ? "La cuenta especificada en SHOW GRANTS FOR no coincide con la solicitada."
          : 'Este ejercicio pide consultar los permisos de la sesión actual (SHOW GRANTS; sin FOR).');
      }
      return ok();
    }

    case 'FLUSH_PRIVILEGES':
      return ok();

    case 'CREATE_ROLE': {
      if (parsedA.role !== parsedS.role) {
        return fail('El nombre del rol no coincide con el solicitado.');
      }
      return ok();
    }

    case 'DROP_ROLE': {
      if (parsedS.ifExists && !parsedA.ifExists) {
        return fail('Incluye IF EXISTS para evitar errores si el rol no existe.');
      }
      const rA = [...parsedA.roles].sort();
      const rS = [...parsedS.roles].sort();
      if (rA.length !== rS.length || !rA.every((v, i) => v === rS[i])) {
        return fail('El nombre del rol a eliminar no coincide.');
      }
      return ok();
    }

    case 'SET_ROLE': {
      if (parsedA.mode !== parsedS.mode || parsedA.role !== parsedS.role) {
        return fail('El modo o nombre de rol en SET ROLE no coincide con lo solicitado (ej. SET ROLE \'rol\', ALL o NONE).');
      }
      return ok();
    }

    case 'SET_DEFAULT_ROLE': {
      if (parsedA.mode !== parsedS.mode || parsedA.role !== parsedS.role) {
        return fail('El rol predeterminado indicado no coincide con lo solicitado.');
      }
      if (!accountsEqual(parsedA.account, parsedS.account)) {
        return fail("La cuenta indicada en FOR 'usuario'@'host' no coincide.");
      }
      return ok();
    }

    case 'CREATE_VIEW': {
      if (parsedS.orReplace && !parsedA.orReplace) {
        return fail('El ejercicio solicita crear o reemplazar la vista de forma atómica: usa CREATE OR REPLACE VIEW.');
      }
      if (parsedA.viewName !== parsedS.viewName) {
        return fail('El nombre de la vista no coincide con el solicitado.');
      }
      if (parsedS.sqlSecurity && parsedA.sqlSecurity !== parsedS.sqlSecurity) {
        return fail(`Revisa la cláusula SQL SECURITY (${parsedS.sqlSecurity}).`);
      }
      if (parsedS.withCheckOption !== parsedA.withCheckOption) {
        return fail(parsedS.withCheckOption
          ? 'Falta añadir WITH CHECK OPTION al final de la vista para impedir modificaciones fuera del filtro WHERE.'
          : 'Este ejercicio no solicita la cláusula WITH CHECK OPTION.');
      }
      if (dbAlumno && viewResA !== null) {
        try {
          const dbCopyS = new dbAlumno.constructor(dbAlumno.export());
          registerCustomFunctions(dbCopyS);
          const viewResS = dbCopyS.exec(adaptSqlForSqlite(parsedS.selectSql));
          // Comparar también los nombres de columnas proyectadas (para vistas de seguridad a nivel de columna)
          if (viewResA.length && viewResS.length) {
            const colsA = viewResA[0].columns.map(c => c.toLowerCase());
            const colsS = viewResS[0].columns.map(c => c.toLowerCase());
            if (colsA.length !== colsS.length || !colsA.every((c, i) => c === colsS[i])) {
              return fail('Las columnas proyectadas en el SELECT de la vista no coinciden con las solicitadas.');
            }
          }
          if (!compareResults(viewResA, viewResS, false, false, null, null, null)) {
            return fail('La definición SELECT de la vista no devuelve los registros esperados (revisa las columnas o la condición WHERE).');
          }
          return ok();
        } catch (errS) {
          console.warn('Error ejecutando SELECT de vista de referencia:', errS);
        }
      }
      const normA = parsedA.selectSql.replace(/\s+/g, ' ').trim().toLowerCase();
      const normS = parsedS.selectSql.replace(/\s+/g, ' ').trim().toLowerCase();
      return normA === normS ? ok() : fail('La consulta SELECT de la vista no coincide con lo solicitado.');
    }

    case 'DROP_VIEW': {
      if (parsedS.ifExists && !parsedA.ifExists) {
        return fail('Incluye IF EXISTS al eliminar la vista.');
      }
      if (parsedA.target.table !== parsedS.target.table) {
        return fail('El nombre de la vista a eliminar no coincide.');
      }
      return ok();
    }

    case 'CREATE_SYNONYM': {
      if (parsedS.isPublic !== parsedA.isPublic) {
        return fail(parsedS.isPublic
          ? 'Este ejercicio solicita un sinónimo público: usa CREATE PUBLIC SYNONYM.'
          : 'Este ejercicio solicita un sinónimo privado (sin la palabra PUBLIC).');
      }
      if (parsedA.synonym !== parsedS.synonym) {
        return fail('El nombre del sinónimo no coincide con el solicitado.');
      }
      if (!targetsEqual(parsedA.target, parsedS.target)) {
        return fail('El objeto destino tras FOR (ej. bd.tabla) no coincide con el solicitado.');
      }
      return ok();
    }

    case 'DROP_SYNONYM': {
      if (parsedS.isPublic !== parsedA.isPublic) {
        return fail(parsedS.isPublic
          ? 'Indica DROP PUBLIC SYNONYM para eliminar un sinónimo público.'
          : 'Este sinónimo es privado (no uses PUBLIC).');
      }
      if (parsedS.ifExists && !parsedA.ifExists) {
        return fail('Incluye IF EXISTS para evitar errores si el sinónimo no existe.');
      }
      if (parsedA.synonym !== parsedS.synonym) {
        return fail('El nombre del sinónimo a eliminar no coincide.');
      }
      return ok();
    }

    default:
      return fail('Comando DCL no soportado en la comparación.');
  }
}

/**
 * Compara dos resultados de ejecución SQL (SELECT).
 * isDDL: la query del alumno es DDL (CREATE/ALTER/DROP); en ese caso se compara la estructura.
 * isDML: la query es DML puro (INSERT/UPDATE/DELETE); se acepta si no hay error SQL.
 */
export function compareResults(resA, resS, isDML, isDDL, dbAlumno, querySolucion, queryAlumno, dbBase = null, options = {}) {
  if (queryAlumno && hasSqlSyntaxTypos(queryAlumno)) return false;
  if (isDDL) {
    if (queryAlumno && !validateMariaDbSyntax(queryAlumno).valid) return false;
    if (resA && resA.length && resA[0].values && resA[0].values.length && resA[0].values[0][0] === 'Comando aceptado') {
      return compareAlter(queryAlumno, querySolucion, options);
    }
    return compareDDL(dbAlumno, querySolucion, queryAlumno, dbBase, options);
  }
  if (isDML) return true;
  if (!resA.length && !resS.length) return true;
  if (!resA.length || !resS.length) return false;
  
  const vA = resA[0].values, vS = resS[0].values;
  if (vA.length !== vS.length) return false;
  if (vA.length === 0 && vS.length === 0) return true;
  if (vA[0].length !== vS[0].length) return false;

  // 1. Coincidencia directa fila por fila
  let directMatch = true;
  for (let i = 0; i < vS.length; i++) {
    for (let j = 0; j < vS[i].length; j++) {
      if (!cellEquals(vA[i][j], vS[i][j])) {
        directMatch = false;
        break;
      }
    }
    if (!directMatch) break;
  }
  if (directMatch) return true;

  // 2. Coincidencia como multiconjunto
  const keysA = vA.map(rowToKey).sort();
  const keysS = vS.map(rowToKey).sort();
  for (let i = 0; i < keysS.length; i++) {
    if (keysA[i] !== keysS[i]) return false;
  }
  return true;
}

// Para entornos no modulares (si se requiere)
if (typeof window !== 'undefined') {
  window.SqlEngineUtils = {
    registerCustomFunctions,
    adaptSqlScriptForSqlite,
    adaptSqlForSqlite,
    normalizeCell,
    cellEquals,
    rowToKey,
    parseSqlType,
    normalizeSqlType,
    areTypesCompatible,
    hasSqlSyntaxTypos,
    parseAlter,
    compareAlter,
    compareDDL,
    compareResults,
    isDCLQuery,
    parseDCL,
    validateDCL,
    DCL_CMD_LABELS
  };
}
