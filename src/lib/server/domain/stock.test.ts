import { expect, it } from 'vitest';
import type { ProfileSnapshot } from '../../domain/types';
import { DEFAULT_PROFILE } from '../profile';
import { makeIngredient, makeRecipe } from './fixtures';
import { getStockSuggestions, resolveStockInput } from './stock';

function profile(overrides: Partial<ProfileSnapshot> = {}): ProfileSnapshot {
	return { ...DEFAULT_PROFILE, meals: ['breakfast'], ...overrides };
}

const line = (ingredientId: string, amount: number | null = 100) => ({
	ingredientId,
	amount,
	unit: 'g' as const
});

it('resolves names and synonyms, deduplicates and reports unknown lines', () => {
	const ingredients = [
		makeIngredient('milk', { name: 'Молоко' }),
		makeIngredient('chicken', { name: 'Куриная грудка', synonyms: ['куриное филе'] })
	];
	expect(resolveStockInput('Молоко 3,2%\n\nКуриное филе\nНечто\nмолоко', ingredients)).toEqual({
		ingredientIds: ['milk', 'chicken'],
		unmatched: ['Нечто']
	});
});

it('splits ready and almost-ready recipes, ignoring pantry and optional ingredients', () => {
	const ingredients = [
		makeIngredient('base'),
		makeIngredient('salt', { pantry: true }),
		makeIngredient('spice'),
		makeIngredient('one'),
		makeIngredient('two'),
		makeIngredient('three')
	];
	const recipes = [
		makeRecipe('ready', {
			mealTypes: ['dinner'],
			ingredients: [line('base'), line('salt'), line('spice', null)]
		}),
		makeRecipe('one', { ingredients: [line('base'), line('one')] }),
		makeRecipe('two', { ingredients: [line('base'), line('one'), line('two')] }),
		makeRecipe('three', {
			ingredients: [line('base'), line('one'), line('two'), line('three')]
		})
	];
	const result = getStockSuggestions(
		{ ingredients, recipes },
		profile({ meals: ['breakfast'] }),
		new Set(['base'])
	);
	expect(result.ready.map((match) => match.recipe.id)).toEqual(['ready']);
	expect(result.almost.map((match) => match.recipe.id)).toEqual(['one', 'two']);
	expect(result.almost[0].missingIngredientIds).toEqual(['one']);
	expect(result.almost[1].missingIngredientIds).toEqual(['one', 'two']);
});

it('applies profile restrictions but does not filter by selected meals', () => {
	const ingredients = [
		makeIngredient('base'),
		makeIngredient('milk', { allergens: ['milk'] }),
		makeIngredient('onion'),
		makeIngredient('beef', { category: 'meat' })
	];
	const recipes = [
		makeRecipe('allergen', { ingredients: [line('base'), line('milk')] }),
		makeRecipe('disliked', { ingredients: [line('base'), line('onion')] }),
		makeRecipe('meat', { ingredients: [line('base'), line('beef')] }),
		makeRecipe('slow', { cookTimeMin: 60, ingredients: [line('base')] })
	];
	const result = getStockSuggestions(
		{ ingredients, recipes },
		profile({
			allergens: ['milk'],
			dislikedIngredientIds: ['onion'],
			diet: 'vegetarian',
			maxCookTimeMin: 30
		}),
		new Set(['base'])
	);
	expect([...result.ready, ...result.almost]).toEqual([]);
});

it('orders almost matches by missing count, then preference, then title', () => {
	const ingredients = [makeIngredient('base'), makeIngredient('one'), makeIngredient('two')];
	const recipes = [
		makeRecipe('one-plain', {
			cuisine: 'обычная',
			ingredients: [line('base'), line('one')]
		}),
		makeRecipe('one-liked', {
			cuisine: 'любимая',
			ingredients: [line('base'), line('one')]
		}),
		makeRecipe('two-liked', {
			cuisine: 'любимая',
			ingredients: [line('base'), line('one'), line('two')]
		}),
		makeRecipe('two-plain', {
			cuisine: 'обычная',
			ingredients: [line('base'), line('one'), line('two')]
		})
	];
	const result = getStockSuggestions(
		{ ingredients, recipes },
		profile({ likedCuisines: ['любимая'] }),
		new Set(['base'])
	);
	expect(result.almost.map((match) => match.recipe.id)).toEqual([
		'one-liked',
		'one-plain',
		'two-liked',
		'two-plain'
	]);
});

it('breaks equal preference ties by title in both blocks', () => {
	const ingredients = [makeIngredient('base'), makeIngredient('one')];
	const recipes = [
		makeRecipe('ready-z', { cuisine: 'обычная', ingredients: [line('base')] }),
		makeRecipe('ready-a', { cuisine: 'обычная', ingredients: [line('base')] }),
		makeRecipe('one-z', { cuisine: 'обычная', ingredients: [line('base'), line('one')] }),
		makeRecipe('one-a', { cuisine: 'обычная', ingredients: [line('base'), line('one')] })
	];
	const result = getStockSuggestions(
		{ ingredients, recipes },
		profile({ likedCuisines: [] }),
		new Set(['base'])
	);
	expect(result.ready.map((match) => match.recipe.id)).toEqual(['ready-a', 'ready-z']);
	expect(result.almost.map((match) => match.recipe.id)).toEqual(['one-a', 'one-z']);
});

it('orders ready recipes by preference before title', () => {
	const ingredients = [makeIngredient('base')];
	const recipes = [
		makeRecipe('ready-a', { cuisine: 'обычная', ingredients: [line('base')] }),
		makeRecipe('ready-z', { cuisine: 'любимая', ingredients: [line('base')] })
	];
	const result = getStockSuggestions(
		{ ingredients, recipes },
		profile({ likedCuisines: ['любимая'] }),
		new Set(['base'])
	);
	expect(result.ready.map((match) => match.recipe.id)).toEqual(['ready-z', 'ready-a']);
});
