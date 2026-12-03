/**
 * minesql/js/challenges.js
 * Campaña ampliada de 75 bloques/retos MariaDB DCL (15 por nivel de material)
 * basados en 2º ASIR Unidad 3 (RA3): Seguridad y Control de Acceso en MariaDB.
 *
 * Incluye 5 Compuertas físicas bloqueadas en el mapa que se abren al picar
 * bloques del nivel correspondiente (y forjar el siguiente pico).
 */

export const GATE_UNLOCK_COUNT = 4;

export const TIERS = [
  {
    id: 1,
    key: 'coal',
    name: 'Carbón',
    biome: 'Bosque de Inicio',
    difficulty: 'Básico',
    xp: 10,
    color: '#94a3b8',
    accent: '#cbd5e1',
    icon: '🪨',
    pickaxeRequired: 1,
    pickaxeName: 'Pico de Madera',
    unlockHint: 'Disponible desde el inicio con tu Pico de Madera.',
    medalId: 'mine_t1',
    topic: 'Usuarios, Hosts y Autenticación'
  },
  {
    id: 2,
    key: 'iron',
    name: 'Hierro',
    biome: 'Cantera de Piedra',
    difficulty: 'Medio-Bajo',
    xp: 14,
    color: '#d6b48e',
    accent: '#fde68a',
    icon: '⛓️',
    pickaxeRequired: 2,
    pickaxeName: 'Pico de Piedra',
    unlockHint: 'Destruye el Bloque Puerta P1 (resolviendo su ejercicio DCL) para forjar el Pico de Piedra y abrir la Cantera.',
    medalId: 'mine_t2',
    topic: 'GRANT, REVOKE y Granularidad'
  },
  {
    id: 3,
    key: 'gold',
    name: 'Oro',
    biome: 'Galería Dorada',
    difficulty: 'Medio',
    xp: 18,
    color: '#facc15',
    accent: '#fef08a',
    icon: '🥇',
    pickaxeRequired: 3,
    pickaxeName: 'Pico de Hierro',
    unlockHint: 'Destruye el Bloque Puerta P2 para forjar el Pico de Hierro y abrir la Galería Dorada.',
    medalId: 'mine_t3',
    topic: 'Roles (RBAC) en MariaDB'
  },
  {
    id: 4,
    key: 'diamond',
    name: 'Diamante',
    biome: 'Cámara de Diamante',
    difficulty: 'Difícil',
    xp: 24,
    color: '#22d3ee',
    accent: '#a5f3fc',
    icon: '💎',
    pickaxeRequired: 4,
    pickaxeName: 'Pico Encantado',
    unlockHint: 'Destruye el Bloque Puerta P3 para forjar el Pico Encantado y abrir la Cámara de Diamante.',
    medalId: 'mine_t4',
    topic: 'Vistas, RLS, Rutinas y Sinónimos'
  },
  {
    id: 5,
    key: 'obsidian',
    name: 'Obsidiana',
    biome: 'Bastión de Obsidiana',
    difficulty: 'Experto',
    xp: 30,
    color: '#a855f7',
    accent: '#e9d5ff',
    icon: '🟣',
    pickaxeRequired: 5,
    pickaxeName: 'Pico de Diamante',
    unlockHint: 'Destruye el Bloque Puerta P4 para forjar el Pico de Diamante y abrir el Bastión de Obsidiana.',
    medalId: 'mine_all',
    topic: 'Vulnerabilidades, Auditoría y Bastionado'
  }
];

export const PICKAXES = [
  { level: 1, name: 'Pico de Madera', short: 'Madera', color: '#b47b44', requiredGateId: null, icon: '🪵' },
  { level: 2, name: 'Pico de Piedra', short: 'Piedra', color: '#9ca3af', requiredGateId: 76, icon: '🪨' },
  { level: 3, name: 'Pico de Hierro', short: 'Hierro', color: '#e2e8f0', requiredGateId: 77, icon: '⛓️' },
  { level: 4, name: 'Pico Encantado', short: 'Encantado', color: '#facc15', requiredGateId: 78, icon: '✨' },
  { level: 5, name: 'Pico de Diamante', short: 'Diamante', color: '#22d3ee', requiredGateId: 79, icon: '💎' }
];

/** Compuertas cerradas con bloques destructibles: cada puerta se destruye resolviendo su ejercicio DCL (P1-P5) */
export const MAP_GATES = [
  {
    id: 'gate_iron',
    challengeId: 76,
    code: 'P1',
    name: 'Puerta de la Cantera (Hierro)',
    reqTier: 1,
    color: '#d6b48e',
    tiles: [[14, 6], [14, 7]]
  },
  {
    id: 'gate_gold',
    challengeId: 77,
    code: 'P2',
    name: 'Puerta de la Galería Dorada (Oro)',
    reqTier: 2,
    color: '#facc15',
    tiles: [[28, 6], [28, 7]]
  },
  {
    id: 'gate_diamond',
    challengeId: 78,
    code: 'P3',
    name: 'Puerta de la Cámara de Diamante',
    reqTier: 3,
    color: '#22d3ee',
    tiles: [[35, 17], [36, 17]]
  },
  {
    id: 'gate_obsidian',
    challengeId: 79,
    code: 'P4',
    name: 'Puerta del Bastión de Obsidiana',
    reqTier: 4,
    color: '#a855f7',
    tiles: [[16, 22], [16, 23]]
  },
  {
    id: 'gate_boss',
    challengeId: 80,
    code: 'P5',
    name: 'Sello del Altar Final (B15)',
    reqTier: 5,
    color: '#f43f5e',
    tiles: [[6, 26], [6, 27]]
  }
];

export const MINE_TIER_XP = { 1: 10, 2: 14, 3: 18, 4: 24, 5: 30 };

export function getChallengeXp(challenge) {
  if (!challenge) return 10;
  if (typeof challenge.xp === 'number') return challenge.xp;
  return MINE_TIER_XP[challenge.tier] || 10;
}

export function countMinedInTier(minedIds, tierId) {
  const set = new Set((minedIds || []).map(Number));
  return CHALLENGES.filter(c => !c.isGate && c.tier === Number(tierId) && set.has(c.id)).length;
}

export function isGateOpen(gate, minedIds, teacherMode = false) {
  if (teacherMode) return true;
  const set = new Set((minedIds || []).map(Number));
  return set.has(gate.challengeId);
}

export function computePickaxeLevel(minedIds, teacherMode = false) {
  if (teacherMode) return 5;
  const set = new Set((minedIds || []).map(Number));
  let level = 1;
  // Destruir el Bloque Puerta de la zona forja automáticamente el siguiente pico
  if (set.has(76) || countMinedInTier(minedIds, 1) >= GATE_UNLOCK_COUNT) level = Math.max(level, 2);
  if (set.has(77) || countMinedInTier(minedIds, 2) >= GATE_UNLOCK_COUNT) level = Math.max(level, 3);
  if (set.has(78) || countMinedInTier(minedIds, 3) >= GATE_UNLOCK_COUNT) level = Math.max(level, 4);
  if (set.has(79) || countMinedInTier(minedIds, 4) >= GATE_UNLOCK_COUNT) level = Math.max(level, 5);
  return level;
}

export function getTierById(tierId) {
  return TIERS.find(t => t.id === Number(tierId)) || TIERS[0];
}

const ROOT_USER = { user: 'root', host: 'localhost', allGlobal: true, withGrantOption: true };

export const CHALLENGES = [
  // =====================================================================
  // TIER 1: CARBÓN (15 retos · Usuarios, Hosts y Autenticación · +1 XP)
  // Zona 1: Bosque de Inicio (x: 1..13, y: 1..16)
  // =====================================================================
  {
    id: 1, code: 'C1', tier: 1, type: 'USUARIOS', tileX: 6, tileY: 2,
    title: 'Primera Cuenta Local',
    concepts: ['CREATE USER', '@localhost', 'IDENTIFIED BY'],
    narrative: 'El script nocturno de copias de seguridad del restaurante El Arepazo necesita su propia cuenta en MariaDB. Por seguridad, solo debe poder conectarse desde la propia máquina del servidor.',
    objective: "Crea la cuenta de usuario <code>'backup'@'localhost'</code> con la contraseña <code>'Backup2026!'</code>.",
    initialState: {},
    hints: [
      "En MariaDB una cuenta se identifica siempre como 'usuario'@'host'. Para acceso exclusivo local usa 'localhost'.",
      "Usa: CREATE USER 'usuario'@'host' IDENTIFIED BY 'contraseña';",
      "Solución: CREATE USER 'backup'@'localhost' IDENTIFIED BY 'Backup2026!';"
    ],
    solutionSql: "CREATE USER 'backup'@'localhost' IDENTIFIED BY 'Backup2026!';",
    validate(engine) {
      const u = engine.getUser('backup', 'localhost');
      if (!u) {
        if (engine.hasUser('backup', '%')) return { passed: false, feedback: "Has creado 'backup'@'%', pero el enunciado exige conexiones SOLO locales ('localhost')." };
        return { passed: false, feedback: "Aún no existe el usuario 'backup'@'localhost'." };
      }
      if (u.password !== 'Backup2026!') return { passed: false, feedback: "La contraseña de 'backup'@'localhost' debe ser exactamente 'Backup2026!'." };
      return { passed: true, feedback: "¡Carbón picado! Cuenta local 'backup'@'localhost' creada correctamente." };
    }
  },
  {
    id: 2, code: 'C2', tier: 1, type: 'USUARIOS', tileX: 9, tileY: 2,
    title: 'Acceso por Subred Privada',
    concepts: ['CREATE USER', 'Subred 192.168.1.%'],
    narrative: 'Los servidores web de El Arepazo operan en la red privada 192.168.1.0/24. Abrir el host a \'%\' sería innecesariamente peligroso.',
    objective: "Crea el usuario <code>'app_web'@'192.168.1.%'</code> con contraseña <code>'Arepazo#2026'</code>.",
    initialState: {},
    hints: [
      "MariaDB permite comodines de subred en el host: '192.168.1.%'.",
      "Estructura: CREATE USER 'app_web'@'192.168.1.%' IDENTIFIED BY '...';",
      "Solución: CREATE USER 'app_web'@'192.168.1.%' IDENTIFIED BY 'Arepazo#2026';"
    ],
    solutionSql: "CREATE USER 'app_web'@'192.168.1.%' IDENTIFIED BY 'Arepazo#2026';",
    validate(engine) {
      const u = engine.getUser('app_web', '192.168.1.%');
      if (!u) {
        if (engine.hasUser('app_web', '%')) return { passed: false, feedback: "¡Cuidado! 'app_web'@'%' abre acceso a todo Internet. Restríngelo a '192.168.1.%'." };
        return { passed: false, feedback: "No se encuentra el usuario 'app_web'@'192.168.1.%'." };
      }
      if (u.password !== 'Arepazo#2026') return { passed: false, feedback: "La contraseña debe ser 'Arepazo#2026'." };
      return { passed: true, feedback: "¡Bloque picado! Conexión acotada a la subred corporativa 192.168.1.%." };
    }
  },
  {
    id: 3, code: 'C3', tier: 1, type: 'USUARIOS', tileX: 12, tileY: 2,
    title: 'Rotación y Caducidad de Clave',
    concepts: ['ALTER USER', 'IDENTIFIED BY', 'PASSWORD EXPIRE'],
    narrative: 'Alguien dejó la contraseña de camarero1 apuntada en un post-it junto al TPV. Debemos rotarla inmediatamente y obligarle a cambiarla en su próximo inicio de sesión.',
    objective: "Modifica <code>'camarero1'@'%'</code> para cambiar su contraseña a <code>'ClaveNueva99!'</code> y activar <code>PASSWORD EXPIRE</code>.",
    initialState: { users: [ROOT_USER, { user: 'camarero1', host: '%', password: '1234password' }] },
    hints: [
      "Usa ALTER USER sobre la cuenta existente 'camarero1'@'%'.",
      "Puedes poner IDENTIFIED BY 'ClaveNueva99!' y PASSWORD EXPIRE en una misma sentencia o en dos.",
      "Solución: ALTER USER 'camarero1'@'%' IDENTIFIED BY 'ClaveNueva99!' PASSWORD EXPIRE;"
    ],
    solutionSql: "ALTER USER 'camarero1'@'%' IDENTIFIED BY 'ClaveNueva99!' PASSWORD EXPIRE;",
    validate(engine) {
      const u = engine.getUser('camarero1', '%');
      if (!u) return { passed: false, feedback: "No elimines 'camarero1'@'%', modifícala con ALTER USER." };
      if (u.password !== 'ClaveNueva99!') return { passed: false, feedback: "Falta cambiar la contraseña a 'ClaveNueva99!'." };
      if (!u.passwordExpired) return { passed: false, feedback: "Falta forzar la caducidad con PASSWORD EXPIRE." };
      return { passed: true, feedback: "¡Excelente! Clave rotada y caducada para el próximo login." };
    }
  },
  {
    id: 4, code: 'C4', tier: 1, type: 'USUARIOS', tileX: 8, tileY: 4,
    title: 'Baja Definitiva de Empleado',
    concepts: ['DROP USER'],
    narrative: 'El becario del trimestre pasado ya terminó sus prácticas, pero su cuenta sigue activa en MariaDB. Las cuentas huérfanas son un vector clásico de intrusión.',
    objective: "Elimina definitivamente la cuenta <code>'becario_antiguo'@'%'</code> del servidor.",
    initialState: {
      users: [
        ROOT_USER,
        { user: 'becario_antiguo', host: '%', password: 'old', grants: [{ priv: 'SELECT', scopeType: 'db', db: 'arepazo', object: '*' }] },
        { user: 'camarero1', host: '%', password: 'ok' }
      ]
    },
    hints: [
      "Para eliminar una cuenta en MariaDB no se usa DELETE, sino DROP USER.",
      "Especifica usuario y host: 'becario_antiguo'@'%'.",
      "Solución: DROP USER IF EXISTS 'becario_antiguo'@'%';"
    ],
    solutionSql: "DROP USER IF EXISTS 'becario_antiguo'@'%';",
    validate(engine) {
      if (engine.hasUser('becario_antiguo', '%')) return { passed: false, feedback: "La cuenta 'becario_antiguo'@'%' todavía existe en mysql.user." };
      if (!engine.hasUser('camarero1', '%')) return { passed: false, feedback: "Has borrado también a 'camarero1'@'%'. Reinicia y elimina solo al becario." };
      return { passed: true, feedback: "¡Cuenta eliminada! Menos superficie de ataque en el servidor." };
    }
  },
  {
    id: 5, code: 'C5', tier: 1, type: 'VULNERABILIDAD', tileX: 11, tileY: 4,
    title: 'Caza al Usuario Anónimo',
    concepts: ['Auditoría mysql.user', 'Usuario anónimo', 'DROP USER'],
    narrative: '¡Alerta de seguridad! Los logs muestran conexiones locales sin nombre de usuario. Hay una cuenta anónima oculta en mysql.user.',
    objective: "Ejecuta <code>SELECT User, Host FROM mysql.user;</code> para localizar la cuenta con usuario vacío (<code>''</code>) y elimínala con <code>DROP USER</code>.",
    initialState: {
      users: [ROOT_USER, { user: '', host: 'localhost', password: '' }, { user: 'backup', host: 'localhost', password: 'ok' }]
    },
    hints: [
      "Primero audita con: SELECT User, Host FROM mysql.user;",
      "Verás una fila donde User está vacío ('') y Host es 'localhost'.",
      "Solución: DROP USER ''@'localhost';"
    ],
    solutionSql: "DROP USER ''@'localhost';",
    validate(engine) {
      const anon = Array.from(engine.users.values()).find(u => u.user === '');
      if (anon) return { passed: false, feedback: `Todavía existe una cuenta anónima ('${anon.user}'@'${anon.host}').` };
      if (!engine.hasUser('backup', 'localhost') || !engine.hasUser('root', 'localhost')) {
        return { passed: false, feedback: "Has borrado cuentas legítimas. Elimina solo ''@'localhost'." };
      }
      return { passed: true, feedback: "¡Vulnerabilidad parcheada! Cuenta anónima erradicada." };
    }
  },
  {
    id: 6, code: 'C6', tier: 1, type: 'USUARIOS', tileX: 12, tileY: 8,
    title: 'Acceso Restringido por FQDN',
    concepts: ['CREATE USER', 'Host FQDN'],
    narrative: 'El servidor de monitorización corporativo tiene el nombre DNS completo srv-mon.arepazo.es. Restringe la cuenta exactamente a ese dominio.',
    objective: "Crea el usuario <code>'monitor'@'srv-mon.arepazo.es'</code> con contraseña <code>'Monit2026$'</code>.",
    initialState: {},
    hints: [
      "MariaDB acepta un FQDN (Fully Qualified Domain Name) como parte host de la cuenta.",
      "Formato: CREATE USER 'monitor'@'srv-mon.arepazo.es' IDENTIFIED BY '...';",
      "Solución: CREATE USER 'monitor'@'srv-mon.arepazo.es' IDENTIFIED BY 'Monit2026$';"
    ],
    solutionSql: "CREATE USER 'monitor'@'srv-mon.arepazo.es' IDENTIFIED BY 'Monit2026$';",
    validate(engine) {
      const u = engine.getUser('monitor', 'srv-mon.arepazo.es');
      if (!u) return { passed: false, feedback: "Falta crear 'monitor'@'srv-mon.arepazo.es'." };
      if (u.password !== 'Monit2026$') return { passed: false, feedback: "La contraseña debe ser 'Monit2026$'." };
      return { passed: true, feedback: "¡Correcto! Cuenta ligada estrictamente al FQDN de monitorización." };
    }
  },
  {
    id: 7, code: 'C7', tier: 1, type: 'USUARIOS', tileX: 8, tileY: 8,
    title: 'Suspensión Temporal por Baja',
    concepts: ['ALTER USER', 'ACCOUNT LOCK'],
    narrative: 'El repartidor \'repartidor1\'@\'%\' estará de permiso durante un mes. No queremos borrar su cuenta ni sus permisos, solo suspenderla temporalmente.',
    objective: "Bloquea temporalmente la cuenta <code>'repartidor1'@'%'</code> usando <code>ACCOUNT LOCK</code>.",
    initialState: { users: [ROOT_USER, { user: 'repartidor1', host: '%', password: 'ok', locked: false }] },
    hints: [
      "Para suspender sin borrar se usa ALTER USER ... ACCOUNT LOCK;",
      "No utilices DROP USER, la cuenta debe seguir existiendo.",
      "Solución: ALTER USER 'repartidor1'@'%' ACCOUNT LOCK;"
    ],
    solutionSql: "ALTER USER 'repartidor1'@'%' ACCOUNT LOCK;",
    validate(engine) {
      const u = engine.getUser('repartidor1', '%');
      if (!u) return { passed: false, feedback: "No elimines la cuenta 'repartidor1'@'%', solo bloquéala con ACCOUNT LOCK." };
      if (!u.locked) return { passed: false, feedback: "La cuenta 'repartidor1'@'%' sigue desbloqueada." };
      return { passed: true, feedback: "¡Cuenta suspendida temporalmente sin perder su configuración!" };
    }
  },
  {
    id: 8, code: 'C8', tier: 1, type: 'USUARIOS', tileX: 3, tileY: 9,
    title: 'Reactivación de Cuenta Bloqueada',
    concepts: ['ALTER USER', 'ACCOUNT UNLOCK'],
    narrative: 'El cocinero \'cocinero2\'@\'%\' se reincorpora hoy tras sus vacaciones, pero su cuenta sigue bloqueada en MariaDB.',
    objective: "Desbloquea la cuenta <code>'cocinero2'@'%'</code> mediante <code>ACCOUNT UNLOCK</code>.",
    initialState: { users: [ROOT_USER, { user: 'cocinero2', host: '%', password: 'ok', locked: true }] },
    hints: [
      "Puedes comprobar el estado con SELECT User, Host, account_locked FROM mysql.user;",
      "Para rehabilitarla usa ALTER USER 'cocinero2'@'%' ACCOUNT UNLOCK;",
      "Solución: ALTER USER 'cocinero2'@'%' ACCOUNT UNLOCK;"
    ],
    solutionSql: "ALTER USER 'cocinero2'@'%' ACCOUNT UNLOCK;",
    validate(engine) {
      const u = engine.getUser('cocinero2', '%');
      if (!u) return { passed: false, feedback: "No se encuentra la cuenta 'cocinero2'@'%'" };
      if (u.locked) return { passed: false, feedback: "La cuenta sigue en estado account_locked = 'Y'. Usa ACCOUNT UNLOCK." };
      return { passed: true, feedback: "¡Cuenta reactivada! 'cocinero2'@'%' ya puede iniciar sesión." };
    }
  },
  {
    id: 9, code: 'C9', tier: 1, type: 'USUARIOS', tileX: 10, tileY: 10,
    title: 'Cuenta Segura con TLS/SSL',
    concepts: ['CREATE USER', 'REQUIRE SSL', 'Subred 10.0.0.%'],
    narrative: 'La pasarela de pagos se conecta desde la VLAN 10.0.0.% y la normativa PCI obliga a que las credenciales y consultas viajen siempre cifradas.',
    objective: "Crea el usuario <code>'api_pagos'@'10.0.0.%'</code> con contraseña <code>'Pagos#2026'</code> y cifrado obligatorio (<code>REQUIRE SSL</code>).",
    initialState: {},
    hints: [
      "Puedes añadir REQUIRE SSL al final del propio CREATE USER (o en un ALTER USER posterior).",
      "Verifica la subred exacta: '10.0.0.%'.",
      "Solución: CREATE USER 'api_pagos'@'10.0.0.%' IDENTIFIED BY 'Pagos#2026' REQUIRE SSL;"
    ],
    solutionSql: "CREATE USER 'api_pagos'@'10.0.0.%' IDENTIFIED BY 'Pagos#2026' REQUIRE SSL;",
    validate(engine) {
      const u = engine.getUser('api_pagos', '10.0.0.%');
      if (!u) return { passed: false, feedback: "Falta crear 'api_pagos'@'10.0.0.%'." };
      if (u.password !== 'Pagos#2026') return { passed: false, feedback: "La contraseña debe ser 'Pagos#2026'." };
      if (!u.requireSSL) return { passed: false, feedback: "Falta exigir cifrado con REQUIRE SSL." };
      return { passed: true, feedback: "¡Excelente! Cuenta de pagos creada con cifrado TLS/SSL obligatorio." };
    }
  },
  {
    id: 10, code: 'C10', tier: 1, type: 'USUARIOS', tileX: 5, tileY: 11,
    title: 'Mismo Nombre, Distinto Host',
    concepts: ['Tupla usuario@host', 'CREATE USER @localhost'],
    narrative: 'Ya existe \'soporte\'@\'%\' para accesos remotos limitados, pero en MariaDB un mismo nombre con distinto host es una cuenta totalmente independiente.',
    objective: "Manteniendo intacta a <code>'soporte'@'%'</code>, crea una cuenta local independiente <code>'soporte'@'localhost'</code> con contraseña <code>'LocalSop26!'</code>.",
    initialState: { users: [ROOT_USER, { user: 'soporte', host: '%', password: 'remote_pass' }] },
    hints: [
      "En MariaDB 'soporte'@'localhost' y 'soporte'@'%' conviven como dos identidades distintas.",
      "Usa CREATE USER 'soporte'@'localhost' IDENTIFIED BY 'LocalSop26!';",
      "No borres ni modifiques 'soporte'@'%'"
    ],
    solutionSql: "CREATE USER 'soporte'@'localhost' IDENTIFIED BY 'LocalSop26!';",
    validate(engine) {
      if (!engine.hasUser('soporte', '%')) return { passed: false, feedback: "Has eliminado la cuenta remota 'soporte'@'%'. Deben coexistir ambas." };
      const u = engine.getUser('soporte', 'localhost');
      if (!u) return { passed: false, feedback: "Falta crear la cuenta local 'soporte'@'localhost'." };
      if (u.password !== 'LocalSop26!') return { passed: false, feedback: "La contraseña de 'soporte'@'localhost' debe ser 'LocalSop26!'." };
      return { passed: true, feedback: "¡Dominado! Comprendes la diferencia entre 'usuario'@'localhost' y 'usuario'@'%'." };
    }
  },
  {
    id: 11, code: 'C11', tier: 1, type: 'USUARIOS', tileX: 12, tileY: 12,
    title: 'Renombrar Cuenta de Turno',
    concepts: ['RENAME USER'],
    narrative: 'La cuenta temporal \'temp_caja\'@\'localhost\' pasa a ser fija para el turno nocturno y debemos renombrarla sin perder sus permisos.',
    objective: "Renombra <code>'temp_caja'@'localhost'</code> a <code>'cajero_noche'@'localhost'</code> usando <code>RENAME USER</code>.",
    initialState: {
      users: [ROOT_USER, { user: 'temp_caja', host: 'localhost', password: 'ok', grants: [{ priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'pedidos' }] }]
    },
    hints: [
      "RENAME USER conserva automáticamente los privilegios de la cuenta original.",
      "Sintaxis: RENAME USER 'viejo'@'host' TO 'nuevo'@'host';",
      "Solución: RENAME USER 'temp_caja'@'localhost' TO 'cajero_noche'@'localhost';"
    ],
    solutionSql: "RENAME USER 'temp_caja'@'localhost' TO 'cajero_noche'@'localhost';",
    validate(engine) {
      if (engine.hasUser('temp_caja', 'localhost')) return { passed: false, feedback: "Todavía existe 'temp_caja'@'localhost'." };
      const u = engine.getUser('cajero_noche', 'localhost');
      if (!u) return { passed: false, feedback: "No existe la cuenta renombrada 'cajero_noche'@'localhost'." };
      return { passed: true, feedback: "¡Renombrado limpio! Sus privilegios sobre pedidos se mantuvieron intactos." };
    }
  },
  {
    id: 12, code: 'C12', tier: 1, type: 'USUARIOS', tileX: 8, tileY: 13,
    title: 'Limpieza Masiva de Cuentas Test',
    concepts: ['DROP USER múltiple'],
    narrative: 'Tras las pruebas de carga quedaron dos cuentas temporales sin usar: \'test1\'@\'%\' y \'test2\'@\'%\'. Hay que purgar ambas.',
    objective: "Elimina tanto <code>'test1'@'%'</code> como <code>'test2'@'%'</code> sin tocar las cuentas reales.",
    initialState: {
      users: [
        ROOT_USER,
        { user: 'test1', host: '%', password: '123' },
        { user: 'test2', host: '%', password: '123' },
        { user: 'app_web', host: '192.168.1.%', password: 'ok' }
      ]
    },
    hints: [
      "DROP USER admite varias cuentas separadas por comas o dos sentencias DROP USER.",
      "Ejemplo: DROP USER 'test1'@'%', 'test2'@'%';",
      "Deja intacta a 'app_web'@'192.168.1.%'."
    ],
    solutionSql: "DROP USER 'test1'@'%', 'test2'@'%';",
    validate(engine) {
      if (engine.hasUser('test1', '%') || engine.hasUser('test2', '%')) return { passed: false, feedback: "Aún queda alguna cuenta de pruebas ('test1'@'%' o 'test2'@'%')." };
      if (!engine.hasUser('app_web', '192.168.1.%')) return { passed: false, feedback: "No borres 'app_web'@'192.168.1.%'." };
      return { passed: true, feedback: "¡Limpieza completada! Servidor libre de cuentas residuales." };
    }
  },
  {
    id: 13, code: 'C13', tier: 1, type: 'VULNERABILIDAD', tileX: 3, tileY: 14,
    title: 'Auditoría de Cuenta Abierta',
    concepts: ['SELECT mysql.user', 'DROP USER', 'Host %'],
    narrative: 'En una revisión rutinaria detectamos que existe una cuenta de desarrollo expuesta desde cualquier IP (@\'%\') que no debería estar en producción.',
    objective: "Audita <code>SELECT User, Host FROM mysql.user;</code>, identifica la única cuenta expuesta con host <code>'%'</code> y elimínala.",
    initialState: {
      users: [
        ROOT_USER,
        { user: 'backup', host: 'localhost', password: 'ok' },
        { user: 'app_web', host: '192.168.1.%', password: 'ok' },
        { user: 'dev_libre', host: '%', password: 'dev' }
      ]
    },
    hints: [
      "Ejecuta SELECT User, Host FROM mysql.user; para ver todas las cuentas.",
      "La cuenta sospechosa con Host = '%' es 'dev_libre'@'%'.",
      "Solución: DROP USER 'dev_libre'@'%';"
    ],
    solutionSql: "DROP USER 'dev_libre'@'%';",
    validate(engine) {
      if (engine.hasUser('dev_libre', '%')) return { passed: false, feedback: "La cuenta remota 'dev_libre'@'%' sigue activa. Localízala con SELECT User, Host FROM mysql.user; y bórrala." };
      if (!engine.hasUser('app_web', '192.168.1.%') || !engine.hasUser('backup', 'localhost')) {
        return { passed: false, feedback: "Has eliminado cuentas legítimas. Reinicia y borra solo 'dev_libre'@'%'" };
      }
      return { passed: true, feedback: "¡Vulnerabilidad cerrada! Ninguna cuenta innecesaria escucha desde '%'." };
    }
  },
  {
    id: 14, code: 'C14', tier: 1, type: 'USUARIOS', tileX: 6, tileY: 15,
    title: 'Política de Caducidad Obligatoria',
    concepts: ['ALTER USER', 'PASSWORD EXPIRE'],
    narrative: 'La política semestral de seguridad exige que el gerente cambie su contraseña en el próximo acceso, sin que el administrador conozca ni reescriba su clave actual.',
    objective: "Marca como caducada la contraseña de <code>'gerente'@'localhost'</code> mediante <code>PASSWORD EXPIRE</code>.",
    initialState: { users: [ROOT_USER, { user: 'gerente', host: 'localhost', password: 'secret_user_pwd', passwordExpired: false }] },
    hints: [
      "ALTER USER permite caducar una contraseña sin incluir IDENTIFIED BY.",
      "Sintaxis: ALTER USER 'usuario'@'host' PASSWORD EXPIRE;",
      "Solución: ALTER USER 'gerente'@'localhost' PASSWORD EXPIRE;"
    ],
    solutionSql: "ALTER USER 'gerente'@'localhost' PASSWORD EXPIRE;",
    validate(engine) {
      const u = engine.getUser('gerente', 'localhost');
      if (!u) return { passed: false, feedback: "No se encuentra 'gerente'@'localhost'." };
      if (!u.passwordExpired) return { passed: false, feedback: "Aún falta marcar PASSWORD EXPIRE para 'gerente'@'localhost'." };
      return { passed: true, feedback: "¡Política aplicada! MariaDB obligará a 'gerente'@'localhost' a cambiar su clave al entrar." };
    }
  },
  {
    id: 15, code: 'C15', tier: 1, type: 'VULNERABILIDAD', tileX: 11, tileY: 15,
    title: 'Doble Fuga de Cuentas Anónimas',
    concepts: ['Auditoría mysql.user', 'DROP USER anónimos'],
    narrative: 'Un servidor clonado trae DOS cuentas anónimas activas (una local y otra remota). Ningún usuario anónimo puede sobrevivir en producción.',
    objective: "Inspecciona <code>mysql.user</code> y elimina <strong>todas</strong> las cuentas con <code>User = ''</code> (tanto <code>''@'localhost'</code> como <code>''@'%'</code>).",
    initialState: {
      users: [
        ROOT_USER,
        { user: '', host: 'localhost', password: '' },
        { user: '', host: '%', password: '' },
        { user: 'caja', host: '192.168.1.%', password: 'ok' }
      ]
    },
    hints: [
      "Ejecuta SELECT User, Host FROM mysql.user; para localizar ambos hosts con User vacío.",
      "Elimina ambos: DROP USER ''@'localhost', ''@'%';",
      "Mantén intactas a 'root'@'localhost' y 'caja'@'192.168.1.%'."
    ],
    solutionSql: "DROP USER ''@'localhost', ''@'%';",
    validate(engine) {
      const anons = Array.from(engine.users.values()).filter(u => u.user === '');
      if (anons.length > 0) return { passed: false, feedback: `Todavía queda(n) ${anons.length} cuenta(s) anónima(s) en mysql.user.` };
      if (!engine.hasUser('caja', '192.168.1.%')) return { passed: false, feedback: "No elimines la cuenta 'caja'@'192.168.1.%'." };
      return { passed: true, feedback: "¡Bosque de Carbón blindado! Cero cuentas anónimas en el servidor." };
    }
  },

  // =====================================================================
  // TIER 2: HIERRO (15 retos · GRANT, REVOKE y Granularidad · +2 XP)
  // Zona 2: Cantera de Piedra (x: 15..27, y: 1..16)
  // =====================================================================
  {
    id: 16, code: 'H1', tier: 2, type: 'PRIVILEGIOS', tileX: 16, tileY: 2,
    title: 'Filosofía "Ser Rancios"',
    concepts: ['GRANT SELECT', 'Mínimo Privilegio', 'Nivel Tabla'],
    narrative: 'La pantalla digital de la entrada de El Arepazo usa la cuenta \'consulta_menu\'@\'%\' únicamente para mostrar la carta. ¡Recuerda ser rancio con los permisos!',
    objective: "Otorga <strong>únicamente</strong> el privilegio <code>SELECT</code> sobre la tabla <code>arepazo.menu</code> a <code>'consulta_menu'@'%'</code>.",
    initialState: { users: [ROOT_USER, { user: 'consulta_menu', host: '%', password: 'ok' }] },
    hints: [
      "La granularidad de tabla usa: ON nombre_bd.nombre_tabla.",
      "No concedas ALL PRIVILEGES ni arepazo.*, solo SELECT en arepazo.menu.",
      "Solución: GRANT SELECT ON arepazo.menu TO 'consulta_menu'@'%';"
    ],
    solutionSql: "GRANT SELECT ON arepazo.menu TO 'consulta_menu'@'%';",
    validate(engine) {
      const u = engine.getUser('consulta_menu', '%');
      if (!u) return { passed: false, feedback: "No existe 'consulta_menu'@'%'" };
      if (!engine.userHasExactPriv('consulta_menu', '%', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'menu' })) {
        return { passed: false, feedback: "Falta otorgar SELECT exactamente sobre arepazo.menu (nivel tabla)." };
      }
      if (u.grants.length > 1) return { passed: false, feedback: "¡Te has pasado regalando permisos! Debe tener SOLO SELECT sobre arepazo.menu." };
      return { passed: true, feedback: "¡Hierro minado! Mínimo privilegio aplicado con precisión." };
    }
  },
  {
    id: 17, code: 'H2', tier: 2, type: 'PRIVILEGIOS', tileX: 20, tileY: 2,
    title: 'Permisos DML sin Destrucción',
    concepts: ['GRANT SELECT, INSERT, UPDATE', 'Sin DELETE ni DROP'],
    narrative: 'El terminal de caja (\'caja\'@\'192.168.1.%\') consulta, registra y actualiza pedidos, pero por auditoría contable jamás debe borrar registros ni tablas.',
    objective: "Concede <code>SELECT</code>, <code>INSERT</code> y <code>UPDATE</code> sobre <code>arepazo.pedidos</code> a <code>'caja'@'192.168.1.%'</code> (sin <code>DELETE</code> ni <code>DROP</code>).",
    initialState: { users: [ROOT_USER, { user: 'caja', host: '192.168.1.%', password: 'ok' }] },
    hints: [
      "Lista los tres privilegios separados por comas en el GRANT.",
      "Sintaxis: GRANT SELECT, INSERT, UPDATE ON arepazo.pedidos TO 'caja'@'192.168.1.%';",
      "No incluyas DELETE ni ALL PRIVILEGES."
    ],
    solutionSql: "GRANT SELECT, INSERT, UPDATE ON arepazo.pedidos TO 'caja'@'192.168.1.%';",
    validate(engine) {
      const u = engine.getUser('caja', '192.168.1.%');
      if (!u) return { passed: false, feedback: "Cuenta 'caja'@'192.168.1.%' no encontrada." };
      for (const p of ['SELECT', 'INSERT', 'UPDATE']) {
        if (!engine.userHasExactPriv('caja', '192.168.1.%', p, { scopeType: 'table', db: 'arepazo', object: 'pedidos' })) {
          return { passed: false, feedback: `Falta conceder ${p} sobre arepazo.pedidos.` };
        }
      }
      if (engine.userHasAnyPriv('caja', '192.168.1.%', 'DELETE') || engine.userHasAnyPriv('caja', '192.168.1.%', 'DROP') || u.grants.length > 3) {
        return { passed: false, feedback: "Deja únicamente SELECT, INSERT y UPDATE sobre arepazo.pedidos." };
      }
      return { passed: true, feedback: "¡Genial! La caja opera pedidos sin riesgo de borrados." };
    }
  },
  {
    id: 18, code: 'H3', tier: 2, type: 'GRANULARIDAD', tileX: 25, tileY: 2,
    title: 'Granularidad por Columna',
    concepts: ['GRANT SELECT (col1, col2)', 'Privacidad de datos'],
    narrative: 'Recepción necesita consultar el directorio de empleados de arepazo.empleados, pero los campos dni y salario son confidenciales.',
    objective: "Otorga <code>SELECT</code> únicamente sobre las columnas <code>(id, nombre, email)</code> de <code>arepazo.empleados</code> a <code>'recepcion'@'localhost'</code>.",
    initialState: { users: [ROOT_USER, { user: 'recepcion', host: 'localhost', password: 'ok' }] },
    hints: [
      "Restringe SELECT a columnas entre paréntesis: GRANT SELECT (c1, c2, c3) ON bd.tabla TO ...;",
      "Columnas exactas: (id, nombre, email).",
      "Solución: GRANT SELECT (id, nombre, email) ON arepazo.empleados TO 'recepcion'@'localhost';"
    ],
    solutionSql: "GRANT SELECT (id, nombre, email) ON arepazo.empleados TO 'recepcion'@'localhost';",
    validate(engine) {
      if (engine.userHasExactPriv('recepcion', 'localhost', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'empleados' })) {
        return { passed: false, feedback: "Has dado SELECT sobre TODA la tabla (exponiendo dni y salario). Restríngelo a (id, nombre, email)." };
      }
      const ok = engine.userHasExactPriv('recepcion', 'localhost', 'SELECT', {
        scopeType: 'column', db: 'arepazo', object: 'empleados', columns: ['id', 'nombre', 'email']
      });
      if (!ok) return { passed: false, feedback: "Concede SELECT exactamente sobre (id, nombre, email) de arepazo.empleados." };
      return { passed: true, feedback: "¡Hierro extraído! Granularidad a nivel de columna dominada." };
    }
  },
  {
    id: 19, code: 'H4', tier: 2, type: 'VULNERABILIDAD', tileX: 18, tileY: 5,
    title: 'Revocar DELETE y DROP',
    concepts: ['SHOW GRANTS', 'REVOKE DELETE, DROP'],
    narrative: 'Alguien configuró a \'aprendiz\'@\'%\' con privilegios excesivos sobre arepazo.pedidos, incluyendo DELETE y DROP.',
    objective: "Revisa los permisos de <code>'aprendiz'@'%'</code> y revoca <code>DELETE</code> y <code>DROP</code> sobre <code>arepazo.pedidos</code>, manteniendo <code>SELECT</code> e <code>INSERT</code>.",
    initialState: {
      users: [
        ROOT_USER,
        {
          user: 'aprendiz', host: '%', password: 'ok',
          grants: [
            { priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'pedidos' },
            { priv: 'INSERT', scopeType: 'table', db: 'arepazo', object: 'pedidos' },
            { priv: 'DELETE', scopeType: 'table', db: 'arepazo', object: 'pedidos' },
            { priv: 'DROP', scopeType: 'table', db: 'arepazo', object: 'pedidos' }
          ]
        }
      ]
    },
    hints: [
      "Comprueba sus permisos con: SHOW GRANTS FOR 'aprendiz'@'%';",
      "En REVOKE se usa FROM (no TO): REVOKE DELETE, DROP ON arepazo.pedidos FROM 'aprendiz'@'%';",
      "Conserva SELECT e INSERT."
    ],
    solutionSql: "REVOKE DELETE, DROP ON arepazo.pedidos FROM 'aprendiz'@'%';",
    validate(engine) {
      if (engine.userHasAnyPriv('aprendiz', '%', 'DELETE') || engine.userHasAnyPriv('aprendiz', '%', 'DROP')) {
        return { passed: false, feedback: "'aprendiz'@'%' todavía conserva DELETE o DROP sobre arepazo.pedidos." };
      }
      if (!engine.userHasExactPriv('aprendiz', '%', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'pedidos' }) ||
          !engine.userHasExactPriv('aprendiz', '%', 'INSERT', { scopeType: 'table', db: 'arepazo', object: 'pedidos' })) {
        return { passed: false, feedback: "No le quites SELECT ni INSERT." };
      }
      return { passed: true, feedback: "¡Riesgo neutralizado! Aprendiz acotado a consulta e inserción." };
    }
  },
  {
    id: 20, code: 'H5', tier: 2, type: 'USUARIOS', tileX: 22, tileY: 4,
    title: 'Renombrar y Cifrar con SSL',
    concepts: ['RENAME USER', 'ALTER USER', 'REQUIRE SSL'],
    narrative: 'La cuenta \'admin_old\'@\'192.168.1.%\' usa un nombre obsoleto y viaja sin cifrado TLS.',
    objective: "Renombra <code>'admin_old'@'192.168.1.%'</code> a <code>'admin_tienda'@'192.168.1.%'</code> y exige <code>REQUIRE SSL</code>.",
    initialState: {
      users: [ROOT_USER, { user: 'admin_old', host: '192.168.1.%', password: 'ok', grants: [{ priv: 'SELECT', scopeType: 'db', db: 'arepazo', object: '*' }] }]
    },
    hints: [
      "Primero: RENAME USER 'admin_old'@'192.168.1.%' TO 'admin_tienda'@'192.168.1.%';",
      "Segundo: ALTER USER 'admin_tienda'@'192.168.1.%' REQUIRE SSL;",
      "Puedes lanzar ambas sentencias separadas por ';'."
    ],
    solutionSql: "RENAME USER 'admin_old'@'192.168.1.%' TO 'admin_tienda'@'192.168.1.%';\nALTER USER 'admin_tienda'@'192.168.1.%' REQUIRE SSL;",
    validate(engine) {
      if (engine.hasUser('admin_old', '192.168.1.%')) return { passed: false, feedback: "Aún existe 'admin_old'@'192.168.1.%'." };
      const u = engine.getUser('admin_tienda', '192.168.1.%');
      if (!u) return { passed: false, feedback: "Falta renombrar a 'admin_tienda'@'192.168.1.%'." };
      if (!u.requireSSL) return { passed: false, feedback: "Falta aplicar REQUIRE SSL con ALTER USER." };
      return { passed: true, feedback: "¡Hierro refinado! Cuenta renombrada y cifrada con SSL." };
    }
  },
  {
    id: 21, code: 'H6', tier: 2, type: 'GRANULARIDAD', tileX: 26, tileY: 5,
    title: 'Solo Lectura de Base de Datos',
    concepts: ['GRANT SELECT ON bd.*', 'Nivel Base de Datos'],
    narrative: 'El servidor de Business Intelligence necesita leer todas las tablas de arepazo, pero no debe poder modificar nada ni acceder a otras BDs como tienda.',
    objective: "Concede únicamente <code>SELECT</code> sobre toda la base de datos <code>arepazo.*</code> a <code>'bi_reader'@'192.168.1.%'</code>.",
    initialState: { users: [ROOT_USER, { user: 'bi_reader', host: '192.168.1.%', password: 'ok' }] },
    hints: [
      "La granularidad de base de datos usa: ON nombre_bd.*.",
      "No uses *.* (eso daría acceso global a todas las bases de datos).",
      "Solución: GRANT SELECT ON arepazo.* TO 'bi_reader'@'192.168.1.%';"
    ],
    solutionSql: "GRANT SELECT ON arepazo.* TO 'bi_reader'@'192.168.1.%';",
    validate(engine) {
      const u = engine.getUser('bi_reader', '192.168.1.%');
      if (!engine.userHasExactPriv('bi_reader', '192.168.1.%', 'SELECT', { scopeType: 'db', db: 'arepazo', object: '*' })) {
        return { passed: false, feedback: "Concede SELECT a nivel de base de datos: ON arepazo.*." };
      }
      if (u.grants.length > 1) return { passed: false, feedback: "Deja únicamente SELECT sobre arepazo.*." };
      return { passed: true, feedback: "¡Perfecto! Granularidad a nivel de base de datos aplicada." };
    }
  },
  {
    id: 22, code: 'H7', tier: 2, type: 'GRANULARIDAD', tileX: 16, tileY: 9,
    title: 'UPDATE en una Sola Columna',
    concepts: ['GRANT UPDATE (precio)', 'Granularidad Columna'],
    narrative: 'El responsable de tarifas (\'gestor_precios\'@\'localhost\') solo debe poder consultar arepazo.menu y actualizar exclusivamente la columna precio, sin tocar nombres ni costes internos.',
    objective: "Otorga <code>SELECT</code> sobre <code>arepazo.menu</code> y <code>UPDATE (precio)</code> sobre <code>arepazo.menu</code> a <code>'gestor_precios'@'localhost'</code>.",
    initialState: { users: [ROOT_USER, { user: 'gestor_precios', host: 'localhost', password: 'ok' }] },
    hints: [
      "Puedes combinarlos en una sentencia: GRANT SELECT, UPDATE (precio) ON arepazo.menu TO 'gestor_precios'@'localhost';",
      "No concedas UPDATE sobre toda la tabla sin especificar (precio).",
      "Solución: GRANT SELECT, UPDATE (precio) ON arepazo.menu TO 'gestor_precios'@'localhost';"
    ],
    solutionSql: "GRANT SELECT, UPDATE (precio) ON arepazo.menu TO 'gestor_precios'@'localhost';",
    validate(engine) {
      if (!engine.userHasExactPriv('gestor_precios', 'localhost', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'menu' })) {
        return { passed: false, feedback: "Falta conceder SELECT sobre arepazo.menu." };
      }
      if (engine.userHasExactPriv('gestor_precios', 'localhost', 'UPDATE', { scopeType: 'table', db: 'arepazo', object: 'menu' })) {
        return { passed: false, feedback: "Has dado UPDATE sobre TODA la tabla. Restríngelo a UPDATE (precio)." };
      }
      if (!engine.userHasExactPriv('gestor_precios', 'localhost', 'UPDATE', { scopeType: 'column', db: 'arepazo', object: 'menu', columns: ['precio'] })) {
        return { passed: false, feedback: "Falta conceder UPDATE (precio) sobre arepazo.menu." };
      }
      return { passed: true, feedback: "¡Precisión total! Solo la columna precio es modificable." };
    }
  },
  {
    id: 23, code: 'H8', tier: 2, type: 'PRIVILEGIOS', tileX: 20, tileY: 8,
    title: 'Monitorización Global (PROCESS)',
    concepts: ['PROCESS', 'SHOW DATABASES', 'Nivel Global *.*'],
    narrative: 'El agente local de monitorización necesita listar las bases de datos del servidor y consultar SHOW PROCESSLIST, pero sin tocar datos ni apagar el motor.',
    objective: "Concede <code>PROCESS</code> y <code>SHOW DATABASES</code> a nivel global (<code>*.*</code>) a <code>'monitor'@'localhost'</code>.",
    initialState: { users: [ROOT_USER, { user: 'monitor', host: 'localhost', password: 'ok' }] },
    hints: [
      "Los privilegios administrativos como PROCESS y SHOW DATABASES se otorgan a nivel global: ON *.*.",
      "No concedas SUPER, SHUTDOWN ni ALL PRIVILEGES.",
      "Solución: GRANT PROCESS, SHOW DATABASES ON *.* TO 'monitor'@'localhost';"
    ],
    solutionSql: "GRANT PROCESS, SHOW DATABASES ON *.* TO 'monitor'@'localhost';",
    validate(engine) {
      const u = engine.getUser('monitor', 'localhost');
      if (!engine.userHasExactPriv('monitor', 'localhost', 'PROCESS', { scopeType: 'global', db: '*', object: '*' }) ||
          !engine.userHasExactPriv('monitor', 'localhost', 'SHOW DATABASES', { scopeType: 'global', db: '*', object: '*' })) {
        return { passed: false, feedback: "Concede PROCESS y SHOW DATABASES ON *.* a 'monitor'@'localhost'." };
      }
      if (u.grants.length > 2) return { passed: false, feedback: "Deja solo PROCESS y SHOW DATABASES, sin permisos extra." };
      return { passed: true, feedback: "¡Monitorización segura habilitada sin permisos peligrosos!" };
    }
  },
  {
    id: 24, code: 'H9', tier: 2, type: 'PRIVILEGIOS', tileX: 24, tileY: 9,
    title: 'Permisos de Backup Consistente',
    concepts: ['SELECT', 'LOCK TABLES', 'RELOAD'],
    narrative: 'Para realizar copias lógicas consistentes con mariadb-dump de la base de datos arepazo, la cuenta local de backup necesita leer y bloquear tablas en arepazo.*, más RELOAD global.',
    objective: "Concede <code>SELECT, LOCK TABLES</code> sobre <code>arepazo.*</code> y <code>RELOAD</code> sobre <code>*.*</code> a <code>'backup'@'localhost'</code>.",
    initialState: { users: [ROOT_USER, { user: 'backup', host: 'localhost', password: 'ok' }] },
    hints: [
      "Son dos sentencias GRANT con diferente granularidad (arepazo.* y *.*).",
      "1) GRANT SELECT, LOCK TABLES ON arepazo.* TO 'backup'@'localhost';",
      "2) GRANT RELOAD ON *.* TO 'backup'@'localhost';"
    ],
    solutionSql: "GRANT SELECT, LOCK TABLES ON arepazo.* TO 'backup'@'localhost';\nGRANT RELOAD ON *.* TO 'backup'@'localhost';",
    validate(engine) {
      if (!engine.userHasExactPriv('backup', 'localhost', 'SELECT', { scopeType: 'db', db: 'arepazo', object: '*' }) ||
          !engine.userHasExactPriv('backup', 'localhost', 'LOCK TABLES', { scopeType: 'db', db: 'arepazo', object: '*' })) {
        return { passed: false, feedback: "Falta conceder SELECT y LOCK TABLES sobre arepazo.*." };
      }
      if (!engine.userHasExactPriv('backup', 'localhost', 'RELOAD', { scopeType: 'global', db: '*', object: '*' })) {
        return { passed: false, feedback: "Falta conceder RELOAD sobre *.* a 'backup'@'localhost'." };
      }
      return { passed: true, feedback: "¡Backup listo! Combinación exacta de permisos DML y administrativos." };
    }
  },
  {
    id: 25, code: 'H10', tier: 2, type: 'PRIVILEGIOS', tileX: 26, tileY: 11,
    title: 'Privilegios DDL Controlados',
    concepts: ['CREATE', 'ALTER', 'INDEX', 'Sin DROP'],
    narrative: 'El desarrollador de la base de datos tienda necesita crear tablas, alterar columnas y añadir índices en tienda.*, pero tiene prohibido destruir tablas con DROP.',
    objective: "Concede <code>CREATE, ALTER, INDEX</code> sobre <code>tienda.*</code> a <code>'dev_tienda'@'192.168.1.%'</code> (sin <code>DROP</code>).",
    initialState: { users: [ROOT_USER, { user: 'dev_tienda', host: '192.168.1.%', password: 'ok' }] },
    hints: [
      "Los privilegios DDL solicitados son CREATE, ALTER e INDEX sobre tienda.*.",
      "Solución: GRANT CREATE, ALTER, INDEX ON tienda.* TO 'dev_tienda'@'192.168.1.%';"
    ],
    solutionSql: "GRANT CREATE, ALTER, INDEX ON tienda.* TO 'dev_tienda'@'192.168.1.%';",
    validate(engine) {
      for (const p of ['CREATE', 'ALTER', 'INDEX']) {
        if (!engine.userHasExactPriv('dev_tienda', '192.168.1.%', p, { scopeType: 'db', db: 'tienda', object: '*' })) {
          return { passed: false, feedback: `Falta conceder ${p} sobre tienda.*.` };
        }
      }
      if (engine.userHasAnyPriv('dev_tienda', '192.168.1.%', 'DROP')) {
        return { passed: false, feedback: "¡Prohibido conceder DROP a 'dev_tienda'@'192.168.1.%'!" };
      }
      return { passed: true, feedback: "¡DDL seguro configurado sobre tienda.*!" };
    }
  },
  {
    id: 26, code: 'H11', tier: 2, type: 'PRIVILEGIOS', tileX: 17, tileY: 12,
    title: 'Distinción DELETE vs DROP',
    concepts: ['SELECT', 'DELETE', 'DELETE vs DROP'],
    narrative: 'El proceso de purga de líneas antiguas necesita leer y borrar FILAS en arepazo.pedidoslinea, pero nunca destruir la estructura de la tabla.',
    objective: "Concede <code>SELECT, DELETE</code> sobre <code>arepazo.pedidoslinea</code> a <code>'limpieza_datos'@'localhost'</code> (sin <code>DROP</code>).",
    initialState: { users: [ROOT_USER, { user: 'limpieza_datos', host: 'localhost', password: 'ok' }] },
    hints: [
      "DELETE borra filas; DROP destruye la estructura de la tabla.",
      "Solución: GRANT SELECT, DELETE ON arepazo.pedidoslinea TO 'limpieza_datos'@'localhost';"
    ],
    solutionSql: "GRANT SELECT, DELETE ON arepazo.pedidoslinea TO 'limpieza_datos'@'localhost';",
    validate(engine) {
      const u = engine.getUser('limpieza_datos', 'localhost');
      if (!engine.userHasExactPriv('limpieza_datos', 'localhost', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'pedidoslinea' }) ||
          !engine.userHasExactPriv('limpieza_datos', 'localhost', 'DELETE', { scopeType: 'table', db: 'arepazo', object: 'pedidoslinea' })) {
        return { passed: false, feedback: "Falta conceder SELECT y DELETE sobre arepazo.pedidoslinea." };
      }
      if (engine.userHasAnyPriv('limpieza_datos', 'localhost', 'DROP') || u.grants.length > 2) {
        return { passed: false, feedback: "Solo debe tener SELECT y DELETE sobre arepazo.pedidoslinea (nunca DROP)." };
      }
      return { passed: true, feedback: "¡Exacto! Distinción entre borrado de filas (DELETE) y estructura (DROP) superada." };
    }
  },
  {
    id: 27, code: 'H12', tier: 2, type: 'VULNERABILIDAD', tileX: 21, tileY: 12,
    title: 'Recorte de Permisos en Catálogo Web',
    concepts: ['SHOW GRANTS', 'REVOKE INSERT, UPDATE, DELETE'],
    narrative: 'La web pública (\'web_catalogo\'@\'%\') solo debe leer el menú, pero alguien le dejó permisos de escritura (INSERT, UPDATE, DELETE) sobre arepazo.menu.',
    objective: "Audita con <code>SHOW GRANTS FOR 'web_catalogo'@'%';</code> y revoca <code>INSERT, UPDATE, DELETE</code> sobre <code>arepazo.menu</code> dejando solo <code>SELECT</code>.",
    initialState: {
      users: [
        ROOT_USER,
        {
          user: 'web_catalogo', host: '%', password: 'ok',
          grants: [
            { priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'menu' },
            { priv: 'INSERT', scopeType: 'table', db: 'arepazo', object: 'menu' },
            { priv: 'UPDATE', scopeType: 'table', db: 'arepazo', object: 'menu' },
            { priv: 'DELETE', scopeType: 'table', db: 'arepazo', object: 'menu' }
          ]
        }
      ]
    },
    hints: [
      "Usa SHOW GRANTS FOR 'web_catalogo'@'%'; para inspeccionar sus permisos.",
      "Solución: REVOKE INSERT, UPDATE, DELETE ON arepazo.menu FROM 'web_catalogo'@'%';"
    ],
    solutionSql: "REVOKE INSERT, UPDATE, DELETE ON arepazo.menu FROM 'web_catalogo'@'%';",
    validate(engine) {
      if (!engine.userHasExactPriv('web_catalogo', '%', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'menu' })) {
        return { passed: false, feedback: "Mantén SELECT sobre arepazo.menu para que la web pueda leer la carta." };
      }
      if (engine.userHasAnyPriv('web_catalogo', '%', 'INSERT') || engine.userHasAnyPriv('web_catalogo', '%', 'UPDATE') || engine.userHasAnyPriv('web_catalogo', '%', 'DELETE')) {
        return { passed: false, feedback: "Todavía conserva permisos de escritura (INSERT, UPDATE o DELETE)." };
      }
      return { passed: true, feedback: "¡Web pública blindada en modo solo lectura!" };
    }
  },
  {
    id: 28, code: 'H13', tier: 2, type: 'PRIVILEGIOS', tileX: 16, tileY: 15,
    title: 'Gestión de Vistas en BD',
    concepts: ['CREATE VIEW', 'SHOW VIEW'],
    narrative: 'El analista local \'analista_vistas\'@\'localhost\' debe poder diseñar e inspeccionar vistas sobre la base de datos arepazo, además de leer sus datos.',
    objective: "Concede <code>SELECT, CREATE VIEW, SHOW VIEW</code> sobre <code>arepazo.*</code> a <code>'analista_vistas'@'localhost'</code>.",
    initialState: { users: [ROOT_USER, { user: 'analista_vistas', host: 'localhost', password: 'ok' }] },
    hints: [
      "Los privilegios DDL para vistas son CREATE VIEW y SHOW VIEW.",
      "Solución: GRANT SELECT, CREATE VIEW, SHOW VIEW ON arepazo.* TO 'analista_vistas'@'localhost';"
    ],
    solutionSql: "GRANT SELECT, CREATE VIEW, SHOW VIEW ON arepazo.* TO 'analista_vistas'@'localhost';",
    validate(engine) {
      for (const p of ['SELECT', 'CREATE VIEW', 'SHOW VIEW']) {
        if (!engine.userHasExactPriv('analista_vistas', 'localhost', p, { scopeType: 'db', db: 'arepazo', object: '*' })) {
          return { passed: false, feedback: `Falta conceder ${p} sobre arepazo.*.` };
        }
      }
      return { passed: true, feedback: "¡Bloque de Hierro picado! Permisos de vistas configurados." };
    }
  },
  {
    id: 29, code: 'H14', tier: 2, type: 'VULNERABILIDAD', tileX: 20, tileY: 15,
    title: 'Retirar Apagado del Servidor',
    concepts: ['REVOKE SHUTDOWN', 'Privilegios Administrativos'],
    narrative: 'El operador de guardia (\'operador\'@\'localhost\') solo necesita vigilar procesos y recargar logs, pero tiene el peligroso privilegio SHUTDOWN que podría tumbar MariaDB.',
    objective: "Revoca <code>SHUTDOWN</code> sobre <code>*.*</code> a <code>'operador'@'localhost'</code>, conservando <code>PROCESS</code> y <code>RELOAD</code>.",
    initialState: {
      users: [
        ROOT_USER,
        {
          user: 'operador', host: 'localhost', password: 'ok',
          grants: [
            { priv: 'PROCESS', scopeType: 'global', db: '*', object: '*' },
            { priv: 'RELOAD', scopeType: 'global', db: '*', object: '*' },
            { priv: 'SHUTDOWN', scopeType: 'global', db: '*', object: '*' }
          ]
        }
      ]
    },
    hints: [
      "SHUTDOWN es un privilegio global (ON *.*).",
      "Solución: REVOKE SHUTDOWN ON *.* FROM 'operador'@'localhost';"
    ],
    solutionSql: "REVOKE SHUTDOWN ON *.* FROM 'operador'@'localhost';",
    validate(engine) {
      if (engine.userHasAnyPriv('operador', 'localhost', 'SHUTDOWN')) {
        return { passed: false, feedback: "'operador'@'localhost' sigue pudiendo apagar el servidor (SHUTDOWN)." };
      }
      if (!engine.userHasExactPriv('operador', 'localhost', 'PROCESS', { scopeType: 'global', db: '*', object: '*' }) ||
          !engine.userHasExactPriv('operador', 'localhost', 'RELOAD', { scopeType: 'global', db: '*', object: '*' })) {
        return { passed: false, feedback: "Mantén PROCESS y RELOAD intactos." };
      }
      return { passed: true, feedback: "¡Disponibilidad protegida! El operador ya no puede apagar MariaDB." };
    }
  },
  {
    id: 30, code: 'H15', tier: 2, type: 'VULNERABILIDAD', tileX: 25, tileY: 15,
    title: 'Desmontar ALL PRIVILEGES en Tabla',
    concepts: ['SHOW GRANTS', 'REVOKE DDL/DELETE'],
    narrative: 'El importador de ingredientes (\'importador\'@\'%\') recibió ALL PRIVILEGES sobre arepazo.ingredientes. Solo debe poder leer, insertar y actualizar stock.',
    objective: "Revoca los privilegios sobrantes sobre <code>arepazo.ingredientes</code> a <code>'importador'@'%'</code> para que conserve únicamente <code>SELECT, INSERT, UPDATE</code> (puedes revocar todos y conceder los 3, o revocar los destructivos).",
    initialState: {
      users: [
        ROOT_USER,
        {
          user: 'importador', host: '%', password: 'ok',
          grants: [{ priv: 'ALL PRIVILEGES', scopeType: 'table', db: 'arepazo', object: 'ingredientes' }]
        }
      ]
    },
    hints: [
      "La forma más limpia y segura es: REVOKE ALL PRIVILEGES ON arepazo.ingredientes FROM 'importador'@'%';",
      "Y a continuación: GRANT SELECT, INSERT, UPDATE ON arepazo.ingredientes TO 'importador'@'%';"
    ],
    solutionSql: "REVOKE ALL PRIVILEGES ON arepazo.ingredientes FROM 'importador'@'%';\nGRANT SELECT, INSERT, UPDATE ON arepazo.ingredientes TO 'importador'@'%';",
    validate(engine) {
      const u = engine.getUser('importador', '%');
      for (const p of ['SELECT', 'INSERT', 'UPDATE']) {
        if (!engine.userHasExactPriv('importador', '%', p, { scopeType: 'table', db: 'arepazo', object: 'ingredientes' })) {
          return { passed: false, feedback: `Falta que 'importador'@'%' conserve ${p} sobre arepazo.ingredientes.` };
        }
      }
      if (u.grants.length > 3) {
        return { passed: false, feedback: "'importador'@'%' todavía conserva privilegios sobrantes (DROP, ALTER, DELETE...). Usa REVOKE ALL PRIVILEGES ON arepazo.ingredientes y luego GRANT solo los 3 necesarios." };
      }
      return { passed: true, feedback: "¡Cantera de Hierro dominada! Mínimo privilegio restaurado." };
    }
  },

  // =====================================================================
  // TIER 3: ORO (15 retos · Modelo RBAC con Roles en MariaDB · +3 XP)
  // Zona 3: Galería Dorada (x: 29..42, y: 1..16)
  // =====================================================================
  {
    id: 31, code: 'O1', tier: 3, type: 'ROLES', tileX: 30, tileY: 2,
    title: 'Crear el Rol Cocineros',
    concepts: ['CREATE ROLE', 'GRANT TO rol', 'RBAC'],
    narrative: 'Práctica Arepazo 1: centralizamos permisos de cocina en un rol en vez de repetirlos en cada empleado.',
    objective: "Crea el rol <code>'rol_cocineros'</code> y concédele <code>SELECT</code> sobre <code>arepazo.menu</code>, <code>arepazo.recetas</code> y <code>arepazo.ingredientes</code>.",
    initialState: {},
    hints: [
      "Primero: CREATE ROLE 'rol_cocineros';",
      "Luego 3 sentencias GRANT SELECT ON arepazo.tabla TO 'rol_cocineros'; (menu, recetas, ingredientes)."
    ],
    solutionSql: "CREATE ROLE 'rol_cocineros';\nGRANT SELECT ON arepazo.menu TO 'rol_cocineros';\nGRANT SELECT ON arepazo.recetas TO 'rol_cocineros';\nGRANT SELECT ON arepazo.ingredientes TO 'rol_cocineros';",
    validate(engine) {
      if (!engine.hasRole('rol_cocineros')) return { passed: false, feedback: "Falta crear 'rol_cocineros'." };
      for (const tbl of ['menu', 'recetas', 'ingredientes']) {
        if (!engine.roleHasExactPriv('rol_cocineros', 'SELECT', { scopeType: 'table', db: 'arepazo', object: tbl })) {
          return { passed: false, feedback: `Falta SELECT sobre arepazo.${tbl} en 'rol_cocineros'.` };
        }
      }
      if (engine.getRole('rol_cocineros').grants.some(g => g.priv !== 'SELECT')) {
        return { passed: false, feedback: "'rol_cocineros' solo debe tener SELECT." };
      }
      return { passed: true, feedback: "¡Oro minado! Rol RBAC de cocina creado limpiamente." };
    }
  },
  {
    id: 32, code: 'O2', tier: 3, type: 'ROLES', tileX: 34, tileY: 2,
    title: 'Rol Camareros y Asignación',
    concepts: ['GRANT TO rol', 'GRANT rol TO usuario'],
    narrative: 'El rol \'rol_camareros\' existe pero está vacío. Configúralo sin borrados y asígnalo a \'lucia\'@\'%\'.',
    objective: "Concede a <code>'rol_camareros'</code>: <code>SELECT</code> en <code>arepazo.menu</code>, y <code>SELECT, INSERT, UPDATE</code> en <code>arepazo.pedidos</code>. Después asigna <code>'rol_camareros'</code> a <code>'lucia'@'%'</code>.",
    initialState: { users: [ROOT_USER, { user: 'lucia', host: '%', password: 'ok' }], roles: [{ name: 'rol_camareros', grants: [] }] },
    hints: [
      "Asigna los privilegios al rol con GRANT ... ON ... TO 'rol_camareros';",
      "Asigna el rol a Lucía sin cláusula ON: GRANT 'rol_camareros' TO 'lucia'@'%';"
    ],
    solutionSql: "GRANT SELECT ON arepazo.menu TO 'rol_camareros';\nGRANT SELECT, INSERT, UPDATE ON arepazo.pedidos TO 'rol_camareros';\nGRANT 'rol_camareros' TO 'lucia'@'%';",
    validate(engine) {
      if (!engine.roleHasExactPriv('rol_camareros', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'menu' })) {
        return { passed: false, feedback: "Falta SELECT en arepazo.menu para 'rol_camareros'." };
      }
      for (const p of ['SELECT', 'INSERT', 'UPDATE']) {
        if (!engine.roleHasExactPriv('rol_camareros', p, { scopeType: 'table', db: 'arepazo', object: 'pedidos' })) {
          return { passed: false, feedback: `Falta ${p} en arepazo.pedidos para 'rol_camareros'.` };
        }
      }
      if (engine.roleHasAnyPriv('rol_camareros', 'DELETE') || engine.roleHasAnyPriv('rol_camareros', 'DROP')) {
        return { passed: false, feedback: "Los camareros no deben tener DELETE ni DROP." };
      }
      if (!engine.getUser('lucia', '%')?.roles.has('rol_camareros')) {
        return { passed: false, feedback: "Falta asignar 'rol_camareros' a 'lucia'@'%'" };
      }
      return { passed: true, feedback: "¡Veta de Oro picada! Rol camareros operativo para Lucía." };
    }
  },
  {
    id: 33, code: 'O3', tier: 3, type: 'ROLES', tileX: 39, tileY: 2,
    title: 'Activación Automática de Rol',
    concepts: ['SET DEFAULT ROLE', 'CURRENT_ROLE()'],
    narrative: 'El cocinero \'carlos\'@\'%\' tiene asignado \'rol_cocineros\', pero al entrar en MariaDB CURRENT_ROLE() devuelve NULL.',
    objective: "Configura <code>'rol_cocineros'</code> como rol por defecto para <code>'carlos'@'%'</code> con <code>SET DEFAULT ROLE</code>.",
    initialState: {
      users: [ROOT_USER, { user: 'carlos', host: '%', password: 'ok', roles: ['rol_cocineros'] }],
      roles: [{ name: 'rol_cocineros', grants: [{ priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'recetas' }] }]
    },
    hints: [
      "Sintaxis en MariaDB: SET DEFAULT ROLE 'nombre_rol' FOR 'usuario'@'host';",
      "Solución: SET DEFAULT ROLE 'rol_cocineros' FOR 'carlos'@'%';"
    ],
    solutionSql: "SET DEFAULT ROLE 'rol_cocineros' FOR 'carlos'@'%';",
    validate(engine) {
      const c = engine.getUser('carlos', '%');
      if (!c || (c.defaultRole !== 'rol_cocineros' && c.defaultRole !== 'ALL')) {
        return { passed: false, feedback: "Falta configurar SET DEFAULT ROLE 'rol_cocineros' FOR 'carlos'@'%';" };
      }
      return { passed: true, feedback: "¡Listo! El rol se activará automáticamente en cada login." };
    }
  },
  {
    id: 34, code: 'O4', tier: 3, type: 'ROLES', tileX: 41, tileY: 4,
    title: 'Delegación y Revocación de Roles',
    concepts: ['WITH ADMIN OPTION', 'REVOKE rol FROM'],
    narrative: 'Marta es la nueva Jefa de Cocina y debe poder asignar \'rol_cocineros\' a otros, mientras que \'ex_cocinero\'@\'%\' dejó cocina.',
    objective: "Asigna <code>'rol_cocineros'</code> a <code>'marta'@'%'</code> con <code>WITH ADMIN OPTION</code> y revoca <code>'rol_cocineros'</code> de <code>'ex_cocinero'@'%'</code>.",
    initialState: {
      users: [ROOT_USER, { user: 'marta', host: '%', password: 'ok' }, { user: 'ex_cocinero', host: '%', password: 'ok', roles: ['rol_cocineros'] }],
      roles: [{ name: 'rol_cocineros', grants: [{ priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'recetas' }] }]
    },
    hints: [
      "Para delegar un rol se añade WITH ADMIN OPTION.",
      "Solución: GRANT 'rol_cocineros' TO 'marta'@'%' WITH ADMIN OPTION; REVOKE 'rol_cocineros' FROM 'ex_cocinero'@'%';"
    ],
    solutionSql: "GRANT 'rol_cocineros' TO 'marta'@'%' WITH ADMIN OPTION;\nREVOKE 'rol_cocineros' FROM 'ex_cocinero'@'%';",
    validate(engine) {
      const m = engine.getUser('marta', '%')?.roles.get('rol_cocineros');
      if (!m || !m.adminOption) return { passed: false, feedback: "Asigna 'rol_cocineros' a 'marta'@'%' con WITH ADMIN OPTION." };
      if (engine.getUser('ex_cocinero', '%')?.roles.has('rol_cocineros')) return { passed: false, feedback: "'ex_cocinero'@'%' aún conserva 'rol_cocineros'." };
      return { passed: true, feedback: "¡Oro puro! Delegación RBAC y revocación completadas." };
    }
  },
  {
    id: 35, code: 'O5', tier: 3, type: 'VULNERABILIDAD', tileX: 32, tileY: 5,
    title: 'Auditar un Rol Sobredimensionado',
    concepts: ['SHOW GRANTS FOR rol', 'REVOKE FROM rol'],
    narrative: 'Sospechamos que \'rol_analista\' tiene permisos destructivos en arepazo.* en vez de ser solo lectura.',
    objective: "Inspecciona con <code>SHOW GRANTS FOR 'rol_analista';</code> y revoca <code>DELETE</code> y <code>DROP</code> sobre <code>arepazo.*</code> dejando solo <code>SELECT</code>.",
    initialState: {
      roles: [{
        name: 'rol_analista',
        grants: [
          { priv: 'SELECT', scopeType: 'db', db: 'arepazo', object: '*' },
          { priv: 'DELETE', scopeType: 'db', db: 'arepazo', object: '*' },
          { priv: 'DROP', scopeType: 'db', db: 'arepazo', object: '*' }
        ]
      }]
    },
    hints: [
      "Inspecciona: SHOW GRANTS FOR 'rol_analista';",
      "Solución: REVOKE DELETE, DROP ON arepazo.* FROM 'rol_analista';"
    ],
    solutionSql: "REVOKE DELETE, DROP ON arepazo.* FROM 'rol_analista';",
    validate(engine) {
      if (!engine.roleHasExactPriv('rol_analista', 'SELECT', { scopeType: 'db', db: 'arepazo', object: '*' })) {
        return { passed: false, feedback: "'rol_analista' debe mantener SELECT sobre arepazo.*." };
      }
      if (engine.roleHasAnyPriv('rol_analista', 'DELETE') || engine.roleHasAnyPriv('rol_analista', 'DROP')) {
        return { passed: false, feedback: "Aún quedan privilegios DELETE o DROP en 'rol_analista'." };
      }
      return { passed: true, feedback: "¡Rol analista saneado a solo lectura!" };
    }
  },
  {
    id: 36, code: 'O6', tier: 3, type: 'ROLES', tileX: 36, tileY: 5,
    title: 'Rol Compartido para Múltiples Usuarios',
    concepts: ['CREATE ROLE', 'GRANT rol TO u1, u2'],
    narrative: 'Ana y Luis necesitan exactamente los mismos permisos de consulta sobre la base de datos tienda. Aplica DRY con un rol.',
    objective: "Crea <code>'rol_lectura_tienda'</code> con <code>SELECT</code> sobre <code>tienda.*</code> y asígnalo tanto a <code>'ana'@'%'</code> como a <code>'luis'@'%'</code>.",
    initialState: { users: [ROOT_USER, { user: 'ana', host: '%', password: 'ok' }, { user: 'luis', host: '%', password: 'ok' }] },
    hints: [
      "1) CREATE ROLE 'rol_lectura_tienda';",
      "2) GRANT SELECT ON tienda.* TO 'rol_lectura_tienda';",
      "3) GRANT 'rol_lectura_tienda' TO 'ana'@'%', 'luis'@'%';"
    ],
    solutionSql: "CREATE ROLE 'rol_lectura_tienda';\nGRANT SELECT ON tienda.* TO 'rol_lectura_tienda';\nGRANT 'rol_lectura_tienda' TO 'ana'@'%', 'luis'@'%';",
    validate(engine) {
      if (!engine.hasRole('rol_lectura_tienda')) return { passed: false, feedback: "Falta crear 'rol_lectura_tienda'." };
      if (!engine.roleHasExactPriv('rol_lectura_tienda', 'SELECT', { scopeType: 'db', db: 'tienda', object: '*' })) {
        return { passed: false, feedback: "Falta dar SELECT ON tienda.* a 'rol_lectura_tienda'." };
      }
      if (!engine.getUser('ana', '%')?.roles.has('rol_lectura_tienda') || !engine.getUser('luis', '%')?.roles.has('rol_lectura_tienda')) {
        return { passed: false, feedback: "Asigna el rol a ambos usuarios: 'ana'@'%' y 'luis'@'%'" };
      }
      return { passed: true, feedback: "¡Principio DRY aplicado a la perfección!" };
    }
  },
  {
    id: 37, code: 'O7', tier: 3, type: 'ROLES', tileX: 30, tileY: 8,
    title: 'Activar Todos los Roles por Defecto',
    concepts: ['SET DEFAULT ROLE ALL'],
    narrative: 'La supervisora \'supervisora\'@\'192.168.1.%\' tiene asignados dos roles (\'rol_cocineros\' y \'rol_camareros\') y necesita que ambos se activen automáticamente al conectar.',
    objective: "Configura <code>SET DEFAULT ROLE ALL</code> para <code>'supervisora'@'192.168.1.%'</code>.",
    initialState: {
      users: [ROOT_USER, { user: 'supervisora', host: '192.168.1.%', password: 'ok', roles: ['rol_cocineros', 'rol_camareros'] }],
      roles: [
        { name: 'rol_cocineros', grants: [{ priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'recetas' }] },
        { name: 'rol_camareros', grants: [{ priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'pedidos' }] }
      ]
    },
    hints: [
      "Para activar TODOS los roles asignados por defecto se usa la palabra clave ALL.",
      "Solución: SET DEFAULT ROLE ALL FOR 'supervisora'@'192.168.1.%';"
    ],
    solutionSql: "SET DEFAULT ROLE ALL FOR 'supervisora'@'192.168.1.%';",
    validate(engine) {
      const u = engine.getUser('supervisora', '192.168.1.%');
      if (!u || u.defaultRole !== 'ALL') return { passed: false, feedback: "Ejecuta SET DEFAULT ROLE ALL FOR 'supervisora'@'192.168.1.%';" };
      return { passed: true, feedback: "¡Todos los roles de la supervisora se activarán automáticamente!" };
    }
  },
  {
    id: 38, code: 'O8', tier: 3, type: 'ROLES', tileX: 34, tileY: 9,
    title: 'Eliminar un Rol Obsoleto',
    concepts: ['DROP ROLE'],
    narrative: 'El rol temporal de la campaña navideña (\'rol_navidad_2024\') ya no se utiliza y debe eliminarse del diccionario del sistema.',
    objective: "Elimina el rol <code>'rol_navidad_2024'</code> con <code>DROP ROLE</code>.",
    initialState: {
      roles: [
        { name: 'rol_navidad_2024', grants: [{ priv: 'SELECT', scopeType: 'db', db: 'arepazo', object: '*' }] },
        { name: 'rol_cocineros', grants: [{ priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'menu' }] }
      ]
    },
    hints: [
      "Sintaxis: DROP ROLE IF EXISTS 'nombre_rol';",
      "Solución: DROP ROLE IF EXISTS 'rol_navidad_2024';"
    ],
    solutionSql: "DROP ROLE IF EXISTS 'rol_navidad_2024';",
    validate(engine) {
      if (engine.hasRole('rol_navidad_2024')) return { passed: false, feedback: "El rol 'rol_navidad_2024' todavía existe." };
      if (!engine.hasRole('rol_cocineros')) return { passed: false, feedback: "No borres 'rol_cocineros'." };
      return { passed: true, feedback: "¡Rol obsoleto eliminado del sistema!" };
    }
  },
  {
    id: 39, code: 'O9', tier: 3, type: 'ROLES', tileX: 39, tileY: 8,
    title: 'Desactivar Rol por Defecto (NONE)',
    concepts: ['SET DEFAULT ROLE NONE', 'Principio de Activación Explícita'],
    narrative: 'Por seguridad, \'auditor_ext\'@\'%\' no debe tener su rol activo nada más iniciar sesión; debe activarlo manualmente con SET ROLE cuando lo necesite.',
    objective: "Desactiva el rol por defecto de <code>'auditor_ext'@'%'</code> usando <code>SET DEFAULT ROLE NONE</code>.",
    initialState: {
      users: [ROOT_USER, { user: 'auditor_ext', host: '%', password: 'ok', roles: ['rol_analista'], defaultRole: 'rol_analista' }],
      roles: [{ name: 'rol_analista', grants: [{ priv: 'SELECT', scopeType: 'db', db: 'arepazo', object: '*' }] }]
    },
    hints: [
      "Usa NONE en lugar de un nombre de rol: SET DEFAULT ROLE NONE FOR 'usuario'@'host';",
      "Solución: SET DEFAULT ROLE NONE FOR 'auditor_ext'@'%';"
    ],
    solutionSql: "SET DEFAULT ROLE NONE FOR 'auditor_ext'@'%';",
    validate(engine) {
      const u = engine.getUser('auditor_ext', '%');
      if (!u || u.defaultRole !== null) return { passed: false, feedback: "El rol por defecto de 'auditor_ext'@'%' aún está activo. Usa SET DEFAULT ROLE NONE FOR 'auditor_ext'@'%';" };
      return { passed: true, feedback: "¡Correcto! Ahora solo tendrá privilegios elevados cuando ejecute SET ROLE." };
    }
  },
  {
    id: 40, code: 'O10', tier: 3, type: 'ROLES', tileX: 41, tileY: 11,
    title: 'Rol RRHH con Granularidad de Columna',
    concepts: ['CREATE ROLE', 'GRANT SELECT/UPDATE (cols) TO rol'],
    narrative: 'El departamento de RRHH solo debe poder consultar (id, nombre, email, salario) y actualizar únicamente (salario) en arepazo.empleados, sin acceso al dni.',
    objective: "Crea el rol <code>'rol_rrhh'</code> y concédele <code>SELECT (id, nombre, email, salario)</code> y <code>UPDATE (salario)</code> sobre <code>arepazo.empleados</code>.",
    initialState: {},
    hints: [
      "1) CREATE ROLE 'rol_rrhh';",
      "2) GRANT SELECT (id, nombre, email, salario), UPDATE (salario) ON arepazo.empleados TO 'rol_rrhh';"
    ],
    solutionSql: "CREATE ROLE 'rol_rrhh';\nGRANT SELECT (id, nombre, email, salario), UPDATE (salario) ON arepazo.empleados TO 'rol_rrhh';",
    validate(engine) {
      if (!engine.hasRole('rol_rrhh')) return { passed: false, feedback: "Falta crear 'rol_rrhh'." };
      const selOk = engine.roleHasExactPriv('rol_rrhh', 'SELECT', { scopeType: 'column', db: 'arepazo', object: 'empleados', columns: ['id', 'nombre', 'email', 'salario'] });
      const updOk = engine.roleHasExactPriv('rol_rrhh', 'UPDATE', { scopeType: 'column', db: 'arepazo', object: 'empleados', columns: ['salario'] });
      if (!selOk || !updOk) return { passed: false, feedback: "Concede SELECT (id, nombre, email, salario) y UPDATE (salario) sobre arepazo.empleados al rol 'rol_rrhh'." };
      return { passed: true, feedback: "¡Excelente combinación de RBAC y granularidad de columna!" };
    }
  },
  {
    id: 41, code: 'O11', tier: 3, type: 'ROLES', tileX: 31, tileY: 12,
    title: 'Suma de Roles para Encargado',
    concepts: ['GRANT rol1, rol2 TO usuario', 'SET DEFAULT ROLE ALL'],
    narrative: 'El encargado de turno (\'encargado\'@\'192.168.1.%\') hereda tanto las capacidades de \'rol_cocineros\' como las de \'rol_camareros\', activas automáticamente.',
    objective: "Asigna <code>'rol_cocineros'</code> y <code>'rol_camareros'</code> a <code>'encargado'@'192.168.1.%'</code> y establece <code>SET DEFAULT ROLE ALL</code> para esa cuenta.",
    initialState: {
      users: [ROOT_USER, { user: 'encargado', host: '192.168.1.%', password: 'ok' }],
      roles: [
        { name: 'rol_cocineros', grants: [{ priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'recetas' }] },
        { name: 'rol_camareros', grants: [{ priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'pedidos' }] }
      ]
    },
    hints: [
      "Asigna ambos roles: GRANT 'rol_cocineros', 'rol_camareros' TO 'encargado'@'192.168.1.%';",
      "Actívalos por defecto: SET DEFAULT ROLE ALL FOR 'encargado'@'192.168.1.%';"
    ],
    solutionSql: "GRANT 'rol_cocineros', 'rol_camareros' TO 'encargado'@'192.168.1.%';\nSET DEFAULT ROLE ALL FOR 'encargado'@'192.168.1.%';",
    validate(engine) {
      const u = engine.getUser('encargado', '192.168.1.%');
      if (!u?.roles.has('rol_cocineros') || !u?.roles.has('rol_camareros')) {
        return { passed: false, feedback: "Asigna ambos roles ('rol_cocineros' y 'rol_camareros') a 'encargado'@'192.168.1.%'." };
      }
      if (u.defaultRole !== 'ALL') return { passed: false, feedback: "Falta SET DEFAULT ROLE ALL FOR 'encargado'@'192.168.1.%';" };
      return { passed: true, feedback: "¡Herencia múltiple de roles RBAC configurada!" };
    }
  },
  {
    id: 42, code: 'O12', tier: 3, type: 'VULNERABILIDAD', tileX: 36, tileY: 12,
    title: 'Rol Becarios con Privilegios Globales',
    concepts: ['SHOW GRANTS FOR rol', 'REVOKE CREATE USER, RELOAD'],
    narrative: '¡Peligro! Alguien concedió por error CREATE USER y RELOAD globales (*.*) al rol \'rol_becarios\'. Cualquier becario podría crear cuentas nuevas.',
    objective: "Audita <code>SHOW GRANTS FOR 'rol_becarios';</code> y revoca <code>CREATE USER</code> y <code>RELOAD</code> sobre <code>*.*</code> a <code>'rol_becarios'</code>, dejando su <code>SELECT</code> en <code>arepazo.menu</code>.",
    initialState: {
      roles: [{
        name: 'rol_becarios',
        grants: [
          { priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'menu' },
          { priv: 'CREATE USER', scopeType: 'global', db: '*', object: '*' },
          { priv: 'RELOAD', scopeType: 'global', db: '*', object: '*' }
        ]
      }]
    },
    hints: [
      "Ejecuta SHOW GRANTS FOR 'rol_becarios';",
      "Solución: REVOKE CREATE USER, RELOAD ON *.* FROM 'rol_becarios';"
    ],
    solutionSql: "REVOKE CREATE USER, RELOAD ON *.* FROM 'rol_becarios';",
    validate(engine) {
      if (engine.roleHasAnyPriv('rol_becarios', 'CREATE USER') || engine.roleHasAnyPriv('rol_becarios', 'RELOAD')) {
        return { passed: false, feedback: "'rol_becarios' todavía tiene CREATE USER o RELOAD en *.*." };
      }
      if (!engine.roleHasExactPriv('rol_becarios', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'menu' })) {
        return { passed: false, feedback: "Mantén su SELECT sobre arepazo.menu." };
      }
      return { passed: true, feedback: "¡Escalada de privilegios en rol bloqueada!" };
    }
  },
  {
    id: 43, code: 'O13', tier: 3, type: 'ROLES', tileX: 30, tileY: 15,
    title: 'Rol de Almacén Delegable',
    concepts: ['CREATE ROLE', 'GRANT TO rol', 'WITH ADMIN OPTION'],
    narrative: 'El almacén necesita su propio rol \'rol_stock\' para leer y actualizar arepazo.ingredientes, y el jefe de almacén debe poder administrarlo.',
    objective: "Crea <code>'rol_stock'</code> con <code>SELECT, UPDATE</code> en <code>arepazo.ingredientes</code> y asígnalo a <code>'jefe_almacen'@'localhost'</code> con <code>WITH ADMIN OPTION</code>.",
    initialState: { users: [ROOT_USER, { user: 'jefe_almacen', host: 'localhost', password: 'ok' }] },
    hints: [
      "1) CREATE ROLE 'rol_stock';",
      "2) GRANT SELECT, UPDATE ON arepazo.ingredientes TO 'rol_stock';",
      "3) GRANT 'rol_stock' TO 'jefe_almacen'@'localhost' WITH ADMIN OPTION;"
    ],
    solutionSql: "CREATE ROLE 'rol_stock';\nGRANT SELECT, UPDATE ON arepazo.ingredientes TO 'rol_stock';\nGRANT 'rol_stock' TO 'jefe_almacen'@'localhost' WITH ADMIN OPTION;",
    validate(engine) {
      if (!engine.hasRole('rol_stock')) return { passed: false, feedback: "Falta crear 'rol_stock'." };
      if (!engine.roleHasExactPriv('rol_stock', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'ingredientes' }) ||
          !engine.roleHasExactPriv('rol_stock', 'UPDATE', { scopeType: 'table', db: 'arepazo', object: 'ingredientes' })) {
        return { passed: false, feedback: "Concede SELECT y UPDATE sobre arepazo.ingredientes a 'rol_stock'." };
      }
      const meta = engine.getUser('jefe_almacen', 'localhost')?.roles.get('rol_stock');
      if (!meta || !meta.adminOption) return { passed: false, feedback: "Asigna 'rol_stock' a 'jefe_almacen'@'localhost' con WITH ADMIN OPTION." };
      return { passed: true, feedback: "¡Rol de almacén desplegado y delegado con éxito!" };
    }
  },
  {
    id: 44, code: 'O14', tier: 3, type: 'ROLES', tileX: 38, tileY: 15,
    title: 'Traslado de Departamento (RBAC)',
    concepts: ['REVOKE rol', 'GRANT rol', 'SET DEFAULT ROLE'],
    narrative: 'Pablo (\'pablo\'@\'%\') deja sala para pasar a cocina. Hay que retirarle su rol antiguo para evitar acumulación de privilegios ("privilege creep") y asignarle el nuevo.',
    objective: "Revoca <code>'rol_camareros'</code> de <code>'pablo'@'%'</code>, asígnale <code>'rol_cocineros'</code> y ponlo como su <code>DEFAULT ROLE</code>.",
    initialState: {
      users: [ROOT_USER, { user: 'pablo', host: '%', password: 'ok', roles: ['rol_camareros'], defaultRole: 'rol_camareros' }],
      roles: [
        { name: 'rol_camareros', grants: [{ priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'pedidos' }] },
        { name: 'rol_cocineros', grants: [{ priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'recetas' }] }
      ]
    },
    hints: [
      "1) REVOKE 'rol_camareros' FROM 'pablo'@'%';",
      "2) GRANT 'rol_cocineros' TO 'pablo'@'%';",
      "3) SET DEFAULT ROLE 'rol_cocineros' FOR 'pablo'@'%';"
    ],
    solutionSql: "REVOKE 'rol_camareros' FROM 'pablo'@'%';\nGRANT 'rol_cocineros' TO 'pablo'@'%';\nSET DEFAULT ROLE 'rol_cocineros' FOR 'pablo'@'%';",
    validate(engine) {
      const u = engine.getUser('pablo', '%');
      if (u.roles.has('rol_camareros')) return { passed: false, feedback: "Falta revocar 'rol_camareros' de 'pablo'@'%'" };
      if (!u.roles.has('rol_cocineros')) return { passed: false, feedback: "Falta asignar 'rol_cocineros' a 'pablo'@'%'" };
      if (u.defaultRole !== 'rol_cocineros' && u.defaultRole !== 'ALL') return { passed: false, feedback: "Configura 'rol_cocineros' como DEFAULT ROLE de 'pablo'@'%'" };
      return { passed: true, feedback: "¡Traslado limpio sin acumulación de privilegios!" };
    }
  },
  {
    id: 45, code: 'O15', tier: 3, type: 'VULNERABILIDAD', tileX: 41, tileY: 15,
    title: 'Purgar Rol Superadmin Oculto',
    concepts: ['Auditoría Roles', 'DROP ROLE'],
    narrative: 'En la auditoría de la Galería Dorada aparece un rol sospechoso con ALL PRIVILEGES ON *.* que ningún administrador autorizado solicitó.',
    objective: "Inspecciona el Estado del Servidor (o <code>SHOW GRANTS</code>) para identificar el rol con permisos globales y elimínalo con <code>DROP ROLE</code>.",
    initialState: {
      roles: [
        { name: 'rol_cocineros', grants: [{ priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'menu' }] },
        { name: 'rol_root_temp', grants: [{ priv: 'ALL PRIVILEGES', scopeType: 'global', db: '*', object: '*', withGrantOption: true }] }
      ]
    },
    hints: [
      "Mira la pestaña 'Estado Servidor' o prueba SHOW GRANTS FOR 'rol_root_temp';",
      "Solución: DROP ROLE 'rol_root_temp';"
    ],
    solutionSql: "DROP ROLE 'rol_root_temp';",
    validate(engine) {
      if (engine.hasRole('rol_root_temp')) return { passed: false, feedback: "El rol peligroso 'rol_root_temp' sigue existiendo." };
      if (!engine.hasRole('rol_cocineros')) return { passed: false, feedback: "No borres 'rol_cocineros'." };
      return { passed: true, feedback: "¡Galería Dorada asegurada! Rol superadministrador oculto destruido." };
    }
  },

  // =====================================================================
  // TIER 4: DIAMANTE (15 retos · Vistas, RLS, Rutinas y Sinónimos · +4 XP)
  // Zona 4: Cámara de Diamante (x: 17..42, y: 18..28)
  // =====================================================================
  {
    id: 46, code: 'D1', tier: 4, type: 'VISTAS', tileX: 40, tileY: 19,
    title: 'Vista de Seguridad por Columna',
    concepts: ['CREATE VIEW', 'Desacoplamiento RGPD', 'GRANT SELECT ON vista'],
    narrative: 'El usuario \'invitado\'@\'%\' debe ver el catálogo público sin ver coste_interno y sin ningún permiso sobre la tabla base arepazo.menu.',
    objective: "Crea <code>arepazo.vista_menu_publico</code> proyectando solo <code>id, nombre, precio</code> de <code>arepazo.menu</code>, y concede <code>SELECT</code> sobre esa vista a <code>'invitado'@'%'</code>.",
    initialState: { users: [ROOT_USER, { user: 'invitado', host: '%', password: 'ok' }] },
    hints: [
      "CREATE VIEW arepazo.vista_menu_publico AS SELECT id, nombre, precio FROM arepazo.menu;",
      "GRANT SELECT ON arepazo.vista_menu_publico TO 'invitado'@'%';"
    ],
    solutionSql: "CREATE VIEW arepazo.vista_menu_publico AS SELECT id, nombre, precio FROM arepazo.menu;\nGRANT SELECT ON arepazo.vista_menu_publico TO 'invitado'@'%';",
    validate(engine) {
      const v = engine.getView('arepazo', 'vista_menu_publico');
      if (!v) return { passed: false, feedback: "Falta crear arepazo.vista_menu_publico." };
      if (v.columns.includes('*') || v.columns.includes('coste_interno')) return { passed: false, feedback: "No uses SELECT * ni incluyas coste_interno; proyecta solo id, nombre, precio." };
      if (!['id', 'nombre', 'precio'].every(c => v.columns.includes(c)) || v.columns.length !== 3) return { passed: false, feedback: "Proyecta exactamente: id, nombre, precio." };
      if (engine.userHasExactPriv('invitado', '%', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'menu' })) return { passed: false, feedback: "No des permisos sobre la tabla base arepazo.menu." };
      if (!engine.userHasExactPriv('invitado', '%', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'vista_menu_publico' })) return { passed: false, feedback: "Concede SELECT sobre arepazo.vista_menu_publico a 'invitado'@'%'" };
      return { passed: true, feedback: "¡Diamante extraído! Desacoplamiento por vista de columnas perfecto." };
    }
  },
  {
    id: 47, code: 'D2', tier: 4, type: 'VISTAS', tileX: 33, tileY: 19,
    title: 'RLS + WITH CHECK OPTION',
    concepts: ['Row-Level Security', 'WITH CHECK OPTION'],
    narrative: 'El gerente de Madrid (sucursal_id = 1) solo debe ver y actualizar pedidos de su sucursal sin poder colar filas de otra ciudad.',
    objective: "Crea <code>arepazo.vista_pedidos_madrid</code> filtrando <code>WHERE sucursal_id = 1</code> con <code>WITH CHECK OPTION</code> sobre <code>arepazo.pedidos</code>, y otorga <code>SELECT, UPDATE</code> sobre ella a <code>'gerente_madrid'@'%'</code>.",
    initialState: { users: [ROOT_USER, { user: 'gerente_madrid', host: '%', password: 'ok' }] },
    hints: [
      "CREATE VIEW arepazo.vista_pedidos_madrid AS SELECT * FROM arepazo.pedidos WHERE sucursal_id = 1 WITH CHECK OPTION;",
      "GRANT SELECT, UPDATE ON arepazo.vista_pedidos_madrid TO 'gerente_madrid'@'%';"
    ],
    solutionSql: "CREATE VIEW arepazo.vista_pedidos_madrid AS SELECT * FROM arepazo.pedidos WHERE sucursal_id = 1 WITH CHECK OPTION;\nGRANT SELECT, UPDATE ON arepazo.vista_pedidos_madrid TO 'gerente_madrid'@'%';",
    validate(engine) {
      const v = engine.getView('arepazo', 'vista_pedidos_madrid');
      if (!v) return { passed: false, feedback: "Falta crear arepazo.vista_pedidos_madrid." };
      if (!/sucursal_id\s*=\s*1\b/i.test(v.whereClause)) return { passed: false, feedback: "Falta WHERE sucursal_id = 1." };
      if (!v.withCheckOption) return { passed: false, feedback: "Falta WITH CHECK OPTION al final de la vista." };
      if (!engine.userHasExactPriv('gerente_madrid', '%', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'vista_pedidos_madrid' }) ||
          !engine.userHasExactPriv('gerente_madrid', '%', 'UPDATE', { scopeType: 'table', db: 'arepazo', object: 'vista_pedidos_madrid' })) {
        return { passed: false, feedback: "Concede SELECT y UPDATE sobre la vista a 'gerente_madrid'@'%'" };
      }
      return { passed: true, feedback: "¡RLS blindado con WITH CHECK OPTION!" };
    }
  },
  {
    id: 48, code: 'D3', tier: 4, type: 'VULNERABILIDAD', tileX: 27, tileY: 19,
    title: 'Fuga en Vista Actualizable',
    concepts: ['information_schema.VIEWS', 'CREATE OR REPLACE VIEW', 'WITH CHECK OPTION'],
    narrative: 'Alguien desactivó platos (disponible = 0) a través de arepazo.vista_platos_activos porque carece de WITH CHECK OPTION.',
    objective: "Audita <code>information_schema.VIEWS</code> y repara <code>arepazo.vista_platos_activos</code> con <code>CREATE OR REPLACE VIEW</code> añadiendo <code>WITH CHECK OPTION</code>.",
    initialState: {
      views: [{
        db: 'arepazo', name: 'vista_platos_activos',
        sql: 'SELECT id, nombre, precio, disponible FROM arepazo.menu WHERE disponible = 1',
        columns: ['id', 'nombre', 'precio', 'disponible'], sourceTable: 'arepazo.menu',
        whereClause: 'disponible = 1', withCheckOption: false
      }]
    },
    hints: [
      "Audita: SELECT TABLE_NAME, CHECK_OPTION FROM information_schema.VIEWS;",
      "Solución: CREATE OR REPLACE VIEW arepazo.vista_platos_activos AS SELECT id, nombre, precio, disponible FROM arepazo.menu WHERE disponible = 1 WITH CHECK OPTION;"
    ],
    solutionSql: "CREATE OR REPLACE VIEW arepazo.vista_platos_activos AS SELECT id, nombre, precio, disponible FROM arepazo.menu WHERE disponible = 1 WITH CHECK OPTION;",
    validate(engine) {
      const v = engine.getView('arepazo', 'vista_platos_activos');
      if (!v || !/disponible\s*=\s*1\b/i.test(v.whereClause) || !v.withCheckOption) {
        return { passed: false, feedback: "Recrea arepazo.vista_platos_activos manteniendo WHERE disponible = 1 y añadiendo WITH CHECK OPTION." };
      }
      return { passed: true, feedback: "¡Fuga sellada! MariaDB rechazará cambios fuera del filtro con ERROR 1369." };
    }
  },
  {
    id: 49, code: 'D4', tier: 4, type: 'GRANULARIDAD', tileX: 21, tileY: 19,
    title: 'Privilegio sobre Procedimiento',
    concepts: ['GRANT EXECUTE ON PROCEDURE'],
    narrative: 'El cajero \'cajero1\'@\'localhost\' no puede leer las tablas contables directamente, solo ejecutar arepazo.sp_cierre_caja.',
    objective: "Otorga <code>EXECUTE</code> sobre <code>PROCEDURE arepazo.sp_cierre_caja</code> a <code>'cajero1'@'localhost'</code>.",
    initialState: { users: [ROOT_USER, { user: 'cajero1', host: 'localhost', password: 'ok' }] },
    hints: [
      "Granularidad de rutina: GRANT EXECUTE ON PROCEDURE bd.procedimiento TO 'u'@'h';",
      "Solución: GRANT EXECUTE ON PROCEDURE arepazo.sp_cierre_caja TO 'cajero1'@'localhost';"
    ],
    solutionSql: "GRANT EXECUTE ON PROCEDURE arepazo.sp_cierre_caja TO 'cajero1'@'localhost';",
    validate(engine) {
      if (!engine.userHasExactPriv('cajero1', 'localhost', 'EXECUTE', { scopeType: 'procedure', db: 'arepazo', object: 'sp_cierre_caja' })) {
        return { passed: false, feedback: "Falta GRANT EXECUTE ON PROCEDURE arepazo.sp_cierre_caja TO 'cajero1'@'localhost';" };
      }
      return { passed: true, feedback: "¡Diamante minado! Acceso por procedimiento almacenado configurado." };
    }
  },
  {
    id: 50, code: 'D5', tier: 4, type: 'SINÓNIMOS', tileX: 18, tileY: 20,
    title: 'Abstracción con Sinónimo Privado',
    concepts: ['CREATE SYNONYM', 'MariaDB 10.5+'],
    narrative: 'Oculta el nombre técnico interno arepazo.tbl_catalogo_v3_priv mediante un sinónimo limpio llamado catalogo_menu.',
    objective: "Crea el sinónimo <code>catalogo_menu</code> apuntando a <code>arepazo.tbl_catalogo_v3_priv</code>.",
    initialState: {},
    hints: [
      "Sintaxis MariaDB 10.5+: CREATE SYNONYM alias FOR bd.tabla;",
      "Solución: CREATE SYNONYM catalogo_menu FOR arepazo.tbl_catalogo_v3_priv;"
    ],
    solutionSql: "CREATE SYNONYM catalogo_menu FOR arepazo.tbl_catalogo_v3_priv;",
    validate(engine) {
      const syn = engine.getSynonym('catalogo_menu');
      if (!syn || syn.target !== 'arepazo.tbl_catalogo_v3_priv') {
        return { passed: false, feedback: "Crea el sinónimo catalogo_menu apuntando a arepazo.tbl_catalogo_v3_priv." };
      }
      return { passed: true, feedback: "¡Esquema técnico abstraído mediante sinónimo!" };
    }
  },
  {
    id: 51, code: 'D6', tier: 4, type: 'VISTAS', tileX: 38, tileY: 22,
    title: 'Directorio RGPD de Empleados',
    concepts: ['CREATE VIEW', 'Minimización de Datos RGPD'],
    narrative: 'La intranet corporativa debe mostrar el listado de empleados sin exponer jamás su DNI ni su salario.',
    objective: "Crea <code>arepazo.vista_directorio</code> proyectando <code>id, nombre, apellidos, email</code> de <code>arepazo.empleados</code> y concede <code>SELECT</code> sobre la vista a <code>'intranet'@'192.168.1.%'</code>.",
    initialState: { users: [ROOT_USER, { user: 'intranet', host: '192.168.1.%', password: 'ok' }] },
    hints: [
      "CREATE VIEW arepazo.vista_directorio AS SELECT id, nombre, apellidos, email FROM arepazo.empleados;",
      "GRANT SELECT ON arepazo.vista_directorio TO 'intranet'@'192.168.1.%';"
    ],
    solutionSql: "CREATE VIEW arepazo.vista_directorio AS SELECT id, nombre, apellidos, email FROM arepazo.empleados;\nGRANT SELECT ON arepazo.vista_directorio TO 'intranet'@'192.168.1.%';",
    validate(engine) {
      const v = engine.getView('arepazo', 'vista_directorio');
      if (!v) return { passed: false, feedback: "Falta crear arepazo.vista_directorio." };
      if (v.columns.includes('*') || v.columns.includes('dni') || v.columns.includes('salario')) {
        return { passed: false, feedback: "¡Violación RGPD! Oculta dni y salario." };
      }
      if (!['id', 'nombre', 'apellidos', 'email'].every(c => v.columns.includes(c)) || v.columns.length !== 4) {
        return { passed: false, feedback: "Proyecta exactamente: id, nombre, apellidos, email." };
      }
      if (!engine.userHasExactPriv('intranet', '192.168.1.%', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'vista_directorio' })) {
        return { passed: false, feedback: "Falta conceder SELECT sobre arepazo.vista_directorio a 'intranet'@'192.168.1.%'." };
      }
      return { passed: true, feedback: "¡Cumplimiento RGPD aplicado con vista de minimización!" };
    }
  },
  {
    id: 52, code: 'D7', tier: 4, type: 'VISTAS', tileX: 31, tileY: 22,
    title: 'Vista RLS de Sucursal Barcelona',
    concepts: ['CREATE VIEW', 'WHERE sucursal_id = 2', 'WITH CHECK OPTION'],
    narrative: 'El jefe de la sucursal 2 (Barcelona) solo puede consultar los datos no salariales de los empleados de su propia sucursal.',
    objective: "Crea <code>arepazo.vista_empleados_bcn</code> seleccionando <code>id, nombre, email, sucursal_id</code> de <code>arepazo.empleados</code> con <code>WHERE sucursal_id = 2 WITH CHECK OPTION</code> y da <code>SELECT</code> a <code>'jefe_bcn'@'%'</code>.",
    initialState: { users: [ROOT_USER, { user: 'jefe_bcn', host: '%', password: 'ok' }] },
    hints: [
      "Combina seguridad de columna (4 campos) y de fila (WHERE sucursal_id = 2) + WITH CHECK OPTION.",
      "Solución: CREATE VIEW arepazo.vista_empleados_bcn AS SELECT id, nombre, email, sucursal_id FROM arepazo.empleados WHERE sucursal_id = 2 WITH CHECK OPTION; GRANT SELECT ON arepazo.vista_empleados_bcn TO 'jefe_bcn'@'%';"
    ],
    solutionSql: "CREATE VIEW arepazo.vista_empleados_bcn AS SELECT id, nombre, email, sucursal_id FROM arepazo.empleados WHERE sucursal_id = 2 WITH CHECK OPTION;\nGRANT SELECT ON arepazo.vista_empleados_bcn TO 'jefe_bcn'@'%';",
    validate(engine) {
      const v = engine.getView('arepazo', 'vista_empleados_bcn');
      if (!v) return { passed: false, feedback: "Falta crear arepazo.vista_empleados_bcn." };
      if (v.columns.includes('*') || v.columns.includes('dni') || v.columns.includes('salario')) return { passed: false, feedback: "No expongas dni ni salario." };
      if (!/sucursal_id\s*=\s*2\b/i.test(v.whereClause) || !v.withCheckOption) return { passed: false, feedback: "Incluye WHERE sucursal_id = 2 WITH CHECK OPTION." };
      if (!engine.userHasExactPriv('jefe_bcn', '%', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'vista_empleados_bcn' })) {
        return { passed: false, feedback: "Falta GRANT SELECT sobre la vista a 'jefe_bcn'@'%'" };
      }
      return { passed: true, feedback: "¡Doble barrera de fila y columna implementada!" };
    }
  },
  {
    id: 53, code: 'D8', tier: 4, type: 'VISTAS', tileX: 25, tileY: 22,
    title: 'Vista con SQL SECURITY INVOKER',
    concepts: ['SQL SECURITY INVOKER', 'DEFINER vs INVOKER'],
    narrative: 'Por defecto MariaDB ejecuta las vistas con privilegios del creador (DEFINER). Para esta vista queremos que se evalúen los permisos reales de quien la consulta (INVOKER).',
    objective: "Crea la vista <code>arepazo.vista_recetas_segura</code> con <code>SQL SECURITY INVOKER</code> seleccionando <code>id, menu_id, tiempo_min</code> de <code>arepazo.recetas</code>.",
    initialState: {},
    hints: [
      "Coloca SQL SECURITY INVOKER antes de VIEW: CREATE SQL SECURITY INVOKER VIEW ...",
      "Solución: CREATE SQL SECURITY INVOKER VIEW arepazo.vista_recetas_segura AS SELECT id, menu_id, tiempo_min FROM arepazo.recetas;"
    ],
    solutionSql: "CREATE SQL SECURITY INVOKER VIEW arepazo.vista_recetas_segura AS SELECT id, menu_id, tiempo_min FROM arepazo.recetas;",
    validate(engine) {
      const v = engine.getView('arepazo', 'vista_recetas_segura');
      if (!v) return { passed: false, feedback: "Falta crear arepazo.vista_recetas_segura." };
      if (v.securityType !== 'INVOKER') return { passed: false, feedback: "La vista se creó como DEFINER. Especifica SQL SECURITY INVOKER." };
      if (!['id', 'menu_id', 'tiempo_min'].every(c => v.columns.includes(c))) return { passed: false, feedback: "Selecciona id, menu_id, tiempo_min de arepazo.recetas." };
      return { passed: true, feedback: "¡Dominado! Seguridad INVOKER aplicada a la vista." };
    }
  },
  {
    id: 54, code: 'D9', tier: 4, type: 'GRANULARIDAD', tileX: 19, tileY: 24,
    title: 'Ejecución de Función Almacenada',
    concepts: ['GRANT EXECUTE ON FUNCTION'],
    narrative: 'El servicio local \'facturacion\'@\'localhost\' necesita invocar la función almacenada arepazo.fn_calcular_iva sin permisos de lectura directa en tablas.',
    objective: "Concede <code>EXECUTE</code> sobre <code>FUNCTION arepazo.fn_calcular_iva</code> a <code>'facturacion'@'localhost'</code>.",
    initialState: { users: [ROOT_USER, { user: 'facturacion', host: 'localhost', password: 'ok' }] },
    hints: [
      "Para funciones usa ON FUNCTION bd.funcion (en lugar de ON PROCEDURE).",
      "Solución: GRANT EXECUTE ON FUNCTION arepazo.fn_calcular_iva TO 'facturacion'@'localhost';"
    ],
    solutionSql: "GRANT EXECUTE ON FUNCTION arepazo.fn_calcular_iva TO 'facturacion'@'localhost';",
    validate(engine) {
      if (!engine.userHasExactPriv('facturacion', 'localhost', 'EXECUTE', { scopeType: 'function', db: 'arepazo', object: 'fn_calcular_iva' })) {
        return { passed: false, feedback: "Falta GRANT EXECUTE ON FUNCTION arepazo.fn_calcular_iva TO 'facturacion'@'localhost';" };
      }
      return { passed: true, feedback: "¡Permiso de ejecución de función concedido!" };
    }
  },
  {
    id: 55, code: 'D10', tier: 4, type: 'SINÓNIMOS', tileX: 41, tileY: 25,
    title: 'Sinónimo Público sobre Vista',
    concepts: ['CREATE PUBLIC SYNONYM'],
    narrative: 'Queremos que todos los esquemas puedan consultar la vista pública arepazo.vista_menu_publico usando simplemente el alias global platos_publicos.',
    objective: "Crea un <strong>sinónimo público</strong> llamado <code>platos_publicos</code> apuntando a <code>arepazo.vista_menu_publico</code>.",
    initialState: {
      views: [{
        db: 'arepazo', name: 'vista_menu_publico',
        sql: 'SELECT id, nombre, precio FROM arepazo.menu',
        columns: ['id', 'nombre', 'precio'], sourceTable: 'arepazo.menu', whereClause: '', withCheckOption: false
      }]
    },
    hints: [
      "Incluye la palabra clave PUBLIC: CREATE PUBLIC SYNONYM nombre FOR objeto;",
      "Solución: CREATE PUBLIC SYNONYM platos_publicos FOR arepazo.vista_menu_publico;"
    ],
    solutionSql: "CREATE PUBLIC SYNONYM platos_publicos FOR arepazo.vista_menu_publico;",
    validate(engine) {
      const syn = engine.getSynonym('platos_publicos');
      if (!syn) return { passed: false, feedback: "Falta crear el sinónimo platos_publicos." };
      if (!syn.isPublic) return { passed: false, feedback: "El sinónimo debe ser PUBLIC (CREATE PUBLIC SYNONYM)." };
      if (syn.target !== 'arepazo.vista_menu_publico') return { passed: false, feedback: "Debe apuntar a arepazo.vista_menu_publico." };
      return { passed: true, feedback: "¡Sinónimo público global configurado!" };
    }
  },
  {
    id: 56, code: 'D11', tier: 4, type: 'VULNERABILIDAD', tileX: 35, tileY: 25,
    title: 'Retirar Sinónimo y Vista Expuesta',
    concepts: ['DROP SYNONYM', 'DROP VIEW'],
    narrative: 'Quedaron publicados un sinónimo antiguo (old_menu_alias) y una vista imprudente que expone salarios (arepazo.vista_salarios_abierta). Elimina ambos.',
    objective: "Elimina el sinónimo <code>old_menu_alias</code> y la vista <code>arepazo.vista_salarios_abierta</code>.",
    initialState: {
      synonyms: [{ name: 'old_menu_alias', target: 'arepazo.menu', isPublic: false }],
      views: [{
        db: 'arepazo', name: 'vista_salarios_abierta',
        sql: 'SELECT id, nombre, dni, salario FROM arepazo.empleados',
        columns: ['id', 'nombre', 'dni', 'salario'], sourceTable: 'arepazo.empleados', whereClause: '', withCheckOption: false
      }]
    },
    hints: [
      "1) DROP SYNONYM IF EXISTS old_menu_alias;",
      "2) DROP VIEW IF EXISTS arepazo.vista_salarios_abierta;"
    ],
    solutionSql: "DROP SYNONYM IF EXISTS old_menu_alias;\nDROP VIEW IF EXISTS arepazo.vista_salarios_abierta;",
    validate(engine) {
      if (engine.getSynonym('old_menu_alias')) return { passed: false, feedback: "Todavía existe el sinónimo old_menu_alias." };
      if (engine.getView('arepazo', 'vista_salarios_abierta')) return { passed: false, feedback: "Todavía existe arepazo.vista_salarios_abierta." };
      return { passed: true, feedback: "¡Fuga eliminada! Sinónimo obsoleto y vista expuesta retirados." };
    }
  },
  {
    id: 57, code: 'D12', tier: 4, type: 'VULNERABILIDAD', tileX: 28, tileY: 25,
    title: 'Cortar Acceso Directo a Tabla Base',
    concepts: ['Desacoplamiento Vista vs Tabla', 'REVOKE SELECT'],
    narrative: 'El usuario \'invitado\'@\'%\' ya consulta arepazo.vista_directorio, pero alguien olvidó revocarle el SELECT directo sobre la tabla base arepazo.empleados (con DNI y salarios).',
    objective: "Revoca <code>SELECT</code> sobre la tabla base <code>arepazo.empleados</code> a <code>'invitado'@'%'</code> manteniendo intacto su <code>SELECT</code> sobre <code>arepazo.vista_directorio</code>.",
    initialState: {
      users: [
        ROOT_USER,
        {
          user: 'invitado', host: '%', password: 'ok',
          grants: [
            { priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'empleados' },
            { priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'vista_directorio' }
          ]
        }
      ],
      views: [{
        db: 'arepazo', name: 'vista_directorio',
        sql: 'SELECT id, nombre, email FROM arepazo.empleados',
        columns: ['id', 'nombre', 'email'], sourceTable: 'arepazo.empleados', whereClause: '', withCheckOption: false
      }]
    },
    hints: [
      "Inspecciona con SHOW GRANTS FOR 'invitado'@'%';",
      "Solución: REVOKE SELECT ON arepazo.empleados FROM 'invitado'@'%';"
    ],
    solutionSql: "REVOKE SELECT ON arepazo.empleados FROM 'invitado'@'%';",
    validate(engine) {
      if (engine.userHasExactPriv('invitado', '%', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'empleados' })) {
        return { passed: false, feedback: "'invitado'@'%' sigue teniendo acceso directo a arepazo.empleados." };
      }
      if (!engine.userHasExactPriv('invitado', '%', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'vista_directorio' })) {
        return { passed: false, feedback: "Mantén su permiso SELECT sobre arepazo.vista_directorio." };
      }
      return { passed: true, feedback: "¡Desacoplamiento perfecto! Ahora solo puede entrar a través de la vista." };
    }
  },
  {
    id: 58, code: 'D13', tier: 4, type: 'GRANULARIDAD', tileX: 22, tileY: 27,
    title: 'Procedimiento Asignado a un Rol',
    concepts: ['GRANT EXECUTE ON PROCEDURE TO rol'],
    narrative: 'El rol \'rol_gerencia\' debe poder ejecutar el resumen consolidado arepazo.sp_resumen_ventas sin recibir permisos directos sobre todas las tablas.',
    objective: "Otorga <code>EXECUTE</code> sobre <code>PROCEDURE arepazo.sp_resumen_ventas</code> al rol <code>'rol_gerencia'</code>.",
    initialState: { roles: [{ name: 'rol_gerencia', grants: [] }] },
    hints: [
      "Igual que con usuarios, pero dirigido al rol: GRANT EXECUTE ON PROCEDURE ... TO 'rol_gerencia';",
      "Solución: GRANT EXECUTE ON PROCEDURE arepazo.sp_resumen_ventas TO 'rol_gerencia';"
    ],
    solutionSql: "GRANT EXECUTE ON PROCEDURE arepazo.sp_resumen_ventas TO 'rol_gerencia';",
    validate(engine) {
      if (!engine.roleHasExactPriv('rol_gerencia', 'EXECUTE', { scopeType: 'procedure', db: 'arepazo', object: 'sp_resumen_ventas' })) {
        return { passed: false, feedback: "Concede EXECUTE ON PROCEDURE arepazo.sp_resumen_ventas TO 'rol_gerencia';" };
      }
      return { passed: true, feedback: "¡RBAC + procedimientos almacenados combinados con éxito!" };
    }
  },
  {
    id: 59, code: 'D14', tier: 4, type: 'VULNERABILIDAD', tileX: 32, tileY: 27,
    title: 'Blindar Vista de Stock Crítico',
    concepts: ['information_schema.VIEWS', 'CREATE OR REPLACE VIEW', 'WITH CHECK OPTION'],
    narrative: 'La vista arepazo.vista_stock_critico filtra ingredientes con stock < 10, pero permite actualizar stock a valores superiores incumpliendo su propio filtro.',
    objective: "Usa <code>CREATE OR REPLACE VIEW</code> sobre <code>arepazo.vista_stock_critico</code> (<code>SELECT id, nombre, stock FROM arepazo.ingredientes WHERE stock &lt; 10</code>) añadiendo <code>WITH CHECK OPTION</code>.",
    initialState: {
      views: [{
        db: 'arepazo', name: 'vista_stock_critico',
        sql: 'SELECT id, nombre, stock FROM arepazo.ingredientes WHERE stock < 10',
        columns: ['id', 'nombre', 'stock'], sourceTable: 'arepazo.ingredientes', whereClause: 'stock < 10', withCheckOption: false
      }]
    },
    hints: [
      "Inspecciona information_schema.VIEWS para ver la definición actual.",
      "Solución: CREATE OR REPLACE VIEW arepazo.vista_stock_critico AS SELECT id, nombre, stock FROM arepazo.ingredientes WHERE stock < 10 WITH CHECK OPTION;"
    ],
    solutionSql: "CREATE OR REPLACE VIEW arepazo.vista_stock_critico AS SELECT id, nombre, stock FROM arepazo.ingredientes WHERE stock < 10 WITH CHECK OPTION;",
    validate(engine) {
      const v = engine.getView('arepazo', 'vista_stock_critico');
      if (!v || !/stock\s*<\s*10\b/i.test(v.whereClause) || !v.withCheckOption) {
        return { passed: false, feedback: "Recrea arepazo.vista_stock_critico con WHERE stock < 10 y WITH CHECK OPTION." };
      }
      return { passed: true, feedback: "¡Vista de stock crítico blindada contra fugas!" };
    }
  },
  {
    id: 60, code: 'D15', tier: 4, type: 'VISTAS', tileX: 40, tileY: 27,
    title: 'Arquitectura Vista + Rol Clientes',
    concepts: ['CREATE VIEW', 'CREATE ROLE', 'GRANT SELECT ON vista TO rol'],
    narrative: 'Diseña una arquitectura limpia para clientes finales: vista filtrada sin costes internos, encapsulada dentro de un rol dedicado.',
    objective: "1) Crea <code>arepazo.vista_carta_disponible</code> proyectando <code>id, nombre, categoria, precio</code> de <code>arepazo.menu</code> con <code>WHERE disponible = 1</code>.<br>2) Crea el rol <code>'rol_clientes'</code> y concédele <code>SELECT</code> solo sobre esa vista.",
    initialState: {},
    hints: [
      "1) CREATE VIEW arepazo.vista_carta_disponible AS SELECT id, nombre, categoria, precio FROM arepazo.menu WHERE disponible = 1;",
      "2) CREATE ROLE 'rol_clientes'; GRANT SELECT ON arepazo.vista_carta_disponible TO 'rol_clientes';"
    ],
    solutionSql: "CREATE VIEW arepazo.vista_carta_disponible AS SELECT id, nombre, categoria, precio FROM arepazo.menu WHERE disponible = 1;\nCREATE ROLE 'rol_clientes';\nGRANT SELECT ON arepazo.vista_carta_disponible TO 'rol_clientes';",
    validate(engine) {
      const v = engine.getView('arepazo', 'vista_carta_disponible');
      if (!v) return { passed: false, feedback: "Falta crear arepazo.vista_carta_disponible." };
      if (v.columns.includes('*') || v.columns.includes('coste_interno')) return { passed: false, feedback: "No expongas coste_interno." };
      if (!/disponible\s*=\s*1\b/i.test(v.whereClause)) return { passed: false, feedback: "Falta WHERE disponible = 1." };
      if (!engine.hasRole('rol_clientes')) return { passed: false, feedback: "Falta crear 'rol_clientes'." };
      if (!engine.roleHasExactPriv('rol_clientes', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'vista_carta_disponible' })) {
        return { passed: false, feedback: "Concede SELECT sobre arepazo.vista_carta_disponible a 'rol_clientes'." };
      }
      return { passed: true, feedback: "¡Cámara de Diamante dominada! Vista segura integrada con RBAC." };
    }
  },

  // =====================================================================
  // TIER 5: OBSIDIANA (15 retos · Auditoría, Vulnerabilidades y Bastionado · +5 XP)
  // Zona 5: Bastión de Obsidiana (x: 1..15, y: 18..28) + Altar B15 (3, 27)
  // =====================================================================
  {
    id: 61, code: 'B1', tier: 5, type: 'VULNERABILIDAD', tileX: 14, tileY: 19,
    title: 'Riesgo Crítico: FILE y SUPER',
    concepts: ['Auditoría mysql.user', 'FILE_PRIV', 'SUPER_PRIV', 'REVOKE ON *.*'],
    narrative: '¡EMERGENCIA! La cuenta \'portal_web\'@\'%\' tiene FILE y SUPER globales: podría leer /etc/passwd con LOAD DATA INFILE o escribir una webshell con INTO OUTFILE.',
    objective: "Audita <code>mysql.user</code> y revoca <code>FILE</code> y <code>SUPER</code> sobre <code>*.*</code> a <code>'portal_web'@'%'</code>, manteniendo su <code>SELECT</code> en <code>arepazo.menu</code>.",
    initialState: {
      users: [
        ROOT_USER,
        {
          user: 'portal_web', host: '%', password: 'ok',
          grants: [
            { priv: 'FILE', scopeType: 'global', db: '*', object: '*' },
            { priv: 'SUPER', scopeType: 'global', db: '*', object: '*' },
            { priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'menu' }
          ]
        }
      ]
    },
    hints: [
      "Audita: SELECT User, Host, Super_priv, File_priv FROM mysql.user;",
      "Solución: REVOKE FILE, SUPER ON *.* FROM 'portal_web'@'%';"
    ],
    solutionSql: "REVOKE FILE, SUPER ON *.* FROM 'portal_web'@'%';",
    validate(engine) {
      if (engine.userHasAnyPriv('portal_web', '%', 'FILE') || engine.userHasAnyPriv('portal_web', '%', 'SUPER')) {
        return { passed: false, feedback: "'portal_web'@'%' todavía conserva FILE o SUPER en *.*." };
      }
      if (!engine.userHasExactPriv('portal_web', '%', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'menu' })) {
        return { passed: false, feedback: "Mantén SELECT sobre arepazo.menu." };
      }
      return { passed: true, feedback: "¡Vector crítico de lectura/escritura en el SO cerrado!" };
    }
  },
  {
    id: 62, code: 'B2', tier: 5, type: 'VULNERABILIDAD', tileX: 10, tileY: 19,
    title: 'Escalada por WITH GRANT OPTION',
    concepts: ['Grant_priv', 'REVOKE GRANT OPTION'],
    narrative: 'Una cuenta no-root puede delegar permisos a terceros y crear puertas traseras. Encuentra quién tiene Grant_priv = \'Y\' y retíralo.',
    objective: "Audita <code>SELECT User, Host, Grant_priv FROM mysql.user;</code> y revoca <code>GRANT OPTION</code> sobre <code>arepazo.*</code> al usuario infractor (<code>'soporte'@'%'</code>).",
    initialState: {
      users: [
        ROOT_USER,
        { user: 'camarero1', host: '%', password: 'ok', grants: [{ priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'menu' }] },
        {
          user: 'soporte', host: '%', password: 'ok',
          grants: [
            { priv: 'SELECT', scopeType: 'db', db: 'arepazo', object: '*', withGrantOption: true },
            { priv: 'UPDATE', scopeType: 'db', db: 'arepazo', object: '*', withGrantOption: true }
          ]
        }
      ]
    },
    hints: [
      "Consulta: SELECT User, Host, Grant_priv FROM mysql.user WHERE Grant_priv = 'Y';",
      "Solución: REVOKE GRANT OPTION ON arepazo.* FROM 'soporte'@'%';"
    ],
    solutionSql: "REVOKE GRANT OPTION ON arepazo.* FROM 'soporte'@'%';",
    validate(engine) {
      const sop = engine.getUser('soporte', '%');
      if (!sop) return { passed: false, feedback: "No borres 'soporte'@'%', solo retírale GRANT OPTION." };
      if (sop.grants.some(g => g.withGrantOption)) return { passed: false, feedback: "'soporte'@'%' todavía conserva GRANT OPTION." };
      if (!engine.userHasExactPriv('soporte', '%', 'SELECT', { scopeType: 'db', db: 'arepazo', object: '*' })) return { passed: false, feedback: "Conserva su SELECT sobre arepazo.*." };
      return { passed: true, feedback: "¡Escalada de privilegios neutralizada!" };
    }
  },
  {
    id: 63, code: 'B3', tier: 5, type: 'BASTIONADO', tileX: 6, tileY: 19,
    title: 'Bastionado mariadb-secure-installation',
    concepts: ['Hardening', 'DROP USER anónimo', 'Desactivar root@%', 'DROP DATABASE test'],
    narrative: 'Este servidor se desplegó sin ejecutar mariadb-secure-installation: conserva usuario anónimo, root remoto y la BD test.',
    objective: "Audita el servidor y elimina manualmente los 3 vectores: <strong>usuario anónimo</strong> (<code>''@'localhost'</code>), <strong>root remoto</strong> (<code>'root'@'%'</code>) y la base de datos <code>test</code>.",
    initialState: {
      includeTestDb: true,
      users: [
        ROOT_USER,
        { user: 'root', host: '%', password: 'weak', allGlobal: true, withGrantOption: true },
        { user: '', host: 'localhost', password: '' },
        { user: 'app_arepazo', host: '192.168.1.%', password: 'ok', grants: [{ priv: 'SELECT', scopeType: 'db', db: 'arepazo', object: '*' }] }
      ]
    },
    hints: [
      "Audita con SELECT User, Host FROM mysql.user; y SHOW DATABASES;",
      "Solución: DROP USER ''@'localhost'; DROP USER 'root'@'%'; DROP DATABASE IF EXISTS test;"
    ],
    solutionSql: "DROP USER ''@'localhost';\nDROP USER 'root'@'%';\nDROP DATABASE IF EXISTS test;",
    validate(engine) {
      if (Array.from(engine.users.values()).some(u => u.user === '')) return { passed: false, feedback: "Queda usuario anónimo ''@'localhost'." };
      if (engine.hasUser('root', '%')) return { passed: false, feedback: "'root'@'%' sigue activo." };
      if (engine.databases.test) return { passed: false, feedback: "La base de datos 'test' sigue existiendo." };
      if (!engine.hasUser('root', 'localhost')) return { passed: false, feedback: "No elimines 'root'@'localhost'." };
      return { passed: true, feedback: "¡Bastionado inicial completado con nota!" };
    }
  },
  {
    id: 64, code: 'B4', tier: 5, type: 'INCIDENTE', tileX: 2, tileY: 19,
    title: 'Contención Forense de Cuenta',
    concepts: ['REVOKE ALL PRIVILEGES, GRANT OPTION', 'ACCOUNT LOCK'],
    narrative: 'El SIEM detecta exfiltración desde \'externo_api\'@\'%\'. Forense prohíbe borrar la cuenta, pero debemos neutralizarla por completo.',
    objective: "Revoca todos sus privilegios y <code>GRANT OPTION</code> (<code>REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'externo_api'@'%';</code>) y bloquéala con <code>ACCOUNT LOCK</code>.",
    initialState: {
      users: [
        ROOT_USER,
        {
          user: 'externo_api', host: '%', password: 'compromised',
          grants: [
            { priv: 'SELECT', scopeType: 'db', db: 'arepazo', object: '*', withGrantOption: true },
            { priv: 'UPDATE', scopeType: 'db', db: 'arepazo', object: '*' },
            { priv: 'DELETE', scopeType: 'db', db: 'arepazo', object: '*' }
          ]
        }
      ]
    },
    hints: [
      "1) REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'externo_api'@'%';",
      "2) ALTER USER 'externo_api'@'%' ACCOUNT LOCK;"
    ],
    solutionSql: "REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'externo_api'@'%';\nALTER USER 'externo_api'@'%' ACCOUNT LOCK;",
    validate(engine) {
      const u = engine.getUser('externo_api', '%');
      if (!u) return { passed: false, feedback: "No debes borrar la cuenta con DROP USER (requerimiento forense)." };
      if (u.grants.length > 0) return { passed: false, feedback: "Aún conserva privilegios." };
      if (!u.locked) return { passed: false, feedback: "Falta bloquearla con ACCOUNT LOCK." };
      return { passed: true, feedback: "¡Incidente contenido y evidencia forense preservada!" };
    }
  },
  {
    id: 65, code: 'B5', tier: 5, type: 'VULNERABILIDAD', tileX: 12, tileY: 21,
    title: 'Desmontar App con ALL ON *.*',
    concepts: ['REVOKE ALL PRIVILEGES', 'Mínimo Privilegio BD'],
    narrative: 'La aplicación \'app_tienda\'@\'%\' fue configurada por pereza con ALL PRIVILEGES ON *.*. Si sufre SQLi, el atacante dominará todo el servidor.',
    objective: "Retira todos los privilegios globales de <code>'app_tienda'@'%'</code> y concédele únicamente <code>SELECT, INSERT, UPDATE</code> sobre <code>tienda.*</code>.",
    initialState: {
      users: [ROOT_USER, { user: 'app_tienda', host: '%', password: 'ok', allGlobal: true, withGrantOption: true }]
    },
    hints: [
      "1) REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'app_tienda'@'%';",
      "2) GRANT SELECT, INSERT, UPDATE ON tienda.* TO 'app_tienda'@'%';"
    ],
    solutionSql: "REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'app_tienda'@'%';\nGRANT SELECT, INSERT, UPDATE ON tienda.* TO 'app_tienda'@'%';",
    validate(engine) {
      const u = engine.getUser('app_tienda', '%');
      if (!u) return { passed: false, feedback: "No borres la cuenta 'app_tienda'@'%'" };
      if (u.grants.some(g => g.scopeType === 'global' || g.withGrantOption)) {
        return { passed: false, feedback: "Aún conserva privilegios globales (*.*) o GRANT OPTION." };
      }
      for (const p of ['SELECT', 'INSERT', 'UPDATE']) {
        if (!engine.userHasExactPriv('app_tienda', '%', p, { scopeType: 'db', db: 'tienda', object: '*' })) {
          return { passed: false, feedback: `Falta conceder ${p} sobre tienda.*.` };
        }
      }
      if (u.grants.length > 3) return { passed: false, feedback: "Deja solo SELECT, INSERT y UPDATE sobre tienda.*." };
      return { passed: true, feedback: "¡Aplicación reducida al mínimo privilegio real!" };
    }
  },
  {
    id: 66, code: 'B6', tier: 5, type: 'VULNERABILIDAD', tileX: 8, tileY: 21,
    title: 'Doble Auditoría: SHUTDOWN y FILE',
    concepts: ['SELECT mysql.user', 'Shutdown_priv', 'File_priv'],
    narrative: 'Dos cuentas distintas del servidor tienen permisos administrativos críticos (SHUTDOWN o FILE) a nivel global. Encuéntralas y revócalos.',
    objective: "Audita <code>SELECT User, Host, Shutdown_priv, File_priv FROM mysql.user;</code> y revoca <code>SHUTDOWN</code> a <code>'cron_job'@'localhost'</code> y <code>FILE</code> a <code>'reportes'@'%'</code> sobre <code>*.*</code>.",
    initialState: {
      users: [
        ROOT_USER,
        {
          user: 'cron_job', host: 'localhost', password: 'ok',
          grants: [
            { priv: 'SELECT', scopeType: 'db', db: 'arepazo', object: '*' },
            { priv: 'SHUTDOWN', scopeType: 'global', db: '*', object: '*' }
          ]
        },
        {
          user: 'reportes', host: '%', password: 'ok',
          grants: [
            { priv: 'SELECT', scopeType: 'db', db: 'tienda', object: '*' },
            { priv: 'FILE', scopeType: 'global', db: '*', object: '*' }
          ]
        }
      ]
    },
    hints: [
      "Audita: SELECT User, Host, Shutdown_priv, File_priv FROM mysql.user;",
      "Solución: REVOKE SHUTDOWN ON *.* FROM 'cron_job'@'localhost'; REVOKE FILE ON *.* FROM 'reportes'@'%';"
    ],
    solutionSql: "REVOKE SHUTDOWN ON *.* FROM 'cron_job'@'localhost';\nREVOKE FILE ON *.* FROM 'reportes'@'%';",
    validate(engine) {
      if (engine.userHasAnyPriv('cron_job', 'localhost', 'SHUTDOWN')) return { passed: false, feedback: "'cron_job'@'localhost' sigue teniendo SHUTDOWN." };
      if (engine.userHasAnyPriv('reportes', '%', 'FILE')) return { passed: false, feedback: "'reportes'@'%' sigue teniendo FILE." };
      if (!engine.userHasExactPriv('cron_job', 'localhost', 'SELECT', { scopeType: 'db', db: 'arepazo', object: '*' }) ||
          !engine.userHasExactPriv('reportes', '%', 'SELECT', { scopeType: 'db', db: 'tienda', object: '*' })) {
        return { passed: false, feedback: "Mantén sus permisos SELECT legítimos." };
      }
      return { passed: true, feedback: "¡Auditoría doble resuelta con éxito!" };
    }
  },
  {
    id: 67, code: 'B7', tier: 5, type: 'BASTIONADO', tileX: 3, tileY: 21,
    title: 'Acotar Host Remoto y Forzar SSL',
    concepts: ['RENAME USER', 'REQUIRE SSL'],
    narrative: 'La cuenta administrativa \'admin_remoto\'@\'%\' acepta conexiones desde cualquier país y sin cifrado TLS.',
    objective: "Restringe su origen renombrando <code>'admin_remoto'@'%'</code> a <code>'admin_remoto'@'192.168.1.%'</code> y aplica <code>REQUIRE SSL</code>.",
    initialState: {
      users: [ROOT_USER, { user: 'admin_remoto', host: '%', password: 'ok', grants: [{ priv: 'SELECT', scopeType: 'db', db: 'arepazo', object: '*' }] }]
    },
    hints: [
      "1) RENAME USER 'admin_remoto'@'%' TO 'admin_remoto'@'192.168.1.%';",
      "2) ALTER USER 'admin_remoto'@'192.168.1.%' REQUIRE SSL;"
    ],
    solutionSql: "RENAME USER 'admin_remoto'@'%' TO 'admin_remoto'@'192.168.1.%';\nALTER USER 'admin_remoto'@'192.168.1.%' REQUIRE SSL;",
    validate(engine) {
      if (engine.hasUser('admin_remoto', '%')) return { passed: false, feedback: "Todavía existe 'admin_remoto'@'%'" };
      const u = engine.getUser('admin_remoto', '192.168.1.%');
      if (!u || !u.requireSSL) return { passed: false, feedback: "Renombra a 'admin_remoto'@'192.168.1.%' y exige REQUIRE SSL." };
      return { passed: true, feedback: "¡Cuenta blindada por subred y cifrado TLS!" };
    }
  },
  {
    id: 68, code: 'B8', tier: 5, type: 'BASTIONADO', tileX: 14, tileY: 24,
    title: 'Erradicar Cuenta Compartida',
    concepts: ['Trazabilidad Individual', 'DROP USER', 'CREATE USER'],
    narrative: 'Eva y Leo estaban compartiendo la misma cuenta \'equipo_dev\'@\'%\', rompiendo la trazabilidad y responsabilidad individual exigida en producción.',
    objective: "Elimina la cuenta compartida <code>'equipo_dev'@'%'</code> y crea dos cuentas individuales en subred: <code>'dev_eva'@'192.168.1.%'</code> (clave <code>'Eva#2026!'</code>) y <code>'dev_leo'@'192.168.1.%'</code> (clave <code>'Leo#2026!'</code>).",
    initialState: {
      users: [ROOT_USER, { user: 'equipo_dev', host: '%', password: 'shared', grants: [{ priv: 'DROP', scopeType: 'db', db: 'arepazo', object: '*', withGrantOption: true }] }]
    },
    hints: [
      "1) DROP USER 'equipo_dev'@'%';",
      "2) CREATE USER 'dev_eva'@'192.168.1.%' IDENTIFIED BY 'Eva#2026!';",
      "3) CREATE USER 'dev_leo'@'192.168.1.%' IDENTIFIED BY 'Leo#2026!';"
    ],
    solutionSql: "DROP USER 'equipo_dev'@'%';\nCREATE USER 'dev_eva'@'192.168.1.%' IDENTIFIED BY 'Eva#2026!';\nCREATE USER 'dev_leo'@'192.168.1.%' IDENTIFIED BY 'Leo#2026!';",
    validate(engine) {
      if (engine.hasUser('equipo_dev', '%')) return { passed: false, feedback: "Aún existe la cuenta compartida 'equipo_dev'@'%'" };
      const eva = engine.getUser('dev_eva', '192.168.1.%');
      const leo = engine.getUser('dev_leo', '192.168.1.%');
      if (!eva || eva.password !== 'Eva#2026!') return { passed: false, feedback: "Falta crear 'dev_eva'@'192.168.1.%' con clave 'Eva#2026!'." };
      if (!leo || leo.password !== 'Leo#2026!') return { passed: false, feedback: "Falta crear 'dev_leo'@'192.168.1.%' con clave 'Leo#2026!'." };
      return { passed: true, feedback: "¡Trazabilidad individual restaurada!" };
    }
  },
  {
    id: 69, code: 'B9', tier: 5, type: 'VULNERABILIDAD', tileX: 10, tileY: 23,
    title: 'Caza de Puerta Trasera (Backdoor)',
    concepts: ['Auditoría mysql.user', 'Super_priv', 'Grant_priv', 'DROP USER'],
    narrative: 'Un intruso dejó una cuenta oculta en mysql.user con Super_priv = \'Y\' y Grant_priv = \'Y\' accesible desde \'%\'. Localízala y elimínala.',
    objective: "Ejecuta <code>SELECT User, Host, Super_priv, Grant_priv FROM mysql.user;</code>, localiza la puerta trasera distinta de root y elimínala con <code>DROP USER</code>.",
    initialState: {
      users: [
        ROOT_USER,
        { user: 'app_web', host: '192.168.1.%', password: 'ok', grants: [{ priv: 'SELECT', scopeType: 'db', db: 'arepazo', object: '*' }] },
        { user: 'sys_backdoor', host: '%', password: 'evil', allGlobal: true, withGrantOption: true }
      ]
    },
    hints: [
      "Audita: SELECT User, Host, Super_priv, Grant_priv FROM mysql.user WHERE Super_priv = 'Y';",
      "Solución: DROP USER 'sys_backdoor'@'%';"
    ],
    solutionSql: "DROP USER 'sys_backdoor'@'%';",
    validate(engine) {
      if (engine.hasUser('sys_backdoor', '%')) return { passed: false, feedback: "La puerta trasera 'sys_backdoor'@'%' sigue activa." };
      if (!engine.hasUser('root', 'localhost') || !engine.hasUser('app_web', '192.168.1.%')) return { passed: false, feedback: "No borres cuentas legítimas." };
      return { passed: true, feedback: "¡Puerta trasera erradicada del bastión!" };
    }
  },
  {
    id: 70, code: 'B10', tier: 5, type: 'VULNERABILIDAD', tileX: 6, tileY: 23,
    title: 'Rol Infiltrado en Auditor Externo',
    concepts: ['APPLICABLE_ROLES', 'REVOKE rol', 'PASSWORD EXPIRE'],
    narrative: 'La cuenta \'externo_audit\'@\'%\' recibió por error el rol administrativo \'rol_admin_bd\'. Además debemos obligarle a renovar su contraseña.',
    objective: "Audita <code>information_schema.APPLICABLE_ROLES</code>, revoca <code>'rol_admin_bd'</code> de <code>'externo_audit'@'%'</code> y aplica <code>PASSWORD EXPIRE</code> a su cuenta.",
    initialState: {
      users: [ROOT_USER, { user: 'externo_audit', host: '%', password: 'ok', roles: ['rol_analista', 'rol_admin_bd'] }],
      roles: [
        { name: 'rol_analista', grants: [{ priv: 'SELECT', scopeType: 'db', db: 'arepazo', object: '*' }] },
        { name: 'rol_admin_bd', grants: [{ priv: 'ALL PRIVILEGES', scopeType: 'global', db: '*', object: '*' }] }
      ]
    },
    hints: [
      "Audita: SELECT * FROM information_schema.APPLICABLE_ROLES;",
      "Solución: REVOKE 'rol_admin_bd' FROM 'externo_audit'@'%'; ALTER USER 'externo_audit'@'%' PASSWORD EXPIRE;"
    ],
    solutionSql: "REVOKE 'rol_admin_bd' FROM 'externo_audit'@'%';\nALTER USER 'externo_audit'@'%' PASSWORD EXPIRE;",
    validate(engine) {
      const u = engine.getUser('externo_audit', '%');
      if (u.roles.has('rol_admin_bd')) return { passed: false, feedback: "Aún tiene asignado 'rol_admin_bd'." };
      if (!u.roles.has('rol_analista')) return { passed: false, feedback: "Conserva su rol legítimo 'rol_analista'." };
      if (!u.passwordExpired) return { passed: false, feedback: "Falta aplicar PASSWORD EXPIRE." };
      return { passed: true, feedback: "¡Rol infiltrado retirado y clave marcada para rotación!" };
    }
  },
  {
    id: 71, code: 'B11', tier: 5, type: 'BASTIONADO', tileX: 2, tileY: 23,
    title: 'Purga de Entornos Residuales',
    concepts: ['SHOW DATABASES', 'DROP DATABASE', 'DROP USER'],
    narrative: 'En producción se han colado dos bases de datos de pruebas (test y sandbox_dev) junto con la cuenta \'guest_test\'@\'%\'. Limpia el servidor.',
    objective: "Audita con <code>SHOW DATABASES;</code> y elimina las bases de datos <code>test</code> y <code>sandbox_dev</code>, además del usuario <code>'guest_test'@'%'</code>.",
    initialState: {
      includeTestDb: true,
      extraDbs: { sandbox_dev: { tables: { tmp: ['id'] }, procedures: [], functions: [] } },
      users: [ROOT_USER, { user: 'guest_test', host: '%', password: '123' }]
    },
    hints: [
      "Ejecuta SHOW DATABASES; para verlas.",
      "Solución: DROP DATABASE test; DROP DATABASE sandbox_dev; DROP USER 'guest_test'@'%';"
    ],
    solutionSql: "DROP DATABASE IF EXISTS test;\nDROP DATABASE IF EXISTS sandbox_dev;\nDROP USER IF EXISTS 'guest_test'@'%';",
    validate(engine) {
      if (engine.databases.test || engine.databases.sandbox_dev) return { passed: false, feedback: "Aún queda 'test' o 'sandbox_dev' en SHOW DATABASES." };
      if (engine.hasUser('guest_test', '%')) return { passed: false, feedback: "Todavía existe 'guest_test'@'%'" };
      if (!engine.databases.arepazo || !engine.databases.tienda) return { passed: false, feedback: "¡Has borrado una BD de producción! Reinicia." };
      return { passed: true, feedback: "¡Entornos residuales purgados sin tocar producción!" };
    }
  },
  {
    id: 72, code: 'B12', tier: 5, type: 'BASTIONADO', tileX: 14, tileY: 27,
    title: 'Defensa en Profundidad para API Móvil',
    concepts: ['REVOKE DELETE, DROP, ALTER', 'REQUIRE SSL', 'PASSWORD EXPIRE'],
    narrative: 'La cuenta \'api_movil\'@\'%\' acumula privilegios destructivos sobre arepazo.*, viaja sin SSL y usa una clave antigua.',
    objective: "Revoca <code>DELETE, DROP, ALTER</code> sobre <code>arepazo.*</code> a <code>'api_movil'@'%'</code>, exige <code>REQUIRE SSL</code> y fuerza <code>PASSWORD EXPIRE</code>.",
    initialState: {
      users: [
        ROOT_USER,
        {
          user: 'api_movil', host: '%', password: 'old',
          grants: [
            { priv: 'SELECT', scopeType: 'db', db: 'arepazo', object: '*' },
            { priv: 'INSERT', scopeType: 'db', db: 'arepazo', object: '*' },
            { priv: 'DELETE', scopeType: 'db', db: 'arepazo', object: '*' },
            { priv: 'DROP', scopeType: 'db', db: 'arepazo', object: '*' },
            { priv: 'ALTER', scopeType: 'db', db: 'arepazo', object: '*' }
          ]
        }
      ]
    },
    hints: [
      "1) REVOKE DELETE, DROP, ALTER ON arepazo.* FROM 'api_movil'@'%';",
      "2) ALTER USER 'api_movil'@'%' REQUIRE SSL PASSWORD EXPIRE;"
    ],
    solutionSql: "REVOKE DELETE, DROP, ALTER ON arepazo.* FROM 'api_movil'@'%';\nALTER USER 'api_movil'@'%' REQUIRE SSL PASSWORD EXPIRE;",
    validate(engine) {
      const u = engine.getUser('api_movil', '%');
      if (engine.userHasAnyPriv('api_movil', '%', 'DELETE') || engine.userHasAnyPriv('api_movil', '%', 'DROP') || engine.userHasAnyPriv('api_movil', '%', 'ALTER')) {
        return { passed: false, feedback: "'api_movil'@'%' aún tiene DELETE, DROP o ALTER." };
      }
      if (!u.requireSSL || !u.passwordExpired) return { passed: false, feedback: "Falta exigir REQUIRE SSL y PASSWORD EXPIRE." };
      if (!engine.userHasExactPriv('api_movil', '%', 'SELECT', { scopeType: 'db', db: 'arepazo', object: '*' })) return { passed: false, feedback: "Mantén SELECT e INSERT." };
      return { passed: true, feedback: "¡Defensa en profundidad completada en tres capas!" };
    }
  },
  {
    id: 73, code: 'B13', tier: 5, type: 'VULNERABILIDAD', tileX: 11, tileY: 27,
    title: 'Parchear Fuga RGPD + RLS en Vista',
    concepts: ['information_schema.VIEWS', 'CREATE OR REPLACE VIEW', 'RGPD + CHECK OPTION'],
    narrative: 'La vista arepazo.vista_empleados_publico está filtrando la columna confidencial dni y carece de WITH CHECK OPTION para sucursal_id = 1.',
    objective: "Audita <code>information_schema.VIEWS</code> y repara <code>arepazo.vista_empleados_publico</code> dejando solo <code>id, nombre, email, sucursal_id</code> con <code>WHERE sucursal_id = 1 WITH CHECK OPTION</code>.",
    initialState: {
      views: [{
        db: 'arepazo', name: 'vista_empleados_publico',
        sql: 'SELECT id, nombre, email, dni, sucursal_id FROM arepazo.empleados WHERE sucursal_id = 1',
        columns: ['id', 'nombre', 'email', 'dni', 'sucursal_id'], sourceTable: 'arepazo.empleados',
        whereClause: 'sucursal_id = 1', withCheckOption: false
      }]
    },
    hints: [
      "Usa CREATE OR REPLACE VIEW quitando dni y añadiendo WITH CHECK OPTION.",
      "Solución: CREATE OR REPLACE VIEW arepazo.vista_empleados_publico AS SELECT id, nombre, email, sucursal_id FROM arepazo.empleados WHERE sucursal_id = 1 WITH CHECK OPTION;"
    ],
    solutionSql: "CREATE OR REPLACE VIEW arepazo.vista_empleados_publico AS SELECT id, nombre, email, sucursal_id FROM arepazo.empleados WHERE sucursal_id = 1 WITH CHECK OPTION;",
    validate(engine) {
      const v = engine.getView('arepazo', 'vista_empleados_publico');
      if (!v) return { passed: false, feedback: "La vista debe existir." };
      if (v.columns.includes('dni') || v.columns.includes('salario') || v.columns.includes('*')) {
        return { passed: false, feedback: "Elimina la columna confidencial dni de la vista." };
      }
      if (!['id', 'nombre', 'email', 'sucursal_id'].every(c => v.columns.includes(c)) || !/sucursal_id\s*=\s*1\b/i.test(v.whereClause) || !v.withCheckOption) {
        return { passed: false, feedback: "Proyecta id, nombre, email, sucursal_id con WHERE sucursal_id = 1 WITH CHECK OPTION." };
      }
      return { passed: true, feedback: "¡Fuga RGPD y de integridad en vista parcheadas!" };
    }
  },
  {
    id: 74, code: 'B14', tier: 5, type: 'BASTIONADO', tileX: 8, tileY: 27,
    title: 'Cuenta de Auditoría de Seguridad',
    concepts: ['CREATE USER + SSL', 'GRANT SELECT ON mysql.user', 'PROCESS'],
    narrative: 'Despliega una cuenta local de auditoría de solo lectura para inspeccionar cuentas del sistema y procesos activos sin poder modificar nada.',
    objective: "Crea <code>'auditor_sec'@'localhost'</code> con clave <code>'AuditSec#2026'</code> y <code>REQUIRE SSL</code>, y concédele únicamente <code>SELECT</code> sobre <code>mysql.user</code> y <code>PROCESS</code> sobre <code>*.*</code>.",
    initialState: {},
    hints: [
      "1) CREATE USER 'auditor_sec'@'localhost' IDENTIFIED BY 'AuditSec#2026' REQUIRE SSL;",
      "2) GRANT SELECT ON mysql.user TO 'auditor_sec'@'localhost';",
      "3) GRANT PROCESS ON *.* TO 'auditor_sec'@'localhost';"
    ],
    solutionSql: "CREATE USER 'auditor_sec'@'localhost' IDENTIFIED BY 'AuditSec#2026' REQUIRE SSL;\nGRANT SELECT ON mysql.user TO 'auditor_sec'@'localhost';\nGRANT PROCESS ON *.* TO 'auditor_sec'@'localhost';",
    validate(engine) {
      const u = engine.getUser('auditor_sec', 'localhost');
      if (!u || u.password !== 'AuditSec#2026' || !u.requireSSL) {
        return { passed: false, feedback: "Crea 'auditor_sec'@'localhost' con contraseña 'AuditSec#2026' y REQUIRE SSL." };
      }
      if (!engine.userHasExactPriv('auditor_sec', 'localhost', 'SELECT', { scopeType: 'table', db: 'mysql', object: 'user' }) ||
          !engine.userHasExactPriv('auditor_sec', 'localhost', 'PROCESS', { scopeType: 'global', db: '*', object: '*' })) {
        return { passed: false, feedback: "Concede SELECT sobre mysql.user y PROCESS sobre *.*." };
      }
      if (u.grants.length > 2) return { passed: false, feedback: "No añadas privilegios extra (sin SUPER, FILE ni GRANT OPTION)." };
      return { passed: true, feedback: "¡Cuenta de auditoría de seguridad desplegada a la perfección!" };
    }
  },
  {
    id: 75, code: 'B15', tier: 5, type: 'JEFE FINAL', tileX: 3, tileY: 27,
    title: 'Arquitectura RBAC Maestra: El Arepazo',
    concepts: ['CREATE ROLE', 'CREATE USER + SSL', 'GRANT TO rol', 'GRANT rol TO user', 'SET DEFAULT ROLE'],
    narrative: 'Has atravesado el Sello del Altar Final. Despliega desde cero la arquitectura segura del Jefe de El Arepazo integrando todo el RA3 en una sola operación maestra.',
    objective: "1) Crea <code>'rol_jefe'</code> con <code>SELECT, INSERT, UPDATE, DELETE</code> en <code>arepazo.menu</code> y <code>DELETE</code> en <code>arepazo.pedidos</code>.<br>2) Crea <code>'jefe_arepazo'@'192.168.1.%'</code> con clave <code>'BastionDCL#2026'</code> y <code>REQUIRE SSL</code>.<br>3) Asigna <code>'rol_jefe'</code> a <code>'jefe_arepazo'@'192.168.1.%'</code> y establécelo como <code>DEFAULT ROLE</code>.",
    initialState: {},
    hints: [
      "Paso 1: CREATE ROLE 'rol_jefe'; GRANT SELECT, INSERT, UPDATE, DELETE ON arepazo.menu TO 'rol_jefe'; GRANT DELETE ON arepazo.pedidos TO 'rol_jefe';",
      "Paso 2: CREATE USER 'jefe_arepazo'@'192.168.1.%' IDENTIFIED BY 'BastionDCL#2026' REQUIRE SSL;",
      "Paso 3: GRANT 'rol_jefe' TO 'jefe_arepazo'@'192.168.1.%'; SET DEFAULT ROLE 'rol_jefe' FOR 'jefe_arepazo'@'192.168.1.%';"
    ],
    solutionSql: "CREATE ROLE 'rol_jefe';\nGRANT SELECT, INSERT, UPDATE, DELETE ON arepazo.menu TO 'rol_jefe';\nGRANT DELETE ON arepazo.pedidos TO 'rol_jefe';\nCREATE USER 'jefe_arepazo'@'192.168.1.%' IDENTIFIED BY 'BastionDCL#2026' REQUIRE SSL;\nGRANT 'rol_jefe' TO 'jefe_arepazo'@'192.168.1.%';\nSET DEFAULT ROLE 'rol_jefe' FOR 'jefe_arepazo'@'192.168.1.%';",
    validate(engine) {
      if (!engine.hasRole('rol_jefe')) return { passed: false, feedback: "Paso 1: Falta crear 'rol_jefe'." };
      for (const p of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
        if (!engine.roleHasExactPriv('rol_jefe', p, { scopeType: 'table', db: 'arepazo', object: 'menu' })) {
          return { passed: false, feedback: `Paso 1: Falta ${p} en arepazo.menu para 'rol_jefe'.` };
        }
      }
      if (!engine.roleHasExactPriv('rol_jefe', 'DELETE', { scopeType: 'table', db: 'arepazo', object: 'pedidos' })) {
        return { passed: false, feedback: "Paso 1: Falta DELETE en arepazo.pedidos para 'rol_jefe'." };
      }
      const u = engine.getUser('jefe_arepazo', '192.168.1.%');
      if (!u || u.password !== 'BastionDCL#2026' || !u.requireSSL) {
        return { passed: false, feedback: "Paso 2: Crea 'jefe_arepazo'@'192.168.1.%' con clave 'BastionDCL#2026' y REQUIRE SSL." };
      }
      if (!u.roles.has('rol_jefe')) return { passed: false, feedback: "Paso 3: Falta asignar 'rol_jefe' a 'jefe_arepazo'@'192.168.1.%'." };
      if (u.defaultRole !== 'rol_jefe' && u.defaultRole !== 'ALL') {
        return { passed: false, feedback: "Paso 3: Falta SET DEFAULT ROLE 'rol_jefe' FOR 'jefe_arepazo'@'192.168.1.%'." };
      }
      return { passed: true, feedback: "¡BASTIÓN DE OBSIDIANA CONQUISTADO! Dominio absoluto de la seguridad y el DCL en MariaDB (RA3)." };
    }
  },

  // =====================================================================
  // BLOQUES-PUERTA DESTRUCTIBLES (P1–P5): Destruye estos bloques resolviendo
  // su ejercicio DCL para abrir paso a la siguiente zona y forjar el siguiente pico!
  // =====================================================================
  {
    id: 76, code: 'P1', tier: 1, xp: 15, isGate: true, gateId: 'gate_iron', type: 'PUERTA',
    tileX: 14, tileY: 6,
    title: 'Bloque Puerta: Acceso a la Cantera',
    concepts: ['CREATE USER @localhost', 'DROP USER anónimo'],
    narrative: '¡Dos enormes bloques sellados cierran el paso hacia la Cantera de Piedra (Hierro)! Para destruirlos con tu pico debes asegurar el mecanismo de autenticación de la entrada.',
    objective: "1) Crea la cuenta local <code>'guardia_cantera'@'localhost'</code> con contraseña <code>'Piedra#2026'</code>.<br>2) Elimina la cuenta anónima <code>''@'localhost'</code> que bloquea la cerradura.",
    initialState: {
      users: [ROOT_USER, { user: '', host: 'localhost', password: '' }]
    },
    hints: [
      "1) CREATE USER 'guardia_cantera'@'localhost' IDENTIFIED BY 'Piedra#2026';",
      "2) DROP USER ''@'localhost';",
      "Puedes ejecutar ambas sentencias separadas por punto y coma (;)."
    ],
    solutionSql: "CREATE USER 'guardia_cantera'@'localhost' IDENTIFIED BY 'Piedra#2026';\nDROP USER ''@'localhost';",
    validate(engine) {
      const u = engine.getUser('guardia_cantera', 'localhost');
      if (!u || u.password !== 'Piedra#2026') return { passed: false, feedback: "Falta crear 'guardia_cantera'@'localhost' con contraseña 'Piedra#2026'." };
      if (Array.from(engine.users.values()).some(x => x.user === '')) return { passed: false, feedback: "Todavía queda la cuenta anónima ''@'localhost'. Bórrala con DROP USER ''@'localhost';" };
      return { passed: true, feedback: "¡BLOQUE PUERTA P1 DESTRUIDO! Paso abierto a la Cantera de Hierro y Pico de Piedra forjado." };
    }
  },
  {
    id: 77, code: 'P2', tier: 2, xp: 20, isGate: true, gateId: 'gate_gold', type: 'PUERTA',
    tileX: 28, tileY: 6,
    title: 'Bloque Puerta: Acceso a la Galería Dorada',
    concepts: ['REVOKE DROP, DELETE', 'GRANT SELECT, INSERT'],
    narrative: 'El muro de acceso a la Galería Dorada (Oro) está tapiado con bloques de hierro reforzado. Corrige los privilegios de la cuenta guardiana para hacerlos estallar.',
    objective: "Sobre <code>arepazo.pedidos</code>, revoca <code>DROP</code> y <code>DELETE</code> a <code>'llave_oro'@'%'</code> y asegúrate de que tenga únicamente <code>SELECT</code> e <code>INSERT</code>.",
    initialState: {
      users: [
        ROOT_USER,
        {
          user: 'llave_oro', host: '%', password: 'ok',
          grants: [
            { priv: 'SELECT', scopeType: 'table', db: 'arepazo', object: 'pedidos' },
            { priv: 'DELETE', scopeType: 'table', db: 'arepazo', object: 'pedidos' },
            { priv: 'DROP', scopeType: 'table', db: 'arepazo', object: 'pedidos' }
          ]
        }
      ]
    },
    hints: [
      "1) REVOKE DELETE, DROP ON arepazo.pedidos FROM 'llave_oro'@'%';",
      "2) GRANT INSERT ON arepazo.pedidos TO 'llave_oro'@'%';"
    ],
    solutionSql: "REVOKE DELETE, DROP ON arepazo.pedidos FROM 'llave_oro'@'%';\nGRANT INSERT ON arepazo.pedidos TO 'llave_oro'@'%';",
    validate(engine) {
      const u = engine.getUser('llave_oro', '%');
      if (engine.userHasAnyPriv('llave_oro', '%', 'DELETE') || engine.userHasAnyPriv('llave_oro', '%', 'DROP')) {
        return { passed: false, feedback: "'llave_oro'@'%' todavía tiene DELETE o DROP." };
      }
      if (!engine.userHasExactPriv('llave_oro', '%', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'pedidos' }) ||
          !engine.userHasExactPriv('llave_oro', '%', 'INSERT', { scopeType: 'table', db: 'arepazo', object: 'pedidos' }) ||
          u.grants.length !== 2) {
        return { passed: false, feedback: "'llave_oro'@'%' debe tener exactamente SELECT e INSERT sobre arepazo.pedidos." };
      }
      return { passed: true, feedback: "¡BLOQUE PUERTA P2 DESTRUIDO! Galería Dorada desbloqueada y Pico de Hierro forjado." };
    }
  },
  {
    id: 78, code: 'P3', tier: 3, xp: 25, isGate: true, gateId: 'gate_diamond', type: 'PUERTA',
    tileX: 35, tileY: 17,
    title: 'Bloque Puerta: Descenso a Diamante',
    concepts: ['CREATE ROLE', 'GRANT TO rol', 'GRANT rol TO user', 'SET DEFAULT ROLE'],
    narrative: 'El acceso subterráneo a la Cámara de Diamante está sellado por bloques dorados con cerradura RBAC. Configura y activa el rol llave para demolerlos.',
    objective: "1) Crea el rol <code>'rol_llave_diamante'</code> con <code>SELECT</code> sobre <code>arepazo.menu</code>.<br>2) Asígnalo a <code>'explorador'@'localhost'</code> y establécelo como su <code>DEFAULT ROLE</code>.",
    initialState: {
      users: [ROOT_USER, { user: 'explorador', host: 'localhost', password: 'ok' }]
    },
    hints: [
      "1) CREATE ROLE 'rol_llave_diamante'; GRANT SELECT ON arepazo.menu TO 'rol_llave_diamante';",
      "2) GRANT 'rol_llave_diamante' TO 'explorador'@'localhost';",
      "3) SET DEFAULT ROLE 'rol_llave_diamante' FOR 'explorador'@'localhost';"
    ],
    solutionSql: "CREATE ROLE 'rol_llave_diamante';\nGRANT SELECT ON arepazo.menu TO 'rol_llave_diamante';\nGRANT 'rol_llave_diamante' TO 'explorador'@'localhost';\nSET DEFAULT ROLE 'rol_llave_diamante' FOR 'explorador'@'localhost';",
    validate(engine) {
      if (!engine.hasRole('rol_llave_diamante')) return { passed: false, feedback: "Falta crear 'rol_llave_diamante'." };
      if (!engine.roleHasExactPriv('rol_llave_diamante', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'menu' })) {
        return { passed: false, feedback: "Concede SELECT sobre arepazo.menu al rol 'rol_llave_diamante'." };
      }
      const u = engine.getUser('explorador', 'localhost');
      if (!u?.roles.has('rol_llave_diamante')) return { passed: false, feedback: "Asigna 'rol_llave_diamante' a 'explorador'@'localhost'." };
      if (u.defaultRole !== 'rol_llave_diamante' && u.defaultRole !== 'ALL') return { passed: false, feedback: "Establece 'rol_llave_diamante' como DEFAULT ROLE de 'explorador'@'localhost'." };
      return { passed: true, feedback: "¡BLOQUE PUERTA P3 DESTRUIDO! Cámara de Diamante abierta y Pico Encantado forjado." };
    }
  },
  {
    id: 79, code: 'P4', tier: 4, xp: 35, isGate: true, gateId: 'gate_obsidian', type: 'PUERTA',
    tileX: 16, tileY: 22,
    title: 'Bloque Puerta: Entrada al Bastión de Obsidiana',
    concepts: ['CREATE VIEW', 'WITH CHECK OPTION', 'GRANT SELECT ON vista'],
    narrative: 'Bloques de cristal de diamante blindan la entrada al Bastión de Obsidiana. Construye una vista blindada con RLS y WITH CHECK OPTION para pulverizar la barrera.',
    objective: "1) Crea <code>arepazo.vista_acceso_bastion</code> seleccionando <code>id, nombre, precio</code> de <code>arepazo.menu</code> con <code>WHERE disponible = 1 WITH CHECK OPTION</code>.<br>2) Concede <code>SELECT</code> sobre esa vista a <code>'centinela'@'localhost'</code>.",
    initialState: {
      users: [ROOT_USER, { user: 'centinela', host: 'localhost', password: 'ok' }]
    },
    hints: [
      "1) CREATE VIEW arepazo.vista_acceso_bastion AS SELECT id, nombre, precio FROM arepazo.menu WHERE disponible = 1 WITH CHECK OPTION;",
      "2) GRANT SELECT ON arepazo.vista_acceso_bastion TO 'centinela'@'localhost';"
    ],
    solutionSql: "CREATE VIEW arepazo.vista_acceso_bastion AS SELECT id, nombre, precio FROM arepazo.menu WHERE disponible = 1 WITH CHECK OPTION;\nGRANT SELECT ON arepazo.vista_acceso_bastion TO 'centinela'@'localhost';",
    validate(engine) {
      const v = engine.getView('arepazo', 'vista_acceso_bastion');
      if (!v) return { passed: false, feedback: "Falta crear arepazo.vista_acceso_bastion." };
      if (v.columns.includes('*') || v.columns.includes('coste_interno')) return { passed: false, feedback: "Proyecta solo id, nombre, precio (sin coste_interno)." };
      if (!/disponible\s*=\s*1\b/i.test(v.whereClause) || !v.withCheckOption) return { passed: false, feedback: "Incluye WHERE disponible = 1 WITH CHECK OPTION." };
      if (!engine.userHasExactPriv('centinela', 'localhost', 'SELECT', { scopeType: 'table', db: 'arepazo', object: 'vista_acceso_bastion' })) {
        return { passed: false, feedback: "Concede SELECT sobre la vista a 'centinela'@'localhost'." };
      }
      return { passed: true, feedback: "¡BLOQUE PUERTA P4 DESTRUIDO! Bastión de Obsidiana abierto y Pico de Diamante forjado." };
    }
  },
  {
    id: 80, code: 'P5', tier: 5, xp: 45, isGate: true, gateId: 'gate_boss', type: 'PUERTA',
    tileX: 6, tileY: 26,
    title: 'Bloque Puerta: Sello del Altar Final',
    concepts: ['REVOKE FILE, SUPER', 'ACCOUNT LOCK', 'DROP DATABASE test'],
    narrative: 'El último muro de obsidiana rúnica protege el Altar del Jefe Final (B15). Demuestra tus dotes de bastionado neutralizando la cuenta comprometida y la BD de pruebas.',
    objective: "1) Revoca <code>FILE</code> y <code>SUPER</code> sobre <code>*.*</code> a <code>'intruso_nucleo'@'%'</code>.<br>2) Bloquea su cuenta con <code>ACCOUNT LOCK</code>.<br>3) Elimina la base de datos <code>test</code>.",
    initialState: {
      includeTestDb: true,
      users: [
        ROOT_USER,
        {
          user: 'intruso_nucleo', host: '%', password: 'bad',
          grants: [
            { priv: 'FILE', scopeType: 'global', db: '*', object: '*' },
            { priv: 'SUPER', scopeType: 'global', db: '*', object: '*' }
          ]
        }
      ]
    },
    hints: [
      "1) REVOKE FILE, SUPER ON *.* FROM 'intruso_nucleo'@'%';",
      "2) ALTER USER 'intruso_nucleo'@'%' ACCOUNT LOCK;",
      "3) DROP DATABASE IF EXISTS test;"
    ],
    solutionSql: "REVOKE FILE, SUPER ON *.* FROM 'intruso_nucleo'@'%';\nALTER USER 'intruso_nucleo'@'%' ACCOUNT LOCK;\nDROP DATABASE IF EXISTS test;",
    validate(engine) {
      const u = engine.getUser('intruso_nucleo', '%');
      if (!u) return { passed: false, feedback: "No borres 'intruso_nucleo'@'%', bloquéalo con ACCOUNT LOCK tras revocarle FILE y SUPER." };
      if (engine.userHasAnyPriv('intruso_nucleo', '%', 'FILE') || engine.userHasAnyPriv('intruso_nucleo', '%', 'SUPER')) {
        return { passed: false, feedback: "Aún conserva FILE o SUPER sobre *.*." };
      }
      if (!u.locked) return { passed: false, feedback: "Falta bloquear 'intruso_nucleo'@'%' con ACCOUNT LOCK." };
      if (engine.databases.test) return { passed: false, feedback: "Falta eliminar la base de datos test (DROP DATABASE test;)." };
      return { passed: true, feedback: "¡SELLO DEL ALTAR FINAL DESTRUIDO! El paso hacia el Jefe Final B15 está abierto." };
    }
  }
];

export const MINE_MAX_XP = CHALLENGES.reduce((sum, c) => sum + getChallengeXp(c), 0);
