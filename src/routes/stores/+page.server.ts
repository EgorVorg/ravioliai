import { fail, redirect } from '@sveltejs/kit';
import { parseStoreProductNames } from '$lib/domain/store-assortment';
import { loadCatalog } from '$lib/server/catalog';
import {
	addStoreProducts,
	createStore,
	deleteStore,
	getStore,
	listStores,
	saveStoreProductLinks
} from '$lib/server/store-service';

export const load = () => {
	const ingredients = loadCatalog()
		.ingredients.map(({ id, name }) => ({ id, name }))
		.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
	return { stores: listStores(), ingredients };
};

export const actions = {
	create: async ({ request }) => {
		const form = await request.formData();
		const result = createStore(
			String(form.get('name') ?? ''),
			parseStoreProductNames(String(form.get('products') ?? ''))
		);
		if (!result.ok) return fail(400, { error: result.error });
		redirect(303, '/stores');
	},
	addProducts: async ({ request }) => {
		const form = await request.formData();
		const storeId = String(form.get('storeId') ?? '');
		const result = addStoreProducts(
			storeId,
			parseStoreProductNames(String(form.get('products') ?? ''))
		);
		if (!result.ok) return fail(400, { error: result.error });
		redirect(303, '/stores');
	},
	saveLinks: async ({ request }) => {
		const form = await request.formData();
		const storeId = String(form.get('storeId') ?? '');
		const store = getStore(storeId);
		if (!store) return fail(400, { error: 'Магазин не найден.' });

		const links: Record<string, string | null> = {};
		for (const product of store.products) {
			const raw = form.get(`ingredientId:${product.id}`);
			if (raw === null) continue;
			const value = String(raw);
			links[product.id] = value === '' ? null : value;
		}
		const result = saveStoreProductLinks(storeId, links);
		if (!result.ok) return fail(400, { error: result.error });
		redirect(303, '/stores');
	},
	deleteStore: async ({ request }) => {
		const form = await request.formData();
		const result = deleteStore(String(form.get('storeId') ?? ''));
		if (!result.ok) return fail(400, { error: result.error });
		redirect(303, '/stores');
	}
};
