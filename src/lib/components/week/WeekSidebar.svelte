<script lang="ts">
	import { Button, buttonVariants } from '$lib/components/ui/button';
	import { cn } from '$lib/utils';
	import { isCalorieTargetMissed } from '$lib/domain/calorie-target';
	import AnimatedNumber from './AnimatedNumber.svelte';
	import type { PlanStatusView, PlanSummary } from '$lib/domain/types';

	let {
		weekStart,
		plan,
		summary
	}: { weekStart: string; plan: PlanStatusView | null; summary: PlanSummary | null } = $props();

	const generating = $derived(plan?.generating === true);
	const active = $derived(plan?.active === true);
	const targetMissed = $derived(
		summary !== null &&
			summary.targetCalories !== null &&
			isCalorieTargetMissed(summary.averageCaloriesPerDay, summary.targetCalories)
	);
</script>

<aside class="reveal w-full shrink-0 space-y-5 lg:sticky lg:top-8 lg:w-56">
	<div class="space-y-1">
		<p class="text-xs tracking-[0.14em] text-muted-foreground uppercase">Ваш план</p>
		<h1 class="text-2xl font-semibold">Меню на неделю</h1>
	</div>

	<div class="rounded-none border bg-card p-4">
		<p class="text-sm text-muted-foreground">Средне в день</p>
		<p class="mt-1 flex items-baseline gap-1 text-4xl font-semibold tracking-tight">
			{#if summary}
				<span class="text-2xl font-normal text-muted-foreground">≈</span>
				<AnimatedNumber value={summary.averageCaloriesPerDay} />
				<span class="text-sm font-normal text-muted-foreground">ккал</span>
			{:else}
				—
			{/if}
		</p>
		{#if summary}
			<p class="mt-1 text-xs text-muted-foreground">Расчёт примерный</p>
			{#if summary.targetCalories !== null}
				<p
					class={targetMissed
						? 'mt-1 text-xs text-destructive'
						: 'mt-1 text-xs text-muted-foreground'}
				>
					{#if targetMissed}
						Меню вне цели: {summary.averageCaloriesPerDay} из {summary.targetCalories} ккал
					{:else}
						Цель: {summary.targetCalories} ккал/день
					{/if}
				</p>
			{/if}
		{/if}
		<dl class="mt-4 grid grid-cols-3 gap-2 border-t pt-3 text-muted-foreground">
			<div>
				<dt class="text-xs">Блюда</dt>
				<dd class="text-lg text-foreground">{summary ? summary.dishCount : '—'}</dd>
			</div>
			<div>
				<dt class="text-xs">Сред. время</dt>
				<dd class="text-lg text-foreground">
					{summary ? `${summary.averageCookTimeMin} мин` : '—'}
				</dd>
			</div>
			<div>
				<dt class="text-xs">Кухни</dt>
				<dd class="text-lg text-foreground">{summary ? summary.cuisineCount : '—'}</dd>
			</div>
		</dl>
	</div>

	<div class="flex flex-col gap-2">
		<a href="/profile" class={cn(buttonVariants({ size: 'lg' }), 'text-sm')}>
			Изменить предпочтения
		</a>
		<form method="POST" action="?/generate">
			<input type="hidden" name="weekStart" value={weekStart} />
			<Button
				type="submit"
				variant="outline"
				size="lg"
				class="w-full text-sm"
				disabled={generating}
			>
				{generating ? 'Собираем…' : active ? 'Собрать заново' : 'Собрать меню'}
			</Button>
		</form>
	</div>
</aside>
