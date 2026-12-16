import type { Recipe } from '../../../domain/types';
import { breakfastRecipes } from './breakfast';
import { lunchRecipes } from './lunch';
import { dinnerRecipes } from './dinner';
import { snackRecipes } from './snacks';

export const seedRecipes: Recipe[] = [
	...breakfastRecipes,
	...lunchRecipes,
	...dinnerRecipes,
	...snackRecipes
];
