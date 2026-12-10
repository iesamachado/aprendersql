/**
 * database.js — Base de datos SQLite en memoria para GTASQL: Neo-Sevilla
 * Contiene el esquema relacional de 7 tablas y el dataset completo en español
 * diseñado para las 30 misiones de la campaña.
 */

export const SCHEMA_SQL = `
PRAGMA foreign_keys = OFF;

DROP TABLE IF EXISTS antecedentes;
DROP TABLE IF EXISTS propiedades;
DROP TABLE IF EXISTS llamadas;
DROP TABLE IF EXISTS transacciones;
DROP TABLE IF EXISTS vehiculos;
DROP TABLE IF EXISTS bandas;
DROP TABLE IF EXISTS personajes;

CREATE TABLE bandas (
  id_banda INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  territorio TEXT NOT NULL,
  lider_id INTEGER,
  reputacion INTEGER NOT NULL
);

CREATE TABLE personajes (
  id_personaje INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  alias TEXT,
  edad INTEGER NOT NULL,
  barrio TEXT NOT NULL,
  banda_id INTEGER,
  nivel_busqueda INTEGER NOT NULL,
  estado TEXT NOT NULL,
  FOREIGN KEY (banda_id) REFERENCES bandas(id_banda)
);

CREATE TABLE vehiculos (
  matricula TEXT PRIMARY KEY,
  modelo TEXT NOT NULL,
  marca TEXT NOT NULL,
  color TEXT NOT NULL,
  propietario_id INTEGER NOT NULL,
  robado INTEGER NOT NULL,
  FOREIGN KEY (propietario_id) REFERENCES personajes(id_personaje)
);

CREATE TABLE transacciones (
  id_tx INTEGER PRIMARY KEY,
  origen_id INTEGER NOT NULL,
  destino_id INTEGER NOT NULL,
  cantidad INTEGER NOT NULL,
  concepto TEXT NOT NULL,
  fecha_hora TEXT NOT NULL,
  lavado INTEGER NOT NULL,
  FOREIGN KEY (origen_id) REFERENCES personajes(id_personaje),
  FOREIGN KEY (destino_id) REFERENCES personajes(id_personaje)
);

CREATE TABLE llamadas (
  id_llamada INTEGER PRIMARY KEY,
  emisor_id INTEGER NOT NULL,
  receptor_id INTEGER NOT NULL,
  duracion_seg INTEGER NOT NULL,
  fecha_hora TEXT NOT NULL,
  antena_ubicacion TEXT NOT NULL,
  FOREIGN KEY (emisor_id) REFERENCES personajes(id_personaje),
  FOREIGN KEY (receptor_id) REFERENCES personajes(id_personaje)
);

CREATE TABLE propiedades (
  id_propiedad INTEGER PRIMARY KEY,
  tipo TEXT NOT NULL,
  direccion TEXT NOT NULL,
  barrio TEXT NOT NULL,
  propietario_id INTEGER NOT NULL,
  valor INTEGER NOT NULL,
  FOREIGN KEY (propietario_id) REFERENCES personajes(id_personaje)
);

CREATE TABLE antecedentes (
  id_delito INTEGER PRIMARY KEY,
  personaje_id INTEGER NOT NULL,
  delito TEXT NOT NULL,
  fecha TEXT NOT NULL,
  agente_id INTEGER NOT NULL,
  estado_caso TEXT NOT NULL,
  FOREIGN KEY (personaje_id) REFERENCES personajes(id_personaje),
  FOREIGN KEY (agente_id) REFERENCES personajes(id_personaje)
);
`;

export const SEED_SQL = `
-- ==========================================
-- 1. BANDAS (6 facciones de Neo-Sevilla)
-- ==========================================
INSERT INTO bandas (id_banda, nombre, territorio, lider_id, reputacion) VALUES
  (1, 'Los Vipers', 'Los Muelles', 2, 88),
  (2, 'La Hermandad del Puerto', 'Puerto Viejo', 3, 95),
  (3, 'Sindicato Imperial', 'Casino Imperial', 4, 92),
  (4, 'Los Fantasmas de Red', 'Centro Financiero', 5, 84),
  (5, 'Banda del Norte', 'Barrio Norte', 6, 76),
  (6, 'Cártel de la Torre', 'Centro Financiero', 7, 90);

-- ==========================================
-- 2. PERSONAJES (34 habitantes, bandas y policía)
-- ==========================================
INSERT INTO personajes (id_personaje, nombre, alias, edad, barrio, banda_id, nivel_busqueda, estado) VALUES
  -- Protagonista y Líderes de Banda
  (1,  'V', 'V', 26, 'Los Muelles', 1, 3, 'Activo'),
  (2,  'Mateo Vargas', 'El Tuerto', 44, 'Los Muelles', 1, 4, 'Activo'),
  (3,  'Carmen Salgado', 'La Reina del Sur', 38, 'Puerto Viejo', 2, 5, 'En busca y captura'),
  (4,  'Lorenzo Ferrer', 'El Crupier', 49, 'Casino Imperial', 3, 4, 'Activo'),
  (5,  'Nadia Kovalenko', 'Zero', 29, 'Centro Financiero', 4, 3, 'Activo'),
  (6,  'Diego Morales', 'El Martillo', 35, 'Barrio Norte', 5, 4, 'Activo'),
  (7,  'Aurelio Mendoza', 'Don Aurelio', 56, 'Centro Financiero', 6, 5, 'En busca y captura'),

  -- Policía de Neo-Sevilla (Comisaría Central)
  (8,  'Comisario Méndez', 'El Jefe', 52, 'Comisaría Central', NULL, 0, 'Servicio'),
  (9,  'Inspectora Ramos', 'Sombra Azul', 37, 'Comisaría Central', NULL, 0, 'Servicio'),
  (10, 'Agente Soto', 'Halcón', 31, 'Comisaría Central', NULL, 0, 'Servicio'),
  (11, 'Subinspector Navarro', 'Perro Viejo', 46, 'Comisaría Central', NULL, 0, 'Servicio'),

  -- Los Vipers (banda_id = 1)
  (12, 'Carlos Jiménez', 'El Chispa', 24, 'Los Muelles', 1, 2, 'Activo'),
  (13, 'Lucía Benítez', 'La Guadaña', 28, 'Los Muelles', 1, 3, 'Activo'),
  (14, 'Rubén Castillo', 'El Mudo', 33, 'Los Muelles', 1, 1, 'Activo'),
  (15, 'Javier Domínguez', 'Javi Moto', 22, 'Los Muelles', 1, 1, 'Activo'),

  -- La Hermandad del Puerto (banda_id = 2)
  (16, 'Sofía Herrera', 'Sirena', 30, 'Puerto Viejo', 2, 3, 'Activo'),
  (17, 'Manuel Reyes', 'El Ancla', 41, 'Puerto Viejo', 2, 2, 'Activo'),
  (18, 'Andrés Molina', 'El Estibador', 36, 'Puerto Viejo', 2, 2, 'Activo'),
  (19, 'Elena Castro', 'La Contable', 34, 'Puerto Viejo', 2, 1, 'Activo'),

  -- Sindicato Imperial (banda_id = 3)
  (20, 'Raúl Silva', 'El Sombra', 32, 'Casino Imperial', 3, 3, 'Activo'),
  (21, 'Valeria Ortiz', 'Reina de Picas', 27, 'Casino Imperial', 3, 2, 'Activo'),
  (22, 'Héctor Peña', 'El Dado', 39, 'Casino Imperial', 3, 2, 'Activo'),
  (23, 'Marcos Rubio', 'Banca Rota', 45, 'Casino Imperial', 3, 1, 'Detenido'),

  -- Los Fantasmas de Red (banda_id = 4)
  (24, 'Adrián Vázquez', 'Proxy', 23, 'Centro Financiero', 4, 2, 'Activo'),
  (25, 'Clara Serrano', 'Bitácora', 27, 'Centro Financiero', 4, 1, 'Activo'),
  (26, 'Óscar Blanco', 'Rootkit', 31, 'Barrio Norte', 4, 3, 'Activo'),

  -- Banda del Norte (banda_id = 5)
  (27, 'Iván Delgado', 'El Yunque', 29, 'Barrio Norte', 5, 3, 'Activo'),
  (28, 'Paula Gil', 'Chispazo', 25, 'Barrio Norte', 5, 2, 'Activo'),
  (29, 'Sergio Muñoz', 'El Chato', 34, 'Barrio Norte', 5, 1, 'Activo'),
  (30, 'Fernando Romero', 'Nando', 40, 'Barrio Norte', 5, 0, 'Activo'),

  -- Cártel de la Torre (banda_id = 6)
  (31, 'Esteban Cortés', 'El Halcón', 43, 'Centro Financiero', 6, 3, 'Activo'),
  (32, 'Marta Iglesias', 'La Banquera', 36, 'Centro Financiero', 6, 2, 'Activo'),

  -- Civiles independientes
  (33, 'Pepe Lozano', 'El Mecánico', 51, 'Los Muelles', NULL, 0, 'Activo'),
  (34, 'Rosa Delgado', 'Doña Rosa', 60, 'Barrio Norte', NULL, 0, 'Activo');

-- ==========================================
-- 3. VEHICULOS (32 vehículos)
-- ==========================================
INSERT INTO vehiculos (matricula, modelo, marca, color, propietario_id, robado) VALUES
  ('9999-XXX', 'Transporter', 'Volkswagen', 'Negro', 1, 1),
  ('8842-KLM', 'Panamera GTS', 'Porsche', 'Negro', 20, 0),
  ('1042-BGT', 'Serie 3', 'BMW', 'Gris', 2, 0),
  ('2198-CFD', 'A4 Avant', 'Audi', 'Negro', 3, 0),
  ('3310-DFR', 'Clase C', 'Mercedes', 'Gris', 4, 0),
  ('4421-FGH', 'León Cupra', 'SEAT', 'Rojo', 12, 1),
  ('5532-GJK', 'Golf GTI', 'Volkswagen', 'Blanco', 13, 1),
  ('6643-HLM', 'M4 Competition', 'BMW', 'Azul', 3, 1),
  ('7754-JNP', 'RS6 Avant', 'Audi', 'Negro', 7, 1),
  ('8865-KPR', 'AMG GT', 'Mercedes', 'Plata', 4, 1),
  ('9976-LST', 'Mustang GT', 'Ford', 'Rojo', 6, 1),
  ('1120-MNV', 'Focus ST', 'Ford', 'Gris', 27, 0),
  ('2231-NPW', 'Ibiza FR', 'SEAT', 'Amarillo', 15, 1),
  ('3342-PRX', 'Serie 5', 'BMW', 'Negro', 5, 0),
  ('4453-QSZ', 'A6 Quattro', 'Audi', 'Gris', 31, 0),
  ('5564-RTB', 'Clase E', 'Mercedes', 'Blanco', 32, 0),
  ('6675-SVC', 'Cayenne', 'Porsche', 'Negro', 7, 0),
  ('7786-TWD', 'Q7', 'Audi', 'Azul', 16, 1),
  ('8897-VXF', 'X5 M', 'BMW', 'Negro', 17, 1),
  ('9908-WZG', 'Transit', 'Ford', 'Blanco', 18, 0),
  ('1205-XBH', 'Ateca', 'SEAT', 'Gris', 19, 0),
  ('2316-YCJ', 'Clase A', 'Mercedes', 'Rojo', 21, 1),
  ('3427-ZDK', '911 Carrera', 'Porsche', 'Amarillo', 22, 1),
  ('4538-BFL', 'Polo', 'Volkswagen', 'Azul', 24, 0),
  ('5649-CGM', 'A3 Sportback', 'Audi', 'Rojo', 25, 0),
  ('6750-DHN', 'M2', 'BMW', 'Negro', 26, 1),
  ('7861-FJP', 'Ranger', 'Ford', 'Verde', 28, 1),
  ('8972-GKQ', 'Córdoba', 'SEAT', 'Gris', 29, 0),
  ('9083-HLR', 'Passat', 'Volkswagen', 'Gris', 8, 0),
  ('1357-JMS', 'Mondeo', 'Ford', 'Azul', 9, 0),
  ('2468-KNT', 'Berlingo', 'Citroën', 'Blanco', 33, 0),
  ('3579-LPV', 'Clio', 'Renault', 'Rojo', 34, 0);

-- ==========================================
-- 4. TRANSACCIONES (38 movimientos bancarios y en negro)
-- ==========================================
INSERT INTO transacciones (id_tx, origen_id, destino_id, cantidad, concepto, fecha_hora, lavado) VALUES
  -- Sobornos a Comisario Méndez (destino_id = 8, total = 145000 -> Misión 29)
  (1,  7,  8,  45000, 'Consultoría seguridad privada', '2026-10-08 09:15:00', 1),
  (2,  4,  8,  35000, 'Licencia especial sala VIP', '2026-10-09 18:40:00', 1),
  (3,  3,  8,  40000, 'Despacho aduana contenedor 14', '2026-10-10 21:10:00', 1),
  (4,  6,  8,  25000, 'Archivo expediente Norte', '2026-10-11 23:05:00', 1),

  -- Pagos iniciales a V (destino_id = 1, total = 25000)
  (5,  2,  1,  15000, 'Encargo inicial Los Muelles', '2026-10-10 14:20:00', 0),
  (6,  5,  1,  10000, 'Entrega hardware cifrado', '2026-10-11 19:00:00', 0),

  -- Blanqueo hormiga (Taller / Lavandería -> Misión 6)
  (7,  2,  33, 12000, 'Reparación Taller Los Muelles', '2026-10-10 11:00:00', 1),
  (8,  3,  19, 18000, 'Facturación Lavandería Puerto Sur', '2026-10-10 12:30:00', 1),
  (9,  4,  21, 22000, 'Servicios Lavandería Imperial', '2026-10-11 10:15:00', 1),
  (10, 6,  27, 14500, 'Piezas Taller Chapa Norte', '2026-10-11 16:45:00', 1),
  (11, 7,  32, 30000, 'Franquicia Lavandería Express', '2026-10-12 08:50:00', 1),
  (12, 13, 33,  9500, 'Pintura Taller Rápido', '2026-10-12 13:20:00', 1),
  (13, 16, 19, 16000, 'Químicos Lavandería Industrial', '2026-10-12 17:10:00', 1),

  -- Grandes movimientos (Ballenas financieras > 50000 -> Misión 12 y Top 3 Patrimonio -> Misión 25)
  (14, 31, 7,  120000, 'Dividendos offshore Islas Caimán', '2026-10-05 10:00:00', 1),
  (15, 32, 7,   95000, 'Liquidación bono Torre Sur', '2026-10-07 15:30:00', 1),
  (16, 17, 3,   85000, 'Flete marítimo nocturno', '2026-10-06 22:15:00', 1),
  (17, 19, 3,   65000, 'Cierre caja muelle 7', '2026-10-09 20:00:00', 1),
  (18, 20, 4,   90000, 'Recaudación mesa póker alta', '2026-10-08 03:45:00', 0),
  (19, 21, 4,   70000, 'Fichas VIP sin registrar', '2026-10-11 02:30:00', 1),
  (20, 24, 5,   55000, 'Rescate ransomware corporativo', '2026-10-09 04:10:00', 1),
  (21, 26, 5,   32000, 'Venta exploit bancario', '2026-10-12 01:20:00', 1),

  -- Transacción límite exactamente 50000 para destino_id = 2 (para probar > 50000)
  (22, 12, 2,   30000, 'Peaje zona portuaria', '2026-10-07 18:00:00', 0),
  (23, 13, 2,   20000, 'Recaudación almacén oeste', '2026-10-10 19:45:00', 0),

  -- Otros movimientos realistas (incluye origen_id con lavado=1 que también tienen robado=1 para INTERSECT Misión 24)
  (24, 1,  33,  4500, 'Mantenimiento furgoneta', '2026-10-09 11:30:00', 0),
  (25, 12, 14,  6000, 'Reparto turno noche', '2026-10-10 01:15:00', 0),
  (26, 15, 12,  3500, 'Compra motos despiece', '2026-10-10 16:00:00', 1),
  (27, 18, 16,  8000, 'Descarga mercancía fría', '2026-10-11 05:20:00', 0),
  (28, 22, 20, 12500, 'Apuesta privada boxeo', '2026-10-11 22:00:00', 0),
  (29, 23, 22,  9000, 'Deuda juego ruleta', '2026-10-08 23:50:00', 0),
  (30, 25, 24,  7500, 'Servidores proxy Europa', '2026-10-10 14:00:00', 0),
  (31, 27, 6,  28000, 'Cuota locales Barrio Norte', '2026-10-09 21:00:00', 0),
  (32, 28, 6,  19000, 'Recaudación garajes norte', '2026-10-11 19:30:00', 1),
  (33, 29, 27,  5000, 'Protección semanal', '2026-10-12 10:00:00', 0),
  (34, 30, 34,  1200, 'Alquiler trastero', '2026-10-06 09:00:00', 0),
  (35, 31, 32, 24000, 'Comisión transferencia Suiza', '2026-10-12 11:45:00', 1),
  (36, 26, 25, 11000, 'Criptomonedas mezclador', '2026-10-12 15:00:00', 1),
  (37, 20, 21, 15000, 'Reserva suite Casino', '2026-10-12 20:15:00', 0),
  (38, 17, 18,  7200, 'Pago lancha rápida', '2026-10-12 22:30:00', 1);

-- ==========================================
-- 5. LLAMADAS (48 registros de antenas telefónicas)
-- ==========================================
INSERT INTO llamadas (id_llamada, emisor_id, receptor_id, duracion_seg, fecha_hora, antena_ubicacion) VALUES
  -- Chivato 1: emisor_id = 12 (El Chispa) -> 12 llamadas (>10, Misión 10) + llama a Inspectora Ramos (id=9) -> El Topo (Misión 16)
  (1,  12, 9,  420, '2026-10-12 01:15:00', 'Centro Financiero'),
  (2,  12, 2,  185, '2026-10-10 09:30:00', 'Los Muelles'),
  (3,  12, 1,  140, '2026-10-10 13:10:00', 'Los Muelles'),
  (4,  12, 13,  95, '2026-10-10 17:45:00', 'Los Muelles'),
  (5,  12, 14, 210, '2026-10-11 08:20:00', 'Los Muelles'),
  (6,  12, 15,  75, '2026-10-11 11:05:00', 'Los Muelles'),
  (7,  12, 33, 130, '2026-10-11 15:40:00', 'Los Muelles'),
  (8,  12, 13, 260, '2026-10-11 20:15:00', 'Puerto Viejo'),
  (9,  12, 1,  300, '2026-10-12 09:00:00', 'Los Muelles'),
  (10, 12, 14, 110, '2026-10-12 12:25:00', 'Los Muelles'),
  (11, 12, 15,  90, '2026-10-12 16:50:00', 'Los Muelles'),
  (12, 12, 2,  160, '2026-10-12 19:30:00', 'Los Muelles'),

  -- Chivato 2: emisor_id = 24 (Proxy) -> 11 llamadas (>10, Misión 10)
  (13, 24, 5,  510, '2026-10-12 02:40:00', 'Centro Financiero'),
  (14, 24, 25, 220, '2026-10-10 10:15:00', 'Centro Financiero'),
  (15, 24, 26, 340, '2026-10-10 14:50:00', 'Centro Financiero'),
  (16, 24, 5,  195, '2026-10-10 22:00:00', 'Centro Financiero'),
  (17, 24, 25, 150, '2026-10-11 09:45:00', 'Centro Financiero'),
  (18, 24, 26, 280, '2026-10-11 13:20:00', 'Barrio Norte'),
  (19, 24, 1,  360, '2026-10-12 11:10:00', 'Centro Financiero'),
  (20, 24, 5,  125, '2026-10-12 14:05:00', 'Centro Financiero'),
  (21, 24, 25,  88, '2026-10-12 17:30:00', 'Centro Financiero'),
  (22, 24, 26, 175, '2026-10-12 20:45:00', 'Centro Financiero'),
  (23, 24, 32, 240, '2026-10-12 23:15:00', 'Casino Imperial'),

  -- Caso límite: emisor_id = 4 (El Crupier) -> exactamente 10 llamadas (NO debe salir en > 10)
  (24, 4,  20, 380, '2026-10-12 00:50:00', 'Casino Imperial'),
  (25, 4,  21, 145, '2026-10-09 21:00:00', 'Casino Imperial'),
  (26, 4,  22, 190, '2026-10-10 01:30:00', 'Casino Imperial'),
  (27, 4,  8,  410, '2026-10-10 23:10:00', 'Centro Financiero'),
  (28, 4,  7,  325, '2026-10-11 12:00:00', 'Centro Financiero'),
  (29, 4,  3,  270, '2026-10-11 18:25:00', 'Puerto Viejo'),
  (30, 4,  20, 115, '2026-10-11 23:40:00', 'Casino Imperial'),
  (31, 4,  21,  95, '2026-10-12 03:15:00', 'Casino Imperial'),
  (32, 4,  22, 210, '2026-10-12 15:40:00', 'Casino Imperial'),
  (33, 4,  23,  65, '2026-10-12 18:05:00', 'Casino Imperial'),

  -- Red de contactos de El Tuerto (emisor_id = 2 -> Misión 22; NO llama a policías)
  (34, 2,  1,  450, '2026-10-12 08:30:00', 'Los Muelles'),
  (35, 2,  3,  315, '2026-10-11 16:00:00', 'Puerto Viejo'),
  (36, 2,  13, 180, '2026-10-11 19:20:00', 'Los Muelles'),
  (37, 2,  33, 120, '2026-10-12 10:15:00', 'Los Muelles'),
  (38, 2,  6,  245, '2026-10-12 21:00:00', 'Barrio Norte'),

  -- Resto de llamadas en Neo-Sevilla (incluye coartadas rotas y llamadas >300s el 2026-10-12)
  (39, 3,  16, 290, '2026-10-10 11:45:00', 'Puerto Viejo'),
  (40, 3,  8,  520, '2026-10-12 22:10:00', 'Puerto Viejo'),
  (41, 7,  8,  480, '2026-10-11 22:50:00', 'Centro Financiero'),
  (42, 7,  31, 195, '2026-10-12 07:40:00', 'Centro Financiero'),
  (43, 6,  27, 230, '2026-10-11 14:30:00', 'Barrio Norte'),
  (44, 6,  28, 355, '2026-10-12 18:45:00', 'Los Muelles'),
  (45, 5,  1,  275, '2026-10-12 13:50:00', 'Centro Financiero'),
  (46, 20, 4,  190, '2026-10-12 04:20:00', 'Los Muelles'),
  (47, 9,  10, 310, '2026-10-11 10:00:00', 'Comisaría Central'),
  (48, 8,  7,  295, '2026-10-12 23:45:00', 'Comisaría Central');

-- ==========================================
-- 6. PROPIEDADES (30 inmuebles con medias claras por barrio)
-- ==========================================
-- Medias diseñadas sin empates:
--   Casino Imperial:    (1400000 + 950000 + 750000 + 500000) / 4 = 900000
--   Centro Financiero:  (1800000 + 1100000 + 620000 + 480000 + 400000 + 340000) / 6 = 790000
--   Comisaría Central:  (460000 + 340000 + 280000) / 3 = 360000
--   Puerto Viejo:       (420000 + 380000 + 300000 + 260000 + 240000) / 5 = 320000  (MAX = 420000 para Misión 23)
--   Barrio Norte:       (310000 + 250000 + 210000 + 190000 + 160000 + 140000) / 6 = 210000
--   Los Muelles:        (290000 + 220000 + 180000 + 150000 + 120000 + 120000) / 6 = 180000
-- Nota: Miembros de banda SIN propiedad (Misión 15): ids 14, 15, 18, 22, 24, 28
INSERT INTO propiedades (id_propiedad, tipo, direccion, barrio, propietario_id, valor) VALUES
  -- Casino Imperial (4 propiedades, media 900000)
  (1,  'Penthouse', 'Av. de la Fortuna 1', 'Casino Imperial', 4, 1400000),
  (2,  'Local nocturno', 'Plaza Ruleta 12', 'Casino Imperial', 4, 950000),
  (3,  'Ático', 'Paseo del Oro 8', 'Casino Imperial', 20, 750000),
  (4,  'Loft', 'Calle Picas 4', 'Casino Imperial', 21, 500000),

  -- Centro Financiero (6 propiedades, media 790000)
  (5,  'Ático', 'Torre Neo-Sevilla Planta 42', 'Centro Financiero', 7, 1800000),
  (6,  'Oficina', 'Av. del Capital 88', 'Centro Financiero', 7, 1100000),
  (7,  'Ático', 'Calle Fibra Óptica 19', 'Centro Financiero', 5, 620000),
  (8,  'Chalet', 'Bulevar Banca 5', 'Centro Financiero', 31, 480000),
  (9,  'Piso', 'Calle Valores 22', 'Centro Financiero', 32, 400000),
  (10, 'Oficina', 'Pasaje Código 3', 'Centro Financiero', 25, 340000),

  -- Comisaría Central (3 propiedades, media 360000)
  (11, 'Chalet', 'Ronda de la Ley 7', 'Comisaría Central', 8, 460000),
  (12, 'Piso', 'Av. Justicia 14', 'Comisaría Central', 9, 340000),
  (13, 'Piso', 'Calle Escudo 9', 'Comisaría Central', 11, 280000),

  -- Puerto Viejo (5 propiedades, media 320000, MAX = 420000)
  (14, 'Almacén', 'Dársena Antigua 3', 'Puerto Viejo', 3, 420000),
  (15, 'Chalet', 'Mirador del Faro 10', 'Puerto Viejo', 3, 380000),
  (16, 'Lavandería', 'Calle Vapor 18', 'Puerto Viejo', 19, 300000),
  (17, 'Piso', 'Muelle Pesquero 6', 'Puerto Viejo', 16, 260000),
  (18, 'Nave industrial', 'Espigón Sur 21', 'Puerto Viejo', 17, 240000),

  -- Barrio Norte (6 propiedades, media 210000)
  (19, 'Local nocturno', 'Av. del Norte 45', 'Barrio Norte', 6, 310000),
  (20, 'Taller', 'Polígono Hierro 12', 'Barrio Norte', 27, 250000),
  (21, 'Piso', 'Calle Ladrillo 33', 'Barrio Norte', 26, 210000),
  (22, 'Piso', 'Bloque Esperanza 4B', 'Barrio Norte', 29, 190000),
  (23, 'Piso', 'Plaza Vieja 2', 'Barrio Norte', 34, 160000),
  (24, 'Garaje', 'Callejón Gris 8', 'Barrio Norte', 30, 140000),

  -- Los Muelles (6 propiedades, media 180000)
  (25, 'Nave industrial', 'Muelle de Carga 9', 'Los Muelles', 2, 290000),
  (26, 'Taller', 'Calle Ancla 15', 'Los Muelles', 33, 220000),
  (27, 'Piso', 'Rampa del Río 4', 'Los Muelles', 1, 180000),
  (28, 'Piso', 'Calle Grúa 11', 'Los Muelles', 13, 150000),
  (29, 'Garaje', 'Pasaje Óxido 2', 'Los Muelles', 12, 120000),
  (30, 'Local', 'Esquina Dique 7', 'Los Muelles', 23, 120000);

-- ==========================================
-- 7. ANTECEDENTES (32 expedientes policiales)
-- ==========================================
-- Notas clave:
--   * V (id=1): 2 casos 'Abierto' + 1 caso 'Cerrado' (Misión 27 borra solo los 2 'Abierto')
--   * Comisario Méndez (id=8): 2 casos 'Abierto' (Misión 30 verifica incriminación)
--   * 'Robo a mano armada' SIN 'Tráfico' (Misión 20): ids 2, 6, 13, 27
--   * 'Robo a mano armada' CON 'Tráfico' (NO deben salir en Misión 20): ids 3, 17, 20
INSERT INTO antecedentes (id_delito, personaje_id, delito, fecha, agente_id, estado_caso) VALUES
  -- Expedientes de V (id=1)
  (1,  1,  'Robo de vehículo', '2026-09-12', 9, 'Abierto'),
  (2,  1,  'Allanamiento informático', '2026-10-03', 10, 'Abierto'),
  (3,  1,  'Conducción temeraria', '2025-11-20', 11, 'Cerrado'),

  -- Expedientes de Comisario Méndez (id=8) por asuntos internos
  (4,  8,  'Cohecho y soborno', '2026-10-12', 9, 'Abierto'),
  (5,  8,  'Encubrimiento de atraco', '2026-10-12', 11, 'Abierto'),

  -- Robo a mano armada SIN Tráfico (ids 2, 6, 13, 27)
  (6,  2,  'Robo a mano armada', '2026-04-15', 9, 'Abierto'),
  (7,  2,  'Extorsión', '2025-08-19', 11, 'Cerrado'),
  (8,  6,  'Robo a mano armada', '2026-06-22', 10, 'Abierto'),
  (9,  6,  'Lesiones graves', '2025-12-01', 10, 'Archivado'),
  (10, 13, 'Robo a mano armada', '2026-07-30', 9, 'Abierto'),
  (11, 27, 'Robo a mano armada', '2026-08-14', 11, 'Cerrado'),

  -- Robo a mano armada CON Tráfico (ids 3, 17, 20 -> trampa para Misión 20)
  (12, 3,  'Robo a mano armada', '2025-05-10', 9, 'Cerrado'),
  (13, 3,  'Tráfico', '2026-09-01', 9, 'Abierto'),
  (14, 17, 'Robo a mano armada', '2026-02-18', 10, 'Abierto'),
  (15, 17, 'Tráfico', '2026-05-25', 11, 'Abierto'),
  (16, 20, 'Robo a mano armada', '2026-03-11', 9, 'Abierto'),
  (17, 20, 'Tráfico', '2026-08-08', 10, 'Cerrado'),

  -- Otros expedientes de Neo-Sevilla
  (18, 4,  'Blanqueo de capitales', '2026-09-18', 9, 'Abierto'),
  (19, 4,  'Juego ilegal', '2025-10-10', 11, 'Archivado'),
  (20, 5,  'Intrusión informática', '2026-08-29', 10, 'Abierto'),
  (21, 7,  'Blanqueo de capitales', '2026-09-25', 9, 'Abierto'),
  (22, 7,  'Tráfico', '2026-01-12', 11, 'Cerrado'),
  (23, 12, 'Hurto menor', '2025-06-05', 10, 'Cerrado'),
  (24, 14, 'Vandalismo', '2026-03-04', 11, 'Archivado'),
  (25, 15, 'Robo de vehículo', '2026-07-19', 10, 'Abierto'),
  (26, 16, 'Contrabando', '2026-09-14', 9, 'Abierto'),
  (27, 18, 'Tráfico', '2026-06-30', 11, 'Abierto'),
  (28, 21, 'Estafa', '2026-04-27', 9, 'Cerrado'),
  (29, 23, 'Falsificación documental', '2026-09-05', 10, 'Cerrado'),
  (30, 26, 'Sabotaje digital', '2026-10-01', 10, 'Abierto'),
  (31, 28, 'Robo de vehículo', '2026-05-12', 11, 'Cerrado'),
  (32, 31, 'Coacción', '2026-08-21', 9, 'Abierto');
`;

export const TABLE_METADATA = [
  {
    name: 'bandas',
    icon: '🏴',
    desc: 'Facciones criminales que controlan los distritos de Neo-Sevilla.',
    columns: [
      { name: 'id_banda', type: 'INT', key: 'PK' },
      { name: 'nombre', type: 'TEXT' },
      { name: 'territorio', type: 'TEXT' },
      { name: 'lider_id', type: 'INT', key: 'FK → personajes' },
      { name: 'reputacion', type: 'INT' }
    ]
  },
  {
    name: 'personajes',
    icon: '👤',
    desc: 'Criminales, líderes, agentes de policía y civiles de la ciudad.',
    columns: [
      { name: 'id_personaje', type: 'INT', key: 'PK' },
      { name: 'nombre', type: 'TEXT' },
      { name: 'alias', type: 'TEXT' },
      { name: 'edad', type: 'INT' },
      { name: 'barrio', type: 'TEXT' },
      { name: 'banda_id', type: 'INT', key: 'FK → bandas' },
      { name: 'nivel_busqueda', type: 'INT (0-5)' },
      { name: 'estado', type: 'TEXT' }
    ]
  },
  {
    name: 'vehiculos',
    icon: '🚗',
    desc: 'Parque móvil registrado y vehículos robados en circulación.',
    columns: [
      { name: 'matricula', type: 'TEXT', key: 'PK' },
      { name: 'modelo', type: 'TEXT' },
      { name: 'marca', type: 'TEXT' },
      { name: 'color', type: 'TEXT' },
      { name: 'propietario_id', type: 'INT', key: 'FK → personajes' },
      { name: 'robado', type: 'INT (0/1)' }
    ]
  },
  {
    name: 'transacciones',
    icon: '💵',
    desc: 'Transferencias bancarias, sobornos y movimientos de blanqueo.',
    columns: [
      { name: 'id_tx', type: 'INT', key: 'PK' },
      { name: 'origen_id', type: 'INT', key: 'FK → personajes' },
      { name: 'destino_id', type: 'INT', key: 'FK → personajes' },
      { name: 'cantidad', type: 'INT' },
      { name: 'concepto', type: 'TEXT' },
      { name: 'fecha_hora', type: 'TEXT' },
      { name: 'lavado', type: 'INT (0/1)' }
    ]
  },
  {
    name: 'llamadas',
    icon: '📡',
    desc: 'Registro de llamadas intervenidas y geolocalización de antenas.',
    columns: [
      { name: 'id_llamada', type: 'INT', key: 'PK' },
      { name: 'emisor_id', type: 'INT', key: 'FK → personajes' },
      { name: 'receptor_id', type: 'INT', key: 'FK → personajes' },
      { name: 'duracion_seg', type: 'INT' },
      { name: 'fecha_hora', type: 'TEXT' },
      { name: 'antena_ubicacion', type: 'TEXT' }
    ]
  },
  {
    name: 'propiedades',
    icon: '🏢',
    desc: 'Inmuebles, tapaderas, talleres y áticos de lujo registrados.',
    columns: [
      { name: 'id_propiedad', type: 'INT', key: 'PK' },
      { name: 'tipo', type: 'TEXT' },
      { name: 'direccion', type: 'TEXT' },
      { name: 'barrio', type: 'TEXT' },
      { name: 'propietario_id', type: 'INT', key: 'FK → personajes' },
      { name: 'valor', type: 'INT' }
    ]
  },
  {
    name: 'antecedentes',
    icon: '⚖️',
    desc: 'Archivo policial de delitos, agentes asignados y estado del caso.',
    columns: [
      { name: 'id_delito', type: 'INT', key: 'PK' },
      { name: 'personaje_id', type: 'INT', key: 'FK → personajes' },
      { name: 'delito', type: 'TEXT' },
      { name: 'fecha', type: 'TEXT' },
      { name: 'agente_id', type: 'INT', key: 'FK → personajes' },
      { name: 'estado_caso', type: 'TEXT' }
    ]
  }
];

/**
 * Crea una nueva instancia limpia de SQLite en memoria con todas las tablas y datos.
 * @param {object} SQL - Módulo inicializado de sql.js
 * @param {string[]} [extraSetupQueries] - Sentencias SQL opcionales a aplicar tras el seed
 */
export function createFreshDatabase(SQL, extraSetupQueries = []) {
  const db = new SQL.Database();
  db.run(SCHEMA_SQL);
  db.run(SEED_SQL);
  for (const sql of extraSetupQueries) {
    db.run(sql);
  }
  return db;
}
