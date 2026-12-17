<script lang="ts">
	import ArrowClockwise from 'phosphor-svelte/lib/ArrowClockwise';
	import RecipeImage from '$lib/components/RecipeImage.svelte';
	import { MEAL_LABELS } from '$lib/domain/labels';
	import type { Meal, PlanSlotView } from '$lib/domain/types';

	let {
		slot,
		disabled = false,
		onReplace
	}: {
		slot: PlanSlotView;
		disabled?: boolean;
		onReplace: (slot: PlanSlotView) => void;
	} = $props();

	const MEAL_EMOJI: Record<Meal, string> = {
		breakfast: '🥣',
		lunch: '🍲',
		dinner: '🍽️',
		snack: '🍎'
	};
</script>

<article
	class="group flex min-w-0 items-center gap-3 rounded-none border bg-card p-2.5 transition duration-200 hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-lg"
>
	<RecipeImage
		recipeId={slot.recipeId}
		emoji={MEAL_EMOJI[slot.meal]}
		class="size-14 shrink-0 rounded-none transition-transform duration-300 group-hover:scale-[1.03]"
	/>
	<div class="min-w-0 flex-1">
		<p class="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
			{MEAL_LABELS[slot.meal]}
		</p>
		<a
			href={`/recipes/${slot.recipeId}`}
			class="block text-base leading-snug font-medium break-words hover:underline"
		>
			{slot.title}
		</a>
		<p class="mt-0.5 text-xs text-muted-foreground">{slot.cookTimeMin} мин</p>
	</div>
	<button
		type="button"
		class="inline-flex size-8 shrink-0 items-center justify-center rounded-none border border-transparent text-muted-foreground opacity-60 transition hover:border-border hover:bg-muted hover:text-foreground hover:opacity-100 focus-visible:border-ring focus-visible:opacity-100 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-30"
		aria-label="Заменить блюдо"
		disabled={disabled}
		onclick={() => onReplace(slot)}
	>
		<ArrowClockwise size="18" weight="bold" />
	</button>
</article>
