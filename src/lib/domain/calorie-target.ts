import type { ActivityLevel, CalorieGoal, ProfileSnapshot, Sex } from './types';
import { ACTIVITY_LEVELS, CALORIE_GOALS, SEXES } from './types';

const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
	sedentary: 1.2,
	light: 1.375,
	moderate: 1.55,
	high: 1.725,
	very_high: 1.9
};

const GOAL_FACTORS: Record<CalorieGoal, number> = {
	lose: 0.8,
	maintain: 1,
	gain: 1.1
};

const MIN_CALORIES: Record<Sex, number> = {
	male: 1500,
	female: 1200
};

export interface CalorieTarget {
	targetCalories: number;
	clamped: boolean;
}

export function calculateCalorieTarget(
	profile: Pick<ProfileSnapshot, 'sex' | 'age' | 'heightCm' | 'weightKg' | 'activity' | 'goal'>
): CalorieTarget | null {
	const { sex, age, heightCm, weightKg, activity, goal } = profile;
	if (!sex || !SEXES.includes(sex)) return null;
	if (typeof age !== 'number' || !Number.isInteger(age) || age < 18 || age > 100) return null;
	if (typeof heightCm !== 'number' || !Number.isInteger(heightCm) || heightCm < 120 || heightCm > 230) {
		return null;
	}
	if (typeof weightKg !== 'number' || !Number.isFinite(weightKg) || weightKg < 35 || weightKg > 250) {
		return null;
	}
	if (!activity || !ACTIVITY_LEVELS.includes(activity)) return null;
	if (!goal || !CALORIE_GOALS.includes(goal)) return null;

	const sexConstant = sex === 'male' ? 5 : -161;
	const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + sexConstant;
	const raw = bmr * ACTIVITY_FACTORS[activity] * GOAL_FACTORS[goal];
	const rounded = Math.round(raw / 10) * 10;
	const floor = MIN_CALORIES[sex];

	return {
		targetCalories: Math.max(rounded, floor),
		clamped: raw < floor
	};
}

export function calorieTolerance(targetCalories: number): number {
	return Math.max(150, targetCalories / 10);
}

export function isCalorieTargetMissed(averageCaloriesPerDay: number, targetCalories: number): boolean {
	return Math.abs(averageCaloriesPerDay - targetCalories) > calorieTolerance(targetCalories);
}
