import { it, expect } from 'vitest';
import { summarizePlan } from './summary';

it('averages calories over the week and rounds to tens', () => {
	const slots = Array.from({ length: 7 }, (_, i) => ({
		caloriesPerServing: 333,
		cookTimeMin: 30,
		cuisine: i % 2 === 0 ? 'русская' : 'итальянская'
	}));
	expect(summarizePlan(slots, 1)).toEqual({
		averageCaloriesPerDay: 330,
		dishCount: 7,
		averageCookTimeMin: 30,
		cuisineCount: 2
	});
});

it('multiplies by the plan servings', () => {
	const slots = Array.from({ length: 7 }, () => ({
		caloriesPerServing: 400,
		cookTimeMin: 15,
		cuisine: 'русская'
	}));
	expect(summarizePlan(slots, 2).averageCaloriesPerDay).toBe(800);
});

it('returns zeros for an empty plan', () => {
	expect(summarizePlan([], 2)).toEqual({
		averageCaloriesPerDay: 0,
		dishCount: 0,
		averageCookTimeMin: 0,
		cuisineCount: 0
	});
});
