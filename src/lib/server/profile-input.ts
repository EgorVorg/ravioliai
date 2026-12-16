import type {
	Allergen,
	Catalog,
	Diet,
	Meal,
	ProfileSnapshot
} from '../domain/types';
import { ALLERGENS, DIETS, MEALS } from '../domain/types';

function list(formData: FormData, key: string): string[] {
	return [...new Set(formData.getAll(key).map(String))];
}

function isIntegerString(value: string): boolean {
	return /^\d+$/.test(value.trim());
}

export function parseProfileForm(
	formData: FormData,
	catalog: Catalog
): { ok: true; value: ProfileSnapshot } | { ok: false; errors: string[] } {
	const errors: string[] = [];

	const meals = list(formData, 'meals');
	if (meals.length === 0) errors.push('Выберите хотя бы один приём пищи.');
	else if (meals.some((m) => !MEALS.includes(m as Meal))) errors.push('Неизвестный приём пищи.');

	const diet = String(formData.get('diet') ?? '');
	if (!DIETS.includes(diet as Diet)) errors.push('Неизвестный тип диеты.');

	const servingsRaw = String(formData.get('servings') ?? '').trim();
	const servings = Number(servingsRaw);
	if (!isIntegerString(servingsRaw) || servings < 1 || servings > 12) {
		errors.push('Порции: целое число от 1 до 12.');
	}

	const maxRaw = String(formData.get('maxCookTimeMin') ?? '').trim();
	let maxCookTimeMin: number | null = null;
	if (maxRaw !== '') {
		const value = Number(maxRaw);
		if (!isIntegerString(maxRaw) || value < 5 || value > 600) {
			errors.push('Максимальное время готовки: целое число от 5 до 600 минут.');
		} else {
			maxCookTimeMin = value;
		}
	}

	const allergens = list(formData, 'allergens');
	if (allergens.some((a) => !ALLERGENS.includes(a as Allergen))) {
		errors.push('Неизвестный аллерген.');
	}

	const ingredientIds = new Set(catalog.ingredients.map((i) => i.id));
	const likedIngredientIds = list(formData, 'likedIngredientIds');
	const dislikedIngredientIds = list(formData, 'dislikedIngredientIds');
	for (const id of [...likedIngredientIds, ...dislikedIngredientIds]) {
		if (!ingredientIds.has(id)) errors.push(`Неизвестный ингредиент: ${id}.`);
	}
	if (likedIngredientIds.some((id) => dislikedIngredientIds.includes(id))) {
		errors.push('Ингредиент не может быть одновременно любимым и нелюбимым.');
	}

	const likedCuisines = list(formData, 'likedCuisines');
	const cuisines = new Set(catalog.recipes.map((r) => r.cuisine));
	for (const cuisine of likedCuisines) {
		if (!cuisines.has(cuisine)) errors.push(`Неизвестная кухня: ${cuisine}.`);
	}

	if (errors.length) return { ok: false, errors };

	return {
		ok: true,
		value: {
			servings,
			meals: meals as Meal[],
			diet: diet as Diet,
			maxCookTimeMin,
			allergens: allergens as Allergen[],
			likedIngredientIds,
			dislikedIngredientIds,
			likedCuisines
		}
	};
}
