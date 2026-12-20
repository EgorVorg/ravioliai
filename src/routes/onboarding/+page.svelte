<script lang="ts">
	import { enhance } from '$app/forms';
	import * as Alert from '$lib/components/ui/alert';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { calculateCalorieTarget } from '$lib/domain/calorie-target';
	import type { ActivityLevel, CalorieGoal, Sex } from '$lib/domain/types';
	import {
		Armchair,
		ArrowLeft,
		ArrowRight,
		Barbell,
		BowlFood,
		CalendarBlank,
		CheckCircle,
		Coffee,
		Cookie,
		Fire,
		ForkKnife,
		GenderFemale,
		GenderMale,
		GlobeHemisphereEast,
		Leaf,
		PersonSimple,
		PersonSimpleBike,
		PersonSimpleRun,
		PersonSimpleWalk,
		Plant,
		Ruler,
		Scales,
		Target,
		TrendDown,
		TrendUp,
		UserCircle,
		WarningCircle
	} from 'phosphor-svelte';
	import { untrack, type Component } from 'svelte';

	let { data, form } = $props();
	const initialProfile = untrack(() => data.profile);

	const stepTitles = [
		'Пол',
		'Цель',
		'Параметры тела',
		'Активность',
		'Приёмы пищи',
		'Предпочтения',
		'Аллергии',
		'Итог'
	];
	const stepIcons: Component[] = [
		UserCircle,
		Target,
		PersonSimple,
		Fire,
		BowlFood,
		ForkKnife,
		WarningCircle,
		CheckCircle
	];
	const sexIcons: Record<string, Component> = {
		male: GenderMale,
		female: GenderFemale
	};
	const goalIcons: Record<string, Component> = {
		lose: TrendDown,
		maintain: Scales,
		gain: TrendUp
	};
	const activityIcons: Record<string, Component> = {
		sedentary: Armchair,
		light: PersonSimpleWalk,
		moderate: PersonSimpleBike,
		high: PersonSimpleRun,
		very_high: Barbell
	};
	const mealIcons: Record<string, Component> = {
		breakfast: Coffee,
		lunch: BowlFood,
		dinner: ForkKnife,
		snack: Cookie
	};
	const dietIcons: Record<string, Component> = {
		none: ForkKnife,
		vegetarian: Leaf,
		vegan: Plant
	};

	let step = $state(0);
	let stepError = $state('');
	let sex = $state(initialProfile.sex ?? '');
	let goal = $state(initialProfile.goal ?? '');
	let age = $state(initialProfile.age?.toString() ?? '');
	let heightCm = $state(initialProfile.heightCm?.toString() ?? '');
	let weightKg = $state(initialProfile.weightKg?.toString() ?? '');
	let activity = $state(initialProfile.activity ?? '');
	let meals = $state<string[]>([...initialProfile.meals]);
	let servings = $state(String(initialProfile.servings));
	let diet = $state(initialProfile.diet);
	let likedCuisines = $state<string[]>([...initialProfile.likedCuisines]);
	let allergens = $state<string[]>([...initialProfile.allergens]);

	const CurrentIcon = $derived(stepIcons[step] ?? UserCircle);
	const target = $derived.by(() => {
		if (!sex || !goal || !activity) return null;
		return calculateCalorieTarget({
			sex: sex as Sex,
			age: parseNumber(age),
			heightCm: parseNumber(heightCm),
			weightKg: parseNumber(weightKg),
			activity: activity as ActivityLevel,
			goal: goal as CalorieGoal
		});
	});
	const selectedMeals = $derived(
		data.meals
			.filter((meal) => meals.includes(meal.code))
			.map((meal) => meal.label)
			.join(', ')
	);
	const selectedAllergens = $derived(
		data.allergens
			.filter((allergen) => allergens.includes(allergen.code))
			.map((allergen) => allergen.label)
			.join(', ')
	);

	function parseNumber(value: string): number | null {
		const trimmed = value.trim();
		if (trimmed === '') return null;
		const parsed = Number(trimmed);
		return Number.isFinite(parsed) ? parsed : null;
	}

	function inputValue(event: Event): string {
		return (event.currentTarget as HTMLInputElement).value;
	}

	function validateStep(current: number): string | null {
		switch (current) {
			case 0:
				return sex ? null : 'Выберите пол.';
			case 1:
				return goal ? null : 'Выберите цель.';
			case 2: {
				const ageValue = parseNumber(age);
				if (ageValue === null || !Number.isInteger(ageValue) || ageValue < 18 || ageValue > 100) {
					return 'Возраст должен быть целым числом от 18 до 100 лет.';
				}
				const heightValue = parseNumber(heightCm);
				if (
					heightValue === null ||
					!Number.isInteger(heightValue) ||
					heightValue < 120 ||
					heightValue > 230
				) {
					return 'Рост должен быть целым числом от 120 до 230 см.';
				}
				const weightValue = parseNumber(weightKg);
				if (weightValue === null || weightValue < 35 || weightValue > 250) {
					return 'Вес должен быть числом от 35 до 250 кг.';
				}
				return null;
			}
			case 3:
				return activity ? null : 'Выберите уровень активности.';
			case 4: {
				if (meals.length === 0) return 'Выберите хотя бы один приём пищи.';
				const servingsValue = parseNumber(servings);
				if (
					servingsValue === null ||
					!Number.isInteger(servingsValue) ||
					servingsValue < 1 ||
					servingsValue > 12
				) {
					return 'Порций на приём пищи: целое число от 1 до 12.';
				}
				return null;
			}
			case 5:
				return diet ? null : 'Выберите тип питания.';
			default:
				return null;
		}
	}

	function nextStep() {
		const error = validateStep(step);
		if (error) {
			stepError = error;
			return;
		}
		stepError = '';
		step = Math.min(stepTitles.length - 1, step + 1);
	}

	function previousStep() {
		stepError = '';
		step = Math.max(0, step - 1);
	}

	function optionLabel(options: { code: string; label: string }[], code: string): string {
		return options.find((option) => option.code === code)?.label ?? '—';
	}

	function cardClass(selected: boolean): string {
		return `flex cursor-pointer items-start gap-3 rounded-none border p-4 transition-colors focus-within:ring-1 focus-within:ring-ring sm:items-center ${
			selected ? 'border-primary bg-primary/10' : 'border-input bg-card hover:border-primary/60'
		}`;
	}
</script>

<div class="mx-auto max-w-3xl space-y-6">
	<div class="flex items-center justify-between gap-4">
		<span class="text-lg font-semibold">RavioliAI</span>
		{#if data.onboardingCompleted}
			<a href="/profile" class="text-sm text-muted-foreground underline">Отмена</a>
		{/if}
	</div>

	<div class="border bg-card p-5 sm:p-6">
		<div class="flex items-start gap-4">
			<CurrentIcon size={36} class="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
			<div class="min-w-0">
				<p class="text-xs tracking-[0.14em] text-muted-foreground uppercase">
					Шаг {step + 1} из {stepTitles.length}
				</p>
				<h1 class="mt-1 text-2xl font-semibold">{stepTitles[step]}</h1>
			</div>
		</div>
		<div
			class="mt-4 h-1.5 overflow-hidden rounded-none bg-muted"
			role="progressbar"
			aria-valuemin="1"
			aria-valuemax={stepTitles.length}
			aria-valuenow={step + 1}
			aria-label="Прогресс брифинга"
		>
			<div
				class="h-full rounded-none bg-primary transition-all"
				style={`width: ${((step + 1) / stepTitles.length) * 100}%`}
			></div>
		</div>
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

	{#if stepError}
		<Alert.Root variant="destructive">
			<Alert.Title>Проверьте ответ</Alert.Title>
			<Alert.Description>{stepError}</Alert.Description>
		</Alert.Root>
	{/if}

	<form method="POST" use:enhance class="space-y-6">
		<section hidden={step !== 0} class="space-y-4">
			<p class="text-base text-muted-foreground">Кто вы? Это нужно для ориентировочного расчёта нормы.</p>
			<div class="grid gap-3 sm:grid-cols-2">
				{#each data.sexes as option (option.code)}
					{@const Icon = sexIcons[option.code] ?? GenderMale}
					<label class={cardClass(sex === option.code)}>
						<input
							type="radio"
							name="sex"
							value={option.code}
							bind:group={sex}
							class="sr-only"
						/>
						<Icon size={28} aria-hidden="true" />
						<span class="text-base font-medium">{option.label}</span>
					</label>
				{/each}
			</div>
		</section>

		<section hidden={step !== 1} class="space-y-4">
			<p class="text-base text-muted-foreground">
				Цель задаёт, сколько калорий прибавить или убрать относительно поддержания веса.
			</p>
			<div class="grid gap-3">
				{#each data.goals as option (option.code)}
					{@const Icon = goalIcons[option.code] ?? Target}
					<label class={cardClass(goal === option.code)}>
						<input
							type="radio"
							name="goal"
							value={option.code}
							bind:group={goal}
							class="sr-only"
						/>
						<Icon size={28} aria-hidden="true" />
						<span class="text-base font-medium">{option.label}</span>
					</label>
				{/each}
			</div>
		</section>

		<section hidden={step !== 2} class="space-y-4">
			<p class="text-base text-muted-foreground">
				Эти данные нужны для расчёта базового обмена: чем больше тело и меньше возраст, тем выше
				расход.
			</p>
			<div class="grid gap-4 sm:grid-cols-3">
				<div class="space-y-2">
					<Label for="onboarding-age" class="flex items-center gap-2 text-sm">
						<CalendarBlank size={18} aria-hidden="true" />
						Возраст, лет
					</Label>
					<Input
						id="onboarding-age"
						name="age"
						type="number"
						min="18"
						max="100"
						step="1"
						class="h-10 text-base"
						value={age}
						oninput={(event) => (age = inputValue(event))}
					/>
				</div>
				<div class="space-y-2">
					<Label for="onboarding-height" class="flex items-center gap-2 text-sm">
						<Ruler size={18} aria-hidden="true" />
						Рост, см
					</Label>
					<Input
						id="onboarding-height"
						name="heightCm"
						type="number"
						min="120"
						max="230"
						step="1"
						class="h-10 text-base"
						value={heightCm}
						oninput={(event) => (heightCm = inputValue(event))}
					/>
				</div>
				<div class="space-y-2">
					<Label for="onboarding-weight" class="flex items-center gap-2 text-sm">
						<Scales size={18} aria-hidden="true" />
						Вес, кг
					</Label>
					<Input
						id="onboarding-weight"
						name="weightKg"
						type="number"
						min="35"
						max="250"
						step="0.1"
						class="h-10 text-base"
						value={weightKg}
						oninput={(event) => (weightKg = inputValue(event))}
					/>
				</div>
			</div>
		</section>

		<section hidden={step !== 3} class="space-y-4">
			<p class="text-base text-muted-foreground">
				Выберите, насколько вы активны в обычную неделю. Тренировки и физическая работа
				учитываются вместе.
			</p>
			<div class="grid gap-3">
				{#each data.activities as option (option.code)}
					{@const Icon = activityIcons[option.code] ?? Armchair}
					<label class={cardClass(activity === option.code)}>
						<input
							type="radio"
							name="activity"
							value={option.code}
							bind:group={activity}
							class="sr-only"
						/>
						<Icon size={28} class="shrink-0" aria-hidden="true" />
						<span class="min-w-0">
							<span class="block text-base font-medium">{option.label}</span>
							<span class="block text-sm text-muted-foreground">{option.description}</span>
						</span>
					</label>
				{/each}
			</div>
		</section>

		<section hidden={step !== 4} class="space-y-5">
			<fieldset class="space-y-3">
				<legend class="text-base font-medium">Какие приёмы пищи планировать</legend>
				<div class="grid gap-3 sm:grid-cols-2">
					{#each data.meals as option (option.code)}
						{@const Icon = mealIcons[option.code] ?? BowlFood}
						<label class={cardClass(meals.includes(option.code))}>
							<input
								type="checkbox"
								name="meals"
								value={option.code}
								bind:group={meals}
								class="sr-only"
							/>
							<Icon size={26} aria-hidden="true" />
							<span class="text-base font-medium">{option.label}</span>
						</label>
					{/each}
				</div>
			</fieldset>

			<div class="max-w-xs space-y-2">
				<Label for="onboarding-servings" class="flex items-center gap-2 text-sm">
					<ForkKnife size={18} aria-hidden="true" />
					Порций на приём пищи
				</Label>
				<Input
					id="onboarding-servings"
					name="servings"
					type="number"
					min="1"
					max="12"
					step="1"
					class="h-10 text-base"
					value={servings}
					oninput={(event) => (servings = inputValue(event))}
				/>
				<p class="text-xs text-muted-foreground">
					Дневная норма распределяется между выбранными приёмами и не уменьшается, если приёмов
					меньше.
				</p>
			</div>
		</section>

		<section hidden={step !== 5} class="space-y-5">
			<fieldset class="space-y-3">
				<legend class="text-base font-medium">Как вы обычно питаетесь</legend>
				<div class="grid gap-3 sm:grid-cols-3">
					{#each data.diets as option (option.code)}
						{@const Icon = dietIcons[option.code] ?? ForkKnife}
						<label class={cardClass(diet === option.code)}>
							<input
								type="radio"
								name="diet"
								value={option.code}
								bind:group={diet}
								class="sr-only"
							/>
							<Icon size={26} aria-hidden="true" />
							<span class="text-base font-medium">{option.label}</span>
						</label>
					{/each}
				</div>
			</fieldset>

			<fieldset class="space-y-3">
				<legend class="text-base font-medium">Любимые кухни</legend>
				{#if data.cuisines.length > 0}
					<div class="flex flex-wrap gap-2">
						{#each data.cuisines as cuisine (cuisine)}
							<label
								class={`flex cursor-pointer items-center gap-2 rounded-none border px-3 py-2 text-sm transition-colors focus-within:ring-1 focus-within:ring-ring ${
									likedCuisines.includes(cuisine)
										? 'border-primary bg-primary/10'
										: 'border-input bg-card hover:border-primary/60'
								}`}
							>
								<input
									type="checkbox"
									name="likedCuisines"
									value={cuisine}
									bind:group={likedCuisines}
									class="sr-only"
								/>
								<GlobeHemisphereEast size={18} aria-hidden="true" />
								{cuisine}
							</label>
						{/each}
					</div>
					<p class="text-xs text-muted-foreground">Можно пропустить.</p>
				{:else}
					<p class="text-sm text-muted-foreground">Кухни появятся после загрузки каталога рецептов.</p>
				{/if}
			</fieldset>
			<p class="text-xs text-muted-foreground">
				Любимые и нелюбимые продукты и ограничение по времени готовки можно указать позже в
				профиле.
			</p>
		</section>

		<section hidden={step !== 6} class="space-y-4">
			<p class="text-base text-muted-foreground">
				Аллергии — жёсткий фильтр: рецепты с этими продуктами не будут предлагаться. Если
				аллергий нет, ничего не выбирайте.
			</p>
			<div class="grid gap-2 sm:grid-cols-2">
				{#each data.allergens as option (option.code)}
					<label class={cardClass(allergens.includes(option.code))}>
						<input
							type="checkbox"
							name="allergens"
							value={option.code}
							bind:group={allergens}
							class="sr-only"
						/>
						<WarningCircle size={22} class="shrink-0" aria-hidden="true" />
						<span class="text-base">{option.label}</span>
					</label>
				{/each}
			</div>
		</section>

		<section hidden={step !== 7} class="space-y-5">
			<p class="text-base text-muted-foreground">
				Проверьте ответы. Профиль заполнится автоматически; новые параметры применятся при
				следующей сборке меню.
			</p>

			<div class="border bg-background/40 p-4">
				<p class="text-sm text-muted-foreground">Ориентировочная норма</p>
				{#if target}
					<p class="mt-1 text-4xl font-semibold tracking-tight">
						≈ {target.targetCalories} <span class="text-base font-normal text-muted-foreground">ккал/день</span>
					</p>
					{#if target.clamped}
						<p class="mt-2 text-sm text-destructive">
							Расчёт был ниже безопасного минимума и поднят до него.
						</p>
					{/if}
				{:else}
					<p class="mt-1 text-lg font-medium">Недостаточно данных для расчёта</p>
				{/if}
				<p class="mt-3 text-xs text-muted-foreground">
					Расчёт ориентировочный и не является медицинской рекомендацией.
				</p>
			</div>

			<dl class="grid gap-x-6 gap-y-3 sm:grid-cols-2">
				<div>
					<dt class="text-xs text-muted-foreground">Пол</dt>
					<dd class="text-base">{optionLabel(data.sexes, sex)}</dd>
				</div>
				<div>
					<dt class="text-xs text-muted-foreground">Цель</dt>
					<dd class="text-base">{optionLabel(data.goals, goal)}</dd>
				</div>
				<div>
					<dt class="text-xs text-muted-foreground">Возраст, рост, вес</dt>
					<dd class="text-base">{age} лет · {heightCm} см · {weightKg} кг</dd>
				</div>
				<div>
					<dt class="text-xs text-muted-foreground">Активность</dt>
					<dd class="text-base">{optionLabel(data.activities, activity)}</dd>
				</div>
				<div>
					<dt class="text-xs text-muted-foreground">Приёмы пищи</dt>
					<dd class="text-base">
						{selectedMeals || '—'} · {servings} порц. на приём
					</dd>
				</div>
				<div>
					<dt class="text-xs text-muted-foreground">Питание</dt>
					<dd class="text-base">{optionLabel(data.diets, diet)}</dd>
				</div>
				<div>
					<dt class="text-xs text-muted-foreground">Кухни</dt>
					<dd class="text-base">{likedCuisines.length > 0 ? likedCuisines.join(', ') : 'не выбраны'}</dd>
				</div>
				<div>
					<dt class="text-xs text-muted-foreground">Аллергии</dt>
					<dd class="text-base">{selectedAllergens || 'нет'}</dd>
				</div>
			</dl>
		</section>

		<div class="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
			{#if step > 0}
				<Button type="button" variant="outline" size="lg" class="text-sm" onclick={previousStep}>
					<ArrowLeft size={18} aria-hidden="true" />
					Назад
				</Button>
			{:else}
				<span></span>
			{/if}

			{#if step < stepTitles.length - 1}
				<Button type="button" size="lg" class="text-sm" onclick={nextStep}>
					Далее
					<ArrowRight size={18} aria-hidden="true" />
				</Button>
			{:else}
				<Button type="submit" size="lg" class="text-sm">
					<CheckCircle size={18} aria-hidden="true" />
					Сохранить и перейти к меню
				</Button>
			{/if}
		</div>
	</form>
</div>
