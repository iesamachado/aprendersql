/**
 * map.js — Mapa vectorial interactivo SVG de la Región de Kanto,
 * retratos DiceBear v9 para los personajes de contacto,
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
      hairColor: 'e8e1e1',
      skinColor: 'ffdbb4',
      eyes: 'happy',
      mouth: 'smile',
      accessories: 'prescription01',
      facialHair: 'none',
      clothing: 'blazerAndShirt',
      clothesColor: 'e2e8f0',
      backgroundColor: 'dc0a2d'
    }
  },
  brock_misty: {
    seed: 'poke-misty-brock',
    config: {
      top: 'shortWaved',
      hairColor: 'd65a24',
      skinColor: 'edb98a',
      eyes: 'happy',
      mouth: 'twinkle',
      accessories: 'none',
      facialHair: 'none',
      clothing: 'shirtCrewNeck',
      clothesColor: '0ea5e9',
      backgroundColor: '38bdf8'
    }
  },
  jenny_bill: {
    seed: 'poke-oficial-jenny',
    config: {
      top: 'bob',
      hairColor: '0ea5e9',
      skinColor: 'ffdbb4',
      eyes: 'default',
      mouth: 'smile',
      accessories: 'prescription02',
      facialHair: 'none',
      clothing: 'collarAndSweater',
      clothesColor: '2563eb',
      backgroundColor: 'facc15'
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
      clothesColor: '1f2937',
      backgroundColor: '22c55e'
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
      <span class="contact-blip-tag" style="background:${contact.color}; color:#0f172a;">${contact.blip}</span>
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
 * Mapa vectorial SVG interactivo de la Región de Kanto.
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
      <svg id="kanto-svg" viewBox="0 0 800 620" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mapa interactivo de la Región de Kanto">
        <defs>
          <pattern id="kanto-grid" width="36" height="36" patternUnits="userSpaceOnUse">
            <path d="M 36 0 L 0 0 0 36" fill="none" stroke="rgba(56,189,248,0.06)" stroke-width="1"/>
          </pattern>
          <linearGradient id="kanto-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0b2239"/>
            <stop offset="100%" stop-color="#07182a"/>
          </linearGradient>
          <linearGradient id="kanto-land" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#142620"/>
            <stop offset="55%" stop-color="#15232b"/>
            <stop offset="100%" stop-color="#1c1f2c"/>
          </linearGradient>
          <filter id="node-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3.2" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        <!-- Mar de Kanto -->
        <rect width="800" height="620" fill="url(#kanto-sea)"/>
        <rect width="800" height="620" fill="url(#kanto-grid)"/>

        <!-- Masa continental de Kanto -->
        <path d="M 42,60 L 340,42 L 620,48 L 760,110 L 768,365 L 650,435 L 555,485 L 430,485 L 365,455 L 305,465 L 258,492 L 145,492 L 125,405 L 48,370 L 36,175 Z"
              fill="url(#kanto-land)" stroke="rgba(56, 189, 248, 0.35)" stroke-width="2"/>

        <!-- Isla Canela (Sur-Oeste) -->
        <path d="M 135,515 L 298,512 L 315,568 L 265,595 L 142,592 L 118,552 Z"
              fill="#27181d" stroke="rgba(239, 68, 68, 0.48)" stroke-width="2"/>

        <!-- Bosque Verde (zona verde frondosa) -->
        <ellipse cx="205" cy="245" rx="76" ry="52" fill="rgba(34, 197, 94, 0.14)" stroke="rgba(34, 197, 94, 0.4)" stroke-width="1.4" stroke-dasharray="5 4"/>

        <!-- Montes / Cuevas (Mt. Moon y Meseta Añil) -->
        <polygon points="348,132 372,94 396,132" fill="#1e293b" stroke="#64748b" stroke-width="1.3"/>
        <polygon points="370,132 392,102 414,132" fill="#263448" stroke="#64748b" stroke-width="1.2"/>
        <text x="380" y="148" text-anchor="middle" font-family="Chakra Petch, sans-serif" font-size="10" fill="#94a3b8">MT. MOON</text>

        <polygon points="62,148 86,104 110,148" fill="#1e293b" stroke="#facc15" stroke-width="1.3"/>

        <!-- Río de Ciudad Celeste y Bahía Carmín -->
        <path d="M 488,50 C 495,120 440,180 420,235 C 405,275 415,355 460,425" fill="none" stroke="rgba(56, 189, 248, 0.35)" stroke-width="10" stroke-linecap="round"/>

        <!-- Red de Rutas de Kanto -->
        <g fill="none" stroke="#334155" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
          <!-- Ruta 1, 2: Paleta -> Verde -> Bosque -> Plateada -->
          <path d="M 205,456 L 205,130"/>
          <!-- Ruta 3, 4: Plateada -> Mt. Moon -> Celeste -->
          <path d="M 205,130 L 495,120"/>
          <!-- Ruta 5, 6: Celeste -> Azafrán -> Carmín -->
          <path d="M 488,120 L 488,435"/>
          <!-- Ruta 9, 10: Celeste -> Lavanda -->
          <path d="M 515,122 L 690,140 L 690,285"/>
          <!-- Ruta 8: Azafrán -> Lavanda -->
          <path d="M 488,285 L 690,285"/>
          <!-- Ruta 11, 12: Carmín -> Lavanda -->
          <path d="M 488,435 L 690,415 L 690,285"/>
          <!-- Ruta 22, 23: Ciudad Verde -> Calle Victoria -> Meseta Añil -->
          <path d="M 205,356 L 105,356 L 86,120"/>
          <!-- Ruta Marítima 21: Pueblo Paleta -> Isla Canela -->
          <path d="M 205,465 L 205,552" stroke="#1d4ed8" stroke-dasharray="6 6"/>
        </g>

        <!-- Nodos base de ciudades -->
        <g font-family="Chakra Petch, sans-serif" font-weight="700" letter-spacing="0.8" pointer-events="none">
          <text x="205" y="492" text-anchor="middle" fill="#f87171" font-size="12">PUEBLO PALETA</text>
          <text x="255" y="378" fill="#86efac" font-size="11">CIUDAD VERDE</text>
          <text x="125" y="232" fill="#4ade80" font-size="11">BOSQUE VERDE</text>
          <text x="205" y="96"  text-anchor="middle" fill="#cbd5e1" font-size="12">CIUDAD PLATEADA</text>
          <text x="498" y="88"  text-anchor="middle" fill="#38bdf8" font-size="12">CIUDAD CELESTE</text>
          <text x="488" y="226" text-anchor="middle" fill="#c084fc" font-size="12">CIUDAD AZAFRÁN (SILPH S.A.)</text>
          <text x="692" y="224" text-anchor="middle" fill="#facc15" font-size="11.5">PUEBLO LAVANDA</text>
          <text x="498" y="476" text-anchor="middle" fill="#fb923c" font-size="12">CIUDAD CARMÍN</text>
          <text x="218" y="592" text-anchor="middle" fill="#f87171" font-size="12">ISLA CANELA</text>
          <text x="92"  y="74"  text-anchor="middle" fill="#facc15" font-size="12">MESETA AÑIL</text>
        </g>

        <!-- Capa dinámica de nodos de las 30 misiones -->
        <g id="kanto-nodes-layer"></g>

        <!-- Brújula Pokéball en esquina inferior derecha -->
        <g transform="translate(754, 574)" opacity="0.8" pointer-events="none">
          <circle r="18" fill="#111827" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>
          <path d="M -15,0 A 15,15 0 0,1 15,0 Z" fill="#dc0a2d" opacity="0.75"/>
          <line x1="-15" y1="0" x2="15" y2="0" stroke="#0f172a" stroke-width="2.5"/>
          <circle r="4.2" fill="#f8fafc" stroke="#0f172a" stroke-width="1.8"/>
        </g>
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
      if (dimmed) g.setAttribute('opacity', '0.18');

      // Halo pulsante para la misión siguiente
      if (isNextTarget && !dimmed) {
        const pulse = document.createElementNS(svgNS, 'circle');
        pulse.setAttribute('r', '20');
        pulse.setAttribute('fill', 'none');
        pulse.setAttribute('stroke', contact.color);
        pulse.setAttribute('stroke-width', '2.5');
        pulse.setAttribute('class', 'node-pulse-ring');
        g.appendChild(pulse);
      }

      // Anillo de selección
      if (isSelected) {
        const ring = document.createElementNS(svgNS, 'circle');
        ring.setAttribute('r', '19');
        ring.setAttribute('fill', 'none');
        ring.setAttribute('stroke', '#ffffff');
        ring.setAttribute('stroke-width', '2');
        ring.setAttribute('stroke-dasharray', '4 3');
        ring.setAttribute('class', 'node-selected-ring');
        g.appendChild(ring);
      }

      // Círculo base del nodo
      const circle = document.createElementNS(svgNS, 'circle');
      circle.setAttribute('r', isSelected ? '14.5' : '13');
      if (isCompleted) {
        circle.setAttribute('fill', '#0d2618');
        circle.setAttribute('stroke', '#22c55e');
        circle.setAttribute('stroke-width', '2.2');
      } else if (isUnlocked) {
        circle.setAttribute('fill', '#111827');
        circle.setAttribute('stroke', contact.color);
        circle.setAttribute('stroke-width', '2.2');
        circle.setAttribute('filter', 'url(#node-glow)');
      } else {
        circle.setAttribute('fill', '#111827');
        circle.setAttribute('stroke', '#334155');
        circle.setAttribute('stroke-width', '1.4');
      }
      g.appendChild(circle);

      // Contenido interior: Sprite oficial del Pokémon de la misión si está desbloqueada, o Pokéball/R/candado
      if (isUnlocked || isCompleted) {
        const sprite = document.createElementNS(svgNS, 'image');
        sprite.setAttribute('href', POKE_SPRITE_URL(m.featuredPokemon));
        sprite.setAttribute('x', '-14');
        sprite.setAttribute('y', '-14');
        sprite.setAttribute('width', '28');
        sprite.setAttribute('height', '28');
        sprite.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        if (isCompleted && !isSelected) sprite.setAttribute('opacity', '0.85');
        g.appendChild(sprite);
      } else if (contact.markerType === 'rocket') {
        const rTxt = document.createElementNS(svgNS, 'text');
        rTxt.setAttribute('y', '4.5');
        rTxt.setAttribute('text-anchor', 'middle');
        rTxt.setAttribute('font-family', 'Chakra Petch, sans-serif');
        rTxt.setAttribute('font-size', '12');
        rTxt.setAttribute('font-weight', '700');
        rTxt.setAttribute('fill', '#64748b');
        rTxt.textContent = 'R';
        g.appendChild(rTxt);
      } else {
        // Mini Pokéball apagada
        const pbTop = document.createElementNS(svgNS, 'path');
        pbTop.setAttribute('d', 'M -7,0 A 7,7 0 0,1 7,0 Z');
        pbTop.setAttribute('fill', '#334155');
        g.appendChild(pbTop);
        const pbLine = document.createElementNS(svgNS, 'line');
        pbLine.setAttribute('x1', '-7'); pbLine.setAttribute('y1', '0');
        pbLine.setAttribute('x2', '7');  pbLine.setAttribute('y2', '0');
        pbLine.setAttribute('stroke', '#0f172a'); pbLine.setAttribute('stroke-width', '1.6');
        g.appendChild(pbLine);
        const pbDot = document.createElementNS(svgNS, 'circle');
        pbDot.setAttribute('r', '2.2'); pbDot.setAttribute('fill', '#475569');
        g.appendChild(pbDot);
      }

      // Número de misión
      const numBg = document.createElementNS(svgNS, 'circle');
      numBg.setAttribute('cx', '11');
      numBg.setAttribute('cy', '-10');
      numBg.setAttribute('r', '7');
      numBg.setAttribute('fill', '#0f172a');
      numBg.setAttribute('stroke', isCompleted ? '#22c55e' : isUnlocked ? contact.color : '#334155');
      numBg.setAttribute('stroke-width', '1.2');
      g.appendChild(numBg);

      const numTxt = document.createElementNS(svgNS, 'text');
      numTxt.setAttribute('x', '11');
      numTxt.setAttribute('y', '-7.2');
      numTxt.setAttribute('text-anchor', 'middle');
      numTxt.setAttribute('font-family', 'JetBrains Mono, monospace');
      numTxt.setAttribute('font-size', '7.5');
      numTxt.setAttribute('font-weight', '700');
      numTxt.setAttribute('fill', isCompleted ? '#22c55e' : isUnlocked ? '#f8fafc' : '#64748b');
      numTxt.textContent = String(m.id);
      g.appendChild(numTxt);

      // Check verde si completada
      if (isCompleted) {
        const doneBg = document.createElementNS(svgNS, 'circle');
        doneBg.setAttribute('cx', '11');
        doneBg.setAttribute('cy', '10');
        doneBg.setAttribute('r', '6');
        doneBg.setAttribute('fill', '#22c55e');
        doneBg.setAttribute('stroke', '#0f172a');
        doneBg.setAttribute('stroke-width', '1.3');
        g.appendChild(doneBg);

        const tick = document.createElementNS(svgNS, 'path');
        tick.setAttribute('d', 'M 8.3 10 L 10.2 12 L 13.7 8.3');
        tick.setAttribute('fill', 'none');
        tick.setAttribute('stroke', '#052e16');
        tick.setAttribute('stroke-width', '1.8');
        tick.setAttribute('stroke-linecap', 'round');
        tick.setAttribute('stroke-linejoin', 'round');
        g.appendChild(tick);
      }

      g.addEventListener('mouseenter', (evt) => this._showTooltip(evt, m, contact, isCompleted, isUnlocked));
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

  _showTooltip(evt, mission, contact, isCompleted, isUnlocked) {
    if (!this.tooltip) return;
    const statusHtml = isCompleted
      ? '<span class="tt-status done">CAPTURADA</span>'
      : isUnlocked
        ? '<span class="tt-status open">DISPONIBLE</span>'
        : '<span class="tt-status locked">BLOQUEADA</span>';

    this.tooltip.innerHTML = `
      <div class="tt-header">
        <span class="tt-num">M${String(mission.id).padStart(2, '0')}</span>
        ${statusHtml}
      </div>
      <div class="tt-title">${mission.title}</div>
      <div class="tt-meta">${contact.name} · ${mission.location}</div>
      <div class="tt-concepts">${mission.concepts.join(' · ')}</div>
    `;
    this.tooltip.classList.add('visible');
    this._positionTooltip(evt);
  }

  _positionTooltip(evt) {
    if (!this.tooltip) return;
    const rect = this.container.getBoundingClientRect();
    let x = evt.clientX - rect.left + 14;
    let y = evt.clientY - rect.top - 12;
    if (x + 235 > rect.width) x = evt.clientX - rect.left - 245;
    if (y < 8) y = 8;
    this.tooltip.style.left = `${Math.max(8, x)}px`;
    this.tooltip.style.top = `${y}px`;
  }

  _hideTooltip() {
    if (this.tooltip) this.tooltip.classList.remove('visible');
  }
}
