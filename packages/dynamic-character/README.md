# @novely/dynamic-character

Will give a way to dynamically dress characters.

<div style="width: 100%; display: flex; justify-content: flex-start;">
  <img alt="" src="https://raw.githubusercontent.com/yhdgms1/novely/main/packages/dynamic-character/preview.jpg" style="max-height: 20vh; max-width: 100vw;" />
</div>

## Usage

```ts
import { generateEmotions } from '@novely/dynamic-character';
import dynamicCharacterEn from '@novely/dynamic-character/locales/en.ftl?raw';
import dynamicCharacterRu from '@novely/dynamic-character/locales/ru.ftl?raw';
import '@novely/dynamic-character/style.css';
```

```ts
import { novely, asset } from '@novely/core';
import { createRenderer } from '@novely/solid-renderer';

import You_female from './assets/You-female-body.png';
import You_female_bottoms__shorts from './assets/You-female-bottoms--shorts.png';
import You_female_bottoms__jeans from './assets/You-female-bottoms--jeans.png';
import You_female_tops__pink_tshirt from './assets/You-female-tops--pink-t-shirt.png';
import You_female_tops__white_tshirt from './assets/You-female-tops--white-t-shirt.png';

import You_male from './assets/You-male-body.png';
import You_male_bottoms__shorts from './assets/You-male-bottoms--shorts.png';
import You_male_bottoms__jeans from './assets/You-male-bottoms--jeans.png';
import You_male_tops__pink_tshirt from './assets/You-male-tops--pink-t-shirt.png';
import You_male_tops__white_tshirt from './assets/You-male-tops--white-t-shirt.png';

const { emotions: emotionsYou, createActions: createActionsYou } = generateEmotions({
	base: {
		male: asset(You_male),
		female: asset(You_female),
	},
	attributes: {
		bottoms: {
			shorts: {
				female: asset(You_female_bottoms__shorts),
				male: asset(You_male_bottoms__shorts),
			},
			jeans: {
				female: asset(You_female_bottoms__jeans),
				male: asset(You_male_bottoms__jeans),
			},
		},
		tops: {
			pink: {
				male: asset(You_male_tops__pink_tshirt),
				female: asset(You_female_tops__pink_tshirt),
			},
			white: {
				male: asset(You_male_tops__white_tshirt),
				female: asset(You_female_tops__white_tshirt),
			},
		},
	},
});

const { renderer } = createRenderer();

const engine = novely({
	renderer,
	localization: {
		defaultLocale: 'en',
		locales: {
			en: { resources: [dynamicCharacterEn] },
			ru: { resources: [dynamicCharacterRu] },
		},
	},
	characters: {
		You: {
			name: 'You',
			color: '#000000',
			emotions: emotionsYou,
		},
	},
});

const dynamicYou = createActionsYou(engine, {
	character: 'You',
	defaultBase: 'male',
	defaultAttributes: {
		bottoms: 'jeans',
		tops: 'white',
	},
});

engine.script({
	start: [
		// Male or Female
		dynamicYou.showBasePicker(),
		// Jeans or Shorts
		dynamicYou.showAttributePicker({ name: 'bottoms' }),
		// Pink or White t-shirt
		dynamicYou.showAttributePicker({ name: 'tops' }),
		// Show the character
		dynamicYou.showCharacter(),
		// Admire the appearance :)
		engine.action.say('You', 'Mirror, Mirror on the Wall, Who’s the Fairest of Them All?'),
		engine.action.end(),
	],
});
```

## Localization

Picker labels use namespaced Fluent messages, so `createActions` no longer accepts a per-language `translation` tree. Import `@novely/dynamic-character/locales/en.ftl?raw` and/or `ru.ftl?raw` and register them in the corresponding `novely` localization resources, as shown above.

| Message ID                                   | Arguments                |
| -------------------------------------------- | ------------------------ |
| `novely-dynamic-character-picker-title-base` | None                     |
| `novely-dynamic-character-attribute-label`   | `$attribute`             |
| `novely-dynamic-character-base`              | `$base`                  |
| `novely-dynamic-character-variant`           | `$attribute`, `$variant` |
| `novely-dynamic-character-ui-variants`       | None                     |
| `novely-dynamic-character-ui-slides-control` | None                     |
| `novely-dynamic-character-ui-prev-slide`     | None                     |
| `novely-dynamic-character-ui-next-slide`     | None                     |
| `novely-dynamic-character-ui-submit`         | None                     |
| `novely-dynamic-character-ui-buy`            | None                     |

The built-in resources translate the common `male`, `female`, `bottoms`, and `tops` example variants. Other base, attribute, and variant keys are displayed as their raw keys. Customize labels with Fluent overrides; for example:

```ftl
novely-dynamic-character-ui-submit = Apply
```

The base and variant messages use Fluent select expressions, so an override can add translated branches for your own keys while retaining a fallback. All picker text, including accessibility labels, updates reactively when the language changes.
