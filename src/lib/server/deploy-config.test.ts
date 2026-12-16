import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Регрессия: adapter-node без ORIGIN считает схему https и отклоняет POST-формы
// как cross-site; оба локальных origin должны оставаться доверенными.
it('keeps local production origins trusted for form posts', () => {
	const config = readFileSync('svelte.config.js', 'utf8');
	expect(config).toContain("'http://localhost:3000'");
	expect(config).toContain("'http://127.0.0.1:3000'");

	const compose = readFileSync('docker-compose.yml', 'utf8');
	expect(compose).toMatch(/ORIGIN:\s*http:\/\/localhost:3000/);
});
