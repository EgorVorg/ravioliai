import { error } from '@sveltejs/kit';
import { loadCatalog } from '$lib/server/catalog';
import { getProfile } from '$lib/server/profile';
import { formatAmount } from '$lib/server/domain/shopping';

export const load = ({ params }) => {
	const catalog = loadCatalog();
	const recipe = catalog.recipes.find((r) => r.id === params.id);
	if (!recipe) error(404, 'Рецепт не найден');

	const ingredientById = new Map(catalog.ingredients.map((i) => [i.id, i]));
	const profile = getProfile();
	const ingredients = recipe.ingredients.map((line) => {
		const ingredient = ingredientById.get(line.ingredientId);
		const amount =
			line.amount === null ? null : (line.amount * profile.servings) / recipe.servings;
		return {
			name: ingredient?.name ?? line.ingredientId,
			amountText: amount === null ? 'по вкусу' : formatAmount(amount, line.unit)
		};
	});

	return {
		recipe: {
			id: recipe.id,
			title: recipe.title,
			description: recipe.description,
			mealTypes: recipe.mealTypes,
			cuisine: recipe.cuisine,
			cookTimeMin: recipe.cookTimeMin,
			servings: recipe.servings,
			caloriesPerServing: recipe.caloriesPerServing,
			steps: recipe.steps
		},
		ingredients,
		servings: profile.servings
	};
};
