import { expect, it } from 'vitest';
import type { ProfileSnapshot } from '../domain/types';
import { DEFAULT_PROFILE } from './profile';
import { mergeOnboardingProfile, needsOnboarding } from './onboarding';

it('guards the app until onboarding is complete', () => {
	expect(needsOnboarding(null, '/')).toBe(true);
	expect(needsOnboarding(null, '/recipes')).toBe(true);
	expect(needsOnboarding(null, '/onboarding')).toBe(false);
	expect(needsOnboarding(new Date(), '/')).toBe(false);
});

it('preserves detailed preferences while applying onboarding answers', () => {
	const current: ProfileSnapshot = {
		...DEFAULT_PROFILE,
		maxCookTimeMin: 30,
		likedIngredientIds: ['tomato'],
		dislikedIngredientIds: ['onion']
	};
	const parsed: ProfileSnapshot = {
		...DEFAULT_PROFILE,
		sex: 'female',
		age: 30,
		heightCm: 165,
		weightKg: 65,
		activity: 'moderate',
		goal: 'lose',
		meals: ['breakfast'],
		servings: 1,
		likedIngredientIds: [],
		dislikedIngredientIds: []
	};
	const merged = mergeOnboardingProfile(current, parsed);
	expect(merged).toMatchObject({
		sex: 'female',
		age: 30,
		heightCm: 165,
		weightKg: 65,
		activity: 'moderate',
		goal: 'lose',
		meals: ['breakfast'],
		servings: 1,
		maxCookTimeMin: 30,
		likedIngredientIds: ['tomato'],
		dislikedIngredientIds: ['onion']
	});
});
