import { localize } from '@novely/core';
import { engine } from './engine';

import outdoor from './assets/outdoor.jpg';

const { script, action: a } = engine;

script({
	start: [
		a.showBackground('#000000'),
		a.text(localize('story-intro')),
		a.showBackground(outdoor),
		a.showCharacter('Lily', 'normal'),
		a.dialog('You', localize('story-you-hi')),
		a.dialog('Lily', localize('story-lily-greeting')),
		a.dialog('You', localize('story-you-unknown')),
		a.dialog('Lily', localize('story-lily-introduce')),
		a.input(
			localize('story-name-question'),
			({ input, error, state, value }) => {
				/**
				 * Set the error, or remove it when string is empty
				 */
				error(input.validationMessage);

				if (!input.validationMessage) {
					state({ name: value });
				}
			},
			(input) => {
				input.setAttribute('type', 'string');
				input.setAttribute('min', '2');
				input.setAttribute('max', '46');
			},
		),
		a.dialog(
			'Lily',
			localize('story-welcome', ({ state }) => ({ name: state().name })),
		),
		a.end(),
	],
});
