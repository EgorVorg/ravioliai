<script lang="ts">
	import { revealDelay } from '$lib/motion';
	import MealCard from './MealCard.svelte';
	import type { PlanSlotView, RecipeDetailView } from '$lib/domain/types';

	let {
		date,
		dayIndex,
		slots,
		recipeDetails,
		disabled = false,
		onReplace,
		onOpen
	}: {
		date: string;
		dayIndex: number;
		slots: PlanSlotView[];
		recipeDetails: Record<string, RecipeDetailView>;
		disabled?: boolean;
		onReplace: (slot: PlanSlotView) => void;
		onOpen: (slot: PlanSlotView, trigger: HTMLButtonElement) => void;
	} = $props();

	const dayLabel = $derived(
		new Intl.DateTimeFormat('ru-RU', {
			weekday: 'long',
			day: 'numeric',
			month: 'long'
		}).format(new Date(`${date}T12:00:00`))
	);
</script>

<div class="week-row flex flex-col gap-3 border-b border-border/70 py-4 last:border-b-0 lg:flex-row lg:items-stretch">
	<div
		class="reveal flex shrink-0 items-baseline lg:w-28 lg:flex-col lg:gap-0.5"
		style={`--reveal-delay: ${revealDelay(dayIndex * 4)}ms`}
	>
		<span class="text-base font-semibold first-letter:uppercase">{dayLabel}</span>
	</div>
	<div class="week-cards grid min-w-0 flex-1 gap-3">
		{#each slots as slot, slotIndex (slot.meal)}
			<MealCard
				{slot}
				{disabled}
				{onReplace}
				{onOpen}
				revealDelay={revealDelay(dayIndex * 4 + slotIndex + 1)}
				ingredientNames={recipeDetails[slot.recipeId]?.ingredients.map(
					(ingredient) => ingredient.name
				) ?? []}
			/>
		{/each}
	</div>
</div>

<style>
	.week-cards {
		grid-template-columns: minmax(0, 1fr);
	}

	@media (min-width: 640px) {
		.week-cards {
			grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		}
	}
</style>
