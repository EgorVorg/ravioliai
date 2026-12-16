import { eq } from 'drizzle-orm';
import type { Catalog } from '../domain/types';
import { validateCatalog } from './domain/catalog';
import { seedCatalog } from './seed-data/catalog';
import {
	ingredients as ingredientsTable,
	recipeIngredients,
	recipes as recipesTable
} from './db/schema';
import type { Db } from './db/index';

export function seedDatabase(db: Db, catalog: Catalog = seedCatalog): void {
	const problems = validateCatalog(catalog);
	if (problems.length) {
		throw new Error(`Каталог не прошёл проверку:\n${problems.join('\n')}`);
	}

	db.transaction((tx) => {
		for (const ingredient of catalog.ingredients) {
			tx.insert(ingredientsTable)
				.values(ingredient)
				.onConflictDoUpdate({ target: ingredientsTable.id, set: ingredient })
				.run();
		}

		for (const recipe of catalog.recipes) {
			const { ingredients, ...fields } = recipe;
			tx.insert(recipesTable)
				.values(fields)
				.onConflictDoUpdate({ target: recipesTable.id, set: fields })
				.run();
			tx.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, recipe.id)).run();
			if (ingredients.length) {
				tx.insert(recipeIngredients)
					.values(
						ingredients.map((line) => ({
							recipeId: recipe.id,
							ingredientId: line.ingredientId,
							amount: line.amount,
							unit: line.unit,
							note: line.note ?? null
						}))
					)
					.run();
			}
		}
	});
}
