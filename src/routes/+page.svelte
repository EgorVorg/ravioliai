<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import * as Alert from '$lib/components/ui/alert';
	import { Badge } from '$lib/components/ui/badge';
	import { Button, buttonVariants } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import * as Tabs from '$lib/components/ui/tabs';
	import ShoppingList from '$lib/components/ShoppingList.svelte';
	import { addDays } from '$lib/domain/dates';
	import { MEAL_LABELS } from '$lib/domain/labels';

	let { data, form } = $props();

	let tab = $state('menu');

	const days = $derived(
		data.weekDates.map((date, index) => ({
			date,
			index,
			slots: data.slots.filter((slot) => slot.dayIndex === index)
		}))
	);

	function formatDay(date: string): string {
		return new Intl.DateTimeFormat('ru-RU', {
			weekday: 'long',
			day: 'numeric',
			month: 'long'
		}).format(new Date(`${date}T12:00:00`));
	}

	function formatRange(weekStart: string): string {
		const formatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
		return `${formatter.format(new Date(`${weekStart}T12:00:00`))} — ${formatter.format(
			new Date(`${addDays(weekStart, 6)}T12:00:00`)
		)}`;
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

<div class="space-y-6">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<div class="space-y-1">
			<h1 class="text-2xl font-semibold">Меню на неделю</h1>
			<p class="text-sm text-muted-foreground">{formatRange(data.weekStart)}</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<a
				href={`/?week=${addDays(data.weekStart, -7)}`}
				class={buttonVariants({ variant: 'outline', size: 'sm' })}
			>
				← Предыдущая
			</a>
			<a
				href={`/?week=${addDays(data.weekStart, 7)}`}
				class={buttonVariants({ variant: 'outline', size: 'sm' })}
			>
				Следующая →
			</a>
			<form method="POST" action="?/generate">
				<input type="hidden" name="weekStart" value={data.weekStart} />
				<Button type="submit" disabled={data.plan?.generating === true}>
					{data.plan?.generating
						? 'Собираем…'
						: data.plan?.active
							? 'Пересобрать'
							: 'Собрать меню'}
				</Button>
			</form>
		</div>
	</div>

	{#if form && 'message' in form}
		<Alert.Root variant="destructive">
			<Alert.Title>Не получилось</Alert.Title>
			<Alert.Description>{form.message}</Alert.Description>
		</Alert.Root>
	{/if}

	{#if data.plan?.generating}
		<Alert.Root>
			<Alert.Title>Собираем меню…</Alert.Title>
			<Alert.Description>
				Подбор блюд занимает несколько секунд. Если ранее меню уже было собрано, оно остаётся
				ниже до готовности нового.
			</Alert.Description>
		</Alert.Root>
	{/if}

	{#if data.plan?.lastError}
		<Alert.Root variant="destructive">
			<Alert.Title>Последняя попытка не удалась</Alert.Title>
			<Alert.Description>{data.plan.lastError}</Alert.Description>
		</Alert.Root>
	{/if}

	{#if !data.plan?.active}
		<Card.Root>
			<Card.Header>
				<Card.Title>Меню ещё не собрано</Card.Title>
				<Card.Description>
					Проверьте <a href="/profile" class="underline">профиль</a> и нажмите «Собрать меню».
					Первый запуск требует загруженной базы рецептов.
				</Card.Description>
			</Card.Header>
		</Card.Root>
	{/if}

	<Tabs.Root bind:value={tab}>
		<Tabs.List>
			<Tabs.Trigger value="menu">Меню</Tabs.Trigger>
			<Tabs.Trigger value="shopping">Покупки</Tabs.Trigger>
		</Tabs.List>
		<Tabs.Content value="menu">
	<div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
		{#each days as day (day.date)}
			<Card.Root class="h-full">
				<Card.Header>
					<Card.Title class="text-base capitalize">{formatDay(day.date)}</Card.Title>
				</Card.Header>
				<Card.Content class="space-y-3">
					{#if day.slots.length === 0}
						<p class="text-sm text-muted-foreground">Меню ещё не собрано.</p>
					{:else}
						{#each day.slots as slot (slot.meal)}
							<div class="space-y-1 border-b border-dashed pb-2 last:border-0 last:pb-0">
								<Badge variant="outline">{MEAL_LABELS[slot.meal]}</Badge>
								<div>
									<a
										href={`/recipes/${slot.recipeId}`}
										class="text-sm font-medium hover:underline"
									>
										{slot.title}
									</a>
								</div>
								<p class="text-xs text-muted-foreground">{slot.cookTimeMin} мин</p>
							</div>
						{/each}
					{/if}
				</Card.Content>
			</Card.Root>
		{/each}
	</div>
		</Tabs.Content>
		<Tabs.Content value="shopping">
			<ShoppingList items={data.shopping ?? []} weekStart={data.weekStart} />
		</Tabs.Content>
	</Tabs.Root>
</div>
