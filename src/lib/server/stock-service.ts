import { loadCatalog } from './catalog';
import { getDb, type Db } from './db/index';
import { stockItems } from './db/schema';
import { resolveStockInput } from './domain/stock';

export type StockSaveResult =
	| { ok: true; ingredientIds: string[] }
	| { ok: false; unmatched: string[] };

export function listStockIngredientIds(deps: { db?: Db } = {}): string[] {
	const db = deps.db ?? getDb();
	return db
		.select({ ingredientId: stockItems.ingredientId })
		.from(stockItems)
		.all()
		.map((row) => row.ingredientId);
}

export function replaceStockIngredientIds(
	ingredientIds: readonly string[],
	deps: { db?: Db } = {}
): void {
	const db = deps.db ?? getDb();
	const unique = [...new Set(ingredientIds)];
	if (unique.length > 0) {
		const known = new Set(loadCatalog(db).ingredients.map((ingredient) => ingredient.id));
		for (const id of unique) {
			if (!known.has(id)) throw new Error(`Неизвестный ингредиент: ${id}.`);
		}
	}

	db.transaction((tx) => {
		tx.delete(stockItems).run();
		if (unique.length > 0) {
			tx.insert(stockItems)
				.values(unique.map((ingredientId) => ({ ingredientId })))
				.run();
		}
	});
}

export function saveStockFromInput(
	input: string,
	deps: { db?: Db } = {}
): StockSaveResult {
	const db = deps.db ?? getDb();
	const catalog = loadCatalog(db);
	const resolved = resolveStockInput(input, catalog.ingredients);
	if (resolved.unmatched.length > 0) return { ok: false, unmatched: resolved.unmatched };
	replaceStockIngredientIds(resolved.ingredientIds, { db });
	return { ok: true, ingredientIds: resolved.ingredientIds };
}
