/**
 * minesql/js/world.js
 * Motor 2D estilo Minecraft (Canvas HTML5) para MineSQL: Bastión DCL.
 * - Universo limitado 44x30 rodeado de Bedrock con 5 biomas sellados por 5 Compuertas físicas bloqueadas.
 * - 75 menas (15 por material: Carbón, Hierro, Oro, Diamante, Obsidiana).
 * - Lava caminable que QUEMA y quita vida con partículas de fuego.
 * - Criaturas hostiles (Lobos, Slimes, Jabalíes, Arañas, Creepers, Guardianes) + animales amistosos + Maestro DBA.
 */

import {
  CHALLENGES,
  PICKAXES,
  MAP_GATES,
  getTierById,
  getChallengeXp,
  isGateOpen
} from './challenges.js';

export const MAP_W = 44;
export const MAP_H = 30;
export const TILE_SIZE = 44;
export const MAX_HP = 20; // 10 corazones (2 HP por corazón)

const T_BEDROCK = 'bedrock';
const T_GRASS = 'grass';
const T_PATH = 'path';
const T_STONE_FLOOR = 'stone_floor';
const T_GOLD_FLOOR = 'gold_floor';
const T_DEEPSLATE = 'deepslate';
const T_BASALT = 'basalt';
const T_TREE = 'tree';
const T_WALL = 'wall';
const T_LAVA = 'lava';
const T_WATER = 'water';
const T_CAMPFIRE = 'campfire';

// NOTA: T_LAVA NO está en SOLID_TILES: el jugador puede pisarla y se quema perdiendo vida!
const SOLID_TILES = new Set([T_BEDROCK, T_TREE, T_WALL, T_WATER]);

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildPixelTextures() {
  const textures = {};

  function makeTex(name, drawFn) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    drawFn(g);
    textures[name] = c;
  }

  function fillNoise(g, palette, seed) {
    const rnd = seededRand(seed);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        g.fillStyle = palette[Math.floor(rnd() * palette.length)];
        g.fillRect(x, y, 1, 1);
      }
    }
  }

  makeTex(T_BEDROCK, (g) => {
    fillNoise(g, ['#0f1117', '#1f2430', '#313849', '#141821', '#475063'], 101);
  });

  makeTex(T_GRASS, (g) => {
    fillNoise(g, ['#3d7a36', '#468a3d', '#376f31', '#4e9643', '#3f8037'], 202);
    g.fillStyle = '#5eb04f';
    g.fillRect(3, 4, 1, 2);
    g.fillRect(11, 10, 1, 2);
  });

  makeTex(T_PATH, (g) => {
    fillNoise(g, ['#8d7553', '#7f694a', '#9b835f', '#725d40'], 209);
  });

  makeTex(T_STONE_FLOOR, (g) => {
    fillNoise(g, ['#59606d', '#636b78', '#4f5662', '#6d7583'], 303);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(0, 7, 16, 1);
    g.fillRect(8, 0, 1, 8);
    g.fillRect(3, 8, 1, 8);
  });

  makeTex(T_GOLD_FLOOR, (g) => {
    fillNoise(g, ['#4c4a55', '#55525e', '#43414c', '#5e5b68'], 404);
    g.fillStyle = 'rgba(250, 204, 21, 0.12)';
    g.fillRect(2, 3, 2, 1);
    g.fillRect(11, 12, 2, 1);
  });

  makeTex(T_DEEPSLATE, (g) => {
    fillNoise(g, ['#2c3342', '#333b4d', '#242a37', '#3a4357'], 505);
    g.fillStyle = 'rgba(34, 211, 238, 0.08)';
    g.fillRect(0, 4, 16, 1);
    g.fillRect(0, 12, 16, 1);
  });

  makeTex(T_BASALT, (g) => {
    fillNoise(g, ['#251c33', '#2e2240', '#1d1528', '#38294d'], 606);
    g.fillStyle = 'rgba(168, 85, 247, 0.14)';
    g.fillRect(4, 0, 1, 16);
    g.fillRect(12, 0, 1, 16);
  });

  makeTex(T_WALL, (g) => {
    fillNoise(g, ['#3d4452', '#474f5f', '#2f3542', '#525b6d'], 707);
    g.fillStyle = '#1f2430';
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 15, 16, 1);
    g.fillRect(0, 0, 1, 16);
    g.fillRect(15, 0, 1, 16);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(1, 1, 14, 1);
  });

  makeTex(T_TREE, (g) => {
    fillNoise(g, ['#3d7a36', '#468a3d', '#376f31'], 202);
    const rnd = seededRand(808);
    for (let y = 1; y < 14; y++) {
      for (let x = 1; x < 15; x++) {
        const dx = x - 7.5;
        const dy = y - 6.5;
        if (dx * dx + dy * dy <= 34) {
          const cols = ['#1e5624', '#266b2d', '#2f7f36', '#19471e'];
          g.fillStyle = cols[Math.floor(rnd() * cols.length)];
          g.fillRect(x, y, 1, 1);
        }
      }
    }
    g.fillStyle = '#5c3c22';
    g.fillRect(6, 12, 4, 4);
    g.fillStyle = '#744c2b';
    g.fillRect(7, 12, 2, 4);
  });

  makeTex(T_WATER, (g) => {
    fillNoise(g, ['#1d4ed8', '#2563eb', '#1e40af', '#3b82f6'], 909);
    g.fillStyle = 'rgba(191, 219, 254, 0.45)';
    g.fillRect(2, 4, 5, 1);
    g.fillRect(8, 11, 5, 1);
  });

  makeTex(T_LAVA, (g) => {
    fillNoise(g, ['#dc2626', '#ea580c', '#f97316', '#b91c1c', '#facc15'], 999);
    g.fillStyle = '#fef08a';
    g.fillRect(3, 5, 3, 2);
    g.fillRect(10, 11, 3, 2);
  });

  function makeOre(key, basePalette, speckColors, borderColor, seed) {
    makeTex(`ore_${key}`, (g) => {
      fillNoise(g, basePalette, seed);
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.fillRect(0, 0, 16, 1);
      g.fillRect(0, 0, 1, 16);
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(0, 15, 16, 1);
      g.fillRect(15, 0, 1, 16);
      const spots = [
        [3, 3, 3, 2], [9, 2, 3, 3], [2, 9, 4, 2],
        [7, 7, 3, 3], [11, 10, 3, 3], [5, 12, 3, 2]
      ];
      spots.forEach(([sx, sy, sw, sh], idx) => {
        g.fillStyle = speckColors[idx % speckColors.length];
        g.fillRect(sx, sy, sw, sh);
        g.fillStyle = speckColors[(idx + 1) % speckColors.length];
        g.fillRect(sx + 1, sy, Math.max(1, sw - 2), 1);
      });
      if (borderColor) {
        g.strokeStyle = borderColor;
        g.lineWidth = 1;
        g.strokeRect(0.5, 0.5, 15, 15);
      }
    });
  }

  makeOre('coal', ['#646c79', '#575f6b', '#727b89'], ['#111827', '#1f2937', '#374151'], '#475569', 1101);
  makeOre('iron', ['#5c6470', '#67707d', '#505864'], ['#d6b48e', '#f3d5b5', '#b08968'], '#d6b48e', 1102);
  makeOre('gold', ['#545966', '#4a4f5c', '#616775'], ['#facc15', '#fef08a', '#ca8a04'], '#eab308', 1103);
  makeOre('diamond', ['#31394a', '#3b4459', '#293040'], ['#22d3ee', '#a5f3fc', '#0891b2'], '#22d3ee', 1104);
  makeOre('obsidian', ['#1a1026', '#251538', '#140b1f', '#311b4a'], ['#a855f7', '#d8b4fe', '#7e22ce'], '#a855f7', 1105);

  return textures;
}

/** Construye el mapa acotado 44x30 con 5 biomas completamente cerrados salvo por las 5 Compuertas */
export function buildWorldGrid() {
  const grid = Array.from({ length: MAP_H }, () => Array(MAP_W).fill(T_GRASS));

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (x === 0 || x === MAP_W - 1 || y === 0 || y === MAP_H - 1) {
        grid[y][x] = T_BEDROCK;
        continue;
      }
      if (y <= 16) {
        if (x <= 13) grid[y][x] = T_GRASS;         // Zona 1: Bosque de Inicio (Carbón)
        else if (x <= 27) grid[y][x] = T_STONE_FLOOR; // Zona 2: Cantera de Piedra (Hierro)
        else grid[y][x] = T_GOLD_FLOOR;            // Zona 3: Galería Dorada (Oro)
      } else {
        if (x >= 17) grid[y][x] = T_DEEPSLATE;     // Zona 4: Cámara de Diamante
        else grid[y][x] = T_BASALT;                // Zona 5: Bastión de Obsidiana
      }
    }
  }

  // Caminos de tierra desde el campamento (4,6) hasta la Compuerta 1
  for (let x = 2; x <= 13; x++) grid[6][x] = T_PATH;
  for (let y = 3; y <= 14; y++) grid[y][6] = T_PATH;

  // Muros divisorios HERMÉTICOS entre los 5 biomas (las únicas entradas son las 5 Compuertas)
  for (let y = 1; y <= 17; y++) {
    grid[y][14] = T_WALL; // Separa Bosque (1) y Cantera (2)
    grid[y][28] = T_WALL; // Separa Cantera (2) y Galería Dorada (3)
  }
  for (let x = 1; x <= 42; x++) {
    grid[17][x] = T_WALL; // Separa Norte (1,2,3) de Sur (4,5)
  }
  for (let y = 18; y <= 28; y++) {
    grid[y][16] = T_WALL; // Separa Diamante (4) y Obsidiana (5)
  }
  // Muro del Altar del Jefe Final (B15 en 3,27): encierra x=1..5, y=26..28
  for (let x = 1; x <= 6; x++) grid[25][x] = T_WALL;
  for (let y = 25; y <= 28; y++) grid[y][6] = T_WALL;

  // Abrir las casillas de suelo bajo las 5 Compuertas (el bloqueo lo gestiona la compuerta viva)
  for (const gate of MAP_GATES) {
    for (const [gx, gy] of gate.tiles) {
      grid[gy][gx] = gate.reqTier === 1 ? T_PATH
        : gate.reqTier === 2 ? T_STONE_FLOOR
        : gate.reqTier === 3 ? T_GOLD_FLOOR
        : gate.reqTier === 4 ? T_DEEPSLATE
        : T_BASALT;
    }
  }

  // Árboles decorativos en el Bosque (evitando las 15 vetas de Carbón y el campamento)
  const trees = [
    [2, 2], [3, 2], [2, 3], [7, 1], [10, 1], [2, 11], [2, 12], [7, 11], [9, 15], [13, 14]
  ];
  for (const [tx, ty] of trees) grid[ty][tx] = T_TREE;

  // Estanque de agua en el bosque
  grid[12][3] = T_WATER;
  grid[12][4] = T_WATER;

  // Charcos de LAVA ardiente (caminables: QUEMAN al jugador al pisarlos!)
  const lavaPools = [
    // Cantera de Hierro
    [19, 6], [20, 6], [23, 12], [24, 12], [23, 13],
    // Galería Dorada
    [33, 7], [34, 7], [38, 11], [39, 11], [33, 14], [34, 14],
    // Cámara de Diamante
    [23, 21], [24, 21], [29, 23], [30, 23], [36, 21], [37, 21], [26, 27], [27, 27],
    // Bastión de Obsidiana
    [12, 20], [13, 20], [4, 20], [5, 20], [8, 24], [9, 24], [12, 25], [13, 25]
  ];
  for (const [lx, ly] of lavaPools) grid[ly][lx] = T_LAVA;

  // Hoguera curativa del campamento seguro
  grid[5][3] = T_CAMPFIRE;

  // Garantizar que ninguna mena (no-puerta) quede sobre sólido o lava
  const regularOres = CHALLENGES.filter(c => !c.isGate);
  const oreCoords = new Set(regularOres.map(c => `${c.tileX},${c.tileY}`));
  for (const c of regularOres) {
    const t = grid[c.tileY][c.tileX];
    if (SOLID_TILES.has(t) || t === T_LAVA) {
      grid[c.tileY][c.tileX] = c.tier === 1 ? T_GRASS : c.tier === 2 ? T_STONE_FLOOR : c.tier === 3 ? T_GOLD_FLOOR : c.tier === 4 ? T_DEEPSLATE : T_BASALT;
    }
  }

  // Antorchas decorativas
  const torches = [
    [6, 5], [13, 5], [13, 8], [15, 5], [15, 8], [21, 5], [27, 5], [27, 8],
    [29, 5], [29, 8], [34, 16], [37, 16], [34, 18], [37, 18],
    [26, 20], [17, 21], [17, 24], [15, 21], [15, 24], [7, 25], [7, 28], [2, 26], [4, 26]
  ].filter(([tx, ty]) => !oreCoords.has(`${tx},${ty}`) && !SOLID_TILES.has(grid[ty][tx]) && grid[ty][tx] !== T_LAVA);

  return { grid, torches };
}

function createInitialEntities() {
  return [
    // Animales amistosos del Campamento
    {
      id: 'sheep_1', kind: 'sheep', name: 'Oveja Localhost', hostile: false,
      x: 5.5, y: 4.5, homeX: 5.5, homeY: 4.5, speed: 0.9, dirX: 1, dirY: 0, aiTimer: 1.5,
      tip: "🐑 ¡Beee! Recuerda: usa @'localhost' siempre que la app esté en el mismo servidor."
    },
    {
      id: 'pig_1', kind: 'pig', name: 'Cerdo Rancio', hostile: false,
      x: 2.5, y: 7.5, homeX: 2.5, homeY: 7.5, speed: 1.0, dirX: 0, dirY: 1, aiTimer: 2.0,
      tip: '🐷 ¡Oink! Regla nº1: ¡Sé rancio con los permisos! Nunca regales ALL PRIVILEGES.'
    },
    // Zona 1 (Bosque exterior): Lobo patrullando lejos del campamento seguro
    {
      id: 'wolf_1', kind: 'wolf', name: 'Lobo Salvaje', hostile: true, damage: 2,
      x: 10.5, y: 7.5, homeX: 10.5, homeY: 7.5, patrolRadius: 3.0, aggroRadius: 3.8, speed: 2.05, dirX: 0, dirY: 1, aiTimer: 1.2
    },
    {
      id: 'wolf_2', kind: 'wolf', name: 'Lobo Nocturno', hostile: true, damage: 2,
      x: 8.5, y: 12.5, homeX: 8.5, homeY: 12.5, patrolRadius: 2.8, aggroRadius: 3.6, speed: 2.0, dirX: -1, dirY: 0, aiTimer: 1.4
    },
    // Zona 2 (Cantera Hierro)
    {
      id: 'slime_1', kind: 'slime', name: 'Slime SQLi', hostile: true, damage: 2,
      x: 18.5, y: 7.5, homeX: 18.5, homeY: 7.5, patrolRadius: 3.2, aggroRadius: 3.9, speed: 1.85, dirX: 1, dirY: 0, aiTimer: 1.0
    },
    {
      id: 'boar_1', kind: 'boar', name: 'Jabalí DROP', hostile: true, damage: 2,
      x: 24.5, y: 7.5, homeX: 24.5, homeY: 7.5, patrolRadius: 3.0, aggroRadius: 3.7, speed: 2.15, dirX: 0, dirY: 1, aiTimer: 1.3
    },
    {
      id: 'wolf_3', kind: 'wolf', name: 'Lobo de Cantera', hostile: true, damage: 2,
      x: 19.5, y: 13.5, homeX: 19.5, homeY: 13.5, patrolRadius: 3.0, aggroRadius: 3.8, speed: 2.1, dirX: -1, dirY: 0, aiTimer: 1.1
    },
    // Zona 3 (Galería Dorada)
    {
      id: 'spider_1', kind: 'spider', name: "Araña Host '%'", hostile: true, damage: 3,
      x: 33.5, y: 4.5, homeX: 33.5, homeY: 4.5, patrolRadius: 3.5, aggroRadius: 4.2, speed: 2.4, dirX: 1, dirY: 0, aiTimer: 0.9
    },
    {
      id: 'spider_2', kind: 'spider', name: 'Araña REVOKE', hostile: true, damage: 3,
      x: 37.5, y: 10.5, homeX: 37.5, homeY: 10.5, patrolRadius: 3.4, aggroRadius: 4.2, speed: 2.35, dirX: 0, dirY: -1, aiTimer: 1.1
    },
    {
      id: 'boar_2', kind: 'boar', name: 'Jabalí de Oro', hostile: true, damage: 3,
      x: 32.5, y: 11.5, homeX: 32.5, homeY: 11.5, patrolRadius: 2.8, aggroRadius: 3.8, speed: 2.2, dirX: 1, dirY: 0, aiTimer: 1.2
    },
    // Zona 4 (Cámara de Diamante)
    {
      id: 'creeper_1', kind: 'creeper', name: 'Creeper DROP TABLE', hostile: true, damage: 4,
      x: 34.5, y: 21.5, homeX: 34.5, homeY: 21.5, patrolRadius: 4.2, aggroRadius: 4.8, speed: 2.25, dirX: -1, dirY: 0, aiTimer: 1.0
    },
    {
      id: 'creeper_2', kind: 'creeper', name: 'Creeper Anónimo', hostile: true, damage: 4,
      x: 22.5, y: 23.5, homeX: 22.5, homeY: 23.5, patrolRadius: 4.0, aggroRadius: 4.6, speed: 2.2, dirX: 1, dirY: 0, aiTimer: 1.3
    },
    {
      id: 'spider_3', kind: 'spider', name: 'Araña SQLi', hostile: true, damage: 3,
      x: 29.5, y: 20.5, homeX: 29.5, homeY: 20.5, patrolRadius: 3.5, aggroRadius: 4.3, speed: 2.45, dirX: 0, dirY: 1, aiTimer: 0.9
    },
    // Zona 5 (Bastión de Obsidiana)
    {
      id: 'guardian_1', kind: 'guardian', name: "Guardián root@'%'", hostile: true, damage: 4,
      x: 11.5, y: 22.5, homeX: 11.5, homeY: 22.5, patrolRadius: 3.6, aggroRadius: 4.8, speed: 2.35, dirX: 0, dirY: 1, aiTimer: 1.0
    },
    {
      id: 'guardian_2', kind: 'guardian', name: 'Guardián FILE_PRIV', hostile: true, damage: 4,
      x: 5.5, y: 21.5, homeX: 5.5, homeY: 21.5, patrolRadius: 3.2, aggroRadius: 4.6, speed: 2.3, dirX: 1, dirY: 0, aiTimer: 1.2
    },
    {
      id: 'creeper_3', kind: 'creeper', name: 'Creeper GRANT OPT', hostile: true, damage: 4,
      x: 9.5, y: 26.5, homeX: 9.5, homeY: 26.5, patrolRadius: 3.0, aggroRadius: 4.4, speed: 2.2, dirX: -1, dirY: 0, aiTimer: 1.1
    }
  ];
}

export class MineWorld {
  constructor(canvas, minimapCanvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimap = minimapCanvas;
    this.mctx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    this.callbacks = callbacks;

    this.textures = buildPixelTextures();
    const built = buildWorldGrid();
    this.grid = built.grid;
    this.torches = built.torches;

    this.oreMap = new Map();
    CHALLENGES.filter(c => !c.isGate).forEach(c => this.oreMap.set(`${c.tileX},${c.tileY}`, c));

    this.gateTileMap = new Map();
    MAP_GATES.forEach(g => {
      g.tiles.forEach(([gx, gy]) => this.gateTileMap.set(`${gx},${gy}`, g));
    });

    this.npcDba = { x: 4.5, y: 4.5, name: 'Maestro DBA' };
    this.campfire = { x: 3.5, y: 5.5 };

    this.player = {
      x: 4.5,
      y: 6.5,
      facing: 'right',
      speed: 4.45,
      hp: MAX_HP,
      invulnTimer: 0,
      lavaBurnTimer: 0,
      swingTimer: 0,
      walkPhase: 0,
      stepTimer: 0,
      healTimer: 0,
      name: 'Minero'
    };

    this.entities = createInitialEntities();
    this.apples = [
      { x: 7.5, y: 9.5, active: true, respawn: 0 },
      { x: 17.5, y: 4.5, active: true, respawn: 0 },
      { x: 24.5, y: 13.5, active: true, respawn: 0 },
      { x: 35.5, y: 8.5, active: true, respawn: 0 },
      { x: 26.5, y: 24.5, active: true, respawn: 0 },
      { x: 11.5, y: 25.5, active: true, respawn: 0 }
    ];

    this.particles = [];
    this.floatingTexts = [];
    this.keys = new Set();
    this.virtualDir = { x: 0, y: 0 };
    this.clickTarget = null;
    this.beaconChallengeId = null;

    this.minedIds = [];
    this.minedSet = new Set();
    this.pickaxeLevel = 1;
    this.teacherMode = false;
    this.paused = false;
    this.isDead = false;
    this.damageFlash = 0;
    this.lavaFlash = 0;
    this.shakeTimer = 0;
    this.time = 0;
    this.lastTipTime = 0;
    this.lastGateWarnTime = 0;

    this.camera = { x: 0, y: 0 };
    this._raf = null;
    this._lastTs = 0;

    this._bindInputs();
  }

  setPlayerName(name) {
    this.player.name = String(name || 'Minero').slice(0, 14);
  }

  syncProgress({ minedIds = [], pickaxeLevel = 1, teacherMode = false }) {
    this.minedIds = minedIds.map(Number);
    this.minedSet = new Set(this.minedIds);
    this.pickaxeLevel = pickaxeLevel;
    this.teacherMode = Boolean(teacherMode);
  }

  setPaused(val) {
    this.paused = Boolean(val);
    if (this.paused) {
      this.keys.clear();
      this.virtualDir = { x: 0, y: 0 };
      this.clickTarget = null;
    }
  }

  setBeacon(challengeId) {
    this.beaconChallengeId = challengeId ? Number(challengeId) : null;
  }

  teleportToChallenge(challengeId) {
    const c = CHALLENGES.find(ch => ch.id === Number(challengeId));
    if (!c) return;
    const dirs = [[0, 1], [0, -1], [-1, 0], [1, 0]];
    for (const [dx, dy] of dirs) {
      const nx = c.tileX + dx;
      const ny = c.tileY + dy;
      if (this._isTileWalkable(nx, ny, { ignoreLava: false })) {
        this.player.x = nx + 0.5;
        this.player.y = ny + 0.5;
        this.clickTarget = null;
        this.spawnBurst(this.player.x, this.player.y, '#38bdf8', 14);
        return;
      }
    }
  }

  respawnAtCamp() {
    this.player.x = 4.5;
    this.player.y = 6.5;
    this.player.hp = MAX_HP;
    this.player.invulnTimer = 2.0;
    this.player.lavaBurnTimer = 0;
    this.isDead = false;
    this.paused = false;
    this.clickTarget = null;
    this.spawnBurst(this.player.x, this.player.y, '#4ade80', 18);
    this.addFloatingText(this.player.x, this.player.y - 0.6, '❤️ Reaparecido', '#4ade80');
    this.callbacks.onHpChange?.(this.player.hp, MAX_HP);
  }

  healPlayer(amount, label = '+❤️') {
    const prev = this.player.hp;
    this.player.hp = Math.min(MAX_HP, this.player.hp + amount);
    if (this.player.hp > prev) {
      this.addFloatingText(this.player.x, this.player.y - 0.5, label, '#4ade80');
      this.callbacks.onHpChange?.(this.player.hp, MAX_HP);
    }
  }

  celebrateBlockMined(challenge, newlyOpenedGates = []) {
    const tier = getTierById(challenge.tier);
    this.player.swingTimer = 0.35;
    this.spawnBurst(challenge.tileX + 0.5, challenge.tileY + 0.5, tier.color, 26);
    this.addFloatingText(challenge.tileX + 0.5, challenge.tileY, `+${tier.xp} XP`, '#facc15');
    this.healPlayer(2, '+1 ❤️');
    for (const gate of newlyOpenedGates) {
      for (const [gx, gy] of gate.tiles) {
        this.spawnBurst(gx + 0.5, gy + 0.5, gate.color, 24);
      }
      const [gx, gy] = gate.tiles[0];
      this.addFloatingText(gx + 0.5, gy - 0.3, '🚪 ¡ABIERTA!', '#4ade80');
    }
    if (this.beaconChallengeId === challenge.id) this.beaconChallengeId = null;
  }

  spawnBurst(tx, ty, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 3.4;
      this.particles.push({
        x: tx * TILE_SIZE,
        y: ty * TILE_SIZE,
        vx: Math.cos(ang) * spd * 35,
        vy: Math.sin(ang) * spd * 35 - 20,
        size: 4 + Math.random() * 4,
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  addFloatingText(tx, ty, text, color = '#fff') {
    this.floatingTexts.push({
      x: tx * TILE_SIZE,
      y: ty * TILE_SIZE,
      text,
      color,
      life: 1.35,
      maxLife: 1.35
    });
  }

  start() {
    if (this._raf) return;
    this._lastTs = performance.now();
    const loop = (ts) => {
      const dt = Math.min(0.05, (ts - this._lastTs) / 1000);
      this._lastTs = ts;
      this._update(dt);
      this._render();
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
  }

  _bindInputs() {
    window.addEventListener('keydown', (e) => {
      if (this.paused || this.isDead) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;

      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
        this.keys.add(k);
        this.clickTarget = null;
      } else if (k === 'e' || k === ' ' || k === 'enter') {
        e.preventDefault();
        this.tryInteractNearest();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.virtualDir = { x: 0, y: 0 };
    });

    this.canvas.addEventListener('click', (e) => {
      if (this.paused || this.isDead) return;
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      const cx = (e.clientX - rect.left) * scaleX + this.camera.x;
      const cy = (e.clientY - rect.top) * scaleY + this.camera.y;
      const tx = Math.floor(cx / TILE_SIZE);
      const ty = Math.floor(cy / TILE_SIZE);

      // ¿Clic sobre un Bloque-Puerta cerrado? ¡Picarlo para abrir su ejercicio DCL y destruirlo!
      const clickedGate = this.gateTileMap.get(`${tx},${ty}`);
      if (clickedGate && !this.minedSet.has(clickedGate.challengeId)) {
        const gateChallenge = CHALLENGES.find(c => c.id === clickedGate.challengeId);
        if (gateChallenge) {
          const dist = Math.min(...clickedGate.tiles.map(([gx, gy]) => Math.hypot(this.player.x - (gx + 0.5), this.player.y - (gy + 0.5))));
          if (dist <= 2.35) {
            this._attemptMine(gateChallenge);
          } else {
            this.setBeacon(gateChallenge.id);
            this.clickTarget = { x: tx + 0.5, y: ty + 0.5, ore: gateChallenge };
            this.callbacks.onToast?.(`🧭 Acercándote al Bloque Puerta ${clickedGate.code} para destruirlo...`, 'info');
          }
          return;
        }
      }

      // ¿Clic sobre el Aldeano DBA?
      if (Math.hypot(tx + 0.5 - this.npcDba.x, ty + 0.5 - this.npcDba.y) < 1.1) {
        if (Math.hypot(this.player.x - this.npcDba.x, this.player.y - this.npcDba.y) < 2.6) {
          this.callbacks.onTalkDba?.();
        } else {
          this.clickTarget = { x: this.npcDba.x, y: this.npcDba.y + 1, action: 'dba' };
        }
        return;
      }

      // ¿Clic sobre una mena?
      const ore = this.oreMap.get(`${tx},${ty}`);
      if (ore) {
        const dist = Math.hypot(this.player.x - (ore.tileX + 0.5), this.player.y - (ore.tileY + 0.5));
        if (dist <= 2.2) {
          this._attemptMine(ore);
        } else {
          this.setBeacon(ore.id);
          this.clickTarget = { x: ore.tileX + 0.5, y: ore.tileY + 0.5, ore };
          this.callbacks.onToast?.(`🧭 Caminando hacia ${ore.code} · ${ore.title}...`, 'info');
        }
        return;
      }

      if (tx >= 1 && tx < MAP_W - 1 && ty >= 1 && ty < MAP_H - 1) {
        this.clickTarget = { x: cx / TILE_SIZE, y: cy / TILE_SIZE };
      }
    });
  }

  setVirtualDirection(dx, dy) {
    this.virtualDir = { x: dx, y: dy };
    if (dx !== 0 || dy !== 0) this.clickTarget = null;
  }

  getNearestInteractable() {
    let best = null;
    let bestDist = 1.95;
    for (const c of CHALLENGES) {
      if (c.isGate) continue;
      const d = Math.hypot(this.player.x - (c.tileX + 0.5), this.player.y - (c.tileY + 0.5));
      if (d < bestDist) {
        bestDist = d;
        best = { kind: 'ore', challenge: c, dist: d };
      }
    }
    const dbaDist = Math.hypot(this.player.x - this.npcDba.x, this.player.y - this.npcDba.y);
    if (dbaDist < bestDist) {
      bestDist = dbaDist;
      best = { kind: 'dba', dist: dbaDist };
    }
    // Comprobar bloques-puerta sin destruir cercanos
    for (const gate of MAP_GATES) {
      if (this.minedSet.has(gate.challengeId)) continue;
      const gateChallenge = CHALLENGES.find(c => c.id === gate.challengeId);
      if (!gateChallenge) continue;
      for (const [gx, gy] of gate.tiles) {
        const d = Math.hypot(this.player.x - (gx + 0.5), this.player.y - (gy + 0.5));
        if (d < bestDist) {
          bestDist = d;
          best = { kind: 'gate', gate, challenge: gateChallenge, dist: d };
        }
      }
    }
    return best;
  }

  tryInteractNearest() {
    const target = this.getNearestInteractable();
    if (!target) {
      this.callbacks.onToast?.('⛏️ Acércate a un bloque de mineral, a un Bloque Puerta o al Maestro DBA y pulsa E / clic.', 'info');
      return;
    }
    if (target.kind === 'dba') {
      this.callbacks.onTalkDba?.();
    } else if (target.kind === 'gate') {
      this._attemptMine(target.challenge);
    } else if (target.kind === 'ore') {
      this._attemptMine(target.challenge);
    }
  }

  _attemptMine(challenge) {
    const tier = getTierById(challenge.tier);
    this.player.swingTimer = 0.25;
    this.callbacks.onPickaxeHit?.();
    // Los bloques-puerta SIEMPRE se pueden intentar destruir al llegar hasta ellos (sin bloqueo de pico)
    if (!challenge.isGate && !this.teacherMode && this.pickaxeLevel < tier.pickaxeRequired && !this.minedSet.has(challenge.id)) {
      this.spawnBurst(challenge.tileX + 0.5, challenge.tileY + 0.5, '#ef4444', 8);
      this.callbacks.onToast?.(`🔒 Bloque de ${tier.name} demasiado duro. Necesitas ${tier.pickaxeName}: ${tier.unlockHint}`, 'warning');
      return;
    }
    this.callbacks.onOpenChallenge?.(challenge);
  }

  _isTileWalkable(tx, ty, { forMob = false } = {}) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return false;
    const t = this.grid[ty][tx];
    if (SOLID_TILES.has(t)) return false;
    // Los enemigos esquivan la lava para no quedarse atascados, el jugador SÍ puede pisarla y quemarse
    if (forMob && t === T_LAVA) return false;
    // Compuertas cerradas bloquean físicamente el paso
    const gate = this.gateTileMap.get(`${tx},${ty}`);
    if (gate && !isGateOpen(gate, this.minedIds, this.teacherMode)) return false;
    // Las menas no picadas son bloques sólidos
    const ore = this.oreMap.get(`${tx},${ty}`);
    if (ore && !this.minedSet.has(ore.id)) return false;
    return true;
  }

  _canStandAt(x, y, radius = 0.28, opts = {}) {
    const pts = [
      [x - radius, y - radius],
      [x + radius, y - radius],
      [x - radius, y + radius],
      [x + radius, y + radius]
    ];
    return pts.every(([px, py]) => this._isTileWalkable(Math.floor(px), Math.floor(py), opts));
  }

  _checkBumpedLockedGate(x, y, radius = 0.34) {
    const pts = [[x - radius, y], [x + radius, y], [x, y - radius], [x, y + radius]];
    for (const [px, py] of pts) {
      const gate = this.gateTileMap.get(`${Math.floor(px)},${Math.floor(py)}`);
      if (gate && !isGateOpen(gate, this.minedIds, this.teacherMode)) return gate;
    }
    return null;
  }

  _isInSafeCamp(x, y) {
    return x <= 6.8 && y <= 7.2;
  }

  _isOnLava(x, y) {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return false;
    return this.grid[ty][tx] === T_LAVA;
  }

  _update(dt) {
    this.time += dt;
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);
    if (this.lavaFlash > 0) this.lavaFlash = Math.max(0, this.lavaFlash - dt * 2.0);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.gravity ?? 120) * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.y -= 26 * dt;
      f.life -= dt;
      if (f.life <= 0) this.floatingTexts.splice(i, 1);
    }

    if (this.paused || this.isDead) {
      this._updateCamera();
      return;
    }

    if (this.player.invulnTimer > 0) this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    if (this.player.swingTimer > 0) this.player.swingTimer = Math.max(0, this.player.swingTimer - dt);

    const onLava = this._isOnLava(this.player.x, this.player.y);

    // Movimiento jugador
    let mx = this.virtualDir.x;
    let my = this.virtualDir.y;
    if (this.keys.has('w') || this.keys.has('arrowup')) my -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) my += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;

    if (mx === 0 && my === 0 && this.clickTarget) {
      const dx = this.clickTarget.x - this.player.x;
      const dy = this.clickTarget.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (this.clickTarget.ore && dist <= 1.45) {
        const ore = this.clickTarget.ore;
        this.clickTarget = null;
        this._attemptMine(ore);
      } else if (this.clickTarget.action === 'dba' && dist <= 1.5) {
        this.clickTarget = null;
        this.callbacks.onTalkDba?.();
      } else if (dist < 0.18) {
        this.clickTarget = null;
      } else {
        mx = dx / dist;
        my = dy / dist;
      }
    }

    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
      if (Math.abs(mx) >= Math.abs(my)) this.player.facing = mx > 0 ? 'right' : 'left';
      else this.player.facing = my > 0 ? 'down' : 'up';

      const curSpeed = onLava ? this.player.speed * 0.55 : this.player.speed;
      const stepX = mx * curSpeed * dt;
      const stepY = my * curSpeed * dt;
      let moved = false;

      if (this._canStandAt(this.player.x + stepX, this.player.y)) {
        this.player.x += stepX;
        moved = true;
      } else {
        const g = this._checkBumpedLockedGate(this.player.x + stepX, this.player.y);
        if (g && this.time - this.lastGateWarnTime > 2.4) {
          this.lastGateWarnTime = this.time;
          this.callbacks.onToast?.(`🚪 Bloque Puerta ${g.code} (${g.name}) cierra el paso — Pulsa E o haz clic en el bloque para destruirlo con un ejercicio DCL.`, 'warning');
        }
      }

      if (this._canStandAt(this.player.x, this.player.y + stepY)) {
        this.player.y += stepY;
        moved = true;
      } else {
        const g = this._checkBumpedLockedGate(this.player.x, this.player.y + stepY);
        if (g && this.time - this.lastGateWarnTime > 2.4) {
          this.lastGateWarnTime = this.time;
          this.callbacks.onToast?.(`🚪 Bloque Puerta ${g.code} (${g.name}) cierra el paso — Pulsa E o haz clic en el bloque para destruirlo con un ejercicio DCL.`, 'warning');
        }
      }

      if (!moved && this.clickTarget) this.clickTarget = null;

      this.player.walkPhase += dt * 11;
      this.player.stepTimer -= dt;
      if (this.player.stepTimer <= 0 && moved) {
        this.player.stepTimer = 0.28;
        this.callbacks.onStep?.();
      }
    }

    // ¡LAVA ARDIENTE! Quema y quita vida mientras el jugador la pisa
    if (onLava) {
      if (Math.random() < 0.45) {
        this.particles.push({
          x: (this.player.x + (Math.random() - 0.5) * 0.5) * TILE_SIZE,
          y: (this.player.y + 0.1) * TILE_SIZE,
          vx: (Math.random() - 0.5) * 24,
          vy: -45 - Math.random() * 45,
          gravity: -20,
          size: 4 + Math.random() * 3,
          color: Math.random() < 0.5 ? '#f97316' : '#facc15',
          life: 0.45,
          maxLife: 0.45
        });
      }
      this.player.lavaBurnTimer -= dt;
      if (this.player.lavaBurnTimer <= 0) {
        this.player.lavaBurnTimer = 0.85;
        this._burnPlayerInLava();
      }
    } else {
      this.player.lavaBurnTimer = 0.12; // Pequeño margen antes del primer quemazo al rozar
    }

    // Curación en la hoguera
    const campDist = Math.hypot(this.player.x - this.campfire.x, this.player.y - this.campfire.y);
    if (campDist < 2.0 && this.player.hp < MAX_HP) {
      this.player.healTimer += dt;
      if (this.player.healTimer >= 0.65) {
        this.player.healTimer = 0;
        this.healPlayer(2, '+1 ❤️ Hoguera');
        this.callbacks.onHeal?.();
      }
    } else {
      this.player.healTimer = 0;
    }

    // Manzanas curativas
    for (const a of this.apples) {
      if (!a.active) {
        a.respawn -= dt;
        if (a.respawn <= 0) a.active = true;
      } else if (Math.hypot(this.player.x - a.x, this.player.y - a.y) < 0.72) {
        if (this.player.hp < MAX_HP) {
          a.active = false;
          a.respawn = 24;
          this.healPlayer(4, '🍎 +2 ❤️');
          this.callbacks.onHeal?.();
          this.spawnBurst(a.x, a.y, '#ef4444', 10);
        }
      }
    }

    this._updateEntities(dt);
    this._updateBiomeAndPrompt();
    this._updateCamera();
  }

  _burnPlayerInLava() {
    this.player.hp = Math.max(0, this.player.hp - 2); // -1 corazón por quemadura
    this.lavaFlash = 1.0;
    this.shakeTimer = 0.18;
    this.spawnBurst(this.player.x, this.player.y, '#f97316', 12);
    this.addFloatingText(this.player.x, this.player.y - 0.55, '🔥 -1 ❤️ ¡Lava!', '#fb923c');
    const lavaSource = { name: 'La lava ardiente', kind: 'lava', damage: 2 };
    this.callbacks.onDamage?.(lavaSource, this.player.hp, MAX_HP);

    if (this.player.hp <= 0) {
      this.isDead = true;
      this.paused = true;
      this.callbacks.onPlayerDeath?.(lavaSource);
    }
  }

  _updateEntities(dt) {
    const playerSafe = this._isInSafeCamp(this.player.x, this.player.y);

    for (const e of this.entities) {
      const distPlayer = Math.hypot(this.player.x - e.x, this.player.y - e.y);

      if (e.hostile) {
        e.aggro = !playerSafe && distPlayer < e.aggroRadius;
        if (e.aggro) {
          const dx = this.player.x - e.x;
          const dy = this.player.y - e.y;
          const len = Math.hypot(dx, dy) || 1;
          e.dirX = dx / len;
          e.dirY = dy / len;
        } else {
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            e.aiTimer = 1.0 + Math.random() * 1.8;
            const distHome = Math.hypot(e.homeX - e.x, e.homeY - e.y);
            if (distHome > e.patrolRadius) {
              e.dirX = (e.homeX - e.x) / distHome;
              e.dirY = (e.homeY - e.y) / distHome;
            } else {
              const ang = Math.random() * Math.PI * 2;
              e.dirX = Math.cos(ang);
              e.dirY = Math.sin(ang);
            }
          }
        }

        const spd = e.aggro ? e.speed : e.speed * 0.55;
        const nx = e.x + e.dirX * spd * dt;
        const ny = e.y + e.dirY * spd * dt;

        if (!this._isInSafeCamp(nx, e.y) && this._canStandAt(nx, e.y, 0.25, { forMob: true })) e.x = nx;
        else e.dirX = -e.dirX;
        if (!this._isInSafeCamp(e.x, ny) && this._canStandAt(e.x, ny, 0.25, { forMob: true })) e.y = ny;
        else e.dirY = -e.dirY;

        if (distPlayer < 0.68 && this.player.invulnTimer <= 0) {
          this._damagePlayer(e);
        }
      } else {
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          e.aiTimer = 1.6 + Math.random() * 2.2;
          const distHome = Math.hypot(e.homeX - e.x, e.homeY - e.y);
          if (distHome > 2.2) {
            e.dirX = (e.homeX - e.x) / distHome;
            e.dirY = (e.homeY - e.y) / distHome;
          } else if (Math.random() < 0.35) {
            e.dirX = 0;
            e.dirY = 0;
          } else {
            const ang = Math.random() * Math.PI * 2;
            e.dirX = Math.cos(ang);
            e.dirY = Math.sin(ang);
          }
        }
        const nx = e.x + e.dirX * e.speed * dt;
        const ny = e.y + e.dirY * e.speed * dt;
        if (this._canStandAt(nx, e.y, 0.24, { forMob: true }) && nx < 9.5 && ny < 11) e.x = nx;
        else e.dirX = -e.dirX;
        if (this._canStandAt(e.x, ny, 0.24, { forMob: true }) && nx < 9.5 && ny < 11) e.y = ny;
        else e.dirY = -e.dirY;

        if (distPlayer < 0.72 && this.time - this.lastTipTime > 5.0) {
          this.lastTipTime = this.time;
          this.callbacks.onToast?.(e.tip, 'info');
        }
      }
    }
  }

  _damagePlayer(mob) {
    this.player.hp = Math.max(0, this.player.hp - mob.damage);
    this.player.invulnTimer = 1.75;
    this.damageFlash = 1.0;
    this.shakeTimer = 0.28;

    const dx = this.player.x - mob.x;
    const dy = this.player.y - mob.y;
    const len = Math.hypot(dx, dy) || 1;
    const kx = this.player.x + (dx / len) * 0.7;
    const ky = this.player.y + (dy / len) * 0.7;
    if (this._canStandAt(kx, this.player.y)) this.player.x = kx;
    if (this._canStandAt(this.player.x, ky)) this.player.y = ky;

    const heartsLost = (mob.damage / 2).toFixed(mob.damage % 2 ? 1 : 0);
    this.spawnBurst(this.player.x, this.player.y, '#ef4444', 14);
    this.addFloatingText(this.player.x, this.player.y - 0.5, `-${heartsLost} ❤️`, '#f87171');
    this.callbacks.onDamage?.(mob, this.player.hp, MAX_HP);

    if (this.player.hp <= 0) {
      this.isDead = true;
      this.paused = true;
      this.callbacks.onPlayerDeath?.(mob);
    }
  }

  _updateBiomeAndPrompt() {
    const px = Math.floor(this.player.x);
    const py = Math.floor(this.player.y);
    let biome = 'Bosque de Inicio (Carbón)';
    if (this._isInSafeCamp(this.player.x, this.player.y)) biome = 'Campamento Seguro (Hoguera)';
    else if (py <= 16 && px >= 29) biome = 'Galería Dorada (Oro)';
    else if (py <= 16 && px >= 15) biome = 'Cantera de Piedra (Hierro)';
    else if (py >= 18 && px >= 17) biome = 'Cámara de Diamante';
    else if (py >= 26 && px <= 5) biome = 'Altar del Jefe Final (Obsidiana)';
    else if (py >= 18 && px <= 15) biome = 'Bastión de Obsidiana';

    const nearest = this.getNearestInteractable();
    let promptText = '';
    if (nearest?.kind === 'dba') {
      promptText = '💬 [E / Clic] Hablar con Maestro DBA (Chuleta MariaDB DCL)';
    } else if (nearest?.kind === 'gate') {
      const g = nearest.gate;
      const xp = getChallengeXp(nearest.challenge);
      promptText = `⛏️ [E / Clic] Destruir Bloque Puerta ${g.code} · ${g.name} (+${xp} XP)`;
    } else if (nearest?.kind === 'ore') {
      const c = nearest.challenge;
      const tier = getTierById(c.tier);
      const xp = getChallengeXp(c);
      const mined = this.minedSet.has(c.id);
      const locked = !this.teacherMode && this.pickaxeLevel < tier.pickaxeRequired && !mined;
      promptText = locked
        ? `🔒 ${c.code} · ${c.title} (${tier.name}) — Requiere ${tier.pickaxeName}`
        : `⛏️ [E / Clic] ${mined ? 'Re-practicar' : 'Picar'} ${c.code} · ${c.title} (${tier.name} · +${xp} XP)`;
    }
    this.callbacks.onHudTick?.({ biome, promptText, hp: this.player.hp });
  }

  _updateCamera() {
    const vw = this.canvas.width;
    const vh = this.canvas.height;
    const worldPxW = MAP_W * TILE_SIZE;
    const worldPxH = MAP_H * TILE_SIZE;

    const targetX = this.player.x * TILE_SIZE - vw / 2;
    const targetY = this.player.y * TILE_SIZE - vh / 2;

    const clampedX = Math.max(0, Math.min(Math.max(0, worldPxW - vw), targetX));
    const clampedY = Math.max(0, Math.min(Math.max(0, worldPxH - vh), targetY));

    this.camera.x += (clampedX - this.camera.x) * 0.16;
    this.camera.y += (clampedY - this.camera.y) * 0.16;
  }

  _render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    let sx = -Math.round(this.camera.x);
    let sy = -Math.round(this.camera.y);
    if (this.shakeTimer > 0) {
      sx += Math.round((Math.random() - 0.5) * 8);
      sy += Math.round((Math.random() - 0.5) * 8);
    }
    ctx.translate(sx, sy);

    const startX = Math.max(0, Math.floor(this.camera.x / TILE_SIZE) - 1);
    const endX = Math.min(MAP_W - 1, Math.ceil((this.camera.x + w) / TILE_SIZE) + 1);
    const startY = Math.max(0, Math.floor(this.camera.y / TILE_SIZE) - 1);
    const endY = Math.min(MAP_H - 1, Math.ceil((this.camera.y + h) / TILE_SIZE) + 1);

    // 1) Suelos, muros y lava burbujeante
    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        const tile = this.grid[y][x];
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;
        const tex = this.textures[tile === T_CAMPFIRE ? T_GRASS : tile] || this.textures[T_GRASS];
        ctx.drawImage(tex, px, py, TILE_SIZE, TILE_SIZE);

        if (tile === T_LAVA) {
          const glow = 0.16 + Math.sin(this.time * 4.5 + x * 0.9 + y) * 0.12;
          ctx.fillStyle = `rgba(251, 146, 60, ${glow})`;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          // Burbuja brillante animada en la lava
          const bub = Math.sin(this.time * 5 + x * 3 + y * 2);
          if (bub > 0.65) {
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(px + 10 + ((x * 7) % 18), py + 10 + ((y * 11) % 18), 6, 6);
          }
        }
        if (tile === T_CAMPFIRE) this._drawCampfire(ctx, px, py);
      }
    }

    // Zona segura del campamento
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.25)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.strokeRect(TILE_SIZE, TILE_SIZE, 5.8 * TILE_SIZE, 6.2 * TILE_SIZE);
    ctx.setLineDash([]);

    // 2) Compuertas físicas (bloqueadas con barrotes + candado, o arco abierto)
    this._drawGates(ctx);

    // 3) Antorchas
    for (const [tx, ty] of this.torches) {
      if (tx < startX || tx > endX || ty < startY || ty > endY) continue;
      this._drawTorch(ctx, tx * TILE_SIZE, ty * TILE_SIZE);
    }

    // 4) 75 Bloques de mineral (los 5 bloques-puerta se dibujan en _drawGates)
    const nearest = this.getNearestInteractable();
    for (const c of CHALLENGES) {
      if (c.isGate) continue;
      if (c.tileX < startX - 1 || c.tileX > endX + 1 || c.tileY < startY - 1 || c.tileY > endY + 1) continue;
      const px = c.tileX * TILE_SIZE;
      const py = c.tileY * TILE_SIZE;
      const tier = getTierById(c.tier);
      const mined = this.minedSet.has(c.id);
      const locked = !this.teacherMode && this.pickaxeLevel < tier.pickaxeRequired && !mined;
      const isHighlight = nearest?.kind === 'ore' && nearest.challenge.id === c.id;
      const isBeacon = this.beaconChallengeId === c.id;

      if (mined) {
        ctx.fillStyle = 'rgba(34, 197, 94, 0.2)';
        ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.7)';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 5, py + 5, TILE_SIZE - 10, TILE_SIZE - 10);
        ctx.fillStyle = '#4ade80';
        ctx.font = 'bold 14px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('✓', px + TILE_SIZE / 2, py + TILE_SIZE / 2 + 5);
      } else {
        const oreTex = this.textures[`ore_${tier.key}`];
        ctx.drawImage(oreTex, px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);

        if (c.tier >= 3 && !locked) {
          const pulse = 0.2 + Math.abs(Math.sin(this.time * 3 + c.id)) * 0.35;
          ctx.strokeStyle = tier.color;
          ctx.globalAlpha = pulse;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          ctx.globalAlpha = 1;
        }

        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(px + 4, py + TILE_SIZE - 16, TILE_SIZE - 8, 13);
        ctx.fillStyle = locked ? '#94a3b8' : tier.accent;
        ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(locked ? `🔒${c.code}` : c.code, px + TILE_SIZE / 2, py + TILE_SIZE - 6);
      }

      if (isHighlight) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
      }

      if (isBeacon && !mined) {
        const bounce = Math.sin(this.time * 6) * 5;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('▼', px + TILE_SIZE / 2, py - 6 + bounce);
      }
    }

    // 5) Manzanas curativas
    for (const a of this.apples) {
      if (!a.active) continue;
      const bob = Math.sin(this.time * 4 + a.x) * 3;
      const ax = a.x * TILE_SIZE;
      const ay = a.y * TILE_SIZE + bob;
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ax - 7, ay - 5, 14, 12);
      ctx.fillStyle = '#f87171';
      ctx.fillRect(ax - 5, ay - 3, 4, 4);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ax, ay - 9, 5, 4);
    }

    // 6) Aldeano DBA + Criaturas + Jugador
    this._drawDbaNpc(ctx);
    for (const e of this.entities) this._drawEntity(ctx, e);
    this._drawPlayer(ctx);

    // 7) Partículas y textos flotantes
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    for (const f of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    if (this.damageFlash > 0) {
      ctx.fillStyle = `rgba(220, 38, 38, ${this.damageFlash * 0.38})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.lavaFlash > 0) {
      ctx.fillStyle = `rgba(249, 115, 22, ${this.lavaFlash * 0.36})`;
      ctx.fillRect(0, 0, w, h);
    }

    this._drawBeaconPointer(ctx, w, h);
    this._renderMinimap();
  }

  _drawGates(ctx) {
    const nearest = this.getNearestInteractable();
    for (const gate of MAP_GATES) {
      const destroyed = this.minedSet.has(gate.challengeId);
      const passable = isGateOpen(gate, this.minedIds, this.teacherMode);
      const isHighlight = nearest?.kind === 'gate' && nearest.gate.id === gate.id;
      const isBeacon = this.beaconChallengeId === gate.challengeId;

      for (const [gx, gy] of gate.tiles) {
        const px = gx * TILE_SIZE;
        const py = gy * TILE_SIZE;
        if (destroyed) {
          // Umbral destruido y abierto permanentemente
          ctx.strokeStyle = 'rgba(74, 222, 128, 0.38)';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        } else {
          // Bloque sólido destructible con sello rúnico estilo Minecraft (en Modo Profesor es semitransparente para poder cruzarlo)
          ctx.save();
          if (passable && !destroyed) ctx.globalAlpha = 0.55;
          ctx.drawImage(this.textures[T_WALL], px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);

          // Marco reforzado y grietas brillantes del material
          const pulse = 0.35 + Math.abs(Math.sin(this.time * 3.5)) * 0.35;
          ctx.fillStyle = gate.color;
          ctx.globalAlpha = (passable && !destroyed ? 0.25 : pulse * 0.45);
          ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
          ctx.globalAlpha = passable && !destroyed ? 0.65 : 1;

          // Sello en X (bloque sellado listo para picar)
          ctx.strokeStyle = gate.color;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          ctx.beginPath();
          ctx.moveTo(px + 8, py + 8);
          ctx.lineTo(px + TILE_SIZE - 8, py + TILE_SIZE - 8);
          ctx.moveTo(px + TILE_SIZE - 8, py + 8);
          ctx.lineTo(px + 8, py + TILE_SIZE - 8);
          ctx.stroke();

          if (isHighlight) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.strokeRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
          }
          ctx.restore();
        }
      }

      // Etiqueta centrada sobre el bloque-puerta sin destruir
      if (!destroyed) {
        const cx = gate.tiles.reduce((s, t) => s + t[0] + 0.5, 0) / gate.tiles.length * TILE_SIZE;
        const cy = gate.tiles.reduce((s, t) => s + t[1] + 0.5, 0) / gate.tiles.length * TILE_SIZE;
        const label = `⛏️ ${gate.code}`;
        ctx.fillStyle = 'rgba(9, 13, 20, 0.94)';
        ctx.fillRect(cx - 28, cy - 11, 56, 22);
        ctx.strokeStyle = isHighlight ? '#ffffff' : gate.color;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(cx - 28, cy - 11, 56, 22);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, cx, cy + 4);

        if (isBeacon) {
          const bounce = Math.sin(this.time * 6) * 5;
          ctx.fillStyle = '#facc15';
          ctx.font = 'bold 16px sans-serif';
          ctx.fillText('▼', cx, cy - 18 + bounce);
        }
      }
    }
  }

  _drawCampfire(ctx, px, py) {
    ctx.fillStyle = '#5c3c22';
    ctx.fillRect(px + 8, py + 24, 28, 7);
    ctx.fillRect(px + 12, py + 18, 20, 14);
    const f = Math.sin(this.time * 10) * 3;
    const grad = ctx.createRadialGradient(px + 22, py + 22, 4, px + 22, py + 22, 54);
    grad.addColorStop(0, 'rgba(251, 146, 60, 0.35)');
    grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - 36, py - 36, 116, 116);

    ctx.fillStyle = '#f97316';
    ctx.fillRect(px + 14, py + 12 - f * 0.4, 16, 14);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(px + 17, py + 15 + f * 0.3, 10, 10);
  }

  _drawTorch(ctx, px, py) {
    const cx = px + TILE_SIZE / 2;
    const cy = py + TILE_SIZE / 2;
    const r = 38 + Math.sin(this.time * 8 + px) * 4;
    const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, r);
    grad.addColorStop(0, 'rgba(250, 204, 21, 0.28)');
    grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    ctx.fillStyle = '#78350f';
    ctx.fillRect(cx - 2, cy - 2, 4, 12);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(cx - 3, cy - 7, 6, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(cx - 2, cy - 6, 4, 4);
  }

  _drawDbaNpc(ctx) {
    const x = this.npcDba.x * TILE_SIZE;
    const y = this.npcDba.y * TILE_SIZE + Math.sin(this.time * 2.5) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - 11, y + 10, 22, 6);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(x - 10, y - 4, 20, 16);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x - 6, y - 4, 12, 14);
    ctx.fillStyle = '#d4a373';
    ctx.fillRect(x - 8, y - 18, 16, 14);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(x - 9, y - 21, 18, 5);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 5, y - 13, 3, 3);
    ctx.fillRect(x + 2, y - 13, 3, 3);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(x - 36, y - 35, 72, 13);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Maestro DBA', x, y - 25);
  }

  _drawEntity(ctx, e) {
    const x = e.x * TILE_SIZE;
    const bob = e.kind === 'slime' ? Math.abs(Math.sin(this.time * 6 + e.x)) * 6 : Math.sin(this.time * 6 + e.x) * 2;
    const y = e.y * TILE_SIZE - bob;

    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - 11, e.y * TILE_SIZE + 9, 22, 6);

    if (e.kind === 'sheep') {
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(x - 12, y - 8, 24, 16);
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(x - 10, y - 6, 20, 12);
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(x + 6, y - 6, 8, 10);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(x + 10, y - 4, 2, 2);
    } else if (e.kind === 'pig') {
      ctx.fillStyle = '#f9a8d4'; ctx.fillRect(x - 11, y - 7, 22, 14);
      ctx.fillStyle = '#f472b6'; ctx.fillRect(x + 6, y - 3, 7, 7);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(x + 8, y - 4, 2, 2);
    } else if (e.kind === 'wolf') {
      ctx.fillStyle = '#64748b'; ctx.fillRect(x - 13, y - 7, 26, 14);
      ctx.fillStyle = '#475569'; ctx.fillRect(x + 4, y - 11, 11, 11);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(x + 3, y - 5, 3, 10);
      ctx.fillStyle = e.aggro ? '#ef4444' : '#f8fafc'; ctx.fillRect(x + 10, y - 8, 3, 3);
    } else if (e.kind === 'slime') {
      ctx.fillStyle = 'rgba(34, 197, 94, 0.85)'; ctx.fillRect(x - 12, y - 12, 24, 22);
      ctx.fillStyle = '#15803d'; ctx.fillRect(x - 8, y - 8, 16, 14);
      ctx.fillStyle = '#052e16'; ctx.fillRect(x - 6, y - 5, 4, 4); ctx.fillRect(x + 2, y - 5, 4, 4); ctx.fillRect(x - 2, y + 1, 4, 3);
    } else if (e.kind === 'boar') {
      ctx.fillStyle = '#78350f'; ctx.fillRect(x - 13, y - 8, 26, 16);
      ctx.fillStyle = '#92400e'; ctx.fillRect(x - 11, y - 6, 18, 10);
      ctx.fillStyle = '#fef3c7'; ctx.fillRect(x + 11, y + 1, 4, 3);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(x + 7, y - 5, 3, 3);
    } else if (e.kind === 'spider') {
      ctx.fillStyle = '#1e1b2e'; ctx.fillRect(x - 10, y - 7, 20, 14);
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(x - 10, y + i * 4); ctx.lineTo(x - 17, y + i * 7);
        ctx.moveTo(x + 10, y + i * 4); ctx.lineTo(x + 17, y + i * 7);
        ctx.stroke();
      }
      ctx.fillStyle = '#ef4444'; ctx.fillRect(x - 5, y - 3, 3, 3); ctx.fillRect(x + 2, y - 3, 3, 3);
    } else if (e.kind === 'creeper') {
      const flash = e.aggro && Math.sin(this.time * 18) > 0.3;
      ctx.fillStyle = flash ? '#f8fafc' : '#22c55e'; ctx.fillRect(x - 9, y - 18, 18, 28);
      ctx.fillStyle = flash ? '#e2e8f0' : '#16a34a'; ctx.fillRect(x - 7, y - 16, 14, 12);
      ctx.fillStyle = '#052e16';
      ctx.fillRect(x - 6, y - 14, 4, 4); ctx.fillRect(x + 2, y - 14, 4, 4);
      ctx.fillRect(x - 2, y - 10, 4, 4); ctx.fillRect(x - 4, y - 8, 2, 4); ctx.fillRect(x + 2, y - 8, 2, 4);
    } else if (e.kind === 'guardian') {
      ctx.fillStyle = '#0f0a1e'; ctx.fillRect(x - 9, y - 22, 18, 32);
      ctx.fillStyle = '#1e1038'; ctx.fillRect(x - 7, y - 20, 14, 12);
      ctx.fillStyle = '#e879f9'; ctx.fillRect(x - 5, y - 15, 4, 2); ctx.fillRect(x + 1, y - 15, 4, 2);
    }

    if (e.hostile && Math.hypot(this.player.x - e.x, this.player.y - e.y) < 5.5) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(x - 38, y - 34, 76, 12);
      ctx.fillStyle = e.aggro ? '#fca5a5' : '#fde047';
      ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(e.name.slice(0, 14), x, y - 25);
    }
  }

  _drawPlayer(ctx) {
    const p = this.player;
    const x = p.x * TILE_SIZE;
    const bob = Math.abs(Math.sin(p.walkPhase)) * 2.5;
    const y = p.y * TILE_SIZE - bob;

    if (p.invulnTimer > 0 && Math.floor(this.time * 16) % 2 === 0) ctx.globalAlpha = 0.45;

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(x - 11, p.y * TILE_SIZE + 10, 22, 6);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(x - 8, y + 4, 7, 9); ctx.fillRect(x + 1, y + 4, 7, 9);
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(x - 10, y - 8, 20, 13);
    ctx.fillStyle = '#f1c27d';
    ctx.fillRect(x - 8, y - 22, 16, 14);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - 9, y - 24, 18, 6);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x - 2, y - 23, 4, 4);
    ctx.fillStyle = '#0f172a';
    const eyeOff = p.facing === 'left' ? -2 : p.facing === 'right' ? 2 : 0;
    ctx.fillRect(x - 5 + eyeOff, y - 16, 3, 3);
    ctx.fillRect(x + 2 + eyeOff, y - 16, 3, 3);

    const pick = PICKAXES[this.pickaxeLevel - 1] || PICKAXES[0];
    const swing = p.swingTimer > 0 ? Math.sin(p.swingTimer * 28) * 1.1 : 0;
    const side = p.facing === 'left' ? -1 : 1;
    ctx.save();
    ctx.translate(x + side * 11, y - 2);
    ctx.rotate(side * (0.4 + swing));
    ctx.fillStyle = '#78350f'; ctx.fillRect(-1.5, -12, 3, 16);
    ctx.fillStyle = pick.color;
    ctx.fillRect(-7, -14, 14, 4);
    ctx.fillRect(-9, -11, 3, 3);
    ctx.fillRect(6, -11, 3, 3);
    ctx.restore();

    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    const tagW = Math.max(46, p.name.length * 6.5 + 12);
    ctx.fillRect(x - tagW / 2, y - 38, tagW, 13);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(p.name, x, y - 28);
  }

  _drawBeaconPointer(ctx, w, h) {
    if (!this.beaconChallengeId) return;
    const c = CHALLENGES.find(ch => ch.id === this.beaconChallengeId);
    if (!c || this.minedSet.has(c.id)) return;
    const sx = (c.tileX + 0.5) * TILE_SIZE - this.camera.x;
    const sy = (c.tileY + 0.5) * TILE_SIZE - this.camera.y;
    if (sx >= 24 && sx <= w - 24 && sy >= 24 && sy <= h - 24) return;

    const cx = w / 2;
    const cy = h / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const px = Math.max(30, Math.min(w - 30, cx + Math.cos(ang) * (w * 0.44)));
    const py = Math.max(30, Math.min(h - 30, cy + Math.sin(ang) * (h * 0.44)));

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(12, 0); ctx.lineTo(-8, -7); ctx.lineTo(-4, 0); ctx.lineTo(-8, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _renderMinimap() {
    if (!this.mctx || !this.minimap) return;
    const mc = this.mctx;
    const mw = this.minimap.width;
    const mh = this.minimap.height;
    const sx = mw / MAP_W;
    const sy = mh / MAP_H;

    mc.clearRect(0, 0, mw, mh);

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const t = this.grid[y][x];
        if (t === T_BEDROCK) mc.fillStyle = '#0f172a';
        else if (t === T_WALL) mc.fillStyle = '#334155';
        else if (t === T_GRASS || t === T_PATH) mc.fillStyle = '#2d5a27';
        else if (t === T_TREE) mc.fillStyle = '#1b4332';
        else if (t === T_STONE_FLOOR) mc.fillStyle = '#475569';
        else if (t === T_GOLD_FLOOR) mc.fillStyle = '#524b3a';
        else if (t === T_DEEPSLATE) mc.fillStyle = '#1e293b';
        else if (t === T_BASALT) mc.fillStyle = '#2e1065';
        else if (t === T_LAVA) mc.fillStyle = '#ea580c';
        else if (t === T_WATER) mc.fillStyle = '#2563eb';
        else if (t === T_CAMPFIRE) mc.fillStyle = '#f97316';
        mc.fillRect(x * sx, y * sy, Math.ceil(sx), Math.ceil(sy));
      }
    }

    // Compuertas en el minimapa (amarillo/rojo si cerradas, verde si abiertas)
    for (const gate of MAP_GATES) {
      const open = isGateOpen(gate, this.minedIds, this.teacherMode);
      mc.fillStyle = open ? '#4ade80' : '#f43f5e';
      for (const [gx, gy] of gate.tiles) {
        mc.fillRect(gx * sx, gy * sy, Math.ceil(sx) + 1, Math.ceil(sy) + 1);
      }
    }

    // Menas (excluyendo bloques-puerta que ya se pintan arriba)
    for (const c of CHALLENGES) {
      if (c.isGate) continue;
      const tier = getTierById(c.tier);
      const mined = this.minedSet.has(c.id);
      mc.fillStyle = mined ? '#22c55e' : tier.color;
      mc.fillRect(c.tileX * sx, c.tileY * sy, Math.max(2, Math.ceil(sx)), Math.max(2, Math.ceil(sy)));
      if (this.beaconChallengeId === c.id && !mined) {
        mc.strokeStyle = '#ffffff';
        mc.lineWidth = 1.5;
        mc.strokeRect(c.tileX * sx - 1, c.tileY * sy - 1, sx + 3, sy + 3);
      }
    }

    // Mobs hostiles
    mc.fillStyle = '#ef4444';
    for (const e of this.entities) {
      if (!e.hostile) continue;
      mc.fillRect(e.x * sx - 1.5, e.y * sy - 1.5, 3, 3);
    }

    // Jugador
    mc.fillStyle = '#ffffff';
    mc.fillRect(this.player.x * sx - 2, this.player.y * sy - 2, 4, 4);
  }
}
