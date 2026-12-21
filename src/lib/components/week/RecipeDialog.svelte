<script lang="ts">
	import * as Dialog from '$lib/components/ui/dialog';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import RecipeImage from '$lib/components/RecipeImage.svelte';
	import { MEAL_LABELS } from '$lib/domain/labels';
	import type { RecipeDetailView } from '$lib/domain/types';

	let {
		recipe,
		onClose
	}: {
		recipe: RecipeDetailView | null;
		onClose: () => void;
	} = $props();
</script>

<Dialog.Root
	open={recipe !== null}
	onOpenChange={(open) => {
		if (!open) onClose();
	}}
>
	<Dialog.Content class="max-h-[85vh] overflow-hidden p-0 sm:max-w-3xl">
		{#if recipe}
			<div class="flex max-h-[85vh] min-h-0 flex-col">
				<div class="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
					<Dialog.Header class="pr-8">
						<Dialog.Title class="text-2xl">{recipe.title}</Dialog.Title>
						<Dialog.Description class="text-sm text-muted-foreground">
							{recipe.description}
						</Dialog.Description>
					</Dialog.Header>

					<RecipeImage
						recipeId={recipe.id}
						alt={recipe.title}
						class="rounded-none border"
					/>

					<div class="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
						{#each recipe.mealTypes as mealType}
							<Badge variant="outline">{MEAL_LABELS[mealType]}</Badge>
						{/each}
						<span>{recipe.cuisine}</span>
						<span>·</span>
						<span>{recipe.cookTimeMin} мин</span>
						<span>·</span>
						<span>≈ {recipe.caloriesPerServing} ккал / порция</span>
						<span>·</span>
						<span>на {recipe.profileServings} порц.</span>
					</div>

					<div class="grid gap-5 md:grid-cols-[1fr_1.4fr]">
						<div class="space-y-2">
							<h3 class="text-base font-semibold">Ингредиенты</h3>
							<ul class="space-y-1 text-sm">
								{#each recipe.ingredients as ingredient}
									<li
										class="flex justify-between gap-4 border-b border-dashed py-1.5 last:border-0"
									>
										<span>{ingredient.name}</span>
										<span class="text-muted-foreground">{ingredient.amountText}</span>
									</li>
								{/each}
							</ul>
						</div>

						<div class="space-y-2">
							<h3 class="text-base font-semibold">Приготовление</h3>
							<ol class="list-inside list-decimal space-y-2 text-sm">
								{#each recipe.steps as step}
									<li>{step}</li>
								{/each}
							</ol>
						</div>
					</div>
				</div>

				<Dialog.Footer class="border-t p-4">
					<Button type="button" variant="outline" class="text-sm" onclick={onClose}>
						Закрыть
					</Button>
				</Dialog.Footer>
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
