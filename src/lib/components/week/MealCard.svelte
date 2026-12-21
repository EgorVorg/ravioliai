<script lang="ts">
	import ArrowClockwise from 'phosphor-svelte/lib/ArrowClockwise';
	import RecipeImage from '$lib/components/RecipeImage.svelte';
	import { MEAL_LABELS } from '$lib/domain/labels';
	import type { Meal, PlanSlotView } from '$lib/domain/types';
	import { previewIngredients } from './meal-card-preview';

	let {
		slot,
		ingredientNames,
		disabled = false,
		onReplace,
		onOpen,
		revealDelay = 0
	}: {
		slot: PlanSlotView;
		ingredientNames: string[];
		disabled?: boolean;
		onReplace: (slot: PlanSlotView) => void;
		onOpen: (slot: PlanSlotView, trigger: HTMLButtonElement) => void;
		revealDelay?: number;
	} = $props();

	const MEAL_EMOJI: Record<Meal, string> = {
		breakfast: '🥣',
		lunch: '🍲',
		dinner: '🍽️',
		snack: '🍎'
	};

	const preview = $derived(previewIngredients(ingredientNames));
</script>

<article
	class="reveal group relative flex aspect-square min-w-0 flex-col justify-end overflow-hidden rounded-none border bg-card transition duration-200 hover:border-foreground/20 hover:shadow-lg"
	style={`--reveal-delay: ${revealDelay}ms`}
>
	<RecipeImage
		recipeId={slot.recipeId}
		emoji={MEAL_EMOJI[slot.meal]}
		fill
		class="pointer-events-none"
	/>

	<div class="relative z-10 mt-auto w-full">
		<div
			class="pointer-events-none absolute inset-x-0 -top-5 h-5 bg-gradient-to-t from-background to-transparent"
			aria-hidden="true"
		></div>
		<div class="bg-background px-2.5 pt-1 pb-2 text-foreground">
			<p class="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
				<span class="tracking-[0.08em] uppercase">{MEAL_LABELS[slot.meal]}</span>
				<span aria-hidden="true">·</span>
				<span>{slot.cookTimeMin} мин</span>
			</p>
			<span class="block text-[15px] leading-tight font-semibold break-words">
				{slot.title}
			</span>
		</div>
	</div>

	<div
		class="pointer-events-none absolute inset-0 z-20 flex translate-y-full flex-col justify-start gap-2 overflow-hidden bg-background/95 p-3 text-foreground transition-transform duration-300 ease-out group-hover:translate-y-0 group-focus-within:translate-y-0"
		aria-hidden="true"
	>
		<p class="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
			<span class="tracking-[0.08em] uppercase">{MEAL_LABELS[slot.meal]}</span>
			<span>·</span>
			<span>{slot.cookTimeMin} мин</span>
		</p>
		<span class="block text-[15px] leading-tight font-semibold break-words">
			{slot.title}
		</span>
		{#if ingredientNames.length > 0}
			<div class="min-h-0 space-y-1">
				<p class="text-[10px] tracking-[0.1em] text-muted-foreground uppercase">
					Ингредиенты
				</p>
				<ul class="space-y-0.5 text-[11px] leading-snug text-foreground/80">
					{#each preview.visible as ingredient}
						<li class="break-words">{ingredient}</li>
					{/each}
					{#if preview.hiddenCount > 0}
						<li class="text-muted-foreground">и ещё {preview.hiddenCount}</li>
					{/if}
				</ul>
			</div>
		{/if}
	</div>

	<button
		type="button"
		aria-label={`Открыть рецепт: ${slot.title}`}
		class="absolute inset-0 z-30 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:outline-none"
		onclick={(event) => onOpen(slot, event.currentTarget)}
	></button>

	<button
		type="button"
		class="absolute top-2 right-2 z-40 inline-flex size-8 shrink-0 items-center justify-center rounded-none border border-white/15 bg-background text-foreground opacity-80 transition hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-inset focus-visible:outline-none disabled:pointer-events-none disabled:opacity-30"
		aria-label="Заменить блюдо"
		disabled={disabled}
		onclick={() => onReplace(slot)}
	>
		<ArrowClockwise size="18" weight="bold" />
	</button>
</article>
