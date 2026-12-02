/**
 * missions.js — Campaña completa de 30 misiones de PokéSQL: Aventura en Kanto
 * Organizada en 5 Actos y 8 Medallas de Gimnasio, con narrativa Pokémon,
 * coordenadas en el mapa SVG de Kanto, artwork oficial de PokeAPI,
 * consultas solución, verificación DML y 3 pistas progresivas del Prof. Oak.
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
    role: 'Investigador Pokémon · Pueblo Paleta',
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
  jenny_bill: {
    id: 'jenny_bill',
    name: 'Oficial Jenny & Bill',
    role: 'Investigación Anti-Rocket · Carmín y Lavanda',
    markerType: 'rocket',
    color: '#facc15',
    blip: 'R'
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
  { id: 1, roman: 'I',   title: 'Primeros Pasos en Kanto',               contactId: 'oak',         zone: 'Pueblo Paleta / Bosque Verde' },
  { id: 2, roman: 'II',  title: 'Gimnasios y Estadísticas',              contactId: 'brock_misty', zone: 'Ciudad Plateada / Ciudad Celeste' },
  { id: 3, roman: 'III', title: 'El Misterio del Team Rocket',           contactId: 'jenny_bill',  zone: 'Ciudad Carmín / Pueblo Lavanda' },
  { id: 4, roman: 'IV',  title: 'Torre Silph y Legendarios',             contactId: 'silph',       zone: 'Ciudad Azafrán' },
  { id: 5, roman: 'V',   title: 'La Liga Pokémon y el Rescate de Mewtwo',contactId: 'lance',       zone: 'Isla Canela / Meseta Añil' }
];

export const MISSIONS = [
  // =========================================================================
  // ACTO I: Primeros Pasos en Kanto (Profesor Oak)
  // =========================================================================
  {
    id: 1,
    act: 1,
    title: 'Tu primera Pokédex',
    contactId: 'oak',
    location: 'Pueblo Paleta',
    coords: { x: 175, y: 465 },
    featuredPokemon: 25,
    concepts: ['SELECT *', 'FROM'],
    narrative: '«¡Bienvenido al mundo Pokémon! Antes de salir a la Ruta 1 necesitas calibrar tu nueva Pokédex SQL. Extrae el registro completo de todas las especies almacenadas en la base de datos.»',
    objective: 'Obtén todas las columnas (<code>*</code>) y filas de la tabla <code>especies</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT * FROM especies;',
    hints: [
      'Para ver todos los datos de una tabla usa SELECT * FROM nombre_tabla.',
      'La tabla que guarda el catálogo de Pokémon se llama especies.',
      'Consulta completa: SELECT * FROM especies;'
    ]
  },
  {
    id: 2,
    act: 1,
    title: 'Elección inicial',
    contactId: 'oak',
    location: 'Pueblo Paleta',
    coords: { x: 238, y: 452 },
    featuredPokemon: 4,
    concepts: ['SELECT', 'WHERE', 'IN'],
    narrative: '«Sobre mi mesa del laboratorio hay tres Pokéballs muy especiales: los números 1, 4 y 7 de la Pokédex. Consulta sus datos básicos para elegir a tu compañero.»',
    objective: 'Muestra <code>numero_pokedex</code>, <code>nombre</code> y <code>tipo_primario</code> de la tabla <code>especies</code> donde <code>numero_pokedex IN (1, 4, 7)</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT numero_pokedex, nombre, tipo_primario FROM especies WHERE numero_pokedex IN (1, 4, 7);',
    hints: [
      'Indica las tres columnas exactas después de SELECT: numero_pokedex, nombre, tipo_primario.',
      'Usa WHERE numero_pokedex IN (1, 4, 7) para filtrar los tres iniciales de Kanto.',
      'Consulta completa: SELECT numero_pokedex, nombre, tipo_primario FROM especies WHERE numero_pokedex IN (1, 4, 7);'
    ]
  },
  {
    id: 3,
    act: 1,
    title: 'Peligro en el Bosque Verde',
    contactId: 'oak',
    location: 'Ciudad Verde',
    coords: { x: 205, y: 360 },
    featuredPokemon: 15,
    concepts: ['WHERE', 'OR / IN'],
    narrative: '«Vas a cruzar el Bosque Verde y está lleno de Pokémon venenosos e insectos. Consulta todas las especies cuyo tipo primario sea Bicho o Veneno para preparar antídotos.»',
    objective: 'Muestra todos los datos (<code>*</code>) de las <code>especies</code> con <code>tipo_primario = \'Bicho\'</code> o <code>tipo_primario = \'Veneno\'</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT * FROM especies WHERE tipo_primario IN ('Bicho', 'Veneno');",
    hints: [
      'Filtra la columna tipo_primario de la tabla especies.',
      'Puedes usar tipo_primario = \'Bicho\' OR tipo_primario = \'Veneno\', o bien tipo_primario IN (\'Bicho\', \'Veneno\').',
      "Consulta completa: SELECT * FROM especies WHERE tipo_primario = 'Bicho' OR tipo_primario = 'Veneno';"
    ]
  },
  {
    id: 4,
    act: 1,
    title: 'Velocistas de Ruta',
    contactId: 'oak',
    location: 'Bosque Verde',
    coords: { x: 162, y: 278 },
    featuredPokemon: 142,
    concepts: ['ORDER BY DESC', 'LIMIT'],
    narrative: '«En combate, atacar primero puede decidir la victoria. Saca la lista de los 5 Pokémon más veloces de toda la Pokédex ordenados de mayor a menor velocidad base.»',
    objective: 'Muestra <code>numero_pokedex</code>, <code>nombre</code> y <code>velocidad_base</code> de los 5 Pokémon más rápidos de <code>especies</code> (<code>ORDER BY velocidad_base DESC LIMIT 5</code>).',
    type: 'SELECT',
    orderSensitive: false,
    orderCheck: { colIndex: 2, dir: 'DESC' },
    solutionQuery: 'SELECT numero_pokedex, nombre, velocidad_base FROM especies ORDER BY velocidad_base DESC LIMIT 5;',
    hints: [
      'Selecciona exactamente tres columnas: numero_pokedex, nombre, velocidad_base.',
      'Ordena de mayor a menor con ORDER BY velocidad_base DESC y recorta a 5 filas con LIMIT 5.',
      'Consulta completa: SELECT numero_pokedex, nombre, velocidad_base FROM especies ORDER BY velocidad_base DESC LIMIT 5;'
    ]
  },
  {
    id: 5,
    act: 1,
    title: 'Ataques devastadores',
    contactId: 'oak',
    location: 'Bosque Verde',
    coords: { x: 242, y: 256 },
    featuredPokemon: 6,
    concepts: ['WHERE', 'AND', '>='],
    narrative: '«De nada sirve un ataque potentísimo si falla en el momento decisivo. Busca en la tabla de movimientos aquellos ataques que tengan potencia >= 100 y 100% de precisión.»',
    objective: 'Muestra todos los datos (<code>*</code>) de los <code>movimientos</code> con <code>potencia &gt;= 100</code> y <code>precision_pct = 100</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT * FROM movimientos WHERE potencia >= 100 AND precision_pct = 100;',
    hints: [
      'Consulta la tabla movimientos usando SELECT * FROM movimientos.',
      'Combina las dos condiciones con AND: potencia >= 100 AND precision_pct = 100.',
      'Consulta completa: SELECT * FROM movimientos WHERE potencia >= 100 AND precision_pct = 100;'
    ]
  },
  {
    id: 6,
    act: 1,
    title: 'Rastreo por nombre',
    contactId: 'oak',
    location: 'Bosque Verde',
    coords: { x: 198, y: 205 },
    featuredPokemon: 3,
    concepts: ['LIKE', 'OR', '%'],
    narrative: '«Estoy estudiando las líneas evolutivas de los iniciales de fuego y planta. Filtra todas las especies cuyo nombre empiece por "Char" o termine en "saur".»',
    objective: 'Muestra todos los datos (<code>*</code>) de <code>especies</code> cuyo <code>nombre</code> empiece por <code>\'Char\'</code> o termine en <code>\'saur\'</code> usando <code>LIKE</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT * FROM especies WHERE nombre LIKE 'Char%' OR nombre LIKE '%saur';",
    hints: [
      'El comodín % al final (\'Char%\') busca cadenas que empiezan por Char; al principio (\'%saur\') busca las que terminan en saur.',
      'Une ambas condiciones con el operador lógico OR.',
      "Consulta completa: SELECT * FROM especies WHERE nombre LIKE 'Char%' OR nombre LIKE '%saur';"
    ]
  },

  // =========================================================================
  // ACTO II: Gimnasios y Estadísticas (Brock y Misty)
  // =========================================================================
  {
    id: 7,
    act: 2,
    title: 'Censo por tipos',
    contactId: 'brock_misty',
    location: 'Ciudad Plateada',
    coords: { x: 170, y: 132 },
    featuredPokemon: 95,
    concepts: ['GROUP BY', 'COUNT()'],
    narrative: '«Soy Brock, Líder de Ciudad Plateada. Un buen entrenador conoce el equilibrio de los elementos. Cuenta cuántas especies hay registradas de cada tipo primario.»',
    objective: 'Muestra <code>tipo_primario</code> y el número de especies (<code>COUNT(*)</code>) de la tabla <code>especies</code> agrupadas por <code>tipo_primario</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT tipo_primario, COUNT(*) AS total FROM especies GROUP BY tipo_primario;',
    hints: [
      'Agrupa las filas por tipo_primario usando GROUP BY tipo_primario.',
      'En el SELECT incluye la columna tipo_primario y COUNT(*).',
      'Consulta completa: SELECT tipo_primario, COUNT(*) AS total FROM especies GROUP BY tipo_primario;'
    ]
  },
  {
    id: 8,
    act: 2,
    title: 'Potencia media elemental',
    contactId: 'brock_misty',
    location: 'Ciudad Plateada',
    coords: { x: 245, y: 126 },
    featuredPokemon: 74,
    concepts: ['AVG()', 'GROUP BY', 'ORDER BY'],
    narrative: '«Antes de enfrentarte a mi Onix, analiza qué tipos de movimientos golpean más fuerte de media. Ordénalos de mayor a menor potencia media.»',
    objective: 'Muestra el <code>tipo</code> y la potencia media (<code>AVG(potencia)</code>) de la tabla <code>movimientos</code> agrupados por <code>tipo</code>, ordenados de mayor a menor potencia media.',
    type: 'SELECT',
    orderSensitive: false,
    orderCheck: { colIndex: 1, dir: 'DESC' },
    solutionQuery: 'SELECT tipo, AVG(potencia) AS potencia_media FROM movimientos GROUP BY tipo ORDER BY potencia_media DESC;',
    hints: [
      'Usa AVG(potencia) junto con GROUP BY tipo en la tabla movimientos.',
      'Añade ORDER BY AVG(potencia) DESC al final para ordenar de más fuerte a más débil.',
      'Consulta completa: SELECT tipo, AVG(potencia) AS potencia_media FROM movimientos GROUP BY tipo ORDER BY potencia_media DESC;'
    ]
  },
  {
    id: 9,
    act: 2,
    title: 'Entrenadores experimentados',
    contactId: 'brock_misty',
    location: 'Ciudad Plateada',
    coords: { x: 325, y: 122 },
    featuredPokemon: 112,
    concepts: ['MAX()', 'AVG()', 'GROUP BY'],
    narrative: '«La Liga quiere evaluar el nivel de los entrenadores de la región. Calcula el nivel máximo y la media de nivel de los Pokémon capturados por cada entrenador.»',
    objective: 'Muestra <code>id_entrenador</code>, <code>MAX(nivel)</code> y <code>AVG(nivel)</code> de la tabla <code>capturas</code> agrupados por <code>id_entrenador</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT id_entrenador, MAX(nivel) AS nivel_max, AVG(nivel) AS nivel_medio FROM capturas GROUP BY id_entrenador;',
    hints: [
      'Consulta la tabla capturas y agrupa por id_entrenador.',
      'Selecciona en orden: id_entrenador, MAX(nivel), AVG(nivel).',
      'Consulta completa: SELECT id_entrenador, MAX(nivel) AS nivel_max, AVG(nivel) AS nivel_medio FROM capturas GROUP BY id_entrenador;'
    ]
  },
  {
    id: 10,
    act: 2,
    title: 'Coleccionistas compulsivos',
    contactId: 'brock_misty',
    location: 'Ciudad Celeste',
    coords: { x: 445, y: 118 },
    featuredPokemon: 121,
    concepts: ['GROUP BY', 'HAVING COUNT()'],
    narrative: '«¡Hola! Soy Misty, de Ciudad Celeste. Busco entrenadores que ya tengan un equipo completo: obtén los IDs de quienes hayan capturado más de 5 Pokémon en total.»',
    objective: 'Muestra únicamente <code>id_entrenador</code> de la tabla <code>capturas</code> para aquellos entrenadores con más de 5 capturas (<code>GROUP BY id_entrenador HAVING COUNT(*) &gt; 5</code>).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT id_entrenador FROM capturas GROUP BY id_entrenador HAVING COUNT(*) > 5;',
    hints: [
      'Para filtrar resultados tras agrupar con COUNT(*) debes usar HAVING, no WHERE.',
      'Devuelve solo la columna id_entrenador con HAVING COUNT(*) > 5.',
      'Consulta completa: SELECT id_entrenador FROM capturas GROUP BY id_entrenador HAVING COUNT(*) > 5;'
    ]
  },
  {
    id: 11,
    act: 2,
    title: 'Tanques defensivos',
    contactId: 'brock_misty',
    location: 'Ciudad Celeste',
    coords: { x: 512, y: 112 },
    featuredPokemon: 9,
    concepts: ['GROUP BY', 'HAVING AVG()'],
    narrative: '«Mis ataques de agua necesitan saber qué tipos resisten mejor los golpes físicos. Muestra los tipo_primario cuya media de defensa_base supere los 85 puntos.»',
    objective: 'Muestra únicamente <code>tipo_primario</code> de <code>especies</code> agrupando por <code>tipo_primario</code> donde <code>AVG(defensa_base) &gt; 85</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT tipo_primario FROM especies GROUP BY tipo_primario HAVING AVG(defensa_base) > 85;',
    hints: [
      'Agrupa la tabla especies por tipo_primario.',
      'Aplica el filtro sobre la media con HAVING AVG(defensa_base) > 85.',
      'Consulta completa: SELECT tipo_primario FROM especies GROUP BY tipo_primario HAVING AVG(defensa_base) > 85;'
    ]
  },
  {
    id: 12,
    act: 2,
    title: 'Récord de batallas',
    contactId: 'brock_misty',
    location: 'Ciudad Celeste',
    coords: { x: 576, y: 138 },
    featuredPokemon: 130,
    concepts: ['GROUP BY', 'COUNT()', 'ORDER BY DESC'],
    narrative: '«Veamos quién domina los estadios de Kanto. Cuenta cuántos combates ha ganado cada ganador_id en la tabla combates y ordénalos de mayor a menor número de victorias.»',
    objective: 'Muestra <code>ganador_id</code> y el total de victorias (<code>COUNT(*)</code>) de la tabla <code>combates</code>, ordenados de mayor a menor victorias.',
    type: 'SELECT',
    orderSensitive: false,
    orderCheck: { colIndex: 1, dir: 'DESC' },
    solutionQuery: 'SELECT ganador_id, COUNT(*) AS victorias FROM combates GROUP BY ganador_id ORDER BY victorias DESC;',
    hints: [
      'Agrupa la tabla combates por ganador_id y cuenta filas con COUNT(*).',
      'Ordena el ranking con ORDER BY COUNT(*) DESC (o por el alias que elijas).',
      'Consulta completa: SELECT ganador_id, COUNT(*) AS victorias FROM combates GROUP BY ganador_id ORDER BY victorias DESC;'
    ]
  },

  // =========================================================================
  // ACTO III: El Misterio del Team Rocket (Oficial Jenny & Bill)
  // =========================================================================
  {
    id: 13,
    act: 3,
    title: '¿De quién es ese Pikachu?',
    contactId: 'jenny_bill',
    location: 'Ciudad Carmín',
    coords: { x: 432, y: 432 },
    featuredPokemon: 25,
    concepts: ['INNER JOIN', 'Multi-JOIN'],
    narrative: '«¡Atención entrenador! Soy la Oficial Jenny en Ciudad Carmín. Hemos avistado un Pikachu merodeando el puerto del S.S. Anne. Cruza capturas, especies y entrenadores para ver todos los Pikachu registrados.»',
    objective: 'Une <code>capturas</code>, <code>especies</code> y <code>entrenadores</code> para mostrar el <code>mote</code>, <code>nivel</code> y <code>entrenadores.nombre</code> de todos los Pokémon cuya especie sea <code>\'Pikachu\'</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT c.mote, c.nivel, e.nombre FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex INNER JOIN entrenadores e ON c.id_entrenador = e.id_entrenador WHERE es.nombre = 'Pikachu';",
    hints: [
      'Une capturas con especies por numero_pokedex, y capturas con entrenadores por id_entrenador.',
      'Filtra por WHERE especies.nombre = \'Pikachu\' y devuelve mote, nivel y el nombre del entrenador.',
      "Consulta completa: SELECT c.mote, c.nivel, e.nombre FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex INNER JOIN entrenadores e ON c.id_entrenador = e.id_entrenador WHERE es.nombre = 'Pikachu';"
    ]
  },
  {
    id: 14,
    act: 3,
    title: 'Líderes de Gimnasio',
    contactId: 'jenny_bill',
    location: 'Ciudad Carmín',
    coords: { x: 498, y: 446 },
    featuredPokemon: 26,
    concepts: ['INNER JOIN'],
    narrative: '«Necesitamos coordinar a todos los Líderes de Gimnasio de Kanto ante la amenaza del Team Rocket. Saca la lista oficial de cada gimnasio con el nombre de su líder.»',
    objective: 'Une <code>gimnasios</code> y <code>entrenadores</code> para mostrar <code>gimnasios.ciudad</code>, <code>medalla</code>, <code>tipo_especialidad</code> y <code>entrenadores.nombre</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT g.ciudad, g.medalla, g.tipo_especialidad, e.nombre FROM gimnasios g INNER JOIN entrenadores e ON g.lider_id = e.id_entrenador;',
    hints: [
      'La clave foránea que enlaza ambos registros es gimnasios.lider_id = entrenadores.id_entrenador.',
      'Asegúrate de usar g.ciudad para evitar ambigüedad con entrenadores.ciudad.',
      'Consulta completa: SELECT g.ciudad, g.medalla, g.tipo_especialidad, e.nombre FROM gimnasios g INNER JOIN entrenadores e ON g.lider_id = e.id_entrenador;'
    ]
  },
  {
    id: 15,
    act: 3,
    title: 'Entrenadores sin capturas',
    contactId: 'jenny_bill',
    location: 'Ciudad Carmín',
    coords: { x: 560, y: 422 },
    featuredPokemon: 10,
    concepts: ['LEFT JOIN', 'IS NULL'],
    narrative: '«¡Hola, soy Bill! Mi sistema de almacenamiento PC detecta cuentas de entrenadores recién registrados que todavía no tienen ningún Pokémon. Encuéntralos con un LEFT JOIN.»',
    objective: 'Usa <code>LEFT JOIN</code> entre <code>entrenadores</code> y <code>capturas</code> para mostrar el <code>id_entrenador</code> y <code>nombre</code> de quienes no tienen ninguna captura (<code>id_captura IS NULL</code>).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT e.id_entrenador, e.nombre FROM entrenadores e LEFT JOIN capturas c ON e.id_entrenador = c.id_entrenador WHERE c.id_captura IS NULL;',
    hints: [
      'Pon entrenadores a la izquierda y haz LEFT JOIN capturas ON e.id_entrenador = c.id_entrenador.',
      'Quienes no tienen capturas tendrán NULL en las columnas de capturas: filtra con WHERE c.id_captura IS NULL.',
      'Consulta completa: SELECT e.id_entrenador, e.nombre FROM entrenadores e LEFT JOIN capturas c ON e.id_entrenador = c.id_entrenador WHERE c.id_captura IS NULL;'
    ]
  },
  {
    id: 16,
    act: 3,
    title: 'Infiltrados del Team Rocket',
    contactId: 'jenny_bill',
    location: 'Pueblo Lavanda',
    coords: { x: 672, y: 318 },
    featuredPokemon: 110,
    concepts: ['Multi-JOIN', 'WHERE'],
    narrative: '«¡El Team Rocket ha tomado la Torre Pokémon de Pueblo Lavanda! Localiza todos los Pokémon en manos de entrenadores cuya columna equipo_villano sea "Team Rocket".»',
    objective: 'Muestra <code>especies.numero_pokedex</code>, <code>especies.nombre</code>, <code>capturas.nivel</code> y <code>entrenadores.nombre</code> de las capturas pertenecientes a <code>equipo_villano = \'Team Rocket\'</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT es.numero_pokedex, es.nombre, c.nivel, e.nombre AS entrenador FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex INNER JOIN entrenadores e ON c.id_entrenador = e.id_entrenador WHERE e.equipo_villano = 'Team Rocket';",
    hints: [
      'Une las tres tablas: capturas con especies y capturas con entrenadores.',
      'Filtra con WHERE entrenadores.equipo_villano = \'Team Rocket\'.',
      "Consulta completa: SELECT es.numero_pokedex, es.nombre, c.nivel, e.nombre AS entrenador FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex INNER JOIN entrenadores e ON c.id_entrenador = e.id_entrenador WHERE e.equipo_villano = 'Team Rocket';"
    ]
  },
  {
    id: 17,
    act: 3,
    title: 'Arsenal de combate',
    contactId: 'jenny_bill',
    location: 'Pueblo Lavanda',
    coords: { x: 718, y: 278 },
    featuredPokemon: 4,
    concepts: ['Multi-JOIN', 'N:M'],
    narrative: '«Antes de asaltar el escondite Rocket, revisemos los movimientos que conoce tu Pokémon inicial (id_captura = 1) cruzando la tabla intermedia pokemon_movimientos.»',
    objective: 'Cruza <code>capturas</code>, <code>pokemon_movimientos</code> y <code>movimientos</code> para mostrar únicamente el <code>nombre</code> de los movimientos que conoce el Pokémon con <code>id_captura = 1</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT m.nombre FROM capturas c INNER JOIN pokemon_movimientos pm ON c.id_captura = pm.id_captura INNER JOIN movimientos m ON pm.id_movimiento = m.id_movimiento WHERE c.id_captura = 1;',
    hints: [
      'La tabla puente pokemon_movimientos conecta id_captura con id_movimiento.',
      'Filtra por WHERE c.id_captura = 1 y selecciona solo m.nombre.',
      'Consulta completa: SELECT m.nombre FROM capturas c INNER JOIN pokemon_movimientos pm ON c.id_captura = pm.id_captura INNER JOIN movimientos m ON pm.id_movimiento = m.id_movimiento WHERE c.id_captura = 1;'
    ]
  },
  {
    id: 18,
    act: 3,
    title: 'Especies salvajes no capturadas',
    contactId: 'jenny_bill',
    location: 'Pueblo Lavanda',
    coords: { x: 658, y: 245 },
    featuredPokemon: 131,
    concepts: ['LEFT JOIN', 'IS NULL'],
    narrative: '«Para completar la Pokédex de Kanto, Bill quiere saber qué especies salvajes todavía NO han sido capturadas por ningún entrenador de la región.»',
    objective: 'Usa <code>LEFT JOIN</code> entre <code>especies</code> y <code>capturas</code> para mostrar <code>especies.numero_pokedex</code> y <code>especies.nombre</code> donde <code>capturas.id_captura IS NULL</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT es.numero_pokedex, es.nombre FROM especies es LEFT JOIN capturas c ON es.numero_pokedex = c.numero_pokedex WHERE c.id_captura IS NULL;',
    hints: [
      'Haz LEFT JOIN capturas c ON es.numero_pokedex = c.numero_pokedex partiendo desde especies.',
      'Filtra las especies sin capturas con WHERE c.id_captura IS NULL.',
      'Consulta completa: SELECT es.numero_pokedex, es.nombre FROM especies es LEFT JOIN capturas c ON es.numero_pokedex = c.numero_pokedex WHERE c.id_captura IS NULL;'
    ]
  },

  // =========================================================================
  // ACTO IV: Torre Silph y Legendarios (Presidente Silph S.A. — Ciudad Azafrán)
  // =========================================================================
  {
    id: 19,
    act: 4,
    title: 'Élite ofensiva',
    contactId: 'silph',
    location: 'Ciudad Azafrán',
    coords: { x: 446, y: 252 },
    featuredPokemon: 68,
    concepts: ['Subconsulta Escalar', 'AVG()'],
    narrative: '«¡Gracias por venir a Silph S.A.! El Team Rocket nos rodea. Necesitamos identificar a los atacantes de élite: especies cuyo ataque_base supere la media global de toda la Pokédex.»',
    objective: 'Muestra <code>numero_pokedex</code>, <code>nombre</code> y <code>ataque_base</code> de las <code>especies</code> cuyo <code>ataque_base</code> sea mayor que <code>(SELECT AVG(ataque_base) FROM especies)</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT numero_pokedex, nombre, ataque_base FROM especies WHERE ataque_base > (SELECT AVG(ataque_base) FROM especies);',
    hints: [
      'No puedes escribir WHERE ataque_base > AVG(ataque_base) directamente; necesitas una subconsulta escalar.',
      'Escribe WHERE ataque_base > (SELECT AVG(ataque_base) FROM especies).',
      'Consulta completa: SELECT numero_pokedex, nombre, ataque_base FROM especies WHERE ataque_base > (SELECT AVG(ataque_base) FROM especies);'
    ]
  },
  {
    id: 20,
    act: 4,
    title: 'Puros de corazón',
    contactId: 'silph',
    location: 'Ciudad Azafrán',
    coords: { x: 518, y: 252 },
    featuredPokemon: 121,
    concepts: ['NOT IN', 'NOT EXISTS', 'DISTINCT'],
    narrative: '«Buscamos aliados de confianza para defender el edificio: entrenadores que tengan al menos un Pokémon de tipo Agua pero NUNCA hayan capturado ninguno de tipo Veneno.»',
    objective: 'Muestra el <code>nombre</code> (sin duplicados, <code>DISTINCT</code>) de los <code>entrenadores</code> que poseen algún Pokémon con <code>tipo_primario = \'Agua\'</code> pero ningún Pokémon de tipo <code>\'Veneno\'</code> (usa <code>NOT IN</code> o <code>NOT EXISTS</code>).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT DISTINCT e.nombre FROM entrenadores e INNER JOIN capturas c ON e.id_entrenador = c.id_entrenador INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE es.tipo_primario = 'Agua' AND e.id_entrenador NOT IN (SELECT c2.id_entrenador FROM capturas c2 INNER JOIN especies es2 ON c2.numero_pokedex = es2.numero_pokedex WHERE es2.tipo_primario = 'Veneno' OR es2.tipo_secundario = 'Veneno');",
    hints: [
      'Un mismo entrenador puede tener varios Pokémon; filtrar tipo != \'Veneno\' no excluye al entrenador si tiene otro de Agua.',
      'Usa AND e.id_entrenador NOT IN (SELECT c2.id_entrenador FROM capturas c2 JOIN especies es2 ON c2.numero_pokedex = es2.numero_pokedex WHERE es2.tipo_primario = \'Veneno\').',
      "Consulta completa: SELECT DISTINCT e.nombre FROM entrenadores e INNER JOIN capturas c ON e.id_entrenador = c.id_entrenador INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE es.tipo_primario = 'Agua' AND e.id_entrenador NOT IN (SELECT c2.id_entrenador FROM capturas c2 INNER JOIN especies es2 ON c2.numero_pokedex = es2.numero_pokedex WHERE es2.tipo_primario = 'Veneno');"
    ]
  },
  {
    id: 21,
    act: 4,
    title: 'Clasificación de poder',
    contactId: 'silph',
    location: 'Ciudad Azafrán',
    coords: { x: 556, y: 295 },
    featuredPokemon: 143,
    concepts: ['CASE WHEN', 'Expresiones'],
    narrative: '«Nuestro escáner de la Master Ball clasifica cada especie según la suma de su hp_base + ataque_base en tres tiers tácticos. Genera el informe completo.»',
    objective: 'Muestra <code>numero_pokedex</code>, <code>nombre</code> y una columna <code>tier</code> usando <code>CASE WHEN</code> sobre <code>hp_base + ataque_base</code>: <code>\'Legendario/Élite\'</code> (&gt;= 200), <code>\'Competitivo\'</code> (140 a 199) o <code>\'Inicial\'</code> (&lt; 140).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT numero_pokedex, nombre, CASE WHEN hp_base + ataque_base >= 200 THEN 'Legendario/Élite' WHEN hp_base + ataque_base >= 140 THEN 'Competitivo' ELSE 'Inicial' END AS tier FROM especies;",
    hints: [
      'Usa CASE WHEN hp_base + ataque_base >= 200 THEN \'Legendario/Élite\' WHEN ... ELSE \'Inicial\' END AS tier.',
      'Cuida las tildes exactas: \'Legendario/Élite\', \'Competitivo\' e \'Inicial\'.',
      "Consulta completa: SELECT numero_pokedex, nombre, CASE WHEN hp_base + ataque_base >= 200 THEN 'Legendario/Élite' WHEN hp_base + ataque_base BETWEEN 140 AND 199 THEN 'Competitivo' ELSE 'Inicial' END AS tier FROM especies;"
    ]
  },
  {
    id: 22,
    act: 4,
    title: 'El equipo del Campeón',
    contactId: 'silph',
    location: 'Ciudad Azafrán',
    coords: { x: 488, y: 315 },
    featuredPokemon: 149,
    concepts: ['Subconsulta', 'INNER JOIN'],
    narrative: '«El Campeón Lance nos ha enviado refuerzos. Usa una subconsulta para obtener el id_entrenador de "Lance" y lista los Pokémon que lleva activos (en_equipo = 1).»',
    objective: 'Muestra <code>especies.numero_pokedex</code>, <code>especies.nombre</code> y <code>capturas.nivel</code> de los Pokémon con <code>en_equipo = 1</code> pertenecientes al entrenador <code>\'Lance\'</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT es.numero_pokedex, es.nombre, c.nivel FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE c.en_equipo = 1 AND c.id_entrenador = (SELECT id_entrenador FROM entrenadores WHERE nombre = 'Lance');",
    hints: [
      'La subconsulta para hallar a Lance es: (SELECT id_entrenador FROM entrenadores WHERE nombre = \'Lance\').',
      'No olvides añadir la condición AND c.en_equipo = 1 para excluir los Pokémon guardados en el PC.',
      "Consulta completa: SELECT es.numero_pokedex, es.nombre, c.nivel FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE c.en_equipo = 1 AND c.id_entrenador = (SELECT id_entrenador FROM entrenadores WHERE nombre = 'Lance');"
    ]
  },
  {
    id: 23,
    act: 4,
    title: 'La bestia más veloz',
    contactId: 'silph',
    location: 'Ciudad Azafrán',
    coords: { x: 428, y: 318 },
    featuredPokemon: 65,
    concepts: ['Subconsulta', 'MAX()'],
    narrative: '«Los Pokémon eléctricos presumen de ser los más rápidos de Kanto, pero los informes de Silph dicen que existen especies aún más veloces que TODOS los de tipo_primario Eléctrico.»',
    objective: 'Muestra <code>numero_pokedex</code>, <code>nombre</code> y <code>velocidad_base</code> de las <code>especies</code> cuya <code>velocidad_base</code> supere a la de todos los Pokémon de <code>tipo_primario = \'Eléctrico\'</code> (<code>&gt; (SELECT MAX(velocidad_base) ...)</code>).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT numero_pokedex, nombre, velocidad_base FROM especies WHERE velocidad_base > (SELECT MAX(velocidad_base) FROM especies WHERE tipo_primario = 'Eléctrico');",
    hints: [
      'Superar a TODOS los eléctricos equivale a superar el máximo: MAX(velocidad_base).',
      'Recuerda la tilde en \'Eléctrico\' dentro de la subconsulta.',
      "Consulta completa: SELECT numero_pokedex, nombre, velocidad_base FROM especies WHERE velocidad_base > (SELECT MAX(velocidad_base) FROM especies WHERE tipo_primario = 'Eléctrico');"
    ]
  },
  {
    id: 24,
    act: 4,
    title: 'Doble amenaza',
    contactId: 'silph',
    location: 'Ciudad Azafrán',
    coords: { x: 522, y: 356 },
    featuredPokemon: 145,
    concepts: ['INTERSECT', 'Conjuntos'],
    narrative: '«Última alerta en Torre Silph: usa INTERSECT para localizar los id_entrenador que cumplan dos condiciones a la vez: tienen algún Pokémon con nivel >= 50 Y poseen un Pokémon legendario (legendario = 1).»',
    objective: 'Usa <code>INTERSECT</code> para obtener los <code>id_entrenador</code> que tengan algún Pokémon con <code>nivel &gt;= 50</code> y también alguno cuya especie tenga <code>legendario = 1</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT id_entrenador FROM capturas WHERE nivel >= 50 INTERSECT SELECT c.id_entrenador FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE es.legendario = 1;',
    hints: [
      'INTERSECT cruza dos consultas SELECT que devuelven exactamente 1 columna (id_entrenador).',
      'Primera consulta: desde capturas con WHERE nivel >= 50. Segunda: capturas JOIN especies con WHERE es.legendario = 1.',
      'Consulta completa: SELECT id_entrenador FROM capturas WHERE nivel >= 50 INTERSECT SELECT c.id_entrenador FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE es.legendario = 1;'
    ]
  },

  // =========================================================================
  // ACTO V: La Liga Pokémon y el Rescate de Mewtwo (Lance — Isla Canela / Meseta Añil)
  // =========================================================================
  {
    id: 25,
    act: 5,
    title: 'Poder total por entrenador',
    contactId: 'lance',
    location: 'Isla Canela',
    coords: { x: 162, y: 552 },
    featuredPokemon: 149,
    concepts: ['CTE (WITH)', 'SUM()', 'LIMIT 3'],
    narrative: '«Soy Lance, Campeón de la Liga. Antes de cruzar la Calle Victoria, usa una CTE (WITH) para sumar el nivel de los Pokémon en_equipo = 1 de cada entrenador y descubre al Top 3 más fuerte de Kanto.»',
    objective: 'Usando <code>WITH</code>, calcula <code>nivel_total</code> = suma de <code>nivel</code> de las capturas con <code>en_equipo = 1</code> por entrenador y muestra <code>nombre</code> y <code>nivel_total</code> de los 3 entrenadores más fuertes ordenados de mayor a menor.',
    type: 'SELECT',
    orderSensitive: true,
    solutionQuery: `WITH poder_equipo AS (
  SELECT id_entrenador, SUM(nivel) AS nivel_total
  FROM capturas
  WHERE en_equipo = 1
  GROUP BY id_entrenador
)
SELECT e.nombre, p.nivel_total
FROM poder_equipo p
INNER JOIN entrenadores e ON p.id_entrenador = e.id_entrenador
ORDER BY p.nivel_total DESC
LIMIT 3;`,
    hints: [
      'Define una CTE con WITH poder_equipo AS (SELECT id_entrenador, SUM(nivel) AS nivel_total FROM capturas WHERE en_equipo = 1 GROUP BY id_entrenador).',
      'Luego haz JOIN con entrenadores, ordena ORDER BY nivel_total DESC y limita a 3 filas con LIMIT 3.',
      'Consulta completa: WITH poder_equipo AS (SELECT id_entrenador, SUM(nivel) AS nivel_total FROM capturas WHERE en_equipo = 1 GROUP BY id_entrenador) SELECT e.nombre, p.nivel_total FROM poder_equipo p INNER JOIN entrenadores e ON p.id_entrenador = e.id_entrenador ORDER BY p.nivel_total DESC LIMIT 3;'
    ]
  },
  {
    id: 26,
    act: 5,
    title: 'El mejor de cada tipo',
    contactId: 'lance',
    location: 'Isla Canela',
    coords: { x: 222, y: 562 },
    featuredPokemon: 59,
    concepts: ['Window Function', 'RANK() OVER'],
    narrative: '«La Liga Pokémon clasifica cada especie dentro de su propio tipo elemental. Usa una función ventana RANK() OVER para obtener el ranking de ataque base dentro de cada tipo_primario.»',
    objective: 'Muestra <code>numero_pokedex</code>, <code>nombre</code>, <code>tipo_primario</code>, <code>ataque_base</code> y su <code>ranking</code> usando <code>RANK() OVER (PARTITION BY tipo_primario ORDER BY ataque_base DESC)</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT numero_pokedex, nombre, tipo_primario, ataque_base, RANK() OVER (PARTITION BY tipo_primario ORDER BY ataque_base DESC) AS ranking FROM especies;',
    hints: [
      'PARTITION BY tipo_primario reinicia el ranking para cada tipo elemental.',
      'ORDER BY ataque_base DESC asigna el puesto 1 al Pokémon con mayor ataque dentro de su tipo.',
      'Consulta completa: SELECT numero_pokedex, nombre, tipo_primario, ataque_base, RANK() OVER (PARTITION BY tipo_primario ORDER BY ataque_base DESC) AS ranking FROM especies;'
    ]
  },
  {
    id: 27,
    act: 5,
    title: 'Liberando a los Pokémon robados',
    contactId: 'lance',
    location: 'Isla Canela',
    coords: { x: 278, y: 548 },
    featuredPokemon: 150,
    concepts: ['DELETE', 'Subconsultas', 'DML'],
    narrative: '«¡Hemos derrotado a Giovanni en la Mansión Pokémon! Ahora ejecuta un DELETE en la tabla capturas para liberar únicamente los Pokémon legendarios (legendario = 1) que pertenecían a "Giovanni".»',
    objective: 'Ejecuta un <code>DELETE</code> sobre <code>capturas</code> para eliminar los registros donde <code>id_entrenador</code> sea el de <code>\'Giovanni\'</code> y <code>numero_pokedex</code> corresponda a una especie con <code>legendario = 1</code>.',
    type: 'DML',
    solutionQuery: "DELETE FROM capturas WHERE id_entrenador = (SELECT id_entrenador FROM entrenadores WHERE nombre = 'Giovanni') AND numero_pokedex IN (SELECT numero_pokedex FROM especies WHERE legendario = 1);",
    verificationQuery: `SELECT
      (SELECT COUNT(*) FROM capturas c JOIN entrenadores e ON c.id_entrenador = e.id_entrenador JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE e.nombre = 'Giovanni' AND es.legendario = 1) AS giovanni_legendarios,
      (SELECT COUNT(*) FROM capturas c JOIN entrenadores e ON c.id_entrenador = e.id_entrenador WHERE e.nombre = 'Giovanni') AS giovanni_restantes,
      (SELECT COUNT(*) FROM capturas) AS total_capturas;`,
    expectedVerification: [[0, 4, 49]],
    hints: [
      '¡Nunca ejecutes DELETE sin WHERE! Necesitas dos condiciones unidas por AND.',
      'Condición 1: id_entrenador = (SELECT id_entrenador FROM entrenadores WHERE nombre = \'Giovanni\'). Condición 2: numero_pokedex IN (SELECT numero_pokedex FROM especies WHERE legendario = 1).',
      "Consulta completa: DELETE FROM capturas WHERE id_entrenador = (SELECT id_entrenador FROM entrenadores WHERE nombre = 'Giovanni') AND numero_pokedex IN (SELECT numero_pokedex FROM especies WHERE legendario = 1);"
    ]
  },
  {
    id: 28,
    act: 5,
    title: 'Evolución en combate',
    contactId: 'lance',
    location: 'Isla Canela',
    coords: { x: 112, y: 356 },
    featuredPokemon: 5,
    concepts: ['UPDATE', 'SET', 'DML'],
    narrative: '«¡Tu Charmander "Fuego" está brillando tras derrotar al Team Rocket! Actualiza su registro en la tabla capturas para evolucionarlo a Charmeleon (numero_pokedex = 5) y sumarle +10 niveles.»',
    objective: 'Ejecuta un <code>UPDATE</code> en <code>capturas</code> estableciendo <code>numero_pokedex = 5</code> y <code>nivel = nivel + 10</code> únicamente para la captura con <code>mote = \'Fuego\'</code>.',
    type: 'DML',
    solutionQuery: "UPDATE capturas SET numero_pokedex = 5, nivel = nivel + 10 WHERE mote = 'Fuego';",
    verificationQuery: `SELECT
      (SELECT numero_pokedex FROM capturas WHERE mote = 'Fuego') AS pokedex_fuego,
      (SELECT nivel FROM capturas WHERE mote = 'Fuego') AS nivel_fuego,
      (SELECT COUNT(*) FROM capturas WHERE numero_pokedex = 5) AS total_charmeleon;`,
    expectedVerification: [[5, 28, 2]],
    hints: [
      'En un UPDATE puedes modificar varias columnas separándolas por coma: SET col1 = val1, col2 = col2 + 10.',
      'No olvides el filtro WHERE mote = \'Fuego\' para no alterar a los demás Pokémon.',
      "Consulta completa: UPDATE capturas SET numero_pokedex = 5, nivel = nivel + 10 WHERE mote = 'Fuego';"
    ]
  },
  {
    id: 29,
    act: 5,
    title: 'Nuevo registro en la Pokédex',
    contactId: 'lance',
    location: 'Meseta Añil',
    coords: { x: 86, y: 170 },
    featuredPokemon: 151,
    concepts: ['INSERT INTO', 'VALUES', 'DML'],
    narrative: '«¡Increíble! El Profesor Oak acaba de confirmar el avistamiento del legendario Mew (#151) sobrevolando Isla Canela. Regístralo ahora mismo en la tabla especies de tu Pokédex.»',
    objective: 'Ejecuta un <code>INSERT INTO especies</code> añadiendo: <code>numero_pokedex = 151</code>, <code>nombre = \'Mew\'</code>, <code>tipo_primario = \'Psíquico\'</code>, <code>tipo_secundario = NULL</code>, <code>hp_base = 100</code>, <code>ataque_base = 100</code>, <code>defensa_base = 100</code>, <code>velocidad_base = 100</code>, <code>legendario = 1</code>.',
    type: 'DML',
    solutionQuery: "INSERT INTO especies (numero_pokedex, nombre, tipo_primario, tipo_secundario, hp_base, ataque_base, defensa_base, velocidad_base, legendario) VALUES (151, 'Mew', 'Psíquico', NULL, 100, 100, 100, 100, 1);",
    verificationQuery: `SELECT numero_pokedex, nombre, tipo_primario, tipo_secundario, hp_base, ataque_base, defensa_base, velocidad_base, legendario FROM especies WHERE numero_pokedex = 151;`,
    expectedVerification: [[151, 'Mew', 'Psíquico', null, 100, 100, 100, 100, 1]],
    hints: [
      'Usa INSERT INTO especies (numero_pokedex, nombre, tipo_primario, tipo_secundario, hp_base, ataque_base, defensa_base, velocidad_base, legendario) VALUES (...).',
      'Asegúrate de escribir \'Psíquico\' con tilde en la primera í y NULL sin comillas para tipo_secundario.',
      "Consulta completa: INSERT INTO especies (numero_pokedex, nombre, tipo_primario, tipo_secundario, hp_base, ataque_base, defensa_base, velocidad_base, legendario) VALUES (151, 'Mew', 'Psíquico', NULL, 100, 100, 100, 100, 1);"
    ]
  },
  {
    id: 30,
    act: 5,
    title: 'Campeón de la Liga Pokémon',
    contactId: 'lance',
    location: 'Meseta Añil',
    coords: { x: 86, y: 98 },
    featuredPokemon: 6,
    concepts: ['Multi-JOIN', 'Hall de la Fama'],
    narrative: '«¡Lo has conseguido! Estás en el Hall de la Fama de la Meseta Añil. Ejecuta la consulta final de honor para inmortalizar a todo tu equipo actual (id_entrenador = 1) junto a tus medallas de Kanto.»',
    objective: 'Une <code>entrenadores</code>, <code>capturas</code> y <code>especies</code> para mostrar <code>especies.numero_pokedex</code>, <code>especies.nombre</code>, <code>capturas.mote</code>, <code>capturas.nivel</code> y <code>entrenadores.medallas</code> de todos los Pokémon del jugador (<code>id_entrenador = 1</code>).',
    type: 'SELECT',
    orderSensitive: false,
    setupQueries: [
      "DELETE FROM capturas WHERE id_entrenador = (SELECT id_entrenador FROM entrenadores WHERE nombre = 'Giovanni') AND numero_pokedex IN (SELECT numero_pokedex FROM especies WHERE legendario = 1);",
      "UPDATE capturas SET numero_pokedex = 5, nivel = nivel + 10 WHERE mote = 'Fuego';",
      "INSERT OR IGNORE INTO especies (numero_pokedex, nombre, tipo_primario, tipo_secundario, hp_base, ataque_base, defensa_base, velocidad_base, legendario) VALUES (151, 'Mew', 'Psíquico', NULL, 100, 100, 100, 100, 1);"
    ],
    solutionQuery: 'SELECT es.numero_pokedex, es.nombre, c.mote, c.nivel, e.medallas FROM entrenadores e INNER JOIN capturas c ON e.id_entrenador = c.id_entrenador INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE e.id_entrenador = 1;',
    hints: [
      'Une entrenadores (e), capturas (c) y especies (es) por id_entrenador y numero_pokedex.',
      'Filtra por WHERE e.id_entrenador = 1 y selecciona en orden: es.numero_pokedex, es.nombre, c.mote, c.nivel, e.medallas.',
      'Consulta completa: SELECT es.numero_pokedex, es.nombre, c.mote, c.nivel, e.medallas FROM entrenadores e INNER JOIN capturas c ON e.id_entrenador = c.id_entrenador INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE e.id_entrenador = 1;'
    ]
  }
];
