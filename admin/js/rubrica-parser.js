/**
 * rubrica-parser.js
 * Módulo para parsear, serializar y validar rúbricas de evaluación
 * Soporta CSV (;, ,, \t), Markdown (desglose o tabla) y formato lineal simple.
 */

export function parseNumber(val) {
  if (val === undefined || val === null || val === '') return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const cleaned = String(val).replace(/pts?/gi, '').replace(/\s+/g, '').replace(',', '.');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

export function parseCSVLine(line, delimiter = ';') {
  const result = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function detectCSVDelimiter(firstLine) {
  const semiCount = (firstLine.match(/;/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;
  
  if (semiCount >= commaCount && semiCount >= tabCount && semiCount > 0) return ';';
  if (tabCount > semiCount && tabCount >= commaCount) return '\t';
  if (commaCount > 0) return ',';
  return ';';
}

function normalizeHeader(h) {
  return (h || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '_');
}

/**
 * Parsea contenido CSV a estructura de rúbrica
 */
export function parseCSVToRubrica(text) {
  const rawLines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  if (rawLines.length === 0) return [];
  
  const delimiter = detectCSVDelimiter(rawLines[0]);
  const headers = parseCSVLine(rawLines[0], delimiter).map(normalizeHeader);
  
  // Buscar índices de columnas
  const findIdx = (patterns) => {
    return headers.findIndex(h => patterns.some(p => h.includes(p)));
  };
  
  const idxBloque = findIdx(['bloque', 'seccion', 'parte']);
  const idxCodigo = findIdx(['codigo', 'cod', 'id']);
  const idxCriterio = findIdx(['criterio', 'nombre', 'titulo', 'item']);
  const idxPeso = findIdx(['peso', 'max', 'puntos', 'valor']);
  
  const idxPtsMal = findIdx(['puntos_mal', 'pts_mal', 'pt_mal', 'mal_pt']);
  const idxDescMal = findIdx(['desc_mal', 'descripcion_mal', 'texto_mal']);
  
  const idxPtsReg = findIdx(['puntos_regular', 'pts_reg', 'pt_reg', 'puntos_reg']);
  const idxDescReg = findIdx(['desc_regular', 'desc_reg', 'descripcion_regular']);
  
  const idxPtsBien = findIdx(['puntos_bien', 'pts_bien', 'pt_bien']);
  const idxDescBien = findIdx(['desc_bien', 'descripcion_bien']);
  
  const idxPtsMuyBien = findIdx(['puntos_muy_bien', 'pts_muy_bien', 'pt_muy_bien', 'pts_mb']);
  const idxDescMuyBien = findIdx(['desc_muy_bien', 'descripcion_muy_bien', 'desc_mb']);
  
  const idxOrientacion = findIdx(['orientacion', 'enunciado', 'ayuda', 'nota']);
  
  const hasNamedHeaders = idxCriterio !== -1;
  const startRow = hasNamedHeaders ? 1 : 0;
  
  const criteria = [];
  
  for (let r = startRow; r < rawLines.length; r++) {
    const cols = parseCSVLine(rawLines[r], delimiter);
    if (!cols || cols.length < 3) continue;
    
    let bloque = '', codigo = '', criterio = '', maxPts = 0, orientacion = '';
    let niveles = [];
    
    if (hasNamedHeaders) {
      bloque = idxBloque !== -1 ? cols[idxBloque] : '';
      codigo = idxCodigo !== -1 ? cols[idxCodigo] : '';
      criterio = idxCriterio !== -1 ? cols[idxCriterio] : '';
      maxPts = idxPeso !== -1 ? parseNumber(cols[idxPeso]) : 0;
      orientacion = idxOrientacion !== -1 ? cols[idxOrientacion] : '';
      
      const ptsMal = idxPtsMal !== -1 ? parseNumber(cols[idxPtsMal]) : 0;
      const descMal = idxDescMal !== -1 ? cols[idxDescMal] : '';
      
      const ptsReg = idxPtsReg !== -1 ? parseNumber(cols[idxPtsReg]) : 0;
      const descReg = idxDescReg !== -1 ? cols[idxDescReg] : '';
      
      const ptsBien = idxPtsBien !== -1 ? parseNumber(cols[idxPtsBien]) : 0;
      const descBien = idxDescBien !== -1 ? cols[idxDescBien] : '';
      
      const ptsMuyBien = idxPtsMuyBien !== -1 ? parseNumber(cols[idxPtsMuyBien]) : (maxPts || 0);
      const descMuyBien = idxDescMuyBien !== -1 ? cols[idxDescMuyBien] : '';
      
      if (descMal || descReg || descBien || descMuyBien) {
        niveles = [
          { nombre: 'Mal', pts: ptsMal, desc: descMal },
          { nombre: 'Regular', pts: ptsReg, desc: descReg },
          { nombre: 'Bien', pts: ptsBien, desc: descBien },
          { nombre: 'Muy bien', pts: ptsMuyBien, desc: descMuyBien }
        ];
      }
    } else {
      // Posicional estándar: Bloque;Codigo;Criterio;Peso;PtsMal;DescMal;PtsReg;DescReg;PtsBien;DescBien;PtsMuyBien;DescMuyBien;Orientacion
      bloque = cols[0] || '';
      codigo = cols[1] || '';
      criterio = cols[2] || '';
      maxPts = parseNumber(cols[3]);
      
      if (cols.length >= 12) {
        niveles = [
          { nombre: 'Mal', pts: parseNumber(cols[4]), desc: cols[5] || '' },
          { nombre: 'Regular', pts: parseNumber(cols[6]), desc: cols[7] || '' },
          { nombre: 'Bien', pts: parseNumber(cols[8]), desc: cols[9] || '' },
          { nombre: 'Muy bien', pts: parseNumber(cols[10]), desc: cols[11] || '' }
        ];
        orientacion = cols[12] || '';
      }
    }
    
    if (criterio) {
      if (maxPts === 0 && niveles.length > 0) {
        maxPts = Math.max(...niveles.map(n => n.pts));
      }
      criteria.push({
        bloque: bloque || '',
        codigo: codigo || '',
        criterio: criterio,
        maxPts: maxPts,
        orientacion: orientacion || '',
        niveles: niveles
      });
    }
  }
  
  return criteria;
}

/**
 * Parsea contenido Markdown (desglose o tablas) a estructura de rúbrica
 */
export function parseMarkdownToRubrica(text) {
  const lines = text.split(/\r?\n/);
  const tableCriteria = [];
  const breakdownCriteria = [];
  
  let currentBloque = '';
  let currentCriterion = null;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    // Detección de Bloque / Sección (ej: "### PARTE A: Presentación PDF (7,0 pts)" o "**A. Presentación PDF**")
    const bloqueMatch = line.match(/^#{2,3}\s+(?:PARTE\s+)?([A-Za-z0-9IVX]+[:.]?\s*[^#\n]+)/i);
    if (bloqueMatch && !line.toLowerCase().includes('desglose') && !line.toLowerCase().includes('estructura') && !line.toLowerCase().includes('evaluacion') && !line.toLowerCase().includes('evaluación')) {
      if (currentCriterion) {
        breakdownCriteria.push(currentCriterion);
        currentCriterion = null;
      }
      currentBloque = bloqueMatch[1].trim();
      continue;
    }
    
    // Detección de Criterio con encabezado #### o ### (ej: "#### Criterio 1: Selección del SGBD (0,50 pts)")
    // o "#### Criterio 9: Control y ajuste estricto del tiempo (5 minutos) (1,00 pt)"
    let critHeaderMatch = line.match(/^#{3,5}\s+(?:(?:Criterio|C)\s*([0-9A-Za-z]+)\s*[:.-]\s*)?(.*?)(?:\s*\(([\d.,]+)\s*pts?\))\s*$/i);
    if (!critHeaderMatch) {
      critHeaderMatch = line.match(/^#{3,5}\s+(?:(?:Criterio|C)\s*([0-9A-Za-z]+)\s*[:.-]\s*)?(.*)$/i);
    }
    if (critHeaderMatch && critHeaderMatch[2] && !critHeaderMatch[2].toLowerCase().includes('desglose') && !critHeaderMatch[2].toLowerCase().includes('estructura') && !critHeaderMatch[2].toLowerCase().includes('rúbrica')) {
      if (currentCriterion) breakdownCriteria.push(currentCriterion);
      
      const rawCode = critHeaderMatch[1] ? (critHeaderMatch[1].toLowerCase().startsWith('c') ? critHeaderMatch[1].toUpperCase() : 'C' + critHeaderMatch[1]) : '';
      const rawTitle = critHeaderMatch[2].trim();
      const rawWeight = critHeaderMatch[3] ? parseNumber(critHeaderMatch[3]) : 0;
      
      currentCriterion = {
        bloque: currentBloque || '',
        codigo: rawCode || '',
        criterio: rawTitle,
        maxPts: rawWeight,
        orientacion: '',
        niveles: []
      };
      continue;
    }
    
    // Orientación pedagógica / aclaración del enunciado (ej: "*El enunciado exige...*")
    if (currentCriterion && (line.startsWith('*') || line.startsWith('_')) && (line.endsWith('*') || line.endsWith('_')) && !line.includes('**')) {
      const cleanOrientacion = line.replace(/^[*_]+|[*_]+$/g, '').trim();
      currentCriterion.orientacion = currentCriterion.orientacion ? currentCriterion.orientacion + ' ' + cleanOrientacion : cleanOrientacion;
      continue;
    }
    
    // Nivel de desempeño: "- **Mal (0,00 pts)**: Elige uno de los 5 grandes..." o "* **Bien (0,35 pts)**: ..."
    const nivelMatch = line.match(/^[-*+]\s*\*\*([^*]+?)(?:\s*\(([\d.,]+)\s*pts?\))?\*\*\s*[:.-]?\s*(.*)$/i);
    if (nivelMatch && currentCriterion) {
      const nombreNivel = nivelMatch[1].trim();
      const ptsNivel = parseNumber(nivelMatch[2]);
      const descNivel = nivelMatch[3].trim();
      
      currentCriterion.niveles.push({
        nombre: nombreNivel,
        pts: ptsNivel,
        desc: descNivel
      });
      
      if (ptsNivel > currentCriterion.maxPts) {
        currentCriterion.maxPts = ptsNivel;
      }
      continue;
    }
    
    // Formato de tabla Markdown: | Bloque | Criterio | Mal | Regular | Bien | Muy bien | Peso Máx. |
    if (line.startsWith('|') && line.endsWith('|')) {
      const cells = line.split('|').slice(1, -1).map(c => c.trim());
      if (cells.length >= 4 && !cells[0].includes('---') && !cells[1].includes('---')) {
        // Ignorar fila de cabecera si contiene 'criterio' o 'bloque' o 'total'
        const lower = cells.join(' ').toLowerCase();
        if (lower.includes('total') || (lower.includes('criterio') && (lower.includes('peso') || lower.includes('bien') || lower.includes('mal')))) {
          continue;
        }
        
        // Comprobar si es fila de datos de tabla
        if (cells.length >= 6) {
          const bName = cells[0].replace(/\*\*/g, '').trim();
          const cRaw = cells[1].replace(/\*\*/g, '').trim();
          
          let cod = '';
          let cTitle = cRaw;
          const codMatch = cRaw.match(/^([C]\d+)[.:]\s*(.+)$/i);
          if (codMatch) {
            cod = codMatch[1].toUpperCase();
            cTitle = codMatch[2].trim();
          }
          
          const pMal = parseNumber(cells[2]);
          const pReg = parseNumber(cells[3]);
          const pBien = parseNumber(cells[4]);
          const pMuyBien = parseNumber(cells[5]);
          const pMax = cells[6] ? parseNumber(cells[6]) : Math.max(pMal, pReg, pBien, pMuyBien);
          
          tableCriteria.push({
            bloque: bName || currentBloque,
            codigo: cod,
            criterio: cTitle,
            maxPts: pMax,
            orientacion: '',
            niveles: [
              { nombre: 'Mal', pts: pMal, desc: '' },
              { nombre: 'Regular', pts: pReg, desc: '' },
              { nombre: 'Bien', pts: pBien, desc: '' },
              { nombre: 'Muy bien', pts: pMuyBien, desc: '' }
            ]
          });
          continue;
        }
      }
    }
  }
  
  if (currentCriterion) breakdownCriteria.push(currentCriterion);
  
  // Si encontramos desglose detallado con descripciones, priorizarlo
  if (breakdownCriteria.length > 0) {
    // Si algún criterio no tenía bloque pero la tabla sí, enriquecerlo
    breakdownCriteria.forEach((bc, idx) => {
      if (!bc.bloque && tableCriteria[idx]?.bloque) {
        bc.bloque = tableCriteria[idx].bloque;
      }
    });
    return breakdownCriteria;
  }
  
  return tableCriteria;
}

/**
 * Parsea formato lineal tradicional (ej: "Elección SGBD (0.5 pts): descripción")
 */
export function parseSimpleLinesToRubrica(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  const criteria = [];
  
  lines.forEach((line, idx) => {
    const cleanLine = line.replace(/^[-*•\d+.)\s]+/, '').trim();
    if (!cleanLine) return;
    
    let title = cleanLine;
    let maxPts = 1.0;
    let desc = '';
    
    const ptsMatch = cleanLine.match(/\(([\d.,]+)\s*pts?\)/i);
    if (ptsMatch) {
      maxPts = parseNumber(ptsMatch[1]);
      title = cleanLine.substring(0, ptsMatch.index).trim();
      const after = cleanLine.substring(ptsMatch.index + ptsMatch[0].length).replace(/^[:\s-]+/, '').trim();
      desc = after;
    } else if (cleanLine.includes(':')) {
      const parts = cleanLine.split(':');
      title = parts[0].trim();
      desc = parts.slice(1).join(':').trim();
    }
    
    criteria.push({
      bloque: '',
      codigo: 'C' + (idx + 1),
      criterio: title,
      maxPts: maxPts,
      orientacion: '',
      niveles: [
        { nombre: 'No logrado', pts: 0, desc: 'No presentado o incorrecto.' },
        { nombre: 'Logrado', pts: maxPts, desc: desc || 'Cumple con el criterio.' }
      ]
    });
  });
  
  return criteria;
}

/**
 * Función principal de detección y parseo
 */
export function parseRubricaInput(text) {
  if (!text || typeof text !== 'string') return [];
  const trimmed = text.trim();
  if (!trimmed) return [];
  
  // Detección de formato CSV (múltiples punto y coma o comas en la primera línea)
  const firstLine = trimmed.split(/\r?\n/)[0];
  const semiCount = (firstLine.match(/;/g) || []).length;
  if (semiCount >= 2) {
    const csvResult = parseCSVToRubrica(trimmed);
    if (csvResult.length > 0) return csvResult;
  }
  
  // Detección de formato Markdown (presencia de encabezados #, **, |)
  if (trimmed.includes('#') || trimmed.includes('|') || trimmed.includes('**')) {
    const mdResult = parseMarkdownToRubrica(trimmed);
    if (mdResult.length > 0) return mdResult;
  }
  
  // Si aún no se detectó pero contiene comas o punto y coma
  if (trimmed.includes(';') || trimmed.includes(',')) {
    const csvResult = parseCSVToRubrica(trimmed);
    if (csvResult.length > 0) return csvResult;
  }
  
  // Por defecto, interpretar como lista de líneas simple
  return parseSimpleLinesToRubrica(trimmed);
}

/**
 * Convierte un array de criterios a Markdown
 */
export function rubricaToMarkdown(criteria, options = {}) {
  if (!Array.isArray(criteria) || criteria.length === 0) return '';
  
  const title = options.title || 'Rúbrica de Evaluación';
  let md = `# ${title}\n\n`;
  
  // Tabla resumen
  md += `| Bloque | Criterio | Mal | Regular | Bien | Muy bien | Peso Máx. |\n`;
  md += `|---|---|:---:|:---:|:---:|:---:|:---:|\n`;
  
  let totalPts = 0;
  criteria.forEach(c => {
    totalPts += (c.maxPts || 0);
    const b = c.bloque ? `**${c.bloque}**` : '';
    const cod = c.codigo ? `**${c.codigo}.** ` : '';
    const name = `${cod}${c.criterio}`;
    
    const pMal = c.niveles?.find(n => n.nombre.toLowerCase() === 'mal')?.pts ?? 0;
    const pReg = c.niveles?.find(n => n.nombre.toLowerCase() === 'regular')?.pts ?? 0;
    const pBien = c.niveles?.find(n => n.nombre.toLowerCase() === 'bien')?.pts ?? 0;
    const pMuyBien = c.niveles?.find(n => n.nombre.toLowerCase() === 'muy bien' || n.nombre.toLowerCase() === 'excelente')?.pts ?? c.maxPts;
    
    md += `| ${b} | ${name} | ${pMal.toFixed(2).replace('.', ',')} | ${pReg.toFixed(2).replace('.', ',')} | ${pBien.toFixed(2).replace('.', ',')} | ${pMuyBien.toFixed(2).replace('.', ',')} | **${c.maxPts.toFixed(2).replace('.', ',')} pts** |\n`;
  });
  
  md += `| **TOTAL** | | | | | | **${totalPts.toFixed(2).replace('.', ',')} pts** |\n\n---\n\n`;
  md += `## Desglose Cualitativo de los Criterios\n\n`;
  
  // Agrupar por bloque
  let lastBloque = null;
  criteria.forEach((c, idx) => {
    if (c.bloque && c.bloque !== lastBloque) {
      md += `### ${c.bloque}\n\n`;
      lastBloque = c.bloque;
    }
    
    const num = c.codigo || `Criterio ${idx + 1}`;
    md += `#### ${num}: ${c.criterio} (${c.maxPts.toFixed(2).replace('.', ',')} pts)\n`;
    if (c.orientacion) {
      md += `*${c.orientacion}*\n`;
    }
    
    if (c.niveles && c.niveles.length > 0) {
      c.niveles.forEach(n => {
        md += `- **${n.nombre} (${n.pts.toFixed(2).replace('.', ',')} pts)**: ${n.desc}\n`;
      });
    }
    md += `\n`;
  });
  
  return md.trim();
}

/**
 * Convierte un array de criterios a CSV (; delimitado)
 */
export function rubricaToCSV(criteria) {
  if (!Array.isArray(criteria) || criteria.length === 0) return '';
  
  const headers = [
    'Bloque', 'Codigo', 'Criterio', 'Peso_Maximo',
    'Puntos_Mal', 'Desc_Mal',
    'Puntos_Regular', 'Desc_Regular',
    'Puntos_Bien', 'Desc_Bien',
    'Puntos_Muy_Bien', 'Desc_Muy_Bien',
    'Orientacion_Enunciado'
  ];
  
  const escapeCSV = (str) => {
    if (str === undefined || str === null) return '';
    const s = String(str);
    if (s.includes(';') || s.includes('"') || s.includes('\n')) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  };
  
  const formatNum = (n) => (n !== undefined && n !== null) ? Number(n).toFixed(2).replace('.', ',') : '0,00';
  
  const lines = [headers.join(';')];
  
  criteria.forEach(c => {
    const getLvl = (name) => c.niveles?.find(n => n.nombre.toLowerCase().includes(name)) || { pts: 0, desc: '' };
    const lMal = getLvl('mal');
    const lReg = getLvl('reg');
    const lBien = c.niveles?.find(n => n.nombre.toLowerCase() === 'bien') || { pts: 0, desc: '' };
    const lMuyBien = getLvl('muy') || getLvl('excel');
    
    const row = [
      escapeCSV(c.bloque || ''),
      escapeCSV(c.codigo || ''),
      escapeCSV(c.criterio || ''),
      formatNum(c.maxPts),
      formatNum(lMal.pts),
      escapeCSV(lMal.desc || ''),
      formatNum(lReg.pts),
      escapeCSV(lReg.desc || ''),
      formatNum(lBien.pts),
      escapeCSV(lBien.desc || ''),
      formatNum(lMuyBien.pts || c.maxPts),
      escapeCSV(lMuyBien.desc || ''),
      escapeCSV(c.orientacion || '')
    ];
    lines.push(row.join(';'));
  });
  
  return lines.join('\n');
}

/**
 * Valida la consistencia de la rúbrica y calcula totales
 */
export function validateRubrica(criteria) {
  if (!Array.isArray(criteria) || criteria.length === 0) {
    return { valid: false, total: 0, errors: ['La rúbrica no contiene ningún criterio válido.'], warnings: [] };
  }
  
  const errors = [];
  const warnings = [];
  let total = 0;
  
  criteria.forEach((c, idx) => {
    const itemNum = c.codigo || `#${idx + 1}`;
    if (!c.criterio || !c.criterio.trim()) {
      errors.push(`El criterio ${itemNum} no tiene título.`);
    }
    const pts = parseFloat(c.maxPts);
    if (isNaN(pts) || pts <= 0) {
      warnings.push(`El criterio ${itemNum} (${c.criterio}) tiene peso 0.`);
    } else {
      total += pts;
    }
    
    if (c.niveles && c.niveles.length > 0) {
      const maxLvl = Math.max(...c.niveles.map(n => n.pts));
      if (Math.abs(maxLvl - pts) > 0.01) {
        warnings.push(`En el criterio ${itemNum}, el nivel más alto (${maxLvl}) difiere del peso máximo asignado (${pts}).`);
      }
    }
  });
  
  total = parseFloat(total.toFixed(2));
  if (Math.abs(total - 10) > 0.01) {
    warnings.push(`La suma total de los criterios es ${total} pts (lo habitual son 10,00 pts).`);
  }
  
  return {
    valid: errors.length === 0,
    total: total,
    errors: errors,
    warnings: warnings
  };
}

if (typeof window !== 'undefined') {
  window.RubricaParser = {
    parseRubricaInput,
    parseCSVToRubrica,
    parseMarkdownToRubrica,
    parseSimpleLinesToRubrica,
    rubricaToMarkdown,
    rubricaToCSV,
    validateRubrica,
    parseNumber
  };
}
