# Plan Cards, Recipe Dialog and Reveal Animations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Сделать карточки блюд на «Плане» квадратными, с hover-подложкой и ингредиентами, открывать полный рецепт в окне поверх плана и добавить плавное появление блоков на страницах и вкладках.

**Architecture:** Общий серверный хелпер отдаёт полные детали рецепта и используется страницей `/recipes/[id]` и загрузкой плана; план передаёт детали уникальных блюд недели заранее. Карточка и окно рецепта — компоненты плана; анимации — общий CSS-класс с задержкой, применяемый к основным блокам, плюс перемонтирование содержимого вкладок плана.

**Tech Stack:** SvelteKit 2, Svelte 5, TypeScript, Tailwind 4, shadcn-svelte/bits-ui, Drizzle/SQLite, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-21-plan-cards-design.md`

## Global Constraints

- Карточки блюд на «Плане» строго 1:1 (`aspect-square`) без ограничения максимальной ширины; на широких экранах они крупные, план становится выше.
- На hover и `focus-within` тёмная подложка плавно выезжает снизу и перекрывает карточку; на ней приём пищи, время, название и первые четыре ингредиента; при большем числе — «и ещё N».
- Название и время остаются видны без hover; на сенсорных экранах тап открывает окно.
- Клик/Enter/Space по карточке открывает полный рецепт в `Dialog`-окне; URL не меняется. Закрытие — крестик, Esc, клик мимо, кнопка «Закрыть»; фокус возвращается на карточку, вкладка и скролл сохраняются.
- Кнопка замены блюда остаётся отдельной, не открывает окно рецепта; переходы со страницы «Рецепты» на `/recipes/[id]` не меняются.
- Окно и страница рецепта используют один серверный расчёт количеств под текущий профиль; количества не дублируются.
- Загрузка плана заранее получает детали только уникальных рецептов из слотов; новых API, миграций и БД-таблиц нет.
- Анимации появления — короткий CSS fade + подъём; шаг задержки 30–40 мс; суммарная задержка ограничена ~300 мс. Анимируются основные блоки и карточки, не каждое поле.
- Анимации применяются на `/`, `/recipes`, `/recipes/[id]`, `/stock`, `/stores`, `/profile` и при переключении «Меню»/«Покупки»; `/onboarding` не меняется.
- `prefers-reduced-motion` отключает новые анимации; контент виден сразу.
- Никаких новых runtime-зависимостей; UI русскоязычный, тёмный, с острыми углами.
- Существующие тесты зелёные; после задач — `npm test`, `npm run check`, `npm run build` (где применимо).

## File Structure

- `src/lib/domain/types.ts` — типы деталей рецепта (`RecipeDetailIngredient`, `RecipeDetailView`).
- `src/lib/server/recipe-detail.ts` — расчёт деталей рецепта и сбор деталей для набора id.
- `src/lib/server/recipe-detail.test.ts` — тесты расчёта количеств и уникальности.
- `src/routes/recipes/[id]/+page.server.ts`, `+page.svelte` — рецепт через общий хелпер.
- `src/routes/+page.server.ts` — предзагрузка деталей для уникальных слотов.
- `src/routes/plan-page.server.test.ts` — тест загрузки плана с деталями рецептов.
- `src/lib/components/week/meal-card-preview.ts`, `.test.ts` — превью ингредиентов для подложки.
- `src/lib/components/week/MealCard.svelte` — квадратная карточка, overlay, кнопка открытия.
- `src/lib/components/week/DayRow.svelte` — передача ингредиентов/открытия и анимационных задержек.
- `src/lib/components/week/RecipeDialog.svelte` — окно полного рецепта.
- `src/lib/components/week/WeekSidebar.svelte`, `ShoppingList.svelte` — появление блоков.
- `src/lib/motion.ts`, `src/lib/motion.test.ts` — ограниченная задержка появления.
- `src/routes/layout.css` — CSS-анимация появления и отключение при reduced motion.
- `src/routes/+page.svelte`, `recipes/+page.svelte`, `recipes/[id]/+page.svelte`, `stock/+page.svelte`, `stores/+page.svelte`, `profile/+page.svelte` — применение анимаций и модальное окно плана.
- `README.md` — описание поведения карточек/окна/анимаций.

## Review Focus

1. Детали рецепта считаются в одном месте; количества под порции профиля совпадают на странице и в окне; план получает только уникальные рецепты из слотов — тесты Task 1.
2. Квадратные карточки, overlay с корректным превью ингредиентов, сохранение базового названия без hover, доступность кнопки и отдельная кнопка замены — тест превью в Task 2 и браузерный smoke.
3. Окно открывается без перехода, содержит полный рецепт, закрывается всеми способами, сохраняет URL/вкладку/скролл и возвращает фокус; переходы из «Рецептов» не сломаны — браузерный smoke в Task 2 и Task 4.
4. Анимации включены на всех целевых страницах и вкладках, задержки ограничены, контент не остаётся скрытым при reduced motion — тест `revealDelay` в Task 3 и браузерный smoke.
5. Недельный план, генерация и покупки не изменились; существующие тесты зелёные.

---

### Task 1: Общие детали рецепта и предзагрузка для плана

**Files:**
- Modify: `src/lib/domain/types.ts`
- Create: `src/lib/server/recipe-detail.ts`
- Test: `src/lib/server/recipe-detail.test.ts`
- Modify: `src/routes/recipes/[id]/+page.server.ts`
- Modify: `src/routes/recipes/[id]/+page.svelte`
- Modify: `src/routes/+page.server.ts`
- Test: `src/routes/plan-page.server.test.ts`

**Interfaces:**
- Produce: `RecipeDetailIngredient { name: string; amountText: string }`.
- Produce: `RecipeDetailView { id, title, description, mealTypes, cuisine, cookTimeMin, servings, profileServings, caloriesPerServing, steps, ingredients }`; `servings` — исходное число порций рецепта, `profileServings` — текущие порции профиля, количества уже пересчитаны под `profileServings`.
- Produce: `getRecipeDetail(recipeId, catalog, profile): RecipeDetailView | null` и `collectRecipeDetails(recipeIds, catalog, profile): Record<string, RecipeDetailView>`.
- Root `load` adds `recipeDetails: Record<string, RecipeDetailView>` for unique recipe IDs in `slots`.
- `/recipes/[id]` returns `{ recipe, servings }`, where `recipe` is `RecipeDetailView`; page uses `data.recipe.ingredients`.

- [ ] **Step 1: Write failing helper tests**

Create `src/lib/server/recipe-detail.test.ts`:

```ts
import { expect, it } from 'vitest';
import { DEFAULT_PROFILE } from './profile';
import { makeIngredient, makeRecipe } from './domain/fixtures';
import { collectRecipeDetails, getRecipeDetail } from './recipe-detail';

const catalog = {
	ingredients: [
		makeIngredient('flour', { name: 'Мука' }),
		makeIngredient('salt', { name: 'Соль', pantry: true })
	],
	recipes: [
		makeRecipe('pancakes', {
			title: 'Блины',
			description: 'Тонкие',
			mealTypes: ['breakfast'],
			cuisine: 'русская',
			cookTimeMin: 20,
			servings: 4,
			caloriesPerServing: 250,
			steps: ['Смешать', 'Пожарить'],
			ingredients: [
				{ ingredientId: 'flour', amount: 200, unit: 'g' },
				{ ingredientId: 'salt', amount: null, unit: 'g' }
			]
		})
	]
};
const profile = { ...DEFAULT_PROFILE, servings: 2 };

it('builds details and scales ingredient amounts to profile servings', () => {
	expect(getRecipeDetail('pancakes', catalog, profile)).toEqual({
		id: 'pancakes',
		title: 'Блины',
		description: 'Тонкие',
		mealTypes: ['breakfast'],
		cuisine: 'русская',
		cookTimeMin: 20,
		servings: 4,
		profileServings: 2,
		caloriesPerServing: 250,
		steps: ['Смешать', 'Пожарить'],
		ingredients: [
			{ name: 'Мука', amountText: '100 г' },
			{ name: 'Соль', amountText: 'по вкусу' }
		]
	});
	expect(getRecipeDetail('missing', catalog, profile)).toBeNull();
});

it('collects unique details and skips unknown recipes', () => {
	const details = collectRecipeDetails(['pancakes', 'pancakes', 'missing'], catalog, profile);
	expect(Object.keys(details)).toEqual(['pancakes']);
	expect(details.pancakes.ingredients[0].name).toBe('Мука');
});
```

- [ ] **Step 2: Write failing plan-load test**

Create `src/routes/plan-page.server.test.ts`:

```ts
import { afterAll, beforeAll, expect, it } from 'vitest';
import { loadCatalog } from '$lib/server/catalog';
import { getDb, migrateDb } from '$lib/server/db/index';
import { getPlanSlots, runPlanAttempt, startPlanAttempt } from '$lib/server/plan-service';
import { getProfile } from '$lib/server/profile';
import { seedDatabase } from '$lib/server/seed';
import { load } from './+page.server';

const previousDatabasePath = process.env.DATABASE_PATH;

beforeAll(() => {
	process.env.DATABASE_PATH = ':memory:';
	const db = getDb();
	migrateDb(db);
	seedDatabase(db);
	const { attemptId } = startPlanAttempt('2026-12-21', getProfile(db), { db });
	expect(runPlanAttempt('2026-12-21', attemptId, loadCatalog(db), { db })).toBe('ready');
});

afterAll(() => {
	if (previousDatabasePath === undefined) delete process.env.DATABASE_PATH;
	else process.env.DATABASE_PATH = previousDatabasePath;
});

it('preloads recipe details for unique plan slots', async () => {
	const slots = getPlanSlots('2026-12-21');
	const data = await load({ url: new URL('http://localhost/?week=2026-12-21') } as never);
	const ids = [...new Set(slots.map((slot) => slot.recipeId))].sort();
	expect(Object.keys(data.recipeDetails).sort()).toEqual(ids);
	for (const id of ids) {
		expect(data.recipeDetails[id]).toEqual(
			expect.objectContaining({
				id,
				ingredients: expect.any(Array),
				steps: expect.any(Array),
				profileServings: expect.any(Number)
			})
		);
	}
});
```

- [ ] **Step 3: Run tests and confirm they fail**

Run: `npm test -- src/lib/server/recipe-detail.test.ts src/routes/plan-page.server.test.ts`
Expected: FAIL — missing `recipe-detail` module and missing `recipeDetails` in plan data.

- [ ] **Step 4: Implement types, helper, recipe page and plan preload**

Add the two detail interfaces to `src/lib/domain/types.ts`. Implement `getRecipeDetail` using the recipe and ingredient catalog and `formatAmount` from `../domain/format`; multiply amounts by `profile.servings / recipe.servings`; `null` amount becomes `по вкусу`. `collectRecipeDetails` deduplicates IDs, skips missing recipes, and returns a record.

Update `src/routes/recipes/[id]/+page.server.ts` to call `getRecipeDetail`; 404 when null; return `{ recipe, servings: recipe.profileServings }`. Update `src/routes/recipes/[id]/+page.svelte` to iterate `data.recipe.ingredients` instead of `data.ingredients`.

Update `src/routes/+page.server.ts`: read `getProfile()` once; after `getPlanSlots`, build `recipeDetails` with `collectRecipeDetails(slots.map((slot) => slot.recipeId), catalog, profile)`; include it in the load return. Keep the existing `profile` field and all other data unchanged.

- [ ] **Step 5: Run tests and full check**

Run: `npm test && npm run check`
Expected: task tests and existing tests PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/domain/types.ts src/lib/server/recipe-detail.ts src/lib/server/recipe-detail.test.ts src/routes/plan-page.server.test.ts src/routes/+page.server.ts 'src/routes/recipes/[id]/+page.server.ts' 'src/routes/recipes/[id]/+page.svelte'
git commit -m "feat: preload recipe details for plan cards"
```

---

### Task 2: Квадратные карточки, hover-подложка и окно рецепта

**Files:**
- Create: `src/lib/components/week/meal-card-preview.ts`
- Test: `src/lib/components/week/meal-card-preview.test.ts`
- Modify: `src/lib/components/week/MealCard.svelte`
- Modify: `src/lib/components/week/DayRow.svelte`
- Create: `src/lib/components/week/RecipeDialog.svelte`
- Modify: `src/routes/+page.svelte`

**Interfaces:**
- Produce: `previewIngredients(names: readonly string[]): { visible: string[]; hiddenCount: number }` with limit 4.
- MealCard props add `ingredientNames: string[]` and `onOpen: (slot: PlanSlotView, trigger: HTMLButtonElement) => void`.
- DayRow receives `recipeDetails: Record<string, RecipeDetailView>` and `onOpen`; passes ingredient names and callback to cards.
- Root page owns `selectedRecipe`, stores the triggering card button, renders `RecipeDialog`, and restores focus on close.
- `RecipeDialog` receives `recipe: RecipeDetailView | null` and `onClose: () => void`.

- [ ] **Step 1: Write failing preview-helper test**

Create `src/lib/components/week/meal-card-preview.test.ts`:

```ts
import { expect, it } from 'vitest';
import { previewIngredients } from './meal-card-preview';

it('keeps four ingredients and counts the rest', () => {
	expect(previewIngredients([])).toEqual({ visible: [], hiddenCount: 0 });
	expect(previewIngredients(['a', 'b', 'c', 'd'])).toEqual({
		visible: ['a', 'b', 'c', 'd'],
		hiddenCount: 0
	});
	expect(previewIngredients(['a', 'b', 'c', 'd', 'e', 'f'])).toEqual({
		visible: ['a', 'b', 'c', 'd'],
		hiddenCount: 2
	});
});
```

- [ ] **Step 2: Run test and confirm it fails**

Run: `npm test -- src/lib/components/week/meal-card-preview.test.ts`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement card, dialog and plan wiring**

Implement `previewIngredients` with a limit of four.

In `MealCard.svelte`:

- Replace the card geometry with `aspect-square`; remove `min-h-32`; keep image `fill`.
- Keep the bottom title strip (meal, time, title) visible normally.
- Add an absolute dark overlay (`bg-background/95`) that starts translated below the card and moves to `translate-y-0` on `group-hover` and `group-focus-within`; it is `pointer-events-none` and `aria-hidden`.
- Inside the overlay show meal/time, title, and an «Ингредиенты» label with the four-name preview and «и ещё N». Use `previewIngredients`.
- Replace the anchor overlay with a transparent `<button type="button">` covering the card at a z-index below the replace button; pass `event.currentTarget` to `onOpen`. Use an accessible label like `Открыть рецепт: {slot.title}`.
- Leave the replace button working above the open button; give it the highest z-index.

In `DayRow.svelte`, accept `recipeDetails` and `onOpen`; pass each card `ingredientNames={recipeDetails[slot.recipeId]?.ingredients.map((ingredient) => ingredient.name) ?? []}` and the callback.

In `src/routes/+page.svelte`, add the recipe dialog state and callbacks:

```ts
let selectedRecipe = $state<RecipeDetailView | null>(null);
let recipeTrigger: HTMLButtonElement | null = null;

function openRecipe(slot: PlanSlotView, trigger: HTMLButtonElement) {
	recipeTrigger = trigger;
	selectedRecipe = data.recipeDetails[slot.recipeId] ?? null;
}

async function closeRecipe() {
	selectedRecipe = null;
	const trigger = recipeTrigger;
	recipeTrigger = null;
	await tick();
	trigger?.focus();
}
```

Pass `recipeDetails={data.recipeDetails}` and `onOpen={openRecipe}` to `DayRow`, and render `<RecipeDialog recipe={selectedRecipe} onClose={closeRecipe} />` next to the existing replace dialog. Use `tick` from `svelte`.

Create `RecipeDialog.svelte` with the existing `Dialog` primitives and controlled open state (`open={recipe !== null}`, `onOpenChange` calls `onClose` when closed). Render the full recipe: image, title/description, meal badges/cuisine/time/calories/profile servings, ingredients with `amountText`, and steps. Use a compact max width and a scrollable inner area so long recipes stay inside the window; include a footer «Закрыть» button. The default dialog close button covers the top-right X.

- [ ] **Step 4: Verify the modal behavior in a browser**

Start a scratch DB with an active plan, open `/`, and check:

- cards have equal width and height;
- hover/focus shows the overlay with the title and ingredient preview; leaving hides it;
- clicking a card opens the full recipe without changing `location.pathname`;
- closing via X, Esc, backdrop and «Закрыть» returns to the plan; focus returns to the card; selected tab and scroll position are preserved;
- the replace button opens its own dialog and does not open the recipe dialog;
- navigating from `/recipes` to `/recipes/id` still works.

Run: `npm test && npm run check && npm run build`
Expected: helper test and all existing tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/components/week/meal-card-preview.ts src/lib/components/week/meal-card-preview.test.ts src/lib/components/week/MealCard.svelte src/lib/components/week/DayRow.svelte src/lib/components/week/RecipeDialog.svelte src/routes/+page.svelte
git commit -m "feat: add recipe dialog and square meal cards"
```

---

### Task 3: Анимации появления блоков

**Files:**
- Create: `src/lib/motion.ts`
- Test: `src/lib/motion.test.ts`
- Modify: `src/routes/layout.css`
- Modify: `src/lib/components/week/MealCard.svelte`
- Modify: `src/lib/components/week/DayRow.svelte`
- Modify: `src/lib/components/week/WeekSidebar.svelte`
- Modify: `src/lib/components/ShoppingList.svelte`
- Modify: `src/routes/+page.svelte`
- Modify: `src/routes/recipes/+page.svelte`
- Modify: `src/routes/recipes/[id]/+page.svelte`
- Modify: `src/routes/stock/+page.svelte`
- Modify: `src/routes/stores/+page.svelte`
- Modify: `src/routes/profile/+page.svelte`

**Interfaces:**
- Produce: `revealDelay(index: number): number` — 35 мс на шаг, максимум 280 мс, отрицательные индексы дают 0.
- CSS class `.reveal` uses `animation: reveal-in 0.28s cubic-bezier(0.22, 1, 0.36, 1) backwards` with `animation-delay: var(--reveal-delay, 0ms)`.
- `prefers-reduced-motion: reduce` disables `.reveal` animation entirely.
- MealCard accepts `revealDelay?: number`; card root gets `.reveal` and `style={`--reveal-delay: ${revealDelay ?? 0}ms`}`.
- Plan cards use delays based on day position; other cards use their index; delays are passed through `revealDelay`.
- Plan tabs render active content conditionally so switching tabs remounts content and replays reveal.

- [ ] **Step 1: Write failing delay-helper test**

Create `src/lib/motion.test.ts`:

```ts
import { expect, it } from 'vitest';
import { revealDelay } from './motion';

it('caps the stagger delay', () => {
	expect(revealDelay(0)).toBe(0);
	expect(revealDelay(1)).toBe(35);
	expect(revealDelay(20)).toBe(280);
	expect(revealDelay(-1)).toBe(0);
});
```

- [ ] **Step 2: Run test and confirm it fails**

Run: `npm test -- src/lib/motion.test.ts`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement reveal animation and apply it**

Implement `revealDelay` and add the `reveal-in` keyframes/class to `src/routes/layout.css`. Use `backwards` fill mode so hover transforms on recipe cards still work after the entrance. Add `.reveal { animation: none !important; }` inside the existing reduced-motion block.

Remove the DayRow-scoped `week-row` animation. Add reveal to:
- `WeekSidebar` root (`reveal`);
- plan page top controls and empty/loading blocks;
- every `MealCard` root with a stagger delay based on day and slot; pass an appropriate index from `DayRow`;
- recipe page heading and each recipe card anchor with index-based delay;
- recipe detail page header and ingredient/steps cards;
- stock page heading, form, empty state, result sections and cards;
- stores page heading, add-store section and store sections/cards;
- profile page heading and cards;
- `ShoppingList` top-level blocks.

In `src/routes/+page.svelte`, conditionally mount menu and shopping content inside each `Tabs.Content` based on `tab === 'menu'` / `tab === 'shopping'`, so the active content remounts and its `.reveal` elements animate on every tab switch. Keep the existing tab control and all state/handlers intact.

- [ ] **Step 4: Verify animations and reduced motion**

Browser smoke with an active plan: inspect the plan, recipes, stock, stores and profile pages; confirm blocks reveal on load, tabs replay on switch, and delays do not exceed the cap. Emulate `prefers-reduced-motion: reduce` and confirm elements are visible immediately with no entrance animation. Check that the modal and replace dialog content animate correctly and don't block input.

Run: `npm test && npm run check && npm run build`
Expected: all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/motion.ts src/lib/motion.test.ts src/routes/layout.css src/lib/components/week/MealCard.svelte src/lib/components/week/DayRow.svelte src/lib/components/week/WeekSidebar.svelte src/lib/components/ShoppingList.svelte src/routes/+page.svelte src/routes/recipes/+page.svelte 'src/routes/recipes/[id]/+page.svelte' src/routes/stock/+page.svelte src/routes/stores/+page.svelte src/routes/profile/+page.svelte
git commit -m "feat: animate page and tab entrances"
```

---

### Task 4: README и финальная проверка

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Document the behavior**

Update the `Интерфейс` section: plan cards are square, hover/focus shows ingredients, clicking a plan card opens a full recipe in a dialog without leaving the plan, and recipe links from the recipes page remain. Note the entrance animations on pages and plan tabs and that reduced-motion disables them. Keep the existing allergy and data caveats.

- [ ] **Step 2: Final full verification**

Run `npm test`, `npm run check`, `npm run build`. Browser-smoke the full feature with a scratch DB and active plan: square cards, overlay preview, hover leave, keyboard focus, modal full recipe, close by all methods, focus restoration, replace button isolation, recipe page navigation unchanged, page/tab reveals, and reduced-motion behavior. Confirm no scratch DB or modified user data remains in the working tree.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: document plan card interactions"
```
