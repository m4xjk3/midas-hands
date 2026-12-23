/**
 * Dota 2 Handshakes — Cloudflare Worker proxy для Steam Web API.
 *
 * Хранит STEAM_API_KEY на сервере (Cloudflare secret), принимает запросы с GitHub Pages
 * и ищет кратчайшую цепочку друзей Steam (BFS) от пользователя до цели.
 *
 * Эндпоинты:
 *   GET /health
 *   GET /api/handshake?from=7656119...&to=7656119...&maxDepth=3&maxVisited=35
 *   GET /api/handshake?vanity=stray228&to=76561198281846390
 *   GET /api/resolve?vanity=stray228
 */

const STEAM_API = 'https://api.steampowered.com';
const DEFAULT_MAX_DEPTH = 3;
const HARD_MAX_DEPTH = 4;
const DEFAULT_MAX_VISITED = 35;
const HARD_MAX_VISITED = 44; // + resolve + player summaries остаются в лимите 50 subrequests

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const cors = corsHeaders(origin, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== 'GET') {
      return json({ ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Только GET-запросы.' } }, 405, cors);
    }

    try {
      if (url.pathname === '/' || url.pathname === '/health') {
        return json({
          ok: true,
          service: 'dota-handshakes-api',
          configured: Boolean(env.STEAM_API_KEY),
          time: new Date().toISOString()
        }, 200, cors);
      }

      if (url.pathname === '/api/resolve') {
        const vanity = (url.searchParams.get('vanity') || '').trim();
        if (!isValidVanity(vanity)) {
          return fail('BAD_REQUEST', 'Укажи корректное vanity-имя Steam (например, stray228).', 400, cors);
        }
        const steamId = await resolveVanity(vanity, env, ctx);
        return json({ ok: true, steamid: steamId, profileUrl: `https://steamcommunity.com/profiles/${steamId}` }, 200, cors);
      }

      if (url.pathname === '/api/handshake') {
        return await handleHandshake(url, env, ctx, cors);
      }

      return fail('NOT_FOUND', 'Эндпоинт не найден.', 404, cors);
    } catch (error) {
      if (error && error.code) {
        const status = error.status || 500;
        return fail(error.code, error.message, status, cors);
      }
      console.error('Unhandled error', error);
      return fail('SERVER_ERROR', 'Внутренняя ошибка Worker.', 500, cors);
    }
  }
};

async function handleHandshake(url, env, ctx, cors) {
  if (!env.STEAM_API_KEY) {
    return fail('NOT_CONFIGURED', 'В Worker не задан секрет STEAM_API_KEY. Выполни: npx wrangler secret put STEAM_API_KEY', 503, cors);
  }

  const rawFrom = (url.searchParams.get('from') || '').trim();
  const vanity = (url.searchParams.get('vanity') || '').trim();
  const to = (url.searchParams.get('to') || '').trim();

  if (!isSteamId64(to)) {
    return fail('BAD_REQUEST', 'Параметр to должен быть SteamID64 (17 цифр, начинается с 7656119).', 400, cors);
  }

  const maxDepth = clampInt(url.searchParams.get('maxDepth'), DEFAULT_MAX_DEPTH, 1, HARD_MAX_DEPTH);
  const maxVisited = clampInt(url.searchParams.get('maxVisited'), DEFAULT_MAX_VISITED, 1, HARD_MAX_VISITED);

  let fromId;
  if (isSteamId64(rawFrom)) {
    fromId = rawFrom;
  } else if (vanity) {
    fromId = await resolveVanity(vanity, env, ctx);
  } else if (rawFrom) {
    // Разрешаем передать vanity в from (удобно для curl)
    fromId = await resolveVanity(rawFrom, env, ctx);
  } else {
    return fail('BAD_REQUEST', 'Нужен параметр from (SteamID64) или vanity (vanity-имя профиля).', 400, cors);
  }

  if (fromId === to) {
    const players = await getPlayerSummaries([fromId], env, ctx);
    return json({
      ok: true,
      from: fromId,
      to,
      distance: 0,
      maxDepth,
      truncated: false,
      path: [toPathNode(fromId, players.get(fromId))]
    }, 200, cors);
  }

  const result = await findShortestPath(fromId, to, { maxDepth, maxVisited }, env, ctx);

  if (!result.path) {
    const message = result.truncated
      ? `Цепочка не найдена за ${maxDepth} шага (лимит посещённых узлов: ${maxVisited}). Увеличь maxDepth/maxVisited в воркере или попробуй другой профиль.`
      : `Цепочка до цели не найдена за ${maxDepth} шага. Возможно, у кого-то из друзей закрыт список друзей.`;
    return fail('NO_PATH', message, 404, cors);
  }

  const players = await getPlayerSummaries(result.path, env, ctx);
  return json({
    ok: true,
    from: fromId,
    to,
    distance: result.path.length - 1,
    maxDepth,
    truncated: result.truncated,
    visited: result.visited,
    path: result.path.map((id) => toPathNode(id, players.get(id)))
  }, 200, cors);
}

/**
 * BFS по друзьям Steam. Список друзей цели не требуется: обход идёт от пользователя,
 * поэтому достаточно публичных списков у стартового аккаунта и промежуточных узлов.
 */
async function findShortestPath(startId, targetId, limits, env, ctx) {
  const queue = [{ id: startId, depth: 0 }];
  const visited = new Set([startId]);
  const parent = new Map([[startId, null]]);
  let head = 0;
  let expanded = 0;
  let truncated = false;

  while (head < queue.length) {
    if (expanded >= limits.maxVisited) {
      truncated = true;
      break;
    }
    const current = queue[head++];
    if (current.depth >= limits.maxDepth) continue;
    expanded++;

    let friends;
    try {
      friends = await getFriendList(current.id, env, ctx);
    } catch (error) {
      // Если закрыт список у старта — это фатально. Если у промежуточного узла — пропускаем его.
      if (current.id === startId) throw error;
      console.warn('Skip node', current.id, error.code || error.message);
      continue;
    }

    for (const friendId of friends) {
      if (visited.has(friendId)) continue;
      visited.add(friendId);
      parent.set(friendId, current.id);

      if (friendId === targetId) {
        const path = reconstructPath(parent, targetId);
        return { path, truncated, visited: visited.size, expanded };
      }

      if (current.depth + 1 < limits.maxDepth) {
        queue.push({ id: friendId, depth: current.depth + 1 });
      }
    }
  }

  return { path: null, truncated, visited: visited.size, expanded };
}

function reconstructPath(parent, targetId) {
  const path = [];
  let node = targetId;
  while (node !== null && node !== undefined) {
    path.push(node);
    node = parent.get(node);
  }
  return path.reverse();
}

async function getFriendList(steamId, env, ctx) {
  const url = `${STEAM_API}/ISteamUser/GetFriendList/v0001/?key=${encodeURIComponent(env.STEAM_API_KEY)}&steamid=${encodeURIComponent(steamId)}&relationship=friend`;
  const response = await fetchWithCache(url, ctx, { cacheTtl: 300, cacheTtlByStatus: { '200': 300, '400': 30, '401': 30, '403': 30, '429': 0, '500': 0 } });

  if (response.status === 429) {
    throw httpError('RATE_LIMIT', 'Steam Web API временно ограничил запросы. Попробуй через минуту.', 429);
  }
  if (response.status === 401 || response.status === 403) {
    const body = await response.text().catch(() => '');
    console.warn('GetFriendList non-ok', steamId, response.status, body.slice(0, 300));
    throw httpError('FRIENDS_PRIVATE', 'Список друзей этого профиля закрыт. Открой «Друзья» в настройках приватности Steam.', 403);
  }
  if (response.status === 400 || response.status === 404) {
    throw httpError('PROFILE_NOT_FOUND', 'Steam не нашёл профиль с таким SteamID.', 404);
  }
  if (!response.ok) {
    throw httpError('UPSTREAM_ERROR', `Steam Web API вернул ошибку ${response.status}.`, 502);
  }

  const data = await response.json().catch(() => null);
  const friends = data && data.response && data.response.friendslist && data.response.friendslist.friends;

  if (!Array.isArray(friends)) {
    // Steam возвращает success: 2 / 15 при закрытом списке или неверном SteamID
    const success = data && data.response && data.response.success;
    if (success === 2 || success === 15 || success === 8) {
      throw httpError('FRIENDS_PRIVATE', 'Список друзей закрыт или профиль недоступен. Проверь приватность Steam.', 403);
    }
    throw httpError('FRIENDS_PRIVATE', 'Не удалось получить список друзей: скорее всего, он скрыт настройками приватности Steam.', 403);
  }

  return friends.map((f) => String(f.steamid)).filter(isSteamId64);
}

async function resolveVanity(vanity, env, ctx) {
  if (!env.STEAM_API_KEY) {
    throw httpError('NOT_CONFIGURED', 'В Worker не задан секрет STEAM_API_KEY.', 503);
  }
  if (!isValidVanity(vanity)) {
    throw httpError('BAD_REQUEST', 'Некорректное vanity-имя Steam.', 400);
  }
  const url = `${STEAM_API}/ISteamUser/ResolveVanityURL/v0001/?key=${encodeURIComponent(env.STEAM_API_KEY)}&vanityurl=${encodeURIComponent(vanity)}`;
  const response = await fetchWithCache(url, ctx, { cacheTtl: 86400, cacheTtlByStatus: { '200': 86400, '429': 0, '500': 0 } });

  if (response.status === 429) throw httpError('RATE_LIMIT', 'Steam Web API временно ограничил запросы. Попробуй позже.', 429);
  if (!response.ok) throw httpError('UPSTREAM_ERROR', `Steam Web API вернул ошибку ${response.status}.`, 502);

  const data = await response.json().catch(() => null);
  const result = data && data.response;
  if (!result || Number(result.success) !== 1 || !isSteamId64(String(result.steamid))) {
    throw httpError('PROFILE_NOT_FOUND', `Steam-профиль с vanity-именем «${vanity}» не найден. Проверь ссылку.`, 404);
  }
  return String(result.steamid);
}

async function getPlayerSummaries(steamIds, env, ctx) {
  const map = new Map();
  if (!steamIds.length || !env.STEAM_API_KEY) return map;

  const url = `${STEAM_API}/ISteamUser/GetPlayerSummaries/v0002/?key=${encodeURIComponent(env.STEAM_API_KEY)}&steamids=${encodeURIComponent(steamIds.join(','))}`;
  try {
    const response = await fetchWithCache(url, ctx, { cacheTtl: 300, cacheTtlByStatus: { '200': 300, '429': 0, '500': 0 } });
    if (!response.ok) return map;
    const data = await response.json();
    const players = data && data.response && data.response.players;
    if (Array.isArray(players)) {
      for (const player of players) {
        map.set(String(player.steamid), {
          persona: player.personaname || '',
          avatar: player.avatarfull || player.avatarmedium || player.avatar || '',
          profileUrl: player.profileurl || ''
        });
      }
    }
  } catch (error) {
    console.warn('GetPlayerSummaries failed', error);
  }
  return map;
}

function toPathNode(steamId, summary) {
  return {
    steamid: steamId,
    persona: (summary && summary.persona) || '',
    avatar: (summary && summary.avatar) || '',
    profileUrl: (summary && summary.profileUrl) || `https://steamcommunity.com/profiles/${steamId}`
  };
}

async function fetchWithCache(url, ctx, options) {
  // cf.cacheTtl кэширует ответы Steam API на стороне Cloudflare: это экономит лимит
  // subrequests и снижает нагрузку на Steam при повторных запросах.
  return fetch(new Request(url, { method: 'GET' }), {
    cf: {
      cacheEverything: true,
      cacheTtl: options.cacheTtl,
      cacheTtlByStatus: options.cacheTtlByStatus
    }
  });
}

function corsHeaders(origin, env) {
  const allowedRaw = String(env.ALLOWED_ORIGINS || '*').trim();
  let allowOrigin = '*';
  if (allowedRaw !== '*') {
    const allowed = allowedRaw.split(',').map((s) => s.trim()).filter(Boolean);
    allowOrigin = allowed.includes(origin) ? origin : allowed[0] || '';
  }
  const headers = {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Accept, Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
  if (allowOrigin === '*') headers['Access-Control-Allow-Origin'] = '*';
  return headers;
}

function json(body, status, cors) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...cors
    }
  });
}

function fail(code, message, status, cors) {
  return json({ ok: false, error: { code, message } }, status, cors);
}

function httpError(code, message, status) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}

function isSteamId64(value) {
  return typeof value === 'string' && /^\d{17}$/.test(value) && value.startsWith('7656119');
}

function isValidVanity(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{2,64}$/.test(value);
}

function clampInt(raw, fallback, min, max) {
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
