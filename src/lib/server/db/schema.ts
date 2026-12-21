import { integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type {
	ActivityLevel,
	Allergen,
	CalorieGoal,
	Diet,
	IngredientCategory,
	Meal,
	PlanStatus,
	ProfileSnapshot,
	Sex,
	Unit
} from '../../domain/types';
import {
	ACTIVITY_LEVELS,
	CALORIE_GOALS,
	DIETS,
	INGREDIENT_CATEGORIES,
	MEALS,
	PLAN_STATUSES,
	SEXES,
	UNITS
} from '../../domain/types';

export const profile = sqliteTable('profile', {
	id: integer('id').primaryKey(),
	servings: integer('servings').notNull(),
	meals: text('meals', { mode: 'json' }).$type<Meal[]>().notNull(),
	diet: text('diet', { enum: DIETS }).$type<Diet>().notNull(),
	maxCookTimeMin: integer('max_cook_time_min'),
	allergens: text('allergens', { mode: 'json' }).$type<Allergen[]>().notNull(),
	likedIngredientIds: text('liked_ingredient_ids', { mode: 'json' }).$type<string[]>().notNull(),
	dislikedIngredientIds: text('disliked_ingredient_ids', { mode: 'json' })
		.$type<string[]>()
		.notNull(),
	likedCuisines: text('liked_cuisines', { mode: 'json' }).$type<string[]>().notNull(),
	sex: text('sex', { enum: SEXES }).$type<Sex>(),
	age: integer('age'),
	heightCm: integer('height_cm'),
	weightKg: real('weight_kg'),
	activity: text('activity', { enum: ACTIVITY_LEVELS }).$type<ActivityLevel>(),
	goal: text('goal', { enum: CALORIE_GOALS }).$type<CalorieGoal>(),
	onboardingCompletedAt: integer('onboarding_completed_at', { mode: 'timestamp_ms' }),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
});

export const ingredients = sqliteTable('ingredients', {
	id: text('id').primaryKey(),
	name: text('name').notNull().unique(),
	category: text('category', { enum: INGREDIENT_CATEGORIES })
		.$type<IngredientCategory>()
		.notNull(),
	defaultUnit: text('default_unit', { enum: UNITS }).$type<Unit>().notNull(),
	allergens: text('allergens', { mode: 'json' }).$type<Allergen[]>().notNull(),
	synonyms: text('synonyms', { mode: 'json' }).$type<string[]>().notNull(),
	substitutes: text('substitutes', { mode: 'json' }).$type<string[]>().notNull(),
	pantry: integer('pantry', { mode: 'boolean' }).notNull()
});

export const recipes = sqliteTable('recipes', {
	id: text('id').primaryKey(),
	title: text('title').notNull().unique(),
	description: text('description').notNull(),
	mealTypes: text('meal_types', { mode: 'json' }).$type<Meal[]>().notNull(),
	cuisine: text('cuisine').notNull(),
	cookTimeMin: integer('cook_time_min').notNull(),
	servings: integer('servings').notNull(),
	caloriesPerServing: integer('calories_per_serving').notNull().default(0),
	steps: text('steps', { mode: 'json' }).$type<string[]>().notNull()
});

export const recipeIngredients = sqliteTable(
	'recipe_ingredients',
	{
		recipeId: text('recipe_id')
			.notNull()
			.references(() => recipes.id, { onDelete: 'cascade' }),
		ingredientId: text('ingredient_id')
			.notNull()
			.references(() => ingredients.id),
		amount: real('amount'),
		unit: text('unit', { enum: UNITS }).$type<Unit>().notNull(),
		note: text('note')
	},
	(t) => [primaryKey({ columns: [t.recipeId, t.ingredientId] })]
);

export const plans = sqliteTable('plans', {
	weekStart: text('week_start').primaryKey(),
	status: text('status', { enum: PLAN_STATUSES }).$type<PlanStatus>().notNull(),
	seed: integer('seed'),
	profileSnapshot: text('profile_snapshot', { mode: 'json' }).$type<ProfileSnapshot>(),
	readyAt: integer('ready_at', { mode: 'timestamp_ms' }),
	pendingAttemptId: text('pending_attempt_id'),
	pendingSeed: integer('pending_seed'),
	pendingSnapshot: text('pending_snapshot', { mode: 'json' }).$type<ProfileSnapshot>(),
	pendingRequestedAt: integer('pending_requested_at', { mode: 'timestamp_ms' }),
	lastError: text('last_error'),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
});

export const stockItems = sqliteTable('stock_items', {
	ingredientId: text('ingredient_id')
		.primaryKey()
		.references(() => ingredients.id, { onDelete: 'cascade' })
});

export const planSlots = sqliteTable(
	'plan_slots',
	{
		planId: text('plan_id')
			.notNull()
			.references(() => plans.weekStart, { onDelete: 'cascade' }),
		dayIndex: integer('day_index').notNull(),
		meal: text('meal', { enum: MEALS }).$type<Meal>().notNull(),
		recipeId: text('recipe_id')
			.notNull()
			.references(() => recipes.id)
	},
	(t) => [primaryKey({ columns: [t.planId, t.dayIndex, t.meal] })]
);

export const stores = sqliteTable('stores', {
	id: text('id').primaryKey(),
	name: text('name').notNull()
});

export const storeProducts = sqliteTable('store_products', {
	id: text('id').primaryKey(),
	storeId: text('store_id')
		.notNull()
		.references(() => stores.id, { onDelete: 'cascade' }),
	name: text('name').notNull(),
	normalizedName: text('normalized_name').notNull(),
	ingredientId: text('ingredient_id').references(() => ingredients.id, { onDelete: 'set null' })
});
