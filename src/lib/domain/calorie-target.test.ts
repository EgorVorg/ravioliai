import { expect, it } from 'vitest';
import type { ProfileSnapshot } from './types';
import {
	calculateCalorieTarget,
	calorieTolerance,
	isCalorieTargetMissed
} from './calorie-target';

type Body = Pick<ProfileSnapshot, 'sex' | 'age' | 'heightCm' | 'weightKg' | 'activity' | 'goal'>;

function body(overrides: Partial<Body> = {}): Body {
	return {
		sex: 'male',
		age: 30,
		heightCm: 180,
		weightKg: 80,
		activity: 'moderate',
		goal: 'maintain',
		...overrides
	};
}

it('calculates the daily target from sex, age, height, weight, activity and goal', () => {
	expect(calculateCalorieTarget(body({ goal: 'lose' }))?.targetCalories).toBe(2210);
	expect(
		calculateCalorieTarget(
			body({ sex: 'female', age: 30, heightCm: 165, weightKg: 65, goal: 'lose' })
		)?.targetCalories
	).toBe(1700);
	expect(calculateCalorieTarget(body())?.targetCalories).toBe(2760);
	expect(calculateCalorieTarget(body({ goal: 'gain' }))?.targetCalories).toBe(3030);
});

it('lifts the target to the safe floor and marks it clamped', () => {
	expect(
		calculateCalorieTarget(
			body({
				sex: 'female',
				age: 60,
				heightCm: 150,
				weightKg: 45,
				activity: 'sedentary',
				goal: 'lose'
			})
		)
	).toEqual({ targetCalories: 1200, clamped: true });
});

it('returns null for missing or invalid parameters', () => {
	expect(calculateCalorieTarget(body({ sex: null }))).toBeNull();
	expect(calculateCalorieTarget(body({ age: 17 }))).toBeNull();
	expect(calculateCalorieTarget(body({ heightCm: 119 }))).toBeNull();
	expect(calculateCalorieTarget(body({ weightKg: null }))).toBeNull();
});

it('computes the target corridor and miss flag', () => {
	expect(calorieTolerance(2200)).toBe(220);
	expect(calorieTolerance(1200)).toBe(150);
	expect(isCalorieTargetMissed(2300, 2200)).toBe(false);
	expect(isCalorieTargetMissed(2450, 2200)).toBe(true);
});
