import { tick } from 'svelte';
import type { RecipeDetailView } from '$lib/domain/types';

export class RecipeDialogState {
	recipe = $state<RecipeDetailView | null>(null);
	#trigger: HTMLButtonElement | null = null;

	open(recipe: RecipeDetailView | null, trigger: HTMLButtonElement): void {
		this.#trigger = trigger;
		this.recipe = recipe;
	}

	async close(): Promise<void> {
		this.recipe = null;
		const trigger = this.#trigger;
		this.#trigger = null;
		await tick();
		trigger?.focus({ preventScroll: true });
	}
}
