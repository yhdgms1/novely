import { defineConfig } from 'tsdown';
import { solid } from 'rolldown-plugin-solid-compiler';

export default defineConfig((options) => {
	return {
		entry: ['./src/index.ts', './src/styles/index.css'],
		sourcemap: true,
		target: 'esnext',
		minify: false,
		platform: 'browser',
		dts: true,
		watch: options.watch,
		clean: false,
		plugins: [solid()],
		deps: {
			neverBundle: ['@solidjs/web', 'es-toolkit', 'simple-web-audio', 'solid-js'],
		},
	};
});
