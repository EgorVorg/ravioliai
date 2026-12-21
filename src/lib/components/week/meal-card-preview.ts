export const INGREDIENT_PREVIEW_LIMIT = 8;

export function previewIngredients(names: readonly string[]): {
	visible: string[];
	hiddenCount: number;
} {
	return {
		visible: names.slice(0, INGREDIENT_PREVIEW_LIMIT),
		hiddenCount: Math.max(0, names.length - INGREDIENT_PREVIEW_LIMIT)
	};
}
