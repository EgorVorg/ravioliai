import { fail } from '@sveltejs/kit';
import { loadCatalog } from '$lib/server/catalog';
import { getProfile, saveProfile } from '$lib/server/profile';
import { parseProfileForm } from '$lib/server/profile-input';
import {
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

export const load = () => {
	const catalog = loadCatalog();
	return {
		profile: getProfile(),
		ingredients: catalog.ingredients
			.map((i) => ({ id: i.id, name: i.name }))
			.sort((a, b) => a.name.localeCompare(b.name, 'ru')),
		cuisines: [...new Set(catalog.recipes.map((r) => r.cuisine))].sort((a, b) =>
			a.localeCompare(b, 'ru')
		),
		meals: MEALS.map((code) => ({ code, label: MEAL_LABELS[code] })),
		allergens: ALLERGENS.map((code) => ({ code, label: ALLERGEN_LABELS[code] })),
		diets: DIETS.map((code) => ({ code, label: DIET_LABELS[code] })),
		sexes: SEXES.map((code) => ({ code, label: SEX_LABELS[code] })),
		goals: CALORIE_GOALS.map((code) => ({ code, label: CALORIE_GOAL_LABELS[code] })),
		activities: ACTIVITY_LEVELS.map((code) => ({ code, label: ACTIVITY_LABELS[code] }))
	};
};

export const actions = {
	default: async ({ request }) => {
		const catalog = loadCatalog();
		const parsed = parseProfileForm(await request.formData(), catalog);
		if (!parsed.ok) return fail(400, { errors: parsed.errors });
		saveProfile(parsed.value);
		return { saved: true as const };
	}
};
