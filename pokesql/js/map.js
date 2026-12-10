/**
 * map.js — Mapa vectorial interactivo SVG estilo Pokémon Clásico (GBA Town Map)
 * de la Región de Kanto, retratos DiceBear v9 individuales por personaje,
 * y Vitrina SVG de las 8 Medallas de Gimnasio de Kanto.
 */

import {
  initDiceBear,
  getAvatarHtmlFromConfig,
  getUserAvatarUrl
} from '../../js/avatar-utils.js';
import { CONTACTS, KANTO_BADGES } from './missions.js';
import { POKE_SPRITE_URL } from './database.js';

export const POKE_CONTACT_AVATARS = {
  oak: {
    seed: 'poke-prof-oak',
    config: {
      top: 'sides',
      hairColor: 'd1d5db',
      skinColor: 'ffdbb4',
      eyes: 'happy',
      mouth: 'smile',
      accessories: 'prescription01',
      facialHair: 'none',
      clothing: 'blazerAndShirt',
      clothesColor: 'f8fafc',
      backgroundColor: 'dc0a2d'
    }
  },
  brock: {
    seed: 'poke-leader-brock',
    config: {
      top: 'shortCurly',
      hairColor: '2c1b18',
      skinColor: 'd08b5b',
      eyes: 'squint',
      mouth: 'smile',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'collarAndSweater',
      clothesColor: 'b45309',
      backgroundColor: 'd97706'
    }
  },
  misty: {
    seed: 'poke-leader-misty',
    config: {
      top: 'bun',
      hairColor: 'e8611a',
      skinColor: 'ffdbb4',
      eyes: 'happy',
      mouth: 'twinkle',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'shirtCrewNeck',
      clothesColor: 'facc15',
      backgroundColor: '0ea5e9'
    }
  },
  brock_misty: {
    seed: 'poke-leader-misty',
    config: {
      top: 'bun',
      hairColor: 'e8611a',
      skinColor: 'ffdbb4',
      eyes: 'happy',
      mouth: 'twinkle',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'shirtCrewNeck',
      clothesColor: 'facc15',
      backgroundColor: '0ea5e9'
    }
  },
  jenny: {
    seed: 'poke-oficial-jenny',
    config: {
      top: 'bob',
      hairColor: '0284c7',
      skinColor: 'ffdbb4',
      eyes: 'default',
      mouth: 'smile',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'collarAndSweater',
      clothesColor: '1d4ed8',
      backgroundColor: 'eab308'
    }
  },
  bill: {
    seed: 'poke-researcher-bill',
    config: {
      top: 'frizzle',
      hairColor: '0d9488',
      skinColor: 'ffdbb4',
      eyes: 'happy',
      mouth: 'smile',
      accessories: 'prescription02',
      facialHair: 'none',
      clothing: 'overall',
      clothesColor: '10b981',
      backgroundColor: '059669'
    }
  },
  jenny_bill: {
    seed: 'poke-oficial-jenny',
    config: {
      top: 'bob',
      hairColor: '0284c7',
      skinColor: 'ffdbb4',
      eyes: 'default',
      mouth: 'smile',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'collarAndSweater',
      clothesColor: '1d4ed8',
      backgroundColor: 'eab308'
    }
  },
  silph: {
    seed: 'poke-silph-president',
    config: {
      top: 'shortFlat',
      hairColor: 'e8e1e1',
      skinColor: 'ffdbb4',
      eyes: 'side',
      mouth: 'serious',
      accessories: 'round',
      facialHair: 'moustacheFancy',
      clothing: 'blazerAndShirt',
      clothesColor: '7c3aed',
      backgroundColor: 'a855f7'
    }
  },
  lance: {
    seed: 'poke-campeon-lance',
    config: {
      top: 'shaggy',
      hairColor: 'dc2626',
      skinColor: 'edb98a',
      eyes: 'default',
      mouth: 'serious',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'hoodie',
      clothesColor: '1e293b',
      backgroundColor: '16a34a'
    }
  }
};

export async function ensurePokeAvatarsReady() {
  try {
    await initDiceBear();
  } catch (_) {}
}

export function getPokeContactAvatarUrl(contactId) {
  const preset = POKE_CONTACT_AVATARS[contactId] || POKE_CONTACT_AVATARS.oak;
  return getUserAvatarUrl({ uid: preset.seed, avatarConfig: preset.config });
}

export function getPokeContactAvatarHtml(contactId) {
  const contact = CONTACTS[contactId] || CONTACTS.oak;
  const preset = POKE_CONTACT_AVATARS[contactId] || POKE_CONTACT_AVATARS.oak;
  const markup = getAvatarHtmlFromConfig(preset.config, preset.seed, 'contact-dicebear-svg', contact.name);
  return `
    <div class="contact-avatar-inner">
      ${markup}
      <span class="contact-blip-tag" style="background:${contact.color}; color:#ffffff;">${contact.blip}</span>
    </div>
  `;
}

/**
 * Renderiza la vitrina de las 8 medallas de Kanto (SVG estilizado) que se iluminan al avanzar.
 */
export function renderBadgesShowcase(containerEl, completedCount) {
  if (!containerEl) return;
  const shapes = {
    octagon: '<polygon points="10,2 18,2 24,8 24,16 18,22 10,22 4,16 4,8" />',
    drop:    '<path d="M14,2 C14,2 23,11 23,16 A9,9 0 1,1 5,16 C5,11 14,2 14,2 Z" />',
    star:    '<polygon points="14,1 17.5,9 26,9.5 19.5,15 21.5,23.5 14,19 6.5,23.5 8.5,15 2,9.5 10.5,9" />',
    flower:  '<circle cx="14" cy="12" r="5"/><circle cx="14" cy="5" r="3.5"/><circle cx="20.5" cy="9" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="9.5" cy="17.5" r="3.5"/><circle cx="7.5" cy="9" r="3.5"/>',
    heart:   '<path d="M14,22 L4.5,12.5 A5.5,5.5 0 0,1 14,6.5 A5.5,5.5 0 0,1 23.5,12.5 Z" />',
    ring:    '<circle cx="14" cy="12" r="9" fill="none" stroke-width="3.5" stroke="currentColor"/><circle cx="14" cy="12" r="3.5"/>',
    flame:   '<path d="M14,2 C18,7 22,10 21,16 A7,7 0 0,1 7,16 C6,11 10,8 11,5 C11,8 13,9 14,2 Z"/>',
    leaf:    '<path d="M14,2 C20,6 22,14 14,22 C6,14 8,6 14,2 Z"/>'
  };

  containerEl.innerHTML = KANTO_BADGES.map((b) => {
    const unlocked = completedCount >= b.unlockAt;
    return `
      <div class="gym-badge ${unlocked ? 'unlocked' : 'locked'}" style="--badge-color:${b.color}" title="${b.name} (${unlocked ? 'Obtenida' : `Se desbloquea al completar ${b.unlockAt} misiones`})">
        <svg viewBox="0 0 28 24" aria-hidden="true">${shapes[b.shape] || shapes.octagon}</svg>
      </div>
    `;
  }).join('');
}

/**
 * Helper para generar un árbol estilo pixel/GBA sobre el mapa de Kanto.
 */
function buildForestTreesSvg() {
  const trees = [
    [146, 224], [174, 214], [224, 216], [254, 228],
    [138, 250], [184, 240], [216, 238], [262, 254],
    [142, 276], [192, 266], [222, 272], [258, 282],
    [156, 298], [188, 294], [232, 298], [210, 226],
    [164, 244], [240, 236], [176, 284]
  ];
  return trees.map(([cx, cy]) => `
    <g transform="translate(${cx}, ${cy})">
      <ellipse cx="0" cy="8" rx="9" ry="4" fill="rgba(18, 66, 26, 0.45)"/>
      <rect x="-2.2" y="3" width="4.4" height="5" fill="#6b4423"/>
      <circle cx="0" cy="-1" r="9.5" fill="#1e6b29"/>
      <circle cx="-3.5" cy="-3" r="6.5" fill="#2d8a39"/>
      <circle cx="3" cy="-3.5" r="5.5" fill="#3da34a"/>
      <circle cx="-1.5" cy="-6" r="3.2" fill="#6bd05e" opacity="0.75"/>
    </g>
  `).join('');
}

/**
 * Helper para renderizar un cartel de ciudad estilo Pokémon GBA (pill oscuro con borde claro).
 */
function buildCityLabelSvg(x, y, text, accentColor = '#facc15', width = 112) {
  const half = width / 2;
  return `
    <g class="kanto-city-label" transform="translate(${x}, ${y})" pointer-events="none">
      <rect x="${-half}" y="-9.5" width="${width}" height="18" rx="4" fill="#162133" stroke="#f8f4e3" stroke-width="1.6"/>
      <rect x="${-half + 2.5}" y="-7" width="4" height="13" rx="1.5" fill="${accentColor}"/>
      <text x="2.5" y="3.2" text-anchor="middle" font-family="'Chakra Petch', sans-serif" font-size="9.5" font-weight="700" letter-spacing="0.5" fill="#fdfaf0">${text}</text>
    </g>
  `;
}

/**
 * Mapa vectorial SVG interactivo estilo Pokémon Clásico (Town Map GBA) de la Región de Kanto.
 */
export class KantoMap {
  constructor(containerEl, tooltipEl, { onSelectMission }) {
    this.container = containerEl;
    this.tooltip = tooltipEl;
    this.onSelectMission = onSelectMission;
    this.nodesLayer = null;
    this._buildBaseSvg();
  }

  _buildBaseSvg() {
    this.container.innerHTML = `
      <svg id="kanto-svg" viewBox="0 0 800 620" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mapa clásico de la Región de Kanto">
        <defs>
          <!-- Patrón de olas retro GBA en el océano -->
          <pattern id="gba-sea-waves" width="32" height="24" patternUnits="userSpaceOnUse">
            <path d="M 3 8 Q 7 5 11 8 T 19 8" fill="none" stroke="rgba(186, 230, 253, 0.28)" stroke-width="1.5" stroke-linecap="round"/>
            <path d="M 16 20 Q 20 17 24 20 T 32 20" fill="none" stroke="rgba(186, 230, 253, 0.22)" stroke-width="1.4" stroke-linecap="round"/>
          </pattern>

          <!-- Patrón sutil de pradera estilo mapa RPG -->
          <pattern id="gba-grass-tiles" width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="16" fill="none"/>
            <rect x="2" y="4" width="2" height="2" fill="rgba(255,255,255,0.12)"/>
            <rect x="10" y="12" width="2" height="2" fill="rgba(22, 101, 52, 0.14)"/>
          </pattern>

          <linearGradient id="kanto-sea-gba" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2b7fd4"/>
            <stop offset="55%" stop-color="#216bb8"/>
            <stop offset="100%" stop-color="#195596"/>
          </linearGradient>

          <linearGradient id="kanto-land-gba" x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stop-color="#78cc58"/>
            <stop offset="50%" stop-color="#65bd4b"/>
            <stop offset="100%" stop-color="#53a83e"/>
          </linearGradient>

          <linearGradient id="cinnabar-volcano" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#d4724a"/>
            <stop offset="100%" stop-color="#a8492d"/>
          </linearGradient>

          <filter id="node-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0f172a" flood-opacity="0.55"/>
          </filter>

          <filter id="land-shadow" x="-5%" y="-5%" width="110%" height="110%">
            <feDropShadow dx="0" dy="5" stdDeviation="0" flood-color="#134173" flood-opacity="0.55"/>
          </filter>
        </defs>

        <!-- Océano de Kanto -->
        <rect width="800" height="620" fill="url(#kanto-sea-gba)"/>
        <rect width="800" height="620" fill="url(#gba-sea-waves)"/>

        <!-- Aguas poco profundas (costa celeste GBA) -->
        <path d="M 30,52 L 345,32 L 635,38 L 774,104 L 782,374 L 664,450 L 566,496 L 424,496 L 362,468 L 304,478 L 258,504 L 136,502 L 114,414 L 36,380 L 24,172 Z"
              fill="#5ec2f7" opacity="0.52"/>
        <path d="M 124,507 L 308,504 L 328,572 L 274,606 L 134,604 L 106,554 Z"
              fill="#5ec2f7" opacity="0.52"/>
        <ellipse cx="404" cy="566" rx="46" ry="26" fill="#5ec2f7" opacity="0.48"/>

        <!-- Masa continental de Kanto (Borde arena/playa + pradera) -->
        <g filter="url(#land-shadow)">
          <path d="M 42,60 L 340,42 L 620,48 L 760,110 L 768,365 L 650,435 L 555,485 L 430,485 L 365,455 L 305,465 L 258,492 L 145,492 L 125,405 L 48,370 L 36,175 Z"
                fill="url(#kanto-land-gba)" stroke="#ecd79a" stroke-width="6" stroke-linejoin="round"/>
          <path d="M 42,60 L 340,42 L 620,48 L 760,110 L 768,365 L 650,435 L 555,485 L 430,485 L 365,455 L 305,465 L 258,492 L 145,492 L 125,405 L 48,370 L 36,175 Z"
                fill="url(#gba-grass-tiles)" stroke="#8c6d3b" stroke-width="2" stroke-linejoin="round"/>
        </g>

        <!-- Meseta clara interior (zona central Azafrán / Azulona) -->
        <path d="M 340,185 L 595,185 L 620,385 L 365,390 Z" fill="#81d362" opacity="0.45"/>

        <!-- Cordillera Norte y Calle Victoria (Estilo montañas GBA) -->
        <g id="kanto-mountains">
          <!-- Sierra de Meseta Añil / Calle Victoria (Oeste) -->
          <path d="M 42,74 L 134,74 L 142,205 L 128,332 L 46,356 Z" fill="#a68356" stroke="#6e5130" stroke-width="2" stroke-linejoin="round"/>
          <path d="M 52,88 L 122,88 L 128,195 L 116,314 L 56,336 Z" fill="#bd9a6a" opacity="0.7"/>
          <!-- Cimas en Meseta Añil -->
          <polygon points="50,152 72,114 94,152" fill="#8b6941" stroke="#5c4225" stroke-width="1.5"/>
          <polygon points="82,152 108,108 132,152" fill="#9c784d" stroke="#5c4225" stroke-width="1.5"/>
          <polygon points="62,130 72,114 82,130" fill="#e6dac3"/>
          <polygon points="98,125 108,108 118,125" fill="#e6dac3"/>
          <!-- Edificio Liga Pokémon (Meseta Añil) -->
          <g transform="translate(86, 84)">
            <rect x="-18" y="-8" width="36" height="16" rx="2" fill="#f8f4e3" stroke="#1e293b" stroke-width="1.6"/>
            <polygon points="-22,-8 0,-21 22,-8" fill="#dc2626" stroke="#1e293b" stroke-width="1.6"/>
            <circle cx="0" cy="-1" r="4.5" fill="#dc2626" stroke="#1e293b" stroke-width="1.2"/>
            <circle cx="0" cy="-1" r="1.6" fill="#ffffff"/>
          </g>

          <!-- Monte Moon (entre Plateada y Celeste) -->
          <ellipse cx="382" cy="116" rx="48" ry="30" fill="#a68356" stroke="#6e5130" stroke-width="2"/>
          <polygon points="344,126 372,82 400,126" fill="#8b6941" stroke="#5c4225" stroke-width="1.6"/>
          <polygon points="374,128 398,90 422,128" fill="#9c784d" stroke="#5c4225" stroke-width="1.6"/>
          <polygon points="362,98 372,82 382,98" fill="#e9dfc9"/>
          <polygon points="390,104 398,90 406,104" fill="#e9dfc9"/>
          <!-- Entrada cueva Mt. Moon -->
          <path d="M 378,128 A 7,7 0 0,1 392,128 Z" fill="#1e293b"/>
          <text x="383" y="143" text-anchor="middle" font-family="'Chakra Petch', sans-serif" font-size="9.5" font-weight="700" fill="#3b2614">MT. MOON</text>

          <!-- Túnel Roca (Este de Celeste hacia Lavanda) -->
          <polygon points="622,155 648,116 674,155" fill="#8b6941" stroke="#5c4225" stroke-width="1.5"/>
          <polygon points="654,158 682,118 710,158" fill="#9c784d" stroke="#5c4225" stroke-width="1.5"/>
          <polygon points="640,129 648,116 656,129" fill="#e9dfc9"/>
        </g>

        <!-- Río de Ciudad Celeste y Bahía Carmín -->
        <path d="M 488,46 C 495,112 438,168 416,228 C 398,278 412,356 468,426 C 482,444 494,468 498,486"
              fill="none" stroke="#1e6ab8" stroke-width="16" stroke-linecap="round"/>
        <path d="M 488,46 C 495,112 438,168 416,228 C 398,278 412,356 468,426 C 482,444 494,468 498,486"
              fill="none" stroke="#57bff5" stroke-width="11" stroke-linecap="round"/>
        <path d="M 488,48 C 495,112 438,168 416,228 C 398,278 412,356 468,426"
              fill="none" stroke="#bae6fd" stroke-width="2" stroke-dasharray="6 10" stroke-linecap="round" opacity="0.7"/>

        <!-- Isla Canela (Sur-Oeste, terreno volcánico clásico) -->
        <g filter="url(#land-shadow)">
          <path d="M 135,515 L 298,512 L 315,568 L 265,595 L 142,592 L 118,552 Z"
                fill="url(#cinnabar-volcano)" stroke="#ecd79a" stroke-width="5.5" stroke-linejoin="round"/>
          <path d="M 135,515 L 298,512 L 315,568 L 265,595 L 142,592 L 118,552 Z"
                fill="none" stroke="#7c2d12" stroke-width="1.8" stroke-linejoin="round"/>
          <!-- Volcán de Isla Canela -->
          <polygon points="222,542 242,516 262,542" fill="#7c2d12" stroke="#431407" stroke-width="1.4"/>
          <ellipse cx="242" cy="518" rx="6" ry="2.8" fill="#fb923c"/>
          <circle cx="244" cy="508" r="3" fill="rgba(248, 250, 252, 0.55)"/>
          <circle cx="250" cy="501" r="4" fill="rgba(248, 250, 252, 0.4)"/>
        </g>

        <!-- Islas Espuma (decorativas en el mar del sur) -->
        <g opacity="0.92">
          <path d="M 374,562 L 398,550 L 428,556 L 434,576 L 404,584 L 376,578 Z" fill="#cbd5e1" stroke="#ecd79a" stroke-width="3.5" stroke-linejoin="round"/>
          <polygon points="388,566 402,548 416,566" fill="#94a3b8" stroke="#475569" stroke-width="1.2"/>
          <text x="404" y="596" text-anchor="middle" font-family="'Chakra Petch', sans-serif" font-size="8.5" font-weight="700" fill="#dbeafe" opacity="0.85">ISLAS ESPUMA</text>
        </g>

        <!-- Bosque Verde (árboles clásicos de Pokémon) -->
        <g id="viridian-forest">
          <ellipse cx="204" cy="256" rx="82" ry="58" fill="#3a913b" opacity="0.5"/>
          ${buildForestTreesSvg()}
        </g>

        <!-- Red de Rutas Clásicas de Kanto (doble trazo estilo GBA: borde marrón + camino arena) -->
        <g fill="none" stroke-linecap="round" stroke-linejoin="round">
          <!-- Ruta Marítima 21 (Paleta -> Isla Canela) -->
          <path d="M 205,470 L 205,546" stroke="#bae6fd" stroke-width="5" stroke-dasharray="7 7"/>
          <path d="M 205,470 L 205,546" stroke="#0284c7" stroke-width="1.5" stroke-dasharray="7 7"/>

          <!-- Borde exterior marrón de las rutas terrestres -->
          <g stroke="#7a5424" stroke-width="11">
            <path d="M 205,460 L 205,126"/>
            <path d="M 205,126 L 495,120"/>
            <path d="M 488,120 L 488,440"/>
            <path d="M 515,122 L 690,140 L 690,285"/>
            <path d="M 488,285 L 690,285"/>
            <path d="M 488,435 L 690,415 L 690,285"/>
            <path d="M 205,356 L 105,356 L 86,112"/>
          </g>
          <!-- Relleno interior arena/ocre de las rutas terrestres -->
          <g stroke="#f5dc93" stroke-width="6.5">
            <path d="M 205,460 L 205,126"/>
            <path d="M 205,126 L 495,120"/>
            <path d="M 488,120 L 488,440"/>
            <path d="M 515,122 L 690,140 L 690,285"/>
            <path d="M 488,285 L 690,285"/>
            <path d="M 488,435 L 690,415 L 690,285"/>
            <path d="M 205,356 L 105,356 L 86,112"/>
          </g>
        </g>

        <!-- Landmarks icónicos: Torre Silph, Torre Pokémon y S.S. Anne -->
        <!-- Torre Silph S.A. (Ciudad Azafrán) -->
        <g transform="translate(488, 282)" opacity="0.92" pointer-events="none">
          <rect x="-12" y="-18" width="24" height="32" rx="2" fill="#e2e8f0" stroke="#1e293b" stroke-width="1.6"/>
          <rect x="-8" y="-13" width="6" height="5" fill="#38bdf8"/>
          <rect x="2" y="-13" width="6" height="5" fill="#38bdf8"/>
          <rect x="-8" y="-5" width="6" height="5" fill="#38bdf8"/>
          <rect x="2" y="-5" width="6" height="5" fill="#38bdf8"/>
          <rect x="-4" y="4" width="8" height="10" fill="#7c3aed"/>
        </g>

        <!-- Torre Pokémon (Pueblo Lavanda) -->
        <g transform="translate(690, 278)" opacity="0.92" pointer-events="none">
          <rect x="-11" y="-4" width="22" height="18" fill="#c4b5fd" stroke="#312e81" stroke-width="1.5"/>
          <rect x="-8" y="-14" width="16" height="10" fill="#ddd6fe" stroke="#312e81" stroke-width="1.5"/>
          <polygon points="-12,-14 0,-26 12,-14" fill="#6d28d9" stroke="#312e81" stroke-width="1.5"/>
        </g>

        <!-- Barco S.S. Anne en Bahía Carmín -->
        <g transform="translate(558, 508)" pointer-events="none">
          <path d="M -24,0 L 24,0 L 18,9 L -18,9 Z" fill="#dc2626" stroke="#1e293b" stroke-width="1.4"/>
          <rect x="-16" y="-8" width="32" height="8" rx="1.5" fill="#f8fafc" stroke="#1e293b" stroke-width="1.3"/>
          <rect x="-8" y="-14" width="6" height="6" fill="#facc15" stroke="#1e293b" stroke-width="1.2"/>
          <rect x="3" y="-14" width="6" height="6" fill="#facc15" stroke="#1e293b" stroke-width="1.2"/>
          <text x="0" y="21" text-anchor="middle" font-family="'Chakra Petch', sans-serif" font-size="8.5" font-weight="700" fill="#e0f2fe">S.S. ANNE</text>
        </g>

        <!-- Cuadros rojos/azules de Ciudad estilo GBA Town Map -->
        <g stroke="#1e293b" stroke-width="1.8" pointer-events="none">
          <rect x="197" y="452" width="16" height="16" rx="2" fill="#ef4444"/> <!-- Pueblo Paleta -->
          <rect x="197" y="348" width="16" height="16" rx="2" fill="#22c55e"/> <!-- Ciudad Verde -->
          <rect x="197" y="118" width="18" height="16" rx="2" fill="#94a3b8"/> <!-- Ciudad Plateada -->
          <rect x="480" y="110" width="18" height="16" rx="2" fill="#38bdf8"/> <!-- Ciudad Celeste -->
          <rect x="480" y="427" width="18" height="16" rx="2" fill="#fb923c"/> <!-- Ciudad Carmín -->
          <rect x="197" y="544" width="16" height="16" rx="2" fill="#ef4444"/> <!-- Isla Canela -->
        </g>

        <!-- Carteles de ciudades estilo Pokémon GBA -->
        <g id="kanto-city-labels">
          ${buildCityLabelSvg(205, 496, 'PUEBLO PALETA', '#ef4444', 106)}
          ${buildCityLabelSvg(286, 376, 'CIUDAD VERDE', '#22c55e', 102)}
          ${buildCityLabelSvg(114, 210, 'BOSQUE VERDE', '#4ade80', 104)}
          ${buildCityLabelSvg(205, 86,  'CIUDAD PLATEADA', '#cbd5e1', 120)}
          ${buildCityLabelSvg(498, 76,  'CIUDAD CELESTE', '#38bdf8', 114)}
          ${buildCityLabelSvg(488, 212, 'AZAFRÁN · SILPH S.A.', '#c084fc', 136)}
          ${buildCityLabelSvg(692, 206, 'PUEBLO LAVANDA', '#facc15', 114)}
          ${buildCityLabelSvg(498, 476, 'CIUDAD CARMÍN', '#fb923c', 108)}
          ${buildCityLabelSvg(218, 598, 'ISLA CANELA', '#ef4444', 96)}
          ${buildCityLabelSvg(94,  54,  'MESETA AÑIL', '#facc15', 98)}
        </g>

        <!-- Capa dinámica de nodos de las 30 misiones -->
        <g id="kanto-nodes-layer"></g>

        <!-- Brújula Pokéball estilo mapa clásico en esquina inferior derecha -->
        <g transform="translate(746, 566)" pointer-events="none">
          <circle r="24" fill="#162133" stroke="#f8f4e3" stroke-width="2.2"/>
          <text x="0" y="-14" text-anchor="middle" font-family="'Press Start 2P', monospace" font-size="6.5" fill="#facc15">N</text>
          <path d="M -13,2 A 13,13 0 0,1 13,2 Z" fill="#dc0a2d" stroke="#0f172a" stroke-width="1.2"/>
          <path d="M -13,2 A 13,13 0 0,0 13,2 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="1.2"/>
          <line x1="-13" y1="2" x2="13" y2="2" stroke="#0f172a" stroke-width="2.4"/>
          <circle cx="0" cy="2" r="4" fill="#f8fafc" stroke="#0f172a" stroke-width="1.8"/>
        </g>

        <!-- Marco interior estilo Town Map GBA -->
        <rect x="4" y="4" width="792" height="612" rx="6" fill="none" stroke="#f8f4e3" stroke-width="2.5" opacity="0.45" pointer-events="none"/>
      </svg>
    `;

    this.nodesLayer = this.container.querySelector('#kanto-nodes-layer');
  }

  renderNodes({ missions, completedIds, unlockedMaxId, selectedMissionId, teacherMode, activeActFilter }) {
    if (!this.nodesLayer) return;
    this.nodesLayer.innerHTML = '';
    const svgNS = 'http://www.w3.org/2000/svg';

    missions.forEach((m) => {
      const contact = CONTACTS[m.contactId];
      const speaker = CONTACTS[m.speakerId || m.contactId] || contact;
      const isCompleted = completedIds.includes(m.id);
      const isUnlocked = teacherMode || m.id <= unlockedMaxId || isCompleted;
      const isNextTarget = !isCompleted && m.id === unlockedMaxId;
      const isSelected = m.id === selectedMissionId;
      const dimmed = activeActFilter !== 'all' && Number(activeActFilter) !== m.act;

      const g = document.createElementNS(svgNS, 'g');
      g.setAttribute('class', `map-node ${isUnlocked ? 'unlocked' : 'locked'} ${isCompleted ? 'completed' : ''} ${isSelected ? 'selected' : ''}`);
      g.setAttribute('transform', `translate(${m.coords.x}, ${m.coords.y})`);
      g.setAttribute('tabindex', isUnlocked ? '0' : '-1');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', `Misión ${m.id}: ${m.title}`);
      if (dimmed) g.setAttribute('opacity', '0.2');

      // Halo pulsante para la misión actual objetivo
      if (isNextTarget && !dimmed) {
        const pulse = document.createElementNS(svgNS, 'circle');
        pulse.setAttribute('r', '21');
        pulse.setAttribute('fill', 'none');
        pulse.setAttribute('stroke', '#facc15');
        pulse.setAttribute('stroke-width', '3');
        pulse.setAttribute('class', 'node-pulse-ring');
        g.appendChild(pulse);

        // Flecha animada estilo Pokémon RPG señalando el siguiente objetivo
        const arrow = document.createElementNS(svgNS, 'polygon');
        arrow.setAttribute('points', '-6,-28 6,-28 0,-19');
        arrow.setAttribute('fill', '#dc0a2d');
        arrow.setAttribute('stroke', '#fdfaf0');
        arrow.setAttribute('stroke-width', '1.6');
        arrow.setAttribute('class', 'node-target-arrow');
        g.appendChild(arrow);
      }

      // Anillo de selección blanco/dorado
      if (isSelected) {
        const ring = document.createElementNS(svgNS, 'circle');
        ring.setAttribute('r', '20');
        ring.setAttribute('fill', 'none');
        ring.setAttribute('stroke', '#fdfaf0');
        ring.setAttribute('stroke-width', '2.6');
        ring.setAttribute('stroke-dasharray', '5 3');
        ring.setAttribute('class', 'node-selected-ring');
        g.appendChild(ring);
      }

      // Medallón base del nodo (estilo ficha GBA con sombra)
      const circle = document.createElementNS(svgNS, 'circle');
      circle.setAttribute('r', isSelected ? '15.5' : '13.5');
      circle.setAttribute('filter', 'url(#node-shadow)');
      if (isCompleted) {
        circle.setAttribute('fill', '#ecfdf5');
        circle.setAttribute('stroke', '#16a34a');
        circle.setAttribute('stroke-width', '2.8');
      } else if (isUnlocked) {
        circle.setAttribute('fill', '#fdfaf0');
        circle.setAttribute('stroke', contact.color);
        circle.setAttribute('stroke-width', '2.8');
      } else {
        circle.setAttribute('fill', '#1e293b');
        circle.setAttribute('stroke', '#475569');
        circle.setAttribute('stroke-width', '1.8');
      }
      g.appendChild(circle);

      // Contenido interior: sprite del Pokémon si está desbloqueado/completado, o Pokéball/R bloqueada
      if (isUnlocked || isCompleted) {
        const sprite = document.createElementNS(svgNS, 'image');
        sprite.setAttribute('href', POKE_SPRITE_URL(m.featuredPokemon));
        sprite.setAttribute('x', '-14');
        sprite.setAttribute('y', '-14');
        sprite.setAttribute('width', '28');
        sprite.setAttribute('height', '28');
        sprite.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        g.appendChild(sprite);
      } else if (contact.markerType === 'rocket') {
        const rTxt = document.createElementNS(svgNS, 'text');
        rTxt.setAttribute('y', '4.5');
        rTxt.setAttribute('text-anchor', 'middle');
        rTxt.setAttribute('font-family', "'Press Start 2P', monospace");
        rTxt.setAttribute('font-size', '9.5');
        rTxt.setAttribute('fill', '#ef4444');
        rTxt.textContent = 'R';
        g.appendChild(rTxt);
      } else {
        // Mini Pokéball apagada
        const pbTop = document.createElementNS(svgNS, 'path');
        pbTop.setAttribute('d', 'M -7,0 A 7,7 0 0,1 7,0 Z');
        pbTop.setAttribute('fill', '#475569');
        g.appendChild(pbTop);
        const pbBot = document.createElementNS(svgNS, 'path');
        pbBot.setAttribute('d', 'M -7,0 A 7,7 0 0,0 7,0 Z');
        pbBot.setAttribute('fill', '#94a3b8');
        g.appendChild(pbBot);
        const pbLine = document.createElementNS(svgNS, 'line');
        pbLine.setAttribute('x1', '-7'); pbLine.setAttribute('y1', '0');
        pbLine.setAttribute('x2', '7');  pbLine.setAttribute('y2', '0');
        pbLine.setAttribute('stroke', '#0f172a'); pbLine.setAttribute('stroke-width', '1.8');
        g.appendChild(pbLine);
        const pbDot = document.createElementNS(svgNS, 'circle');
        pbDot.setAttribute('r', '2.3'); pbDot.setAttribute('fill', '#e2e8f0');
        pbDot.setAttribute('stroke', '#0f172a'); pbDot.setAttribute('stroke-width', '1');
        g.appendChild(pbDot);
      }

      // Pastilla con número de misión
      const numBg = document.createElementNS(svgNS, 'circle');
      numBg.setAttribute('cx', '11.5');
      numBg.setAttribute('cy', '-10.5');
      numBg.setAttribute('r', '7.2');
      numBg.setAttribute('fill', '#162133');
      numBg.setAttribute('stroke', isCompleted ? '#22c55e' : isUnlocked ? '#f8f4e3' : '#475569');
      numBg.setAttribute('stroke-width', '1.4');
      g.appendChild(numBg);

      const numTxt = document.createElementNS(svgNS, 'text');
      numTxt.setAttribute('x', '11.5');
      numTxt.setAttribute('y', '-7.8');
      numTxt.setAttribute('text-anchor', 'middle');
      numTxt.setAttribute('font-family', "'JetBrains Mono', monospace");
      numTxt.setAttribute('font-size', '7.5');
      numTxt.setAttribute('font-weight', '700');
      numTxt.setAttribute('fill', isCompleted ? '#4ade80' : isUnlocked ? '#fdfaf0' : '#94a3b8');
      numTxt.textContent = String(m.id);
      g.appendChild(numTxt);

      // Mini Pokéball roja de captura si la misión está completada
      if (isCompleted) {
        const caughtG = document.createElementNS(svgNS, 'g');
        caughtG.setAttribute('transform', 'translate(11, 10.5)');
        const cBg = document.createElementNS(svgNS, 'circle');
        cBg.setAttribute('r', '6.2');
        cBg.setAttribute('fill', '#ffffff');
        cBg.setAttribute('stroke', '#0f172a');
        cBg.setAttribute('stroke-width', '1.4');
        caughtG.appendChild(cBg);
        const cTop = document.createElementNS(svgNS, 'path');
        cTop.setAttribute('d', 'M -5.5,0 A 5.5,5.5 0 0,1 5.5,0 Z');
        cTop.setAttribute('fill', '#dc0a2d');
        caughtG.appendChild(cTop);
        const cLine = document.createElementNS(svgNS, 'line');
        cLine.setAttribute('x1', '-5.8'); cLine.setAttribute('y1', '0');
        cLine.setAttribute('x2', '5.8');  cLine.setAttribute('y2', '0');
        cLine.setAttribute('stroke', '#0f172a'); cLine.setAttribute('stroke-width', '1.4');
        caughtG.appendChild(cLine);
        const cDot = document.createElementNS(svgNS, 'circle');
        cDot.setAttribute('r', '2'); cDot.setAttribute('fill', '#ffffff');
        cDot.setAttribute('stroke', '#0f172a'); cDot.setAttribute('stroke-width', '1');
        caughtG.appendChild(cDot);
        g.appendChild(caughtG);
      }

      g.addEventListener('mouseenter', (evt) => this._showTooltip(evt, m, speaker, isCompleted, isUnlocked, teacherMode));
      g.addEventListener('mousemove', (evt) => this._positionTooltip(evt));
      g.addEventListener('mouseleave', () => this._hideTooltip());
      g.addEventListener('click', () => {
        if (isUnlocked) this.onSelectMission(m.id);
      });
      g.addEventListener('keydown', (evt) => {
        if ((evt.key === 'Enter' || evt.key === ' ') && isUnlocked) {
          evt.preventDefault();
          this.onSelectMission(m.id);
        }
      });

      this.nodesLayer.appendChild(g);
    });
  }

  _showTooltip(evt, mission, speaker, isCompleted, isUnlocked, teacherMode) {
    if (!this.tooltip) return;
    const statusHtml = isCompleted
      ? '<span class="tt-status done">● CAPTURADO</span>'
      : isUnlocked
        ? '<span class="tt-status open">★ DISPONIBLE</span>'
        : '<span class="tt-status locked">🔒 BLOQUEADA</span>';

    // No revelar las cláusulas SQL al alumno en el tooltip hasta completar (o en Modo Profesor)
    const extraLine = (teacherMode || isCompleted)
      ? `<div class="tt-concepts">${mission.concepts.join(' · ')}</div>`
      : `<div class="tt-hint-note">Completa la misión para capturar este Pokémon</div>`;

    this.tooltip.innerHTML = `
      <div class="tt-header">
        <span class="tt-num">MISIÓN ${String(mission.id).padStart(2, '0')}</span>
        ${statusHtml}
      </div>
      <div class="tt-title">${mission.title}</div>
      <div class="tt-meta">💬 ${speaker.name} · 📍 ${mission.location}</div>
      ${extraLine}
    `;
    this.tooltip.classList.add('visible');
    this._positionTooltip(evt);
  }

  _positionTooltip(evt) {
    if (!this.tooltip) return;
    const rect = this.container.getBoundingClientRect();
    let x = evt.clientX - rect.left + 14;
    let y = evt.clientY - rect.top - 12;
    if (x + 245 > rect.width) x = evt.clientX - rect.left - 255;
    if (y < 8) y = 8;
    this.tooltip.style.left = `${Math.max(8, x)}px`;
    this.tooltip.style.top = `${y}px`;
  }

  _hideTooltip() {
    if (this.tooltip) this.tooltip.classList.remove('visible');
  }
}
