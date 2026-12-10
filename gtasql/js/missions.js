import { loadGameBank } from "../../js/game-bank-loader.js";

/**
 * missions.js — Campaña completa de 30 misiones de GTASQL: Neo-Sevilla
 * Organizada en 5 Actos, con narrativa GTA inmersiva, coordenadas SVG en el mapa,
 * objetivos claros sin pistas de implementación SQL, consultas solución,
 * verificación DML y 3 pistas técnicas progresivas al llamar al contacto.
 */

export const CONTACTS = {
  tuerto: {
    id: 'tuerto',
    name: 'Mateo Vargas',
    alias: 'El Tuerto',
    role: 'Líder de Los Vipers',
    barrio: 'Los Muelles',
    blip: 'T',
    color: '#f0b931',
    accentBg: 'rgba(240, 185, 49, 0.16)'
  },
  reina: {
    id: 'reina',
    name: 'Carmen Salgado',
    alias: 'La Reina del Sur',
    role: 'Jefa de La Hermandad del Puerto',
    barrio: 'Puerto Viejo',
    blip: 'R',
    color: '#f43f8e',
    accentBg: 'rgba(244, 63, 142, 0.16)'
  },
  crupier: {
    id: 'crupier',
    name: 'Lorenzo Ferrer',
    alias: 'El Crupier',
    role: 'Director del Sindicato Imperial',
    barrio: 'Casino Imperial',
    blip: 'C',
    color: '#ff9f43',
    accentBg: 'rgba(255, 159, 67, 0.16)'
  },
  zero: {
    id: 'zero',
    name: 'Nadia Kovalenko',
    alias: 'Zero',
    role: 'Arquitecta de Los Fantasmas de Red',
    barrio: 'Centro Financiero',
    blip: 'Z',
    color: '#38bdf8',
    accentBg: 'rgba(56, 189, 248, 0.16)'
  },
  root: {
    id: 'root',
    name: 'V — Terminal Root',
    alias: 'V',
    role: 'Acceso Root · Comisaría Central',
    barrio: 'Comisaría Central',
    blip: 'P',
    color: '#ef4444',
    accentBg: 'rgba(239, 68, 68, 0.16)'
  }
};

export const ACTS = [
  { id: 1, roman: 'I',   title: 'El Barrio y los Primeros Encargos', contactId: 'tuerto',  barrio: 'Los Muelles' },
  { id: 2, roman: 'II',  title: 'Subiendo de Nivel',                 contactId: 'reina',   barrio: 'Puerto Viejo' },
  { id: 3, roman: 'III', title: 'El Golpe al Casino y Traiciones',   contactId: 'crupier', barrio: 'Casino Imperial' },
  { id: 4, roman: 'IV',  title: 'Hackeo a la Comisaría Central',     contactId: 'zero',    barrio: 'Centro Financiero' },
  { id: 5, roman: 'V',   title: 'El Clímax y Control de la Ciudad',  contactId: 'root',    barrio: 'Comisaría Central' }
];

// Campaña de 30 misiones cargada desde Firebase Firestore (banco_juegos/gtasql)
export const MISSIONS = [];

export async function loadGtaMissions(fb = null, options = {}) {
  const data = await loadGameBank("gtasql", fb, options);
  if (Array.isArray(data)) {
    MISSIONS.splice(0, MISSIONS.length, ...data);
  }
  return MISSIONS;
}
