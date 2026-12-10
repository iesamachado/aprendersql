/**
 * task/js/oca-board-svg.js
 * Módulo compartido que construye y renderiza el tablero espiral ilustrado SVG
 * de "La Oca SQL" (62 casillas curvas en espiral + Salida + Gran Jardín de la Oca 63).
 * Usado tanto en la vista del alumno (oca-sql.js) como en el proyector En Vivo del docente (oca-sql-live-host.js).
 */

import { OCA_THEMES, OCA_BOARD } from './oca-sql-data.js';

export const SPIRAL_CFG = {
  vw: 1000,
  vh: 800,
  cx: 486,
  cy: 380,
  rx0: 448,
  ry0: 338,
  pitch: 84,
  width: 68,
  theta0: 0.72 * Math.PI,
  turns: 2.13,
  metaCx: 492,
  metaCy: 374,
  metaRx: 224,
  metaRy: 114
};

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

export function computeEllipticalSpiralGeometry() {
  const { cx, cy, rx0, ry0, pitch, width, theta0, turns, metaCx, metaCy } = SPIRAL_CFG;
  const halfW = width / 2;

  const posAt = (u) => {
    const th = theta0 - 2 * Math.PI * u;
    const rx = rx0 - pitch * u;
    const ry = ry0 - pitch * u;
    return { x: cx + rx * Math.cos(th), y: cy + ry * Math.sin(th) };
  };

  const normalAt = (u) => {
    const eps = 1e-4;
    const p1 = posAt(u - eps);
    const p2 = posAt(u + eps);
    const tx = p2.x - p1.x;
    const ty = p2.y - p1.y;
    const len = Math.hypot(tx, ty) || 1;
    return { nx: ty / len, ny: -tx / len, tx: tx / len, ty: ty / len };
  };

  const edgeAt = (u, offset) => {
    const p = posAt(u);
    const n = normalAt(u);
    return { x: p.x + n.nx * offset, y: p.y + n.ny * offset };
  };

  const samples = 2400;
  const uTable = new Float64Array(samples + 1);
  const sTable = new Float64Array(samples + 1);
  let prev = posAt(0);
  uTable[0] = 0;
  sTable[0] = 0;
  for (let i = 1; i <= samples; i++) {
    const u = (turns * i) / samples;
    const cur = posAt(u);
    uTable[i] = u;
    sTable[i] = sTable[i - 1] + Math.hypot(cur.x - prev.x, cur.y - prev.y);
    prev = cur;
  }
  const totalLen = sTable[samples];

  const uForArc = (targetS) => {
    let lo = 0, hi = samples;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sTable[mid] < targetS) lo = mid + 1;
      else hi = mid;
    }
    if (lo === 0) return 0;
    const s0 = sTable[lo - 1], s1 = sTable[lo];
    const t = s1 > s0 ? (targetS - s0) / (s1 - s0) : 0;
    return uTable[lo - 1] + t * (uTable[lo] - uTable[lo - 1]);
  };

  const buildRibbonSegmentPath = (uStart, uEnd, wHalf, steps = 6) => {
    const outer = [];
    const inner = [];
    for (let i = 0; i <= steps; i++) {
      const u = uStart + ((uEnd - uStart) * i) / steps;
      outer.push(edgeAt(u, -wHalf));
      inner.push(edgeAt(u, +wHalf));
    }
    let d = `M ${outer[0].x.toFixed(1)} ${outer[0].y.toFixed(1)}`;
    for (let i = 1; i <= steps; i++) d += ` L ${outer[i].x.toFixed(1)} ${outer[i].y.toFixed(1)}`;
    for (let i = steps; i >= 0; i--) d += ` L ${inner[i].x.toFixed(1)} ${inner[i].y.toFixed(1)}`;
    return d + ' Z';
  };

  const buildArcPolyline = (uStart, uEnd, offset, steps = 6) => {
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const u = uStart + ((uEnd - uStart) * i) / steps;
      const pt = edgeAt(u, offset);
      d += (i === 0 ? 'M ' : ' L ') + `${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    }
    return d;
  };

  const fullRibbonPath = buildRibbonSegmentPath(-0.048, turns, halfW + 4.5, 240);
  const startPadPath = buildRibbonSegmentPath(-0.048, 0, halfW - 1, 8);
  const startCenter = posAt(-0.025);
  const startNorm = normalAt(-0.025);

  const tiles = {};
  const centers = {
    0: startCenter,
    63: { x: metaCx, y: metaCy }
  };

  for (let num = 1; num <= 62; num++) {
    const u0 = uForArc(((num - 1) * totalLen) / 62);
    const u1 = uForArc((num * totalLen) / 62);
    const uMid = (u0 + u1) / 2;
    const center = posAt(uMid);
    const norm = normalAt(uMid);

    tiles[num] = {
      num,
      u0,
      u1,
      uMid,
      path: buildRibbonSegmentPath(u0, u1, halfW, 6),
      accentArc: buildArcPolyline(u0, u1, -halfW + 3, 6),
      center,
      numPos: edgeAt(uMid, -halfW + 14),
      iconPos: edgeAt(uMid, 4),
      tagPos: edgeAt(uMid, halfW - 11),
      visitedPos: edgeAt(u0 + (u1 - u0) * 0.82, -halfW + 12),
      angleDeg: (Math.atan2(norm.ty, norm.tx) * 180) / Math.PI
    };
    centers[num] = center;
  }

  return {
    fullRibbonPath,
    startPadPath,
    startCenter,
    startAngleDeg: (Math.atan2(startNorm.ty, startNorm.tx) * 180) / Math.PI,
    tiles,
    centers,
    endPt: posAt(turns),
    endNorm: normalAt(turns)
  };
}

export const SPIRAL_GEOM = computeEllipticalSpiralGeometry();

function getSpecialTileStyle(sq, p) {
  switch (sq.type) {
    case 'oca':       return { fill: `url(#${p}gradOca)`, stroke: '#fef08a', numBg: '#78350f', numText: '#fef08a', mini: 'OCA' };
    case 'puente':    return { fill: `url(#${p}gradPuente)`, stroke: '#7dd3fc', numBg: '#0c4a6e', numText: '#e0f2fe', mini: sq.num === 6 ? '6→12' : '12→6' };
    case 'dados':     return { fill: `url(#${p}gradDados)`, stroke: '#d8b4fe', numBg: '#4c1d95', numText: '#f3e8ff', mini: sq.num === 26 ? '26→53' : '53→26' };
    case 'posada':    return { fill: `url(#${p}gradPosada)`, stroke: '#fdba74', numBg: '#7c2d12', numText: '#ffedd5', mini: 'POSADA' };
    case 'pozo':      return { fill: `url(#${p}gradPozo)`, stroke: '#cbd5e1', numBg: '#0f172a', numText: '#e2e8f0', mini: 'POZO' };
    case 'laberinto': return { fill: `url(#${p}gradLaberinto)`, stroke: '#5eead4', numBg: '#134e4a', numText: '#ccfbf1', mini: '→30' };
    case 'carcel':    return { fill: `url(#${p}gradCarcel)`, stroke: '#fca5a5', numBg: '#7f1d1d', numText: '#fee2e2', mini: 'CÁRCEL' };
    case 'calavera':  return { fill: `url(#${p}gradCalavera)`, stroke: '#f87171', numBg: '#450a0a', numText: '#fecaca', mini: '→1' };
    default:          return { fill: `url(#${p}gradTematica)`, stroke: '#475569', numBg: '#0f172a', numText: '#f8fafc', mini: '' };
  }
}

/**
 * Renderiza el tablero espiral completo dentro de un elemento <svg viewBox="0 0 1000 800">.
 * Devuelve { cellElements, visitedDotElements, jumpLayer }.
 */
export function renderOcaSpiralBoardSvg(svg, { onTileHover = null, onTileLeave = null, idPrefix = '' } = {}) {
  const cellElements = new Map();
  const visitedDotElements = new Map();
  if (!svg) return { cellElements, visitedDotElements, jumpLayer: null };

  svg.innerHTML = '';
  const { metaCx, metaCy, metaRx, metaRy } = SPIRAL_CFG;
  const p = idPrefix;

  const defs = svgEl('defs');
  defs.innerHTML = `
    <filter id="${p}spiralShadow" x="-8%" y="-8%" width="116%" height="116%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="6" result="blur"/>
      <feOffset in="blur" dx="0" dy="6" result="offsetBlur"/>
      <feComponentTransfer in="offsetBlur" result="shadow">
        <feFuncA type="linear" slope="0.55"/>
      </feComponentTransfer>
      <feMerge>
        <feMergeNode in="shadow"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
    <filter id="${p}metaShadow" x="-14%" y="-14%" width="128%" height="128%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="8" result="blur"/>
      <feOffset in="blur" dx="0" dy="5" result="offsetBlur"/>
      <feComponentTransfer in="offsetBlur" result="shadow">
        <feFuncA type="linear" slope="0.6"/>
      </feComponentTransfer>
      <feMerge>
        <feMergeNode in="shadow"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
    <linearGradient id="${p}gradTrackBacking" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fde047"/>
      <stop offset="50%" stop-color="#b47824"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
    <linearGradient id="${p}gradStartPad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#10b981"/>
      <stop offset="100%" stop-color="#065f46"/>
    </linearGradient>
    <linearGradient id="${p}gradTematica" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1e293b"/>
      <stop offset="100%" stop-color="#111827"/>
    </linearGradient>
    <linearGradient id="${p}gradOca" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fbbf24"/>
      <stop offset="55%" stop-color="#d97706"/>
      <stop offset="100%" stop-color="#92400e"/>
    </linearGradient>
    <linearGradient id="${p}gradPuente" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0ea5e9"/>
      <stop offset="100%" stop-color="#0369a1"/>
    </linearGradient>
    <linearGradient id="${p}gradDados" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#a855f7"/>
      <stop offset="100%" stop-color="#6b21a8"/>
    </linearGradient>
    <linearGradient id="${p}gradPosada" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f97316"/>
      <stop offset="100%" stop-color="#9a3412"/>
    </linearGradient>
    <linearGradient id="${p}gradPozo" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#475569"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
    <linearGradient id="${p}gradLaberinto" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#14b8a6"/>
      <stop offset="100%" stop-color="#115e59"/>
    </linearGradient>
    <linearGradient id="${p}gradCarcel" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#dc2626"/>
      <stop offset="100%" stop-color="#7f1d1d"/>
    </linearGradient>
    <linearGradient id="${p}gradCalavera" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#991b1b"/>
      <stop offset="100%" stop-color="#18181b"/>
    </linearGradient>
    <radialGradient id="${p}gradGardenBg" cx="50%" cy="44%" r="60%">
      <stop offset="0%" stop-color="#10b981"/>
      <stop offset="52%" stop-color="#047857"/>
      <stop offset="100%" stop-color="#022c22"/>
    </radialGradient>
    <radialGradient id="${p}gradGardenPond" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.52"/>
      <stop offset="70%" stop-color="#0284c7" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#0f766e" stop-opacity="0.06"/>
    </radialGradient>
    <linearGradient id="${p}gradGoldBorder" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a"/>
      <stop offset="45%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#fde047"/>
    </linearGradient>
  `;
  svg.appendChild(defs);

  // Marco clásico de mesa
  const frameGroup = svgEl('g', { opacity: '0.55' });
  frameGroup.appendChild(svgEl('rect', {
    x: 16, y: 16, width: 968, height: 768, rx: 22,
    fill: 'none', stroke: '#d9a441', 'stroke-width': 1.5, 'stroke-dasharray': '10 6'
  }));
  [[28, 28, 1, 1], [972, 28, -1, 1], [28, 772, 1, -1], [972, 772, -1, -1]].forEach(([x, y, sx, sy]) => {
    frameGroup.appendChild(svgEl('path', {
      d: `M ${x} ${y + 34 * sy} Q ${x} ${y} ${x + 34 * sx} ${y}`,
      fill: 'none', stroke: '#fbbf24', 'stroke-width': 2.5, 'stroke-linecap': 'round'
    }));
    frameGroup.appendChild(svgEl('circle', { cx: x + 12 * sx, cy: y + 12 * sy, r: 3, fill: '#fbbf24' }));
  });
  svg.appendChild(frameGroup);

  // Cinta continua dorada de la espiral
  svg.appendChild(svgEl('path', {
    d: SPIRAL_GEOM.fullRibbonPath,
    fill: '#1c1917',
    stroke: `url(#${p}gradTrackBacking)`,
    'stroke-width': 4.2,
    'stroke-linejoin': 'round',
    filter: `url(#${p}spiralShadow)`
  }));

  // Pasarela dorada de entrada desde casilla 62 al Jardín central (63)
  const gateStartX = SPIRAL_GEOM.endPt.x;
  const gateStartY = SPIRAL_GEOM.endPt.y;
  const gateEndX = metaCx + 52;
  const gateEndY = metaCy + metaRy - 10;
  const gateCtrlX = gateStartX + 42;
  const gateCtrlY = gateStartY - 2;
  const gateD = `M ${gateStartX.toFixed(1)} ${gateStartY.toFixed(1)} Q ${gateCtrlX.toFixed(1)} ${gateCtrlY.toFixed(1)} ${gateEndX.toFixed(1)} ${gateEndY.toFixed(1)}`;
  svg.appendChild(svgEl('path', { d: gateD, fill: 'none', stroke: `url(#${p}gradGoldBorder)`, 'stroke-width': 26, 'stroke-linecap': 'round' }));
  svg.appendChild(svgEl('path', { d: gateD, fill: 'none', stroke: '#065f46', 'stroke-width': 18, 'stroke-linecap': 'round' }));
  svg.appendChild(svgEl('path', { d: gateD, fill: 'none', stroke: '#fef08a', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-dasharray': '6 6', opacity: '0.85' }));

  // Casilla SALIDA (0)
  const startGroup = svgEl('g', { class: 'oca-svg-tile' });
  startGroup.appendChild(svgEl('path', {
    d: SPIRAL_GEOM.startPadPath,
    fill: `url(#${p}gradStartPad)`,
    stroke: '#6ee7b7',
    'stroke-width': 2.2
  }));
  const startLabel = svgEl('text', {
    x: SPIRAL_GEOM.startCenter.x.toFixed(1),
    y: SPIRAL_GEOM.startCenter.y.toFixed(1),
    'text-anchor': 'middle',
    'dominant-baseline': 'central',
    fill: '#ecfdf5',
    'font-size': '11.5',
    'font-weight': '800',
    'letter-spacing': '0.6',
    transform: `rotate(${SPIRAL_GEOM.startAngleDeg.toFixed(1)} ${SPIRAL_GEOM.startCenter.x.toFixed(1)} ${SPIRAL_GEOM.startCenter.y.toFixed(1)})`
  });
  startLabel.textContent = 'SALIDA ▸';
  startGroup.appendChild(startLabel);
  svg.appendChild(startGroup);

  // 62 casillas curvas
  const tilesLayer = svgEl('g');
  for (let num = 1; num <= 62; num++) {
    const sq = OCA_BOARD[num - 1];
    const geom = SPIRAL_GEOM.tiles[num];
    const isThematic = sq.type === 'tematica';
    const style = getSpecialTileStyle(sq, p);

    const g = svgEl('g', { class: `oca-svg-tile type-${sq.type}`, 'data-num': String(num) });
    g.appendChild(svgEl('path', {
      class: 'tile-shape',
      d: geom.path,
      fill: style.fill,
      stroke: isThematic ? 'rgba(203, 213, 225, 0.34)' : style.stroke,
      'stroke-width': isThematic ? 1.4 : 2.1,
      'stroke-linejoin': 'round'
    }));

    if (isThematic) {
      g.appendChild(svgEl('path', { d: geom.path, fill: sq.color, opacity: '0.16', 'pointer-events': 'none' }));
      g.appendChild(svgEl('path', { d: geom.accentArc, fill: 'none', stroke: sq.color, 'stroke-width': 5.5, 'stroke-linecap': 'butt' }));
    }

    g.appendChild(svgEl('circle', {
      cx: geom.numPos.x.toFixed(1), cy: geom.numPos.y.toFixed(1), r: 10.5,
      fill: isThematic ? sq.color : style.numBg,
      stroke: 'rgba(255,255,255,0.45)', 'stroke-width': 1
    }));

    const numTxt = svgEl('text', {
      x: geom.numPos.x.toFixed(1), y: (geom.numPos.y + 0.5).toFixed(1),
      'text-anchor': 'middle', 'dominant-baseline': 'central',
      fill: isThematic ? '#0b1120' : style.numText,
      'font-size': num >= 10 ? '10.2' : '11',
      'font-weight': '900',
      'font-family': 'system-ui, -apple-system, sans-serif'
    });
    numTxt.textContent = String(num);
    g.appendChild(numTxt);

    const iconTxt = svgEl('text', {
      x: geom.iconPos.x.toFixed(1), y: geom.iconPos.y.toFixed(1),
      'text-anchor': 'middle', 'dominant-baseline': 'central',
      'font-size': isThematic ? '18.5' : '21'
    });
    iconTxt.textContent = sq.icon;
    g.appendChild(iconTxt);

    if (!isThematic && style.mini) {
      const miniTxt = svgEl('text', {
        x: geom.tagPos.x.toFixed(1), y: geom.tagPos.y.toFixed(1),
        'text-anchor': 'middle', 'dominant-baseline': 'central',
        fill: '#ffffff', 'font-size': '7.4', 'font-weight': '800', 'letter-spacing': '0.25', opacity: '0.95'
      });
      miniTxt.textContent = style.mini;
      g.appendChild(miniTxt);
    }

    const vDot = svgEl('circle', {
      cx: geom.visitedPos.x.toFixed(1), cy: geom.visitedPos.y.toFixed(1), r: 3.6,
      fill: '#34d399', stroke: '#022c22', 'stroke-width': 1, opacity: '0'
    });
    g.appendChild(vDot);
    visitedDotElements.set(num, vDot);

    if (onTileHover) g.addEventListener('mouseenter', () => onTileHover(sq, geom.center));
    if (onTileLeave) g.addEventListener('mouseleave', () => onTileLeave());

    tilesLayer.appendChild(g);
    cellElements.set(num, g);
  }
  svg.appendChild(tilesLayer);

  // Gran casilla central 63: EL JARDÍN DE LA OCA
  const metaSq = OCA_BOARD[62];
  const metaGroup = svgEl('g', {
    class: 'oca-meta-group',
    'data-num': '63',
    filter: `url(#${p}metaShadow)`
  });

  metaGroup.appendChild(svgEl('ellipse', {
    cx: metaCx, cy: metaCy, rx: metaRx + 6, ry: metaRy + 6,
    fill: 'none', stroke: '#f59e0b', 'stroke-width': 2, opacity: '0.35'
  }));
  metaGroup.appendChild(svgEl('ellipse', {
    cx: metaCx, cy: metaCy, rx: metaRx, ry: metaRy,
    fill: `url(#${p}gradGardenBg)`,
    stroke: `url(#${p}gradGoldBorder)`,
    'stroke-width': 6
  }));
  metaGroup.appendChild(svgEl('ellipse', {
    cx: metaCx, cy: metaCy, rx: metaRx - 11, ry: metaRy - 11,
    fill: 'none', stroke: '#fde047', 'stroke-width': 1.6, 'stroke-dasharray': '7 5', opacity: '0.78'
  }));

  metaGroup.appendChild(svgEl('ellipse', {
    cx: metaCx, cy: metaCy + 16, rx: metaRx * 0.64, ry: metaRy * 0.48,
    fill: `url(#${p}gradGardenPond)`
  }));
  metaGroup.appendChild(svgEl('path', {
    d: `M ${metaCx - 90} ${metaCy + 26} Q ${metaCx - 66} ${metaCy + 18} ${metaCx - 42} ${metaCy + 26} T ${metaCx + 6} ${metaCy + 26} T ${metaCx + 54} ${metaCy + 26} T ${metaCx + 94} ${metaCy + 26}`,
    fill: 'none', stroke: '#7dd3fc', 'stroke-width': 1.8, opacity: '0.45', 'stroke-linecap': 'round'
  }));
  metaGroup.appendChild(svgEl('path', {
    d: `M ${metaCx - 62} ${metaCy + 42} Q ${metaCx - 40} ${metaCy + 35} ${metaCx - 18} ${metaCy + 42} T ${metaCx + 26} ${metaCy + 42} T ${metaCx + 68} ${metaCy + 42}`,
    fill: 'none', stroke: '#bae6fd', 'stroke-width': 1.5, opacity: '0.35', 'stroke-linecap': 'round'
  }));

  [-1, 1].forEach(dir => {
    metaGroup.appendChild(svgEl('path', {
      d: `M ${metaCx + dir * 155} ${metaCy + 30} Q ${metaCx + dir * 182} ${metaCy} ${metaCx + dir * 145} ${metaCy - 45}`,
      fill: 'none', stroke: '#fbbf24', 'stroke-width': 2.4, opacity: '0.65', 'stroke-linecap': 'round'
    }));
    [-26, -6, 14].forEach(dy => {
      const lx = metaCx + dir * (166 - Math.abs(dy) * 0.35);
      const ly = metaCy + dy;
      metaGroup.appendChild(svgEl('ellipse', {
        cx: lx, cy: ly, rx: 7, ry: 3.5, fill: '#fde047', opacity: '0.65',
        transform: `rotate(${dir * (dy - 15)} ${lx} ${ly})`
      }));
    });
  });

  metaGroup.appendChild(svgEl('circle', {
    cx: metaCx, cy: metaCy - 66, r: 24,
    fill: `url(#${p}gradGoldBorder)`, stroke: '#78350f', 'stroke-width': 2.5
  }));
  const metaNum = svgEl('text', {
    x: metaCx, y: metaCy - 65, 'text-anchor': 'middle', 'dominant-baseline': 'central',
    fill: '#0f172a', 'font-size': '21', 'font-weight': '900'
  });
  metaNum.textContent = '63';
  metaGroup.appendChild(metaNum);

  const metaIcon = svgEl('text', {
    x: metaCx, y: metaCy - 12, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': '44'
  });
  metaIcon.textContent = '🦆🏆';
  metaGroup.appendChild(metaIcon);

  const metaTitle = svgEl('text', {
    x: metaCx, y: metaCy + 35, 'text-anchor': 'middle', 'dominant-baseline': 'central',
    fill: '#fef08a', 'font-size': '22', 'font-weight': '900', 'letter-spacing': '1.6', 'font-family': 'Georgia, serif'
  });
  metaTitle.textContent = 'EL JARDÍN DE LA OCA';
  metaGroup.appendChild(metaTitle);

  const metaSub = svgEl('text', {
    x: metaCx, y: metaCy + 61, 'text-anchor': 'middle', 'dominant-baseline': 'central',
    fill: '#a7f3d0', 'font-size': '11.5', 'font-weight': '700', 'letter-spacing': '2.2'
  });
  metaSub.textContent = '★ META FINAL · CONSULTAS SQL ★';
  metaGroup.appendChild(metaSub);

  if (onTileHover) metaGroup.addEventListener('mouseenter', () => onTileHover(metaSq, { x: metaCx, y: metaCy - 40 }));
  if (onTileLeave) metaGroup.addEventListener('mouseleave', () => onTileLeave());

  svg.appendChild(metaGroup);
  cellElements.set(63, metaGroup);

  const jumpLayer = svgEl('g', { id: `${p}oca-jump-layer` });
  svg.appendChild(jumpLayer);

  return { cellElements, visitedDotElements, jumpLayer };
}

/**
 * Calcula un desplazamiento radial limpio cuando varios jugadores coinciden
 * en la misma casilla (o en el Jardín de la Oca 63) en el modo En Vivo.
 */
export function getClusterOffset(indexInSquare, totalInSquare, isMeta = false) {
  if (totalInSquare <= 1) return { dx: 0, dy: 0 };
  if (isMeta) {
    // Distribución en arco amplio dentro del gran Jardín central (448x228)
    const angle = (indexInSquare / totalInSquare) * Math.PI * 2 - Math.PI / 2;
    const ring = indexInSquare < 6 ? 1 : 2;
    const rx = ring === 1 ? 82 : 148;
    const ry = ring === 1 ? 38 : 66;
    return { dx: Math.cos(angle) * rx, dy: Math.sin(angle) * ry };
  }
  const radius = totalInSquare <= 4 ? 15 : 21;
  const angle = (indexInSquare / totalInSquare) * Math.PI * 2 - Math.PI / 2;
  return { dx: Math.cos(angle) * radius, dy: Math.sin(angle) * radius };
}
