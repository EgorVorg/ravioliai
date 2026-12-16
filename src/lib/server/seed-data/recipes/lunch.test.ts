import { it, expect } from 'vitest';
import { validateCatalog } from '../../domain/catalog';
import { seedIngredients } from '../ingredients';
import { lunchRecipes } from './lunch';

it('has at least 20 valid lunch recipes', () => {
	expect(lunchRecipes.length).toBeGreaterThanOrEqual(20);
	expect(lunchRecipes.every((r) => r.mealTypes.includes('lunch'))).toBe(true);
	expect(validateCatalog({ ingredients: seedIngredients, recipes: lunchRecipes })).toEqual([]);
});
