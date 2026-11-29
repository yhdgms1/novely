# @novely/core

Novel Engine for creating interactive stories

- **Multilanguage**: Enable users to access content in multiple languages and handle pluralization in a simple and intuitive way
- **TypeScript**: Development with efficiency, type checking, and smart auto complete
- **Modularity in Mind**: Opt-in features, instead of opting-out! Lightweight and highly customizable

## Installation

- [Getting Started](https://novely.deno.dev/guide/getting-started.html)

## Documentation

You can find documentation on the [website](https://novely.deno.dev/guide/getting-started.html).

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

## Localization

Novely uses [Project Fluent](https://projectfluent.org/) for all localized messages. Import `.ftl` files as raw strings and register them in `localization.locales`. Core UI catalogs are not bundled; import `@novely/core/locales/en.ftl?raw` or `@novely/core/locales/ru.ftl?raw` and include them in `resources`.

```ts
a.say(
	'Lily',
	localize('scene.greeting', ({ state }) => ({ name: state().name })),
);
```

```ftl
scene-greeting = Hello, { $name }!
```

Custom actions receive:

- `state()` — save-bound state;
- `data()` — global persistent data;
- `localData()` — runtime data for that custom-action instance;
- `format(content, args?)` — immediate formatting;
- `localize(id, args?)` — a retranslatable message descriptor;
- `language` and `direction` — reactive stores.

`templateReplace`, inline language maps, custom plural dictionaries, and `{{...}}` transforms have been removed. Use Fluent selectors and functions instead.

## Features Used

Including, but not limited to:

- `Promise.withResolvers`
- `Array.prototype.findLast`
- `Array.prototype.findLastIndex`
- `Array.prototype.at`
