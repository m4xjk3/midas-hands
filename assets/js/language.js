(function () {
  'use strict';
  var language = localStorage.getItem('midas-language') || 'en';
  var translations = {
    'Каталог': 'Catalog', 'Рукопожатия': 'Handshakes', 'Как это работает': 'How it works',
    'Поиск по каталогу': 'Search catalog', 'Поиск': 'Search',
    'Dota 2 · неофициальный фан-проект': 'Dota 2 · unofficial fan project',
    'Узнай, сколько связей отделяет тебя от любимого стримера или про-игрока,': 'Find out how many connections separate you from your favorite streamer or pro player,',
    'и изучи каталог легенд Dota 2 с прямыми ссылками на Steam, Twitch и YouTube.': 'and browse Dota 2 legends with direct links to Steam, Twitch, and YouTube.',
    'Рассчитать рукопожатия': 'Find handshakes', 'Смотреть каталог': 'Browse catalog',
    'Персон': 'People', 'Про-игроков': 'Pro players', 'Стримеров': 'Streamers', 'Связей в демо-графе': 'Demo connections',
    'Цепочка рукопожатий': 'Handshake chain', 'демо': 'demo', 'ТЫ': 'YOU', 'Твой Steam': 'Your Steam',
    'старт цепочки': 'chain start', 'стример': 'streamer', 'рукопожатия': 'handshakes', 'через Steam-друзей': 'through Steam friends',
    'Про-игроки и стримеры': 'Pros and streamers',
    'Никнеймы, команды, роли и ссылки на Steam и контент. Поиск работает по нику, имени, команде и стране.': 'Nicknames, teams, roles, and links to Steam and content. Search by nickname, name, team, or country.',
    'Найти игрока, стримера или команду…': 'Find a player, streamer, or team…', 'Тип персоны': 'Person type',
    'Все': 'All', 'Про-игроки': 'Pro players', 'Стримеры': 'Streamers', 'Фильтр по роли': 'Filter by role',
    'Все роли': 'All roles', 'Керри': 'Carry', 'Мидер': 'Mid', 'Оффлейнер': 'Offlane', 'Саппорт': 'Support', 'Стрим / каст': 'Stream / cast',
    'Ничего не найдено': 'Nothing found', 'Попробуй другой запрос или сбрось фильтры.': 'Try another search or reset the filters.',
    'Сбросить фильтры': 'Reset filters', 'Калькулятор': 'Calculator', 'Сколько рукопожатий до цели?': 'How many handshakes to your target?',
    'Демо-режим': 'Demo mode', 'Демо-граф': 'Demo graph', 'От кого': 'From', 'До кого': 'To',
    'Найти цепочку': 'Find chain', 'Популярные маршруты:': 'Popular routes:',
    'Цепочка появится здесь': 'Your chain will appear here',
    'Как это работает': 'How it works', 'Три шага до рукопожатия': 'Three steps to a handshake',
    'Выбираешь цель': 'Choose a target', 'Указываешь свой Steam': 'Enter your Steam profile',
    'Получаешь цепочку': 'Get your connection chain', 'Открыть инструкцию': 'Read the guide',
    'Фанатский проект о теории рукопожатий': 'A fan project about Dota 2 connections',
    'Показано': 'Showing', 'из': 'of', 'Steam API подключён': 'Steam API connected',
    'Steam API не настроен': 'Steam API not configured', 'старт': 'start', 'цель': 'target', 'звено': 'connection',
    'уже цель': 'you are already there', 'про-игрок': 'pro player', 'Демо-маршрут': 'Demo route',
    'Рукопожатия до': 'Handshake path to', 'Твой Steam ID или ссылка на профиль': 'Your Steam ID or profile URL',
    'Цель из каталога': 'Catalog target', 'Рассчитать через Steam': 'Calculate via Steam',
    'Steam API пока не подключён.': 'Steam API is not configured yet.',
    'Сайт статический (GitHub Pages), поэтому ключ Steam нельзя хранить в браузере. Задеплой бесплатный Cloudflare Worker из папки': 'This is a static GitHub Pages site, so the Steam key cannot be stored in the browser. Deploy the free Cloudflare Worker from',
    'укажи его URL в': 'set its URL in',
    'и здесь появится реальный расчёт по друзьям Steam.': 'to enable real Steam-friend chain searches.',
    'Инструкция по подключению Steam API →': 'Steam API setup guide →',
    'Демо-граф построен на публичных связях: тиммейты, стримерская сцена, кастеры. Это не реальный список друзей Steam.': 'The demo graph uses illustrative connections between teammates, streamers, and casters. It is not a real Steam friends list.',
    '1 рукопожатие — прямая дружба в Steam. 2 — через одного общего друга. Цепочка ищется поиском в ширину (BFS).': '1 handshake means direct Steam friendship. 2 means one mutual friend. The shortest chain is found with breadth-first search (BFS).',
    'Выбери старт и цель в демо-режиме или подключи Steam API, чтобы посчитать рукопожатия от своего аккаунта.': 'Choose a start and target in demo mode, or connect Steam API to find a chain from your account.',
    'Открываешь карточку стримера или про-игрока в каталоге и нажимаешь «Рукопожатия» — цель автоматически подставится в калькулятор.': 'Open a streamer or pro player card and click “Handshake path” to set them as the calculator target.',
    'Вставляешь ссылку на профиль или SteamID64. Бэкенд через Steam Web API получает список друзей и ищет кратчайшую цепочку до цели.': 'Enter your profile URL or SteamID64. The backend uses Steam Web API to find the shortest chain to your target.',
    'Сайт строит маршрут «ты → друг → друг друга → … → цель» и показывает количество рукопожатий. Чем меньше шагов — тем ближе легенда.': 'The site builds a route “you → friend → friend of a friend → … → target” and shows the number of handshakes.',
    'Хочешь реальные рукопожатия через Steam API?': 'Want real connections through Steam API?',
    'В проекте уже есть готовый Cloudflare Worker: он хранит Steam API key на сервере, резолвит vanity-ссылки, тянет друзей через': 'The project includes a Cloudflare Worker that securely stores your Steam API key, resolves vanity URLs, fetches friends through',
    'и ищет кратчайший путь. Нужно только получить бесплатный Steam Web API key и задеплоить воркер.': 'and finds the shortest path. You only need a free Steam Web API key and a deployed Worker.',
    'Открыть инструкцию': 'Open setup guide',
    'Маршрут построен по условному графу связей (тиммейты, стримерская сцена, кастеры), а не по реальному списку друзей Steam.': 'This route uses illustrative connections (teammates, streamers, casters), not a real Steam friends list.',
    'Для настоящего расчёта подключи Steam API —': 'For real searches, connect Steam API —',
    'инструкция здесь': 'setup guide here',
    'Цепочка построена по публичным спискам друзей через Steam Web API (GetFriendList).': 'This chain uses public Steam Web API friend lists (GetFriendList).',
    'Если у кого-то из участников профиль или список друзей закрыт, маршрут может не найтись.': 'The route may not be found if a participant has a private profile or friends list.',
    'Не связан с Valve Corporation. Dota 2, Steam и логотипы Valve являются товарными знаками Valve Corporation.': 'Not affiliated with Valve Corporation. Dota 2, Steam, and Valve logos are trademarks of Valve Corporation.',
    'Данные о киберспортсменах собраны из открытых источников (Liquipedia) и могут быть неактуальны.': 'Esports player data comes from public sources (Liquipedia) and may be outdated.'
  };
  function translateText(node) {
    var value = node.nodeValue.trim();
    if (!value) return;
    if (translations[value]) {
      node.nodeValue = node.nodeValue.replace(value, translations[value]);
      return;
    }
    if (value.indexOf('Показано ') === 0) {
      node.nodeValue = node.nodeValue.replace(/Показано\s+(\d+)\s+из\s+(\d+)/, 'Showing $1 of $2');
    }
  }
  function applyLanguage() {
    document.documentElement.lang = language;
    document.querySelectorAll('[data-language]').forEach(function (button) {
      button.classList.toggle('is-active', button.dataset.language === language);
      button.setAttribute('aria-pressed', String(button.dataset.language === language));
    });
    if (language === 'en') {
      var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) translateText(walker.currentNode);
      document.querySelectorAll('[placeholder], [title]').forEach(function (element) {
        ['placeholder', 'title'].forEach(function (attribute) {
          if (translations[element.getAttribute(attribute)]) element.setAttribute(attribute, translations[element.getAttribute(attribute)]);
        });
      });
    }
  }
  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-language]');
    if (!button) return;
    localStorage.setItem('midas-language', button.dataset.language);
    location.reload();
  });
  applyLanguage();
  if (language === 'en') new MutationObserver(function (records) {
    records.forEach(function (record) {
      record.addedNodes.forEach(function (node) {
        if (node.nodeType === Node.TEXT_NODE) translateText(node);
        else if (node.nodeType === Node.ELEMENT_NODE) {
          var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) translateText(walker.currentNode);
        }
      });
    });
  }).observe(document.body, { childList: true, subtree: true });
})();
