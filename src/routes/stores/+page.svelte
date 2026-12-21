<script lang="ts">
	import * as Alert from '$lib/components/ui/alert';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { revealDelay } from '$lib/motion';

	let { data, form } = $props();

	function confirmDelete(event: SubmitEvent) {
		if (!confirm('Удалить магазин и все его товары?')) event.preventDefault();
	}
</script>

<div class="space-y-6">
	<div class="reveal space-y-1">
		<h1 class="text-3xl font-semibold">Магазины</h1>
		<p class="text-base text-muted-foreground">
			Добавьте магазин и вставьте список товаров. Сопоставление с ингредиентами подберётся
			автоматически, неточности можно исправить вручную.
		</p>
	</div>

	{#if form?.error}
		<Alert.Root variant="destructive">
			<Alert.Title>Не получилось</Alert.Title>
			<Alert.Description>{form.error}</Alert.Description>
		</Alert.Root>
	{/if}

	<section
		class="reveal max-w-4xl border bg-card/40 p-4 sm:p-5"
		style={`--reveal-delay: ${revealDelay(1)}ms`}
	>
		<h2 class="text-lg font-semibold">Добавить магазин</h2>
		<form method="POST" action="?/create" class="mt-4 space-y-4">
			<div class="space-y-1">
				<Label for="store-name" class="text-sm">Название магазина</Label>
				<Input
					id="store-name"
					name="name"
					class="h-9 text-sm"
					placeholder="Например, Пятёрочка"
					required
				/>
			</div>
			<div class="space-y-1">
				<Label for="store-products" class="text-sm">Товары</Label>
				<textarea
					id="store-products"
					name="products"
					rows="6"
					required
					class="w-full rounded-none border border-input bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50"
					placeholder="Одно название в строке"
				></textarea>
				<p class="text-xs text-muted-foreground">
					Одно название в строке: например, «Молоко 3,2%» или «Куриное филе».
				</p>
			</div>
			<Button type="submit" size="lg" class="text-sm">Добавить магазин</Button>
		</form>
	</section>

	{#if data.stores.length === 0}
		<p class="reveal text-base text-muted-foreground">Магазинов пока нет.</p>
	{:else}
		<div class="space-y-4">
			{#each data.stores as store, storeIndex (store.id)}
				<section
					class="reveal border bg-card/40 p-4 sm:p-5"
					style={`--reveal-delay: ${revealDelay(storeIndex + 2)}ms`}
				>
					<div class="flex flex-wrap items-start justify-between gap-4">
						<div class="space-y-1">
							<h2 class="text-xl font-semibold">{store.name}</h2>
							<p class="text-sm text-muted-foreground">
								Товаров: {store.products.length} · сопоставлено: {store.products.filter(
									(product) => product.ingredientId !== null
								).length}
							</p>
						</div>
						<form method="POST" action="?/deleteStore" onsubmit={confirmDelete}>
							<input type="hidden" name="storeId" value={store.id} />
							<Button type="submit" variant="outline" class="text-sm">Удалить магазин</Button>
						</form>
					</div>

					{#if store.products.length > 0}
						<form method="POST" action="?/saveLinks" class="mt-4 space-y-3">
							<input type="hidden" name="storeId" value={store.id} />
							<div class="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
								{#each store.products as product (product.id)}
									<div class="space-y-1 border bg-background/40 p-3">
										<p class="text-sm font-medium break-words">{product.name}</p>
										<select
											name={`ingredientId:${product.id}`}
											class="h-9 w-full rounded-none border border-input bg-background px-2 text-sm"
											aria-label={`Ингредиент для товара ${product.name}`}
										>
											<option value="" selected={product.ingredientId === null}>
												Не сопоставлено
											</option>
											{#each data.ingredients as ingredient (ingredient.id)}
												<option
													value={ingredient.id}
													selected={product.ingredientId === ingredient.id}
												>
													{ingredient.name}
												</option>
											{/each}
										</select>
									</div>
								{/each}
							</div>
							<Button type="submit" size="lg" class="text-sm">
								Сохранить сопоставления
							</Button>
						</form>
					{:else}
						<p class="mt-4 text-sm text-muted-foreground">Ассортимент пуст.</p>
					{/if}

					<details class="mt-4">
						<summary class="cursor-pointer text-sm font-medium">Добавить товары</summary>
						<form method="POST" action="?/addProducts" class="mt-3 max-w-3xl space-y-3">
							<input type="hidden" name="storeId" value={store.id} />
							<textarea
								name="products"
								rows="4"
								required
								class="w-full rounded-none border border-input bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50"
								placeholder="Одно название в строке"
							></textarea>
							<Button type="submit" class="text-sm">Добавить</Button>
						</form>
					</details>
				</section>
			{/each}
		</div>
	{/if}
</div>
