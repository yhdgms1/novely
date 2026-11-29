import { defineConfig } from 'vite';

export default defineConfig({
	build: {
		modulePreload: false,
	},
	server: {
		open: true,
	},
	base: './',
});
