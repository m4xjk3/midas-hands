# Cloudflare Worker: Dota 2 Handshakes API

Прокси для Steam Web API. Инструкция по деплою и контракт API — в [`../docs/STEAM_API.md`](../docs/STEAM_API.md).

Кратко:

```bash
npm install
npx wrangler login
npx wrangler secret put STEAM_API_KEY
npx wrangler deploy
```

Локально:

```bash
echo "STEAM_API_KEY=твой_ключ" > .dev.vars
npx wrangler dev
```

`.dev.vars` и `node_modules/` не должны попадать в git.
