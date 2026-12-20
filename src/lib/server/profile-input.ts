import type {
	ActivityLevel,
	Allergen,
	CalorieGoal,
	Catalog,
	Diet,
	Meal,
	ProfileSnapshot,
	Sex
} from '../domain/types';
import {
	ACTIVITY_LEVELS,
	ALLERGENS,
	CALORIE_GOALS,
	DIETS,
	MEALS,
	SEXES
} from '../domain/types';

export interface ParseProfileOptions {
	requireCalorieProfile?: boolean;
}

function list(formData: FormData, key: string): string[] {
	return [...new Set(formData.getAll(key).map(String))];
}

function isIntegerString(value: string): boolean {
	return /^\d+$/.test(value.trim());
}

function optionalInteger(
	formData: FormData,
	key: string,
	min: number,
	max: number,
	error: string,
	errors: string[]
): number | null {
	const raw = String(formData.get(key) ?? '').trim();
	if (raw === '') return null;
	if (!isIntegerString(raw)) {
		errors.push(error);
		return null;
	}
	const value = Number(raw);
	if (value < min || value > max) {
		errors.push(error);
		return null;
	}
	return value;
}

function optionalWeight(formData: FormData, errors: string[]): number | null {
	const raw = String(formData.get('weightKg') ?? '').trim();
	if (raw === '') return null;
	const value = Number(raw);
	if (!Number.isFinite(value) || value < 35 || value > 250) {
		errors.push('Вес: число от 35 до 250 кг.');
		return null;
	}
	return value;
}

function optionalEnum<T extends string>(
	formData: FormData,
	key: string,
	values: readonly T[],
	error: string,
	errors: string[]
): T | null {
	const raw = String(formData.get(key) ?? '').trim();
	if (raw === '') return null;
	if (!values.includes(raw as T)) {
		errors.push(error);
		return null;
	}
	return raw as T;
}

export function parseProfileForm(
	formData: FormData,
	catalog: Catalog,
	options: ParseProfileOptions = {}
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

	const sex = optionalEnum<Sex>(formData, 'sex', SEXES, 'Неизвестный пол.', errors);
	const age = optionalInteger(formData, 'age', 18, 100, 'Возраст: целое число от 18 до 100 лет.', errors);
	const heightCm = optionalInteger(
		formData,
		'heightCm',
		120,
		230,
		'Рост: целое число от 120 до 230 см.',
		errors
	);
	const weightKg = optionalWeight(formData, errors);
	const activity = optionalEnum<ActivityLevel>(
		formData,
		'activity',
		ACTIVITY_LEVELS,
		'Неизвестный уровень активности.',
		errors
	);
	const goal = optionalEnum<CalorieGoal>(formData, 'goal', CALORIE_GOALS, 'Неизвестная цель.', errors);

	if (
		options.requireCalorieProfile &&
		[sex, age, heightCm, weightKg, activity, goal].some((value) => value === null)
	) {
		errors.push('Заполните пол, возраст, рост, вес, активность и цель.');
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
			likedCuisines,
			sex,
			age,
			heightCm,
			weightKg,
			activity,
			goal
		}
	};
}
