<script lang="ts">
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { buttonVariants } from '$lib/components/ui/button';
	import { cn } from '$lib/utils';

	let { children } = $props();

	const links = [
		{ href: '/', label: 'План' },
		{ href: '/recipes', label: 'Рецепты' },
		{ href: '/stock', label: 'Что дома' },
		{ href: '/stores', label: 'Магазины' },
		{ href: '/profile', label: 'Профиль' }
	];

	function isActive(href: string, pathname: string): boolean {
		if (href === '/') return pathname === '/';
		return pathname === href || pathname.startsWith(`${href}/`);
	}
</script>

<svelte:head>
	<title>RavioliAI — меню на неделю</title>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="min-h-screen bg-background text-foreground">
	{#if !page.url.pathname.startsWith('/onboarding')}
		<header class="border-b">
			<div class="mx-auto flex max-w-[2800px] items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
				<a href="/" class="text-lg font-semibold">RavioliAI</a>
				<nav class="flex items-center gap-1">
					{#each links as link (link.href)}
						<a
							href={link.href}
							class={cn(
								buttonVariants({
									variant: isActive(link.href, page.url.pathname) ? 'default' : 'ghost',
									size: 'default'
								}),
								'text-sm'
							)}
						>
							{link.label}
						</a>
					{/each}
				</nav>
			</div>
		</header>
	{/if}
	<main class="mx-auto max-w-[2800px] px-4 py-8 sm:px-6 lg:px-8">
		{@render children()}
	</main>
</div>
