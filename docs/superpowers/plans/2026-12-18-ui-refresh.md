# UI Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Обновить интерфейс RavioliAI: тёмная тема по умолчанию, новая недельная страница с сайдбаром и строками дней, фото и примерные калории рецептов, замена одного блюда в дне, единый стиль остальных страниц и аккуратные анимации.

**Architecture:** SvelteKit-страницы остаются на серверных load/actions; недельная страница собирается из новых Svelte-компонентов и данных `+page.server.ts`. Калории добавляются полем рецепта (тип, колонка БД, сид) и считаются в чистой функции сводки. Замена блюда — новый серверный модуль поверх активного плана и его `profileSnapshot`; UI вызывает его через form action и GET-эндпоинт кандидатов. Фото — статические WebP по соглашению об имени, без поля в БД и без внешних CDN в рантайме.

**Tech Stack:** SvelteKit 2, Svelte 5, TypeScript, Tailwind 4, shadcn-svelte (добавляется `dialog`), Drizzle ORM + better-sqlite3, BullMQ, Vitest. Обработка фото — офлайн, без новых runtime-зависимостей.

**Spec:** `docs/superpowers/specs/2026-12-18-ui-refresh-design.md`

## Global Constraints

- Тёмная тема единственная: `class="dark"` на `<html>`, `color-scheme: dark`, переключателя нет; палитра mauve из `src/routes/layout.css` и шрифт Space Grotesk не меняются.
- Один пользователь, локальный запуск, без авторизации; весь видимый текст — по-русски.
- Калории: целое число `caloriesPerServing` (ккал на одну порцию) у рецепта; значения примерные, в интерфейсе с «≈»; БЖУ нет; в генерации плана, фильтрах и списке покупок калории не участвуют.
- Фото: бесплатные стоковые, локально, путь `static/recipe-images/<recipeId>.webp`; WebP 480–640 px по ширине, качество 70–80, вырезанные метаданные, ≤ 50 КБ на файл и ≤ 4 МБ на весь набор; фолбэк — эмодзи-плитка; источники и лицензии в `static/recipe-images/CREDITS.md`; в рантайме никаких внешних картинок.
- Замена блюда: только активный план (`readyAt != null`), только тот же приём пищи, проверки по `profileSnapshot` активного плана (аллергены, нелюбимые, диета, макс. время), рецепт не занят ни одним слотом недели; во время генерации (`pendingAttemptId != null`) замена и кандидаты недоступны; замены живут до следующей полной пересборки; сводка и список покупок пересчитываются из слотов.
- Семантика активного плана, pending-попыток, очереди, снапшота и ошибок не меняется: ошибка/пересборка не теряет активный план.
- Анимации только через CSS/Tailwind/tw-animate-css/встроенные переходы Svelte; `prefers-reduced-motion: reduce` отключает движение и счётчики.
- Адаптив обязателен; контейнер шире нынешнего (ориентир `max-w-6xl`), шрифты крупнее.
- Миграция БД добавляет колонку калорий; существующие базы обновляются `npm run db:seed`. В репозитории нет drizzle-снимка базовой миграции — новую миграцию добавить вручную по образцу `drizzle/0000_init.sql` и `drizzle/meta/_journal.json`.
- Существующие 75 тестов остаются зелёными; после каждой задачи — `npm test`, `npm run check`, `npm run build` там, где это применимо, и коммит.

## Review Focus

1. После правки профиля среднее калорий и порции должны считаться по снимку активного плана, а не по новому профилю — тест в Task 3.
2. После правки профиля (например, добавленной аллергии) кандидаты замены должны фильтроваться по снимку активного плана, а не по текущему профилю — тест в Task 5.
3. Пока идёт пересборка меню, замена и список кандидатов отклоняются, старый план и его сводка остаются на месте — тесты в Tasks 3 и 5.
4. Замена на блюдо, уже стоящее в другом слоте (или неподходящее по фильтрам/приёму пищи), отклоняется; уникальность недели сохраняется — тест в Task 5.
5. После замены блюда список покупок и сводка должны пересчитаться из новых слотов — тест в Task 5 (и чистая функция в Task 3).

---

### Task 1: Тёмная основа, шапка и компонент Dialog

**Files:**
- Modify: `src/app.html`, `src/routes/layout.css`, `src/routes/+layout.svelte`, `.gitignore`
- Create: `src/lib/components/ui/dialog/**` (через CLI shadcn-svelte)

**Interfaces:**
- Produces: `<html class="dark">` + `color-scheme: dark` + глобальное правило reduced-motion; шапка/контейнер в тёмном оформлении (ориентир `max-w-6xl`, увеличенные пункты навигации); установленный shadcn-компонент `dialog` с экспортами `Dialog.Root`, `Dialog.Trigger`, `Dialog.Content`, `Dialog.Header`, `Dialog.Title`, `Dialog.Description`, `Dialog.Close` (точный набор — по сгенерированному `index.ts`).

- [ ] **Step 1: Тёмная тема по умолчанию.** В `src/app.html` заменить `<html lang="ru">` на `<html lang="ru" class="dark">`. В `src/routes/layout.css` в `:root` добавить `color-scheme: dark;` (цветовые токены и шрифт не менять).
- [ ] **Step 2: Reduced motion.** В конец `layout.css` добавить:

```css
@media (prefers-reduced-motion: reduce) {
	*, *::before, *::after {
		animation-duration: 0.01ms !important;
		animation-iteration-count: 1 !important;
		transition-duration: 0.01ms !important;
		scroll-behavior: auto !important;
	}
}
```

- [ ] **Step 3: Шапка и контейнер.** В `src/routes/+layout.svelte` перевести шапку и `main` на ширину `max-w-6xl`, увеличить кегль навигации (кнопки `size="default"`/`text-base`, логотип крупнее), сохранив активный пункт. Страница не должна выглядеть светлой.
- [ ] **Step 4: Dialog.** Выполнить в корне проекта:

```bash
npx shadcn-svelte@latest add dialog -y
```

Проверить, что появились файлы в `src/lib/components/ui/dialog/` и в `index.ts` есть нужные экспорты. Если CLI падает на preflight в песочнице — сгенерировать компонент вручную по образцу shadcn-svelte (bits-ui Dialog) или временным обходом preflight, не коммитя патчи CLI. Палитру и `components.json` не менять.

- [ ] **Step 5: `.gitignore`.** Добавить строку `.superpowers/` (артефакты брейншторма/планирования не должны попадать в git).

- [ ] **Step 6: Проверка.**

```bash
npm test
npm run check
npm run build
```

Ожидается: тесты 75/75, check — 0 ошибок, build — успешно. Ручная проверка: dev-сервер, любая страница выглядит тёмной.

- [ ] **Step 7: Коммит.** `git add -A && git commit -m "feat: dark theme foundation and dialog"`.

---

### Task 2: Калории в модели, БД и сиде

**Files:**
- Modify: `src/lib/domain/types.ts`, `src/lib/server/db/schema.ts`, `src/lib/server/domain/catalog.ts`, `src/lib/server/domain/fixtures.ts`, `src/lib/server/seed-data/recipes/recipe-builder.ts`, все четыре файла рецептов в `src/lib/server/seed-data/recipes/` (`breakfast.ts`, `lunch.ts`, `dinner.ts`, `snacks.ts`), `src/lib/server/plan-service.ts` (`PlanSlotView`, `getPlanSlots`)
- Create: `drizzle/0001_calories.sql`, правка `drizzle/meta/_journal.json`
- Test: `src/lib/server/domain/catalog.test.ts`, `src/lib/server/seed-data/catalog.test.ts`, `src/lib/server/seed.test.ts`, `src/lib/server/plan-service.test.ts`

**Interfaces:**
- Produces: `Recipe.caloriesPerServing: number`; `PlanSlotView.caloriesPerServing: number` (+ `title`, `cookTimeMin`, `servings`, `dayIndex`, `meal`, `recipeId`, `cuisine`);
- Produces: новая сигнатура билдера:

```ts
export function recipe(
	id: string,
	title: string,
	caloriesPerServing: number,
	mealTypes: Meal[],
	cuisine: string,
	cookTimeMin: number,
	servings: number,
	lines: IngredientLine[],
	steps: string[],
	description = ''
): Recipe
```

- `validateCatalog` дополнительно отклоняет рецепт, если `caloriesPerServing` — не целое число или меньше 1.
- Схема: `recipes.calories_per_serving integer NOT NULL DEFAULT 0`; миграция `ALTER TABLE \`recipes\` ADD \`calories_per_serving\` integer DEFAULT 0 NOT NULL;`. В `drizzle/meta/_journal.json` добавить запись `{ "idx": 1, "version": "6", "when": 1766100000000, "tag": "0001_calories", "breakpoints": true }`.

- [ ] **Step 1: Failing tests.** В `catalog.test.ts`:

```ts
it('requires positive integer calories per serving', () => {
	const c = validCatalog();
	c.recipes[0]!.caloriesPerServing = 0;
	expect(validateCatalog(c)).not.toEqual([]);
	c.recipes[0]!.caloriesPerServing = 1.5;
	expect(validateCatalog(c)).not.toEqual([]);
	c.recipes[0]!.caloriesPerServing = 300;
	expect(validateCatalog(c)).toEqual([]);
});

it('gives every seed recipe approximate positive calories', () => {
	for (const recipe of seedCatalog.recipes) {
		expect(Number.isInteger(recipe.caloriesPerServing), recipe.id).toBe(true);
		expect(recipe.caloriesPerServing, recipe.id).toBeGreaterThan(0);
	}
});
```

(второй тест — в `src/lib/server/seed-data/catalog.test.ts`, где уже импортирован `seedCatalog`; первый — в `domain/catalog.test.ts`). В `seed.test.ts` после `seedDatabase(db)`: `expect(db.select().from(recipes).all().every((r) => r.caloriesPerServing > 0)).toBe(true);`. В первый тест `plan-service.test.ts` добавить `expect(slots.every((s) => s.caloriesPerServing > 0)).toBe(true);`.

- [ ] **Step 2: Убедиться, что тесты падают** (`npm test -- src/lib/server/domain/catalog.test.ts`): `caloriesPerServing` не существует / проверка не проходит.
- [ ] **Step 3: Реализовать.**
  - `types.ts`: добавить поле в `Recipe`.
  - `fixtures.ts`: в дефолт `makeRecipe` добавить `caloriesPerServing: 300`.
  - `schema.ts`: колонка `caloriesPerServing: integer('calories_per_serving').notNull().default(0)`.
  - Миграция + journal.
  - `catalog.ts`: проверка `Number.isInteger(recipe.caloriesPerServing) && recipe.caloriesPerServing >= 1` с русским сообщением.
  - `recipe-builder.ts`: новая сигнатура; все 64 вызова в четырёх файлах рецептов обновить — третьим аргументом после заголовка ставится правдоподобное целое число ккал на порцию (ориентир 150–800; для салатов/перекусов меньше). Значения примерные; важно, чтобы каждое было положительным целым.
  - `plan-service.ts`: в `PlanSlotView` и выборку `getPlanSlots` добавить `caloriesPerServing`.
- [ ] **Step 4: `npm test`, `npm run check`, `npm run build` — зелёные.**
- [ ] **Step 5: Коммит** `feat: add approximate calories per serving`.

---

### Task 3: Сводка недели

**Files:**
- Create: `src/lib/server/domain/summary.ts`, `src/lib/server/domain/summary.test.ts`
- Modify: `src/lib/server/plan-service.ts`, `src/lib/server/plan-service.test.ts`

**Interfaces:**
- Produces (summary.ts):

```ts
export interface SummarySlot {
	caloriesPerServing: number;
	cookTimeMin: number;
	cuisine: string;
}

export interface PlanSummary {
	averageCaloriesPerDay: number; // round(Σ(caloriesPerServing × servings) / 7 / 10) × 10
	dishCount: number;
	averageCookTimeMin: number; // round(mean)
	cuisineCount: number; // уникальные cuisine
}

export function summarizePlan(slots: SummarySlot[], servings: number): PlanSummary;
```

Пустые слоты дают нули во всех полях.

- Produces (plan-service.ts): `PlanSlotView.cuisine: string`; `getPlanSummary(weekStart: string, deps?: { db?: Db }): PlanSummary | null` — `null`, если плана нет или нет активного результата (`readyAt == null` или нет `profileSnapshot`); иначе `summarizePlan(getPlanSlots(weekStart, deps), plan.profileSnapshot.servings)`. Пока идёт пересборка, возвращается сводка старого активного плана.

- [ ] **Step 1: Тесты** `summary.test.ts`:

```ts
import { it, expect } from 'vitest';
import { summarizePlan } from './summary';

it('averages calories over the week and rounds to tens', () => {
	const slots = Array.from({ length: 7 }, (_, i) => ({
		caloriesPerServing: 333,
		cookTimeMin: 30,
		cuisine: i % 2 === 0 ? 'русская' : 'итальянская'
	}));
	expect(summarizePlan(slots, 1)).toEqual({
		averageCaloriesPerDay: 330,
		dishCount: 7,
		averageCookTimeMin: 30,
		cuisineCount: 2
	});
});

it('multiplies by the plan servings', () => {
	const slots = Array.from({ length: 7 }, () => ({ caloriesPerServing: 400, cookTimeMin: 15, cuisine: 'русская' }));
	expect(summarizePlan(slots, 2).averageCaloriesPerDay).toBe(800);
});

it('returns zeros for an empty plan', () => {
	expect(summarizePlan([], 2)).toEqual({
		averageCaloriesPerDay: 0,
		dishCount: 0,
		averageCookTimeMin: 0,
		cuisineCount: 0
	});
});
```

В `plan-service.test.ts`:

```ts
it('summarizes the active plan using the snapshot servings', () => {
	const db = seededDb();
	const original = getProfile(db);
	const { attemptId } = startPlanAttempt('2026-12-21', original, { db });
	runPlanAttempt('2026-12-21', attemptId, seedCatalog, { db });
	saveProfile({ ...original, servings: 5 }, db);
	const summary = getPlanSummary('2026-12-21', { db });
	expect(summary).toEqual(summarizePlan(getPlanSlots('2026-12-21', { db }), original.servings));
	expect(summary?.dishCount).toBe(21);
	expect(getPlanSummary('2026-12-28', { db })).toBeNull();
});

it('keeps the old summary while a regeneration is pending', () => {
	const db = seededDb();
	const profile = getProfile(db);
	const { attemptId } = startPlanAttempt('2026-12-21', profile, { db });
	runPlanAttempt('2026-12-21', attemptId, seedCatalog, { db });
	const before = getPlanSummary('2026-12-21', { db });
	startPlanAttempt('2026-12-21', profile, { db });
	expect(getPlanSummary('2026-12-21', { db })).toEqual(before);
});
```

Импортировать `summarizePlan` из `./domain/summary`, `getPlanSummary` — из `./plan-service`.

- [ ] **Step 2: Падающие тесты** (модуль/функция отсутствуют).
- [ ] **Step 3: Реализовать** `summary.ts`, добавить `cuisine` в `PlanSlotView` и выборку `getPlanSlots`, добавить `getPlanSummary`.
- [ ] **Step 4: `npm test`, `npm run check` — зелёные.**
- [ ] **Step 5: Коммит** `feat: weekly plan summary`.

---

### Task 4: Фото рецептов и компонент картинки

**Files:**
- Create: `src/lib/components/RecipeImage.svelte`, `src/lib/server/recipe-images.test.ts`, `static/recipe-images/<recipeId>.webp` (64 файла), `static/recipe-images/CREDITS.md`

**Interfaces:**
- Produces (компонент): пропсы `{ recipeId: string; alt?: string; emoji?: string; class?: string }`; рендерит `<img>` с `src="/recipe-images/${recipeId}.webp"`, `loading="lazy"`, `decoding="async"`, и при ошибке загрузки (или если файла нет) — фолбэк-плитку с градиентом и эмодзи (`emoji ?? '🍽️'`). Картинка заполняет контейнер через `object-fit: cover`; контейнер имеет размеры от родителя. `alt` по умолчанию пустой.

- [ ] **Step 1: Тест** `src/lib/server/recipe-images.test.ts`:

```ts
import { it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { seedRecipes } from './seed-data/recipes';

const MAX_FILE_BYTES = 50 * 1024;
const MAX_TOTAL_BYTES = 4 * 1024 * 1024;

it('has an optimized WebP cover for every recipe', () => {
	let total = 0;
	for (const recipe of seedRecipes) {
		const path = `static/recipe-images/${recipe.id}.webp`;
		expect(existsSync(path), path).toBe(true);
		const bytes = statSync(path).size;
		expect(bytes, path).toBeLessThanOrEqual(MAX_FILE_BYTES);
		total += bytes;
		const header = readFileSync(path).subarray(0, 12);
		expect(header.toString('ascii', 0, 4), path).toBe('RIFF');
		expect(header.toString('ascii', 8, 12), path).toBe('WEBP');
	}
	expect(total).toBeLessThanOrEqual(MAX_TOTAL_BYTES);
});

it('records a source for every recipe image', () => {
	const credits = readFileSync('static/recipe-images/CREDITS.md', 'utf8');
	for (const recipe of seedRecipes) expect(credits, recipe.id).toContain(recipe.id);
});
```

- [ ] **Step 2: Убедиться, что тесты падают** (файлов нет).
- [ ] **Step 3: Создать компонент** `RecipeImage.svelte` по интерфейсу выше.
- [ ] **Step 4: Подобрать и обработать фото.** Для каждого из 64 `id` из `seedRecipes` найти бесплатное стоковое изображение блюда (источники: Unsplash, Pexels, Wikimedia Commons, Openverse; предпочтительно CC0/CC BY/BY-SA или лицензии Unsplash/Pexels; не использовать платные и NC/ND, где это возможно). Скачать, обрезать/вписать в 4:3, уменьшить до ширины 480–640 px (например, 560×420), сохранить WebP с качеством 70–80, удалить метаданные, положить в `static/recipe-images/<recipeId>.webp`. Цель — ≤ 50 КБ на файл и ≤ 4 МБ суммарно. Оригиналы и временные файлы не коммитить. Инструмент — на выбор (sharp, Python/Pillow и т. п.), в runtime-зависимости проекта не добавлять.
- [ ] **Step 5: `CREDITS.md`.** Таблица/список: для каждого `recipeId` — источник (URL страницы/файла), автор, лицензия. Тест требует, чтобы каждый `recipeId` встречался в файле.
- [ ] **Step 6: `npm test`, `npm run check`, `npm run build` — зелёные.**
- [ ] **Step 7: Коммит** `feat: recipe images and image component`.

---

### Task 5: Служба замены блюда

**Files:**
- Create: `src/lib/server/plan-replacement.ts`, `src/lib/server/plan-replacement.test.ts`
- Modify: `src/lib/server/domain/planner.ts` (`recipePreferenceScore`), `src/lib/server/domain/planner.test.ts`

**Interfaces:**
- Produces (planner.ts): `export function recipePreferenceScore(recipe: Recipe, profile: ProfileSnapshot): number` — 1 за каждый любимый ингредиент рецепта + 2, если кухня в `likedCuisines`. Планировщик использует эту же оценку в своей таблице `scoreById` (плюс seed-шум), поведение генерации не меняется.
- Produces (plan-replacement.ts):

```ts
export interface ReplacementCandidate {
	id: string;
	title: string;
	cookTimeMin: number;
	cuisine: string;
	caloriesPerServing: number;
}

export type ReplacementCandidatesResult =
	| { ok: true; candidates: ReplacementCandidate[] }
	| { ok: false; error: string };

export type ReplaceSlotResult = { ok: true } | { ok: false; error: string };

export function getReplacementCandidates(
	weekStart: string,
	dayIndex: number,
	meal: Meal,
	deps?: { db?: Db }
): ReplacementCandidatesResult;

export function replacePlanSlot(
	weekStart: string,
	dayIndex: number,
	meal: Meal,
	recipeId: string,
	deps?: { db?: Db; now?: Date }
): ReplaceSlotResult;
```

Поведение:
- Обе функции работают только с активным планом (`readyAt != null`, `profileSnapshot != null`) и при `pendingAttemptId == null`. Иначе `ok:false` с русской ошибкой (`Меню ещё не собрано.`, `Меню пересобирается. Попробуйте после завершения.`).
- `getReplacementCandidates`: слот `(dayIndex, meal)` должен существовать; загрузить каталог; рецепт подходит, если `recipeIsAllowed(recipe, ingredientsById, plan.profileSnapshot, meal)` и его id не входит в множество id всех слотов плана (включая текущий); вернуть `{ id, title, cookTimeMin, cuisine, caloriesPerServing }`, отсортированные по `recipePreferenceScore` по убыванию, затем по `title` (ru).
- `replacePlanSlot`: в транзакции заново прочитать план и слот; проверить активность, отсутствие pending, существование слота, существование рецепта, `recipeIsAllowed` по снимку плана, отсутствие рецепта в любом слоте недели; обновить `recipe_id` целевого слота и `plans.updated_at`; вернуть `{ ok: true }`. При ошибках слот не меняется. Ошибки: `Блюдо для этого дня и приёма пищи не найдено.`, `Рецепт не найден.`, `Блюдо не подходит под фильтры меню.`, `Это блюдо уже есть в меню на этой неделе.` (тесты могут проверять подстроки).

- [ ] **Step 1: Тест оценки предпочтений** в `planner.test.ts`:

```ts
it('scores liked ingredients and cuisines', () => {
	const recipe = makeRecipe('liked', {
		cuisine: 'русская',
		ingredients: [{ ingredientId: 'walnut', amount: 10, unit: 'g' }]
	});
	const profile = profileWith({ likedIngredientIds: ['walnut'], likedCuisines: ['русская'] });
	expect(recipePreferenceScore(recipe, profile)).toBe(3);
});
```

Импортировать `recipePreferenceScore` из `./planner`.

- [ ] **Step 2: Тесты замены** `plan-replacement.test.ts` (хелперы `seededDb()` — как в `plan-service.test.ts`, `readyPlan(db, profile)` — `startPlanAttempt` + `runPlanAttempt` с `seedCatalog`; `WEEK = '2026-12-21'`):

```ts
it('offers only unused recipes allowed for the slot under the plan snapshot', () => {
	const db = seededDb();
	const profile = { ...getProfile(db), allergens: ['milk'] as Allergen[] };
	readyPlan(db, profile);
	const slots = getPlanSlots(WEEK, { db });
	const used = new Set(slots.map((s) => s.recipeId));
	const slot = slots[0]!;
	const result = getReplacementCandidates(WEEK, slot.dayIndex, slot.meal, { db });
	expect(result.ok).toBe(true);
	if (!result.ok) return;
	const ingredients = new Map(seedCatalog.ingredients.map((i) => [i.id, i]));
	for (const candidate of result.candidates) {
		expect(used.has(candidate.id)).toBe(false);
		const recipe = seedCatalog.recipes.find((r) => r.id === candidate.id)!;
		expect(recipeIsAllowed(recipe, ingredients, profile, slot.meal)).toBe(true);
	}
});

it('keeps using the plan snapshot after the profile changes', () => {
	const db = seededDb();
	const profile = { ...getProfile(db), allergens: ['milk'] as Allergen[] };
	readyPlan(db, profile);
	saveProfile({ ...profile, allergens: [] }, db);
	const slot = getPlanSlots(WEEK, { db })[0]!;
	const result = getReplacementCandidates(WEEK, slot.dayIndex, slot.meal, { db });
	expect(result.ok).toBe(true);
	if (!result.ok) return;
	const ingredients = new Map(seedCatalog.ingredients.map((i) => [i.id, i]));
	for (const candidate of result.candidates) {
		const recipe = seedCatalog.recipes.find((r) => r.id === candidate.id)!;
		expect(recipeIsAllowed(recipe, ingredients, profile, slot.meal)).toBe(true);
	}
});

it('replaces only the chosen slot', () => {
	const db = seededDb();
	readyPlan(db);
	const before = getPlanSlots(WEEK, { db });
	const target = before[0]!;
	const candidates = getReplacementCandidates(WEEK, target.dayIndex, target.meal, { db });
	expect(candidates.ok).toBe(true);
	if (!candidates.ok) return;
	const replacement = candidates.candidates[0]!;
	expect(replacePlanSlot(WEEK, target.dayIndex, target.meal, replacement.id, { db })).toEqual({ ok: true });
	const after = getPlanSlots(WEEK, { db });
	for (const oldSlot of before) {
		const current = after.find((s) => s.dayIndex === oldSlot.dayIndex && s.meal === oldSlot.meal)!;
		if (oldSlot.dayIndex === target.dayIndex && oldSlot.meal === target.meal) {
			expect(current.recipeId).toBe(replacement.id);
			expect(current.title).toBe(replacement.title);
		} else {
			expect(current.recipeId).toBe(oldSlot.recipeId);
		}
	}
	expect(getShoppingList(WEEK, { db })).not.toBeNull();
	expect(getPlanSummary(WEEK, { db })?.dishCount).toBe(before.length);
});

it('rejects a recipe already used elsewhere in the week', () => {
	const db = seededDb();
	readyPlan(db);
	const slots = getPlanSlots(WEEK, { db });
	const target = slots[0]!;
	const other = slots.find((s) => s.dayIndex !== target.dayIndex || s.meal !== target.meal)!;
	const result = replacePlanSlot(WEEK, target.dayIndex, target.meal, other.recipeId, { db });
	expect(result.ok).toBe(false);
	if (!result.ok) expect(result.error).toMatch(/уже есть/);
	expect(getPlanSlots(WEEK, { db })[0]!.recipeId).toBe(target.recipeId);
});

it('rejects a recipe with a forbidden allergen', () => {
	const db = seededDb();
	const profile = { ...getProfile(db), allergens: ['milk'] as Allergen[] };
	readyPlan(db, profile);
	const slots = getPlanSlots(WEEK, { db });
	const used = new Set(slots.map((s) => s.recipeId));
	const ingredients = new Map(seedCatalog.ingredients.map((i) => [i.id, i]));
	const forbidden = seedCatalog.recipes.find(
		(r) =>
			!used.has(r.id) &&
			r.ingredients.some((line) => ingredients.get(line.ingredientId)?.allergens.includes('milk'))
	)!;
	const target = slots[0]!;
	expect(replacePlanSlot(WEEK, target.dayIndex, target.meal, forbidden.id, { db }).ok).toBe(false);
});

it('rejects replacements while a regeneration is pending', () => {
	const db = seededDb();
	readyPlan(db);
	const slot = getPlanSlots(WEEK, { db })[0]!;
	const candidates = getReplacementCandidates(WEEK, slot.dayIndex, slot.meal, { db });
	expect(candidates.ok).toBe(true);
	if (!candidates.ok) return;
	startPlanAttempt(WEEK, getProfile(db), { db });
	expect(replacePlanSlot(WEEK, slot.dayIndex, slot.meal, candidates.candidates[0]!.id, { db }).ok).toBe(false);
	expect(getReplacementCandidates(WEEK, slot.dayIndex, slot.meal, { db }).ok).toBe(false);
});

it('rejects replacements when there is no active plan', () => {
	const db = seededDb();
	expect(replacePlanSlot(WEEK, 0, 'breakfast', 'oats_banana_porridge', { db }).ok).toBe(false);
});

it('sorts candidates by preference score', () => {
	const db = seededDb();
	const profile = { ...getProfile(db), likedIngredientIds: ['walnut', 'honey'] };
	readyPlan(db, profile);
	const slot = getPlanSlots(WEEK, { db }).find((s) => s.meal === 'breakfast')!;
	const result = getReplacementCandidates(WEEK, slot.dayIndex, slot.meal, { db });
	expect(result.ok).toBe(true);
	if (!result.ok) return;
	const scores = result.candidates.map((c) => {
		const recipe = seedCatalog.recipes.find((r) => r.id === c.id)!;
		return recipePreferenceScore(recipe, profile);
	});
	for (let i = 1; i < scores.length; i++) expect(scores[i - 1]!).toBeGreaterThanOrEqual(scores[i]!);
});
```

Импорты: `Allergen`, `Meal` из `../domain/types`; `getProfile`, `saveProfile` из `./profile`; `startPlanAttempt`, `runPlanAttempt`, `getPlanSlots`, `getShoppingList`, `getPlanSummary` из `./plan-service`; `getReplacementCandidates`, `replacePlanSlot` из `./plan-replacement`; `recipeIsAllowed`, `recipePreferenceScore` из `./domain/planner`; `seedDatabase` из `./seed`; `seedCatalog` из `./seed-data/catalog`.

- [ ] **Step 3: Падающие тесты** (модули/функции отсутствуют).
- [ ] **Step 4: Реализовать** `recipePreferenceScore`, использовать его в планировщике, создать `plan-replacement.ts` с транзакционной проверкой.
- [ ] **Step 5: `npm test`, `npm run check`, `npm run build` — зелёные.**
- [ ] **Step 6: Коммит** `feat: replace a single plan slot`.

---

### Task 6: Маршруты — сводка, action замены, эндпоинт кандидатов

**Files:**
- Modify: `src/routes/+page.server.ts`
- Create: `src/routes/api/plans/[weekStart]/replacement-candidates/+server.ts`

**Interfaces:**
- `load` недельной страницы дополнительно возвращает `summary: getPlanSummary(weekStart)`; существующие поля (`weekStart`, `weekDates`, `plan`, `slots`, `shopping`) остаются.
- Новый action `replace`: поля формы `weekStart`, `dayIndex`, `meal`, `recipeId`; валидирует неделю (`isDateOnly` + `mondayOf === weekStart`), `dayIndex` (целое 0–6), `meal` (из `MEALS`), `recipeId` (непустая строка); вызывает `replacePlanSlot`; при ошибке — `fail(400, { replaceError: result.error })`, при успехе — `{ replaced: true as const }`. Action `generate` не меняется. Замечание: после появления union-типа `form` проверки вроде `form?.message` могут потребовать сужения (`'message' in form`).
- Эндпоинт `GET /api/plans/[weekStart]/replacement-candidates?dayIndex=<0–6>&meal=<breakfast|lunch|dinner|snack>`: невалидные параметры — `json({ error: 'Некорректные параметры' }, { status: 400 })`; иначе `getReplacementCandidates`; ошибка — `json({ error: result.error }, { status: 409 })`; успех — `json({ candidates: result.candidates })`.

- [ ] **Step 1: Реализовать** `load` и action в `+page.server.ts`, создать эндпоинт.
- [ ] **Step 2: `npm test`, `npm run check`, `npm run build` — зелёные.**
- [ ] **Step 3: Коммит** `feat: plan summary and replacement endpoints`.

---

### Task 7: Новая недельная страница и диалог замены

**Files:**
- Modify: `src/routes/+page.svelte` (существенно переписать)
- Create: `src/lib/components/week/WeekSidebar.svelte`, `src/lib/components/week/DayRow.svelte`, `src/lib/components/week/MealCard.svelte`, `src/lib/components/week/ReplaceDishDialog.svelte` (допустимы другие имена/разбиение, если поведение и интерфейсы ниже сохранены)

**Interfaces:**
- Consumes: `data.summary: PlanSummary | null`, `data.slots` (с `caloriesPerServing`, `cuisine`), `data.plan`, `data.weekStart`, `data.weekDates`, `data.shopping`; action `?/replace` из Task 6; эндпоинт кандидатов из Task 6; `RecipeImage` из Task 4; shadcn `dialog` из Task 1.
- Поведение страницы — по дизайну (`docs/superpowers/specs/2026-12-18-ui-refresh-design.md`, разделы 6–7, 12): слева sticky-сайдбар с заголовком, сводкой (`≈ N ккал` средне в день, число блюд, среднее время, число кухонь; при отсутствии активного плана — «—»), кнопкой-ссылкой «Изменить предпочтения» на `/profile` и формой «Собрать заново»/«Собрать меню» (`?/generate`, disabled, пока `plan.generating`); справа верхняя строка: вкладки Tabs «Меню»/«Покупки» и сразу за ними переключатель недели `← 21–27 декабря →` (ссылки `/?week=...`), ниже — алерты ошибок/статуса; вкладка «Меню» — семь строк дней с карточками приёмов пищи; карточка — `RecipeImage`, бейдж приёма пищи, название-ссылка на рецепт, время, иконка замены (только иконка; `aria-label="Заменить блюдо"`, доступна с клавиатуры и на тач-экране; визуально приглушена, подсвечивается на hover/focus-within); генерация без активного плана — скелетоны строк, с активным — старый план остаётся, кнопки замены недоступны; пустое состояние — приглашение проверить профиль и собрать меню; адаптив: на узком экране сайдбар сверху, карточки в столбец, верхняя строка переносится.
- Анимации: появление строк/карточек с задержкой по дню (только при первом показе/после готовности, не при опросе статуса), подъём карточки и лёгкое увеличение картинки при наведении, плавный счётчик калорий (уважает reduced-motion, серверный рендер сразу с итоговым числом), скелетон-шиммер при сборке, плавная смена вкладок; все transform-анимации отключаются глобальным правилом из Task 1 (JS-счётчик проверяет `prefers-reduced-motion`).
- Диалог замены: открывается по иконке; заголовок с днём и приёмом пищи; при открытии `fetch('/api/plans/${weekStart}/replacement-candidates?dayIndex=...&meal=...')`; состояния загрузки/ошибки/пустого списка; поиск по названию (клиентский фильтр); список кандидатов с `RecipeImage`, названием, временем, кухней, калориями; выбор кандидата отправляет форму `POST` на `?/replace` (скрытые `weekStart`, `dayIndex`, `meal`, `recipeId`) через `use:enhance`, при успехе закрывает диалог и вызывает `invalidateAll()`, при ошибке показывает `replaceError` (из результата enhance или страницы) в диалоге; закрытие по Escape/кнопке; пока идёт отправка — состояние загрузки. Если кандидатов нет — «Подходящих блюд нет» (текст на усмотрение исполнителя).

- [ ] **Step 1: Реализовать** компоненты и переписать `+page.svelte`. Логику опроса статуса, форматы дат, вкладки и форму генерации сохранить.
- [ ] **Step 2: Проверка.** `npm test`, `npm run check`, `npm run build`; ручной smoke: профиль → собрать меню → видны 7 строк, сайдбар со сводкой, фото/фолбэк, иконки замены; клик по иконке → диалог → кандидаты → замена → слот и сводка обновились, список покупок изменился; повторная замена и недоступность во время генерации; тёмная тема, крупные шрифты, переключатель недели рядом с вкладками, адаптив при суженном окне, reduced-motion (включить в ОС/DevTools).
- [ ] **Step 3: Коммит** `feat: redesign weekly plan page and dish replacement dialog`.

---

### Task 8: Список покупок в новом стиле

**Files:**
- Modify: `src/lib/components/ShoppingList.svelte`

**Interfaces:**
- Пропсы прежние: `{ items: ShoppingItem[]; weekStart: string }`; хранение отметок в localStorage (`shopping:${weekStart}`) и копирование списка не меняются.
- Добавить строку прогресса «Куплено X из Y» и/или заполненную полосу (по отмеченным `ingredientId`), крупнее шрифты и отступы, тёмные карточки/разделители, аккуратные заголовки категорий; пустое состояние — по-прежнему «Список появится после сборки меню.».

- [ ] **Step 1: Реализовать** новый вид компонента.
- [ ] **Step 2: Проверка.** `npm test`, `npm run check`, `npm run build`; ручной smoke: отметки, прогресс, перезагрузка, копирование.
- [ ] **Step 3: Коммит** `feat: restyle shopping list`.

---

### Task 9: Профиль и рецепты в новом стиле

**Files:**
- Modify: `src/routes/profile/+page.svelte`, `src/routes/recipes/+page.server.ts`, `src/routes/recipes/+page.svelte`, `src/routes/recipes/[id]/+page.server.ts`, `src/routes/recipes/[id]/+page.svelte`

**Interfaces:**
- `/recipes`: load дополнительно отдаёт `caloriesPerServing` у каждого рецепта; страница показывает `RecipeImage`, название, кухню, время, калории (`≈ N ккал`), бейджи приёмов; поиск и фильтр по приёму пищи сохраняются, стиль крупнее.
- `/recipes/[id]`: load отдаёт `caloriesPerServing`; страница показывает крупное фото/фолбэк (`RecipeImage`), название, кухню, время, `≈ N ккал / порция`, ингредиенты с пересчётом под порции профиля (как сейчас) и шаги.
- `/profile`: поля, валидация и поведение не меняются; только тёмное оформление и крупнее шрифты/отступы (карточки, ошибки, успех).

- [ ] **Step 1: Реализовать** изменения данных в load и вёрстку страниц.
- [ ] **Step 2: Проверка.** `npm test`, `npm run check`, `npm run build`; ручной smoke: профиль сохраняется, каталог с фото/калориями, страница рецепта с фото/калориями, поиск/фильтр.
- [ ] **Step 3: Коммит** `feat: restyle profile and recipe pages`.

---

### Task 10: README и финальная проверка

**Files:**
- Modify: `README.md`

**Interfaces:**
- README дополняется: тёмная тема, новая недельная страница, калории — приблизительные, где лежат значения (`caloriesPerServing` в `seed-data/recipes`, после правки — `npm run db:seed`), фото и кредиты (`static/recipe-images/`, `CREDITS.md`), замена блюда (до пересборки, по снимку плана), миграция + сид для существующих баз. Обновить описание состава сида, если нужно.

- [ ] **Step 1: Обновить** README.
- [ ] **Step 2: Финальная проверка.**

```bash
npm test
npm run check
npm run build
```

Ожидается: все тесты (включая новые) зелёные, check — 0 ошибок, build — успешно. Ручной чек-лист — по Task 7 и Task 9; проверить также, что ошибка Redis/пересборки по-прежнему не теряет активный план и не оставляет «Собираем…» навсегда.

- [ ] **Step 3: Коммит** `docs: document UI refresh`.

---

## Self-review (выполнено при написании)

- Покрытие дизайна: тема/типографика — Task 1 и UI-задачи; недельная страница и диалог — Task 7; калории — Tasks 2, 3, 7, 9; фото — Tasks 4, 7, 9; замена — Tasks 5, 6, 7; покупки, профиль, рецепты — Tasks 8, 9; анимации — Tasks 1, 7, 8, 9; README/проверка — Task 10. Магазины, LLM, БЖУ, светлая тема — вне плана (как в дизайне).
- Типы согласованы: `Recipe.caloriesPerServing` → `PlanSlotView.caloriesPerServing`/`cuisine` → `summarizePlan`/`PlanSummary` → `getPlanSummary` → `+page.server.ts` → UI; `ReplacementCandidate`/`ReplaceSlotResult` → эндпоинт/action → диалог; `RecipeImage` — общий компонент для Tasks 4, 7, 9.
- Review Focus: тесты на снимок профиля в сводке (Task 3) и кандидатах (Task 5), запрет замены во время генерации (Task 5), запрет дублей (Task 5), пересчёт покупок/сводки после замены (Task 5).
- Шаги не содержат TBD; спорные детали (значения калорий, подбор фото, точные стили/анимации) отнесены к исполнителю в дизайне и в задачах.
