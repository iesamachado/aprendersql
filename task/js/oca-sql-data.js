import { loadGameBank } from "../../js/game-bank-loader.js";

/**
 * task/js/oca-sql-data.js
 * Datos completos de "La Oca SQL: Consultas Básicas".
 * - Tablero estándar español de 63 casillas (Ocas, Puentes, Posada, Dados, Pozo, Laberinto, Cárcel, Calavera y Meta).
 * - 6 temáticas basadas en bases de datos reales del repositorio (../bds/).
 * - 20 consultas únicas de una sola tabla (sin GROUP BY, sin HAVING, sin JOIN) por temática = 120 preguntas.
 */

export const OCA_THEMES = {
  arepazo: {
    id: 'arepazo',
    name: 'El Arepazo',
    shortName: 'Arepazo',
    icon: '🫓',
    faIcon: 'fa-utensils',
    color: '#f59e0b',
    bgSoft: 'rgba(245, 158, 11, 0.16)',
    bdPath: '../bds/arepazo.sql',
    desc: 'Restaurante venezolano: platos, ingredientes, recetas, clientes y pedidos.'
  },
  pokemon: {
    id: 'pokemon',
    name: 'Pokémon Kanto',
    shortName: 'Pokémon',
    icon: '⚡',
    faIcon: 'fa-bolt',
    color: '#ef4444',
    bgSoft: 'rgba(239, 68, 68, 0.16)',
    bdPath: '../bds/ejemplos/pokemon.sql',
    desc: 'Pokédex de 1ª generación: especies, entrenadores, capturas, movimientos y combates.'
  },
  nba: {
    id: 'nba',
    name: 'Liga NBA',
    shortName: 'NBA',
    icon: '🏀',
    faIcon: 'fa-basketball-ball',
    color: '#3b82f6',
    bgSoft: 'rgba(59, 130, 246, 0.16)',
    bdPath: '../bds/nba.sql',
    desc: 'Franquicias, jugadores, partidos y estadísticas de partido de la NBA.'
  },
  mmorpg: {
    id: 'mmorpg',
    name: 'Reino MMORPG',
    shortName: 'MMORPG',
    icon: '🛡️',
    faIcon: 'fa-shield-alt',
    color: '#10b981',
    bgSoft: 'rgba(16, 185, 129, 0.16)',
    bdPath: '../bds/mmorpg.sql',
    desc: 'Gremios, aventureros, armas legendarias e inventarios de rol online.'
  },
  hogwarts: {
    id: 'hogwarts',
    name: 'Hogwarts',
    shortName: 'Hogwarts',
    icon: '🧙',
    faIcon: 'fa-hat-wizard',
    color: '#8b5cf6',
    bgSoft: 'rgba(139, 92, 246, 0.16)',
    bdPath: '../bds/hogwarts.sql',
    desc: 'Casas mágicas, asignaturas, alumnos y calificaciones de los TIMOs.'
  },
  dungeon: {
    id: 'dungeon',
    name: 'Dungeon Crawler',
    shortName: 'Dungeon',
    icon: '⚔️',
    faIcon: 'fa-dungeon',
    color: '#06b6d4',
    bgSoft: 'rgba(6, 182, 212, 0.16)',
    bdPath: '../bds/dungeon.sql',
    desc: 'Plantas de mazmorra, patrocinadores alienígenas, crawlers y cajas de botín.'
  }
};

export const OCA_THEME_ORDER = ['arepazo', 'pokemon', 'nba', 'mmorpg', 'hogwarts', 'dungeon'];

/**
 * Definición oficial de las 63 casillas del Juego de la Oca.
 */
export const OCA_SPECIAL_SQUARES = {
  // Las 13 Ocas (5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59)
  5:  { type: 'oca', label: 'Oca', icon: '🦆', target: 9,  phrase: '¡De oca a oca y tiro porque me toca! Saltas a la casilla 9 y vuelves a tirar.' },
  9:  { type: 'oca', label: 'Oca', icon: '🦆', target: 14, phrase: '¡De oca a oca y tiro porque me toca! Saltas a la casilla 14 y vuelves a tirar.' },
  14: { type: 'oca', label: 'Oca', icon: '🦆', target: 18, phrase: '¡De oca a oca y tiro porque me toca! Saltas a la casilla 18 y vuelves a tirar.' },
  18: { type: 'oca', label: 'Oca', icon: '🦆', target: 23, phrase: '¡De oca a oca y tiro porque me toca! Saltas a la casilla 23 y vuelves a tirar.' },
  23: { type: 'oca', label: 'Oca', icon: '🦆', target: 27, phrase: '¡De oca a oca y tiro porque me toca! Saltas a la casilla 27 y vuelves a tirar.' },
  27: { type: 'oca', label: 'Oca', icon: '🦆', target: 32, phrase: '¡De oca a oca y tiro porque me toca! Saltas a la casilla 32 y vuelves a tirar.' },
  32: { type: 'oca', label: 'Oca', icon: '🦆', target: 36, phrase: '¡De oca a oca y tiro porque me toca! Saltas a la casilla 36 y vuelves a tirar.' },
  36: { type: 'oca', label: 'Oca', icon: '🦆', target: 41, phrase: '¡De oca a oca y tiro porque me toca! Saltas a la casilla 41 y vuelves a tirar.' },
  41: { type: 'oca', label: 'Oca', icon: '🦆', target: 45, phrase: '¡De oca a oca y tiro porque me toca! Saltas a la casilla 45 y vuelves a tirar.' },
  45: { type: 'oca', label: 'Oca', icon: '🦆', target: 50, phrase: '¡De oca a oca y tiro porque me toca! Saltas a la casilla 50 y vuelves a tirar.' },
  50: { type: 'oca', label: 'Oca', icon: '🦆', target: 54, phrase: '¡De oca a oca y tiro porque me toca! Saltas a la casilla 54 y vuelves a tirar.' },
  54: { type: 'oca', label: 'Oca', icon: '🦆', target: 59, phrase: '¡De oca a oca y tiro porque me toca! Saltas a la casilla 59 y vuelves a tirar.' },
  59: { type: 'oca', label: 'Oca', icon: '🦆', target: 63, phrase: '¡Última oca directa al Jardín de la Oca (63)! ¡Victoria!' },

  // Puentes (6 y 12)
  6:  { type: 'puente', label: 'Puente', icon: '🌉', target: 12, phrase: '¡De puente a puente y tiro porque me lleva la corriente! Saltas al 12 y vuelves a tirar.' },
  12: { type: 'puente', label: 'Puente', icon: '🌉', target: 6,  phrase: '¡De puente a puente y tiro porque me lleva la corriente! Regresas al 6 y vuelves a tirar.' },

  // Posada (19) — Penalización de 2 turnos (2 consultas, 1 por turno)
  19: { type: 'posada', label: 'La Posada', icon: '🏨', penaltyTurns: 2, phrase: 'Descansas en La Posada: penalización de 2 turnos sin tirar. Resuelve 2 consultas (1 por cada turno) para continuar.' },

  // Dados (26 y 53)
  26: { type: 'dados', label: 'Dados', icon: '🎲', target: 53, phrase: '¡De dado a dado y tiro porque me ha tocado! Saltas a la casilla 53 y vuelves a tirar.' },
  53: { type: 'dados', label: 'Dados', icon: '🎲', target: 26, phrase: '¡De dado a dado y tiro porque me ha tocado! Retrocedes a la casilla 26 y vuelves a tirar.' },

  // Pozo (31) — Penalización de 2 turnos (2 consultas, 1 por turno)
  31: { type: 'pozo', label: 'El Pozo', icon: '🕳️', penaltyTurns: 2, phrase: '¡Has caído en El Pozo! Penalización de 2 turnos sin tirar. Resuelve 2 consultas (1 por cada turno) para salir.' },

  // Laberinto (42) — Retrocede a la casilla 30
  42: { type: 'laberinto', label: 'Laberinto', icon: '🌀', target: 30, phrase: '¡Te pierdes en El Laberinto! Retrocedes a la casilla 30 y debes resolver su consulta.' },

  // Cárcel (52) — Penalización de 3 turnos (3 consultas, 1 por turno)
  52: { type: 'carcel', label: 'La Cárcel', icon: '⛓️', penaltyTurns: 3, phrase: '¡A La Cárcel! Penalización de 3 turnos sin tirar. Resuelve 3 consultas (1 por cada turno) para quedar libre.' },

  // Calavera / Muerte (58) — Vuelve a la casilla 1
  58: { type: 'calavera', label: 'La Calavera', icon: '💀', target: 1, phrase: '¡La Calavera te devuelve a la casilla 1! Vuelves a empezar el recorrido tras resolver su consulta.' },

  // Jardín de la Oca (63) — Meta
  63: { type: 'meta', label: 'Jardín de la Oca', icon: '🏆', phrase: '¡Has llegado al Jardín de la Oca! ¡Enhorabuena, maestro de SQL!' }
};

/**
 * Construye el array ordenado de las 63 casillas (índice 0 = casilla 1 ... índice 62 = casilla 63).
 * Las 40 casillas no especiales se reparten de forma cíclica entre las 6 temáticas.
 */
export function buildOcaBoard() {
  const board = [];
  let themeCursor = 0;
  for (let num = 1; num <= 63; num++) {
    const special = OCA_SPECIAL_SQUARES[num];
    if (special) {
      board.push({ num, ...special });
    } else {
      const themeId = OCA_THEME_ORDER[themeCursor % OCA_THEME_ORDER.length];
      themeCursor++;
      const theme = OCA_THEMES[themeId];
      board.push({
        num,
        type: 'tematica',
        themeId,
        label: theme.shortName,
        icon: theme.icon,
        color: theme.color
      });
    }
  }
  return board;
}

export const OCA_BOARD = buildOcaBoard();


// Preguntas cargadas desde Firebase Firestore (colección banco_juegos/oca_sql)
export const OCA_QUESTIONS = {};

export async function loadOcaQuestions(fb = null, options = {}) {
  const data = await loadGameBank("oca_sql", fb, options);
  if (data && typeof data === "object") {
    for (const k of Object.keys(OCA_QUESTIONS)) delete OCA_QUESTIONS[k];
    Object.assign(OCA_QUESTIONS, data);
  }
  return OCA_QUESTIONS;
}
