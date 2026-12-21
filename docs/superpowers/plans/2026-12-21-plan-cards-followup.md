# Plan Cards Follow-up Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Показать в подложке «Плана» больше ингредиентов в столбик, открывать окно рецепта также из «Что дома» и «Рецептов», добавить иконки и чуть увеличить кнопки верхнего меню.

**Architecture:** Превью ингредиентов расширяется до восьми; `RecipeDialog` переносится в общие компоненты, состояние окна и возврат фокуса выносятся в общий контроллер. Страницы «Рецепты» и «Что дома» предзагружают детали рецептов и заменяют ссылки на кнопки открытия окна; верхнее меню получает декоративные Phosphor-иконки и размер кнопок `lg`.

**Tech Stack:** SvelteKit 2, Svelte 5, TypeScript, Tailwind 4, shadcn-svelte/bits-ui, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-21-plan-cards-followup-design.md`

## Global Constraints

- Подложка «Плана»: вертикальный список, до 8 ингредиентов, затем «и ещё N»; контент выровнен по верху.
- Карточки «Что дома» и «Рецептов» визуально остаются прежними; меняется только клик — открывается окно, а не переход.
- Страница `/recipes/[id]` остаётся рабочей при прямом переходе.
- Детали рецептов для новых страниц предзагружаются сервером; для «Рецептов» — весь каталог, для «Что дома» — показанные результаты. Общий `collectRecipeDetails` продолжает использоваться.
- Закрытие/фокус/скролл окна одинаковы на всех трёх страницах; фокус возвращается на карточку с `preventScroll`.
- Верхнее меню: иконки 18 px, `aria-hidden="true"`; кнопки высотой 36 px вместо 32; подписи прежние.
- Никаких изменений БД, API, генерации меню и новых зависимостей.
- UI русскоязычный, тёмный; существующие анимации и `prefers-reduced-motion` не ломаются.
- Существующие тесты зелёные; после задач — `npm test`, `npm run check`, `npm run build` (где применимо).

## File Structure

- `src/lib/components/week/meal-card-preview.ts`, `.test.ts` — лимит 8 ингредиентов.
- `src/lib/components/week/MealCard.svelte` — вертикальный список ингредиентов в подложке.
- `src/lib/components/RecipeDialog.svelte` — общее окно рецепта (переносится из `week`).
- `src/lib/components/recipe-dialog-state.svelte.ts` — общий контроллер открытого рецепта и возврата фокуса.
- `src/routes/+page.svelte` — план использует общий диалог/контроллер.
- `src/routes/recipes/+page.server.ts`, `+page.svelte` — детали всех рецептов, карточки открывают окно.
- `src/routes/recipes-page.server.test.ts` — тест загрузки деталей.
- `src/routes/stock/+page.server.ts`, `+page.svelte` — детали результатов, карточки открывают окно.
- `src/routes/stock/stock-page.server.test.ts` — проверка деталей в загрузке.
- `src/routes/+layout.svelte` — иконки и размер кнопок навигации.
- `src/lib/nav-icons.test.ts` — тест декоративности иконок меню.
- `README.md` — обновление описания интерфейса.

## Review Focus

1. Подложка «Плана» показывает вертикальный список до 8 ингредиентов и «и ещё N», не перекрывает кнопку замены и остаётся читаемой — тест превью и браузерный smoke.
2. «Что дома» и «Рецепты» открывают общее окно без смены URL; карточки визуально не изменились; `/recipes/[id]` открывается напрямую; возврат фокуса и скролл работают.
3. Загрузка страниц содержит детали для нужных карточек; общий серверный расчёт не дублируется — тесты загрузки.
4. Верхнее меню содержит иконки нужных разделов, они `aria-hidden`, кнопки стали выше; активные состояния и мобильная вёрстка не сломаны.
5. Существующие анимации, reduced motion, plan cards/модалка и остальные страницы не регрессировали.

---

### Task 1: Больше ингредиентов в подложке «Плана»

**Files:**
- Modify: `src/lib/components/week/meal-card-preview.ts`
- Test: `src/lib/components/week/meal-card-preview.test.ts`
- Modify: `src/lib/components/week/MealCard.svelte`

- [ ] **Step 1: Update the helper test for a limit of eight**

Replace the test with:

```ts
import { expect, it } from 'vitest';
import { previewIngredients } from './meal-card-preview';

it('keeps eight ingredients and counts the rest', () => {
	expect(previewIngredients([])).toEqual({ visible: [], hiddenCount: 0 });
	const eight = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
	expect(previewIngredients(eight)).toEqual({ visible: eight, hiddenCount: 0 });
	expect(previewIngredients([...eight, 'i', 'j', 'k', 'l'])).toEqual({
		visible: eight,
		hiddenCount: 4
	});
});
```

- [ ] **Step 2: Run test and confirm it fails**

Run: `npm test -- src/lib/components/week/meal-card-preview.test.ts`
Expected: FAIL — helper still returns four.

- [ ] **Step 3: Implement the vertical list and limit**

Change `INGREDIENT_PREVIEW_LIMIT` to 8. In `MealCard.svelte`, change the overlay from `justify-end` to top alignment; render a vertical `<ul>` with one line per visible ingredient (`break-words`), and a final `<li>` «и ещё N» when `preview.hiddenCount > 0`. Keep the meta/title above the list, keep `aria-hidden="true"` on the overlay, the base bottom plate, the open button, and the replace button working. Use compact text sizing so 8 short names fit a square card.

- [ ] **Step 4: Verify in a browser**

On a square card with a long recipe, hover and focus show the vertical list up to 8 names and «и ещё N»; the base title plate stays at the bottom without hover; replace still opens its own dialog. Run `npm test -- src/lib/components/week/meal-card-preview.test.ts` (PASS).

- [ ] **Step 5: Commit**

```bash
git add src/lib/components/week/meal-card-preview.ts src/lib/components/week/meal-card-preview.test.ts src/lib/components/week/MealCard.svelte
git commit -m "fix: show more ingredients in meal card overlay"
```

---

### Task 2: Общее окно рецепта для «Что дома» и «Рецептов»

**Files:**
- Move: `src/lib/components/week/RecipeDialog.svelte` → `src/lib/components/RecipeDialog.svelte`
- Create: `src/lib/components/recipe-dialog-state.svelte.ts`
- Modify: `src/routes/+page.svelte`
- Modify: `src/routes/recipes/+page.server.ts`, `src/routes/recipes/+page.svelte`
- Modify: `src/routes/stock/+page.server.ts`, `src/routes/stock/+page.svelte`
- Test: `src/routes/recipes/recipes-page.server.test.ts` (or equivalent route test), update `src/routes/stock/stock-page.server.test.ts`

**Interfaces:**
- `RecipeDialogState`: reactive `recipe: RecipeDetailView | null`; `open(recipe, trigger)`; `close()` clears recipe, waits for `tick()`, and focuses the trigger with `{ preventScroll: true }`.
- `/recipes` load adds `recipeDetails: Record<string, RecipeDetailView>` for all catalog recipes.
- `/stock` load adds `recipeDetails` for unique IDs in `ready` and `almost`.
- Page cards call an `openRecipe(id, trigger)` handler; no navigation.

- [ ] **Step 1: Write failing route-load tests**

Create `src/routes/recipes/recipes-page.server.test.ts` (memory DB, seeded catalog):

```ts
import { afterAll, beforeAll, expect, it } from 'vitest';
import { getDb, migrateDb } from '$lib/server/db/index';
import { seedDatabase } from '$lib/server/seed';
import { load } from './+page.server';

const previousDatabasePath = process.env.DATABASE_PATH;

beforeAll(() => {
	process.env.DATABASE_PATH = ':memory:';
	const db = getDb();
	migrateDb(db);
	seedDatabase(db);
});

afterAll(() => {
	if (previousDatabasePath === undefined) delete process.env.DATABASE_PATH;
	else process.env.DATABASE_PATH = previousDatabasePath;
});

it('preloads details for every recipe in the catalog', async () => {
	const data = await load();
	expect(Object.keys(data.recipeDetails)).toHaveLength(data.recipes.length);
	const first = data.recipeDetails[data.recipes[0].id];
	expect(first).toEqual(
		expect.objectContaining({
			id: data.recipes[0].id,
			ingredients: expect.any(Array),
			steps: expect.any(Array),
			profileServings: expect.any(Number)
		})
	);
});
```

In `src/routes/stock/stock-page.server.test.ts`, extend the populated load test to assert that `recipeDetails` keys equal the unique IDs in `ready`/`almost` and each detail has ingredients/steps.

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npm test -- src/routes/recipes/recipes-page.server.test.ts src/routes/stock/stock-page.server.test.ts`
Expected: FAIL — `recipeDetails` is missing.

- [ ] **Step 3: Move the dialog and add shared state**

Move `RecipeDialog.svelte` to `src/lib/components/RecipeDialog.svelte`; update the plan-page import. Create `recipe-dialog-state.svelte.ts` with `RecipeDialogState` using `$state`, `open(recipe, trigger)`, and the `close()` logic currently in `+page.svelte`. Refactor `+page.svelte` to use the controller for its recipe dialog (remove its local duplicate state).

- [ ] **Step 4: Preload details and wire cards**

- `/recipes/+page.server.ts`: call `getProfile()`, add `recipeDetails: collectRecipeDetails(...)` for all recipe IDs.
- `/recipes/+page.svelte`: replace the recipe link wrappers with clickable cards (relative wrapper + full-card `<button type="button" aria-label="Открыть рецепт: ...">`); keep the current visual classes and reveal delays. Use `RecipeDialogState`, an `openRecipe` handler, and render `RecipeDialog` once.
- `/stock/+page.server.ts`: add `recipeDetails` for the unique IDs in `ready` and `almost`.
- `/stock/+page.svelte`: same clickable-card conversion for both result groups; preserve missing-ingredient text, reveal delays and current visuals.
- Keep `/recipes/[id]` unchanged.

- [ ] **Step 5: Verify in a browser**

Check on a scratch DB: plan modal still works; `/recipes` card click opens the dialog without changing `location.pathname`; `/stock` result cards open the same dialog; close via X/Esc/backdrop/button returns focus and preserves scroll; direct `/recipes/[id]` still opens. Run `npm test`, `npm run check`, `npm run build` (PASS).

- [ ] **Step 6: Commit**

```bash
git add src/lib/components/RecipeDialog.svelte src/lib/components/recipe-dialog-state.svelte.ts src/routes/+page.svelte src/routes/recipes/+page.server.ts src/routes/recipes/+page.svelte src/routes/recipes/recipes-page.server.test.ts src/routes/stock/+page.server.ts src/routes/stock/+page.svelte src/routes/stock/stock-page.server.test.ts
git commit -m "feat: open recipe dialog from stock and recipes"
```

---

### Task 3: Иконки и чуть большие кнопки верхнего меню

**Files:**
- Modify: `src/routes/+layout.svelte`
- Test: `src/lib/nav-icons.test.ts`

**Interfaces:**
- Nav links include a Phosphor icon component; icons render at 18 px with `aria-hidden="true"`; buttons use `size: 'lg'` (36 px).

- [ ] **Step 1: Write the failing decorative-icon test**

Create `src/lib/nav-icons.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('renders a decorative icon for every navigation link', () => {
	const source = readFileSync(new URL('../routes/+layout.svelte', import.meta.url), 'utf8');
	const linkRows = [...source.matchAll(/\{ href: '[^']+', label: '[^']+', icon: \w+ \}/g)];
	expect(linkRows).toHaveLength(5);

	const tags = [...source.matchAll(/<Icon\b[^>]*>/g)];
	expect(tags).toHaveLength(1);
	for (const tag of tags) {
		expect(tag[0]).toContain('aria-hidden="true"');
		expect(tag[0]).toContain('size-[18px]');
	}
});
```

- [ ] **Step 2: Run test and confirm it fails**

Run: `npm test -- src/lib/nav-icons.test.ts`
Expected: FAIL — no `<Icon>` tags yet.

- [ ] **Step 3: Add icons and size bump**

Import Phosphor `CalendarBlank`, `ForkKnife`, `House`, `Storefront`, `UserCircle`. Add an `icon` to each link object in `+layout.svelte`. Inside the links loop use `{@const Icon = link.icon}` and render `<Icon class="size-[18px]" aria-hidden="true" />` before the label. Change the links' `buttonVariants` size to `'lg'`; keep `text-sm`, active styling, and the rest of the header layout.

- [ ] **Step 4: Verify**

Run `npm test -- src/lib/nav-icons.test.ts`. Browser-smoke all five nav items: icons visible, labels unchanged, active item still highlighted, icons not announced (aria-hidden), buttons slightly taller; existing page layouts unaffected.

- [ ] **Step 5: Commit**

```bash
git add src/routes/+layout.svelte src/lib/nav-icons.test.ts
git commit -m "feat: add icons to top navigation"
```

---

### Task 4: README и финальная проверка

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Update docs**

Update the interface description: plan overlay shows a vertical ingredient list up to 8 plus «и ещё N»; cards in «Что дома» and «Рецепты» open the full recipe dialog without leaving the page; `/recipes/[id]` remains for direct links; top navigation now has icons and slightly larger buttons.

- [ ] **Step 2: Final verification**

Run `npm test`, `npm run check`, `npm run build`. Browser-smoke with a scratch DB and active plan: plan overlay with many ingredients, stock and recipes card dialogs without navigation, close/focus/scroll, direct `/recipes/[id]`, all five nav icons and sizes, reduced-motion and existing page animations. Confirm the working tree contains no scratch data or user DB modifications.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: document card dialog and navigation updates"
```
