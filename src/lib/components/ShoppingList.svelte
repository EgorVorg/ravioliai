<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { formatAmount } from '$lib/domain/format';
	import { revealDelay } from '$lib/motion';
	import { CATEGORY_LABELS } from '$lib/domain/labels';
	import {
		resolveStoreSelection,
		storeHasIngredient,
		suggestedSubstitutes
	} from '$lib/domain/store-assortment';
	import type {
		Ingredient,
		IngredientCategory,
		ProfileSnapshot,
		ShoppingItem,
		Store
	} from '$lib/domain/types';

	let {
		items,
		weekStart,
		stores,
		ingredients,
		profile
	}: {
		items: ShoppingItem[];
		weekStart: string;
		stores: Store[];
		ingredients: Ingredient[];
		profile: ProfileSnapshot;
	} = $props();

	let checked = $state<Record<string, boolean>>({});
	let copied = $state(false);
	let selectedStoreId = $state('');

	const storageKey = $derived(`shopping:${weekStart}`);
	const storeStorageKey = $derived(`shoppingStore:${weekStart}`);
	const groups = $derived(buildGroups(items));
	const selectedStore = $derived(stores.find((store) => store.id === selectedStoreId) ?? null);
	const checkedCount = $derived(items.filter((item) => checked[item.ingredientId]).length);

	$effect(() => {
		const key = storeStorageKey;
		try {
			const raw = localStorage.getItem(key);
			const resolved = resolveStoreSelection(stores, raw);
			selectedStoreId = resolved;
			if (!resolved && raw) localStorage.removeItem(key);
		} catch {
			selectedStoreId = '';
		}
	});

	function chooseStore(id: string) {
		selectedStoreId = id;
		try {
			if (id) localStorage.setItem(storeStorageKey, id);
			else localStorage.removeItem(storeStorageKey);
		} catch {
			// localStorage недоступен — выбор не сохраняем.
		}
	}

	function substitutesFor(ingredientId: string): Ingredient[] {
		const store = selectedStore;
		if (!store) return [];
		return suggestedSubstitutes(ingredientId, ingredients, profile, (candidate) =>
			storeHasIngredient(store, candidate.id)
		);
	}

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
	<div class="reveal rounded-none border bg-card p-6">
		<p class="text-base text-muted-foreground">Список появится после сборки меню.</p>
	</div>
{:else}
	<div class="space-y-4">
		<div class="reveal rounded-none border bg-card p-4 sm:p-5">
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
			<div class="mt-4 space-y-1">
				{#if stores.length > 0}
					<label for="shopping-store" class="text-sm font-medium">Магазин</label>
					<select
						id="shopping-store"
						class="h-9 w-full rounded-none border border-input bg-background px-2 text-sm"
						value={selectedStoreId}
						onchange={(event) => chooseStore(event.currentTarget.value)}
					>
						<option value="">Не выбран</option>
						{#each stores as store (store.id)}
							<option value={store.id}>{store.name}</option>
						{/each}
					</select>
					<p class="text-xs text-muted-foreground">
						Выберите магазин, чтобы увидеть, каких товаров в нём нет.
					</p>
				{:else}
					<p class="text-sm text-muted-foreground">
						Магазины не добавлены.
						<a href="/stores" class="underline">Добавить магазин</a>
					</p>
				{/if}
			</div>
		</div>

		{#each groups as group, groupIndex (group.category)}
			<section
				class="reveal rounded-none border bg-card/60 p-4 sm:p-5"
				style={`--reveal-delay: ${revealDelay(groupIndex + 1)}ms`}
			>
				<h3 class="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
					{CATEGORY_LABELS[group.category]}
				</h3>
				<ul class="mt-2 divide-y divide-border/70">
					{#each group.items as item (item.ingredientId)}
						<li class="py-2.5">
							<div class="flex items-center justify-between gap-4">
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
							</div>
							{#if selectedStore && !storeHasIngredient(selectedStore, item.ingredientId)}
								<p class="mt-1 text-xs text-destructive">Нет в выбранном магазине</p>
								{@const substitutes = substitutesFor(item.ingredientId)}
								{#if substitutes.length > 0}
									<p class="mt-0.5 text-xs text-muted-foreground">
										Возможная замена: {substitutes.map((substitute) => substitute.name).join(', ')}
									</p>
								{/if}
							{/if}
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	</div>
{/if}
