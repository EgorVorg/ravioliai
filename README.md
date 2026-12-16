# RavioliAI

Личное приложение для автоматической сборки меню на неделю: профиль питания (предпочтения, аллергии, фильтры), каталог рецептов, план по дням, рецепты и сводный список покупок.

## Важно про аллергии

Приложение — не медицинский инструмент. Оно исключает рецепты по тегам аллергенов, указанным в каталоге ингредиентов, но не учитывает перекрёстное загрязнение и пометки «может содержать следы». Проверяйте составы на упаковках. Аллергенные теги ингредиентов — в `src/lib/server/seed-data/ingredients.ts`.

## Стек

- SvelteKit 2 + Svelte 5 + TypeScript, adapter-node
- Tailwind CSS 4 и shadcn-svelte (пресет `b6ZR0yFgO`, каноническая палитра mauve)
- SQLite через better-sqlite3 + Drizzle ORM (`DATABASE_PATH`, по умолчанию `data/app.db`)
- BullMQ + Redis (`REDIS_URL`, по умолчанию `redis://127.0.0.1:6379`), очередь `plan-generation`
- LLM в рантайме не используется: рецепты берутся только из собственной базы

## Требования

- Node 24+ и npm
- Redis (локально или в Docker)
- Docker + Docker Compose — для запуска одной командой

## Локальный запуск

```sh
npm install
npm run db:migrate
npm run db:seed
```

Redis (если нет своего):

```sh
docker run --rm -d -p 6379:6379 --name ravioli-redis redis:7-alpine
```

Затем в двух терминалах:

```sh
npm run worker
npm run dev
```

Откройте http://localhost:5173: заполните профиль на `/profile`, нажмите «Собрать меню» на странице плана, откройте рецепт и вкладку «Покупки».

## Запуск в Docker

```sh
docker compose up --build -d
```

Приложение: http://localhost:3000. Сервис `app` при старте применяет миграции и загружает seed, `worker` ждёт готовности `app` и запускает обработчик очереди. База лежит в volume `app-data` (`/data/app.db`).

`ORIGIN=http://localhost:3000` обязателен для adapter-node: без него он считает, что приложение работает за HTTPS-прокси, и формы получают ошибку «Cross-site POST form submissions are forbidden». Если открываете приложение не по `http://localhost:3000`, поправьте `ORIGIN` в `docker-compose.yml` (и, при необходимости, `trustedOrigins` в `svelte.config.js`). При локальном запуске `node build` тоже задайте `ORIGIN` (например, `http://localhost:3000`).

Остановить: `docker compose down`. Полностью сбросить базу: `docker compose down -v` (удалит volume).

## Переменные окружения

| Переменная | Назначение | По умолчанию |
| --- | --- | --- |
| `DATABASE_PATH` | файл SQLite | `data/app.db` |
| `REDIS_URL` | подключение к Redis | `redis://127.0.0.1:6379` |
| `PORT`, `HOST` | адрес production-сервера adapter-node | `3000`, `0.0.0.0` (в Docker) |
| `ORIGIN` | внешний адрес приложения для adapter-node и проверки CSRF форм | `http://localhost:3000` в Docker |

## Рецепты

Сидовый каталог (153 ингредиента, 64 рецепта) лежит в `src/lib/server/seed-data/`:

- `ingredients.ts` — ингредиенты, аллергены, синонимы, замены, `pantry`-флаги;
- `recipes/breakfast.ts`, `lunch.ts`, `dinner.ts`, `snacks.ts` — рецепты (единицы ингредиентов берутся из каталога);
- `catalog.ts` — сборка полного каталога.

Чтобы добавить или изменить рецепт, отредактируйте файлы в `seed-data/recipes/`, проверьте `npm test -- src/lib/server/seed-data/catalog.test.ts` и выполните `npm run db:seed` (seed идемпотентен). UI-редактора рецептов в этой версии нет. Миграции — в `drizzle/`; `npm run db:generate` генерирует новые через drizzle-kit.

## Сброс базы локально

```sh
rm data/app.db   # Windows: Remove-Item data/app.db
npm run db:migrate
npm run db:seed
```

## Проверки

```sh
npm test
npm run check
npm run build
npm run lint
```

## Что не входит в эту версию

- Ассортимент ближайших магазинов и подсказки замены (этап 2; в v1 список покупок без магазинов).
- Многопользовательский режим, авторизация, мобильное приложение.
- Калории, БЖУ, бюджет.
- Автоматическая сборка по расписанию и напоминания.
- Уведомления и синхронизация между устройствами.
