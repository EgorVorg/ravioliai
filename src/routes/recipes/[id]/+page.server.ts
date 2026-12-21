import { error } from '@sveltejs/kit';
import { loadCatalog } from '$lib/server/catalog';
import { getProfile } from '$lib/server/profile';
import { getRecipeDetail } from '$lib/server/recipe-detail';

export const load = ({ params }) => {
	const catalog = loadCatalog();
	const profile = getProfile();
	const recipe = getRecipeDetail(params.id, catalog, profile);
	if (!recipe) error(404, 'Рецепт не найден');

	return {
		recipe,
		servings: recipe.profileServings
	};
};
