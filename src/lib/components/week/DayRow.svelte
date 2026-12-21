<script lang="ts">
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

<div
	class="week-row flex flex-col gap-3 border-b border-border/70 py-4 last:border-b-0 lg:flex-row lg:items-stretch"
	style={`animation-delay: ${dayIndex * 40}ms`}
>
	<div class="flex shrink-0 items-baseline lg:w-28 lg:flex-col lg:gap-0.5">
		<span class="text-base font-semibold first-letter:uppercase">{dayLabel}</span>
	</div>
	<div class="week-cards grid min-w-0 flex-1 gap-3">
		{#each slots as slot (slot.meal)}
			<MealCard
				{slot}
				{disabled}
				{onReplace}
				{onOpen}
				ingredientNames={recipeDetails[slot.recipeId]?.ingredients.map(
					(ingredient) => ingredient.name
				) ?? []}
			/>
		{/each}
	</div>
</div>

<style>
	.week-row {
		animation: week-row-enter 0.28s ease-out both;
	}

	.week-cards {
		grid-template-columns: minmax(0, 1fr);
	}

	@media (min-width: 640px) {
		.week-cards {
			grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		}
	}

	@keyframes week-row-enter {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}
</style>
