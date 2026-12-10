import { initTaskPage } from './auth.js';

let user, userDoc, db, fb;

initTaskPage().then(async res => {
  user = res.user; userDoc = res.userDoc; db = res.db; fb = res.fb;
  await loadTeoria();
}).catch(console.error);

async function loadTeoria() {
  const params = new URLSearchParams(window.location.search);
  const claseId = params.get('claseId');
  const bloqueId = parseInt(params.get('bloqueId'));
  
  // Allow teachers/admins to preview theory without a specific class
  if (!claseId && !(userDoc && ['admin', 'docente'].includes(userDoc.rol))) { 
      window.location.href = 'clases.html'; 
      return; 
  }
  
  const btnVolver = document.getElementById('btn-volver-tandas');
  btnVolver.onclick = () => {
    if (userDoc && ['admin', 'docente'].includes(userDoc.rol)) {
      if (claseId) {
          window.location.href = `../admin/clase.html?id=${claseId}`;
      } else {
          window.location.href = `../admin/roadmap.html`;
      }
    } else {
      window.location.href = `tandas.html?claseId=${claseId}`;
    }
  };
  
  let bloqueData = window.BLOQUES?.find(b => b.id === bloqueId);
  if (!bloqueData) {
    document.getElementById('teoria-wrapper').innerHTML = '<div class="alert alert-danger">Bloque no encontrado.</div>';
    return;
  }

  // Si se especifica claseId, cargar posibles personalizaciones del título y descripción
  if (claseId) {
    try {
      const snap = await fb.getDoc(fb.doc(db, 'clases', claseId));
      if (snap.exists()) {
        const cData = snap.data();
        if (cData.tareasOfflineConfig && cData.tareasOfflineConfig[bloqueId]) {
          const custom = cData.tareasOfflineConfig[bloqueId];
          bloqueData = {
            ...bloqueData,
            nombre: custom.nombre !== undefined ? custom.nombre : bloqueData.nombre,
            desc: custom.desc !== undefined ? custom.desc : bloqueData.desc,
            rubricaDocente: custom.rubricaDocente !== undefined ? custom.rubricaDocente : bloqueData.rubricaDocente,
            rubricaRaw: custom.rubricaRaw !== undefined ? custom.rubricaRaw : bloqueData.rubricaRaw
          };
        }
      }
    } catch(e) {
      console.warn("No se pudo cargar personalización de tarea para la clase:", e);
    }
  }
  
  document.getElementById('header-bloque-nombre').textContent = (bloqueData.tipo === 'tarea' ? 'Tarea: ' : 'Teoría: ') + bloqueData.nombre;
  
  // Si es una tarea offline (no tiene archivo de teoría propio)
  if (bloqueData.tipo === 'tarea') {
    let isGradeVisible = false;
    let studentGrade = null;
    let studentRubrica = null;

    if (claseId && user && user.uid) {
      try {
        const [visSnap, notasSnap] = await Promise.all([
          fb.getDoc(fb.doc(db, 'clases', claseId, 'config', 'visibilidad')),
          fb.getDoc(fb.doc(db, 'clases', claseId, 'notas', user.uid))
        ]);
        const visConfig = visSnap.exists() ? visSnap.data() : {};
        if (visConfig[`bloque:${bloqueId}`] === true) {
          isGradeVisible = true;
          if (notasSnap.exists()) {
            const notasData = notasSnap.data();
            if (notasData[`bloque:${bloqueId}`] !== undefined) {
              studentGrade = notasData[`bloque:${bloqueId}`];
            }
            if (notasData._rubricas && notasData._rubricas[`bloque:${bloqueId}`]) {
              studentRubrica = notasData._rubricas[`bloque:${bloqueId}`];
            }
          }
        }
      } catch(e) {
        console.warn("No se pudieron cargar notas del alumno en teoría:", e);
      }
    }

    let rubricaHtml = '';
    if (bloqueData.rubricaDocente && bloqueData.rubricaDocente.length > 0) {
      const isStructured = typeof bloqueData.rubricaDocente[0] === 'object';
      let rubricaBody = '';
      if (isStructured) {
        let lastB = null;
        rubricaBody = bloqueData.rubricaDocente.map((c, idx) => {
          let bHeader = '';
          if (c.bloque && c.bloque !== lastB) {
            lastB = c.bloque;
            bHeader = `<div class="bg-primary bg-opacity-25 text-info fw-bold px-3 py-2 rounded mt-3 mb-2 border border-primary border-opacity-25"><i class="fas fa-layer-group me-2"></i>${c.bloque}</div>`;
          }
          const cod = c.codigo || `C${idx + 1}`;
          const savedPt = (isGradeVisible && studentRubrica) ? (studentRubrica[idx] ?? null) : null;

          let nivelesHtml = '';
          if (c.niveles && c.niveles.length > 0) {
            nivelesHtml = `
              <div class="row row-cols-1 row-cols-md-4 g-2 mt-2">
                ${c.niveles.map(n => {
                  let badgeColor = 'bg-secondary';
                  const nl = n.nombre.toLowerCase();
                  if (nl.includes('mal')) badgeColor = 'bg-danger';
                  else if (nl.includes('reg')) badgeColor = 'bg-warning text-dark';
                  else if (nl.includes('muy') || nl.includes('excel')) badgeColor = 'bg-success';
                  else if (nl.includes('bien') || nl.includes('logrado')) badgeColor = 'bg-info text-dark';
                  
                  const isSelected = (savedPt !== null) && (Math.abs(n.pts - savedPt) < 0.001);
                  const activeClass = isSelected ? 'selected' : '';

                  return `
                    <div class="col">
                      <div class="p-2 rounded border bg-dark rubrica-level-card ${activeClass} h-100" style="font-size: 0.85rem;">
                        <div class="d-flex justify-content-between align-items-center mb-1">
                          <div class="d-flex align-items-center gap-1">
                            <span class="badge ${badgeColor}">${n.nombre}</span>
                            <span class="rubrica-check-badge"><i class="fas fa-check-circle me-1"></i>Obtenido</span>
                          </div>
                          <span class="fw-bold text-light">${Number(n.pts).toFixed(2)} pts</span>
                        </div>
                        <div class="text-light opacity-75 small" style="line-height: 1.3;">${n.desc || '—'}</div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `;
          }
          return `
            ${bHeader}
            <div class="card bg-black border-secondary mb-3 p-3">
              <div class="d-flex justify-content-between align-items-start">
                <div>
                  <span class="badge bg-secondary me-2">${cod}</span>
                  <strong class="text-light">${c.criterio}</strong>
                  ${c.orientacion ? `<div class="text-muted small mt-1 fst-italic"><i class="fas fa-info-circle me-1"></i>${c.orientacion}</div>` : ''}
                </div>
                <div class="d-flex align-items-center gap-2">
                  ${savedPt !== null ? `<span class="badge bg-dark border border-secondary text-warning fs-6">${Number(savedPt).toFixed(2)} pts</span>` : ''}
                  <span class="badge bg-secondary opacity-75 small">máx ${Number(c.maxPts).toFixed(2)}</span>
                </div>
              </div>
              ${nivelesHtml}
            </div>
          `;
        }).join('');
      } else {
        rubricaBody = `
          <ul class="list-group list-group-flush bg-transparent">
            ${bloqueData.rubricaDocente.map(r => `<li class="list-group-item bg-transparent text-light border-secondary"><i class="fas fa-check-circle text-warning me-2"></i>${r}</li>`).join('')}
          </ul>
        `;
      }
      
      const badgeHeader = (isGradeVisible && studentGrade !== null) 
        ? `<span class="badge bg-success fs-6">Nota Obtenida: ${parseFloat(studentGrade).toFixed(2)} / 10 pts</span>`
        : `<span class="badge bg-warning text-dark fs-6">10,00 Puntos</span>`;

      rubricaHtml = `
        <div class="card bg-black text-light border-warning mt-4 shadow">
          <div class="card-header bg-warning bg-opacity-10 border-warning text-warning fw-bold d-flex justify-content-between align-items-center py-3">
            <span><i class="fas fa-clipboard-check me-2"></i>Rúbrica de Evaluación de la Tarea</span>
            ${badgeHeader}
          </div>
          <div class="card-body p-4">
            ${rubricaBody}
          </div>
        </div>
      `;
    }

    let studentGradeBanner = '';
    if (isGradeVisible && studentGrade !== null) {
      const gNum = parseFloat(studentGrade);
      const gradeBadgeClass = gNum >= 9 ? 'bg-success' : gNum >= 5 ? 'bg-primary' : 'bg-danger';
      studentGradeBanner = `
        <div class="alert alert-info border-info d-flex justify-content-between align-items-center mb-4 p-3 shadow-sm rounded-3" style="background: rgba(13, 202, 240, 0.1);">
          <div class="d-flex align-items-center gap-3">
            <div class="display-6 text-info"><i class="fas fa-award"></i></div>
            <div>
              <h5 class="mb-0 fw-bold text-light">Tu Calificación: <span class="text-info">${gNum.toFixed(2)} / 10</span></h5>
              <span class="text-secondary small">Evaluado según la rúbrica mostrada a continuación</span>
            </div>
          </div>
          <div>
            <span class="badge fs-5 ${gradeBadgeClass} px-3 py-2">
              ${gNum >= 5 ? 'Superado' : 'No superado'}
            </span>
          </div>
        </div>
      `;
    }

    document.getElementById('teoria-wrapper').innerHTML = `
      <div class="container-fluid py-2">
        ${studentGradeBanner}
        <div class="card bg-black text-light border-secondary mb-4 shadow">
          <div class="card-header bg-dark border-secondary text-info fw-bold py-3">
            <i class="fas fa-tasks me-2"></i>Instrucciones y Enunciado
          </div>
          <div class="card-body fs-5 px-md-5 py-md-4" style="line-height: 1.6;">
            ${bloqueData.desc}
          </div>
        </div>
        ${rubricaHtml}
      </div>
    `;
    return;
  }
  
  // Si es teoría, cargamos el archivo HTML
  const url = `teoria/tema${bloqueId}.html?v=${new Date().getTime()}`;
  
  fetch(url)
    .then(response => {
      if (!response.ok) {
        throw new Error('No hay contenido teórico disponible aún para este bloque.');
      }
      return response.text();
    })
    .then(htmlContent => {
      document.getElementById('teoria-wrapper').innerHTML = htmlContent;
      
      // Inject practice test button
      if (bloqueData.modulo && bloqueData.ra) {
          const testBtnContainer = document.createElement('div');
          testBtnContainer.className = "text-center my-5 pb-5 border-top border-secondary pt-4";
          testBtnContainer.innerHTML = `
            <h4 class="text-white mb-3"><i class="fas fa-brain text-primary me-2"></i>¿Has entendido la teoría?</h4>
            <p class="text-secondary mb-4">Genera un test aleatorio de hasta 20 preguntas sobre este tema para comprobar tus conocimientos.</p>
            <button class="btn btn-outline-primary btn-lg" onclick="window.location.href='practica.html?modulo=${bloqueData.modulo}&ra=${bloqueData.ra}'">
                <i class="fas fa-play me-2"></i>Voy a probar mis conocimientos
            </button>
          `;
          document.getElementById('teoria-wrapper').appendChild(testBtnContainer);
      }
      
      if (typeof window.initInteractiveTheory === 'function') {
        window.initInteractiveTheory();
      }
      renderNomnomlDiagrams(document.getElementById('teoria-wrapper'));
      if (window.mermaid) {
        window.mermaid.run().catch(e => console.error("Mermaid error:", e));
      }
    })
    .catch(error => {
      document.getElementById('teoria-wrapper').innerHTML = `
        <div class="alert alert-warning">
          <i class="fas fa-tools me-2"></i> ${error.message}
        </div>
      `;
    });
}


window.imprimirTema = function() {
  window.print();
};

// ── DIAGRAMAS NOMNOML & UTILIDADES ─────────────────────────────
function renderNomnomlDiagrams(root = document) {
  if (!window.nomnoml || !root) return;
  const canvases = root.querySelectorAll('canvas.nomnoml-diagram[data-source-id]');
  canvases.forEach(canvas => {
    const srcId = canvas.getAttribute('data-source-id');
    const srcEl = document.getElementById(srcId);
    if (!srcEl) return;
    const source = srcEl.textContent.trim();
    if (!source) return;
    try {
      window.nomnoml.draw(canvas, source);
    } catch (e) {
      console.error('Nomnoml render error for ' + srcId + ':', e);
    }
  });
}

window.renderNomnomlDiagrams = renderNomnomlDiagrams;

window.openTeoriaSchemaModal = function(title, sourceId, sqlHref, sqlFilename) {
  const srcEl = document.getElementById(sourceId);
  const canvas = document.getElementById('teoria-schema-canvas');
  const titleEl = document.getElementById('teoria-schema-modal-title');
  const dlBtn = document.getElementById('teoria-schema-download-btn');
  const modalEl = document.getElementById('teoria-schema-modal');
  if (!srcEl || !canvas || !modalEl) return;

  if (titleEl) titleEl.textContent = title || 'Esquema de Base de Datos';
  if (dlBtn) {
    if (sqlHref) {
      dlBtn.href = sqlHref;
      dlBtn.setAttribute('download', sqlFilename || '');
      dlBtn.style.display = 'inline-block';
    } else {
      dlBtn.style.display = 'none';
    }
  }

  try {
    if (window.nomnoml) {
      window.nomnoml.draw(canvas, srcEl.textContent.trim());
    }
  } catch (e) {
    console.error('Nomnoml modal render error:', e);
  }

  bootstrap.Modal.getOrCreateInstance(modalEl).show();
};

window.copyCodeSnippet = function(btn, targetId) {
  const el = document.getElementById(targetId);
  if (!el) return;
  const text = el.textContent.trim();
  const originalHtml = btn.innerHTML;
  const showOk = () => {
    btn.innerHTML = '<i class="fas fa-check me-1"></i>¡Copiado!';
    btn.classList.add('btn-success');
    btn.classList.remove('btn-outline-info', 'btn-outline-light', 'btn-outline-secondary');
    setTimeout(() => {
      btn.innerHTML = originalHtml;
      btn.classList.remove('btn-success');
      btn.classList.add('btn-outline-info');
    }, 1800);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(showOk).catch(() => {
      fallbackCopy(text);
      showOk();
    });
  } else {
    fallbackCopy(text);
    showOk();
  }
};

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
}

// ── MODO PRESENTACION ──────────────────────────────────────────
let presentationMode = false;
let slides = [];
let currentSlideIndex = 0;

window.togglePresentation = function() {
    const overlay = document.getElementById('presentation-overlay');
    
    if (presentationMode) {
        // Cerrar
        presentationMode = false;
        overlay.style.display = 'none';
        document.body.classList.remove('presentation-active');
        document.getElementById('presentation-content').innerHTML = '';
        slides = [];
    } else {
        // Abrir
        presentationMode = true;
        overlay.style.display = 'flex';
        document.body.classList.add('presentation-active');
        
        buildSlides();
        currentSlideIndex = 0;
        showSlide(currentSlideIndex);
    }
};

function buildSlides() {
    slides = [];
    const container = document.getElementById('teoria-wrapper').firstElementChild || document.getElementById('teoria-wrapper');
    if (!container) return;
    
    let currentSlide = document.createElement('div');
    currentSlide.className = 'presentation-slide';
    
    let elementsToProcess = [];
    Array.from(container.children).forEach(child => {
        if (child.tagName.toLowerCase() === 'section') {
            Array.from(child.children).forEach(subchild => elementsToProcess.push(subchild));
        } else {
            elementsToProcess.push(child);
        }
    });

    // Clonamos cada nodo de nivel superior
    elementsToProcess.forEach(child => {
        // Ignorar modales y bloques script para no duplicar IDs en DOM
        if (child.tagName && child.tagName.toLowerCase() === 'script') return;
        if (child.classList && child.classList.contains('modal')) return;
        
        const splitTags = ['h1', 'h2', 'h3', 'h4'];
        let shouldSplit = splitTags.includes(child.tagName.toLowerCase());
        
        if (shouldSplit) {
            // Guardar la diapositiva anterior si tiene contenido
            if (currentSlide.innerHTML.trim() !== '') {
                slides.push(currentSlide);
            }
            // Iniciar nueva diapositiva
            currentSlide = document.createElement('div');
            currentSlide.className = 'presentation-slide';
        }
        
        // Clonar nodo con eventos no se puede facil, pero como es teoria pura html, cloneNode vale
        currentSlide.appendChild(child.cloneNode(true));
    });
    
    // Meter la ultima diapositiva
    if (currentSlide.innerHTML.trim() !== '') {
        slides.push(currentSlide);
    }
}

function showSlide(index) {
    const content = document.getElementById('presentation-content');
    const counter = document.getElementById('presentation-counter');
    
    content.innerHTML = '';
    
    if (slides[index]) {
        content.appendChild(slides[index]);
        renderNomnomlDiagrams(content);
    }
    
    counter.textContent = `${index + 1} / ${slides.length}`;
    
    // Scrollear arriba
    content.scrollTop = 0;
}

window.nextSlide = function() {
    if (currentSlideIndex < slides.length - 1) {
        currentSlideIndex++;
        showSlide(currentSlideIndex);
    }
};

window.prevSlide = function() {
    if (currentSlideIndex > 0) {
        currentSlideIndex--;
        showSlide(currentSlideIndex);
    }
};

// Controles de teclado
document.addEventListener('keydown', (e) => {
    if (!presentationMode) return;
    
    if (e.key === 'ArrowRight' || e.code === 'Space') {
        window.nextSlide();
    } else if (e.key === 'ArrowLeft') {
        window.prevSlide();
    } else if (e.key === 'Escape') {
        window.togglePresentation();
    }
});
