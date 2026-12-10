/**
 * task/js/archers-nand-data.js
 * Datos y motor de lógica SQL fiel al juego de mesa "Arqueras de Nand" (Archers of Nand, Pablo Garaizar).
 * - 7 losetas hexagonales del Valle de Nand (las 7 combinaciones no vacías de 3 colores heráldicos: Rojo, Azul, Amarillo).
 * - Nombres compuestos con las sílabas clásicas (Klif, Dal, Holm, Sten, Vik, Bek, Sand, Nes) para el operador LIKE.
 * - Mazo oficial de 33 cartas de acción (AND, OR, XOR, NOT, COUNT, LIKE, BENGALA).
 * - Evaluador lógico + generador de consulta SQL equivalente en tiempo real.
 */

export const BANNER_COLORS = {
  rojo:     { id: 'rojo',     label: 'Rojo',     hex: '#dc2626', light: '#fca5a5', icon: '🔴' },
  azul:     { id: 'azul',     label: 'Azul',     hex: '#2563eb', light: '#93c5fd', icon: '🔵' },
  amarillo: { id: 'amarillo', label: 'Amarillo', hex: '#eab308', light: '#fef08a', icon: '🟡' }
};

export const BANNER_COLOR_IDS = ['rojo', 'azul', 'amarillo'];

export const LIKE_SYLLABLES = ['Klif', 'Dal', 'Holm', 'Sten', 'Vik', 'Bek', 'Sand', 'Nes'];

/**
 * Las 7 losetas hexagonales del Valle de Nand en disposición de flor (1 central + 6 alrededor).
 * Coordenadas axiales (q, r) para calcular adyacencias exactas de movimiento de guerreros.
 */
export const NAND_TERRITORIES = [
  {
    id: 'klifdalholm',
    nombre: 'Klifdalholm',
    subtitulo: 'Ciudadela Central',
    terreno: 'citadel',
    q: 0, r: 0,
    banners: ['rojo', 'azul', 'amarillo'],
    neighbors: ['stenvik', 'bekdal', 'sandvik', 'nesholm', 'sandbek', 'klifsten']
  },
  {
    id: 'stenvik',
    nombre: 'Stenvik',
    subtitulo: 'Riscos del Norte',
    terreno: 'mountain',
    q: 0, r: -1,
    banners: ['rojo'],
    neighbors: ['klifdalholm', 'klifsten', 'bekdal']
  },
  {
    id: 'bekdal',
    nombre: 'Bekdal',
    subtitulo: 'Arroyo Dorado',
    terreno: 'river',
    q: 1, r: -1,
    banners: ['rojo', 'amarillo'],
    neighbors: ['klifdalholm', 'stenvik', 'sandvik']
  },
  {
    id: 'sandvik',
    nombre: 'Sandvik',
    subtitulo: 'Bahía de Arena',
    terreno: 'bay',
    q: 1, r: 0,
    banners: ['amarillo'],
    neighbors: ['klifdalholm', 'bekdal', 'nesholm']
  },
  {
    id: 'nesholm',
    nombre: 'Nesholm',
    subtitulo: 'Cabo del Islote',
    terreno: 'island',
    q: 0, r: 1,
    banners: ['azul', 'amarillo'],
    neighbors: ['klifdalholm', 'sandvik', 'sandbek']
  },
  {
    id: 'sandbek',
    nombre: 'Sandbek',
    subtitulo: 'Ribera Azul',
    terreno: 'coast',
    q: -1, r: 1,
    banners: ['azul'],
    neighbors: ['klifdalholm', 'nesholm', 'klifsten']
  },
  {
    id: 'klifsten',
    nombre: 'Klifsten',
    subtitulo: 'Acantilado Pétreo',
    terreno: 'cliff',
    q: -1, r: 0,
    banners: ['rojo', 'azul'],
    neighbors: ['klifdalholm', 'stenvik', 'sandbek']
  }
];

export const NAND_TERRITORIES_BY_ID = Object.fromEntries(NAND_TERRITORIES.map(t => [t.id, t]));

/**
 * Definición de los 7 tipos de Carta de Acción (33 cartas en el mazo oficial).
 */
export const ACTION_CARD_DEFS = {
  AND: {
    type: 'AND',
    title: 'AND',
    badge: 'Intersección',
    icon: '∩',
    color: '#2563eb',
    countInDeck: 6,
    desc: 'Elige 2 colores distintos. Selecciona solo los territorios que tengan AMBOS banderines a la vez.'
  },
  OR: {
    type: 'OR',
    title: 'OR',
    badge: 'Unión',
    icon: '∪',
    color: '#059669',
    countInDeck: 5,
    desc: 'Elige 2 colores distintos. Selecciona los territorios que tengan al menos UNO de esos banderines.'
  },
  XOR: {
    type: 'XOR',
    title: 'XOR',
    badge: 'O exclusivo',
    icon: '⊕',
    color: '#7c3aed',
    countInDeck: 5,
    desc: 'Elige 2 colores distintos. Selecciona los territorios que tengan UNO u OTRO color, pero NO ambos.'
  },
  NOT: {
    type: 'NOT',
    title: 'NOT',
    badge: 'Negación',
    icon: '¬',
    color: '#dc2626',
    countInDeck: 6,
    desc: 'Elige 1 color. Selecciona todos los territorios que NO tengan ese banderín.'
  },
  COUNT: {
    type: 'COUNT',
    title: 'COUNT',
    badge: 'Cantidad',
    icon: '#',
    color: '#d97706',
    countInDeck: 4,
    desc: 'Elige un número (1, 2 o 3). Selecciona los territorios con exactamente esa cantidad de banderines.'
  },
  LIKE: {
    type: 'LIKE',
    title: 'LIKE',
    badge: 'Patrón texto',
    icon: '%',
    color: '#0891b2',
    countInDeck: 4,
    desc: 'Elige una sílaba del valle. Selecciona los territorios cuyo nombre contenga esa sílaba.'
  },
  BENGALA: {
    type: 'BENGALA',
    title: 'BENGALA',
    badge: 'Tiro directo',
    icon: '🔥',
    color: '#ea580c',
    countInDeck: 3,
    desc: 'Orden táctica directa: selecciona exactamente 1 territorio intacto concreto por su nombre.'
  }
};

/**
 * Construye y baraja el mazo oficial de 33 cartas de acción.
 */
export function buildShuffledActionDeck() {
  const deck = [];
  let seq = 1;
  for (const def of Object.values(ACTION_CARD_DEFS)) {
    for (let i = 0; i < def.countInDeck; i++) {
      deck.push({ uid: `card_${def.type}_${seq++}`, type: def.type });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/**
 * Evalúa una carta de acción con sus parámetros elegidos y devuelve:
 * - territoryIds: array de ids de territorios intactos que cumplen la consulta
 * - sqlPreview: consulta SQL real equivalente para aprendizaje
 * - valid: boolean
 * - error: string opcional
 */
export function evaluateActionCard(cardType, params = {}, destroyedIds = []) {
  const destroyedSet = new Set(destroyedIds || []);
  const alive = NAND_TERRITORIES.filter(t => !destroyedSet.has(t.id));

  if (cardType === 'AND' || cardType === 'OR' || cardType === 'XOR') {
    const c1 = params.color1;
    const c2 = params.color2;
    if (!c1 || !c2 || c1 === c2) {
      return { valid: false, territoryIds: [], sqlPreview: '', error: 'Elige 2 colores de banderín distintos.' };
    }
    const matches = alive.filter(t => {
      const has1 = t.banners.includes(c1);
      const has2 = t.banners.includes(c2);
      if (cardType === 'AND') return has1 && has2;
      if (cardType === 'OR') return has1 || has2;
      return has1 !== has2; // XOR
    });
    const sqlOp = cardType === 'XOR'
      ? `(banderin_${c1} = 1 XOR banderin_${c2} = 1)`
      : `banderin_${c1} = 1 ${cardType} banderin_${c2} = 1`;
    return {
      valid: true,
      territoryIds: matches.map(t => t.id),
      sqlPreview: `SELECT nombre FROM Valle_Nand WHERE estado = 'intacto' AND ${sqlOp};`
    };
  }

  if (cardType === 'NOT') {
    const c1 = params.color1;
    if (!c1) return { valid: false, territoryIds: [], sqlPreview: '', error: 'Elige 1 color a excluir.' };
    const matches = alive.filter(t => !t.banners.includes(c1));
    return {
      valid: true,
      territoryIds: matches.map(t => t.id),
      sqlPreview: `SELECT nombre FROM Valle_Nand WHERE estado = 'intacto' AND NOT (banderin_${c1} = 1);`
    };
  }

  if (cardType === 'COUNT') {
    const n = Number(params.count);
    if (![1, 2, 3].includes(n)) return { valid: false, territoryIds: [], sqlPreview: '', error: 'Elige 1, 2 o 3 banderines.' };
    const matches = alive.filter(t => t.banners.length === n);
    return {
      valid: true,
      territoryIds: matches.map(t => t.id),
      sqlPreview: `SELECT nombre FROM Valle_Nand WHERE estado = 'intacto' AND num_banderines = ${n};`
    };
  }

  if (cardType === 'LIKE') {
    const syl = params.syllable;
    if (!syl) return { valid: false, territoryIds: [], sqlPreview: '', error: 'Elige una sílaba del valle.' };
    const low = syl.toLowerCase();
    const matches = alive.filter(t => t.nombre.toLowerCase().includes(low));
    return {
      valid: true,
      territoryIds: matches.map(t => t.id),
      sqlPreview: `SELECT nombre FROM Valle_Nand WHERE estado = 'intacto' AND nombre LIKE '%${syl}%';`
    };
  }

  if (cardType === 'BENGALA') {
    const tid = params.territoryId;
    if (!tid || destroyedSet.has(tid)) {
      return { valid: false, territoryIds: [], sqlPreview: '', error: 'Selecciona un territorio intacto en el mapa o la lista.' };
    }
    const terr = NAND_TERRITORIES_BY_ID[tid];
    return {
      valid: true,
      territoryIds: [tid],
      sqlPreview: `SELECT nombre FROM Valle_Nand WHERE nombre = '${terr?.nombre || tid}';`
    };
  }

  return { valid: false, territoryIds: [], sqlPreview: '', error: 'Carta desconocida.' };
}

/**
 * Calcula el coste exacto en flechas y el efecto de una lluvia de flechas de las Arqueras
 * según el reglamento oficial de Arqueras de Nand (las flechas son finitas y NO se recargan):
 * - Solo orcos -> 1 flecha, -1 orco
 * - Vacío -> 2 flechas, 0 bajas (desperdicio)
 * - Solo guerreros -> 3 flechas, -1 guerrero (fuego amigo)
 * - Orcos y guerreros -> 4 flechas, -1 orco y -1 guerrero (fuego cruzado)
 */
export function previewArcherVolley(territoryIds, boardState) {
  let totalArrows = 0;
  let orcsKilled = 0;
  let warriorsLost = 0;
  const breakdown = [];

  for (const tid of territoryIds) {
    const cell = boardState[tid];
    if (!cell || cell.destroyed) continue;
    const hasOrcs = cell.orcs > 0;
    const hasWarriors = cell.warriors > 0;

    let cost = 0;
    let dOrcs = 0;
    let dWarriors = 0;
    let outcome = '';

    if (hasOrcs && !hasWarriors) {
      cost = 1; dOrcs = 1; outcome = 'clean';
    } else if (!hasOrcs && !hasWarriors) {
      cost = 2; outcome = 'wasted';
    } else if (!hasOrcs && hasWarriors) {
      cost = 3; dWarriors = 1; outcome = 'friendly_fire';
    } else {
      cost = 4; dOrcs = 1; dWarriors = 1; outcome = 'crossfire';
    }

    totalArrows += cost;
    orcsKilled += dOrcs;
    warriorsLost += dWarriors;
    breakdown.push({ tid, nombre: NAND_TERRITORIES_BY_ID[tid]?.nombre || tid, cost, dOrcs, dWarriors, outcome });
  }

  return { totalArrows, orcsKilled, warriorsLost, breakdown };
}

/**
 * Resuelve el combate cuerpo a cuerpo al final de una ronda y la destrucción de territorios
 * según el reglamento oficial de Arqueras de Nand:
 * - Cada 1 Orco elimina a 2 Guerreros antes de caer.
 * - Si quedan MÁS DE 3 ORCOS (es decir, 4 o más orcos) en un territorio intacto, el territorio se destruye.
 */
export function resolveMeleeAndDestruction(boardState) {
  const next = {};
  const events = [];
  let newlyDestroyed = 0;

  for (const t of NAND_TERRITORIES) {
    const prev = boardState[t.id] || { orcs: 0, warriors: 0, destroyed: false };
    const cell = { ...prev };

    if (!cell.destroyed && cell.orcs > 0 && cell.warriors > 0) {
      const mutualKills = Math.min(cell.orcs, Math.floor(cell.warriors / 2));
      cell.orcs -= mutualKills;
      cell.warriors -= mutualKills * 2;
      let strayLost = 0;
      if (cell.orcs > 0 && cell.warriors > 0) {
        strayLost = cell.warriors;
        cell.warriors = 0;
      }
      events.push({
        type: 'melee',
        tid: t.id,
        nombre: t.nombre,
        orcsKilled: mutualKills,
        warriorsLost: mutualKills * 2 + strayLost
      });
    }

    // Regla oficial: "más de tres orcos" (>= 4 orcos) destruyen el territorio
    if (!cell.destroyed && cell.orcs >= 4) {
      cell.destroyed = true;
      cell.orcs = 0;
      cell.warriors = 0;
      newlyDestroyed++;
      events.push({ type: 'destroyed', tid: t.id, nombre: t.nombre });
    }

    next[t.id] = cell;
  }

  const destroyedCount = Object.values(next).filter(c => c.destroyed).length;
  return { nextBoard: next, events, newlyDestroyed, destroyedCount };
}
