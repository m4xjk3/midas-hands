# Dota 2 Handshakes

Неофициальный фанатский сайт «теория рукопожатий» для Dota 2: каталог про-игроков и стримеров
со ссылками на Steam, Twitch, YouTube и Telegram + калькулятор цепочек друзей через Steam API.

**Живая версия:** <https://m4xjk3.github.io/dota-handshakes/>

## Что умеет

- 47 карточек: 33 про-игрока и 14 стримеров/кастеров (Yatoro, Collapse, Ame, Dendi, Stray228, Dread, NS, Gorgc и др.);
- поиск по нику, имени, команде и стране + фильтры по типу и роли;
- прямые ссылки на Steam-профили, Twitch, YouTube и Telegram;
- **демо-режим рукопожатий**: BFS по заранее заданному графу связей (тиммейты, сцена, кастеры);
- **режим Steam API**: реальный поиск кратчайшей цепочки друзей Steam через Cloudflare Worker;
- адаптивная тёмная esports-тема, без сборки и зависимостей фронтенда.

## Структура

```
.
├── index.html
├── config.js                  # apiBase воркера, ссылки на репозиторий/сайт
├── assets/
│   ├── css/style.css
│   ├── img/logo.svg
│   └── js/
│       ├── data.js            # каталог персон + демо-граф
│       ├── handshakes.js      # BFS, парсинг Steam-ссылок, вызов API
│       └── app.js             # каталог, фильтры, UI рукопожатий
├── docs/STEAM_API.md          # инструкция: ключ Steam, Worker, API, ограничения
├── worker/                    # Cloudflare Worker прокси для Steam Web API
│   ├── src/index.js
│   ├── wrangler.toml
│   └── package.json
└── .nojekyll                  # чтобы GitHub Pages не трогал файлы через Jekyll
```

## Как включить реальные рукопожатия через Steam

GitHub Pages — статический хостинг, поэтому ключ Steam нельзя держать в браузере.
В репозитории уже готов Cloudflare Worker, который прячет ключ и считает BFS по друзьям.

1. Получи бесплатный Steam Web API key: <https://steamcommunity.com/dev/apikey>.
2. Задеплой воркер:

   ```bash
   cd worker
   npm install
   npx wrangler login
   npx wrangler secret put STEAM_API_KEY
   npx wrangler deploy
   ```

3. Пропиши URL воркера в `config.js` → `apiBase` и запушь изменения в `main`.
4. Подробности, примеры запросов, ограничения приватности и лимиты — в
   [`docs/STEAM_API.md`](docs/STEAM_API.md).

Пока `apiBase` пустой, сайт работает в демо-режиме и показывает вкладку Steam API с подсказкой.

## Локальный запуск

```bash
python3 -m http.server 8080
# открыть http://localhost:8080
```

## Обновление каталога

Данные лежат в `assets/js/data.js`. Чтобы добавить персону, скопируй объект из массива `people`:

```js
{
  "id": "nickname",
  "nick": "Nickname",
  "name": "Имя Фамилия",
  "country": "RU",
  "countryName": "Россия",
  "team": "Команда",
  "type": "pro",                 // "pro" | "streamer"
  "roles": ["carry", "mid"],     // carry, mid, offlane, support, stream
  "tags": ["Чемпион TI"],
  "aliases": [],
  "steamId": "7656119...",
  "steamUrl": "https://steamcommunity.com/profiles/7656119...",
  "twitch": "https://www.twitch.tv/...",
  "youtube": "",
  "telegram": ""
}
```

`demoEdges` — пары `id` для демо-графа. Это **не** реальные друзья Steam, а иллюстративные
связи (тиммейты, стримерская сцена), которые нужны, чтобы калькулятор работал без API.

## Источники данных и дисклеймер

- Никнеймы, команды, роли, Twitch/YouTube/Telegram — из открытых страниц Liquipedia (Dota 2 wiki).
- Steam-ссылки про-игроков собраны по Dota account ID из Liquipedia; Stray228 — публичный Steam-профиль.
- Данные могли устареть: составы команд и ссылки меняются, проверяйте перед публикацией.
- Проект не связан с Valve Corporation. Dota 2, Steam и логотипы Valve — товарные знаки Valve Corporation.
- Демо-граф не является утверждением о реальной дружбе кого-либо с кем-либо.
