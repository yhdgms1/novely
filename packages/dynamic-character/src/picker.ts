import type { CustomHandler, MessageArgs, MessageContent } from '@novely/core';
import type { Setter } from 'solid-js';
import type { AllThis, EmotionObject, InternalShowPickerOptions } from './types';
import { createComponent, createSignal } from 'solid-js';
import { render } from '@solidjs/web';
import { getEmotionString, getSavedEmotion, once, saveEmotion } from './utils';
import { Picker } from './components/Picker';

const CHARACTER_STYLE_PICKER = Symbol();
const PRELOADED_EMOTIONS = new Set<string>();

const showPicker = function (this: AllThis, options: InternalShowPickerOptions) {
	const {
		clothingData,
		options: { character: characterId, defaultAttributes, defaultBase },
	} = this;
	const { base, attributes } = clothingData;

	const handler: CustomHandler = ({
		clear,
		flags,
		getDomNodes,
		rendererContext,
		format,
		localize,
		language,
		state,
	}) => {
		const [currentLanguage, setCurrentLanguage] = createSignal(language.get());
		const unsubscribe = language.subscribe(setCurrentLanguage);

		const formatMessage = (content: MessageContent, args?: MessageArgs) => {
			currentLanguage();
			return format(content, args);
		};

		const initialEmotion = getSavedEmotion(state, characterId, clothingData, {
			base: defaultBase,
			attributes: defaultAttributes,
		});

		const { promise, resolve } = Promise.withResolvers<void>();
		const { element } = getDomNodes(true);

		const character = rendererContext.character(characterId);

		character.emotion(getEmotionString(initialEmotion), true);
		character.append();

		const title =
			options.type === 'base'
				? localize('novely-dynamic-character-picker-title-base')
				: localize('novely-dynamic-character-attribute-label', { attribute: options.name });

		const variantMessage = (variant: string) =>
			options.type === 'base'
				? localize('novely-dynamic-character-base', { base: variant })
				: localize('novely-dynamic-character-variant', {
						attribute: options.name,
						variant,
					});

		const ui = {
			variants: localize('novely-dynamic-character-ui-variants'),
			slidesControl: localize('novely-dynamic-character-ui-slides-control'),
			prevSlide: localize('novely-dynamic-character-ui-prev-slide'),
			nextSlide: localize('novely-dynamic-character-ui-next-slide'),
			submit: localize('novely-dynamic-character-ui-submit'),
			buy: localize('novely-dynamic-character-ui-buy'),
		};

		const { slides, pricing, getInitialSlideIndex } = (() => {
			const { pricing } = clothingData;

			if (options.type === 'attribute') {
				const slides = attributes[options.name];

				return {
					slides: attributes[options.name],
					pricing: pricing ? slides.map((s) => pricing.attributes[options.name][s]) : Array(slides.length).fill(0),

					getInitialSlideIndex: (appearance: EmotionObject): number => {
						return slides.indexOf(appearance.attributes[options.name]);
					},
				};
			}

			return {
				slides: base,
				pricing: pricing ? base.map((s) => pricing.base[s]) : Array(base.length).fill(0),

				getInitialSlideIndex: (appearance: EmotionObject): number => {
					return base.indexOf(appearance.base);
				},
			};
		})();

		const onIndexChange = (appearance: EmotionObject, setAppearance: Setter<EmotionObject>, slide: number) => {
			/**
			 * Update current
			 */
			const updated = slides[slide];

			let emotion = '';

			if (options.type === 'base') {
				emotion = getEmotionString(
					setAppearance({
						base: updated,
						attributes: appearance.attributes,
					}),
				);
			} else {
				emotion = getEmotionString(
					setAppearance({
						base: appearance.base,
						attributes: {
							...appearance.attributes,
							[options.name]: updated,
						},
					}),
				);
			}

			character.emotion(emotion, true);
			PRELOADED_EMOTIONS.add(emotion);

			/**
			 * Preload previous and next
			 */
			const nextIndex = slide < slides.length - 1 ? slide + 1 : 0;
			const prevIndex = slide > 0 ? slide - 1 : slides.length - 1;

			for (const index of [nextIndex, prevIndex]) {
				let emotion = '';

				if (options.type === 'base') {
					emotion = getEmotionString({ base: slides[index], attributes: appearance.attributes });
				} else {
					emotion = getEmotionString({
						base: appearance.base,
						attributes: { ...appearance.attributes, [options.name]: slides[index] },
					});
				}

				if (PRELOADED_EMOTIONS.has(emotion)) {
					continue;
				} else {
					PRELOADED_EMOTIONS.add(emotion);
				}

				character.emotion(emotion, false);
			}
		};

		const saveEmotionWrapper = (appearance: EmotionObject) => {
			saveEmotion(state, characterId, appearance);
		};

		const cleanup = render(
			() =>
				createComponent(Picker, {
					title,
					format: formatMessage,
					initialExpanded: !flags.preview,
					initialEmotion,
					slides,
					pricing,
					variantMessage,
					ui,
					getInitialSlideIndex,
					onIndexChange,
					saveEmotion: saveEmotionWrapper,
					submit: resolve,
					buy: options.buy,
					isBought: options.isBought,
				}),
			element,
		);

		const cleanupOnce = once(() => {
			unsubscribe();
			cleanup();
		});

		clear(cleanupOnce);
		promise.then(cleanupOnce);

		return promise;
	};

	handler.id = CHARACTER_STYLE_PICKER;
	handler.key = `show-picker--${characterId}`;
	handler.callOnlyLatest = true;
	handler.requireUserAction = true;

	return handler;
};

export { showPicker };
