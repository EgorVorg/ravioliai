import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('hides decorative onboarding icons from assistive technology', () => {
	const source = readFileSync(new URL('../routes/onboarding/+page.svelte', import.meta.url), 'utf8');
	const importedIcons = [
		...source.matchAll(/import\s*\{([\s\S]*?)\}\s*from\s*'phosphor-svelte'/g)
	].flatMap((match) =>
		match[1]
			.split(',')
			.map((name) => name.trim())
			.filter(Boolean)
	);
	const iconNames = new Set([...importedIcons, 'Icon', 'CurrentIcon']);

	for (const name of iconNames) {
		const tags = [...source.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'g'))];
		for (const tag of tags) {
			expect(tag[0], `${name} must be aria-hidden`).toContain('aria-hidden="true"');
		}
	}
});
