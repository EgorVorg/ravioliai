import type { Meal, Recipe } from '../../../domain/types';
import { seedIngredients } from '../ingredients';

const unitById = new Map(seedIngredients.map((i) => [i.id, i.defaultUnit]));

export type IngredientLine = [ingredientId: string, amount: number | null];

export function recipe(
	id: string,
	title: string,
	mealTypes: Meal[],
	cuisine: string,
	cookTimeMin: number,
	servings: number,
	lines: IngredientLine[],
	steps: string[],
	description = ''
): Recipe {
	return {
		id,
		title,
		description,
		mealTypes,
		cuisine,
		cookTimeMin,
		servings,
		steps,
		ingredients: lines.map(([ingredientId, amount]) => {
			const unit = unitById.get(ingredientId);
			if (!unit) throw new Error(`Неизвестный ингредиент: ${ingredientId}`);
			return { ingredientId, amount, unit };
		})
	};
}
