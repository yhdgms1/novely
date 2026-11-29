import { defineConfig } from 'vite';

export default defineConfig({
	build: {
		modulePreload: false,
		rollupOptions: {
			output: {
				manualChunks(id) {
					if (id.includes('@tsparticles')) {
						return 'tsparticles';
					}
				},
			},
		},
	},
	server: {
		open: true,
	},
	base: './',
});
