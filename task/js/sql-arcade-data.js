/**
 * sql-arcade-data.js
 * Esquema SQLite y definición de los 3 Mundos (12 niveles × 3 oleadas = 36 oleadas)
 * para SQL Arcade (Query Invaders) en AprenderSQL.
 */

export const ARCADE_DB_SQL = `
DROP TABLE IF EXISTS misiones;
DROP TABLE IF EXISTS tripulantes;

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

export const ARCADE_WORLDS = [
  {
    id: 1,
    code: 'MUNDO 1',
    name: 'Bahía SELECT',
    subtitle: 'SELECT · WHERE · AND/OR · IS NULL',
    accent: '#38bdf8',
    levels: [
      {
        id: '1-1',
        world: 1,
        title: 'El Escáner',
        clause: 'SELECT',
        isBoss: false,
        practice: true,
        weapon: 'ESCÁNER SELECT',
        actionLabel: 'ESCANEAR ▲',
        intro: 'Usa SELECT para elegir qué columnas quieres leer de la tabla tripulantes. En este nivel de práctica no pierdes vidas.',
        tablesUsed: ['tripulantes'],
        waves: [
          {
            mode: 'scan',
            mission: 'Escanea a toda la tripulación mostrando TODAS las columnas.',
            before: 'SELECT ',
            after: ' FROM tripulantes',
            tiles: [t('*', 'op'), t('nombre', 'col'), t('edad', 'col'), t('sector', 'col'), t('rol', 'col'), t(',', 'punct')],
            solutionSql: 'SELECT * FROM tripulantes',
            hint: 'El comodín * selecciona todas las columnas de la tabla.',
            lesson: 'SELECT * devuelve todas las columnas disponibles sin tener que listarlas una a una.'
          },
          {
            mode: 'scan',
            mission: 'Escanea únicamente el NOMBRE y el SECTOR de cada tripulante.',
            before: 'SELECT ',
            after: ' FROM tripulantes',
            tiles: [t('nombre', 'col'), t('sector', 'col'), t('edad', 'col'), t('rol', 'col'), t(',', 'punct'), t('*', 'op')],
            solutionSql: 'SELECT nombre, sector FROM tripulantes',
            hint: 'Separa ambas columnas con una coma: nombre , sector',
            lesson: 'Puedes proyectar solo las columnas necesarias separándolas con comas.'
          },
          {
            mode: 'scan',
            mission: 'Escanea NOMBRE, EDAD y ROL de toda la tripulación.',
            before: 'SELECT ',
            after: ' FROM tripulantes',
            tiles: [t('nombre', 'col'), t('edad', 'col'), t('rol', 'col'), t('sector', 'col'), t(',', 'punct'), t(',', 'punct')],
            solutionSql: 'SELECT nombre, edad, rol FROM tripulantes',
            hint: 'Coloca tres columnas separadas por dos comas: nombre , edad , rol',
            lesson: 'El orden en que escribes las columnas tras SELECT define el orden de salida.'
          }
        ]
      },
      {
        id: '1-2',
        world: 1,
        title: 'Cañón WHERE',
        clause: 'WHERE',
        isBoss: false,
        practice: false,
        weapon: 'CAÑÓN WHERE',
        actionLabel: 'DISPARAR ▲',
        intro: 'El Cañón WHERE filtra filas exactas. Si disparas a naves inocentes perderás una vida (♥♥♥). ¡Afina tu condición!',
        tablesUsed: ['tripulantes'],
        waves: [
          {
            mode: 'shoot',
            mission: 'Derriba a todos los tripulantes MAYORES de 50 años.',
            before: 'SELECT * FROM tripulantes WHERE ',
            after: '',
            tiles: [t('edad', 'col'), t('creditos', 'col'), t('>', 'op'), t('<', 'op'), t('=', 'op'), t('50', 'val'), t('30', 'val')],
            solutionSql: 'SELECT * FROM tripulantes WHERE edad > 50',
            hint: 'Usa el operador mayor estricto: edad > 50',
            lesson: 'WHERE decide qué filas pasan el filtro sin alterar las columnas.'
          },
          {
            mode: 'shoot',
            mission: 'Derriba únicamente a las naves del sector Norte.',
            before: 'SELECT * FROM tripulantes WHERE ',
            after: '',
            tiles: [t('sector', 'col'), t('rol', 'col'), t('=', 'op'), t('!=', 'op'), t("'Norte'", 'val'), t("'Sur'", 'val')],
            solutionSql: "SELECT * FROM tripulantes WHERE sector = 'Norte'",
            hint: "Los textos siempre van entre comillas simples: sector = 'Norte'",
            lesson: 'En SQL las cadenas de texto se comparan entre comillas simples.'
          },
          {
            mode: 'shoot',
            mission: 'Derriba a quienes tengan 25 años O MENOS.',
            before: 'SELECT * FROM tripulantes WHERE ',
            after: '',
            tiles: [t('edad', 'col'), t('<=', 'op'), t('<', 'op'), t('>=', 'op'), t('25', 'val'), t('20', 'val')],
            solutionSql: 'SELECT * FROM tripulantes WHERE edad <= 25',
            hint: 'Para incluir el 25 usa menor o igual: edad <= 25',
            lesson: 'Recuerda la diferencia entre < (estricto) y <= (incluye el límite).'
          }
        ]
      },
      {
        id: '1-3',
        world: 1,
        title: 'Filtros Dobles',
        clause: 'AND / OR',
        isBoss: false,
        practice: false,
        weapon: 'CAÑÓN LÓGICO',
        actionLabel: 'DISPARAR ▲',
        intro: 'Combina varias condiciones con AND (deben cumplirse ambas) y OR (basta con que se cumpla una).',
        tablesUsed: ['tripulantes'],
        waves: [
          {
            mode: 'shoot',
            mission: 'Derriba a los tripulantes del sector Sur que sean Piloto.',
            before: 'SELECT * FROM tripulantes WHERE ',
            after: '',
            tiles: [t('sector', 'col'), t('rol', 'col'), t('=', 'op'), t('=', 'op'), t("'Sur'", 'val'), t("'Piloto'", 'val'), t('AND', 'kw'), t('OR', 'kw')],
            solutionSql: "SELECT * FROM tripulantes WHERE sector = 'Sur' AND rol = 'Piloto'",
            hint: "Ambas condiciones a la vez requieren AND: sector = 'Sur' AND rol = 'Piloto'",
            lesson: 'AND exige que todas las condiciones sean verdaderas a la vez.'
          },
          {
            mode: 'shoot',
            mission: 'Derriba a quienes sean Médico O Cadete.',
            before: 'SELECT * FROM tripulantes WHERE ',
            after: '',
            tiles: [t('rol', 'col'), t('rol', 'col'), t('=', 'op'), t('=', 'op'), t("'Médico'", 'val'), t("'Cadete'", 'val'), t('OR', 'kw'), t('AND', 'kw')],
            solutionSql: "SELECT * FROM tripulantes WHERE rol = 'Médico' OR rol = 'Cadete'",
            hint: "Un tripulante no puede tener dos roles a la vez: usa OR.",
            lesson: 'Para aceptar cualquiera de dos valores en una misma columna se usa OR (o IN).'
          },
          {
            mode: 'shoot',
            mission: 'Derriba a los Ingenieros con más de 550 créditos.',
            before: 'SELECT * FROM tripulantes WHERE ',
            after: '',
            tiles: [t('rol', 'col'), t('creditos', 'col'), t('=', 'op'), t('>', 'op'), t('<', 'op'), t("'Ingeniero'", 'val'), t('550', 'val'), t('AND', 'kw'), t('OR', 'kw')],
            solutionSql: "SELECT * FROM tripulantes WHERE rol = 'Ingeniero' AND creditos > 550",
            hint: "Combina rol = 'Ingeniero' AND creditos > 550",
            lesson: 'AND restringe el conjunto combinando condiciones de texto y numéricas.'
          }
        ]
      },
      {
        id: '1-4',
        world: 1,
        title: 'JEFE: El Vacío',
        clause: 'IS NULL',
        isBoss: true,
        practice: false,
        weapon: 'CAÑÓN ANTI-NULL',
        actionLabel: 'DISPARAR ▲',
        intro: 'JEFE DEL MUNDO 1: NULL no es un valor igualable con =. Para detectar datos ausentes debes usar IS NULL o IS NOT NULL.',
        tablesUsed: ['tripulantes'],
        waves: [
          {
            mode: 'shoot',
            mission: 'Derriba a los tripulantes SIN licencia registrada.',
            before: 'SELECT * FROM tripulantes WHERE ',
            after: '',
            tiles: [t('licencia', 'col'), t('IS NULL', 'kw'), t('IS NOT NULL', 'kw'), t('=', 'op'), t('NULL', 'val')],
            solutionSql: 'SELECT * FROM tripulantes WHERE licencia IS NULL',
            hint: 'Nunca uses = NULL. Utiliza: licencia IS NULL',
            lesson: 'En SQL, cualquier comparación = NULL devuelve UNKNOWN, jamás TRUE.'
          },
          {
            mode: 'shoot',
            mission: 'Derriba a quienes SÍ tienen licencia y están en el sector Este.',
            before: 'SELECT * FROM tripulantes WHERE ',
            after: '',
            tiles: [t('licencia', 'col'), t('sector', 'col'), t('IS NOT NULL', 'kw'), t('IS NULL', 'kw'), t('AND', 'kw'), t('=', 'op'), t("'Este'", 'val')],
            solutionSql: "SELECT * FROM tripulantes WHERE licencia IS NOT NULL AND sector = 'Este'",
            hint: "Usa licencia IS NOT NULL AND sector = 'Este'",
            lesson: 'IS NOT NULL filtra únicamente las filas que poseen un valor definido.'
          },
          {
            mode: 'shoot',
            mission: 'Derriba a los tripulantes sin licencia con menos de 200 créditos.',
            before: 'SELECT * FROM tripulantes WHERE ',
            after: '',
            tiles: [t('licencia', 'col'), t('creditos', 'col'), t('IS NULL', 'kw'), t('AND', 'kw'), t('<', 'op'), t('>', 'op'), t('200', 'val'), t('OR', 'kw')],
            solutionSql: 'SELECT * FROM tripulantes WHERE licencia IS NULL AND creditos < 200',
            hint: 'Combina licencia IS NULL AND creditos < 200',
            lesson: '¡JEFE 1 DERROTADO! Dominas SELECT, WHERE, AND/OR e IS NULL.'
          }
        ]
      }
    ]
  },
  {
    id: 2,
    code: 'MUNDO 2',
    name: 'Astillero de Datos',
    subtitle: 'GROUP BY · SUM/AVG/MAX · ORDER BY · HAVING',
    accent: '#a78bfa',
    levels: [
      {
        id: '2-1',
        world: 2,
        title: 'Escuadrón Agrupado',
        clause: 'COUNT · GROUP BY',
        isBoss: false,
        practice: false,
        weapon: 'COMPACTADOR GROUP BY',
        actionLabel: 'AGRUPAR ▲',
        intro: 'GROUP BY colapsa filas que comparten un valor en una sola fila resumen y COUNT(*) cuenta cuántas había en cada grupo.',
        tablesUsed: ['tripulantes'],
        waves: [
          {
            mode: 'result',
            mission: 'Cuenta cuántos tripulantes hay en total en toda la estación.',
            before: 'SELECT ',
            after: ' FROM tripulantes',
            tiles: [t('COUNT(*)', 'kw'), t('SUM(edad)', 'kw'), t('nombre', 'col'), t('sector', 'col')],
            solutionSql: 'SELECT COUNT(*) FROM tripulantes',
            hint: 'COUNT(*) cuenta todas las filas sin excluir NULLs.',
            lesson: 'Sin GROUP BY, una función de agregación resume toda la tabla en 1 fila.'
          },
          {
            mode: 'result',
            mission: 'Muestra cada SECTOR y cuántos tripulantes tiene.',
            before: 'SELECT ',
            after: '',
            tiles: [t('sector', 'col'), t(',', 'punct'), t('COUNT(*)', 'kw'), t('FROM tripulantes', 'kw'), t('GROUP BY', 'kw'), t('sector', 'col'), t('rol', 'col')],
            solutionSql: 'SELECT sector, COUNT(*) FROM tripulantes GROUP BY sector',
            hint: 'SELECT sector , COUNT(*) FROM tripulantes GROUP BY sector',
            lesson: 'Toda columna sin función de agregación en SELECT debe ir en GROUP BY.'
          },
          {
            mode: 'result',
            mission: 'Muestra cada ROL y cuántos tripulantes lo desempeñan.',
            before: 'SELECT ',
            after: '',
            tiles: [t('rol', 'col'), t(',', 'punct'), t('COUNT(*)', 'kw'), t('FROM tripulantes', 'kw'), t('GROUP BY', 'kw'), t('rol', 'col'), t('sector', 'col')],
            solutionSql: 'SELECT rol, COUNT(*) FROM tripulantes GROUP BY rol',
            hint: 'Agrupa por rol: rol , COUNT(*) FROM tripulantes GROUP BY rol',
            lesson: 'GROUP BY rol crea exactamente una fila por cada rol distinto.'
          }
        ]
      },
      {
        id: '2-2',
        world: 2,
        title: 'Reactor de Agregación',
        clause: 'SUM · MAX · AVG',
        isBoss: false,
        practice: false,
        weapon: 'REACTOR AGREGADOR',
        actionLabel: 'CALCULAR ▲',
        intro: 'Calcula totales (SUM), máximos (MAX) y medias (AVG) sobre columnas numéricas.',
        tablesUsed: ['tripulantes'],
        waves: [
          {
            mode: 'result',
            mission: 'Calcula la SUMA total de créditos de toda la tripulación.',
            before: 'SELECT ',
            after: ' FROM tripulantes',
            tiles: [t('SUM(creditos)', 'kw'), t('AVG(creditos)', 'kw'), t('MAX(creditos)', 'kw'), t('COUNT(*)', 'kw')],
            solutionSql: 'SELECT SUM(creditos) FROM tripulantes',
            hint: 'Para sumar una columna usa SUM(creditos).',
            lesson: 'SUM() acumula los valores numéricos de todas las filas seleccionadas.'
          },
          {
            mode: 'result',
            mission: 'Obtén la edad MÁXIMA por cada SECTOR.',
            before: 'SELECT ',
            after: ' FROM tripulantes GROUP BY sector',
            tiles: [t('sector', 'col'), t(',', 'punct'), t('MAX(edad)', 'kw'), t('MIN(edad)', 'kw'), t('AVG(edad)', 'kw')],
            solutionSql: 'SELECT sector, MAX(edad) FROM tripulantes GROUP BY sector',
            hint: 'Incluye sector , MAX(edad)',
            lesson: 'MAX() dentro de GROUP BY encuentra el valor más alto dentro de cada grupo.'
          },
          {
            mode: 'result',
            mission: 'Calcula la MEDIA de créditos por cada ROL.',
            before: 'SELECT ',
            after: ' FROM tripulantes GROUP BY rol',
            tiles: [t('rol', 'col'), t(',', 'punct'), t('AVG(creditos)', 'kw'), t('SUM(creditos)', 'kw'), t('MAX(creditos)', 'kw')],
            solutionSql: 'SELECT rol, AVG(creditos) FROM tripulantes GROUP BY rol',
            hint: 'Usa rol , AVG(creditos)',
            lesson: 'AVG() calcula el promedio aritmético ignorando posibles NULLs.'
          }
        ]
      },
      {
        id: '2-3',
        world: 2,
        title: 'Hipervelocidad',
        clause: 'ORDER BY · LIMIT',
        isBoss: false,
        practice: false,
        weapon: 'PROPULSOR ORDER BY',
        actionLabel: 'ORDENAR ▲',
        intro: 'ORDER BY ordena el resultado (ASC ascendente, DESC descendente) y LIMIT recorta el número máximo de filas devueltas.',
        tablesUsed: ['tripulantes'],
        waves: [
          {
            mode: 'result',
            orderMatters: true,
            mission: 'Lista nombre y edad de los 3 tripulantes MÁS JÓVENES.',
            before: 'SELECT nombre, edad FROM tripulantes ',
            after: '',
            tiles: [t('ORDER BY', 'kw'), t('edad', 'col'), t('ASC', 'kw'), t('DESC', 'kw'), t('LIMIT', 'kw'), t('3', 'val'), t('5', 'val')],
            solutionSql: 'SELECT nombre, edad FROM tripulantes ORDER BY edad ASC LIMIT 3',
            hint: 'Ordena de menor a mayor (ORDER BY edad ASC) y limita a 3.',
            lesson: 'ORDER BY ... ASC LIMIT N obtiene los N valores más pequeños.'
          },
          {
            mode: 'result',
            orderMatters: true,
            mission: 'Muestra nombre y créditos de los 4 tripulantes con MÁS créditos.',
            before: 'SELECT nombre, creditos FROM tripulantes ',
            after: '',
            tiles: [t('ORDER BY', 'kw'), t('creditos', 'col'), t('DESC', 'kw'), t('ASC', 'kw'), t('LIMIT', 'kw'), t('4', 'val'), t('2', 'val')],
            solutionSql: 'SELECT nombre, creditos FROM tripulantes ORDER BY creditos DESC LIMIT 4',
            hint: 'De mayor a menor es DESC: ORDER BY creditos DESC LIMIT 4',
            lesson: 'DESC coloca los valores más altos al principio antes de aplicar LIMIT.'
          },
          {
            mode: 'result',
            orderMatters: true,
            mission: 'Obtén el nombre del Piloto con MÁS créditos (solo 1 fila).',
            before: "SELECT nombre FROM tripulantes WHERE rol = 'Piloto' ",
            after: '',
            tiles: [t('ORDER BY', 'kw'), t('creditos', 'col'), t('edad', 'col'), t('DESC', 'kw'), t('ASC', 'kw'), t('LIMIT', 'kw'), t('1', 'val')],
            solutionSql: "SELECT nombre FROM tripulantes WHERE rol = 'Piloto' ORDER BY creditos DESC LIMIT 1",
            hint: 'ORDER BY creditos DESC LIMIT 1',
            lesson: 'WHERE filtra primero, luego ORDER BY ordena y al final LIMIT recorta.'
          }
        ]
      },
      {
        id: '2-4',
        world: 2,
        title: 'JEFE: El Filtro Tardío',
        clause: 'HAVING',
        isBoss: true,
        practice: false,
        weapon: 'CAÑÓN HAVING',
        actionLabel: 'DISPARAR ▲',
        intro: 'JEFE DEL MUNDO 2: WHERE filtra filas ANTES de agrupar; HAVING filtra grupos DESPUÉS de GROUP BY.',
        tablesUsed: ['tripulantes'],
        waves: [
          {
            mode: 'result',
            mission: 'Muestra los ROLES que tengan MÁS de 3 tripulantes.',
            before: 'SELECT rol, COUNT(*) FROM tripulantes GROUP BY rol ',
            after: '',
            tiles: [t('HAVING', 'kw'), t('WHERE', 'kw'), t('COUNT(*)', 'kw'), t('>', 'op'), t('>=', 'op'), t('3', 'val'), t('2', 'val')],
            solutionSql: 'SELECT rol, COUNT(*) FROM tripulantes GROUP BY rol HAVING COUNT(*) > 3',
            hint: 'Tras GROUP BY siempre va HAVING: HAVING COUNT(*) > 3',
            lesson: 'No puedes usar COUNT(*) dentro de WHERE; para eso existe HAVING.'
          },
          {
            mode: 'result',
            mission: 'Muestra los SECTORES cuya suma de créditos supere 1800.',
            before: 'SELECT sector, SUM(creditos) FROM tripulantes GROUP BY sector ',
            after: '',
            tiles: [t('HAVING', 'kw'), t('WHERE', 'kw'), t('SUM(creditos)', 'kw'), t('>', 'op'), t('<', 'op'), t('1800', 'val'), t('2000', 'val')],
            solutionSql: 'SELECT sector, SUM(creditos) FROM tripulantes GROUP BY sector HAVING SUM(creditos) > 1800',
            hint: 'HAVING SUM(creditos) > 1800',
            lesson: 'HAVING permite filtrar grupos según cualquier función agregada (SUM, AVG, MAX...).'
          },
          {
            mode: 'result',
            mission: 'Muestra los ROLES cuya edad media sea al menos 40 años.',
            before: 'SELECT rol, AVG(edad) FROM tripulantes GROUP BY rol ',
            after: '',
            tiles: [t('HAVING', 'kw'), t('AVG(edad)', 'kw'), t('>=', 'op'), t('>', 'op'), t('40', 'val'), t('30', 'val')],
            solutionSql: 'SELECT rol, AVG(edad) FROM tripulantes GROUP BY rol HAVING AVG(edad) >= 40',
            hint: '"Al menos 40" significa mayor o igual: HAVING AVG(edad) >= 40',
            lesson: '¡JEFE 2 DERROTADO! Dominas agregaciones, ordenación y HAVING.'
          }
        ]
      }
    ]
  },
  {
    id: 3,
    code: 'MUNDO 3',
    name: 'Puente Relacional',
    subtitle: 'INNER JOIN · LEFT JOIN · JOIN + GROUP BY',
    accent: '#10b981',
    levels: [
      {
        id: '3-1',
        world: 3,
        title: 'Acoplamiento',
        clause: 'INNER JOIN · ON',
        isBoss: false,
        practice: false,
        weapon: 'ACOPLADOR JOIN',
        actionLabel: 'UNIR ▲',
        intro: 'Ahora trabajas con DOS tablas: tripulantes (t) y misiones (m). INNER JOIN devuelve solo los pares que coinciden en la condición ON.',
        tablesUsed: ['tripulantes', 'misiones'],
        waves: [
          {
            mode: 'result',
            mission: 'Une tripulantes (t) con misiones (m) mostrando nombre y código de misión.',
            before: 'SELECT t.nombre, m.codigo FROM tripulantes t ',
            after: '',
            tiles: [t('INNER JOIN', 'kw'), t('misiones m', 'col'), t('ON', 'kw'), t('t.id', 'col'), t('=', 'op'), t('m.tripulante_id', 'col'), t('m.id', 'col')],
            solutionSql: 'SELECT t.nombre, m.codigo FROM tripulantes t INNER JOIN misiones m ON t.id = m.tripulante_id',
            hint: 'Empareja la clave primaria con la foránea: INNER JOIN misiones m ON t.id = m.tripulante_id',
            lesson: 'ON conecta la PK (t.id) con la FK (m.tripulante_id); si las confundes cruzarás datos falsos.'
          },
          {
            mode: 'result',
            mission: 'Muestra nombre y puntos de las misiones con más de 190 puntos.',
            before: 'SELECT t.nombre, m.puntos FROM tripulantes t INNER JOIN misiones m ON t.id = m.tripulante_id ',
            after: '',
            tiles: [t('WHERE', 'kw'), t('m.puntos', 'col'), t('t.creditos', 'col'), t('>', 'op'), t('<', 'op'), t('190', 'val'), t('150', 'val')],
            solutionSql: 'SELECT t.nombre, m.puntos FROM tripulantes t INNER JOIN misiones m ON t.id = m.tripulante_id WHERE m.puntos > 190',
            hint: 'Añade WHERE m.puntos > 190 tras el ON.',
            lesson: 'Tras unir dos tablas puedes filtrar por columnas de cualquiera de ellas con su alias.'
          },
          {
            mode: 'result',
            mission: 'Muestra nombre y código de misión de los tripulantes del sector Norte.',
            before: 'SELECT t.nombre, m.codigo FROM tripulantes t INNER JOIN misiones m ON t.id = m.tripulante_id ',
            after: '',
            tiles: [t('WHERE', 'kw'), t('t.sector', 'col'), t('m.codigo', 'col'), t('=', 'op'), t("'Norte'", 'val'), t("'Sur'", 'val')],
            solutionSql: "SELECT t.nombre, m.codigo FROM tripulantes t INNER JOIN misiones m ON t.id = m.tripulante_id WHERE t.sector = 'Norte'",
            hint: "Filtra por la tabla izquierda: WHERE t.sector = 'Norte'",
            lesson: 'INNER JOIN descarta automáticamente a los tripulantes que no tengan ninguna misión.'
          }
        ]
      },
      {
        id: '3-2',
        world: 3,
        title: 'Flanco Izquierdo',
        clause: 'LEFT JOIN',
        isBoss: false,
        practice: false,
        weapon: 'ESCUDO LEFT JOIN',
        actionLabel: 'UNIR ▲',
        intro: 'LEFT JOIN conserva TODAS las filas de la tabla izquierda (tripulantes), rellenando con NULL las columnas de misiones cuando no hay coincidencia.',
        tablesUsed: ['tripulantes', 'misiones'],
        waves: [
          {
            mode: 'result',
            mission: 'Lista TODOS los tripulantes (tengan o no misión) junto al código de misión.',
            before: 'SELECT t.nombre, m.codigo FROM tripulantes t ',
            after: '',
            tiles: [t('LEFT JOIN', 'kw'), t('INNER JOIN', 'kw'), t('misiones m', 'col'), t('ON', 'kw'), t('t.id', 'col'), t('=', 'op'), t('m.tripulante_id', 'col')],
            solutionSql: 'SELECT t.nombre, m.codigo FROM tripulantes t LEFT JOIN misiones m ON t.id = m.tripulante_id',
            hint: 'Usa LEFT JOIN misiones m ON t.id = m.tripulante_id',
            lesson: 'Con LEFT JOIN nadie de la tabla izquierda desaparece: sus columnas derechas salen NULL.'
          },
          {
            mode: 'result',
            mission: 'Lista todos los tripulantes del sector Este con sus misiones (o NULL si no tienen).',
            before: 'SELECT t.nombre, m.codigo FROM tripulantes t LEFT JOIN misiones m ON t.id = m.tripulante_id ',
            after: '',
            tiles: [t('WHERE', 'kw'), t('t.sector', 'col'), t('=', 'op'), t("'Este'", 'val'), t("'Sur'", 'val'), t('AND', 'kw')],
            solutionSql: "SELECT t.nombre, m.codigo FROM tripulantes t LEFT JOIN misiones m ON t.id = m.tripulante_id WHERE t.sector = 'Este'",
            hint: "Filtrar por la tabla izquierda en WHERE no rompe el LEFT JOIN: WHERE t.sector = 'Este'",
            lesson: 'Filtrar la tabla izquierda en WHERE mantiene intactas las filas sin coincidencia derecha.'
          },
          {
            mode: 'result',
            mission: 'Lista todos los Cadetes junto a sus puntos de misión (aunque sean NULL).',
            before: 'SELECT t.nombre, m.puntos FROM tripulantes t LEFT JOIN misiones m ON t.id = m.tripulante_id ',
            after: '',
            tiles: [t('WHERE', 'kw'), t('t.rol', 'col'), t('m.puntos', 'col'), t('=', 'op'), t("'Cadete'", 'val'), t('0', 'val')],
            solutionSql: "SELECT t.nombre, m.puntos FROM tripulantes t LEFT JOIN misiones m ON t.id = m.tripulante_id WHERE t.rol = 'Cadete'",
            hint: "WHERE t.rol = 'Cadete'",
            lesson: 'Los 3 cadetes aparecen con puntos = NULL gracias a LEFT JOIN.'
          }
        ]
      },
      {
        id: '3-3',
        world: 3,
        title: 'Comando Combinado',
        clause: 'JOIN + GROUP BY',
        isBoss: false,
        practice: false,
        weapon: 'CAÑÓN RELACIONAL',
        actionLabel: 'COMBINAR ▲',
        intro: 'Une tablas y agrupa en la misma consulta. ¡Ojo! Con LEFT JOIN, COUNT(m.id) cuenta 0 cuando no hay misión, mientras COUNT(*) contaría 1.',
        tablesUsed: ['tripulantes', 'misiones'],
        waves: [
          {
            mode: 'result',
            mission: 'Cuenta cuántas misiones tiene cada tripulante que SÍ haya hecho al menos una.',
            before: 'SELECT t.nombre, COUNT(m.id) FROM tripulantes t INNER JOIN misiones m ON t.id = m.tripulante_id ',
            after: '',
            tiles: [t('GROUP BY', 'kw'), t('t.nombre', 'col'), t('t.sector', 'col'), t('ORDER BY', 'kw')],
            solutionSql: 'SELECT t.nombre, COUNT(m.id) FROM tripulantes t INNER JOIN misiones m ON t.id = m.tripulante_id GROUP BY t.nombre',
            hint: 'Agrupa por t.nombre: GROUP BY t.nombre',
            lesson: 'INNER JOIN + GROUP BY resume únicamente a los registros con relaciones existentes.'
          },
          {
            mode: 'result',
            mission: 'Suma los puntos de misión totales por cada SECTOR.',
            before: 'SELECT t.sector, ',
            after: ' FROM tripulantes t INNER JOIN misiones m ON t.id = m.tripulante_id GROUP BY t.sector',
            tiles: [t('SUM(m.puntos)', 'kw'), t('COUNT(m.id)', 'kw'), t('AVG(m.puntos)', 'kw'), t('MAX(m.puntos)', 'kw')],
            solutionSql: 'SELECT t.sector, SUM(m.puntos) FROM tripulantes t INNER JOIN misiones m ON t.id = m.tripulante_id GROUP BY t.sector',
            hint: 'Suma la columna de la tabla misiones: SUM(m.puntos)',
            lesson: 'Puedes agrupar por una columna de la tabla izquierda y sumar una de la derecha.'
          },
          {
            mode: 'result',
            mission: 'Cuenta las misiones de TODOS los tripulantes (incluyendo los que tienen 0).',
            before: 'SELECT t.nombre, ',
            after: ' FROM tripulantes t LEFT JOIN misiones m ON t.id = m.tripulante_id GROUP BY t.nombre',
            tiles: [t('COUNT(m.id)', 'kw'), t('COUNT(*)', 'kw'), t('SUM(m.id)', 'kw')],
            solutionSql: 'SELECT t.nombre, COUNT(m.id) FROM tripulantes t LEFT JOIN misiones m ON t.id = m.tripulante_id GROUP BY t.nombre',
            hint: 'COUNT(*) contaría 1 en las filas NULL; usa COUNT(m.id) para obtener 0.',
            lesson: '¡Truco pro! COUNT(columna_derecha) ignora los NULL del LEFT JOIN y devuelve 0.'
          }
        ]
      },
      {
        id: '3-4',
        world: 3,
        title: 'JEFE FINAL: Naves Fantasma',
        clause: 'LEFT JOIN · IS NULL',
        isBoss: true,
        practice: false,
        weapon: 'DETECTOR ANTI-JOIN',
        actionLabel: 'DISPARAR ▲',
        intro: 'JEFE FINAL: El patrón LEFT JOIN ... WHERE derecha.id IS NULL (Anti-Join) localiza registros sin ninguna coincidencia en la otra tabla.',
        tablesUsed: ['tripulantes', 'misiones'],
        waves: [
          {
            mode: 'result',
            mission: 'Encuentra los nombres de todos los tripulantes que NO tienen ninguna misión.',
            before: 'SELECT t.nombre FROM tripulantes t LEFT JOIN misiones m ON t.id = m.tripulante_id ',
            after: '',
            tiles: [t('WHERE', 'kw'), t('m.id', 'col'), t('t.id', 'col'), t('IS NULL', 'kw'), t('IS NOT NULL', 'kw')],
            solutionSql: 'SELECT t.nombre FROM tripulantes t LEFT JOIN misiones m ON t.id = m.tripulante_id WHERE m.id IS NULL',
            hint: 'Las filas sin pareja tienen NULL en la tabla derecha: WHERE m.id IS NULL',
            lesson: 'LEFT JOIN + WHERE m.id IS NULL es el anti-join más limpio y rápido en SQL.'
          },
          {
            mode: 'result',
            mission: 'Encuentra los tripulantes sin misión que sean del sector Este.',
            before: 'SELECT t.nombre FROM tripulantes t LEFT JOIN misiones m ON t.id = m.tripulante_id WHERE ',
            after: '',
            tiles: [t('m.id', 'col'), t('IS NULL', 'kw'), t('AND', 'kw'), t('t.sector', 'col'), t('=', 'op'), t("'Este'", 'val'), t('OR', 'kw')],
            solutionSql: "SELECT t.nombre FROM tripulantes t LEFT JOIN misiones m ON t.id = m.tripulante_id WHERE m.id IS NULL AND t.sector = 'Este'",
            hint: "WHERE m.id IS NULL AND t.sector = 'Este'",
            lesson: 'Puedes encadenar más filtros con AND sobre la tabla izquierda tras el anti-join.'
          },
          {
            mode: 'result',
            mission: 'Cuenta cuántos tripulantes NO tienen ninguna misión asignada.',
            before: 'SELECT ',
            after: ' FROM tripulantes t LEFT JOIN misiones m ON t.id = m.tripulante_id WHERE m.id IS NULL',
            tiles: [t('COUNT(*)', 'kw'), t('COUNT(m.id)', 'kw'), t('SUM(t.id)', 'kw')],
            solutionSql: 'SELECT COUNT(*) FROM tripulantes t LEFT JOIN misiones m ON t.id = m.tripulante_id WHERE m.id IS NULL',
            hint: 'Aquí m.id es NULL en todas las filas filtradas, así que COUNT(m.id) daría 0. ¡Usa COUNT(*)!',
            lesson: '¡CAMPEÓN DE SQL ARCADE! Has completado los 3 Mundos del Puente Relacional.'
          }
        ]
      }
    ]
  }
];

export function getAllArcadeLevels() {
  return ARCADE_WORLDS.flatMap(w => w.levels);
}

export function getArcadeLevelById(levelId) {
  return getAllArcadeLevels().find(l => l.id === levelId) || ARCADE_WORLDS[0].levels[0];
}
