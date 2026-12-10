/**
 * map.js — Mapa vectorial interactivo SVG de "Neo-Sevilla" estilo Atlas/Pausa GTA V
 * (autopistas doradas, parques, rascacielos con helipuertos, muelles con contenedores,
 * río Guadal-Neo con puentes y blips de contacto DiceBear v9).
 */

import {
  initDiceBear,
  getAvatarHtmlFromConfig,
  getUserAvatarUrl
} from '../../js/avatar-utils.js';
import { CONTACTS } from './missions.js';

/**
 * Configuraciones DiceBear v9 (avataaars) personalizadas para los contactos de Neo-Sevilla.
 * En el Acto V (root), el juego integrado sustituye el retrato por el avatar real del usuario.
 */
export const CONTACT_AVATAR_CONFIGS = {
  tuerto: {
    seed: 'gta-el-tuerto-mateo',
    config: {
      top: 'shortFlat',
      hairColor: '2c1b18',
      skinColor: 'd08b5b',
      eyes: 'default',
      mouth: 'serious',
      accessories: 'eyepatch',
      facialHair: 'beardMedium',
      clothing: 'collarAndSweater',
      clothesColor: '1f2937',
      backgroundColor: 'f0b931'
    }
  },
  reina: {
    seed: 'gta-reina-del-sur-carmen',
    config: {
      top: 'straight01',
      hairColor: '2c1b18',
      skinColor: 'edb98a',
      eyes: 'side',
      mouth: 'twinkle',
      accessories: 'sunglasses',
      facialHair: 'none',
      clothing: 'blazerAndShirt',
      clothesColor: 'dc2626',
      backgroundColor: 'f43f8e'
    }
  },
  crupier: {
    seed: 'gta-el-crupier-lorenzo',
    config: {
      top: 'sides',
      hairColor: 'e8e1e1',
      skinColor: 'ffdbb4',
      eyes: 'side',
      mouth: 'twinkle',
      accessories: 'wayfarers',
      facialHair: 'moustacheFancy',
      clothing: 'blazerAndShirt',
      clothesColor: '1f2937',
      backgroundColor: 'ff9f43'
    }
  },
  zero: {
    seed: 'gta-zero-nadia',
    config: {
      top: 'bob',
      hairColor: '6366f1',
      skinColor: 'ffdbb4',
      eyes: 'default',
      mouth: 'serious',
      accessories: 'kurt',
      facialHair: 'none',
      clothing: 'hoodie',
      clothesColor: '1f2937',
      backgroundColor: '38bdf8'
    }
  },
  root: {
    seed: 'gta-v-terminal-root',
    config: {
      top: 'shaggy',
      hairColor: '2c1b18',
      skinColor: 'edb98a',
      eyes: 'default',
      mouth: 'serious',
      accessories: 'sunglasses',
      facialHair: 'beardLight',
      clothing: 'hoodie',
      clothesColor: 'dc2626',
      backgroundColor: 'ef4444'
    }
  }
};

export async function ensureGtaAvatarsReady() {
  try {
    await initDiceBear();
  } catch (_) {}
}

export function getContactAvatarUrl(contactId, userAvatarUrl = null) {
  if (contactId === 'root' && userAvatarUrl) {
    return userAvatarUrl;
  }
  const preset = CONTACT_AVATAR_CONFIGS[contactId] || CONTACT_AVATAR_CONFIGS.tuerto;
  return getUserAvatarUrl({ uid: preset.seed, avatarConfig: preset.config });
}

export function getContactAvatarHtml(contactId, userAvatarUrl = null) {
  const contact = CONTACTS[contactId] || CONTACTS.tuerto;
  if (contactId === 'root' && userAvatarUrl) {
    return `
      <div class="contact-avatar-inner is-root">
        <img src="${userAvatarUrl}" alt="Avatar de ${contact.alias}" class="contact-dicebear-img">
        <span class="contact-blip-tag" style="background:${contact.color}; color:#ffffff;">ROOT</span>
      </div>
    `;
  }
  const preset = CONTACT_AVATAR_CONFIGS[contactId] || CONTACT_AVATAR_CONFIGS.tuerto;
  const avatarMarkup = getAvatarHtmlFromConfig(
    preset.config,
    preset.seed,
    'contact-dicebear-svg',
    contact.alias
  );
  return `
    <div class="contact-avatar-inner">
      ${avatarMarkup}
      <span class="contact-blip-tag" style="background:${contact.color}; color:#0d0f12;">${contact.blip}</span>
    </div>
  `;
}

export function getContactAvatarSvg(contactId, userAvatarUrl = null) {
  return getContactAvatarHtml(contactId, userAvatarUrl);
}

/**
 * Helper para generar cartel de distrito estilo GTA V Pause Map.
 */
function buildDistrictBannerSvg(x, y, text, accentColor, width = 126) {
  return `
    <g transform="translate(${x}, ${y})" pointer-events="none">
      <rect x="0" y="0" width="${width}" height="21" rx="2" fill="rgba(12, 15, 20, 0.88)" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
      <rect x="0" y="0" width="4.5" height="21" rx="1" fill="${accentColor}"/>
      <text x="11" y="15.2" font-family="'Bebas Neue', 'Oswald', sans-serif" font-size="14.5" letter-spacing="1.4" fill="#f8fafc">${text}</text>
    </g>
  `;
}

/**
 * Renderiza el mapa SVG de Neo-Sevilla estilo GTA V Pause Atlas + blips interactivos.
 */
export class NeoSevillaMap {
  constructor(containerEl, tooltipEl, { onSelectMission }) {
    this.container = containerEl;
    this.tooltip = tooltipEl;
    this.onSelectMission = onSelectMission;
    this.blipsLayer = null;
    this._buildBaseSvg();
  }

  _buildBaseSvg() {
    this.container.innerHTML = `
      <svg id="neo-sevilla-svg" viewBox="0 0 800 620" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mapa Atlas GTA de Neo-Sevilla">
        <defs>
          <!-- Textura sutil de mapa satélite urbano GTA V -->
          <pattern id="gta-urban-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(255,255,255,0.035)" stroke-width="1"/>
          </pattern>

          <!-- Patrón de agua costera GTA V -->
          <pattern id="gta-water-lines" width="28" height="16" patternUnits="userSpaceOnUse">
            <line x1="2" y1="6" x2="14" y2="6" stroke="rgba(147, 197, 253, 0.16)" stroke-width="1.3" stroke-linecap="round"/>
            <line x1="14" y1="14" x2="26" y2="14" stroke="rgba(147, 197, 253, 0.13)" stroke-width="1.2" stroke-linecap="round"/>
          </pattern>

          <!-- Gradiente río Guadal-Neo y bahía -->
          <linearGradient id="gta-river-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1d5b82"/>
            <stop offset="50%" stop-color="#174a6b"/>
            <stop offset="100%" stop-color="#103652"/>
          </linearGradient>

          <!-- Sombra 3D para manzanas y edificios -->
          <filter id="bldg-shadow" x="-8%" y="-8%" width="120%" height="120%">
            <feDropShadow dx="2.5" dy="2.5" stdDeviation="0" flood-color="#1a1f28" flood-opacity="0.72"/>
          </filter>

          <!-- Sombra para blips -->
          <filter id="blip-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#000000" flood-opacity="0.72"/>
          </filter>

          <!-- Clip circular para retratos DiceBear -->
          <clipPath id="blip-avatar-clip">
            <circle cx="0" cy="0" r="12.5"/>
          </clipPath>
        </defs>

        <!-- Base terrestre estilo Atlas GTA V (asfalto/hormigón satélite) -->
        <rect width="800" height="620" fill="#3b424d"/>
        <rect width="800" height="620" fill="url(#gta-urban-grid)"/>

        <!-- Fondos sutiles por distrito (tonos realistas de terreno urbano) -->
        <g id="district-terrains">
          <!-- Puerto Viejo (Noroeste - industrial portuario) -->
          <polygon points="16,18 286,18 264,312 16,312" fill="#434852"/>
          <!-- Los Muelles (Suroeste - zona portuaria y almacenes) -->
          <polygon points="16,320 262,320 238,604 16,604" fill="#47484d"/>
          <!-- Barrio Norte (Norte - residencial y parque) -->
          <polygon points="326,18 784,18 784,184 316,184" fill="#46504b"/>
          <!-- Centro Financiero (Centro - hormigón denso) -->
          <polygon points="314,192 546,192 546,412 308,412" fill="#3f4754"/>
          <!-- Casino Imperial (Este - zona resort cálida) -->
          <polygon points="554,192 784,192 784,412 554,412" fill="#4b4744"/>
          <!-- Comisaría Central (Sur-Este - complejo seguridad) -->
          <polygon points="304,420 784,420 784,604 282,604" fill="#454147"/>
        </g>

        <!-- Zonas verdes / Parques urbanos (estilo mapa GTA V) -->
        <g id="gta-parks">
          <!-- Parque del Norte (Barrio Norte) -->
          <rect x="466" y="42" width="180" height="72" rx="10" fill="#4f7c4f" stroke="#395c3a" stroke-width="2"/>
          <ellipse cx="556" cy="78" rx="34" ry="16" fill="#23658f" stroke="#6aa5cc" stroke-width="1.5"/>
          <circle cx="490" cy="60" r="8" fill="#3a663b"/>
          <circle cx="504" cy="92" r="9" fill="#3a663b"/>
          <circle cx="622" cy="64" r="9" fill="#3a663b"/>
          <circle cx="608" cy="95" r="7" fill="#3a663b"/>

          <!-- Jardines del Casino Imperial -->
          <circle cx="665" cy="302" r="66" fill="#4f7c4f" stroke="#3a5e3b" stroke-width="2"/>
          <!-- Bulevar arbolado oeste -->
          <rect x="34" y="256" width="54" height="44" rx="6" fill="#4c754d" stroke="#385739" stroke-width="1.5"/>
          <!-- Plaza financiera -->
          <rect x="424" y="276" width="54" height="44" rx="5" fill="#4f7c4f" stroke="#395c3a" stroke-width="1.5"/>
          <circle cx="451" cy="298" r="10" fill="#2a6f97"/>
        </g>

        <!-- Ribera arenosa / Paseo marítimo del Río Guadal-Neo -->
        <path d="M 336 0 C 324 115, 304 210, 306 315 C 308 425, 292 520, 276 620 L 212 620 C 228 520, 244 425, 242 315 C 240 210, 258 115, 270 0 Z"
              fill="#7d7763"/>

        <!-- Río Guadal-Neo (agua estilo Atlas GTA V) -->
        <path d="M 326 0 C 314 115, 294 210, 296 315 C 298 425, 282 520, 266 620 L 222 620 C 238 520, 254 425, 252 315 C 250 210, 268 115, 280 0 Z"
              fill="url(#gta-river-grad)" stroke="#2c7aa8" stroke-width="2"/>
        <path d="M 326 0 C 314 115, 294 210, 296 315 C 298 425, 282 520, 266 620 L 222 620 C 238 520, 254 425, 252 315 C 250 210, 268 115, 280 0 Z"
              fill="url(#gta-water-lines)"/>

        <!-- Muelles, espigones y cargueros en Puerto Viejo y Los Muelles -->
        <g id="harbor-details">
          <!-- Espigones de hormigón -->
          <rect x="248" y="96" width="24" height="8" rx="1" fill="#6b7280" stroke="#1f2937" stroke-width="1"/>
          <rect x="242" y="148" width="25" height="8" rx="1" fill="#6b7280" stroke="#1f2937" stroke-width="1"/>
          <rect x="240" y="368" width="26" height="8" rx="1" fill="#6b7280" stroke="#1f2937" stroke-width="1"/>
          <rect x="234" y="468" width="26" height="8" rx="1" fill="#6b7280" stroke="#1f2937" stroke-width="1"/>
          <rect x="224" y="538" width="26" height="8" rx="1" fill="#6b7280" stroke="#1f2937" stroke-width="1"/>

          <!-- Barco carguero amarrado en Los Muelles -->
          <g transform="translate(268, 502) rotate(8)">
            <path d="M -7,-22 L 7,-22 L 9,14 L 0,24 L -9,14 Z" fill="#991b1b" stroke="#111827" stroke-width="1.2"/>
            <rect x="-5" y="-14" width="10" height="7" fill="#f0b931"/>
            <rect x="-5" y="-5" width="10" height="7" fill="#38bdf8"/>
            <rect x="-5" y="4" width="10" height="6" fill="#e2e8f0"/>
          </g>
          <!-- Yate en Puerto Viejo -->
          <g transform="translate(284, 72) rotate(10)">
            <path d="M -5,-14 L 5,-14 L 6,10 L 0,16 L -6,10 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="1"/>
            <rect x="-3" y="-6" width="6" height="9" fill="#38bdf8"/>
          </g>
        </g>

        <!-- Red de Calles Secundarias (gris claro con borde oscuro) -->
        <g id="secondary-roads" fill="none" stroke-linecap="square" stroke-linejoin="round">
          <g stroke="#222730" stroke-width="7.5">
            <path d="M 74 20 L 74 600"/>
            <path d="M 196 20 L 196 600"/>
            <path d="M 382 20 L 382 600"/>
            <path d="M 468 188 L 468 600"/>
            <path d="M 665 20 L 665 600"/>
            <path d="M 746 20 L 746 600"/>
            <path d="M 20 112 L 266 112"/>
            <path d="M 20 250 L 254 250"/>
            <path d="M 20 492 L 244 492"/>
            <path d="M 322 126 L 780 126"/>
            <path d="M 314 254 L 780 254"/>
            <path d="M 304 510 L 780 510"/>
          </g>
          <g stroke="#8e98a8" stroke-width="4.5">
            <path d="M 74 20 L 74 600"/>
            <path d="M 196 20 L 196 600"/>
            <path d="M 382 20 L 382 600"/>
            <path d="M 468 188 L 468 600"/>
            <path d="M 665 20 L 665 600"/>
            <path d="M 746 20 L 746 600"/>
            <path d="M 20 112 L 266 112"/>
            <path d="M 20 250 L 254 250"/>
            <path d="M 20 492 L 244 492"/>
            <path d="M 322 126 L 780 126"/>
            <path d="M 314 254 L 780 254"/>
            <path d="M 304 510 L 780 510"/>
          </g>
        </g>

        <!-- Autopistas Principales estilo GTA V (naranja/dorado con doble borde) -->
        <g id="gta-highways" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <!-- Borde oscuro exterior -->
          <g stroke="#1b1f27" stroke-width="13">
            <path d="M 135 14 L 135 606"/>
            <path d="M 550 14 L 550 606"/>
            <path d="M 14 188 L 786 188"/>
            <path d="M 14 316 L 786 316"/>
            <path d="M 14 416 L 786 416"/>
          </g>
          <!-- Asfalto dorado autopista GTA -->
          <g stroke="#d9922b" stroke-width="8">
            <path d="M 135 14 L 135 606"/>
            <path d="M 550 14 L 550 606"/>
            <path d="M 14 188 L 786 188"/>
            <path d="M 14 316 L 786 316"/>
            <path d="M 14 416 L 786 416"/>
          </g>
          <!-- Línea divisoria central -->
          <g stroke="#fde68a" stroke-width="1.3" stroke-dasharray="8 8" opacity="0.7">
            <path d="M 135 14 L 135 606"/>
            <path d="M 550 14 L 550 606"/>
            <path d="M 14 188 L 786 188"/>
            <path d="M 14 316 L 786 316"/>
            <path d="M 14 416 L 786 416"/>
          </g>
        </g>

        <!-- Puentes sobre el Río Guadal-Neo -->
        <g id="gta-bridges">
          <g transform="translate(242, 180)">
            <rect width="74" height="16" rx="2" fill="#475569" stroke="#0f172a" stroke-width="1.8"/>
            <line x1="2" y1="8" x2="72" y2="8" stroke="#facc15" stroke-width="1.5" stroke-dasharray="6 5"/>
            <circle cx="16" cy="2" r="2.2" fill="#38bdf8"/><circle cx="58" cy="2" r="2.2" fill="#38bdf8"/>
            <circle cx="16" cy="14" r="2.2" fill="#38bdf8"/><circle cx="58" cy="14" r="2.2" fill="#38bdf8"/>
          </g>
          <g transform="translate(239, 308)">
            <rect width="72" height="16" rx="2" fill="#475569" stroke="#0f172a" stroke-width="1.8"/>
            <line x1="2" y1="8" x2="70" y2="8" stroke="#facc15" stroke-width="1.5" stroke-dasharray="6 5"/>
            <circle cx="16" cy="2" r="2.2" fill="#f0b931"/><circle cx="56" cy="2" r="2.2" fill="#f0b931"/>
            <circle cx="16" cy="14" r="2.2" fill="#f0b931"/><circle cx="56" cy="14" r="2.2" fill="#f0b931"/>
          </g>
          <g transform="translate(232, 408)">
            <rect width="74" height="16" rx="2" fill="#475569" stroke="#0f172a" stroke-width="1.8"/>
            <line x1="2" y1="8" x2="72" y2="8" stroke="#facc15" stroke-width="1.5" stroke-dasharray="6 5"/>
            <circle cx="16" cy="2" r="2.2" fill="#ef4444"/><circle cx="58" cy="2" r="2.2" fill="#ef4444"/>
            <circle cx="16" cy="14" r="2.2" fill="#ef4444"/><circle cx="58" cy="14" r="2.2" fill="#ef4444"/>
          </g>
        </g>

        <!-- Manzanas y Edificios 3D (Siluetas arquitectónicas con sombra) -->
        <g class="city-blocks" filter="url(#bldg-shadow)">
          <!-- Puerto Viejo: contenedores y naves portuarias -->
          <rect x="26" y="64" width="38" height="36" rx="2" fill="#5e6878" stroke="#232933" stroke-width="1.2"/>
          <rect x="86" y="64" width="38" height="36" rx="2" fill="#545e6e" stroke="#232933" stroke-width="1.2"/>
          <rect x="148" y="62" width="38" height="38" rx="2" fill="#636e80" stroke="#232933" stroke-width="1.2"/>
          <!-- Contenedores de colores -->
          <rect x="206" y="66" width="26" height="9" fill="#dc2626" stroke="#111827" stroke-width="0.9"/>
          <rect x="206" y="78" width="26" height="9" fill="#2563eb" stroke="#111827" stroke-width="0.9"/>
          <rect x="206" y="90" width="26" height="9" fill="#eab308" stroke="#111827" stroke-width="0.9"/>
          <rect x="28" y="128" width="36" height="44" rx="2" fill="#586272" stroke="#232933" stroke-width="1.2"/>
          <rect x="86" y="130" width="36" height="42" rx="2" fill="#646f80" stroke="#232933" stroke-width="1.2"/>
          <rect x="148" y="130" width="36" height="42" rx="2" fill="#525b6b" stroke="#232933" stroke-width="1.2"/>
          <rect x="148" y="206" width="38" height="32" rx="2" fill="#5c6676" stroke="#232933" stroke-width="1.2"/>
          <rect x="96" y="264" width="28" height="34" rx="2" fill="#646f80" stroke="#232933" stroke-width="1.2"/>

          <!-- Los Muelles: naves logísticas y talleres -->
          <rect x="26" y="346" width="38" height="52" rx="2" fill="#5c626d" stroke="#232933" stroke-width="1.2"/>
          <rect x="84" y="346" width="40" height="52" rx="2" fill="#686f7c" stroke="#232933" stroke-width="1.2"/>
          <rect x="148" y="346" width="38" height="52" rx="2" fill="#535a66" stroke="#232933" stroke-width="1.2"/>
          <rect x="26" y="432" width="38" height="46" rx="2" fill="#626976" stroke="#232933" stroke-width="1.2"/>
          <rect x="84" y="432" width="40" height="46" rx="2" fill="#545b68" stroke="#232933" stroke-width="1.2"/>
          <rect x="148" y="432" width="36" height="46" rx="2" fill="#666e7b" stroke="#232933" stroke-width="1.2"/>
          <rect x="26" y="510" width="38" height="68" rx="2" fill="#575f6d" stroke="#232933" stroke-width="1.2"/>
          <rect x="84" y="510" width="40" height="68" rx="2" fill="#656d7a" stroke="#232933" stroke-width="1.2"/>
          <rect x="148" y="510" width="36" height="68" rx="2" fill="#505865" stroke="#232933" stroke-width="1.2"/>

          <!-- Barrio Norte: bloques residenciales -->
          <rect x="334" y="52" width="36" height="56" rx="2" fill="#616c7a" stroke="#232933" stroke-width="1.2"/>
          <rect x="396" y="52" width="54" height="56" rx="2" fill="#6c7785" stroke="#232933" stroke-width="1.2"/>
          <rect x="678" y="44" width="54" height="66" rx="2" fill="#636e7c" stroke="#232933" stroke-width="1.2"/>
          <rect x="396" y="138" width="136" height="32" rx="2" fill="#5c6776" stroke="#232933" stroke-width="1.2"/>
          <rect x="572" y="138" width="76" height="32" rx="2" fill="#677282" stroke="#232933" stroke-width="1.2"/>
          <rect x="678" y="138" width="54" height="32" rx="2" fill="#5a6473" stroke="#232933" stroke-width="1.2"/>

          <!-- Centro Financiero: rascacielos acristalados + helipuerto H -->
          <rect x="330" y="206" width="40" height="38" rx="3" fill="#6a7a90" stroke="#1e293b" stroke-width="1.5"/>
          <rect x="394" y="206" width="60" height="38" rx="3" fill="#7789a1" stroke="#1e293b" stroke-width="1.5"/>
          <rect x="480" y="206" width="54" height="38" rx="3" fill="#607188" stroke="#1e293b" stroke-width="1.5"/>
          <rect x="330" y="268" width="40" height="36" rx="3" fill="#73859d" stroke="#1e293b" stroke-width="1.5"/>
          <!-- Torre Financiera con Helipuerto -->
          <rect x="480" y="266" width="54" height="38" rx="3" fill="#687a92" stroke="#38bdf8" stroke-width="1.5"/>
          <circle cx="507" cy="285" r="12" fill="#334155" stroke="#facc15" stroke-width="1.4"/>
          <text x="507" y="289" text-anchor="middle" font-family="'Oswald', sans-serif" font-size="11" font-weight="700" fill="#facc15">H</text>
          <rect x="330" y="334" width="40" height="64" rx="3" fill="#64758b" stroke="#1e293b" stroke-width="1.5"/>
          <rect x="394" y="334" width="60" height="64" rx="3" fill="#76889f" stroke="#1e293b" stroke-width="1.5"/>
          <rect x="480" y="334" width="54" height="64" rx="3" fill="#627287" stroke="#1e293b" stroke-width="1.5"/>

          <!-- Casino Imperial: glorieta monumental + cúpula dorada -->
          <circle cx="665" cy="302" r="46" fill="#595047" stroke="#f0b931" stroke-width="2.2"/>
          <circle cx="665" cy="302" r="24" fill="#d9922b" stroke="#1f2937" stroke-width="1.8"/>
          <circle cx="665" cy="302" r="11" fill="#fef08a" opacity="0.8"/>
          <rect x="568" y="204" width="46" height="38" rx="3" fill="#6c6259" stroke="#232933" stroke-width="1.3"/>
          <rect x="702" y="204" width="34" height="38" rx="3" fill="#6c6259" stroke="#232933" stroke-width="1.3"/>
          <rect x="568" y="354" width="46" height="44" rx="3" fill="#655c54" stroke="#232933" stroke-width="1.3"/>
          <rect x="702" y="354" width="34" height="44" rx="3" fill="#655c54" stroke="#232933" stroke-width="1.3"/>

          <!-- Comisaría Central: complejo fortificado + helipuerto policial -->
          <rect x="394" y="436" width="140" height="60" rx="4" fill="#5e6573" stroke="#ef4444" stroke-width="1.8"/>
          <rect x="568" y="436" width="166" height="60" rx="4" fill="#575f6d" stroke="#3b82f6" stroke-width="1.8"/>
          <circle cx="696" cy="466" r="14" fill="#1e293b" stroke="#ef4444" stroke-width="1.6"/>
          <text x="696" y="470.5" text-anchor="middle" font-family="'Oswald', sans-serif" font-size="12" font-weight="700" fill="#ffffff">H</text>
          <rect x="394" y="524" width="140" height="58" rx="4" fill="#555d6b" stroke="#232933" stroke-width="1.3"/>
          <rect x="568" y="524" width="166" height="58" rx="4" fill="#5b6372" stroke="#232933" stroke-width="1.3"/>
        </g>

        <!-- Carteles de Distritos estilo GTA V -->
        <g id="district-labels">
          ${buildDistrictBannerSvg(24, 24,  'PUERTO VIEJO',       '#f43f8e', 112)}
          ${buildDistrictBannerSvg(24, 326, 'LOS MUELLES',        '#f0b931', 108)}
          ${buildDistrictBannerSvg(334, 24, 'BARRIO NORTE',       '#94a3b8', 112)}
          ${buildDistrictBannerSvg(324, 198,'CENTRO FINANCIERO',  '#38bdf8', 142)}
          ${buildDistrictBannerSvg(564, 198,'CASINO IMPERIAL',    '#ff9f43', 128)}
          ${buildDistrictBannerSvg(318, 426,'COMISARÍA CENTRAL',  '#ef4444', 142)}
          <text x="275" y="272" fill="#93c5fd" font-family="'Oswald', sans-serif" font-size="10.5" font-weight="700" opacity="0.82" transform="rotate(-88 275 272)" letter-spacing="3" pointer-events="none">RÍO GUADAL-NEO</text>
        </g>

        <!-- Capa dinámica de Blips de misiones -->
        <g id="map-blips-layer"></g>

        <!-- Brújula GTA V en esquina inferior derecha -->
        <g transform="translate(758, 576)" pointer-events="none">
          <circle r="21" fill="rgba(12, 15, 20, 0.92)" stroke="#f0b931" stroke-width="2"/>
          <polygon points="0,-14 4.5,-2 0,-5 -4.5,-2" fill="#f0b931"/>
          <polygon points="0,14 3.5,4 0,6 -3.5,4" fill="#64748b"/>
          <text x="0" y="9" text-anchor="middle" font-family="'Bebas Neue', sans-serif" font-size="11" fill="#f8fafc">N</text>
        </g>

        <!-- Marco interior estilo Radar/Pausa GTA -->
        <rect x="4" y="4" width="792" height="612" rx="4" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" pointer-events="none"/>
      </svg>
    `;

    this.blipsLayer = this.container.querySelector('#map-blips-layer');
  }

  renderBlips({ missions, completedIds, unlockedMaxId, selectedMissionId, teacherMode, activeActFilter, userAvatarUrl = null }) {
    if (!this.blipsLayer) return;
    this.blipsLayer.innerHTML = '';

    const svgNS = 'http://www.w3.org/2000/svg';

    missions.forEach((m) => {
      const contact = CONTACTS[m.contactId];
      const isCompleted = completedIds.includes(m.id);
      const isUnlocked = teacherMode || m.id <= unlockedMaxId || isCompleted;
      const isNextTarget = !isCompleted && m.id === unlockedMaxId;
      const isSelected = m.id === selectedMissionId;
      const dimmedByFilter = activeActFilter !== 'all' && Number(activeActFilter) !== m.act;

      const g = document.createElementNS(svgNS, 'g');
      g.setAttribute('class', `map-blip ${isUnlocked ? 'unlocked' : 'locked'} ${isCompleted ? 'completed' : ''} ${isSelected ? 'selected' : ''} ${isNextTarget ? 'next-target' : ''}`);
      g.setAttribute('transform', `translate(${m.coords.x}, ${m.coords.y})`);
      g.setAttribute('tabindex', isUnlocked ? '0' : '-1');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', `Misión ${m.id}: ${m.title}`);
      if (dimmedByFilter) {
        g.setAttribute('opacity', '0.18');
      }

      // Halo GPS pulsante + flecha objetivo estilo GTA V
      if (isNextTarget && !dimmedByFilter) {
        const pulse = document.createElementNS(svgNS, 'circle');
        pulse.setAttribute('r', '21');
        pulse.setAttribute('fill', 'none');
        pulse.setAttribute('stroke', '#f0b931');
        pulse.setAttribute('stroke-width', '3');
        pulse.setAttribute('class', 'blip-pulse-ring');
        g.appendChild(pulse);

        const arrow = document.createElementNS(svgNS, 'polygon');
        arrow.setAttribute('points', '-6,-28 6,-28 0,-19');
        arrow.setAttribute('fill', '#f0b931');
        arrow.setAttribute('stroke', '#000000');
        arrow.setAttribute('stroke-width', '1.6');
        arrow.setAttribute('class', 'blip-target-arrow');
        g.appendChild(arrow);
      }

      // Retícula de selección activa
      if (isSelected) {
        const ring = document.createElementNS(svgNS, 'circle');
        ring.setAttribute('r', '20');
        ring.setAttribute('fill', 'none');
        ring.setAttribute('stroke', '#ffffff');
        ring.setAttribute('stroke-width', '2.4');
        ring.setAttribute('stroke-dasharray', '5 3');
        ring.setAttribute('class', 'blip-selected-ring');
        g.appendChild(ring);
      }

      // Base del marcador (borde negro sólido estilo blip GTA)
      const baseCircle = document.createElementNS(svgNS, 'circle');
      baseCircle.setAttribute('r', isSelected ? '15.5' : '13.5');
      baseCircle.setAttribute('filter', 'url(#blip-shadow)');
      if (isCompleted) {
        baseCircle.setAttribute('fill', '#0f2417');
        baseCircle.setAttribute('stroke', '#56b85a');
        baseCircle.setAttribute('stroke-width', '2.8');
      } else if (isUnlocked) {
        baseCircle.setAttribute('fill', '#11151c');
        baseCircle.setAttribute('stroke', contact.color);
        baseCircle.setAttribute('stroke-width', '2.8');
      } else {
        baseCircle.setAttribute('fill', '#161b24');
        baseCircle.setAttribute('stroke', '#475569');
        baseCircle.setAttribute('stroke-width', '1.8');
      }
      g.appendChild(baseCircle);

      // Retrato DiceBear si está desbloqueado, candado vectorial si bloqueado
      if (isUnlocked || isCompleted) {
        const avatarUrl = getContactAvatarUrl(m.contactId, userAvatarUrl);
        const img = document.createElementNS(svgNS, 'image');
        img.setAttribute('href', avatarUrl);
        img.setAttribute('x', '-12.5');
        img.setAttribute('y', '-12.5');
        img.setAttribute('width', '25');
        img.setAttribute('height', '25');
        img.setAttribute('clip-path', 'url(#blip-avatar-clip)');
        img.setAttribute('preserveAspectRatio', 'xMidYMid slice');
        if (isCompleted && !isSelected) {
          img.setAttribute('opacity', '0.84');
        }
        g.appendChild(img);
      } else {
        const lockBody = document.createElementNS(svgNS, 'rect');
        lockBody.setAttribute('x', '-4.2');
        lockBody.setAttribute('y', '-1');
        lockBody.setAttribute('width', '8.4');
        lockBody.setAttribute('height', '6.5');
        lockBody.setAttribute('rx', '1.4');
        lockBody.setAttribute('fill', '#64748b');
        g.appendChild(lockBody);

        const lockArch = document.createElementNS(svgNS, 'path');
        lockArch.setAttribute('d', 'M -2.6 -1 V -3.4 A 2.6 2.6 0 0 1 2.6 -3.4 V -1');
        lockArch.setAttribute('fill', 'none');
        lockArch.setAttribute('stroke', '#94a3b8');
        lockArch.setAttribute('stroke-width', '1.5');
        g.appendChild(lockArch);
      }

      // Pastilla de número de misión
      const numBadgeBg = document.createElementNS(svgNS, 'circle');
      numBadgeBg.setAttribute('cx', '11.5');
      numBadgeBg.setAttribute('cy', '-10.5');
      numBadgeBg.setAttribute('r', '7.2');
      numBadgeBg.setAttribute('fill', '#0b0d12');
      numBadgeBg.setAttribute('stroke', isCompleted ? '#56b85a' : isUnlocked ? '#f8fafc' : '#475569');
      numBadgeBg.setAttribute('stroke-width', '1.4');
      g.appendChild(numBadgeBg);

      const numText = document.createElementNS(svgNS, 'text');
      numText.setAttribute('x', '11.5');
      numText.setAttribute('y', '-7.8');
      numText.setAttribute('text-anchor', 'middle');
      numText.setAttribute('font-family', "'JetBrains Mono', monospace");
      numText.setAttribute('font-size', '7.5');
      numText.setAttribute('font-weight', '700');
      numText.setAttribute('fill', isCompleted ? '#56b85a' : isUnlocked ? '#f8fafc' : '#94a3b8');
      numText.textContent = String(m.id);
      g.appendChild(numText);

      // Check verde si completada
      if (isCompleted) {
        const doneBg = document.createElementNS(svgNS, 'circle');
        doneBg.setAttribute('cx', '11.5');
        doneBg.setAttribute('cy', '10.5');
        doneBg.setAttribute('r', '6.2');
        doneBg.setAttribute('fill', '#56b85a');
        doneBg.setAttribute('stroke', '#0b0d12');
        doneBg.setAttribute('stroke-width', '1.4');
        g.appendChild(doneBg);

        const doneTick = document.createElementNS(svgNS, 'path');
        doneTick.setAttribute('d', 'M 8.7 10.5 L 10.7 12.5 L 14.3 8.7');
        doneTick.setAttribute('fill', 'none');
        doneTick.setAttribute('stroke', '#061509');
        doneTick.setAttribute('stroke-width', '2');
        doneTick.setAttribute('stroke-linecap', 'round');
        doneTick.setAttribute('stroke-linejoin', 'round');
        g.appendChild(doneTick);
      }

      g.addEventListener('mouseenter', (evt) => this._showTooltip(evt, m, contact, isCompleted, isUnlocked, teacherMode));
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

      this.blipsLayer.appendChild(g);
    });
  }

  _showTooltip(evt, mission, contact, isCompleted, isUnlocked, teacherMode) {
    if (!this.tooltip) return;
    const statusHtml = isCompleted
      ? '<span class="tt-status done">✓ SUPERADA</span>'
      : isUnlocked
        ? '<span class="tt-status open">★ DISPONIBLE</span>'
        : '<span class="tt-status locked">🔒 BLOQUEADA</span>';

    // No revelar cláusulas SQL al alumno hasta completar la misión (o en Modo Profesor)
    const conceptsHtml = (teacherMode || isCompleted)
      ? `<div class="tt-concepts">${mission.concepts.join(' · ')}</div>`
      : '';

    this.tooltip.innerHTML = `
      <div class="tt-header">
        <span class="tt-num">ENCARGO M${String(mission.id).padStart(2, '0')}</span>
        ${statusHtml}
      </div>
      <div class="tt-title">${mission.title}</div>
      <div class="tt-meta">📞 ${contact.alias} · 📍 ${mission.barrio}</div>
      <div class="tt-reward">+$${mission.reward.toLocaleString('es-ES')}</div>
      ${conceptsHtml}
    `;
    this.tooltip.classList.add('visible');
    this._positionTooltip(evt);
  }

  _positionTooltip(evt) {
    if (!this.tooltip) return;
    const parentRect = this.container.getBoundingClientRect();
    let x = evt.clientX - parentRect.left + 14;
    let y = evt.clientY - parentRect.top - 12;
    const ttWidth = 240;
    if (x + ttWidth > parentRect.width) {
      x = evt.clientX - parentRect.left - ttWidth - 14;
    }
    if (y < 8) y = 8;
    this.tooltip.style.left = `${Math.max(8, x)}px`;
    this.tooltip.style.top = `${y}px`;
  }

  _hideTooltip() {
    if (this.tooltip) {
      this.tooltip.classList.remove('visible');
    }
  }
}
