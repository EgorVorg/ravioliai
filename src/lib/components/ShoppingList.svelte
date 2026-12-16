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
	<p class="text-sm text-muted-foreground">Список появится после сборки меню.</p>
{:else}
	<div class="space-y-4">
		<div class="flex justify-end">
			<Button variant="outline" size="sm" onclick={copyList}>
				{copied ? 'Скопировано' : 'Скопировать список'}
			</Button>
		</div>
		{#each groups as group (group.category)}
			<div class="space-y-1">
				<h3 class="text-sm font-semibold">{CATEGORY_LABELS[group.category]}</h3>
				<ul class="space-y-1">
					{#each group.items as item (item.ingredientId)}
						<li
							class="flex items-center justify-between gap-4 border-b border-dashed py-1 text-sm last:border-0"
						>
							<label class="flex cursor-pointer items-center gap-2">
								<input
									type="checkbox"
									class="size-4 accent-primary"
									checked={checked[item.ingredientId] ?? false}
									onchange={(event) => toggle(item.ingredientId, event.currentTarget.checked)}
								/>
								<span class={checked[item.ingredientId] ? 'line-through' : ''}>
									{item.name}
								</span>
							</label>
							<span class="text-muted-foreground">
								{formatAmount(item.amount, item.unit)}
							</span>
						</li>
					{/each}
				</ul>
			</div>
		{/each}
	</div>
{/if}
