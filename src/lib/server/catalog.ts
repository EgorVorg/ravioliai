import type { Catalog, Ingredient, Recipe } from '../domain/types';
import type { Db } from './db/index';
import { getDb } from './db/index';
import {
	ingredients as ingredientsTable,
	recipeIngredients,
	recipes as recipesTable
} from './db/schema';

export function loadCatalog(db: Db = getDb()): Catalog {
	const ingredients: Ingredient[] = db.select().from(ingredientsTable).all();
	const recipes: Recipe[] = db
		.select()
		.from(recipesTable)
		.all()
		.map((recipe) => ({ ...recipe, ingredients: [] }));

	const recipeById = new Map(recipes.map((recipe) => [recipe.id, recipe]));
	for (const line of db.select().from(recipeIngredients).all()) {
		const recipe = recipeById.get(line.recipeId);
		if (!recipe) continue;
		recipe.ingredients.push({
			ingredientId: line.ingredientId,
			amount: line.amount,
			unit: line.unit,
			...(line.note ? { note: line.note } : {})
		});
	}

	return { ingredients, recipes };
}
