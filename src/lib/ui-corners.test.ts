import { it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

function svelteFiles(dir: string): string[] {
	const files: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) files.push(...svelteFiles(path));
		else if (entry.name.endsWith('.svelte')) files.push(path);
	}
	return files;
}

it('uses only sharp corners in Svelte markup', () => {
	const offenders: string[] = [];
	for (const file of svelteFiles('src')) {
		const source = readFileSync(file, 'utf8');
		for (const match of source.matchAll(/\brounded(?:-[^\s"'`}]+)?/g)) {
			const token = match[0].replace(/[.,;:)]+$/, '');
			if (token !== 'rounded-none') offenders.push(`${file}: ${token}`);
		}
	}
	expect(offenders).toEqual([]);
});
