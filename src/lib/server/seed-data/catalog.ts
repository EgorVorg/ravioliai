import type { Catalog } from '../../domain/types';
import { seedIngredients } from './ingredients';
import { seedRecipes } from './recipes';

export const seedCatalog: Catalog = {
	ingredients: seedIngredients,
	recipes: seedRecipes
};
