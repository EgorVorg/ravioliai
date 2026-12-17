import type { Ingredient, Recipe } from '../../domain/types';

export function makeIngredient(id: string, overrides: Partial<Ingredient> = {}): Ingredient {
	return {
		id,
		name: id,
		category: 'other',
		defaultUnit: 'g',
		allergens: [],
		synonyms: [],
		substitutes: [],
		pantry: false,
		...overrides
	};
}

export function makeRecipe(id: string, overrides: Partial<Recipe> = {}): Recipe {
	return {
		id,
		title: id,
		description: '',
		mealTypes: ['lunch'],
		cuisine: 'русская',
		cookTimeMin: 30,
		servings: 2,
		caloriesPerServing: 300,
		steps: ['Приготовить'],
		ingredients: [],
		...overrides
	};
}
