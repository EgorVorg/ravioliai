import { loadCatalog } from '$lib/server/catalog';

export const load = () => {
	const catalog = loadCatalog();
	return {
		recipes: catalog.recipes.map((recipe) => ({
			id: recipe.id,
			title: recipe.title,
			description: recipe.description,
			mealTypes: recipe.mealTypes,
			cuisine: recipe.cuisine,
			cookTimeMin: recipe.cookTimeMin,
			caloriesPerServing: recipe.caloriesPerServing
		}))
	};
};
