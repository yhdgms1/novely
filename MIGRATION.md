# Fluent migration

Novely now uses Project Fluent as its only localization engine.

## Configuration

Before:

```ts
novely({
	translation: {
		en: { internal: EN },
	},
});
```

After:

```ts
import coreEn from '@novely/core/locales/en.ftl?raw';
import en from './locales/en.ftl?raw';

novely({
	localization: {
		defaultLocale: 'en',
		locales: {
			en: { resources: [coreEn, en] },
		},
	},
});
```

Core UI messages are external package assets. Import the matching `@novely/core/locales/*.ftl` files and include them in `resources`; missing messages fall back to `defaultLocale`.

## Story text

Inline language maps and functions are no longer accepted as story text. Use a plain string for non-localized text or `localize` for a Fluent message:

```ts
a.say(
	'Lily',
	localize('scene.greeting', ({ state }) => ({ name: state().name })),
);
```

```ftl
scene-greeting = Hello, { $name }!
```

Replace custom plural dictionaries with Fluent selectors and replace `{{...%transform}}` actions with registered Fluent functions.

## Custom actions

`templateReplace` has been removed. Custom handlers now receive:

- `state()` — save-bound state;
- `data()` — global persistent data;
- `localData()` — runtime custom-action data, previously named `data()`;
- `format(content, args?)` — immediate formatting;
- `localize(id, args?)` — a retranslatable message descriptor;
- `language` and `direction` — reactive stores.

Deprecated `getSave` and `dataAtKey` remain available.

## `.novely` retirement

The `.novely` parser, Vite plugin, and VS Code highlighting package have been removed. Stories are TypeScript modules registered with `engine.script()`.

When migrating a story, preserve scene names, action ordering, nested-array flattening, choices, conditions, and block names. Saves store paths and state, not source filenames or formatted translations, but changing action indexes or scene names can corrupt old saves.
