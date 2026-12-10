/**
 * whoiswho-faces.js
 * Motor de caras basado en DiceBear v9 (estilo avataaars) para ¿Quién es Quién SQL?.
 * Mapea de forma determinista las 9 características de la tabla Personajes (wiw_classic1)
 * a opciones de DiceBear, generando SVG en cliente con caché y fallback automático.
 */

const HAIR_COLOR_HEX = {
  black:  '2c1b18',
  brown:  '724133',
  orange: 'd65a24',
  blonde: 'f5d76e',
};

const SKIN_COLOR_HEX = {
  light: 'ffdbb4',
  brown: 'ae5d29',
};

const CLOTHES_COLOR_HEX = {
  blue:  '2563eb',
  black: '1f2937',
  red:   'dc2626',
  white: 'f8fafc',
  green: '16a34a',
};

const HAT_COLOR_HEX = {
  green: '16a34a',
  blue:  '2563eb',
  red:   'dc2626',
  black: '1f2937',
};

let dicebearLib = null;
let dicebearLoadPromise = null;
const svgCache = new Map();

/**
 * Carga lazy de @dicebear/core y @dicebear/avataaars como módulos ESM en cliente.
 * Si falla el primer CDN intenta esm.sh; si ambos fallan devuelve null para usar fallback HTTP.
 */
export async function initFaceEngine() {
  if (dicebearLib) return dicebearLib;
  if (dicebearLoadPromise) return dicebearLoadPromise;

  dicebearLoadPromise = (async () => {
    const cdns = [
      [
        'https://cdn.jsdelivr.net/npm/@dicebear/core@9.2.2/+esm',
        'https://cdn.jsdelivr.net/npm/@dicebear/avataaars@9.2.2/+esm',
      ],
      [
        'https://esm.sh/@dicebear/core@9.2.2',
        'https://esm.sh/@dicebear/avataaars@9.2.2',
      ],
    ];

    for (const [coreUrl, styleUrl] of cdns) {
      try {
        const [core, style] = await Promise.all([import(coreUrl), import(styleUrl)]);
        if (core && typeof core.createAvatar === 'function' && style) {
          dicebearLib = {
            createAvatar: core.createAvatar,
            avataaars: style.default || style,
          };
          return dicebearLib;
        }
      } catch (err) {
        console.warn(`[whoiswho-faces] Fallo cargando DiceBear desde ${coreUrl}:`, err);
      }
    }
    return null;
  })();

  return dicebearLoadPromise;
}

/**
 * Convierte una fila de la tabla Personajes en opciones deterministas para DiceBear v9 avataaars.
 */
export function mapCharacterToDiceBearOptions(character) {
  const hasBeard   = Number(character.barba) === 1;
  const isBald     = Number(character.calvo) === 1;
  const hasGlasses = Number(character.gafas) === 1;
  const hasHat     = Number(character.gorro) === 1;
  const isLongHair = Number(character.pelo_largo) === 1;

  const hairHex    = HAIR_COLOR_HEX[String(character.color_pelo || 'black').toLowerCase()] || '2c1b18';
  const skinHex    = SKIN_COLOR_HEX[String(character.color_piel || 'light').toLowerCase()] || 'ffdbb4';
  const clothesHex = CLOTHES_COLOR_HEX[String(character.color_camiseta || 'blue').toLowerCase()] || '2563eb';
  const hatHex     = HAT_COLOR_HEX[String(character.color_gorro || 'black').toLowerCase()] || '1f2937';

  // Selección de parte superior (gorro / calvo / pelo largo / pelo corto)
  let topVariant = 'shortFlat';
  if (hasHat) {
    // winterHat1 (gorro clásico) para pelo corto, winterHat02 para diferenciar silueta
    topVariant = isLongHair ? 'winterHat02' : 'winterHat1';
  } else if (isBald) {
    topVariant = 'sides';
  } else if (isLongHair) {
    topVariant = 'straight01';
  } else {
    topVariant = 'shortFlat';
  }

  return {
    seed: `wiw-${character.Id}-${character.nombre}`,
    style: ['circle'],
    backgroundColor: ['65c9ff'],
    top: [topVariant],
    topProbability: 100,
    hairColor: [hairHex],
    hatColor: [hatHex],
    facialHair: hasBeard ? ['beardMedium'] : [],
    facialHairProbability: hasBeard ? 100 : 0,
    facialHairColor: [hairHex],
    accessories: hasGlasses ? ['round'] : [],
    accessoriesProbability: hasGlasses ? 100 : 0,
    accessoriesColor: ['262e33'],
    clothing: ['shirtCrewNeck'],
    clothesColor: [clothesHex],
    skinColor: [skinHex],
    eyes: ['default'],
    eyebrows: ['defaultNatural'],
    mouth: ['smile'],
  };
}

/**
 * Construye una URL HTTP de respaldo de DiceBear v9 en caso de que el import ESM no esté disponible.
 */
function buildDiceBearApiUrl(opts) {
  const params = new URLSearchParams();
  params.set('seed', opts.seed);
  params.set('style', 'circle');
  params.set('backgroundColor', opts.backgroundColor[0]);
  params.set('top', opts.top[0]);
  params.set('topProbability', '100');
  params.set('hairColor', opts.hairColor[0]);
  params.set('hatColor', opts.hatColor[0]);
  params.set('facialHairProbability', String(opts.facialHairProbability));
  if (opts.facialHair.length) {
    params.set('facialHair', opts.facialHair[0]);
    params.set('facialHairColor', opts.facialHairColor[0]);
  }
  params.set('accessoriesProbability', String(opts.accessoriesProbability));
  if (opts.accessories.length) {
    params.set('accessories', opts.accessories[0]);
    params.set('accessoriesColor', opts.accessoriesColor[0]);
  }
  params.set('clothing', opts.clothing[0]);
  params.set('clothesColor', opts.clothesColor[0]);
  params.set('skinColor', opts.skinColor[0]);
  params.set('eyes', opts.eyes[0]);
  params.set('eyebrows', opts.eyebrows[0]);
  params.set('mouth', opts.mouth[0]);
  return `https://api.dicebear.com/9.x/avataaars/svg?${params.toString()}`;
}

/**
 * Genera el marcado HTML (SVG inline o <img> fallback) para un personaje.
 */
export function getCharacterAvatarHtml(character, className = 'wiw-avatar-svg') {
  const cacheKey = `${character.Id}_${className}`;
  if (svgCache.has(cacheKey)) return svgCache.get(cacheKey);

  const opts = mapCharacterToDiceBearOptions(character);
  let html = '';

  if (dicebearLib) {
    try {
      const svgStr = dicebearLib.createAvatar(dicebearLib.avataaars, opts).toString();
      html = svgStr.replace('<svg ', `<svg class="${className}" role="img" aria-label="${escapeAttr(character.nombre)}" `);
    } catch (err) {
      console.warn('[whoiswho-faces] Error generando SVG local, usando API HTTP:', err);
    }
  }

  if (!html) {
    const apiUrl = buildDiceBearApiUrl(opts);
    html = `<img src="${apiUrl}" alt="${escapeAttr(character.nombre)}" class="${className}" loading="lazy" />`;
  }

  svgCache.set(cacheKey, html);
  return html;
}

function escapeAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
