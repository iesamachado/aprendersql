const EJERCICIOS_DB = { arepazo: 'arepazo', nba: 'nba', futbol: 'futbol', refugio: 'refugio', heroes: 'heroes', hogwarts: 'hogwarts', arkham: 'arkham', dnd: 'dnd', mmorpg: 'mmorpg', dungeon: 'dungeon', baloncesto: 'baloncesto', cosmere: 'cosmere' };
const BLOQUES = [
  // --- TEORÍA (Módulo 0372) ---
  { id: 101, tipo: "teoria", nombre: "Tema 1: Sistemas de almacenamiento", modulo: "0372", curso: "1º ASIR", ra: "1", implementado: true, desc: "Sistemas lógicos de almacenamiento, tipos de bases de datos, SGBD." },
  { 
    id: 109, tipo: "tarea", nombre: "Tema 1: Tarea - Investigación SGBD", modulo: "0372", curso: "1º ASIR", ra: "1", implementado: true, temaRef: 101,
    desc: "Investiga un sistema gestor de base de datos relacional. Haz una presentación y preséntala en clase durante 5 minutos.<br><br><b>Debes tener en cuenta:</b><br>- No explicar uno de los 5 SGBD más conocidos (MariaDB, MySQL, Oracle, PostgreSQL, Microsoft SQL Server).<br>- Explica en qué se diferencia tu SGBD con alguno de los 5 más conocidos.<br>- Explica de dónde viene, algo de su historia, de sus desarrolladores...<br>- Explica para qué suele usarse, cuáles son sus características.<br>- Explica su plan de precios. ¿Cuánto vale?<br>- ¿Es software libre? ¿Qué licencia tiene?<br>- Si encuentras alguna anécdota, cuéntala.<br>- La presentación en clase debe durar 5 minutos. No 2, ni 10. Haced la presentación y calculad cuánto tardáis en exponerla.<br><br><b>Entregar:</b><br>Presentación en formato PDF que se llame <code>Tarea1_NombreSistemaGestor.pdf</code>.<br>El trabajo se realiza por parejas, excepcionalmente entre 3. TODOS los miembros del grupo deben entregar el PDF.",
    rubricaDocente: [
      {
        bloque: "Parte A: Presentación PDF (7,0 pts)",
        codigo: "C1",
        criterio: "Selección del SGBD y adecuación al enunciado",
        maxPts: 0.5,
        orientacion: "Excluye expresamente MariaDB, MySQL, Oracle, PostgreSQL y Microsoft SQL Server.",
        niveles: [
          { nombre: "Mal", pts: 0.0, desc: "Elige uno de los 5 grandes prohibidos (MariaDB, MySQL, Oracle, PostgreSQL, MS SQL Server) o tecnología no relacional / sin soporte SQL." },
          { nombre: "Regular", pts: 0.15, desc: "Selecciona un motor no estrictamente relacional sin justificar su encuadre o adecuación." },
          { nombre: "Bien", pts: 0.35, desc: "SGBD relacional o NewSQL fuera de los 5 grandes, con justificación válida." },
          { nombre: "Muy bien", pts: 0.5, desc: "SGBD relacional/SQL de indudable pertinencia, plenamente fuera del Top 5 y bien justificado." }
        ]
      },
      {
        bloque: "Parte A: Presentación PDF (7,0 pts)",
        codigo: "C2",
        criterio: "Diferenciación técnica con los SGBD Top 5",
        maxPts: 1.0,
        orientacion: "Explica en qué se diferencia tu SGBD con alguno de los 5 más conocidos.",
        niveles: [
          { nombre: "Mal", pts: 0.2, desc: "No compara con ninguno de los 5 grandes o deja frases truncadas/incompletas." },
          { nombre: "Regular", pts: 0.5, desc: "Comparativa con errores conceptuales severos (ej. Microsoft Store por Azure) o generalidades sin nombrar a ningún Top 5." },
          { nombre: "Bien", pts: 0.75, desc: "Compara con al menos uno de los 5 grandes identificando ventajas y diferencias técnicas en puntos esquemáticos." },
          { nombre: "Muy bien", pts: 1.0, desc: "Comparativa técnica sólida y clara frente a uno o varios del Top 5 (arquitectura, almacenamiento, streaming vs batch, concurrencia o tablas comparativas)." }
        ]
      },
      {
        bloque: "Parte A: Presentación PDF (7,0 pts)",
        codigo: "C3",
        criterio: "Historia, origen y desarrolladores/empresa",
        maxPts: 1.0,
        orientacion: "Explica de dónde viene, algo de su historia, creadores o empresa que lo mantiene.",
        niveles: [
          { nombre: "Mal", pts: 0.2, desc: "No aporta contexto histórico ni referencias a los creadores o empresa." },
          { nombre: "Regular", pts: 0.5, desc: "Datos históricos incompletos u omisión de las empresas/creadores principales." },
          { nombre: "Bien", pts: 0.75, desc: "Resume adecuadamente en viñetas el año de creación, origen y creadores o empresa impulsora." },
          { nombre: "Muy bien", pts: 1.0, desc: "Historia sintetizada con precisión: año, fundadores/desarrolladores originales, empresa impulsora, hitos y contexto de surgimiento." }
        ]
      },
      {
        bloque: "Parte A: Presentación PDF (7,0 pts)",
        codigo: "C4",
        criterio: "Casos de uso y características principales",
        maxPts: 1.25,
        orientacion: "Explica para qué suele usarse y cuáles son sus características técnicas clave.",
        niveles: [
          { nombre: "Mal", pts: 0.25, desc: "No explica para qué sirve, diapositivas totalmente en blanco o solo generalidades vacías." },
          { nombre: "Regular", pts: 0.6, desc: "Enuncia características mínimas de forma incompleta o sin identificar escenarios reales." },
          { nombre: "Bien", pts: 0.95, desc: "Sintetiza de forma clara en viñetas las características técnicas clave y los escenarios de uso habituales." },
          { nombre: "Muy bien", pts: 1.25, desc: "Presentación esquemática impecable de características arquitectónicas y casos de uso prácticos (con ejemplos reales de sectores, aplicaciones o empresas usuarias)." }
        ]
      },
      {
        bloque: "Parte A: Presentación PDF (7,0 pts)",
        codigo: "C5",
        criterio: "Plan de precios y modelo económico (\"¿Cuánto vale?\")",
        maxPts: 0.75,
        orientacion: "Explica su plan de precios. ¿Cuánto vale?",
        niveles: [
          { nombre: "Mal", pts: 0.0, desc: "Omite totalmente el plan de precios y la pregunta \"¿cuánto vale?\"." },
          { nombre: "Regular", pts: 0.25, desc: "Se limita a indicar \"es de pago\" o \"según tamaño\" sin detallar modalidades ni tiers." },
          { nombre: "Bien", pts: 0.5, desc: "Sintetiza los tipos de planes (Community gratis, Cloud, Enterprise) y su modelo de coste (por nodo, por uso o bajo cotización)." },
          { nombre: "Muy bien", pts: 0.75, desc: "Detalla con precisión el modelo económico: gratuidad comunitaria/open-source, costes por núcleo/vCPU o tarifas de consumo en la nube con rangos y cifras reales contrastables." }
        ]
      },
      {
        bloque: "Parte A: Presentación PDF (7,0 pts)",
        codigo: "C6",
        criterio: "Tipo de software y Licencia (Open Source / Privativo)",
        maxPts: 0.75,
        orientacion: "¿Es software libre? ¿Qué licencia tiene?",
        niveles: [
          { nombre: "Mal", pts: 0.0, desc: "No aborda la naturaleza del software ni menciona la licencia." },
          { nombre: "Regular", pts: 0.25, desc: "Cita genéricamente \"es libre\" o \"es privado\" sin especificar la licencia concreta." },
          { nombre: "Bien", pts: 0.5, desc: "Identifica el tipo de software y menciona la licencia correspondiente (GPL, MIT, Apache 2.0, comercial propietaria)." },
          { nombre: "Muy bien", pts: 0.75, desc: "Identifica con exactitud la licencia oficial, sus implicaciones y si coexisten licencias duales u open-core." }
        ]
      },
      {
        bloque: "Parte A: Presentación PDF (7,0 pts)",
        codigo: "C7",
        criterio: "Anécdota o curiosidad histórica/técnica",
        maxPts: 0.75,
        orientacion: "Si encuentras alguna anécdota, cuéntala.",
        niveles: [
          { nombre: "Mal", pts: 0.0, desc: "No incluye ninguna anécdota, curiosidad ni dato singular." },
          { nombre: "Regular", pts: 0.25, desc: "Cita un dato menor sin trasfondo o menciona una disputa solo en la bibliografía sin narrarla." },
          { nombre: "Bien", pts: 0.5, desc: "Aporta una curiosidad o dato técnico singular verídico y de interés." },
          { nombre: "Muy bien", pts: 0.75, desc: "Anécdota histórica o técnica contrastada, fascinante y bien sintetizada (origen de nombres, disputas de marcas, reescrituras de código o hitos de la industria)." }
        ]
      },
      {
        bloque: "Parte A: Presentación PDF (7,0 pts)",
        codigo: "C8",
        criterio: "Calidad formal, diseño esquemático y entrega",
        maxPts: 1.0,
        orientacion: "Presentación concebida para 5 minutos: esquemática, con poco texto, en PDF, y entrega de los miembros.",
        niveles: [
          { nombre: "Mal", pts: 0.25, desc: "Formato incorrecto (no PDF), diapositivas descuidadas o no entregado por miembros del equipo." },
          { nombre: "Regular", pts: 0.5, desc: "Entregado en PDF pero con fallos serios de maquetación (textos cortados, diapositivas vacías o desmaquetadas) o exceso de diapositivas repetidas." },
          { nombre: "Bien", pts: 0.75, desc: "Buena presentación esquemática en PDF, con viñetas ágiles y poco texto, concebida adecuadamente para soporte oral." },
          { nombre: "Muy bien", pts: 1.0, desc: "Presentación de diseño sobresaliente para apoyo oral (muy visual, jerarquía limpia, síntesis perfecta para 5 min) y entrega en PDF por los integrantes." }
        ]
      },
      {
        bloque: "Parte B: Exposición Oral (3,0 pts)",
        codigo: "C9",
        criterio: "Control y ajuste estricto del tiempo (5 minutos)",
        maxPts: 1.0,
        orientacion: "La presentación en clase debe durar 5 minutos. No 2, ni 10. Haced la presentación y calculad cuánto tardáis en exponerla.",
        niveles: [
          { nombre: "Mal", pts: 0.2, desc: "Menos de 3 minutos o más de 7 minutos (\"no 2, ni 10\")." },
          { nombre: "Regular", pts: 0.5, desc: "Duración entre 3:00 y 3:59 min, o entre 6:01 y 7:00 min." },
          { nombre: "Bien", pts: 0.75, desc: "Duración entre 4:00 y 4:29 min, o entre 5:31 y 6:00 min." },
          { nombre: "Muy bien", pts: 1.0, desc: "Ajuste impecable al tiempo marcado: entre 4:30 y 5:30 minutos, con cierre ordenado." }
        ]
      },
      {
        bloque: "Parte B: Exposición Oral (3,0 pts)",
        codigo: "C10",
        criterio: "Claridad expositiva, soltura y comunicación",
        maxPts: 1.0,
        orientacion: "Capacidad de comunicación oral, lenguaje técnico y soltura expositiva.",
        niveles: [
          { nombre: "Mal", pts: 0.2, desc: "Lectura continua de las diapositivas, tono monótono, titubeos constantes o lenguaje inadecuado." },
          { nombre: "Regular", pts: 0.5, desc: "Exposición dependiente de las notas, lenguaje técnico impreciso." },
          { nombre: "Bien", pts: 0.75, desc: "Exposición fluida, explica con sus propias palabras apoyándose en las viñetas esquemáticas." },
          { nombre: "Muy bien", pts: 1.0, desc: "Comunicación excelente, gran soltura, tono divulgativo y profesional, contacto visual y dominio del ritmo." }
        ]
      },
      {
        bloque: "Parte B: Exposición Oral (3,0 pts)",
        codigo: "C11",
        criterio: "Dominio técnico y respuesta a preguntas",
        maxPts: 1.0,
        orientacion: "Dominio real del tema, coordinación de equipo y solvencia ante preguntas de control del profesor.",
        niveles: [
          { nombre: "Mal", pts: 0.2, desc: "Incapaz de responder a las preguntas del docente; evidencia falta de comprensión de lo expuesto." },
          { nombre: "Regular", pts: 0.5, desc: "Respuestas dubitativas o evasivas." },
          { nombre: "Bien", pts: 0.75, desc: "Responde adecuadamente a las preguntas del profesor demostrando comprensión de los conceptos." },
          { nombre: "Muy bien", pts: 1.0, desc: "Seguridad técnica total, respuestas precisas y razonadas, demostrando asimilación profunda del SGBD investigado." }
        ]
      }
    ]
  },
  { id: 102, tipo: "teoria", nombre: "Tema 2.1: Diagramas E-R", modulo: "0372", curso: "1º ASIR", ra: "2", implementado: true, desc: "Conceptos, atributos, relaciones y ejemplos de Diagramas Entidad-Relación." },
  { id: 107, tipo: "teoria", nombre: "Tema 2.2: Diseño Lógico de Tablas", modulo: "0372", curso: "1º ASIR", ra: "2", implementado: true, desc: "Transformación a modelo relacional y Normalización." },
  { id: 108, tipo: "teoria", nombre: "Tema 2.3: Enunciados de Ejercicios", modulo: "0372", curso: "1º ASIR", ra: "2", implementado: true, desc: "Batería de ejercicios oficiales para practicar E-R y Tablas." },
  { id: 103, tipo: "teoria", nombre: "Tema 3: Modelo físico (DDL)", modulo: "0372", curso: "1º ASIR", ra: "3", implementado: true, desc: "Creación de tablas, restricciones, tipos de datos." },
  { id: 104, tipo: "teoria", nombre: "Tema 4: Consultas (DML SELECT)", modulo: "0372", curso: "1º ASIR", ra: "4", implementado: true, desc: "SELECT simple, WHERE, JOINs, Subconsultas." },
  { id: 105, tipo: "teoria", nombre: "Tema 5.1: Modificando datos (DML)", modulo: "0372", curso: "1º ASIR", ra: "5", implementado: true, desc: "INSERT, UPDATE, DELETE, Transacciones." },
  { id: 106, tipo: "teoria", nombre: "Tema 5.2: Procedimientos y Funciones", modulo: "0372", curso: "1º ASIR", ra: "5", implementado: true, desc: "Programación de scripts y guiones." },
  { id: 113, tipo: "teoria", nombre: "Tema 6: Aseguramiento de la Información", modulo: "0372", curso: "1º ASIR", ra: "6", implementado: true, desc: "Copias de seguridad (mysqldump), restauración, importación/exportación CSV, ficheros de log y transferencia entre SGBD." },
  {
    id: 117, tipo: "tarea", nombre: "Tema 6: Tarea - Backup, Restauración y Exportación", modulo: "0372", curso: "1º ASIR", ra: "6", implementado: true, temaRef: 113,
    desc: "Demuestra que dominas el aseguramiento de datos en MariaDB. La tarea tiene tres partes: (1) Realiza un backup completo de la BD 'arepazo' con mysqldump e incluye el fichero .sql generado. (2) Restaura ese backup en una nueva BD llamada 'arepazo_bak' y adjunta una captura de pantalla con SHOW TABLES que confirme la restauración. (3) Exporta a CSV los 10 pedidos de mayor importe usando SELECT INTO OUTFILE o DBeaver, e incluye el fichero resultante.",
    rubricaDocente: [
      "Backup (3 pts): El fichero .sql es válido, incluye tanto DDL como datos (INSERT), y el nombre lleva la fecha.",
      "Restauración (3 pts): Captura de SHOW TABLES que confirma que todas las tablas existen en la BD 'arepazo_bak' con datos correctos.",
      "Exportación CSV (2 pts): El CSV contiene exactamente los 10 pedidos de mayor importe con las columnas correctas.",
      "Calidad técnica (2 pts): Uso correcto de opciones --single-transaction en mysqldump y manejo adecuado de comillas y separadores en el CSV."
    ]
  },

  // --- TAREAS OFFLINE (Módulo 0372) ---
  { 
    id: 110, tipo: "tarea", nombre: "Tema 2: Tarea - 3 Diagramas E-R", modulo: "0372", curso: "1º ASIR", ra: "2", implementado: true, 
    desc: "Selecciona 3 de los 9 enunciados finales del tema. Extrae las entidades, atributos y relaciones (con cardinalidades). Dibuja los Diagramas E-R (en draw.io o similar) y entrégalos en un único documento PDF.",
    rubricaDocente: [
      {
        bloque: "Ejercicio 1 (3,33 pts)",
        codigo: "E1.1",
        criterio: "Entidades y Atributos",
        maxPts: 1.0,
        orientacion: "Identifica las entidades del enunciado, atributos requeridos y subraya la clave primaria (PK).",
        niveles: [
          { nombre: "Mal", pts: 0.20, desc: "Entidades confusas, faltan atributos esenciales o no define clave primaria." },
          { nombre: "Regular", pts: 0.60, desc: "Identifica entidades pero faltan atributos secundarios o la clave primaria elegida es dudosa/incompleta." },
          { nombre: "Bien", pts: 1.00, desc: "Entidades y atributos identificados correctamente, con clave primaria adecuada y subrayada." }
        ]
      },
      {
        bloque: "Ejercicio 1 (3,33 pts)",
        codigo: "E1.2",
        criterio: "Relaciones semánticas",
        maxPts: 1.0,
        orientacion: "Representa las asociaciones entre entidades mediante rombos con verbos claros en minúscula.",
        niveles: [
          { nombre: "Mal", pts: 0.20, desc: "Faltan relaciones clave, conecta entidades sin rombo o usa nombres incorrectos." },
          { nombre: "Regular", pts: 0.60, desc: "Relaciones presentes pero algunas mal orientadas o verbos poco descriptivos." },
          { nombre: "Bien", pts: 1.00, desc: "Todas las relaciones identificadas correctamente con rombos y verbos significativos." }
        ]
      },
      {
        bloque: "Ejercicio 1 (3,33 pts)",
        codigo: "E1.3",
        criterio: "Cardinalidades y Participación",
        maxPts: 1.33,
        orientacion: "Determina las cardinalidades máximas (1:1, 1:N, N:M) y la participación (mínimas 0 ó 1).",
        niveles: [
          { nombre: "Mal", pts: 0.30, desc: "Cardinalidades erróneas o invertidas en la mayoría de relaciones." },
          { nombre: "Regular", pts: 0.80, desc: "Cardinalidades máximas correctas pero fallos en cardinalidades mínimas/participación." },
          { nombre: "Bien", pts: 1.33, desc: "Lógica de cardinalidades impecable (1:1, 1:N, N:M) y participación coherente con el enunciado." }
        ]
      },
      {
        bloque: "Ejercicio 2 (3,33 pts)",
        codigo: "E2.1",
        criterio: "Entidades y Atributos",
        maxPts: 1.0,
        orientacion: "Identifica las entidades del enunciado, atributos requeridos y subraya la clave primaria (PK).",
        niveles: [
          { nombre: "Mal", pts: 0.20, desc: "Entidades confusas, faltan atributos esenciales o no define clave primaria." },
          { nombre: "Regular", pts: 0.60, desc: "Identifica entidades pero faltan atributos secundarios o la clave primaria elegida es dudosa/incompleta." },
          { nombre: "Bien", pts: 1.00, desc: "Entidades y atributos identificados correctamente, con clave primaria adecuada y subrayada." }
        ]
      },
      {
        bloque: "Ejercicio 2 (3,33 pts)",
        codigo: "E2.2",
        criterio: "Relaciones semánticas",
        maxPts: 1.0,
        orientacion: "Representa las asociaciones entre entidades mediante rombos con verbos claros en minúscula.",
        niveles: [
          { nombre: "Mal", pts: 0.20, desc: "Faltan relaciones clave, conecta entidades sin rombo o usa nombres incorrectos." },
          { nombre: "Regular", pts: 0.60, desc: "Relaciones presentes pero algunas mal orientadas o verbos poco descriptivos." },
          { nombre: "Bien", pts: 1.00, desc: "Todas las relaciones identificadas correctamente con rombos y verbos significativos." }
        ]
      },
      {
        bloque: "Ejercicio 2 (3,33 pts)",
        codigo: "E2.3",
        criterio: "Cardinalidades y Participación",
        maxPts: 1.33,
        orientacion: "Determina las cardinalidades máximas (1:1, 1:N, N:M) y la participación (mínimas 0 ó 1).",
        niveles: [
          { nombre: "Mal", pts: 0.30, desc: "Cardinalidades erróneas o invertidas en la mayoría de relaciones." },
          { nombre: "Regular", pts: 0.80, desc: "Cardinalidades máximas correctas pero fallos en cardinalidades mínimas/participación." },
          { nombre: "Bien", pts: 1.33, desc: "Lógica de cardinalidades impecable (1:1, 1:N, N:M) y participación coherente con el enunciado." }
        ]
      },
      {
        bloque: "Ejercicio 3 (3,34 pts)",
        codigo: "E3.1",
        criterio: "Entidades y Atributos",
        maxPts: 1.0,
        orientacion: "Identifica las entidades del enunciado, atributos requeridos y subraya la clave primaria (PK).",
        niveles: [
          { nombre: "Mal", pts: 0.20, desc: "Entidades confusas, faltan atributos esenciales o no define clave primaria." },
          { nombre: "Regular", pts: 0.60, desc: "Identifica entidades pero faltan atributos secundarios o la clave primaria elegida es dudosa/incompleta." },
          { nombre: "Bien", pts: 1.00, desc: "Entidades y atributos identificados correctamente, con clave primaria adecuada y subrayada." }
        ]
      },
      {
        bloque: "Ejercicio 3 (3,34 pts)",
        codigo: "E3.2",
        criterio: "Relaciones semánticas",
        maxPts: 1.0,
        orientacion: "Representa las asociaciones entre entidades mediante rombos con verbos claros en minúscula.",
        niveles: [
          { nombre: "Mal", pts: 0.20, desc: "Faltan relaciones clave, conecta entidades sin rombo o usa nombres incorrectos." },
          { nombre: "Regular", pts: 0.60, desc: "Relaciones presentes pero algunas mal orientadas o verbos poco descriptivos." },
          { nombre: "Bien", pts: 1.00, desc: "Todas las relaciones identificadas correctamente con rombos y verbos significativos." }
        ]
      },
      {
        bloque: "Ejercicio 3 (3,34 pts)",
        codigo: "E3.3",
        criterio: "Cardinalidades y Participación",
        maxPts: 1.34,
        orientacion: "Determina las cardinalidades máximas (1:1, 1:N, N:M) y la participación (mínimas 0 ó 1).",
        niveles: [
          { nombre: "Mal", pts: 0.30, desc: "Cardinalidades erróneas o invertidas en la mayoría de relaciones." },
          { nombre: "Regular", pts: 0.80, desc: "Cardinalidades máximas correctas pero fallos en cardinalidades mínimas/participación." },
          { nombre: "Bien", pts: 1.34, desc: "Lógica de cardinalidades impecable (1:1, 1:N, N:M) y participación coherente con el enunciado." }
        ]
      }
    ]
  },
  { 
    id: 114, tipo: "tarea", nombre: "Tema 5: Proyecto Final Integrado", modulo: "0372", curso: "1º ASIR", ra: "2,3,4,5", implementado: true, temaRef: 105,
    desc: "Elaborar un proyecto completo de Base de Datos. El proyecto incluye: diseño del diagrama E-R, modelo lógico relacional, sentencias DDL (CREATE TABLES), DML para inserción de datos de prueba y un conjunto de 10 consultas SQL complejas resueltas.",
    rubricaDocente: [
      "Diseño Conceptual y Lógico (RA 2) (3 pts): Corrección del diagrama E-R y normalización correcta de las tablas.",
      "Diseño Físico (RA 3) (2 pts): Tipos de datos correctos y restricciones clave/foráneas bien aplicadas.",
      "Consultas DQL (RA 4) (3 pts): Complejidad y corrección de las 10 sentencias SELECT exigidas.",
      "Inserción de datos (RA 5) (2 pts): Batería de pruebas e integridad referencial mantenida en los INSERTs."
    ]
  },
  {
    id: 115, tipo: "tarea", nombre: "Fase DUAL / Entregable: Memoria de Aseguramiento", modulo: "0372", curso: "1º ASIR", ra: "6", implementado: true, temaRef: 113,
    desc: "Analiza y documenta los mecanismos de salvaguarda y transferencia de información utilizados en tu empresa de prácticas (Fase DUAL/FFEOE). Debes entregar una memoria técnica describiendo las políticas de copias de seguridad y cómo gestionan la importación/exportación de datos.",
    rubricaDocente: [
      "Nivel 1 (Insuficiente): Análisis superficial, faltan políticas clave o no detalla herramientas.",
      "Nivel 2 (Suficiente): Describe por encima el sistema de copias de seguridad.",
      "Nivel 3 (Bien): Describe herramientas, políticas de backup y sistemas de exportación de datos.",
      "Nivel 4 (Notable): Detalla procedimientos técnicos concretos de backup y restauración.",
      "Nivel 5 (Excelente): Análisis crítico profundo, incluye esquemas, capturas o flujos de trabajo detallados demostrando gran comprensión de la infraestructura."
    ]
  },
  {
    id: 116, tipo: "tarea", nombre: "Fase DUAL / Empresa: Valoración del Tutor Laboral", modulo: "0372", curso: "1º ASIR", ra: "6", implementado: true, temaRef: 113,
    desc: "Valoración directa emitida por el tutor de la empresa respecto a tu desempeño y autonomía realizando tareas de aseguramiento de la información y salvaguarda de datos en el entorno productivo real.",
    rubricaDocente: [
      "Nivel 1 (Insuficiente): No alcanza los mínimos requeridos de autonomía o calidad técnica.",
      "Nivel 2 (Suficiente): Realiza tareas básicas bajo mucha supervisión.",
      "Nivel 3 (Bien): Realiza tareas operativas de forma correcta con supervisión puntual.",
      "Nivel 4 (Notable): Alta autonomía técnica y buen desempeño en las operaciones de salvaguarda.",
      "Nivel 5 (Excelente): Proactividad, autonomía total y nivel técnico equiparable a un empleado junior del departamento."
    ]
  },
  { 
    id: 111, tipo: "tarea", nombre: "Tema 2: Tarea - Paso a Tablas (Modelo Relacional)", modulo: "0372", curso: "1º ASIR", ra: "2", implementado: true, 
    desc: "Partiendo de tus 3 Diagramas E-R anteriores (corrigiendo los fallos comentados), aplica las reglas de transformación al Modelo Relacional. Entrega el esquema lógico completo de cada uno de los 3 ejercicios.",
    rubricaDocente: [
      {
        bloque: "Ejercicio 1 (3,33 pts)",
        codigo: "T1.1",
        criterio: "Entidades y Claves Primarias (PK)",
        maxPts: 1.0,
        orientacion: "Transformación de entidades en tablas con sus atributos y clave primaria (PK) subrayada continua.",
        niveles: [
          { nombre: "Mal", pts: 0.20, desc: "Olvida entidades, asigna claves primarias erróneas o no subraya la PK." },
          { nombre: "Regular", pts: 0.60, desc: "Tablas creadas pero faltan atributos o la clave primaria elegida es dudosa/incompleta." },
          { nombre: "Bien", pts: 1.00, desc: "Transformación correcta de entidades a tablas con claves primarias adecuadas y subrayadas." }
        ]
      },
      {
        bloque: "Ejercicio 1 (3,33 pts)",
        codigo: "T1.2",
        criterio: "Transformación de Relaciones 1:N (Claves Foráneas - FK)",
        maxPts: 1.0,
        orientacion: "Propagación de la clave primaria del lado 1 a la tabla del lado N como clave foránea (FK subrayada discontinuo).",
        niveles: [
          { nombre: "Mal", pts: 0.20, desc: "Propagación invertida (de N a 1) o no incluye la clave foránea." },
          { nombre: "Regular", pts: 0.60, desc: "Propaga la clave pero no marca la FK o duplica campos innecesariamente." },
          { nombre: "Bien", pts: 1.00, desc: "Propagación impecable de la PK al lado N, debidamente identificada como FK." }
        ]
      },
      {
        bloque: "Ejercicio 1 (3,33 pts)",
        codigo: "T1.3",
        criterio: "Transformación de Relaciones N:M",
        maxPts: 1.33,
        orientacion: "Creación de tabla intermedia/puente con clave primaria compuesta (ambas FKs) y atributos propios de la relación.",
        niveles: [
          { nombre: "Mal", pts: 0.30, desc: "No crea tabla intermedia para relaciones N:M o pierde la clave compuesta." },
          { nombre: "Regular", pts: 0.80, desc: "Crea la tabla intermedia pero omite atributos de la relación o la PK no es compuesta." },
          { nombre: "Bien", pts: 1.33, desc: "Tabla intermedia perfectamente definida con clave primaria compuesta (FK1 + FK2) y sus atributos." }
        ]
      },
      {
        bloque: "Ejercicio 2 (3,33 pts)",
        codigo: "T2.1",
        criterio: "Entidades y Claves Primarias (PK)",
        maxPts: 1.0,
        orientacion: "Transformación de entidades en tablas con sus atributos y clave primaria (PK) subrayada continua.",
        niveles: [
          { nombre: "Mal", pts: 0.20, desc: "Olvida entidades, asigna claves primarias erróneas o no subraya la PK." },
          { nombre: "Regular", pts: 0.60, desc: "Tablas creadas pero faltan atributos o la clave primaria elegida es dudosa/incompleta." },
          { nombre: "Bien", pts: 1.00, desc: "Transformación correcta de entidades a tablas con claves primarias adecuadas y subrayadas." }
        ]
      },
      {
        bloque: "Ejercicio 2 (3,33 pts)",
        codigo: "T2.2",
        criterio: "Transformación de Relaciones 1:N (Claves Foráneas - FK)",
        maxPts: 1.0,
        orientacion: "Propagación de la clave primaria del lado 1 a la tabla del lado N como clave foránea (FK subrayada discontinuo).",
        niveles: [
          { nombre: "Mal", pts: 0.20, desc: "Propagación invertida (de N a 1) o no incluye la clave foránea." },
          { nombre: "Regular", pts: 0.60, desc: "Propaga la clave pero no marca la FK o duplica campos innecesariamente." },
          { nombre: "Bien", pts: 1.00, desc: "Propagación impecable de la PK al lado N, debidamente identificada como FK." }
        ]
      },
      {
        bloque: "Ejercicio 2 (3,33 pts)",
        codigo: "T2.3",
        criterio: "Transformación de Relaciones N:M",
        maxPts: 1.33,
        orientacion: "Creación de tabla intermedia/puente con clave primaria compuesta (ambas FKs) y atributos propios de la relación.",
        niveles: [
          { nombre: "Mal", pts: 0.30, desc: "No crea tabla intermedia para relaciones N:M o pierde la clave compuesta." },
          { nombre: "Regular", pts: 0.80, desc: "Crea la tabla intermedia pero omite atributos de la relación o la PK no es compuesta." },
          { nombre: "Bien", pts: 1.33, desc: "Tabla intermedia perfectamente definida con clave primaria compuesta (FK1 + FK2) y sus atributos." }
        ]
      },
      {
        bloque: "Ejercicio 3 (3,34 pts)",
        codigo: "T3.1",
        criterio: "Entidades y Claves Primarias (PK)",
        maxPts: 1.0,
        orientacion: "Transformación de entidades en tablas con sus atributos y clave primaria (PK) subrayada continua.",
        niveles: [
          { nombre: "Mal", pts: 0.20, desc: "Olvida entidades, asigna claves primarias erróneas o no subraya la PK." },
          { nombre: "Regular", pts: 0.60, desc: "Tablas creadas pero faltan atributos o la clave primaria elegida es dudosa/incompleta." },
          { nombre: "Bien", pts: 1.00, desc: "Transformación correcta de entidades a tablas con claves primarias adecuadas y subrayadas." }
        ]
      },
      {
        bloque: "Ejercicio 3 (3,34 pts)",
        codigo: "T3.2",
        criterio: "Transformación de Relaciones 1:N (Claves Foráneas - FK)",
        maxPts: 1.0,
        orientacion: "Propagación de la clave primaria del lado 1 a la tabla del lado N como clave foránea (FK subrayada discontinuo).",
        niveles: [
          { nombre: "Mal", pts: 0.20, desc: "Propagación invertida (de N a 1) o no incluye la clave foránea." },
          { nombre: "Regular", pts: 0.60, desc: "Propaga la clave pero no marca la FK o duplica campos innecesariamente." },
          { nombre: "Bien", pts: 1.00, desc: "Propagación impecable de la PK al lado N, debidamente identificada como FK." }
        ]
      },
      {
        bloque: "Ejercicio 3 (3,34 pts)",
        codigo: "T3.3",
        criterio: "Transformación de Relaciones N:M",
        maxPts: 1.34,
        orientacion: "Creación de tabla intermedia/puente con clave primaria compuesta (ambas FKs) y atributos propios de la relación.",
        niveles: [
          { nombre: "Mal", pts: 0.30, desc: "No crea tabla intermedia para relaciones N:M o pierde la clave compuesta." },
          { nombre: "Regular", pts: 0.80, desc: "Crea la tabla intermedia pero omite atributos de la relación o la PK no es compuesta." },
          { nombre: "Bien", pts: 1.34, desc: "Tabla intermedia perfectamente definida con clave primaria compuesta (FK1 + FK2) y sus atributos." }
        ]
      }
    ]
  },
  { 
    id: 112, tipo: "tarea", nombre: "Tema 3: Tarea - Implementación en SQL (DDL)", modulo: "0372", curso: "1º ASIR", ra: "3", implementado: true, 
    desc: "Con los esquemas lógicos corregidos, redacta un único script (.sql) que contenga todas las sentencias CREATE TABLE. Define explícitamente tipos de datos, PRIMARY KEY y FOREIGN KEY.",
    rubricaDocente: [
      "Sintaxis DDL (3 pts): Sentencias CREATE TABLE sintácticamente válidas.",
      "Tipos de Datos (2 pts): Elección óptima de tipos (ej. VARCHAR vs CHAR, formato de numéricos).",
      "Integridad (5 pts): Restricciones PK, FK, NOT NULL y UNIQUE correctamente implementadas."
    ]
  },
  
  // --- EJERCICIOS (Módulo 0372) ---
  { id: 1, tipo: "ejercicios", temaRef: 103, nombre: "Ejercicios: Modelo Físico (DDL)", modulo: "0372", curso: "1º ASIR", ra: "3", implementado: true, desc: "Ejercicios de CREATE, ALTER, DROP." },
  { id: 2, tipo: "ejercicios", temaRef: 104, nombre: "Ejercicios: DML Básico", modulo: "0372", curso: "1º ASIR", ra: "4", implementado: true, desc: "SELECT simples, WHERE, ORDER BY, LIMIT." },
  { id: 3, tipo: "ejercicios", temaRef: 104, nombre: "Ejercicios: DML Medio", modulo: "0372", curso: "1º ASIR", ra: "4", implementado: true, desc: "Funciones de agregado, GROUP BY, HAVING, JOINs." },
  { id: 4, tipo: "ejercicios", temaRef: 104, nombre: "Ejercicios: DML Difícil", modulo: "0372", curso: "1º ASIR", ra: "4", implementado: true, desc: "Subconsultas y consultas complejas." },
  { id: 7, tipo: "ejercicios", temaRef: 203, nombre: "Ejercicios: Seguridad y Control de Acceso (DCL)", modulo: "0377", curso: "2º ASIR", ra: "3", implementado: true, desc: "Usuarios, privilegios (GRANT/REVOKE), roles, vistas de seguridad y sinónimos." },
  
  // --- TEORÍA (Módulo 0377 - 2º ASIR - Administración SGBD) ---
  { id: 201, tipo: "teoria", nombre: "Tema 1: Instalación de SGBD", modulo: "0377", curso: "2º ASIR", ra: "1", implementado: true, desc: "Tipos de SGBD, Docker, VirtualBox, MariaDB, Oracle, SQL Server." },
  { id: 202, tipo: "teoria", nombre: "Tema 2: Configuración y Arquitectura", modulo: "0377", curso: "2º ASIR", ra: "2", implementado: true, desc: "Parámetros, motores (InnoDB), conexiones y logs en MariaDB." },
  { id: 203, tipo: "teoria", nombre: "Tema 3: Seguridad y Control de Acceso", modulo: "0377", curso: "2º ASIR", ra: "3", implementado: true, desc: "Usuarios, roles, privilegios (GRANT/REVOKE), vistas y sinónimos." },
  { id: 204, tipo: "teoria", nombre: "Tema 4: Automatización (Triggers y Cursores)", modulo: "0377", curso: "2º ASIR", ra: "4", implementado: true, desc: "Programación avanzada: Triggers, Cursores, Excepciones y Eventos." },
  { id: 205, tipo: "teoria", nombre: "Tema 5: Optimización de Rendimiento", modulo: "0377", curso: "2º ASIR", ra: "5", implementado: true, desc: "Índices, EXPLAIN, monitorización y cuellos de botella." },
  { id: 206, tipo: "teoria", nombre: "Tema 6: Distribución y Alta Disponibilidad", modulo: "0377", curso: "2º ASIR", ra: "6", implementado: true, desc: "BBDD Distribuidas, Motor FEDERATED y Replicación Master-Slave." }
  // --- TAREAS OFFLINE (Módulo 0377 - 2º ASIR) ---
  ,{
    id: 211, tipo: "tarea", nombre: "Tema 1: Tarea - Instalación Multi-SGBD en Docker", modulo: "0377", curso: "2º ASIR", ra: "1", implementado: true, temaRef: 201,
    desc: `<h4 class="text-primary border-bottom border-primary pb-2 mb-3"><i class="fab fa-docker me-2"></i>Despliegue Multi-SGBD</h4>
<p class="mb-3">El objetivo de esta práctica es dominar el despliegue de infraestructuras de bases de datos utilizando contenedores <b>Docker</b>.</p>
<h5 class="mt-4 text-info"><i class="fas fa-server me-2"></i>Instrucciones</h5>
<ul class="mb-4 text-start">
  <li class="mb-2">Debes crear un archivo <code>docker-compose.yml</code> independiente para cada uno de estos tres motores: <b>MariaDB</b>, <b>SQL Server</b> y <b>Oracle Database</b>.</li>
  <li class="mb-2">Inicia los tres contenedores de forma simultánea asegurándote de mapear puertos distintos en tu máquina anfitriona (ej. 3306, 1433, 1521).</li>
  <li class="mb-2">Utiliza un cliente gráfico (DBeaver, Azure Data Studio, SQL Developer) para conectarte remotamente a los tres motores.</li>
  <li class="mb-2">Descarga el script de la base de datos <b>Pokedata</b> (proporcionado en Classroom), ejecútalo en los tres sistemas y haz un SELECT para comprobar que las tablas tienen datos.</li>
</ul>
<div class="alert alert-info mt-4 bg-dark text-light border-info">
  <i class="fas fa-file-pdf me-2 text-info"></i><b>Formato de Entrega:</b> Sube un PDF (<i>ApellidoNombre_InstalacionDocker.pdf</i>) que contenga:<br><br>
  1. Captura de terminal con <code>docker ps</code> donde se vean los tres contenedores vivos.<br>
  2. El código fuente de tus tres archivos <code>docker-compose.yml</code>.<br>
  3. Capturas a pantalla completa del cliente gráfico demostrando conexión a cada motor.<br>
  4. Capturas ejecutando consultas SELECT sobre la BD <i>Pokedata</i> en los tres sistemas.
</div>`,
    rubricaDocente: [
      {
        bloque: "Parte A: Entrega Documental y Contenedores (7,0 pts)",
        codigo: "C1",
        criterio: "Archivos Docker Compose",
        maxPts: 3.0,
        orientacion: "Crea un docker-compose.yml independiente para MariaDB, SQL Server y Oracle Database sin conflicto de puertos (3306, 1433, 1521).",
        niveles: [
          { nombre: "Mal", pts: 0.75, desc: "No entrega archivos o no tienen la estructura básica mínima indispensable." },
          { nombre: "Regular", pts: 1.50, desc: "Entrega 1 o 2 archivos funcionales, o existen conflictos graves de configuración, puertos o credenciales." },
          { nombre: "Bien", pts: 2.25, desc: "Entrega 3 archivos compose funcionales pero sustituye un motor requerido (ej. MySQL en vez de SQL Server) o presenta detalles menores." },
          { nombre: "Muy bien", pts: 3.00, desc: "Los tres archivos docker-compose.yml independientes están correctamente estructurados, con los motores exigidos (MariaDB, SQL Server, Oracle), puertos locales sin conflicto (3306, 1433, 1521) y contraseñas configuradas." }
        ]
      },
      {
        bloque: "Parte A: Entrega Documental y Contenedores (7,0 pts)",
        codigo: "C2",
        criterio: "Ejecución de Contenedores (docker ps)",
        maxPts: 2.0,
        orientacion: "Aporta captura de terminal con docker ps verificando el estado simultáneo de los 3 contenedores.",
        niveles: [
          { nombre: "Mal", pts: 0.50, desc: "No aporta captura de terminal con docker ps (o solo muestra docker compose up sin verificar el estado de los contenedores)." },
          { nombre: "Regular", pts: 1.00, desc: "La captura de docker ps muestra únicamente 1 contenedor activo/saludable (los otros en estado Restarting, Exited o ausentes)." },
          { nombre: "Bien", pts: 1.50, desc: "La captura de docker ps muestra 2 contenedores activos simultáneamente (1 contenedor en Restarting o ausente)." },
          { nombre: "Muy bien", pts: 2.00, desc: "La captura de docker ps demuestra claramente que los 3 contenedores coexisten en ejecución simultánea sin fallos (todos en estado Up)." }
        ]
      },
      {
        bloque: "Parte A: Entrega Documental y Contenedores (7,0 pts)",
        codigo: "C3",
        criterio: "Conectividad Cliente-Servidor",
        maxPts: 2.0,
        orientacion: "Evidencias desde cliente gráfico (DBeaver, Azure Data Studio, SQL Developer) conectando a los tres motores.",
        niveles: [
          { nombre: "Mal", pts: 0.50, desc: "No aporta evidencias claras de conexión remota o muestra capturas muy recortadas sin verificar la conexión externa." },
          { nombre: "Regular", pts: 1.00, desc: "Evidencia clara de conexión remota exitosa desde cliente gráfico a 1 de los SGBD." },
          { nombre: "Bien", pts: 1.50, desc: "Evidencias claras de conexión remota exitosa desde cliente gráfico a 2 de los SGBD (el tercero aparece desconectado o con error)." },
          { nombre: "Muy bien", pts: 2.00, desc: "Capturas demostrando conexión remota exitosa desde cliente gráfico (DBeaver, SQL Developer, etc.) a los 3 motores simultáneamente." }
        ]
      },
      {
        bloque: "Parte B: Demostración Presencial y Consultas BD (3,0 pts)",
        codigo: "C4",
        criterio: "Demostración en clase y Consultas SELECT",
        maxPts: 3.0,
        orientacion: "Importación de BD y demostración funcional de consultas SELECT en clase sobre los motores desplegados (0,00 pts si no demuestra ningún motor).",
        niveles: [
          { nombre: "Mal", pts: 0.75, desc: "1 SGBD: demostración funcional y consultas SELECT en 1 motor SGBD." },
          { nombre: "Regular", pts: 1.50, desc: "2 SGBD: demostración funcional y consultas SELECT en 2 motores SGBD." },
          { nombre: "Bien", pts: 2.25, desc: "3 SGBD: demostración funcional y consultas SELECT en los 3 motores SGBD fuera de plazo o con retraso." },
          { nombre: "Muy bien", pts: 3.00, desc: "3 a tiempo: demostración funcional y consultas SELECT en los 3 motores SGBD completadas a tiempo." }
        ]
      }
    ],
    solucionDocente: `Aquí tienes una solución de referencia para los tres archivos docker-compose.yml (puedes facilitarlos a los alumnos si se atascan).

=== MariaDB ===
version: '3.8'
services:
  mariadb:
    image: mariadb:latest
    container_name: pokedata_mariadb
    environment:
      MYSQL_ROOT_PASSWORD: RootPassword123!
    ports:
      - "3306:3306"

=== SQL Server ===
version: '3.8'
services:
  sqlserver:
    image: mcr.microsoft.com/mssql/server:2022-latest
    container_name: pokedata_sqlserver
    environment:
      ACCEPT_EULA: "Y"
      MSSQL_SA_PASSWORD: "SaPassword123!"
    ports:
      - "1433:1433"

=== Oracle Database ===
version: '3.8'
services:
  oracle:
    image: container-registry.oracle.com/database/express:21.3.0-xe
    container_name: pokedata_oracle
    environment:
      ORACLE_PWD: "OraclePassword123!"
    ports:
      - "1521:1521"
`
  }
  ,{
    id: 212, tipo: "tarea", nombre: "Tema 1: Tarea - Instalación Multi-SGBD Avanzada (VMs y Cloud)", modulo: "0377", curso: "2º ASIR", ra: "1", implementado: true, temaRef: 201,
    desc: `<h4 class="text-primary border-bottom border-primary pb-2 mb-3"><i class="fas fa-cloud me-2"></i>Infraestructura Nativa y Cloud</h4>
<p class="mb-3">Simularemos un entorno de producción real instalando motores de base de datos directamente sobre el sistema operativo y configurando las redes y firewalls pertinentes.</p>
<h5 class="mt-4 text-info"><i class="fas fa-network-wired me-2"></i>Requisitos de la Infraestructura</h5>
<ul class="mb-4 text-start">
  <li class="mb-2"><b>MariaDB (Linux):</b> Despliega un Ubuntu Server o Debian (sin entorno gráfico) en VirtualBox. La administración se hará remotamente por SSH.</li>
  <li class="mb-2"><b>SQL Server (Windows):</b> Instálalo sobre un Windows Server en VirtualBox. <i>(Atención a la autenticación mixta y al protocolo TCP/IP)</i>.</li>
  <li class="mb-2"><b>Oracle Database (Cloud):</b> Despliega una instancia en Oracle Cloud Linux. <i>(Cuidado con las Security Lists y las Ingress Rules de la VCN)</i>.</li>
</ul>
<p class="mb-3">En los tres sistemas, debes configurar reglas de cortafuegos y permisos de usuario remoto para poder conectarte desde el ordenador físico del aula (fuera de las máquinas virtuales).</p>
<div class="alert alert-warning mt-4 bg-dark text-light border-warning">
  <i class="fas fa-exclamation-triangle me-2 text-warning"></i><b>Evaluación:</b><br><br>
  1. <b>PDF Documental:</b> Entrega un PDF (<i>tarea2_apellidoNombre.pdf</i>) con capturas explicando cómo has configurado la red y los firewalls.<br>
  2. <b>Defensa Presencial:</b> El día límite, deberás encender tus máquinas y demostrar en directo al profesor cómo te conectas a los 3 servidores simultáneamente desde el equipo físico.
</div>`,
    rubricaDocente: [
      {
        bloque: "Parte A: Funcionamiento y Puntualidad de los 3 SGBD (6,0 pts)",
        codigo: "C1",
        criterio: "MariaDB (Linux / VirtualBox) — Funcionamiento",
        maxPts: 1.5,
        orientacion: "Cuenta el mejor resultado de MariaDB en cualquiera de las pruebas del script de comprobación.",
        niveles: [
          { nombre: "Mal", pts: 0.00, desc: "IP inalcanzable o puerto cerrado en todas las pruebas." },
          { nombre: "Regular", pts: 0.50, desc: "Puerto abierto, pero falla la autenticación (p. ej. error 1130 o 1045)." },
          { nombre: "Bien", pts: 1.00, desc: "Conecta a la BD correctamente, pero no existen tablas o datos." },
          { nombre: "Muy bien", pts: 1.50, desc: "OK: conecta remotamente y lee una tabla con registros." }
        ]
      },
      {
        bloque: "Parte A: Funcionamiento y Puntualidad de los 3 SGBD (6,0 pts)",
        codigo: "C2",
        criterio: "SQL Server (Windows Server / VirtualBox) — Funcionamiento",
        maxPts: 1.5,
        orientacion: "Cuenta el mejor resultado de SQL Server en cualquiera de las pruebas del script de comprobación.",
        niveles: [
          { nombre: "Mal", pts: 0.00, desc: "IP inalcanzable o puerto cerrado en todas las pruebas." },
          { nombre: "Regular", pts: 0.50, desc: "Puerto abierto, pero falla la autenticación (p. ej. DB-Lib EOF o login fallido)." },
          { nombre: "Bien", pts: 1.00, desc: "Conecta a la BD correctamente, pero no existen tablas o datos." },
          { nombre: "Muy bien", pts: 1.50, desc: "OK: conecta remotamente y lee una tabla con registros." }
        ]
      },
      {
        bloque: "Parte A: Funcionamiento y Puntualidad de los 3 SGBD (6,0 pts)",
        codigo: "C3",
        criterio: "Oracle Database (Oracle Cloud / OCI) — Funcionamiento",
        maxPts: 1.5,
        orientacion: "Cuenta el mejor resultado de Oracle Cloud en cualquiera de las pruebas del script de comprobación.",
        niveles: [
          { nombre: "Mal", pts: 0.00, desc: "IP inalcanzable o puerto cerrado en todas las pruebas." },
          { nombre: "Regular", pts: 0.50, desc: "Puerto abierto, pero falla la autenticación (p. ej. ORA-01017)." },
          { nombre: "Bien", pts: 1.00, desc: "Conecta a la BD correctamente, pero no existen tablas o datos." },
          { nombre: "Muy bien", pts: 1.50, desc: "OK: conecta remotamente y lee una tabla con registros." }
        ]
      },
      {
        bloque: "Parte A: Funcionamiento y Puntualidad de los 3 SGBD (6,0 pts)",
        codigo: "C4",
        criterio: "Puntualidad en la prueba en directo (Bonus a tiempo)",
        maxPts: 1.5,
        orientacion: "+0,50 pts por cada SGBD en nivel N4 (OK con registros) en la prueba a tiempo.",
        niveles: [
          { nombre: "Mal", pts: 0.00, desc: "Ningún SGBD operativo en N4 durante la prueba a tiempo." },
          { nombre: "Regular", pts: 0.50, desc: "1 SGBD operativo en N4 a tiempo (+0,50 pts)." },
          { nombre: "Bien", pts: 1.00, desc: "2 SGBD operativos en N4 a tiempo (+1,00 pt)." },
          { nombre: "Muy bien", pts: 1.50, desc: "Los 3 SGBD operativos en N4 a tiempo (+1,50 pts)." }
        ]
      },
      {
        bloque: "Parte B: Documentación Técnica en PDF (4,0 pts)",
        codigo: "C5",
        criterio: "Calidad y Contenidos de la Documentación PDF",
        maxPts: 3.2,
        orientacion: "Memoria técnica documentando instalación, red, cortafuegos (UFW, Windows Firewall, OCI Security Lists) y pruebas en DBeaver.",
        niveles: [
          { nombre: "Mal", pts: 0.00, desc: "No entrega, o solo un esbozo de la instalación sin red, cortafuegos ni conexión remota." },
          { nombre: "Regular", pts: 1.55, desc: "Capturas sin explicar o algún SGBD sin documentar; cortafuegos y red apenas tratados." },
          { nombre: "Bien", pts: 2.15, desc: "Los 3 SGBD documentados con capturas claras de instalación, red, cortafuegos y DBeaver." },
          { nombre: "Muy bien", pts: 3.20, desc: "Paso a paso con comandos explicados (SSH, TCP/IP, autenticación mixta, Ingress/firewall, usuarios remotos) y pruebas completas." }
        ]
      },
      {
        bloque: "Parte B: Documentación Técnica en PDF (4,0 pts)",
        codigo: "C6",
        criterio: "Entrega en plazo de la Documentación PDF",
        maxPts: 0.8,
        orientacion: "Penalización del -20% sobre la nota de la documentación si el PDF se entrega fuera de plazo o no se entrega.",
        niveles: [
          { nombre: "Mal", pts: 0.00, desc: "PDF no entregado o entregado fuera de plazo (aplicación de penalización del -20%)." },
          { nombre: "Muy bien", pts: 0.80, desc: "PDF entregado dentro del plazo establecido." }
        ]
      }
    ],
    solucionDocente: `Notas de ayuda para evaluar y ayudar a los alumnos atascados en esta tarea:

=== 1. MariaDB (VirtualBox Linux) ===
- Problema típico: "Access denied" o no llega a conectar.
- Solución Red: La red de VirtualBox debe estar en "Adaptador Puente" para tener IP accesible desde el anfitrión.
- Solución Bind: Deben editar /etc/mysql/mariadb.conf.d/50-server.cnf y comentar la línea "bind-address = 127.0.0.1" (o cambiarla a 0.0.0.0). Reiniciar servicio.
- Usuario remoto: CREATE USER 'usuario'@'%' IDENTIFIED BY 'pass'; GRANT ALL PRIVILEGES ON *.* TO 'usuario'@'%'; FLUSH PRIVILEGES;

=== 2. SQL Server (VirtualBox Windows Server) ===
- Problema típico: Timeout al intentar conectar desde el anfitrión.
- Solución Autenticación: Asegurarse de que instalaron marcando "Modo Mixto" (para poder usar login normal).
- Solución Red: Deben abrir el "Administrador de Configuración de SQL Server" -> Configuración de red -> Protocolos -> Habilitar "TCP/IP" (y reiniciar el servicio SQL).
- Solución Firewall: Deben añadir una regla de entrada en el Firewall de Windows Server para el puerto TCP 1433, o desactivar el perfil de dominio/privado.

=== 3. Oracle DB (Oracle Cloud) ===
- Problema típico: Timeout de conexión a pesar de que el SGBD dice estar encendido.
- Solución Nube: En Oracle Cloud no basta con abrir el firewall de Linux (iptables/firewalld). Tienen que entrar al panel web -> Virtual Cloud Network (VCN) -> Security Lists -> y añadir explícitamente una "Ingress Rule" para el puerto TCP 1521 hacia todo origen (0.0.0.0/0).
`
  }
  ,{
    id: 215, tipo: "tarea", nombre: "Tema 5: Tarea - Auditoría y Optimización (EXPLAIN)", modulo: "0377", curso: "2º ASIR", ra: "5", implementado: true, temaRef: 205,
    desc: `<h4 class="text-primary border-bottom border-primary pb-2 mb-3"><i class="fas fa-search me-2"></i>Auditoría de Rendimiento (EXPLAIN)</h4>
<div class="alert alert-danger bg-danger bg-opacity-10 text-danger border-danger mb-4">
  <i class="fas fa-ban me-2"></i><b>REGLA DE ORO:</b> Tarea presencial. <b>PROHIBIDO USAR IA.</b> Si te atascas, pregunta a tu profesor en clase. Entrega lo que tengas al sonar la campana.
</div>
<p class="mb-3">Descarga el script: <a href="../task/sql/RegalosApp_Caos.sql" download class="fw-bold text-info"><i class="fas fa-file-code me-1"></i>RegalosApp_Caos.sql</a> y cárgalo en tu MariaDB. Es una base de datos lenta y mal diseñada.</p>
<h5 class="mt-4 text-info"><i class="fas fa-tools me-2"></i>Misiones de Optimización (Resumen del PDF)</h5>
<ul class="mb-4 text-start">
  <li class="mb-2"><b>Bloque 1:</b> Arregla la ausencia de <i>Primary Keys</i>. Soluciona el <code>Filesort</code> ordenando por fecha, y aplica un <i>Covering Index</i> para búsquedas de emails.</li>
  <li class="mb-2"><b>Bloque 2 (JOINs):</b> Identifica qué claves foráneas de <code>pedidos</code> y <code>detalles_pedido</code> están ralentizando las uniones y créales índices.</li>
  <li class="mb-2"><b>Bloque 3:</b> Crea índices compuestos respetando la <i>selectividad</i> (rango vs coincidencia exacta) y arregla las búsquedas con <code>LIKE</code> y comodines iniciales.</li>
  <li class="mb-2"><b>Bloque 4 (Malas prácticas):</b> Reescribe las consultas SARGables (quita el <code>YEAR()</code> del <code>WHERE</code>) y elimina índices redundantes en el historial de búsquedas.</li>
</ul>
<p class="mb-0"><b>Entrega:</b> Documento PDF donde, para cada problema resuelto, muestres una captura del <code>EXPLAIN</code> original (demostrando el <i>ALL</i> o el <i>filesort</i>), tu instrucción de mejora SQL, y la captura del <code>EXPLAIN</code> nuevo (<i>Using index</i>, <i>range</i>).</p>`,
    rubricaDocente: [
      "Bloque 1 (Fundamentos): Aplicación correcta de Primary Keys y Covering Index en consultas simples (eliminar SELECT *).",
      "Bloque 2 (JOINs): Identificación y creación de índices correctos en las claves foráneas utilizadas en los JOINs y WHERE previos.",
      "Bloque 3 (Avanzado): Uso correcto del orden de columnas en los índices compuestos (exact match + range) y evitación del escaneo completo en LIKE con comodín inicial.",
      "Bloque 4 (Malas prácticas): Reescribe la consulta sin tabla temporal, aplica el índice de forma SARGable (sin funciones YEAR/MONTH envolviendo la columna) y borra índices redundantes."
    ],
    solucionDocente: `SOLUCIONARIO PARA EL DOCENTE (15 Ejercicios de Optimización)

-- BLOQUE 1
1. PK Olvidada:
ALTER TABLE usuarios ADD PRIMARY KEY (id_usuario);

2. SELECT *:
SELECT nombre, precio FROM productos;

3. Índice simple:
CREATE INDEX idx_sku ON productos(codigo_sku);

4. Filesort:
CREATE INDEX idx_fecha_reg ON usuarios(fecha_registro DESC);

-- BLOQUE 2
5. Joins Lentos:
ALTER TABLE pedidos ADD PRIMARY KEY (id_pedido);
CREATE INDEX idx_pedido_usuario ON pedidos(id_usuario);
CREATE INDEX idx_pedido_total ON pedidos(total);

6. Joins Múltiples:
ALTER TABLE productos ADD PRIMARY KEY (id_producto);
ALTER TABLE categorias ADD PRIMARY KEY (id_categoria);
ALTER TABLE detalles_pedido ADD PRIMARY KEY (id_detalle);
CREATE INDEX idx_det_pedido ON detalles_pedido(id_pedido);
CREATE INDEX idx_det_producto ON detalles_pedido(id_producto);
CREATE INDEX idx_prod_cat ON productos(id_categoria);

7. Filtrar antes de unir:
SELECT * FROM pedidos p JOIN usuarios u ON p.id_usuario = u.id_usuario WHERE p.estado = 'Cancelado';
CREATE INDEX idx_estado ON pedidos(estado);

-- BLOQUE 3
8. Índice compuesto:
CREATE INDEX idx_pais_ciudad ON usuarios(pais, ciudad);

9. Covering Index:
CREATE INDEX idx_email ON usuarios(email);
-- (Usará Using index en el EXPLAIN).

10. Orden de Selectividad (Compuesto):
CREATE INDEX idx_activo_stock ON productos(activo, stock);
-- (activo va primero porque usa '=' coincidencia exacta, stock va segundo porque es un rango '<').

11. LIKE:
CREATE INDEX idx_apellido ON usuarios(apellido);
-- LIKE '%ez' no usará el índice (hace un ALL). 
-- LIKE 'Gon%' SÍ usará el índice (Range).

-- BLOQUE 4
12. Tablas temporales:
SELECT * FROM pedidos WHERE total > 500 AND id_usuario = 10;
-- Directamente sobre la tabla original, aprovechando el índice en id_usuario o total.

13. No abusar (Escritura):
DROP INDEX idx_log_user ON historial_busquedas;
DROP INDEX idx_log_term ON historial_busquedas;
DROP INDEX idx_log_date ON historial_busquedas;
-- Solo mantenemos idx_log_all, ya que tener índices individuales redundantes ralentiza brutalmente los INSERT masivos que hacen los logs.

14. SARGable (Funciones en WHERE):
-- MAL: YEAR(fecha_pedido) = 2023 anula el uso del árbol B-Tree del índice.
CREATE INDEX idx_fecha_pedido ON pedidos(fecha_pedido);
-- BIEN: 
SELECT * FROM pedidos WHERE fecha_pedido >= '2023-01-01' AND fecha_pedido < '2024-01-01';

15. Limpieza Final:
-- Revisar índices duplicados o solapados en usuarios (ej. si existiera idx_pais y luego crearon idx_pais_ciudad, idx_pais sobra).
`
  }
  ,{
    id: 213, tipo: "tarea", nombre: "Tema 3: Tarea - Roles, Permisos y Vistas (El Arepazo)", modulo: "0377", curso: "2º ASIR", ra: "3", implementado: true, temaRef: 203,
    desc: `<h4 class="text-primary border-bottom border-primary pb-2 mb-3"><i class="fas fa-shield-alt me-2"></i>Seguridad: Roles y Permisos</h4>
<p class="mb-3">Vamos a auditar y securizar la base de datos <b>El Arepazo</b>. Debes usar obligatoriamente sentencias puras SQL (<code>CREATE ROLE</code>, <code>GRANT</code>, etc.).</p>
<h5 class="mt-4 text-info"><i class="fas fa-tasks me-2"></i>Fase 1: Roles Base</h5>
<ul class="mb-3 text-start">
  <li class="mb-2">Crea un grupo <code>cocineros</code> con permisos de lectura sobre <i>menu</i>, <i>recetas</i> e <i>ingredientes</i>. Crea un usuario, añádelo, entra con él y prueba a intentar borrar algo (debe fallar).</li>
  <li class="mb-2">Crea un grupo <code>camareros</code> con lectura sobre <i>menu</i> y permisos totales (salvo DELETE) sobre <i>pedidos</i> y <i>pedidoslinea</i>. Crea un usuario y pruébalo.</li>
</ul>
<h5 class="mt-4 text-info"><i class="fas fa-user-tie me-2"></i>Fase 2: Superusuarios y Vistas</h5>
<ul class="mb-3 text-start">
  <li class="mb-2">Crea un usuario <code>jefe</code> con los permisos de ambos roles, y que además pueda borrar pedidos y modificar por completo el menú. Loguéate y sube un 5% el precio del menú.</li>
  <li class="mb-2">Crea un <code>invitado</code>. Debe tener permiso solo sobre una VISTA del menú que muestre el plato, precio y el nombre en texto de la categoría/tipo (ocultando los IDs de foráneas).</li>
</ul>
<h5 class="mt-4 text-info"><i class="fas fa-globe me-2"></i>Fase 3: Entorno de Red</h5>
<ul class="mb-4 text-start">
  <li class="mb-2">Dale acceso a un compañero creando un usuario vinculado a su dirección IP (<code>'usuario'@'IP'</code>) con el rol de camarero. Conectaos cruzadamente.</li>
</ul>
<div class="alert alert-info mt-4 bg-dark text-light border-info">
  <i class="fas fa-file-word me-2 text-info"></i><b>Entregable:</b> Documento de Google (el archivo debe llevar tu nombre). Por cada paso: explica brevemente qué haces, pega el código SQL en texto plano, e incluye capturas de pantalla <b>SIN RECORTAR</b> probando tanto los permisos concedidos como los "Access Denied".
</div>`,
    rubricaDocente: [
      "Roles y Usuarios (Arepazo 1) (3 pts): Crea roles 'cocineros' y 'camareros' usando GRANT correctamente (solo SELECT vs SELECT/INSERT/UPDATE sin DELETE).",
      "Rol Jefe y Vista Invitado (Arepazo 2) (3 pts): El Jefe hereda roles o tiene permisos acumulados más el DELETE. La vista del 'invitado' realiza un JOIN correcto con tipos/categorías y se le da permiso solo sobre esa vista, protegiendo las tablas reales.",
      "Conexión Remota (Arepazo 3) (2 pts): Evidencias claras de conexión entre compañeros y asignación de roles a usuarios de IPs remotas (ej. 'usuario'@'IP_COMPAÑERO').",
      "Formato y Calidad (2 pts): Documento Google con nombre correcto, texto SQL copiable, explicaciones lógicas y capturas de pantalla sin recortar demostrando éxito y rechazo de permisos."
    ],
    solucionDocente: `CHULETA DE SOLUCIONES SQL (El Arepazo):

-- 1. Rol Cocineros
CREATE ROLE cocineros;
GRANT SELECT ON arepazo.menu TO cocineros;
GRANT SELECT ON arepazo.recetas TO cocineros;
GRANT SELECT ON arepazo.ingredientes TO cocineros;
CREATE USER 'paco_cocinero'@'%' IDENTIFIED BY '1234';
GRANT cocineros TO 'paco_cocinero'@'%';
-- IMPORTANTE: Para que el rol se active automáticamente al loguearse:
SET DEFAULT ROLE cocineros FOR 'paco_cocinero'@'%'; 

-- 2. Rol Camareros
CREATE ROLE camareros;
GRANT SELECT ON arepazo.menu TO camareros;
GRANT SELECT, INSERT, UPDATE ON arepazo.pedidos TO camareros;
GRANT SELECT, INSERT, UPDATE ON arepazo.pedidoslinea TO camareros;
CREATE USER 'ana_camarera'@'%' IDENTIFIED BY '1234';
GRANT camareros TO 'ana_camarera'@'%';
SET DEFAULT ROLE camareros FOR 'ana_camarera'@'%';

-- 3. Usuario Jefe 
CREATE USER 'jefe'@'%' IDENTIFIED BY 'boss';
GRANT cocineros TO 'jefe'@'%';
GRANT camareros TO 'jefe'@'%';
GRANT DELETE ON arepazo.pedidos TO 'jefe'@'%';
GRANT INSERT, UPDATE, DELETE ON arepazo.menu TO 'jefe'@'%';
SET DEFAULT ROLE ALL FOR 'jefe'@'%';
-- Prueba del 5%: UPDATE arepazo.menu SET precio = precio * 1.05;

-- 4. Usuario Invitado y Vista Ocultando FKs
CREATE VIEW arepazo.vista_menu_invitado AS
SELECT m.id, m.nombre, m.precio, t.nombre AS tipo, c.nombre AS categoria
FROM arepazo.menu m
JOIN arepazo.tipo_plato t ON m.id_tipo = t.id
JOIN arepazo.categorias c ON m.id_categoria = c.id;

CREATE USER 'invitado'@'%' IDENTIFIED BY 'guest';
GRANT SELECT ON arepazo.vista_menu_invitado TO 'invitado'@'%';

-- 5. Intercambio con compañero
-- Tienen que crear un usuario apuntando a la IP real del compañero de clase
CREATE USER 'compinche'@'192.168.X.Y' IDENTIFIED BY '1234';
GRANT camareros TO 'compinche'@'192.168.X.Y';
SET DEFAULT ROLE camareros FOR 'compinche'@'192.168.X.Y';
`
  }
  ,{
    id: 216, tipo: "tarea", nombre: "Tema 6: Tarea - Replicación en SQL Server (Publisher/Subscriber)", modulo: "0377", curso: "2º ASIR", ra: "6", implementado: true, temaRef: 206,
    desc: `<h4 class="text-primary border-bottom border-primary pb-2 mb-3"><i class="fas fa-clone me-2"></i>Replicación Transaccional en SQL Server</h4>
<p class="mb-3">Investiga y despliega una topología de alta disponibilidad de base de datos configurando el sistema de replicación maestro/esclavo nativo de Microsoft.</p>
<h5 class="mt-4 text-info"><i class="fas fa-desktop me-2"></i>Entorno Virtual</h5>
<ul class="mb-4 text-start">
  <li class="mb-2">Levanta 2 máquinas con Windows Server en VirtualBox configuradas en <b>Red Interna</b> para aislar el tráfico.</li>
  <li class="mb-2">Configura la primera como <b>Publicador</b> (Master) y la segunda como <b>Suscriptor</b> (Slave).</li>
</ul>
<div class="alert alert-warning mb-4 bg-dark text-light border-warning">
  <i class="fas fa-exclamation-triangle me-2 text-warning"></i><b>¡Cuidado con la clonación!</b><br>
  Si clonas la VM de Windows, debes cambiarle el nombre al sistema operativo. Al hacerlo, <b>debes renombrar obligatoriamente la instancia interna de SQL Server</b> y reiniciar el servicio, o el Agente SQL colapsará:<br>
  <pre class="bg-black text-success p-2 mt-2 mb-0 rounded border border-secondary">EXEC sp_dropserver 'NombreAntiguo';<br>GO<br>EXEC sp_addserver 'NombreNuevo', local;<br>GO</pre>
</div>
<h5 class="mt-4 text-info"><i class="fas fa-clipboard-check me-2"></i>Defensa y Entregable</h5>
<ul class="mb-0 text-start">
  <li class="mb-2"><b>Manual PDF:</b> Tutorial paso a paso con capturas <b>a pantalla completa</b>, comandos y configuraciones de red, firewall y carpetas compartidas.</li>
  <li class="mb-0"><b>Defensa presencial:</b> Enciende las máquinas en clase y enséñale al profesor cómo insertas un registro en el Publicador y aparece automáticamente en el Suscriptor.</li>
</ul>`,
    rubricaDocente: [
      "Configuración de Red y Nombres (2 pts): Las máquinas están en red interna, se ven mutuamente (ping), y los nombres del OS y de la instancia de SQL Server coinciden perfectamente.",
      "Manual PDF (3 pts): El documento detalla de forma clara el paso a paso para crear la Publicación y la Suscripción, con capturas a pantalla completa.",
      "Defensa en Directo - Sincronización (3 pts): Demuestra en clase insertando/borrando un registro en el Publicador y verificando en tiempo real que aparece/desaparece en el Suscriptor.",
      "Resolución y Conocimiento (2 pts): El alumno comprende el rol de la carpeta compartida (ReplData) y el funcionamiento del 'SQL Server Agent'."
    ],
    solucionDocente: `CHULETA PARA EL DOCENTE (Replicación SQL Server):

Los alumnos se van a atascar principalmente en estos puntos. Úsalo como checklist para ayudarles o corregir la defensa presencial:

1. Prerrequisitos Críticos (Causas de fallo habituales):
- SERVICIO DETENIDO: El servicio "SQL Server Agent" (Agente SQL Server) debe estar en estado "En Ejecución" y en arranque "Automático" en AMBAS máquinas (por defecto viene deshabilitado). La replicación funciona a base de jobs de este Agente.
- FIREWALL Y RED: El Firewall de Windows de ambas máquinas debe permitir el tráfico por el puerto TCP 1433 y UDP 1434. Además, hay que habilitar 'Compartir archivos e impresoras' para poder acceder a la carpeta de instantáneas.
- RESOLUCIÓN DE NOMBRES: Si las máquinas están en Red Interna y no tienen servidor DNS, no van a poder conectarse por nombre. Diles que editen el archivo C:\Windows\System32\drivers\etc\hosts y metan las IPs y nombres de ambas.

2. Proceso de Publicador (Publisher):
- Tienen que crear una carpeta compartida en C:\ (ej. C:\ReplData) dando permisos completos a 'Todos' en la pestaña "Compartir" y en la pestaña "Seguridad".
- La publicación que deben crear es "Publicación Transaccional" (Transactional Publication) para que los datos se repliquen en tiempo real al hacer los INSERT.

3. Proceso de Suscriptor (Subscriber):
- Al configurar la Suscripción (Pull o Push), si usan Push (el publicador empuja los datos), la carga se queda en el Master (ideal para aulas).
- El usuario bajo el que corre el Agente SQL Server es el que intentará entrar a la carpeta compartida; a veces requiere usar un usuario de Windows específico o administrador de dominio.`
  }
  ,{
    id: 214, tipo: "tarea", nombre: "Tema 4: Repaso 1 - Funciones y Procedimientos (Arepazo)", modulo: "0377", curso: "2º ASIR", ra: "4", implementado: true, temaRef: 204,
    desc: `<h4 class="text-primary border-bottom border-primary pb-2 mb-3"><i class="fas fa-code me-2"></i>Repaso: Rutinas y Automatización (El Arepazo)</h4>
<p class="mb-3">Automatiza la gestión de datos mediante programación de Base de Datos (Functions y Procedures) creando un script <code>.sql</code> con la solución de estos retos:</p>
<h5 class="mt-4 text-info"><i class="fas fa-map-marker-alt me-2"></i>1. Códigos Postales</h5>
<ul class="mb-3 text-start">
  <li class="mb-1">Añade a la tabla <code>pedidos</code> el campo <code>CP</code>.</li>
  <li class="mb-1">Crea una función que devuelva un CP aleatorio. Si le pasas la provincia 'Sevilla', debe empezar obligatoriamente por '41'. Si es nulo, aleatorio total.</li>
  <li class="mb-2">Crea un <i>Procedure</i> con un Cursor. A los 30 primeros pedidos asígnales un CP de Sevilla, al resto asígnales uno aleatorio.</li>
</ul>
<h5 class="mt-4 text-info"><i class="fas fa-id-card me-2"></i>2. Generación de DNIs</h5>
<ul class="mb-3 text-start">
  <li class="mb-1">Añade el campo <code>DNI</code> a los clientes.</li>
  <li class="mb-1">Crea una función matemática que genere un DNI aleatorio (8 números usando <code>RAND()</code>) y calcule su letra oficial (busca en internet el algoritmo del Módulo 23).</li>
  <li class="mb-2">Crea un <i>Procedure</i> que asigne masivamente un DNI válido y distinto a cada cliente.</li>
</ul>
<h5 class="mt-4 text-info"><i class="fas fa-truck me-2"></i>3. Tarificador de Envíos</h5>
<ul class="mb-4 text-start">
  <li class="mb-1">Añade a <code>pedidos</code> el campo numérico <code>gastos_envio</code>.</li>
  <li class="mb-1">Crea una función tarificadora basada en el CP: Si empieza por <code>410NN</code> (Sevilla ciudad) -> 3.99€. Si es <code>41NNN</code> (Provincia) -> 6.99€. Otro CP numérico -> 9.99€.</li>
  <li class="mb-2">Crea un <i>Procedure</i> que aplique la función actualizando toda la tabla de pedidos.</li>
</ul>`,
    rubricaDocente: [
      "Ejercicio 1 (3 pts): Uso correcto de LPAD, RAND y condicionales en la función. El procedure usa un CURSOR o LIMIT iterativo correctamente para separar los 30 primeros.",
      "Ejercicio 2 (3 pts): La función calcula la letra del DNI correctamente usando MOD 23 y SUBSTRING. El procedure actualiza todos los clientes.",
      "Ejercicio 3 (3 pts): La función de envíos usa correctamente LIKE ('410__', '41___') o expresiones regulares. El procedure de volcado es funcional.",
      "Sintaxis general (1 pt): Uso correcto de DELIMITER, declaración de variables (DECLARE) y limpieza del código."
    ],
    solucionDocente: `CHULETA PARA EL DOCENTE (Arepazo Repaso):

-- EJERCICIO 1
ALTER TABLE pedidos ADD COLUMN CP VARCHAR(5);
DELIMITER $
CREATE FUNCTION generar_cp(provincia VARCHAR(50)) RETURNS VARCHAR(5)
BEGIN
    DECLARE prefijo VARCHAR(2);
    IF provincia = 'Sevilla' THEN SET prefijo = '41';
    ELSE SET prefijo = LPAD(FLOOR(1 + RAND() * 52), 2, '0'); END IF;
    RETURN CONCAT(prefijo, LPAD(FLOOR(RAND() * 1000), 3, '0'));
END$

CREATE PROCEDURE asignar_cp()
BEGIN
    DECLARE v_id INT;
    DECLARE contador INT DEFAULT 1;
    DECLARE done INT DEFAULT 0;
    DECLARE cur CURSOR FOR SELECT id FROM pedidos ORDER BY id; -- Ajustar nombre PK
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;
    OPEN cur;
    read_loop: LOOP
        FETCH cur INTO v_id;
        IF done THEN LEAVE read_loop; END IF;
        
        IF contador <= 30 THEN
            UPDATE pedidos SET CP = generar_cp('Sevilla') WHERE id = v_id;
        ELSE
            UPDATE pedidos SET CP = generar_cp(NULL) WHERE id = v_id;
        END IF;
        SET contador = contador + 1;
    END LOOP;
    CLOSE cur;
END$
DELIMITER ;

-- EJERCICIO 2
ALTER TABLE clientes ADD COLUMN dni VARCHAR(9);
DELIMITER $
CREATE FUNCTION generar_dni() RETURNS VARCHAR(9)
BEGIN
    DECLARE numero INT;
    DECLARE letras VARCHAR(23) DEFAULT 'TRWAGMYFPDXBNJZSQVHLCKE';
    SET numero = FLOOR(RAND() * 100000000);
    RETURN CONCAT(LPAD(numero, 8, '0'), SUBSTRING(letras, (numero MOD 23) + 1, 1));
END$

CREATE PROCEDURE asignar_dnis()
BEGIN
    -- Se puede hacer con cursor, pero un UPDATE masivo es más eficiente
    UPDATE clientes SET dni = generar_dni();
END$
DELIMITER ;

-- EJERCICIO 3
ALTER TABLE pedidos ADD COLUMN gastos_envio DECIMAL(5,2);
DELIMITER $
CREATE FUNCTION calcular_envio(cp_in VARCHAR(5)) RETURNS DECIMAL(5,2)
BEGIN
    IF cp_in LIKE '410__' THEN RETURN 3.99;
    ELSEIF cp_in LIKE '41___' THEN RETURN 6.99;
    ELSEIF cp_in REGEXP '^[0-9]+' THEN RETURN 9.99;
    ELSE RETURN NULL;
    END IF;
END$

CREATE PROCEDURE actualizar_envios()
BEGIN
    UPDATE pedidos SET gastos_envio = calcular_envio(CP);
END$
DELIMITER ;
`
  }
  ,{
    id: 217, tipo: "tarea", nombre: "Tema 4: Repaso 2 - Función Fantasy (NBA)", modulo: "0377", curso: "2º ASIR", ra: "4", implementado: true, temaRef: 204,
    desc: `<h4 class="text-primary border-bottom border-primary pb-2 mb-3"><i class="fas fa-basketball-ball me-2"></i>Repaso: Fantasy NBA (Funciones Escalares)</h4>
<p class="mb-3">Calcula el rendimiento global de un jugador aplicando fórmulas matemáticas directamente desde el motor de base de datos.</p>
<h5 class="mt-4 text-info"><i class="fas fa-calculator me-2"></i>Algoritmo Fantasy</h5>
<ul class="mb-4 text-start">
  <li class="mb-2">Añade un campo <code>fantasy</code> a la tabla de la NBA que guarda las estadísticas por partido.</li>
  <li class="mb-2">Crea una función <code>calcular_fantasy(id_jugador, id_partido)</code>.</li>
  <li class="mb-2">Dentro de la función, extrae las estadísticas de ese jugador en ese partido y aplica la fórmula multiplicadora de valoración oficial de la NBA <i>(el profesor facilitará en clase la imagen con la tabla de puntuaciones, ej. Robos x3, Pérdidas -1, Rebotes x1.2)</i>.</li>
  <li class="mb-2">Lanza una instrucción <code>UPDATE</code> global sobre la tabla que llame a tu función para rellenar la columna de todos los partidos.</li>
</ul>
<div class="alert alert-info bg-dark border-info text-light"><i class="fas fa-upload me-2 text-info"></i>Sube el archivo <code>.sql</code> con la creación de la columna, la función desarrollada y el UPDATE final.</div>`,
    rubricaDocente: [
      "Estructura (2 pts): Alter table correcto y sintaxis de función impecable con los dos parámetros (id_jugador, id_partido).",
      "Extracción de datos (4 pts): Usa correctamente el SELECT INTO dentro de la función para recuperar los puntos, rebotes, asistencias, robos, tapones y pérdidas de la tabla estadística.",
      "Algoritmo matemático (2 pts): Aplica los multiplicadores del Fantasy correctamente según la tabla (ej. *1.2 para rebotes, *3 para robos, etc.).",
      "Actualización (2 pts): Ejecuta un UPDATE masivo que llama a la función pasándole las propias columnas de la tabla como parámetros."
    ],
    solucionDocente: `CHULETA PARA EL DOCENTE (NBA Fantasy):

-- 1. Añadir el campo (asumiendo que la tabla se llama 'estadisticas')
ALTER TABLE estadisticas ADD COLUMN fantasy DECIMAL(6,2);

-- 2. Crear la función
DELIMITER $
CREATE FUNCTION calcular_fantasy(p_id_jugador INT, p_id_partido INT) RETURNS DECIMAL(6,2)
BEGIN
    DECLARE v_pts, v_reb, v_ast, v_stl, v_blk, v_tov INT;
    DECLARE total DECIMAL(6,2);
    
    -- Extraer los datos del jugador en ese partido específico
    SELECT puntos, rebotes, asistencias, robos, tapones, perdidas 
    INTO v_pts, v_reb, v_ast, v_stl, v_blk, v_tov
    FROM estadisticas 
    WHERE id_jugador = p_id_jugador AND id_partido = p_id_partido;
    
    -- Aplicar fórmula Fantasy NBA (Ajustar multiplicadores según tu imagen oficial)
    -- Típicamente: PTS(1), REB(1.2), AST(1.5), STL(3), BLK(3), TOV(-1)
    SET total = v_pts + (v_reb * 1.2) + (v_ast * 1.5) + (v_stl * 3) + (v_blk * 3) - (v_tov * 1);
    
    RETURN total;
END$
DELIMITER ;

-- 3. Volcar los datos masivamente (El Update mágico)
UPDATE estadisticas 
SET fantasy = calcular_fantasy(id_jugador, id_partido);
`
  }
  ,{
    id: 218, tipo: "tarea", nombre: "Tema 4: Tarea - Triggers de Auditoría y Seguridad ASIR", modulo: "0377", curso: "2º ASIR", ra: "4", implementado: true, temaRef: 204,
    desc: `<h4 class="text-primary border-bottom border-primary pb-2 mb-3"><i class="fas fa-bolt me-2"></i>Auditoría y Seguridad (Triggers ASIR)</h4>
<p class="mb-3">Implementa lógicas reactivas en la base de datos para proteger la integridad de los datos frente a fallos humanos de programadores o usuarios.</p>
<h5 class="mt-4 text-info"><i class="fas fa-history me-2"></i>1. Histórico de Puntuaciones (FIFA)</h5>
<p class="mb-3 ms-3">Crea una tabla de histórico. Añade un <i>Trigger</i> que salte al actualizar los <code>jugadores</code>. Si los puntos cambian, guarda un registro con: ID, puntos viejos, puntos nuevos, fecha/hora y qué usuario de BD ejecutó el cambio (función <code>USER()</code>).</p>
<h5 class="mt-4 text-info"><i class="fas fa-box me-2"></i>2. Recálculo Automático (El Arepazo)</h5>
<p class="mb-3 ms-3">Crea un <i>Trigger</i> que detecte modificaciones en la tabla de <code>pedidos</code>. Si el Código Postal (CP) cambia, debe recalcular y actualizar los <code>gastos_envio</code> usando la función tarificadora de tareas anteriores. <i>(Cuidado: Piensa bien si esto requiere un BEFORE o un AFTER update para evitar un error de tabla bloqueada).</i></p>
<h5 class="mt-4 text-info"><i class="fas fa-lock me-2"></i>3. Anti-Desastres (Seguridad ASIR)</h5>
<p class="mb-3 ms-3">Crea un <i>Trigger</i> <code>BEFORE DELETE</code> en <code>pedidos</code>. Si un despistado intenta borrar un pedido que ya está marcado como 'Entregado' o 'Pagado', el trigger debe abortar violentamente la instrucción lanzando un <code>SIGNAL SQLSTATE</code> con un mensaje de error personalizado.</p>
<h5 class="mt-4 text-info"><i class="fas fa-user-secret me-2"></i>4. Trazabilidad de Correos</h5>
<p class="mb-4 ms-3">Crea la tabla <code>auditoria_emails</code>. Crea un <i>Trigger</i> en <code>clientes</code> que, si se modifica la columna <code>email</code> (y solo si el valor nuevo es distinto al viejo), guarde un log de seguridad evidenciando el cambio, el usuario y la fecha.</p>
<div class="alert alert-info bg-dark border-info text-light"><i class="fas fa-upload me-2 text-info"></i>Sube tu archivo <code>.sql</code> con la declaración completa de las tablas de logs y los 4 triggers.</div>`,
    rubricaDocente: [
      "Ejercicio 1 - FIFA (2.5 pts): Tabla histórica bien definida y Trigger AFTER UPDATE que compara OLD.puntos != NEW.puntos y usa NOW() y USER().",
      "Ejercicio 2 - Envíos (2.5 pts): Entiende que DEBE SER un BEFORE UPDATE (para modificar NEW.gastos_envio directamente) ya que un AFTER lanzaría error de tabla mutante.",
      "Ejercicio 3 - Bloqueo ASIR (2.5 pts): Trigger BEFORE DELETE usando condicional IF y SIGNAL SQLSTATE '45000' para abortar la transacción con un mensaje personalizado.",
      "Ejercicio 4 - Auditoría ASIR (2.5 pts): Trigger AFTER UPDATE que rastrea modificaciones (OLD.email != NEW.email) e inserta correctamente en la tabla de logs."
    ],
    solucionDocente: `CHULETA PARA EL DOCENTE (Triggers ASIR):

-- EJERCICIO 1 (Histórico FIFA)
CREATE TABLE historico_puntos (
    id INT AUTO_INCREMENT PRIMARY KEY, id_jugador INT, 
    puntos_viejos INT, puntos_nuevos INT, fecha DATETIME DEFAULT NOW(), usuario VARCHAR(50)
);
DELIMITER $
CREATE TRIGGER trg_historico_fifa AFTER UPDATE ON jugadores FOR EACH ROW
BEGIN
    IF OLD.puntos != NEW.puntos THEN
        INSERT INTO historico_puntos (id_jugador, puntos_viejos, puntos_nuevos, usuario)
        VALUES (NEW.id_jugador, OLD.puntos, NEW.puntos, USER());
    END IF;
END$
DELIMITER ;

-- EJERCICIO 2 (Recálculo Arepazo)
-- TRAMPA: Si hacen AFTER UPDATE e intentan "UPDATE pedidos SET gastos = ... WHERE id = NEW.id", MariaDB da error (Can't update table in stored function/trigger because it is already used).
-- LA SOLUCIÓN ASIR CORRECTA ES "BEFORE UPDATE" e interceptar el valor NEW:
DELIMITER $
CREATE TRIGGER trg_recalcular_envio BEFORE UPDATE ON pedidos FOR EACH ROW
BEGIN
    IF OLD.cp != NEW.cp THEN
        SET NEW.gastos_envio = calcular_envio(NEW.cp); -- Función creada en la tarea anterior
    END IF;
END$
DELIMITER ;

-- EJERCICIO 3 (Seguridad ASIR - Evitar desastres)
DELIMITER $
CREATE TRIGGER trg_proteger_facturacion BEFORE DELETE ON pedidos FOR EACH ROW
BEGIN
    IF OLD.estado IN ('Entregado', 'Pagado') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ERROR ASIR: Prohibido borrar pedidos ya facturados o entregados.';
    END IF;
END$
DELIMITER ;

-- EJERCICIO 4 (Auditoría Correos)
CREATE TABLE auditoria_emails (
    id INT AUTO_INCREMENT PRIMARY KEY, id_cliente INT, 
    email_antiguo VARCHAR(100), email_nuevo VARCHAR(100), fecha DATETIME DEFAULT NOW(), db_user VARCHAR(50)
);
DELIMITER $
CREATE TRIGGER trg_auditar_email AFTER UPDATE ON clientes FOR EACH ROW
BEGIN
    IF OLD.email != NEW.email THEN
        INSERT INTO auditoria_emails (id_cliente, email_antiguo, email_nuevo, db_user)
        VALUES (NEW.id, OLD.email, NEW.email, USER());
    END IF;
END$
DELIMITER ;`
  }
  ,{
    id: 219, tipo: "tarea", nombre: "Tema 2: Tarea - Configuración Avanzada del SGBD (my.cnf)", modulo: "0377", curso: "2º ASIR", ra: "2", implementado: true, temaRef: 202,
    desc: `<h4 class="text-primary border-bottom border-primary pb-2 mb-3"><i class="fas fa-file-code me-2"></i>Configuración Avanzada del SGBD</h4>
<p class="mb-3">Un técnico ASIR debe saber no solo instalar un SGBD, sino <b>configurarlo</b> para el entorno en el que va a trabajar. En esta práctica vas a tocar de verdad el archivo de configuración de MariaDB y vas a verificar que tus cambios funcionan.</p>
<h5 class="mt-4 text-info"><i class="fas fa-tasks me-2"></i>Pasos a seguir</h5>
<ul class="mb-4 text-start">
  <li class="mb-2"><b>1. Localiza el archivo de configuración</b> de tu instancia de MariaDB (en Docker, monta un volumen para el <code>my.cnf</code>). Documenta la ruta exacta donde lo encuentras.</li>
  <li class="mb-2"><b>2. Modifica los siguientes parámetros</b> añadiéndolos o cambiándolos bajo el grupo <code>[mysqld]</code>:
    <ul class="mt-1">
      <li>Ajusta <code>max_connections</code> a <b>50</b>.</li>
      <li>Habilita el <code>slow_query_log</code> con un umbral de <b>1 segundo</b>.</li>
      <li>Configura <code>innodb_buffer_pool_size</code> al 50% de la RAM de tu máquina.</li>
    </ul>
  </li>
  <li class="mb-2"><b>3. Reinicia el servicio</b> y verifica que arrancó sin errores.</li>
  <li class="mb-2"><b>4. Comprueba con <code>SHOW VARIABLES</code></b> que cada uno de los tres parámetros tiene el valor que has configurado.</li>
  <li class="mb-2"><b>5. Cambia <code>max_connections</code> a 100 en caliente</b> usando <code>SET GLOBAL</code> <i>sin reiniciar</i>. Documenta la diferencia entre cambiar en caliente y cambiar en el <code>my.cnf</code>.</li>
  <li class="mb-2"><b>6. Genera una consulta lenta artificialmente</b> ejecutando un <code>SELECT SLEEP(2)</code> y comprueba que aparece registrada en el fichero de slow queries.</li>
</ul>
<div class="alert alert-info mt-4 bg-dark text-light border-info">
  <i class="fas fa-file-pdf me-2 text-info"></i><b>Entregable:</b> Documento Google (con tu nombre en el título y en el interior) que incluya: el contenido del bloque <code>[mysqld]</code> de tu <code>my.cnf</code>, capturas del <code>SHOW VARIABLES</code> antes y después de cada cambio, y la captura del log de slow queries con tu consulta de prueba registrada.
</div>`,
    rubricaDocente: [
      "Localización y edición del my.cnf (2 pts): El alumno demuestra saber dónde está el archivo y muestra su contenido modificado.",
      "SHOW VARIABLES antes/después (4 pts): Hay capturas que demuestran que los 3 parámetros cambiaron correctamente tras reiniciar.",
      "SET GLOBAL y explicación (2 pts): Comprende la diferencia entre cambio persistente (my.cnf) y temporal (SET GLOBAL). Explica por qué no son equivalentes.",
      "Slow Query Log (2 pts): El fichero de log contiene el registro de la consulta SLEEP(2) con su tiempo de ejecución."
    ],
    solucionDocente: `CHULETA RA2 (my.cnf):

# Ejemplo de bloque [mysqld] correcto:
[mysqld]
max_connections          = 50
slow_query_log           = 1
slow_query_log_file      = /var/log/mysql/mariadb-slow.log
long_query_time          = 1
innodb_buffer_pool_size  = 512M  # (adaptar a la RAM del alumno)

# Verificación:
SHOW VARIABLES LIKE 'max_connections';       -- debe mostrar 50
SHOW VARIABLES LIKE 'slow_query_log';        -- debe mostrar ON
SHOW VARIABLES LIKE 'innodb_buffer_pool%';   -- debe mostrar el valor en bytes

# Cambio en caliente:
SET GLOBAL max_connections = 100;
-- Verificar:
SHOW VARIABLES LIKE 'max_connections';  -- ahora 100

# Generar consulta lenta:
SELECT SLEEP(2);
-- Comprobar el fichero de log:
sudo tail -n 20 /var/log/mysql/mariadb-slow.log`
  }
  ,{
    id: 220, tipo: "tarea", nombre: "Tema 6: Tarea - BBDD Distribuida con Motor FEDERATED", modulo: "0377", curso: "2º ASIR", ra: "6", implementado: true, temaRef: 206,
    desc: `<h4 class="text-primary border-bottom border-primary pb-2 mb-3"><i class="fas fa-network-wired me-2"></i>Bases de Datos Distribuidas con Motor FEDERATED</h4>
<p class="mb-3">El motor <b>FEDERATED</b> de MariaDB permite acceder desde un servidor local a una tabla que reside físicamente en un servidor <b>remoto</b>. Para el usuario, la tabla parece local: puede consultarla con un SELECT normal, pero los datos viajan por la red desde otro servidor.</p>
<div class="alert alert-warning mb-4 bg-dark text-light border-warning">
  <i class="fas fa-info-circle me-2 text-warning"></i>Para esta práctica necesitarás <b>dos instancias de MariaDB</b> (pueden ser dos contenedores Docker del RA1 en la misma máquina, o los servidores de dos compañeros de clase en la misma red).
</div>
<h5 class="mt-4 text-info"><i class="fas fa-server me-2"></i>Pasos</h5>
<ul class="mb-4 text-start">
  <li class="mb-2"><b>1. Habilita el motor FEDERATED en Nodo B</b> (el que accederá remotamente): añade <code>federated</code> bajo <code>[mysqld]</code> en el <code>my.cnf</code> y reinicia. Comprueba con <code>SHOW ENGINES</code> que aparece habilitado.</li>
  <li class="mb-2"><b>2. En Nodo A (el servidor remoto)</b>: crea una base de datos y una tabla de prueba (puedes usar la tabla <code>clientes</code> del Arepazo). Crea un usuario específico con permiso de SELECT sobre esa tabla accesible desde la IP del Nodo B.</li>
  <li class="mb-2"><b>3. En Nodo B</b>: crea una tabla con estructura idéntica a la del Nodo A usando <code>ENGINE=FEDERATED CONNECTION='mysql://usuario:password@IP_NODO_A:3306/bd/tabla'</code>.</li>
  <li class="mb-2"><b>4. Prueba la distribución</b>: desde Nodo B, haz un <code>SELECT</code> sobre tu tabla FEDERATED. Los datos deben venir en tiempo real del Nodo A. Compruébalo insertando un registro nuevo directamente en el Nodo A y verificando que aparece en el SELECT del Nodo B.</li>
</ul>
<div class="alert alert-info mt-4 bg-dark text-light border-info">
  <i class="fas fa-file-pdf me-2 text-info"></i><b>Entregable:</b> Capturas que demuestren: (1) <code>SHOW ENGINES</code> con FEDERATED habilitado, (2) el <code>CREATE TABLE ... ENGINE=FEDERATED</code> ejecutado sin error, (3) el <code>SELECT</code> desde Nodo B devolviendo datos del Nodo A, y (4) la inserción en A reflejada en B.
</div>`,
    rubricaDocente: [
      "Habilitación del motor (2 pts): SHOW ENGINES demuestra que FEDERATED está activo en Nodo B.",
      "Usuario y permisos en Nodo A (2 pts): El usuario de conexión tiene permisos correctos y solo los necesarios (no GRANT ALL).",
      "Tabla FEDERATED creada (3 pts): El CREATE TABLE con ENGINE=FEDERATED y CONNECTION bien formada no produce errores.",
      "Datos sincronizados en tiempo real (3 pts): Inserción en Nodo A visible inmediatamente en el SELECT de Nodo B."
    ],
    solucionDocente: `CHULETA RA6 (Motor FEDERATED):

-- ══ EN NODO B: Habilitar el motor ══
-- Añadir al my.cnf bajo [mysqld]:
-- federated
-- Reiniciar y comprobar:
SHOW ENGINES;  -- Buscar FEDERATED con Support = YES

-- ══ EN NODO A (servidor remoto): Crear tabla y usuario ══
CREATE DATABASE federated_source;
USE federated_source;
CREATE TABLE clientes_remote (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100),
    email VARCHAR(100)
) ENGINE=InnoDB;
INSERT INTO clientes_remote (nombre, email) VALUES ('Ana Test', 'ana@test.com');

-- Usuario con acceso solo desde la IP del Nodo B
CREATE USER 'fed_user'@'IP_NODO_B' IDENTIFIED BY 'FedPass123!';
GRANT SELECT ON federated_source.clientes_remote TO 'fed_user'@'IP_NODO_B';
FLUSH PRIVILEGES;

-- ══ EN NODO B: Crear la tabla FEDERATED ══
CREATE TABLE clientes_federated (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100),
    email VARCHAR(100)
) ENGINE=FEDERATED
  CONNECTION='mysql://fed_user:FedPass123!@IP_NODO_A:3306/federated_source/clientes_remote';

-- Probar:
SELECT * FROM clientes_federated;   -- Debe devolver 'Ana Test'`
  }
  ,{
    id: 221, tipo: "tarea", nombre: "Tema 6: Tarea - Replicación Master-Slave en MariaDB (Docker)", modulo: "0377", curso: "2º ASIR", ra: "6", implementado: true, temaRef: 206,
    desc: `<h4 class="text-primary border-bottom border-primary pb-2 mb-3"><i class="fas fa-clone me-2"></i>Replicación Master-Slave en MariaDB</h4>
<p class="mb-3">Vamos a montar una topología de <b>Alta Disponibilidad</b> con dos instancias de MariaDB usando Docker Compose. El <b>Master</b> recibirá todas las escrituras y el <b>Slave</b> las replicará automáticamente. Cualquier INSERT en el Master aparecerá en el Slave sin que hagas nada.</p>
<h5 class="mt-4 text-info"><i class="fas fa-tasks me-2"></i>Pasos</h5>
<ul class="mb-4 text-start">
  <li class="mb-2"><b>1. Crea el archivo <code>docker-compose.yml</code></b> con dos servicios de MariaDB: uno con <code>server-id=1</code> y <code>log-bin</code> activado (Master), otro con <code>server-id=2</code> (Slave). Levántalos con <code>docker-compose up -d</code>.</li>
  <li class="mb-2"><b>2. Configura el Master:</b> crea un usuario <code>replica_user</code> con el permiso <code>GRANT REPLICATION SLAVE</code>. Ejecuta <code>SHOW MASTER STATUS</code> y <b>anota el File y el Position</b>.</li>
  <li class="mb-2"><b>3. Configura el Slave:</b> ejecuta <code>CHANGE MASTER TO</code> con los datos del paso anterior y lanza <code>START SLAVE</code>.</li>
  <li class="mb-2"><b>4. Verifica la replicación:</b> en el Slave, ejecuta <code>SHOW SLAVE STATUS\G</code> y confirma que tanto <code>Slave_IO_Running</code> como <code>Slave_SQL_Running</code> dicen <code>Yes</code>.</li>
  <li class="mb-2"><b>5. Prueba que funciona:</b> desde el Master, crea una tabla e inserta un registro. Conéctate al Slave y comprueba con un SELECT que el dato ha aparecido automáticamente.</li>
  <li class="mb-2"><b>6. Simula una caída:</b> para el contenedor del Master (<code>docker stop mariadb-master</code>). ¿Qué pasa con el Slave? Documenta qué muestra <code>SHOW SLAVE STATUS</code> cuando el Master está caído.</li>
</ul>
<div class="alert alert-info mt-4 bg-dark text-light border-info">
  <i class="fas fa-file-pdf me-2 text-info"></i><b>Entregable:</b> Capturas de: el <code>docker-compose.yml</code>, el <code>SHOW MASTER STATUS</code>, el <code>SHOW SLAVE STATUS\G</code> con ambos <i>Running: Yes</i>, la prueba de inserción en Master visible en Slave, y el estado del Slave cuando el Master está caído.
</div>`,
    rubricaDocente: [
      "docker-compose.yml (2 pts): El archivo levanta correctamente los dos servicios con server-id distintos y log-bin activo en el Master.",
      "Configuración del Master (2 pts): usuario replica_user creado con REPLICATION SLAVE. SHOW MASTER STATUS documentado.",
      "Configuración del Slave (2 pts): CHANGE MASTER TO correcto. SHOW SLAVE STATUS muestra ambos hilos en Yes.",
      "Prueba de inserción (2 pts): dato insertado en Master visible en Slave sin intervención manual.",
      "Simulación de caída (2 pts): el alumno documenta el comportamiento del sistema ante la caída del Master y comprende el concepto de failover."
    ],
    solucionDocente: `CHULETA RA6 (Replicación Master-Slave con Docker):

# docker-compose.yml
version: '3.8'
services:
  mariadb-master:
    image: mariadb:10.11
    container_name: mariadb-master
    environment:
      MYSQL_ROOT_PASSWORD: rootpwd
      MYSQL_DATABASE: agenda
    command: ["mysqld","--server-id=1","--log-bin=mysql-bin","--bind-address=0.0.0.0"]
    ports: ["3306:3306"]

  mariadb-slave:
    image: mariadb:10.11
    container_name: mariadb-slave
    environment:
      MYSQL_ROOT_PASSWORD: rootpwd
    command: ["mysqld","--server-id=2","--bind-address=0.0.0.0"]
    ports: ["3307:3306"]
    depends_on: [mariadb-master]

# --- EN EL MASTER ---
docker exec -it mariadb-master mysql -u root -prootpwd
CREATE USER 'replica_user'@'%' IDENTIFIED BY 'replica_pass';
GRANT REPLICATION SLAVE ON *.* TO 'replica_user'@'%';
FLUSH PRIVILEGES;
SHOW MASTER STATUS;   -- anotar File y Position

# --- EN EL SLAVE ---
docker exec -it mariadb-slave mysql -u root -prootpwd
CHANGE MASTER TO
    MASTER_HOST='mariadb-master',
    MASTER_USER='replica_user',
    MASTER_PASSWORD='replica_pass',
    MASTER_LOG_FILE='mysql-bin.000001',
    MASTER_LOG_POS=328;  -- usar los valores reales del SHOW MASTER STATUS
START SLAVE;
SHOW SLAVE STATUS\G   -- Slave_IO_Running: Yes, Slave_SQL_Running: Yes

# --- PRUEBA ---
# En Master:
USE agenda;
CREATE TABLE test (id INT PRIMARY KEY, msg VARCHAR(50));
INSERT INTO test VALUES (1, 'Hola desde el Master');

# En Slave:
USE agenda;
SELECT * FROM test;   -- debe aparecer el registro

# --- CAÍDA DEL MASTER ---
docker stop mariadb-master
# En Slave: SHOW SLAVE STATUS muestra Last_IO_Error: "connection refused"`
  }
];


// ─────────────────────────────────────────────────────────
// BANCO DE EJERCICIOS (CARGADO DESDE FIREBASE FIRESTORE)
// Los enunciados y soluciones NO se almacenan en el repositorio público.
// Se cargan autenticados desde Firestore (colección banco_ejercicios_packs)
// y se sincronizan en el mismo array EJERCICIOS / window.EJERCICIOS.
// ─────────────────────────────────────────────────────────
const EJERCICIOS = [];
window.BLOQUES = BLOQUES;
window.EJERCICIOS = EJERCICIOS;
window.EJERCICIOS_DB = EJERCICIOS_DB;
window._ejerciciosLoaded = false;
window._ejerciciosSource = "empty";
window._ejerciciosVersion = null;

const EJERCICIOS_CACHE_KEY = "aprendersql_banco_ejercicios_v1";
let _ejerciciosLoadPromise = null;

function _replaceEjerciciosInPlace(list) {
  const sorted = [...list].sort((a, b) => Number(a.id) - Number(b.id));
  EJERCICIOS.splice(0, EJERCICIOS.length, ...sorted);
  window.EJERCICIOS = EJERCICIOS;
  return EJERCICIOS;
}

window.invalidateExercisesCache = function() {
  try {
    sessionStorage.removeItem(EJERCICIOS_CACHE_KEY);
  } catch (_) {}
};

window.loadGlobalExercisesDB = async function(fbArg = null, options = {}) {
  const forceRefresh = Boolean(options && options.forceRefresh);
  if (!forceRefresh && window._ejerciciosLoaded && EJERCICIOS.length > 0) {
    return EJERCICIOS;
  }
  if (!forceRefresh && _ejerciciosLoadPromise) {
    return _ejerciciosLoadPromise;
  }

  const fb = fbArg || window._fb;
  if (!fb || !fb.db) return EJERCICIOS;

  const { db, collection, getDocs, doc, getDoc } = fb;

  const runLoad = async () => {
    try {
      // 1) Comprobar versión en _meta (1 sola lectura) para reutilizar caché de sesión si no ha cambiado
      let remoteVersion = null;
      try {
        const metaSnap = await getDoc(doc(db, "banco_ejercicios_packs", "_meta"));
        if (metaSnap.exists()) {
          remoteVersion = metaSnap.data().version ?? null;
        }
      } catch (_) {}

      if (!forceRefresh && remoteVersion !== null) {
        try {
          const raw = sessionStorage.getItem(EJERCICIOS_CACHE_KEY);
          if (raw) {
            const cached = JSON.parse(raw);
            if (cached && cached.version === remoteVersion && Array.isArray(cached.ejercicios) && cached.ejercicios.length > 0) {
              _replaceEjerciciosInPlace(cached.ejercicios);
              window._ejerciciosLoaded = true;
              window._ejerciciosSource = "packs-cache";
              window._ejerciciosVersion = remoteVersion;
              return EJERCICIOS;
            }
          }
        } catch (_) {}
      }

      // 2) Cargar packs agrupados por BD desde banco_ejercicios_packs (~12 lecturas)
      const packsSnap = await getDocs(collection(db, "banco_ejercicios_packs"));
      const fromPacks = [];
      let metaVersionFromList = remoteVersion;
      packsSnap.forEach((d) => {
        if (d.id === "_meta") {
          const mv = d.data()?.version;
          if (mv !== undefined && mv !== null) metaVersionFromList = mv;
          return;
        }
        const data = d.data();
        if (Array.isArray(data?.ejercicios)) {
          for (const ex of data.ejercicios) fromPacks.push(ex);
        }
      });

      if (fromPacks.length > 0) {
        _replaceEjerciciosInPlace(fromPacks);
        window._ejerciciosLoaded = true;
        window._ejerciciosSource = "packs";
        window._ejerciciosVersion = metaVersionFromList;
        try {
          sessionStorage.setItem(EJERCICIOS_CACHE_KEY, JSON.stringify({
            version: metaVersionFromList,
            ejercicios: EJERCICIOS
          }));
        } catch (_) {}
        return EJERCICIOS;
      }

      // 3) Fallback retrocompatible: leer colección legacy banco_ejercicios si existe
      const legacySnap = await getDocs(collection(db, "banco_ejercicios"));
      const fromLegacy = [];
      legacySnap.forEach((d) => {
        const data = d.data();
        if (data && data.id !== undefined) fromLegacy.push(data);
      });

      if (fromLegacy.length > 0) {
        _replaceEjerciciosInPlace(fromLegacy);
        window._ejerciciosLoaded = true;
        window._ejerciciosSource = "legacy";
        window._ejerciciosVersion = null;
        return EJERCICIOS;
      }

      // 4) Banco aún vacío en Firestore
      _replaceEjerciciosInPlace([]);
      window._ejerciciosLoaded = true;
      window._ejerciciosSource = "empty";
      window._ejerciciosVersion = null;
      console.warn("[AprenderSQL] El banco de ejercicios en Firestore está vacío. Sube el backup JSON desde Admin > Ejercicios.");
      return EJERCICIOS;
    } catch (e) {
      console.error("[AprenderSQL] Error cargando banco de ejercicios desde Firestore:", e);
      return EJERCICIOS;
    } finally {
      _ejerciciosLoadPromise = null;
    }
  };

  _ejerciciosLoadPromise = runLoad();
  return _ejerciciosLoadPromise;
};

// ─────────────────────────────────────────────────────────
// CATÁLOGO DE MEDALLAS / LOGROS
// ─────────────────────────────────────────────────────────
window.MEDALLAS_CATALOGO = [
  // Hitos de Práctica
  { id: 'repaso_test', name: 'Mente Inquieta', desc: 'Realiza un test de repaso voluntario.', icon: '🧠', public: true },
  
  // Hitos de ejercicios resueltos
  { id: 'first_blood', name: 'Primera Sangre', desc: 'Resuelve tu primer ejercicio.', icon: '🩸', public: true },
  { id: 'novato_sql', name: 'Novato SQL', desc: 'Resuelve 10 ejercicios.', icon: '🔰', public: true },
  { id: 'aprendiz_sql', name: 'Aprendiz SQL', desc: 'Resuelve 25 ejercicios.', icon: '🎓', public: true },
  { id: 'experto_sql', name: 'Experto SQL', desc: 'Resuelve 50 ejercicios.', icon: '🛠️', public: true },
  { id: 'maestro_sql', name: 'Maestro SQL', desc: 'Resuelve 100 ejercicios.', icon: '👑', public: true },
  
  // Rachas
  { id: 'racha_3', name: 'En Racha (x3)', desc: 'Resuelve 3 ejercicios seguidos sin fallar.', icon: '🔥', public: true },
  { id: 'racha_5', name: 'Imparable (x5)', desc: 'Resuelve 5 ejercicios seguidos sin fallar.', icon: '🚀', public: true },
  { id: 'racha_10', name: 'Racha Épica (x10)', desc: 'Resuelve 10 ejercicios seguidos sin fallar.', icon: '⚡', public: true },
  { id: 'racha_20', name: 'Dios del SQL (x20)', desc: 'Resuelve 20 ejercicios seguidos sin fallar.', icon: '🎇', public: true },
  
  // Tiempo
  { id: 'madrugador', name: 'El Madrugador', desc: 'Resuelve un ejercicio entre las 6:00 y las 8:00 AM.', icon: '🌅', public: true },
  { id: 'nocturno', name: 'Ave Nocturna', desc: 'Resuelve un ejercicio entre las 00:00 y las 4:00 AM.', icon: '🦉', public: true },
  { id: 'fin_de_semana', name: 'Fin de Semana', desc: 'Resuelve un ejercicio en Sábado o Domingo.', icon: '🏖️', public: true },
  
  // Cláusulas DQL
  { id: 'order_by', name: 'Orden y Progreso', desc: 'Usa la cláusula ORDER BY correctamente.', icon: '📋', public: true },
  { id: 'group_by', name: 'El Agrupador', desc: 'Usa la cláusula GROUP BY.', icon: '📦', public: true },
  { id: 'having', name: 'El Exigente', desc: 'Usa la cláusula HAVING.', icon: '🔍', public: true },
  { id: 'join', name: 'Matchmaker', desc: 'Une dos tablas usando JOIN.', icon: '🔗', public: true },
  { id: 'left_join', name: 'El Zurdo', desc: 'Une dos tablas usando LEFT JOIN.', icon: '👈', public: true },
  { id: 'subconsulta', name: 'Inception', desc: 'Usa una subconsulta (un SELECT dentro de otro).', icon: '🌀', public: true },
  { id: 'like', name: 'El Detective', desc: 'Usa LIKE para buscar un patrón de texto.', icon: '🕵️', public: true },
  { id: 'in', name: 'En la Lista', desc: 'Filtra resultados usando IN.', icon: '📜', public: true },
  { id: 'between', name: 'En Medio', desc: 'Filtra resultados usando BETWEEN.', icon: '↔️', public: true },
  
  // Funciones de Agregación
  { id: 'count', name: 'El Contable', desc: 'Usa la función COUNT().', icon: '🧮', public: true },
  { id: 'sum', name: 'La Suma de Todos', desc: 'Usa la función SUM().', icon: '➕', public: true },
  { id: 'avg', name: 'El Promedio', desc: 'Usa la función AVG().', icon: '⚖️', public: true },
  { id: 'max_min', name: 'Extremos', desc: 'Usa la función MAX() o MIN().', icon: '🏔️', public: true },
  
  // Modificadores
  { id: 'limit', name: 'El Límite', desc: 'Usa LIMIT para acotar los resultados.', icon: '🚧', public: true },
  { id: 'distinct', name: 'Único y Diferente', desc: 'Usa DISTINCT para eliminar duplicados.', icon: '🦄', public: true },
  { id: 'union', name: 'Fusión', desc: 'Usa UNION para combinar consultas.', icon: '🤝', public: true },
  
  // DML / DDL
  { id: 'insert', name: 'Creador de Datos', desc: 'Ejecuta un INSERT válido.', icon: '📥', public: true },
  { id: 'update', name: 'El Modificador', desc: 'Ejecuta un UPDATE válido.', icon: '🖍️', public: true },
  { id: 'delete', name: 'El Destructor', desc: 'Ejecuta un DELETE válido.', icon: '🗑️', public: true },

  // Ocultas
  { id: 'grita_sql', name: 'El Grita-SQL', desc: 'Resuelve un ejercicio con toda la consulta en MAYÚSCULAS.', icon: '🗣️', public: false },
  { id: 'minimalista', name: 'El Minimalista', desc: 'Resuelve un ejercicio usando un 30% menos de caracteres que la solución.', icon: '✂️', public: false },
  { id: 'bobby_tables', name: 'Little Bobby Tables', desc: 'Intenta ejecutar un DROP TABLE donde no tocaba.', icon: '🏴‍☠️', public: false },
  { id: 'persistente', name: 'El Persistente', desc: 'Falla más de 5 veces seguidas en un mismo ejercicio antes de conseguirlo.', icon: '🧗', public: false },
  { id: 'cabezota', name: 'El Cabezota', desc: 'Falla 10 veces seguidas en el mismo ejercicio.', icon: '🧱', public: false },
  { id: 'error_sintaxis', name: 'Ups...', desc: 'Provoca tu primer error de sintaxis SQLite.', icon: '💥', public: false },
  { id: 'comentario', name: 'El Documentador', desc: 'Añade un comentario en tu consulta usando -- o /* */', icon: '📝', public: false },
  { id: 'spanglish', name: 'El Traductor', desc: 'Usa AS para renombrar una columna.', icon: '🏷️', public: false },
  
  // Exámenes y Repaso
  { id: 'examen_test', name: 'Superviviente de Test', desc: 'Completa tu primer examen tipo test.', icon: '📝', public: true },
  { id: 'examen_perfecto', name: 'El Sabio', desc: 'Saca más de un 9 en un examen tipo test.', icon: '🎓', public: true },
  { id: 'examen_3', name: 'Veterano de Guerra', desc: 'Completa 3 exámenes tipo test.', icon: '⚔️', public: true },
  { id: 'examen_5', name: 'Gladiador', desc: 'Completa 5 exámenes tipo test.', icon: '🛡️', public: true },
  { id: 'examen_perfecto_3', name: 'Genio Indiscutible', desc: 'Saca más de un 9 en 3 exámenes tipo test.', icon: '✨', public: true },
  { id: 'repaso_5', name: 'Estudiante Constante', desc: 'Realiza 5 tests de repaso.', icon: '📚', public: true },
  { id: 'repaso_10', name: 'Rata de Biblioteca', desc: 'Realiza 10 tests de repaso.', icon: '📖', public: true },
  { id: 'repaso_25', name: 'Erudito', desc: 'Realiza 25 tests de repaso.', icon: '🦉', public: true },

  // Juegos SQL: ¿Quién es Quién SQL?
  { id: 'wiw_1', name: 'Primer Sospechoso', desc: 'Gana tu primera partida en ¿Quién es Quién SQL?.', icon: '🔍', public: true },
  { id: 'wiw_3', name: 'Sabueso WHERE', desc: 'Gana 3 partidas en ¿Quién es Quién SQL?.', icon: '🕵️', public: true },
  { id: 'wiw_5', name: 'Inspector de Tablas', desc: 'Gana 5 partidas en ¿Quién es Quién SQL?.', icon: '🔎', public: true },
  { id: 'wiw_10', name: 'Sherlock SQL', desc: 'Gana 10 partidas en ¿Quién es Quién SQL?.', icon: '🕶️', public: true },
  { id: 'wiw_20', name: 'Leyenda del Interrogatorio', desc: 'Gana 20 partidas en ¿Quién es Quién SQL?.', icon: '🏆', public: true },
  { id: 'wiw_eficiente', name: 'Búsqueda Binaria', desc: 'Descubre al personaje oculto en 5 consultas o menos y sin errores de sintaxis.', icon: '🎯', public: true },
  { id: 'wiw_sin_errores', name: 'Cirujano del SELECT', desc: 'Gana una partida de ¿Quién es Quién SQL? sin cometer ningún error de sintaxis.', icon: '💎', public: true },
  { id: 'wiw_delete_egg', name: '¡Pon el WHERE en el DELETE!', desc: 'Intentaste borrar la tabla de sospechosos en ¿Quién es Quién SQL?.', icon: '🎵', public: false },
  { id: 'wiw_live_oro', name: 'Oro en Vivo SQL', desc: 'Consigue el 1º puesto (medalla de Oro) en una partida En Vivo de ¿Quién es Quién SQL?.', icon: '🥇', public: true },
  { id: 'wiw_live_plata', name: 'Plata en Vivo SQL', desc: 'Consigue el 2º puesto (medalla de Plata) en una partida En Vivo de ¿Quién es Quién SQL?.', icon: '🥈', public: true },
  { id: 'wiw_live_bronce', name: 'Bronce en Vivo SQL', desc: 'Consigue el 3º puesto (medalla de Bronce) en una partida En Vivo de ¿Quién es Quién SQL?.', icon: '🥉', public: true },
  { id: 'wiw_live_podio_3', name: 'Habitual del Podio', desc: 'Acumula 3 medallas de podio (oro, plata o bronce) en partidas En Vivo de ¿Quién es Quién SQL?.', icon: '🏅', public: true },
  { id: 'wiw_live_podio_5', name: 'Coleccionista en Vivo', desc: 'Acumula 5 medallas de podio (oro, plata o bronce) en partidas En Vivo de ¿Quién es Quién SQL?.', icon: '🎖️', public: true },
  { id: 'wiw_live_podio_10', name: 'Leyenda del Directo', desc: 'Acumula 10 medallas de podio (oro, plata o bronce) en partidas En Vivo de ¿Quién es Quién SQL?.', icon: '👑', public: true },
  { id: 'wiw_live_tricampeon', name: 'Tricampeón SQL en Vivo', desc: 'Consigue 3 medallas de Oro (1º puesto) en partidas En Vivo de ¿Quién es Quién SQL?.', icon: '🏆', public: true },
  { id: 'wiw_live_impecable', name: 'Precisión Quirúrgica en Vivo', desc: 'Sube al podio en una partida En Vivo de ¿Quién es Quién SQL? sin ninguna consulta roja.', icon: '✨', public: true },

  // Juegos SQL: SQL Arcade
  { id: 'arcade_1', name: 'Insert Coin', desc: 'Supera tu primer nivel en SQL Arcade.', icon: '🕹️', public: true },
  { id: 'arcade_m1', name: 'Capitán de Bahía SELECT', desc: 'Completa los 4 niveles del Mundo 1 (SELECT, DISTINCT, AS, ORDER BY) en SQL Arcade.', icon: '🌊', public: true },
  { id: 'arcade_m2', name: 'Artillero del Cinturón WHERE', desc: 'Completa los 4 niveles del Mundo 2 (WHERE, BETWEEN, IN, IS NULL, LIKE) en SQL Arcade.', icon: '🎯', public: true },
  { id: 'arcade_m3', name: 'Estratega de la Nebulosa', desc: 'Completa los 4 niveles del Mundo 3 (AND, OR, NOT y paréntesis) en SQL Arcade.', icon: '🧠', public: true },
  { id: 'arcade_m4', name: 'Maestro del Astillero', desc: 'Completa los 4 niveles del Mundo 4 (COUNT, SUM, AVG, GROUP BY y HAVING) en SQL Arcade.', icon: '⚓', public: true },
  { id: 'arcade_m5', name: 'Arquitecto del Puente', desc: 'Completa los 4 niveles del Mundo 5 (INNER JOIN, LEFT JOIN y Anti-Join) en SQL Arcade.', icon: '🌉', public: true },
  { id: 'arcade_m6', name: 'Emperador de SQL Arcade', desc: 'Completa los 6 Mundos (24 niveles y 72 oleadas) de SQL Arcade.', icon: '👑', public: true },
  { id: 'arcade_perfect', name: '3 Estrellas Arcade', desc: 'Supera un nivel de SQL Arcade con 3 estrellas (sin fallos ni pistas).', icon: '⭐', public: true },

  // Juegos SQL: Query Fighter
  { id: 'qf_1', name: 'Primer K.O.', desc: 'Derrota a tu primer jefe en Query Fighter.', icon: '🥊', public: true },
  { id: 'qf_3', name: 'Aspirante al Cinturón', desc: 'Derrota a 3 jefes distintos en Query Fighter.', icon: '🔥', public: true },
  { id: 'qf_all', name: 'Campeón Indiscutible SQL', desc: 'Derrota a los 6 jefes de Query Fighter.', icon: '👑', public: true },
  { id: 'qf_rank_s', name: 'Rango S', desc: 'Derrota a un jefe en Query Fighter con Rango S (combate perfecto sin fallos).', icon: '⚡', public: true },
  { id: 'qf_boss_rush', name: 'Superviviente Boss Rush', desc: 'Completa el modo Boss Rush de Query Fighter derrotando a los 6 jefes seguidos.', icon: '💀', public: true },

  // Juegos SQL: GTASQL: Neo-Sevilla
  { id: 'gta_act1', name: 'Novato de Los Muelles', desc: 'Completa el Acto I (Misiones 1 a 6) en GTASQL: Neo-Sevilla.', icon: '🔫', public: true },
  { id: 'gta_act2', name: 'Capo del Puerto', desc: 'Completa el Acto II (Misiones 7 a 12) en GTASQL: Neo-Sevilla.', icon: '🚢', public: true },
  { id: 'gta_act3', name: 'Asalto al Casino', desc: 'Completa el Acto III (Misiones 13 a 18) en GTASQL: Neo-Sevilla.', icon: '🎰', public: true },
  { id: 'gta_act4', name: 'Fantasma de la Red', desc: 'Completa el Acto IV (Misiones 19 a 24) en GTASQL: Neo-Sevilla.', icon: '💻', public: true },
  { id: 'gta_all', name: 'Rey de Neo-Sevilla', desc: 'Completa las 30 misiones de la campaña de GTASQL: Neo-Sevilla.', icon: '👑', public: true },
  { id: 'gta_clean', name: 'Sin Dejar Rastro', desc: 'Supera una misión de GTASQL: Neo-Sevilla sin pistas, sin errores previos y con 0 estrellas de búsqueda.', icon: '🕵️', public: true },

  // Juegos SQL: PokéSQL: Aventura en Kanto
  { id: 'poke_act1', name: 'Salido de Pueblo Paleta', desc: 'Completa el Acto I (Misiones 1 a 6) en PokéSQL: Aventura en Kanto.', icon: '🔴', public: true },
  { id: 'poke_act2', name: 'Retador de Gimnasios', desc: 'Completa el Acto II (Misiones 7 a 12) en PokéSQL: Aventura en Kanto.', icon: '🏅', public: true },
  { id: 'poke_act3', name: 'Azote del Team Rocket', desc: 'Completa el Acto III (Misiones 13 a 18) en PokéSQL: Aventura en Kanto.', icon: '🚀', public: true },
  { id: 'poke_act4', name: 'Héroe de Torre Silph', desc: 'Completa el Acto IV (Misiones 19 a 24) en PokéSQL: Aventura en Kanto.', icon: '🧬', public: true },
  { id: 'poke_all', name: 'Campeón de la Liga Kanto', desc: 'Completa las 30 misiones de PokéSQL: Aventura en Kanto y registra a Mew.', icon: '🏆', public: true },
  { id: 'poke_clean', name: 'Captura Crítica', desc: 'Supera una misión de PokéSQL: Aventura en Kanto a la primera, sin pistas ni errores SQL.', icon: '✨', public: true },

  // Juegos SQL: MineSQL: Bastión DCL (MariaDB RA3)
  { id: 'mine_t1', name: 'Minero de Carbón', desc: 'Pica los 15 bloques de Carbón (Gestión de Usuarios y Hosts) en MineSQL: Bastión DCL.', icon: '🪨', public: true },
  { id: 'mine_t2', name: 'Forjador de Hierro', desc: 'Pica los 15 bloques de Hierro (GRANT, REVOKE y Granularidad) en MineSQL: Bastión DCL.', icon: '⛓️', public: true },
  { id: 'mine_t3', name: 'Señor de los Roles', desc: 'Pica los 15 bloques de Oro (Modelo RBAC con Roles) en MineSQL: Bastión DCL.', icon: '🥇', public: true },
  { id: 'mine_t4', name: 'Guardián de Diamante', desc: 'Pica los 15 bloques de Diamante (Vistas, RLS, Rutinas y Sinónimos) en MineSQL: Bastión DCL.', icon: '💎', public: true },
  { id: 'mine_all', name: 'Arquitecto de Obsidiana', desc: 'Destruye los 80 bloques (75 menas y 5 Bloques Puerta) y conquista MineSQL: Bastión DCL.', icon: '🟣', public: true },
  { id: 'mine_clean', name: 'Pico de Seda', desc: 'Pica un bloque de Diamante u Obsidiana a la primera, sin pistas ni errores DCL.', icon: '⛏️', public: true },

  // Juegos SQL: FIFASQL 26: Mánager RA5 (Optimización de Bases de Datos)
  { id: 'fifa_first_train', name: 'Primer Entrenamiento RA5', desc: 'Resuelve tu primer ejercicio de optimización y mejora una estadística de tu plantilla en FIFASQL 26.', icon: '⚽', public: true },
  { id: 'fifa_sql_master', name: 'Ojeador Eficiente', desc: 'Completa 15 ejercicios de optimización de bases de datos en FIFASQL 26.', icon: '⚡', public: true },
  { id: 'fifa_index_pro', name: 'Arquitecto de Índices', desc: 'Completa 40 ejercicios de optimización de bases de datos en FIFASQL 26.', icon: '🎯', public: true },
  { id: 'fifa_ra5_legend', name: 'Míster Optimización', desc: 'Completa 80 ejercicios de optimización de bases de datos en FIFASQL 26.', icon: '🧠', public: true },
  { id: 'fifa_first_win', name: 'Debut Victorioso', desc: 'Gana tu primer partido como entrenador en FIFASQL 26.', icon: '🏆', public: true },
  { id: 'fifa_pvp_champ', name: 'Campeón de Clase', desc: 'Gana un partido PvP contra el equipo entrenado de un compañero de clase en FIFASQL 26.', icon: '👑', public: true },
  { id: 'fifa_cup_winner', name: 'Campeón de la Copa FIFASQL', desc: 'Gana un torneo oficial de eliminatorias FIFASQL 26 organizado por el docente en tu clase.', icon: '🏅', public: true },

  // Juegos SQL: La Oca SQL (Consultas Básicas de una sola tabla)
  { id: 'oca_first_win', name: '¡De Oca a Oca!', desc: 'Llega por primera vez al Jardín de la Oca (casilla 63) en La Oca SQL.', icon: '🦆', public: true },
  { id: 'oca_perfect', name: 'Consulta Impecable', desc: 'Completa una partida de La Oca SQL sin fallar ninguna consulta ni usar pistas.', icon: '✨', public: true },
  { id: 'oca_speed', name: 'Oca Relámpago', desc: 'Alcanza la casilla 63 en La Oca SQL en 15 tiradas de dado o menos.', icon: '⚡', public: true },
  { id: 'oca_survivor', name: 'Superviviente del Tablero', desc: 'Gana una partida de La Oca SQL tras superar al menos una penalización (Posada, Pozo, Cárcel, Laberinto o Calavera).', icon: '⛓️', public: true },
  { id: 'oca_master', name: 'Gran Maestro de la Oca', desc: 'Gana 5 partidas de La Oca SQL o resuelve 40 consultas únicas en el tablero.', icon: '👑', public: true },

  // Juegos SQL: La Oca SQL — Modo Competitivo En Vivo (PIN)
  { id: 'oca_live_oro', name: 'Oro en La Oca En Vivo', desc: 'Llega en 1º puesto al Jardín de la Oca (casilla 63) en una carrera competitiva En Vivo de La Oca SQL.', icon: '🥇', public: true },
  { id: 'oca_live_plata', name: 'Plata en La Oca En Vivo', desc: 'Consigue el 2º puesto en una carrera competitiva En Vivo de La Oca SQL.', icon: '🥈', public: true },
  { id: 'oca_live_bronce', name: 'Bronce en La Oca En Vivo', desc: 'Consigue el 3º puesto en una carrera competitiva En Vivo de La Oca SQL.', icon: '🥉', public: true },
  { id: 'oca_live_podio_3', name: 'Velocista del Tablero', desc: 'Consigue 3 podios (oro, plata o bronce) en carreras En Vivo de La Oca SQL.', icon: '🏅', public: true },
  { id: 'oca_live_tricampeon', name: 'Tricampeón de La Oca En Vivo', desc: 'Consigue 3 medallas de Oro (1º puesto) en carreras En Vivo de La Oca SQL.', icon: '🏆', public: true },
  { id: 'oca_live_impecable', name: 'Sprint Quirúrgico', desc: 'Sube al podio en una carrera En Vivo de La Oca SQL sin cometer ninguna consulta roja.', icon: '💎', public: true },

  // Juegos SQL: Archers of Nand (Arqueras de Nand · Duelo 1 vs 1)
  { id: 'nand_defender', name: 'Defensora del Valle de Nand', desc: 'Salva el Valle de Nand ganando una partida como las Arqueras en Archers of Nand.', icon: '🏹', public: true },
  { id: 'nand_warlord', name: 'Caudillo de la Horda', desc: 'Destruye 4 territorios y gana una partida controlando a la Horda Orca en Archers of Nand.', icon: '👹', public: true },
  { id: 'nand_sniper', name: 'Puntería Booleana', desc: 'Gana como las Arqueras en Archers of Nand sin cometer ni un solo disparo de fuego amigo.', icon: '🎯', public: true },
  { id: 'nand_duelist', name: 'Duelista de Nand 1 vs 1', desc: 'Gana un duelo 1 vs 1 Online contra un compañero de clase en Archers of Nand.', icon: '⚔️', public: true },
  { id: 'nand_master', name: 'Estratega del Valle', desc: 'Consigue 5 victorias en Archers of Nand dominando los operadores lógicos SQL.', icon: '👑', public: true }
];
