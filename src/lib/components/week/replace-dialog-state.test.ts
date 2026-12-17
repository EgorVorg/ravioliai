import { it, expect } from 'vitest';
import { replacementActionError, replacementPlaceholder } from './replace-dialog-state';

it('shows an error instead of the empty placeholder when loading candidates fails', () => {
	expect(replacementPlaceholder({ loading: true, candidatesCount: 0, error: null })).toBe('loading');
	expect(
		replacementPlaceholder({ loading: false, candidatesCount: 0, error: 'Сеть недоступна' })
	).toBe('error');
	expect(replacementPlaceholder({ loading: false, candidatesCount: 0, error: null })).toBe('empty');
	expect(
		replacementPlaceholder({ loading: false, candidatesCount: 2, error: 'Не удалось заменить' })
	).toBe('list');
});

it('returns an error message for failed and unexpected action results', () => {
	expect(replacementActionError({ type: 'success' })).toBeNull();
	expect(replacementActionError({ type: 'failure', data: { replaceError: 'Уже есть' } })).toBe(
		'Уже есть'
	);
	expect(replacementActionError({ type: 'failure', data: undefined })).toBe(
		'Не удалось заменить блюдо.'
	);
	expect(replacementActionError({ type: 'error', data: null })).toMatch(/Попробуйте/);
});
