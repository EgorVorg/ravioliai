import { and, eq } from 'drizzle-orm';
import type { Meal } from '../domain/types';
import type { Db } from './db/index';
import { getDb } from './db/index';
import { planSlots, plans } from './db/schema';
import { loadCatalog } from './catalog';
import { recipeIsAllowed, recipePreferenceScore } from './domain/planner';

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

const NOT_ACTIVE = 'Меню ещё не собрано.';
const PENDING = 'Меню пересобирается. Попробуйте после завершения.';
const NO_SLOT = 'Блюдо для этого дня и приёма пищи не найдено.';
const NO_RECIPE = 'Рецепт не найден.';
const NOT_ALLOWED = 'Блюдо не подходит под фильтры меню.';
const USED = 'Это блюдо уже есть в меню на этой неделе.';

export function getReplacementCandidates(
	weekStart: string,
	dayIndex: number,
	meal: Meal,
	deps: { db?: Db } = {}
): ReplacementCandidatesResult {
	const db = deps.db ?? getDb();
	const plan = db.select().from(plans).where(eq(plans.weekStart, weekStart)).get();
	if (!plan || plan.readyAt === null || !plan.profileSnapshot) {
		return { ok: false, error: NOT_ACTIVE };
	}
	if (plan.pendingAttemptId !== null) return { ok: false, error: PENDING };

	const slots = db
		.select({
			dayIndex: planSlots.dayIndex,
			meal: planSlots.meal,
			recipeId: planSlots.recipeId
		})
		.from(planSlots)
		.where(eq(planSlots.planId, weekStart))
		.all();
	if (!slots.some((slot) => slot.dayIndex === dayIndex && slot.meal === meal)) {
		return { ok: false, error: NO_SLOT };
	}

	const used = new Set(slots.map((slot) => slot.recipeId));
	const catalog = loadCatalog(db);
	const ingredientsById = new Map(catalog.ingredients.map((i) => [i.id, i]));
	const snapshot = plan.profileSnapshot;

	const candidates = catalog.recipes
		.filter(
			(recipe) => !used.has(recipe.id) && recipeIsAllowed(recipe, ingredientsById, snapshot, meal)
		)
		.map((recipe) => ({
			recipe,
			score: recipePreferenceScore(recipe, snapshot)
		}))
		.sort(
			(a, b) =>
				b.score - a.score || a.recipe.title.localeCompare(b.recipe.title, 'ru')
		)
		.map(({ recipe }) => ({
			id: recipe.id,
			title: recipe.title,
			cookTimeMin: recipe.cookTimeMin,
			cuisine: recipe.cuisine,
			caloriesPerServing: recipe.caloriesPerServing
		}));

	return { ok: true, candidates };
}

export function replacePlanSlot(
	weekStart: string,
	dayIndex: number,
	meal: Meal,
	recipeId: string,
	deps: { db?: Db; now?: Date } = {}
): ReplaceSlotResult {
	const db = deps.db ?? getDb();
	const now = deps.now ?? new Date();
	const catalog = loadCatalog(db);
	const recipeById = new Map(catalog.recipes.map((recipe) => [recipe.id, recipe]));
	const ingredientsById = new Map(catalog.ingredients.map((i) => [i.id, i]));

	return db.transaction((tx): ReplaceSlotResult => {
		const plan = tx.select().from(plans).where(eq(plans.weekStart, weekStart)).get();
		if (!plan || plan.readyAt === null || !plan.profileSnapshot) {
			return { ok: false, error: NOT_ACTIVE };
		}
		if (plan.pendingAttemptId !== null) return { ok: false, error: PENDING };

		const target = and(
			eq(planSlots.planId, weekStart),
			eq(planSlots.dayIndex, dayIndex),
			eq(planSlots.meal, meal)
		);
		const slot = tx.select().from(planSlots).where(target).get();
		if (!slot) return { ok: false, error: NO_SLOT };

		const recipe = recipeById.get(recipeId);
		if (!recipe) return { ok: false, error: NO_RECIPE };

		if (!recipeIsAllowed(recipe, ingredientsById, plan.profileSnapshot, meal)) {
			return { ok: false, error: NOT_ALLOWED };
		}

		const used = tx
			.select({ recipeId: planSlots.recipeId })
			.from(planSlots)
			.where(eq(planSlots.planId, weekStart))
			.all();
		if (used.some((row) => row.recipeId === recipeId)) {
			return { ok: false, error: USED };
		}

		tx.update(planSlots).set({ recipeId }).where(target).run();
		tx.update(plans).set({ updatedAt: now }).where(eq(plans.weekStart, weekStart)).run();
		return { ok: true };
	});
}
