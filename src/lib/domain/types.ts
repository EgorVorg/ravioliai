export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type Meal = (typeof MEALS)[number];

export const ALLERGENS = [
	'milk',
	'eggs',
	'fish',
	'seafood',
	'tree_nuts',
	'peanuts',
	'gluten',
	'soy',
	'sesame',
	'mustard',
	'celery',
	'lupin',
	'molluscs',
	'sulphites'
] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const UNITS = ['g', 'ml', 'pcs'] as const;
export type Unit = (typeof UNITS)[number];

export const INGREDIENT_CATEGORIES = [
	'vegetables',
	'fruits',
	'meat',
	'fish',
	'seafood',
	'dairy',
	'eggs',
	'honey',
	'grains',
	'legumes',
	'nuts',
	'spices',
	'other'
] as const;
export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

export const DIETS = ['none', 'vegetarian', 'vegan'] as const;
export type Diet = (typeof DIETS)[number];

export const SEXES = ['male', 'female'] as const;
export type Sex = (typeof SEXES)[number];

export const CALORIE_GOALS = ['lose', 'maintain', 'gain'] as const;
export type CalorieGoal = (typeof CALORIE_GOALS)[number];

export const ACTIVITY_LEVELS = [
	'sedentary',
	'light',
	'moderate',
	'high',
	'very_high'
] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];

export const PLAN_STATUSES = ['queued', 'generating', 'ready', 'failed'] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

export interface ProfileSnapshot {
	servings: number;
	meals: Meal[];
	diet: Diet;
	maxCookTimeMin: number | null;
	allergens: Allergen[];
	likedIngredientIds: string[];
	dislikedIngredientIds: string[];
	likedCuisines: string[];
	sex?: Sex | null;
	age?: number | null;
	heightCm?: number | null;
	weightKg?: number | null;
	activity?: ActivityLevel | null;
	goal?: CalorieGoal | null;
}

export interface Ingredient {
	id: string;
	name: string;
	category: IngredientCategory;
	defaultUnit: Unit;
	allergens: Allergen[];
	synonyms: string[];
	substitutes: string[];
	pantry: boolean;
}

export interface RecipeIngredient {
	ingredientId: string;
	amount: number | null;
	unit: Unit;
	note?: string;
}

export interface Recipe {
	id: string;
	title: string;
	description: string;
	mealTypes: Meal[];
	cuisine: string;
	cookTimeMin: number;
	servings: number;
	caloriesPerServing: number;
	steps: string[];
	ingredients: RecipeIngredient[];
}

export interface Catalog {
	ingredients: Ingredient[];
	recipes: Recipe[];
}

export interface PlanSlot {
	dayIndex: number;
	meal: Meal;
	recipeId: string;
}

export type PlanResult =
	{ ok: true; slots: PlanSlot[] } | { ok: false; error: string; missing: Meal[] };

export interface ShoppingItem {
	ingredientId: string;
	name: string;
	category: IngredientCategory;
	amount: number;
	unit: Unit;
}

export interface PlanStatusView {
	status: PlanStatus;
	active: boolean;
	generating: boolean;
	lastError: string | null;
}

export interface PlanSlotView {
	dayIndex: number;
	meal: Meal;
	recipeId: string;
	title: string;
	cookTimeMin: number;
	servings: number;
	caloriesPerServing: number;
	cuisine: string;
}

export interface PlanSummary {
	averageCaloriesPerDay: number;
	dishCount: number;
	averageCookTimeMin: number;
	cuisineCount: number;
	targetCalories: number | null;
}

export interface ReplacementCandidate {
	id: string;
	title: string;
	cookTimeMin: number;
	cuisine: string;
	caloriesPerServing: number;
}

export interface RecipeDetailIngredient {
	name: string;
	amountText: string;
}

export interface RecipeDetailView {
	id: string;
	title: string;
	description: string;
	mealTypes: Meal[];
	cuisine: string;
	cookTimeMin: number;
	servings: number;
	profileServings: number;
	caloriesPerServing: number;
	steps: string[];
	ingredients: RecipeDetailIngredient[];
}

export interface StoreProduct {
	id: string;
	storeId: string;
	name: string;
	normalizedName: string;
	ingredientId: string | null;
}

export interface Store {
	id: string;
	name: string;
	products: StoreProduct[];
}
