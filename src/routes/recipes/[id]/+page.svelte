<script lang="ts">
	import { Badge } from '$lib/components/ui/badge';
	import * as Card from '$lib/components/ui/card';
	import { MEAL_LABELS } from '$lib/domain/labels';

	let { data } = $props();
</script>

<div class="space-y-6">
	<div class="space-y-2">
		<a href="/recipes" class="text-sm text-muted-foreground hover:underline">← Все рецепты</a>
		<h1 class="text-2xl font-semibold">{data.recipe.title}</h1>
		<p class="text-sm text-muted-foreground">{data.recipe.description}</p>
		<div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
			{#each data.recipe.mealTypes as mealType}
				<Badge variant="outline">{MEAL_LABELS[mealType]}</Badge>
			{/each}
			<span>{data.recipe.cuisine}</span>
			<span>·</span>
			<span>{data.recipe.cookTimeMin} мин</span>
			<span>·</span>
			<span>на {data.servings} порц.</span>
		</div>
	</div>

	<div class="grid gap-6 md:grid-cols-[1fr_1.4fr]">
		<Card.Root>
			<Card.Header>
				<Card.Title>Ингредиенты</Card.Title>
				<Card.Description>Количества пересчитаны под профиль ({data.servings} порц.).</Card.Description>
			</Card.Header>
			<Card.Content>
				<ul class="space-y-1 text-sm">
					{#each data.ingredients as ingredient}
						<li class="flex justify-between gap-4 border-b border-dashed py-1 last:border-0">
							<span>{ingredient.name}</span>
							<span class="text-muted-foreground">{ingredient.amountText}</span>
						</li>
					{/each}
				</ul>
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title>Приготовление</Card.Title>
			</Card.Header>
			<Card.Content>
				<ol class="list-inside list-decimal space-y-2 text-sm">
					{#each data.recipe.steps as step}
						<li>{step}</li>
					{/each}
				</ol>
			</Card.Content>
		</Card.Root>
	</div>
</div>
