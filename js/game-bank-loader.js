/**
 * js/game-bank-loader.js
 * Cargador unificado de bancos de preguntas, misiones y retos de los Juegos SQL
 * desde Firebase Firestore (colección `banco_juegos`), con caché en sessionStorage
 * validada mediante `banco_juegos/_meta`.
 */

export const GAME_BANKS_CATALOG = [
  { id: 'oca_sql',       label: 'La Oca SQL',                icon: '🦆', unit: 'preguntas' },
  { id: 'sql_arcade',    label: 'SQL Arcade',                icon: '🕹️', unit: 'niveles' },
  { id: 'query_fighter', label: 'Query Fighter',             icon: '🥊', unit: 'rondas' },
  { id: 'gtasql',        label: 'GTASQL: Neo-Sevilla',       icon: '🚗', unit: 'misiones' },
  { id: 'pokesql',       label: 'PokéSQL: Aventura en Kanto',icon: '🔴', unit: 'misiones' },
  { id: 'minesql',       label: 'MineSQL: Bastión DCL',      icon: '⛏️', unit: 'retos' },
  { id: 'fifasql',       label: 'FIFASQL 26: Mánager RA5',   icon: '⚽', unit: 'ejercicios' }
];

const CACHE_PREFIX = 'aprendersql_game_bank_v1_';
const _inFlight = new Map();
let _metaCache = null;
let _metaPromise = null;

function getCacheKey(gameId) {
  return `${CACHE_PREFIX}${gameId}`;
}

export function invalidateGameBankCache(gameId = null) {
  _metaCache = null;
  _metaPromise = null;
  try {
    if (gameId) {
      sessionStorage.removeItem(getCacheKey(gameId));
    } else {
      for (const g of GAME_BANKS_CATALOG) {
        sessionStorage.removeItem(getCacheKey(g.id));
      }
    }
  } catch (_) {}
}

export async function loadGameBankMeta(fbArg = null, { forceRefresh = false } = {}) {
  const fb = fbArg || (typeof window !== 'undefined' ? window._fb : null);
  if (!fb || !fb.db) return null;

  if (!forceRefresh && _metaCache && (Date.now() - _metaCache.ts < 30000)) {
    return _metaCache.data;
  }
  if (!forceRefresh && _metaPromise) {
    return _metaPromise;
  }

  _metaPromise = (async () => {
    try {
      const snap = await fb.getDoc(fb.doc(fb.db, 'banco_juegos', '_meta'));
      const data = snap.exists() ? snap.data() : null;
      _metaCache = { ts: Date.now(), data };
      return data;
    } catch (e) {
      console.warn('[AprenderSQL] No se pudo leer banco_juegos/_meta:', e);
      return null;
    } finally {
      _metaPromise = null;
    }
  })();

  return _metaPromise;
}

/**
 * Carga el contenido de un juego desde `banco_juegos/{gameId}`.
 * Devuelve `data` (array u objeto según el juego) o `null` si aún no existe en Firestore.
 */
export async function loadGameBank(gameId, fbArg = null, options = {}) {
  const forceRefresh = Boolean(options && options.forceRefresh);
  const fb = fbArg || (typeof window !== 'undefined' ? window._fb : null);
  if (!fb || !fb.db) return null;

  if (!forceRefresh && _inFlight.has(gameId)) {
    return _inFlight.get(gameId);
  }

  const run = async () => {
    try {
      const meta = await loadGameBankMeta(fb, { forceRefresh });
      const remoteVersion = meta?.versions?.[gameId] ?? meta?.version ?? null;

      if (!forceRefresh && remoteVersion !== null) {
        try {
          const raw = sessionStorage.getItem(getCacheKey(gameId));
          if (raw) {
            const cached = JSON.parse(raw);
            if (cached && cached.version === remoteVersion && cached.data !== undefined && cached.data !== null) {
              return cached.data;
            }
          }
        } catch (_) {}
      }

      const snap = await fb.getDoc(fb.doc(fb.db, 'banco_juegos', gameId));
      if (!snap.exists()) {
        console.warn(`[AprenderSQL] El banco del juego "${gameId}" está vacío en Firestore. Sube el backup JSON desde Admin > Ejercicios.`);
        return null;
      }

      const docData = snap.data();
      let payload = null;
      if (typeof docData?.dataJson === 'string') {
        payload = JSON.parse(docData.dataJson);
      } else if (docData?.data !== undefined) {
        payload = docData.data;
      }
      const versionToCache = docData?.version ?? remoteVersion ?? Date.now();

      if (payload !== null) {
        try {
          sessionStorage.setItem(getCacheKey(gameId), JSON.stringify({
            version: versionToCache,
            data: payload
          }));
        } catch (_) {}
      }
      return payload;
    } catch (e) {
      console.error(`[AprenderSQL] Error cargando banco de juego "${gameId}":`, e);
      return null;
    } finally {
      _inFlight.delete(gameId);
    }
  };

  const p = run();
  _inFlight.set(gameId, p);
  return p;
}
