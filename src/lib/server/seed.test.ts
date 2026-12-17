import { it, expect } from 'vitest';
import { createDb, migrateDb } from './db/index';
import { seedDatabase } from './seed';
import { seedCatalog } from './seed-data/catalog';
import { ingredients, recipes } from './db/schema';

it('seeds the catalog idempotently', () => {
	const db = createDb(':memory:');
	migrateDb(db);

	seedDatabase(db);
	expect(db.select().from(recipes).all()).toHaveLength(seedCatalog.recipes.length);
	expect(db.select().from(recipes).all().every((r) => r.caloriesPerServing > 0)).toBe(true);
	expect(db.select().from(ingredients).all()).toHaveLength(seedCatalog.ingredients.length);

	seedDatabase(db);
	expect(db.select().from(recipes).all()).toHaveLength(seedCatalog.recipes.length);
	expect(db.select().from(ingredients).all()).toHaveLength(seedCatalog.ingredients.length);
});
