<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { tick } from 'svelte';
	import * as Alert from '$lib/components/ui/alert';
	import * as Card from '$lib/components/ui/card';
	import { buttonVariants } from '$lib/components/ui/button';
	import * as Tabs from '$lib/components/ui/tabs';
	import DayRow from '$lib/components/week/DayRow.svelte';
	import RecipeDialog from '$lib/components/week/RecipeDialog.svelte';
	import ReplaceDishDialog from '$lib/components/week/ReplaceDishDialog.svelte';
	import WeekSidebar from '$lib/components/week/WeekSidebar.svelte';
	import ShoppingList from '$lib/components/ShoppingList.svelte';
	import { addDays } from '$lib/domain/dates';
	import { cn } from '$lib/utils';
	import type { Meal, PlanSlotView, RecipeDetailView } from '$lib/domain/types';

	let { data, form } = $props();

	let tab = $state('menu');
	let replaceTarget = $state<{ dayIndex: number; meal: Meal; date: string } | null>(null);
	let selectedRecipe = $state<RecipeDetailView | null>(null);
	let recipeTrigger: HTMLButtonElement | null = null;

	const active = $derived(data.plan?.active === true);
	const generating = $derived(data.plan?.generating === true);

	const days = $derived(
		data.weekDates.map((date, index) => ({
			date,
			index,
			slots: data.slots.filter((slot) => slot.dayIndex === index)
		}))
	);

	function formatRange(weekStart: string): string {
		const formatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
		return `${formatter.format(new Date(`${weekStart}T12:00:00`))} — ${formatter.format(
			new Date(`${addDays(weekStart, 6)}T12:00:00`)
		)}`;
	}

	function openReplace(slot: PlanSlotView, date: string) {
		replaceTarget = { dayIndex: slot.dayIndex, meal: slot.meal, date };
	}

	function openRecipe(slot: PlanSlotView, trigger: HTMLButtonElement) {
		recipeTrigger = trigger;
		selectedRecipe = data.recipeDetails[slot.recipeId] ?? null;
	}

	async function closeRecipe() {
		selectedRecipe = null;
		const trigger = recipeTrigger;
		recipeTrigger = null;
		await tick();
		trigger?.focus({ preventScroll: true });
	}

	$effect(() => {
		const weekStart = data.weekStart;
		if (!data.plan?.generating) return;

		let stopped = false;
		const timer = setInterval(async () => {
			try {
				const response = await fetch(`/api/plans/${weekStart}/status`);
				if (!response.ok) return;
				const status = (await response.json()) as { generating: boolean };
				if (!status.generating && !stopped) {
					clearInterval(timer);
					await invalidateAll();
				}
			} catch {
				// Сеть может моргнуть; следующий тик повторит запрос.
			}
		}, 1500);

		return () => {
			stopped = true;
			clearInterval(timer);
		};
	});
</script>

<div class="flex flex-col gap-8 lg:flex-row lg:items-start">
	<WeekSidebar weekStart={data.weekStart} plan={data.plan} summary={data.summary} />

	<div class="min-w-0 flex-1">
		<Tabs.Root bind:value={tab} class="gap-4">
			<div class="reveal flex flex-wrap items-center gap-x-4 gap-y-2">
				<Tabs.List>
					<Tabs.Trigger value="menu" class="text-sm">Меню</Tabs.Trigger>
					<Tabs.Trigger value="shopping" class="text-sm">Покупки</Tabs.Trigger>
				</Tabs.List>
				<div class="flex items-center gap-2">
					<a
						href={`/?week=${addDays(data.weekStart, -7)}`}
						class={cn(buttonVariants({ variant: 'outline', size: 'icon' }), 'text-base')}
						aria-label="Предыдущая неделя"
					>
						←
					</a>
					<span class="text-sm font-medium whitespace-nowrap">
						{formatRange(data.weekStart)}
					</span>
					<a
						href={`/?week=${addDays(data.weekStart, 7)}`}
						class={cn(buttonVariants({ variant: 'outline', size: 'icon' }), 'text-base')}
						aria-label="Следующая неделя"
					>
						→
					</a>
				</div>
			</div>

			{#if form && 'message' in form}
				<Alert.Root variant="destructive">
					<Alert.Title>Не получилось</Alert.Title>
					<Alert.Description>{form.message}</Alert.Description>
				</Alert.Root>
			{/if}

			{#if generating}
				<Alert.Root>
					<Alert.Title>Собираем меню…</Alert.Title>
					<Alert.Description>
						Подбор блюд занимает несколько секунд. Если ранее меню уже было собрано, оно
						остаётся ниже до готовности нового.
					</Alert.Description>
				</Alert.Root>
			{/if}

			{#if data.plan?.lastError}
				<Alert.Root variant="destructive">
					<Alert.Title>Последняя попытка не удалась</Alert.Title>
					<Alert.Description>{data.plan.lastError}</Alert.Description>
				</Alert.Root>
			{/if}

			<Tabs.Content value="menu" class="space-y-4">
				{#if tab === 'menu'}
					{#if active}
					{#if data.slots.length > 0}
						<div class="rounded-none border bg-card/40 px-4 sm:px-5">
							{#each days as day (day.date)}
								{#if day.slots.length > 0}
									<DayRow
										date={day.date}
										dayIndex={day.index}
										slots={day.slots}
										recipeDetails={data.recipeDetails}
										disabled={generating}
										onReplace={(slot) => openReplace(slot, day.date)}
										onOpen={openRecipe}
									/>
								{/if}
							{/each}
						</div>
					{:else}
						<Card.Root class="reveal">
							<Card.Header>
								<Card.Title>В меню пока нет блюд</Card.Title>
								<Card.Description>Соберите меню заново.</Card.Description>
							</Card.Header>
						</Card.Root>
					{/if}
				{:else if generating}
					<div class="reveal space-y-4" aria-label="Собираем меню">
						{#each days as day (day.date)}
							<div class="animate-pulse space-y-3 rounded-none border p-4">
								<div class="h-4 w-40 rounded-none bg-muted"></div>
								<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
									{#each Array(3) as _}
										<div class="h-16 rounded-none bg-muted"></div>
									{/each}
								</div>
							</div>
						{/each}
					</div>
				{:else}
					<Card.Root class="reveal">
						<Card.Header>
							<Card.Title>Меню ещё не собрано</Card.Title>
							<Card.Description>
								Проверьте <a href="/profile" class="underline">профиль</a> и нажмите «Собрать
								меню». Первый запуск требует загруженной базы рецептов.
							</Card.Description>
						</Card.Header>
					</Card.Root>
				{/if}
				{/if}
			</Tabs.Content>

			<Tabs.Content value="shopping">
				{#if tab === 'shopping'}
					<ShoppingList
						items={data.shopping ?? []}
						weekStart={data.weekStart}
						stores={data.stores}
						ingredients={data.ingredients}
						profile={data.profile}
					/>
				{/if}
			</Tabs.Content>
		</Tabs.Root>
	</div>
</div>

<ReplaceDishDialog
	target={replaceTarget}
	weekStart={data.weekStart}
	onClose={() => (replaceTarget = null)}
/>

<RecipeDialog recipe={selectedRecipe} onClose={closeRecipe} />
