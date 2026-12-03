/**
 * pokedex.js — Pokédex Clásica interactiva con los 30 Pokémon capturados
 * misión a misión, siluetas de los pendientes, ficha de estadísticas base
 * y colores oficiales de tipos de 1ª Generación.
 */

import { POKE_SPRITE_URL, POKE_ARTWORK_URL } from './database.js';
import { ACTS, MISSIONS } from './missions.js';

export const TYPE_COLORS = {
  Planta:    { bg: '#4ea832', text: '#ffffff' },
  Fuego:     { bg: '#e85d22', text: '#ffffff' },
  Agua:      { bg: '#2f82e6', text: '#ffffff' },
  Eléctrico: { bg: '#eab308', text: '#1c1917' },
  Bicho:     { bg: '#8ea81e', text: '#ffffff' },
  Normal:    { bg: '#8f8f72', text: '#ffffff' },
  Veneno:    { bg: '#9333ea', text: '#ffffff' },
  Tierra:    { bg: '#c9973b', text: '#ffffff' },
  Roca:      { bg: '#a38932', text: '#ffffff' },
  Psíquico:  { bg: '#ec4899', text: '#ffffff' },
  Lucha:     { bg: '#b91c1c', text: '#ffffff' },
  Hielo:     { bg: '#38bdf8', text: '#0c2438' },
  Fantasma:  { bg: '#634691', text: '#ffffff' },
  Dragón:    { bg: '#5b36e8', text: '#ffffff' },
  Volador:   { bg: '#7c8cf8', text: '#ffffff' }
};

export const SPECIES_CATALOG = {
  1:   { nombre: 'Bulbasaur',  tipo1: 'Planta',    tipo2: 'Veneno',   hp: 45,  atk: 49,  def: 49,  vel: 45,  leg: 0, desc: 'Al nacer lleva una semilla en el lomo que crece al ritmo del Pokémon y absorbe la luz del sol.' },
  2:   { nombre: 'Ivysaur',    tipo1: 'Planta',    tipo2: 'Veneno',   hp: 60,  atk: 62,  def: 63,  vel: 60,  leg: 0, desc: 'Cuando el bulbo de su espalda crece, pierde la capacidad de erguirse sobre las patas traseras.' },
  3:   { nombre: 'Venusaur',   tipo1: 'Planta',    tipo2: 'Veneno',   hp: 80,  atk: 82,  def: 83,  vel: 80,  leg: 0, desc: 'Su enorme flor desprende un aroma calmante capaz de apaciguar a los rivales en combate.' },
  4:   { nombre: 'Charmander', tipo1: 'Fuego',     tipo2: null,       hp: 39,  atk: 52,  def: 43,  vel: 65,  leg: 0, desc: 'La llama que arde en la punta de su cola indica su estado de salud y energía vital.' },
  5:   { nombre: 'Charmeleon', tipo1: 'Fuego',     tipo2: null,       hp: 58,  atk: 64,  def: 58,  vel: 80,  leg: 0, desc: 'Cuando entra en combate con rivales fuertes, la llama de su cola arde con un tono blanco azulado.' },
  6:   { nombre: 'Charizard',  tipo1: 'Fuego',     tipo2: 'Volador',  hp: 78,  atk: 84,  def: 78,  vel: 100, leg: 0, desc: 'Escupe un fuego tan ardiente que puede derretir rocas. Recorre los cielos de Kanto buscando rivales dignos.' },
  7:   { nombre: 'Squirtle',   tipo1: 'Agua',      tipo2: null,       hp: 44,  atk: 48,  def: 65,  vel: 43,  leg: 0, desc: 'Se refugia en su caparazón redondeado y dispara chorros de agua a gran presión para contraatacar.' },
  8:   { nombre: 'Wartortle',  tipo1: 'Agua',      tipo2: null,       hp: 59,  atk: 63,  def: 80,  vel: 58,  leg: 0, desc: 'Se considera símbolo de longevidad. Controla sus orejas y cola peluda para nadar con precisión.' },
  9:   { nombre: 'Blastoise',  tipo1: 'Agua',      tipo2: null,       hp: 79,  atk: 83,  def: 100, vel: 78,  leg: 0, desc: 'Los cañones de agua que emergen de su caparazón pueden perforar gruesas planchas de acero.' },
  10:  { nombre: 'Caterpie',   tipo1: 'Bicho',     tipo2: null,       hp: 45,  atk: 30,  def: 35,  vel: 45,  leg: 0, desc: 'Sus patas cortas tienen ventosas que le permiten trepar sin esfuerzo por troncos y muros del Bosque Verde.' },
  12:  { nombre: 'Butterfree', tipo1: 'Bicho',     tipo2: 'Volador',  hp: 60,  atk: 45,  def: 50,  vel: 70,  leg: 0, desc: 'Sus alas recubiertas de polvo impermeable le permiten volar incluso bajo lluvias intensas.' },
  15:  { nombre: 'Beedrill',   tipo1: 'Bicho',     tipo2: 'Veneno',   hp: 65,  atk: 90,  def: 40,  vel: 75,  leg: 0, desc: 'Vuela a gran velocidad y ataca en enjambre con los tres aguijones venenosos de sus brazos y abdomen.' },
  18:  { nombre: 'Pidgeot',    tipo1: 'Normal',    tipo2: 'Volador',  hp: 83,  atk: 80,  def: 75,  vel: 101, leg: 0, desc: 'Extiende sus majestuosas alas para intimidar y puede surcar el cielo a velocidad Mach 2.' },
  23:  { nombre: 'Ekans',      tipo1: 'Veneno',    tipo2: null,       hp: 35,  atk: 60,  def: 44,  vel: 55,  leg: 0, desc: 'Se desliza silenciosamente entre la hierba alta sin alertar a sus presas.' },
  24:  { nombre: 'Arbok',      tipo1: 'Veneno',    tipo2: null,       hp: 60,  atk: 95,  def: 69,  vel: 80,  leg: 0, desc: 'Los dibujos de su cuello varían según la región y paralizan de miedo a los enemigos.' },
  25:  { nombre: 'Pikachu',    tipo1: 'Eléctrico', tipo2: null,       hp: 35,  atk: 55,  def: 40,  vel: 90,  leg: 0, desc: 'Acumula electricidad en las bolsas de sus mejillas y libera chispazos cuando se emociona o combate.' },
  26:  { nombre: 'Raichu',     tipo1: 'Eléctrico', tipo2: null,       hp: 60,  atk: 90,  def: 55,  vel: 110, leg: 0, desc: 'Su larga cola actúa como toma de tierra para protegerse de sus propias descargas de alto voltaje.' },
  34:  { nombre: 'Nidoking',   tipo1: 'Veneno',    tipo2: 'Tierra',   hp: 81,  atk: 102, def: 77,  vel: 85,  leg: 0, desc: 'Usa su poderosa cola y su cuerno duro como el diamante para demoler cualquier obstáculo.' },
  38:  { nombre: 'Ninetales',  tipo1: 'Fuego',     tipo2: null,       hp: 73,  atk: 76,  def: 75,  vel: 100, leg: 0, desc: 'Inteligente y misterioso, cuenta la leyenda que puede vivir hasta mil años gracias al poder de sus nueve colas.' },
  51:  { nombre: 'Dugtrio',    tipo1: 'Tierra',    tipo2: null,       hp: 35,  atk: 100, def: 50,  vel: 120, leg: 0, desc: 'Un trío sincronizado capaz de excavar túneles a más de cien kilómetros bajo tierra.' },
  53:  { nombre: 'Persian',    tipo1: 'Normal',    tipo2: null,       hp: 65,  atk: 70,  def: 60,  vel: 115, leg: 0, desc: 'Elegante y temperamental, la joya de su frente brilla cuando acecha sigilosamente.' },
  54:  { nombre: 'Psyduck',    tipo1: 'Agua',      tipo2: null,       hp: 50,  atk: 52,  def: 48,  vel: 55,  leg: 0, desc: 'Padece constantes dolores de cabeza; cuando el dolor arrecia, desata sorprendentes poderes psíquicos.' },
  59:  { nombre: 'Arcanine',   tipo1: 'Fuego',     tipo2: null,       hp: 90,  atk: 110, def: 80,  vel: 95,  leg: 0, desc: 'Pokémon legendario por su porte noble y su velocidad; puede recorrer miles de kilómetros en un solo día.' },
  65:  { nombre: 'Alakazam',   tipo1: 'Psíquico',  tipo2: null,       hp: 55,  atk: 50,  def: 45,  vel: 120, leg: 0, desc: 'Su cerebro supera en capacidad a un superordenador y recuerda absolutamente todo lo que ha vivido.' },
  68:  { nombre: 'Machamp',    tipo1: 'Lucha',     tipo2: null,       hp: 90,  atk: 130, def: 80,  vel: 55,  leg: 0, desc: 'Con sus cuatro brazos musculosos puede lanzar mil puñetazos en apenas dos segundos.' },
  74:  { nombre: 'Geodude',    tipo1: 'Roca',      tipo2: 'Tierra',   hp: 40,  atk: 80,  def: 100, vel: 20,  leg: 0, desc: 'Suele confundirse con una roca común en los senderos de montaña alrededor de Ciudad Plateada.' },
  82:  { nombre: 'Magneton',   tipo1: 'Eléctrico', tipo2: null,       hp: 50,  atk: 60,  def: 95,  vel: 70,  leg: 0, desc: 'Tres Magnemite unidos por una potente fuerza magnética capaz de alterar señales de radio.' },
  94:  { nombre: 'Gengar',     tipo1: 'Fantasma',  tipo2: 'Veneno',   hp: 60,  atk: 65,  def: 60,  vel: 110, leg: 0, desc: 'Se oculta en las sombras durante la noche y hace descender bruscamente la temperatura a su alrededor.' },
  95:  { nombre: 'Onix',       tipo1: 'Roca',      tipo2: 'Tierra',   hp: 35,  atk: 45,  def: 160, vel: 70,  leg: 0, desc: 'Excava túneles a gran velocidad tragando enormes cantidades de tierra y roca sólida.' },
  109: { nombre: 'Koffing',    tipo1: 'Veneno',    tipo2: null,       hp: 40,  atk: 65,  def: 95,  vel: 35,  leg: 0, desc: 'Flota en el aire almacenando gases tóxicos ligeros dentro de su cuerpo esférico.' },
  110: { nombre: 'Weezing',    tipo1: 'Veneno',    tipo2: null,       hp: 65,  atk: 90,  def: 120, vel: 60,  leg: 0, desc: 'Se forma cuando dos Koffing se fusionan; mezcla gases entre ambas cabezas para potenciar su veneno.' },
  112: { nombre: 'Rhydon',     tipo1: 'Roca',      tipo2: 'Tierra',   hp: 105, atk: 130, def: 120, vel: 40,  leg: 0, desc: 'Su piel acorazada resiste lava ardiente y su cuerno giratorio puede perforar diamantes.' },
  121: { nombre: 'Starmie',    tipo1: 'Agua',      tipo2: 'Psíquico', hp: 60,  atk: 75,  def: 85,  vel: 108, leg: 0, desc: 'El núcleo central de su cuerpo brilla con los siete colores del arcoíris y emite misteriosas ondas.' },
  123: { nombre: 'Scyther',    tipo1: 'Bicho',     tipo2: 'Volador',  hp: 70,  atk: 110, def: 80,  vel: 105, leg: 0, desc: 'Se mueve como un ninja veloz y corta ramas gruesas de un solo tajo con sus guadañas.' },
  130: { nombre: 'Gyarados',   tipo1: 'Agua',      tipo2: 'Volador',  hp: 95,  atk: 125, def: 79,  vel: 81,  leg: 0, desc: 'Cuando desata su furia es capaz de arrasar puertos enteros con devastadores hiperrayos.' },
  131: { nombre: 'Lapras',     tipo1: 'Hielo',     tipo2: 'Agua',     hp: 130, atk: 85,  def: 80,  vel: 60,  leg: 0, desc: 'De corazón noble e inteligencia notable, disfruta transportando personas a través de los mares de Kanto.' },
  132: { nombre: 'Ditto',      tipo1: 'Normal',    tipo2: null,       hp: 48,  atk: 48,  def: 48,  vel: 48,  leg: 0, desc: 'Reorganiza su estructura celular para transformarse en una copia exacta de cualquier rival.' },
  142: { nombre: 'Aerodactyl', tipo1: 'Roca',      tipo2: 'Volador',  hp: 80,  atk: 105, def: 65,  vel: 130, leg: 0, desc: 'Pokémon prehistórico regenerado a partir de ámbar antiguo. Dominaba los cielos hace millones de años.' },
  143: { nombre: 'Snorlax',    tipo1: 'Normal',    tipo2: null,       hp: 160, atk: 110, def: 65,  vel: 30,  leg: 0, desc: 'Duerme plácidamente bloqueando rutas enteras hasta que escucha la melodía de una Pokéflauta.' },
  144: { nombre: 'Articuno',   tipo1: 'Hielo',     tipo2: 'Volador',  hp: 90,  atk: 85,  def: 100, vel: 85,  leg: 1, desc: 'Ave legendaria de hielo que congela la humedad del aire provocando nevadas a su paso.' },
  145: { nombre: 'Zapdos',     tipo1: 'Eléctrico', tipo2: 'Volador',  hp: 90,  atk: 90,  def: 85,  vel: 100, leg: 1, desc: 'Ave legendaria del trueno que surge entre nubes de tormenta descargando relámpagos cegadores.' },
  146: { nombre: 'Moltres',    tipo1: 'Fuego',     tipo2: 'Volador',  hp: 90,  atk: 100, def: 90,  vel: 90,  leg: 1, desc: 'Ave legendaria de fuego cuyas alas llameantes iluminan la noche como el amanecer.' },
  149: { nombre: 'Dragonite',  tipo1: 'Dragón',    tipo2: 'Volador',  hp: 91,  atk: 134, def: 95,  vel: 80,  leg: 0, desc: 'Pese a su corpulencia, puede dar la vuelta al mundo en apenas dieciséis horas y rescata barcos perdidos.' },
  150: { nombre: 'Mewtwo',     tipo1: 'Psíquico',  tipo2: null,       hp: 106, atk: 110, def: 90,  vel: 130, leg: 1, desc: 'Creado mediante manipulación genética en Isla Canela, posee un poder psíquico inigualable.' },
  151: { nombre: 'Mew',        tipo1: 'Psíquico',  tipo2: null,       hp: 100, atk: 100, def: 100, vel: 100, leg: 1, desc: 'Tan raro que muchos científicos lo consideran un mito. Contiene el código genético de todos los Pokémon.' }
};

const FALLBACK_BALL = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#f8fafc" stroke="#1e293b" stroke-width="2"/><path d="M2,16 A14,14 0 0,1 30,16 Z" fill="#dc0a2d"/><line x1="2" y1="16" x2="30" y2="16" stroke="#1e293b" stroke-width="3"/><circle cx="16" cy="16" r="4" fill="#f8fafc" stroke="#1e293b" stroke-width="2"/></svg>'
);

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getPokemonName(num) {
  return SPECIES_CATALOG[num]?.nombre || `Pokémon #${num}`;
}

export function renderTypeBadgeHtml(tipo) {
  if (!tipo) return '';
  const style = TYPE_COLORS[tipo] || { bg: '#64748b', text: '#ffffff' };
  return `<span class="poke-type-pill" style="background:${style.bg};color:${style.text};">${escapeHtml(tipo.toUpperCase())}</span>`;
}

/**
 * Controlador del Modal de la Pokédex de Kanto (30 Pokémon de Misión).
 */
export class PokedexModal {
  constructor(modalEl, { onSelectMission }) {
    this.modal = modalEl;
    this.onSelectMission = onSelectMission;
    this.filter = 'all'; // 'all' | 'caught' | 'missing'
    this.selectedMissionId = 1;
    this.lastState = { completedMissions: [], unlockedMaxId: 1, teacherMode: false };

    if (this.modal) {
      this._bindEvents();
    }
  }

  open({ completedMissions, unlockedMaxId, teacherMode, focusMissionId }) {
    if (!this.modal) return;
    this.lastState = {
      completedMissions: Array.isArray(completedMissions) ? completedMissions : [],
      unlockedMaxId: unlockedMaxId || 1,
      teacherMode: Boolean(teacherMode)
    };

    if (focusMissionId) {
      this.selectedMissionId = focusMissionId;
    } else if (this.lastState.completedMissions.length > 0) {
      this.selectedMissionId = this.lastState.completedMissions[this.lastState.completedMissions.length - 1];
    } else {
      this.selectedMissionId = 1;
    }

    this.render();
    this.modal.classList.add('visible');
  }

  close() {
    if (this.modal) this.modal.classList.remove('visible');
  }

  render() {
    if (!this.modal) return;
    const { completedMissions, unlockedMaxId, teacherMode } = this.lastState;
    const caughtSet = new Set(completedMissions);
    const total = MISSIONS.length;
    const caughtCount = MISSIONS.filter((m) => caughtSet.has(m.id)).length;
    const missingCount = total - caughtCount;
    const pct = Math.round((caughtCount / total) * 100);

    const counterEl = this.modal.querySelector('#pokedex-caught-summary');
    if (counterEl) {
      counterEl.textContent = `${caughtCount} / ${total} capturados (${pct}%)`;
    }

    const barFill = this.modal.querySelector('#pokedex-progress-fill');
    if (barFill) barFill.style.width = `${pct}%`;

    const tabsEl = this.modal.querySelector('#pokedex-filter-tabs');
    if (tabsEl) {
      tabsEl.innerHTML = `
        <button type="button" class="dex-tab ${this.filter === 'all' ? 'active' : ''}" data-dex-filter="all">Todos (${total})</button>
        <button type="button" class="dex-tab ${this.filter === 'caught' ? 'active' : ''}" data-dex-filter="caught">🔴 Capturados (${caughtCount})</button>
        <button type="button" class="dex-tab ${this.filter === 'missing' ? 'active' : ''}" data-dex-filter="missing">❓ Pendientes (${missingCount})</button>
      `;
    }

    const filteredMissions = MISSIONS.filter((m) => {
      const isCaught = caughtSet.has(m.id);
      if (this.filter === 'caught') return isCaught;
      if (this.filter === 'missing') return !isCaught;
      return true;
    });

    const gridEl = this.modal.querySelector('#pokedex-grid');
    if (gridEl) {
      if (filteredMissions.length === 0) {
        gridEl.innerHTML = `<div class="dex-empty-state">${this.filter === 'caught' ? 'Todavía no has capturado ningún Pokémon. ¡Completa tu primera misión en Pueblo Paleta!' : '¡Enhorabuena! Has capturado los 30 Pokémon de la campaña de Kanto.'}</div>`;
      } else {
        gridEl.innerHTML = filteredMissions.map((m) => {
          const isCaught = caughtSet.has(m.id);
          const sp = SPECIES_CATALOG[m.featuredPokemon] || { nombre: `Pokémon #${m.featuredPokemon}`, tipo1: 'Normal' };
          const isSelected = m.id === this.selectedMissionId;
          return `
            <button type="button" class="dex-card ${isCaught ? 'caught' : 'uncaught'} ${isSelected ? 'selected' : ''}" data-dex-mission="${m.id}">
              <div class="dex-card-top">
                <span class="dex-m-num">M${String(m.id).padStart(2, '0')}</span>
                <span class="dex-p-num">${isCaught ? `#${String(m.featuredPokemon).padStart(3, '0')}` : '#???'}</span>
              </div>
              <div class="dex-sprite-stage">
                <img
                  src="${POKE_SPRITE_URL(m.featuredPokemon)}"
                  alt="${isCaught ? escapeHtml(sp.nombre) : 'Pokémon sin capturar'}"
                  class="dex-sprite ${isCaught ? '' : 'silhouette'}"
                  loading="lazy"
                  onerror="this.onerror=null;this.src='${FALLBACK_BALL}'"
                >
                ${isCaught ? '<span class="dex-caught-ball" title="Capturado"></span>' : ''}
              </div>
              <div class="dex-card-name">${isCaught ? escapeHtml(sp.nombre) : '???'}</div>
              <div class="dex-card-loc">${escapeHtml(m.location)}</div>
            </button>
          `;
        }).join('');
      }
    }

    this._renderDetail(caughtSet, unlockedMaxId, teacherMode);
  }

  _renderDetail(caughtSet, unlockedMaxId, teacherMode) {
    const detailEl = this.modal.querySelector('#pokedex-detail');
    if (!detailEl) return;

    const mission = MISSIONS.find((m) => m.id === this.selectedMissionId) || MISSIONS[0];
    const isCaught = caughtSet.has(mission.id);
    const isUnlocked = teacherMode || mission.id <= unlockedMaxId || isCaught;
    const sp = SPECIES_CATALOG[mission.featuredPokemon] || {
      nombre: `Pokémon #${mission.featuredPokemon}`,
      tipo1: 'Normal',
      tipo2: null,
      hp: 50, atk: 50, def: 50, vel: 50, leg: 0,
      desc: 'Especie registrada en la región de Kanto.'
    };
    const act = ACTS.find((a) => a.id === mission.act);

    const statBar = (label, val, color) => {
      const pct = Math.min(100, Math.round((val / 160) * 100));
      return `
        <div class="dex-stat-row">
          <span class="dex-stat-lbl">${label}</span>
          <span class="dex-stat-val">${val}</span>
          <div class="dex-stat-track"><div class="dex-stat-fill" style="width:${pct}%;background:${color};"></div></div>
        </div>
      `;
    };

    if (isCaught) {
      detailEl.innerHTML = `
        <div class="dex-screen caught-screen">
          <div class="dex-screen-top">
            <span class="dex-entry-num">N.º ${String(mission.featuredPokemon).padStart(3, '0')}</span>
            ${sp.leg ? '<span class="dex-legend-badge">★ LEGENDARIO</span>' : '<span class="dex-caught-pill">● CAPTURADO</span>'}
          </div>
          <div class="dex-artwork-box">
            <img src="${POKE_ARTWORK_URL(mission.featuredPokemon)}" alt="${escapeHtml(sp.nombre)}" onerror="this.onerror=null;this.src='${POKE_SPRITE_URL(mission.featuredPokemon)}'">
          </div>
          <h3 class="dex-detail-name">${escapeHtml(sp.nombre)}</h3>
          <div class="dex-detail-types">
            ${renderTypeBadgeHtml(sp.tipo1)}
            ${sp.tipo2 ? renderTypeBadgeHtml(sp.tipo2) : ''}
          </div>
          <p class="dex-detail-desc">${escapeHtml(sp.desc)}</p>

          <div class="dex-stats-box">
            <div class="dex-stats-title">ESTADÍSTICAS BASE</div>
            ${statBar('PS', sp.hp, '#22c55e')}
            ${statBar('ATQ', sp.atk, '#f97316')}
            ${statBar('DEF', sp.def, '#38bdf8')}
            ${statBar('VEL', sp.vel, '#eab308')}
          </div>

          <div class="dex-capture-meta">
            <div><strong>Capturado en:</strong> Misión ${String(mission.id).padStart(2, '0')} — ${escapeHtml(mission.title)}</div>
            <div><strong>Zona:</strong> 📍 ${escapeHtml(mission.location)} · Acto ${act ? act.roman : mission.act}</div>
          </div>

          <button type="button" class="btn-poke btn-gold dex-jump-btn" data-jump-mission="${mission.id}">
            Volver a Misión ${String(mission.id).padStart(2, '0')} →
          </button>
        </div>
      `;
    } else {
      detailEl.innerHTML = `
        <div class="dex-screen mystery-screen">
          <div class="dex-screen-top">
            <span class="dex-entry-num">N.º ???</span>
            <span class="dex-locked-pill">SIN CAPTURAR</span>
          </div>
          <div class="dex-artwork-box mystery">
            <img src="${POKE_ARTWORK_URL(mission.featuredPokemon)}" alt="Pokémon desconocido" class="silhouette" onerror="this.onerror=null;this.src='${POKE_SPRITE_URL(mission.featuredPokemon)}'">
          </div>
          <h3 class="dex-detail-name">¿Quién es ese Pokémon?</h3>
          <p class="dex-detail-desc">Completa la <strong>Misión ${String(mission.id).padStart(2, '0')} — ${escapeHtml(mission.title)}</strong> en <strong>${escapeHtml(mission.location)}</strong> para capturar y registrar esta especie en tu Pokédex de Kanto.</p>
          <div class="dex-capture-meta">
            <div><strong>Acto ${act ? act.roman : mission.act}:</strong> ${act ? escapeHtml(act.title) : ''}</div>
            <div><strong>Estado:</strong> ${isUnlocked ? '★ Disponible en el mapa' : '🔒 Completa misiones anteriores para llegar aquí'}</div>
          </div>
          ${isUnlocked
            ? `<button type="button" class="btn-poke btn-run dex-jump-btn" data-jump-mission="${mission.id}">▶ Ir a capturar (M${String(mission.id).padStart(2, '0')})</button>`
            : '<div class="dex-locked-note">Avanza por las rutas de Kanto para desbloquear esta misión.</div>'}
        </div>
      `;
    }
  }

  _bindEvents() {
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal || e.target.closest('#btn-close-pokedex')) {
        this.close();
        return;
      }
      const tab = e.target.closest('[data-dex-filter]');
      if (tab) {
        this.filter = tab.dataset.dexFilter;
        this.render();
        return;
      }
      const card = e.target.closest('[data-dex-mission]');
      if (card) {
        this.selectedMissionId = Number(card.dataset.dexMission);
        this.render();
        return;
      }
      const jump = e.target.closest('[data-jump-mission]');
      if (jump) {
        const id = Number(jump.dataset.jumpMission);
        this.close();
        if (typeof this.onSelectMission === 'function') this.onSelectMission(id);
      }
    });
  }
}
