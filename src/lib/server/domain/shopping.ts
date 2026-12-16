import type {
	Catalog,
	PlanSlot,
	ProfileSnapshot,
	ShoppingItem,
	Unit
} from '../../domain/types';
import { INGREDIENT_CATEGORIES } from '../../domain/types';

export function computeShoppingList(
	slots: PlanSlot[],
	catalog: Catalog,
	profile: ProfileSnapshot
): ShoppingItem[] {
	const ingredientById = new Map(catalog.ingredients.map((i) => [i.id, i]));
	const recipeById = new Map(catalog.recipes.map((r) => [r.id, r]));
	const totals = new Map<string, { amount: number; unit: Unit }>();

	for (const slot of slots) {
		const recipe = recipeById.get(slot.recipeId);
		if (!recipe) continue;
		const factor = profile.servings / recipe.servings;
		for (const line of recipe.ingredients) {
			if (line.amount === null) continue;
			const ingredient = ingredientById.get(line.ingredientId);
			if (!ingredient || ingredient.pantry) continue;
			const previous = totals.get(ingredient.id);
			totals.set(ingredient.id, {
				amount: (previous?.amount ?? 0) + line.amount * factor,
				unit: ingredient.defaultUnit
			});
		}
	}

	const categoryIndex = new Map(INGREDIENT_CATEGORIES.map((category, index) => [category, index]));
	return [...totals.entries()]
		.map(([ingredientId, total]) => {
			const ingredient = ingredientById.get(ingredientId)!;
			return {
				ingredientId,
				name: ingredient.name,
				category: ingredient.category,
				amount: Math.round(total.amount * 100) / 100,
				unit: total.unit
			};
		})
		.sort(
			(a, b) =>
				categoryIndex.get(a.category)! - categoryIndex.get(b.category)! ||
				a.name.localeCompare(b.name, 'ru')
		);
}

function formatNumber(value: number, decimals: number): string {
	const rounded = Math.round(value * 10 ** decimals) / 10 ** decimals;
	let text = rounded.toFixed(decimals);
	if (decimals > 0) text = text.replace(/0+$/, '').replace(/\.$/, '');
	return text.replace('.', ',');
}

export function formatAmount(amount: number, unit: Unit): string {
	if (unit === 'pcs') return `${formatNumber(amount, 2)} шт.`;
	if (amount >= 1000) {
		return `${formatNumber(amount / 1000, 2)} ${unit === 'g' ? 'кг' : 'л'}`;
	}
	return `${formatNumber(amount, 0)} ${unit === 'g' ? 'г' : 'мл'}`;
}
