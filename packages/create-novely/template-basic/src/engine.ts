import { localize, novely, storageAdapterLocal } from '@novely/core';
import coreEn from '@novely/core/locales/en.ftl?raw';
import { createRenderer } from '@novely/solid-renderer';

import lily from './assets/lily.png';
import en from './locales/en.ftl?raw';

const { renderer } = createRenderer();

const engine = novely({
	renderer,
	storage: storageAdapterLocal({ key: 'my-game' }),
	localization: {
		defaultLocale: 'en',
		locales: {
			en: {
				resources: [coreEn, en],
			},
		},
	},
	characters: {
		Lily: {
			name: localize('character-lily-name'),
			color: '#ed5c87',
			emotions: {
				normal: lily,
			},
		},
		You: {
			name: localize('character-you-name'),
			color: '#000000',
			emotions: {},
		},
	},
});

export { engine };
