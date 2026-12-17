import type { Catalog, Ingredient, Recipe } from '../../domain/types';

function ingredientLabel(ingredient: Ingredient): string {
	return `Ингредиент «${ingredient.name}» (id: ${ingredient.id})`;
}

function recipeLabel(recipe: Recipe): string {
	return `Рецепт «${recipe.title}» (id: ${recipe.id})`;
}

export function validateCatalog(catalog: Catalog): string[] {
	const issues: string[] = [];

	const ingredientIds = new Set<string>();
	const ingredientNames = new Set<string>();
	for (const ingredient of catalog.ingredients) {
		const label = ingredientLabel(ingredient);
		if (ingredientIds.has(ingredient.id)) {
			issues.push(`${label}: идентификатор уже используется другим ингредиентом.`);
		}
		ingredientIds.add(ingredient.id);
		if (ingredientNames.has(ingredient.name)) {
			issues.push(`${label}: название уже используется другим ингредиентом.`);
		}
		ingredientNames.add(ingredient.name);
	}

	for (const ingredient of catalog.ingredients) {
		for (const substituteId of ingredient.substitutes) {
			if (!ingredientIds.has(substituteId)) {
				issues.push(
					`${ingredientLabel(ingredient)}: заменитель «${substituteId}» не найден в каталоге.`
				);
			}
		}
	}

	const ingredientsById = new Map<string, Ingredient>();
	for (const ingredient of catalog.ingredients) {
		if (!ingredientsById.has(ingredient.id)) {
			ingredientsById.set(ingredient.id, ingredient);
		}
	}

	const recipeIds = new Set<string>();
	const recipeTitles = new Set<string>();
	for (const recipe of catalog.recipes) {
		const label = recipeLabel(recipe);
		if (recipeIds.has(recipe.id)) {
			issues.push(`${label}: идентификатор уже используется другим рецептом.`);
		}
		recipeIds.add(recipe.id);
		if (recipeTitles.has(recipe.title)) {
			issues.push(`${label}: название уже используется другим рецептом.`);
		}
		recipeTitles.add(recipe.title);

		if (recipe.mealTypes.length === 0) {
			issues.push(`${label}: не указан ни один приём пищи.`);
		}
		if (recipe.steps.length === 0) {
			issues.push(`${label}: нет шагов приготовления.`);
		} else {
			recipe.steps.forEach((step, index) => {
				if (step.trim().length === 0) {
					issues.push(`${label}: шаг ${index + 1} пустой.`);
				}
			});
		}
		if (!(recipe.servings >= 1)) {
			issues.push(`${label}: число порций должно быть не меньше 1.`);
		}
		if (!(recipe.cookTimeMin >= 1)) {
			issues.push(`${label}: время приготовления должно быть не меньше 1 минуты.`);
		}
		if (!Number.isInteger(recipe.caloriesPerServing) || recipe.caloriesPerServing < 1) {
			issues.push(`${label}: калорийность на порцию должна быть целым числом не меньше 1.`);
		}

		for (const item of recipe.ingredients) {
			const ingredient = ingredientsById.get(item.ingredientId);
			if (!ingredient) {
				issues.push(`${label}: ингредиент «${item.ingredientId}» не найден в каталоге.`);
			}
			if (item.amount !== null && !(item.amount > 0)) {
				issues.push(
					`${label}: для ингредиента «${item.ingredientId}» количество должно быть больше 0 или не указано.`
				);
			}
			if (ingredient && item.unit !== ingredient.defaultUnit) {
				issues.push(
					`${label}: для ингредиента «${item.ingredientId}» единица измерения «${item.unit}» не совпадает с единицей по умолчанию «${ingredient.defaultUnit}».`
				);
			}
		}
	}

	return issues;
}
