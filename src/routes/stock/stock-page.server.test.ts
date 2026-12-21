import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { loadCatalog } from '$lib/server/catalog';
import { getDb, migrateDb } from '$lib/server/db/index';
import { seedDatabase } from '$lib/server/seed';
import { listStockIngredientIds, replaceStockIngredientIds } from '$lib/server/stock-service';
import { actions, load } from './+page.server';

const previousDatabasePath = process.env.DATABASE_PATH;

function post(products: string): Request {
	const form = new FormData();
	form.set('products', products);
	return new Request('http://localhost/stock', { method: 'POST', body: form });
}

beforeAll(() => {
	process.env.DATABASE_PATH = ':memory:';
	const db = getDb();
	migrateDb(db);
	seedDatabase(db);
});

afterAll(() => {
	if (previousDatabasePath === undefined) delete process.env.DATABASE_PATH;
	else process.env.DATABASE_PATH = previousDatabasePath;
});

beforeEach(() => {
	replaceStockIngredientIds([]);
});

it('saves, deduplicates and clears stock through the action', async () => {
	await expect(
		actions.default({ request: post('Молоко 3,2%\n\nСметана\nМолоко') } as never)
	).rejects.toMatchObject({ status: 303, location: '/stock' });
	expect(new Set(listStockIngredientIds())).toEqual(new Set(['milk', 'sour_cream']));

	await expect(actions.default({ request: post('  \n') } as never)).rejects.toMatchObject({
		status: 303,
		location: '/stock'
	});
	expect(listStockIngredientIds()).toEqual([]);
});

it('returns unmatched names and raw text from the action without changing stock', async () => {
	replaceStockIngredientIds(['milk']);
	const products = 'Молоко\nНеизвестный продукт';
	const result = await actions.default({ request: post(products) } as never);
	expect(result.status).toBe(400);
	expect(result.data.unmatched).toEqual(['Неизвестный продукт']);
	expect(result.data.products.replace(/\r\n/g, '\n')).toBe(products);
	expect(listStockIngredientIds()).toEqual(['milk']);
});

it('loads an empty stock state', async () => {
	const result = await load();
	expect(result.hasStock).toBe(false);
	expect(result.productsText).toBe('');
});

it('loads saved products and maps stock suggestions for the page', async () => {
	const catalog = loadCatalog();
	replaceStockIngredientIds(catalog.ingredients.map((ingredient) => ingredient.id));
	const result = await load();
	expect(result.hasStock).toBe(true);
	expect(result.productsText.split('\n')).toHaveLength(catalog.ingredients.length);
	expect(result.ready.length + result.almost.length).toBeGreaterThan(0);
	const recipe = result.ready[0] ?? result.almost[0];
	expect(recipe).toEqual(
		expect.objectContaining({
			id: expect.any(String),
			title: expect.any(String),
			description: expect.any(String),
			mealTypes: expect.any(Array),
			cuisine: expect.any(String),
			cookTimeMin: expect.any(Number),
			caloriesPerServing: expect.any(Number),
			missingIngredients: expect.any(Array)
		})
	);

	const resultIds = [...new Set([...result.ready, ...result.almost].map((entry) => entry.id))].sort();
	expect(Object.keys(result.recipeDetails).sort()).toEqual(resultIds);
	for (const id of resultIds) {
		expect(result.recipeDetails[id]).toEqual(
			expect.objectContaining({
				id,
				ingredients: expect.any(Array),
				steps: expect.any(Array),
				profileServings: expect.any(Number)
			})
		);
	}
});
