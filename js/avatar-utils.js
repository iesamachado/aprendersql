/**
 * js/avatar-utils.js
 * Motor compartido de avatares DiceBear v9 (estilo avataaars) para toda la plataforma AprenderSQL:
 * - Avatares de usuarios (personalizables y deterministas por defecto)
 * - Caras deterministas para los 12 tripulantes de SQL Arcade
 * - Modal interactivo de personalización de avatar compatible con modo oscuro y modo claro
 */

let dicebearLib = null;
let dicebearPromise = null;
const svgStringCache = new Map();
const dataUrlCache = new Map();

export const AVATAR_OPTIONS = {
  top: [
    { value: 'shortFlat',     label: 'Corto liso' },
    { value: 'shortCurly',    label: 'Corto rizado' },
    { value: 'shortWaved',    label: 'Corto ondulado' },
    { value: 'shortRound',    label: 'Corto redondeado' },
    { value: 'straight01',    label: 'Largo liso' },
    { value: 'straight02',    label: 'Media melena' },
    { value: 'curly',         label: 'Largo rizado' },
    { value: 'bob',           label: 'Corte Bob' },
    { value: 'bun',           label: 'Moño alto' },
    { value: 'fro',           label: 'Afro' },
    { value: 'shaggy',        label: 'Despeinado' },
    { value: 'sides',         label: 'Calvo lateral' },
    { value: 'winterHat1',    label: 'Gorro lana' },
    { value: 'winterHat02',   label: 'Gorro pompón' },
    { value: 'hat',           label: 'Sombrero' },
    { value: 'hijab',         label: 'Hiyab' }
  ],
  hairColor: [
    { value: '2c1b18', label: 'Negro' },
    { value: '4a312c', label: 'Castaño oscuro' },
    { value: '724133', label: 'Castaño' },
    { value: 'a55728', label: 'Cobrizo' },
    { value: 'd65a24', label: 'Pelirrojo' },
    { value: 'd6b370', label: 'Rubio' },
    { value: 'f5d76e', label: 'Rubio claro' },
    { value: 'e8e1e1', label: 'Plata' },
    { value: '6366f1', label: 'Índigo' },
    { value: 'ec4899', label: 'Rosa' }
  ],
  hatColor: [
    { value: '2563eb', label: 'Azul' },
    { value: 'dc2626', label: 'Rojo' },
    { value: '16a34a', label: 'Verde' },
    { value: '1f2937', label: 'Negro' },
    { value: '9333ea', label: 'Morado' },
    { value: 'f59e0b', label: 'Ámbar' }
  ],
  skinColor: [
    { value: 'ffdbb4', label: 'Claro' },
    { value: 'edb98a', label: 'Cálido' },
    { value: 'fd9841', label: 'Bronceado' },
    { value: 'd08b5b', label: 'Moreno claro' },
    { value: 'ae5d29', label: 'Moreno' },
    { value: '614335', label: 'Oscuro' }
  ],
  eyes: [
    { value: 'default',   label: 'Normales' },
    { value: 'happy',     label: 'Felices' },
    { value: 'wink',      label: 'Guiño' },
    { value: 'side',      label: 'De lado' },
    { value: 'surprised', label: 'Sorpresa' }
  ],
  mouth: [
    { value: 'smile',     label: 'Sonrisa' },
    { value: 'twinkle',   label: 'Pícara' },
    { value: 'default',   label: 'Neutra' },
    { value: 'serious',   label: 'Seria' },
    { value: 'tongue',    label: 'Lengua' }
  ],
  accessories: [
    { value: 'none',           label: 'Sin gafas' },
    { value: 'round',          label: 'Redondas' },
    { value: 'prescription01', label: 'Graduadas' },
    { value: 'prescription02', label: 'Modernas' },
    { value: 'sunglasses',     label: 'De sol' },
    { value: 'wayfarers',      label: 'Wayfarer' }
  ],
  facialHair: [
    { value: 'none',            label: 'Sin barba' },
    { value: 'beardLight',      label: 'Barba ligera' },
    { value: 'beardMedium',     label: 'Barba media' },
    { value: 'beardMajestic',   label: 'Barba larga' },
    { value: 'moustacheFancy',  label: 'Bigote' }
  ],
  clothing: [
    { value: 'hoodie',           label: 'Sudadera' },
    { value: 'shirtCrewNeck',    label: 'Camiseta' },
    { value: 'collarAndSweater', label: 'Jersey' },
    { value: 'blazerAndShirt',   label: 'Americana' },
    { value: 'graphicShirt',     label: 'Estampada' },
    { value: 'overall',          label: 'Peto' }
  ],
  clothesColor: [
    { value: '2563eb', label: 'Azul' },
    { value: '1f2937', label: 'Oscuro' },
    { value: 'dc2626', label: 'Rojo' },
    { value: '16a34a', label: 'Verde' },
    { value: '7c3aed', label: 'Violeta' },
    { value: 'f59e0b', label: 'Ámbar' },
    { value: '0ea5e9', label: 'Cian' },
    { value: 'e2e8f0', label: 'Blanco' }
  ],
  backgroundColor: [
    { value: '65c9ff', label: 'Cielo' },
    { value: 'b6e3f4', label: 'Hielo' },
    { value: 'c0aede', label: 'Lavanda' },
    { value: 'ffd5dc', label: 'Rosa' },
    { value: 'ffdfbf', label: 'Melocotón' },
    { value: 'd1f4e0', label: 'Menta' },
    { value: 'fef08a', label: 'Sol' },
    { value: '334155', label: 'Pizarra' }
  ]
};

const HAT_TOPS = new Set(['winterHat1', 'winterHat02', 'hat', 'hijab']);

/**
 * Carga lazy de @dicebear/core y @dicebear/avataaars vía ESM CDN.
 */
export async function initDiceBear() {
  if (dicebearLib) return dicebearLib;
  if (dicebearPromise) return dicebearPromise;

  dicebearPromise = (async () => {
    const cdns = [
      [
        'https://cdn.jsdelivr.net/npm/@dicebear/core@9.2.2/+esm',
        'https://cdn.jsdelivr.net/npm/@dicebear/avataaars@9.2.2/+esm'
      ],
      [
        'https://esm.sh/@dicebear/core@9.2.2',
        'https://esm.sh/@dicebear/avataaars@9.2.2'
      ]
    ];
    for (const [coreUrl, styleUrl] of cdns) {
      try {
        const [core, style] = await Promise.all([import(coreUrl), import(styleUrl)]);
        if (core?.createAvatar && style) {
          dicebearLib = {
            createAvatar: core.createAvatar,
            avataaars: style.default || style
          };
          return dicebearLib;
        }
      } catch (err) {
        console.warn(`[avatar-utils] Fallo cargando DiceBear desde ${coreUrl}:`, err);
      }
    }
    return null;
  })();

  return dicebearPromise;
}

function hashSeed(str) {
  const s = String(str || 'aprendersql');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickFrom(list, hash, shift) {
  const idx = (((hash >>> shift) ^ Math.imul(hash, shift + 3)) >>> 0) % list.length;
  return list[idx].value;
}

/**
 * Extrae el nombre de pila (sin apellidos) para mostrar en duelos amistosos de clase.
 */
export function getFirstName(userObj) {
  if (!userObj) return 'Alumno';
  const rawNombre = (userObj.nombre || '').trim();
  if (rawNombre) {
    // Si tiene apellidos guardados aparte, 'nombre' ya es el nombre de pila
    if (userObj.apellidos && userObj.apellidos.trim()) return rawNombre;
    return rawNombre.split(/\s+/)[0];
  }
  const rawDisplay = (userObj.displayName || '').trim();
  if (rawDisplay) return rawDisplay.split(/\s+/)[0];
  if (userObj.email) return userObj.email.split('@')[0];
  return 'Alumno';
}

/**
 * Genera una configuración DiceBear determinista a partir del uid/email del usuario.
 */
export function getDefaultAvatarConfig(seedStr) {
  const h = hashSeed(seedStr);
  const hairTops = AVATAR_OPTIONS.top.filter(t => !HAT_TOPS.has(t.value));
  const useGlasses = (h % 5) === 0;
  return {
    top: pickFrom(hairTops, h, 0),
    hairColor: pickFrom(AVATAR_OPTIONS.hairColor.slice(0, 7), h, 3),
    hatColor: pickFrom(AVATAR_OPTIONS.hatColor, h, 5),
    skinColor: pickFrom(AVATAR_OPTIONS.skinColor.slice(0, 5), h, 7),
    eyes: 'default',
    mouth: 'smile',
    accessories: useGlasses ? pickFrom(AVATAR_OPTIONS.accessories.slice(1, 4), h, 9) : 'none',
    facialHair: 'none',
    clothing: pickFrom(AVATAR_OPTIONS.clothing, h, 11),
    clothesColor: pickFrom(AVATAR_OPTIONS.clothesColor, h, 13),
    backgroundColor: pickFrom(AVATAR_OPTIONS.backgroundColor.slice(0, 7), h, 15)
  };
}

export function getRandomAvatarConfig() {
  const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)].value;
  return {
    top: rnd(AVATAR_OPTIONS.top),
    hairColor: rnd(AVATAR_OPTIONS.hairColor),
    hatColor: rnd(AVATAR_OPTIONS.hatColor),
    skinColor: rnd(AVATAR_OPTIONS.skinColor),
    eyes: rnd(AVATAR_OPTIONS.eyes),
    mouth: rnd(AVATAR_OPTIONS.mouth),
    accessories: Math.random() < 0.35 ? rnd(AVATAR_OPTIONS.accessories.slice(1)) : 'none',
    facialHair: Math.random() < 0.25 ? rnd(AVATAR_OPTIONS.facialHair.slice(1)) : 'none',
    clothing: rnd(AVATAR_OPTIONS.clothing),
    clothesColor: rnd(AVATAR_OPTIONS.clothesColor),
    backgroundColor: rnd(AVATAR_OPTIONS.backgroundColor)
  };
}

export function resolveUserAvatarConfig(userObj) {
  const seed = userObj?.uid || userObj?.id || userObj?.email || userObj?.nombre || 'user';
  const def = getDefaultAvatarConfig(seed);
  if (userObj?.avatarConfig && typeof userObj.avatarConfig === 'object') {
    return { ...def, ...userObj.avatarConfig };
  }
  return def;
}

export function buildDiceBearOpts(config, seed = 'avatar') {
  const hasGlasses = config.accessories && config.accessories !== 'none';
  const hasBeard = config.facialHair && config.facialHair !== 'none';
  return {
    seed: String(seed),
    style: ['circle'],
    backgroundColor: [config.backgroundColor || '65c9ff'],
    top: [config.top || 'shortFlat'],
    topProbability: 100,
    hairColor: [config.hairColor || '2c1b18'],
    hatColor: [config.hatColor || '2563eb'],
    skinColor: [config.skinColor || 'ffdbb4'],
    eyes: [config.eyes || 'default'],
    eyebrows: ['defaultNatural'],
    mouth: [config.mouth || 'smile'],
    accessories: hasGlasses ? [config.accessories] : [],
    accessoriesProbability: hasGlasses ? 100 : 0,
    accessoriesColor: ['262e33'],
    facialHair: hasBeard ? [config.facialHair] : [],
    facialHairProbability: hasBeard ? 100 : 0,
    facialHairColor: [config.hairColor || '2c1b18'],
    clothing: [config.clothing || 'hoodie'],
    clothesColor: [config.clothesColor || '2563eb']
  };
}

export function buildDiceBearApiUrl(opts) {
  const p = new URLSearchParams();
  p.set('seed', opts.seed);
  p.set('style', 'circle');
  p.set('backgroundColor', opts.backgroundColor[0]);
  p.set('top', opts.top[0]);
  p.set('topProbability', '100');
  p.set('hairColor', opts.hairColor[0]);
  p.set('hatColor', opts.hatColor[0]);
  p.set('skinColor', opts.skinColor[0]);
  p.set('eyes', opts.eyes[0]);
  p.set('eyebrows', opts.eyebrows[0]);
  p.set('mouth', opts.mouth[0]);
  p.set('accessoriesProbability', String(opts.accessoriesProbability));
  if (opts.accessories.length) {
    p.set('accessories', opts.accessories[0]);
    p.set('accessoriesColor', opts.accessoriesColor[0]);
  }
  p.set('facialHairProbability', String(opts.facialHairProbability));
  if (opts.facialHair.length) {
    p.set('facialHair', opts.facialHair[0]);
    p.set('facialHairColor', opts.facialHairColor[0]);
  }
  p.set('clothing', opts.clothing[0]);
  p.set('clothesColor', opts.clothesColor[0]);
  return `https://api.dicebear.com/9.x/avataaars/svg?${p.toString()}`;
}

/**
 * Devuelve un SVG inline si DiceBear ESM ya está cargado, o una etiqueta <img> con la API HTTP.
 */
export function getAvatarHtmlFromConfig(config, seed = 'avatar', className = 'dicebear-avatar-svg', alt = 'Avatar') {
  const cacheKey = JSON.stringify([config, seed, className, Boolean(dicebearLib)]);
  if (svgStringCache.has(cacheKey)) return svgStringCache.get(cacheKey);

  const opts = buildDiceBearOpts(config, seed);
  let html = '';
  if (dicebearLib) {
    try {
      const svg = dicebearLib.createAvatar(dicebearLib.avataaars, opts).toString();
      html = svg.replace('<svg ', `<svg class="${className}" role="img" aria-label="${escapeAttr(alt)}" `);
    } catch (e) {}
  }
  if (!html) {
    html = `<img src="${buildDiceBearApiUrl(opts)}" alt="${escapeAttr(alt)}" class="${className}" loading="lazy">`;
  }
  svgStringCache.set(cacheKey, html);
  return html;
}

/**
 * Devuelve una URL utilizable directamente en <img src="..."> (data:image/svg+xml si ESM cargó,
 * o URL determinista de DiceBear v9 si aún no ha cargado).
 */
export function getUserAvatarUrl(userObj) {
  const seed = userObj?.uid || userObj?.id || userObj?.email || userObj?.nombre || 'user';
  const cfg = resolveUserAvatarConfig(userObj);
  const key = JSON.stringify([cfg, seed, Boolean(dicebearLib)]);
  if (dataUrlCache.has(key)) return dataUrlCache.get(key);

  const opts = buildDiceBearOpts(cfg, seed);
  let url = '';
  if (dicebearLib) {
    try {
      const svg = dicebearLib.createAvatar(dicebearLib.avataaars, opts).toString();
      url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    } catch (e) {}
  }
  if (!url) {
    url = buildDiceBearApiUrl(opts);
  }
  dataUrlCache.set(key, url);
  return url;
}

/**
 * Genera el <img> listo para insertar en tablas, podios, gremios y listados.
 */
export function getUserAvatarImgHtml(userObj, sizePx = 30, extraClass = '') {
  const url = getUserAvatarUrl(userObj);
  const alt = escapeAttr(getFirstName(userObj));
  return `<img src="${url}" alt="${alt}" class="${extraClass}" style="width:${sizePx}px;height:${sizePx}px;border-radius:50%;object-fit:cover;flex-shrink:0;" loading="lazy">`;
}

// ================================================================
// CARAS DETERMINISTAS PARA LOS 12 TRIPULANTES DE SQL ARCADE
// ================================================================
const ARCADE_CREW_PRESETS = {
  1:  { top: 'straight01',  hairColor: '2c1b18', skinColor: 'ffdbb4', accessories: 'none',           facialHair: 'none',       clothing: 'collarAndSweater', clothesColor: '2563eb', backgroundColor: 'b6e3f4' }, // Elena (Piloto)
  2:  { top: 'sides',       hairColor: 'e8e1e1', skinColor: 'edb98a', accessories: 'prescription01', facialHair: 'beardMedium',clothing: 'hoodie',           clothesColor: '1f2937', backgroundColor: 'c0aede' }, // Mateo (54, Ingeniero)
  3:  { top: 'bob',         hairColor: '724133', skinColor: 'ffdbb4', accessories: 'none',           facialHair: 'none',       clothing: 'shirtCrewNeck',    clothesColor: 'dc2626', backgroundColor: 'ffd5dc' }, // Lucía (22, Cadete)
  4:  { top: 'shortFlat',   hairColor: '4a312c', skinColor: 'd08b5b', accessories: 'round',          facialHair: 'beardLight', clothing: 'blazerAndShirt',   clothesColor: '16a34a', backgroundColor: 'd1f4e0' }, // Carlos (47, Ingeniero)
  5:  { top: 'bun',         hairColor: 'd65a24', skinColor: 'ffdbb4', accessories: 'prescription02', facialHair: 'none',       clothing: 'shirtCrewNeck',    clothesColor: '0ea5e9', backgroundColor: 'ffdfbf' }, // Sofía (35, Médico)
  6:  { top: 'sides',       hairColor: 'e8e1e1', skinColor: 'ae5d29', accessories: 'sunglasses',     facialHair: 'moustacheFancy', clothing: 'blazerAndShirt', clothesColor: '7c3aed', backgroundColor: 'fef08a' }, // Diego (61, Piloto)
  7:  { top: 'curly',       hairColor: 'f5d76e', skinColor: 'ffdbb4', accessories: 'none',           facialHair: 'none',       clothing: 'hoodie',           clothesColor: 'f59e0b', backgroundColor: 'b6e3f4' }, // Alba (24, Cadete)
  8:  { top: 'winterHat1',  hairColor: '2c1b18', hatColor: '16a34a', skinColor: 'edb98a', accessories: 'none', facialHair: 'beardMedium', clothing: 'collarAndSweater', clothesColor: '16a34a', backgroundColor: 'd1f4e0' }, // Hugo (52, Ingeniero)
  9:  { top: 'fro',         hairColor: '2c1b18', skinColor: '614335', accessories: 'round',          facialHair: 'none',       clothing: 'shirtCrewNeck',    clothesColor: 'e2e8f0', backgroundColor: 'c0aede' }, // Nora (31, Médico)
  10: { top: 'shaggy',      hairColor: 'a55728', skinColor: 'ffdbb4', accessories: 'none',           facialHair: 'none',       clothing: 'graphicShirt',     clothesColor: '2563eb', backgroundColor: 'ffdfbf' }, // Tomás (19, Cadete)
  11: { top: 'straight02',  hairColor: 'd6b370', skinColor: 'd08b5b', accessories: 'wayfarers',      facialHair: 'none',       clothing: 'hoodie',           clothesColor: '7c3aed', backgroundColor: 'ffd5dc' }, // Clara (43, Piloto)
  12: { top: 'shortWaved',  hairColor: '2c1b18', skinColor: 'ffdbb4', accessories: 'none',           facialHair: 'beardLight', clothing: 'shirtCrewNeck',    clothesColor: 'dc2626', backgroundColor: '65c9ff' }  // Iván (38, Piloto)
};

export function getArcadeCrewAvatarHtml(tripulante, className = 'arcade-crew-avatar') {
  const preset = ARCADE_CREW_PRESETS[Number(tripulante.id)] || getDefaultAvatarConfig(`crew-${tripulante.id}-${tripulante.nombre}`);
  return getAvatarHtmlFromConfig(
    { eyes: 'default', mouth: 'smile', hatColor: '2563eb', ...preset },
    `arcade-crew-${tripulante.id}-${tripulante.nombre}`,
    className,
    tripulante.nombre || `Tripulante ${tripulante.id}`
  );
}

// ================================================================
// MODAL PERSONALIZADOR DE AVATAR DICEBEAR
// ================================================================
export async function openAvatarCustomizerModal({ user, userDoc, db, fb, onSaved }) {
  await initDiceBear();
  ensureCustomizerModalDOM();

  const seed = user.uid || user.email || 'user';
  let draft = { ...resolveUserAvatarConfig({ uid: user.uid, ...userDoc }) };

  const modalEl = document.getElementById('modal-avatar-customizer');
  const previewEl = document.getElementById('avatar-customizer-preview');
  const controlsEl = document.getElementById('avatar-customizer-controls');
  const btnRandom = document.getElementById('btn-avatar-random');
  const btnSave = document.getElementById('btn-avatar-save');

  const renderPreview = () => {
    previewEl.innerHTML = getAvatarHtmlFromConfig(draft, seed, 'w-100 h-100', 'Tu Avatar');
  };

  const renderControls = () => {
    const isHat = HAT_TOPS.has(draft.top);
    controlsEl.innerHTML = `
      <div class="row g-3">
        <div class="col-md-6">
          <label class="form-label small fw-bold mb-1">Peinado / Sombrero</label>
          <select class="form-select form-select-sm" data-field="top">
            ${AVATAR_OPTIONS.top.map(o => `<option value="${o.value}" ${draft.top === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
          </select>
        </div>
        <div class="col-md-6">
          <label class="form-label small fw-bold mb-1">Gafas / Accesorios</label>
          <select class="form-select form-select-sm" data-field="accessories">
            ${AVATAR_OPTIONS.accessories.map(o => `<option value="${o.value}" ${draft.accessories === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
          </select>
        </div>

        <div class="col-md-4">
          <label class="form-label small fw-bold mb-1">Ojos</label>
          <select class="form-select form-select-sm" data-field="eyes">
            ${AVATAR_OPTIONS.eyes.map(o => `<option value="${o.value}" ${draft.eyes === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
          </select>
        </div>
        <div class="col-md-4">
          <label class="form-label small fw-bold mb-1">Expresión</label>
          <select class="form-select form-select-sm" data-field="mouth">
            ${AVATAR_OPTIONS.mouth.map(o => `<option value="${o.value}" ${draft.mouth === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
          </select>
        </div>
        <div class="col-md-4">
          <label class="form-label small fw-bold mb-1">Barba / Bigote</label>
          <select class="form-select form-select-sm" data-field="facialHair">
            ${AVATAR_OPTIONS.facialHair.map(o => `<option value="${o.value}" ${draft.facialHair === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
          </select>
        </div>

        <div class="col-md-6">
          <label class="form-label small fw-bold mb-1">Ropa</label>
          <select class="form-select form-select-sm" data-field="clothing">
            ${AVATAR_OPTIONS.clothing.map(o => `<option value="${o.value}" ${draft.clothing === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
          </select>
        </div>

        <div class="col-md-6">
          <label class="form-label small fw-bold mb-1">Tono de piel</label>
          <div class="d-flex flex-wrap gap-2">${renderSwatches('skinColor', AVATAR_OPTIONS.skinColor, draft.skinColor)}</div>
        </div>

        <div class="col-md-6">
          <label class="form-label small fw-bold mb-1">${isHat ? 'Color del gorro / sombrero' : 'Color de pelo / barba'}</label>
          <div class="d-flex flex-wrap gap-2">${isHat ? renderSwatches('hatColor', AVATAR_OPTIONS.hatColor, draft.hatColor) : renderSwatches('hairColor', AVATAR_OPTIONS.hairColor, draft.hairColor)}</div>
        </div>

        <div class="col-md-6">
          <label class="form-label small fw-bold mb-1">Color de ropa</label>
          <div class="d-flex flex-wrap gap-2">${renderSwatches('clothesColor', AVATAR_OPTIONS.clothesColor, draft.clothesColor)}</div>
        </div>

        <div class="col-12">
          <label class="form-label small fw-bold mb-1">Color de fondo</label>
          <div class="d-flex flex-wrap gap-2">${renderSwatches('backgroundColor', AVATAR_OPTIONS.backgroundColor, draft.backgroundColor)}</div>
        </div>
      </div>
    `;

    controlsEl.querySelectorAll('select[data-field]').forEach(sel => {
      sel.addEventListener('change', () => {
        draft[sel.dataset.field] = sel.value;
        if (sel.dataset.field === 'top') renderControls();
        renderPreview();
      });
    });

    controlsEl.querySelectorAll('button[data-swatch-field]').forEach(btn => {
      btn.addEventListener('click', () => {
        draft[btn.dataset.swatchField] = btn.dataset.swatchVal;
        renderControls();
        renderPreview();
      });
    });
  };

  btnRandom.onclick = () => {
    draft = getRandomAvatarConfig();
    renderControls();
    renderPreview();
  };

  btnSave.onclick = async () => {
    btnSave.disabled = true;
    btnSave.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i>Guardando...';
    try {
      await fb.updateDoc(fb.doc(db, 'usuarios', user.uid), { avatarConfig: draft });
      userDoc.avatarConfig = { ...draft };

      // Refrescar avatares del propio usuario visibles en la página actual
      const freshUrl = getUserAvatarUrl({ uid: user.uid, ...userDoc });
      const navAvatar = document.getElementById('user-avatar');
      if (navAvatar) navAvatar.src = freshUrl;
      document.querySelectorAll('[data-self-avatar]').forEach(el => {
        if (el.tagName === 'IMG') el.src = freshUrl;
        else el.innerHTML = getAvatarHtmlFromConfig(draft, seed, 'w-100 h-100', 'Tu Avatar');
      });

      if (typeof onSaved === 'function') onSaved(draft, freshUrl);
      bootstrap.Modal.getInstance(modalEl)?.hide();
    } catch (err) {
      console.error('[avatar-utils] Error guardando avatar:', err);
      alert('No se pudo guardar el avatar: ' + err.message);
    } finally {
      btnSave.disabled = false;
      btnSave.innerHTML = '<i class="fas fa-save me-1"></i>Guardar Avatar';
    }
  };

  renderControls();
  renderPreview();
  bootstrap.Modal.getOrCreateInstance(modalEl).show();
}

function renderSwatches(field, list, activeVal) {
  return list.map(o => {
    const selected = o.value === activeVal;
    return `
      <button type="button" data-swatch-field="${field}" data-swatch-val="${o.value}" title="${o.label}"
        style="width:26px;height:26px;border-radius:50%;background:#${o.value};border:${selected ? '3px solid #38bdf8' : '2px solid rgba(148,163,184,0.5)'};transform:${selected ? 'scale(1.16)' : 'none'};cursor:pointer;transition:transform 0.12s;"></button>
    `;
  }).join('');
}

function ensureCustomizerModalDOM() {
  if (document.getElementById('modal-avatar-customizer')) return;
  const wrapper = document.createElement('div');
  wrapper.innerHTML = `
    <div class="modal fade" id="modal-avatar-customizer" tabindex="-1">
      <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content border-info">
          <div class="modal-header border-bottom border-secondary">
            <h5 class="modal-title text-info"><i class="fas fa-palette me-2"></i>Personalizar mi Avatar (DiceBear)</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <div class="row g-4 align-items-center">
              <div class="col-md-4 text-center">
                <div id="avatar-customizer-preview" class="mx-auto mb-3" style="width:155px;height:155px;"></div>
                <button type="button" class="btn btn-sm btn-outline-warning fw-semibold w-100" id="btn-avatar-random">
                  <i class="fas fa-dice me-1"></i>Aleatorio
                </button>
                <div class="small text-secondary mt-2">Tu avatar se verá en tu perfil, el medallero, rankings y en tus combates de Query Fighter.</div>
              </div>
              <div class="col-md-8" id="avatar-customizer-controls"></div>
            </div>
          </div>
          <div class="modal-footer border-top border-secondary">
            <button type="button" class="btn btn-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>
            <button type="button" class="btn btn-info text-dark fw-bold px-4" id="btn-avatar-save">
              <i class="fas fa-save me-1"></i>Guardar Avatar
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(wrapper.firstElementChild);
}

function escapeAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
