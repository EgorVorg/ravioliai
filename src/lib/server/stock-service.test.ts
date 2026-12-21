import { expect, it } from 'vitest';
import { createDb, migrateDb, type Db } from './db/index';
import { seedDatabase } from './seed';
import {
	listStockIngredientIds,
	replaceStockIngredientIds,
	saveStockFromInput
} from './stock-service';

function seededDb(): Db {
	const db = createDb(':memory:');
	migrateDb(db);
	seedDatabase(db);
	return db;
}

it('saves, replaces and clears the stock list', () => {
	const db = seededDb();
	expect(listStockIngredientIds({ db })).toEqual([]);
	replaceStockIngredientIds(['milk', 'egg'], { db });
	expect(new Set(listStockIngredientIds({ db }))).toEqual(new Set(['milk', 'egg']));
	replaceStockIngredientIds(['sour_cream'], { db });
	expect(new Set(listStockIngredientIds({ db }))).toEqual(new Set(['sour_cream']));
	replaceStockIngredientIds([], { db });
	expect(listStockIngredientIds({ db })).toEqual([]);
});

it('does not change stock when input has unknown products, and deduplicates valid input', () => {
	const db = seededDb();
	replaceStockIngredientIds(['milk'], { db });
	expect(saveStockFromInput('Молоко\nНеведомый продукт', { db })).toEqual({
		ok: false,
		unmatched: ['Неведомый продукт']
	});
	expect(listStockIngredientIds({ db })).toEqual(['milk']);

	const saved = saveStockFromInput('Молоко 3,2%\n\nСметана\nМолоко', { db });
	expect(saved.ok).toBe(true);
	expect(new Set(listStockIngredientIds({ db }))).toEqual(new Set(['milk', 'sour_cream']));
});

it('rejects unknown ingredient ids at the storage boundary', () => {
	const db = seededDb();
	expect(() => replaceStockIngredientIds(['missing'], { db })).toThrow();
});
