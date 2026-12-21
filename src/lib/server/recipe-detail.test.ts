import { expect, it } from 'vitest';
import { DEFAULT_PROFILE } from './profile';
import { makeIngredient, makeRecipe } from './domain/fixtures';
import { collectRecipeDetails, getRecipeDetail } from './recipe-detail';

const catalog = {
	ingredients: [
		makeIngredient('flour', { name: 'Мука' }),
		makeIngredient('salt', { name: 'Соль', pantry: true })
	],
	recipes: [
		makeRecipe('pancakes', {
			title: 'Блины',
			description: 'Тонкие',
			mealTypes: ['breakfast'],
			cuisine: 'русская',
			cookTimeMin: 20,
			servings: 4,
			caloriesPerServing: 250,
			steps: ['Смешать', 'Пожарить'],
			ingredients: [
				{ ingredientId: 'flour', amount: 200, unit: 'g' },
				{ ingredientId: 'salt', amount: null, unit: 'g' }
			]
		})
	]
};
const profile = { ...DEFAULT_PROFILE, servings: 2 };

it('builds details and scales ingredient amounts to profile servings', () => {
	expect(getRecipeDetail('pancakes', catalog, profile)).toEqual({
		id: 'pancakes',
		title: 'Блины',
		description: 'Тонкие',
		mealTypes: ['breakfast'],
		cuisine: 'русская',
		cookTimeMin: 20,
		servings: 4,
		profileServings: 2,
		caloriesPerServing: 250,
		steps: ['Смешать', 'Пожарить'],
		ingredients: [
			{ name: 'Мука', amountText: '100 г' },
			{ name: 'Соль', amountText: 'по вкусу' }
		]
	});
	expect(getRecipeDetail('missing', catalog, profile)).toBeNull();
});

it('collects unique details and skips unknown recipes', () => {
	const details = collectRecipeDetails(['pancakes', 'pancakes', 'missing'], catalog, profile);
	expect(Object.keys(details)).toEqual(['pancakes']);
	expect(details.pancakes.ingredients[0].name).toBe('Мука');
});
