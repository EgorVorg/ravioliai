# Home Stock (Что есть дома) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Добавить отдельную страницу «Что есть дома» с сохранённым списком продуктов по названиям и двумя блоками рецептов: «Можно приготовить сейчас» и «Не хватает 1–2 продуктов».

**Architecture:** Чистые правила доступности и сопоставления продуктов, новая таблица `stock_items` и сервис хранения, маршрут `/stock` с формой и результатами. Список влияет только на этот экран; недельный план, генератор и покупки не меняются.

**Tech Stack:** SvelteKit 2, Svelte 5, TypeScript, Tailwind 4, shadcn-svelte, Drizzle/SQLite, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-21-home-stock-design.md`

## Global Constraints

- Отдельный режим: не менять недельный план, генератор меню, список покупок и существующие `pantry`-флаги.
- Ввод только названиями, без количеств, единиц, сроков годности и учёта остатков.
- Продукты сопоставляются существующей логикой нормализации и синонимов (`matchIngredientId` / `normalizeStoreProductName`).
- Список сохраняется в БД, глобальный для приложения; пустой список допустим и очищает набор.
- Неизвестные строки не сохраняются и не подменяются догадкой; при любой неизвестной строке набор не меняется, ошибка показывается, введённый текст остаётся в поле.
- Обязательные ингредиенты: `amount !== null` и ингредиент не `pantry`. `pantry`-продукты доступны всегда; строки «по вкусу» (`amount === null`) недостающими не считаются.
- Профиль применяется по текущим аллергиям, диете, нелюбимым ингредиентам и `maxCookTimeMin`; выбор приёмов пищи (`profile.meals`) не ограничивает этот подбор. Показываются рецепты всех приёмов.
- Рецепты с тремя и более недостающими продуктами не показываются.
- UI русскоязычный, тёмный, с острыми углами; используется общий широкий контейнер и навигация; до завершения брифинга страница недоступна по общим правилам приложения.
- Миграция `0004_stock_items.sql`; таблица ссылается на `ingredients` с `on delete cascade`.
- Существующие тесты зелёные; после задач — `npm test`, `npm run check`, `npm run build` (где применимо).

## File Structure

- `src/lib/server/domain/planner.ts` — выделение `recipeMatchesProfile`, чтобы фильтр по профилю можно было использовать без приёма пищи.
- `src/lib/server/domain/stock.ts` — чистые функции сопоставления ввода и распределения рецептов по доступности.
- `src/lib/server/domain/stock.test.ts` — тесты правил доступности и сортировки.
- `drizzle/0004_stock_items.sql`, `drizzle/meta/_journal.json` — таблица запасов.
- `src/lib/server/db/schema.ts` — Drizzle-таблица `stockItems`.
- `src/lib/server/stock-service.ts` — чтение, замена и сохранение списка из текста.
- `src/lib/server/stock-service.test.ts` — тесты сохранения, очистки и ошибок ввода.
- `src/routes/stock/+page.server.ts` — загрузка результатов и действие сохранения.
- `src/routes/stock/+page.svelte` — форма, ошибки, два блока карточек.
- `src/routes/+layout.svelte` — пункт навигации «Что дома».
- `README.md` — описание раздела и ограничений.

## Review Focus

1. Неизвестные строки не меняют сохранённый набор, возвращаются как ошибка, а введённый текст остаётся в поле; пустые строки и дубликаты не создают лишних записей — тесты `resolveStockInput` / `saveStockFromInput` в Task 1–2 и браузерный smoke в Task 3.
2. `pantry`-продукты и ингредиенты «по вкусу» не считаются недостающими; рецепт с тремя и более недостающими не показывается — тесты Task 1.
3. Аллергии, диета, нелюбимые ингредиенты и ограничение времени применяются, а ограничение по `profile.meals` не применяется — тесты Task 1.
4. Первый блок содержит только рецепты без недостающих продуктов; второй — только с одним или двумя; сортировка по числу недостающих, затем предпочтениям и названию — тесты Task 1.
5. Пустой список, сохранение, замена и очистка работают; при пустом сохранённом наборе страница показывает приглашение, а не два пустых блока — тесты Task 2 и браузерный smoke в Task 3.

---

### Task 1: Правила доступности и сопоставление продуктов

**Files:**
- Modify: `src/lib/server/domain/planner.ts`
- Create: `src/lib/server/domain/stock.ts`
- Test: `src/lib/server/domain/stock.test.ts`

**Interfaces:**
- Produces: `recipeMatchesProfile(recipe, ingredientsById, profile): boolean`; `recipeIsAllowed` delegates to it after checking the meal.
- Produces: `resolveStockInput(input: string, ingredients: readonly Ingredient[]): { ingredientIds: string[]; unmatched: string[] }`.
- Produces: `StockMatch { recipe: Recipe; missingIngredientIds: string[] }`, `StockSuggestions { ready: StockMatch[]; almost: StockMatch[] }`.
- Produces: `getStockSuggestions(catalog, profile, stockedIngredientIds: ReadonlySet<string>): StockSuggestions`.

- [ ] **Step 1: Write failing tests**

Create `src/lib/server/domain/stock.test.ts`:

```ts
import { expect, it } from 'vitest';
import type { ProfileSnapshot } from '../../domain/types';
import { DEFAULT_PROFILE } from '../profile';
import { makeIngredient, makeRecipe } from './fixtures';
import { getStockSuggestions, resolveStockInput } from './stock';

function profile(overrides: Partial<ProfileSnapshot> = {}): ProfileSnapshot {
	return { ...DEFAULT_PROFILE, meals: ['breakfast'], ...overrides };
}

const line = (ingredientId: string, amount: number | null = 100) => ({
	ingredientId,
	amount,
	unit: 'g' as const
});

it('resolves names and synonyms, deduplicates and reports unknown lines', () => {
	const ingredients = [
		makeIngredient('milk', { name: 'Молоко' }),
		makeIngredient('chicken', { name: 'Куриная грудка', synonyms: ['куриное филе'] })
	];
	expect(
		resolveStockInput('Молоко 3,2%\n\nКуриное филе\nНечто\nмолоко', ingredients)
	).toEqual({
		ingredientIds: ['milk', 'chicken'],
		unmatched: ['Нечто']
	});
});

it('splits ready and almost-ready recipes, ignoring pantry and optional ingredients', () => {
	const ingredients = [
		makeIngredient('base'),
		makeIngredient('salt', { pantry: true }),
		makeIngredient('spice'),
		makeIngredient('one'),
		makeIngredient('two'),
		makeIngredient('three')
	];
	const recipes = [
		makeRecipe('ready', {
			mealTypes: ['dinner'],
			ingredients: [line('base'), line('salt'), line('spice', null)]
		}),
		makeRecipe('one', { ingredients: [line('base'), line('one')] }),
		makeRecipe('two', { ingredients: [line('base'), line('one'), line('two')] }),
		makeRecipe('three', {
			ingredients: [line('base'), line('one'), line('two'), line('three')]
		})
	];
	const result = getStockSuggestions(
		{ ingredients, recipes },
		profile({ meals: ['breakfast'] }),
		new Set(['base'])
	);
	expect(result.ready.map((match) => match.recipe.id)).toEqual(['ready']);
	expect(result.almost.map((match) => match.recipe.id)).toEqual(['one', 'two']);
	expect(result.almost[0].missingIngredientIds).toEqual(['one']);
	expect(result.almost[1].missingIngredientIds).toEqual(['one', 'two']);
});

it('applies profile restrictions but does not filter by selected meals', () => {
	const ingredients = [
		makeIngredient('base'),
		makeIngredient('milk', { allergens: ['milk'] }),
		makeIngredient('onion'),
		makeIngredient('beef', { category: 'meat' })
	];
	const recipes = [
		makeRecipe('allergen', { ingredients: [line('base'), line('milk')] }),
		makeRecipe('disliked', { ingredients: [line('base'), line('onion')] }),
		makeRecipe('meat', { ingredients: [line('base'), line('beef')] }),
		makeRecipe('slow', { cookTimeMin: 60, ingredients: [line('base')] })
	];
	const result = getStockSuggestions(
		{ ingredients, recipes },
		profile({
			allergens: ['milk'],
			dislikedIngredientIds: ['onion'],
			diet: 'vegetarian',
			maxCookTimeMin: 30
		}),
		new Set(['base'])
	);
	expect([...result.ready, ...result.almost]).toEqual([]);
});

it('orders almost matches by missing count, then preference, then title', () => {
	const ingredients = [
		makeIngredient('base'),
		makeIngredient('one'),
		makeIngredient('two')
	];
	const recipes = [
		makeRecipe('one-plain', {
			cuisine: 'обычная',
			ingredients: [line('base'), line('one')]
		}),
		makeRecipe('one-liked', {
			cuisine: 'любимая',
			ingredients: [line('base'), line('one')]
		}),
		makeRecipe('two-liked', {
			cuisine: 'любимая',
			ingredients: [line('base'), line('one'), line('two')]
		}),
		makeRecipe('two-plain', {
			cuisine: 'обычная',
			ingredients: [line('base'), line('one'), line('two')]
		})
	];
	const result = getStockSuggestions(
		{ ingredients, recipes },
		profile({ likedCuisines: ['любимая'] }),
		new Set(['base'])
	);
	expect(result.almost.map((match) => match.recipe.id)).toEqual([
		'one-liked',
		'one-plain',
		'two-liked',
		'two-plain'
	]);
});

it('orders ready recipes by preference before title', () => {
	const ingredients = [makeIngredient('base')];
	const recipes = [
		makeRecipe('ready-a', { cuisine: 'обычная', ingredients: [line('base')] }),
		makeRecipe('ready-z', { cuisine: 'любимая', ingredients: [line('base')] })
	];
	const result = getStockSuggestions(
		{ ingredients, recipes },
		profile({ likedCuisines: ['любимая'] }),
		new Set(['base'])
	);
	expect(result.ready.map((match) => match.recipe.id)).toEqual(['ready-z', 'ready-a']);
});
```

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npm test -- src/lib/server/domain/stock.test.ts`
Expected: FAIL — stock module/types are missing.

- [ ] **Step 3: Implement profile split and stock rules**

Extract the profile-only checks from `recipeIsAllowed` into exported `recipeMatchesProfile` and have `recipeIsAllowed` check the meal first and then delegate. Implement `resolveStockInput` with `parseStoreProductNames` and `matchIngredientId`: trim/ignore empty lines, collect unique matched ingredient IDs, collect unique unmatched names. Implement `getStockSuggestions`: skip recipes rejected by `recipeMatchesProfile`; required lines are non-pantry lines with an amount; missing IDs preserve recipe ingredient order and are unique; put recipes with zero missing into `ready`, one or two into `almost`, and drop the rest. Sort `ready` by `recipePreferenceScore` descending then title; sort `almost` by missing count, then preference, then title.

- [ ] **Step 4: Run tests and full check**

Run: `npm test && npm run check`
Expected: new tests and existing planner tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/server/domain/planner.ts src/lib/server/domain/stock.ts src/lib/server/domain/stock.test.ts
git commit -m "feat: add home stock matching rules"
```

---

### Task 2: Хранение списка продуктов

**Files:**
- Modify: `src/lib/server/db/schema.ts`
- Create: `drizzle/0004_stock_items.sql`
- Modify: `drizzle/meta/_journal.json`
- Create: `src/lib/server/stock-service.ts`
- Test: `src/lib/server/stock-service.test.ts`

**Interfaces:**
- Produces: `listStockIngredientIds(deps?: { db?: Db }): string[]`.
- Produces: `replaceStockIngredientIds(ingredientIds: readonly string[], deps?: { db?: Db }): void`.
- Produces: `saveStockFromInput(input: string, deps?: { db?: Db }): { ok: true; ingredientIds: string[] } | { ok: false; unmatched: string[] }`.

- [ ] **Step 1: Write failing tests**

Create `src/lib/server/stock-service.test.ts`:

```ts
import { expect, it } from 'vitest';
import { createDb, migrateDb, type Db } from './db/index';
import { seedDatabase } from './seed';
import {
	listStockIngredientIds,
	replaceStockIngredientIds,
	saveStockFromInput
} from './stock-service';

function seededDb(): Db {
	const db = createDb(':memory:');
	migrateDb(db);
	seedDatabase(db);
	return db;
}

it('saves, replaces and clears the stock list', () => {
	const db = seededDb();
	expect(listStockIngredientIds({ db })).toEqual([]);
	replaceStockIngredientIds(['milk', 'egg'], { db });
	expect(new Set(listStockIngredientIds({ db }))).toEqual(new Set(['milk', 'egg']));
	replaceStockIngredientIds(['sour_cream'], { db });
	expect(new Set(listStockIngredientIds({ db }))).toEqual(new Set(['sour_cream']));
	replaceStockIngredientIds([], { db });
	expect(listStockIngredientIds({ db })).toEqual([]);
});

it('does not change stock when input has unknown products, and deduplicates valid input', () => {
	const db = seededDb();
	replaceStockIngredientIds(['milk'], { db });
	expect(saveStockFromInput('Молоко\nНеведомый продукт', { db })).toEqual({
		ok: false,
		unmatched: ['Неведомый продукт']
	});
	expect(listStockIngredientIds({ db })).toEqual(['milk']);

	const saved = saveStockFromInput('Молоко 3,2%\n\nСметана\nМолоко', { db });
	expect(saved.ok).toBe(true);
	expect(new Set(listStockIngredientIds({ db }))).toEqual(new Set(['milk', 'sour_cream']));
});

it('rejects unknown ingredient ids at the storage boundary', () => {
	const db = seededDb();
	expect(() => replaceStockIngredientIds(['missing'], { db })).toThrow();
});
```

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npm test -- src/lib/server/stock-service.test.ts`
Expected: FAIL — table/service do not exist.

- [ ] **Step 3: Implement schema, migration and service**

Add `stockItems` to `schema.ts`:

```ts
export const stockItems = sqliteTable('stock_items', {
	ingredientId: text('ingredient_id')
		.primaryKey()
		.references(() => ingredients.id, { onDelete: 'cascade' })
});
```

Create `0004_stock_items.sql`:

```sql
CREATE TABLE `stock_items` (
	`ingredient_id` text PRIMARY KEY NOT NULL,
	FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON UPDATE no action ON DELETE cascade
);
```

Add journal entry idx 4, tag `0004_stock_items`, timestamp `1766400000000`.

Implement `stock-service.ts`:

- `listStockIngredientIds` selects `ingredient_id` from `stock_items`.
- `replaceStockIngredientIds` deduplicates IDs, validates them against `loadCatalog(db).ingredients`, then deletes all rows and inserts the new set in one transaction. Empty input clears the table.
- `saveStockFromInput` calls `resolveStockInput` from Task 1; on any unmatched line returns `{ ok: false, unmatched }` without writing; otherwise calls `replaceStockIngredientIds` and returns `{ ok: true, ingredientIds }`.

- [ ] **Step 4: Run tests and full check**

Run: `npm test -- src/lib/server/stock-service.test.ts && npm test && npm run check`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add drizzle/0004_stock_items.sql drizzle/meta/_journal.json src/lib/server/db/schema.ts src/lib/server/stock-service.ts src/lib/server/stock-service.test.ts
git commit -m "feat: persist home stock list"
```

---

### Task 3: Страница «Что есть дома»

**Files:**
- Create: `src/routes/stock/+page.server.ts`
- Create: `src/routes/stock/+page.svelte`
- Modify: `src/routes/+layout.svelte`

**Interfaces:**
- Load returns:
  - `productsText: string` — canonical matched ingredient names, one per line, sorted by Russian name;
  - `hasStock: boolean`;
  - `ready` and `almost` — arrays of `{ id, title, description, mealTypes, cuisine, cookTimeMin, caloriesPerServing, missingIngredients }`.
- Default form action reads `products`, calls `saveStockFromInput`, returns `fail(400, { unmatched, products })` on failure or redirects to `/stock` on success.
- Nav item: `{ href: '/stock', label: 'Что дома' }`.

- [ ] **Step 1: Implement server load and action**

`load` should load the catalog, current profile, stock IDs and `getStockSuggestions`, map each stock ID to its ingredient name, and map recipe matches to the view shape above. The action must pass the raw `products` string back on failure; it must not write anything when `saveStockFromInput` returns unmatched names. A successful save redirects to `/stock` so the textarea and results come from the updated DB.

- [ ] **Step 2: Implement the page**

- Add the nav link between «Рецепты» and «Магазины».
- Header «Что есть дома» with a short explanation and a note that `pantry`-продукты and «по вкусу» не считаются недостающими.
- Form card: label, native `<textarea name="products">` prefilled with `form?.products ?? data.productsText`, save button. Render the active failure as a list of unmatched names; keep the submitted text in the textarea.
- If `data.hasStock` is false, show only an invitation to add products.
- If there is stock, show the two sections with counts:
  - «Можно приготовить сейчас» — recipe cards, or a message if empty.
  - «Не хватает 1–2 продуктов» — recipe cards with a visible missing list, or a message if empty.
- Recipe cards link to `/recipes/[id]`, use `RecipeImage`, show meal badges, cuisine, time and calories; the second block also shows missing ingredients. Use the existing sharp-corner style and a responsive auto-fit grid.
- Do not change weekly plan, shopping list, or recipe action code.

- [ ] **Step 3: Verify**

Run: `npm test && npm run check && npm run build`. Then browser smoke with a completed-profile scratch DB: save products; see both blocks; fix an unknown line and confirm the error; clear the list; open a recipe from a promotion; confirm the plan and shopping list are unchanged. Check that an allergy/disliked/time restriction removes relevant recipes.

- [ ] **Step 4: Commit**

```bash
git add src/routes/stock src/routes/+layout.svelte
git commit -m "feat: add home stock page"
```

---

### Task 4: README и финальная проверка

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Document the home stock feature**

Add a section «Что есть дома»: names only, one per line, persisted list, auto-matching by names/synonyms, two result blocks, unknown lines block saving and return for correction, `pantry`/optional rules, profile filters, no effect on weekly plan/shopping, and limitations (no quantities/expiry/stock integration). Update the migration note to include `0004_stock_items.sql` and update the “what's not included” list if needed.

- [ ] **Step 2: Final checks**

Run `npm test`, `npm run check`, `npm run build`. Browser-smoke the full path with a scratch DB: onboarding completed profile, add stock, both blocks, unknown-line error, clear stock, recipe navigation, profile restrictions. Confirm no test data or scratch DB changes remain in the working tree.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: document home stock"
```
