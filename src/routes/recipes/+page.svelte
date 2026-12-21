<script lang="ts">
	import { Badge } from '$lib/components/ui/badge';
	import { Input } from '$lib/components/ui/input';
	import RecipeDialog from '$lib/components/RecipeDialog.svelte';
	import { RecipeDialogState } from '$lib/components/recipe-dialog-state.svelte';
	import RecipeImage from '$lib/components/RecipeImage.svelte';
	import { MEAL_LABELS } from '$lib/domain/labels';
	import type { Meal } from '$lib/domain/types';
	import { revealDelay } from '$lib/motion';

	let { data } = $props();

	let search = $state('');
	let meal = $state<'all' | Meal>('all');
	const recipeDialog = new RecipeDialogState();

	function openRecipe(recipeId: string, trigger: HTMLButtonElement) {
		recipeDialog.open(data.recipeDetails[recipeId] ?? null, trigger);
	}

	const filtered = $derived(
		data.recipes.filter((recipe) => {
			const matchesSearch =
				search.trim() === '' ||
				recipe.title.toLowerCase().includes(search.trim().toLowerCase()) ||
				recipe.description.toLowerCase().includes(search.trim().toLowerCase());
			const matchesMeal = meal === 'all' || recipe.mealTypes.includes(meal);
			return matchesSearch && matchesMeal;
		})
	);
</script>

<div class="space-y-6">
	<div class="reveal flex flex-wrap items-end justify-between gap-4">
		<div class="space-y-1">
			<h1 class="text-3xl font-semibold">Рецепты</h1>
			<p class="text-base text-muted-foreground">Все рецепты из базы.</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<Input
				class="h-10 w-64 text-sm"
				placeholder="Поиск по названию"
				bind:value={search}
				aria-label="Поиск рецептов"
			/>
			<select
				class="h-10 rounded-none border border-input bg-background px-3 text-sm"
				aria-label="Фильтр по приёму пищи"
				value={meal}
				onchange={(event) => (meal = event.currentTarget.value as 'all' | Meal)}
			>
				<option value="all">Все приёмы</option>
				<option value="breakfast">Завтрак</option>
				<option value="lunch">Обед</option>
				<option value="dinner">Ужин</option>
				<option value="snack">Перекус</option>
			</select>
		</div>
	</div>

	{#if filtered.length === 0}
		<p class="reveal text-base text-muted-foreground">
			{data.recipes.length === 0
				? 'Рецептов пока нет. Запустите npm run db:seed.'
				: 'Ничего не найдено.'}
		</p>
	{:else}
		<div class="recipe-grid grid gap-5">
			{#each filtered as recipe, recipeIndex (recipe.id)}
				<div
					class="reveal group relative block"
					style={`--reveal-delay: ${revealDelay(recipeIndex)}ms`}
				>
					<article
						class="relative flex h-full flex-col overflow-hidden rounded-none border bg-card transition duration-200 hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-lg"
					>
						<RecipeImage
							recipeId={recipe.id}
							alt={recipe.title}
							class="transition-transform duration-300 group-hover:scale-[1.03]"
						/>
						<div class="flex flex-1 flex-col gap-2 p-4">
							<h2 class="text-lg leading-snug font-semibold">{recipe.title}</h2>
							<p class="line-clamp-2 text-sm text-muted-foreground">{recipe.description}</p>
							<div class="mt-auto flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
								{#each recipe.mealTypes as mealType}
									<Badge variant="outline">{MEAL_LABELS[mealType]}</Badge>
								{/each}
								<span>{recipe.cuisine}</span>
								<span>·</span>
								<span>{recipe.cookTimeMin} мин</span>
								<span>·</span>
								<span>≈ {recipe.caloriesPerServing} ккал</span>
							</div>
						</div>
						<button
							type="button"
							aria-label={`Открыть рецепт: ${recipe.title}`}
							class="absolute inset-0 z-20 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:outline-none"
							onclick={(event) => openRecipe(recipe.id, event.currentTarget)}
						></button>
					</article>
				</div>
			{/each}
		</div>
	{/if}
</div>

<RecipeDialog recipe={recipeDialog.recipe} onClose={() => recipeDialog.close()} />

<style>
	.recipe-grid {
		grid-template-columns: minmax(0, 1fr);
	}

	@media (min-width: 640px) {
		.recipe-grid {
			grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
		}
	}
</style>
