<script lang="ts">
	import * as Alert from '$lib/components/ui/alert';
	import { Button, buttonVariants } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { calculateCalorieTarget } from '$lib/domain/calorie-target';
	import { revealDelay } from '$lib/motion';

	let { data, form } = $props();

	const target = $derived(calculateCalorieTarget(data.profile));

	let likedSearch = $state('');
	let dislikedSearch = $state('');

	const likedIngredients = $derived(
		data.ingredients.filter((i) => i.name.toLowerCase().includes(likedSearch.toLowerCase()))
	);
	const dislikedIngredients = $derived(
		data.ingredients.filter((i) => i.name.toLowerCase().includes(dislikedSearch.toLowerCase()))
	);
</script>

<div class="space-y-6">
	<div class="reveal flex flex-wrap items-start justify-between gap-4">
		<div>
			<h1 class="text-3xl font-semibold">Профиль</h1>
			<p class="text-base text-muted-foreground">
				Применяется при следующей сборке меню. Уже собранное меню не меняется.
			</p>
		</div>
		<a
			href="/onboarding"
			class={buttonVariants({ variant: 'outline', size: 'lg' }) + ' text-sm'}
		>
			Пройти брифинг заново
		</a>
	</div>

	{#if form?.errors?.length}
		<Alert.Root variant="destructive">
			<Alert.Title>Не удалось сохранить</Alert.Title>
			<Alert.Description>
				<ul class="list-inside list-disc">
					{#each form.errors as error}
						<li>{error}</li>
					{/each}
				</ul>
			</Alert.Description>
		</Alert.Root>
	{/if}
	{#if form?.saved}
		<Alert.Root>
			<Alert.Title>Сохранено</Alert.Title>
			<Alert.Description>Профиль обновлён.</Alert.Description>
		</Alert.Root>
	{/if}

	<form method="POST" class="space-y-6">
		<Card.Root class="reveal" style={`--reveal-delay: ${revealDelay(1)}ms`}>
			<Card.Header>
				<Card.Title class="text-base">Основное</Card.Title>
				<Card.Description class="text-sm">Приёмы пищи, порции и ограничения.</Card.Description>
			</Card.Header>
			<Card.Content class="space-y-5">
				<div class="grid gap-4 sm:grid-cols-3">
					<div class="space-y-2">
						<Label for="servings">Порций на приём пищи</Label>
						<Input
							id="servings"
							class="h-9 text-sm"
							name="servings"
							type="number"
							min="1"
							max="12"
							value={data.profile.servings}
							required
						/>
					</div>
					<div class="space-y-2">
						<Label for="diet">Диета</Label>
						<select
							id="diet"
							name="diet"
							class="h-9 w-full rounded-none border border-input bg-background px-3 text-base"
						>
							{#each data.diets as diet}
								<option value={diet.code} selected={data.profile.diet === diet.code}>
									{diet.label}
								</option>
							{/each}
						</select>
					</div>
					<div class="space-y-2">
						<Label for="maxCookTimeMin">Макс. время готовки, мин</Label>
						<Input
							id="maxCookTimeMin"
							class="h-9 text-sm"
							name="maxCookTimeMin"
							type="number"
							min="5"
							max="600"
							placeholder="без ограничения"
							value={data.profile.maxCookTimeMin ?? ''}
						/>
					</div>
				</div>

				<fieldset class="space-y-2">
					<legend class="text-base font-medium">Какие приёмы пищи планировать</legend>
					<div class="flex flex-wrap gap-4">
						{#each data.meals as meal}
							<label class="flex items-center gap-2 text-base">
								<input
									type="checkbox"
									name="meals"
									value={meal.code}
									checked={data.profile.meals.includes(meal.code)}
									class="size-5 accent-primary"
								/>
								{meal.label}
							</label>
						{/each}
					</div>
				</fieldset>

				<fieldset class="space-y-2">
					<legend class="text-base font-medium">Аллергии (жёсткий фильтр)</legend>
					<div class="grid gap-2 sm:grid-cols-3">
						{#each data.allergens as allergen}
							<label class="flex items-center gap-2 text-base">
								<input
									type="checkbox"
									name="allergens"
									value={allergen.code}
									checked={data.profile.allergens.includes(allergen.code)}
									class="size-5 accent-primary"
								/>
								{allergen.label}
							</label>
						{/each}
					</div>
				</fieldset>
			</Card.Content>
		</Card.Root>

		<Card.Root class="reveal" style={`--reveal-delay: ${revealDelay(2)}ms`}>
			<Card.Header>
				<Card.Title class="text-base">Цель и параметры</Card.Title>
				<Card.Description class="text-sm">
					Нужны для расчёта ориентировочной нормы калорий. Влияют на следующую сборку меню.
				</Card.Description>
			</Card.Header>
			<Card.Content class="space-y-5">
				<div class="grid gap-4 sm:grid-cols-3">
					<div class="space-y-2">
						<Label for="sex">Пол</Label>
						<select
							id="sex"
							name="sex"
							class="h-9 w-full rounded-none border border-input bg-background px-3 text-base"
						>
							<option value="" selected={data.profile.sex === null || data.profile.sex === undefined}>
								Не выбрано
							</option>
							{#each data.sexes as option}
								<option value={option.code} selected={data.profile.sex === option.code}>
									{option.label}
								</option>
							{/each}
						</select>
					</div>
					<div class="space-y-2">
						<Label for="goal">Цель</Label>
						<select
							id="goal"
							name="goal"
							class="h-9 w-full rounded-none border border-input bg-background px-3 text-base"
						>
							<option value="" selected={data.profile.goal === null || data.profile.goal === undefined}>
								Не выбрано
							</option>
							{#each data.goals as option}
								<option value={option.code} selected={data.profile.goal === option.code}>
									{option.label}
								</option>
							{/each}
						</select>
					</div>
					<div class="space-y-2">
						<Label for="activity">Активность</Label>
						<select
							id="activity"
							name="activity"
							class="h-9 w-full rounded-none border border-input bg-background px-3 text-base"
						>
							<option
								value=""
								selected={data.profile.activity === null || data.profile.activity === undefined}
							>
								Не выбрано
							</option>
							{#each data.activities as option}
								<option value={option.code} selected={data.profile.activity === option.code}>
									{option.label}
								</option>
							{/each}
						</select>
					</div>
				</div>

				<div class="grid gap-4 sm:grid-cols-3">
					<div class="space-y-2">
						<Label for="age">Возраст, лет</Label>
						<Input
							id="age"
							name="age"
							type="number"
							min="18"
							max="100"
							step="1"
							class="h-9 text-sm"
							value={data.profile.age ?? ''}
						/>
					</div>
					<div class="space-y-2">
						<Label for="heightCm">Рост, см</Label>
						<Input
							id="heightCm"
							name="heightCm"
							type="number"
							min="120"
							max="230"
							step="1"
							class="h-9 text-sm"
							value={data.profile.heightCm ?? ''}
						/>
					</div>
					<div class="space-y-2">
						<Label for="weightKg">Вес, кг</Label>
						<Input
							id="weightKg"
							name="weightKg"
							type="number"
							min="35"
							max="250"
							step="0.1"
							class="h-9 text-sm"
							value={data.profile.weightKg ?? ''}
						/>
					</div>
				</div>

				<div class="border-t pt-4">
					{#if target}
						<p class="text-lg font-semibold">≈ {target.targetCalories} ккал/день</p>
						<p class="text-xs text-muted-foreground">
							Ориентировочная норма. Расчёт не является медицинской рекомендацией.
						</p>
						{#if target.clamped}
							<p class="mt-1 text-xs text-destructive">
								Расчёт был ниже безопасного минимума и поднят до него.
							</p>
						{/if}
					{:else}
						<p class="text-sm text-muted-foreground">
							Заполните пол, возраст, рост, вес, активность и цель, чтобы рассчитать норму.
						</p>
					{/if}
				</div>
			</Card.Content>
		</Card.Root>

		<Card.Root class="reveal" style={`--reveal-delay: ${revealDelay(3)}ms`}>
			<Card.Header>
				<Card.Title class="text-base">Предпочтения</Card.Title>
				<Card.Description class="text-sm">
					Нелюбимые ингредиенты исключают рецепты, любимые — повышают их шансы.
				</Card.Description>
			</Card.Header>
			<Card.Content class="space-y-5">
				<fieldset class="space-y-2">
					<legend class="text-base font-medium">Кухни, которые нравятся</legend>
					<div class="flex flex-wrap gap-4">
						{#each data.cuisines as cuisine}
							<label class="flex items-center gap-2 text-base">
								<input
									type="checkbox"
									name="likedCuisines"
									value={cuisine}
									checked={data.profile.likedCuisines.includes(cuisine)}
									class="size-5 accent-primary"
								/>
								{cuisine}
							</label>
						{/each}
					</div>
					{#if data.cuisines.length === 0}
						<p class="text-sm text-muted-foreground">
							Рецептов пока нет — запустите <code>npm run db:seed</code>.
						</p>
					{/if}
				</fieldset>

				<div class="grid gap-5 md:grid-cols-2">
					<fieldset class="space-y-2">
						<legend class="text-base font-medium">Люблю</legend>
						<Input
							class="h-9 text-sm"
							placeholder="Поиск ингредиента"
							bind:value={likedSearch}
							aria-label="Поиск любимых ингредиентов"
						/>
						<div class="max-h-64 space-y-1 overflow-y-auto rounded-none border p-3">
							{#each likedIngredients as ingredient (ingredient.id)}
								<label class="flex items-center gap-2 text-base">
									<input
										type="checkbox"
										name="likedIngredientIds"
										value={ingredient.id}
										checked={data.profile.likedIngredientIds.includes(ingredient.id)}
										class="size-5 accent-primary"
									/>
									{ingredient.name}
								</label>
							{/each}
						</div>
					</fieldset>

					<fieldset class="space-y-2">
						<legend class="text-base font-medium">Не люблю</legend>
						<Input
							class="h-9 text-sm"
							placeholder="Поиск ингредиента"
							bind:value={dislikedSearch}
							aria-label="Поиск нелюбимых ингредиентов"
						/>
						<div class="max-h-64 space-y-1 overflow-y-auto rounded-none border p-3">
							{#each dislikedIngredients as ingredient (ingredient.id)}
								<label class="flex items-center gap-2 text-base">
									<input
										type="checkbox"
										name="dislikedIngredientIds"
										value={ingredient.id}
										checked={data.profile.dislikedIngredientIds.includes(ingredient.id)}
										class="size-5 accent-primary"
									/>
									{ingredient.name}
								</label>
							{/each}
						</div>
					</fieldset>
				</div>
			</Card.Content>
		</Card.Root>

		<Button type="submit" size="lg" class="text-sm">Сохранить профиль</Button>
	</form>
</div>
