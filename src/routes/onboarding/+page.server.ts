import { fail, redirect } from '@sveltejs/kit';
import {
	ACTIVITY_DESCRIPTIONS,
	ACTIVITY_LABELS,
	ALLERGEN_LABELS,
	CALORIE_GOAL_LABELS,
	DIET_LABELS,
	MEAL_LABELS,
	SEX_LABELS
} from '$lib/domain/labels';
import {
	ACTIVITY_LEVELS,
	ALLERGENS,
	CALORIE_GOALS,
	DIETS,
	MEALS,
	SEXES
} from '$lib/domain/types';
import { loadCatalog } from '$lib/server/catalog';
import { mergeOnboardingProfile } from '$lib/server/onboarding';
import {
	getOnboardingCompletedAt,
	getProfile,
	saveProfile,
	setOnboardingCompletedAt
} from '$lib/server/profile';
import { parseProfileForm } from '$lib/server/profile-input';

export const load = () => {
	const profile = getProfile();
	const catalog = loadCatalog();
	return {
		profile,
		onboardingCompleted: getOnboardingCompletedAt() !== null,
		cuisines: [...new Set(catalog.recipes.map((recipe) => recipe.cuisine))].sort((a, b) =>
			a.localeCompare(b, 'ru')
		),
		meals: MEALS.map((code) => ({ code, label: MEAL_LABELS[code] })),
		allergens: ALLERGENS.map((code) => ({ code, label: ALLERGEN_LABELS[code] })),
		diets: DIETS.map((code) => ({ code, label: DIET_LABELS[code] })),
		sexes: SEXES.map((code) => ({ code, label: SEX_LABELS[code] })),
		goals: CALORIE_GOALS.map((code) => ({ code, label: CALORIE_GOAL_LABELS[code] })),
		activities: ACTIVITY_LEVELS.map((code) => ({
			code,
			label: ACTIVITY_LABELS[code],
			description: ACTIVITY_DESCRIPTIONS[code]
		}))
	};
};

export const actions = {
	default: async ({ request }) => {
		const catalog = loadCatalog();
		const current = getProfile();
		const parsed = parseProfileForm(await request.formData(), catalog, {
			requireCalorieProfile: true
		});
		if (!parsed.ok) return fail(400, { errors: parsed.errors });
		saveProfile(mergeOnboardingProfile(current, parsed.value));
		setOnboardingCompletedAt(new Date());
		redirect(303, '/');
	}
};
