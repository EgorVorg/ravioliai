import { expect, it } from 'vitest';
import { previewIngredients } from './meal-card-preview';

it('keeps eight ingredients and counts the rest', () => {
	expect(previewIngredients([])).toEqual({ visible: [], hiddenCount: 0 });
	const eight = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
	expect(previewIngredients(eight)).toEqual({ visible: eight, hiddenCount: 0 });
	expect(previewIngredients([...eight, 'i', 'j', 'k', 'l'])).toEqual({
		visible: eight,
		hiddenCount: 4
	});
});
