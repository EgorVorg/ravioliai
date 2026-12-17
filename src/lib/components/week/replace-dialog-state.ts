export type ReplacementPlaceholder = 'loading' | 'empty' | 'error' | 'list';

export function replacementPlaceholder(state: {
	loading: boolean;
	candidatesCount: number;
	error: string | null;
}): ReplacementPlaceholder {
	if (state.loading) return 'loading';
	if (state.candidatesCount > 0) return 'list';
	if (state.error) return 'error';
	return 'empty';
}

export function replacementActionError(result: { type: string; data?: unknown }): string | null {
	if (result.type === 'success') return null;
	if (result.type === 'failure') {
		const data = result.data as { replaceError?: string } | undefined;
		return data?.replaceError ?? 'Не удалось заменить блюдо.';
	}
	return 'Не удалось заменить блюдо. Попробуйте ещё раз.';
}
