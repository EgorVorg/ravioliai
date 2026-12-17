import { it, expect } from 'vitest';
import type { Allergen, Meal } from '../domain/types';
import { createDb, migrateDb, type Db } from './db/index';
import {
	getPlanSlots,
	getPlanSummary,
	getShoppingList,
	runPlanAttempt,
	startPlanAttempt
} from './plan-service';
import { getReplacementCandidates, replacePlanSlot } from './plan-replacement';
import { seedDatabase } from './seed';
import { seedCatalog } from './seed-data/catalog';
import { getProfile, saveProfile } from './profile';
import { recipeIsAllowed, recipePreferenceScore } from './domain/planner';

const WEEK = '2026-12-21';

function seededDb(): Db {
	const db = createDb(':memory:');
	migrateDb(db);
	seedDatabase(db);
	return db;
}

function readyPlan(db: Db, profile = getProfile(db)): void {
	const { attemptId } = startPlanAttempt(WEEK, profile, { db });
	expect(runPlanAttempt(WEEK, attemptId, seedCatalog, { db })).toBe('ready');
}

it('offers only unused recipes allowed for the slot under the plan snapshot', () => {
	const db = seededDb();
	const profile = { ...getProfile(db), allergens: ['fish'] as Allergen[] };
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
	const profile = { ...getProfile(db), allergens: ['fish'] as Allergen[] };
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
	expect(replacePlanSlot(WEEK, target.dayIndex, target.meal, replacement.id, { db })).toEqual({
		ok: true
	});
	const after = getPlanSlots(WEEK, { db });
	for (const oldSlot of before) {
		const current = after.find(
			(s) => s.dayIndex === oldSlot.dayIndex && s.meal === oldSlot.meal
		)!;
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
	const other = slots.find((s) => s.meal === target.meal && s.dayIndex !== target.dayIndex)!;
	const result = replacePlanSlot(WEEK, target.dayIndex, target.meal, other.recipeId, { db });
	expect(result.ok).toBe(false);
	if (!result.ok) expect(result.error).toMatch(/уже есть/);
	expect(getPlanSlots(WEEK, { db })[0]!.recipeId).toBe(target.recipeId);
});

it('rejects a recipe with a forbidden allergen', () => {
	const db = seededDb();
	const profile = { ...getProfile(db), allergens: ['fish'] as Allergen[] };
	readyPlan(db, profile);
	const slots = getPlanSlots(WEEK, { db });
	const used = new Set(slots.map((s) => s.recipeId));
	const ingredients = new Map(seedCatalog.ingredients.map((i) => [i.id, i]));
	const forbidden = seedCatalog.recipes.find(
		(r) =>
			!used.has(r.id) &&
			r.ingredients.some((line) => ingredients.get(line.ingredientId)?.allergens.includes('fish'))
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
	expect(
		replacePlanSlot(WEEK, slot.dayIndex, slot.meal, candidates.candidates[0]!.id, { db }).ok
	).toBe(false);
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
	for (let i = 1; i < scores.length; i++) {
		expect(scores[i - 1]!).toBeGreaterThanOrEqual(scores[i]!);
	}
});
