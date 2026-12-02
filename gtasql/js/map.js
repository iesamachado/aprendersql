/**
 * map.js — Mapa vectorial interactivo SVG de "Neo-Sevilla" estilo radar/pausa GTA
 * y retratos DiceBear v9 (avataaars) para los contactos de cada Acto.
 */

import {
  initDiceBear,
  buildDiceBearOpts,
  buildDiceBearApiUrl,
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
      backgroundColor: 'f1c40f'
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
      backgroundColor: 'e84393'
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
      backgroundColor: '00f2fe'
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
      backgroundColor: 'e74c3c'
    }
  }
};

export async function ensureGtaAvatarsReady() {
  try {
    await initDiceBear();
  } catch (_) {}
}

/**
 * Devuelve la URL (data:image/svg+xml o API DiceBear v9) de un contacto de GTASQL.
 * Si es el contacto 'root' (Acto V) y se proporciona userAvatarUrl, usa el avatar real del usuario.
 */
export function getContactAvatarUrl(contactId, userAvatarUrl = null) {
  if (contactId === 'root' && userAvatarUrl) {
    return userAvatarUrl;
  }
  const preset = CONTACT_AVATAR_CONFIGS[contactId] || CONTACT_AVATAR_CONFIGS.tuerto;
  return getUserAvatarUrl({ uid: preset.seed, avatarConfig: preset.config });
}

/**
 * Devuelve el HTML del retrato DiceBear listo para insertar en el panel de Briefing.
 */
export function getContactAvatarHtml(contactId, userAvatarUrl = null) {
  const contact = CONTACTS[contactId] || CONTACTS.tuerto;
  if (contactId === 'root' && userAvatarUrl) {
    return `
      <div class="contact-avatar-inner is-root">
        <img src="${userAvatarUrl}" alt="Avatar de ${contact.alias}" class="contact-dicebear-img">
        <span class="contact-blip-tag" style="background:${contact.color}; color:#fff;">ROOT</span>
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

// Alias de compatibilidad
export function getContactAvatarSvg(contactId, userAvatarUrl = null) {
  return getContactAvatarHtml(contactId, userAvatarUrl);
}

/**
 * Renderiza el mapa SVG de Neo-Sevilla y los marcadores interactivos (blips) con retratos DiceBear.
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
      <svg id="neo-sevilla-svg" viewBox="0 0 800 620" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mapa interactivo de Neo-Sevilla">
        <defs>
          <!-- Patrón de cuadrícula radar -->
          <pattern id="radar-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.035)" stroke-width="1"/>
          </pattern>

          <!-- Gradiente río Guadal-Neo -->
          <linearGradient id="river-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0b2842"/>
            <stop offset="50%" stop-color="#0d3556"/>
            <stop offset="100%" stop-color="#081e33"/>
          </linearGradient>

          <!-- Clip circular para los retratos DiceBear de los blips -->
          <clipPath id="blip-avatar-clip">
            <circle cx="0" cy="0" r="12.5"/>
          </clipPath>

          <!-- Glow sutil para marcadores activos -->
          <filter id="blip-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3.5" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        <!-- Fondo base urbano -->
        <rect width="800" height="620" fill="#10141a"/>
        <rect width="800" height="620" fill="url(#radar-grid)"/>

        <!-- Zonas de Barrios (polígonos de distrito) -->
        <g class="districts-layer">
          <polygon points="28,36 292,36 266,308 28,308" fill="rgba(232, 67, 147, 0.065)" stroke="rgba(232, 67, 147, 0.28)" stroke-width="1.4" stroke-dasharray="6 4"/>
          <polygon points="28,326 262,326 244,588 28,588" fill="rgba(241, 196, 15, 0.065)" stroke="rgba(241, 196, 15, 0.28)" stroke-width="1.4" stroke-dasharray="6 4"/>
          <polygon points="348,36 772,36 772,182 332,182" fill="rgba(148, 163, 184, 0.06)" stroke="rgba(148, 163, 184, 0.25)" stroke-width="1.4" stroke-dasharray="6 4"/>
          <polygon points="330,196 542,196 542,408 322,408" fill="rgba(0, 242, 254, 0.065)" stroke="rgba(0, 242, 254, 0.28)" stroke-width="1.4" stroke-dasharray="6 4"/>
          <polygon points="558,196 772,196 772,408 558,408" fill="rgba(255, 159, 67, 0.07)" stroke="rgba(255, 159, 67, 0.30)" stroke-width="1.4" stroke-dasharray="6 4"/>
          <polygon points="318,422 772,422 772,588 295,588" fill="rgba(231, 76, 60, 0.075)" stroke="rgba(231, 76, 60, 0.32)" stroke-width="1.4" stroke-dasharray="6 4"/>
        </g>

        <!-- Manzanas y edificios estilizados (siluetas GTA radar) -->
        <g class="city-blocks" fill="#181f29" stroke="#232d3b" stroke-width="1">
          <!-- Puerto Viejo -->
          <rect x="46" y="68" width="52" height="24" rx="2"/>
          <rect x="112" y="68" width="64" height="24" rx="2"/>
          <rect x="190" y="68" width="52" height="32" rx="2"/>
          <rect x="46" y="135" width="70" height="36" rx="2"/>
          <rect x="134" y="142" width="60" height="32" rx="2"/>
          <rect x="48" y="218" width="56" height="44" rx="2"/>
          <rect x="128" y="210" width="76" height="48" rx="2"/>

          <!-- Los Muelles -->
          <rect x="48" y="352" width="64" height="22" rx="2"/>
          <rect x="128" y="352" width="84" height="22" rx="2"/>
          <rect x="48" y="422" width="50" height="36" rx="2"/>
          <rect x="112" y="426" width="74" height="32" rx="2"/>
          <rect x="48" y="492" width="76" height="34" rx="2"/>
          <rect x="140" y="484" width="68" height="42" rx="2"/>
          <rect x="48" y="544" width="90" height="28" rx="2"/>

          <!-- Barrio Norte -->
          <rect x="372" y="54" width="72" height="34" rx="2"/>
          <rect x="462" y="54" width="84" height="34" rx="2"/>
          <rect x="564" y="54" width="82" height="34" rx="2"/>
          <rect x="664" y="54" width="86" height="34" rx="2"/>
          <rect x="366" y="108" width="90" height="42" rx="2"/>
          <rect x="476" y="108" width="92" height="42" rx="2"/>
          <rect x="588" y="108" width="74" height="42" rx="2"/>
          <rect x="680" y="108" width="70" height="42" rx="2"/>

          <!-- Centro Financiero -->
          <rect x="352" y="212" width="48" height="48" rx="3"/>
          <rect x="418" y="212" width="54" height="44" rx="3"/>
          <rect x="486" y="212" width="40" height="58" rx="3"/>
          <rect x="350" y="276" width="58" height="50" rx="3"/>
          <rect x="424" y="280" width="52" height="46" rx="3"/>
          <rect x="350" y="342" width="76" height="46" rx="3"/>
          <rect x="444" y="342" width="80" height="46" rx="3"/>

          <!-- Casino Imperial -->
          <circle cx="665" cy="302" r="56" fill="#1b1f27" stroke="rgba(255, 159, 67, 0.35)" stroke-width="1.8"/>
          <circle cx="665" cy="302" r="30" fill="#222631" stroke="rgba(255, 159, 67, 0.45)" stroke-width="1.2"/>
          <rect x="572" y="210" width="48" height="36" rx="2"/>
          <rect x="706" y="210" width="50" height="36" rx="2"/>
          <rect x="572" y="358" width="52" height="34" rx="2"/>
          <rect x="702" y="358" width="54" height="34" rx="2"/>

          <!-- Comisaría Central -->
          <rect x="366" y="446" width="160" height="54" rx="4" stroke="rgba(231, 76, 60, 0.35)"/>
          <rect x="550" y="446" width="194" height="54" rx="4" stroke="rgba(231, 76, 60, 0.35)"/>
          <rect x="366" y="518" width="110" height="48" rx="4"/>
          <rect x="496" y="518" width="116" height="48" rx="4"/>
          <rect x="632" y="518" width="112" height="48" rx="4"/>
        </g>

        <!-- Río Guadal-Neo -->
        <path d="M 326 0 C 314 115, 294 210, 296 315 C 298 425, 282 520, 266 620 L 222 620 C 238 520, 254 425, 252 315 C 250 210, 268 115, 280 0 Z"
              fill="url(#river-grad)" stroke="rgba(0, 242, 254, 0.35)" stroke-width="1.5"/>

        <!-- Espigones portuarios -->
        <g stroke="#2a394a" stroke-width="4" stroke-linecap="round">
          <line x1="256" y1="110" x2="274" y2="110"/>
          <line x1="250" y1="180" x2="269" y2="180"/>
          <line x1="246" y1="395" x2="266" y2="395"/>
          <line x1="240" y1="470" x2="260" y2="470"/>
        </g>

        <!-- Red de avenidas principales -->
        <g class="roads-layer" fill="none" stroke="#2c3748" stroke-width="5" stroke-linecap="round">
          <path d="M 135 28 L 135 594"/>
          <path d="M 28 318 L 774 318"/>
          <path d="M 550 28 L 550 594"/>
          <path d="M 30 188 L 774 188"/>
          <path d="M 30 416 L 774 416"/>
        </g>

        <!-- Puentes iluminados -->
        <g class="bridges-layer">
          <rect x="242" y="182" width="76" height="12" rx="3" fill="#3a4a62" stroke="#00f2fe" stroke-width="1"/>
          <rect x="240" y="312" width="72" height="12" rx="3" fill="#3a4a62" stroke="#f1c40f" stroke-width="1"/>
          <rect x="234" y="410" width="74" height="12" rx="3" fill="#3a4a62" stroke="#e74c3c" stroke-width="1"/>
        </g>

        <!-- Etiquetas de Distritos -->
        <g class="district-labels" font-family="Bebas Neue, Oswald, sans-serif" letter-spacing="1.6" pointer-events="none">
          <text x="42" y="56" fill="#e84393" font-size="16" opacity="0.9">PUERTO VIEJO</text>
          <text x="42" y="346" fill="#f1c40f" font-size="16" opacity="0.9">LOS MUELLES</text>
          <text x="362" y="56" fill="#94a3b8" font-size="16" opacity="0.88">BARRIO NORTE</text>
          <text x="342" y="214" fill="#00f2fe" font-size="15" opacity="0.9">CENTRO FINANCIERO</text>
          <text x="570" y="214" fill="#ff9f43" font-size="15" opacity="0.9">CASINO IMPERIAL</text>
          <text x="334" y="440" fill="#e74c3c" font-size="16" opacity="0.92">COMISARÍA CENTRAL</text>
          <text x="276" y="265" fill="#38bdf8" font-size="11" opacity="0.65" transform="rotate(-88 276 265)" letter-spacing="3">RÍO GUADAL-NEO</text>
        </g>

        <!-- Capa dinámica de Blips de misiones -->
        <g id="map-blips-layer"></g>

        <!-- Brújula -->
        <g transform="translate(752, 578)" opacity="0.7" pointer-events="none">
          <circle r="18" fill="rgba(13,15,18,0.85)" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
          <polygon points="0,-13 4,-2 0,-5 -4,-2" fill="#00f2fe"/>
          <text x="0" y="10" text-anchor="middle" font-family="Oswald, sans-serif" font-size="10" fill="#cbd5e1">N</text>
        </g>
      </svg>
    `;

    this.blipsLayer = this.container.querySelector('#map-blips-layer');
  }

  /**
   * Dibuja/actualiza los 30 marcadores en el mapa con retratos DiceBear circulares.
   */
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

      // Halo animado para la misión objetivo actual
      if (isNextTarget && !dimmedByFilter) {
        const pulse = document.createElementNS(svgNS, 'circle');
        pulse.setAttribute('r', '20');
        pulse.setAttribute('fill', 'none');
        pulse.setAttribute('stroke', contact.color);
        pulse.setAttribute('stroke-width', '2.4');
        pulse.setAttribute('class', 'blip-pulse-ring');
        g.appendChild(pulse);
      }

      // Retícula de selección activa
      if (isSelected) {
        const ring = document.createElementNS(svgNS, 'circle');
        ring.setAttribute('r', '19');
        ring.setAttribute('fill', 'none');
        ring.setAttribute('stroke', '#ffffff');
        ring.setAttribute('stroke-width', '2');
        ring.setAttribute('stroke-dasharray', '4 3');
        ring.setAttribute('class', 'blip-selected-ring');
        g.appendChild(ring);
      }

      // Base del marcador
      const baseCircle = document.createElementNS(svgNS, 'circle');
      baseCircle.setAttribute('r', isSelected ? '14.5' : '13');
      if (isCompleted) {
        baseCircle.setAttribute('fill', '#102418');
        baseCircle.setAttribute('stroke', '#2ecc71');
        baseCircle.setAttribute('stroke-width', '2.2');
      } else if (isUnlocked) {
        baseCircle.setAttribute('fill', '#141922');
        baseCircle.setAttribute('stroke', contact.color);
        baseCircle.setAttribute('stroke-width', '2.4');
        baseCircle.setAttribute('filter', 'url(#blip-glow)');
      } else {
        baseCircle.setAttribute('fill', '#12161d');
        baseCircle.setAttribute('stroke', '#334155');
        baseCircle.setAttribute('stroke-width', '1.4');
      }
      g.appendChild(baseCircle);

      // Contenido interior del blip: retrato DiceBear si está desbloqueada/completada, candado vectorial si bloqueada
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
          img.setAttribute('opacity', '0.78');
        }
        g.appendChild(img);
      } else {
        // Candado vectorial nítido (en vez de emoji borroso)
        const lockBody = document.createElementNS(svgNS, 'rect');
        lockBody.setAttribute('x', '-4.2');
        lockBody.setAttribute('y', '-1');
        lockBody.setAttribute('width', '8.4');
        lockBody.setAttribute('height', '6.5');
        lockBody.setAttribute('rx', '1.4');
        lockBody.setAttribute('fill', '#475569');
        g.appendChild(lockBody);

        const lockArch = document.createElementNS(svgNS, 'path');
        lockArch.setAttribute('d', 'M -2.6 -1 V -3.4 A 2.6 2.6 0 0 1 2.6 -3.4 V -1');
        lockArch.setAttribute('fill', 'none');
        lockArch.setAttribute('stroke', '#64748b');
        lockArch.setAttribute('stroke-width', '1.5');
        g.appendChild(lockArch);
      }

      // Mini-etiqueta de número de misión (esquina superior derecha)
      const numBadgeBg = document.createElementNS(svgNS, 'circle');
      numBadgeBg.setAttribute('cx', '11');
      numBadgeBg.setAttribute('cy', '-10');
      numBadgeBg.setAttribute('r', '7');
      numBadgeBg.setAttribute('fill', '#0d0f12');
      numBadgeBg.setAttribute('stroke', isCompleted ? '#2ecc71' : isUnlocked ? contact.color : '#334155');
      numBadgeBg.setAttribute('stroke-width', '1.2');
      g.appendChild(numBadgeBg);

      const numText = document.createElementNS(svgNS, 'text');
      numText.setAttribute('x', '11');
      numText.setAttribute('y', '-7.2');
      numText.setAttribute('text-anchor', 'middle');
      numText.setAttribute('font-family', 'JetBrains Mono, monospace');
      numText.setAttribute('font-size', '7.5');
      numText.setAttribute('font-weight', '700');
      numText.setAttribute('fill', isCompleted ? '#2ecc71' : isUnlocked ? '#f8fafc' : '#64748b');
      numText.textContent = String(m.id);
      g.appendChild(numText);

      // Mini-check verde en esquina inferior derecha si está completada
      if (isCompleted) {
        const doneBg = document.createElementNS(svgNS, 'circle');
        doneBg.setAttribute('cx', '11');
        doneBg.setAttribute('cy', '10');
        doneBg.setAttribute('r', '6.2');
        doneBg.setAttribute('fill', '#2ecc71');
        doneBg.setAttribute('stroke', '#0d0f12');
        doneBg.setAttribute('stroke-width', '1.3');
        g.appendChild(doneBg);

        const doneTick = document.createElementNS(svgNS, 'path');
        doneTick.setAttribute('d', 'M 8.2 10 L 10.2 12 L 13.8 8.2');
        doneTick.setAttribute('fill', 'none');
        doneTick.setAttribute('stroke', '#07130c');
        doneTick.setAttribute('stroke-width', '1.8');
        doneTick.setAttribute('stroke-linecap', 'round');
        doneTick.setAttribute('stroke-linejoin', 'round');
        g.appendChild(doneTick);
      }

      // Interacciones
      g.addEventListener('mouseenter', (evt) => this._showTooltip(evt, m, contact, isCompleted, isUnlocked));
      g.addEventListener('mousemove', (evt) => this._positionTooltip(evt));
      g.addEventListener('mouseleave', () => this._hideTooltip());
      g.addEventListener('click', () => {
        if (isUnlocked) {
          this.onSelectMission(m.id);
        }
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

  _showTooltip(evt, mission, contact, isCompleted, isUnlocked) {
    if (!this.tooltip) return;
    const statusHtml = isCompleted
      ? '<span class="tt-status done">SUPERADA</span>'
      : isUnlocked
        ? '<span class="tt-status open">DISPONIBLE</span>'
        : '<span class="tt-status locked">BLOQUEADA</span>';

    this.tooltip.innerHTML = `
      <div class="tt-header">
        <span class="tt-num">M${String(mission.id).padStart(2, '0')}</span>
        ${statusHtml}
      </div>
      <div class="tt-title">${mission.title}</div>
      <div class="tt-meta">${contact.alias} · ${mission.barrio}</div>
      <div class="tt-reward">+$${mission.reward.toLocaleString('es-ES')} · ${mission.concepts.join(' · ')}</div>
    `;
    this.tooltip.classList.add('visible');
    this._positionTooltip(evt);
  }

  _positionTooltip(evt) {
    if (!this.tooltip) return;
    const parentRect = this.container.getBoundingClientRect();
    let x = evt.clientX - parentRect.left + 14;
    let y = evt.clientY - parentRect.top - 12;
    const ttWidth = 230;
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
