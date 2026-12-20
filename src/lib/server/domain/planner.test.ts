import { it, expect } from 'vitest';
import { generatePlan, recipeIsAllowed, recipePreferenceScore } from './planner';
import { makeIngredient, makeRecipe } from './fixtures';
import { ALLERGENS } from '../../domain/types';
import type { Catalog, ProfileSnapshot } from '../../domain/types';

function profileWith(overrides: Partial<ProfileSnapshot> = {}): ProfileSnapshot {
	return {
		servings: 2,
		meals: ['breakfast', 'lunch', 'dinner'],
		diet: 'none',
		maxCookTimeMin: null,
		allergens: [],
		likedIngredientIds: [],
		dislikedIngredientIds: [],
		likedCuisines: [],
		...overrides
	};
}

function genericCatalog(count: number): Catalog {
	const ingredients = [makeIngredient('base', { category: 'grains' })];
	const recipes = Array.from({ length: count }, (_, i) =>
		makeRecipe(`r${i}`, {
			mealTypes: ['breakfast', 'lunch', 'dinner', 'snack'],
			ingredients: [{ ingredientId: 'base', amount: 100, unit: 'g' }]
		})
	);
	return { ingredients, recipes };
}

it('scores liked ingredients and cuisines', () => {
	const recipe = makeRecipe('liked', {
		cuisine: 'русская',
		ingredients: [{ ingredientId: 'walnut', amount: 10, unit: 'g' }]
	});
	const profile = profileWith({ likedIngredientIds: ['walnut'], likedCuisines: ['русская'] });
	expect(recipePreferenceScore(recipe, profile)).toBe(3);
});

it('fills every day and meal with distinct recipes', () => {
	const result = generatePlan(genericCatalog(30), profileWith(), 1);
	expect(result.ok).toBe(true);
	if (!result.ok) return;
	expect(result.slots).toHaveLength(21);
	expect(new Set(result.slots.map((s) => s.recipeId)).size).toBe(21);
	for (let day = 0; day < 7; day++) {
		expect(
			result.slots
				.filter((s) => s.dayIndex === day)
				.map((s) => s.meal)
				.sort()
		).toEqual(['breakfast', 'dinner', 'lunch']);
	}
});

it('respects a non-default set of meals', () => {
	const result = generatePlan(
		genericCatalog(20),
		profileWith({ meals: ['breakfast', 'snack'] }),
		3
	);
	expect(result.ok).toBe(true);
	if (result.ok) expect(result.slots).toHaveLength(14);
});

it('is deterministic by seed and varies across seeds', () => {
	const catalog = genericCatalog(30);
	const profile = profileWith();
	expect(generatePlan(catalog, profile, 42)).toEqual(generatePlan(catalog, profile, 42));
	const plans = new Set(
		Array.from({ length: 8 }, (_, seed) => {
			const r = generatePlan(catalog, profile, seed);
			return JSON.stringify(r.ok ? r.slots : null);
		})
	);
	expect(plans.size).toBeGreaterThan(1);
});

it('finds a plan whenever one exists (matching, not greedy luck)', () => {
	const base = [makeIngredient('base', { category: 'grains' })];
	const ing = [{ ingredientId: 'base', amount: 100, unit: 'g' as const }];
	const recipes = [
		...Array.from({ length: 7 }, (_, i) =>
			makeRecipe(`b${i}`, { mealTypes: ['breakfast'], ingredients: ing })
		),
		...Array.from({ length: 7 }, (_, i) =>
			makeRecipe(`both${i}`, { mealTypes: ['breakfast', 'lunch'], ingredients: ing })
		),
		...Array.from({ length: 7 }, (_, i) =>
			makeRecipe(`l${i}`, { mealTypes: ['lunch'], ingredients: ing })
		)
	];
	for (let seed = 0; seed < 20; seed++) {
		expect(
			generatePlan(
				{ ingredients: base, recipes },
				profileWith({ meals: ['breakfast', 'lunch'] }),
				seed
			).ok
		).toBe(true);
	}
});

it('reports which meals are short when infeasible', () => {
	const base = [makeIngredient('base', { category: 'grains' })];
	const recipes = Array.from({ length: 6 }, (_, i) =>
		makeRecipe(`b${i}`, {
			mealTypes: ['breakfast'],
			ingredients: [{ ingredientId: 'base', amount: 100, unit: 'g' }]
		})
	);
	const result = generatePlan(
		{ ingredients: base, recipes },
		profileWith({ meals: ['breakfast'] }),
		7
	);
	expect(result.ok).toBe(false);
	if (!result.ok) {
		expect(result.missing).toEqual(['breakfast']);
		expect(result.error).toContain('Завтрак');
	}
});

it('prefers recipes with liked ingredients when slots are limited', () => {
	const ingredients = [
		makeIngredient('base', { category: 'grains' }),
		makeIngredient('walnut', { category: 'nuts' })
	];
	const ing = [{ ingredientId: 'base', amount: 100, unit: 'g' as const }];
	const recipes = [
		...Array.from({ length: 7 }, (_, i) =>
			makeRecipe(`r${i}`, { mealTypes: ['lunch'], ingredients: ing })
		),
		makeRecipe('liked', {
			mealTypes: ['lunch'],
			ingredients: [...ing, { ingredientId: 'walnut', amount: 10, unit: 'g' }]
		})
	];
	const result = generatePlan(
		{ ingredients, recipes },
		profileWith({ meals: ['lunch'], likedIngredientIds: ['walnut'] }),
		5
	);
	expect(result.ok).toBe(true);
	if (result.ok) expect(result.slots.map((s) => s.recipeId)).toContain('liked');
});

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

it('excludes every one of the 14 allergen codes, including optional ingredients', () => {
	for (const allergen of ALLERGENS) {
		const ingredient = makeIngredient(allergen, { allergens: [allergen] });
		const map = new Map([[allergen, ingredient]]);
		const recipe = makeRecipe(`with-${allergen}`, {
			ingredients: [{ ingredientId: allergen, amount: null, unit: 'g' }]
		});
		expect(recipeIsAllowed(recipe, map, profileWith({ allergens: [allergen] }), 'lunch')).toBe(
			false
		);
		expect(recipeIsAllowed(recipe, map, profileWith(), 'lunch')).toBe(true);
	}
});

it('filters by allergen, dislike, time, meal and diet', () => {
	const milk = makeIngredient('milk', { category: 'dairy', defaultUnit: 'ml', allergens: ['milk'] });
	const onion = makeIngredient('onion', { category: 'vegetables' });
	const meat = makeIngredient('meat', { category: 'meat' });
	const map = new Map([milk, onion, meat].map((i) => [i.id, i]));

	const milky = makeRecipe('porridge', {
		ingredients: [{ ingredientId: 'milk', amount: null, unit: 'ml' }]
	});
	expect(recipeIsAllowed(milky, map, profileWith({ allergens: ['milk'] }), 'lunch')).toBe(false);

	const oniony = makeRecipe('soup', {
		ingredients: [{ ingredientId: 'onion', amount: 100, unit: 'g' }]
	});
	expect(recipeIsAllowed(oniony, map, profileWith({ dislikedIngredientIds: ['onion'] }), 'lunch')).toBe(
		false
	);

	const slow = makeRecipe('stew', {
		cookTimeMin: 45,
		ingredients: [{ ingredientId: 'onion', amount: 100, unit: 'g' }]
	});
	expect(recipeIsAllowed(slow, map, profileWith({ maxCookTimeMin: 30 }), 'lunch')).toBe(false);

	const meaty = makeRecipe('steak', {
		ingredients: [{ ingredientId: 'meat', amount: 200, unit: 'g' }]
	});
	expect(recipeIsAllowed(meaty, map, profileWith({ diet: 'vegetarian' }), 'lunch')).toBe(false);
	expect(recipeIsAllowed(milky, map, profileWith({ diet: 'vegetarian' }), 'lunch')).toBe(true);
	expect(recipeIsAllowed(milky, map, profileWith({ diet: 'vegan' }), 'lunch')).toBe(false);
	expect(recipeIsAllowed(milky, map, profileWith(), 'breakfast')).toBe(false);
});
