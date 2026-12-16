# RavioliAI

Личное приложение для автоматического планирования меню на неделю: профиль питания, каталог рецептов, план и список покупок.

## Стек

- SvelteKit 2 + Svelte 5 + TypeScript, adapter-node
- Tailwind CSS 4 и shadcn-svelte (пресет `b6ZR0yFgO`)
- SQLite через better-sqlite3 + Drizzle ORM
- BullMQ + Redis (`REDIS_URL`, по умолчанию `redis://127.0.0.1:6379`), очередь `plan-generation`

## Команды

```sh
npm install          # установить зависимости
npm run dev          # запустить dev-сервер
npm run build        # собрать приложение (adapter-node)
npm run preview      # посмотреть production-сборку
npm run check        # проверить типы
npm test             # запустить тесты
npm run worker       # запустить воркер генерации плана
npm run db:generate  # сгенерировать миграции Drizzle
npm run db:migrate   # применить миграции
npm run db:seed      # заполнить базу
```

Для локального запуска нужен Node 24+ и Redis. Порт Redis задаётся переменной окружения `REDIS_URL`.
