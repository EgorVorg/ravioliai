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
			likedCuisines: ['русская'],
			sex: null,
			age: null,
			heightCm: null,
			weightKg: null,
			activity: null,
			goal: null
		}
	});
});

it('parses body parameters', () => {
	const fd = validForm();
	fd.set('sex', 'male');
	fd.set('age', '30');
	fd.set('heightCm', '180');
	fd.set('weightKg', '80.5');
	fd.set('activity', 'moderate');
	fd.set('goal', 'lose');
	const result = parseProfileForm(fd, catalog);
	expect(result.ok && result.value).toMatchObject({
		sex: 'male',
		age: 30,
		heightCm: 180,
		weightKg: 80.5,
		activity: 'moderate',
		goal: 'lose'
	});
});

it('requires body parameters when parsing the onboarding form', () => {
	expect(parseProfileForm(validForm(), catalog, { requireCalorieProfile: true }).ok).toBe(false);
});

it('rejects invalid body parameters', () => {
	for (const [field, value] of [
		['sex', 'other'],
		['age', '17'],
		['heightCm', '119'],
		['weightKg', '251'],
		['activity', 'unknown'],
		['goal', 'unknown']
	]) {
		const fd = validForm();
		fd.set(field, value);
		expect(parseProfileForm(fd, catalog).ok).toBe(false);
	}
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
