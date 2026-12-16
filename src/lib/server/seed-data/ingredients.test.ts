import { it, expect } from 'vitest';
import { ALLERGENS, INGREDIENT_CATEGORIES, UNITS, type Ingredient } from '../../domain/types';
import { seedIngredients } from './ingredients';

const byId = new Map(seedIngredients.map((i) => [i.id, i]));

function ingredient(id: string): Ingredient {
	const found = byId.get(id);
	if (!found) throw new Error(`В seed-каталоге нет ингредиента «${id}»`);
	return found;
}

it('has unique ids, names and resolvable substitutes', () => {
	const ids = seedIngredients.map((i) => i.id);
	expect(new Set(ids).size).toBe(ids.length);
	expect(new Set(seedIngredients.map((i) => i.name)).size).toBe(seedIngredients.length);
	expect(seedIngredients.length).toBeGreaterThanOrEqual(40);
	const known = new Set(ids);
	for (const i of seedIngredients) {
		expect(i.allergens.every((a) => typeof a === 'string')).toBe(true);
		for (const s of i.substitutes) expect(known.has(s)).toBe(true);
	}
});

it('marks basic pantry staples', () => {
	const pantry = seedIngredients.filter((i) => i.pantry).map((i) => i.id);
	expect(pantry).toEqual(expect.arrayContaining(['salt', 'pepper', 'water', 'oil']));
});

it('uses known categories, units and allergen codes, with latin ids and russian names', () => {
	for (const i of seedIngredients) {
		expect(INGREDIENT_CATEGORIES, i.id).toContain(i.category);
		expect(UNITS, i.id).toContain(i.defaultUnit);
		for (const allergen of i.allergens) expect(ALLERGENS, i.id).toContain(allergen);
		expect(i.id, i.id).toMatch(/^[a-z][a-z0-9_]*$/);
		expect(i.name, i.id).toMatch(/[А-Яа-яЁё]/);
		expect(i.synonyms.every((s) => s.trim().length > 0), i.id).toBe(true);
	}
});

it('covers every required category', () => {
	const required: Ingredient['category'][] = [
		'vegetables',
		'fruits',
		'meat',
		'fish',
		'seafood',
		'dairy',
		'eggs',
		'grains',
		'legumes',
		'nuts',
		'spices'
	];
	for (const category of required) {
		expect(
			seedIngredients.some((i) => i.category === category),
			category
		).toBe(true);
	}
});

it('fills synonyms for the main ingredients', () => {
	const main = [
		'potato',
		'carrot',
		'onion',
		'garlic',
		'tomato',
		'cucumber',
		'chicken_breast',
		'beef',
		'egg',
		'milk',
		'butter',
		'sour_cream',
		'cottage_cheese',
		'cheese',
		'flour',
		'rice',
		'buckwheat',
		'pasta',
		'apple',
		'lemon',
		'honey',
		'sugar',
		'salt',
		'pepper',
		'oil'
	];
	for (const id of main) {
		expect(ingredient(id).synonyms.length, id).toBeGreaterThan(0);
	}
});

it('has at least 8 substitute links and never points an ingredient to itself', () => {
	let links = 0;
	for (const i of seedIngredients) {
		expect(i.substitutes, i.id).not.toContain(i.id);
		expect(new Set(i.substitutes).size, i.id).toBe(i.substitutes.length);
		links += i.substitutes.length;
	}
	expect(links).toBeGreaterThanOrEqual(8);
});

it('derives allergens from composition', () => {
	expect(ingredient('milk').allergens).toContain('milk');
	expect(ingredient('butter').allergens).toContain('milk');
	expect(ingredient('sour_cream').allergens).toContain('milk');
	expect(ingredient('egg').allergens).toContain('eggs');
	expect(ingredient('flour').allergens).toContain('gluten');
	expect(ingredient('bread').allergens).toContain('gluten');
	expect(ingredient('pasta').allergens).toContain('gluten');
	expect(ingredient('salmon').allergens).toContain('fish');
	expect(ingredient('shrimp').allergens).toContain('seafood');
	expect(ingredient('mussels').allergens).toEqual(expect.arrayContaining(['seafood', 'molluscs']));
	expect(ingredient('walnut').allergens).toContain('tree_nuts');
	expect(ingredient('peanuts').allergens).toContain('peanuts');
	expect(ingredient('soy_sauce').allergens).toEqual(expect.arrayContaining(['soy', 'gluten']));
	expect(ingredient('tofu').allergens).toContain('soy');
	expect(ingredient('sesame').allergens).toContain('sesame');
	expect(ingredient('mustard').allergens).toContain('mustard');
	expect(ingredient('celery').allergens).toContain('celery');
	expect(ingredient('honey').allergens).toEqual([]);

	for (const i of seedIngredients) {
		if (i.category === 'dairy') expect(i.allergens, i.id).toContain('milk');
		if (i.category === 'eggs') expect(i.allergens, i.id).toContain('eggs');
		if (i.category === 'fish') expect(i.allergens, i.id).toContain('fish');
		if (i.category === 'seafood') expect(i.allergens, i.id).toContain('seafood');
	}
});

it('does not tag simple plant staples with allergens', () => {
	for (const id of [
		'potato',
		'carrot',
		'tomato',
		'rice',
		'buckwheat',
		'chickpeas',
		'lentils',
		'apple',
		'sugar',
		'olive_oil'
	]) {
		expect(ingredient(id).allergens, id).toEqual([]);
	}
});
