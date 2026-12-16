import { it, expect } from 'vitest';
import { validateCatalog } from '../../domain/catalog';
import { seedIngredients } from '../ingredients';
import { snackRecipes } from './snacks';

it('has at least 8 valid snack recipes', () => {
	expect(snackRecipes.length).toBeGreaterThanOrEqual(8);
	expect(snackRecipes.every((r) => r.mealTypes.includes('snack'))).toBe(true);
	expect(validateCatalog({ ingredients: seedIngredients, recipes: snackRecipes })).toEqual([]);
});
