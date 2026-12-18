# Store Assortment (Stage 2 Minimum) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Реализовать минимальный этап 2: магазины с ручным списком товаров, сопоставление товаров с ингредиентами, выбор магазина в списке покупок, пометки отсутствия и подсказки замен.

**Architecture:** Новые таблицы SQLite (`stores`, `store_products`), чистые функции нормализации/сопоставления/наличия/замен в `$lib/domain`, сервис хранения в `$lib/server`, страница `/stores` для ведения магазинов и доработка `ShoppingList.svelte` для выбора магазина и подсказок. Генератор плана, рецепты и очередь не меняются.

**Tech Stack:** SvelteKit 2, Svelte 5, TypeScript, Tailwind 4, shadcn-svelte, Drizzle ORM + better-sqlite3, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-16-weekly-meal-plan-design.md`, раздел 11 «Магазины — этап 2» (строки 181–190).

> **Post-review amendment (after `ff942a4`):** final review found the same-category substitute fallback too broad and not store-aware. The helper now excludes `pantry` items, caps suggestions at three, and accepts an optional `isAvailable` predicate; `ShoppingList` passes `storeHasIngredient(selectedStore, candidate.id)`. This supersedes the relevant parts of Task 1 and Task 5 below. Added tests: `caps category fallback and excludes pantry items`, `limits substitutes to the store-available candidates`, plus direct cascade and service error-path assertions.

## Scope of this minimum

- Магазин и его ассортимент заводятся вручную: название магазина плюс список товаров, по одному названию в строке.
- Товары автоматически сопоставляются с ингредиентами по нормализованному названию и синонимам; сопоставление любого товара можно исправить вручную.
- В списке покупок выбирается один магазин; при выборе показываются позиции, которых нет в магазине, и допустимые замены.
- Базовое обслуживание: добавить ещё товары в существующий магазин, удалить магазин.
- Сознательно не входит: карта и перетаскиваемый круг, автоматический поиск магазинов, импорт реального ассортимента из сетей, файловый импорт, фасовка (`packageAmount`/`packageUnit`), выбор нескольких магазинов одновременно, влияние магазинов на генерацию плана. Ввод списка через вставку — один из двух вариантов, прямо разрешённых спекой («вставкой списка названий или импортом»); фасовка в спеке помечена как необязательная.

## Global Constraints

- Приложение остаётся однопользовательским и локальным; авторизации нет.
- Данные магазинов вводятся только пользователем; скрейпинг, LLM, внешние API и сетевые запросы в рантайме не добавляются.
- Генерация плана, `plan-service`, рецепты, очередь BullMQ и существующие слоты от магазинов не зависят; магазины влияют только на отображение списка покупок.
- Подсказка замены — только подсказка: план и рецепты не переписываются.
- Замены фильтруются по текущему профилю: без аллергенов и не из `dislikedIngredientIds`. Берутся явные `substitute`-ингредиенты; если разрешённых явных замен нет — ингредиенты той же категории, кроме исходного.
- Все видимые тексты — по-русски. Новые страницы используют текущую тёмную тему, острые углы, курсор-руку на кликабельных элементах и общий широкий контейнер.
- Миграция добавляется вручную в `drizzle/0002_stores.sql` и `drizzle/meta/_journal.json` (drizzle-снимка базовой миграции в репозитории нет); `seed` не меняется.
- Существующие 97 тестов остаются зелёными; после каждой задачи — `npm test`, `npm run check`, `npm run build` (где применимо) и коммит.
- Новых runtime-зависимостей нет.

## Review Focus

1. Товар с фасовкой/процентами/переставленными словами («Молоко 3,2% 1 л», «Филе куриное») автоматически сопоставляется с нужным ингредиентом, а несопоставленный товар не делает ингредиент доступным — тесты в Task 1 и Task 2.
2. Ручная привязка и отвязка товара меняют доступность именно этого ингредиента и сохраняются после сохранения; несуществующий ингредиент отклоняется — тесты в Task 2.
3. Пустые строки и повторное добавление того же товара не создают дублей; удаление магазина удаляет его товары — тесты в Task 2.
4. Подсказки замен никогда не содержат аллерген, нелюбимый ингредиент или pantry-запас; при отсутствии разрешённых явных замен используется та же категория, показываются только товары, доступные в выбранном магазине, и не больше трёх — тесты в Task 1.
5. Некорректный или удалённый id выбранного магазина превращается в «магазин не выбран», а пустой список магазинов не ломает список покупок — тест `resolveStoreSelection` в Task 1 и ручной smoke в Task 4.

---

### Task 1: Типы магазинов и чистые функции ассортимента

**Files:**
- Modify: `src/lib/domain/types.ts`
- Create: `src/lib/domain/store-assortment.ts`
- Test: `src/lib/domain/store-assortment.test.ts`

**Interfaces:**
- Produces:
  - `StoreProduct { id: string; storeId: string; name: string; normalizedName: string; ingredientId: string | null }`
  - `Store { id: string; name: string; products: StoreProduct[] }`
  - `normalizeStoreProductName(raw: string): string`
  - `parseStoreProductNames(input: string): string[]`
  - `matchIngredientId(productName: string, ingredients: readonly Ingredient[]): string | null`
  - `resolveStoreSelection(stores: readonly Store[], rawId: string | null): string`
  - `storeHasIngredient(store: Store, ingredientId: string): boolean`
  - `suggestedSubstitutes(ingredientId: string, ingredients: readonly Ingredient[], profile: Pick<ProfileSnapshot, 'allergens' | 'dislikedIngredientIds'>, isAvailable?: (candidate: Ingredient) => boolean): Ingredient[]`

- [ ] **Step 1: Write failing tests**

Create `src/lib/domain/store-assortment.test.ts`:

```ts
import { expect, it } from 'vitest';
import { seedCatalog } from '../server/seed-data/catalog';
import type { Ingredient, ProfileSnapshot, Store } from './types';
import {
	matchIngredientId,
	normalizeStoreProductName,
	parseStoreProductNames,
	resolveStoreSelection,
	storeHasIngredient,
	suggestedSubstitutes
} from './store-assortment';

function ingredient(
	id: string,
	name: string,
	category: Ingredient['category'],
	allergens: Ingredient['allergens'] = [],
	substitutes: string[] = []
): Ingredient {
	return {
		id,
		name,
		category,
		defaultUnit: 'g',
		allergens,
		synonyms: [],
		substitutes,
		pantry: false
	};
}

const noAllergens: Pick<ProfileSnapshot, 'allergens' | 'dislikedIngredientIds'> = {
	allergens: [],
	dislikedIngredientIds: []
};

it('normalizes product names for matching', () => {
	expect(normalizeStoreProductName('Молоко 3,2% 1 л')).toBe('молоко');
	expect(normalizeStoreProductName('  Свёкла, 1 кг ')).toBe('свекла');
	expect(normalizeStoreProductName('Филе куриное 500 г')).toBe('куриное филе');
});

it('parses a pasted product list', () => {
	expect(parseStoreProductNames('  Молоко  \r\n\r\n Сметана\n')).toEqual(['Молоко', 'Сметана']);
});

it('matches products by ingredient name and synonyms', () => {
	expect(matchIngredientId('Молоко 3,2% 1 л', seedCatalog.ingredients)).toBe('milk');
	expect(matchIngredientId('Куриное филе', seedCatalog.ingredients)).toBe('chicken_breast');
	expect(matchIngredientId('Свёкла', seedCatalog.ingredients)).toBe('beetroot');
	expect(matchIngredientId('Товар без аналога', seedCatalog.ingredients)).toBeNull();
});

it('detects whether a store has an ingredient', () => {
	const store: Store = {
		id: 's1',
		name: 'Магазин',
		products: [
			{
				id: 'p1',
				storeId: 's1',
				name: 'Молоко 3,2%',
				normalizedName: 'молоко',
				ingredientId: 'milk'
			},
			{
				id: 'p2',
				storeId: 's1',
				name: 'Нечто',
				normalizedName: 'нечто',
				ingredientId: null
			}
		]
	};
	expect(storeHasIngredient(store, 'milk')).toBe(true);
	expect(storeHasIngredient(store, 'egg')).toBe(false);
});

it('resolves a selected store id or falls back to no selection', () => {
	const store: Store = { id: 's1', name: 'Магазин', products: [] };
	expect(resolveStoreSelection([store], 's1')).toBe('s1');
	expect(resolveStoreSelection([store], 'deleted')).toBe('');
	expect(resolveStoreSelection([], 's1')).toBe('');
});

it('suggests allowed substitutes and falls back to the same category', () => {
	const ingredients = [
		ingredient('carrot', 'Морковь', 'vegetables', [], ['potato']),
		ingredient('potato', 'Картофель', 'vegetables'),
		ingredient('tomato', 'Помидор', 'vegetables'),
		ingredient('onion', 'Лук', 'vegetables'),
		ingredient('peanut', 'Арахис', 'nuts', ['peanuts']),
		ingredient('sauce', 'Соус', 'other', [], ['peanut', 'tomato'])
	];
	const ids = (list: Ingredient[]) => list.map((item) => item.id);

	expect(ids(suggestedSubstitutes('carrot', ingredients, noAllergens))).toEqual(['potato']);
	expect(
		ids(
			suggestedSubstitutes('sauce', ingredients, {
				allergens: ['peanuts'],
				dislikedIngredientIds: []
			})
		)
	).toEqual(['tomato']);

	const fallback = ids(suggestedSubstitutes('onion', ingredients, noAllergens));
	expect(fallback).toEqual(expect.arrayContaining(['carrot', 'potato', 'tomato']));
	expect(fallback).not.toContain('onion');

	const disliked = {
		allergens: [],
		dislikedIngredientIds: ['potato']
	};
	const fallbackAfterFiltering = ids(suggestedSubstitutes('carrot', ingredients, disliked));
	expect(fallbackAfterFiltering).not.toContain('potato');
	expect(fallbackAfterFiltering).toContain('tomato');
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npm test -- src/lib/domain/store-assortment.test.ts`
Expected: FAIL with `Cannot find module './store-assortment'`.

- [ ] **Step 3: Implement the types and functions**

Add `StoreProduct` and `Store` to `src/lib/domain/types.ts`. Implement `src/lib/domain/store-assortment.ts`:

- `normalizeStoreProductName`: NFKC, lowercase `ru-RU`, `ё` → `е`, punctuation to spaces, drop tokens containing digits and standalone unit tokens (`г`, `гр`, `кг`, `мл`, `л`, `шт`, `уп`, `упак`, `пач`, `бут`), sort remaining tokens, join with spaces.
- `parseStoreProductNames`: split on `\r?\n`, trim, drop empty lines.
- `matchIngredientId`: compare the normalized product name with normalized ingredient names and `ingredient.synonyms`; return the first match or `null`.
- `resolveStoreSelection`: return `rawId` if it is one of `stores[].id`, otherwise `''`.
- `storeHasIngredient`: true when any product has `ingredientId`.
- `suggestedSubstitutes`: resolve explicit `ingredient.substitutes`, keep only ingredients allowed by the profile (no matching allergen, not disliked, not pantry) and by the optional `isAvailable` predicate; if that list is empty, fall back to at most three allowed ingredients of the same category (excluding the original, pantry items and unavailable candidates), sorted by name. Never return more than three substitutes.

- [ ] **Step 4: Run the test and confirm it passes**

Run: `npm test -- src/lib/domain/store-assortment.test.ts`
Expected: all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/domain/types.ts src/lib/domain/store-assortment.ts src/lib/domain/store-assortment.test.ts
git commit -m "feat: add store assortment domain helpers"
```

---

### Task 2: Таблицы магазинов, миграция и сервис хранения

**Files:**
- Modify: `src/lib/server/db/schema.ts`
- Create: `drizzle/0002_stores.sql`
- Modify: `drizzle/meta/_journal.json`
- Create: `src/lib/server/store-service.ts`
- Test: `src/lib/server/store-service.test.ts`

**Interfaces:**
- Consumes: `Store`, `StoreProduct`, `normalizeStoreProductName`, `parseStoreProductNames`, `matchIngredientId`, `loadCatalog`.
- Produces:
  - `listStores(deps?: { db?: Db }): Store[]`
  - `getStore(id: string, deps?: { db?: Db }): Store | null`
  - `createStore(name: string, products: string[], deps?: { db?: Db }): StoreResult`
  - `addStoreProducts(storeId: string, products: string[], deps?: { db?: Db }): StoreResult`
  - `saveStoreProductLinks(storeId: string, links: Record<string, string | null>, deps?: { db?: Db }): StoreResult`
  - `deleteStore(storeId: string, deps?: { db?: Db }): StoreResult`
  - `StoreResult = { ok: true; store: Store } | { ok: false; error: string }`

- [ ] **Step 1: Write failing tests**

Create `src/lib/server/store-service.test.ts`:

```ts
import { expect, it } from 'vitest';
import { createDb, migrateDb, type Db } from './db/index';
import { seedDatabase } from './seed';
import {
	addStoreProducts,
	createStore,
	deleteStore,
	listStores,
	saveStoreProductLinks
} from './store-service';

function seededDb(): Db {
	const db = createDb(':memory:');
	migrateDb(db);
	seedDatabase(db);
	return db;
}

it('creates a store and matches products automatically', () => {
	const db = seededDb();
	const result = createStore('Пятёрочка', ['Молоко 3,2% 1 л', 'Куриное филе', 'Неведомый товар'], {
		db
	});
	expect(result.ok).toBe(true);
	if (!result.ok) return;
	expect(result.store.products.find((p) => p.name === 'Молоко 3,2% 1 л')?.ingredientId).toBe('milk');
	expect(result.store.products.find((p) => p.name === 'Куриное филе')?.ingredientId).toBe(
		'chicken_breast'
	);
	expect(result.store.products.find((p) => p.name === 'Неведомый товар')?.ingredientId).toBeNull();
});

it('rejects an empty store name or empty assortment', () => {
	const db = seededDb();
	expect(createStore('   ', ['Молоко'], { db })).toEqual({
		ok: false,
		error: 'Введите название магазина.'
	});
	expect(createStore('Магазин', ['   ', ''], { db })).toEqual({
		ok: false,
		error: 'Введите хотя бы один товар.'
	});
});

it('adds new products and skips duplicates by normalized name', () => {
	const db = seededDb();
	const created = createStore('Магазин', ['Молоко 3,2%'], { db });
	if (!created.ok) throw new Error(created.error);
	const updated = addStoreProducts(created.store.id, ['Молоко 2,5%', 'Сметана'], { db });
	expect(updated.ok).toBe(true);
	if (!updated.ok) return;
	expect(updated.store.products).toHaveLength(2);
	expect(updated.store.products.find((p) => p.name === 'Сметана')?.ingredientId).toBe(
		'sour_cream'
	);
});

it('links and unlinks a product manually and rejects an unknown ingredient', () => {
	const db = seededDb();
	const created = createStore('Магазин', ['Неведомый товар'], { db });
	if (!created.ok) throw new Error(created.error);
	const product = created.store.products[0]!;
	const linked = saveStoreProductLinks(created.store.id, { [product.id]: 'milk' }, { db });
	expect(linked.ok).toBe(true);
	if (linked.ok) {
		expect(linked.store.products.find((p) => p.id === product.id)?.ingredientId).toBe('milk');
	}
	const cleared = saveStoreProductLinks(created.store.id, { [product.id]: null }, { db });
	expect(cleared.ok).toBe(true);
	if (cleared.ok) {
		expect(cleared.store.products.find((p) => p.id === product.id)?.ingredientId).toBeNull();
	}
	expect(saveStoreProductLinks(created.store.id, { [product.id]: 'missing' }, { db })).toEqual({
		ok: false,
		error: 'Ингредиент не найден.'
	});
});

it('deletes a store with its products', () => {
	const db = seededDb();
	const created = createStore('Магазин', ['Молоко'], { db });
	if (!created.ok) throw new Error(created.error);
	expect(deleteStore(created.store.id, { db }).ok).toBe(true);
	expect(listStores({ db })).toEqual([]);
});
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `npm test -- src/lib/server/store-service.test.ts`
Expected: FAIL — `Cannot find module './store-service'` (and, once the module exists, missing tables until the migration is added).

- [ ] **Step 3: Add the migration and service**

Add to `src/lib/server/db/schema.ts`:

```ts
export const stores = sqliteTable('stores', {
	id: text('id').primaryKey(),
	name: text('name').notNull()
});

export const storeProducts = sqliteTable('store_products', {
	id: text('id').primaryKey(),
	storeId: text('store_id')
		.notNull()
		.references(() => stores.id, { onDelete: 'cascade' }),
	name: text('name').notNull(),
	normalizedName: text('normalized_name').notNull(),
	ingredientId: text('ingredient_id').references(() => ingredients.id, { onDelete: 'set null' })
});
```

Create `drizzle/0002_stores.sql`:

```sql
CREATE TABLE `stores` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `store_products` (
	`id` text PRIMARY KEY NOT NULL,
	`store_id` text NOT NULL,
	`name` text NOT NULL,
	`normalized_name` text NOT NULL,
	`ingredient_id` text,
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON UPDATE no action ON DELETE set null
);
```

Add to `drizzle/meta/_journal.json`:

```json
{
	"idx": 2,
	"version": "6",
	"when": 1766200000000,
	"tag": "0002_stores",
	"breakpoints": true
}
```

Implement `src/lib/server/store-service.ts`:

- Use `randomUUID()` from `node:crypto` for new store/product ids.
- Use `loadCatalog(db)` for matching and ingredient validation.
- Normalize product names; skip empty normalized names; dedupe by normalized name inside the input and against existing store products.
- `createStore` and `addStoreProducts` reject empty/fully duplicate input with the messages in the tests.
- `getStore`/`listStores` hydrate `Store.products`; `listStores` sorts stores by name.
- `saveStoreProductLinks` validates the store, product ids and ingredient ids, updates only supplied products, and returns the refreshed store.
- `deleteStore` deletes the store (products cascade); return `ok: false, 'Магазин не найден.'` when absent.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `npm test -- src/lib/server/store-service.test.ts`
Expected: all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/server/db/schema.ts drizzle/0002_stores.sql drizzle/meta/_journal.json src/lib/server/store-service.ts src/lib/server/store-service.test.ts
git commit -m "feat: add store assortment persistence"
```

---

### Task 3: Страница «Магазины» и навигация

**Files:**
- Create: `src/routes/stores/+page.server.ts`
- Create: `src/routes/stores/+page.svelte`
- Modify: `src/routes/+layout.svelte`

**Interfaces:**
- Consumes: `Store`, `parseStoreProductNames`, `listStores`, `getStore`, `createStore`, `addStoreProducts`, `saveStoreProductLinks`, `deleteStore`, `loadCatalog`.
- Page data: `{ stores: Store[]; ingredients: { id: string; name: string }[] }`.
- Actions:
  - `?/create` — fields `name`, `products`; on success `redirect(303, '/stores')`.
  - `?/addProducts` — fields `storeId`, `products`; redirect on success.
  - `?/saveLinks` — field `storeId` and one `ingredientId:<productId>` per product; empty string means unlink; redirect on success.
  - `?/deleteStore` — field `storeId`; redirect on success.
- Nav item: `{ href: '/stores', label: 'Магазины' }`.

- [ ] **Step 1: Implement server load and actions**

`load` returns `listStores()` and `loadCatalog().ingredients` mapped to `{ id, name }` and sorted by Russian name.

Each action parses `FormData`, calls the service, returns `fail(400, { error: result.error })` on failure, and redirects to `/stores` on success. `saveLinks` builds the links map from the stored product ids (use `getStore(storeId)`); unknown store returns `fail(400, { error: 'Магазин не найден.' })`.

- [ ] **Step 2: Implement the page**

`+page.svelte`:
- Heading «Магазины» and a short explanation: список товаров вводится по одному названию в строке; совпадения с ингредиентами подбираются автоматически, их можно исправить.
- Error alert for `form?.error`.
- Add-store form: `Input name="name"`, `Textarea name="products"`, submit button.
- For every store:
  - name, count of products and matched products;
  - delete form (`?/deleteStore`) with confirmation via `onsubmit` (cancel when the user declines);
  - matching form (`?/saveLinks`) with a `<select name={`ingredientId:${product.id}`}>` for **every** product: empty option «Не сопоставлено», then all ingredients with the current `ingredientId` selected; one «Сохранить сопоставления» button;
  - `<details>` «Добавить товары» with a `?/addProducts` form (`Textarea name="products"`, `Button`).
- Empty state when there are no stores.
- Use existing shadcn components and sharp-corner style; do not add rounded classes.

- [ ] **Step 3: Add the navigation link**

Add `{ href: '/stores', label: 'Магазины' }` to the `links` array in `src/routes/+layout.svelte` (between «Рецепты» and «Профиль»).

- [ ] **Step 4: Verify**

Run: `npm test`, `npm run check`, `npm run build` — all green.
Then start the dev server and manually verify: create a store with a pasted list, an unmatched product appears with a select, link it, save, reload and confirm the link persisted; add products; delete the store. Expected: no errors, data persists.

- [ ] **Step 5: Commit**

```bash
git add src/routes/stores/+page.server.ts src/routes/stores/+page.svelte src/routes/+layout.svelte
git commit -m "feat: add store management page"
```

---

### Task 4: Выбор магазина и доступность в списке покупок

**Files:**
- Modify: `src/routes/+page.server.ts`
- Modify: `src/routes/+page.svelte`
- Modify: `src/lib/components/ShoppingList.svelte`

**Interfaces:**
- `+page.server.ts` load additionally returns `stores`, `ingredients`, `profile`.
- `ShoppingList` props become `{ items, weekStart, stores, ingredients, profile }`.
- Uses `resolveStoreSelection` and `storeHasIngredient`.

- [ ] **Step 1: Pass stores and catalog data to the page**

In `src/routes/+page.server.ts`, import `getProfile`, `listStores`, `loadCatalog` and return:
- `stores: listStores()`,
- `ingredients: loadCatalog().ingredients`,
- `profile: getProfile()`.

In `src/routes/+page.svelte`, pass those as `stores`, `ingredients`, `profile` props to `ShoppingList`.

- [ ] **Step 2: Add the store selector and availability markers**

In `ShoppingList.svelte`:
- Add the new props and state `selectedStoreId`.
- Persist the choice per week under `localStorage` key `shoppingStore:${weekStart}`; on load, pass the stored id through `resolveStoreSelection(stores, stored)` and use the result.
- Add a labelled `<select>` in the summary card with option «Не выбран» and all stores. When there are no stores, show a link to `/stores` instead.
- When a store is selected and `!storeHasIngredient(selectedStore, item.ingredientId)`, show «Нет в выбранном магазине» under that item. When no store is selected or the item is available, show nothing extra.
- Keep the existing checkboxes, progress, copy button and empty states.

- [ ] **Step 3: Verify**

Run: `npm test`, `npm run check`, `npm run build`. Then with a plan containing several items and a store whose assortment misses one of them, select the store in the shopping list, confirm the missing item is marked; reload and confirm the selection persists; switch week and confirm the selection is per week; delete the store and return to the week page — the selector resolves to «Не выбран» without errors.

- [ ] **Step 4: Commit**

```bash
git add src/routes/+page.server.ts src/routes/+page.svelte src/lib/components/ShoppingList.svelte
git commit -m "feat: show store availability in shopping list"
```

---

### Task 5: Подсказки замен

**Files:**
- Modify: `src/lib/components/ShoppingList.svelte`

**Interfaces:**
- Consumes: `suggestedSubstitutes(ingredientId, ingredients, profile)` from Task 1.

- [ ] **Step 1: Show substitutes for missing items**

When a store is selected and an item is missing, compute substitutes with `suggestedSubstitutes(item.ingredientId, ingredients, profile, (candidate) => storeHasIngredient(selectedStore, candidate.id))`. If non-empty, render a muted line «Возможная замена: …» with ingredient names joined by commas. Show at most three names; `pantry` items are excluded. Do not show the line when the item is available, no store is selected, or no store-available substitute exists. The plan and recipes are not changed.

- [ ] **Step 2: Verify**

Run: `npm test`, `npm run check`, `npm run build`. In the dev browser, use a profile with an allergen and a disliked ingredient and confirm those never appear in the suggestions; check that an ingredient with explicit substitutes uses them and one without explicit substitutes falls back to its category.

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/ShoppingList.svelte
git commit -m "feat: suggest store substitutes in shopping list"
```

---

### Task 6: README и финальная проверка

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Document the stage 2 minimum**

Add a «Магазины и ассортимент» section: stores/products are entered by pasting a list, matching is automatic and can be fixed manually; in the shopping list one store is selected per week and missing items get substitution hints; matching/data are approximate; menu generation is unaffected. Note that the map, automatic store discovery, real stock import, file import and packaging are not part of this minimum.

Update the «Что не входит в эту версию» bullet about stores: remove the old “assortment is not implemented” statement and leave map/automatic discovery/real stock as not included.

- [ ] **Step 2: Final checks**

Run `npm test`, `npm run check`, `npm run build` — all green. Manually verify the full path: add store + assortment, select store in shopping list, see missing marker and substitution hints, reload and confirm the selection persists, ensure the weekly plan itself and recipe pages are unchanged. Check that the migration applies to an existing DB with `npm run db:migrate`.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: document store assortment"
```
