import {
	TypesFromEngine,
	CustomHandler,
	Story,
	TextContent,
	asset,
	extendAction,
	localize,
	novely,
	pauseOnBlur,
	storageAdapterLocal,
} from '@novely/core';
import coreEn from '@novely/core/locales/en.ftl?raw';
import coreRu from '@novely/core/locales/ru.ftl?raw';
import { createRenderer } from '@novely/solid-renderer';

import { showParticles } from '@novely/particles/eager';
import { snow } from './particles';

import '@novely/moment-presser/style.css';
import { createMomentPresser } from '@novely/moment-presser';
import type { CreateMomentPresserOptions } from '@novely/moment-presser';
import momentPresserEn from '@novely/moment-presser/locales/en.ftl?raw';
import momentPresserRu from '@novely/moment-presser/locales/ru.ftl?raw';

import en from './locales/en.ftl?raw';
import ru from './locales/ru.ftl?raw';

import lily_ok_png from './assets/lily.png';
import outdoor_png from './assets/outdoor.png';
import green from './assets/green.png';
import orange from './assets/orange.png';

import { generateEmotions } from '@novely/dynamic-character';
import dynamicCharacterEn from '@novely/dynamic-character/locales/en.ftl?raw';
import dynamicCharacterRu from '@novely/dynamic-character/locales/ru.ftl?raw';

generateEmotions;

/**
 * Peach by Sakura Girl | https://soundcloud.com/sakuragirl_official
 * Music promoted by https://www.chosic.com/free-music/all/
 * Creative Commons CC BY 3.0
 * https://creativecommons.org/licenses/by/3.0/
 */
import sakura_girl from './assets/sakura_girl.mp3';

import narrator0000 from './assets/narrator0000.mp3';

const { renderer } = createRenderer({
	fullscreen: false,
});

const storage = storageAdapterLocal({
	key: '29112026',
});

const outdoor = asset(outdoor_png);
const music = asset(sakura_girl);

const engine = novely({
	renderer,
	storage,

	characters: {
		Lily: {
			name: localize('character-lily-name'),
			color: '#ed5c87',
			emotions: {
				ok: [asset(lily_ok_png)],
			},
		},
		You: {
			name: localize('character-you-name'),
			color: '#000000',
			emotions: {},
		},
	},

	defaultEmotions: {
		Lily: 'ok',
	},

	localization: {
		defaultLocale: 'en',
		locales: {
			en: {
				resources: [coreEn, en, momentPresserEn, dynamicCharacterEn],
			},
			ru: {
				resources: [coreRu, ru, momentPresserRu, dynamicCharacterRu],
			},
		},
	},

	state: {
		age: 0,
		current: 0,
	},

	data: {
		purchases: {} as Partial<Record<'choice__start__rude', boolean>>,
	},

	autosaves: true,

	initialScreen: 'mainmenu',

	preloadAssets: 'automatic',

	askBeforeExit: false,

	migrations: [
		(saved) => {
			if (saved && typeof saved === 'object' && 'saves' in saved && Array.isArray(saved.saves)) {
				saved.saves = saved.saves.filter((item) => Array.isArray(item) && item[2][0] > 1736950090610);
			}

			return saved;
		},
	],

	storyOptions: {
		mode: 'dynamic',
		preloadSaves: 9,
		load: async (scene): Promise<Story> => {
			console.log(`Load called ${scene}`);

			if (scene === 'part_2') {
				await new Promise((r) => setTimeout(r, 2700));

				return {
					part_2: [
						engine.action.showBackground('red'),
						engine.action.showCharacter('Lily', 'ok'),
						engine.action.dialog('Lily', 'PART 2 HERE YO'),
						engine.action.jump('part_3'),
					],
				};
			}

			if (scene === 'part_3') {
				await new Promise((r) => setTimeout(r, 5000));

				return {
					part_3: [
						engine.action.showBackground('hotpink'),
						engine.action.showCharacter('Lily', 'ok'),
						engine.action.dialog('Lily', 'This is part three'),
					],
				};
			}

			throw new Error(`Unknown scene: ${scene}`);
		},
	},
});

type Types = TypesFromEngine<typeof engine>;

const action = extendAction(engine.action, {
	particles: (options: Parameters<typeof showParticles>[0]) => {
		return ['custom', showParticles(options)];
	},
	momentPresser: (onPressed: CreateMomentPresserOptions<Types>['onPressed']) => {
		const momentPresser = createMomentPresser<Types>({
			onPressed,
		});

		return ['custom', momentPresser];
	},
	talk: (character: keyof Types['c'], text: TextContent<Types['l'], Types['s']>) => {
		return [
			engine.action.animateCharacter(character, 'animate__animated animate__pulse'),
			engine.action.say(character, text),
		];
	},
	setCharacterOpacity: (character: keyof Types['c'], opacity: number) => {
		const fn: CustomHandler = ({ clear, getDomNodes }) => {
			const { root } = getDomNodes();

			const PROPERTY_KEY = `--character-${character}-opacity`;

			root.style.setProperty(PROPERTY_KEY, String(opacity));
			clear(() => root.style.removeProperty(PROPERTY_KEY));
		};

		fn.id = `set-opacity`;
		fn.key = `set-opacity-${character}`;

		return ['custom', fn];
	},
});

pauseOnBlur(engine);

false &&
	engine.script({
		start: [action.showBackground(outdoor), action.dialog('Lily', 'HELLO'), action.jump('part_2')],
	});

false &&
	engine.script({
		start: [
			action.particles(snow),
			action.showBackground(outdoor),
			action.playMusic(sakura_girl),
			action.say('Lily', localize('hello-1')),
			action.say('Lily', localize('hello-2')),
			action.say('Lily', localize('hello-3')),
			action.momentPresser((_, state) => console.log(state)),
			action.say('Lily', localize('hello-4')),
			action.say('Lily', localize('hello-5')),
			action.end(),
		],
	});

true &&
	engine.script({
		start: [
			action.next(),
			action.text(localize('story-wake-up')),
			action.playMusic(music),
			action.particles(snow),
			action.showBackground(outdoor),
			action.showCharacter('Lily', 'ok', '', 'opacity: var(--character-Lily-opacity, 1)'),
			action.talk('Lily', localize('story-lily-hi')),
			action.talk('Lily', localize('story-lily-intro')),
			action.say('You', localize('story-you-question')),
			action.animateCharacter('Lily', 'animate__animated animate__pulse'),
			action.say('Lily', localize('story-lily-features')),
			action.animateCharacter('Lily', 'animate__animated animate__pulse'),
			action.say('Lily', localize('story-lily-result')),
			action.say('You', localize('story-you-ease')),
			action.animateCharacter('Lily', 'animate__animated animate__pulse'),
			action.say('Lily', localize('story-lily-api')),
			action.animateCharacter('Lily', 'animate__animated animate__pulse'),
			action.say('Lily', localize('story-lily-age-question')),
			action.input(
				localize('story-age-input'),
				({ input, error, state }) => {
					error(input.validationMessage);
					state({ age: input.valueAsNumber });
				},
				(input) => {
					input.setAttribute('type', 'number');
					input.setAttribute('min', '1');
					input.setAttribute('max', '99');
				},
			),
			action.animateCharacter('Lily', 'animate__animated animate__pulse'),
			action.say(
				'Lily',
				localize('story-age-response', ({ state }) => ({
					age: state().age,
				})),
			),
			action.text(localize('story-end')),
			action.end(),
		],
	});

false &&
	engine.script({
		start: [
			action.showBackground({
				'(orientation: portrait)': 'red',
				'(orientation: landscape)': 'green',
				all: 'blue',
			}),
			action.text(localize('story-click-to-continue')),
			action.showBackground('hotpink'),
		],
	});

false &&
	engine.script({
		start: [
			action.particles(snow),
			action.showBackground(outdoor),
			action.showCharacter('Lily'),
			action.input(
				'Something',
				({ error, input, value }) => {
					input.value = input.value.trimStart();

					error(input.validationMessage);

					if (!input.validationMessage) {
						console.log(value.trim());
					}
				},
				(input) => {
					input.setAttribute('minlength', '2');
					input.setAttribute('maxlength', '20');

					return () => {
						// Useless because that input is removed anyway but the point is to cleanup in a returned function
						input.removeAttribute('minlength');
						input.removeAttribute('maxlength');
					};
				},
			),
		],
	});

false &&
	engine.script({
		start: [
			action.playMusic(music),
			action.particles(snow),
			action.showBackground(outdoor),
			action.showCharacter('Lily', 'ok', '', 'opacity: var(--character-Lily-opacity, 1)'),
			action.choice(
				'Who would you like to meet? #1',
				{
					title: '',
					children: [action.function(() => console.log('#1'))],
					image: lily_ok_png,
				},
				{
					title: '',
					children: [action.function(() => console.log('#2'))],
					image: lily_ok_png,
				},
			),
			action.choice(
				'Who would you like to meet? #2',
				['', [action.function(() => console.log('#3'))], undefined, undefined, undefined, lily_ok_png],
				['', [action.function(() => console.log('#4'))], undefined, undefined, undefined, lily_ok_png],
			),
			action.say('Lily', localize('story-lily-name-question')),
			// todo: find out why two action above are needed for automatic `end` to work
			action.end(),
		],
	});

false &&
	engine.script({
		start: [
			action.showBackground(outdoor),
			action.showImage(asset.image(green), {
				classesIn: 'animate__animated animate__fadeIn',
				wait: true,
			}),
			action.say('Lily', '1'),
			action.hideImage(asset.image(green), {
				classesOut: 'animate__animated animate__fadeOut',
				wait: true,
			}),
			action.showImage(asset.image(orange)),
			action.say('Lily', '2'),
			action.hideImage(asset.image(orange)),
			action.say('Lily', '3'),
		],
	});

false &&
	engine.script({
		start: [
			action.showBackground(outdoor),
			action.showCharacter('Lily', 'ok'),
			action.choice(
				'Заголовок вопроса',
				{
					title: 'Ответить вежливо',
					children: [action.function(() => console.log('Вежливый ответ'))],
				},
				{
					title: 'Ответить грубо',
					children: [action.say('You', 'Шо ты чепуха, фарту масти')],
					active: () => {
						return Boolean(engine.data().purchases['choice__start__rude']);
					},
					onSelect: () => {
						if (engine.data().purchases['choice__start__rude']) {
							return;
						}

						const { promise, resolve } = Promise.withResolvers<void>();

						console.log('Showing ad...');

						setTimeout(() => {
							console.log('Ad is shown');
							console.log('Item purchased');

							engine.data({ purchases: { choice__start__rude: true } });

							resolve();
						}, 3000);

						return promise;
					},
				},
			),
		],
	});

false &&
	engine.script({
		start: [
			action.playMusic(music),
			action.particles(snow),
			action.showBackground(outdoor),
			action.voice(narrator0000),
			action.text('Water, earth, fire, air. Long ago the four nations lived together in harmony'),
			action.say(
				'Lily',
				localize('story-current', ({ state }) => ({ current: state().current })),
			),
			action.function(({ state, restoring, goingBack }) => {
				if (!restoring && !goingBack) {
					state({ current: state().current + 1 });
				}
			}),
			action.say(
				'Lily',
				localize('story-current', ({ state }) => ({ current: state().current })),
			),
			action.function(({ state, restoring, goingBack }) => {
				if (!restoring && !goingBack) {
					state({ current: state().current + 1 });
				}
			}),
			action.say(
				'Lily',
				localize('story-current', ({ state }) => ({ current: state().current })),
			),
			action.function(({ state, restoring, goingBack }) => {
				if (!restoring && !goingBack) {
					state({ current: state().current + 1 });
				}
			}),
			action.voice(narrator0000),
			action.say(
				'Lily',
				localize('story-current', ({ state }) => ({ current: state().current })),
			),
			action.function(({ state, restoring, goingBack }) => {
				if (!restoring && !goingBack) {
					state({ current: state().current + 1 });
				}
			}),
			action.say(
				'Lily',
				localize('story-current', ({ state }) => ({ current: state().current })),
			),
			action.function(({ state, restoring, goingBack }) => {
				if (!restoring && !goingBack) {
					state({ current: state().current + 1 });
				}
			}),
			action.say('Lily', 'End'),
		],
	});
