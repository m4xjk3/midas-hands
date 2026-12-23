/* Логика графа рукопожатий и работа с backend-прокси Steam API */
(function () {
  'use strict';

  function buildGraph(people, edges) {
    var graph = new Map();
    people.forEach(function (person) { graph.set(person.id, []); });
    (edges || []).forEach(function (edge) {
      if (!graph.has(edge[0]) || !graph.has(edge[1])) return;
      graph.get(edge[0]).push(edge[1]);
      graph.get(edge[1]).push(edge[0]);
    });
    return graph;
  }

  // BFS: возвращает массив id от start до target или null
  function shortestPath(people, edges, startId, targetId) {
    var graph = buildGraph(people, edges);
    if (!graph.has(startId) || !graph.has(targetId)) return null;
    if (startId === targetId) return [startId];

    var queue = [startId];
    var visited = new Set([startId]);
    var parent = new Map([[startId, null]]);
    var head = 0;

    while (head < queue.length) {
      var current = queue[head++];
      var neighbours = graph.get(current) || [];
      for (var i = 0; i < neighbours.length; i++) {
        var next = neighbours[i];
        if (visited.has(next)) continue;
        visited.add(next);
        parent.set(next, current);
        if (next === targetId) {
          var path = [];
          var node = targetId;
          while (node !== null) {
            path.push(node);
            node = parent.get(node);
          }
          return path.reverse();
        }
        queue.push(next);
      }
    }
    return null;
  }

  // Разбирает SteamID64, ссылку на профиль или vanity-имя
  function parseSteamInput(rawValue) {
    var value = String(rawValue || '').trim();
    if (!value) return null;

    if (/^\d{17}$/.test(value) && value.indexOf('7656119') === 0) {
      return { type: 'steamid', value: value };
    }

    // steamcommunity.com/profiles/7656119...
    var profileMatch = value.match(/steamcommunity\.com\/profiles\/(\d{17})/i);
    if (profileMatch) return { type: 'steamid', value: profileMatch[1] };

    // steamcommunity.com/id/vanity (в том числе без протокола)
    var vanityMatch = value.match(/(?:steamcommunity\.com\/id\/|^)([A-Za-z0-9_-]{2,64})\/?$/);
    if (vanityMatch && !/^https?:\/\//i.test(value)) {
      return { type: 'vanity', value: vanityMatch[1] };
    }
    if (/^https?:\/\/(www\.)?steamcommunity\.com\/id\/[A-Za-z0-9_-]+\/?/i.test(value)) {
      var idMatch = value.match(/\/id\/([A-Za-z0-9_-]+)/i);
      if (idMatch) return { type: 'vanity', value: idMatch[1] };
    }
    if (/^https?:\/\//i.test(value)) {
      // Произвольные ссылки не принимаем, чтобы не слать мусор на API
      return null;
    }
    // Короткий ник без ссылки считаем vanity-именем
    if (/^[A-Za-z0-9_-]{2,64}$/.test(value)) {
      return { type: 'vanity', value: value };
    }
    return null;
  }

  function handshakeWord(n) {
    var mod10 = n % 10;
    var mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return 'рукопожатие';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'рукопожатия';
    return 'рукопожатий';
  }

  function fetchSteamHandshake(apiBase, fromInput, toSteamId, signal) {
    var parsed = parseSteamInput(fromInput);
    if (!parsed) {
      return Promise.reject({ code: 'BAD_INPUT', message: 'Не похоже на SteamID64 или ссылку на профиль Steam.' });
    }
    var base = String(apiBase || '').replace(/\/+$/, '');
    var params = new URLSearchParams();
    if (parsed.type === 'steamid') params.set('from', parsed.value);
    else params.set('vanity', parsed.value);
    params.set('to', toSteamId);

    return fetch(base + '/api/handshake?' + params.toString(), {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      signal: signal
    }).then(function (response) {
      return response.json().catch(function () { return null; }).then(function (data) {
        if (!response.ok || !data || data.ok === false) {
          var err = (data && data.error) || {};
          throw {
            code: err.code || 'HTTP_' + response.status,
            message: err.message || 'Сервис рукопожатий вернул ошибку ' + response.status + '.'
          };
        }
        return data;
      });
    }).catch(function (error) {
      if (error && error.name === 'AbortError') {
        throw { code: 'TIMEOUT', message: 'Превышено время ожидания: Steam API не ответил за 25 секунд.' };
      }
      if (error && error.code) throw error;
      throw { code: 'NETWORK', message: 'Не удалось связаться с API. Проверь, что Worker задеплоен и URL указан в config.js.' };
    });
  }

  window.DotaHandshakes = {
    buildGraph: buildGraph,
    shortestPath: shortestPath,
    parseSteamInput: parseSteamInput,
    handshakeWord: handshakeWord,
    fetchSteamHandshake: fetchSteamHandshake
  };
})();
