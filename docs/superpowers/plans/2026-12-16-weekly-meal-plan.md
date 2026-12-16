# Недельное меню и список покупок — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Личный веб-сервис, который по профилю (предпочтения, аллергии, фильтры) собирает меню на неделю из собственной базы рецептов и сводный список покупок.

**Architecture:** SvelteKit-приложение (UI + серверные load/actions/endpoints) и отдельный worker пишут в общий SQLite-файл через Drizzle. Задачу генерации ставит в BullMQ (Redis) приложение, забирает воркер. Чистые функции домена — фильтры, точная проверка выполнимости + оптимизация плана, агрегация покупок — не зависят от SvelteKit и тестируются отдельно.

**Tech Stack:** SvelteKit 2 + Svelte 5, TypeScript, Tailwind CSS, shadcn-svelte (пресет `b6ZR0yFgO`), adapter-node, Drizzle ORM + better-sqlite3, BullMQ + ioredis, zod, tsx, vitest, Docker Compose.

**Spec:** `docs/superpowers/specs/2026-12-16-weekly-meal-plan-design.md`

## Global Constraints

- Один пользователь, локальный запуск; авторизации, ролей и синхронизации нет.
- Пакетный менеджер — npm (pnpm в окружении нет); Node 24+. Команды: `npm test`, `npm run check`, `npm run build`.
- SQLite через better-sqlite3 + Drizzle; путь из `DATABASE_PATH`, по умолчанию `data/app.db`. Redis из `REDIS_URL`, по умолчанию `redis://127.0.0.1:6379`. Очередь `plan-generation`.
- Визуальное оформление задаёт shadcn-svelte пресет `--preset b6ZR0yFgO`; не заменять его своим и не переопределять цвета/радиусы на вкус.
- Весь видимый пользователю текст — по-русски.
- `weekStart` — строка `YYYY-MM-DD`, всегда понедельник; 7 дней. Приёмы: `breakfast | lunch | dinner | snack`.
- Аллергены: 14 кодов из `ALLERGENS`; фильтр жёсткий по ингредиентам, включая «по вкусу» (`amount = null`). Диета выводится из категорий ингредиентов. «Не люблю» — жёсткое исключение, «люблю» — только повышение оценки.
- Рецепт встречается в неделе не более одного раза. `failed` — только при доказанной неосуществимости (паросочетание). Никаких тихих повторов и ослабления фильтров.
- У плана активный результат (`seed`, `profileSnapshot`, `readyAt`, слоты) и pending-попытка разделены. Неудачная пересборка не меняет активные поля и слоты.
- LLM в рантайме нет. Магазины (этап 2) в этот план не входят.
- Модули, которые импортируют worker/scripts, используют только относительные импорты (без `$lib`) и не импортируют `$app/*`, `$env/*`. В route-файлах SvelteKit можно `$lib`/`$app`.
- Коммит после каждой задачи.

## Review Focus

These are the failure modes the spec implies but no happy-path test exercises; each has a test in the owning task.

1. Устаревшая попытка генерации не должна перетирать более новую (Task 14).
2. Правка профиля после постановки задачи не должна влиять на pending-попытку и список покупок (Task 14).
3. Недоступный Redis при нажатии «Собрать меню» не должен оставлять план в вечном «Собираем…» и не должен терять старый план (Task 14).
4. Переход дат через границу года и вычисление «ближайшего понедельника» (Task 2).
5. Аллерген/нелюбимый ингредиент, указанный «по вкусу», всё равно исключает рецепт (Tasks 12 и 13).

---

### Task 1: Каркас проекта

**Files:**
- Create: весь скелет SvelteKit (`src/`, `static/`, `svelte.config.js`, `vite.config.ts`, `tsconfig.json`, `package.json`), `components.json`, `src/lib/components/ui/**`, `src/lib/utils.ts`
- Modify: `.gitignore`, `package.json` (скрипты), `svelte.config.js` (adapter-node)

**Interfaces:**
- Produces: скрипты `npm run dev`, `build`, `check`, `test`, `worker`, `db:migrate`, `db:seed`, `db:generate`; настроенный shadcn-svelte с пресетом; adapter-node.

- [ ] **Step 1: Создать проект.** В корне репозитория (там уже есть `docs/` и `.git/`):

```bash
npx sv create . --template minimal --types ts --add prettier eslint vitest tailwindcss --install npm --no-dir-check
```

Если CLI откажется работать в непустой папке — выполнить его во временной папке и перенести сгенерированное в корень, не трогая `docs/` и `.git/`.

- [ ] **Step 2: Зависимости.**

```bash
npm install @sveltejs/adapter-node drizzle-orm better-sqlite3 bullmq ioredis zod
npm install -D drizzle-kit tsx @types/better-sqlite3 @types/node
```

- [ ] **Step 3: adapter-node.** В `svelte.config.js`: `import adapter from '@sveltejs/adapter-node'` и `kit: { adapter: adapter() }` (остальное из шаблона сохранить).

- [ ] **Step 4: shadcn-svelte с пресетом.**

```bash
npx shadcn-svelte@latest init --preset b6ZR0yFgO
npx shadcn-svelte@latest add button card input label checkbox select tabs badge alert separator skeleton textarea
```

Проверка: существует `components.json`, компоненты лежат в `src/lib/components/ui/`, в CSS темы видны токены пресета. Если `shadcn-svelte` не принимает код пресета, декодировать его `npx shadcn@latest preset decode b6ZR0yFgO` и перенести значения в тему shadcn-svelte; оформление не подменять.

- [ ] **Step 5: Скрипты.** В `package.json`:

```json
"worker": "tsx src/worker.ts",
"db:generate": "drizzle-kit generate",
"db:migrate": "tsx scripts/migrate.ts",
"db:seed": "tsx scripts/seed.ts",
"test": "vitest run",
"check": "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json"
```

В `.gitignore` добавить `data/` и `.env`.

- [ ] **Step 6: Проверка.**

```bash
npm run build
```

Ожидается: сборка успешна. Проверить `npm run check` — ошибок типов нет (заглушка шаблона).

- [ ] **Step 7: Коммит.**

```bash
git add -A
git commit -m "chore: scaffold SvelteKit app with shadcn preset"
```

---

### Task 2: Общие типы, подписи, даты

**Files:**
- Create: `src/lib/domain/types.ts`, `src/lib/domain/labels.ts`, `src/lib/domain/dates.ts`, `src/lib/domain/dates.test.ts`

**Interfaces:**
- Produces (используют все последующие задачи):

```ts
// types.ts
export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type Meal = (typeof MEALS)[number];

export const ALLERGENS = ['milk', 'eggs', 'fish', 'seafood', 'tree_nuts', 'peanuts', 'gluten',
  'soy', 'sesame', 'mustard', 'celery', 'lupin', 'molluscs', 'sulphites'] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const UNITS = ['g', 'ml', 'pcs'] as const;
export type Unit = (typeof UNITS)[number];

export const INGREDIENT_CATEGORIES = ['vegetables', 'fruits', 'meat', 'fish', 'seafood', 'dairy',
  'eggs', 'honey', 'grains', 'legumes', 'nuts', 'spices', 'other'] as const;
export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

export const DIETS = ['none', 'vegetarian', 'vegan'] as const;
export type Diet = (typeof DIETS)[number];

export const PLAN_STATUSES = ['queued', 'generating', 'ready', 'failed'] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

export interface ProfileSnapshot {
  servings: number;
  meals: Meal[];
  diet: Diet;
  maxCookTimeMin: number | null;
  allergens: Allergen[];
  likedIngredientIds: string[];
  dislikedIngredientIds: string[];
  likedCuisines: string[];
}

export interface Ingredient {
  id: string; name: string; category: IngredientCategory; defaultUnit: Unit;
  allergens: Allergen[]; synonyms: string[]; substitutes: string[]; pantry: boolean;
}

export interface RecipeIngredient {
  ingredientId: string; amount: number | null; unit: Unit; note?: string;
}

export interface Recipe {
  id: string; title: string; description: string; mealTypes: Meal[]; cuisine: string;
  cookTimeMin: number; servings: number; steps: string[]; ingredients: RecipeIngredient[];
}

export interface Catalog { ingredients: Ingredient[]; recipes: Recipe[]; }

export interface PlanSlot { dayIndex: number; meal: Meal; recipeId: string; }

export type PlanResult =
  | { ok: true; slots: PlanSlot[] }
  | { ok: false; error: string; missing: Meal[] };

export interface ShoppingItem {
  ingredientId: string; name: string; category: IngredientCategory; amount: number; unit: Unit;
}
```

- Produces (labels.ts): `MEAL_LABELS: Record<Meal, string>`, `ALLERGEN_LABELS: Record<Allergen, string>`, `CATEGORY_LABELS: Record<IngredientCategory, string>`, `DIET_LABELS: Record<Diet, string>` с русскими подписями («Завтрак», «Молоко», «Овощи», «Без ограничений» и т.д.).
- Produces (dates.ts):

```ts
export function isDateOnly(value: string): boolean;
export function toDateString(date: Date): string;        // локальные компоненты даты → YYYY-MM-DD
export function addDays(dateOnly: string, days: number): string;
export function mondayOf(dateOnly: string): string;      // понедельник недели даты
export function upcomingMonday(today: string): string;   // сегодня, если сегодня пн, иначе следующий пн
export function weekDates(weekStart: string): string[];  // 7 дат, начиная с weekStart
```

- [ ] **Step 1: Написать teсты дат** `src/lib/domain/dates.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { addDays, isDateOnly, mondayOf, toDateString, upcomingMonday, weekDates } from './dates';

it('validates date-only strings', () => {
  expect(isDateOnly('2026-12-16')).toBe(true);
  expect(isDateOnly('2026-13-01')).toBe(false);
  expect(isDateOnly('16.12.2026')).toBe(false);
});

it('formats a local date', () => {
  expect(toDateString(new Date(2026, 11, 16))).toBe('2026-12-16');
});

it('computes Mondays and the upcoming Monday', () => {
  expect(mondayOf('2026-12-16')).toBe('2026-12-14');
  expect(upcomingMonday('2026-12-16')).toBe('2026-12-21');
  expect(upcomingMonday('2026-12-21')).toBe('2026-12-21');
});

it('crosses the year boundary', () => {
  expect(addDays('2026-12-28', 5)).toBe('2027-01-02');
  expect(weekDates('2026-12-28')).toEqual([
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
    '2027-01-01', '2027-01-02', '2027-01-03'
  ]);
});
```

- [ ] **Step 2: Запустить — падает** (`npm test -- src/lib/domain/dates.test.ts` — модуль ещё не существует).

- [ ] **Step 3: Реализовать** `types.ts`, `labels.ts`, `dates.ts`. В `dates.ts` арифметика по датам — через UTC-полночь (`new Date(`${dateOnly}T00:00:00Z`)`), чтобы не зависеть от переходов времени; `toDateString` — через локальные `getFullYear/getMonth/getDate`.

- [ ] **Step 4: Тесты проходят.** `npm test` — PASS.

- [ ] **Step 5: Коммит.** `git add src/lib/domain && git commit -m "feat: shared domain types, labels and date helpers"`.

---

### Task 3: Валидация каталога и тестовые фабрики

**Files:**
- Create: `src/lib/server/domain/catalog.ts`, `src/lib/server/domain/catalog.test.ts`, `src/lib/server/domain/fixtures.ts`

**Interfaces:**
- Produces: `validateCatalog(catalog: Catalog): string[]` — пустой массив значит «валиден», иначе русские описания проблем.
- Produces (fixtures.ts): `makeIngredient(id: string, overrides?: Partial<Ingredient>): Ingredient` (дефолты: `name = id`, `category = 'other'`, `defaultUnit = 'g'`, пустые массивы, `pantry = false`) и `makeRecipe(id: string, overrides?: Partial<Recipe>): Recipe` (дефолты: `title = id`, `description = ''`, `mealTypes = ['lunch']`, `cuisine = 'русская'`, `cookTimeMin = 30`, `servings = 2`, `steps = ['Приготовить']`, `ingredients = []`).

**Правила валидации:** уникальные id и названия ингредиентов; уникальные id и названия рецептов; `substitutes` ссылаются на существующие ингредиенты; у рецепта непустые `mealTypes`, непустые `steps` (без пустых строк), `servings >= 1`, `cookTimeMin >= 1`; каждый `recipeIngredient.ingredientId` существует; `amount` — `null` или `> 0`; `unit` равен `ingredient.defaultUnit`. Сообщения содержат id/название рецепта и проблему.

- [ ] **Step 1: Написать тесты** `catalog.test.ts`:

```ts
import { it, expect } from 'vitest';
import { validateCatalog } from './catalog';
import { makeIngredient, makeRecipe } from './fixtures';

function validCatalog() {
  return {
    ingredients: [makeIngredient('tomato', { category: 'vegetables' })],
    recipes: [makeRecipe('salad', { ingredients: [{ ingredientId: 'tomato', amount: 100, unit: 'g' }] })]
  };
}

it('accepts a valid catalog', () => {
  expect(validateCatalog(validCatalog())).toEqual([]);
});

it('reports dangling ingredient references', () => {
  const c = validCatalog();
  c.recipes[0]!.ingredients[0]!.ingredientId = 'nope';
  expect(validateCatalog(c).join('\n')).toMatch(/salad.*nope/);
});

it('requires the recipe unit to equal the ingredient default unit', () => {
  const c = validCatalog();
  c.recipes[0]!.ingredients[0]!.unit = 'ml' as 'g';
  expect(validateCatalog(c)).not.toEqual([]);
});

it('rejects non-positive amounts but allows null', () => {
  const c = validCatalog();
  c.recipes[0]!.ingredients[0]!.amount = 0;
  expect(validateCatalog(c)).not.toEqual([]);
  c.recipes[0]!.ingredients[0]!.amount = null;
  expect(validateCatalog(c)).toEqual([]);
});

it('rejects empty steps, empty mealTypes, duplicate titles and unknown substitutes', () => {
  const emptySteps = validCatalog();
  emptySteps.recipes[0]!.steps = [];
  expect(validateCatalog(emptySteps)).not.toEqual([]);
  const noMeals = validCatalog();
  noMeals.recipes[0]!.mealTypes = [];
  expect(validateCatalog(noMeals)).not.toEqual([]);
  const dup = validCatalog();
  dup.recipes.push(makeRecipe('salad2', { title: 'salad' }));
  expect(validateCatalog(dup)).not.toEqual([]);
  const badSub = validCatalog();
  badSub.ingredients[0]!.substitutes = ['ghost'];
  expect(validateCatalog(badSub)).not.toEqual([]);
});
```

- [ ] **Step 2: Убедиться, что тесты падают.**
- [ ] **Step 3: Реализовать** `fixtures.ts` и `validateCatalog`.
- [ ] **Step 4: `npm test` — PASS.**
- [ ] **Step 5: Коммит** `feat: catalog validation and test fixtures`.

---

### Task 4: Каталог ингредиентов

**Files:**
- Create: `src/lib/server/seed-data/ingredients.ts`, `src/lib/server/seed-data/ingredients.test.ts`

**Interfaces:**
- Produces: `export const seedIngredients: Ingredient[]`.

**Требования к данным:** не менее 40 ингредиентов; в каждой из категорий `vegetables, fruits, meat, fish, seafood, dairy, eggs, grains, legumes, nuts, spices` есть хотя бы один ингредиент; аллергены проставлены по составу (молоко → `milk`, пшеничная мука → `gluten`, яйцо → `eggs` и т.д.); у основных ингредиентов заполнены `synonyms`; `substitutes` ссылаются на существующие id (минимум 8 связей); `pantry: true` у соли, чёрного перца, воды и растительного масла. Ингредиенты должны покрывать всё, что понадобится рецептам Tasks 5–8.

- [ ] **Step 1: Тест** `ingredients.test.ts`:

```ts
import { it, expect } from 'vitest';
import { seedIngredients } from './ingredients';

it('has unique ids, names and resolvable substitutes', () => {
  const ids = seedIngredients.map(i => i.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(new Set(seedIngredients.map(i => i.name)).size).toBe(seedIngredients.length);
  expect(seedIngredients.length).toBeGreaterThanOrEqual(40);
  const known = new Set(ids);
  for (const i of seedIngredients) {
    expect(i.allergens.every(a => typeof a === 'string')).toBe(true);
    for (const s of i.substitutes) expect(known.has(s)).toBe(true);
  }
});

it('marks basic pantry staples', () => {
  const pantry = seedIngredients.filter(i => i.pantry).map(i => i.id);
  expect(pantry).toEqual(expect.arrayContaining(['salt', 'pepper', 'water', 'oil']));
});
```

- [ ] **Step 2: Реализовать `ingredients.ts`** (id — латиница, названия — русские). Прогнать тест (сначала падает, потом PASS).
- [ ] **Step 3: Коммит** `feat: seed ingredient catalog`.

---

### Task 5: Завтраки

**Files:**
- Create: `src/lib/server/seed-data/recipes/breakfast.ts`, `breakfast.test.ts`

**Interfaces:**
- Produces: `export const breakfastRecipes: Recipe[]`.

**Требования:** не менее 12 рецептов; у каждого `mealTypes` включает `breakfast`; ингредиенты и единицы — из `seedIngredients`, количества на указанное число порций; у каждого рецепта не менее 2 шагов; блюда реально готовятся и различимы (разные кухни/основы, чтобы работало разнообразие).

- [ ] **Step 1: Тест** (шаблон для всех файлов рецептов):

```ts
import { it, expect } from 'vitest';
import { validateCatalog } from '../../domain/catalog';
import { seedIngredients } from '../ingredients';
import { breakfastRecipes } from './breakfast';

it('has at least 12 valid breakfast recipes', () => {
  expect(breakfastRecipes.length).toBeGreaterThanOrEqual(12);
  expect(breakfastRecipes.every(r => r.mealTypes.includes('breakfast'))).toBe(true);
  expect(validateCatalog({ ingredients: seedIngredients, recipes: breakfastRecipes })).toEqual([]);
});
```

- [ ] **Step 2–4:** Написать рецепты, убедиться, что тест сначала падает, затем проходит (`npm test -- src/lib/server/seed-data/recipes/breakfast.test.ts`).
- [ ] **Step 5: Коммит** `feat: seed breakfast recipes`.

---

### Task 6: Обеды

**Files:** `src/lib/server/seed-data/recipes/lunch.ts`, `lunch.test.ts`; экспорт `lunchRecipes: Recipe[]`.

Требования: ≥ 20 рецептов, `mealTypes` включает `lunch`, не менее 2 шагов, валидация проходит. Тест — как в Task 5, с порогом 20. Коммит `feat: seed lunch recipes`.

---

### Task 7: Ужины

**Files:** `src/lib/server/seed-data/recipes/dinner.ts`, `dinner.test.ts`; экспорт `dinnerRecipes: Recipe[]`.

Требования: ≥ 20 рецептов, `mealTypes` включает `dinner`, не менее 2 шагов, валидация проходит. Тест — как в Task 5, с порогом 20. Коммит `feat: seed dinner recipes`.

---

### Task 8: Перекусы

**Files:** `src/lib/server/seed-data/recipes/snacks.ts`, `snacks.test.ts`; экспорт `snackRecipes: Recipe[]`.

Требования: ≥ 8 рецептов, `mealTypes` включает `snack`, не менее 2 шагов, валидация проходит. Тест — как в Task 5, с порогом 8. Коммит `feat: seed snack recipes`.

---

### Task 9: Полный каталог и его тест

**Files:**
- Create: `src/lib/server/seed-data/recipes/index.ts`, `src/lib/server/seed-data/catalog.ts`, `src/lib/server/seed-data/catalog.test.ts`

**Interfaces:**
- Produces: `seedRecipes: Recipe[]` (все четыре массива), `seedCatalog: Catalog = { ingredients: seedIngredients, recipes: seedRecipes }`.

- [ ] **Step 1: Тест** `catalog.test.ts`:

```ts
import { it, expect } from 'vitest';
import { validateCatalog } from '../domain/catalog';
import { seedCatalog } from './catalog';

it('seed catalog is fully valid', () => {
  expect(validateCatalog(seedCatalog)).toEqual([]);
});

it('has enough recipes for every meal type', () => {
  const minimums = { breakfast: 12, lunch: 20, dinner: 20, snack: 8 } as const;
  for (const meal of Object.keys(minimums) as Array<keyof typeof minimums>) {
    const count = seedCatalog.recipes.filter(r => r.mealTypes.includes(meal)).length;
    expect(count).toBeGreaterThanOrEqual(minimums[meal]);
  }
  expect(seedCatalog.recipes.length).toBeGreaterThanOrEqual(60);
});
```

- [ ] **Step 2: Реализовать** индекс и каталог (ориентир по объёму — около 80 рецептов суммарно; тест требует минимумов и валидности), добиться PASS.
- [ ] **Step 3: Коммит** `feat: assemble seed catalog`.

---

### Task 10: Схема БД, миграции, seed-скрипт

**Files:**
- Create: `src/lib/server/db/schema.ts`, `src/lib/server/db/index.ts`, `src/lib/server/db/index.test.ts`, `src/lib/server/seed.ts`, `src/lib/server/seed.test.ts`, `drizzle.config.ts`, `scripts/migrate.ts`, `scripts/seed.ts`, сгенерированная папка `drizzle/`

**Interfaces:**
- Produces: таблицы `profile`, `ingredients`, `recipes`, `recipe_ingredients`, `plans`, `plan_slots`; `type Db`; `createDb(file: string): Db`; `getDb(): Db`; `migrateDb(db: Db, migrationsFolder?: string): void`; `seedDatabase(db: Db, catalog?: Catalog): void`.
- Правила БД: `PRAGMA foreign_keys = ON`, `journal_mode = WAL`, `busy_timeout = 5000`. `plans.week_start` — PK. Активные поля плана (`seed`, `profile_snapshot`, `ready_at`) nullable; pending-поля (`pending_attempt_id`, `pending_seed`, `pending_snapshot`, `pending_requested_at`) nullable; `status`, `last_error`, `created_at`, `updated_at`.

- [ ] **Step 1: Схема** `schema.ts` (Drizzle sqlite-core; JSON-поля — `text(..., { mode: 'json' })`, timestamp — `integer(..., { mode: 'timestamp_ms' })`):

```ts
export const profile = sqliteTable('profile', {
  id: integer('id').primaryKey(),
  servings: integer('servings').notNull(),
  meals: text('meals', { mode: 'json' }).$type<Meal[]>().notNull(),
  diet: text('diet', { enum: DIETS }).$type<Diet>().notNull(),
  maxCookTimeMin: integer('max_cook_time_min'),
  allergens: text('allergens', { mode: 'json' }).$type<Allergen[]>().notNull(),
  likedIngredientIds: text('liked_ingredient_ids', { mode: 'json' }).$type<string[]>().notNull(),
  dislikedIngredientIds: text('disliked_ingredient_ids', { mode: 'json' }).$type<string[]>().notNull(),
  likedCuisines: text('liked_cuisines', { mode: 'json' }).$type<string[]>().notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const ingredients = sqliteTable('ingredients', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  category: text('category', { enum: INGREDIENT_CATEGORIES }).$type<IngredientCategory>().notNull(),
  defaultUnit: text('default_unit', { enum: UNITS }).$type<Unit>().notNull(),
  allergens: text('allergens', { mode: 'json' }).$type<Allergen[]>().notNull(),
  synonyms: text('synonyms', { mode: 'json' }).$type<string[]>().notNull(),
  substitutes: text('substitutes', { mode: 'json' }).$type<string[]>().notNull(),
  pantry: integer('pantry', { mode: 'boolean' }).notNull(),
});

export const recipes = sqliteTable('recipes', {
  id: text('id').primaryKey(),
  title: text('title').notNull().unique(),
  description: text('description').notNull(),
  mealTypes: text('meal_types', { mode: 'json' }).$type<Meal[]>().notNull(),
  cuisine: text('cuisine').notNull(),
  cookTimeMin: integer('cook_time_min').notNull(),
  servings: integer('servings').notNull(),
  steps: text('steps', { mode: 'json' }).$type<string[]>().notNull(),
});

export const recipeIngredients = sqliteTable('recipe_ingredients', {
  recipeId: text('recipe_id').notNull().references(() => recipes.id, { onDelete: 'cascade' }),
  ingredientId: text('ingredient_id').notNull().references(() => ingredients.id),
  amount: real('amount'), // null = по вкусу
  unit: text('unit', { enum: UNITS }).$type<Unit>().notNull(),
  note: text('note'),
}, (t) => [primaryKey({ columns: [t.recipeId, t.ingredientId] })]);

export const plans = sqliteTable('plans', {
  weekStart: text('week_start').primaryKey(),
  status: text('status', { enum: PLAN_STATUSES }).$type<PlanStatus>().notNull(),
  seed: integer('seed'),
  profileSnapshot: text('profile_snapshot', { mode: 'json' }).$type<ProfileSnapshot>(),
  readyAt: integer('ready_at', { mode: 'timestamp_ms' }),
  pendingAttemptId: text('pending_attempt_id'),
  pendingSeed: integer('pending_seed'),
  pendingSnapshot: text('pending_snapshot', { mode: 'json' }).$type<ProfileSnapshot>(),
  pendingRequestedAt: integer('pending_requested_at', { mode: 'timestamp_ms' }),
  lastError: text('last_error'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const planSlots = sqliteTable('plan_slots', {
  planId: text('plan_id').notNull().references(() => plans.weekStart, { onDelete: 'cascade' }),
  dayIndex: integer('day_index').notNull(),
  meal: text('meal', { enum: MEALS }).$type<Meal>().notNull(),
  recipeId: text('recipe_id').notNull().references(() => recipes.id),
}, (t) => [primaryKey({ columns: [t.planId, t.dayIndex, t.meal] })]);
```

- [ ] **Step 2: `db/index.ts`** — `createDb` открывает better-sqlite3 (для `:memory:` не создавать папку; для файла — `mkdirSync(dirname(resolve(file)), { recursive: true })`), ставит pragma; `getDb` — ленивый singleton на `process.env.DATABASE_PATH ?? 'data/app.db'`; `migrateDb` — `drizzle-orm/better-sqlite3/migrator` с папкой `drizzle` по умолчанию.
- [ ] **Step 3: `drizzle.config.ts`** — `{ dialect: 'sqlite', schema: './src/lib/server/db/schema.ts', out: './drizzle' }`; выполнить `npm run db:generate`, закоммитить получившееся в `drizzle/`.
- [ ] **Step 4: Тест БД** `db/index.test.ts`:

```ts
import { it, expect } from 'vitest';
import { createDb, migrateDb } from './index';
import { planSlots } from './schema';

it('applies migrations and enforces foreign keys', () => {
  const db = createDb(':memory:');
  migrateDb(db);
  expect(() => db.insert(planSlots)
    .values({ planId: 'missing', dayIndex: 0, meal: 'lunch', recipeId: 'missing' })
    .run()).toThrow();
});
```

- [ ] **Step 5: `seed.ts`** — `seedDatabase`: валидирует каталог (при ошибках бросает `Error` со списком), в одной транзакции: upsert каждого ингредиента и рецепта по id; для каждого рецепта удаляет его строки `recipe_ingredients` и вставляет состав заново. Не трогает `profile` и `plans`.
- [ ] **Step 6: Скрипты** `scripts/migrate.ts` (`migrateDb(getDb())`) и `scripts/seed.ts` (`seedDatabase(getDb())`, лог об успехе).
- [ ] **Step 7: Тест seed** `seed.test.ts`: на `:memory:` после миграции `seedDatabase(db)` дважды — число рецептов и ингредиентов равно длине `seedCatalog` и не меняется после второго запуска. PASS.
- [ ] **Step 8: Проверка скриптов вживую:** `npm run db:migrate && npm run db:seed` (создаст `data/app.db`, она в `.gitignore`).
- [ ] **Step 9: Коммит** `feat: SQLite schema, migrations and seed script`.

---

### Task 11: Профиль (сервис и разбор формы)

**Files:**
- Create: `src/lib/server/profile.ts`, `src/lib/server/profile.test.ts`, `src/lib/server/profile-input.ts`, `src/lib/server/profile-input.test.ts`

**Interfaces:**
- Produces (profile.ts): `DEFAULT_PROFILE: ProfileSnapshot` (`servings: 2`, `meals: ['breakfast','lunch','dinner']`, `diet: 'none'`, `maxCookTimeMin: null`, пустые массивы); `getProfile(db?: Db): ProfileSnapshot` (строка id = 1; если нет — вставляет дефолт); `saveProfile(input: ProfileSnapshot, db?: Db): void` (upsert id = 1, `updatedAt = now`).
- Produces (profile-input.ts): `parseProfileForm(formData: FormData, catalog: Catalog): { ok: true; value: ProfileSnapshot } | { ok: false; errors: string[] }`.

**Разбор формы:** имена полей совпадают с полями snapshot: `servings`, `meals` (может быть несколько), `diet`, `maxCookTimeMin` (пусто → `null`), `allergens` (несколько), `likedIngredientIds`, `dislikedIngredientIds`, `likedCuisines`. Правила: `meals` — непустое подмножество допустимых; `diet` из списка; `servings` — целое 1–12; `maxCookTimeMin` — пусто или целое 5–600; allergens из списка; id ингредиентов существуют в каталоге; кухни существуют в каталоге; ингредиент не может быть одновременно в любимых и нелюбимых. Ошибки — на русском.

- [ ] **Step 1: Тесты profile.ts** на `createDb(':memory:')` + `migrateDb`: `getProfile(db)` возвращает дефолт и создаёт строку; после `saveProfile` возвращает сохранённое; повторное сохранение не создаёт вторую строку.
- [ ] **Step 2: Тесты profile-input.ts** — собрать `FormData` вручную; проверить: валидная форма → `ok: true` с ожидаемым snapshot; пустые `meals` → `ok: false`; неизвестный ингредиент → `ok: false`; пересечение liked/disliked → `ok: false`; `servings = 0` → `ok: false`; `maxCookTimeMin = ''` → `null`; `maxCookTimeMin = 'abc'` → `ok: false`.
- [ ] **Step 3: Реализовать** (для схемы можно использовать zod), убедиться, что тесты падают → проходят.
- [ ] **Step 4: Коммит** `feat: profile persistence and form parsing`.

---

### Task 12: Планировщик

**Files:**
- Create: `src/lib/server/domain/planner.ts`, `src/lib/server/domain/planner.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `labels.ts`, `catalog.ts`, `fixtures.ts`.
- Produces:
  - `recipeIsAllowed(recipe: Recipe, ingredientsById: ReadonlyMap<string, Ingredient>, profile: ProfileSnapshot, meal: Meal): boolean` — жёсткие условия: ни один ингредиент рецепта (включая `amount === null`) не имеет аллергена из профиля; нет ингредиентов из `dislikedIngredientIds`; `cookTimeMin <= maxCookTimeMin` (если задан); `meal` входит в `mealTypes`; диета: `vegetarian` запрещает категории `meat`, `fish`, `seafood`; `vegan` дополнительно запрещает `dairy`, `eggs`, `honey`. `liked*` на допустимость не влияют.
  - `generatePlan(catalog: Catalog, profile: ProfileSnapshot, seed: number): PlanResult`.

**Алгоритм (обязательные свойства):**
1. Отфильтровать рецепты по `recipeIsAllowed` для каждого выбранного приёма.
2. Проверить существование допустимого набора задачей максимального потока: источник → приём (ёмкость 7), приём → рецепт (1, если рецепт подходит приёму), рецепт → сток (1). Требуемый поток — `7 × число приёмов`. Если поток меньше: `ok: false`, `missing` — приёмы, чьё ребро от источника не насыщено, `error = 'Недостаточно рецептов для приёмов пищи: ' + missing.map(m => MEAL_LABELS[m]).join(', ')`.
3. Из найденного потока получить набор из 7 рецептов на приём и назначить их дням. Затем улучшать мягкую оценку локальным поиском (перестановки внутри приёма, обмены между приёмами с проверкой совместимости, замены на неиспользованный подходящий рецепт), не нарушая жёсткие условия. Оценка: бонусы за любимые ингредиенты/кухни, штрафы за повторы кухни в соседние дни и частый повтор «белка» (мясо/рыба/морепродукты/бобовые/яйца/молочное), шум от seed как tie-break. Единственный источник случайности — `seed` (переданный генератор): одинаковые вход и seed дают одинаковый результат, разные seed на большой базе — разные планы.
4. Результат: слоты, отсортированные по `dayIndex`, затем по порядку `MEALS`; на каждый день — каждый выбранный приём.

- [ ] **Step 1: Тесты** `planner.test.ts` (вспомогательные функции в файле):

```ts
import { describe, it, expect } from 'vitest';
import { generatePlan, recipeIsAllowed } from './planner';
import { makeIngredient, makeRecipe } from './fixtures';
import { ALLERGENS } from '../../domain/types';
import type { Catalog, Ingredient, ProfileSnapshot } from '../../domain/types';

function profileWith(overrides: Partial<ProfileSnapshot> = {}): ProfileSnapshot {
  return { servings: 2, meals: ['breakfast', 'lunch', 'dinner'], diet: 'none', maxCookTimeMin: null,
    allergens: [], likedIngredientIds: [], dislikedIngredientIds: [], likedCuisines: [], ...overrides };
}

function genericCatalog(count: number): Catalog {
  const ingredients = [makeIngredient('base', { category: 'grains' })];
  const recipes = Array.from({ length: count }, (_, i) =>
    makeRecipe(`r${i}`, { mealTypes: ['breakfast', 'lunch', 'dinner', 'snack'],
      ingredients: [{ ingredientId: 'base', amount: 100, unit: 'g' }] }));
  return { ingredients, recipes };
}

it('fills every day and meal with distinct recipes', () => {
  const result = generatePlan(genericCatalog(30), profileWith(), 1);
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.slots).toHaveLength(21);
  expect(new Set(result.slots.map(s => s.recipeId)).size).toBe(21);
  for (let day = 0; day < 7; day++) {
    expect(result.slots.filter(s => s.dayIndex === day).map(s => s.meal).sort())
      .toEqual(['breakfast', 'dinner', 'lunch']);
  }
});

it('respects a non-default set of meals', () => {
  const result = generatePlan(genericCatalog(20), profileWith({ meals: ['breakfast', 'snack'] }), 3);
  expect(result.ok).toBe(true);
  if (result.ok) expect(result.slots).toHaveLength(14);
});

it('is deterministic by seed and varies across seeds', () => {
  const catalog = genericCatalog(30);
  const profile = profileWith();
  expect(generatePlan(catalog, profile, 42)).toEqual(generatePlan(catalog, profile, 42));
  const plans = new Set(Array.from({ length: 8 }, (_, seed) => {
    const r = generatePlan(catalog, profile, seed);
    return JSON.stringify(r.ok ? r.slots : null);
  }));
  expect(plans.size).toBeGreaterThan(1);
});

it('finds a plan whenever one exists (matching, not greedy luck)', () => {
  const base = [makeIngredient('base', { category: 'grains' })];
  const ing = [{ ingredientId: 'base', amount: 100, unit: 'g' as const }];
  const recipes = [
    ...Array.from({ length: 7 }, (_, i) => makeRecipe(`b${i}`, { mealTypes: ['breakfast'], ingredients: ing })),
    ...Array.from({ length: 7 }, (_, i) => makeRecipe(`both${i}`, { mealTypes: ['breakfast', 'lunch'], ingredients: ing })),
    ...Array.from({ length: 7 }, (_, i) => makeRecipe(`l${i}`, { mealTypes: ['lunch'], ingredients: ing })),
  ];
  for (let seed = 0; seed < 20; seed++) {
    expect(generatePlan({ ingredients: base, recipes }, profileWith({ meals: ['breakfast', 'lunch'] }), seed).ok).toBe(true);
  }
});

it('reports which meals are short when infeasible', () => {
  const base = [makeIngredient('base', { category: 'grains' })];
  const recipes = Array.from({ length: 6 }, (_, i) =>
    makeRecipe(`b${i}`, { mealTypes: ['breakfast'], ingredients: [{ ingredientId: 'base', amount: 100, unit: 'g' }] }));
  const result = generatePlan({ ingredients: base, recipes }, profileWith({ meals: ['breakfast'] }), 7);
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.missing).toEqual(['breakfast']);
    expect(result.error).toContain('Завтрак');
  }
});

it('excludes every one of the 14 allergen codes, including optional ingredients', () => {
  for (const allergen of ALLERGENS) {
    const ingredient = makeIngredient(allergen, { allergens: [allergen] });
    const map = new Map([[allergen, ingredient]]);
    const recipe = makeRecipe(`with-${allergen}`, {
      ingredients: [{ ingredientId: allergen, amount: null, unit: 'g' }]
    });
    expect(recipeIsAllowed(recipe, map, profileWith({ allergens: [allergen] }), 'lunch')).toBe(false);
    expect(recipeIsAllowed(recipe, map, profileWith(), 'lunch')).toBe(true);
  }
});

it('filters by allergen, dislike, time, meal and diet', () => {
  const milk = makeIngredient('milk', { category: 'dairy', defaultUnit: 'ml', allergens: ['milk'] });
  const onion = makeIngredient('onion', { category: 'vegetables' });
  const meat = makeIngredient('meat', { category: 'meat' });
  const map = new Map([milk, onion, meat].map(i => [i.id, i]));
  const milky = makeRecipe('porridge', { ingredients: [{ ingredientId: 'milk', amount: null, unit: 'ml' }] });
  expect(recipeIsAllowed(milky, map, profileWith({ allergens: ['milk'] }), 'lunch')).toBe(false);
  const oniony = makeRecipe('soup', { ingredients: [{ ingredientId: 'onion', amount: 100, unit: 'g' }] });
  expect(recipeIsAllowed(oniony, map, profileWith({ dislikedIngredientIds: ['onion'] }), 'lunch')).toBe(false);
  const slow = makeRecipe('stew', { cookTimeMin: 45, ingredients: [{ ingredientId: 'onion', amount: 100, unit: 'g' }] });
  expect(recipeIsAllowed(slow, map, profileWith({ maxCookTimeMin: 30 }), 'lunch')).toBe(false);
  const meaty = makeRecipe('steak', { ingredients: [{ ingredientId: 'meat', amount: 200, unit: 'g' }] });
  expect(recipeIsAllowed(meaty, map, profileWith({ diet: 'vegetarian' }), 'lunch')).toBe(false);
  expect(recipeIsAllowed(milky, map, profileWith({ diet: 'vegetarian' }), 'lunch')).toBe(true);
  expect(recipeIsAllowed(milky, map, profileWith({ diet: 'vegan' }), 'lunch')).toBe(false);
  expect(recipeIsAllowed(milky, map, profileWith(), 'breakfast')).toBe(false); // mealTypes = ['lunch']
});
```

- [ ] **Step 2: Убедиться, что тесты падают.**
- [ ] **Step 3: Реализовать** `planner.ts` по свойствам выше (поток — на ≤ 7×4+... узлах: форд-фулкерсон/эдмондс-карп или венгерский не нужен; максимальный поток с BFS достаточен).
- [ ] **Step 4: `npm test` — PASS.**
- [ ] **Step 5: Коммит** `feat: deterministic weekly planner with feasibility check`.

---

### Task 13: Список покупок

**Files:**
- Create: `src/lib/server/domain/shopping.ts`, `src/lib/server/domain/shopping.test.ts`

**Interfaces:**
- Produces:
  - `computeShoppingList(slots: PlanSlot[], catalog: Catalog, profile: ProfileSnapshot): ShoppingItem[]` — для каждого слота ингредиенты рецепта умножаются на `profile.servings / recipe.servings`; «по вкусу» (`amount === null`) и `pantry` пропускаются; суммы по ингредиенту; единица — `ingredient.defaultUnit`; сортировка: по порядку `INGREDIENT_CATEGORIES`, затем по названию (ru).
  - `formatAmount(amount: number, unit: Unit): string` — g/ml: < 1000 → целые с суффиксом «г»/«мл»; ≥ 1000 → в «кг»/«л» (до 2 знаков, без хвостовых нулей); pcs → «шт.». Десятичный разделитель — запятая, пробел перед единицей: «1,5 кг», «350 г», «2 шт.».

- [ ] **Step 1: Тесты** `shopping.test.ts`:

```ts
import { it, expect } from 'vitest';
import { computeShoppingList, formatAmount } from './shopping';
import { makeIngredient, makeRecipe } from './fixtures';
import type { Catalog, PlanSlot, ProfileSnapshot } from '../../domain/types';

const profile: ProfileSnapshot = { servings: 4, meals: ['lunch'], diet: 'none', maxCookTimeMin: null,
  allergens: [], likedIngredientIds: [], dislikedIngredientIds: [], likedCuisines: [] };

function catalog(): Catalog {
  return {
    ingredients: [
      makeIngredient('tomato', { category: 'vegetables' }),
      makeIngredient('salt', { category: 'spices', pantry: true }),
      makeIngredient('pepper', { category: 'spices' })
    ],
    recipes: [
      makeRecipe('r1', { servings: 2, ingredients: [
        { ingredientId: 'tomato', amount: 300, unit: 'g' },
        { ingredientId: 'salt', amount: 5, unit: 'g' },
        { ingredientId: 'pepper', amount: null, unit: 'g' }
      ] }),
      makeRecipe('r2', { servings: 4, ingredients: [{ ingredientId: 'tomato', amount: 200, unit: 'g' }] })
    ]
  };
}

const slots: PlanSlot[] = [
  { dayIndex: 0, meal: 'lunch', recipeId: 'r1' },
  { dayIndex: 1, meal: 'lunch', recipeId: 'r2' }
];

it('scales by servings and merges ingredients, skipping pantry and optional', () => {
  const items = computeShoppingList(slots, catalog(), profile);
  expect(items).toEqual([{ ingredientId: 'tomato', name: 'tomato', category: 'vegetables', amount: 800, unit: 'g' }]);
});

it('formats amounts for display', () => {
  expect(formatAmount(1500, 'g')).toBe('1,5 кг');
  expect(formatAmount(350, 'g')).toBe('350 г');
  expect(formatAmount(750, 'ml')).toBe('750 мл');
  expect(formatAmount(1500, 'ml')).toBe('1,5 л');
  expect(formatAmount(2, 'pcs')).toBe('2 шт.');
  expect(formatAmount(1.5, 'pcs')).toBe('1,5 шт.');
});
```

- [ ] **Step 2: Падающие → реализация → PASS → Коммит** `feat: shopping list aggregation and amount formatting`.

---

### Task 14: Загрузка каталога, сервис плана и очередь

**Files:**
- Create: `src/lib/server/catalog.ts`, `src/lib/server/plan-service.ts`, `src/lib/server/plan-service.test.ts`, `src/lib/server/queue/connection.ts`, `src/lib/server/queue/plan-queue.ts`, `src/lib/server/queue/plan-queue.test.ts`

**Interfaces:**
- Produces (catalog.ts): `loadCatalog(db?: Db): Catalog` — собирает ингредиенты, рецепты и их состав из БД.
- Produces (connection.ts): `PLAN_QUEUE_NAME = 'plan-generation'`; `createRedisConnection(kind: 'queue' | 'worker'): IORedis` — URL из `REDIS_URL ?? 'redis://127.0.0.1:6379'`; worker: `{ maxRetriesPerRequest: null }`; queue: `{ maxRetriesPerRequest: 1, enableOfflineQueue: false, connectTimeout: 2000 }` (недоступный Redis → быстрая ошибка вместо зависания).
- Produces (plan-queue.ts): `export interface PlanJob { weekStart: string; attemptId: string }`; `planJobOptions(data: PlanJob)`; `getPlanQueue(): Queue<PlanJob>`; `enqueuePlanJob(data: PlanJob): Promise<void>`, добавляющий job `'generate'` с `planJobOptions`. `planJobOptions`: jobId = weekStart + '-' + attemptId (без двоеточий), attempts 3, backoff exponential 1000 мс, removeOnComplete `{ count: 100 }`, removeOnFail `{ count: 100 }`.
- Produces (plan-service.ts):

```ts
export type PlanAttemptOutcome = 'ready' | 'failed' | 'stale';
export interface PlanServiceDeps { db?: Db; now?: Date }

export function startPlanAttempt(weekStart: string, profile: ProfileSnapshot, deps?: PlanServiceDeps): { attemptId: string; seed: number };
export function runPlanAttempt(weekStart: string, attemptId: string, catalog: Catalog, deps?: PlanServiceDeps): PlanAttemptOutcome;
export function recordPlanAttemptFailure(weekStart: string, attemptId: string, error: string, deps?: PlanServiceDeps): void;
export function requestPlanGeneration(weekStart: string, deps?: PlanServiceDeps & { enqueue?: (job: PlanJob) => Promise<void> }): Promise<{ ok: true; attemptId: string } | { ok: false; error: string }>;

export interface PlanStatusView { status: PlanStatus; active: boolean; generating: boolean; lastError: string | null; }
export interface PlanSlotView { dayIndex: number; meal: Meal; recipeId: string; title: string; cookTimeMin: number; servings: number; }
export function getPlanStatus(weekStart: string, deps?: { db?: Db }): PlanStatusView | null;
export function getPlanSlots(weekStart: string, deps?: { db?: Db }): PlanSlotView[];
export function getShoppingList(weekStart: string, deps?: { db?: Db }): ShoppingItem[] | null;
```

**Поведение:**
- `startPlanAttempt`: `weekStart` обязан быть понедельником и валидной датой (иначе `throw`); генерирует `attemptId = randomUUID()`, `seed = randomInt(1, 2^31 - 1)`; пишет pending-поля, статус `queued`, `lastError = null`; **не трогает** активные поля и слоты. Без активного результата — вставляет строку плана.
- `runPlanAttempt`: если плана нет или `pendingAttemptId !== attemptId` → `'stale'` без изменений. Иначе ставит `generating` (активные поля нетронуты), берёт pending snapshot/seed, вызывает `generatePlan`. Успех: одной транзакцией заменить слоты, перенести pending snapshot/seed → активные, `readyAt = now`, статус `ready`, очистить pending и `lastError`, `updatedAt`. Неуспех (`ok: false`): слоты не трогать, pending очистить, `lastError = error`, `updatedAt`; статус `ready`, если `readyAt != null` (есть активный план), иначе `failed`. Вернуть `'ready' | 'failed'`.
- `recordPlanAttemptFailure`: то же, что ветка неуспеха, но только если pending-попытка совпадает; иначе no-op.
- `requestPlanGeneration`: берёт профиль из БД, вызывает `startPlanAttempt`; если `weekStart` невалиден — `{ ok: false, error: 'Некорректная неделя' }`; ставит job через `deps.enqueue ?? enqueuePlanJob` (`{ weekStart, attemptId }`). При ошибке постановки: `recordPlanAttemptFailure(..., 'Не удалось поставить задачу в очередь. Проверьте, что Redis запущен.')` и `{ ok: false, error }`.
- `getPlanStatus`: `null`, если плана нет; иначе `{ status, active: readyAt != null, generating: pendingAttemptId != null, lastError }`.
- `getPlanSlots`: слоты активного плана с `title`, `cookTimeMin`, `servings` рецепта, отсортированы по `dayIndex`, затем по порядку `MEALS`.
- `getShoppingList`: `null`, если нет активного результата (`readyAt == null` или `profileSnapshot == null`); иначе `computeShoppingList(слоты, loadCatalog(db), profileSnapshot)`.

- [ ] **Step 1: Тесты** `plan-service.test.ts` (хелпер `seededDb()`: `createDb(':memory:')` → `migrateDb` → `seedDatabase`):

```ts
it('runs an attempt to ready with slots and a shopping list', () => {
  const db = seededDb();
  const { attemptId } = startPlanAttempt('2026-12-21', getProfile(db), { db });
  expect(getPlanStatus('2026-12-21', { db })?.generating).toBe(true);
  expect(runPlanAttempt('2026-12-21', attemptId, seedCatalog, { db })).toBe('ready');
  expect(getPlanStatus('2026-12-21', { db })).toMatchObject({ status: 'ready', active: true, generating: false, lastError: null });
  const slots = getPlanSlots('2026-12-21', { db });
  expect(slots).toHaveLength(21);
  expect(new Set(slots.map(s => s.recipeId)).size).toBe(21);
  expect(getShoppingList('2026-12-21', { db })!.length).toBeGreaterThan(0);
});

it('uses the attempt snapshot even if the profile changed after enqueue', () => {
  const db = seededDb();
  const original = getProfile(db);
  const { attemptId } = startPlanAttempt('2026-12-21', original, { db });
  saveProfile({ ...original, servings: 5 }, db);
  runPlanAttempt('2026-12-21', attemptId, seedCatalog, { db });
  expect(db.select().from(plans).where(eq(plans.weekStart, '2026-12-21')).get()?.profileSnapshot?.servings).toBe(2);
});

it('ignores a stale attempt', () => {
  const db = seededDb();
  const first = startPlanAttempt('2026-12-21', getProfile(db), { db });
  const second = startPlanAttempt('2026-12-21', getProfile(db), { db });
  expect(runPlanAttempt('2026-12-21', first.attemptId, seedCatalog, { db })).toBe('stale');
  expect(getPlanStatus('2026-12-21', { db })?.generating).toBe(true);
  expect(runPlanAttempt('2026-12-21', second.attemptId, seedCatalog, { db })).toBe('ready');
});

it('keeps the active plan when a regeneration fails', () => {
  const db = seededDb();
  const first = startPlanAttempt('2026-12-21', getProfile(db), { db });
  runPlanAttempt('2026-12-21', first.attemptId, seedCatalog, { db });
  const slotsBefore = getPlanSlots('2026-12-21', { db });
  const impossible = { ...getProfile(db), dislikedIngredientIds: seedCatalog.ingredients.map(i => i.id) };
  const second = startPlanAttempt('2026-12-21', impossible, { db });
  expect(runPlanAttempt('2026-12-21', second.attemptId, seedCatalog, { db })).toBe('failed');
  expect(getPlanStatus('2026-12-21', { db })).toMatchObject({ status: 'ready', active: true, generating: false });
  expect(getPlanStatus('2026-12-21', { db })?.lastError).toBeTruthy();
  expect(getPlanSlots('2026-12-21', { db })).toEqual(slotsBefore);
});

it('marks a first attempt failed when nothing is feasible', () => {
  const db = seededDb();
  const impossible = { ...getProfile(db), dislikedIngredientIds: seedCatalog.ingredients.map(i => i.id) };
  const { attemptId } = startPlanAttempt('2026-12-21', impossible, { db });
  expect(runPlanAttempt('2026-12-21', attemptId, seedCatalog, { db })).toBe('failed');
  expect(getPlanStatus('2026-12-21', { db })).toMatchObject({ status: 'failed', active: false, generating: false });
  expect(getPlanSlots('2026-12-21', { db })).toEqual([]);
});

it('does not leave the plan stuck when the queue is unavailable', async () => {
  const db = seededDb();
  const result = await requestPlanGeneration('2026-12-21', {
    db, enqueue: async () => { throw new Error('Redis недоступен'); }
  });
  expect(result.ok).toBe(false);
  expect(getPlanStatus('2026-12-21', { db })).toMatchObject({ status: 'failed', active: false, generating: false });
  expect(getPlanStatus('2026-12-21', { db })?.lastError).toBeTruthy();
});
```

Импорты в тесте: `plans` из `./db/schema`, `eq` из `drizzle-orm`, хелперы из `./db/index`, `./seed`, `./seed-data/catalog`, `./profile`.

- [ ] **Step 2: Тест очереди** `queue/plan-queue.test.ts` (реальный Redis не нужен, проверяются только опции):

```ts
import { it, expect } from 'vitest';
import { planJobOptions } from './plan-queue';

it('creates deduped options with retries', () => {
  const opts = planJobOptions({ weekStart: '2026-12-21', attemptId: 'a1' });
  expect(opts.jobId).toBe('2026-12-21-a1');
  expect(opts.jobId).not.toContain(':');
  expect(opts.attempts).toBe(3);
  expect(opts.backoff).toEqual({ type: 'exponential', delay: 1000 });
});
```

- [ ] **Step 3: Убедиться, что тесты падают.**
- [ ] **Step 4: Реализовать** `catalog.ts`, `connection.ts`, `plan-queue.ts` и `plan-service.ts` (транзакции — синхронные `db.transaction(tx => ...)`, better-sqlite3 синхронный; `requestPlanGeneration` импортирует `enqueuePlanJob` из `./queue/plan-queue`; в тестах сервиса реальный Redis не используется — `enqueue` внедряется).
- [ ] **Step 5: `npm test` — PASS.**
- [ ] **Step 6: Коммит** `feat: plan lifecycle service and BullMQ queue`.

---

### Task 15: Воркер

**Files:**
- Create: `src/worker.ts`

**Interfaces:**
- Consumes: `createRedisConnection`, `PLAN_QUEUE_NAME`, `PlanJob` (Task 14), `runPlanAttempt`, `recordPlanAttemptFailure` (Task 14), `loadCatalog` (Task 14).
- `src/worker.ts`: создаёт `Worker<PlanJob>` на `PLAN_QUEUE_NAME` с `concurrency: 1` и соединением `createRedisConnection('worker')`; процессор: `runPlanAttempt(job.data.weekStart, job.data.attemptId, loadCatalog())`; на событии `failed` при исчерпании попыток (`job.attemptsMade >= (job.opts.attempts ?? 1)`) вызывает `recordPlanAttemptFailure(weekStart, attemptId, err.message)`; по SIGINT/SIGTERM — `worker.close()`, `connection.quit()`, выход.

- [ ] **Step 1: Реализовать** `src/worker.ts`; `npm run check` проходит (воркер не импортирует SvelteKit-модули).
- [ ] **Step 2: Живая проверка воркера:** `docker run --rm -d -p 6379:6379 --name ravioli-redis redis:7-alpine`, затем `npm run worker` — печатает старт и не падает; остановить Ctrl+C, контейнер удалить.
- [ ] **Step 3: Коммит** `feat: BullMQ plan worker`.

---

### Task 16: Оболочка приложения и страница профиля

**Files:**
- Create: `src/routes/+layout.svelte`, `src/routes/profile/+page.server.ts`, `src/routes/profile/+page.svelte`

**Interfaces:**
- `+layout.svelte`: шапка с навигацией «План» (`/`), «Рецепты» (`/recipes`), «Профиль» (`/profile`), подсветка активного пункта, контейнер; `children` через `$props()`; подключение сгенерированного CSS Tailwind/shadcn.
- `/profile` load возвращает `profile`, `ingredients` каталога, `cuisines` (уникальные кухни рецептов), списки `meals`, `allergens`, `diets` с подписями.
- action `default`: `parseProfileForm(await request.formData(), catalog)`; ошибка → `fail(400, { errors })`; успех → `saveProfile(value)`, `{ saved: true }`.

- [ ] **Step 1: Реализовать** layout и страницу профиля: форма с чекбоксами приёмов, select диеты, числом порций, опциональным «макс. время готовки», чекбоксами аллергенов, списками ингредиентов «люблю»/«не люблю» (с фильтром-поиском) и кухонь; кнопка «Сохранить»; вывод ошибок и успеха (`Alert`). Использовать shadcn-компоненты.
- [ ] **Step 2: Проверка:** `npm run check && npm run build`; вручную: `npm run db:migrate && npm run db:seed && npm run dev`, открыть `/profile`, сохранить изменения, перезагрузить — значения сохранились.
- [ ] **Step 3: Коммит** `feat: app shell and profile page`.

---

### Task 17: Каталог рецептов и страница рецепта

**Files:**
- Create: `src/routes/recipes/+page.server.ts`, `src/routes/recipes/+page.svelte`, `src/routes/recipes/[id]/+page.server.ts`, `src/routes/recipes/[id]/+page.svelte`

**Interfaces:**
- `/recipes`: load отдаёт рецепты (`id`, `title`, `description`, `mealTypes`, `cuisine`, `cookTimeMin`); на странице поиск по названию и фильтр по приёму пищи; карточки со ссылкой на рецепт.
- `/recipes/[id]` load: рецепт из `loadCatalog()` или `error(404, 'Рецепт не найден')`; ингредиенты с масштабированием `amount * getProfile().servings / recipe.servings`; форматтер количеств — `formatAmount` из `shopping.ts`, `amount === null` → «по вкусу». Страница: описание, время, число порций, список ингредиентов, нумерованные шаги.

- [ ] **Step 1: Реализовать** обе страницы.
- [ ] **Step 2: Проверка:** `npm run check && npm run build`; в dev открыть `/recipes`, поиск/фильтр работают, открыть рецепт — количества пересчитаны под порции профиля.
- [ ] **Step 3: Коммит** `feat: recipe catalog and recipe pages`.

---

### Task 18: Страница плана — генерация, опрос статуса, меню

**Files:**
- Create: `src/routes/+page.server.ts`, `src/routes/+page.svelte`, `src/routes/api/plans/[weekStart]/status/+server.ts`

**Interfaces (сервер):**
- load `+page.server.ts`: `weekStart` из `?week=`, если валиден и понедельник, иначе `upcomingMonday(toDateString(new Date()))`; возвращает `{ weekStart, weekDates: weekDates(weekStart), plan: getPlanStatus(weekStart), slots: getPlanSlots(weekStart), shopping: getShoppingList(weekStart) }`.
- action `generate`: `weekStart` из формы; невалиден → `fail(400, { message: 'Некорректная неделя' })`; пустой каталог рецептов → `fail(400, { message: 'База рецептов пуста. Запустите: npm run db:seed' })`; `requestPlanGeneration(weekStart)`; `!ok` → `fail(503, { message: result.error })`; иначе redirect 303 на `/?week=` + weekStart.
- GET `/api/plans/[weekStart]/status`: невалидная неделя → 400; нет плана → 404; иначе JSON `PlanStatusView`.

**UI (`+page.svelte`):**
- Навигация по неделям (`?week=` для ±7 дней из `addDays`), заголовок с диапазоном дат по-русски.
- Форма «Собрать меню»/«Пересобрать» (`method="POST" action="?/generate"`, hidden `weekStart`). Пока `plan.generating` — индикатор «Собираем меню…»; при `plan.lastError` — `Alert` с текстом и кнопкой повтора; при отсутствии плана — пустое состояние с подсказкой.
- Опрос: `$effect`, пока `data.plan?.generating`, раз в 1500 мс `fetch('/api/plans/<weekStart>/status')`; когда `generating === false` — `invalidateAll()` (из `$app/navigation`) и остановка опроса; очистка при уходе со страницы/изменении данных.
- Меню: карточка на каждый из 7 дней (день недели + дата), внутри — слоты дня: бейдж приёма, название рецепта ссылкой на `/recipes/<id>`, время готовки. Если слотов нет — «Меню ещё не собрано».
- Ошибки действия из `form.message`.

- [ ] **Step 1: Реализовать** сервер и страницу. Пока без вкладки «Покупки» (Task 19).
- [ ] **Step 2: Проверка:** `npm run check && npm run build`. Ручной сценарий: Redis запущен, `npm run worker` и `npm run dev` запущены; профиль сохранён; нажать «Собрать меню» → индикатор, затем меню из 7 дней; убедиться, что нет рецептов с выбранным аллергеном; «Пересобрать» меняет меню.
- [ ] **Step 3: Коммит** `feat: weekly plan page with generation and status polling`.

---

### Task 19: Вкладка «Покупки»

**Files:**
- Create: `src/lib/components/ShoppingList.svelte`
- Modify: `src/routes/+page.svelte` (вкладки)

**Interfaces:**
- `ShoppingList` принимает пропсы `items: ShoppingItem[]` и `weekStart: string`.
- Отображает позиции, сгруппированные по `CATEGORY_LABELS`, количества через `formatAmount`; чекбоксы «куплено» хранятся в `localStorage` под ключом `shopping:${weekStart}` (объект `{ [ingredientId]: true }`), сохраняются при изменении; кнопка «Скопировать список» кладёт в буфер обмена текст по группам («Название — 350 г»); пустой список → «Список появится после сборки меню».
- В `+page.svelte` — `Tabs` «Меню» / «Покупки»; во вкладку «Покупки» передать `data.shopping ?? []` и `data.weekStart`.

- [ ] **Step 1: Реализовать** компонент и вкладки.
- [ ] **Step 2: Проверка:** `npm run check && npm run build`; вручную: сгенерировать план, открыть «Покупки», отметить позицию, перезагрузить — отметка осталась; «Скопировать» кладёт список; после генерации до появления списка видна подсказка.
- [ ] **Step 3: Коммит** `feat: shopping list tab with local check state`.

---

### Task 20: Docker Compose, README и сквозная проверка

**Files:**
- Create: `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `README.md`

**Interfaces:**
- `docker compose up --build` поднимает `redis`, `app` (порт 3000) и `worker`; БД — в volume `app-data` по пути `/data/app.db`; `app` при старте применяет миграции и seed, затем `node build`; `worker` ждёт здоровый `app` и запускает `npm run worker`. `DATABASE_PATH=/data/app.db`, `REDIS_URL=redis://redis:6379`.

- [ ] **Step 1: Dockerfile** (multi-stage или `node:24-bookworm` — главное, чтобы better-sqlite3 собирался/устанавливался): `npm ci`, `npm run build`, экспорт 3000, `CMD ["node", "build"]`. `.dockerignore`: `node_modules`, `build`, `.svelte-kit`, `data`, `.git`.
- [ ] **Step 2: compose:**

```yaml
services:
  redis:
    image: redis:7-alpine
  app:
    build: .
    environment:
      DATABASE_PATH: /data/app.db
      REDIS_URL: redis://redis:6379
    volumes:
      - app-data:/data
    ports:
      - "3000:3000"
    depends_on:
      - redis
    command: sh -c "npm run db:migrate && npm run db:seed && node build"
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://localhost:3000/').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
      interval: 5s
      timeout: 3s
      retries: 20
  worker:
    build: .
    environment:
      DATABASE_PATH: /data/app.db
      REDIS_URL: redis://redis:6379
    volumes:
      - app-data:/data
    depends_on:
      app:
        condition: service_healthy
    command: npm run worker
volumes:
  app-data:
```

- [ ] **Step 3: README** — что это, disclaimer про аллергии (проверять составы), требования (Node 24, npm, Docker), локальный запуск (`npm install`, `npm run db:migrate`, `npm run db:seed`, Redis в контейнере, `npm run dev` + `npm run worker`), запуск в Docker, переменные окружения, как добавить/изменить рецепты (файлы в `src/lib/server/seed-data/`, затем `npm run db:seed`), сброс БД (удалить `data/app.db`, миграции, seed), тесты/сборка, что магазины — этап 2 и пока не реализованы.
- [ ] **Step 4: Сквозная проверка:**

```bash
npm test && npm run check && npm run build
docker compose up --build -d
```

Затем в браузере `http://localhost:3000`: `/profile` — выбрать аллерген (например, «Молоко») и нелюбимый ингредиент, сохранить; `/` — нажать «Собрать меню», дождаться меню из 7 дней; проверить, что в меню нет блюд с молоком/нелюбимым ингредиентом; открыть рецепт; «Покупки» — список есть; «Пересобрать» — меню меняется; `docker compose stop redis`, нажать «Пересобрать» → видна ошибка, старое меню на месте; `docker compose start redis` и повтор; `docker compose down`. После ошибки поставить Redis обратно и убедиться, что генерация снова работает.

- [ ] **Step 5: Коммит** `chore: docker compose, readme and smoke check`.

---

## Self-review (выполнено при написании)

- Покрытие spec: профиль (Tasks 2, 11, 16), аллергии/фильтры (12), база рецептов (4–9), планировщик с паросочетанием и разнообразием (12), план/очередь/pending-семантика (14, 15, 18), список покупок (13, 19), UI-страницы (16–19), Docker/README (20), тесты детерминизма, «по вкусу» в аллергиях, защита от ложных `failed` (12).
- Интерфейсы задач согласованы: `PlanResult`/`PlanStatus` в `types.ts`; `PlanJob` в `plan-queue.ts`; сервис плана использует `loadCatalog`, `computeShoppingList`, `generatePlan`, `enqueuePlanJob`; статус-эндпоинт и страница плана используют `getPlanStatus/getPlanSlots/getShoppingList`.
- Магазины (этап 2) сознательно отсутствуют в задачах — как в spec.
