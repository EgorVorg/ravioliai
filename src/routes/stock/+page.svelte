<script lang="ts">
	import * as Alert from '$lib/components/ui/alert';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Label } from '$lib/components/ui/label';
	import RecipeDialog from '$lib/components/RecipeDialog.svelte';
	import { RecipeDialogState } from '$lib/components/recipe-dialog-state.svelte';
	import RecipeImage from '$lib/components/RecipeImage.svelte';
	import { MEAL_LABELS } from '$lib/domain/labels';
	import { revealDelay } from '$lib/motion';

	let { data, form } = $props();
	const recipeDialog = new RecipeDialogState();

	function openRecipe(recipeId: string, trigger: HTMLButtonElement) {
		recipeDialog.open(data.recipeDetails[recipeId] ?? null, trigger);
	}
</script>

<div class="space-y-6">
	<div class="reveal space-y-1">
		<h1 class="text-3xl font-semibold">Что есть дома</h1>
		<p class="text-base text-muted-foreground">
			Введите продукты, которые у вас есть, и посмотрите, что из них можно приготовить.
		</p>
	</div>

	<section
		class="reveal max-w-3xl space-y-4 border bg-card/40 p-4 sm:p-5"
		style={`--reveal-delay: ${revealDelay(1)}ms`}
	>
		<form method="POST" class="space-y-3">
			<div class="space-y-2">
				<Label for="stock-products" class="text-sm">Продукты дома</Label>
				<textarea
					id="stock-products"
					name="products"
					rows="5"
					class="w-full rounded-none border border-input bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50"
					placeholder="Одно название в строке:&#10;Куриная грудка&#10;Картофель&#10;Морковь"
				>{form?.products ?? data.productsText}</textarea>
				<p class="text-xs text-muted-foreground">
					Одно название в строке. Названия сопоставляются с каталогом ингредиентов; непонятные
					строки нужно исправить. Пустое поле очищает список.
				</p>
				<p class="text-xs text-muted-foreground">
					Соль, масло, вода и другие базовые продукты считаются доступными всегда; продукты «по
					вкусу» не считаются недостающими.
				</p>
			</div>
			<Button type="submit" size="lg" class="text-sm">Сохранить список</Button>
		</form>

		{#if form?.unmatched?.length}
			<Alert.Root variant="destructive">
				<Alert.Title>Не удалось распознать продукты</Alert.Title>
				<Alert.Description>
					<ul class="list-inside list-disc">
						{#each form.unmatched as name}
							<li>{name}</li>
						{/each}
					</ul>
					Список не изменён. Исправьте названия и сохраните снова.
				</Alert.Description>
			</Alert.Root>
		{/if}
	</section>

	{#if !data.hasStock}
		<div class="reveal rounded-none border bg-card p-6">
			<p class="text-base text-muted-foreground">
				Добавьте продукты, которые есть дома, — и здесь появятся блюда, которые можно приготовить
				сейчас или с небольшим дополнением.
			</p>
		</div>
	{:else}
		<section class="space-y-4">
			<div
				class="reveal flex items-baseline gap-2"
				style={`--reveal-delay: ${revealDelay(2)}ms`}
			>
				<h2 class="text-xl font-semibold">Можно приготовить сейчас</h2>
				<span class="text-sm text-muted-foreground">{data.ready.length}</span>
			</div>
			{#if data.ready.length === 0}
				<p class="text-base text-muted-foreground">
					Пока ничего не готовится полностью из сохранённых продуктов.
				</p>
			{:else}
				<div class="stock-grid grid gap-5">
					{#each data.ready as recipe, recipeIndex (recipe.id)}
						<div
							class="reveal group relative block"
							style={`--reveal-delay: ${revealDelay(recipeIndex)}ms`}
						>
							<article
								class="relative flex h-full flex-col overflow-hidden rounded-none border bg-card transition-colors hover:border-foreground/20 hover:shadow-md"
							>
								<RecipeImage recipeId={recipe.id} alt={recipe.title} />
								<div class="flex flex-1 flex-col gap-2 p-4">
									<h3 class="text-lg leading-snug font-semibold">{recipe.title}</h3>
									<p class="line-clamp-2 text-sm text-muted-foreground">{recipe.description}</p>
									<div class="mt-auto flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
										{#each recipe.mealTypes as meal}
											<Badge variant="outline">{MEAL_LABELS[meal]}</Badge>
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
		</section>

		<section class="space-y-4">
			<div
				class="reveal flex items-baseline gap-2"
				style={`--reveal-delay: ${revealDelay(3)}ms`}
			>
				<h2 class="text-xl font-semibold">Не хватает 1–2 продуктов</h2>
				<span class="text-sm text-muted-foreground">{data.almost.length}</span>
			</div>
			{#if data.almost.length === 0}
				<p class="text-base text-muted-foreground">
					Нет блюд, для которых не хватает всего одного или двух продуктов.
				</p>
			{:else}
				<div class="stock-grid grid gap-5">
					{#each data.almost as recipe, recipeIndex (recipe.id)}
						<div
							class="reveal group relative block"
							style={`--reveal-delay: ${revealDelay(recipeIndex)}ms`}
						>
							<article
								class="relative flex h-full flex-col overflow-hidden rounded-none border bg-card transition-colors hover:border-foreground/20 hover:shadow-md"
							>
								<RecipeImage recipeId={recipe.id} alt={recipe.title} />
								<div class="flex flex-1 flex-col gap-2 p-4">
									<h3 class="text-lg leading-snug font-semibold">{recipe.title}</h3>
									<p class="line-clamp-2 text-sm text-muted-foreground">{recipe.description}</p>
									<p class="text-sm text-destructive">
										Не хватает: {recipe.missingIngredients.join(', ')}
									</p>
									<div class="mt-auto flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
										{#each recipe.mealTypes as meal}
											<Badge variant="outline">{MEAL_LABELS[meal]}</Badge>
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
		</section>
	{/if}
</div>

<RecipeDialog recipe={recipeDialog.recipe} onClose={() => recipeDialog.close()} />

<style>
	.stock-grid {
		grid-template-columns: minmax(0, 1fr);
	}

	@media (min-width: 640px) {
		.stock-grid {
			grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
		}
	}
</style>
