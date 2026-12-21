import { fail, redirect } from '@sveltejs/kit';
import { loadCatalog } from '$lib/server/catalog';
import { getStockSuggestions, type StockMatch } from '$lib/server/domain/stock';
import { getProfile } from '$lib/server/profile';
import { collectRecipeDetails } from '$lib/server/recipe-detail';
import { listStockIngredientIds, saveStockFromInput } from '$lib/server/stock-service';

export const load = () => {
	const catalog = loadCatalog();
	const profile = getProfile();
	const ingredientById = new Map(catalog.ingredients.map((ingredient) => [ingredient.id, ingredient]));
	const stockIds = listStockIngredientIds();
	const stocked = new Set(stockIds);
	const suggestions = getStockSuggestions(catalog, profile, stocked);

	const view = (match: StockMatch) => ({
		id: match.recipe.id,
		title: match.recipe.title,
		description: match.recipe.description,
		mealTypes: match.recipe.mealTypes,
		cuisine: match.recipe.cuisine,
		cookTimeMin: match.recipe.cookTimeMin,
		caloriesPerServing: match.recipe.caloriesPerServing,
		missingIngredients: match.missingIngredientIds.map(
			(id) => ingredientById.get(id)?.name ?? id
		)
	});

	return {
		productsText: catalog.ingredients
			.filter((ingredient) => stocked.has(ingredient.id))
			.map((ingredient) => ingredient.name)
			.sort((a, b) => a.localeCompare(b, 'ru'))
			.join('\n'),
		hasStock: stockIds.length > 0,
		ready: suggestions.ready.map(view),
		almost: suggestions.almost.map(view),
		recipeDetails: collectRecipeDetails(
			[...suggestions.ready, ...suggestions.almost].map((match) => match.recipe.id),
			catalog,
			profile
		)
	};
};

export const actions = {
	default: async ({ request }) => {
		const form = await request.formData();
		const products = String(form.get('products') ?? '');
		const result = saveStockFromInput(products);
		if (!result.ok) return fail(400, { unmatched: result.unmatched, products });
		redirect(303, '/stock');
	}
};
