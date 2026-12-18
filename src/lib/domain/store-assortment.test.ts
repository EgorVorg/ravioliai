import { expect, it } from 'vitest';
import { seedCatalog } from '../server/seed-data/catalog';
import type { Ingredient, ProfileSnapshot, Store } from './types';
import {
	matchIngredientId,
	normalizeStoreProductName,
	parseStoreProductNames,
	resolveStoreSelection,
	storeHasIngredient,
	suggestedSubstitutes
} from './store-assortment';

function ingredient(
	id: string,
	name: string,
	category: Ingredient['category'],
	allergens: Ingredient['allergens'] = [],
	substitutes: string[] = [],
	pantry = false
): Ingredient {
	return {
		id,
		name,
		category,
		defaultUnit: 'g',
		allergens,
		synonyms: [],
		substitutes,
		pantry
	};
}

const noAllergens: Pick<ProfileSnapshot, 'allergens' | 'dislikedIngredientIds'> = {
	allergens: [],
	dislikedIngredientIds: []
};

const ids = (list: Ingredient[]) => list.map((item) => item.id);

it('normalizes product names for matching', () => {
	expect(normalizeStoreProductName('Молоко 3,2% 1 л')).toBe('молоко');
	expect(normalizeStoreProductName('  Свёкла, 1 кг ')).toBe('свекла');
	expect(normalizeStoreProductName('Филе куриное 500 г')).toBe('куриное филе');
});

it('parses a pasted product list', () => {
	expect(parseStoreProductNames('  Молоко  \r\n\r\n Сметана\n')).toEqual(['Молоко', 'Сметана']);
});

it('matches products by ingredient name and synonyms', () => {
	expect(matchIngredientId('Молоко 3,2% 1 л', seedCatalog.ingredients)).toBe('milk');
	expect(matchIngredientId('Куриное филе', seedCatalog.ingredients)).toBe('chicken_breast');
	expect(matchIngredientId('Свёкла', seedCatalog.ingredients)).toBe('beetroot');
	expect(matchIngredientId('Товар без аналога', seedCatalog.ingredients)).toBeNull();
});

it('detects whether a store has an ingredient', () => {
	const store: Store = {
		id: 's1',
		name: 'Магазин',
		products: [
			{
				id: 'p1',
				storeId: 's1',
				name: 'Молоко 3,2%',
				normalizedName: 'молоко',
				ingredientId: 'milk'
			},
			{
				id: 'p2',
				storeId: 's1',
				name: 'Нечто',
				normalizedName: 'нечто',
				ingredientId: null
			}
		]
	};
	expect(storeHasIngredient(store, 'milk')).toBe(true);
	expect(storeHasIngredient(store, 'egg')).toBe(false);
});

it('resolves a selected store id or falls back to no selection', () => {
	const store: Store = { id: 's1', name: 'Магазин', products: [] };
	expect(resolveStoreSelection([store], 's1')).toBe('s1');
	expect(resolveStoreSelection([store], 'deleted')).toBe('');
	expect(resolveStoreSelection([], 's1')).toBe('');
});

it('suggests allowed substitutes and falls back to the same category', () => {
	const ingredients = [
		ingredient('carrot', 'Морковь', 'vegetables', [], ['potato']),
		ingredient('potato', 'Картофель', 'vegetables'),
		ingredient('tomato', 'Помидор', 'vegetables'),
		ingredient('onion', 'Лук', 'vegetables'),
		ingredient('peanut', 'Арахис', 'nuts', ['peanuts']),
		ingredient('sauce', 'Соус', 'other', [], ['peanut', 'tomato'])
	];

	expect(ids(suggestedSubstitutes('carrot', ingredients, noAllergens))).toEqual(['potato']);
	expect(
		ids(
			suggestedSubstitutes('sauce', ingredients, {
				allergens: ['peanuts'],
				dislikedIngredientIds: []
			})
		)
	).toEqual(['tomato']);

	const fallback = ids(suggestedSubstitutes('onion', ingredients, noAllergens));
	expect(fallback).toEqual(expect.arrayContaining(['carrot', 'potato', 'tomato']));
	expect(fallback).not.toContain('onion');

	const disliked = {
		allergens: [],
		dislikedIngredientIds: ['potato']
	};
	const fallbackAfterFiltering = ids(suggestedSubstitutes('carrot', ingredients, disliked));
	expect(fallbackAfterFiltering).not.toContain('potato');
	expect(fallbackAfterFiltering).toContain('tomato');
});

it('caps category fallback and excludes pantry items', () => {
	const ingredients = [
		ingredient('basil', 'Базилик', 'spices'),
		ingredient('salt', 'Соль', 'spices', [], [], true),
		ingredient('cumin', 'Зира', 'spices'),
		ingredient('pepper', 'Перец', 'spices'),
		ingredient('oregano', 'Орегано', 'spices'),
		ingredient('thyme', 'Тимьян', 'spices')
	];
	const result = ids(suggestedSubstitutes('basil', ingredients, noAllergens));
	expect(result).toHaveLength(3);
	expect(result).not.toContain('salt');
	expect(result).not.toContain('basil');
});

it('limits substitutes to the store-available candidates', () => {
	const ingredients = [
		ingredient('carrot', 'Морковь', 'vegetables', [], ['potato']),
		ingredient('potato', 'Картофель', 'vegetables'),
		ingredient('tomato', 'Помидор', 'vegetables'),
		ingredient('onion', 'Лук', 'vegetables'),
		ingredient('salt', 'Соль', 'vegetables', [], [], true)
	];
	const explicit = ids(
		suggestedSubstitutes(
			'carrot',
			ingredients,
			noAllergens,
			(candidate) => candidate.id === 'potato' || candidate.id === 'tomato'
		)
	);
	expect(explicit).toEqual(['potato']);

	const fallback = ids(
		suggestedSubstitutes(
			'carrot',
			ingredients,
			noAllergens,
			(candidate) => candidate.id === 'tomato' || candidate.id === 'salt'
		)
	);
	expect(fallback).toEqual(['tomato']);
});
