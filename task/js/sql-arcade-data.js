import { loadGameBank } from "../../js/game-bank-loader.js";

/**
 * sql-arcade-data.js
 * Esquema SQLite y definición progresiva de 6 Mundos (24 niveles × 3 oleadas = 72 oleadas)
 * para SQL Arcade (Query Invaders) en AprenderSQL.
 *
 * Curva gradual de aprendizaje:
 *  - Mundo 1: SELECT, DISTINCT, AS, ORDER BY, LIMIT
 *  - Mundo 2: WHERE (=, !=, >, <, >=, <=, BETWEEN, IN, IS NULL, LIKE)
 *  - Mundo 3: Lógica compuesta (AND, OR, NOT, paréntesis, WHERE + ORDER BY)
 *  - Mundo 4: Agregación y Grupos (COUNT, SUM, AVG, MIN, MAX, GROUP BY, HAVING)
 *  - Mundo 5: Relaciones entre tablas (INNER JOIN, LEFT JOIN, JOIN + GROUP BY, Anti-Join)
 *  - Mundo 6: Nivel Maestro (Multi-JOIN de 3 tablas, Subconsultas escalares, IN/NOT IN, Desafío Final)
 */

export const ARCADE_DB_SQL = `
DROP TABLE IF EXISTS misiones;
DROP TABLE IF EXISTS tripulantes;
DROP TABLE IF EXISTS sectores;

CREATE TABLE sectores (
  nombre TEXT PRIMARY KEY,
  comandante TEXT NOT NULL,
  nivel_riesgo TEXT NOT NULL,
  bono INTEGER NOT NULL
);

INSERT INTO sectores (nombre, comandante, nivel_riesgo, bono) VALUES
  ('Norte', 'Cmdt. Vega',  'Alto',  100),
  ('Sur',   'Cmdt. Solís', 'Medio',  60),
  ('Este',  'Cmdt. Kael',  'Bajo',   30);

CREATE TABLE tripulantes (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  edad INTEGER NOT NULL,
  sector TEXT NOT NULL,
  rol TEXT NOT NULL,
  creditos INTEGER NOT NULL,
  licencia TEXT DEFAULT NULL
);

INSERT INTO tripulantes (id, nombre, edad, sector, rol, creditos, licencia) VALUES
  (1,  'Elena',  29, 'Norte', 'Piloto',    420, 'LIC-01'),
  (2,  'Mateo',  54, 'Norte', 'Ingeniero', 610, 'LIC-02'),
  (3,  'Lucía',  22, 'Sur',   'Cadete',    180, NULL),
  (4,  'Carlos', 47, 'Este',  'Ingeniero', 530, 'LIC-04'),
  (5,  'Sofía',  35, 'Norte', 'Médico',    490, 'LIC-05'),
  (6,  'Diego',  61, 'Sur',   'Piloto',    700, 'LIC-06'),
  (7,  'Alba',   24, 'Este',  'Cadete',    210, NULL),
  (8,  'Hugo',   52, 'Sur',   'Ingeniero', 580, 'LIC-08'),
  (9,  'Nora',   31, 'Este',  'Médico',    450, 'LIC-09'),
  (10, 'Tomás',  19, 'Norte', 'Cadete',    150, NULL),
  (11, 'Clara',  43, 'Sur',   'Piloto',    640, 'LIC-11'),
  (12, 'Iván',   38, 'Este',  'Piloto',    500, 'LIC-12');

CREATE TABLE misiones (
  id INTEGER PRIMARY KEY,
  tripulante_id INTEGER,
  codigo TEXT NOT NULL,
  puntos INTEGER NOT NULL
);

INSERT INTO misiones (id, tripulante_id, codigo, puntos) VALUES
  (1,  1, 'ORBITA-1',  120),
  (2,  1, 'ORBITA-2',  180),
  (3,  2, 'REACTOR-A', 200),
  (4,  4, 'ESCUDO-X',  150),
  (5,  5, 'SALUD-9',   140),
  (6,  6, 'SALTO-7',   250),
  (7,  6, 'SALTO-8',   220),
  (8,  8, 'CASCO-3',   190),
  (9, 11, 'SONDA-5',   210);
`;

const t = (text, type = 'col') => ({ text, type });

// Mundos, niveles y oleadas cargados desde Firebase Firestore (banco_juegos/sql_arcade)
export const ARCADE_WORLDS = [];

export async function loadArcadeWorlds(fb = null, options = {}) {
  const data = await loadGameBank("sql_arcade", fb, options);
  if (Array.isArray(data)) {
    ARCADE_WORLDS.splice(0, ARCADE_WORLDS.length, ...data);
  }
  return ARCADE_WORLDS;
}

export function getAllArcadeLevels() {
  return ARCADE_WORLDS.flatMap(w => w.levels || []);
}

export function getArcadeLevelById(levelId) {
  return getAllArcadeLevels().find(l => l.id === levelId) || ARCADE_WORLDS[0]?.levels?.[0] || null;
}
