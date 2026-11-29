import { defineConfig } from 'tsdown';

export default defineConfig((options) => {
	return {
		entry: ['src/index.ts', 'src/localization.ts'],
		sourcemap: true,
		target: 'esnext',
		minify: false,
		dts: true,
		watch: options.watch,
		clean: true,
		deps: {
			neverBundle: ['klona', 'dequal', '@fluent/bundle', '@fluent/langneg'],
		},
	};
});
