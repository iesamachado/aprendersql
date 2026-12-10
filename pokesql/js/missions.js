import { loadGameBank } from "../../js/game-bank-loader.js";

/**
 * missions.js — Campaña completa de 30 misiones de PokéSQL: Aventura en Kanto
 * Organizada en 5 Actos y 8 Medallas de Gimnasio, con narrativa Pokémon RPG,
 * 30 Pokémon capturables únicos (1 por misión), objetivos claros sin revelar
 * cómo resolverlos en SQL, y 3 pistas técnicas progresivas del Prof. Oak.
 */

export const KANTO_BADGES = [
  { id: 'roca',     name: 'Medalla Roca',     unlockAt: 4,  color: '#94a3b8', shape: 'octagon' },
  { id: 'cascada',  name: 'Medalla Cascada',  unlockAt: 8,  color: '#38bdf8', shape: 'drop' },
  { id: 'trueno',   name: 'Medalla Trueno',   unlockAt: 12, color: '#facc15', shape: 'star' },
  { id: 'arcoiris', name: 'Medalla Arcoíris', unlockAt: 16, color: '#22c55e', shape: 'flower' },
  { id: 'alma',     name: 'Medalla Alma',     unlockAt: 20, color: '#ec4899', shape: 'heart' },
  { id: 'pantano',  name: 'Medalla Pantano',  unlockAt: 24, color: '#a855f7', shape: 'ring' },
  { id: 'volcan',   name: 'Medalla Volcán',   unlockAt: 27, color: '#ef4444', shape: 'flame' },
  { id: 'tierra',   name: 'Medalla Tierra',   unlockAt: 30, color: '#f59e0b', shape: 'leaf' }
];

export const CONTACTS = {
  oak: {
    id: 'oak',
    name: 'Profesor Oak',
    role: 'Laboratorio Pokémon · Pueblo Paleta',
    markerType: 'pokeball',
    color: '#ef4444',
    blip: 'O'
  },
  brock_misty: {
    id: 'brock_misty',
    name: 'Brock y Misty',
    role: 'Líderes de Gimnasio · Plateada y Celeste',
    markerType: 'gym',
    color: '#38bdf8',
    blip: 'G'
  },
  brock: {
    id: 'brock',
    name: 'Brock',
    role: 'Líder de Gimnasio · Ciudad Plateada',
    markerType: 'gym',
    color: '#d97706',
    blip: 'B'
  },
  misty: {
    id: 'misty',
    name: 'Misty',
    role: 'Líder de Gimnasio · Ciudad Celeste',
    markerType: 'gym',
    color: '#0ea5e9',
    blip: 'M'
  },
  jenny_bill: {
    id: 'jenny_bill',
    name: 'Oficial Jenny & Bill',
    role: 'Investigación Anti-Rocket · Carmín y Lavanda',
    markerType: 'rocket',
    color: '#facc15',
    blip: 'R'
  },
  jenny: {
    id: 'jenny',
    name: 'Oficial Jenny',
    role: 'Policía de Kanto · Ciudad Carmín',
    markerType: 'rocket',
    color: '#eab308',
    blip: 'J'
  },
  bill: {
    id: 'bill',
    name: 'Bill',
    role: 'Creador del Sistema PC · Cabo Celeste',
    markerType: 'rocket',
    color: '#10b981',
    blip: 'B'
  },
  silph: {
    id: 'silph',
    name: 'Presidente Silph S.A.',
    role: 'Torre Silph · Ciudad Azafrán',
    markerType: 'rocket',
    color: '#a855f7',
    blip: 'S'
  },
  lance: {
    id: 'lance',
    name: 'Campeón Lance',
    role: 'Liga Pokémon · Isla Canela y Meseta Añil',
    markerType: 'league',
    color: '#22c55e',
    blip: 'L'
  }
};

export const ACTS = [
  { id: 1, roman: 'I',   title: 'Primeros Pasos en Kanto',                contactId: 'oak',         zone: 'Pueblo Paleta / Bosque Verde' },
  { id: 2, roman: 'II',  title: 'Gimnasios y Estadísticas',               contactId: 'brock_misty', zone: 'Ciudad Plateada / Ciudad Celeste' },
  { id: 3, roman: 'III', title: 'El Misterio del Team Rocket',            contactId: 'jenny_bill',  zone: 'Ciudad Carmín / Pueblo Lavanda' },
  { id: 4, roman: 'IV',  title: 'Torre Silph y Legendarios',              contactId: 'silph',       zone: 'Ciudad Azafrán' },
  { id: 5, roman: 'V',   title: 'La Liga Pokémon y el Rescate de Mewtwo', contactId: 'lance',       zone: 'Isla Canela / Meseta Añil' }
];

// Campaña de 30 misiones cargada desde Firebase Firestore (banco_juegos/pokesql)
export const MISSIONS = [];

export async function loadPokeMissions(fb = null, options = {}) {
  const data = await loadGameBank("pokesql", fb, options);
  if (Array.isArray(data)) {
    MISSIONS.splice(0, MISSIONS.length, ...data);
  }
  return MISSIONS;
}
