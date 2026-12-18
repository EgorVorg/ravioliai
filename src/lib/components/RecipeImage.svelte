<script lang="ts">
	import { cn } from '$lib/utils';

	let {
		recipeId,
		alt = '',
		emoji = '🍽️',
		fill = false,
		class: className = ''
	}: {
		recipeId: string;
		alt?: string;
		emoji?: string;
		fill?: boolean;
		class?: string;
	} = $props();

	let failed = $state(false);
</script>

<div
	class={cn(
		'flex items-center justify-center overflow-hidden bg-gradient-to-br from-muted to-secondary',
		fill ? 'absolute inset-0' : 'relative aspect-[4/3] w-full',
		className
	)}
>
	{#if failed}
		<span class="text-3xl" aria-hidden="true">{emoji}</span>
	{:else}
		<img
			src={`/recipe-images/${recipeId}.webp`}
			{alt}
			loading="lazy"
			decoding="async"
			width="560"
			height="420"
			class="size-full object-cover"
			onerror={() => (failed = true)}
		/>
	{/if}
</div>
