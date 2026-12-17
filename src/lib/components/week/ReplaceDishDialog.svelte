<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import RecipeImage from '$lib/components/RecipeImage.svelte';
	import { MEAL_LABELS } from '$lib/domain/labels';
	import type { Meal, ReplacementCandidate } from '$lib/domain/types';
	import { replacementActionError, replacementPlaceholder } from './replace-dialog-state';

	interface ReplaceTarget {
		dayIndex: number;
		meal: Meal;
		date: string;
	}

	let {
		target,
		weekStart,
		onClose
	}: {
		target: ReplaceTarget | null;
		weekStart: string;
		onClose: () => void;
	} = $props();

	let open = $state(false);
	let search = $state('');
	let loading = $state(false);
	let error = $state<string | null>(null);
	let candidates = $state<ReplacementCandidate[]>([]);
	let submitting = $state(false);
	let loadId = 0;

	$effect(() => {
		const current = target;
		open = current !== null;
		if (!current) {
			loadId++;
			loading = false;
			return;
		}

		const id = ++loadId;
		search = '';
		error = null;
		candidates = [];
		loading = true;
		fetch(
			`/api/plans/${weekStart}/replacement-candidates?dayIndex=${current.dayIndex}&meal=${current.meal}`
		)
			.then(async (response) => {
				const body = (await response.json().catch(() => ({}))) as {
					candidates?: ReplacementCandidate[];
					error?: string;
				};
				if (id !== loadId) return;
				if (!response.ok) {
					error = body.error ?? 'Не удалось загрузить список блюд.';
				} else {
					candidates = body.candidates ?? [];
				}
			})
			.catch(() => {
				if (id === loadId) error = 'Не удалось загрузить список блюд.';
			})
			.finally(() => {
				if (id === loadId) loading = false;
			});
	});

	const filtered = $derived(
		candidates.filter((candidate) =>
			candidate.title.toLowerCase().includes(search.trim().toLowerCase())
		)
	);

	const placeholder = $derived(
		replacementPlaceholder({ loading, candidatesCount: candidates.length, error })
	);

	const dayLabel = $derived(
		target
			? new Intl.DateTimeFormat('ru-RU', {
					weekday: 'long',
					day: 'numeric',
					month: 'long'
				}).format(new Date(`${target.date}T12:00:00`))
			: ''
	);

	const handleReplace: SubmitFunction = () => {
		submitting = true;
		error = null;
		return async ({ result, update }) => {
			submitting = false;
			if (result.type === 'success') {
				await update({ reset: false });
				onClose();
				return;
			}
			if (result.type === 'failure') await update({ reset: false });
			error = replacementActionError(result) ?? 'Не удалось заменить блюдо.';
		};
	};
</script>

<Dialog.Root
	bind:open
	onOpenChange={(next) => {
		if (!next) onClose();
	}}
>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title class="text-lg">Заменить блюдо</Dialog.Title>
			<Dialog.Description class="text-sm text-muted-foreground">
				{#if target}
					{MEAL_LABELS[target.meal]}, {dayLabel}. Выберите другое блюдо — меню, сводка и список
					покупок обновятся.
				{/if}
			</Dialog.Description>
		</Dialog.Header>

		{#if target}
			<div class="space-y-3">
				<div class="space-y-1">
					<label for="replace-search" class="text-sm font-medium">Поиск</label>
					<Input
						id="replace-search"
						placeholder="Название блюда"
						class="h-9 text-sm"
						bind:value={search}
					/>
				</div>

				{#if error}
					<p
						class="rounded-none border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
						role="alert"
					>
						{error}
					</p>
				{/if}

				{#if placeholder === 'loading'}
					<div class="space-y-2" aria-live="polite">
						{#each Array(4) as _}
							<div class="h-14 animate-pulse rounded-none bg-muted"></div>
						{/each}
						<p class="sr-only">Загружаем блюда…</p>
					</div>
				{:else if placeholder === 'empty'}
					<p class="text-sm text-muted-foreground">
						Подходящих блюд нет. Добавьте рецепты или измените предпочтения.
					</p>
				{:else if placeholder === 'list'}
					<form method="POST" action="?/replace" use:enhance={handleReplace}>
						<input type="hidden" name="weekStart" value={weekStart} />
						<input type="hidden" name="dayIndex" value={target.dayIndex} />
						<input type="hidden" name="meal" value={target.meal} />
						{#if filtered.length === 0}
							<p class="text-sm text-muted-foreground">Ничего не найдено.</p>
						{:else}
							<div class="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
								{#each filtered as candidate (candidate.id)}
									<button
										type="submit"
										name="recipeId"
										value={candidate.id}
										disabled={submitting}
										class="flex w-full items-center gap-3 rounded-none border bg-card p-2 text-left transition hover:border-foreground/30 hover:bg-muted/50 disabled:opacity-60"
									>
										<RecipeImage
											recipeId={candidate.id}
											class="size-12 shrink-0 rounded-none"
										/>
										<span class="min-w-0 flex-1">
											<span class="block truncate text-sm font-medium">
												{candidate.title}
											</span>
											<span class="mt-0.5 block text-xs text-muted-foreground">
												{candidate.cookTimeMin} мин · {candidate.cuisine} · ≈ {candidate.caloriesPerServing}
												ккал
											</span>
										</span>
									</button>
								{/each}
							</div>
						{/if}
					</form>
				{/if}
			</div>
		{/if}

		<Dialog.Footer>
			<Button type="button" variant="outline" class="text-sm" onclick={onClose} disabled={submitting}>
				Отмена
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
