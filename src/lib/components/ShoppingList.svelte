<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { formatAmount } from '$lib/domain/format';
	import { CATEGORY_LABELS } from '$lib/domain/labels';
	import type { IngredientCategory, ShoppingItem } from '$lib/domain/types';

	let { items, weekStart }: { items: ShoppingItem[]; weekStart: string } = $props();

	let checked = $state<Record<string, boolean>>({});
	let copied = $state(false);

	const storageKey = $derived(`shopping:${weekStart}`);
	const groups = $derived(buildGroups(items));
	const checkedCount = $derived(items.filter((item) => checked[item.ingredientId]).length);

	$effect(() => {
		const key = storageKey;
		try {
			const raw = localStorage.getItem(key);
			checked = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
		} catch {
			checked = {};
		}
	});

	function buildGroups(
		list: ShoppingItem[]
	): Array<{ category: IngredientCategory; items: ShoppingItem[] }> {
		const map = new Map<IngredientCategory, ShoppingItem[]>();
		for (const item of list) {
			const group = map.get(item.category);
			if (group) group.push(item);
			else map.set(item.category, [item]);
		}
		return [...map.entries()].map(([category, groupItems]) => ({
			category,
			items: groupItems
		}));
	}

	function toggle(ingredientId: string, value: boolean) {
		checked = { ...checked, [ingredientId]: value };
		try {
			localStorage.setItem(storageKey, JSON.stringify(checked));
		} catch {
			// localStorage недоступен — не сохраняем отметки.
		}
	}

	async function copyList() {
		const lines: string[] = [];
		for (const group of groups) {
			lines.push(CATEGORY_LABELS[group.category]);
			for (const item of group.items) {
				lines.push(`- ${item.name} — ${formatAmount(item.amount, item.unit)}`);
			}
			lines.push('');
		}
		try {
			await navigator.clipboard.writeText(lines.join('\n').trim());
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			copied = false;
		}
	}
</script>

{#if items.length === 0}
	<div class="rounded-none border bg-card p-6">
		<p class="text-base text-muted-foreground">Список появится после сборки меню.</p>
	</div>
{:else}
	<div class="space-y-4">
		<div class="rounded-none border bg-card p-4 sm:p-5">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div>
					<p class="text-sm text-muted-foreground">Куплено</p>
					<p class="text-xl font-semibold">{checkedCount} из {items.length}</p>
				</div>
				<Button variant="outline" class="text-sm" onclick={copyList}>
					{copied ? 'Скопировано' : 'Скопировать список'}
				</Button>
			</div>
			<div
				class="mt-4 h-2 overflow-hidden rounded-none bg-muted"
				role="progressbar"
				aria-valuemin="0"
				aria-valuemax={items.length}
				aria-valuenow={checkedCount}
				aria-label="Куплено продуктов"
			>
				<div
					class="h-full rounded-none bg-primary transition-all duration-300"
					style={`width: ${(checkedCount / items.length) * 100}%`}
				></div>
			</div>
		</div>

		{#each groups as group (group.category)}
			<section class="rounded-none border bg-card/60 p-4 sm:p-5">
				<h3 class="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
					{CATEGORY_LABELS[group.category]}
				</h3>
				<ul class="mt-2 divide-y divide-border/70">
					{#each group.items as item (item.ingredientId)}
						<li class="flex items-center justify-between gap-4 py-2.5">
							<label class="flex cursor-pointer items-center gap-3 text-base">
								<input
									type="checkbox"
									class="size-5 accent-primary"
									checked={checked[item.ingredientId] ?? false}
									onchange={(event) => toggle(item.ingredientId, event.currentTarget.checked)}
								/>
								<span
									class={checked[item.ingredientId]
										? 'text-muted-foreground line-through'
										: ''}
								>
									{item.name}
								</span>
							</label>
							<span class="text-sm text-muted-foreground">
								{formatAmount(item.amount, item.unit)}
							</span>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	</div>
{/if}
