import type { Allergen, Diet, IngredientCategory, Meal } from './types';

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
