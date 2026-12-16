import { it, expect } from 'vitest';
import { validateCatalog } from '../../domain/catalog';
import { seedIngredients } from '../ingredients';
import { dinnerRecipes } from './dinner';

it('has at least 20 valid dinner recipes', () => {
	expect(dinnerRecipes.length).toBeGreaterThanOrEqual(20);
	expect(dinnerRecipes.every((r) => r.mealTypes.includes('dinner'))).toBe(true);
	expect(validateCatalog({ ingredients: seedIngredients, recipes: dinnerRecipes })).toEqual([]);
});
