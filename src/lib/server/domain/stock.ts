import type { Catalog, Ingredient, ProfileSnapshot, Recipe } from '../../domain/types';
import { matchIngredientId, parseStoreProductNames } from '../../domain/store-assortment';
import { recipeMatchesProfile, recipePreferenceScore } from './planner';

export interface StockInputResolution {
	ingredientIds: string[];
	unmatched: string[];
}

export function resolveStockInput(
	input: string,
	ingredients: readonly Ingredient[]
): StockInputResolution {
	const ingredientIds = new Set<string>();
	const unmatched = new Set<string>();
	for (const line of parseStoreProductNames(input)) {
		const ingredientId = matchIngredientId(line, ingredients);
		if (ingredientId) ingredientIds.add(ingredientId);
		else unmatched.add(line);
	}
	return { ingredientIds: [...ingredientIds], unmatched: [...unmatched] };
}

export interface StockMatch {
	recipe: Recipe;
	missingIngredientIds: string[];
}

export interface StockSuggestions {
	ready: StockMatch[];
	almost: StockMatch[];
}

export function getStockSuggestions(
	catalog: Catalog,
	profile: ProfileSnapshot,
	stockedIngredientIds: ReadonlySet<string>
): StockSuggestions {
	const ingredientsById = new Map(catalog.ingredients.map((ingredient) => [ingredient.id, ingredient]));
	const ready: StockMatch[] = [];
	const almost: StockMatch[] = [];

	for (const recipe of catalog.recipes) {
		if (!recipeMatchesProfile(recipe, ingredientsById, profile)) continue;

		const missing = new Set<string>();
		for (const line of recipe.ingredients) {
			if (line.amount === null) continue;
			const ingredient = ingredientsById.get(line.ingredientId);
			if (!ingredient || ingredient.pantry) continue;
			if (!stockedIngredientIds.has(ingredient.id)) missing.add(ingredient.id);
		}

		const missingIngredientIds = [...missing];
		if (missingIngredientIds.length === 0) ready.push({ recipe, missingIngredientIds });
		else if (missingIngredientIds.length <= 2) almost.push({ recipe, missingIngredientIds });
	}

	ready.sort(
		(a, b) =>
			recipePreferenceScore(b.recipe, profile) - recipePreferenceScore(a.recipe, profile) ||
			a.recipe.title.localeCompare(b.recipe.title, 'ru')
	);
	almost.sort(
		(a, b) =>
			a.missingIngredientIds.length - b.missingIngredientIds.length ||
			recipePreferenceScore(b.recipe, profile) - recipePreferenceScore(a.recipe, profile) ||
			a.recipe.title.localeCompare(b.recipe.title, 'ru')
	);
	return { ready, almost };
}
