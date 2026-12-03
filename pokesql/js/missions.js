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

export const MISSIONS = [
  // =========================================================================
  // ACTO I: Primeros Pasos en Kanto (Profesor Oak)
  // =========================================================================
  {
    id: 1,
    act: 1,
    title: 'Tu primera Pokédex',
    contactId: 'oak',
    speakerId: 'oak',
    location: 'Pueblo Paleta',
    coords: { x: 175, y: 465 },
    featuredPokemon: 1,
    concepts: ['SELECT *', 'FROM'],
    narrative: '«¡Hola! ¡Bienvenido al fascinante mundo de los Pokémon! Me llamo Oak, aunque todos me llaman el Profesor Pokémon. Antes de emprender tu viaje por la Ruta 1, enciende tu nueva Pokédex y comprueba que contiene todo el catálogo de especies de Kanto.»',
    objective: 'Muestra todas las columnas y filas de la tabla <code>especies</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT * FROM especies;',
    hints: [
      'Para ver todas las columnas y filas de una tabla se utiliza SELECT * FROM nombre_tabla.',
      'La tabla que almacena el catálogo completo de Pokémon se llama especies.',
      'Consulta completa: SELECT * FROM especies;'
    ]
  },
  {
    id: 2,
    act: 1,
    title: 'Elección inicial',
    contactId: 'oak',
    speakerId: 'oak',
    location: 'Pueblo Paleta',
    coords: { x: 238, y: 452 },
    featuredPokemon: 7,
    concepts: ['SELECT', 'WHERE', 'IN'],
    narrative: '«¡Mira sobre mi mesa del laboratorio! Hay tres Pokéballs muy especiales reservadas para nuevos entrenadores: los números 1, 4 y 7 de la Pokédex. Consulta sus datos básicos para conocer a tus posibles compañeros iniciales.»',
    objective: 'Muestra las columnas <code>numero_pokedex</code>, <code>nombre</code> y <code>tipo_primario</code> de la tabla <code>especies</code> para los Pokémon con número de Pokédex 1, 4 y 7.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT numero_pokedex, nombre, tipo_primario FROM especies WHERE numero_pokedex IN (1, 4, 7);',
    hints: [
      'Escribe los tres nombres de columna exactos tras SELECT: numero_pokedex, nombre, tipo_primario.',
      'Filtra los tres iniciales con WHERE numero_pokedex IN (1, 4, 7) (o combinando condiciones con OR).',
      'Consulta completa: SELECT numero_pokedex, nombre, tipo_primario FROM especies WHERE numero_pokedex IN (1, 4, 7);'
    ]
  },
  {
    id: 3,
    act: 1,
    title: 'Peligro en el Bosque Verde',
    contactId: 'oak',
    speakerId: 'oak',
    location: 'Ciudad Verde',
    coords: { x: 205, y: 360 },
    featuredPokemon: 15,
    concepts: ['WHERE', 'OR / IN'],
    narrative: '«¡Ten cuidado al norte de Ciudad Verde! El Bosque Verde es un laberinto lleno de cazabichos y Pokémon salvajes venenosos. Antes de adentrarte entre los árboles, revisa qué especies son de tipo Bicho o Veneno para preparar antídotos.»',
    objective: 'Muestra todas las columnas de la tabla <code>especies</code> para los Pokémon cuyo <code>tipo_primario</code> sea "Bicho" o "Veneno".',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT * FROM especies WHERE tipo_primario IN ('Bicho', 'Veneno');",
    hints: [
      'Debes filtrar la tabla especies usando la cláusula WHERE sobre la columna tipo_primario.',
      'Usa tipo_primario = \'Bicho\' OR tipo_primario = \'Veneno\', o de forma más breve tipo_primario IN (\'Bicho\', \'Veneno\').',
      "Consulta completa: SELECT * FROM especies WHERE tipo_primario = 'Bicho' OR tipo_primario = 'Veneno';"
    ]
  },
  {
    id: 4,
    act: 1,
    title: 'Velocistas de Ruta',
    contactId: 'oak',
    speakerId: 'oak',
    location: 'Bosque Verde',
    coords: { x: 162, y: 278 },
    featuredPokemon: 142,
    concepts: ['ORDER BY DESC', 'LIMIT'],
    narrative: '«Un consejo de entrenador veterano: en un combate Pokémon, quien golpea primero suele llevarse la victoria. Investiga en tu Pokédex cuáles son los 5 Pokémon más veloces de toda la región de Kanto.»',
    objective: 'Muestra <code>numero_pokedex</code>, <code>nombre</code> y <code>velocidad_base</code> de los 5 Pokémon más rápidos de la tabla <code>especies</code>, ordenados de mayor a menor velocidad.',
    type: 'SELECT',
    orderSensitive: false,
    orderCheck: { colIndex: 2, dir: 'DESC' },
    solutionQuery: 'SELECT numero_pokedex, nombre, velocidad_base FROM especies ORDER BY velocidad_base DESC LIMIT 5;',
    hints: [
      'Selecciona exactamente tres columnas de especies: numero_pokedex, nombre, velocidad_base.',
      'Ordena de mayor a menor usando ORDER BY velocidad_base DESC y quédate solo con 5 filas mediante LIMIT 5.',
      'Consulta completa: SELECT numero_pokedex, nombre, velocidad_base FROM especies ORDER BY velocidad_base DESC LIMIT 5;'
    ]
  },
  {
    id: 5,
    act: 1,
    title: 'Ataques devastadores',
    contactId: 'oak',
    speakerId: 'oak',
    location: 'Bosque Verde',
    coords: { x: 242, y: 256 },
    featuredPokemon: 18,
    concepts: ['WHERE', 'AND', '>='],
    narrative: '«Muchos entrenadores novatos solo miran la potencia de un ataque, pero fallar en el turno decisivo puede costarte el combate. Localiza los movimientos realmente letales: potencia de al menos 100 y sin posibilidad de fallo.»',
    objective: 'Muestra todas las columnas de la tabla <code>movimientos</code> para los ataques con <code>potencia</code> igual o superior a 100 y <code>precision_pct</code> igual a 100.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT * FROM movimientos WHERE potencia >= 100 AND precision_pct = 100;',
    hints: [
      'Consulta todas las columnas de la tabla movimientos con SELECT * FROM movimientos.',
      'Combina ambas condiciones en el WHERE usando el operador AND: potencia >= 100 AND precision_pct = 100.',
      'Consulta completa: SELECT * FROM movimientos WHERE potencia >= 100 AND precision_pct = 100;'
    ]
  },
  {
    id: 6,
    act: 1,
    title: 'Rastreo por nombre',
    contactId: 'oak',
    speakerId: 'oak',
    location: 'Bosque Verde',
    coords: { x: 198, y: 205 },
    featuredPokemon: 3,
    concepts: ['LIKE', 'OR', '%'],
    narrative: '«¡Excelente trabajo saliendo del Bosque Verde! Estoy redactando un informe sobre las familias evolutivas de los iniciales de Fuego y Planta. Ayúdame buscando todas las especies cuyo nombre empiece por "Char" o termine en "saur".»',
    objective: 'Muestra todas las columnas de la tabla <code>especies</code> para los Pokémon cuyo <code>nombre</code> empiece por "Char" o termine en "saur".',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT * FROM especies WHERE nombre LIKE 'Char%' OR nombre LIKE '%saur';",
    hints: [
      'Para buscar patrones de texto usa el operador LIKE junto con el comodín % (\'Char%\' y \'%saur\').',
      'Une ambas condiciones de búsqueda con el operador lógico OR.',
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
    speakerId: 'brock',
    location: 'Ciudad Plateada',
    coords: { x: 170, y: 132 },
    featuredPokemon: 95,
    concepts: ['GROUP BY', 'COUNT()'],
    narrative: '«¡Bienvenido al Gimnasio de Ciudad Plateada! Soy Brock, y mi voluntad es tan dura como la roca. Antes de retar a mi Onix, demuéstrame que conoces la biodiversidad de Kanto: averigua cuántas especies existen de cada tipo primario.»',
    objective: 'Muestra cada <code>tipo_primario</code> de la tabla <code>especies</code> junto con la cantidad total de especies registradas de ese tipo.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT tipo_primario, COUNT(*) AS total FROM especies GROUP BY tipo_primario;',
    hints: [
      'Necesitas agrupar las filas de especies por tipo usando GROUP BY tipo_primario.',
      'En el SELECT incluye tipo_primario y la función de agregación COUNT(*) para contar cada grupo.',
      'Consulta completa: SELECT tipo_primario, COUNT(*) AS total FROM especies GROUP BY tipo_primario;'
    ]
  },
  {
    id: 8,
    act: 2,
    title: 'Potencia media elemental',
    contactId: 'brock_misty',
    speakerId: 'brock',
    location: 'Ciudad Plateada',
    coords: { x: 245, y: 126 },
    featuredPokemon: 74,
    concepts: ['AVG()', 'GROUP BY', 'ORDER BY'],
    narrative: '«En el Gimnasio Plateada entrenamos la resistencia frente a todos los elementos. Quiero saber qué tipos de movimientos golpean más duro en promedio para preparar la defensa de mis Pokémon de Roca.»',
    objective: 'Muestra cada <code>tipo</code> de la tabla <code>movimientos</code> junto con su potencia media, ordenados de mayor a menor potencia media.',
    type: 'SELECT',
    orderSensitive: false,
    orderCheck: { colIndex: 1, dir: 'DESC' },
    solutionQuery: 'SELECT tipo, AVG(potencia) AS potencia_media FROM movimientos GROUP BY tipo ORDER BY potencia_media DESC;',
    hints: [
      'Agrupa la tabla movimientos con GROUP BY tipo y calcula la media con AVG(potencia).',
      'Ordena el resultado de mayor a menor añadiendo ORDER BY AVG(potencia) DESC (o usando un alias).',
      'Consulta completa: SELECT tipo, AVG(potencia) AS potencia_media FROM movimientos GROUP BY tipo ORDER BY potencia_media DESC;'
    ]
  },
  {
    id: 9,
    act: 2,
    title: 'Entrenadores experimentados',
    contactId: 'brock_misty',
    speakerId: 'brock',
    location: 'Ciudad Plateada',
    coords: { x: 325, y: 122 },
    featuredPokemon: 112,
    concepts: ['MAX()', 'AVG()', 'GROUP BY'],
    narrative: '«¡Buen combate! Antes de que cruces el Mt. Moon rumbo a Ciudad Celeste, la Liga me ha pedido un informe sobre el nivel de los entrenadores registrados: necesitamos el nivel máximo y el nivel medio de los Pokémon de cada uno.»',
    objective: 'Para cada entrenador presente en la tabla <code>capturas</code>, muestra su <code>id_entrenador</code>, el nivel máximo y el nivel medio de sus Pokémon capturados.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT id_entrenador, MAX(nivel) AS nivel_max, AVG(nivel) AS nivel_medio FROM capturas GROUP BY id_entrenador;',
    hints: [
      'Consulta la tabla capturas y agrupa las filas con GROUP BY id_entrenador.',
      'Selecciona exactamente estas tres columnas en orden: id_entrenador, MAX(nivel), AVG(nivel).',
      'Consulta completa: SELECT id_entrenador, MAX(nivel) AS nivel_max, AVG(nivel) AS nivel_medio FROM capturas GROUP BY id_entrenador;'
    ]
  },
  {
    id: 10,
    act: 2,
    title: 'Coleccionistas compulsivos',
    contactId: 'brock_misty',
    speakerId: 'misty',
    location: 'Ciudad Celeste',
    coords: { x: 445, y: 118 },
    featuredPokemon: 121,
    concepts: ['GROUP BY', 'HAVING COUNT()'],
    narrative: '«¡Hola! Soy Misty, la Líder del Gimnasio de Ciudad Celeste y maestra de los Pokémon de tipo Agua. Estoy organizando un reto exclusivo para entrenadores con experiencia: necesito identificar a quienes ya hayan capturado más de 5 Pokémon en total.»',
    objective: 'Muestra únicamente el <code>id_entrenador</code> (de la tabla <code>capturas</code>) de aquellos entrenadores que tengan más de 5 capturas en total.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT id_entrenador FROM capturas GROUP BY id_entrenador HAVING COUNT(*) > 5;',
    hints: [
      'Primero agrupa los registros de la tabla capturas por entrenador usando GROUP BY id_entrenador.',
      'Para filtrar grupos según el resultado de COUNT(*) debes usar HAVING COUNT(*) > 5, no WHERE.',
      'Consulta completa: SELECT id_entrenador FROM capturas GROUP BY id_entrenador HAVING COUNT(*) > 5;'
    ]
  },
  {
    id: 11,
    act: 2,
    title: 'Tanques defensivos',
    contactId: 'brock_misty',
    speakerId: 'misty',
    location: 'Ciudad Celeste',
    coords: { x: 512, y: 112 },
    featuredPokemon: 9,
    concepts: ['GROUP BY', 'HAVING AVG()'],
    narrative: '«Mi estrategia en la piscina del gimnasio es una ofensiva total de ataques de Agua, pero algunos tipos elementales aguantan golpes como auténticas fortalezas. Descubre qué tipos primarios tienen una defensa base media superior a 85 puntos.»',
    objective: 'Muestra únicamente el <code>tipo_primario</code> de la tabla <code>especies</code> para aquellos tipos cuya media de <code>defensa_base</code> sea estrictamente mayor que 85.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT tipo_primario FROM especies GROUP BY tipo_primario HAVING AVG(defensa_base) > 85;',
    hints: [
      'Agrupa la tabla especies por tipo_primario usando GROUP BY tipo_primario.',
      'Filtra los grupos resultantes cuya media supere 85 con HAVING AVG(defensa_base) > 85.',
      'Consulta completa: SELECT tipo_primario FROM especies GROUP BY tipo_primario HAVING AVG(defensa_base) > 85;'
    ]
  },
  {
    id: 12,
    act: 2,
    title: 'Récord de batallas',
    contactId: 'brock_misty',
    speakerId: 'misty',
    location: 'Ciudad Celeste',
    coords: { x: 576, y: 138 },
    featuredPokemon: 130,
    concepts: ['GROUP BY', 'COUNT()', 'ORDER BY DESC'],
    narrative: '«¡Menudo combate te acabas de marcar! Antes de seguir hacia el sur rumbo a Ciudad Carmín, echemos un vistazo al registro oficial de estadios para ver quién acumula más victorias en combates de Kanto.»',
    objective: 'Muestra el <code>ganador_id</code> y el total de victorias de cada entrenador que haya ganado algún combate en la tabla <code>combates</code>, ordenados de mayor a menor número de victorias.',
    type: 'SELECT',
    orderSensitive: false,
    orderCheck: { colIndex: 1, dir: 'DESC' },
    solutionQuery: 'SELECT ganador_id, COUNT(*) AS victorias FROM combates GROUP BY ganador_id ORDER BY victorias DESC;',
    hints: [
      'Agrupa la tabla combates por ganador_id y cuenta las filas de cada ganador con COUNT(*).',
      'Ordena el ranking de mayor a menor con ORDER BY COUNT(*) DESC (o por el alias que elijas).',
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
    speakerId: 'jenny',
    location: 'Ciudad Carmín',
    coords: { x: 432, y: 432 },
    featuredPokemon: 25,
    concepts: ['INNER JOIN', 'Multi-JOIN'],
    narrative: '«¡Alto ahí, entrenador! Soy la Oficial Jenny de Ciudad Carmín. Hemos avistado un Pikachu merodeando los muelles del S.S. Anne y sospechamos que alguien intentó robarlo. Necesito ver todos los Pikachu capturados en Kanto junto con el nombre de su entrenador.»',
    objective: 'Muestra el <code>mote</code>, el <code>nivel</code> y el <code>nombre</code> del entrenador de todos los Pokémon capturados cuya especie sea "Pikachu".',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT c.mote, c.nivel, e.nombre FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex INNER JOIN entrenadores e ON c.id_entrenador = e.id_entrenador WHERE es.nombre = 'Pikachu';",
    hints: [
      'Combina tres tablas con INNER JOIN: capturas con especies (por numero_pokedex) y capturas con entrenadores (por id_entrenador).',
      'Filtra con WHERE es.nombre = \'Pikachu\' y devuelve c.mote, c.nivel y e.nombre.',
      "Consulta completa: SELECT c.mote, c.nivel, e.nombre FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex INNER JOIN entrenadores e ON c.id_entrenador = e.id_entrenador WHERE es.nombre = 'Pikachu';"
    ]
  },
  {
    id: 14,
    act: 3,
    title: 'Líderes de Gimnasio',
    contactId: 'jenny_bill',
    speakerId: 'jenny',
    location: 'Ciudad Carmín',
    coords: { x: 498, y: 446 },
    featuredPokemon: 26,
    concepts: ['INNER JOIN'],
    narrative: '«Los robos del Team Rocket se están extendiendo por toda la región. Debemos enviar una alerta urgente a todos los Líderes de Gimnasio de Kanto: prepárame el listado oficial de cada gimnasio con el nombre real de su líder.»',
    objective: 'Muestra la <code>ciudad</code> del gimnasio, su <code>medalla</code>, su <code>tipo_especialidad</code> y el <code>nombre</code> de su líder para todos los gimnasios.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT g.ciudad, g.medalla, g.tipo_especialidad, e.nombre FROM gimnasios g INNER JOIN entrenadores e ON g.lider_id = e.id_entrenador;',
    hints: [
      'Enlaza gimnasios y entrenadores con INNER JOIN usando gimnasios.lider_id = entrenadores.id_entrenador.',
      'Especifica el alias en g.ciudad para evitar ambigüedad con la columna ciudad de entrenadores.',
      'Consulta completa: SELECT g.ciudad, g.medalla, g.tipo_especialidad, e.nombre FROM gimnasios g INNER JOIN entrenadores e ON g.lider_id = e.id_entrenador;'
    ]
  },
  {
    id: 15,
    act: 3,
    title: 'Entrenadores sin capturas',
    contactId: 'jenny_bill',
    speakerId: 'bill',
    location: 'Ciudad Carmín',
    coords: { x: 560, y: 422 },
    featuredPokemon: 10,
    concepts: ['LEFT JOIN', 'IS NULL'],
    narrative: '«¡Ey, qué tal! Soy Bill, el creador del Sistema de Almacenamiento PC. Al auditar los servidores he visto cuentas de entrenadores que figuran registrados en Kanto pero todavía no tienen ni un solo Pokémon capturado. ¿Puedes localizar quiénes son?»',
    objective: 'Muestra el <code>id_entrenador</code> y el <code>nombre</code> de los entrenadores que todavía no tienen ninguna captura registrada.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT e.id_entrenador, e.nombre FROM entrenadores e LEFT JOIN capturas c ON e.id_entrenador = c.id_entrenador WHERE c.id_captura IS NULL;',
    hints: [
      'Haz un LEFT JOIN desde entrenadores hacia capturas por id_entrenador para no perder a quienes no tienen capturas.',
      'Quienes no tienen capturas tendrán valores nulos en la tabla derecha: filtra con WHERE c.id_captura IS NULL.',
      'Consulta completa: SELECT e.id_entrenador, e.nombre FROM entrenadores e LEFT JOIN capturas c ON e.id_entrenador = c.id_entrenador WHERE c.id_captura IS NULL;'
    ]
  },
  {
    id: 16,
    act: 3,
    title: 'Infiltrados del Team Rocket',
    contactId: 'jenny_bill',
    speakerId: 'jenny',
    location: 'Pueblo Lavanda',
    coords: { x: 672, y: 318 },
    featuredPokemon: 110,
    concepts: ['Multi-JOIN', 'WHERE'],
    narrative: '«¡Emergencia en Pueblo Lavanda! Reclutas del Team Rocket se han atrincherado en la Torre Pokémon. Antes de irrumpir en el edificio, saca un informe con todos los Pokémon que pertenecen a miembros del "Team Rocket".»',
    objective: 'Muestra <code>numero_pokedex</code>, el <code>nombre</code> de la especie, el <code>nivel</code> de la captura y el <code>nombre</code> del entrenador de todos los Pokémon en manos de entrenadores cuyo <code>equipo_villano</code> sea "Team Rocket".',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT es.numero_pokedex, es.nombre, c.nivel, e.nombre AS entrenador FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex INNER JOIN entrenadores e ON c.id_entrenador = e.id_entrenador WHERE e.equipo_villano = 'Team Rocket';",
    hints: [
      'Une las tres tablas (capturas, especies y entrenadores) mediante INNER JOIN.',
      'Filtra los entrenadores villanos con WHERE e.equipo_villano = \'Team Rocket\'.',
      "Consulta completa: SELECT es.numero_pokedex, es.nombre, c.nivel, e.nombre AS entrenador FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex INNER JOIN entrenadores e ON c.id_entrenador = e.id_entrenador WHERE e.equipo_villano = 'Team Rocket';"
    ]
  },
  {
    id: 17,
    act: 3,
    title: 'Arsenal de combate',
    contactId: 'jenny_bill',
    speakerId: 'bill',
    location: 'Pueblo Lavanda',
    coords: { x: 718, y: 278 },
    featuredPokemon: 4,
    concepts: ['Multi-JOIN', 'N:M'],
    narrative: '«Antes de enfrentarte a los jefes Rocket en la planta superior, he conectado tu Pokédex a mi terminal PC para revisar la ficha de combate de tu Pokémon inicial (el de captura número 1). Comprueba qué ataques conoce actualmente.»',
    objective: 'Muestra únicamente el <code>nombre</code> de todos los movimientos que conoce el Pokémon capturado con <code>id_captura</code> igual a 1.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT m.nombre FROM capturas c INNER JOIN pokemon_movimientos pm ON c.id_captura = pm.id_captura INNER JOIN movimientos m ON pm.id_movimiento = m.id_movimiento WHERE c.id_captura = 1;',
    hints: [
      'La relación entre Pokémon capturados y movimientos pasa por la tabla intermedia pokemon_movimientos.',
      'Une pokemon_movimientos con movimientos (por id_movimiento), filtra id_captura = 1 y selecciona solo m.nombre.',
      'Consulta completa: SELECT m.nombre FROM capturas c INNER JOIN pokemon_movimientos pm ON c.id_captura = pm.id_captura INNER JOIN movimientos m ON pm.id_movimiento = m.id_movimiento WHERE c.id_captura = 1;'
    ]
  },
  {
    id: 18,
    act: 3,
    title: 'Especies salvajes no capturadas',
    contactId: 'jenny_bill',
    speakerId: 'bill',
    location: 'Pueblo Lavanda',
    coords: { x: 658, y: 245 },
    featuredPokemon: 131,
    concepts: ['LEFT JOIN', 'IS NULL'],
    narrative: '«¡Hemos expulsado al Team Rocket de la Torre Pokémon! Ya que estás aquí, ayúdame con mi investigación personal: ¿qué especies de la Pokédex de Kanto siguen completamente libres en estado salvaje porque ningún entrenador las ha capturado todavía?»',
    objective: 'Muestra el <code>numero_pokedex</code> y el <code>nombre</code> de las especies que no aparecen en ningún registro de capturas.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT es.numero_pokedex, es.nombre FROM especies es LEFT JOIN capturas c ON es.numero_pokedex = c.numero_pokedex WHERE c.id_captura IS NULL;',
    hints: [
      'Haz un LEFT JOIN desde especies hacia capturas usando numero_pokedex.',
      'Filtra las especies sin ninguna captura asociada con WHERE c.id_captura IS NULL (también puedes usar NOT IN).',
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
    speakerId: 'silph',
    location: 'Ciudad Azafrán',
    coords: { x: 446, y: 252 },
    featuredPokemon: 68,
    concepts: ['Subconsulta Escalar', 'AVG()'],
    narrative: '«¡Gracias al cielo has llegado a Ciudad Azafrán! Soy el Presidente de Silph S.A. El Team Rocket ha tomado nuestra sede para robar el prototipo de la Master Ball. Necesitamos saber qué especies tienen un ataque base por encima de la media de toda la Pokédex.»',
    objective: 'Muestra <code>numero_pokedex</code>, <code>nombre</code> y <code>ataque_base</code> de las especies cuyo <code>ataque_base</code> sea estrictamente mayor que la media de ataque base de toda la tabla <code>especies</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT numero_pokedex, nombre, ataque_base FROM especies WHERE ataque_base > (SELECT AVG(ataque_base) FROM especies);',
    hints: [
      'En SQL no puedes comparar directamente con AVG() dentro del WHERE; debes usar una subconsulta escalar.',
      'Escribe la condición: WHERE ataque_base > (SELECT AVG(ataque_base) FROM especies).',
      'Consulta completa: SELECT numero_pokedex, nombre, ataque_base FROM especies WHERE ataque_base > (SELECT AVG(ataque_base) FROM especies);'
    ]
  },
  {
    id: 20,
    act: 4,
    title: 'Puros de corazón',
    contactId: 'silph',
    speakerId: 'silph',
    location: 'Ciudad Azafrán',
    coords: { x: 518, y: 252 },
    featuredPokemon: 54,
    concepts: ['NOT IN', 'NOT EXISTS', 'DISTINCT'],
    narrative: '«El edificio está lleno de trampas y espías del Team Rocket que usan Pokémon venenosos. Busco aliados de total confianza para defender los laboratorios: entrenadores que tengan algún Pokémon de tipo primario Agua y que jamás hayan capturado ninguno de tipo Veneno.»',
    objective: 'Muestra el <code>nombre</code> (sin duplicados) de los entrenadores que tienen al menos una captura de <code>tipo_primario</code> "Agua", pero ninguna captura de tipo "Veneno" (ni primario ni secundario).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT DISTINCT e.nombre FROM entrenadores e INNER JOIN capturas c ON e.id_entrenador = c.id_entrenador INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE es.tipo_primario = 'Agua' AND e.id_entrenador NOT IN (SELECT c2.id_entrenador FROM capturas c2 INNER JOIN especies es2 ON c2.numero_pokedex = es2.numero_pokedex WHERE es2.tipo_primario = 'Veneno' OR es2.tipo_secundario = 'Veneno');",
    hints: [
      'Un entrenador puede tener varios Pokémon, así que filtrar tipo != \'Veneno\' en la misma fila no basta: usa NOT IN o NOT EXISTS.',
      'Añade DISTINCT para no repetir nombres y excluye con NOT IN los id_entrenador que tengan algún Pokémon con tipo_primario = \'Veneno\' OR tipo_secundario = \'Veneno\'.',
      "Consulta completa: SELECT DISTINCT e.nombre FROM entrenadores e INNER JOIN capturas c ON e.id_entrenador = c.id_entrenador INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE es.tipo_primario = 'Agua' AND e.id_entrenador NOT IN (SELECT c2.id_entrenador FROM capturas c2 INNER JOIN especies es2 ON c2.numero_pokedex = es2.numero_pokedex WHERE es2.tipo_primario = 'Veneno' OR es2.tipo_secundario = 'Veneno');"
    ]
  },
  {
    id: 21,
    act: 4,
    title: 'Clasificación de poder',
    contactId: 'silph',
    speakerId: 'silph',
    location: 'Ciudad Azafrán',
    coords: { x: 556, y: 295 },
    featuredPokemon: 143,
    concepts: ['CASE WHEN', 'Expresiones'],
    narrative: '«El escáner táctico de la Master Ball clasifica automáticamente cada especie de Kanto en tres categorías de poder según la suma de su salud base y su ataque base. Genera el informe completo para calibrar el dispositivo.»',
    objective: 'Muestra <code>numero_pokedex</code>, <code>nombre</code> y una tercera columna de categoría según la suma <code>hp_base</code> + <code>ataque_base</code>: "Legendario/Élite" (200 o más), "Competitivo" (entre 140 y 199) o "Inicial" (menos de 140).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT numero_pokedex, nombre, CASE WHEN hp_base + ataque_base >= 200 THEN 'Legendario/Élite' WHEN hp_base + ataque_base >= 140 THEN 'Competitivo' ELSE 'Inicial' END AS tier FROM especies;",
    hints: [
      'Para crear categorías condicionales usa una expresión CASE WHEN ... THEN ... ELSE ... END.',
      'Respeta exactamente las mayúsculas y tildes: \'Legendario/Élite\', \'Competitivo\' e \'Inicial\'.',
      "Consulta completa: SELECT numero_pokedex, nombre, CASE WHEN hp_base + ataque_base >= 200 THEN 'Legendario/Élite' WHEN hp_base + ataque_base >= 140 THEN 'Competitivo' ELSE 'Inicial' END AS tier FROM especies;"
    ]
  },
  {
    id: 22,
    act: 4,
    title: 'El equipo del Campeón',
    contactId: 'silph',
    speakerId: 'silph',
    location: 'Ciudad Azafrán',
    coords: { x: 488, y: 315 },
    featuredPokemon: 149,
    concepts: ['Subconsulta', 'INNER JOIN'],
    narrative: '«¡Buenas noticias desde la azotea! El mismísimo Campeón Lance se dirige a Torre Silph para ayudarnos a expulsar a Giovanni. Consulta qué Pokémon lleva activos en su equipo actual (no guardados en el PC).»',
    objective: 'Muestra <code>numero_pokedex</code>, el <code>nombre</code> de la especie y el <code>nivel</code> de los Pokémon que lleva activos en equipo (<code>en_equipo</code> igual a 1) el entrenador llamado "Lance".',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT es.numero_pokedex, es.nombre, c.nivel FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE c.en_equipo = 1 AND c.id_entrenador = (SELECT id_entrenador FROM entrenadores WHERE nombre = 'Lance');",
    hints: [
      'Puedes encontrar a Lance con una subconsulta (SELECT id_entrenador FROM entrenadores WHERE nombre = \'Lance\') o haciendo JOIN con entrenadores.',
      'Añade la condición c.en_equipo = 1 para excluir los Pokémon almacenados en la caja PC.',
      "Consulta completa: SELECT es.numero_pokedex, es.nombre, c.nivel FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE c.en_equipo = 1 AND c.id_entrenador = (SELECT id_entrenador FROM entrenadores WHERE nombre = 'Lance');"
    ]
  },
  {
    id: 23,
    act: 4,
    title: 'La bestia más veloz',
    contactId: 'silph',
    speakerId: 'silph',
    location: 'Ciudad Azafrán',
    coords: { x: 428, y: 318 },
    featuredPokemon: 65,
    concepts: ['Subconsulta', 'MAX()'],
    narrative: '«Los Pokémon de tipo Eléctrico tienen fama de ser los más veloces de todo Kanto, pero los radares de Silph S.A. han detectado especies que superan en velocidad a todos y cada uno de ellos. ¡Descúbrelas!»',
    objective: 'Muestra <code>numero_pokedex</code>, <code>nombre</code> y <code>velocidad_base</code> de las especies cuya velocidad base supere a la de todos los Pokémon cuyo <code>tipo_primario</code> es "Eléctrico".',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT numero_pokedex, nombre, velocidad_base FROM especies WHERE velocidad_base > (SELECT MAX(velocidad_base) FROM especies WHERE tipo_primario = 'Eléctrico');",
    hints: [
      'Superar a todos los Pokémon de tipo Eléctrico equivale a superar su velocidad máxima: MAX(velocidad_base).',
      'Usa una subconsulta en el WHERE y recuerda poner tilde en \'Eléctrico\'.',
      "Consulta completa: SELECT numero_pokedex, nombre, velocidad_base FROM especies WHERE velocidad_base > (SELECT MAX(velocidad_base) FROM especies WHERE tipo_primario = 'Eléctrico');"
    ]
  },
  {
    id: 24,
    act: 4,
    title: 'Doble amenaza',
    contactId: 'silph',
    speakerId: 'silph',
    location: 'Ciudad Azafrán',
    coords: { x: 522, y: 356 },
    featuredPokemon: 145,
    concepts: ['INTERSECT', 'Conjuntos'],
    narrative: '«¡Alerta máxima en la planta 11! Los sensores de Silph detectan energía de Pokémon legendarios muy cerca. Localiza a los entrenadores que cumplen dos condiciones a la vez: entrenan algún Pokémon de nivel 50 o superior y además poseen un Pokémon legendario.»',
    objective: 'Muestra únicamente el <code>id_entrenador</code> de quienes tienen algún Pokémon capturado con <code>nivel</code> igual o superior a 50 y además poseen alguna especie legendaria (<code>legendario</code> = 1).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT id_entrenador FROM capturas WHERE nivel >= 50 INTERSECT SELECT c.id_entrenador FROM capturas c INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE es.legendario = 1;',
    hints: [
      'Puedes resolverlo cruzando dos consultas SELECT de una sola columna (id_entrenador) con el operador INTERSECT.',
      'Primera consulta: capturas con WHERE nivel >= 50. Segunda: capturas JOIN especies con WHERE es.legendario = 1.',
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
    speakerId: 'lance',
    location: 'Isla Canela',
    coords: { x: 162, y: 552 },
    featuredPokemon: 146,
    concepts: ['CTE (WITH)', 'SUM()', 'LIMIT 3'],
    narrative: '«¡Saludos, aspirante! Soy Lance, Campeón de la Liga Pokémon. Has salvado Silph S.A., pero la batalla final contra Giovanni nos espera en Isla Canela. Antes de continuar, descubre quiénes son los 3 entrenadores con el equipo activo más poderoso de todo Kanto.»',
    objective: 'Muestra el <code>nombre</code> y la suma total de <code>nivel</code> de los Pokémon activos en equipo (<code>en_equipo</code> = 1) para los 3 entrenadores más fuertes, ordenados de mayor a menor nivel total.',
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
      'Puedes usar una CTE con WITH (o un JOIN con GROUP BY) sumando SUM(nivel) donde en_equipo = 1 por id_entrenador.',
      'Une el resultado con entrenadores para obtener el nombre, ordena con ORDER BY nivel_total DESC y recorta con LIMIT 3.',
      'Consulta completa: WITH poder_equipo AS (SELECT id_entrenador, SUM(nivel) AS nivel_total FROM capturas WHERE en_equipo = 1 GROUP BY id_entrenador) SELECT e.nombre, p.nivel_total FROM poder_equipo p INNER JOIN entrenadores e ON p.id_entrenador = e.id_entrenador ORDER BY p.nivel_total DESC LIMIT 3;'
    ]
  },
  {
    id: 26,
    act: 5,
    title: 'El mejor de cada tipo',
    contactId: 'lance',
    speakerId: 'lance',
    location: 'Isla Canela',
    coords: { x: 222, y: 562 },
    featuredPokemon: 59,
    concepts: ['Window Function', 'RANK() OVER'],
    narrative: '«En el Alto Mando analizamos cada especie comparándola con sus rivales del mismo elemento. Elabora la clasificación oficial de ataque base para todas las especies de la Pokédex, indicando qué puesto ocupa cada Pokémon dentro de su propio tipo primario.»',
    objective: 'Muestra <code>numero_pokedex</code>, <code>nombre</code>, <code>tipo_primario</code>, <code>ataque_base</code> y el puesto en el ranking de ataque base dentro de su propio <code>tipo_primario</code> (1 para el mayor ataque de cada tipo).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT numero_pokedex, nombre, tipo_primario, ataque_base, RANK() OVER (PARTITION BY tipo_primario ORDER BY ataque_base DESC) AS ranking FROM especies;',
    hints: [
      'Usa la función ventana RANK() OVER (PARTITION BY ... ORDER BY ...).',
      'PARTITION BY tipo_primario reinicia el ranking por cada tipo y ORDER BY ataque_base DESC da el puesto 1 al más fuerte.',
      'Consulta completa: SELECT numero_pokedex, nombre, tipo_primario, ataque_base, RANK() OVER (PARTITION BY tipo_primario ORDER BY ataque_base DESC) AS ranking FROM especies;'
    ]
  },
  {
    id: 27,
    act: 5,
    title: 'Liberando a los Pokémon robados',
    contactId: 'lance',
    speakerId: 'lance',
    location: 'Isla Canela',
    coords: { x: 278, y: 548 },
    featuredPokemon: 150,
    concepts: ['DELETE', 'Subconsultas', 'DML'],
    narrative: '«¡Victoria en la Mansión Pokémon! Hemos derrotado a Giovanni y desmantelado los planes del Team Rocket en Isla Canela. Ahora libera de los registros de capturas únicamente a los Pokémon legendarios que Giovanni retenía a la fuerza.»',
    objective: 'Elimina de la tabla <code>capturas</code> únicamente las filas correspondientes a especies legendarias (<code>legendario</code> = 1) que pertenezcan al entrenador "Giovanni".',
    type: 'DML',
    solutionQuery: "DELETE FROM capturas WHERE id_entrenador = (SELECT id_entrenador FROM entrenadores WHERE nombre = 'Giovanni') AND numero_pokedex IN (SELECT numero_pokedex FROM especies WHERE legendario = 1);",
    verificationQuery: `SELECT
      (SELECT COUNT(*) FROM capturas c JOIN entrenadores e ON c.id_entrenador = e.id_entrenador JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE e.nombre = 'Giovanni' AND es.legendario = 1) AS giovanni_legendarios,
      (SELECT COUNT(*) FROM capturas c JOIN entrenadores e ON c.id_entrenador = e.id_entrenador WHERE e.nombre = 'Giovanni') AS giovanni_restantes,
      (SELECT COUNT(*) FROM capturas) AS total_capturas;`,
    expectedVerification: [[0, 4, 49]],
    hints: [
      '¡Nunca ejecutes un DELETE FROM capturas sin WHERE! Debes combinar dos condiciones con AND.',
      'Condición 1: id_entrenador = (SELECT id_entrenador FROM entrenadores WHERE nombre = \'Giovanni\'). Condición 2: numero_pokedex IN (SELECT numero_pokedex FROM especies WHERE legendario = 1).',
      "Consulta completa: DELETE FROM capturas WHERE id_entrenador = (SELECT id_entrenador FROM entrenadores WHERE nombre = 'Giovanni') AND numero_pokedex IN (SELECT numero_pokedex FROM especies WHERE legendario = 1);"
    ]
  },
  {
    id: 28,
    act: 5,
    title: 'Evolución en combate',
    contactId: 'lance',
    speakerId: 'lance',
    location: 'Calle Victoria',
    coords: { x: 112, y: 356 },
    featuredPokemon: 5,
    concepts: ['UPDATE', 'SET', 'DML'],
    narrative: '«¡Eh, mira tu Pokéball en plena Calle Victoria! ¡Tu Charmander "Fuego" está brillando con una luz cegadora tras derrotar al Team Rocket! ¡Está evolucionando a Charmeleon! Actualiza su ficha en la base de datos para reflejar su evolución y su subida de nivel.»',
    objective: 'Actualiza en la tabla <code>capturas</code> el registro cuyo <code>mote</code> es "Fuego" para cambiar su <code>numero_pokedex</code> a 5 y sumar 10 puntos a su <code>nivel</code> actual.',
    type: 'DML',
    solutionQuery: "UPDATE capturas SET numero_pokedex = 5, nivel = nivel + 10 WHERE mote = 'Fuego';",
    verificationQuery: `SELECT
      (SELECT numero_pokedex FROM capturas WHERE mote = 'Fuego') AS pokedex_fuego,
      (SELECT nivel FROM capturas WHERE mote = 'Fuego') AS nivel_fuego,
      (SELECT COUNT(*) FROM capturas WHERE numero_pokedex = 5) AS total_charmeleon;`,
    expectedVerification: [[5, 28, 2]],
    hints: [
      'Usa UPDATE capturas SET col1 = val1, col2 = col2 + 10 para actualizar varias columnas a la vez.',
      'No olvides el filtro WHERE mote = \'Fuego\' para modificar únicamente a tu Charmander.',
      "Consulta completa: UPDATE capturas SET numero_pokedex = 5, nivel = nivel + 10 WHERE mote = 'Fuego';"
    ]
  },
  {
    id: 29,
    act: 5,
    title: 'Nuevo registro en la Pokédex',
    contactId: 'lance',
    speakerId: 'oak',
    location: 'Meseta Añil',
    coords: { x: 86, y: 170 },
    featuredPokemon: 151,
    concepts: ['INSERT INTO', 'VALUES', 'DML'],
    narrative: '«¡Llamada urgente desde Pueblo Paleta! ¡Soy el Profesor Oak! ¡No vas a creerlo: los radares acaban de avistar al mítico Pokémon singular Mew (#151) sobrevolando la Meseta Añil! Regístralo ahora mismo en tu Pokédex antes de que desaparezca entre las nubes.»',
    objective: 'Añade una nueva fila en la tabla <code>especies</code> con los datos de Mew: <code>numero_pokedex</code> 151, <code>nombre</code> "Mew", <code>tipo_primario</code> "Psíquico", <code>tipo_secundario</code> nulo, <code>hp_base</code> 100, <code>ataque_base</code> 100, <code>defensa_base</code> 100, <code>velocidad_base</code> 100 y <code>legendario</code> 1.',
    type: 'DML',
    solutionQuery: "INSERT INTO especies (numero_pokedex, nombre, tipo_primario, tipo_secundario, hp_base, ataque_base, defensa_base, velocidad_base, legendario) VALUES (151, 'Mew', 'Psíquico', NULL, 100, 100, 100, 100, 1);",
    verificationQuery: `SELECT numero_pokedex, nombre, tipo_primario, tipo_secundario, hp_base, ataque_base, defensa_base, velocidad_base, legendario FROM especies WHERE numero_pokedex = 151;`,
    expectedVerification: [[151, 'Mew', 'Psíquico', null, 100, 100, 100, 100, 1]],
    hints: [
      'Utiliza INSERT INTO especies (numero_pokedex, nombre, tipo_primario, tipo_secundario, hp_base, ataque_base, defensa_base, velocidad_base, legendario) VALUES (...).',
      'Escribe \'Psíquico\' con tilde en la primera í y NULL sin comillas para tipo_secundario.',
      "Consulta completa: INSERT INTO especies (numero_pokedex, nombre, tipo_primario, tipo_secundario, hp_base, ataque_base, defensa_base, velocidad_base, legendario) VALUES (151, 'Mew', 'Psíquico', NULL, 100, 100, 100, 100, 1);"
    ]
  },
  {
    id: 30,
    act: 5,
    title: 'Campeón de la Liga Pokémon',
    contactId: 'lance',
    speakerId: 'lance',
    location: 'Meseta Añil',
    coords: { x: 86, y: 98 },
    featuredPokemon: 6,
    concepts: ['Multi-JOIN', 'Hall de la Fama'],
    narrative: '«¡Lo has conseguido! Has superado el Alto Mando y te alzas como nuevo Campeón de Kanto. Acompáñame al Hall de la Fama de la Meseta Añil para grabar para siempre a todo tu equipo junto con tus medallas de gimnasio.»',
    objective: 'Muestra <code>numero_pokedex</code>, el <code>nombre</code> de la especie, el <code>mote</code>, el <code>nivel</code> y las <code>medallas</code> del entrenador para todos los Pokémon del entrenador con <code>id_entrenador</code> igual a 1.',
    type: 'SELECT',
    orderSensitive: false,
    setupQueries: [
      "DELETE FROM capturas WHERE id_entrenador = (SELECT id_entrenador FROM entrenadores WHERE nombre = 'Giovanni') AND numero_pokedex IN (SELECT numero_pokedex FROM especies WHERE legendario = 1);",
      "UPDATE capturas SET numero_pokedex = 5, nivel = nivel + 10 WHERE mote = 'Fuego';",
      "INSERT OR IGNORE INTO especies (numero_pokedex, nombre, tipo_primario, tipo_secundario, hp_base, ataque_base, defensa_base, velocidad_base, legendario) VALUES (151, 'Mew', 'Psíquico', NULL, 100, 100, 100, 100, 1);"
    ],
    solutionQuery: 'SELECT es.numero_pokedex, es.nombre, c.mote, c.nivel, e.medallas FROM entrenadores e INNER JOIN capturas c ON e.id_entrenador = c.id_entrenador INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE e.id_entrenador = 1;',
    hints: [
      'Relaciona las tablas entrenadores (e), capturas (c) y especies (es) con INNER JOIN por id_entrenador y numero_pokedex.',
      'Filtra por WHERE e.id_entrenador = 1 y devuelve en orden: es.numero_pokedex, es.nombre, c.mote, c.nivel, e.medallas.',
      'Consulta completa: SELECT es.numero_pokedex, es.nombre, c.mote, c.nivel, e.medallas FROM entrenadores e INNER JOIN capturas c ON e.id_entrenador = c.id_entrenador INNER JOIN especies es ON c.numero_pokedex = es.numero_pokedex WHERE e.id_entrenador = 1;'
    ]
  }
];
