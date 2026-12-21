import { expect, it } from 'vitest';
import { previewIngredients } from './meal-card-preview';

it('keeps four ingredients and counts the rest', () => {
	expect(previewIngredients([])).toEqual({ visible: [], hiddenCount: 0 });
	expect(previewIngredients(['a', 'b', 'c', 'd'])).toEqual({
		visible: ['a', 'b', 'c', 'd'],
		hiddenCount: 0
	});
	expect(previewIngredients(['a', 'b', 'c', 'd', 'e', 'f'])).toEqual({
		visible: ['a', 'b', 'c', 'd'],
		hiddenCount: 2
	});
});
