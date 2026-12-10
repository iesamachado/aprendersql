/**
 * js/gamification-config.js
 * Fuente única de verdad para Ligas (0 a 10.000 XP) y Gremios en AprenderSQL.
 */

export const LIGAS_CONFIG = [
  { name: 'Hierro',         icon: '⚪', color: '#6c757d', pts: 0 },
  { name: 'Bronce',         icon: '🥉', color: '#fd7e14', pts: 100 },
  { name: 'Plata',          icon: '🥈', color: '#adb5bd', pts: 300 },
  { name: 'Oro',            icon: '🥇', color: '#ffc107', pts: 600 },
  { name: 'Platino',        icon: '🌟', color: '#20c997', pts: 1000 },
  { name: 'Diamante',       icon: '💎', color: '#0dcaf0', pts: 1500 },
  { name: 'Esmeralda',      icon: '💚', color: '#10b981', pts: 2500 },
  { name: 'Rubí',           icon: '♦️', color: '#ef4444', pts: 4000 },
  { name: 'Maestro SQL',    icon: '🔮', color: '#a855f7', pts: 5500 },
  { name: 'Gran Maestro',   icon: '🔥', color: '#f97316', pts: 7000 },
  { name: 'Arquitecto BD',  icon: '⚡', color: '#3b82f6', pts: 8500 },
  { name: 'Leyenda SQL',    icon: '👑', color: '#eab308', pts: 10000 }
];

export const GREMIOS_CONFIG = {
  'La Orden del JOIN': {
    icon: '🛡️',
    color: 'primary',
    accentHex: '#3b82f6',
    lema: 'Nuestra fuerza reside en la unión.',
    desc: 'Paladines de la integridad referencial. Creen que ningún dato debe estar aislado. Su misión sagrada es enlazar tablas separadas para revelar la verdad completa que yace en la base de datos.'
  },
  'El Cártel del SELECT': {
    icon: '🗡️',
    color: 'success',
    accentHex: '#10b981',
    lema: 'Si existe, nosotros lo encontramos.',
    desc: 'Mercenarios de la extracción de datos. Son rápidos, letales y muy precisos. Nadie extrae información de forma más eficiente que ellos, dominando el arte de las proyecciones complejas.'
  },
  'La Hermandad del DROP': {
    icon: '🧙‍♂️',
    color: 'danger',
    accentHex: '#ef4444',
    lema: 'De las cenizas, construimos el futuro.',
    desc: 'Temidos y respetados a partes iguales. Magos del caos y señores del DDL que no tiemblan al reestructurar esquemas enteros cuando un diseño requiere renacer desde cero.'
  },
  'Los Ninjas del WHERE': {
    icon: '🦂',
    color: 'warning',
    accentHex: '#f59e0b',
    lema: 'Silenciosos, exactos e infalibles.',
    desc: 'Especialistas en el filtrado quirúrgico de datos. Capaces de aislar un único registro de entre millones en milisegundos con operadores lógicos letales.'
  }
};

export function getLigaForPoints(points = 0) {
  const pts = Number(points) || 0;
  let idx = 0;
  for (let i = 0; i < LIGAS_CONFIG.length; i++) {
    if (pts >= LIGAS_CONFIG[i].pts) idx = i;
  }
  const current = LIGAS_CONFIG[idx];
  const next = LIGAS_CONFIG[idx + 1] || null;
  return {
    ...current,
    index: idx,
    min: current.pts,
    max: next ? next.pts : 999999,
    next
  };
}
