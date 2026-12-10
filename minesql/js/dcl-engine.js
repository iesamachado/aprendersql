/**
 * minesql/js/dcl-engine.js
 * Motor simulador MariaDB DCL (Control de Usuarios, Hosts, Privilegios, Roles, Vistas, Sinónimos y Auditoría)
 * + Efectos de sonido 8-bit estilo Minecraft (WebAudio API).
 */

const TABLE_ALL_PRIVS = [
  'SELECT', 'INSERT', 'UPDATE', 'DELETE',
  'CREATE', 'DROP', 'INDEX', 'ALTER',
  'CREATE VIEW', 'SHOW VIEW', 'TRIGGER'
];

const DB_ALL_PRIVS = [
  ...TABLE_ALL_PRIVS,
  'CREATE ROUTINE', 'ALTER ROUTINE', 'EXECUTE', 'EVENT', 'LOCK TABLES'
];

const GLOBAL_ALL_PRIVS = [
  ...DB_ALL_PRIVS,
  'PROCESS', 'RELOAD', 'SHUTDOWN', 'SUPER', 'FILE', 'CREATE USER', 'SHOW DATABASES'
];

const KNOWN_PRIVS = new Set([
  ...GLOBAL_ALL_PRIVS,
  'ALL', 'ALL PRIVILEGES', 'GRANT OPTION', 'USAGE'
]);

const MULTI_WORD_PRIVS = [
  'ALL PRIVILEGES',
  'GRANT OPTION',
  'CREATE VIEW',
  'SHOW VIEW',
  'CREATE ROUTINE',
  'ALTER ROUTINE',
  'CREATE USER',
  'SHOW DATABASES',
  'LOCK TABLES'
];

/** Elimina comentarios SQL (-- ..., # ..., /* ... *\/) preservando literales entre comillas */
export function stripSqlComments(sql) {
  let out = '';
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (!inSingle && !inDouble && !inBacktick) {
      if (ch === '-' && next === '-') {
        while (i < sql.length && sql[i] !== '\n') i++;
        continue;
      }
      if (ch === '#') {
        while (i < sql.length && sql[i] !== '\n') i++;
        continue;
      }
      if (ch === '/' && next === '*') {
        i += 2;
        while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) i++;
        i += 2;
        out += ' ';
        continue;
      }
    }
    if (ch === "'" && !inDouble && !inBacktick) {
      if (sql[i - 1] !== '\\') inSingle = !inSingle;
    } else if (ch === '"' && !inSingle && !inBacktick) {
      if (sql[i - 1] !== '\\') inDouble = !inDouble;
    } else if (ch === '`' && !inSingle && !inDouble) {
      inBacktick = !inBacktick;
    }
    out += ch;
    i++;
  }
  return out;
}

/** Divide un script SQL en sentencias separadas por ';' respetando comillas */
export function splitStatements(sql) {
  const cleaned = stripSqlComments(sql);
  const stmts = [];
  let cur = '';
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === "'" && !inDouble && !inBacktick && cleaned[i - 1] !== '\\') {
      inSingle = !inSingle;
    } else if (ch === '"' && !inSingle && !inBacktick && cleaned[i - 1] !== '\\') {
      inDouble = !inDouble;
    } else if (ch === '`' && !inSingle && !inDouble) {
      inBacktick = !inBacktick;
    }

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

function unquote(str) {
  if (str == null) return '';
  const s = String(str).trim();
  if (
    (s.startsWith("'") && s.endsWith("'") && s.length >= 2) ||
    (s.startsWith('"') && s.endsWith('"') && s.length >= 2) ||
    (s.startsWith('`') && s.endsWith('`') && s.length >= 2)
  ) {
    return s.slice(1, -1).replace(/\\'/g, "'").replace(/''/g, "'");
  }
  return s;
}

/** Parsea una cuenta 'usuario'@'host' (soporta ''@'localhost', backticks, o usuario sin host -> '%') */
export function parseAccountSpec(raw, defaultHost = '%') {
  const s = String(raw || '').trim();
  // Buscar '@' fuera de comillas
  let atIdx = -1;
  let inS = false, inD = false, inB = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "'" && !inD && !inB && s[i - 1] !== '\\') inS = !inS;
    else if (c === '"' && !inS && !inB && s[i - 1] !== '\\') inD = !inD;
    else if (c === '`' && !inS && !inD) inB = !inB;
    else if (c === '@' && !inS && !inD && !inB) {
      atIdx = i;
      break;
    }
  }
  if (atIdx !== -1) {
    const userPart = s.slice(0, atIdx).trim();
    const hostPart = s.slice(atIdx + 1).trim();
    if (!hostPart) throw new Error(`Falta el host después de '@' en: ${s}`);
    return { user: unquote(userPart), host: unquote(hostPart), explicitHost: true };
  }
  return { user: unquote(s), host: defaultHost, explicitHost: false };
}

export function accountKey(user, host = '%') {
  return `${user}@${host}`;
}

export function formatAccount(user, host) {
  return `'${user}'@'${host}'`;
}

/** Divide por comas respetando paréntesis y comillas */
function splitCommaTopLevel(str) {
  const parts = [];
  let cur = '';
  let depth = 0;
  let inS = false, inD = false, inB = false;
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (c === "'" && !inD && !inB && str[i - 1] !== '\\') inS = !inS;
    else if (c === '"' && !inS && !inB && str[i - 1] !== '\\') inD = !inD;
    else if (c === '`' && !inS && !inD) inB = !inB;
    else if (!inS && !inD && !inB) {
      if (c === '(') depth++;
      else if (c === ')') depth = Math.max(0, depth - 1);
      else if (c === ',' && depth === 0) {
        if (cur.trim()) parts.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += c;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

/** Parsea una lista de privilegios como "SELECT (id, nombre), UPDATE (precio), INSERT" */
function parsePrivilegeList(raw) {
  const items = splitCommaTopLevel(raw);
  if (!items.length) throw new Error('Lista de privilegios vacía.');
  const result = [];
  for (const item of items) {
    const colMatch = item.match(/^([A-Za-z][A-Za-z\s]*?)\s*\(([^)]+)\)$/);
    if (colMatch) {
      const priv = colMatch[1].trim().replace(/\s+/g, ' ').toUpperCase();
      if (!KNOWN_PRIVS.has(priv)) {
        throw new Error(`Privilegio MariaDB desconocido: '${priv}'.`);
      }
      const cols = splitCommaTopLevel(colMatch[2]).map(c => unquote(c).toLowerCase()).filter(Boolean);
      if (!cols.length) throw new Error(`Lista de columnas vacía para ${priv}(...).`);
      result.push({ priv, columns: cols });
    } else {
      const priv = item.trim().replace(/\s+/g, ' ').toUpperCase();
      if (!KNOWN_PRIVS.has(priv)) {
        throw new Error(`Privilegio MariaDB desconocido: '${priv}'. Revisa la sintaxis (ej. SELECT, INSERT, UPDATE, DELETE, DROP, ALL PRIVILEGES).`);
      }
      result.push({ priv, columns: null });
    }
  }
  return result;
}

/** Parsea el objetivo ON [PROCEDURE|FUNCTION] db.obj */
function parseTargetObject(rawTarget, currentDb) {
  let s = rawTarget.trim();
  let routineType = null;
  const procMatch = s.match(/^(PROCEDURE|FUNCTION)\s+(.+)$/i);
  if (procMatch) {
    routineType = procMatch[1].toUpperCase();
    s = procMatch[2].trim();
  }

  // Dividir db.obj respetando backticks
  const dotIdx = s.indexOf('.');
  let db, obj;
  if (dotIdx !== -1) {
    db = unquote(s.slice(0, dotIdx).trim());
    obj = unquote(s.slice(dotIdx + 1).trim());
  } else {
    if (s === '*') {
      db = currentDb;
      obj = '*';
    } else {
      db = currentDb;
      obj = unquote(s);
    }
  }

  if (routineType) {
    return {
      scopeType: routineType === 'PROCEDURE' ? 'procedure' : 'function',
      db: db.toLowerCase(),
      object: obj.toLowerCase()
    };
  }
  if (db === '*' && obj === '*') {
    return { scopeType: 'global', db: '*', object: '*' };
  }
  if (obj === '*') {
    return { scopeType: 'db', db: db.toLowerCase(), object: '*' };
  }
  return { scopeType: 'table', db: db.toLowerCase(), object: obj.toLowerCase() };
}

function expandAllForScope(scopeType) {
  if (scopeType === 'global') return [...GLOBAL_ALL_PRIVS];
  if (scopeType === 'db') return [...DB_ALL_PRIVS];
  if (scopeType === 'table') return [...TABLE_ALL_PRIVS];
  if (scopeType === 'procedure' || scopeType === 'function') return ['EXECUTE', 'ALTER ROUTINE'];
  return [...TABLE_ALL_PRIVS];
}

function cloneState(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export class MariaDBDclEngine {
  constructor() {
    this.reset({});
  }

  /**
   * Carga un escenario inicial de MariaDB para un bloque/reto concreto.
   */
  reset(initialSpec = {}) {
    this.currentDb = (initialSpec.currentDb || 'arepazo').toLowerCase();
    this.session = {
      user: initialSpec.session?.user || 'root',
      host: initialSpec.session?.host || 'localhost',
      activeRoles: new Set(initialSpec.session?.activeRoles || [])
    };

    // Bases de datos y tablas disponibles en el servidor simulado
    const defaultDbs = {
      arepazo: {
        tables: {
          menu: ['id', 'nombre', 'categoria', 'precio', 'coste_interno', 'disponible'],
          recetas: ['id', 'menu_id', 'instrucciones', 'tiempo_min'],
          ingredientes: ['id', 'nombre', 'stock', 'proveedor_id'],
          pedidos: ['id', 'fecha', 'sucursal_id', 'total', 'estado'],
          pedidoslinea: ['id', 'pedido_id', 'menu_id', 'cantidad', 'subtotal'],
          empleados: ['id', 'nombre', 'apellidos', 'email', 'dni', 'salario', 'sucursal_id'],
          tbl_catalogo_v3_priv: ['id', 'codigo', 'nombre', 'precio']
        },
        procedures: ['sp_cierre_caja', 'sp_resumen_ventas'],
        functions: ['fn_calcular_iva']
      },
      tienda: {
        tables: {
          productos: ['id', 'sku', 'nombre', 'precio', 'stock'],
          clientes: ['id', 'nombre', 'email', 'telefono'],
          ventas: ['id', 'cliente_id', 'fecha', 'total']
        },
        procedures: ['sp_stock_bajo'],
        functions: []
      },
      mysql: {
        tables: {
          user: ['User', 'Host', 'plugin', 'account_locked', 'password_expired', 'ssl_type', 'Super_priv', 'File_priv', 'Grant_priv', 'Shutdown_priv', 'Reload_priv', 'Process_priv'],
          db: ['Host', 'Db', 'User', 'Select_priv', 'Insert_priv', 'Update_priv', 'Delete_priv', 'Drop_priv', 'Grant_priv'],
          tables_priv: ['Host', 'Db', 'User', 'Table_name', 'Table_priv']
        },
        procedures: [],
        functions: []
      }
    };

    this.databases = cloneState(initialSpec.databases || defaultDbs);
    if (initialSpec.includeTestDb) {
      this.databases.test = { tables: { pruebas: ['id', 'nota'] }, procedures: [], functions: [] };
    }
    if (initialSpec.extraDbs) {
      for (const [k, v] of Object.entries(initialSpec.extraDbs)) {
        this.databases[k.toLowerCase()] = cloneState(v);
      }
    }

    this.users = new Map();
    this.roles = new Map();
    this.views = new Map();
    this.synonyms = new Map();
    this.history = [];
    this.flushedCount = 0;

    // Siempre existe root@localhost salvo que el escenario indique otra cosa
    const seedUsers = initialSpec.users || [
      { user: 'root', host: 'localhost', password: '***', plugin: 'unix_socket', allGlobal: true, withGrantOption: true }
    ];
    for (const u of seedUsers) {
      this._seedUser(u);
    }

    for (const r of (initialSpec.roles || [])) {
      this._seedRole(r);
    }

    for (const v of (initialSpec.views || [])) {
      const db = (v.db || this.currentDb).toLowerCase();
      const name = v.name.toLowerCase();
      this.views.set(`${db}.${name}`, {
        db,
        name,
        sql: v.sql,
        columns: (v.columns || []).map(c => c.toLowerCase()),
        sourceTable: (v.sourceTable || '').toLowerCase(),
        whereClause: v.whereClause || '',
        withCheckOption: Boolean(v.withCheckOption),
        securityType: (v.securityType || 'DEFINER').toUpperCase()
      });
    }

    for (const syn of (initialSpec.synonyms || [])) {
      this.synonyms.set(syn.name.toLowerCase(), {
        name: syn.name.toLowerCase(),
        target: syn.target.toLowerCase(),
        isPublic: Boolean(syn.isPublic)
      });
    }
  }

  _seedUser(u) {
    const key = accountKey(u.user, u.host || '%');
    const obj = {
      user: u.user,
      host: u.host || '%',
      password: u.password ?? null,
      plugin: u.plugin || 'mysql_native_password',
      locked: Boolean(u.locked),
      requireSSL: Boolean(u.requireSSL),
      passwordExpired: Boolean(u.passwordExpired),
      defaultRole: u.defaultRole ? u.defaultRole.toLowerCase() : null,
      grants: [],
      roles: new Map() // roleName -> { adminOption: boolean }
    };
    if (u.allGlobal) {
      for (const p of GLOBAL_ALL_PRIVS) {
        obj.grants.push({
          priv: p,
          scopeType: 'global',
          db: '*',
          object: '*',
          columns: null,
          withGrantOption: Boolean(u.withGrantOption)
        });
      }
    }
    for (const g of (u.grants || [])) {
      const privs = g.priv === 'ALL' || g.priv === 'ALL PRIVILEGES'
        ? expandAllForScope(g.scopeType || 'table')
        : [g.priv.toUpperCase()];
      for (const p of privs) {
        obj.grants.push({
          priv: p,
          scopeType: g.scopeType || 'table',
          db: (g.db || '*').toLowerCase(),
          object: (g.object || '*').toLowerCase(),
          columns: g.columns ? g.columns.map(c => c.toLowerCase()) : null,
          withGrantOption: Boolean(g.withGrantOption)
        });
      }
    }
    for (const r of (u.roles || [])) {
      if (typeof r === 'string') {
        obj.roles.set(r.toLowerCase(), { adminOption: false });
      } else {
        obj.roles.set(r.name.toLowerCase(), { adminOption: Boolean(r.adminOption) });
      }
    }
    this.users.set(key, obj);
  }

  _seedRole(r) {
    const name = r.name.toLowerCase();
    const obj = { name, grants: [] };
    for (const g of (r.grants || [])) {
      const privs = g.priv === 'ALL' || g.priv === 'ALL PRIVILEGES'
        ? expandAllForScope(g.scopeType || 'table')
        : [g.priv.toUpperCase()];
      for (const p of privs) {
        obj.grants.push({
          priv: p,
          scopeType: g.scopeType || 'table',
          db: (g.db || '*').toLowerCase(),
          object: (g.object || '*').toLowerCase(),
          columns: g.columns ? g.columns.map(c => c.toLowerCase()) : null,
          withGrantOption: Boolean(g.withGrantOption)
        });
      }
    }
    this.roles.set(name, obj);
  }

  /**
   * Ejecuta un script SQL/DCL (una o varias sentencias separadas por ';').
   * Devuelve { ok, statementsRun, logs, lastResultSet, error }
   */
  execute(rawSql) {
    const trimmed = String(rawSql || '').trim();
    if (!trimmed) {
      return { ok: false, error: 'Escribe al menos una sentencia MariaDB DCL antes de ejecutar.', logs: [], lastResultSet: null };
    }

    const statements = splitStatements(trimmed);
    if (!statements.length) {
      return { ok: false, error: 'Solo se detectaron comentarios. Escribe una sentencia SQL/DCL válida.', logs: [], lastResultSet: null };
    }

    // Snapshot para rollback si falla una sentencia intermedia? Mejor ejecutar en orden y reportar la que falló.
    const logs = [];
    let lastResultSet = null;

    for (let idx = 0; idx < statements.length; idx++) {
      const stmt = statements[idx];
      try {
        const res = this._executeSingle(stmt);
        this.history.push(stmt);
        logs.push({ stmt, message: res.message, type: res.type || 'ok' });
        if (res.resultSet) lastResultSet = res.resultSet;
      } catch (err) {
        return {
          ok: false,
          error: err.message,
          failedStatement: stmt,
          logs,
          lastResultSet
        };
      }
    }

    return {
      ok: true,
      statementsRun: statements.length,
      logs,
      lastResultSet
    };
  }

  _executeSingle(stmt) {
    const s = stmt.trim();
    const upper = s.toUpperCase();

    if (/^USE\s+/i.test(s)) return this._execUse(s);
    if (/^FLUSH\s+PRIVILEGES$/i.test(s)) {
      this.flushedCount++;
      return { message: 'Query OK, 0 rows affected (tablas de privilegios recargadas en memoria).' };
    }
    if (/^CREATE\s+USER\b/i.test(s)) return this._execCreateUser(s);
    if (/^ALTER\s+USER\b/i.test(s)) return this._execAlterUser(s);
    if (/^RENAME\s+USER\b/i.test(s)) return this._execRenameUser(s);
    if (/^DROP\s+USER\b/i.test(s)) return this._execDropUser(s);

    if (/^CREATE\s+ROLE\b/i.test(s)) return this._execCreateRole(s);
    if (/^DROP\s+ROLE\b/i.test(s)) return this._execDropRole(s);
    if (/^SET\s+DEFAULT\s+ROLE\b/i.test(s)) return this._execSetDefaultRole(s);
    if (/^SET\s+ROLE\b/i.test(s)) return this._execSetRole(s);

    if (/^GRANT\b/i.test(s)) return this._execGrant(s);
    if (/^REVOKE\b/i.test(s)) return this._execRevoke(s);

    if (/^CREATE\s+(OR\s+REPLACE\s+)?(.*\s+)?VIEW\b/i.test(s)) return this._execCreateView(s);
    if (/^DROP\s+VIEW\b/i.test(s)) return this._execDropView(s);

    if (/^CREATE\s+(OR\s+REPLACE\s+)?(PUBLIC\s+)?SYNONYM\b/i.test(s)) return this._execCreateSynonym(s);
    if (/^DROP\s+(PUBLIC\s+)?SYNONYM\b/i.test(s)) return this._execDropSynonym(s);

    if (/^DROP\s+(DATABASE|SCHEMA)\b/i.test(s)) return this._execDropDatabase(s);

    if (/^SHOW\s+GRANTS\b/i.test(s)) return this._execShowGrants(s);
    if (/^SHOW\s+(DATABASES|SCHEMAS)\b/i.test(s)) return this._execShowDatabases();
    if (/^SHOW\s+TABLES\b/i.test(s)) return this._execShowTables(s);
    if (/^SELECT\b/i.test(s)) return this._execSelect(s);

    // Mensajes pedagógicos para confusiones habituales
    if (/^DELETE\s+USER\b/i.test(upper)) {
      throw new Error("ERROR 1064 (42000): En MariaDB no existe 'DELETE USER'. Para eliminar una cuenta usa: DROP USER 'usuario'@'host';");
    }
    if (/^REMOVE\b/i.test(upper)) {
      throw new Error("ERROR 1064 (42000): En MariaDB no existe 'REMOVE'. Usa REVOKE para retirar privilegios o DROP USER/ROLE para eliminar cuentas o roles.");
    }
    if (/^ADD\s+USER\b/i.test(upper)) {
      throw new Error("ERROR 1064 (42000): Para crear cuentas en MariaDB se usa CREATE USER 'usuario'@'host' IDENTIFIED BY 'clave';");
    }
    throw new Error(`ERROR 1064 (42000): Sintaxis MariaDB DCL no reconocida cerca de '${s.slice(0, 48)}'. Revisa la Chuleta DCL.`);
  }

  _execUse(s) {
    const m = s.match(/^USE\s+`?([A-Za-z0-9_]+)`?$/i);
    if (!m) throw new Error('ERROR 1064: Sintaxis correcta: USE nombre_bd;');
    const db = m[1].toLowerCase();
    if (!this.databases[db]) throw new Error(`ERROR 1049 (42000): Unknown database '${db}'`);
    this.currentDb = db;
    return { message: `Database changed to '${db}'.` };
  }

  _execCreateUser(s) {
    const m = s.match(/^CREATE\s+USER\s+(IF\s+NOT\s+EXISTS\s+)?(.+)$/i);
    if (!m) throw new Error("ERROR 1064: Sintaxis: CREATE USER 'usuario'@'host' IDENTIFIED BY 'contraseña';");
    const ifNotExists = Boolean(m[1]);
    const rest = m[2].trim();

    // Extraer el identificador de cuenta al inicio (hasta IDENTIFIED / REQUIRE / PASSWORD / ACCOUNT / WITH / fin)
    const specMatch = rest.match(/^((?:'[^']*'|"[^"]*"|`[^`]*`|[^\s@]+)(?:\s*@\s*(?:'[^']*'|"[^"]*"|`[^`]*`|[^\s]+))?)(.*)$/i);
    if (!specMatch) throw new Error("ERROR 1064: Especifica el usuario como 'usuario'@'host'.");

    const spec = parseAccountSpec(specMatch[1]);
    const options = specMatch[2].trim();
    const key = accountKey(spec.user, spec.host);

    if (this.users.has(key)) {
      if (ifNotExists) return { message: `Note: El usuario ${formatAccount(spec.user, spec.host)} ya existía (IF NOT EXISTS).` };
      throw new Error(`ERROR 1396 (HY000): Operation CREATE USER failed for ${formatAccount(spec.user, spec.host)} (ya existe).`);
    }

    const userObj = {
      user: spec.user,
      host: spec.host,
      password: null,
      plugin: 'mysql_native_password',
      locked: false,
      requireSSL: false,
      passwordExpired: false,
      defaultRole: null,
      grants: [],
      roles: new Map()
    };

    this._applyUserOptions(userObj, options);
    this.users.set(key, userObj);
    return { message: `Query OK, 0 rows affected — Usuario ${formatAccount(spec.user, spec.host)} creado.` };
  }

  _execAlterUser(s) {
    const m = s.match(/^ALTER\s+USER\s+(IF\s+EXISTS\s+)?(.+)$/i);
    if (!m) throw new Error("ERROR 1064: Sintaxis: ALTER USER 'usuario'@'host' ...;");
    const ifExists = Boolean(m[1]);
    const rest = m[2].trim();

    const specMatch = rest.match(/^((?:'[^']*'|"[^"]*"|`[^`]*`|[^\s@]+)(?:\s*@\s*(?:'[^']*'|"[^"]*"|`[^`]*`|[^\s]+))?)(.*)$/i);
    if (!specMatch) throw new Error("ERROR 1064: Especifica la cuenta 'usuario'@'host' en ALTER USER.");

    const spec = parseAccountSpec(specMatch[1]);
    const options = specMatch[2].trim();
    if (!options) throw new Error('ERROR 1064: Falta la acción en ALTER USER (ej. IDENTIFIED BY, ACCOUNT LOCK, REQUIRE SSL, PASSWORD EXPIRE).');

    const key = accountKey(spec.user, spec.host);
    const userObj = this.users.get(key);
    if (!userObj) {
      if (ifExists) return { message: `Note: El usuario ${formatAccount(spec.user, spec.host)} no existe (IF EXISTS).` };
      throw new Error(`ERROR 1396 (HY000): Operation ALTER USER failed for ${formatAccount(spec.user, spec.host)} (no existe).`);
    }

    this._applyUserOptions(userObj, options);
    return { message: `Query OK, 0 rows affected — Cuenta ${formatAccount(spec.user, spec.host)} actualizada.` };
  }

  _applyUserOptions(userObj, optionsStr) {
    let opts = optionsStr.trim();
    if (!opts) return;

    // IDENTIFIED VIA plugin USING ... o IDENTIFIED BY 'pass'
    const idBy = opts.match(/\bIDENTIFIED\s+(?:WITH\s+([A-Za-z0-9_]+)\s+)?BY\s+('(?:\\'|''|[^'])*'|"(?:\\"|[^"])*")/i);
    if (idBy) {
      if (idBy[1]) userObj.plugin = idBy[1];
      userObj.password = unquote(idBy[2]);
      opts = opts.replace(idBy[0], ' ');
    }

    if (/\bREQUIRE\s+(SSL|TLS|X509)\b/i.test(opts)) {
      userObj.requireSSL = true;
      opts = opts.replace(/\bREQUIRE\s+(SSL|TLS|X509)\b/i, ' ');
    } else if (/\bREQUIRE\s+NONE\b/i.test(opts)) {
      userObj.requireSSL = false;
      opts = opts.replace(/\bREQUIRE\s+NONE\b/i, ' ');
    }

    if (/\bACCOUNT\s+LOCK\b/i.test(opts)) {
      userObj.locked = true;
      opts = opts.replace(/\bACCOUNT\s+LOCK\b/i, ' ');
    } else if (/\bACCOUNT\s+UNLOCK\b/i.test(opts)) {
      userObj.locked = false;
      opts = opts.replace(/\bACCOUNT\s+UNLOCK\b/i, ' ');
    }

    if (/\bPASSWORD\s+EXPIRE(?:\s+NEVER|\s+DEFAULT|\s+INTERVAL\s+\d+\s+DAY)?\b/i.test(opts)) {
      const mExp = opts.match(/\bPASSWORD\s+EXPIRE(?:\s+(NEVER|DEFAULT|INTERVAL\s+\d+\s+DAY))?\b/i);
      userObj.passwordExpired = !(mExp[1] && /^NEVER$/i.test(mExp[1]));
      opts = opts.replace(mExp[0], ' ');
    }

    const defRole = opts.match(/\bDEFAULT\s+ROLE\s+('[^']*'|"[^"]*"|`[^`]*`|[A-Za-z0-9_]+)/i);
    if (defRole) {
      const rName = unquote(defRole[1]).toLowerCase();
      userObj.defaultRole = rName === 'none' ? null : rName;
      opts = opts.replace(defRole[0], ' ');
    }

    const leftover = opts.replace(/\s+/g, ' ').trim();
    if (leftover) {
      throw new Error(`ERROR 1064 (42000): Cláusula no reconocida en gestión de usuario: '${leftover}'.`);
    }
  }

  _execRenameUser(s) {
    const m = s.match(/^RENAME\s+USER\s+(.+?)\s+TO\s+(.+)$/i);
    if (!m) throw new Error("ERROR 1064: Sintaxis: RENAME USER 'viejo'@'host' TO 'nuevo'@'host';");
    const fromSpec = parseAccountSpec(m[1]);
    const toSpec = parseAccountSpec(m[2]);
    const fromKey = accountKey(fromSpec.user, fromSpec.host);
    const toKey = accountKey(toSpec.user, toSpec.host);

    const existing = this.users.get(fromKey);
    if (!existing) throw new Error(`ERROR 1396 (HY000): Operation RENAME USER failed for ${formatAccount(fromSpec.user, fromSpec.host)} (no existe).`);
    if (this.users.has(toKey)) throw new Error(`ERROR 1396 (HY000): La cuenta destino ${formatAccount(toSpec.user, toSpec.host)} ya existe.`);

    this.users.delete(fromKey);
    existing.user = toSpec.user;
    existing.host = toSpec.host;
    this.users.set(toKey, existing);
    return { message: `Query OK, 0 rows affected — ${formatAccount(fromSpec.user, fromSpec.host)} renombrado a ${formatAccount(toSpec.user, toSpec.host)}.` };
  }

  _execDropUser(s) {
    const m = s.match(/^DROP\s+USER\s+(IF\s+EXISTS\s+)?(.+)$/i);
    if (!m) throw new Error("ERROR 1064: Sintaxis: DROP USER [IF EXISTS] 'usuario'@'host';");
    const ifExists = Boolean(m[1]);
    const specs = splitCommaTopLevel(m[2]).map(p => parseAccountSpec(p));
    const dropped = [];
    for (const sp of specs) {
      const key = accountKey(sp.user, sp.host);
      if (!this.users.has(key)) {
        if (ifExists) continue;
        throw new Error(`ERROR 1396 (HY000): Operation DROP USER failed for ${formatAccount(sp.user, sp.host)} (no existe).`);
      }
      this.users.delete(key);
      dropped.push(formatAccount(sp.user, sp.host));
    }
    return { message: `Query OK, 0 rows affected — Eliminado(s): ${dropped.join(', ') || 'ninguno (IF EXISTS)'}.` };
  }

  _execCreateRole(s) {
    const m = s.match(/^CREATE\s+ROLE\s+(IF\s+NOT\s+EXISTS\s+)?(.+)$/i);
    if (!m) throw new Error("ERROR 1064: Sintaxis: CREATE ROLE 'nombre_rol';");
    const ifNotExists = Boolean(m[1]);
    const names = splitCommaTopLevel(m[2]).map(n => unquote(n).toLowerCase()).filter(Boolean);
    if (!names.length) throw new Error('ERROR 1064: Indica el nombre del rol a crear.');
    for (const name of names) {
      if (this.roles.has(name)) {
        if (ifNotExists) continue;
        throw new Error(`ERROR 1396 (HY000): Operation CREATE ROLE failed for '${name}' (ya existe).`);
      }
      this.roles.set(name, { name, grants: [] });
    }
    return { message: `Query OK, 0 rows affected — Rol(es) creado(s): ${names.map(n => `'${n}'`).join(', ')}.` };
  }

  _execDropRole(s) {
    const m = s.match(/^DROP\s+ROLE\s+(IF\s+EXISTS\s+)?(.+)$/i);
    if (!m) throw new Error("ERROR 1064: Sintaxis: DROP ROLE [IF EXISTS] 'nombre_rol';");
    const ifExists = Boolean(m[1]);
    const names = splitCommaTopLevel(m[2]).map(n => unquote(n).toLowerCase()).filter(Boolean);
    for (const name of names) {
      if (!this.roles.has(name)) {
        if (ifExists) continue;
        throw new Error(`ERROR 1396 (HY000): Operation DROP ROLE failed for '${name}' (no existe).`);
      }
      this.roles.delete(name);
      for (const u of this.users.values()) {
        u.roles.delete(name);
        if (u.defaultRole === name) u.defaultRole = null;
      }
    }
    return { message: `Query OK, 0 rows affected — Rol(es) eliminado(s): ${names.map(n => `'${n}'`).join(', ')}.` };
  }

  _execSetRole(s) {
    const m = s.match(/^SET\s+ROLE\s+(.+)$/i);
    if (!m) throw new Error("ERROR 1064: Sintaxis: SET ROLE 'nombre_rol' | ALL | NONE;");
    const arg = m[1].trim();
    const curUser = this.users.get(accountKey(this.session.user, this.session.host));
    if (/^NONE$/i.test(arg)) {
      this.session.activeRoles.clear();
      return { message: 'Query OK — Todos los roles de sesión desactivados (NONE).' };
    }
    if (/^ALL$/i.test(arg)) {
      this.session.activeRoles = new Set(curUser ? curUser.roles.keys() : this.roles.keys());
      return { message: 'Query OK — Todos los roles asignados activados (ALL).' };
    }
    if (/^DEFAULT$/i.test(arg)) {
      this.session.activeRoles.clear();
      if (curUser?.defaultRole) this.session.activeRoles.add(curUser.defaultRole);
      return { message: 'Query OK — Rol por defecto activado.' };
    }
    const rName = unquote(arg).toLowerCase();
    if (!this.roles.has(rName)) throw new Error(`ERROR 1959 (OP000): Invalid role specification '${rName}'.`);
    this.session.activeRoles.add(rName);
    return { message: `Query OK — Rol '${rName}' activado en la sesión actual.` };
  }

  _execSetDefaultRole(s) {
    const m = s.match(/^SET\s+DEFAULT\s+ROLE\s+(.+?)(?:\s+FOR\s+(.+))?$/i);
    if (!m) throw new Error("ERROR 1064: Sintaxis: SET DEFAULT ROLE 'rol' FOR 'usuario'@'host';");
    const roleExpr = m[1].trim();
    const targetExpr = m[2] ? m[2].trim() : formatAccount(this.session.user, this.session.host);
    const spec = parseAccountSpec(targetExpr);
    const u = this.users.get(accountKey(spec.user, spec.host));
    if (!u) throw new Error(`ERROR 1133 (28000): No se encontró el usuario ${formatAccount(spec.user, spec.host)}.`);

    if (/^NONE$/i.test(roleExpr)) {
      u.defaultRole = null;
      return { message: `Query OK — Rol por defecto eliminado para ${formatAccount(spec.user, spec.host)}.` };
    }
    if (/^ALL$/i.test(roleExpr)) {
      u.defaultRole = 'ALL';
      return { message: `Query OK — Todos los roles configurados por defecto (ALL) para ${formatAccount(spec.user, spec.host)}.` };
    }
    const rName = unquote(roleExpr).toLowerCase();
    if (!this.roles.has(rName)) throw new Error(`ERROR 1959 (OP000): El rol '${rName}' no existe.`);
    if (!u.roles.has(rName)) {
      throw new Error(`ERROR 1959 (OP000): El usuario ${formatAccount(spec.user, spec.host)} no tiene asignado el rol '${rName}'. Asígnalo primero con GRANT '${rName}' TO ...`);
    }
    u.defaultRole = rName;
    return { message: `Query OK — Rol por defecto '${rName}' configurado para ${formatAccount(spec.user, spec.host)}.` };
  }

  _execGrant(s) {
    // 1) Comprobar si es GRANT de privilegios (tiene ON ... TO ...) o GRANT de rol (GRANT 'rol' TO 'user'@'host')
    const privGrant = s.match(/^GRANT\s+(.+?)\s+ON\s+(.+?)\s+TO\s+(.+)$/i);
    if (privGrant) {
      const privListRaw = privGrant[1].trim();
      const targetRaw = privGrant[2].trim();
      let granteesPart = privGrant[3].trim();

      let withGrantOption = false;
      if (/\bWITH\s+GRANT\s+OPTION$/i.test(granteesPart)) {
        withGrantOption = true;
        granteesPart = granteesPart.replace(/\bWITH\s+GRANT\s+OPTION$/i, '').trim();
      }
      // Soporte clásico MariaDB: IDENTIFIED BY 'pwd' en GRANT
      let inlinePassword = null;
      const idMatch = granteesPart.match(/\bIDENTIFIED\s+BY\s+('(?:\\'|''|[^'])*'|"(?:\\"|[^"])*")$/i);
      if (idMatch) {
        inlinePassword = unquote(idMatch[1]);
        granteesPart = granteesPart.replace(idMatch[0], '').trim();
      }

      const parsedPrivs = parsePrivilegeList(privListRaw);
      const target = parseTargetObject(targetRaw, this.currentDb);
      const grantees = splitCommaTopLevel(granteesPart);
      if (!grantees.length) throw new Error('ERROR 1064: Falta el destinatario después de TO.');

      const applied = [];
      for (const gRaw of grantees) {
        const entity = this._resolveGrantee(gRaw, { autoCreateWithPass: inlinePassword });
        for (const pItem of parsedPrivs) {
          const privsToAdd = (pItem.priv === 'ALL' || pItem.priv === 'ALL PRIVILEGES')
            ? expandAllForScope(target.scopeType)
            : [pItem.priv];

          for (const pName of privsToAdd) {
            if (pName === 'USAGE') continue;
            if (pName === 'GRANT OPTION') {
              withGrantOption = true;
              continue;
            }
            const scopeType = pItem.columns ? 'column' : target.scopeType;
            this._addGrantRecord(entity.grants, {
              priv: pName,
              scopeType,
              db: target.db,
              object: target.object,
              columns: pItem.columns ? [...pItem.columns] : null,
              withGrantOption
            });
          }
        }
        if (withGrantOption && parsedPrivs.every(x => x.priv === 'GRANT OPTION')) {
          entity.grants.forEach(g => {
            if (g.db === target.db && g.object === target.object) g.withGrantOption = true;
          });
        }
        applied.push(entity.label);
      }

      return { message: `Query OK, 0 rows affected — Privilegios concedidos a ${applied.join(', ')}.` };
    }

    // 2) GRANT rol TO usuario [WITH ADMIN OPTION]
    const roleGrant = s.match(/^GRANT\s+(.+?)\s+TO\s+(.+)$/i);
    if (roleGrant) {
      const rolesRaw = roleGrant[1].trim();
      let toRaw = roleGrant[2].trim();
      let withAdminOption = false;
      if (/\bWITH\s+ADMIN\s+OPTION$/i.test(toRaw)) {
        withAdminOption = true;
        toRaw = toRaw.replace(/\bWITH\s+ADMIN\s+OPTION$/i, '').trim();
      }
      const roleNames = splitCommaTopLevel(rolesRaw).map(r => unquote(r).toLowerCase());
      const targets = splitCommaTopLevel(toRaw);

      for (const rName of roleNames) {
        if (!this.roles.has(rName)) {
          throw new Error(`ERROR 1959 (OP000): El rol '${rName}' no existe. Si querías conceder un privilegio, falta la cláusula ON bd.tabla.`);
        }
      }
      const assigned = [];
      for (const tRaw of targets) {
        const sp = parseAccountSpec(tRaw);
        const u = this.users.get(accountKey(sp.user, sp.host));
        if (!u) {
          throw new Error(`ERROR 1133 (28000): No existe el usuario ${formatAccount(sp.user, sp.host)}. Créalo antes con CREATE USER.`);
        }
        for (const rName of roleNames) {
          const prev = u.roles.get(rName);
          u.roles.set(rName, { adminOption: withAdminOption || Boolean(prev?.adminOption) });
        }
        assigned.push(formatAccount(sp.user, sp.host));
      }
      return {
        message: `Query OK, 0 rows affected — Rol(es) ${roleNames.map(r => `'${r}'`).join(', ')} asignado(s) a ${assigned.join(', ')}${withAdminOption ? ' WITH ADMIN OPTION' : ''}.`
      };
    }

    throw new Error("ERROR 1064: Sintaxis esperada: GRANT privilegios ON bd.tabla TO 'usuario'@'host'; o GRANT 'rol' TO 'usuario'@'host';");
  }

  _execRevoke(s) {
    // 1) REVOKE ALL [PRIVILEGES], GRANT OPTION FROM grantee
    const revokeAll = s.match(/^REVOKE\s+ALL(?:\s+PRIVILEGES)?\s*,\s*GRANT\s+OPTION\s+FROM\s+(.+)$/i);
    if (revokeAll) {
      const grantees = splitCommaTopLevel(revokeAll[1]);
      const labels = [];
      for (const gRaw of grantees) {
        const entity = this._resolveGrantee(gRaw);
        entity.grants.length = 0;
        if (entity.kind === 'user') entity.ref.roles.clear();
        labels.push(entity.label);
      }
      return { message: `Query OK, 0 rows affected — Todos los privilegios y GRANT OPTION revocados a ${labels.join(', ')}.` };
    }

    // 2) REVOKE privs ON target FROM grantee
    const privRevoke = s.match(/^REVOKE\s+(.+?)\s+ON\s+(.+?)\s+FROM\s+(.+)$/i);
    if (privRevoke) {
      const parsedPrivs = parsePrivilegeList(privRevoke[1].trim());
      const target = parseTargetObject(privRevoke[2].trim(), this.currentDb);
      const grantees = splitCommaTopLevel(privRevoke[3].trim());
      const labels = [];

      for (const gRaw of grantees) {
        const entity = this._resolveGrantee(gRaw);
        for (const pItem of parsedPrivs) {
          if (pItem.priv === 'GRANT OPTION') {
            entity.grants.forEach(g => {
              if (this._grantMatchesTarget(g, target)) g.withGrantOption = false;
            });
            continue;
          }
          const privsToRemove = (pItem.priv === 'ALL' || pItem.priv === 'ALL PRIVILEGES')
            ? expandAllForScope(target.scopeType)
            : [pItem.priv];

          for (const pName of privsToRemove) {
            this._removeGrantRecord(entity.grants, pName, target, pItem.columns);
          }
        }
        labels.push(entity.label);
      }
      return { message: `Query OK, 0 rows affected — Privilegio(s) revocado(s) a ${labels.join(', ')}.` };
    }

    // 3) REVOKE rol FROM usuario
    const roleRevoke = s.match(/^REVOKE\s+(.+?)\s+FROM\s+(.+)$/i);
    if (roleRevoke) {
      const roleNames = splitCommaTopLevel(roleRevoke[1]).map(r => unquote(r).toLowerCase());
      const targets = splitCommaTopLevel(roleRevoke[2]);
      const labels = [];
      for (const tRaw of targets) {
        const sp = parseAccountSpec(tRaw);
        const u = this.users.get(accountKey(sp.user, sp.host));
        if (!u) throw new Error(`ERROR 1133 (28000): No existe el usuario ${formatAccount(sp.user, sp.host)}.`);
        for (const rName of roleNames) {
          if (!this.roles.has(rName)) {
            throw new Error(`ERROR 1959 (OP000): El rol '${rName}' no existe. Si intentabas revocar privilegios, incluye ON bd.tabla.`);
          }
          u.roles.delete(rName);
          if (u.defaultRole === rName) u.defaultRole = null;
        }
        labels.push(formatAccount(sp.user, sp.host));
      }
      return { message: `Query OK, 0 rows affected — Rol(es) ${roleNames.map(r => `'${r}'`).join(', ')} revocado(s) de ${labels.join(', ')}.` };
    }

    if (/\bTO\b/i.test(s) && !/\bFROM\b/i.test(s)) {
      throw new Error("ERROR 1064: En REVOKE se usa FROM (no TO). Ejemplo: REVOKE DROP ON arepazo.* FROM 'usuario'@'%';");
    }
    throw new Error("ERROR 1064: Sintaxis esperada: REVOKE privilegio ON bd.tabla FROM 'usuario'@'host';");
  }

  _resolveGrantee(raw, { autoCreateWithPass = null } = {}) {
    const trimmed = raw.trim();
    const hasAt = /@/.test(trimmed.replace(/'[^']*'|`[^`]*`|"[^"]*"/g, m => m.replace(/@/g, '')));
    if (!hasAt) {
      const bareName = unquote(trimmed).toLowerCase();
      if (this.roles.has(bareName)) {
        const role = this.roles.get(bareName);
        return { kind: 'role', ref: role, grants: role.grants, label: `'${role.name}'` };
      }
    }
    const sp = parseAccountSpec(trimmed);
    const key = accountKey(sp.user, sp.host);
    let u = this.users.get(key);
    if (!u && autoCreateWithPass !== null) {
      this._seedUser({ user: sp.user, host: sp.host, password: autoCreateWithPass });
      u = this.users.get(key);
    }
    if (!u) {
      throw new Error(`ERROR 1133 (28000): No se encontró el usuario o rol '${trimmed}'. Verifica el host o créalo primero.`);
    }
    return { kind: 'user', ref: u, grants: u.grants, label: formatAccount(u.user, u.host) };
  }

  _grantMatchesTarget(g, target) {
    if (target.scopeType === 'global') return g.scopeType === 'global';
    if (target.scopeType === 'db') return g.scopeType === 'db' && g.db === target.db;
    if (target.scopeType === 'table') {
      return (g.scopeType === 'table' || g.scopeType === 'column') && g.db === target.db && g.object === target.object;
    }
    return g.scopeType === target.scopeType && g.db === target.db && g.object === target.object;
  }

  _addGrantRecord(grantsArr, rec) {
    const existing = grantsArr.find(g =>
      g.priv === rec.priv &&
      g.scopeType === rec.scopeType &&
      g.db === rec.db &&
      g.object === rec.object
    );
    if (existing) {
      if (rec.columns && existing.columns) {
        const merged = Array.from(new Set([...existing.columns, ...rec.columns]));
        existing.columns = merged;
      } else if (!rec.columns) {
        existing.columns = null;
      }
      if (rec.withGrantOption) existing.withGrantOption = true;
    } else {
      grantsArr.push(rec);
    }
  }

  _removeGrantRecord(grantsArr, privName, target, cols) {
    for (let i = grantsArr.length - 1; i >= 0; i--) {
      const g = grantsArr[i];
      if (g.priv !== privName) continue;
      if (!this._grantMatchesTarget(g, target)) continue;
      if (cols && g.columns) {
        g.columns = g.columns.filter(c => !cols.includes(c));
        if (g.columns.length === 0) grantsArr.splice(i, 1);
      } else {
        grantsArr.splice(i, 1);
      }
    }
  }

  _execCreateView(s) {
    const m = s.match(
      /^CREATE\s+(OR\s+REPLACE\s+)?(?:ALGORITHM\s*=\s*\w+\s+)?(?:DEFINER\s*=\s*\S+\s+)?(?:SQL\s+SECURITY\s+(DEFINER|INVOKER)\s+)?VIEW\s+(`?[A-Za-z0-9_]+`?(?:\.`?[A-Za-z0-9_]+`?)?)\s+AS\s+(SELECT\s+[\s\S]+)$/i
    );
    if (!m) {
      throw new Error('ERROR 1064: Sintaxis: CREATE [OR REPLACE] VIEW [bd.]nombre_vista AS SELECT ... [WHERE ...] [WITH CHECK OPTION];');
    }
    const orReplace = Boolean(m[1]);
    const securityType = (m[2] || 'DEFINER').toUpperCase();
    const rawName = m[3];
    let body = m[4].trim();

    let withCheckOption = false;
    const checkMatch = body.match(/\s+WITH\s+(?:(?:CASCADED|LOCAL)\s+)?CHECK\s+OPTION$/i);
    if (checkMatch) {
      withCheckOption = true;
      body = body.slice(0, body.length - checkMatch[0].length).trim();
    }

    const parts = rawName.split('.');
    const db = (parts.length > 1 ? unquote(parts[0]) : this.currentDb).toLowerCase();
    const name = unquote(parts.length > 1 ? parts[1] : parts[0]).toLowerCase();
    const key = `${db}.${name}`;

    if (this.views.has(key) && !orReplace) {
      throw new Error(`ERROR 1050 (42S01): Table/View '${key}' already exists. Usa CREATE OR REPLACE VIEW.`);
    }

    const selMatch = body.match(/^SELECT\s+([\s\S]+?)\s+FROM\s+([`A-Za-z0-9_.]+)(?:\s+WHERE\s+([\s\S]+))?$/i);
    if (!selMatch) {
      throw new Error('ERROR 1064: La consulta SELECT de la vista debe indicar columnas y cláusula FROM tabla.');
    }

    const colsRaw = selMatch[1].trim();
    const cols = colsRaw === '*'
      ? ['*']
      : splitCommaTopLevel(colsRaw).map(c => {
          const cleaned = c.replace(/\s+AS\s+`?[A-Za-z0-9_]+`?$/i, '').trim();
          const lastDot = cleaned.lastIndexOf('.');
          return unquote(lastDot !== -1 ? cleaned.slice(lastDot + 1) : cleaned).toLowerCase();
        });
    const sourceTable = selMatch[2].replace(/`/g, '').toLowerCase();
    const whereClause = (selMatch[3] || '').trim();

    this.views.set(key, {
      db,
      name,
      sql: `${body}${withCheckOption ? ' WITH CHECK OPTION' : ''}`,
      columns: cols,
      sourceTable,
      whereClause,
      withCheckOption,
      securityType
    });

    return {
      message: `Query OK, 0 rows affected — Vista '${db}.${name}' ${orReplace ? 'creada/reemplazada' : 'creada'}${withCheckOption ? ' (WITH CHECK OPTION)' : ''}.`
    };
  }

  _execDropView(s) {
    const m = s.match(/^DROP\s+VIEW\s+(IF\s+EXISTS\s+)?(.+)$/i);
    if (!m) throw new Error('ERROR 1064: Sintaxis: DROP VIEW [IF EXISTS] nombre_vista;');
    const ifExists = Boolean(m[1]);
    const parts = m[2].trim().split('.');
    const db = (parts.length > 1 ? unquote(parts[0]) : this.currentDb).toLowerCase();
    const name = unquote(parts.length > 1 ? parts[1] : parts[0]).toLowerCase();
    const key = `${db}.${name}`;
    if (!this.views.has(key) && !ifExists) throw new Error(`ERROR 1051 (42S02): Unknown view '${key}'.`);
    this.views.delete(key);
    return { message: `Query OK — Vista '${key}' eliminada.` };
  }

  _execCreateSynonym(s) {
    const m = s.match(/^CREATE\s+(OR\s+REPLACE\s+)?(PUBLIC\s+)?SYNONYM\s+(`?[A-Za-z0-9_.]+`?)\s+FOR\s+(`?[A-Za-z0-9_.]+`?)$/i);
    if (!m) throw new Error('ERROR 1064: Sintaxis: CREATE [PUBLIC] SYNONYM nombre FOR bd.tabla;');
    const orReplace = Boolean(m[1]);
    const isPublic = Boolean(m[2]);
    const name = unquote(m[3].includes('.') ? m[3].split('.').pop() : m[3]).toLowerCase();
    const target = m[4].replace(/`/g, '').toLowerCase();
    if (this.synonyms.has(name) && !orReplace) {
      throw new Error(`ERROR 1050: El sinónimo '${name}' ya existe.`);
    }
    this.synonyms.set(name, { name, target, isPublic });
    return { message: `Query OK — Sinónimo ${isPublic ? 'público ' : ''}'${name}' -> '${target}' creado.` };
  }

  _execDropSynonym(s) {
    const m = s.match(/^DROP\s+(PUBLIC\s+)?SYNONYM\s+(IF\s+EXISTS\s+)?(`?[A-Za-z0-9_.]+`?)$/i);
    if (!m) throw new Error('ERROR 1064: Sintaxis: DROP [PUBLIC] SYNONYM [IF EXISTS] nombre;');
    const ifExists = Boolean(m[2]);
    const name = unquote(m[3]).toLowerCase();
    if (!this.synonyms.has(name) && !ifExists) throw new Error(`ERROR 1051: El sinónimo '${name}' no existe.`);
    this.synonyms.delete(name);
    return { message: `Query OK — Sinónimo '${name}' eliminado.` };
  }

  _execDropDatabase(s) {
    const m = s.match(/^DROP\s+(?:DATABASE|SCHEMA)\s+(IF\s+EXISTS\s+)?`?([A-Za-z0-9_]+)`?$/i);
    if (!m) throw new Error('ERROR 1064: Sintaxis: DROP DATABASE [IF EXISTS] nombre_bd;');
    const ifExists = Boolean(m[1]);
    const db = m[2].toLowerCase();
    if (db === 'mysql') throw new Error("ERROR 1044: No puedes eliminar la base de datos de sistema 'mysql'.");
    if (!this.databases[db]) {
      if (ifExists) return { message: `Note: La base de datos '${db}' no existía.` };
      throw new Error(`ERROR 1008 (HY000): Can't drop database '${db}'; database doesn't exist.`);
    }
    delete this.databases[db];
    return { message: `Query OK — Base de datos '${db}' eliminada.` };
  }

  _execShowGrants(s) {
    let targetLabel;
    let entity;
    const forMatch = s.match(/^SHOW\s+GRANTS\s+FOR\s+(.+)$/i);
    if (forMatch) {
      entity = this._resolveGrantee(forMatch[1].trim());
      targetLabel = entity.label;
    } else {
      entity = this._resolveGrantee(formatAccount(this.session.user, this.session.host));
      targetLabel = entity.label;
    }

    const lines = this.formatGrantsForEntity(entity);
    return {
      type: 'query',
      message: `Mostrando ${lines.length} línea(s) de privilegios para ${targetLabel}.`,
      resultSet: {
        columns: [`Grants for ${targetLabel}`],
        rows: lines.map(l => [l])
      }
    };
  }

  formatGrantsForEntity(entity) {
    const lines = [];
    if (entity.kind === 'user') {
      lines.push(`GRANT USAGE ON *.* TO ${entity.label}${entity.ref.requireSSL ? ' REQUIRE SSL' : ''}${entity.ref.locked ? ' ACCOUNT LOCK' : ''}`);
    }
    // Agrupar por scope + target + grantOption
    const grouped = new Map();
    for (const g of entity.grants) {
      const targetStr = g.scopeType === 'global'
        ? '*.*'
        : g.scopeType === 'db'
          ? `\`${g.db}\`.*`
          : (g.scopeType === 'procedure' || g.scopeType === 'function')
            ? `${g.scopeType.toUpperCase()} \`${g.db}\`.\`${g.object}\``
            : `\`${g.db}\`.\`${g.object}\``;
      const gk = `${targetStr}|${g.withGrantOption ? '1' : '0'}`;
      if (!grouped.has(gk)) grouped.set(gk, { targetStr, wgo: g.withGrantOption, privs: [] });
      grouped.get(gk).privs.push(g.columns ? `${g.priv} (${g.columns.join(', ')})` : g.priv);
    }
    for (const grp of grouped.values()) {
      const wgoStr = grp.wgo ? ' WITH GRANT OPTION' : '';
      lines.push(`GRANT ${grp.privs.join(', ')} ON ${grp.targetStr} TO ${entity.label}${wgoStr}`);
    }
    if (entity.kind === 'user') {
      for (const [rName, meta] of entity.ref.roles.entries()) {
        lines.push(`GRANT '${rName}' TO ${entity.label}${meta.adminOption ? ' WITH ADMIN OPTION' : ''}`);
      }
      if (entity.ref.defaultRole) {
        lines.push(`SET DEFAULT ROLE ${entity.ref.defaultRole === 'ALL' ? 'ALL' : `'${entity.ref.defaultRole}'`} FOR ${entity.label}`);
      }
    }
    if (!lines.length) lines.push(`-- Sin privilegios directos asignados a ${entity.label}`);
    return lines;
  }

  _execShowDatabases() {
    const dbs = Object.keys(this.databases).sort();
    return {
      type: 'query',
      message: `${dbs.length} base(s) de datos en el servidor.`,
      resultSet: { columns: ['Database'], rows: dbs.map(d => [d]) }
    };
  }

  _execShowTables(s) {
    const m = s.match(/^SHOW\s+TABLES(?:\s+(?:FROM|IN)\s+`?([A-Za-z0-9_]+)`?)?$/i);
    const db = (m && m[1] ? m[1] : this.currentDb).toLowerCase();
    if (!this.databases[db]) throw new Error(`ERROR 1049: Unknown database '${db}'`);
    const tbls = Object.keys(this.databases[db].tables || {});
    const views = Array.from(this.views.values()).filter(v => v.db === db).map(v => `${v.name} (VIEW)`);
    const all = [...tbls, ...views];
    return {
      type: 'query',
      message: `${all.length} tabla(s)/vista(s) en '${db}'.`,
      resultSet: { columns: [`Tables_in_${db}`], rows: all.map(t => [t]) }
    };
  }

  _execSelect(s) {
    // 1) Funciones de sesión sin FROM: SELECT USER(), CURRENT_USER(), CURRENT_ROLE()
    if (!/\bFROM\b/i.test(s)) {
      const exprs = splitCommaTopLevel(s.replace(/^SELECT\s+/i, ''));
      const cols = [];
      const row = [];
      for (const ex of exprs) {
        const up = ex.trim().toUpperCase();
        if (up === 'USER()' || up === 'CURRENT_USER()') {
          cols.push(ex.trim());
          row.push(accountKey(this.session.user, this.session.host));
        } else if (up === 'CURRENT_ROLE()') {
          cols.push('CURRENT_ROLE()');
          const active = Array.from(this.session.activeRoles);
          row.push(active.length ? active.join(', ') : 'NULL');
        } else {
          cols.push(ex.trim());
          row.push(ex.trim());
        }
      }
      return {
        type: 'query',
        message: '1 fila devuelta.',
        resultSet: { columns: cols, rows: [row] }
      };
    }

    // 2) Consultas de auditoría a tablas del sistema
    const m = s.match(/^SELECT\s+([\s\S]+?)\s+FROM\s+([`A-Za-z0-9_.]+)(?:\s+WHERE\s+([\s\S]+))?$/i);
    if (!m) throw new Error('ERROR 1064: Consulta SELECT de diagnóstico no soportada.');

    const colsRaw = m[1].trim();
    const tbl = m[2].replace(/`/g, '').toLowerCase();
    const whereRaw = (m[3] || '').trim();

    let allColumns = [];
    let dataRows = [];

    if (tbl === 'mysql.user' || tbl === 'mysql.users') {
      allColumns = ['User', 'Host', 'plugin', 'account_locked', 'password_expired', 'ssl_type', 'Super_priv', 'File_priv', 'Grant_priv', 'Shutdown_priv', 'Reload_priv', 'Process_priv'];
      for (const u of this.users.values()) {
        const hasGlobal = (p) => u.grants.some(g => g.scopeType === 'global' && g.priv === p);
        const hasAnyGrantOpt = u.grants.some(g => g.withGrantOption);
        dataRows.push({
          User: u.user,
          Host: u.host,
          plugin: u.plugin,
          account_locked: u.locked ? 'Y' : 'N',
          password_expired: u.passwordExpired ? 'Y' : 'N',
          ssl_type: u.requireSSL ? 'ANY' : '',
          Super_priv: hasGlobal('SUPER') ? 'Y' : 'N',
          File_priv: hasGlobal('FILE') ? 'Y' : 'N',
          Grant_priv: hasAnyGrantOpt ? 'Y' : 'N',
          Shutdown_priv: hasGlobal('SHUTDOWN') ? 'Y' : 'N',
          Reload_priv: hasGlobal('RELOAD') ? 'Y' : 'N',
          Process_priv: hasGlobal('PROCESS') ? 'Y' : 'N'
        });
      }
    } else if (tbl === 'mysql.db') {
      allColumns = ['Host', 'Db', 'User', 'Privileges', 'Grant_priv'];
      for (const u of this.users.values()) {
        const dbMap = new Map();
        u.grants.filter(g => g.scopeType === 'db').forEach(g => {
          if (!dbMap.has(g.db)) dbMap.set(g.db, { privs: [], grantOpt: false });
          dbMap.get(g.db).privs.push(g.priv);
          if (g.withGrantOption) dbMap.get(g.db).grantOpt = true;
        });
        for (const [dbName, info] of dbMap.entries()) {
          dataRows.push({
            Host: u.host,
            Db: dbName,
            User: u.user,
            Privileges: info.privs.join(', '),
            Grant_priv: info.grantOpt ? 'Y' : 'N'
          });
        }
      }
    } else if (tbl === 'mysql.tables_priv') {
      allColumns = ['Host', 'Db', 'User', 'Table_name', 'Table_priv'];
      for (const u of this.users.values()) {
        const tMap = new Map();
        u.grants.filter(g => g.scopeType === 'table' || g.scopeType === 'column').forEach(g => {
          const k = `${g.db}.${g.object}`;
          if (!tMap.has(k)) tMap.set(k, { db: g.db, obj: g.object, privs: [] });
          tMap.get(k).privs.push(g.columns ? `${g.priv}(${g.columns.join(',')})` : g.priv);
        });
        for (const info of tMap.values()) {
          dataRows.push({ Host: u.host, Db: info.db, User: u.user, Table_name: info.obj, Table_priv: info.privs.join(', ') });
        }
      }
    } else if (tbl === 'information_schema.views') {
      allColumns = ['TABLE_SCHEMA', 'TABLE_NAME', 'VIEW_DEFINITION', 'CHECK_OPTION', 'SECURITY_TYPE'];
      for (const v of this.views.values()) {
        dataRows.push({
          TABLE_SCHEMA: v.db,
          TABLE_NAME: v.name,
          VIEW_DEFINITION: v.sql,
          CHECK_OPTION: v.withCheckOption ? 'CASCADED' : 'NONE',
          SECURITY_TYPE: v.securityType
        });
      }
    } else if (tbl === 'information_schema.applicable_roles') {
      allColumns = ['GRANTEE', 'ROLE_NAME', 'IS_GRANTABLE', 'IS_DEFAULT'];
      for (const u of this.users.values()) {
        for (const [rName, meta] of u.roles.entries()) {
          dataRows.push({
            GRANTEE: formatAccount(u.user, u.host),
            ROLE_NAME: rName,
            IS_GRANTABLE: meta.adminOption ? 'YES' : 'NO',
            IS_DEFAULT: (u.defaultRole === rName || u.defaultRole === 'ALL') ? 'YES' : 'NO'
          });
        }
      }
    } else if (tbl === 'information_schema.enabled_roles') {
      allColumns = ['ROLE_NAME'];
      for (const rName of this.session.activeRoles) {
        dataRows.push({ ROLE_NAME: rName });
      }
    } else if (tbl === 'information_schema.synonyms') {
      allColumns = ['SYNONYM_NAME', 'TARGET_OBJECT', 'IS_PUBLIC'];
      for (const syn of this.synonyms.values()) {
        dataRows.push({ SYNONYM_NAME: syn.name, TARGET_OBJECT: syn.target, IS_PUBLIC: syn.isPublic ? 'YES' : 'NO' });
      }
    } else {
      throw new Error(`Tabla de auditoría '${tbl}' no disponible en este terminal DCL. Prueba con mysql.user, mysql.db, mysql.tables_priv, information_schema.VIEWS, information_schema.APPLICABLE_ROLES o SHOW GRANTS.`);
    }

    // Filtro WHERE simple (soporta col = 'val', col != 'val', AND)
    let filtered = dataRows;
    if (whereRaw) {
      const conds = whereRaw.split(/\s+AND\s+/i);
      filtered = dataRows.filter(row => {
        return conds.every(cond => {
          const eqM = cond.trim().match(/^`?([A-Za-z0-9_]+)`?\s*(=|!=|<>)\s*('(?:\\'|[^'])*'|"(?:\\"|[^"])*"|\S+)$/);
          if (!eqM) return true;
          const colKey = Object.keys(row).find(k => k.toLowerCase() === eqM[1].toLowerCase());
          if (!colKey) return true;
          const op = eqM[2];
          const val = unquote(eqM[3]);
          const actual = String(row[colKey] ?? '');
          return op === '=' ? actual.toLowerCase() === val.toLowerCase() : actual.toLowerCase() !== val.toLowerCase();
        });
      });
    }

    const selectedCols = colsRaw === '*'
      ? allColumns
      : splitCommaTopLevel(colsRaw).map(c => {
          const req = unquote(c).toLowerCase();
          return allColumns.find(ac => ac.toLowerCase() === req) || unquote(c);
        });

    return {
      type: 'query',
      message: `${filtered.length} fila(s) devuelta(s) desde ${tbl}.`,
      resultSet: {
        columns: selectedCols,
        rows: filtered.map(r => selectedCols.map(c => r[c] ?? ''))
      }
    };
  }

  // ───────────────────────────────────────────────────────────────
  // API de inspección para los validadores de retos y el Inspector
  // ───────────────────────────────────────────────────────────────
  getUser(user, host = '%') {
    return this.users.get(accountKey(user, host)) || null;
  }

  hasUser(user, host = '%') {
    return this.users.has(accountKey(user, host));
  }

  getRole(name) {
    return this.roles.get(String(name).toLowerCase()) || null;
  }

  hasRole(name) {
    return this.roles.has(String(name).toLowerCase());
  }

  _entityHasPriv(entity, priv, { scopeType, db = '*', object = '*', columns = null } = {}) {
    if (!entity) return false;
    const targetPriv = priv.toUpperCase();
    const targetDb = db.toLowerCase();
    const targetObj = object.toLowerCase();
    return entity.grants.some(g => {
      if (g.priv !== targetPriv) return false;
      if (scopeType && g.scopeType !== scopeType) return false;
      if (g.db !== targetDb) return false;
      if (g.object !== targetObj) return false;
      if (columns) {
        if (!g.columns) return false;
        const set = new Set(g.columns.map(c => c.toLowerCase()));
        return columns.every(c => set.has(c.toLowerCase())) && set.size === columns.length;
      }
      return true;
    });
  }

  userHasExactPriv(user, host, priv, scopeOpts) {
    return this._entityHasPriv(this.getUser(user, host), priv, scopeOpts);
  }

  userHasAnyPriv(user, host, priv) {
    const u = this.getUser(user, host);
    if (!u) return false;
    return u.grants.some(g => g.priv === priv.toUpperCase());
  }

  roleHasExactPriv(roleName, priv, scopeOpts) {
    return this._entityHasPriv(this.getRole(roleName), priv, scopeOpts);
  }

  roleHasAnyPriv(roleName, priv) {
    const r = this.getRole(roleName);
    if (!r) return false;
    return r.grants.some(g => g.priv === priv.toUpperCase());
  }

  getView(db, name) {
    return this.views.get(`${db.toLowerCase()}.${name.toLowerCase()}`) || null;
  }

  getSynonym(name) {
    return this.synonyms.get(name.toLowerCase()) || null;
  }

  getLiveSnapshot() {
    return {
      currentDb: this.currentDb,
      databases: Object.keys(this.databases),
      tablesByDb: Object.fromEntries(
        Object.entries(this.databases).map(([db, info]) => [db, {
          tables: info.tables || {},
          procedures: info.procedures || [],
          functions: info.functions || []
        }])
      ),
      users: Array.from(this.users.values()).map(u => ({
        account: formatAccount(u.user, u.host),
        user: u.user,
        host: u.host,
        locked: u.locked,
        requireSSL: u.requireSSL,
        passwordExpired: u.passwordExpired,
        defaultRole: u.defaultRole,
        roles: Array.from(u.roles.entries()).map(([name, m]) => ({ name, adminOption: m.adminOption })),
        grantsText: this.formatGrantsForEntity({ kind: 'user', ref: u, grants: u.grants, label: formatAccount(u.user, u.host) })
      })),
      roles: Array.from(this.roles.values()).map(r => ({
        name: r.name,
        grantsText: this.formatGrantsForEntity({ kind: 'role', ref: r, grants: r.grants, label: `'${r.name}'` })
      })),
      views: Array.from(this.views.values()),
      synonyms: Array.from(this.synonyms.values())
    };
  }
}

/**
 * Efectos de sonido 8-bit inspirados en Minecraft usando WebAudio API (cero archivos externos).
 */
export class MineSoundFX {
  constructor() {
    this.muted = false;
    this.ctx = null;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  _beep(freq, dur, type = 'square', gainVal = 0.08, delay = 0, endFreq = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
    gain.gain.setValueAtTime(gainVal, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.01);
  }

  playStep() {
    this._beep(130 + Math.random() * 35, 0.04, 'triangle', 0.03);
  }

  playPickaxeHit() {
    this._beep(260, 0.06, 'square', 0.07, 0, 110);
    this._beep(180, 0.05, 'sawtooth', 0.05, 0.04, 90);
  }

  playBlockBreak() {
    // Crujido de bloque + destello cristalino
    this._beep(220, 0.07, 'square', 0.09, 0, 85);
    this._beep(523.25, 0.09, 'triangle', 0.09, 0.07);
    this._beep(659.25, 0.1, 'triangle', 0.09, 0.14);
    this._beep(783.99, 0.14, 'triangle', 0.1, 0.21);
    this._beep(1046.5, 0.22, 'sine', 0.1, 0.3);
  }

  playPickaxeUpgrade() {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this._beep(n, 0.14, 'square', 0.07, i * 0.08));
  }

  playDamage() {
    // Classic "oof" hit
    this._beep(190, 0.12, 'sawtooth', 0.12, 0, 65);
    this._beep(115, 0.16, 'square', 0.09, 0.05, 45);
  }

  playHeal() {
    this._beep(440, 0.08, 'sine', 0.07, 0);
    this._beep(660, 0.12, 'sine', 0.07, 0.08);
  }

  playError() {
    this._beep(180, 0.1, 'sawtooth', 0.08, 0, 140);
    this._beep(135, 0.16, 'sawtooth', 0.08, 0.11, 100);
  }

  playClick() {
    this._beep(420, 0.035, 'square', 0.04);
  }
}
