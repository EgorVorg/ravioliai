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
		cuisineCount: 2,
		targetCalories: null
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
		cuisineCount: 0,
		targetCalories: null
	});
});

it('includes the target calories in the summary', () => {
	const slots = Array.from({ length: 7 }, () => ({
		caloriesPerServing: 300,
		cookTimeMin: 20,
		cuisine: 'русская'
	}));
	expect(summarizePlan(slots, 1, 2000).targetCalories).toBe(2000);
	expect(summarizePlan(slots, 1).targetCalories).toBeNull();
});
