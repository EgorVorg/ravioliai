<script lang="ts">
	import { Badge } from '$lib/components/ui/badge';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { MEAL_LABELS } from '$lib/domain/labels';
	import type { Meal } from '$lib/domain/types';

	let { data } = $props();

	let search = $state('');
	let meal = $state<'all' | Meal>('all');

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
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h1 class="text-2xl font-semibold">Рецепты</h1>
			<p class="text-sm text-muted-foreground">Все рецепты из базы.</p>
		</div>
		<div class="flex flex-wrap gap-2">
			<Input
				class="w-56"
				placeholder="Поиск по названию"
				bind:value={search}
				aria-label="Поиск рецептов"
			/>
			<select
				class="h-8 rounded-none border border-input bg-background px-2 text-sm"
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
		<p class="text-sm text-muted-foreground">
			{data.recipes.length === 0
				? 'Рецептов пока нет. Запустите npm run db:seed.'
				: 'Ничего не найдено.'}
		</p>
	{:else}
		<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each filtered as recipe (recipe.id)}
				<a href={`/recipes/${recipe.id}`} class="block">
					<Card.Root class="h-full transition-colors hover:bg-muted/40">
						<Card.Header>
							<Card.Title class="text-base">{recipe.title}</Card.Title>
							<Card.Description>{recipe.description}</Card.Description>
						</Card.Header>
						<Card.Content class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
							{#each recipe.mealTypes as mealType}
								<Badge variant="outline">{MEAL_LABELS[mealType]}</Badge>
							{/each}
							<span>{recipe.cuisine}</span>
							<span>·</span>
							<span>{recipe.cookTimeMin} мин</span>
						</Card.Content>
					</Card.Root>
				</a>
			{/each}
		</div>
	{/if}
</div>
