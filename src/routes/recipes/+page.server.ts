import { loadCatalog } from '$lib/server/catalog';
import { getProfile } from '$lib/server/profile';
import { collectRecipeDetails } from '$lib/server/recipe-detail';

export const load = () => {
	const catalog = loadCatalog();
	const profile = getProfile();
	return {
		recipes: catalog.recipes.map((recipe) => ({
			id: recipe.id,
			title: recipe.title,
			description: recipe.description,
			mealTypes: recipe.mealTypes,
			cuisine: recipe.cuisine,
			cookTimeMin: recipe.cookTimeMin,
			caloriesPerServing: recipe.caloriesPerServing
		})),
		recipeDetails: collectRecipeDetails(
			catalog.recipes.map((recipe) => recipe.id),
			catalog,
			profile
		)
	};
};
