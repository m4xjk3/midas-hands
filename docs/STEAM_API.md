# Рукопожатия через Steam API — как это реализовано и как включить

Сайт на GitHub Pages — полностью статический, поэтому в браузере нельзя держать `STEAM_API_KEY`
и напрямую ходить в Steam Web API (там нет CORS для браузера, а ключ был бы виден всем).
В проекте уже лежит готовый прокси: **Cloudflare Worker** в папке [`worker/`](../worker).
Он хранит ключ в секрете, добавляет CORS и считает кратчайшую цепочку друзей.

```
Браузер (GitHub Pages)  →  Cloudflare Worker  →  Steam Web API
   каталог, UI, BFS по      прячет API key,       GetFriendList
   демо-графу               CORS, кэш, BFS       GetPlayerSummaries
                                                  ResolveVanityURL
```

## Что такое рукопожатие

- **0 рукопожатий** — ты и есть цель.
- **1 рукопожатие** — цель у тебя в друзьях Steam.
- **2 рукопожатия** — у тебя есть общий друг с целью.
- **N рукопожатий** — кратчайшая цепочка `ты → … → цель` из N рёбер графа друзей.

Цепочка ищется **BFS (поиск в ширину)** от твоего SteamID к SteamID цели. Список друзей цели
не нужен: обход идёт от тебя, поэтому достаточно, чтобы твой список друзей и списки друзей
промежуточных звеньев были публичными.

## Шаг 1. Получи бесплатный Steam Web API key

1. Открой <https://steamcommunity.com/dev/apikey> и войди в Steam.
2. Укажи домен — для теста подойдёт `localhost` или `dota-handshakes.workers.dev`.
3. Скопируй ключ. **Никому его не показывай и не вставляй в `config.js` или другие файлы репозитория.**

## Шаг 2. Задеплой Cloudflare Worker

Нужен Node.js 18+ и бесплатный аккаунт Cloudflare (карта не требуется).

```bash
cd worker
npm install
npx wrangler login
npx wrangler secret put STEAM_API_KEY
# вставь ключ из шага 1 и нажми Enter

# по желанию: ограничь CORS своим сайтом в worker/wrangler.toml
# ALLOWED_ORIGINS = "https://m4xjk3.github.io"

npx wrangler deploy
```

После деплоя Wrangler выведет URL вида
`https://dota-handshakes-api.твой-субдомен.workers.dev`.

Проверь, что Worker жив и ключ подхватился:

```bash
curl https://dota-handshakes-api.твой-субдомен.workers.dev/health
# {"ok":true,"service":"dota-handshakes-api","configured":true,...}
```

## Шаг 3. Подключи Worker к сайту

В корне проекта открой `config.js` и укажи `apiBase`:

```js
window.DOTA_HANDSHAKE_CONFIG = {
  apiBase: "https://dota-handshakes-api.твой-субдомен.workers.dev",
  repoUrl: "https://github.com/m4xjk3/dota-handshakes",
  siteUrl: "https://m4xjk3.github.io/dota-handshakes/"
};
```

Закоммить и запушь изменения в ветку `main` — GitHub Pages обновится автоматически.
После этого в блоке «Рукопожатия» станет доступна вкладка **Steam API**: вводишь свой SteamID64
или ссылку на профиль, выбираешь цель из каталога и получаешь реальную цепочку.

## Как проверить API вручную

```bash
# от SteamID64
curl "https://dota-handshakes-api.твой-субдомен.workers.dev/api/handshake?from=76561198050048063&to=76561198281846390&maxDepth=3"

# от vanity-имени (например, stray228)
curl "https://dota-handshakes-api.твой-субдомен.workers.dev/api/handshake?vanity=stray228&to=76561198281846390&maxDepth=3"
```

Успешный ответ:

```json
{
  "ok": true,
  "from": "76561198050048063",
  "to": "76561198281846390",
  "distance": 2,
  "maxDepth": 3,
  "truncated": false,
  "visited": 18,
  "path": [
    { "steamid": "76561198050048063", "persona": "Dread", "avatar": "https://...", "profileUrl": "https://steamcommunity.com/profiles/..." },
    { "steamid": "7656119...", "persona": "Промежуточный друг", "avatar": "https://...", "profileUrl": "https://steamcommunity.com/profiles/..." },
    { "steamid": "76561198281846390", "persona": "Yatoro", "avatar": "https://...", "profileUrl": "https://steamcommunity.com/profiles/..." }
  ]
}
```

Ошибки возвращаются в виде `{"ok":false,"error":{"code":"...","message":"..."}}`:

| HTTP | code | Что значит |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Неверный формат SteamID / vanity / отсутствуют параметры |
| 403 | `FRIENDS_PRIVATE` | Список друзей закрыт настройками приватности Steam |
| 404 | `PROFILE_NOT_FOUND` | Steam не нашёл профиль |
| 404 | `NO_PATH` | Цепочка не найдена за указанную глубину / лимит узлов |
| 429 | `RATE_LIMIT` | Steam временно ограничил запросы |
| 503 | `NOT_CONFIGURED` | В Worker не задан `STEAM_API_KEY` |
| 502 | `UPSTREAM_ERROR` | Steam Web API вернул ошибку |

### Параметры запроса

| Параметр | По умолчанию | Описание |
| --- | --- | --- |
| `from` | — | SteamID64 (17 цифр, начинается с `7656119`) |
| `vanity` | — | Vanity-имя из `steamcommunity.com/id/...` (альтернатива `from`) |
| `to` | — | SteamID64 цели (обязательно) |
| `maxDepth` | `3` | Максимальное число рукопожатий (1–4) |
| `maxVisited` | `35` | Сколько узлов-друзей раскрывать (1–44) |

## Важные ограничения (честно)

1. **Приватность Steam.** `ISteamUser/GetFriendList` возвращает друзей только у профилей
   с открытым списком друзей. Если у тебя или у промежуточного звена список скрыт, Worker
   получит `FRIENDS_PRIVATE` или пропустит это звено. Список друзей цели не требуется.
2. **Лимит бесплатного Worker.** На бесплатном плане Cloudflare — 50 исходящих subrequest'ов
   на один запуск. Поэтому по умолчанию `maxDepth=3` и `maxVisited=35`: один запрос за друзьями
   старта + до 34 запросов за друзьями друзей + запрос `GetPlayerSummaries`. Кэш Cloudflare
   (`cf.cacheTtl`) ускоряет повторные запросы. Для больших глубин нужен платный план, KV-кэш
   или собственная предвычисленная база графа.
3. **Не все цепочки находятся.** Это нормально: если общий друг скрыт или цепочка длиннее
   `maxDepth`, вернётся `NO_PATH`. Для демонстрации всегда остаётся вкладка «Демо-граф».
4. **Не храни ключ во фронтенде.** `config.js`, `assets/js/*` и GitHub Pages публичны.
   Ключ живёт только в секрете Worker (`wrangler secret put STEAM_API_KEY`).
5. **Для публичного продакшена** добавь rate limiting / Cloudflare Turnstile, чтобы Worker
   не использовали чужие сайты, и по желанию замени ручной ввод SteamID на **Steam OpenID**:
   редирект на `https://steamcommunity.com/openid/login`, проверка `check_authentication`
   на стороне Worker, из `openid.claimed_id` берётся SteamID64. Это избавит пользователя
   от копирования ссылки на профиль.

## Локальная разработка

```bash
# терминал 1 — Worker с локальным секретом
cd worker
echo "STEAM_API_KEY=твой_ключ" > .dev.vars
npx wrangler dev
# по умолчанию http://localhost:8787

# терминал 2 — статический сайт
python3 -m http.server 8080
# открыть http://localhost:8080
```

Для локального Worker в `config.js` временно укажи `apiBase: "http://localhost:8787"`.
Не коммить `.dev.vars` — он уже в `.gitignore`.
