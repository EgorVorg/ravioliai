import type {
	ActivityLevel,
	Allergen,
	CalorieGoal,
	Diet,
	IngredientCategory,
	Meal,
	Sex
} from './types';

export const MEAL_LABELS: Record<Meal, string> = {
	breakfast: 'Завтрак',
	lunch: 'Обед',
	dinner: 'Ужин',
	snack: 'Перекус'
};

export const ALLERGEN_LABELS: Record<Allergen, string> = {
	milk: 'Молоко',
	eggs: 'Яйца',
	fish: 'Рыба',
	seafood: 'Морепродукты',
	tree_nuts: 'Орехи',
	peanuts: 'Арахис',
	gluten: 'Глютен',
	soy: 'Соя',
	sesame: 'Кунжут',
	mustard: 'Горчица',
	celery: 'Сельдерей',
	lupin: 'Люпин',
	molluscs: 'Моллюски',
	sulphites: 'Сульфиты'
};

export const CATEGORY_LABELS: Record<IngredientCategory, string> = {
	vegetables: 'Овощи',
	fruits: 'Фрукты',
	meat: 'Мясо',
	fish: 'Рыба',
	seafood: 'Морепродукты',
	dairy: 'Молочные продукты',
	eggs: 'Яйца',
	honey: 'Мёд',
	grains: 'Крупы',
	legumes: 'Бобовые',
	nuts: 'Орехи',
	spices: 'Специи',
	other: 'Прочее'
};

export const DIET_LABELS: Record<Diet, string> = {
	none: 'Без ограничений',
	vegetarian: 'Вегетарианская',
	vegan: 'Веганская'
};

export const SEX_LABELS: Record<Sex, string> = {
	male: 'Мужской',
	female: 'Женский'
};

export const CALORIE_GOAL_LABELS: Record<CalorieGoal, string> = {
	lose: 'Похудеть',
	maintain: 'Держать вес',
	gain: 'Набрать вес'
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
	sedentary: 'Сидячая',
	light: 'Лёгкая',
	moderate: 'Средняя',
	high: 'Высокая',
	very_high: 'Очень высокая'
};

export const ACTIVITY_DESCRIPTIONS: Record<ActivityLevel, string> = {
	sedentary: 'Сидячий образ жизни, почти без тренировок',
	light: '1–3 тренировки в неделю',
	moderate: '3–5 тренировок в неделю',
	high: '6–7 тренировок в неделю',
	very_high: 'Тяжёлый труд или две тренировки в день'
};
