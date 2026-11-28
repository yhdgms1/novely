import { defineConfig } from 'tsdown';
import { solid } from 'rolldown-plugin-solid-compiler';

export default defineConfig((options) => {
	return {
		entry: ['./src/index.ts', './src/style.css'],
		sourcemap: true,
		target: 'esnext',
		minify: false,
		platform: 'browser',
		dts: true,
		watch: options.watch,
		plugins: [solid()],
		deps: {
			neverBundle: ['@solidjs/web', 'solid-js', 'p-limit'],
		},
	};
});
