/**
 * database.js — Base de datos SQLite en memoria para PokéSQL: Aventura en Kanto
 * Esquema relacional de 7 tablas con 42 especies reales de 1ª Generación (1..150,
 * reservando #151 Mew para el INSERT de la Misión 29), entrenadores, capturas,
 * movimientos, gimnasios y combates de Kanto.
 */

export const SCHEMA_SQL = `
PRAGMA foreign_keys = OFF;

DROP TABLE IF EXISTS combates;
DROP TABLE IF EXISTS gimnasios;
DROP TABLE IF EXISTS pokemon_movimientos;
DROP TABLE IF EXISTS movimientos;
DROP TABLE IF EXISTS capturas;
DROP TABLE IF EXISTS entrenadores;
DROP TABLE IF EXISTS especies;

CREATE TABLE especies (
  numero_pokedex INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  tipo_primario TEXT NOT NULL,
  tipo_secundario TEXT,
  hp_base INTEGER NOT NULL,
  ataque_base INTEGER NOT NULL,
  defensa_base INTEGER NOT NULL,
  velocidad_base INTEGER NOT NULL,
  legendario INTEGER NOT NULL
);

CREATE TABLE entrenadores (
  id_entrenador INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  ciudad TEXT NOT NULL,
  rango TEXT NOT NULL,
  medallas INTEGER NOT NULL,
  equipo_villano TEXT
);

CREATE TABLE capturas (
  id_captura INTEGER PRIMARY KEY,
  numero_pokedex INTEGER NOT NULL,
  id_entrenador INTEGER NOT NULL,
  mote TEXT NOT NULL,
  nivel INTEGER NOT NULL,
  ubicacion_captura TEXT NOT NULL,
  fecha_captura TEXT NOT NULL,
  en_equipo INTEGER NOT NULL,
  FOREIGN KEY (numero_pokedex) REFERENCES especies(numero_pokedex),
  FOREIGN KEY (id_entrenador) REFERENCES entrenadores(id_entrenador)
);

CREATE TABLE movimientos (
  id_movimiento INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL,
  potencia INTEGER NOT NULL,
  precision_pct INTEGER NOT NULL,
  categoria TEXT NOT NULL
);

CREATE TABLE pokemon_movimientos (
  id_captura INTEGER NOT NULL,
  id_movimiento INTEGER NOT NULL,
  pp_actuales INTEGER NOT NULL,
  PRIMARY KEY (id_captura, id_movimiento),
  FOREIGN KEY (id_captura) REFERENCES capturas(id_captura),
  FOREIGN KEY (id_movimiento) REFERENCES movimientos(id_movimiento)
);

CREATE TABLE gimnasios (
  id_gimnasio INTEGER PRIMARY KEY,
  ciudad TEXT NOT NULL,
  medalla TEXT NOT NULL,
  tipo_especialidad TEXT NOT NULL,
  lider_id INTEGER NOT NULL,
  FOREIGN KEY (lider_id) REFERENCES entrenadores(id_entrenador)
);

CREATE TABLE combates (
  id_combate INTEGER PRIMARY KEY,
  retador_id INTEGER NOT NULL,
  lider_id INTEGER NOT NULL,
  ganador_id INTEGER NOT NULL,
  fecha TEXT NOT NULL,
  turnos INTEGER NOT NULL,
  FOREIGN KEY (retador_id) REFERENCES entrenadores(id_entrenador),
  FOREIGN KEY (lider_id) REFERENCES entrenadores(id_entrenador),
  FOREIGN KEY (ganador_id) REFERENCES entrenadores(id_entrenador)
);
`;

export const SEED_SQL = `
-- ==========================================
-- 1. ESPECIES (42 especies reales Gen 1; #151 Mew se inserta en Misión 29)
-- ==========================================
INSERT INTO especies (numero_pokedex, nombre, tipo_primario, tipo_secundario, hp_base, ataque_base, defensa_base, velocidad_base, legendario) VALUES
  (1,   'Bulbasaur',  'Planta',    'Veneno',   45,  49,  49,  45, 0),
  (2,   'Ivysaur',    'Planta',    'Veneno',   60,  62,  63,  60, 0),
  (3,   'Venusaur',   'Planta',    'Veneno',   80,  82,  83,  80, 0),
  (4,   'Charmander', 'Fuego',     NULL,       39,  52,  43,  65, 0),
  (5,   'Charmeleon', 'Fuego',     NULL,       58,  64,  58,  80, 0),
  (6,   'Charizard',  'Fuego',     'Volador',  78,  84,  78, 100, 0),
  (7,   'Squirtle',   'Agua',      NULL,       44,  48,  65,  43, 0),
  (8,   'Wartortle',  'Agua',      NULL,       59,  63,  80,  58, 0),
  (9,   'Blastoise',  'Agua',      NULL,       79,  83, 100,  78, 0),
  (10,  'Caterpie',   'Bicho',     NULL,       45,  30,  35,  45, 0),
  (12,  'Butterfree', 'Bicho',     'Volador',  60,  45,  50,  70, 0),
  (15,  'Beedrill',   'Bicho',     'Veneno',   65,  90,  40,  75, 0),
  (18,  'Pidgeot',    'Normal',    'Volador',  83,  80,  75, 101, 0),
  (23,  'Ekans',      'Veneno',    NULL,       35,  60,  44,  55, 0),
  (24,  'Arbok',      'Veneno',    NULL,       60,  95,  69,  80, 0),
  (25,  'Pikachu',    'Eléctrico', NULL,       35,  55,  40,  90, 0),
  (26,  'Raichu',     'Eléctrico', NULL,       60,  90,  55, 110, 0),
  (34,  'Nidoking',   'Veneno',    'Tierra',   81, 102,  77,  85, 0),
  (38,  'Ninetales',  'Fuego',     NULL,       73,  76,  75, 100, 0),
  (51,  'Dugtrio',    'Tierra',    NULL,       35, 100,  50, 120, 0),
  (53,  'Persian',    'Normal',    NULL,       65,  70,  60, 115, 0),
  (54,  'Psyduck',    'Agua',      NULL,       50,  52,  48,  55, 0),
  (59,  'Arcanine',   'Fuego',     NULL,       90, 110,  80,  95, 0),
  (65,  'Alakazam',   'Psíquico',  NULL,       55,  50,  45, 120, 0),
  (68,  'Machamp',    'Lucha',     NULL,       90, 130,  80,  55, 0),
  (74,  'Geodude',    'Roca',      'Tierra',   40,  80, 100,  20, 0),
  (82,  'Magneton',   'Eléctrico', NULL,       50,  60,  95,  70, 0),
  (94,  'Gengar',     'Fantasma',  'Veneno',   60,  65,  60, 110, 0),
  (95,  'Onix',       'Roca',      'Tierra',   35,  45, 160,  70, 0),
  (109, 'Koffing',    'Veneno',    NULL,       40,  65,  95,  35, 0),
  (110, 'Weezing',    'Veneno',    NULL,       65,  90, 120,  60, 0),
  (112, 'Rhydon',     'Roca',      'Tierra',  105, 130, 120,  40, 0),
  (121, 'Starmie',    'Agua',      'Psíquico', 60,  75,  85, 108, 0),
  (123, 'Scyther',    'Bicho',     'Volador',  70, 110,  80, 105, 0),
  (130, 'Gyarados',   'Agua',      'Volador',  95, 125,  79,  81, 0),
  (131, 'Lapras',     'Hielo',     'Agua',    130,  85,  80,  60, 0),
  (132, 'Ditto',      'Normal',    NULL,       48,  48,  48,  48, 0),
  (142, 'Aerodactyl', 'Roca',      'Volador',  80, 105,  65, 130, 0),
  (143, 'Snorlax',    'Normal',    NULL,      160, 110,  65,  30, 0),
  (144, 'Articuno',   'Hielo',     'Volador',  90,  85, 100,  85, 1),
  (145, 'Zapdos',     'Eléctrico', 'Volador',  90,  90,  85, 100, 1),
  (146, 'Moltres',    'Fuego',     'Volador',  90, 100,  90,  90, 1),
  (149, 'Dragonite',  'Dragón',    'Volador',  91, 134,  95,  80, 0),
  (150, 'Mewtwo',     'Psíquico',  NULL,      106, 110,  90, 130, 1);

-- ==========================================
-- 2. ENTRENADORES (18 entrenadores de Kanto)
-- ==========================================
INSERT INTO entrenadores (id_entrenador, nombre, ciudad, rango, medallas, equipo_villano) VALUES
  (1,  'Red',          'Pueblo Paleta',   'Aspirante',    8, NULL),
  (2,  'Brock',        'Ciudad Plateada', 'Líder',        1, NULL),
  (3,  'Misty',        'Ciudad Celeste',  'Líder',        2, NULL),
  (4,  'Lt. Surge',    'Ciudad Carmín',   'Líder',        3, NULL),
  (5,  'Erika',        'Ciudad Azulona',  'Líder',        4, NULL),
  (6,  'Koga',         'Ciudad Fucsia',   'Líder',        5, NULL),
  (7,  'Sabrina',      'Ciudad Azafrán',  'Líder',        6, NULL),
  (8,  'Blaine',       'Isla Canela',     'Líder',        7, NULL),
  (9,  'Giovanni',     'Ciudad Verde',    'Jefe Rocket',  8, 'Team Rocket'),
  (10, 'Lance',        'Meseta Añil',     'Campeón',      8, NULL),
  (11, 'Azul',         'Pueblo Paleta',   'Rival',        8, NULL),
  (12, 'Jessie',       'Ciudad Azafrán',  'Recluta',      0, 'Team Rocket'),
  (13, 'James',        'Ciudad Carmín',   'Recluta',      0, 'Team Rocket'),
  (14, 'Profesor Oak', 'Pueblo Paleta',   'Profesor',     0, NULL),
  (15, 'Bill',         'Ciudad Celeste',  'Investigador', 0, NULL),
  (16, 'Chano',        'Ciudad Verde',    'Novato',       0, NULL),
  (17, 'Lola',         'Pueblo Lavanda',  'Novata',       0, NULL),
  (18, 'Bruno',        'Meseta Añil',     'Alto Mando',   8, NULL);

-- ==========================================
-- 3. CAPTURAS (42 Pokémon capturados)
-- Notas pedagógicas clave:
--   * id_captura = 1: Charmander 'Fuego' de Red (nv 18) -> Misión 17 y Misión 28 (UPDATE a Charmeleon #5, nv 28)
--   * Red (1): 6 capturas (>5 Misión 10), tiene Agua y CERO Veneno (ni primario ni secundario -> Misión 20)
--   * Giovanni (9): 6 capturas (>5 Misión 10), tiene 2 legendarios (#150 Mewtwo, #145 Zapdos -> Misión 27 DELETE)
--   * Lance (10): 5 capturas (límite =5 para M10), 4 en_equipo=1 suma 230 (Top 1 M25) + Zapdos en caja (M24 INTERSECT)
--   * Azul (11): 4 en_equipo=1 suma 220 (Top 2 M25), tiene Agua Y Veneno (trampa Misión 20)
--   * Chano (16) y Lola (17): 0 capturas (Misión 15)
--   * Salvajes sin capturas (Misión 18): Ditto (132), Aerodactyl (142), Articuno (144), Moltres (146), Lapras (131)
-- ==========================================
INSERT INTO capturas (id_captura, numero_pokedex, id_entrenador, mote, nivel, ubicacion_captura, fecha_captura, en_equipo) VALUES
  -- Equipo de Red (id=1) — 6 capturas (en_equipo=1 suma 209)
  (1,   4,  1, 'Fuego',     18, 'Pueblo Paleta',   '2026-09-01', 1),
  (2,  25,  1, 'Sparky',    42, 'Bosque Verde',    '2026-09-02', 1),
  (3,   7,  1, 'Burbuja',   36, 'Ciudad Carmín',   '2026-09-05', 1),
  (4,  18,  1, 'Vendaval',  40, 'Ruta 1',          '2026-09-03', 1),
  (5, 143,  1, 'Siesta',    45, 'Ruta 12',         '2026-09-18', 1),
  (6,  65,  1, 'Psi',       28, 'Ciudad Azafrán',  '2026-09-22', 1),

  -- Brock (id=2) — 2 capturas
  (7,  74,  2, 'Piedra',    22, 'Mt. Moon',        '2026-08-10', 1),
  (8,  95,  2, 'Coloso',    26, 'Túnel Roca',      '2026-08-12', 1),

  -- Misty (id=3) — 3 capturas (Agua SIN Veneno -> Misión 20)
  (9, 121,  3, 'Estrella',  34, 'Ciudad Celeste',  '2026-08-15', 1),
  (10, 54,  3, 'Jaqueca',   24, 'Ruta 24',         '2026-08-16', 1),
  (11,  8,  3, 'Torrente',  30, 'Cabo Celeste',    '2026-08-20', 1),

  -- Lt. Surge (id=4) — 3 capturas
  (12, 25,  4, 'Voltio',    28, 'Central Energía', '2026-08-22', 1),
  (13, 26,  4, 'Trueno',    38, 'Central Energía', '2026-08-25', 1),
  (14, 82,  4, 'Imán',      33, 'Central Energía', '2026-08-26', 1),

  -- Erika (id=5) — 3 capturas
  (15,  1,  5, 'Brote',     25, 'Bosque Verde',    '2026-08-28', 1),
  (16,  2,  5, 'Liana',     34, 'Ruta 7',          '2026-08-29', 1),
  (17,  3,  5, 'Selva',     44, 'Zona Safari',     '2026-09-01', 1),

  -- Koga (id=6) — 3 capturas
  (18, 109, 6, 'Humareda',  35, 'Mansión Pokémon', '2026-09-02', 1),
  (19, 110, 6, 'Niebla',    46, 'Mansión Pokémon', '2026-09-04', 1),
  (20,  15, 6, 'Aguijón',   40, 'Bosque Verde',    '2026-09-06', 1),

  -- Sabrina (id=7) — 2 capturas
  (21,  65, 7, 'Oráculo',   48, 'Ciudad Azafrán',  '2026-09-08', 1),
  (22,  94, 7, 'Espectro',  45, 'Torre Pokémon',   '2026-09-09', 1),

  -- Blaine (id=8) — 3 capturas
  (23,  59, 8, 'Infierno',  52, 'Isla Canela',     '2026-09-10', 1),
  (24,  38, 8, 'Brasa',     49, 'Isla Canela',     '2026-09-11', 1),
  (25,   5, 8, 'Llama',     44, 'Isla Canela',     '2026-09-12', 1),

  -- Giovanni (id=9, Team Rocket) — 6 capturas (>5 M10, en_equipo=1 suma 212 Top 3 M25, 2 legendarios para M27 DELETE)
  (26, 150, 9, 'Experimento', 70, 'Isla Canela',   '2026-09-14', 1),
  (27,  34, 9, 'Rey Veneno',  50, 'Zona Safari',   '2026-09-15', 1),
  (28, 112, 9, 'Taladro',     48, 'Calle Victoria','2026-09-16', 1),
  (29,  53, 9, 'Zarpa',       44, 'Ciudad Verde',  '2026-09-17', 1),
  (30, 145, 9, 'Tormenta',    55, 'Central Energía','2026-09-19', 0),
  (31, 130, 9, 'Furia',       46, 'Ciudad Fucsia', '2026-09-20', 0),

  -- Lance (id=10, Campeón) — 5 capturas (en_equipo=1 suma 230 Top 1 M25, Agua SIN Veneno M20, Zapdos nv52 M24)
  (32, 149, 10, 'Draco',      62, 'Meseta Añil',   '2026-09-01', 1),
  (33, 130, 10, 'Leviatán',   58, 'Lago Furia',    '2026-09-03', 1),
  (34,   6, 10, 'Fénix',      56, 'Calle Victoria','2026-09-05', 1),
  (35, 112, 10, 'Titán',      54, 'Calle Victoria','2026-09-07', 1),
  (36, 145, 10, 'Rayo Real',  52, 'Central Energía','2026-09-09', 0),

  -- Azul (id=11, Rival) — 5 capturas (en_equipo=1 suma 220 Top 2 M25; tiene Agua + Veneno -> trampa M20)
  (37,   9, 11, 'Cañón',      59, 'Pueblo Paleta', '2026-09-01', 1),
  (38,  65, 11, 'Mente',      55, 'Ruta 24',       '2026-09-08', 1),
  (39,  59, 11, 'Relámpago',  54, 'Ruta 8',        '2026-09-12', 1),
  (40,  18, 11, 'Halcón',     52, 'Ruta 2',        '2026-09-02', 1),
  (41,  24, 11, 'Cobra',      42, 'Ruta 4',        '2026-09-14', 0),

  -- Jessie & James (Team Rocket, ids 12 y 13)
  (42,  23, 12, 'Serpiente',  26, 'Ruta 4',        '2026-09-10', 1),
  (43,  24, 12, 'Víbora',     35, 'Ciudad Azafrán','2026-09-15', 1),
  (44, 109, 13, 'Gas',        27, 'Ciudad Carmín', '2026-09-11', 1),
  (45, 110, 13, 'Tóxico',     36, 'Torre Silph',   '2026-09-16', 1),

  -- Profesor Oak (id=14), Bill (id=15) y Bruno (id=18)
  (46,  25, 14, 'Pika',       30, 'Bosque Verde',  '2026-08-01', 1),
  (47,  12, 14, 'Alas',       28, 'Bosque Verde',  '2026-08-03', 1),
  (48,  10, 15, 'Oruga',      12, 'Bosque Verde',  '2026-08-05', 1),
  (49, 123, 15, 'Guadaña',    39, 'Zona Safari',   '2026-08-18', 1),
  (50,  68, 18, 'Puño',       58, 'Calle Victoria','2026-09-02', 1),
  (51,  51, 18, 'Topo',       53, 'Cueva Diglett', '2026-09-04', 1);

-- ==========================================
-- 4. MOVIMIENTOS (30 ataques clásicos de Gen 1)
-- ==========================================
INSERT INTO movimientos (id_movimiento, nombre, tipo, potencia, precision_pct, categoria) VALUES
  (1,  'Lanzallamas',   'Fuego',     90, 100, 'Especial'),
  (2,  'Llamarada',     'Fuego',    110,  85, 'Especial'),
  (3,  'Ascuas',        'Fuego',     40, 100, 'Especial'),
  (4,  'Arañazo',       'Normal',    40, 100, 'Físico'),
  (5,  'Cuchillada',    'Normal',    70, 100, 'Físico'),
  (6,  'Hiperrayo',     'Normal',   150,  90, 'Especial'),
  (7,  'Golpe Cuerpo',  'Normal',    85, 100, 'Físico'),
  (8,  'Rayo',          'Eléctrico', 90, 100, 'Especial'),
  (9,  'Trueno',        'Eléctrico',110,  70, 'Especial'),
  (10, 'Impactrueno',   'Eléctrico', 40, 100, 'Especial'),
  (11, 'Surf',          'Agua',      90, 100, 'Especial'),
  (12, 'Hidrobomba',    'Agua',     110,  80, 'Especial'),
  (13, 'Pistola Agua',  'Agua',      40, 100, 'Especial'),
  (14, 'Rayo Solar',    'Planta',   120, 100, 'Especial'),
  (15, 'Hoja Afilada',  'Planta',    55,  95, 'Físico'),
  (16, 'Látigo Cepa',   'Planta',    45, 100, 'Físico'),
  (17, 'Terremoto',     'Tierra',   100, 100, 'Físico'),
  (18, 'Excavar',       'Tierra',    80, 100, 'Físico'),
  (19, 'Psíquico',      'Psíquico',  90, 100, 'Especial'),
  (20, 'Onda Mental',   'Psíquico', 100, 100, 'Especial'),
  (21, 'Rayo Hielo',    'Hielo',     90, 100, 'Especial'),
  (22, 'Ventisca',      'Hielo',    110,  70, 'Especial'),
  (23, 'Bola Sombra',   'Fantasma',  80, 100, 'Especial'),
  (24, 'Bomba Lodo',    'Veneno',    90, 100, 'Especial'),
  (25, 'Residuos',      'Veneno',    65, 100, 'Especial'),
  (26, 'Avalancha',     'Roca',      75,  90, 'Físico'),
  (27, 'A Bocajarro',   'Lucha',    120, 100, 'Físico'),
  (28, 'Enfado',        'Dragón',   120, 100, 'Físico'),
  (29, 'Tijera X',      'Bicho',     80, 100, 'Físico'),
  (30, 'Pájaro Osado',  'Volador',  120, 100, 'Físico');

-- ==========================================
-- 5. POKEMON_MOVIMIENTOS (46 movimientos aprendidos)
-- ==========================================
INSERT INTO pokemon_movimientos (id_captura, id_movimiento, pp_actuales) VALUES
  -- id_captura = 1 (Charmander 'Fuego' de Red -> Misión 17)
  (1,  1, 15),
  (1,  3, 25),
  (1,  4, 35),
  (1,  5, 20),

  -- Resto del equipo de Red
  (2,  8, 15),
  (2,  9, 10),
  (2, 10, 30),
  (3, 11, 15),
  (3, 13, 25),
  (4, 30, 15),
  (4,  5, 20),
  (5,  7, 15),
  (5,  6,  5),
  (5, 17, 10),
  (6, 19, 10),

  -- Líderes, Villanos y Campeón
  (7, 26, 10),
  (8, 17, 10),
  (8, 26, 10),
  (9, 11, 15),
  (9, 19, 10),
  (11,11, 15),
  (13, 8, 15),
  (13, 9, 10),
  (17,14, 10),
  (17,15, 25),
  (19,24, 10),
  (21,19, 10),
  (22,23, 15),
  (23, 1, 15),
  (23, 2,  5),
  (26,20, 10),
  (26,19, 10),
  (26,21, 10),
  (27,17, 10),
  (27,24, 10),
  (28,17, 10),
  (29, 5, 20),
  (30, 9, 10),
  (32,28, 10),
  (32, 6,  5),
  (33,12,  5),
  (34, 1, 15),
  (37,12,  5),
  (37,21, 10),
  (49,29, 15),
  (50,27,  5);

-- ==========================================
-- 6. GIMNASIOS (Los 8 Gimnasios Oficiales de Kanto)
-- ==========================================
INSERT INTO gimnasios (id_gimnasio, ciudad, medalla, tipo_especialidad, lider_id) VALUES
  (1, 'Ciudad Plateada', 'Medalla Roca',      'Roca',      2),
  (2, 'Ciudad Celeste',  'Medalla Cascada',   'Agua',      3),
  (3, 'Ciudad Carmín',   'Medalla Trueno',    'Eléctrico', 4),
  (4, 'Ciudad Azulona',  'Medalla Arcoíris',  'Planta',    5),
  (5, 'Ciudad Fucsia',   'Medalla Alma',      'Veneno',    6),
  (6, 'Ciudad Azafrán',  'Medalla Pantano',   'Psíquico',  7),
  (7, 'Isla Canela',     'Medalla Volcán',    'Fuego',     8),
  (8, 'Ciudad Verde',    'Medalla Tierra',    'Tierra',    9);

-- ==========================================
-- 7. COMBATES (24 batallas oficiales en Kanto)
-- ==========================================
INSERT INTO combates (id_combate, retador_id, lider_id, ganador_id, fecha, turnos) VALUES
  (1,  1,  2,  1, '2026-09-03',  6),
  (2,  1,  3,  1, '2026-09-06',  8),
  (3,  1,  4,  1, '2026-09-09',  7),
  (4,  1,  5,  1, '2026-09-12',  9),
  (5,  1,  6,  1, '2026-09-15', 11),
  (6,  1,  7,  1, '2026-09-18', 10),
  (7,  1,  8,  1, '2026-09-21', 12),
  (8,  1,  9,  1, '2026-09-24', 14),
  (9, 11,  2, 11, '2026-09-02',  5),
  (10,11,  3, 11, '2026-09-05',  7),
  (11,11,  4, 11, '2026-09-08',  8),
  (12,11,  5, 11, '2026-09-11',  6),
  (13,11,  7, 11, '2026-09-16', 10),
  (14,11,  9, 11, '2026-09-20', 13),
  (15,12,  3,  3, '2026-09-04',  4),
  (16,13,  4,  4, '2026-09-07',  5),
  (17,12,  7,  7, '2026-09-13',  6),
  (18,13,  8,  8, '2026-09-17',  5),
  (19, 1, 10, 10, '2026-09-25', 16),
  (20,11, 10, 10, '2026-09-22', 15),
  (21,18, 10, 10, '2026-09-19', 14),
  (22,12,  9,  9, '2026-09-14',  3),
  (23,13,  9,  9, '2026-09-14',  4),
  (24,15,  3,  3, '2026-09-10',  9);
`;

export const TABLE_METADATA = [
  {
    name: 'especies',
    icon: '📖',
    desc: 'Catálogo Pokédex de 1ª Generación con tipos y estadísticas base.',
    columns: [
      { name: 'numero_pokedex', type: 'INT', key: 'PK' },
      { name: 'nombre', type: 'TEXT' },
      { name: 'tipo_primario', type: 'TEXT' },
      { name: 'tipo_secundario', type: 'TEXT' },
      { name: 'hp_base', type: 'INT' },
      { name: 'ataque_base', type: 'INT' },
      { name: 'defensa_base', type: 'INT' },
      { name: 'velocidad_base', type: 'INT' },
      { name: 'legendario', type: 'INT (0/1)' }
    ]
  },
  {
    name: 'entrenadores',
    icon: '🧢',
    desc: 'Entrenadores, Líderes de Gimnasio, Campeón y miembros del Team Rocket.',
    columns: [
      { name: 'id_entrenador', type: 'INT', key: 'PK' },
      { name: 'nombre', type: 'TEXT' },
      { name: 'ciudad', type: 'TEXT' },
      { name: 'rango', type: 'TEXT' },
      { name: 'medallas', type: 'INT' },
      { name: 'equipo_villano', type: 'TEXT' }
    ]
  },
  {
    name: 'capturas',
    icon: '🔴',
    desc: 'Ejemplares capturados, su mote, nivel, ubicación y si están en equipo.',
    columns: [
      { name: 'id_captura', type: 'INT', key: 'PK' },
      { name: 'numero_pokedex', type: 'INT', key: 'FK → especies' },
      { name: 'id_entrenador', type: 'INT', key: 'FK → entrenadores' },
      { name: 'mote', type: 'TEXT' },
      { name: 'nivel', type: 'INT' },
      { name: 'ubicacion_captura', type: 'TEXT' },
      { name: 'fecha_captura', type: 'TEXT' },
      { name: 'en_equipo', type: 'INT (0/1)' }
    ]
  },
  {
    name: 'movimientos',
    icon: '⚡',
    desc: 'Ataques elementales con potencia, precisión y categoría.',
    columns: [
      { name: 'id_movimiento', type: 'INT', key: 'PK' },
      { name: 'nombre', type: 'TEXT' },
      { name: 'tipo', type: 'TEXT' },
      { name: 'potencia', type: 'INT' },
      { name: 'precision_pct', type: 'INT' },
      { name: 'categoria', type: 'TEXT' }
    ]
  },
  {
    name: 'pokemon_movimientos',
    icon: '💿',
    desc: 'Relación N:M de qué movimientos conoce cada Pokémon capturado.',
    columns: [
      { name: 'id_captura', type: 'INT', key: 'PK / FK → capturas' },
      { name: 'id_movimiento', type: 'INT', key: 'PK / FK → movimientos' },
      { name: 'pp_actuales', type: 'INT' }
    ]
  },
  {
    name: 'gimnasios',
    icon: '🏅',
    desc: 'Los 8 gimnasios oficiales de Kanto, su medalla y su Líder.',
    columns: [
      { name: 'id_gimnasio', type: 'INT', key: 'PK' },
      { name: 'ciudad', type: 'TEXT' },
      { name: 'medalla', type: 'TEXT' },
      { name: 'tipo_especialidad', type: 'TEXT' },
      { name: 'lider_id', type: 'INT', key: 'FK → entrenadores' }
    ]
  },
  {
    name: 'combates',
    icon: '⚔️',
    desc: 'Historial oficial de batallas entre retadores y líderes.',
    columns: [
      { name: 'id_combate', type: 'INT', key: 'PK' },
      { name: 'retador_id', type: 'INT', key: 'FK → entrenadores' },
      { name: 'lider_id', type: 'INT', key: 'FK → entrenadores' },
      { name: 'ganador_id', type: 'INT', key: 'FK → entrenadores' },
      { name: 'fecha', type: 'TEXT' },
      { name: 'turnos', type: 'INT' }
    ]
  }
];

export const POKE_SPRITE_URL = (num) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${num}.png`;

export const POKE_ARTWORK_URL = (num) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${num}.png`;

export function createFreshDatabase(SQL, extraSetupQueries = []) {
  const db = new SQL.Database();
  db.run(SCHEMA_SQL);
  db.run(SEED_SQL);
  for (const sql of extraSetupQueries) {
    db.run(sql);
  }
  return db;
}
