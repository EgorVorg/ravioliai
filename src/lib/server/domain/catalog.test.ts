import { describe, it, expect } from 'vitest';
import { validateCatalog } from './catalog';
import { makeIngredient, makeRecipe } from './fixtures';

function validCatalog() {
	return {
		ingredients: [makeIngredient('tomato', { category: 'vegetables' })],
		recipes: [
			makeRecipe('salad', {
				ingredients: [{ ingredientId: 'tomato', amount: 100, unit: 'g' }]
			})
		]
	};
}

it('accepts a valid catalog', () => {
	expect(validateCatalog(validCatalog())).toEqual([]);
});

it('accepts an empty catalog', () => {
	expect(validateCatalog({ ingredients: [], recipes: [] })).toEqual([]);
});

it('requires positive integer calories per serving', () => {
	const c = validCatalog();
	c.recipes[0]!.caloriesPerServing = 0;
	expect(validateCatalog(c)).not.toEqual([]);
	c.recipes[0]!.caloriesPerServing = 1.5;
	expect(validateCatalog(c)).not.toEqual([]);
	c.recipes[0]!.caloriesPerServing = 300;
	expect(validateCatalog(c)).toEqual([]);
});

it('reports dangling ingredient references', () => {
	const c = validCatalog();
	c.recipes[0]!.ingredients[0]!.ingredientId = 'nope';
	expect(validateCatalog(c).join('\n')).toMatch(/salad.*nope/);
});

it('mentions the recipe title and the unknown ingredient in the message', () => {
	const c = validCatalog();
	c.recipes[0]!.title = 'Салат';
	c.recipes[0]!.ingredients[0]!.ingredientId = 'nope';
	const messages = validateCatalog(c).join('\n');
	expect(messages).toContain('Салат');
	expect(messages).toContain('nope');
});

it('requires the recipe unit to equal the ingredient default unit', () => {
	const c = validCatalog();
	c.recipes[0]!.ingredients[0]!.unit = 'ml' as 'g';
	expect(validateCatalog(c)).not.toEqual([]);
});

it('accepts a unit that matches the ingredient default unit', () => {
	const c = {
		ingredients: [makeIngredient('milk', { defaultUnit: 'ml' })],
		recipes: [
			makeRecipe('porridge', {
				ingredients: [{ ingredientId: 'milk', amount: null, unit: 'ml' }]
			})
		]
	};
	expect(validateCatalog(c)).toEqual([]);
});

it('rejects non-positive amounts but allows null', () => {
	const c = validCatalog();
	c.recipes[0]!.ingredients[0]!.amount = 0;
	expect(validateCatalog(c)).not.toEqual([]);
	c.recipes[0]!.ingredients[0]!.amount = null;
	expect(validateCatalog(c)).toEqual([]);
});

it('rejects negative amounts', () => {
	const c = validCatalog();
	c.recipes[0]!.ingredients[0]!.amount = -5;
	expect(validateCatalog(c)).not.toEqual([]);
});

it('rejects empty steps, empty mealTypes, duplicate titles and unknown substitutes', () => {
	const emptySteps = validCatalog();
	emptySteps.recipes[0]!.steps = [];
	expect(validateCatalog(emptySteps)).not.toEqual([]);
	const noMeals = validCatalog();
	noMeals.recipes[0]!.mealTypes = [];
	expect(validateCatalog(noMeals)).not.toEqual([]);
	const dup = validCatalog();
	dup.recipes.push(makeRecipe('salad2', { title: 'salad' }));
	expect(validateCatalog(dup)).not.toEqual([]);
	const badSub = validCatalog();
	badSub.ingredients[0]!.substitutes = ['ghost'];
	expect(validateCatalog(badSub)).not.toEqual([]);
});

it('rejects blank step strings', () => {
	for (const step of ['', '   ']) {
		const c = validCatalog();
		c.recipes[0]!.steps = ['Нарезать', step];
		expect(validateCatalog(c)).not.toEqual([]);
	}
});

it('requires positive servings and cook time', () => {
	for (const patch of [
		{ servings: 0 },
		{ servings: -1 },
		{ cookTimeMin: 0 },
		{ cookTimeMin: -1 }
	]) {
		const c = validCatalog();
		Object.assign(c.recipes[0]!, patch);
		expect(validateCatalog(c)).not.toEqual([]);
	}
});

it('rejects duplicate recipe ids', () => {
	const c = validCatalog();
	c.recipes.push(makeRecipe('salad', { title: 'Другой салат' }));
	expect(validateCatalog(c)).not.toEqual([]);
});

it('rejects duplicate ingredient ids', () => {
	const c = validCatalog();
	c.ingredients.push(makeIngredient('tomato', { name: 'помидор' }));
	expect(validateCatalog(c)).not.toEqual([]);
});

it('rejects duplicate ingredient names', () => {
	const c = validCatalog();
	c.ingredients.push(makeIngredient('tomato2', { name: 'tomato' }));
	expect(validateCatalog(c)).not.toEqual([]);
});

it('accepts substitutes that exist and reports unknown ones with context', () => {
	const c = validCatalog();
	c.ingredients.push(makeIngredient('cucumber', { category: 'vegetables' }));
	c.ingredients[0]!.substitutes = ['cucumber'];
	expect(validateCatalog(c)).toEqual([]);

	c.ingredients[0]!.substitutes = ['ghost'];
	const messages = validateCatalog(c).join('\n');
	expect(messages).toContain('tomato');
	expect(messages).toContain('ghost');
});

describe('fixtures', () => {
	it('builds an ingredient with the documented defaults', () => {
		expect(makeIngredient('tomato')).toEqual({
			id: 'tomato',
			name: 'tomato',
			category: 'other',
			defaultUnit: 'g',
			allergens: [],
			synonyms: [],
			substitutes: [],
			pantry: false
		});
	});

	it('applies ingredient overrides', () => {
		expect(
			makeIngredient('milk', {
				name: 'Молоко',
				category: 'dairy',
				defaultUnit: 'ml',
				allergens: ['milk'],
				synonyms: ['молочко'],
				substitutes: ['water'],
				pantry: true
			})
		).toEqual({
			id: 'milk',
			name: 'Молоко',
			category: 'dairy',
			defaultUnit: 'ml',
			allergens: ['milk'],
			synonyms: ['молочко'],
			substitutes: ['water'],
			pantry: true
		});
	});

	it('builds a recipe with the documented defaults', () => {
		expect(makeRecipe('salad')).toEqual({
			id: 'salad',
			title: 'salad',
			description: '',
			mealTypes: ['lunch'],
			cuisine: 'русская',
			cookTimeMin: 30,
			servings: 2,
			caloriesPerServing: 300,
			steps: ['Приготовить'],
			ingredients: []
		});
	});

	it('applies recipe overrides', () => {
		expect(
			makeRecipe('salad', {
				title: 'Салат',
				description: 'Свежий салат',
				mealTypes: ['dinner'],
				cuisine: 'итальянская',
				cookTimeMin: 10,
				servings: 4,
				steps: ['Нарезать', 'Смешать'],
				ingredients: [{ ingredientId: 'tomato', amount: 100, unit: 'g' }]
			})
		).toEqual({
			id: 'salad',
			title: 'Салат',
			description: 'Свежий салат',
			mealTypes: ['dinner'],
			cuisine: 'итальянская',
			cookTimeMin: 10,
			servings: 4,
			caloriesPerServing: 300,
			steps: ['Нарезать', 'Смешать'],
			ingredients: [{ ingredientId: 'tomato', amount: 100, unit: 'g' }]
		});
	});

	it('creates fresh arrays for every fixture', () => {
		const ingredient = makeIngredient('tomato');
		ingredient.substitutes.push('cucumber');
		expect(makeIngredient('tomato').substitutes).toEqual([]);

		const recipe = makeRecipe('salad');
		recipe.steps.push('Ещё шаг');
		expect(makeRecipe('salad').steps).toEqual(['Приготовить']);
	});
});
