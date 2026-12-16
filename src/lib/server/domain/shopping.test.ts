import { it, expect } from 'vitest';
import { computeShoppingList, formatAmount } from './shopping';
import { makeIngredient, makeRecipe } from './fixtures';
import type { Catalog, PlanSlot, ProfileSnapshot } from '../../domain/types';

const profile: ProfileSnapshot = {
	servings: 4,
	meals: ['lunch'],
	diet: 'none',
	maxCookTimeMin: null,
	allergens: [],
	likedIngredientIds: [],
	dislikedIngredientIds: [],
	likedCuisines: []
};

function catalog(): Catalog {
	return {
		ingredients: [
			makeIngredient('tomato', { category: 'vegetables' }),
			makeIngredient('salt', { category: 'spices', pantry: true }),
			makeIngredient('pepper', { category: 'spices' })
		],
		recipes: [
			makeRecipe('r1', {
				servings: 2,
				ingredients: [
					{ ingredientId: 'tomato', amount: 300, unit: 'g' },
					{ ingredientId: 'salt', amount: 5, unit: 'g' },
					{ ingredientId: 'pepper', amount: null, unit: 'g' }
				]
			}),
			makeRecipe('r2', {
				servings: 4,
				ingredients: [{ ingredientId: 'tomato', amount: 200, unit: 'g' }]
			})
		]
	};
}

const slots: PlanSlot[] = [
	{ dayIndex: 0, meal: 'lunch', recipeId: 'r1' },
	{ dayIndex: 1, meal: 'lunch', recipeId: 'r2' }
];

it('scales by servings and merges ingredients, skipping pantry and optional', () => {
	const items = computeShoppingList(slots, catalog(), profile);
	expect(items).toEqual([
		{ ingredientId: 'tomato', name: 'tomato', category: 'vegetables', amount: 800, unit: 'g' }
	]);
});

it('formats amounts for display', () => {
	expect(formatAmount(1500, 'g')).toBe('1,5 кг');
	expect(formatAmount(350, 'g')).toBe('350 г');
	expect(formatAmount(750, 'ml')).toBe('750 мл');
	expect(formatAmount(1500, 'ml')).toBe('1,5 л');
	expect(formatAmount(2, 'pcs')).toBe('2 шт.');
	expect(formatAmount(1.5, 'pcs')).toBe('1,5 шт.');
});
