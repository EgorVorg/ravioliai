import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Ingredient, Store, StoreProduct } from '../domain/types';
import { matchIngredientId, normalizeStoreProductName } from '../domain/store-assortment';
import { loadCatalog } from './catalog';
import { getDb, type Db } from './db/index';
import { storeProducts, stores } from './db/schema';

export type StoreResult =
	| { ok: true; store: Store }
	| { ok: false; error: string };

const NOT_FOUND = 'Магазин не найден.';
const NO_NAME = 'Введите название магазина.';
const NO_PRODUCTS = 'Введите хотя бы один товар.';
const NO_NEW_PRODUCTS = 'Новых товаров нет.';
const NO_INGREDIENT = 'Ингредиент не найден.';
const NO_PRODUCT = 'Товар не найден.';

function loadProducts(db: Db, storeId: string): StoreProduct[] {
	return db
		.select()
		.from(storeProducts)
		.where(eq(storeProducts.storeId, storeId))
		.all()
		.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

function loadStore(db: Db, storeId: string): Store | null {
	const store = db.select().from(stores).where(eq(stores.id, storeId)).get();
	if (!store) return null;
	return { id: store.id, name: store.name, products: loadProducts(db, storeId) };
}

function prepareProducts(
	products: readonly string[],
	ingredientList: readonly Ingredient[],
	existingNormalized: ReadonlySet<string>
): Array<{ name: string; normalizedName: string; ingredientId: string | null }> {
	const seen = new Set(existingNormalized);
	const prepared: Array<{ name: string; normalizedName: string; ingredientId: string | null }> =
		[];
	for (const raw of products) {
		const name = raw.trim();
		if (!name) continue;
		const normalizedName = normalizeStoreProductName(name);
		if (!normalizedName || seen.has(normalizedName)) continue;
		seen.add(normalizedName);
		prepared.push({
			name,
			normalizedName,
			ingredientId: matchIngredientId(name, ingredientList)
		});
	}
	return prepared;
}

export function listStores(deps: { db?: Db } = {}): Store[] {
	const db = deps.db ?? getDb();
	const storeRows = db.select().from(stores).all();
	return storeRows
		.sort((a, b) => a.name.localeCompare(b.name, 'ru'))
		.map((store) => ({ id: store.id, name: store.name, products: loadProducts(db, store.id) }));
}

export function getStore(id: string, deps: { db?: Db } = {}): Store | null {
	const db = deps.db ?? getDb();
	return loadStore(db, id);
}

export function createStore(
	name: string,
	products: string[],
	deps: { db?: Db } = {}
): StoreResult {
	const db = deps.db ?? getDb();
	const storeName = name.trim();
	if (!storeName) return { ok: false, error: NO_NAME };
	const catalog = loadCatalog(db);
	const prepared = prepareProducts(products, catalog.ingredients, new Set());
	if (prepared.length === 0) return { ok: false, error: NO_PRODUCTS };

	const storeId = randomUUID();
	db.transaction((tx) => {
		tx.insert(stores).values({ id: storeId, name: storeName }).run();
		tx.insert(storeProducts)
			.values(
				prepared.map((product) => ({
					id: randomUUID(),
					storeId,
					name: product.name,
					normalizedName: product.normalizedName,
					ingredientId: product.ingredientId
				}))
			)
			.run();
	});
	return { ok: true, store: loadStore(db, storeId)! };
}

export function addStoreProducts(
	storeId: string,
	products: string[],
	deps: { db?: Db } = {}
): StoreResult {
	const db = deps.db ?? getDb();
	const store = loadStore(db, storeId);
	if (!store) return { ok: false, error: NOT_FOUND };
	const catalog = loadCatalog(db);
	const existing = new Set(store.products.map((product) => product.normalizedName));
	const prepared = prepareProducts(products, catalog.ingredients, existing);
	if (prepared.length === 0) return { ok: false, error: NO_NEW_PRODUCTS };

	db.transaction((tx) => {
		tx.insert(storeProducts)
			.values(
				prepared.map((product) => ({
					id: randomUUID(),
					storeId,
					name: product.name,
					normalizedName: product.normalizedName,
					ingredientId: product.ingredientId
				}))
			)
			.run();
	});
	return { ok: true, store: loadStore(db, storeId)! };
}

export function saveStoreProductLinks(
	storeId: string,
	links: Record<string, string | null>,
	deps: { db?: Db } = {}
): StoreResult {
	const db = deps.db ?? getDb();
	const store = loadStore(db, storeId);
	if (!store) return { ok: false, error: NOT_FOUND };
	const catalog = loadCatalog(db);
	const ingredientIds = new Set(catalog.ingredients.map((ingredient) => ingredient.id));
	const productById = new Map(store.products.map((product) => [product.id, product]));

	for (const [productId, ingredientId] of Object.entries(links)) {
		if (!productById.has(productId)) return { ok: false, error: NO_PRODUCT };
		if (ingredientId !== null && !ingredientIds.has(ingredientId)) {
			return { ok: false, error: NO_INGREDIENT };
		}
	}

	db.transaction((tx) => {
		for (const [productId, ingredientId] of Object.entries(links)) {
			tx.update(storeProducts)
				.set({ ingredientId })
				.where(eq(storeProducts.id, productId))
				.run();
		}
	});
	return { ok: true, store: loadStore(db, storeId)! };
}

export function deleteStore(storeId: string, deps: { db?: Db } = {}): StoreResult {
	const db = deps.db ?? getDb();
	const store = loadStore(db, storeId);
	if (!store) return { ok: false, error: NOT_FOUND };
	db.delete(stores).where(eq(stores.id, storeId)).run();
	return { ok: true, store };
}
