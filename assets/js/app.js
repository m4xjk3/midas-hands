/* Dota 2 Handshakes — интерфейс каталога и калькулятора рукопожатий */
(function () {
  'use strict';

  var data = window.DOTA_DATA || { people: [], demoEdges: [] };
  var config = window.DOTA_HANDSHAKE_CONFIG || {};
  var apiBase = String(config.apiBase || '').trim().replace(/\/+$/, '');
  var people = data.people || [];
  var byId = new Map(people.map(function (p) { return [p.id, p]; }));
  var bySteamId = new Map(people.map(function (p) { return [p.steamId, p]; }));
  var HS = window.DotaHandshakes;

  var ROLE_LABELS = {
    carry: 'Керри',
    mid: 'Мидер',
    offlane: 'Оффлейнер',
    support: 'Саппорт',
    stream: 'Стрим / каст'
  };
  var ROLE_ORDER = ['carry', 'mid', 'offlane', 'support', 'stream'];

  var ICONS = {
    steam: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-9.96 9.12l5.36 2.22a2.84 2.84 0 0 1 1.6-.5l2.39-3.46v-.05a3.8 3.8 0 1 1 3.8 3.8h-.09l-3.41 2.43a2.85 2.85 0 0 1-5.67-.5l-3.84-1.59A10 10 0 1 0 12 2Zm-4.27 15.18-1.22-.5a2.14 2.14 0 0 0 3.5-.83 2.14 2.14 0 0 0-2.92-1.22l1.26.52a1.57 1.57 0 1 1-1.22 2.9l1.22.5a3.17 3.17 0 0 0 4.28-2.9 3.17 3.17 0 0 0-4.9-2.45Zm7.67-5.63a2.53 2.53 0 1 0 0-5.06 2.53 2.53 0 0 0 0 5.06Zm0-1.03a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z"/></svg>',
    twitch: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.3 2 2.5 6.5V20h4.7v2.5h2.6L12.3 20h3.8l5.4-5.4V2H4.3Zm15.4 11.7-3.5 3.5h-3.8l-2.5 2.5v-2.5H5.8V3.8h13.9v9.9ZM14.2 7h1.8v5.7h-1.8V7Zm-4.9 0h1.8v5.7H9.3V7Z"/></svg>',
    youtube: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 23.5 12 31 31 0 0 0 23 7.2ZM9.7 15.1V8.9l5.9 3.1-5.9 3.1Z"/></svg>',
    telegram: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 3.2 2.5 10.7c-1.3.5-1.3 1.3-.2 1.6l5 1.6 1.9 5.8c.2.7.4.9 1.1.9.5 0 .8-.2 1.2-.5l2.4-2.3 5 3.7c.9.5 1.6.2 1.8-.9l3.3-15.4c.1-1.2-.4-1.8-2.1-2Zm-3.3 4.3-8.4 7.6-.3 3.8-1.7-5.2 10.4-6.2Z"/></svg>',
    arrow: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  var state = { search: '', type: 'all', role: 'all' };
  var activeMode = 'demo';
  var apiAbortController = null;

  var els = {
    header: document.querySelector('.site-header'),
    grid: document.getElementById('peopleGrid'),
    empty: document.getElementById('catalogEmpty'),
    counter: document.getElementById('catalogCounter'),
    search: document.getElementById('catalogSearch'),
    roleFilter: document.getElementById('roleFilter'),
    typeFilters: document.getElementById('typeFilters'),
    resetFilters: document.getElementById('resetFilters'),
    headerSearchBtn: document.getElementById('headerSearchBtn'),
    repoLink: document.getElementById('repoLink'),
    demoTab: document.getElementById('demoTab'),
    apiTab: document.getElementById('apiTab'),
    demoForm: document.getElementById('demoForm'),
    apiForm: document.getElementById('apiForm'),
    apiCallout: document.getElementById('apiNotConfigured'),
    demoFrom: document.getElementById('demoFrom'),
    demoTo: document.getElementById('demoTo'),
    apiFrom: document.getElementById('apiFrom'),
    apiTo: document.getElementById('apiTo'),
    apiSubmit: document.getElementById('apiSubmit'),
    quickRoutesList: document.getElementById('quickRoutesList'),
    resultEmpty: document.getElementById('resultEmpty'),
    resultContent: document.getElementById('resultContent'),
    modeBadge: document.getElementById('modeBadge'),
    handshakesSection: document.getElementById('handshakes')
  };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function hashStr(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function avatarClass(seed) { return 'av-' + (hashStr(String(seed)) % 8); }

  function initials(nick) {
    var clean = String(nick || '?').replace(/[^A-Za-zА-Яа-яЁё0-9]/g, '');
    return (clean || '?').slice(0, 2).toUpperCase();
  }

  function flagEmoji(countryCode) {
    if (!countryCode) return '';
    return countryCode.toUpperCase().replace(/[A-Z]/g, function (ch) {
      return String.fromCodePoint(127397 + ch.charCodeAt(0));
    });
  }

  function roleLabel(role) { return ROLE_LABELS[role] || role; }

  function socialLinks(person) {
    var links = [];
    if (person.steamUrl) {
      links.push('<a class="person-link person-link--steam" href="' + esc(person.steamUrl) + '" target="_blank" rel="noopener noreferrer">' + ICONS.steam + 'Steam</a>');
    }
    if (person.twitch) {
      links.push('<a class="person-link" href="' + esc(person.twitch) + '" target="_blank" rel="noopener noreferrer">' + ICONS.twitch + 'Twitch</a>');
    }
    if (person.youtube) {
      links.push('<a class="person-link" href="' + esc(person.youtube) + '" target="_blank" rel="noopener noreferrer">' + ICONS.youtube + 'YouTube</a>');
    }
    if (person.telegram) {
      links.push('<a class="person-link" href="' + esc(person.telegram) + '" target="_blank" rel="noopener noreferrer">' + ICONS.telegram + 'Telegram</a>');
    }
    return links.join('');
  }

  function personCardHtml(person) {
    var rolePills = person.roles.map(function (r) {
      return '<span class="pill">' + esc(roleLabel(r)) + '</span>';
    }).join('');
    var teamPill = person.team
      ? '<span class="pill pill--team">' + esc(person.team) + '</span>'
      : '';
    var tags = (person.tags || []).map(function (tag) {
      return '<span class="tag">' + esc(tag) + '</span>';
    }).join('');
    var badgeLabel = person.type === 'pro' ? 'PRO' : 'Стример';
    return (
      '<article class="person-card" data-id="' + esc(person.id) + '" style="animation-delay:' + (hashStr(person.id) % 7) * 28 + 'ms">' +
        '<div class="person-card__top">' +
          '<div class="person-card__avatar-wrap">' +
            '<span class="avatar ' + avatarClass(person.id) + '" aria-hidden="true">' + esc(initials(person.nick)) + '</span>' +
            '<span class="country-flag" title="' + esc(person.countryName || '') + '">' + flagEmoji(person.country) + '</span>' +
          '</div>' +
          '<span class="type-badge type-badge--' + esc(person.type) + '">' + badgeLabel + '</span>' +
        '</div>' +
        '<div class="person-card__main">' +
          '<h3 class="person-card__nick">' + esc(person.nick) + '</h3>' +
          '<p class="person-card__name">' + esc(person.name || 'Dota 2') + '</p>' +
        '</div>' +
        '<div class="person-card__meta">' + teamPill + rolePills + '</div>' +
        (tags ? '<div class="person-card__tags">' + tags + '</div>' : '') +
        '<div class="person-card__links">' + socialLinks(person) + '</div>' +
        '<div class="person-card__action">' +
          '<button class="handshake-btn" type="button" data-target="' + esc(person.id) + '">' +
            ICONS.arrow + 'Рукопожатия до ' + esc(person.nick) +
          '</button>' +
        '</div>' +
      '</article>'
    );
  }

  function searchHaystack(person) {
    return [
      person.nick,
      person.name,
      person.team,
      person.countryName,
      person.country,
      (person.aliases || []).join(' '),
      (person.tags || []).join(' '),
      (person.roles || []).map(roleLabel).join(' ')
    ].join(' ').toLowerCase();
  }

  function matchesFilters(person) {
    if (state.type !== 'all' && person.type !== state.type) return false;
    if (state.role !== 'all' && person.roles.indexOf(state.role) === -1) return false;
    if (state.search) {
      var query = state.search.toLowerCase().trim();
      if (query && searchHaystack(person).indexOf(query) === -1) return false;
    }
    return true;
  }

  function renderCatalog() {
    var visible = people.filter(matchesFilters);
    els.grid.innerHTML = visible.map(personCardHtml).join('');
    els.grid.hidden = visible.length === 0;
    els.empty.hidden = visible.length !== 0;
    els.counter.textContent = 'Показано ' + visible.length + ' из ' + people.length;
  }

  function resetFilters() {
    state.search = '';
    state.type = 'all';
    state.role = 'all';
    els.search.value = '';
    els.roleFilter.value = 'all';
    Array.prototype.forEach.call(els.typeFilters.querySelectorAll('.filter-tab'), function (tab) {
      tab.classList.toggle('is-active', tab.dataset.type === 'all');
    });
    renderCatalog();
  }

  function renderStats() {
    var pros = people.filter(function (p) { return p.type === 'pro'; }).length;
    var streamers = people.filter(function (p) { return p.type === 'streamer'; }).length;
    document.getElementById('statPeople').textContent = people.length;
    document.getElementById('statPros').textContent = pros;
    document.getElementById('statStreamers').textContent = streamers;
    document.getElementById('statEdges').textContent = (data.demoEdges || []).length;
  }

  function optionLabel(person) {
    var suffix = person.team ? ' — ' + person.team : '';
    return person.nick + suffix;
  }

  function populateSelect(select, selectedId) {
    select.innerHTML = people.map(function (person) {
      return '<option value="' + esc(person.id) + '"' + (person.id === selectedId ? ' selected' : '') + '>' + esc(optionLabel(person)) + '</option>';
    }).join('');
  }

  function renderQuickRoutes() {
    var pairs = [
      ['stray228', 'yatoro'],
      ['dread', 'puppey'],
      ['xboct', 'n0tail'],
      ['gorgc', 'miracle-'],
      ['v1lat', 'yatoro']
    ].filter(function (pair) { return byId.has(pair[0]) && byId.has(pair[1]); });

    els.quickRoutesList.innerHTML = pairs.map(function (pair) {
      var from = byId.get(pair[0]);
      var to = byId.get(pair[1]);
      return '<button type="button" class="quick-route" data-from="' + esc(from.id) + '" data-to="' + esc(to.id) + '">' +
        esc(from.nick) + ' → ' + esc(to.nick) + '</button>';
    }).join('');
  }

  function updateModeBadge() {
    if (!els.modeBadge) return;
    if (activeMode === 'api') {
      els.modeBadge.classList.toggle('is-api', !!apiBase);
      els.modeBadge.innerHTML = '<span></span> ' + (apiBase ? 'Steam API подключён' : 'Steam API не настроен');
    } else {
      els.modeBadge.classList.remove('is-api');
      els.modeBadge.innerHTML = '<span></span> Демо-режим';
    }
  }

  function setMode(mode) {
    activeMode = mode;
    var isDemo = mode === 'demo';
    els.demoTab.classList.toggle('is-active', isDemo);
    els.apiTab.classList.toggle('is-active', !isDemo);
    els.demoTab.setAttribute('aria-selected', String(isDemo));
    els.apiTab.setAttribute('aria-selected', String(!isDemo));
    els.demoForm.hidden = !isDemo;
    els.apiForm.hidden = isDemo;
    updateModeBadge();
  }

  function showResultEmpty() {
    els.resultEmpty.hidden = false;
    els.resultContent.hidden = true;
    els.resultContent.innerHTML = '';
  }

  function showLoading(text) {
    els.resultEmpty.hidden = true;
    els.resultContent.hidden = false;
    els.resultContent.innerHTML = '<div class="result-loading"><span class="spinner" aria-hidden="true"></span><span>' + esc(text) + '</span></div>';
  }

  function showError(title, message) {
    els.resultEmpty.hidden = true;
    els.resultContent.hidden = false;
    els.resultContent.innerHTML =
      '<div class="result-error">' +
        '<div class="result-error__icon" aria-hidden="true">!</div>' +
        '<h3>' + esc(title) + '</h3>' +
        '<p>' + esc(message) + '</p>' +
      '</div>';
  }

  function pathItemHtml(node, index, total, stepLabel) {
    return (
      '<li class="path-item' + (index === 0 ? ' path-item--start' : '') + (index === total - 1 && total > 1 ? ' path-item--target' : '') + '">' +
        '<span class="avatar avatar--sm ' + avatarClass(node.seed || node.nick) + '">' + esc(initials(node.nick)) + '</span>' +
        '<div class="path-item__info">' +
          '<strong>' + esc(node.nick) + '</strong>' +
          '<small>' + esc(node.sub || '') + '</small>' +
        '</div>' +
        '<span class="path-item__step">' + esc(stepLabel) + '</span>' +
      '</li>'
    );
  }

  function pathListHtml(nodes) {
    var total = nodes.length;
    var html = '<ol class="path-list" aria-label="Цепочка рукопожатий">';
    nodes.forEach(function (node, index) {
      var stepLabel;
      if (index === 0) stepLabel = 'старт';
      else if (index === total - 1) stepLabel = 'цель';
      else stepLabel = 'звено';
      html += pathItemHtml(node, index, total, stepLabel);
      if (index < total - 1) {
        html += '<li class="path-connector" aria-hidden="true">рукопожатие ' + (index + 1) + '</li>';
      }
    });
    html += '</ol>';
    return html;
  }

  function resultHeadHtml(kicker, fromNick, toNick, distance, extraClass) {
    return (
      '<div class="result-head">' +
        '<div>' +
          '<span class="result-kicker">' + esc(kicker) + '</span>' +
          '<h3 class="result-title">' + esc(fromNick) + ' <span>→</span> ' + esc(toNick) + '</h3>' +
        '</div>' +
        '<div class="result-distance' + (distance === 0 ? ' is-zero' : '') + '">' +
          '<strong>' + distance + '</strong>' +
          '<span>' + (distance === 0 ? 'уже цель' : esc(HS.handshakeWord(distance))) + '</span>' +
        '</div>' +
      '</div>'
    );
  }

  function renderDemoResult(path) {
    var ids = path.map(function (id) { return byId.get(id); });
    var from = ids[0];
    var to = ids[ids.length - 1];
    var distance = ids.length - 1;
    var nodes = ids.map(function (person, index) {
      var sub = [];
      if (person.team) sub.push(person.team);
      if (person.type === 'streamer') sub.push('стример');
      else sub.push('про-игрок');
      if (sub.length === 1 && person.countryName) sub.push(person.countryName);
      return { nick: person.nick, sub: sub.join(' · '), seed: person.id };
    });

    if (distance === 0) {
      nodes[0].sub = 'старт и цель совпадают';
    }

    els.resultEmpty.hidden = true;
    els.resultContent.hidden = false;
    els.resultContent.innerHTML =
      resultHeadHtml('Демо-маршрут', from.nick, to.nick, distance) +
      pathListHtml(nodes) +
      '<div class="result-note">' +
        '<strong>Демо-режим.</strong> Маршрут построен по условному графу связей (тиммейты, стримерская сцена, кастеры), а не по реальному списку друзей Steam. ' +
        'Для настоящего расчёта подключи Steam API — <a class="text-link" href="docs/steam-api.html">инструкция здесь</a>.' +
      '</div>';
  }

  function runDemoHandshake() {
    var fromId = els.demoFrom.value;
    var toId = els.demoTo.value;
    var path = HS.shortestPath(people, data.demoEdges || [], fromId, toId);
    if (!path) {
      showError('Маршрут не найден', 'В демо-графе нет связи между этими персонами. Попробуй другой маршрут или подключи Steam API.');
      return;
    }
    renderDemoResult(path);
  }

  function apiPathNodes(response) {
    var rawPath = Array.isArray(response.path) ? response.path : [];
    return rawPath.map(function (item, index) {
      var steamId = String(item.steamid || item.steamId || '');
      var known = bySteamId.get(steamId);
      var nick = item.persona || item.name || (known && known.nick) || ('Steam ' + steamId.slice(-6));
      var sub;
      if (known) {
        sub = index === rawPath.length - 1
          ? [known.team, known.type === 'streamer' ? 'стример' : 'про-игрок'].filter(Boolean).join(' · ')
          : (known.team || known.countryName || 'участник цепочки');
      } else {
        sub = index === 0 ? 'твой Steam-аккаунт' : 'участник цепочки';
      }
      return {
        nick: known ? known.nick : nick,
        sub: sub,
        seed: steamId || nick,
        avatarUrl: item.avatar || item.avatarUrl || '',
        steamId: steamId
      };
    });
  }

  function renderApiResult(response, target) {
    var nodes = apiPathNodes(response);
    if (!nodes.length) {
      showError('Пустой ответ API', 'Steam API вернул успешный ответ, но без цепочки. Проверь формат ответа Worker.');
      return;
    }
    var distance = typeof response.distance === 'number' ? response.distance : Math.max(0, nodes.length - 1);
    var fromNode = nodes[0];
    var toNode = nodes[nodes.length - 1];
    var targetNick = target ? target.nick : toNode.nick;
    var html = resultHeadHtml('Реальный маршрут Steam', fromNode.nick, targetNick, distance);
    // Если API вернул аватары, подставляем их вместо инициалов
    var listHtml = '<ol class="path-list" aria-label="Цепочка рукопожатий">';
    nodes.forEach(function (node, index) {
      var stepLabel = index === 0 ? 'старт' : (index === nodes.length - 1 ? 'цель' : 'друг');
      var avatarInner = esc(initials(node.nick));
      var photoClass = '';
      if (node.avatarUrl) {
        photoClass = ' avatar--photo';
        avatarInner = '<img class="js-avatar-img" src="' + esc(node.avatarUrl) + '" alt="" loading="lazy">';
      }
      listHtml +=
        '<li class="path-item' + (index === 0 ? ' path-item--start' : '') + (index === nodes.length - 1 && nodes.length > 1 ? ' path-item--target' : '') + '">' +
          '<span class="avatar avatar--sm ' + avatarClass(node.seed) + photoClass + '" data-fallback="' + esc(initials(node.nick)) + '" aria-hidden="true">' + avatarInner + '</span>' +
          '<div class="path-item__info">' +
            '<strong>' + esc(node.nick) + '</strong>' +
            '<small>' + esc(node.sub || '') + '</small>' +
          '</div>' +
          '<span class="path-item__step">' + stepLabel + '</span>' +
        '</li>';
      if (index < nodes.length - 1) {
        listHtml += '<li class="path-connector" aria-hidden="true">рукопожатие ' + (index + 1) + '</li>';
      }
    });
    listHtml += '</ol>';

    els.resultEmpty.hidden = true;
    els.resultContent.hidden = false;
    els.resultContent.innerHTML =
      html + listHtml +
      '<div class="result-note">' +
        '<strong>Steam API.</strong> Цепочка построена по публичным спискам друзей через Steam Web API (GetFriendList). ' +
        'Если у кого-то из участников профиль или список друзей закрыт, маршрут может не найтись.' +
      '</div>';

    Array.prototype.forEach.call(els.resultContent.querySelectorAll('img.js-avatar-img'), function (img) {
      img.addEventListener('error', function () {
        var parent = img.parentElement;
        if (parent) parent.textContent = parent.dataset.fallback || '?';
      });
    });
  }

  function runApiHandshake(event) {
    event.preventDefault();
    if (!apiBase) return;
    var rawFrom = els.apiFrom.value.trim();
    var target = byId.get(els.apiTo.value);
    if (!target) return;
    if (!rawFrom) {
      showError('Укажи Steam ID', 'Вставь ссылку на профиль Steam или SteamID64, чтобы начать расчёт.');
      els.apiFrom.focus();
      return;
    }
    if (!HS.parseSteamInput(rawFrom)) {
      showError('Неверный формат', 'Нужен SteamID64 (17 цифр, начинается с 7656119) или ссылка вида https://steamcommunity.com/id/ник.');
      els.apiFrom.focus();
      return;
    }

    if (apiAbortController) apiAbortController.abort();
    apiAbortController = new AbortController();
    var timeoutId = setTimeout(function () { apiAbortController.abort(); }, 25000);

    showLoading('Ищем кратчайшую цепочку в Steam… Это может занять до 25 секунд.');
    els.apiSubmit.disabled = true;

    HS.fetchSteamHandshake(apiBase, rawFrom, target.steamId, apiAbortController.signal)
      .then(function (response) {
        renderApiResult(response, target);
      })
      .catch(function (error) {
        var code = error && error.code;
        if (code === 'TIMEOUT') {
          showError('Steam API не ответил', 'Превышено время ожидания (25 секунд). Попробуй ещё раз или выбери цель поближе.');
        } else if (code === 'FRIENDS_PRIVATE') {
          showError('Друзья скрыты', error.message || 'Список друзей закрыт. Открой его в настройках приватности Steam и попробуй снова.');
        } else if (code === 'NOT_FOUND' || code === 'PROFILE_NOT_FOUND') {
          showError('Профиль не найден', error.message || 'Steam не нашёл такой профиль. Проверь ссылку или SteamID64.');
        } else if (code === 'NO_PATH') {
          showError('Цепочка не найдена', error.message || 'Слишком много шагов или закрытые списки друзей. Попробуй увеличить глубину поиска в Worker или выбрать другую цель.');
        } else if (code === 'NOT_CONFIGURED') {
          showError('API не настроен', error.message || 'В Worker не задан STEAM_API_KEY. Смотри инструкцию по подключению Steam API.');
        } else {
          showError('Не удалось рассчитать', (error && error.message) || 'Неизвестная ошибка API.');
        }
      })
      .finally(function () {
        clearTimeout(timeoutId);
        els.apiSubmit.disabled = false;
      });
  }

  function onGridClick(event) {
    var button = event.target.closest('.handshake-btn');
    if (!button) return;
    var targetId = button.dataset.target;
    if (!byId.has(targetId)) return;

    els.handshakesSection.scrollIntoView({ behavior: 'smooth', block: 'start' });

    if (apiBase) {
      setMode('api');
      els.apiTo.value = targetId;
      window.setTimeout(function () { els.apiFrom.focus({ preventScroll: true }); }, 380);
      showResultEmpty();
    } else {
      setMode('demo');
      if (els.demoFrom.value === targetId) {
        var fallback = targetId === 'stray228' ? 'dread' : 'stray228';
        if (byId.has(fallback)) els.demoFrom.value = fallback;
        else {
          var firstOther = people.find(function (p) { return p.id !== targetId; });
          if (firstOther) els.demoFrom.value = firstOther.id;
        }
      }
      els.demoTo.value = targetId;
      runDemoHandshake();
    }
  }

  function init() {
    if (config.repoUrl && els.repoLink) els.repoLink.href = config.repoUrl;

    renderStats();
    populateSelect(els.demoFrom, 'stray228');
    populateSelect(els.demoTo, 'yatoro');
    populateSelect(els.apiTo, 'yatoro');
    renderQuickRoutes();
    renderCatalog();

    if (apiBase) {
      els.apiCallout.hidden = true;
      els.apiFrom.disabled = false;
      els.apiTo.disabled = false;
      els.apiSubmit.disabled = false;
      setMode('api');
    } else {
      els.apiCallout.hidden = false;
      els.apiFrom.disabled = true;
      els.apiTo.disabled = true;
      els.apiSubmit.disabled = true;
      setMode('demo');
    }

    // Каталог
    els.search.addEventListener('input', function () {
      state.search = els.search.value;
      renderCatalog();
    });
    els.roleFilter.addEventListener('change', function () {
      state.role = els.roleFilter.value;
      renderCatalog();
    });
    els.typeFilters.addEventListener('click', function (event) {
      var tab = event.target.closest('.filter-tab');
      if (!tab) return;
      state.type = tab.dataset.type;
      Array.prototype.forEach.call(els.typeFilters.querySelectorAll('.filter-tab'), function (item) {
        item.classList.toggle('is-active', item === tab);
      });
      renderCatalog();
    });
    els.resetFilters.addEventListener('click', resetFilters);
    els.grid.addEventListener('click', onGridClick);
    els.headerSearchBtn.addEventListener('click', function () {
      document.getElementById('catalog').scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.setTimeout(function () { els.search.focus({ preventScroll: true }); }, 420);
    });

    // Рукопожатия
    els.demoTab.addEventListener('click', function () { setMode('demo'); });
    els.apiTab.addEventListener('click', function () { setMode('api'); });
    els.demoForm.addEventListener('submit', function (event) {
      event.preventDefault();
      runDemoHandshake();
    });
    els.apiForm.addEventListener('submit', runApiHandshake);
    els.quickRoutesList.addEventListener('click', function (event) {
      var btn = event.target.closest('.quick-route');
      if (!btn) return;
      setMode('demo');
      els.demoFrom.value = btn.dataset.from;
      els.demoTo.value = btn.dataset.to;
      runDemoHandshake();
    });

    // Тень у шапки при скролле
    var onScroll = function () { els.header.classList.toggle('is-scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Если в адресе ?to=yatoro — сразу показать рукопожатия до этого игрока
    var params = new URLSearchParams(window.location.search);
    var presetTo = params.get('to');
    if (presetTo && byId.has(presetTo)) {
      els.demoTo.value = presetTo;
      els.apiTo.value = presetTo;
      if (!apiBase) {
        if (els.demoFrom.value === presetTo) els.demoFrom.value = presetTo === 'stray228' ? 'dread' : 'stray228';
        runDemoHandshake();
      }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
