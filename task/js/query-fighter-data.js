/**
 * query-fighter-data.js
 * Catálogo de los 6 Jefes SQL (48 rondas) cargado desde Firebase Firestore
 * (colección banco_juegos/query_fighter) y escenario pixel-art SVG.
 */
import { loadGameBank } from "../../js/game-bank-loader.js";

export const QF_BOSSES = [];

export async function loadQueryFighterBosses(fb = null, options = {}) {
  const data = await loadGameBank("query_fighter", fb, options);
  if (Array.isArray(data)) {
    QF_BOSSES.splice(0, QF_BOSSES.length, ...data);
  }
  return QF_BOSSES;
}

/**
 * Escenario pixel-art 16-bit estilo Street Fighter (Dojo / Puerto) en SVG crispEdges,
 * adaptado a modo oscuro (atardecer neón) y modo claro (día SNES).
 */
export function buildPixelStreetFighterStageSvg(isLight = false) {
  const sky1   = isLight ? '#38bdf8' : '#1e1b4b';
  const sky2   = isLight ? '#7dd3fc' : '#4c1d95';
  const sky3   = isLight ? '#bae6fd' : '#9d174d';
  const sky4   = isLight ? '#fef08a' : '#ea580c';
  const sun    = isLight ? '#fde047' : '#fb923c';
  const bld1   = isLight ? '#475569' : '#0f172a';
  const bld2   = isLight ? '#334155' : '#1e1b4b';
  const roof   = isLight ? '#b91c1c' : '#7f1d1d';
  const floor1 = isLight ? '#d97706' : '#451a03';
  const floor2 = isLight ? '#b45309' : '#291002';
  const line   = isLight ? '#92400e' : '#78350f';
  const neon   = isLight ? '#fef08a' : '#38bdf8';

  return `
    <svg class="qf-stage-svg" viewBox="0 0 160 56" preserveAspectRatio="none" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="0" y="0"  width="160" height="10" fill="${sky1}"/>
      <rect x="0" y="10" width="160" height="10" fill="${sky2}"/>
      <rect x="0" y="20" width="160" height="8"  fill="${sky3}"/>
      <rect x="0" y="28" width="160" height="8"  fill="${sky4}"/>

      <rect x="72" y="12" width="16" height="14" fill="${sun}"/>
      <rect x="70" y="14" width="20" height="10" fill="${sun}"/>
      <rect x="74" y="10" width="12" height="18" fill="${sun}"/>

      <rect x="16" y="7" width="18" height="3" fill="#ffffff" opacity="0.6"/>
      <rect x="20" y="5" width="10" height="2" fill="#ffffff" opacity="0.6"/>
      <rect x="118" y="9" width="22" height="3" fill="#ffffff" opacity="0.5"/>
      <rect x="124" y="7" width="10" height="2" fill="#ffffff" opacity="0.5"/>

      <rect x="2"  y="24" width="32" height="14" fill="${bld2}"/>
      <rect x="0"  y="21" width="36" height="3"  fill="${roof}"/>
      <rect x="5"  y="18" width="26" height="3"  fill="${roof}"/>
      <rect x="10" y="16" width="16" height="2"  fill="${roof}"/>
      <rect x="8"  y="27" width="6"  height="6"  fill="${neon}" opacity="0.8"/>
      <rect x="20" y="27" width="6"  height="6"  fill="${neon}" opacity="0.8"/>

      <rect x="124" y="22" width="34" height="16" fill="${bld1}"/>
      <rect x="120" y="19" width="40" height="3"  fill="${roof}"/>
      <rect x="128" y="16" width="26" height="3"  fill="${roof}"/>
      <rect x="130" y="25" width="5"  height="5"  fill="#facc15" opacity="0.85"/>
      <rect x="142" y="25" width="5"  height="5"  fill="#facc15" opacity="0.85"/>

      <rect x="0" y="34" width="160" height="2" fill="${line}"/>
      <rect x="0" y="36" width="160" height="3" fill="${bld1}"/>
      <rect x="44" y="31" width="4" height="5" fill="#dc2626"/>
      <rect x="112" y="31" width="4" height="5" fill="#dc2626"/>
      <rect x="45" y="32" width="2" height="3" fill="#fef08a"/>
      <rect x="113" y="32" width="2" height="3" fill="#fef08a"/>

      <rect x="0" y="39" width="160" height="17" fill="${floor1}"/>
      <rect x="0" y="43" width="160" height="1"  fill="${line}"/>
      <rect x="0" y="48" width="160" height="1"  fill="${line}"/>
      <rect x="0" y="53" width="160" height="3"  fill="${floor2}"/>
      <rect x="20"  y="39" width="2" height="17" fill="${floor2}"/>
      <rect x="45"  y="39" width="2" height="17" fill="${floor2}"/>
      <rect x="79"  y="39" width="2" height="17" fill="${floor2}"/>
      <rect x="113" y="39" width="2" height="17" fill="${floor2}"/>
      <rect x="138" y="39" width="2" height="17" fill="${floor2}"/>
    </svg>
  `;
}

