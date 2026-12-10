/**
 * fifasql/js/match-engine.js
 * Motor táctico, formaciones, cartas FIFA, progresión de stats (con rendimientos decrecientes)
 * y simulador de partidos 90 minutos basado en enfrentamientos posicionales y formaciones.
 */

export const OUTFIELD_STAT_LABELS = [
  { key: 'PAC', short: 'RIT', name: 'Ritmo', icon: '⚡' },
  { key: 'SHO', short: 'TIR', name: 'Tiro', icon: '🎯' },
  { key: 'PAS', short: 'PAS', name: 'Pase', icon: '📐' },
  { key: 'DRI', short: 'REG', name: 'Regate', icon: '🪄' },
  { key: 'DEF', short: 'DEF', name: 'Defensa', icon: '🛡️' },
  { key: 'PHY', short: 'FIS', name: 'Físico', icon: '💪' }
];

export const GK_STAT_LABELS = [
  { key: 'DIV', short: 'EST', name: 'Estirada', icon: '🧤' },
  { key: 'HAN', short: 'PAR', name: 'Paradas', icon: '✋' },
  { key: 'KIC', short: 'SAQ', name: 'Saque', icon: '🦶' },
  { key: 'REF', short: 'REF', name: 'Reflejos', icon: '⚡' },
  { key: 'POS', short: 'POS', name: 'Posicionamiento', icon: '🧭' },
  { key: 'SPD', short: 'VEL', name: 'Velocidad', icon: '🏃' }
];

export const POS_ES = {
  GK: 'POR', CB: 'DFC', LB: 'LI', RB: 'LD', LWB: 'CAI', RWB: 'CAD',
  CDM: 'MCD', CM: 'MC', CAM: 'MCO', LM: 'MI', RM: 'MD',
  LW: 'EI', RW: 'ED', CF: 'SD', ST: 'DC'
};

export function getPlayerLine(pos) {
  if (pos === 'GK') return 'GK';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)) return 'DEF';
  if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(pos)) return 'MID';
  return 'FWD';
}

export function getStatMeta(player) {
  return player.pos === 'GK' ? GK_STAT_LABELS : OUTFIELD_STAT_LABELS;
}

/**
 * 6 Formaciones tácticas reales con coordenadas (x%, y%) sobre el campo vertical
 * (y=88% portería propia abajo, y=14% ataque arriba).
 */
export const FORMATIONS = {
  '4-4-2': {
    name: '4-4-2',
    badge: 'Clásica Equilibrada',
    counts: { DEF: 4, MID: 4, FWD: 2 },
    desc: 'Dos líneas de 4 sólidas y doble punta. Gran equilibrio defensivo contra delanteros rivales.',
    slots: [
      { id: 0, role: 'POR', line: 'GK', pref: ['GK'], x: 50, y: 88 },
      { id: 1, role: 'LI', line: 'DEF', pref: ['LB', 'LWB', 'CB'], x: 16, y: 69 },
      { id: 2, role: 'DFC', line: 'DEF', pref: ['CB'], x: 38, y: 72 },
      { id: 3, role: 'DFC', line: 'DEF', pref: ['CB'], x: 62, y: 72 },
      { id: 4, role: 'LD', line: 'DEF', pref: ['RB', 'RWB', 'CB'], x: 84, y: 69 },
      { id: 5, role: 'MI', line: 'MID', pref: ['LM', 'LW', 'CM'], x: 16, y: 45 },
      { id: 6, role: 'MC', line: 'MID', pref: ['CM', 'CDM', 'CAM'], x: 39, y: 48 },
      { id: 7, role: 'MC', line: 'MID', pref: ['CM', 'CDM', 'CAM'], x: 61, y: 48 },
      { id: 8, role: 'MD', line: 'MID', pref: ['RM', 'RW', 'CM'], x: 84, y: 45 },
      { id: 9, role: 'DC', line: 'FWD', pref: ['ST', 'CF', 'LW'], x: 37, y: 19 },
      { id: 10, role: 'DC', line: 'FWD', pref: ['ST', 'CF', 'RW'], x: 63, y: 19 }
    ]
  },
  '4-3-3': {
    name: '4-3-3',
    badge: 'Tridente Ofensivo',
    counts: { DEF: 4, MID: 3, FWD: 3 },
    desc: 'Tres atacantes que abren el campo y presionan la defensa rival; exige buen centro del campo.',
    slots: [
      { id: 0, role: 'POR', line: 'GK', pref: ['GK'], x: 50, y: 88 },
      { id: 1, role: 'LI', line: 'DEF', pref: ['LB', 'LWB', 'CB'], x: 16, y: 69 },
      { id: 2, role: 'DFC', line: 'DEF', pref: ['CB'], x: 38, y: 72 },
      { id: 3, role: 'DFC', line: 'DEF', pref: ['CB'], x: 62, y: 72 },
      { id: 4, role: 'LD', line: 'DEF', pref: ['RB', 'RWB', 'CB'], x: 84, y: 69 },
      { id: 5, role: 'MC', line: 'MID', pref: ['CM', 'CAM', 'LM'], x: 26, y: 47 },
      { id: 6, role: 'MCD', line: 'MID', pref: ['CDM', 'CM'], x: 50, y: 52 },
      { id: 7, role: 'MC', line: 'MID', pref: ['CM', 'CAM', 'RM'], x: 74, y: 47 },
      { id: 8, role: 'EI', line: 'FWD', pref: ['LW', 'LM', 'ST'], x: 20, y: 22 },
      { id: 9, role: 'DC', line: 'FWD', pref: ['ST', 'CF'], x: 50, y: 16 },
      { id: 10, role: 'ED', line: 'FWD', pref: ['RW', 'RM', 'ST'], x: 80, y: 22 }
    ]
  },
  '4-2-3-1': {
    name: '4-2-3-1',
    badge: 'Doble Pivote Moderno',
    counts: { DEF: 4, MID: 5, FWD: 1 },
    desc: 'Dominio del mediocampo con 5 centrocampistas y un killer arriba. Alta posesión y control.',
    slots: [
      { id: 0, role: 'POR', line: 'GK', pref: ['GK'], x: 50, y: 88 },
      { id: 1, role: 'LI', line: 'DEF', pref: ['LB', 'LWB', 'CB'], x: 16, y: 70 },
      { id: 2, role: 'DFC', line: 'DEF', pref: ['CB'], x: 38, y: 73 },
      { id: 3, role: 'DFC', line: 'DEF', pref: ['CB'], x: 62, y: 73 },
      { id: 4, role: 'LD', line: 'DEF', pref: ['RB', 'RWB', 'CB'], x: 84, y: 70 },
      { id: 5, role: 'MCD', line: 'MID', pref: ['CDM', 'CM'], x: 37, y: 54 },
      { id: 6, role: 'MCD', line: 'MID', pref: ['CDM', 'CM'], x: 63, y: 54 },
      { id: 7, role: 'MI', line: 'MID', pref: ['LM', 'LW', 'CAM'], x: 18, y: 35 },
      { id: 8, role: 'MCO', line: 'MID', pref: ['CAM', 'CM', 'CF'], x: 50, y: 35 },
      { id: 9, role: 'MD', line: 'MID', pref: ['RM', 'RW', 'CAM'], x: 82, y: 35 },
      { id: 10, role: 'DC', line: 'FWD', pref: ['ST', 'CF'], x: 50, y: 15 }
    ]
  },
  '3-5-2': {
    name: '3-5-2',
    badge: 'Posesión Total',
    counts: { DEF: 3, MID: 5, FWD: 2 },
    desc: 'Máximo control del balón (5 medios) y doble delantero, asumiendo algo más de riesgo atrás.',
    slots: [
      { id: 0, role: 'POR', line: 'GK', pref: ['GK'], x: 50, y: 90 },
      { id: 1, role: 'DFC', line: 'DEF', pref: ['CB', 'LB'], x: 24, y: 67 },
      { id: 2, role: 'DFC', line: 'DEF', pref: ['CB'], x: 50, y: 68 },
      { id: 3, role: 'DFC', line: 'DEF', pref: ['CB', 'RB'], x: 76, y: 67 },
      { id: 4, role: 'MI', line: 'MID', pref: ['LM', 'LWB', 'LW'], x: 14, y: 42 },
      { id: 5, role: 'MC', line: 'MID', pref: ['CM', 'CDM'], x: 33, y: 46 },
      { id: 6, role: 'MCO', line: 'MID', pref: ['CAM', 'CM'], x: 50, y: 38 },
      { id: 7, role: 'MC', line: 'MID', pref: ['CM', 'CDM'], x: 67, y: 46 },
      { id: 8, role: 'MD', line: 'MID', pref: ['RM', 'RWB', 'RW'], x: 86, y: 42 },
      { id: 9, role: 'DC', line: 'FWD', pref: ['ST', 'CF'], x: 36, y: 16 },
      { id: 10, role: 'DC', line: 'FWD', pref: ['ST', 'CF'], x: 64, y: 16 }
    ]
  },
  '5-3-2': {
    name: '5-3-2',
    badge: 'Muralla Defensiva',
    counts: { DEF: 5, MID: 3, FWD: 2 },
    desc: 'Cinco defensas que blindan el área contra ataques rivales + dos delanteros letales a la contra.',
    slots: [
      { id: 0, role: 'POR', line: 'GK', pref: ['GK'], x: 50, y: 90 },
      { id: 1, role: 'LI', line: 'DEF', pref: ['LWB', 'LB'], x: 12, y: 61 },
      { id: 2, role: 'DFC', line: 'DEF', pref: ['CB'], x: 31, y: 66 },
      { id: 3, role: 'DFC', line: 'DEF', pref: ['CB'], x: 50, y: 67 },
      { id: 4, role: 'DFC', line: 'DEF', pref: ['CB'], x: 69, y: 66 },
      { id: 5, role: 'LD', line: 'DEF', pref: ['RWB', 'RB'], x: 88, y: 61 },
      { id: 6, role: 'MC', line: 'MID', pref: ['CM', 'CDM'], x: 28, y: 41 },
      { id: 7, role: 'MCD', line: 'MID', pref: ['CDM', 'CM'], x: 50, y: 44 },
      { id: 8, role: 'MC', line: 'MID', pref: ['CM', 'CAM'], x: 72, y: 41 },
      { id: 9, role: 'DC', line: 'FWD', pref: ['ST', 'CF'], x: 36, y: 16 },
      { id: 10, role: 'DC', line: 'FWD', pref: ['ST', 'CF'], x: 64, y: 16 }
    ]
  },
  '4-5-1': {
    name: '4-5-1',
    badge: 'Bloque Compacto',
    counts: { DEF: 4, MID: 5, FWD: 1 },
    desc: 'Superpoblación en el centro del campo y línea de 4 defensas: muy difícil de penetrar.',
    slots: [
      { id: 0, role: 'POR', line: 'GK', pref: ['GK'], x: 50, y: 88 },
      { id: 1, role: 'LI', line: 'DEF', pref: ['LB', 'CB'], x: 16, y: 70 },
      { id: 2, role: 'DFC', line: 'DEF', pref: ['CB'], x: 38, y: 73 },
      { id: 3, role: 'DFC', line: 'DEF', pref: ['CB'], x: 62, y: 73 },
      { id: 4, role: 'LD', line: 'DEF', pref: ['RB', 'CB'], x: 84, y: 70 },
      { id: 5, role: 'MI', line: 'MID', pref: ['LM', 'LW'], x: 14, y: 44 },
      { id: 6, role: 'MC', line: 'MID', pref: ['CM', 'CDM'], x: 32, y: 48 },
      { id: 7, role: 'MCD', line: 'MID', pref: ['CDM', 'CM'], x: 50, y: 52 },
      { id: 8, role: 'MC', line: 'MID', pref: ['CM', 'CAM'], x: 68, y: 48 },
      { id: 9, role: 'MD', line: 'MID', pref: ['RM', 'RW'], x: 86, y: 44 },
      { id: 10, role: 'DC', line: 'FWD', pref: ['ST', 'CF'], x: 50, y: 17 }
    ]
  }
};

/**
 * Calcula el incremento real en un atributo al completar un ejercicio RA5.
 * Rendimientos decrecientes por encima de 75/85/93 y tope en 99:
 * incluso resolviendo los 120 ejercicios es imposible llevar a los 11 titulares a 100 de media.
 */
export function computeTrainingGain(currentStat, exerciseBaseBoost) {
  const raw = Math.round((exerciseBaseBoost || 3) * 2.8); // 8 (Básico), 11 (Medio), 14 (Difícil)
  if (currentStat >= 99) return 0;
  let gain = raw;
  if (currentStat >= 94) gain = 1;
  else if (currentStat >= 88) gain = Math.max(1, Math.round(raw * 0.28));
  else if (currentStat >= 78) gain = Math.max(2, Math.round(raw * 0.50));
  else if (currentStat >= 68) gain = Math.max(3, Math.round(raw * 0.75));
  return Math.min(99 - currentStat, gain);
}

/**
 * Devuelve las 6 estadísticas efectivas del jugador aplicando sus mejoras entrenadas.
 * trainedMap = { [playerId]: [d0, d1, d2, d3, d4, d5] }
 */
export function getPlayerEffectiveStats(player, trainedMap = {}) {
  const deltas = trainedMap[String(player.id)] || trainedMap[player.id] || [0, 0, 0, 0, 0, 0];
  const stats = player.startStats.map((base, idx) => Math.max(30, Math.min(99, base + (Number(deltas[idx]) || 0))));
  const totalBoost = deltas.reduce((acc, v) => acc + (Number(v) || 0), 0);
  return { stats, deltas, totalBoost };
}

/**
 * Media global (OVR) ponderada según la posición natural del jugador.
 */
export function computePlayerOvr(player, stats) {
  const line = getPlayerLine(player.pos);
  const [s0, s1, s2, s3, s4, s5] = stats;
  let ovr;
  if (line === 'GK') {
    ovr = s0 * 0.24 + s1 * 0.18 + s2 * 0.10 + s3 * 0.26 + s4 * 0.17 + s5 * 0.05;
  } else if (line === 'DEF') {
    ovr = s0 * 0.15 + s1 * 0.05 + s2 * 0.14 + s3 * 0.08 + s4 * 0.36 + s5 * 0.22;
  } else if (line === 'MID') {
    ovr = s0 * 0.14 + s1 * 0.14 + s2 * 0.27 + s3 * 0.22 + s4 * 0.13 + s5 * 0.10;
  } else {
    ovr = s0 * 0.22 + s1 * 0.31 + s2 * 0.14 + s3 * 0.22 + s4 * 0.03 + s5 * 0.08;
  }
  return Math.max(30, Math.min(99, Math.round(ovr)));
}

/**
 * Afinidad posicional del jugador con un hueco concreto de la formación.
 */
export function getPositionFit(player, slot) {
  if (!slot) return { factor: 1, status: 'natural', label: 'Natural' };
  const pLine = getPlayerLine(player.pos);
  const sLine = slot.line;

  if (sLine === 'GK' && pLine !== 'GK') {
    return { factor: 0.35, status: 'wrong_gk', label: 'Fuera de portería (-65%)' };
  }
  if (pLine === 'GK' && sLine !== 'GK') {
    return { factor: 0.35, status: 'wrong_gk', label: 'Portero de campo (-65%)' };
  }
  if (slot.pref.includes(player.pos)) {
    return { factor: 1.0, status: 'natural', label: 'Posición natural (100%)' };
  }
  if ((player.altPos || []).some(ap => slot.pref.includes(ap))) {
    return { factor: 0.99, status: 'natural', label: 'Posición secundaria (99%)' };
  }
  if (pLine === sLine) {
    return { factor: 0.94, status: 'natural', label: 'Misma línea (94%)' };
  }
  if ((pLine === 'DEF' && sLine === 'MID') || (pLine === 'MID' && sLine === 'DEF') ||
      (pLine === 'MID' && sLine === 'FWD') || (pLine === 'FWD' && sLine === 'MID')) {
    return { factor: 0.84, status: 'secondary', label: 'Adaptado (-16%)' };
  }
  return { factor: 0.68, status: 'out', label: 'Fuera de sitio (-32%)' };
}

/**
 * Categoría visual de la carta FIFA según su OVR actual.
 */
export function getCardTier(ovr) {
  if (ovr >= 88) return 'icon';
  if (ovr >= 80) return 'inform';
  if (ovr >= 70) return 'gold';
  if (ovr >= 58) return 'silver';
  return 'bronze';
}

/**
 * Selecciona automáticamente el mejor 11 titular para la formación elegida.
 */
export function autoPickBestXI(players, trainedMap = {}, formationKey = '4-4-2') {
  const form = FORMATIONS[formationKey] || FORMATIONS['4-4-2'];
  const used = new Set();
  const xiIds = new Array(11).fill(null);

  const enriched = players.map(p => {
    const { stats } = getPlayerEffectiveStats(p, trainedMap);
    return { p, ovr: computePlayerOvr(p, stats) };
  });

  // Primero rellenamos portero, luego resto de slots por especialidad exacta + OVR (desempate por realOvr 26/27)
  for (let i = 0; i < form.slots.length; i++) {
    const slot = form.slots[i];
    let best = null;
    let bestScore = -1;
    for (const item of enriched) {
      if (used.has(item.p.id)) continue;
      const fit = getPositionFit(item.p, slot);
      const prefIdx = slot.pref.indexOf(item.p.pos);
      const altMatch = (item.p.altPos || []).some(ap => ap === slot.pref[0] || ap === slot.pref[1]);
      let roleBonus = 0;
      if (prefIdx === 0) roleBonus = 10;
      else if (prefIdx === 1) roleBonus = 9.5;
      else if (altMatch) roleBonus = 8.5;
      else if (prefIdx >= 2) roleBonus = 3;

      const score = item.ovr * fit.factor
        + roleBonus
        + ((item.p.realOvr || 70) * 0.22 * fit.factor);
      if (score > bestScore) {
        bestScore = score;
        best = item.p;
      }
    }
    if (best) {
      xiIds[i] = best.id;
      used.add(best.id);
    }
  }
  return xiIds;
}

/**
 * Renderiza una camiseta SVG fiel al patrón oficial de cada club de LaLiga 2025/26.
 */
export function renderClubJerseySvg(team, size = 48) {
  const kit = team?.kit || { primary: '#ffffff', secondary: '#1d4ed8', accent: '#f59e0b', pattern: 'solid' };
  const uid = `k${team?.id || 0}_${Math.floor(Math.random() * 100000)}`;
  let patternOverlay = '';

  if (kit.pattern === 'stripes') {
    patternOverlay = `
      <rect x="26" y="4" width="10" height="84" fill="${kit.secondary}"/>
      <rect x="45" y="4" width="10" height="84" fill="${kit.secondary}"/>
      <rect x="64" y="4" width="10" height="84" fill="${kit.secondary}"/>`;
  } else if (kit.pattern === 'sash') {
    patternOverlay = `<polygon points="18,12 36,6 82,86 64,90" fill="${kit.secondary}"/>`;
  } else if (kit.pattern === 'band') {
    patternOverlay = `<rect x="16" y="34" width="68" height="22" fill="${kit.secondary}"/>`;
  } else if (kit.pattern === 'shoulders') {
    patternOverlay = `
      <polygon points="4,28 24,8 36,12 24,42" fill="${kit.secondary}"/>
      <polygon points="96,28 76,8 64,12 76,42" fill="${kit.secondary}"/>`;
  }

  return `<svg width="${size}" height="${size}" viewBox="0 0 100 96" xmlns="http://www.w3.org/2000/svg" class="club-jersey-svg" aria-hidden="true">
    <defs>
      <clipPath id="${uid}">
        <path d="M22,10 L37,4 Q50,15 63,4 L78,10 L96,28 L83,44 L73,35 L73,88 L27,88 L27,35 L17,44 L4,28 Z"/>
      </clipPath>
    </defs>
    <g clip-path="url(#${uid})">
      <rect x="0" y="0" width="100" height="96" fill="${kit.primary}"/>
      ${patternOverlay}
    </g>
    <path d="M22,10 L37,4 Q50,15 63,4 L78,10 L96,28 L83,44 L73,35 L73,88 L27,88 L27,35 L17,44 L4,28 Z"
          fill="none" stroke="${kit.accent}" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M37,4 Q50,18 63,4" fill="none" stroke="${kit.accent}" stroke-width="3"/>
  </svg>`;
}

/**
 * Calcula las valoraciones tácticas por sectores (POR, DEF, MED, ATA) de un 11 titular.
 */
export function evaluateLineup(team, formationKey, xiPlayers, trainedMap = {}) {
  const form = FORMATIONS[formationKey] || FORMATIONS['4-4-2'];
  const slotsData = form.slots.map((slot, idx) => {
    const p = xiPlayers[idx];
    if (!p) return null;
    const { stats } = getPlayerEffectiveStats(p, trainedMap);
    const ovr = computePlayerOvr(p, stats);
    const fit = getPositionFit(p, slot);
    return { slot, player: p, stats, ovr, fit, effOvr: ovr * fit.factor };
  }).filter(Boolean);

  const byLine = { GK: [], DEF: [], MID: [], FWD: [] };
  slotsData.forEach(s => byLine[s.slot.line].push(s));

  const avg = (arr, fn) => arr.length ? arr.reduce((a, x) => a + fn(x), 0) / arr.length : 40;

  const gkRating = avg(byLine.GK, x => (x.stats[3] * 0.34 + x.stats[0] * 0.28 + x.stats[4] * 0.22 + x.stats[1] * 0.16) * x.fit.factor);
  const defRating = avg(byLine.DEF, x => (x.stats[4] * 0.42 + x.stats[5] * 0.24 + x.stats[0] * 0.18 + x.stats[2] * 0.16) * x.fit.factor);
  const midRating = avg(byLine.MID, x => (x.stats[2] * 0.34 + x.stats[3] * 0.24 + x.stats[4] * 0.20 + x.stats[0] * 0.12 + x.stats[5] * 0.10) * x.fit.factor);
  const rawAtt = avg(byLine.FWD, x => (x.stats[1] * 0.38 + x.stats[3] * 0.27 + x.stats[0] * 0.23 + x.stats[2] * 0.12) * x.fit.factor);
  const attRating = rawAtt * 0.84 + midRating * 0.16;

  const ovrMedio = Math.round(avg(slotsData, x => x.effOvr));

  return {
    team,
    formation: form.name,
    counts: form.counts,
    slotsData,
    byLine,
    gkRating: Math.round(gkRating),
    defRating: Math.round(defRating),
    midRating: Math.round(midRating),
    attRating: Math.round(attRating),
    ovrMedio
  };
}

/**
 * Construye una plantilla rival IA de LaLiga escalada a un nivel objetivo.
 */
export function buildAiClubSquad(team, teamPlayers, tier = 'cantera') {
  const formationsPool = ['4-4-2', '4-3-3', '4-2-3-1', '3-5-2', '5-3-2', '4-5-1'];
  const formation = formationsPool[team.id % formationsPool.length];
  const bonusByTier = { cantera: 4, profesional: 19, champions: 33 };
  const targetBonus = bonusByTier[tier] ?? 10;

  const trainedMap = {};
  for (const p of teamPlayers) {
    // Escala proporcional hacia sus stats reales de LaLiga según el nivel elegido
    trainedMap[String(p.id)] = p.startStats.map((st, idx) => {
      const gap = Math.max(0, (p.realStats?.[idx] ?? st + 25) - st);
      const ratio = tier === 'champions' ? 0.92 : tier === 'profesional' ? 0.56 : 0.14;
      return Math.min(99 - st, Math.round(gap * ratio + (tier === 'cantera' ? 0 : targetBonus * 0.12)));
    });
  }

  const xiIds = autoPickBestXI(teamPlayers, trainedMap, formation);
  const xiPlayers = xiIds.map(id => teamPlayers.find(p => p.id === id)).filter(Boolean);
  const evalData = evaluateLineup(team, formation, xiPlayers, trainedMap);

  return {
    ...evalData,
    managerName: `Míster IA (${tier === 'champions' ? 'Champions' : tier === 'profesional' ? 'Profesional' : 'Cantera'})`,
    trainedMap,
    isAi: true,
    tier
  };
}

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Simula un partido completo de 90 minutos basado en:
 * - Formaciones (número de defensas vs delanteros, control del mediocampo)
 * - Enfrentamientos directos jugador-vs-jugador usando sus stats entrenadas
 * - Factor aleatorio controlado para emoción futbolística real.
 */
export function simulateMatch(homeEval, awayEval) {
  // 1) Control de mediocampo y posesión (influido por stats de MED + cantidad de centrocampistas)
  const homeMidPower = homeEval.midRating + (homeEval.counts.MID - 3.5) * 4.4;
  const awayMidPower = awayEval.midRating + (awayEval.counts.MID - 3.5) * 4.4;
  const midDiff = homeMidPower - awayMidPower;
  const possessionHome = Math.max(30, Math.min(70, Math.round(50 + midDiff * 0.62 + randRange(-4, 4))));
  const possessionAway = 100 - possessionHome;

  // 2) Número de jugadas clave (12 a 15 ocasiones repartidas según posesión)
  const totalChances = 12 + Math.floor(Math.random() * 4); // 12..15 jugadas
  const homeShare = possessionHome / 100;

  let homeGoals = 0;
  let awayGoals = 0;
  let shotsHome = 0, shotsAway = 0;
  let onTargetHome = 0, onTargetAway = 0;
  let duelsWonHome = 0, duelsWonAway = 0;
  let xgHome = 0, xgAway = 0;

  const playerScore = new Map();
  const addScore = (name, pts) => playerScore.set(name, (playerScore.get(name) || 0) + pts);

  const events = [
    {
      min: 1, side: 'neutral', kind: 'kickoff', zoneX: 50, zoneY: 50,
      text: `¡Arranca el partido! ${homeEval.team.shortName} (${homeEval.formation}) vs ${awayEval.team.shortName} (${awayEval.formation}).`
    }
  ];

  // Generamos minutos ordenados entre 4 y 89
  const mins = [];
  for (let i = 0; i < totalChances; i++) {
    mins.push(Math.max(4, Math.min(89, Math.round(4 + (i + 0.5) * (84 / totalChances) + randRange(-2, 2)))));
  }
  mins.sort((a, b) => a - b);

  for (let i = 0; i < mins.length; i++) {
    const min = mins[i];
    const isHomeAttack = Math.random() < homeShare;
    const att = isHomeAttack ? homeEval : awayEval;
    const def = isHomeAttack ? awayEval : homeEval;
    const side = isHomeAttack ? 'home' : 'away';

    // Elegimos atacante real (80% FWD, 20% MID llegador) y defensor real (DEF) + portero (GK)
    const attackerPool = (att.byLine.FWD.length && Math.random() < 0.80) ? att.byLine.FWD : att.byLine.MID;
    const attacker = pickRandom(attackerPool.length ? attackerPool : att.slotsData);
    const assistant = pickRandom(att.byLine.MID.length ? att.byLine.MID : att.slotsData);
    const defender = pickRandom(def.byLine.DEF.length ? def.byLine.DEF : def.slotsData);
    const keeper = def.byLine.GK[0] || def.slotsData[0];

    // Poder del atacante y del defensor en este duelo directo
    const attInd = (attacker.stats[1] * 0.36 + attacker.stats[3] * 0.32 + attacker.stats[0] * 0.24 + attacker.stats[2] * 0.08) * attacker.fit.factor;
    const defInd = (defender.stats[4] * 0.44 + defender.stats[5] * 0.28 + defender.stats[0] * 0.20 + defender.stats[2] * 0.08) * defender.fit.factor;

    // Escudo táctico de formación: ej. 4 defensas contra 2 delanteros => +2 * 4.5 = +9.0 ventaja defensiva!
    // 5 defensas contra 1 delantero => +4 * 4.5 = +18.0 muralla impenetrable!
    // 3 defensas contra 3 delanteros => 0 (duelo abierto 1 contra 1)
    const formationShield = (def.counts.DEF - att.counts.FWD) * 4.4;

    // Apoyo creativo del mediocampo
    const midSupport = (att.midRating - def.midRating) * 0.20;
    // Solidez colectiva de la zaga
    const collectiveDef = (def.defRating - att.attRating) * 0.22;

    const attRoll = attInd + midSupport + randRange(-10.5, 10.5);
    const defRoll = defInd + formationShield + collectiveDef + randRange(-9.5, 11.5);

    const zoneY = isHomeAttack ? 18 : 82;
    const zoneX = Math.round(randRange(22, 78));

    if (defRoll >= attRoll) {
      // ¡GANA LA DEFENSA!
      if (isHomeAttack) duelsWonAway++; else duelsWonHome++;
      addScore(defender.player.name, 1.5);
      const shieldNote = def.counts.DEF >= att.counts.FWD + 2
        ? ` (la línea de ${def.counts.DEF} defensas cierra espacios)`
        : '';
      events.push({
        min, side: isHomeAttack ? 'away' : 'home', kind: 'tackle', zoneX, zoneY: isHomeAttack ? 28 : 72,
        text: `🛡️ ${defender.player.name} (DEF ${defender.stats[4]}) le gana el duelo a ${attacker.player.name} (TIR ${attacker.stats[1]})${shieldNote}.`
      });
      continue;
    }

    // ¡EL ATACANTE ROMPE LA DEFENSA Y DISPARA!
    if (isHomeAttack) { duelsWonHome++; shotsHome++; } else { duelsWonAway++; shotsAway++; }
    const breakMargin = attRoll - defRoll;
    const shotQuality = Math.min(0.62, Math.max(0.08, 0.14 + breakMargin * 0.014));
    if (isHomeAttack) xgHome += shotQuality; else xgAway += shotQuality;

    // Duelo 2: Rematador vs Portero
    const shotPower = (attacker.stats[1] * 0.56 + attacker.stats[3] * 0.24 + attacker.stats[0] * 0.20) * attacker.fit.factor + breakMargin * 0.34 + randRange(-13, 13);
    const gkPower = (keeper.stats[3] * 0.36 + keeper.stats[0] * 0.30 + keeper.stats[4] * 0.22 + keeper.stats[1] * 0.12) * keeper.fit.factor + (def.counts.DEF >= 5 ? 3.5 : 0) + randRange(-9, 13);

    // ¿Va fuera?
    if (shotPower < gkPower - 7) {
      events.push({
        min, side, kind: 'miss', zoneX, zoneY,
        text: `💨 ${attacker.player.name} supera a ${defender.player.name}, pero su disparo se marcha desviado.`
      });
      continue;
    }

    if (isHomeAttack) onTargetHome++; else onTargetAway++;

    if (shotPower > gkPower + 8.5) {
      // ⚽ ¡GOOOOL!
      if (isHomeAttack) homeGoals++; else awayGoals++;
      addScore(attacker.player.name, 5);
      if (assistant && assistant.player.id !== attacker.player.id) addScore(assistant.player.name, 2);
      const assistTxt = (assistant && assistant.player.id !== attacker.player.id)
        ? ` tras gran pase de ${assistant.player.name} (PAS ${assistant.stats[2]})`
        : '';
      events.push({
        min, side, kind: 'goal', zoneX: 50, zoneY: isHomeAttack ? 8 : 92,
        text: `⚽ ¡GOOOL de ${att.team.shortName}! ${attacker.player.name} (TIR ${attacker.stats[1]}) bate a ${keeper.player.name}${assistTxt}.`
      });
    } else {
      // 🧤 ¡PARADÓN DEL PORTERO!
      addScore(keeper.player.name, 2.5);
      events.push({
        min, side: isHomeAttack ? 'away' : 'home', kind: 'save', zoneX: 50, zoneY: isHomeAttack ? 10 : 90,
        text: `🧤 ¡Paradón de ${keeper.player.name} (REF ${keeper.stats[3]})! Desvía el latigazo de ${attacker.player.name}.`
      });
    }
  }

  events.push({
    min: 90, side: 'neutral', kind: 'fulltime', zoneX: 50, zoneY: 50,
    text: `🏁 Final del encuentro: ${homeEval.team.shortName} ${homeGoals} - ${awayGoals} ${awayEval.team.shortName}.`
  });

  // MVP
  let mvp = homeEval.slotsData[0]?.player?.name || 'Jugador';
  let bestMvpScore = -1;
  for (const [name, sc] of playerScore.entries()) {
    if (sc > bestMvpScore) { bestMvpScore = sc; mvp = name; }
  }

  // Resumen táctico automático explicando por qué influyeron estadísticas y formaciones
  const tacticalNotes = [];
  if (Math.abs(possessionHome - 50) >= 6) {
    const dom = possessionHome > 50 ? homeEval : awayEval;
    tacticalNotes.push(`${dom.team.shortName} dominó la posesión (${Math.max(possessionHome, possessionAway)}%) gracias a su ${dom.formation} (${dom.counts.MID} medios, MED ${dom.midRating}).`);
  }
  if (homeEval.defRating - awayEval.attRating >= 7 || homeEval.counts.DEF >= awayEval.counts.FWD + 2) {
    tacticalNotes.push(`La zaga de ${homeEval.team.shortName} (${homeEval.counts.DEF} defensas, DEF ${homeEval.defRating}) dificultó muchísimo los ataques rivales.`);
  } else if (awayEval.defRating - homeEval.attRating >= 7 || awayEval.counts.DEF >= homeEval.counts.FWD + 2) {
    tacticalNotes.push(`El muro defensivo de ${awayEval.team.shortName} (${awayEval.counts.DEF} defensas, DEF ${awayEval.defRating}) frenó el ataque local.`);
  }
  if (!tacticalNotes.length) {
    tacticalNotes.push(`Partido muy disputado en los duelos individuales (${homeEval.ovrMedio} OVR vs ${awayEval.ovrMedio} OVR).`);
  }

  return {
    homeGoals,
    awayGoals,
    possessionHome,
    possessionAway,
    shotsHome,
    shotsAway,
    onTargetHome,
    onTargetAway,
    duelsWonHome,
    duelsWonAway,
    xgHome: Number(xgHome.toFixed(2)),
    xgAway: Number(xgAway.toFixed(2)),
    mvp,
    tacticalSummary: tacticalNotes.join(' '),
    events
  };
}
