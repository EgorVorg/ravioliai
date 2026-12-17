<script lang="ts">
	import { untrack } from 'svelte';

	let { value }: { value: number | null } = $props();

	let shown = $state(untrack(() => value ?? 0));
	let previous = untrack(() => value);

	$effect(() => {
		const target = value;
		if (target === previous) return;
		previous = target;
		if (target === null) return;

		const reduce =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const startValue = untrack(() => shown);
		if (reduce) {
			shown = target;
			return;
		}

		const start = performance.now();
		const duration = 350;
		let raf = 0;
		const step = (now: number) => {
			const t = Math.min(1, (now - start) / duration);
			const eased = 1 - (1 - t) ** 3;
			shown = Math.round(startValue + (target - startValue) * eased);
			if (t < 1) raf = requestAnimationFrame(step);
		};
		raf = requestAnimationFrame(step);
		return () => cancelAnimationFrame(raf);
	});
</script>

{value === null ? '—' : shown.toLocaleString('ru-RU')}
