import { fail } from '@sveltejs/kit';
import { loadCatalog } from '$lib/server/catalog';
import { getProfile, saveProfile } from '$lib/server/profile';
import { parseProfileForm } from '$lib/server/profile-input';
import { ALLERGEN_LABELS, DIET_LABELS, MEAL_LABELS } from '$lib/domain/labels';
import { ALLERGENS, DIETS, MEALS } from '$lib/domain/types';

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
		diets: DIETS.map((code) => ({ code, label: DIET_LABELS[code] }))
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
