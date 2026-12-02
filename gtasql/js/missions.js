/**
 * missions.js — Campaña completa de 30 misiones de GTASQL: Neo-Sevilla
 * Organizada en 5 Actos, con narrativa GTA, coordenadas SVG en el mapa,
 * consultas solución, consultas de verificación DML y 3 pistas progresivas.
 */

export const CONTACTS = {
  tuerto: {
    id: 'tuerto',
    name: 'Mateo Vargas',
    alias: 'El Tuerto',
    role: 'Líder de Los Vipers',
    barrio: 'Los Muelles',
    blip: 'T',
    color: '#f1c40f',
    accentBg: 'rgba(241, 196, 15, 0.16)'
  },
  reina: {
    id: 'reina',
    name: 'Carmen Salgado',
    alias: 'La Reina del Sur',
    role: 'Jefa de La Hermandad del Puerto',
    barrio: 'Puerto Viejo',
    blip: 'R',
    color: '#e84393',
    accentBg: 'rgba(232, 67, 147, 0.16)'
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
    color: '#00f2fe',
    accentBg: 'rgba(0, 242, 254, 0.16)'
  },
  root: {
    id: 'root',
    name: 'V — Terminal Root',
    alias: 'V',
    role: 'Acceso Root · Comisaría Central',
    barrio: 'Comisaría Central',
    blip: 'P',
    color: '#e74c3c',
    accentBg: 'rgba(231, 76, 60, 0.16)'
  }
};

export const ACTS = [
  { id: 1, roman: 'I',   title: 'El Barrio y los Primeros Encargos', contactId: 'tuerto',  barrio: 'Los Muelles' },
  { id: 2, roman: 'II',  title: 'Subiendo de Nivel',                 contactId: 'reina',   barrio: 'Puerto Viejo' },
  { id: 3, roman: 'III', title: 'El Golpe al Casino y Traiciones',   contactId: 'crupier', barrio: 'Casino Imperial' },
  { id: 4, roman: 'IV',  title: 'Hackeo a la Comisaría Central',     contactId: 'zero',    barrio: 'Centro Financiero' },
  { id: 5, roman: 'V',   title: 'El Clímax y Control de la Ciudad',  contactId: 'root',    barrio: 'Comisaría Central' }
];

export const MISSIONS = [
  // =========================================================================
  // ACTO I: El Barrio y los Primeros Encargos (El Tuerto — Los Muelles)
  // =========================================================================
  {
    id: 1,
    act: 1,
    title: 'Bienvenido a la calle',
    contactId: 'tuerto',
    barrio: 'Los Muelles',
    coords: { x: 92, y: 385 },
    reward: 1500,
    concepts: ['SELECT *', 'FROM'],
    narrative: '«Escucha bien, V. Acabas de aterrizar en Neo-Sevilla y aquí el que no sabe quién manda dura dos telediarios. Antes de pisar el acelerador, conéctate a la red y saca el listado completo de todas las bandas de la ciudad.»',
    objective: 'Obtén todas las columnas (<code>*</code>) y todas las filas de la tabla <code>bandas</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT * FROM bandas;',
    hints: [
      'Para leer todos los datos de una tabla se utiliza la sentencia SELECT * FROM nombre_tabla.',
      'La tabla que almacena las facciones de la ciudad se llama bandas.',
      'Consulta completa: SELECT * FROM bandas;'
    ]
  },
  {
    id: 2,
    act: 1,
    title: 'Perfiles bajos',
    contactId: 'tuerto',
    barrio: 'Los Muelles',
    coords: { x: 162, y: 405 },
    reward: 2000,
    concepts: ['SELECT', 'WHERE'],
    narrative: '«Bien. Ahora necesito tener controlados a los vecinos de nuestra zona. Sácame solo el nombre, el alias y la edad de toda la gente que vive en Los Muelles. Sin ruido.»',
    objective: 'Muestra las columnas <code>nombre</code>, <code>alias</code> y <code>edad</code> de la tabla <code>personajes</code> donde el <code>barrio</code> sea <code>\'Los Muelles\'</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT nombre, alias, edad FROM personajes WHERE barrio = 'Los Muelles';",
    hints: [
      'Indica las tres columnas separadas por comas tras SELECT: nombre, alias, edad.',
      'Filtra la tabla personajes con la cláusula WHERE barrio = \'Los Muelles\'.',
      "Consulta completa: SELECT nombre, alias, edad FROM personajes WHERE barrio = 'Los Muelles';"
    ]
  },
  {
    id: 3,
    act: 1,
    title: 'Coches discretos',
    contactId: 'tuerto',
    barrio: 'Los Muelles',
    coords: { x: 215, y: 445 },
    reward: 2500,
    concepts: ['WHERE', 'AND / OR', 'IN'],
    narrative: '«Esta noche movemos mercancía y no podemos ir en un coche cantoso ni caliente. Localízame vehículos grises o negros que estén limpios, es decir, que NO figuren como robados.»',
    objective: 'Muestra <code>matricula</code> y <code>modelo</code> de la tabla <code>vehiculos</code> cuyo <code>color</code> sea <code>\'Gris\'</code> o <code>\'Negro\'</code> y además cumplan <code>robado = 0</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT matricula, modelo FROM vehiculos WHERE color IN ('Gris', 'Negro') AND robado = 0;",
    hints: [
      'Cuidado con la precedencia entre AND y OR: usa paréntesis alrededor del color o utiliza color IN (\'Gris\', \'Negro\').',
      'Recuerda añadir la condición AND robado = 0 para descartar los vehículos robados.',
      "Consulta completa: SELECT matricula, modelo FROM vehiculos WHERE (color = 'Gris' OR color = 'Negro') AND robado = 0;"
    ]
  },
  {
    id: 4,
    act: 1,
    title: 'Los más buscados',
    contactId: 'tuerto',
    barrio: 'Los Muelles',
    coords: { x: 108, y: 472 },
    reward: 3000,
    concepts: ['ORDER BY DESC', 'LIMIT'],
    narrative: '«La policía de Neo-Sevilla acaba de actualizar el tablón de recompensas. Muéstrame el expediente completo de los 5 peces gordos con mayor nivel de búsqueda, del más buscado hacia abajo.»',
    objective: 'Muestra todos los datos (<code>*</code>) de los 5 <code>personajes</code> con mayor <code>nivel_busqueda</code> ordenados de mayor a menor (<code>ORDER BY nivel_busqueda DESC LIMIT 5</code>).',
    type: 'SELECT',
    orderSensitive: false,
    orderCheck: { colIndex: 6, dir: 'DESC' },
    solutionQuery: 'SELECT * FROM personajes ORDER BY nivel_busqueda DESC LIMIT 5;',
    hints: [
      'Usa ORDER BY nivel_busqueda DESC para poner arriba a los personajes con más estrellas.',
      'Limita el resultado a 5 filas añadiendo LIMIT 5 al final de la consulta.',
      'Consulta completa: SELECT * FROM personajes ORDER BY nivel_busqueda DESC LIMIT 5;'
    ]
  },
  {
    id: 5,
    act: 1,
    title: 'Llamadas sospechosas',
    contactId: 'tuerto',
    barrio: 'Los Muelles',
    coords: { x: 176, y: 510 },
    reward: 3500,
    concepts: ['LIKE', 'DATE()', 'WHERE'],
    narrative: '«El 12 de octubre alguien estuvo hablando demasiado por teléfono. Quiero ver todas las llamadas de ese día que superaron los 5 minutos (más de 300 segundos).»',
    objective: 'Muestra todos los datos (<code>*</code>) de la tabla <code>llamadas</code> realizadas el día <code>\'2026-10-12\'</code> (con <code>LIKE \'2026-10-12%\'</code> o <code>DATE(fecha_hora)</code>) con <code>duracion_seg &gt; 300</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT * FROM llamadas WHERE fecha_hora LIKE '2026-10-12%' AND duracion_seg > 300;",
    hints: [
      'La columna fecha_hora guarda fecha y hora juntas; puedes filtrar el día con fecha_hora LIKE \'2026-10-12%\' o DATE(fecha_hora) = \'2026-10-12\'.',
      'Combina la condición de fecha con AND duracion_seg > 300 (estrictamente mayor que 300).',
      "Consulta completa: SELECT * FROM llamadas WHERE fecha_hora LIKE '2026-10-12%' AND duracion_seg > 300;"
    ]
  },
  {
    id: 6,
    act: 1,
    title: 'Blanqueo hormiga',
    contactId: 'tuerto',
    barrio: 'Los Muelles',
    coords: { x: 115, y: 548 },
    reward: 4000,
    concepts: ['LIKE', '%Comodines%'],
    narrative: '«Aquí todo el mundo lava billetes usando tapaderas de barrio. Rastrea la tabla de transacciones y sácame cualquier movimiento cuyo concepto mencione un Taller o una Lavandería.»',
    objective: 'Muestra todos los datos (<code>*</code>) de las <code>transacciones</code> cuyo <code>concepto</code> contenga <code>\'Taller\'</code> o <code>\'Lavandería\'</code> (con tilde en la í).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT * FROM transacciones WHERE concepto LIKE '%Taller%' OR concepto LIKE '%Lavandería%';",
    hints: [
      'El comodín % de LIKE sustituye cualquier cadena de texto antes y después de la palabra buscada.',
      'Debes usar dos condiciones unidas por OR: concepto LIKE \'%Taller%\' OR concepto LIKE \'%Lavandería%\'.',
      "Consulta completa: SELECT * FROM transacciones WHERE concepto LIKE '%Taller%' OR concepto LIKE '%Lavandería%';"
    ]
  },

  // =========================================================================
  // ACTO II: Subiendo de Nivel (La Reina del Sur — Puerto Viejo)
  // =========================================================================
  {
    id: 7,
    act: 2,
    title: 'Censo criminal',
    contactId: 'reina',
    barrio: 'Puerto Viejo',
    coords: { x: 96, y: 105 },
    reward: 4500,
    concepts: ['GROUP BY', 'COUNT()'],
    narrative: '«Así que tú eres V... El Tuerto habla bien de ti. En Puerto Viejo trabajamos con números, no con corazonadas. Hazme un recuento rápido de cuántos soldados tiene cada banda.»',
    objective: 'Muestra <code>banda_id</code> y el total de personajes de cada banda en la tabla <code>personajes</code>, filtrando solo a quienes pertenecen a una banda (<code>WHERE banda_id IS NOT NULL</code>) y agrupando por <code>banda_id</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT banda_id, COUNT(*) AS total_miembros FROM personajes WHERE banda_id IS NOT NULL GROUP BY banda_id;',
    hints: [
      'Usa COUNT(*) junto con GROUP BY banda_id para contar las filas de cada grupo.',
      'Excluye a los policías y civiles sin banda usando WHERE banda_id IS NOT NULL antes del GROUP BY.',
      'Consulta completa: SELECT banda_id, COUNT(*) AS total FROM personajes WHERE banda_id IS NOT NULL GROUP BY banda_id;'
    ]
  },
  {
    id: 8,
    act: 2,
    title: 'Flujo de caja',
    contactId: 'reina',
    barrio: 'Puerto Viejo',
    coords: { x: 174, y: 120 },
    reward: 5000,
    concepts: ['SUM()', 'WHERE'],
    narrative: '«Quiero saber cuánto dinero sucio se está blanqueando en Neo-Sevilla. Suma todas las transacciones marcadas como dinero lavado y dame la cifra exacta.»',
    objective: 'Calcula una única columna con la suma total (<code>SUM(cantidad)</code>) de las <code>transacciones</code> donde <code>lavado = 1</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT SUM(cantidad) AS total_lavado FROM transacciones WHERE lavado = 1;',
    hints: [
      'La función de agregación SUM(cantidad) suma los importes de las filas filtradas.',
      'Filtra primero los movimientos de blanqueo con WHERE lavado = 1.',
      'Consulta completa: SELECT SUM(cantidad) FROM transacciones WHERE lavado = 1;'
    ]
  },
  {
    id: 9,
    act: 2,
    title: 'Flota de lujo',
    contactId: 'reina',
    barrio: 'Puerto Viejo',
    coords: { x: 224, y: 165 },
    reward: 5500,
    concepts: ['AVG()', 'GROUP BY', 'ORDER BY'],
    narrative: '«Voy a invertir en ladrillo para blanquear la próxima remesa. Calcula el valor medio de las propiedades en cada barrio y ordénamelo del más caro al más barato.»',
    objective: 'Muestra <code>barrio</code> y el valor medio (<code>AVG(valor)</code>) de la tabla <code>propiedades</code> agrupado por <code>barrio</code> y ordenado de mayor a menor valor medio.',
    type: 'SELECT',
    orderSensitive: true,
    solutionQuery: 'SELECT barrio, AVG(valor) AS valor_medio FROM propiedades GROUP BY barrio ORDER BY valor_medio DESC;',
    hints: [
      'Agrupa la tabla propiedades por barrio y usa AVG(valor) en el SELECT.',
      'Ordena el resultado con ORDER BY AVG(valor) DESC (o usando el alias que hayas puesto).',
      'Consulta completa: SELECT barrio, AVG(valor) AS valor_medio FROM propiedades GROUP BY barrio ORDER BY valor_medio DESC;'
    ]
  },
  {
    id: 10,
    act: 2,
    title: 'Chivatos telefónicos',
    contactId: 'reina',
    barrio: 'Puerto Viejo',
    coords: { x: 112, y: 195 },
    reward: 6000,
    concepts: ['GROUP BY', 'HAVING COUNT()'],
    narrative: '«Hay demasiada charla por línea abierta y eso atrae a las escuchas. Sácame los IDs de los emisores que hayan hecho más de 10 llamadas en total.»',
    objective: 'Muestra únicamente la columna <code>emisor_id</code> de la tabla <code>llamadas</code> para los emisores que hayan realizado más de 10 llamadas (<code>GROUP BY emisor_id HAVING COUNT(*) &gt; 10</code>).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT emisor_id FROM llamadas GROUP BY emisor_id HAVING COUNT(*) > 10;',
    hints: [
      'Cuando filtras sobre una función de agregación como COUNT(*), debes usar HAVING en lugar de WHERE.',
      'Agrupa por emisor_id y añade HAVING COUNT(*) > 10. Devuelve solo la columna emisor_id.',
      'Consulta completa: SELECT emisor_id FROM llamadas GROUP BY emisor_id HAVING COUNT(*) > 10;'
    ]
  },
  {
    id: 11,
    act: 2,
    title: 'Talleres clandestinos',
    contactId: 'reina',
    barrio: 'Puerto Viejo',
    coords: { x: 185, y: 232 },
    reward: 6500,
    concepts: ['WHERE', 'GROUP BY', 'COUNT()'],
    narrative: '«Mis compradores del norte buscan piezas de recambio concretas. Necesito un inventario de cuántos coches robados hay en la ciudad agrupados por marca.»',
    objective: 'Muestra la <code>marca</code> y el recuento de vehículos robados (<code>robado = 1</code>) en la tabla <code>vehiculos</code>, agrupados por <code>marca</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT marca, COUNT(*) AS total_robados FROM vehiculos WHERE robado = 1 GROUP BY marca;',
    hints: [
      'Filtra los vehículos robados primero con WHERE robado = 1.',
      'Agrupa el resultado por marca y usa COUNT(*) para contar cuántos hay de cada marca.',
      'Consulta completa: SELECT marca, COUNT(*) AS total_robados FROM vehiculos WHERE robado = 1 GROUP BY marca;'
    ]
  },
  {
    id: 12,
    act: 2,
    title: 'Ballenas financieras',
    contactId: 'reina',
    barrio: 'Puerto Viejo',
    coords: { x: 118, y: 274 },
    reward: 7000,
    concepts: ['GROUP BY', 'HAVING SUM()'],
    narrative: '«Último recado para mí, V. Quiero identificar a las ballenas: los receptores que hayan acumulado más de 50.000$ recibidos en transacciones. Eso me dirá quién mueve los hilos.»',
    objective: 'Muestra únicamente el <code>destino_id</code> de la tabla <code>transacciones</code> que haya recibido más de <code>50000</code> en suma acumulada (<code>HAVING SUM(cantidad) &gt; 50000</code>).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT destino_id FROM transacciones GROUP BY destino_id HAVING SUM(cantidad) > 50000;',
    hints: [
      'Agrupa la tabla transacciones por destino_id.',
      'Usa HAVING SUM(cantidad) > 50000 para quedarte solo con quienes superan estrictamente los 50.000.',
      'Consulta completa: SELECT destino_id FROM transacciones GROUP BY destino_id HAVING SUM(cantidad) > 50000;'
    ]
  },

  // =========================================================================
  // ACTO III: El Golpe al Casino y Traiciones (El Crupier — Casino Imperial)
  // =========================================================================
  {
    id: 13,
    act: 3,
    title: '¿De quién es este coche?',
    contactId: 'crupier',
    barrio: 'Casino Imperial',
    coords: { x: 602, y: 235 },
    reward: 7500,
    concepts: ['INNER JOIN'],
    narrative: '«Bienvenido al Casino Imperial, V. Alguien ha dejado un deportivo aparcado en nuestra puerta trasera con matrícula 8842-KLM vigilando el blindado. Cruza vehículos y personajes y dime su nombre y alias.»',
    objective: 'Realiza un <code>INNER JOIN</code> entre <code>vehiculos</code> y <code>personajes</code> para obtener el <code>nombre</code> y <code>alias</code> del propietario del vehículo con matrícula <code>\'8842-KLM\'</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT p.nombre, p.alias FROM vehiculos v INNER JOIN personajes p ON v.propietario_id = p.id_personaje WHERE v.matricula = '8842-KLM';",
    hints: [
      'La relación entre ambas tablas es vehiculos.propietario_id = personajes.id_personaje.',
      'Añade WHERE vehiculos.matricula = \'8842-KLM\' para aislar ese coche concreto.',
      "Consulta completa: SELECT p.nombre, p.alias FROM vehiculos v INNER JOIN personajes p ON v.propietario_id = p.id_personaje WHERE v.matricula = '8842-KLM';"
    ]
  },
  {
    id: 14,
    act: 3,
    title: 'Rastreo de antenas',
    contactId: 'crupier',
    barrio: 'Casino Imperial',
    coords: { x: 688, y: 245 },
    reward: 8000,
    concepts: ['INNER JOIN', 'WHERE'],
    narrative: '«Hemos pinchado las torres de telecomunicaciones del Centro Financiero. Quiero el listado de todas las llamadas emitidas desde esa antena, mostrando el nombre del emisor y la ubicación.»',
    objective: 'Muestra el <code>nombre</code> del emisor (de <code>personajes</code>) y la <code>antena_ubicacion</code> de todas las <code>llamadas</code> realizadas desde <code>\'Centro Financiero\'</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT p.nombre, l.antena_ubicacion FROM llamadas l INNER JOIN personajes p ON l.emisor_id = p.id_personaje WHERE l.antena_ubicacion = 'Centro Financiero';",
    hints: [
      'Une llamadas y personajes mediante llamadas.emisor_id = personajes.id_personaje.',
      'Filtra por WHERE llamadas.antena_ubicacion = \'Centro Financiero\'. No uses DISTINCT (queremos cada llamada).',
      "Consulta completa: SELECT p.nombre, l.antena_ubicacion FROM llamadas l INNER JOIN personajes p ON l.emisor_id = p.id_personaje WHERE l.antena_ubicacion = 'Centro Financiero';"
    ]
  },
  {
    id: 15,
    act: 3,
    title: 'Testaferros',
    contactId: 'crupier',
    barrio: 'Casino Imperial',
    coords: { x: 728, y: 300 },
    reward: 8500,
    concepts: ['LEFT JOIN', 'IS NULL'],
    narrative: '«Para el golpe necesitamos gente de bandas que esté limpia de bienes a su nombre: fantasmas fiscales. Búscame a todos los miembros de alguna banda que no posean ninguna propiedad.»',
    objective: 'Usa un <code>LEFT JOIN</code> entre <code>personajes</code> y <code>propiedades</code> para mostrar <code>nombre</code> y <code>alias</code> de los personajes que tienen <code>banda_id IS NOT NULL</code> y ninguna propiedad (<code>id_propiedad IS NULL</code>).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT p.nombre, p.alias FROM personajes p LEFT JOIN propiedades pr ON p.id_personaje = pr.propietario_id WHERE p.banda_id IS NOT NULL AND pr.id_propiedad IS NULL;',
    hints: [
      'Haz LEFT JOIN propiedades ON personajes.id_personaje = propiedades.propietario_id para conservar a quienes no tienen inmuebles.',
      'Filtra en el WHERE con banda_id IS NOT NULL AND id_propiedad IS NULL.',
      'Consulta completa: SELECT p.nombre, p.alias FROM personajes p LEFT JOIN propiedades pr ON p.id_personaje = pr.propietario_id WHERE p.banda_id IS NOT NULL AND pr.id_propiedad IS NULL;'
    ]
  },
  {
    id: 16,
    act: 3,
    title: 'El topo en la banda',
    contactId: 'crupier',
    barrio: 'Casino Imperial',
    coords: { x: 645, y: 325 },
    reward: 9500,
    concepts: ['Multi-JOIN', 'DISTINCT'],
    narrative: '«Malas noticias, V: alguien de tu propia banda, Los Vipers, está filtrando información a un policía de la comisaría. Cruza llamadas, personajes, bandas y antecedentes para destapar al chivato.»',
    objective: 'Muestra el <code>nombre</code> (sin duplicados, usando <code>DISTINCT</code>) del miembro de la banda <code>\'Los Vipers\'</code> que haya realizado una llamada (<code>emisor_id</code>) a un personaje que aparezca como <code>agente_id</code> en la tabla <code>antecedentes</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT DISTINCT p.nombre FROM llamadas l INNER JOIN personajes p ON l.emisor_id = p.id_personaje INNER JOIN bandas b ON p.banda_id = b.id_banda INNER JOIN antecedentes a ON l.receptor_id = a.agente_id WHERE b.nombre = 'Los Vipers';",
    hints: [
      'Une llamadas con personajes (por emisor_id) y con bandas (por banda_id) para filtrar WHERE b.nombre = \'Los Vipers\'.',
      'Comprueba que el receptor_id esté en antecedentes.agente_id mediante otro INNER JOIN o con AND l.receptor_id IN (SELECT agente_id FROM antecedentes).',
      "Consulta completa: SELECT DISTINCT p.nombre FROM llamadas l INNER JOIN personajes p ON l.emisor_id = p.id_personaje INNER JOIN bandas b ON p.banda_id = b.id_banda INNER JOIN antecedentes a ON l.receptor_id = a.agente_id WHERE b.nombre = 'Los Vipers';"
    ]
  },
  {
    id: 17,
    act: 3,
    title: 'Contabilidad del atraco',
    contactId: 'crupier',
    barrio: 'Casino Imperial',
    coords: { x: 590, y: 372 },
    reward: 10000,
    concepts: ['Multi-JOIN', 'Self-Reference', 'GROUP BY'],
    narrative: '«Para planificar la huida del casino necesito saber con qué fuerza motora cuenta cada jefe. Dame el nombre del líder de cada banda junto al número total de vehículos que poseen todos los miembros de su banda.»',
    objective: 'Muestra el <code>nombre</code> del líder de cada banda (<code>bandas.lider_id</code>) y el recuento total de <code>vehiculos</code> que pertenecen a los miembros de esa misma banda.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT lider.nombre, COUNT(v.matricula) AS total_vehiculos FROM bandas b INNER JOIN personajes lider ON b.lider_id = lider.id_personaje INNER JOIN personajes miembro ON miembro.banda_id = b.id_banda INNER JOIN vehiculos v ON v.propietario_id = miembro.id_personaje GROUP BY b.id_banda, lider.nombre;',
    hints: [
      'Necesitas usar la tabla personajes dos veces con alias distintos: una para el líder (b.lider_id = lider.id_personaje) y otra para los miembros (miembro.banda_id = b.id_banda).',
      'Une los miembros con vehiculos mediante v.propietario_id = miembro.id_personaje y agrupa por banda y líder.',
      'Consulta completa: SELECT lider.nombre, COUNT(v.matricula) AS total_vehiculos FROM bandas b INNER JOIN personajes lider ON b.lider_id = lider.id_personaje INNER JOIN personajes miembro ON miembro.banda_id = b.id_banda INNER JOIN vehiculos v ON v.propietario_id = miembro.id_personaje GROUP BY b.id_banda, lider.nombre;'
    ]
  },
  {
    id: 18,
    act: 3,
    title: 'Coartada rota',
    contactId: 'crupier',
    barrio: 'Casino Imperial',
    coords: { x: 702, y: 388 },
    reward: 11000,
    concepts: ['INNER JOIN', 'Comparación columnas'],
    narrative: '«La mitad de estos tipos dicen que no salieron de su barrio la noche del golpe. Compruébalo: sácame el nombre del emisor y la antena de todas las llamadas hechas fuera del barrio donde vive el emisor.»',
    objective: 'Muestra el <code>nombre</code> del emisor y la <code>antena_ubicacion</code> de aquellas <code>llamadas</code> donde <code>antena_ubicacion</code> sea distinta al <code>barrio</code> del personaje emisor (<code>!=</code> o <code>&lt;&gt;</code>).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT p.nombre, l.antena_ubicacion FROM llamadas l INNER JOIN personajes p ON l.emisor_id = p.id_personaje WHERE l.antena_ubicacion <> p.barrio;',
    hints: [
      'Une llamadas (l) con personajes (p) mediante l.emisor_id = p.id_personaje.',
      'En el WHERE puedes comparar dos columnas entre sí: WHERE l.antena_ubicacion <> p.barrio.',
      'Consulta completa: SELECT p.nombre, l.antena_ubicacion FROM llamadas l INNER JOIN personajes p ON l.emisor_id = p.id_personaje WHERE l.antena_ubicacion <> p.barrio;'
    ]
  },

  // =========================================================================
  // ACTO IV: Hackeo a la Comisaría Central (Zero — Centro Financiero)
  // =========================================================================
  {
    id: 19,
    act: 4,
    title: 'Por encima de la media',
    contactId: 'zero',
    barrio: 'Centro Financiero',
    coords: { x: 382, y: 225 },
    reward: 12000,
    concepts: ['Subconsulta Escalar', 'AVG()'],
    narrative: '«Hola, V. Soy Zero. He roto el firewall del banco central y estoy dentro de las pasarelas de Neo-Sevilla. Encuentra los nombres de quienes hayan enviado transacciones individuales por encima de la media global.»',
    objective: 'Muestra el <code>nombre</code> (sin duplicados, usando <code>DISTINCT</code>) de los personajes que figuren como <code>origen_id</code> en alguna transacción cuya <code>cantidad</code> supere la media global (<code>SELECT AVG(cantidad) FROM transacciones</code>).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT DISTINCT p.nombre FROM transacciones t INNER JOIN personajes p ON t.origen_id = p.id_personaje WHERE t.cantidad > (SELECT AVG(cantidad) FROM transacciones);',
    hints: [
      'Necesitas una subconsulta escalar dentro del WHERE: WHERE t.cantidad > (SELECT AVG(cantidad) FROM transacciones).',
      'Une transacciones con personajes por t.origen_id = p.id_personaje y añade DISTINCT para no repetir nombres.',
      'Consulta completa: SELECT DISTINCT p.nombre FROM transacciones t INNER JOIN personajes p ON t.origen_id = p.id_personaje WHERE t.cantidad > (SELECT AVG(cantidad) FROM transacciones);'
    ]
  },
  {
    id: 20,
    act: 4,
    title: 'Limpieza selectiva',
    contactId: 'zero',
    barrio: 'Centro Financiero',
    coords: { x: 472, y: 235 },
    reward: 13000,
    concepts: ['NOT IN', 'NOT EXISTS', 'Subconsulta'],
    narrative: '«Ya tenemos acceso de lectura al archivo policial. Quiero reclutar especialistas de asalto que no estén quemados por drogas: busca quién tiene antecedentes por "Robo a mano armada" pero NUNCA ha sido fichado por "Tráfico".»',
    objective: 'Muestra el <code>nombre</code> (sin duplicados, <code>DISTINCT</code>) de los <code>personajes</code> con antecedentes de <code>\'Robo a mano armada\'</code> pero que no tengan ningún registro de <code>\'Tráfico\'</code> (usa <code>NOT IN</code> o <code>NOT EXISTS</code>).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT DISTINCT p.nombre FROM personajes p INNER JOIN antecedentes a ON p.id_personaje = a.personaje_id WHERE a.delito = 'Robo a mano armada' AND p.id_personaje NOT IN (SELECT personaje_id FROM antecedentes WHERE delito = 'Tráfico');",
    hints: [
      'No basta con poner delito != \'Tráfico\', porque un mismo personaje puede tener dos filas distintas (una de robo y otra de tráfico).',
      'Usa AND p.id_personaje NOT IN (SELECT personaje_id FROM antecedentes WHERE delito = \'Tráfico\').',
      "Consulta completa: SELECT DISTINCT p.nombre FROM personajes p INNER JOIN antecedentes a ON p.id_personaje = a.personaje_id WHERE a.delito = 'Robo a mano armada' AND p.id_personaje NOT IN (SELECT personaje_id FROM antecedentes WHERE delito = 'Tráfico');"
    ]
  },
  {
    id: 21,
    act: 4,
    title: 'Clasificación de amenazas',
    contactId: 'zero',
    barrio: 'Centro Financiero',
    coords: { x: 425, y: 282 },
    reward: 13500,
    concepts: ['CASE WHEN', 'Alias'],
    narrative: '«Voy a inyectar un panel de radar táctico en los monitores de la comisaría. Clasifica a cada habitante según su nivel de búsqueda en tres niveles de peligrosidad.»',
    objective: 'Muestra <code>nombre</code>, <code>alias</code> y una columna calculada <code>peligrosidad</code> usando <code>CASE WHEN</code> sobre <code>nivel_busqueda</code>: <code>\'Inofensivo\'</code> (0), <code>\'Peligroso\'</code> (1 a 3) o <code>\'Enemigo Público\'</code> (4 o 5).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT nombre, alias, CASE WHEN nivel_busqueda = 0 THEN 'Inofensivo' WHEN nivel_busqueda BETWEEN 1 AND 3 THEN 'Peligroso' ELSE 'Enemigo Público' END AS peligrosidad FROM personajes;",
    hints: [
      'La estructura condicional en SQL es CASE WHEN condicion THEN resultado WHEN ... ELSE ... END AS peligrosidad.',
      'Revisa las tildes exactas: \'Inofensivo\', \'Peligroso\' y \'Enemigo Público\'.',
      "Consulta completa: SELECT nombre, alias, CASE WHEN nivel_busqueda = 0 THEN 'Inofensivo' WHEN nivel_busqueda BETWEEN 1 AND 3 THEN 'Peligroso' ELSE 'Enemigo Público' END AS peligrosidad FROM personajes;"
    ]
  },
  {
    id: 22,
    act: 4,
    title: 'La red de contactos',
    contactId: 'zero',
    barrio: 'Centro Financiero',
    coords: { x: 505, y: 312 },
    reward: 14000,
    concepts: ['Subconsulta', 'INNER JOIN'],
    narrative: '«El Tuerto desapareció del radar hace una hora. Usa una subconsulta para averiguar su id_personaje a partir de su alias y lista los nombres de todas las personas que recibieron una llamada suya.»',
    objective: 'Muestra el <code>nombre</code> (sin duplicados, <code>DISTINCT</code>) de todos los personajes que recibieron una llamada (<code>receptor_id</code>) cuyo <code>emisor_id</code> sea el de <code>alias = \'El Tuerto\'</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT DISTINCT p.nombre FROM llamadas l INNER JOIN personajes p ON l.receptor_id = p.id_personaje WHERE l.emisor_id = (SELECT id_personaje FROM personajes WHERE alias = 'El Tuerto');",
    hints: [
      'La subconsulta para obtener el ID de El Tuerto es: (SELECT id_personaje FROM personajes WHERE alias = \'El Tuerto\').',
      'Une llamadas con personajes por l.receptor_id = p.id_personaje para obtener el nombre de quien recibió la llamada.',
      "Consulta completa: SELECT DISTINCT p.nombre FROM llamadas l INNER JOIN personajes p ON l.receptor_id = p.id_personaje WHERE l.emisor_id = (SELECT id_personaje FROM personajes WHERE alias = 'El Tuerto');"
    ]
  },
  {
    id: 23,
    act: 4,
    title: 'El rastro del dinero',
    contactId: 'zero',
    barrio: 'Centro Financiero',
    coords: { x: 375, y: 350 },
    reward: 15000,
    concepts: ['Subconsulta', 'MAX()'],
    narrative: '«Estamos rastreando las mansiones y áticos más exclusivos donde se esconde el botín. Encuentra todas las propiedades de la ciudad cuyo valor supere al de TODAS las propiedades de Puerto Viejo.»',
    objective: 'Muestra <code>direccion</code>, <code>barrio</code> y <code>valor</code> de las <code>propiedades</code> cuyo <code>valor</code> sea estrictamente mayor que el valor máximo de <code>\'Puerto Viejo\'</code> (<code>&gt; (SELECT MAX(valor) ...)</code>).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: "SELECT direccion, barrio, valor FROM propiedades WHERE valor > (SELECT MAX(valor) FROM propiedades WHERE barrio = 'Puerto Viejo');",
    hints: [
      'Superar a TODAS las propiedades de Puerto Viejo equivale a superar el máximo: MAX(valor).',
      'Escribe la subconsulta: (SELECT MAX(valor) FROM propiedades WHERE barrio = \'Puerto Viejo\').',
      "Consulta completa: SELECT direccion, barrio, valor FROM propiedades WHERE valor > (SELECT MAX(valor) FROM propiedades WHERE barrio = 'Puerto Viejo');"
    ]
  },
  {
    id: 24,
    act: 4,
    title: 'Intersección de culpables',
    contactId: 'zero',
    barrio: 'Centro Financiero',
    coords: { x: 468, y: 378 },
    reward: 16000,
    concepts: ['INTERSECT', 'Operadores de Conjunto'],
    narrative: '«Antes de darte las llaves de Comisaría Central, cruza dos conjuntos: encuentra los id_personaje que hayan sido origen de dinero lavado (lavado = 1) Y además figuren como dueños de algún coche robado (robado = 1).»',
    objective: 'Usa el operador <code>INTERSECT</code> para obtener los <code>id_personaje</code> que coincidan entre <code>origen_id</code> de <code>transacciones</code> (<code>lavado = 1</code>) y <code>propietario_id</code> de <code>vehiculos</code> (<code>robado = 1</code>).',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT origen_id AS id_personaje FROM transacciones WHERE lavado = 1 INTERSECT SELECT propietario_id AS id_personaje FROM vehiculos WHERE robado = 1;',
    hints: [
      'INTERSECT devuelve únicamente los valores que aparecen en ambos SELECT.',
      'Ambos SELECT deben devolver exactamente 1 columna: origen_id en la primera consulta y propietario_id en la segunda.',
      'Consulta completa: SELECT origen_id FROM transacciones WHERE lavado = 1 INTERSECT SELECT propietario_id FROM vehiculos WHERE robado = 1;'
    ]
  },

  // =========================================================================
  // ACTO V: El Clímax y Control de la Ciudad (V - Terminal Root — Comisaría Central)
  // =========================================================================
  {
    id: 25,
    act: 5,
    title: 'El árbol de mando',
    contactId: 'root',
    barrio: 'Comisaría Central',
    coords: { x: 405, y: 455 },
    reward: 18000,
    concepts: ['CTE (WITH)', 'COALESCE', 'ORDER BY LIMIT'],
    narrative: '«[ACCESO ROOT CONCEDIDO]. Estás dentro del servidor central de la Policía de Neo-Sevilla. Usa una CTE (WITH) para calcular el patrimonio total de cada personaje (propiedades + dinero recibido) y localiza a los 3 más ricos de la ciudad.»',
    objective: 'Usando <code>WITH</code>, calcula <code>patrimonio_total</code> = suma de <code>valor</code> en <code>propiedades</code> + suma de <code>cantidad</code> recibida (<code>destino_id</code>) en <code>transacciones</code> (usa <code>COALESCE(..., 0)</code>) y muestra <code>nombre</code> y <code>patrimonio_total</code> de los 3 personajes más ricos ordenados de mayor a menor.',
    type: 'SELECT',
    orderSensitive: true,
    solutionQuery: `WITH props AS (
  SELECT propietario_id AS id_personaje, SUM(valor) AS total_props
  FROM propiedades
  GROUP BY propietario_id
),
ingresos AS (
  SELECT destino_id AS id_personaje, SUM(cantidad) AS total_ingresos
  FROM transacciones
  GROUP BY destino_id
)
SELECT p.nombre,
       COALESCE(pr.total_props, 0) + COALESCE(i.total_ingresos, 0) AS patrimonio_total
FROM personajes p
LEFT JOIN props pr ON p.id_personaje = pr.id_personaje
LEFT JOIN ingresos i ON p.id_personaje = i.id_personaje
ORDER BY patrimonio_total DESC
LIMIT 3;`,
    hints: [
      'Si haces JOIN directo entre propiedades y transacciones multiplicarías filas; usa dos CTEs separadas: una sumando propiedades por propietario_id y otra sumando transacciones por destino_id.',
      'Une ambas CTEs a personajes con LEFT JOIN y suma COALESCE(total_props, 0) + COALESCE(total_ingresos, 0).',
      'Consulta completa: WITH props AS (SELECT propietario_id AS id_personaje, SUM(valor) AS total_props FROM propiedades GROUP BY propietario_id), ingresos AS (SELECT destino_id AS id_personaje, SUM(cantidad) AS total_ingresos FROM transacciones GROUP BY destino_id) SELECT p.nombre, COALESCE(pr.total_props, 0) + COALESCE(i.total_ingresos, 0) AS patrimonio_total FROM personajes p LEFT JOIN props pr ON p.id_personaje = pr.id_personaje LEFT JOIN ingresos i ON p.id_personaje = i.id_personaje ORDER BY patrimonio_total DESC LIMIT 3;'
    ]
  },
  {
    id: 26,
    act: 5,
    title: 'Ranking en las sombras',
    contactId: 'root',
    barrio: 'Comisaría Central',
    coords: { x: 495, y: 458 },
    reward: 19000,
    concepts: ['Window Function', 'RANK() OVER'],
    narrative: '«[TERMINAL ROOT]. Vamos a generar el mapa jerárquico interno de cada facción. Calcula el ranking de búsqueda de cada miembro DENTRO de su propia banda usando una función ventana.»',
    objective: 'Muestra <code>nombre</code>, <code>banda_id</code>, <code>nivel_busqueda</code> y la columna <code>ranking</code> usando <code>RANK() OVER (PARTITION BY banda_id ORDER BY nivel_busqueda DESC)</code> para todos los personajes con <code>banda_id IS NOT NULL</code>.',
    type: 'SELECT',
    orderSensitive: false,
    solutionQuery: 'SELECT nombre, banda_id, nivel_busqueda, RANK() OVER (PARTITION BY banda_id ORDER BY nivel_busqueda DESC) AS ranking FROM personajes WHERE banda_id IS NOT NULL;',
    hints: [
      'Las funciones de ventana usan OVER (PARTITION BY columna_grupo ORDER BY columna_orden DESC).',
      'Filtra los personajes sin banda añadiendo WHERE banda_id IS NOT NULL.',
      'Consulta completa: SELECT nombre, banda_id, nivel_busqueda, RANK() OVER (PARTITION BY banda_id ORDER BY nivel_busqueda DESC) AS ranking FROM personajes WHERE banda_id IS NOT NULL;'
    ]
  },
  {
    id: 27,
    act: 5,
    title: 'Borrando huellas',
    contactId: 'root',
    barrio: 'Comisaría Central',
    coords: { x: 588, y: 468 },
    reward: 20000,
    concepts: ['DELETE', 'Subconsulta', 'DML'],
    narrative: '«[ALERTA DE INTRUSIÓN ACTIVA]. El Comisario Méndez está a punto de emitir tu orden de captura. Borra YA de la tabla antecedentes todos los expedientes de V que estén con estado_caso = \'Abierto\'. ¡No toques los casos cerrados ni a otros ciudadanos o saltarán las auditorías!»',
    objective: 'Ejecuta un <code>DELETE</code> en la tabla <code>antecedentes</code> para eliminar únicamente los registros del personaje con <code>alias = \'V\'</code> cuyo <code>estado_caso</code> sea <code>\'Abierto\'</code>.',
    type: 'DML',
    solutionQuery: "DELETE FROM antecedentes WHERE personaje_id = (SELECT id_personaje FROM personajes WHERE alias = 'V') AND estado_caso = 'Abierto';",
    verificationQuery: `SELECT
      (SELECT COUNT(*) FROM antecedentes a JOIN personajes p ON a.personaje_id = p.id_personaje WHERE p.alias = 'V' AND a.estado_caso = 'Abierto') AS v_abiertos,
      (SELECT COUNT(*) FROM antecedentes a JOIN personajes p ON a.personaje_id = p.id_personaje WHERE p.alias = 'V' AND a.estado_caso = 'Cerrado') AS v_cerrados,
      (SELECT COUNT(*) FROM antecedentes) AS total_antecedentes;`,
    expectedVerification: [[0, 1, 30]],
    hints: [
      'La sintaxis es DELETE FROM antecedentes WHERE ... ¡Nunca ejecutes DELETE sin WHERE!',
      'Combina dos condiciones con AND: personaje_id = (SELECT id_personaje FROM personajes WHERE alias = \'V\') AND estado_caso = \'Abierto\'.',
      "Consulta completa: DELETE FROM antecedentes WHERE personaje_id = (SELECT id_personaje FROM personajes WHERE alias = 'V') AND estado_caso = 'Abierto';"
    ]
  },
  {
    id: 28,
    act: 5,
    title: 'Inculpando al comisario',
    contactId: 'root',
    barrio: 'Comisaría Central',
    coords: { x: 432, y: 532 },
    reward: 22000,
    concepts: ['UPDATE', 'SET', 'DML'],
    narrative: '«[MODO ESCRITURA ACTIVO]. La furgoneta negra del atraco, matrícula 9999-XXX, sigue a tu nombre en Tráfico. Es hora de darle la vuelta a la tortilla: reasigna su propietario al mismísimo Comisario Méndez.»',
    objective: 'Ejecuta un <code>UPDATE</code> en <code>vehiculos</code> para cambiar el <code>propietario_id</code> del vehículo con matrícula <code>\'9999-XXX\'</code> y asignárselo al personaje con <code>nombre = \'Comisario Méndez\'</code>.',
    type: 'DML',
    solutionQuery: "UPDATE vehiculos SET propietario_id = (SELECT id_personaje FROM personajes WHERE nombre = 'Comisario Méndez') WHERE matricula = '9999-XXX';",
    verificationQuery: `SELECT
      (SELECT p.nombre FROM vehiculos v JOIN personajes p ON v.propietario_id = p.id_personaje WHERE v.matricula = '9999-XXX') AS dueno_furgoneta,
      (SELECT COUNT(*) FROM vehiculos v JOIN personajes p ON v.propietario_id = p.id_personaje WHERE p.nombre = 'Comisario Méndez') AS coches_mendez;`,
    expectedVerification: [['Comisario Méndez', 2]],
    hints: [
      'Usa UPDATE vehiculos SET propietario_id = (...) WHERE matricula = \'9999-XXX\'.',
      'Obtén el ID de Méndez con la subconsulta (SELECT id_personaje FROM personajes WHERE nombre = \'Comisario Méndez\').',
      "Consulta completa: UPDATE vehiculos SET propietario_id = (SELECT id_personaje FROM personajes WHERE nombre = 'Comisario Méndez') WHERE matricula = '9999-XXX';"
    ]
  },
  {
    id: 29,
    act: 5,
    title: 'Desvío de fondos',
    contactId: 'root',
    barrio: 'Comisaría Central',
    coords: { x: 536, y: 536 },
    reward: 24000,
    concepts: ['UPDATE', 'Subconsultas', 'DML'],
    narrative: '«[PASARELA BANCARIA INTERVENIDA]. El Comisario Méndez lleva meses cobrando sobornos de las bandas. Redirige todas las transacciones cuyo destino actual sea "Comisario Méndez" para que el destino pase a ser tu cuenta ("V").»',
    objective: 'Ejecuta un <code>UPDATE</code> en <code>transacciones</code> cambiando <code>destino_id</code> al <code>id_personaje</code> de <code>\'V\'</code> en todas las filas donde el <code>destino_id</code> actual corresponda a <code>\'Comisario Méndez\'</code>.',
    type: 'DML',
    solutionQuery: "UPDATE transacciones SET destino_id = (SELECT id_personaje FROM personajes WHERE alias = 'V') WHERE destino_id = (SELECT id_personaje FROM personajes WHERE nombre = 'Comisario Méndez');",
    verificationQuery: `SELECT
      (SELECT COUNT(*) FROM transacciones t JOIN personajes p ON t.destino_id = p.id_personaje WHERE p.nombre = 'Comisario Méndez') AS tx_mendez,
      (SELECT COALESCE(SUM(t.cantidad), 0) FROM transacciones t JOIN personajes p ON t.destino_id = p.id_personaje WHERE p.alias = 'V') AS total_v,
      (SELECT COUNT(*) FROM transacciones) AS total_tx;`,
    expectedVerification: [[0, 170000, 38]],
    hints: [
      'Necesitas actualizar destino_id usando dos subconsultas: una en el SET para V y otra en el WHERE para Comisario Méndez.',
      'WHERE destino_id = (SELECT id_personaje FROM personajes WHERE nombre = \'Comisario Méndez\').',
      "Consulta completa: UPDATE transacciones SET destino_id = (SELECT id_personaje FROM personajes WHERE alias = 'V') WHERE destino_id = (SELECT id_personaje FROM personajes WHERE nombre = 'Comisario Méndez');"
    ]
  },
  {
    id: 30,
    act: 5,
    title: 'Jaque Mate',
    contactId: 'root',
    barrio: 'Comisaría Central',
    coords: { x: 642, y: 532 },
    reward: 30000,
    concepts: ['LEFT JOIN', 'Subconsultas', 'COALESCE', 'Informe Final'],
    narrative: '«[OPERACIÓN FINALIZADA]. Asuntos Internos acaba de entrar en el despacho de Méndez y tus cuentas rebosan efectivo. Ejecuta el informe de auditoría final comparando a "Comisario Méndez" y a "V" para confirmar el golpe perfecto.»',
    objective: 'Muestra <code>personajes.nombre</code>, <code>bandas.nombre AS banda</code> (usa <code>LEFT JOIN</code>), el total de <code>antecedentes</code> con <code>estado_caso = \'Abierto\'</code> y la suma de dinero recibido en <code>transacciones</code> (con <code>COALESCE(..., 0)</code>) únicamente para <code>\'Comisario Méndez\'</code> y <code>\'V\'</code>.',
    type: 'SELECT',
    orderSensitive: false,
    setupQueries: [
      "DELETE FROM antecedentes WHERE personaje_id = (SELECT id_personaje FROM personajes WHERE alias = 'V') AND estado_caso = 'Abierto';",
      "UPDATE vehiculos SET propietario_id = (SELECT id_personaje FROM personajes WHERE nombre = 'Comisario Méndez') WHERE matricula = '9999-XXX';",
      "UPDATE transacciones SET destino_id = (SELECT id_personaje FROM personajes WHERE alias = 'V') WHERE destino_id = (SELECT id_personaje FROM personajes WHERE nombre = 'Comisario Méndez');"
    ],
    solutionQuery: `SELECT p.nombre,
       b.nombre AS banda,
       (SELECT COUNT(*) FROM antecedentes a WHERE a.personaje_id = p.id_personaje AND a.estado_caso = 'Abierto') AS casos_abiertos,
       COALESCE((SELECT SUM(t.cantidad) FROM transacciones t WHERE t.destino_id = p.id_personaje), 0) AS dinero_recibido
FROM personajes p
LEFT JOIN bandas b ON p.banda_id = b.id_banda
WHERE p.nombre IN ('Comisario Méndez', 'V');`,
    hints: [
      'Usa LEFT JOIN bandas b ON p.banda_id = b.id_banda porque Comisario Méndez no pertenece a ninguna banda (banda_id IS NULL).',
      'Puedes calcular los casos abiertos y el dinero recibido con subconsultas correlacionadas en el SELECT para evitar productos cartesianos entre antecedentes y transacciones.',
      "Consulta completa: SELECT p.nombre, b.nombre AS banda, (SELECT COUNT(*) FROM antecedentes a WHERE a.personaje_id = p.id_personaje AND a.estado_caso = 'Abierto') AS casos_abiertos, COALESCE((SELECT SUM(t.cantidad) FROM transacciones t WHERE t.destino_id = p.id_personaje), 0) AS dinero_recibido FROM personajes p LEFT JOIN bandas b ON p.banda_id = b.id_banda WHERE p.nombre IN ('Comisario Méndez', 'V');"
    ]
  }
];
