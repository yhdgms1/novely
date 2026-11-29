import type { UserConfig } from 'vite';
import { defineConfig } from 'vite';

export default defineConfig(() => {
	return {
		build: {
			cssCodeSplit: false,
			target: ['chrome75', 'safari14'],
		},
		/**
		 * Games is hosted on different resources, sometimes relative path is required
		 */
		base: './',
	} satisfies UserConfig;
});
