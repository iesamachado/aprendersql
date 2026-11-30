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
  return /\b(?:nou|no|non)\s+null\b/i.test(sql) || /\bnot\s+nul\b/i.test(sql) || /\bnot\s+null{2,}\b/i.test(sql);
}

/**
 * Parsea una acción individual de un comando ALTER TABLE.
 */
function parseSingleAction(actionStr) {
  const rest = actionStr.trim();
  let match;

  // 1. ADD CONSTRAINT / ADD CHECK / ADD FOREIGN KEY / ADD PRIMARY KEY / ADD UNIQUE
  match = rest.match(/^ADD\s+CONSTRAINT\s+(CHECK|FOREIGN\s+KEY|PRIMARY\s+KEY|UNIQUE)\s*(.*)$/i);
  if (match) {
    const cType = match[1].toUpperCase().replace(/\s+/g, ' ');
    const body = match[2].trim().toLowerCase().replace(/\s+/g, ' ');
    return { kind: 'ADD_CONSTRAINT', cName: null, cType, body };
  }

  match = rest.match(/^ADD\s+CONSTRAINT\s+([`"'\w]+)\s+(CHECK|FOREIGN\s+KEY|PRIMARY\s+KEY|UNIQUE)\s*(.*)$/i);
  if (match) {
    const cName = match[1].replace(/[`"'\s]/g, '').toLowerCase();
    const cType = match[2].toUpperCase().replace(/\s+/g, ' ');
    const body = match[3].trim().toLowerCase().replace(/\s+/g, ' ');
    return { kind: 'ADD_CONSTRAINT', cName, cType, body };
  }

  match = rest.match(/^ADD\s+(CHECK|FOREIGN\s+KEY|PRIMARY\s+KEY|UNIQUE)\s*(.*)$/i);
  if (match) {
    const cType = match[1].toUpperCase().replace(/\s+/g, ' ');
    const body = match[2].trim().toLowerCase().replace(/\s+/g, ' ');
    return { kind: 'ADD_CONSTRAINT', cName: null, cType, body };
  }

  // 2. DROP FOREIGN KEY / DROP CONSTRAINT / DROP CHECK / DROP INDEX
  match = rest.match(/^DROP\s+(FOREIGN\s+KEY|CONSTRAINT|CHECK|INDEX)\s+([`"'\w]+)$/i);
  if (match) {
    const dropType = match[1].toUpperCase().replace(/\s+/g, ' ');
    const target = match[2].replace(/[`"']/g, '').toLowerCase();
    return { kind: 'DROP_CONSTRAINT', dropType, target };
  }

  if (/^DROP\s+PRIMARY\s+KEY$/i.test(rest)) {
    return { kind: 'DROP_PK' };
  }

  // 3. DROP COLUMN
  match = rest.match(/^DROP(?:\s+COLUMN)?\s+([`"'\w]+)$/i);
  if (match) {
    return { kind: 'DROP_COLUMN', colName: match[1].replace(/[`"']/g, '').toLowerCase() };
  }

  // 4. RENAME COLUMN old TO new
  match = rest.match(/^RENAME\s+COLUMN\s+([`"'\w]+)\s+TO\s+([`"'\w]+)$/i);
  if (match) {
    return {
      kind: 'RENAME_COLUMN',
      oldCol: match[1].replace(/[`"']/g, '').toLowerCase(),
      newCol: match[2].replace(/[`"']/g, '').toLowerCase()
    };
  }

  // 5. ALTER COLUMN col SET DEFAULT val
  match = rest.match(/^ALTER(?:\s+COLUMN)?\s+([`"'\w]+)\s+SET\s+DEFAULT\s+(.*)$/i);
  if (match) {
    return {
      kind: 'SET_DEFAULT',
      colName: match[1].replace(/[`"']/g, '').toLowerCase(),
      defaultVal: match[2].trim().replace(/^['"]|['"]$/g, '').toLowerCase()
    };
  }

  // 6. CHANGE [COLUMN] old new type ...
  match = rest.match(/^CHANGE(?:\s+COLUMN)?\s+([`"'\w]+)\s+([`"'\w]+)\s+([^;]+)$/i);
  if (match) {
    const oldCol = match[1].replace(/[`"']/g, '').toLowerCase();
    const newCol = match[2].replace(/[`"']/g, '').toLowerCase();
    const typeRest = match[3].trim();
    const notNull = /\bNOT\s+NULL\b/i.test(typeRest);
    let defaultVal = null;
    const defM = typeRest.match(/\bDEFAULT\s+('([^']*)'|"([^"]*)"|(\S+))/i);
    if (defM) defaultVal = (defM[2] || defM[3] || defM[4]).toLowerCase();
    const colType = typeRest.replace(/\bNOT\s+NULL\b/gi, '').replace(/\bNULL\b/gi, '').replace(/\bDEFAULT\s+('([^']*)'|"([^"]*)"|(\S+))/gi, '').trim();
    return { kind: 'CHANGE_COLUMN', oldCol, newCol, colType, notNull, defaultVal };
  }

  // 7. MODIFY [COLUMN] col type ...
  match = rest.match(/^MODIFY(?:\s+COLUMN)?\s+([`"'\w]+)\s+([^;]+)$/i);
  if (match) {
    const colName = match[1].replace(/[`"']/g, '').toLowerCase();
    const typeRest = match[2].trim();
    const notNull = /\bNOT\s+NULL\b/i.test(typeRest);
    let defaultVal = null;
    const defM = typeRest.match(/\bDEFAULT\s+('([^']*)'|"([^"]*)"|(\S+))/i);
    if (defM) defaultVal = (defM[2] || defM[3] || defM[4]).toLowerCase();
    const colType = typeRest.replace(/\bNOT\s+NULL\b/gi, '').replace(/\bNULL\b/gi, '').replace(/\bDEFAULT\s+('([^']*)'|"([^"]*)"|(\S+))/gi, '').trim();
    return { kind: 'MODIFY_COLUMN', colName, colType, notNull, defaultVal };
  }

  // 8. ADD [COLUMN] col type ...
  match = rest.match(/^ADD(?:\s+COLUMN)?\s+([`"'\w]+)\s+([^;]+)$/i);
  if (match) {
    const colName = match[1].replace(/[`"']/g, '').toLowerCase();
    const typeRest = match[2].trim();
    const notNull = /\bNOT\s+NULL\b/i.test(typeRest);
    let defaultVal = null;
    const defM = typeRest.match(/\bDEFAULT\s+('([^']*)'|"([^"]*)"|(\S+))/i);
    if (defM) defaultVal = (defM[2] || defM[3] || defM[4]).toLowerCase();
    const colType = typeRest.replace(/\bNOT\s+NULL\b/gi, '').replace(/\bNULL\b/gi, '').replace(/\bDEFAULT\s+('([^']*)'|"([^"]*)"|(\S+))/gi, '').trim();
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
  const m = clean.match(/^\s*ALTER\s+TABLE\s+([`"'\w]+)\s+(.+)$/is);
  if (!m) return null;
  const table = m[1].replace(/[`"']/g, '').toLowerCase();
  const actionsStr = m[2].trim();

  const parts = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < actionsStr.length; i++) {
    const ch = actionsStr[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());

  const actions = parts.map(parseSingleAction);
  return { table, actions };
}

function compareAction(actA, actS) {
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
  if (actA.kind === 'DROP_COLUMN') {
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
    if (actS.cType && actA.cType && actS.cType !== actA.cType) return false;
    if (actS.cName && actA.cName && actS.cName !== actA.cName) return false;
    const bodyA = (actA.body || '').replace(/[`"'\s]/g, '').toLowerCase();
    const bodyS = (actS.body || '').replace(/[`"'\s]/g, '').toLowerCase();
    return bodyA === bodyS;
  }
  return (actA.raw || '').replace(/\s+/g, ' ').toLowerCase() === (actS.raw || '').replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Compara semánticamente dos sentencias ALTER TABLE (query alumno vs solución).
 * Valida tipo de acción, nombre de tabla, columnas, restricciones NOT NULL y DEFAULT, tipos compatibles.
 */
export function compareAlter(queryAlumno, querySolucion) {
  if (!queryAlumno || !querySolucion) return false;
  if (hasSqlSyntaxTypos(queryAlumno)) return false;

  const pA = parseAlter(queryAlumno);
  const pS = parseAlter(querySolucion);
  if (!pA || !pS) return false;
  if (pA.table !== pS.table) return false;
  if (pA.actions.length !== pS.actions.length) return false;
  for (let i = 0; i < pS.actions.length; i++) {
    if (!compareAction(pA.actions[i], pS.actions[i])) return false;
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
  if (/^\s*ALTER\s+TABLE\s+[^\s]+\s+RENAME/i.test(s)) return 'RENAME_TABLE';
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
 * Ejecuta la query_solucion en dbSolucion y compara:
 * 1. Tipo de comando esperado (ej. DROP vs RENAME).
 * 2. Estructura y nombres de todas las tablas de la base de datos (sqlite_master).
 * 3. PRAGMA table_info (columnas, tipos con tamaños de varchar, nullabilidad, pk, defaults) de cada tabla.
 */
export function compareDDL(dbAlumno, querySolucion, alumnoQuery) {
  if (!dbAlumno || !querySolucion) return false;
  if (alumnoQuery && hasSqlSyntaxTypos(alumnoQuery)) return false;

  // 1. Validar que la acción DDL solicitada coincida con la ejecutada por el alumno
  if (alumnoQuery) {
    const typeSol = extractCommandType(querySolucion);
    const typeAlum = extractCommandType(alumnoQuery);
    if (typeSol && typeAlum && typeSol !== typeAlum) {
      console.warn(`Acción DDL no coincide: esperada ${typeSol}, recibida ${typeAlum}`);
      return false;
    }
  }

  // 2. Crear una BD donde ejecutar la solución oficial
  let dbSol;
  try {
    dbSol = (typeof dbAlumno.export === 'function')
      ? new dbAlumno.constructor(dbAlumno.export())
      : new dbAlumno.constructor();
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
      return compareAlter(alumnoQuery, querySolucion);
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

/**
 * Compara dos resultados de ejecución SQL (SELECT).
 * isDDL: la query del alumno es DDL (CREATE/ALTER/DROP); en ese caso se compara la estructura.
 * isDML: la query es DML puro (INSERT/UPDATE/DELETE); se acepta si no hay error SQL.
 */
export function compareResults(resA, resS, isDML, isDDL, dbAlumno, querySolucion, queryAlumno) {
  if (queryAlumno && hasSqlSyntaxTypos(queryAlumno)) return false;
  if (isDDL) {
    if (resA && resA.length && resA[0].values && resA[0].values.length && resA[0].values[0][0] === 'Comando aceptado') {
      return compareAlter(queryAlumno, querySolucion);
    }
    return compareDDL(dbAlumno, querySolucion, queryAlumno);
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
    compareResults
  };
}
