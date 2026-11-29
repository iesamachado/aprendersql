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
                  return `
                    <div class="col">
                      <div class="p-2 rounded border border-secondary bg-dark bg-opacity-50 h-100" style="font-size: 0.85rem;">
                        <div class="d-flex justify-content-between align-items-center mb-1">
                          <span class="badge ${badgeColor}">${n.nombre}</span>
                          <span class="fw-bold text-light">${Number(n.pts).toFixed(2)} pts</span>
                        </div>
                        <div class="text-light opacity-75">${n.desc || '—'}</div>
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
                <span class="badge bg-warning text-dark fs-6">${Number(c.maxPts).toFixed(2)} pts</span>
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
      
      rubricaHtml = `
        <div class="card bg-black text-light border-warning mt-4 shadow">
          <div class="card-header bg-warning bg-opacity-10 border-warning text-warning fw-bold d-flex justify-content-between align-items-center py-3">
            <span><i class="fas fa-clipboard-check me-2"></i>Rúbrica de Evaluación de la Tarea</span>
            <span class="badge bg-warning text-dark fs-6">10,00 Puntos</span>
          </div>
          <div class="card-body p-4">
            ${rubricaBody}
          </div>
        </div>
      `;
    }

    document.getElementById('teoria-wrapper').innerHTML = `
      <div class="container-fluid py-2">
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
        // Ignorar modales para no duplicarlos en DOM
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
