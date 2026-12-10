-- Base de datos Nivel 1: ¿Quién es Quién SQL? (WHERE sobre una tabla)
-- Migrada desde whoiswhoSQL (wiw_classic1) para SQLite / sql.js

DROP TABLE IF EXISTS Personajes;

CREATE TABLE Personajes (
  Id INTEGER PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  barba INTEGER NOT NULL,
  calvo INTEGER NOT NULL,
  gafas INTEGER NOT NULL,
  gorro INTEGER NOT NULL,
  color_gorro VARCHAR(100) DEFAULT NULL,
  color_piel VARCHAR(100) NOT NULL,
  pelo_largo INTEGER NOT NULL,
  color_pelo VARCHAR(100) NOT NULL,
  color_camiseta VARCHAR(100) NOT NULL
);

INSERT INTO Personajes (Id, nombre, barba, calvo, gafas, gorro, color_gorro, color_piel, pelo_largo, color_pelo, color_camiseta) VALUES
  (1, 'Rocío', 0, 0, 0, 1, 'green', 'light', 1, 'black', 'blue'),
  (2, 'Héctor', 0, 0, 1, 0, NULL, 'light', 0, 'black', 'black'),
  (3, 'Lucía', 0, 0, 0, 0, NULL, 'light', 1, 'brown', 'red'),
  (4, 'Cristina', 0, 0, 0, 0, NULL, 'brown', 1, 'black', 'blue'),
  (5, 'Juan', 0, 1, 0, 0, NULL, 'light', 0, 'black', 'white'),
  (6, 'Luis', 1, 0, 0, 1, 'blue', 'brown', 0, 'black', 'green'),
  (7, 'Elisa', 0, 0, 1, 0, NULL, 'brown', 1, 'black', 'green'),
  (8, 'Carlos', 1, 0, 0, 1, 'red', 'light', 0, 'black', 'blue'),
  (9, 'Carmen', 0, 0, 0, 0, NULL, 'light', 1, 'orange', 'white'),
  (10, 'Iván', 0, 0, 1, 0, NULL, 'light', 0, 'blonde', 'black'),
  (11, 'Irene', 0, 0, 0, 0, NULL, 'light', 1, 'black', 'red'),
  (12, 'Jorge', 1, 0, 0, 1, 'green', 'light', 0, 'brown', 'blue'),
  (13, 'Pablo', 0, 1, 1, 0, NULL, 'light', 0, 'black', 'blue'),
  (14, 'Antonio', 0, 0, 0, 1, 'blue', 'brown', 0, 'black', 'red'),
  (15, 'Elena', 0, 0, 1, 0, NULL, 'light', 1, 'orange', 'green'),
  (16, 'Lucas', 0, 0, 1, 0, NULL, 'light', 0, 'orange', 'white'),
  (17, 'Marina', 0, 0, 1, 0, NULL, 'light', 1, 'brown', 'blue'),
  (18, 'Alba', 0, 0, 0, 0, NULL, 'light', 1, 'blonde', 'black'),
  (19, 'Daniel', 0, 0, 0, 0, NULL, 'brown', 0, 'brown', 'white'),
  (20, 'Julia', 0, 0, 1, 0, NULL, 'light', 1, 'blonde', 'blue'),
  (21, 'Miguel', 1, 0, 0, 1, 'black', 'light', 0, 'blonde', 'black'),
  (22, 'Óscar', 0, 0, 0, 0, NULL, 'light', 0, 'orange', 'green'),
  (23, 'Beatriz', 0, 0, 0, 0, NULL, 'light', 1, 'orange', 'blue'),
  (24, 'Clara', 0, 0, 0, 1, 'red', 'light', 1, 'brown', 'red');
