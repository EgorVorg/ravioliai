import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('renders a decorative icon for every navigation link', () => {
	const source = readFileSync(new URL('../routes/+layout.svelte', import.meta.url), 'utf8');
	const linkRows = [...source.matchAll(/\{ href: '[^']+', label: '[^']+', icon: \w+ \}/g)];
	expect(linkRows).toHaveLength(5);

	const tags = [...source.matchAll(/<Icon\b[^>]*>/g)];
	expect(tags).toHaveLength(1);
	for (const tag of tags) {
		expect(tag[0]).toContain('aria-hidden="true"');
		expect(tag[0]).toContain('size-[18px]');
	}
});
