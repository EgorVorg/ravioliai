import { formatAmount } from '../domain/format';
import type { Catalog, ProfileSnapshot, RecipeDetailView } from '../domain/types';

export function getRecipeDetail(
	recipeId: string,
	catalog: Catalog,
	profile: ProfileSnapshot
): RecipeDetailView | null {
	const recipe = catalog.recipes.find((candidate) => candidate.id === recipeId);
	if (!recipe) return null;

	const ingredientById = new Map(catalog.ingredients.map((ingredient) => [ingredient.id, ingredient]));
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
		id: recipe.id,
		title: recipe.title,
		description: recipe.description,
		mealTypes: recipe.mealTypes,
		cuisine: recipe.cuisine,
		cookTimeMin: recipe.cookTimeMin,
		servings: recipe.servings,
		profileServings: profile.servings,
		caloriesPerServing: recipe.caloriesPerServing,
		steps: recipe.steps,
		ingredients
	};
}

export function collectRecipeDetails(
	recipeIds: readonly string[],
	catalog: Catalog,
	profile: ProfileSnapshot
): Record<string, RecipeDetailView> {
	const details: Record<string, RecipeDetailView> = {};
	for (const recipeId of new Set(recipeIds)) {
		const detail = getRecipeDetail(recipeId, catalog, profile);
		if (detail) details[recipeId] = detail;
	}
	return details;
}
