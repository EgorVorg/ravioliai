import { it, expect } from 'vitest';
import type { Catalog } from '../domain/types';
import { makeIngredient, makeRecipe } from './domain/fixtures';
import { parseProfileForm } from './profile-input';

const catalog: Catalog = {
	ingredients: [makeIngredient('tomato', { category: 'vegetables' })],
	recipes: [makeRecipe('salad', { cuisine: 'русская' })]
};

function validForm(): FormData {
	const fd = new FormData();
	fd.set('servings', '4');
	fd.append('meals', 'breakfast');
	fd.append('meals', 'lunch');
	fd.set('diet', 'vegetarian');
	fd.set('maxCookTimeMin', '');
	fd.append('allergens', 'milk');
	fd.append('likedIngredientIds', 'tomato');
	fd.append('likedCuisines', 'русская');
	return fd;
}

it('parses a valid form', () => {
	const result = parseProfileForm(validForm(), catalog);
	expect(result).toEqual({
		ok: true,
		value: {
			servings: 4,
			meals: ['breakfast', 'lunch'],
			diet: 'vegetarian',
			maxCookTimeMin: null,
			allergens: ['milk'],
			likedIngredientIds: ['tomato'],
			dislikedIngredientIds: [],
			likedCuisines: ['русская']
		}
	});
});

it('rejects empty meals', () => {
	const fd = validForm();
	fd.delete('meals');
	expect(parseProfileForm(fd, catalog).ok).toBe(false);
});

it('rejects unknown ingredients', () => {
	const fd = validForm();
	fd.append('likedIngredientIds', 'ghost');
	expect(parseProfileForm(fd, catalog).ok).toBe(false);
});

it('rejects a liked and disliked ingredient at the same time', () => {
	const fd = validForm();
	fd.append('dislikedIngredientIds', 'tomato');
	expect(parseProfileForm(fd, catalog).ok).toBe(false);
});

it('rejects out-of-range servings', () => {
	const fd = validForm();
	fd.set('servings', '0');
	expect(parseProfileForm(fd, catalog).ok).toBe(false);
});

it('treats an empty max cook time as null', () => {
	const result = parseProfileForm(validForm(), catalog);
	expect(result.ok && result.value.maxCookTimeMin).toBe(null);
});

it('rejects a non-numeric max cook time', () => {
	const fd = validForm();
	fd.set('maxCookTimeMin', 'abc');
	expect(parseProfileForm(fd, catalog).ok).toBe(false);
});
