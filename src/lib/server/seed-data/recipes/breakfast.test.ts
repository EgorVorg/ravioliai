import { it, expect } from 'vitest';
import { validateCatalog } from '../../domain/catalog';
import { seedIngredients } from '../ingredients';
import { breakfastRecipes } from './breakfast';

it('has at least 12 valid breakfast recipes', () => {
	expect(breakfastRecipes.length).toBeGreaterThanOrEqual(12);
	expect(breakfastRecipes.every((r) => r.mealTypes.includes('breakfast'))).toBe(true);
	expect(validateCatalog({ ingredients: seedIngredients, recipes: breakfastRecipes })).toEqual([]);
});
