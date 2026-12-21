<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { Badge } from '$lib/components/ui/badge';
	import * as Card from '$lib/components/ui/card';
	import RecipeImage from '$lib/components/RecipeImage.svelte';
	import { MEAL_LABELS } from '$lib/domain/labels';
	import { revealDelay } from '$lib/motion';

	let { data } = $props();
	let cameFromRecipes = $state(false);

	afterNavigate(({ from }) => {
		cameFromRecipes = from?.url.pathname.replace(/\/+$/, '') === '/recipes';
	});

	function backToRecipes(event: MouseEvent) {
		if (!cameFromRecipes) return;
		if (event.defaultPrevented || event.button !== 0) return;
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		history.back();
	}
</script>

<div class="space-y-6">
	<a
		href="/recipes"
		class="reveal text-sm text-muted-foreground hover:underline"
		onclick={backToRecipes}
	>
		← Все рецепты
	</a>

	<div
		class="reveal grid gap-6 md:grid-cols-[minmax(0,360px)_1fr] md:items-start"
		style={`--reveal-delay: ${revealDelay(1)}ms`}
	>
		<RecipeImage recipeId={data.recipe.id} alt={data.recipe.title} class="rounded-none border" />
		<div class="space-y-2">
			<h1 class="text-3xl font-semibold">{data.recipe.title}</h1>
			<p class="text-base text-muted-foreground">{data.recipe.description}</p>
			<div class="flex flex-wrap items-center gap-2 pt-1 text-sm text-muted-foreground">
				{#each data.recipe.mealTypes as mealType}
					<Badge variant="outline">{MEAL_LABELS[mealType]}</Badge>
				{/each}
				<span>{data.recipe.cuisine}</span>
				<span>·</span>
				<span>{data.recipe.cookTimeMin} мин</span>
				<span>·</span>
				<span>≈ {data.recipe.caloriesPerServing} ккал / порция</span>
				<span>·</span>
				<span>на {data.servings} порц.</span>
			</div>
		</div>
	</div>

	<div class="grid gap-6 md:grid-cols-[1fr_1.4fr]">
		<Card.Root class="reveal" style={`--reveal-delay: ${revealDelay(2)}ms`}>
			<Card.Header>
				<Card.Title class="text-base">Ингредиенты</Card.Title>
				<Card.Description class="text-sm">
					Количества пересчитаны под профиль ({data.servings} порц.).
				</Card.Description>
			</Card.Header>
			<Card.Content>
				<ul class="space-y-1 text-base">
					{#each data.recipe.ingredients as ingredient}
						<li class="flex justify-between gap-4 border-b border-dashed py-1.5 last:border-0">
							<span>{ingredient.name}</span>
							<span class="text-muted-foreground">{ingredient.amountText}</span>
						</li>
					{/each}
				</ul>
			</Card.Content>
		</Card.Root>

		<Card.Root class="reveal" style={`--reveal-delay: ${revealDelay(3)}ms`}>
			<Card.Header>
				<Card.Title class="text-base">Приготовление</Card.Title>
			</Card.Header>
			<Card.Content>
				<ol class="list-inside list-decimal space-y-2 text-base">
					{#each data.recipe.steps as step}
						<li>{step}</li>
					{/each}
				</ol>
			</Card.Content>
		</Card.Root>
	</div>
</div>
