# @novely/particles

Particles effect based on [ts-particles](https://particles.js.org/).

## Usage

```ts
import { showParticles, hideParticles } from '@novely/particles';

const snow = {
  // @see https://particles.js.org/
  ...
};

engine.script({
  start: [
    /**
     * Will show particles
     */
    engine.action.custom(showParticles(snow)),
    /**
     * Will hide particles
     */
    engine.action.custom(hideParticles()),
  ]
});
```

## Bundling and code splitting

The default entry is lazy: tsParticles is downloaded when the first particles action runs.

```ts
import { showParticles, hideParticles } from '@novely/particles';
```

If your game always uses particles, the eager entry avoids the extra lazy-loading boundary:

```ts
import { showParticles, hideParticles } from '@novely/particles/eager';
```

tsParticles 4 dynamically imports its `Container` implementation. Bundlers may therefore emit many very small shared chunks such as `ImagePreloaderInstance`, `DrawLayer`, and individual interaction plugins. This is upstream tsParticles behavior, but it can produce noisy builds and unnecessary requests.

For Vite, keep the tsParticles runtime in one named chunk:

```ts
// vite.config.ts
import { defineConfig } from 'vite';

export default defineConfig({
	build: {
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
});
```

Use the eager entry when particles are always needed, as the Novely preview does. Keep the default lazy entry when particles are optional.

## Additional Info

CSS `zIndex` of layer with particles is `2`.
