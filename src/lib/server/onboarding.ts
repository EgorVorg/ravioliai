import type { ProfileSnapshot } from '../domain/types';

export function needsOnboarding(completedAt: Date | null, pathname: string): boolean {
	return completedAt === null && !pathname.startsWith('/onboarding');
}

export function mergeOnboardingProfile(
	current: ProfileSnapshot,
	parsed: ProfileSnapshot
): ProfileSnapshot {
	return {
		...parsed,
		maxCookTimeMin: current.maxCookTimeMin,
		likedIngredientIds: current.likedIngredientIds,
		dislikedIngredientIds: current.dislikedIngredientIds
	};
}
