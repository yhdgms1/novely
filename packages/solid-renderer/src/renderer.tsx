import type { Character, Context, Lang, MessageContent, NovelyScreen, Renderer, RendererInit } from '@novely/core';
import type {
	CreateSolidRendererOptions,
	CustomCharacterHandle,
	EmitterEventsMap,
	RendererStoreExtension,
	SolidRendererStore,
	StateMainmenuItem,
	StateScreen,
	StateScreens,
} from './types';

import { createImage, createImageSync, waitForImage } from '$utils';
import { render } from '@solidjs/web';
import { createEffect, createRoot } from 'solid-js';
import { createAudio, createAudioMisc } from './audio';
import { createRootComponent } from './components/Root';
import {
	handleBackgroundAction,
	handleChoiceAction,
	handleClearAction,
	handleClearBlockingActions,
	handleCustomAction,
	handleDialogAction,
	handleInputAction,
	handleTextAction,
	handleVibrateAction,
} from './context-actions';
import { removeContextState, useContextState } from './context-state';
import { hideImage, setMood, showImage } from './custom-actions';
import { createEmitter } from './emitter';
import { createGetContext, createRootSetter, createStartFunction, noop } from './internal';
import { useShared } from './shared';
import { createRendererState } from './state';

const { preloadAudioBlocking } = createAudioMisc();

const createRenderer = ({
	fullscreen = false,
	controls = 'outside',
	target = document.body,
	showAudioSettings = true,
}: CreateSolidRendererOptions = {}) => {
	const emitter = createEmitter<EmitterEventsMap>();
	const $rendererState = createRendererState<RendererStoreExtension>({
		screens: {},
		mainmenu: [],
	});

	const { getContextCached, removeContext } = createGetContext();

	return {
		emitter,

		renderer<$Language extends Lang, $Characters extends Record<string, Character<$Language>>>(
			options: RendererInit<$Language, $Characters>,
		) {
			const { characterAssetSizes } = options;
			const { root, setRoot } = createRootSetter(() => renderer.getContext(options.mainContextKey));
			const audio = createAudio(options.storageData);
			const cleanup: Record<string, (() => void) | undefined> = {};

			const renderer = {
				getContext: getContextCached((name) => {
					const $contextState = useContextState(name);
					let previousBackground: string | undefined;

					const dispose = createRoot((dispose) => {
						createEffect(
							() => $contextState.background.background,
							(background) => {
								if (background !== previousBackground) {
									renderer.misc.preloadImage(background);
								}

								previousBackground = background;
							},
							{ defer: true },
						);

						return dispose;
					});

					const handler = cleanup[name];

					cleanup[name] = () => {
						handler?.();
						dispose();
					};

					const context: Context = {
						id: name,
						root: root(),

						background(background) {
							handleBackgroundAction($contextState, background);
						},
						character(character) {
							const chars = useShared(name).characters;

							if (chars[character]) {
								return chars[character];
							}

							const element = document.createElement('div');

							element.setAttribute('data-character', character);

							const characterHandle = {
								element,
								emotions: {},
								emotion(emotion, shouldRender) {
									if (!this.emotions[emotion]) {
										this.emotions[emotion] = options
											.getCharacterAssets(character, emotion)
											.map((src) => createImageSync(src));
									}

									if (!shouldRender) return;

									const stored = this.emotions[emotion];
									const assetSize = characterAssetSizes[character];
									const images = stored.map((image) => `url(${JSON.stringify(image.src)})`).reverse();

									if (assetSize) {
										const { width, height } = assetSize;

										element.style.setProperty('width', width + 'px');
										element.style.setProperty('height', height + 'px');
									}

									Promise.allSettled(stored.map((image) => waitForImage(image))).then(() => {
										const sizesSorted = stored.slice().sort((a, b) => b.width - a.width);
										const sizes = sizesSorted[0];

										element.style.setProperty('width', sizes.naturalWidth + 'px');
										element.style.setProperty('height', sizes.naturalHeight + 'px');
										element.style.setProperty('--background-image', images.join(', '));
									});
								},
								append(className, style) {
									clearTimeout($contextState.characters[character]?.hideTimeoutId);

									$contextState.mutate(
										(state) => state.characters[character],
										(previous: any) => ({
											...previous,
											style,
											visible: true,
										}),
									);

									const { element } = chars[character];

									element.className = '';

									if (className) {
										void element.offsetHeight;
										element.className = className;
									}
								},
								remove(className, style, duration, restoring) {
									return new Promise((resolve) => {
										const hide = () => {
											$contextState.mutate(
												(state) => state.characters[character],
												(previous: any) => ({
													...previous,
													visible: false,
												}),
											);
										};

										if (restoring) {
											hide();
											resolve();

											return;
										}

										const timeoutId = setTimeout(() => {
											hide();
											resolve();
										}, duration);

										if (className) {
											chars[character].element.className = className as string;
										}

										$contextState.mutate(
											(state) => state.characters[character],
											(previous: any) => ({
												...previous,
												style,
												hideTimeoutId: timeoutId,
											}),
										);
									});
								},
								animate(classes) {
									const classNames = classes.filter((className) => !element.classList.contains(className));

									element.classList.add(...classNames);

									const onAnimationEnd = () => {
										element.classList.remove(...classNames);
									};

									element.addEventListener('animationend', onAnimationEnd, { once: true });
								},
							} satisfies CustomCharacterHandle;

							useShared(name).characters[character] = characterHandle;

							return characterHandle;
						},
						dialog(content: MessageContent, name: MessageContent, character, emotion, resolve) {
							handleDialogAction($contextState, content, name, character, emotion, resolve);
						},
						choices(label: MessageContent, choices: Parameters<Context['choices']>[1], resolve) {
							handleChoiceAction($contextState, label, choices, resolve);
						},
						clear(keep, keepCharacters, keepAudio, resolve) {
							handleClearAction($rendererState, $contextState, keep, keepCharacters);
							audio.clear(keepAudio);
							resolve();
						},
						input(label: MessageContent, onInput, setup, resolve) {
							handleInputAction($contextState, options, context, label, onInput, setup, resolve);
						},
						custom(fn) {
							return handleCustomAction($contextState, fn);
						},
						clearBlockingActions(name) {
							handleClearBlockingActions($contextState, name);
						},
						vibrate(pattern) {
							handleVibrateAction(pattern);
						},
						text(content: MessageContent[], resolve) {
							handleTextAction($contextState, content, resolve);
						},
						loading(shown) {
							$contextState.setKey('loading', shown);
						},

						audio: audio.context,

						meta: {
							get restoring() {
								return $contextState.meta.restoring;
							},
							set restoring(value) {
								$contextState.setKey('meta', (previous) => ({ ...previous, restoring: value }));
							},

							get preview() {
								return $contextState.meta.preview;
							},
							set preview(value) {
								$contextState.setKey('meta', (previous) => ({ ...previous, preview: value }));
							},

							get goingBack() {
								return $contextState.meta.goingBack;
							},
							set goingBack(value) {
								$contextState.setKey('meta', (previous) => ({ ...previous, goingBack: value }));
							},
						},
					};

					return context;
				}),
				removeContext(name: string) {
					removeContext(name);
					removeContextState(name);
					cleanup[name]?.();
					cleanup[name] = noop;
				},
				ui: {
					showScreen(name: NovelyScreen) {
						$rendererState.setKey('screen', name);
					},
					getScreen() {
						return $rendererState.screen;
					},
					showLoading() {
						$rendererState.setKey('loadingShown', true);
					},
					hideLoading() {
						$rendererState.setKey('loadingShown', false);
					},
					showExitPrompt() {
						$rendererState.setKey('exitPromptShown', true);
					},
					start: createStartFunction(() => {
						const Root = createRootComponent({
							setRoot,
							renderer,
							fullscreen,
							emitter,
							controls,
							showAudioSettings,
							rendererContext: renderer.getContext(options.mainContextKey),
							coreOptions: options,
							$rendererState,
							$contextState: useContextState(options.mainContextKey),
							audio,
						});

						return render(() => <Root />, target);
					}),
				},
				misc: {
					preloadImage: <T extends string>(src: T) => {
						createImageSync(src);

						return src;
					},
					preloadImageBlocking: async (src: string) => {
						await createImage(src);
					},
					preloadAudioBlocking,
				},
				actions: {
					showImage,
					hideImage,
					setMood,
				},
			};

			renderer satisfies Renderer;

			return renderer;
		},
		registerScreen(name: string, screen: StateScreen) {
			$rendererState.setKey('screens', (previous) => ({ ...previous, [name]: screen }));
		},
		registerMainmenuItem(fn: StateMainmenuItem) {
			$rendererState.setKey('mainmenu', (previous) => [...previous, fn]);
		},
	};
};

/**
 * @deprecated import `createRenderer` instead
 */
export const createSolidRenderer = createRenderer;

export { createRenderer };
export type { StateScreen, StateScreens, SolidRendererStore };
