# Calorie Briefing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Добавить первый запуск через брифинг с иконками, автоматически заполнять профиль и рассчитывать дневную норму калорий, которая мягко влияет на генерацию недельного меню.

**Architecture:** Новый общий доменный расчёт нормы, nullable-поля профиля и миграция, отдельный маршрут `/onboarding` с серверной проверкой первого запуска, цель как дополнительный член оценки планировщика. Порции остаются фиксированными; слоты и список покупок не меняют структуру.

**Tech Stack:** SvelteKit 2, Svelte 5, TypeScript, Tailwind 4, shadcn-svelte, Drizzle/SQLite, `phosphor-svelte`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-20-calorie-briefing-design.md`

## Global Constraints

- Приложение однопользовательское и локальное; без авторизации, сети и LLM.
- Новых runtime-зависимостей нет; иконки — из уже установленного `phosphor-svelte`.
- Калорийность рецептов и формула нормы ориентировочные; БЖУ, целевой вес, история веса, медицинские рекомендации не добавляются.
- Норма всегда дневная; при выбранных не всех приёмах она не уменьшается. Выбранные приёмы вместе должны закрыть полную норму.
- Цель — мягкая: генерация не должна становиться невозможной из-за калорийности; при недостижимой цели возвращается лучший план с предупреждением в сводке.
- Порции фиксированные; `PlanSlot`, слоты, список покупок, замена блюд и порции не меняют структуру.
- Полные предпочтения (конкретные любимые/нелюбимые ингредиенты), `maxCookTimeMin` и прочие не участвующие в брифинге поля сохраняются.
- Миграция `0003_briefing_calories.sql`; существующие строки профиля считаются прошедшими брифинг и не теряют данные. Новый профиль проходит брифинг обязательно.
- UI русскоязычный, тёмный, острые углы, иконки с текстовыми подписями и доступные с клавиатуры; декоративные иконки скрыты от скринридеров через `aria-hidden="true"`.
- После брифинга меню не собирается автоматически; новые параметры применяются при следующей генерации.
- Существующие тесты остаются зелёными; после задач запускать `npm test`, `npm run check`, `npm run build` (где применимо).

## File Structure

- `src/lib/domain/calorie-target.ts` — чистая формула нормы, коридор отклонения и проверка «мимо цели».
- `src/lib/domain/types.ts` — новые enum-типы, необязательные поля `ProfileSnapshot`, `PlanSummary.targetCalories`.
- `src/lib/domain/labels.ts` — русские подписи пола, цели, активности и описания активности.
- `drizzle/0003_briefing_calories.sql` + journal — новые колонки профиля и backfill отметки брифинга.
- `src/lib/server/db/schema.ts` — Drizzle-определение новых колонок.
- `src/lib/server/profile.ts` — маппинг новых полей, `getOnboardingCompletedAt`, `setOnboardingCompletedAt`.
- `src/lib/server/profile-input.ts` — разбор необязательных полей тела и режим обязательных полей для брифинга.
- `src/lib/server/onboarding.ts` — `needsOnboarding` и сохранение тонких предпочтений при брифинге.
- `src/lib/server/domain/planner.ts` — калорийный член оценки.
- `src/lib/server/domain/summary.ts` — `targetCalories` в сводке.
- `src/lib/server/plan-service.ts` — передача цели снимка в сводку.
- `src/routes/+layout.server.ts` — редирект незавершённого брифинга.
- `src/routes/+layout.svelte` — скрытие основной навигации на `/onboarding`.
- `src/routes/onboarding/+page.server.ts`, `+page.svelte` — экран брифинга.
- `src/routes/profile/+page.server.ts`, `+page.svelte` — новые поля, норма, ссылка на брифинг.
- `src/lib/components/week/WeekSidebar.svelte` — цель и предупреждение в сводке.
- `README.md` — описание брифинга, нормы и миграции.

## Review Focus

1. Пустой профиль после миграции получает редирект на `/onboarding`; существующий профиль с данными не принуждается к брифингу и сохраняет предпочтения — тесты миграции в Task 2 и `needsOnboarding` в Task 4.
2. Брифинг сохраняет тонкие предпочтения, `maxCookTimeMin` и отметку прохождения; повторный брифинг не сбрасывает её при отказе — тесты `mergeOnboardingProfile` в Task 4 и браузерный smoke.
3. Цель считается корректно для половин/значений, включая нижние границы, и возвращает `null` при неполных/невалидных данных — тесты Task 1.
4. Цель реально меняет выбор блюд, но недостижимая цель (в том числе один приём пищи при фиксированных порциях) не ломает генерацию — тесты Task 3.
5. Старые планы без новых полей снимка не показывают цель и не падают; активный план сохраняет цель снимка после изменения профиля — тесты Task 3.

---

### Task 1: Доменный расчёт нормы и типы

**Files:**
- Modify: `src/lib/domain/types.ts`
- Modify: `src/lib/domain/labels.ts`
- Create: `src/lib/domain/calorie-target.ts`
- Test: `src/lib/domain/calorie-target.test.ts`

**Interfaces:**
- Produces: `SEXES`, `Sex`, `CALORIE_GOALS`, `CalorieGoal`, `ACTIVITY_LEVELS`, `ActivityLevel`.
- Produces optional `ProfileSnapshot` fields: `sex?: Sex | null`, `age?: number | null`, `heightCm?: number | null`, `weightKg?: number | null`, `activity?: ActivityLevel | null`, `goal?: CalorieGoal | null`.
- Produces `CalorieTarget { targetCalories: number; clamped: boolean }`.
- Produces `calculateCalorieTarget(profile: Pick<ProfileSnapshot, 'sex' | 'age' | 'heightCm' | 'weightKg' | 'activity' | 'goal'>): CalorieTarget | null`.
- Produces `calorieTolerance(targetCalories: number): number` and `isCalorieTargetMissed(averageCaloriesPerDay: number, targetCalories: number): boolean`. `calorieTolerance` is `Math.max(150, targetCalories / 10)`.
- Produces labels: `SEX_LABELS`, `CALORIE_GOAL_LABELS`, `ACTIVITY_LABELS`, `ACTIVITY_DESCRIPTIONS`.

- [ ] **Step 1: Write failing tests**

Create `src/lib/domain/calorie-target.test.ts`:

```ts
import { expect, it } from 'vitest';
import type { ProfileSnapshot } from './types';
import {
	calculateCalorieTarget,
	calorieTolerance,
	isCalorieTargetMissed
} from './calorie-target';

type Body = Pick<ProfileSnapshot, 'sex' | 'age' | 'heightCm' | 'weightKg' | 'activity' | 'goal'>;

function body(overrides: Partial<Body> = {}): Body {
	return {
		sex: 'male',
		age: 30,
		heightCm: 180,
		weightKg: 80,
		activity: 'moderate',
		goal: 'maintain',
		...overrides
	};
}

it('calculates the daily target from sex, age, height, weight, activity and goal', () => {
	expect(calculateCalorieTarget(body({ goal: 'lose' }))?.targetCalories).toBe(2210);
	expect(
		calculateCalorieTarget(
			body({ sex: 'female', age: 30, heightCm: 165, weightKg: 65, goal: 'lose' })
		)?.targetCalories
	).toBe(1700);
	expect(calculateCalorieTarget(body())?.targetCalories).toBe(2760);
	expect(calculateCalorieTarget(body({ goal: 'gain' }))?.targetCalories).toBe(3030);
});

it('lifts the target to the safe floor and marks it clamped', () => {
	expect(
		calculateCalorieTarget(
			body({ sex: 'female', age: 60, heightCm: 150, weightKg: 45, activity: 'sedentary', goal: 'lose' })
		)
	).toEqual({ targetCalories: 1200, clamped: true });
});

it('returns null for missing or invalid parameters', () => {
	expect(calculateCalorieTarget(body({ sex: null }))).toBeNull();
	expect(calculateCalorieTarget(body({ age: 17 }))).toBeNull();
	expect(calculateCalorieTarget(body({ heightCm: 119 }))).toBeNull();
	expect(calculateCalorieTarget(body({ weightKg: null }))).toBeNull();
});

it('computes the target corridor and miss flag', () => {
	expect(calorieTolerance(2200)).toBe(220);
	expect(calorieTolerance(1200)).toBe(150);
	expect(isCalorieTargetMissed(2300, 2200)).toBe(false);
	expect(isCalorieTargetMissed(2450, 2200)).toBe(true);
});
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `npm test -- src/lib/domain/calorie-target.test.ts`
Expected: FAIL — module and types not found.

- [ ] **Step 3: Implement types, labels and the pure helper**

In `types.ts` add `SEXES`, `CALORIE_GOALS`, `ACTIVITY_LEVELS` near `DIETS`, and optional body fields to `ProfileSnapshot`. In `labels.ts` add the Russian labels and the five activity descriptions.

Implement `calculateCalorieTarget` with Mifflin–St Jeor, activity factors 1.2/1.375/1.55/1.725/1.9, goal factors lose=0.8, maintain=1, gain=1.1, rounding to the nearest 10, and floors 1200 (female) / 1500 (male). `clamped` is true when the unrounded floor-adjusted result is below the floor. Inputs must be valid; otherwise return `null`. `calorieTolerance` is `Math.max(150, targetCalories / 10)`; `isCalorieTargetMissed` compares strictly greater than that tolerance.

- [ ] **Step 4: Run tests and full check**

Run: `npm test -- src/lib/domain/calorie-target.test.ts && npm test`
Expected: new tests PASS; the full suite remains green.

- [ ] **Step 5: Commit**

```bash
git add src/lib/domain/types.ts src/lib/domain/labels.ts src/lib/domain/calorie-target.ts src/lib/domain/calorie-target.test.ts
git commit -m "feat: add calorie target calculation"
```

---

### Task 2: Профиль, миграция и разбор брифинга

**Files:**
- Modify: `src/lib/server/db/schema.ts`
- Create: `drizzle/0003_briefing_calories.sql`
- Modify: `drizzle/meta/_journal.json`
- Modify: `src/lib/server/profile.ts`
- Modify: `src/lib/server/profile-input.ts`
- Modify: `src/lib/server/profile.test.ts`
- Modify: `src/lib/server/profile-input.test.ts`

**Interfaces:**
- Consumes: new types from Task 1.
- Produces: `getOnboardingCompletedAt(db?: Db): Date | null`, `setOnboardingCompletedAt(value: Date | null, db?: Db): void`.
- Produces: `parseProfileForm(formData, catalog, options?: { requireCalorieProfile?: boolean })`; parsed value includes body fields (nullable in normal profile mode).
- Produces: new profile DB columns `sex`, `age`, `height_cm`, `weight_kg`, `activity`, `goal`, `onboarding_completed_at`.

- [ ] **Step 1: Write failing tests**

Update `profile-input.test.ts`'s existing expected `value` to include all new body fields as `null`. Add:

```ts
it('parses body parameters', () => {
	const fd = validForm();
	fd.set('sex', 'male');
	fd.set('age', '30');
	fd.set('heightCm', '180');
	fd.set('weightKg', '80.5');
	fd.set('activity', 'moderate');
	fd.set('goal', 'lose');
	const result = parseProfileForm(fd, catalog);
	expect(result.ok && result.value).toMatchObject({
		sex: 'male',
		age: 30,
		heightCm: 180,
		weightKg: 80.5,
		activity: 'moderate',
		goal: 'lose'
	});
});

it('requires body parameters when parsing the onboarding form', () => {
	expect(parseProfileForm(validForm(), catalog, { requireCalorieProfile: true }).ok).toBe(false);
});

it('rejects invalid body parameters', () => {
	for (const [field, value] of [
		['sex', 'other'],
		['age', '17'],
		['heightCm', '119'],
		['weightKg', '251'],
		['activity', 'unknown'],
		['goal', 'unknown']
	]) {
		const fd = validForm();
		fd.set(field, value);
		expect(parseProfileForm(fd, catalog).ok).toBe(false);
	}
});
```

In `profile.test.ts`:

```ts
it('stores body parameters and onboarding completion separately', () => {
	const db = freshDb();
	const base = getProfile(db);
	saveProfile(
		{
			...base,
			sex: 'female',
			age: 30,
			heightCm: 165,
			weightKg: 65,
			activity: 'moderate',
			goal: 'lose',
			likedIngredientIds: ['tomato']
		},
		db
	);
	expect(getProfile(db)).toMatchObject({
		sex: 'female',
		age: 30,
		heightCm: 165,
		weightKg: 65,
		activity: 'moderate',
		goal: 'lose',
		likedIngredientIds: ['tomato']
	});
	expect(getOnboardingCompletedAt(db)).toBeNull();
	const completedAt = new Date('2026-12-20T05:00:00Z');
	setOnboardingCompletedAt(completedAt, db);
	expect(getOnboardingCompletedAt(db)?.getTime()).toBe(completedAt.getTime());
	saveProfile({ ...getProfile(db), servings: 1 }, db);
	expect(getOnboardingCompletedAt(db)?.getTime()).toBe(completedAt.getTime());
});

it('marks pre-existing profiles as onboarded during migration', () => {
	const oldRoot = mkdtempSync(join(tmpdir(), 'ravioli-migrations-'));
	try {
		const oldDir = join(oldRoot, 'drizzle');
		cpSync('drizzle', oldDir, { recursive: true });
		const journalPath = join(oldDir, 'meta', '_journal.json');
		const journal = JSON.parse(readFileSync(journalPath, 'utf8'));
		journal.entries = journal.entries.filter((entry: { idx: number }) => entry.idx < 3);
		writeFileSync(journalPath, JSON.stringify(journal));
		const db = createDb(':memory:');
		migrateDb(db, oldDir);
		db.run(
			sql.raw(
				`insert into profile
				(id, servings, meals, diet, max_cook_time_min, allergens, liked_ingredient_ids, disliked_ingredient_ids, liked_cuisines, updated_at)
				values (1, 2, '["breakfast"]', 'none', null, '[]', '[]', '[]', '[]', 1700000000000)`
			)
		);
		migrateDb(db);
		expect(getOnboardingCompletedAt(db)?.getTime()).toBe(1700000000000);
		expect(getProfile(db).sex).toBeNull();
		expect(getProfile(db).meals).toEqual(['breakfast']);
	} finally {
		rmSync(oldRoot, { recursive: true, force: true });
	}
});
```

Add imports for `mkdtempSync`, `cpSync`, `readFileSync`, `writeFileSync`, `rmSync`, `tmpdir`, `join`, `sql` from `drizzle-orm`, and profile helpers; introduce `freshDb()` using `createDb(':memory:')`, `migrateDb(db)`.

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npm test -- src/lib/server/profile-input.test.ts src/lib/server/profile.test.ts`
Expected: FAIL — new fields and helper functions do not exist.

- [ ] **Step 3: Implement schema, migration, profile functions and parser**

Add the seven nullable columns to `profile` the Drizzle schema. Create `0003_briefing_calories.sql`:

```sql
ALTER TABLE `profile` ADD `sex` text;
ALTER TABLE `profile` ADD `age` integer;
ALTER TABLE `profile` ADD `height_cm` integer;
ALTER TABLE `profile` ADD `weight_kg` real;
ALTER TABLE `profile` ADD `activity` text;
ALTER TABLE `profile` ADD `goal` text;
ALTER TABLE `profile` ADD `onboarding_completed_at` integer;
--> statement-breakpoint
UPDATE `profile` SET `onboarding_completed_at` = `updated_at` WHERE `onboarding_completed_at` IS NULL;
```

Add journal entry idx 3, tag `0003_briefing_calories`, timestamp `1766300000000`.

Update `DEFAULT_PROFILE` and `getProfile` with null defaults/new columns. Add the two onboarding-flag functions. `saveProfile` must not overwrite `onboarding_completed_at`.

Extend `parseProfileForm` with the body fields and the `requireCalorieProfile` option. Validate age 18–100, height 120–230, weight 35–250, enum values; allow empty body fields as `null` in normal profile mode but return errors in onboarding mode. Keep the existing field and ingredient validations.

- [ ] **Step 4: Run tests and full check**

Run: `npm test -- src/lib/server/profile-input.test.ts src/lib/server/profile.test.ts && npm test && npm run check`
Expected: tests and typecheck PASS.

- [ ] **Step 5: Commit**

```bash
git add drizzle/0003_briefing_calories.sql drizzle/meta/_journal.json src/lib/server/db/schema.ts src/lib/server/profile.ts src/lib/server/profile-input.ts src/lib/server/profile.test.ts src/lib/server/profile-input.test.ts
git commit -m "feat: add profile fields and onboarding persistence"
```

---

### Task 3: Цель в планировщике и сводке

**Files:**
- Modify: `src/lib/domain/types.ts`
- Modify: `src/lib/server/domain/planner.ts`
- Modify: `src/lib/server/domain/summary.ts`
- Modify: `src/lib/server/plan-service.ts`
- Modify: `src/lib/server/domain/planner.test.ts`
- Modify: `src/lib/server/domain/summary.test.ts`
- Modify: `src/lib/server/plan-service.test.ts`

**Interfaces:**
- Consumes: `calculateCalorieTarget`, `calorieTolerance`.
- Produces: `PlanSummary.targetCalories: number | null`.
- Produces: `summarizePlan(slots, servings, targetCalories: number | null = null)`.
- Planner: when the profile has a valid target, adds a per-day calorie penalty to the objective: `-3 * ((|dayCalories - target| - tolerance) / 100)^2` only when the day is outside the tolerance corridor; no change when target is null.

- [ ] **Step 1: Write failing tests**

In `summary.test.ts`, add `targetCalories: null` to existing exact objects and add:

```ts
it('includes the target calories in the summary', () => {
	const slots = Array.from({ length: 7 }, () => ({
		caloriesPerServing: 300,
		cookTimeMin: 20,
		cuisine: 'русская'
	}));
	expect(summarizePlan(slots, 1, 2000).targetCalories).toBe(2000);
	expect(summarizePlan(slots, 1).targetCalories).toBeNull();
});
```

In `planner.test.ts`, add a test with one breakfast meal, seven 1200-kcal recipes with an unliked cuisine and seven 100-kcal recipes with a liked cuisine:

```ts
it('uses the target to override preferences without prorating a single meal', () => {
	const ingredients = [
		makeIngredient('base', { category: 'grains' }),
		makeIngredient('walnut', { category: 'nuts' })
	];
	const baseLine = [{ ingredientId: 'base', amount: 100, unit: 'g' as const }];
	const high = Array.from({ length: 7 }, (_, i) =>
		makeRecipe(`high${i}`, {
			mealTypes: ['breakfast'],
			caloriesPerServing: 1200,
			cuisine: 'обычная',
			ingredients: baseLine
		})
	);
	const low = Array.from({ length: 7 }, (_, i) =>
		makeRecipe(`low${i}`, {
			mealTypes: ['breakfast'],
			caloriesPerServing: 100,
			cuisine: 'обычная',
			ingredients: [...baseLine, { ingredientId: 'walnut', amount: 10, unit: 'g' as const }]
		})
	);
	const catalog = { ingredients, recipes: [...high, ...low] };
	const noTarget = profileWith({
		meals: ['breakfast'],
		servings: 1,
		likedIngredientIds: ['walnut']
	});
	const withTarget = profileWith({
		...noTarget,
		sex: 'female',
		age: 60,
		heightCm: 150,
		weightKg: 45,
		activity: 'sedentary',
		goal: 'lose'
	});
	const without = generatePlan(catalog, noTarget, 1);
	const targeted = generatePlan(catalog, withTarget, 1);
	expect(without.ok && targeted.ok).toBe(true);
	if (!without.ok || !targeted.ok) return;
	expect(without.slots.every((s) => s.recipeId.startsWith('low'))).toBe(true);
	expect(targeted.slots.every((s) => s.recipeId.startsWith('high'))).toBe(true);
});

it('still returns a plan when the target is unreachable at fixed portions', () => {
	const ingredients = [makeIngredient('base', { category: 'grains' })];
	const recipes = Array.from({ length: 7 }, (_, i) =>
		makeRecipe(`b${i}`, {
			mealTypes: ['breakfast'],
			ingredients: [{ ingredientId: 'base', amount: 100, unit: 'g' }]
		})
	);
	const result = generatePlan(
		{ ingredients, recipes },
		profileWith({
			meals: ['breakfast'],
			sex: 'male',
			age: 30,
			heightCm: 180,
			weightKg: 80,
			activity: 'moderate',
			goal: 'maintain'
		}),
		1
	);
	expect(result.ok).toBe(true);
});
```

In `plan-service.test.ts` import `calculateCalorieTarget` from `../domain/calorie-target` and add a target retention test:

```ts
it('keeps the snapshot calorie target in the summary after profile edits', () => {
	const db = seededDb();
	const profile = {
		...getProfile(db),
		sex: 'female' as const,
		age: 30,
		heightCm: 165,
		weightKg: 65,
		activity: 'moderate' as const,
		goal: 'lose' as const
	};
	const { attemptId } = startPlanAttempt('2026-12-21', profile, { db });
	runPlanAttempt('2026-12-21', attemptId, seedCatalog, { db });
	expect(getPlanSummary('2026-12-21', { db })?.targetCalories).toBe(1700);
	const edited = { ...profile, weightKg: 90 };
	expect(calculateCalorieTarget(edited)?.targetCalories).toBe(2010);
	saveProfile(edited, db);
	expect(getPlanSummary('2026-12-21', { db })?.targetCalories).toBe(1700);
});
```

- [ ] **Step 2: Run tests and confirm they fail**

Run: `npm test -- src/lib/server/domain/summary.test.ts src/lib/server/domain/planner.test.ts src/lib/server/plan-service.test.ts`
Expected: FAIL — `targetCalories` missing and new planner behavior absent.

- [ ] **Step 3: Implement target in planner and summary**

Add `targetCalories` to `PlanSummary` and an optional third argument to `summarizePlan`. In `getPlanSummary`, compute the target from the plan snapshot with `calculateCalorieTarget` and pass it to `summarizePlan`.

In `generatePlan`, compute the target from the profile. Extend the objective to accumulate each day's calories (`caloriesPerServing × servings` across the selected meals) and add the penalty described above for each day. Keep uniqueness, feasibility flow, seed determinism, preferences and diversity unchanged when target is null.

- [ ] **Step 4: Run tests, full check and build**

Run: `npm test && npm run check && npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/domain/types.ts src/lib/server/domain/planner.ts src/lib/server/domain/summary.ts src/lib/server/plan-service.ts src/lib/server/domain/planner.test.ts src/lib/server/domain/summary.test.ts src/lib/server/plan-service.test.ts
git commit -m "feat: use calorie target in plan generation"
```

---

### Task 4: Первый запуск и экран брифинга

**Files:**
- Create: `src/lib/server/onboarding.ts`
- Test: `src/lib/server/onboarding.test.ts`
- Test: `src/lib/onboarding-icons.test.ts`
- Create: `src/routes/+layout.server.ts`
- Modify: `src/routes/+layout.svelte`
- Create: `src/routes/onboarding/+page.server.ts`
- Create: `src/routes/onboarding/+page.svelte`

**Interfaces:**
- Produces: `needsOnboarding(completedAt: Date | null, pathname: string): boolean` and `mergeOnboardingProfile(current: ProfileSnapshot, parsed: ProfileSnapshot): ProfileSnapshot`.
- Route: load returns current profile, completion flag, cuisines and label options; default action parses with `requireCalorieProfile`, merges thin preferences, saves, sets completion, redirects to `/`.
- Form field names: `sex`, `goal`, `age`, `heightCm`, `weightKg`, `activity`, `meals`, `servings`, `diet`, `likedCuisines`, `allergens`.

- [ ] **Step 1: Write failing helper tests**

Create `src/lib/server/onboarding.test.ts`:

```ts
import { expect, it } from 'vitest';
import type { ProfileSnapshot } from '../domain/types';
import { DEFAULT_PROFILE } from './profile';
import { mergeOnboardingProfile, needsOnboarding } from './onboarding';

it('guards the app until onboarding is complete', () => {
	expect(needsOnboarding(null, '/')).toBe(true);
	expect(needsOnboarding(null, '/recipes')).toBe(true);
	expect(needsOnboarding(null, '/onboarding')).toBe(false);
	expect(needsOnboarding(new Date(), '/')).toBe(false);
});

it('preserves detailed preferences while applying onboarding answers', () => {
	const current: ProfileSnapshot = {
		...DEFAULT_PROFILE,
		maxCookTimeMin: 30,
		likedIngredientIds: ['tomato'],
		dislikedIngredientIds: ['onion']
	};
	const parsed: ProfileSnapshot = {
		...DEFAULT_PROFILE,
		sex: 'female',
		age: 30,
		heightCm: 165,
		weightKg: 65,
		activity: 'moderate',
		goal: 'lose',
		meals: ['breakfast'],
		servings: 1,
		likedIngredientIds: [],
		dislikedIngredientIds: []
	};
	const merged = mergeOnboardingProfile(current, parsed);
	expect(merged).toMatchObject({
		sex: 'female',
		age: 30,
		heightCm: 165,
		weightKg: 65,
		activity: 'moderate',
		goal: 'lose',
		meals: ['breakfast'],
		servings: 1,
		maxCookTimeMin: 30,
		likedIngredientIds: ['tomato'],
		dislikedIngredientIds: ['onion']
	});
});
```

`DEFAULT_PROFILE` needs the new fields as `null` from Task 2.

- [ ] **Step 2: Run helper tests and confirm they fail**

Run: `npm test -- src/lib/server/onboarding.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement guard helper and layout**

Implement `needsOnboarding` and `mergeOnboardingProfile`. Create `+layout.server.ts` that redirects to `/onboarding` when `needsOnboarding(getOnboardingCompletedAt(), url.pathname)` is true. Modify root layout to render the site header/nav only when `page.url.pathname` does not start with `/onboarding`.

- [ ] **Step 4: Implement onboarding route**

Server load returns current profile, `onboardingCompleted: getOnboardingCompletedAt() !== null`, cuisines, and label options for meals, allergens, diets, sexes, goals and activities. The page initializes its step state from `data.profile` (re-run prefill; fresh profile uses defaults). Default action:

```ts
const catalog = loadCatalog();
const current = getProfile();
const parsed = parseProfileForm(await request.formData(), catalog, {
	requireCalorieProfile: true
});
if (!parsed.ok) return fail(400, { errors: parsed.errors });
saveProfile(mergeOnboardingProfile(current, parsed.value));
setOnboardingCompletedAt(new Date());
redirect(303, '/');
```

The page is a client-side stepper in one form with eight steps: sex, goal, body, activity, meals/servings, preferences, allergies, summary. Requirements:

- Sex, goal, activity, diet use radio cards with icons; meals, cuisines, allergens use checkbox cards/chips. Use `bind:group` for selections and native named inputs for all answers, so a single form submit carries everything.
- Icons (from `phosphor-svelte`): step icons can be `UserCircle`, `Target`, `PersonSimple`, `Fire`, `BowlFood`, `ForkKnife`, `WarningCircle`, `CheckCircle`; option icons include `GenderMale`, `GenderFemale`, `TrendDown`, `Scales`, `TrendUp`, `CalendarBlank`, `Ruler`, `Scales`, `Armchair`, `PersonSimpleWalk`, `PersonSimpleBike`, `PersonSimpleRun`, `Barbell`, `Coffee`, `BowlFood`, `ForkKnife`, `Cookie`, `Leaf`, `Plant`. Every icon is decorative and must carry `aria-hidden="true"`; `src/lib/onboarding-icons.test.ts` scans the wizard source for icon tags without it.
- Step panels are rendered but only the active one is visible; Next validates the current step client-side, Back moves back. The final step submits the form.
- Show the computed target from `calculateCalorieTarget` in the summary, with a clamped note and a non-medical disclaimer.
- Use a centered focused layout; progress and step count at top. For a completed profile (re-run) show a cancel link back to `/profile`; for a fresh mandatory run do not.
- Use `use:enhance` from `$app/forms` so server validation errors keep the current form/state; show `form?.errors`.
- Do not auto-start plan generation.

- [ ] **Step 5: Verify**

Run: `npm test && npm run check && npm run build`. Then browser smoke on a fresh scratch DB: `/` redirects to `/onboarding`; each step advances/back; target appears; a fresh completion lands on `/`; profile contains new values and completion; re-running from profile prefills and preserves thin preferences. On an existing migrated profile, `/` does not redirect and `/profile` links to the briefing.

- [ ] **Step 6: Commit**

```bash
git add src/lib/server/onboarding.ts src/lib/server/onboarding.test.ts src/routes/+layout.server.ts src/routes/+layout.svelte src/routes/onboarding
git commit -m "feat: add first-run calorie briefing"
```

---

### Task 5: Профиль и сводка плана

**Files:**
- Modify: `src/routes/profile/+page.server.ts`
- Modify: `src/routes/profile/+page.svelte`
- Modify: `src/lib/components/week/WeekSidebar.svelte`

**Interfaces:**
- Consumes: `calculateCalorieTarget`, `isCalorieTargetMissed`, labels and profile body fields.
- Profile page shows new fields, computed target (or a prompt to fill them), and a link to `/onboarding`.
- WeekSidebar shows `targetCalories` and a warning when the average is outside `isCalorieTargetMissed`; old summaries with `targetCalories === null` keep the current view.

- [ ] **Step 1: Update profile page**

Add label options for sexes/goals/activities to the profile load. Add a “Цели и параметры” card with selects for sex, goal, activity and inputs for age, height, weight; include empty “Не выбрано” options so legacy profiles can save. Add a target line computed from `data.profile` (with clamp note if needed) and a link/button “Пройти брифинг заново” to `/onboarding`. Existing detailed preferences and maxCookTime remain editable and are not overwritten.

- [ ] **Step 2: Update WeekSidebar**

Import `isCalorieTargetMissed`. When `summary.targetCalories !== null`, show the target and either a warning (“Меню вне цели: … из … ккал”) or a calm “Цель: … ккал/день”. Do not add a line when target is null. Keep existing calorie average and stats.

- [ ] **Step 3: Verify**

Run: `npm test && npm run check && npm run build`. Browser smoke: profile of a completed onboarding shows new fields and target; changing weight/goal changes the target after save; an existing active plan keeps its snapshot target; regenerating the plan applies the new target; the sidebar shows warning only when outside the corridor; an old plan without snapshot fields shows no target.

- [ ] **Step 4: Commit**

```bash
git add src/routes/profile/+page.server.ts src/routes/profile/+page.svelte src/lib/components/week/WeekSidebar.svelte
git commit -m "feat: show calorie target in profile and plan summary"
```

---

### Task 6: README и финальная проверка

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Document onboarding and calorie goals**

Add a brief section: the first-run briefing with icons, fields, target formula (approximate, no BJU/medical advice), soft target in the menu, profile edit and re-run link, existing profiles not forced through the migration, and the fact that target changes apply on the next generation. Update the migration note to include `0003_briefing_calories.sql`.

- [ ] **Step 2: Final checks**

Run `npm test`, `npm run check`, `npm run build`. Browser-smoke the full path: fresh DB → briefing → profile target → generate menu with target → summary target/warning; re-run and edit profile; old plan after migration; existing profile not forced. Confirm no test data or scratch DB changes remain in the working tree.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: document calorie briefing"
```
