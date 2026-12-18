import type { Ingredient, ProfileSnapshot, Store } from './types';

const UNIT_TOKENS = new Set(['г', 'гр', 'кг', 'мл', 'л', 'шт', 'уп', 'упак', 'пач', 'бут']);
const MAX_SUBSTITUTES = 3;

export function normalizeStoreProductName(raw: string): string {
	const tokens = raw
		.normalize('NFKC')
		.toLocaleLowerCase('ru-RU')
		.replace(/ё/g, 'е')
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim()
		.split(/\s+/)
		.filter((token) => token.length > 0 && !/\d/.test(token) && !UNIT_TOKENS.has(token));
	return tokens.sort().join(' ');
}

export function parseStoreProductNames(input: string): string[] {
	return input
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter((line) => line.length > 0);
}

export function matchIngredientId(
	productName: string,
	ingredients: readonly Ingredient[]
): string | null {
	const normalized = normalizeStoreProductName(productName);
	if (!normalized) return null;
	for (const ingredient of ingredients) {
		for (const name of [ingredient.name, ...ingredient.synonyms]) {
			if (normalizeStoreProductName(name) === normalized) return ingredient.id;
		}
	}
	return null;
}

export function resolveStoreSelection(stores: readonly Store[], rawId: string | null): string {
	if (!rawId) return '';
	return stores.some((store) => store.id === rawId) ? rawId : '';
}

export function storeHasIngredient(store: Store, ingredientId: string): boolean {
	return store.products.some((product) => product.ingredientId === ingredientId);
}

export function suggestedSubstitutes(
	ingredientId: string,
	ingredients: readonly Ingredient[],
	profile: Pick<ProfileSnapshot, 'allergens' | 'dislikedIngredientIds'>,
	isAvailable: (candidate: Ingredient) => boolean = () => true
): Ingredient[] {
	const ingredientById = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]));
	const source = ingredientById.get(ingredientId);
	if (!source) return [];

	const allowed = (candidate: Ingredient) =>
		candidate.id !== ingredientId &&
		!candidate.pantry &&
		!candidate.allergens.some((allergen) => profile.allergens.includes(allergen)) &&
		!profile.dislikedIngredientIds.includes(candidate.id) &&
		isAvailable(candidate);

	const seen = new Set<string>();
	const explicit: Ingredient[] = [];
	for (const substituteId of source.substitutes) {
		if (seen.has(substituteId)) continue;
		seen.add(substituteId);
		const candidate = ingredientById.get(substituteId);
		if (candidate && allowed(candidate)) explicit.push(candidate);
	}
	if (explicit.length > 0) return explicit.slice(0, MAX_SUBSTITUTES);

	return ingredients
		.filter(
			(candidate) => candidate.category === source.category && allowed(candidate)
		)
		.sort((a, b) => a.name.localeCompare(b.name, 'ru'))
		.slice(0, MAX_SUBSTITUTES);
}
