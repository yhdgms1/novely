# [Novely](https://novely.deno.dev)

Novel Engine for creating interactive stories

- **Multilanguage**: Enable users to access content in multiple languages and handle pluralization in a simple and intuitive way
- **TypeScript**: Development with efficiency, type checking, and smart auto complete
- **Modularity in Mind**: Opt-in features, instead of opting-out! Lightweight and highly customizable

## Community

We have a [Discord](https://discord.gg/h2U63hx4GR) server.

## Demo

You can see working demo [here](https://novely-demo.deno.dev/)

## Documentation and Getting Started

You can find documentation on the [website](https://novely.deno.dev/guide/getting-started.html). See [MIGRATION.md](./MIGRATION.md) for the Fluent and `.novely` migration.

## Examples

```ts
import { createRenderer } from '@novely/solid-renderer';
import { localize, novely } from '@novely/core';
import coreEn from '@novely/core/locales/en.ftl?raw';
import en from './locales/en.ftl?raw';

const engine = novely({
	renderer: createRenderer().renderer,
	localization: {
		defaultLocale: 'en',
		locales: {
			en: { resources: [coreEn, en] },
		},
	},
	characters: {
		Natsuki: {
			name: 'Natsuki',
			color: '#f388aa',
			emotions: {
				happy: './natsuki-happy.png',
			},
		},
	},
});

engine.script({
	start: [
		engine.action.showBackground('./school.png'),
		engine.action.showCharacter('Natsuki', 'happy'),
		engine.action.dialog('Natsuki', localize('natsuki-happy')),
	],
});
```

`locales/en.ftl`:

```ftl
natsuki-happy = Whoa! I am very happy to see you!
```

## License

Novely is [ISC licensed](https://github.com/yhdgms1/novely/blob/main/license).
