import { expect, it } from 'vitest';
import { createDb, migrateDb, type Db } from './db/index';
import { storeProducts } from './db/schema';
import { seedDatabase } from './seed';
import {
	addStoreProducts,
	createStore,
	deleteStore,
	getStore,
	listStores,
	saveStoreProductLinks
} from './store-service';

function seededDb(): Db {
	const db = createDb(':memory:');
	migrateDb(db);
	seedDatabase(db);
	return db;
}

it('creates a store and matches products automatically', () => {
	const db = seededDb();
	const result = createStore('Пятёрочка', ['Молоко 3,2% 1 л', 'Куриное филе', 'Неведомый товар'], {
		db
	});
	expect(result.ok).toBe(true);
	if (!result.ok) return;
	expect(result.store.products.find((p) => p.name === 'Молоко 3,2% 1 л')?.ingredientId).toBe('milk');
	expect(result.store.products.find((p) => p.name === 'Куриное филе')?.ingredientId).toBe(
		'chicken_breast'
	);
	expect(result.store.products.find((p) => p.name === 'Неведомый товар')?.ingredientId).toBeNull();
});

it('rejects an empty store name or empty assortment', () => {
	const db = seededDb();
	expect(createStore('   ', ['Молоко'], { db })).toEqual({
		ok: false,
		error: 'Введите название магазина.'
	});
	expect(createStore('Магазин', ['   ', ''], { db })).toEqual({
		ok: false,
		error: 'Введите хотя бы один товар.'
	});
});

it('adds new products and skips duplicates by normalized name', () => {
	const db = seededDb();
	const created = createStore('Магазин', ['Молоко 3,2%'], { db });
	if (!created.ok) throw new Error(created.error);
	const updated = addStoreProducts(created.store.id, ['Молоко 2,5%', 'Сметана'], { db });
	expect(updated.ok).toBe(true);
	if (!updated.ok) return;
	expect(updated.store.products).toHaveLength(2);
	expect(updated.store.products.find((p) => p.name === 'Сметана')?.ingredientId).toBe(
		'sour_cream'
	);
});

it('links and unlinks a product manually and rejects an unknown ingredient', () => {
	const db = seededDb();
	const created = createStore('Магазин', ['Неведомый товар'], { db });
	if (!created.ok) throw new Error(created.error);
	const product = created.store.products[0]!;
	const linked = saveStoreProductLinks(created.store.id, { [product.id]: 'milk' }, { db });
	expect(linked.ok).toBe(true);
	if (linked.ok) {
		expect(linked.store.products.find((p) => p.id === product.id)?.ingredientId).toBe('milk');
	}
	const cleared = saveStoreProductLinks(created.store.id, { [product.id]: null }, { db });
	expect(cleared.ok).toBe(true);
	if (cleared.ok) {
		expect(cleared.store.products.find((p) => p.id === product.id)?.ingredientId).toBeNull();
	}
	expect(saveStoreProductLinks(created.store.id, { [product.id]: 'missing' }, { db })).toEqual({
		ok: false,
		error: 'Ингредиент не найден.'
	});
});

it('deletes a store with its products', () => {
	const db = seededDb();
	const created = createStore('Магазин', ['Молоко'], { db });
	if (!created.ok) throw new Error(created.error);
	expect(deleteStore(created.store.id, { db }).ok).toBe(true);
	expect(getStore(created.store.id, { db })).toBeNull();
	expect(listStores({ db })).toEqual([]);
	expect(db.select().from(storeProducts).all()).toEqual([]);
});

it('rejects missing stores, duplicate-only additions, and unknown products', () => {
	const db = seededDb();
	expect(addStoreProducts('missing', ['Молоко'], { db })).toEqual({
		ok: false,
		error: 'Магазин не найден.'
	});
	expect(saveStoreProductLinks('missing', {}, { db })).toEqual({
		ok: false,
		error: 'Магазин не найден.'
	});
	expect(deleteStore('missing', { db })).toEqual({
		ok: false,
		error: 'Магазин не найден.'
	});

	const created = createStore('Магазин', ['Молоко'], { db });
	if (!created.ok) throw new Error(created.error);
	expect(addStoreProducts(created.store.id, ['Молоко 2,5%'], { db })).toEqual({
		ok: false,
		error: 'Новых товаров нет.'
	});
	expect(saveStoreProductLinks(created.store.id, { 'missing-product': 'milk' }, { db })).toEqual({
		ok: false,
		error: 'Товар не найден.'
	});
});
