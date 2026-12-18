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
	class="group relative flex min-h-32 min-w-0 flex-col justify-end overflow-hidden rounded-none border bg-card transition duration-200 hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-lg"
>
	<RecipeImage
		recipeId={slot.recipeId}
		emoji={MEAL_EMOJI[slot.meal]}
		fill
		class="pointer-events-none transition-transform duration-200 group-hover:scale-[1.03]"
	/>

	<div class="relative z-10 mt-auto w-full">
		<div
			class="pointer-events-none absolute inset-x-0 -top-5 h-5 bg-gradient-to-t from-background to-transparent"
			aria-hidden="true"
		></div>
		<div class="bg-background px-3 pt-1.5 pb-2.5 text-foreground">
			<p class="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
				<span class="tracking-[0.08em] uppercase">{MEAL_LABELS[slot.meal]}</span>
				<span aria-hidden="true">·</span>
				<span>{slot.cookTimeMin} мин</span>
			</p>
			<span class="block text-base leading-snug font-semibold break-words group-hover:underline">
				{slot.title}
			</span>
		</div>
	</div>

	<a
		href={`/recipes/${slot.recipeId}`}
		aria-label={slot.title}
		class="absolute inset-0 z-20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:outline-none"
	></a>

	<button
		type="button"
		class="absolute top-2 right-2 z-30 inline-flex size-8 shrink-0 items-center justify-center rounded-none border border-white/15 bg-background text-foreground opacity-80 transition hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-inset focus-visible:outline-none disabled:pointer-events-none disabled:opacity-30"
		aria-label="Заменить блюдо"
		disabled={disabled}
		onclick={() => onReplace(slot)}
	>
		<ArrowClockwise size="18" weight="bold" />
	</button>
</article>
