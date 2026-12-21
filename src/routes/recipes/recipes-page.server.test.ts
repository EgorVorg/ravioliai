import { afterAll, beforeAll, expect, it } from 'vitest';
import { getDb, migrateDb } from '$lib/server/db/index';
import { seedDatabase } from '$lib/server/seed';
import { load } from './+page.server';

const previousDatabasePath = process.env.DATABASE_PATH;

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

it('preloads details for every recipe in the catalog', async () => {
	const data = await load();
	expect(Object.keys(data.recipeDetails)).toHaveLength(data.recipes.length);
	const first = data.recipeDetails[data.recipes[0].id];
	expect(first).toEqual(
		expect.objectContaining({
			id: data.recipes[0].id,
			ingredients: expect.any(Array),
			steps: expect.any(Array),
			profileServings: expect.any(Number)
		})
	);
});
