import { defineConfig } from 'tsdown';

export default defineConfig((options) => {
	return {
		entry: ['src/index.ts'],
		sourcemap: true,
		target: 'es2024',
		minify: true,
		dts: options.dts,
		clean: true,
		watch: options.watch,
	};
});
