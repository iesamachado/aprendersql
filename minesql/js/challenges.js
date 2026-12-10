import { loadGameBank } from "../../js/game-bank-loader.js";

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


// Retos DCL cargados desde Firebase Firestore (banco_juegos/minesql)
export const CHALLENGES = [];

export function hydrateMineChallenges(rawList) {
  if (!Array.isArray(rawList)) return CHALLENGES;
  const hydrated = rawList.map(item => {
    const { validateSrc, ...rest } = item;
    let validateFn = () => ({ passed: false, feedback: "Validador no disponible." });
    if (typeof validateSrc === "string" && validateSrc.trim()) {
      validateFn = new Function("return (" + validateSrc + ")")();
    }
    return { ...rest, validate: validateFn };
  });
  CHALLENGES.splice(0, CHALLENGES.length, ...hydrated);
  return CHALLENGES;
}

export async function loadMineChallenges(fb = null, options = {}) {
  const data = await loadGameBank("minesql", fb, options);
  if (Array.isArray(data)) {
    hydrateMineChallenges(data);
  }
  return CHALLENGES;
}

export const MINE_MAX_XP = 1580;
