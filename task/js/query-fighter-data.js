/**
 * query-fighter-data.js
 * Catálogo de los 6 Jefes SQL (48 rondas de trampas SQL reales) y tablas de muestra
 * para Query Fighter en AprenderSQL.
 */

// Tablas compactas reutilizables para que el alumno evalúe mentalmente cada consulta
const TBL_ALUMNOS_TEL = {
  name: 'alumnos',
  cols: ['id', 'nombre', 'telefono'],
  rows: [
    [1, 'Ana',   '600111'],
    [2, 'Beto',  null],
    [3, 'Carla', '600333'],
    [4, 'Diego', null]
  ]
};

const TBL_LLAMADAS = {
  name: 'llamadas',
  cols: ['id', 'alumno_id'],
  rows: [
    [10, 1],
    [11, 3],
    [12, null]
  ]
};

const TBL_VENTAS = {
  name: 'ventas',
  cols: ['id', 'tienda', 'importe'],
  rows: [
    [1, 'Norte', 100],
    [2, 'Norte', 200],
    [3, 'Sur',   50],
    [4, 'Sur',   null]
  ]
};

const TBL_CLIENTES = {
  name: 'clientes',
  cols: ['id', 'nombre'],
  rows: [
    [1, 'Eva'],
    [2, 'Luis'],
    [3, 'Mara']
  ]
};

const TBL_PEDIDOS = {
  name: 'pedidos',
  cols: ['id', 'cliente_id', 'estado'],
  rows: [
    [101, 1, 'PAGADO'],
    [102, 1, 'PENDIENTE'],
    [103, 2, 'PAGADO']
  ]
};

const TBL_ETIQUETAS = {
  name: 'equipos_a',
  cols: ['ciudad'],
  rows: [['Sevilla'], ['Sevilla'], ['Madrid'], ['Cádiz']]
};

const TBL_ETIQUETAS_B = {
  name: 'equipos_b',
  cols: ['ciudad'],
  rows: [['Madrid'], ['Málaga']]
};

const TBL_EVENTOS = {
  name: 'eventos',
  cols: ['id', 'titulo', 'fecha', 'precio'],
  rows: [
    [1, 'SQL_101',  '2025-03-01', 10],
    [2, 'SQLX101',  '2025-03-15', 20],
    [3, 'NoSQL',    '2025-04-01', 30],
    [4, 'DBA Pro',  '2025-03-31', 50]
  ]
};

const TBL_EMPLEADOS = {
  name: 'empleados',
  cols: ['id', 'nombre', 'depto', 'salario'],
  rows: [
    [1, 'Raúl',  'IT',   2000],
    [2, 'Sara',  'IT',   3000],
    [3, 'Nadia', 'RRHH', 2200],
    [4, 'Leo',   'RRHH', 2200]
  ]
};

export const QF_BOSSES = [
  {
    id: 'null_ghost',
    name: 'Espectro NULL',
    subtitle: 'NULL · IS NULL · COUNT · NOT IN',
    icon: '👻',
    portrait: '../img/juegos/qf/bison.jpg',
    color: '#a855f7',
    introQuote: '«0 filas... y ni un solo error. ¡Bienvenidos al vacío!»',
    hitQuotes: ['¡AGH! ¡ESQUIVASTE MI NULL!', '¡ESA SÍ CONOCE IS NULL!', '¡NO! ¡MI VALOR DESCONOCIDO!'],
    tauntQuotes: ['0 FILAS PARA TI.', 'NULL = NULL JAMÁS ES VERDAD.', '¡CAÍSTE EN EL VACÍO!'],
    rounds: [
      {
        type: 'verdict',
        goal: 'Objetivo: alumnos SIN teléfono registrado.',
        sql: 'SELECT nombre FROM alumnos WHERE telefono = NULL;',
        tables: [TBL_ALUMNOS_TEL],
        answer: 'wrong',
        explanation: '= NULL nunca es verdadero (devuelve UNKNOWN): ejecuta sin error, pero devuelve 0 filas. Debes usar IS NULL.'
      },
      {
        type: 'predict',
        question: '¿Qué número devuelve esta consulta?',
        sql: 'SELECT COUNT(telefono) FROM alumnos;',
        tables: [TBL_ALUMNOS_TEL],
        options: ['2', '3', '4'],
        answer: '2',
        explanation: 'COUNT(columna) ignora los valores NULL (solo cuenta Ana y Carla). COUNT(*) sí devolvería 4.'
      },
      {
        type: 'predict',
        question: '¿Cuántas filas devuelve esta consulta?',
        sql: "SELECT nombre FROM alumnos WHERE telefono != '600111';",
        tables: [TBL_ALUMNOS_TEL],
        options: ['1 fila', '2 filas', '3 filas'],
        answer: '1 fila',
        explanation: "Los registros con telefono NULL no cumplen != '600111' (evaluan a UNKNOWN). Solo sale Carla."
      },
      {
        type: 'verdict',
        goal: 'Objetivo: alumnos que SÍ tienen teléfono.',
        sql: 'SELECT nombre FROM alumnos WHERE telefono IS NOT NULL;',
        tables: [TBL_ALUMNOS_TEL],
        answer: 'right',
        explanation: 'IS NOT NULL es la forma correcta de filtrar filas que contienen un valor no nulo.'
      },
      {
        type: 'predict',
        question: '¿Cuántas filas devuelve este NOT IN?',
        sql: 'SELECT nombre FROM alumnos WHERE id NOT IN (SELECT alumno_id FROM llamadas);',
        tables: [TBL_ALUMNOS_TEL, TBL_LLAMADAS],
        options: ['0 filas', '2 filas', '4 filas'],
        answer: '0 filas',
        explanation: '¡Trampa clásica! Como llamadas.alumno_id contiene un NULL, NOT IN (1, 3, NULL) jamás es TRUE y devuelve 0 filas.'
      },
      {
        type: 'pick_query',
        goal: 'Alumnos que NUNCA han hecho una llamada (sin caer en la trampa NULL):',
        tables: [TBL_ALUMNOS_TEL, TBL_LLAMADAS],
        options: [
          'SELECT nombre FROM alumnos WHERE id NOT IN (SELECT alumno_id FROM llamadas);',
          'SELECT nombre FROM alumnos WHERE id NOT IN (SELECT alumno_id FROM llamadas WHERE alumno_id IS NOT NULL);',
          'SELECT nombre FROM alumnos WHERE id != NULL;'
        ],
        answerIndex: 1,
        explanation: 'Filtrando alumno_id IS NOT NULL dentro de la subconsulta (o usando NOT EXISTS) evitamos que el NULL arruine NOT IN.'
      },
      {
        type: 'predict',
        question: '¿Qué devuelve COALESCE(telefono, "Sin tel") para Beto?',
        sql: "SELECT COALESCE(telefono, 'Sin tel') FROM alumnos WHERE id = 2;",
        tables: [TBL_ALUMNOS_TEL],
        options: ['NULL', 'Sin tel', 'Da error'],
        answer: 'Sin tel',
        explanation: 'COALESCE devuelve el primer argumento que no sea NULL; al ser telefono NULL, devuelve "Sin tel".'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: mostrar nombre y total de alumnos.',
        sql: 'SELECT nombre, COUNT(*) FROM alumnos;',
        tables: [TBL_ALUMNOS_TEL],
        answer: 'error',
        explanation: 'En SQL estándar (y modo ONLY_FULL_GROUP_BY), mezclar una columna sin agrupar con COUNT(*) sin GROUP BY produce error.'
      }
    ]
  },
  {
    id: 'late_filter',
    name: 'El Filtro Tardío',
    subtitle: 'GROUP BY · HAVING · WHERE · SUM',
    icon: '⚖️',
    portrait: '../img/juegos/qf/guile.jpg',
    color: '#f59e0b',
    introQuote: '«¿WHERE o HAVING? ¡Un paso en falso y tu consulta explota!»',
    hitQuotes: ['¡NOOO! ¡DOMINAS EL ORDEN DE EJECUCIÓN!', '¡QUÉ GOLPE DE AGREGACIÓN!', '¡MI GROUP BY SE DESMORONA!'],
    tauntQuotes: ['¡WHERE SE EJECUTA ANTES QUE GROUP BY!', '¡CONFUNDISTE FILAS CON GRUPOS!', '¡ERROR DE AGREGACIÓN!'],
    rounds: [
      {
        type: 'verdict',
        goal: 'Objetivo: tiendas cuya suma de importes supere 100.',
        sql: 'SELECT tienda, SUM(importe) FROM ventas WHERE SUM(importe) > 100 GROUP BY tienda;',
        tables: [TBL_VENTAS],
        answer: 'error',
        explanation: 'No se pueden usar funciones agregadas como SUM() dentro de WHERE. Para filtrar grupos se usa HAVING.'
      },
      {
        type: 'predict',
        question: '¿Qué valor devuelve AVG(importe) en la tienda Sur?',
        sql: "SELECT AVG(importe) FROM ventas WHERE tienda = 'Sur';",
        tables: [TBL_VENTAS],
        options: ['25', '50', 'NULL'],
        answer: '50',
        explanation: 'AVG ignora los NULL: solo promedia el único valor no nulo (50 / 1 = 50), ¡no divide entre 2!'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: tiendas con suma de importes mayor a 100.',
        sql: 'SELECT tienda, SUM(importe) FROM ventas GROUP BY tienda HAVING SUM(importe) > 100;',
        tables: [TBL_VENTAS],
        answer: 'right',
        explanation: 'GROUP BY agrupa por tienda y HAVING filtra los grupos ya agregados (solo queda Norte con 300).'
      },
      {
        type: 'predict',
        question: '¿Cuántas filas devuelve esta consulta?',
        sql: 'SELECT tienda, COUNT(*) FROM ventas GROUP BY tienda;',
        tables: [TBL_VENTAS],
        options: ['1 fila', '2 filas', '4 filas'],
        answer: '2 filas',
        explanation: 'Hay 2 tiendas distintas (Norte y Sur), así que GROUP BY tienda genera exactamente 2 filas.'
      },
      {
        type: 'predict',
        question: '¿Qué diferencia hay entre COUNT(*) y COUNT(importe) para Sur?',
        sql: "SELECT COUNT(*), COUNT(importe) FROM ventas WHERE tienda = 'Sur';",
        tables: [TBL_VENTAS],
        options: ['2 y 1', '2 y 2', '1 y 1'],
        answer: '2 y 1',
        explanation: 'COUNT(*) cuenta las 2 filas de Sur; COUNT(importe) ignora la fila con importe NULL y devuelve 1.'
      },
      {
        type: 'pick_query',
        goal: 'Total de ventas solo de importes >= 100, agrupado por tienda:',
        tables: [TBL_VENTAS],
        options: [
          'SELECT tienda, SUM(importe) FROM ventas WHERE importe >= 100 GROUP BY tienda;',
          'SELECT tienda, SUM(importe) FROM ventas GROUP BY tienda WHERE importe >= 100;',
          'SELECT tienda, SUM(importe) FROM ventas HAVING importe >= 100;'
        ],
        answerIndex: 0,
        explanation: 'WHERE siempre va ANTES de GROUP BY para filtrar las filas individuales antes de sumarlas.'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: contar cuántas tiendas distintas hay.',
        sql: 'SELECT COUNT(tienda) FROM ventas;',
        tables: [TBL_VENTAS],
        answer: 'wrong',
        explanation: 'COUNT(tienda) devuelve 4 (cuenta repetidos). Para tiendas distintas necesitas COUNT(DISTINCT tienda).'
      },
      {
        type: 'predict',
        question: '¿Qué devuelve SUM(importe) si todas las filas filtradas son NULL?',
        sql: 'SELECT SUM(importe) FROM ventas WHERE id = 4;',
        tables: [TBL_VENTAS],
        options: ['0', 'NULL', 'Da error'],
        answer: 'NULL',
        explanation: 'SUM() sobre un conjunto vacío o solo de NULLs devuelve NULL, no 0 (usa COALESCE para convertirlo a 0).'
      }
    ]
  },
  {
    id: 'join_phantom',
    name: 'El JOIN Fantasma',
    subtitle: 'INNER JOIN · LEFT JOIN · ON vs WHERE',
    icon: '🕸️',
    portrait: '../img/juegos/qf/chunli.jpg',
    color: '#38bdf8',
    introQuote: '«Un filtro mal colocado y tu LEFT JOIN se convierte en INNER JOIN...»',
    hitQuotes: ['¡AUCH! ¡MANTUVISTE LOS NULL DEL LEFT JOIN!', '¡SIN PRODUCTO CARTESIANO!', '¡BUEN ACOPLAMIENTO!'],
    tauntQuotes: ['¡TUS FILAS SE HAN MULTIPLICADO!', '¡CONVERTISTE EL LEFT JOIN EN INNER JOIN!', '¡FALTAN CLIENTES!'],
    rounds: [
      {
        type: 'predict',
        question: '¿Cuántas filas devuelve este INNER JOIN?',
        sql: 'SELECT c.nombre, p.id FROM clientes c INNER JOIN pedidos p ON c.id = p.cliente_id;',
        tables: [TBL_CLIENTES, TBL_PEDIDOS],
        options: ['2 filas', '3 filas', '4 filas'],
        answer: '3 filas',
        explanation: 'Eva aparece 2 veces (pedidos 101 y 102) y Luis 1 vez (103). Mara no tiene pedidos y desaparece.'
      },
      {
        type: 'predict',
        question: '¿Cuántas filas devuelve este LEFT JOIN?',
        sql: 'SELECT c.nombre, p.id FROM clientes c LEFT JOIN pedidos p ON c.id = p.cliente_id;',
        tables: [TBL_CLIENTES, TBL_PEDIDOS],
        options: ['3 filas', '4 filas', '6 filas'],
        answer: '4 filas',
        explanation: 'Las 3 filas coincidentes (Eva×2, Luis×1) más 1 fila para Mara con p.id = NULL.'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: TODOS los clientes y, si tienen, sus pedidos PAGADOS.',
        sql: "SELECT c.nombre, p.id FROM clientes c LEFT JOIN pedidos p ON c.id = p.cliente_id WHERE p.estado = 'PAGADO';",
        tables: [TBL_CLIENTES, TBL_PEDIDOS],
        answer: 'wrong',
        explanation: "¡Trampa clásica! Filtrar p.estado = 'PAGADO' en el WHERE elimina los NULL de Mara y convierte el LEFT JOIN en INNER JOIN. Debe ir en el ON."
      },
      {
        type: 'pick_query',
        goal: 'Clientes que NO han realizado ningún pedido:',
        tables: [TBL_CLIENTES, TBL_PEDIDOS],
        options: [
          'SELECT c.nombre FROM clientes c INNER JOIN pedidos p ON c.id = p.cliente_id WHERE p.id IS NULL;',
          'SELECT c.nombre FROM clientes c LEFT JOIN pedidos p ON c.id = p.cliente_id WHERE p.id IS NULL;',
          'SELECT c.nombre FROM clientes c LEFT JOIN pedidos p ON c.id != p.cliente_id;'
        ],
        answerIndex: 1,
        explanation: 'El patrón Anti-Join correcto es LEFT JOIN + WHERE p.id IS NULL (devuelve solo a Mara).'
      },
      {
        type: 'predict',
        question: '¿Cuántas filas produce un CROSS JOIN (o JOIN sin ON)?',
        sql: 'SELECT c.nombre, p.id FROM clientes c CROSS JOIN pedidos p;',
        tables: [TBL_CLIENTES, TBL_PEDIDOS],
        options: ['3 filas', '6 filas', '9 filas'],
        answer: '9 filas',
        explanation: 'Producto cartesiano: 3 clientes × 3 pedidos = 9 combinaciones.'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: mostrar el número de pedidos de TODOS los clientes (Mara debe salir con 0).',
        sql: 'SELECT c.nombre, COUNT(*) FROM clientes c LEFT JOIN pedidos p ON c.id = p.cliente_id GROUP BY c.nombre;',
        tables: [TBL_CLIENTES, TBL_PEDIDOS],
        answer: 'wrong',
        explanation: 'COUNT(*) cuenta la fila con NULL de Mara como 1 pedido. Debes usar COUNT(p.id) para obtener 0.'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: mostrar número de pedidos de todos los clientes (Mara con 0).',
        sql: 'SELECT c.nombre, COUNT(p.id) FROM clientes c LEFT JOIN pedidos p ON c.id = p.cliente_id GROUP BY c.nombre;',
        tables: [TBL_CLIENTES, TBL_PEDIDOS],
        answer: 'right',
        explanation: 'COUNT(p.id) ignora el NULL generado por el LEFT JOIN y devuelve 0 para Mara, 2 para Eva y 1 para Luis.'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: unir clientes con sus pedidos.',
        sql: 'SELECT id, nombre FROM clientes c INNER JOIN pedidos p ON c.id = p.cliente_id;',
        tables: [TBL_CLIENTES, TBL_PEDIDOS],
        answer: 'error',
        explanation: 'Ambiguous column name: id existe tanto en clientes como en pedidos; hay que especificar c.id o p.id.'
      }
    ]
  },
  {
    id: 'the_clone',
    name: 'El Clonador',
    subtitle: 'DISTINCT · UNION · UNION ALL · Duplicados',
    icon: '🧬',
    portrait: '../img/juegos/qf/blanka.jpg',
    color: '#10b981',
    introQuote: '«¿Cuántos clones quedaron en tu tabla? ¡Multiplícate o muere!»',
    hitQuotes: ['¡NO! ¡ELIMINASTE MIS CLONES!', '¡DISTINCT EN TODO EL BLANCO!', '¡DOMINAS UNION!'],
    tauntQuotes: ['¡FILAS DUPLICADAS POR TODAS PARTES!', '¡UNION Y UNION ALL NO SON LO MISMO!', '¡CONTASTE CLONES!'],
    rounds: [
      {
        type: 'predict',
        question: '¿Cuántas filas devuelve esta consulta?',
        sql: 'SELECT DISTINCT ciudad FROM equipos_a;',
        tables: [TBL_ETIQUETAS],
        options: ['2 filas', '3 filas', '4 filas'],
        answer: '3 filas',
        explanation: 'DISTINCT elimina la repetición de Sevilla: quedan Sevilla, Madrid y Cádiz (3 filas).'
      },
      {
        type: 'predict',
        question: '¿Cuántas filas devuelve UNION (sin ALL)?',
        sql: 'SELECT ciudad FROM equipos_a UNION SELECT ciudad FROM equipos_b;',
        tables: [TBL_ETIQUETAS, TBL_ETIQUETAS_B],
        options: ['4 filas', '5 filas', '6 filas'],
        answer: '4 filas',
        explanation: 'UNION elimina todos los duplicados entre ambas tablas: Sevilla, Madrid, Cádiz y Málaga (4 filas).'
      },
      {
        type: 'predict',
        question: '¿Cuántas filas devuelve UNION ALL?',
        sql: 'SELECT ciudad FROM equipos_a UNION ALL SELECT ciudad FROM equipos_b;',
        tables: [TBL_ETIQUETAS, TBL_ETIQUETAS_B],
        options: ['4 filas', '5 filas', '6 filas'],
        answer: '6 filas',
        explanation: 'UNION ALL concatena todas las filas sin eliminar duplicados (4 + 2 = 6) y además es más rápido.'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: unir ciudades de ambas tablas.',
        sql: 'SELECT ciudad, 1 FROM equipos_a UNION SELECT ciudad FROM equipos_b;',
        tables: [TBL_ETIQUETAS, TBL_ETIQUETAS_B],
        answer: 'error',
        explanation: 'UNION exige que todas las consultas SELECT tengan exactamente el mismo número de columnas.'
      },
      {
        type: 'predict',
        question: '¿Qué número devuelve esta consulta?',
        sql: 'SELECT COUNT(DISTINCT ciudad) FROM equipos_a;',
        tables: [TBL_ETIQUETAS],
        options: ['2', '3', '4'],
        answer: '3',
        explanation: 'COUNT(DISTINCT ciudad) cuenta los valores únicos no nulos: Sevilla, Madrid y Cádiz = 3.'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: ciudades que aparecen MÁS DE UNA VEZ en equipos_a.',
        sql: 'SELECT ciudad FROM equipos_a GROUP BY ciudad HAVING COUNT(*) > 1;',
        tables: [TBL_ETIQUETAS],
        answer: 'right',
        explanation: 'GROUP BY + HAVING COUNT(*) > 1 es la receta estándar para localizar duplicados (devuelve Sevilla).'
      },
      {
        type: 'pick_query',
        goal: 'Listar los nombres de clientes sin repetir que tengan algún pedido:',
        tables: [TBL_CLIENTES, TBL_PEDIDOS],
        options: [
          'SELECT c.nombre FROM clientes c INNER JOIN pedidos p ON c.id = p.cliente_id;',
          'SELECT DISTINCT c.nombre FROM clientes c INNER JOIN pedidos p ON c.id = p.cliente_id;',
          'SELECT UNIQUE ALL c.nombre FROM clientes c;'
        ],
        answerIndex: 1,
        explanation: 'Sin DISTINCT, Eva saldría dos veces porque tiene 2 pedidos. SELECT DISTINCT deduplica el resultado.'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: quitar duplicados solo de la primera columna.',
        sql: 'SELECT DISTINCT id, ciudad FROM equipos_a;',
        tables: [TBL_ETIQUETAS],
        answer: 'error',
        explanation: 'Primero, equipos_a no tiene columna id; además, DISTINCT siempre aplica a la combinación completa de todas las columnas del SELECT.'
      }
    ]
  },
  {
    id: 'cronos_sql',
    name: 'Cronos SQL',
    subtitle: 'Fechas · BETWEEN · LIKE · AND/OR',
    icon: '⏳',
    portrait: '../img/juegos/qf/dhalsim.jpg',
    color: '#ec4899',
    introQuote: '«Los límites del tiempo y los comodines confunden hasta a los veteranos...»',
    hitQuotes: ['¡EXACTO AL MILISEGUNDO!', '¡CONOCES LOS COMODINES!', '¡MIS PARÉNTESIS ROTOS!'],
    tauntQuotes: ['¡BETWEEN ES INCLUSIVO!', '¡EL GUION BAJO _ ES UN COMODÍN!', '¡AND SE EVALÚA ANTES QUE OR!'],
    rounds: [
      {
        type: 'predict',
        question: '¿Cuántas filas devuelve este BETWEEN?',
        sql: 'SELECT titulo FROM eventos WHERE precio BETWEEN 10 AND 30;',
        tables: [TBL_EVENTOS],
        options: ['1 fila', '2 filas', '3 filas'],
        answer: '3 filas',
        explanation: 'BETWEEN es INCLUSIVO en ambos extremos (10 <= precio <= 30), así que devuelve 10, 20 y 30.'
      },
      {
        type: 'predict',
        question: '¿Cuántas filas devuelve este LIKE?',
        sql: "SELECT titulo FROM eventos WHERE titulo LIKE 'SQL_101';",
        tables: [TBL_EVENTOS],
        options: ['1 fila', '2 filas', '0 filas'],
        answer: '2 filas',
        explanation: '¡Trampa clásica! En LIKE, el guion bajo "_" es un comodín que coincide con CUALQUIER carácter (empareja SQL_101 y SQLX101).'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: eventos de marzo de 2025.',
        sql: "SELECT titulo FROM eventos WHERE fecha BETWEEN '2025-03-01' AND '2025-03-31';",
        tables: [TBL_EVENTOS],
        answer: 'right',
        explanation: 'Con fechas en formato ISO (YYYY-MM-DD) sin horas, BETWEEN incluye del 1 al 31 de marzo (devuelve 3 eventos).'
      },
      {
        type: 'predict',
        question: '¿Cuántas filas devuelve esta consulta SIN paréntesis?',
        sql: "SELECT titulo FROM eventos WHERE precio = 10 OR precio = 20 AND titulo = 'NoSQL';",
        tables: [TBL_EVENTOS],
        options: ['0 filas', '1 fila', '2 filas'],
        answer: '1 fila',
        explanation: "AND tiene prioridad sobre OR: se evalúa precio = 10 OR (precio = 20 AND titulo = 'NoSQL'). Solo cumple SQL_101."
      },
      {
        type: 'pick_query',
        goal: 'Eventos cuyo título contenga "SQL" en cualquier posición:',
        tables: [TBL_EVENTOS],
        options: [
          "SELECT titulo FROM eventos WHERE titulo = '%SQL%';",
          "SELECT titulo FROM eventos WHERE titulo LIKE '%SQL%';",
          "SELECT titulo FROM eventos WHERE titulo LIKE '*SQL*';"
        ],
        answerIndex: 1,
        explanation: 'El operador de patrones en SQL es LIKE y el comodín de 0 o más caracteres es % (no * ni =).'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: eventos con precio entre 10 y 30.',
        sql: 'SELECT titulo FROM eventos WHERE precio BETWEEN 30 AND 10;',
        tables: [TBL_EVENTOS],
        answer: 'wrong',
        explanation: 'BETWEEN exige primero el límite inferior y luego el superior: BETWEEN 30 AND 10 equivale a >= 30 AND <= 10 (0 filas).'
      },
      {
        type: 'predict',
        question: '¿Cuántos eventos empiezan por "SQL" con LIKE "SQL%"?',
        sql: "SELECT titulo FROM eventos WHERE titulo LIKE 'SQL%';",
        tables: [TBL_EVENTOS],
        options: ['2 filas', '3 filas', '1 fila'],
        answer: '2 filas',
        explanation: "'SQL%' exige que el texto empiece por SQL: coincide con SQL_101 y SQLX101, pero no con NoSQL."
      },
      {
        type: 'verdict',
        goal: 'Objetivo: eventos ordenados por precio de mayor a menor.',
        sql: 'SELECT titulo, precio FROM eventos ORDER BY precio DESC;',
        tables: [TBL_EVENTOS],
        answer: 'right',
        explanation: 'ORDER BY precio DESC ordena correctamente de 50 a 10.'
      }
    ]
  },
  {
    id: 'subquery_master',
    name: 'Maestro Subconsulta',
    subtitle: 'Subconsultas · IN · EXISTS · Alias',
    icon: '🧠',
    portrait: '../img/juegos/qf/ryu.jpg',
    color: '#ef4444',
    introQuote: '«Un SELECT dentro de otro SELECT... ¿sabrás salir del laberinto?»',
    hitQuotes: ['¡IMPOSIBLE! ¡DESENREDASTE MI SUBCONSULTA!', '¡ERES UN ARQUITECTO SQL!', '¡GOLPE ESCALAR!'],
    tauntQuotes: ['¡TU SUBCONSULTA DEVUELVE VARIAS FILAS!', '¡EL ALIAS NO EXISTE EN WHERE!', '¡PERDIDO EN EL LABERINTO!'],
    rounds: [
      {
        type: 'verdict',
        goal: 'Objetivo: empleados con salario igual al de algún compañero de RRHH.',
        sql: "SELECT nombre FROM empleados WHERE salario = (SELECT salario FROM empleados WHERE depto = 'RRHH');",
        tables: [TBL_EMPLEADOS],
        answer: 'error',
        explanation: 'La subconsulta devuelve 2 filas (Nadia y Leo), pero el operador "=" solo admite 1 fila escalar. Debes usar IN.'
      },
      {
        type: 'predict',
        question: '¿Cuántos empleados ganan MÁS que el salario medio de toda la empresa?',
        sql: 'SELECT nombre FROM empleados WHERE salario > (SELECT AVG(salario) FROM empleados);',
        tables: [TBL_EMPLEADOS],
        options: ['1 fila', '2 filas', '3 filas'],
        answer: '1 fila',
        explanation: 'La media es (2000+3000+2200+2200)/4 = 2350. Solo Sara (3000) supera la media.'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: usar un alias calculado en el WHERE.',
        sql: 'SELECT nombre, salario * 12 AS anual FROM empleados WHERE anual > 25000;',
        tables: [TBL_EMPLEADOS],
        answer: 'error',
        explanation: 'WHERE se evalúa ANTES que SELECT, por lo que el alias "anual" todavía no existe en WHERE. Hay que repetir salario * 12.'
      },
      {
        type: 'pick_query',
        goal: 'Empleado(s) que cobran el salario máximo de toda la tabla:',
        tables: [TBL_EMPLEADOS],
        options: [
          'SELECT nombre FROM empleados WHERE salario = MAX(salario);',
          'SELECT nombre FROM empleados WHERE salario = (SELECT MAX(salario) FROM empleados);',
          'SELECT nombre, MAX(salario) FROM empleados WHERE salario > 0;'
        ],
        answerIndex: 1,
        explanation: 'No puedes poner MAX(salario) directo en WHERE; necesitas una subconsulta escalar: salario = (SELECT MAX(salario) FROM empleados).'
      },
      {
        type: 'predict',
        question: '¿Qué devuelve EXISTS cuando la subconsulta encuentra al menos 1 fila?',
        sql: "SELECT nombre FROM empleados WHERE EXISTS (SELECT 1 FROM empleados WHERE depto = 'IT');",
        tables: [TBL_EMPLEADOS],
        options: ['0 filas', '2 filas', '4 filas'],
        answer: '4 filas',
        explanation: 'Como la subconsulta NO está correlacionada y devuelve filas, EXISTS es TRUE para TODOS los empleados (salen los 4).'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: empleados con salario mayor que TODOS los de RRHH.',
        sql: "SELECT nombre FROM empleados WHERE salario > (SELECT MAX(salario) FROM empleados WHERE depto = 'RRHH');",
        tables: [TBL_EMPLEADOS],
        answer: 'right',
        explanation: 'Superar el MAX() de RRHH (2200) equivale a > ALL (...) y funciona en todos los motores SQL (devuelve Sara).'
      },
      {
        type: 'predict',
        question: '¿Quién aparece al usar WHERE salario IN (2000, 3000)?',
        sql: 'SELECT nombre FROM empleados WHERE salario IN (2000, 3000);',
        tables: [TBL_EMPLEADOS],
        options: ['Raúl y Sara', 'Solo Sara', 'Nadia y Leo'],
        answer: 'Raúl y Sara',
        explanation: 'IN comprueba pertenencia exacta a la lista: Raúl (2000) y Sara (3000).'
      },
      {
        type: 'verdict',
        goal: 'Objetivo: ordenar usando un alias creado en SELECT.',
        sql: 'SELECT nombre, salario * 12 AS anual FROM empleados ORDER BY anual DESC;',
        tables: [TBL_EMPLEADOS],
        answer: 'right',
        explanation: 'A diferencia de WHERE, ORDER BY se ejecuta DESPUÉS de SELECT, por lo que SÍ reconoce el alias "anual".'
      }
    ]
  }
];

/**
 * Escenario pixel-art 16-bit estilo Street Fighter (Dojo / Puerto) en SVG crispEdges,
 * adaptado a modo oscuro (atardecer neón) y modo claro (día SNES).
 */
export function buildPixelStreetFighterStageSvg(isLight = false) {
  const sky1   = isLight ? '#38bdf8' : '#1e1b4b';
  const sky2   = isLight ? '#7dd3fc' : '#4c1d95';
  const sky3   = isLight ? '#bae6fd' : '#9d174d';
  const sky4   = isLight ? '#fef08a' : '#ea580c';
  const sun    = isLight ? '#fde047' : '#fb923c';
  const bld1   = isLight ? '#475569' : '#0f172a';
  const bld2   = isLight ? '#334155' : '#1e1b4b';
  const roof   = isLight ? '#b91c1c' : '#7f1d1d';
  const floor1 = isLight ? '#d97706' : '#451a03';
  const floor2 = isLight ? '#b45309' : '#291002';
  const line   = isLight ? '#92400e' : '#78350f';
  const neon   = isLight ? '#fef08a' : '#38bdf8';

  return `
    <svg class="qf-stage-svg" viewBox="0 0 160 56" preserveAspectRatio="none" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="0" y="0"  width="160" height="10" fill="${sky1}"/>
      <rect x="0" y="10" width="160" height="10" fill="${sky2}"/>
      <rect x="0" y="20" width="160" height="8"  fill="${sky3}"/>
      <rect x="0" y="28" width="160" height="8"  fill="${sky4}"/>

      <rect x="72" y="12" width="16" height="14" fill="${sun}"/>
      <rect x="70" y="14" width="20" height="10" fill="${sun}"/>
      <rect x="74" y="10" width="12" height="18" fill="${sun}"/>

      <rect x="16" y="7" width="18" height="3" fill="#ffffff" opacity="0.6"/>
      <rect x="20" y="5" width="10" height="2" fill="#ffffff" opacity="0.6"/>
      <rect x="118" y="9" width="22" height="3" fill="#ffffff" opacity="0.5"/>
      <rect x="124" y="7" width="10" height="2" fill="#ffffff" opacity="0.5"/>

      <rect x="2"  y="24" width="32" height="14" fill="${bld2}"/>
      <rect x="0"  y="21" width="36" height="3"  fill="${roof}"/>
      <rect x="5"  y="18" width="26" height="3"  fill="${roof}"/>
      <rect x="10" y="16" width="16" height="2"  fill="${roof}"/>
      <rect x="8"  y="27" width="6"  height="6"  fill="${neon}" opacity="0.8"/>
      <rect x="20" y="27" width="6"  height="6"  fill="${neon}" opacity="0.8"/>

      <rect x="124" y="22" width="34" height="16" fill="${bld1}"/>
      <rect x="120" y="19" width="40" height="3"  fill="${roof}"/>
      <rect x="128" y="16" width="26" height="3"  fill="${roof}"/>
      <rect x="130" y="25" width="5"  height="5"  fill="#facc15" opacity="0.85"/>
      <rect x="142" y="25" width="5"  height="5"  fill="#facc15" opacity="0.85"/>

      <rect x="0" y="34" width="160" height="2" fill="${line}"/>
      <rect x="0" y="36" width="160" height="3" fill="${bld1}"/>
      <rect x="44" y="31" width="4" height="5" fill="#dc2626"/>
      <rect x="112" y="31" width="4" height="5" fill="#dc2626"/>
      <rect x="45" y="32" width="2" height="3" fill="#fef08a"/>
      <rect x="113" y="32" width="2" height="3" fill="#fef08a"/>

      <rect x="0" y="39" width="160" height="17" fill="${floor1}"/>
      <rect x="0" y="43" width="160" height="1"  fill="${line}"/>
      <rect x="0" y="48" width="160" height="1"  fill="${line}"/>
      <rect x="0" y="53" width="160" height="3"  fill="${floor2}"/>
      <rect x="20"  y="39" width="2" height="17" fill="${floor2}"/>
      <rect x="45"  y="39" width="2" height="17" fill="${floor2}"/>
      <rect x="79"  y="39" width="2" height="17" fill="${floor2}"/>
      <rect x="113" y="39" width="2" height="17" fill="${floor2}"/>
      <rect x="138" y="39" width="2" height="17" fill="${floor2}"/>
    </svg>
  `;
}
