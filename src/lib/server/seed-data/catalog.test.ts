import { it, expect } from 'vitest';
import { validateCatalog } from '../domain/catalog';
import { seedCatalog } from './catalog';

it('seed catalog is fully valid', () => {
	expect(validateCatalog(seedCatalog)).toEqual([]);
});

it('has enough recipes for every meal type', () => {
	const minimums = { breakfast: 12, lunch: 20, dinner: 20, snack: 8 } as const;
	for (const meal of Object.keys(minimums) as Array<keyof typeof minimums>) {
		const count = seedCatalog.recipes.filter((r) => r.mealTypes.includes(meal)).length;
		expect(count).toBeGreaterThanOrEqual(minimums[meal]);
	}
	expect(seedCatalog.recipes.length).toBeGreaterThanOrEqual(60);
});

it('gives every seed recipe approximate positive calories', () => {
	for (const recipe of seedCatalog.recipes) {
		expect(Number.isInteger(recipe.caloriesPerServing), recipe.id).toBe(true);
		expect(recipe.caloriesPerServing, recipe.id).toBeGreaterThan(0);
	}
});
