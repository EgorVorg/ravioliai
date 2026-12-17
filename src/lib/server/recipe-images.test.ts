import { it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { seedRecipes } from './seed-data/recipes';

const MAX_FILE_BYTES = 50 * 1024;
const MAX_TOTAL_BYTES = 4 * 1024 * 1024;

it('has an optimized WebP cover for every recipe', () => {
	let total = 0;
	for (const recipe of seedRecipes) {
		const path = `static/recipe-images/${recipe.id}.webp`;
		expect(existsSync(path), path).toBe(true);
		const bytes = statSync(path).size;
		expect(bytes, path).toBeLessThanOrEqual(MAX_FILE_BYTES);
		total += bytes;
		const header = readFileSync(path).subarray(0, 12);
		expect(header.toString('ascii', 0, 4), path).toBe('RIFF');
		expect(header.toString('ascii', 8, 12), path).toBe('WEBP');
	}
	expect(total).toBeLessThanOrEqual(MAX_TOTAL_BYTES);
});

it('records a source for every recipe image', () => {
	const credits = readFileSync('static/recipe-images/CREDITS.md', 'utf8');
	for (const recipe of seedRecipes) expect(credits, recipe.id).toContain(recipe.id);
});
