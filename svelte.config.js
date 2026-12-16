import adapter from '@sveltejs/adapter-node';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		// adapter-node builds a standalone Node server, see https://svelte.dev/docs/kit/adapter-node
		adapter: adapter(),
		// adapter-node по умолчанию считает схему https, если не задан ORIGIN;
		// учитываем оба локальных адреса, чтобы формы работали с localhost и 127.0.0.1.
		csrf: {
			trustedOrigins: ['http://localhost:3000', 'http://127.0.0.1:3000']
		}
	}
};

export default config;
