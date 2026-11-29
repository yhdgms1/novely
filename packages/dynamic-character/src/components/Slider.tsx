import type { JSX } from '@solidjs/web';
import type { MessageArgs, MessageContent } from '@novely/core';
import type { Accessor, Component } from 'solid-js';
import { createEffect, createSignal, For } from 'solid-js';
import type { EmotionObject, PickerUiMessages } from '../types';

type SliderProps = {
	initialSlideIndex: number;
	slides: string[];
	expanded: boolean;
	appearance: EmotionObject;
	format: (content: MessageContent, args?: MessageArgs) => string;
	ui: PickerUiMessages;
	children: (slide: string, index: Accessor<number>) => JSX.Element;
	onIndexChange: (currentIndex: number, appearance: EmotionObject) => void;
};

const Slider: Component<SliderProps> = (props) => {
	const [currentSlide, setCurrentSlide] = createSignal(() => props.initialSlideIndex);
	let onIndexChange: (index: number, appearance: EmotionObject) => void = () => {};
	let currentAppearance: EmotionObject;

	createEffect(
		() => props.onIndexChange,
		(callback) => {
			onIndexChange = callback;
		},
	);

	createEffect(
		() => props.appearance,
		(appearance) => {
			currentAppearance = appearance;
		},
	);

	createEffect(
		() => currentSlide(),
		(currentIndex) => {
			onIndexChange(currentIndex, currentAppearance);
		},
	);

	return (
		<div
			role="region"
			aria-label={props.format(props.ui.variants)}
			class={{
				'ndc-slider': true,
				'ndc-slider-picker-collapsed': !props.expanded,
			}}
			onKeyDown={(event) => {
				if (event.key === 'ArrowLeft') {
					setCurrentSlide((value) => (value > 0 ? value - 1 : props.slides.length - 1));
				} else if (event.key === 'ArrowRight') {
					setCurrentSlide((value) => (value < props.slides.length - 1 ? value + 1 : 0));
				}
			}}
		>
			<div role="group" class="ndc-controls" aria-label={props.format(props.ui.slidesControl)}>
				<button
					type="button"
					class="ndc-button-nav ndc-button-nav-prev"
					aria-label={props.format(props.ui.prevSlide)}
					onClick={() => {
						setCurrentSlide((slide) => (slide > 0 ? slide - 1 : props.slides.length - 1));
					}}
				>
					<svg data-icon fill="currentColor" viewBox="0 0 256 256">
						<path d="M165.66 202.34a8 8 0 0 1-11.32 11.32l-80-80a8 8 0 0 1 0-11.32l80-80a8 8 0 0 1 11.32-11.32L91.31 128Z" />
					</svg>
				</button>

				<button
					type="button"
					class="ndc-button-nav ndc-button-nav-next"
					aria-label={props.format(props.ui.nextSlide)}
					onClick={() => {
						setCurrentSlide((slide) => (slide < props.slides.length - 1 ? slide + 1 : 0));
					}}
				>
					<svg data-icon fill="currentColor" viewBox="0 0 256 256">
						<path d="m181.66 133.66-80 80a8 8 0 0 1 0 11.32l80-80a8 8 0 0 1-11.32-11.32L164.69 128 90.34 53.66a8 8 0 0 1 11.32-11.32l80 80a8 8 0 0 1 0 11.32Z" />
					</svg>
				</button>
			</div>

			<div class="ndc-slides" aria-live="polite">
				<For each={props.slides}>
					{(variant, index) => (
						<div
							role="group"
							class={{
								'ndc-slide': true,
								'ndc-slide-active': currentSlide() === index(),
							}}
						>
							{props.children(variant, index)}
						</div>
					)}
				</For>
			</div>
		</div>
	);
};

export { Slider };
