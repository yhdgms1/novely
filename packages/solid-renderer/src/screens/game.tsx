import { clickOutside } from '$actions';
import {
	Canvas,
	Character,
	ControlPanelButtons,
	DialogName,
	DialogOverview,
	Icon,
	Modal,
	createTypewriter,
} from '$components';
import { useData } from '$context';
import { canvasDrawImages, createImage, isCSSImage, onKey, signalFromStored } from '$utils';
import type { Context, MessageContent } from '@novely/core';
import type { VoidComponent } from 'solid-js';
import { For, Show, createEffect, createMemo, createSignal, createUniqueId, markRaw, untrack } from 'solid-js';
import { Transition } from '../Transition';
import type { IContextState } from '../context-state';
import type { SolidRendererStore } from '../renderer';

type GameProps = {
	context: Context;
	$contextState: IContextState;
	store: SolidRendererStore;
	controls: 'inside' | 'outside';
	isPreview?: boolean;
	className?: string;
};

const Game: VoidComponent<GameProps> = (props) => {
	const data = useData();
	const audio = data.audio;

	const text = () => props.$contextState.text;
	const dialog = () => props.$contextState.dialog;
	const characters = () => props.$contextState.characters;
	const choice = () => props.$contextState.choice;
	const input = () => props.$contextState.input;
	const background = () => props.$contextState.background;
	const custom = () => props.$contextState.custom;
	const images = () => props.$contextState.images;
	const dialogOverviewShown = () => props.$contextState.dialogOverviewShown;
	const mood = () => props.$contextState.mood;
	const loading = () => props.$contextState.loading;
	const exitPromptShown = () => data.$rendererState.exitPromptShown;

	const resolvedText = createMemo(() =>
		text()
			.content.map((content) => data.resolve(content))
			.join(' '),
	);
	const resolvedDialog = createMemo(() => data.resolve(dialog().content));
	const resolvedChoiceLabel = createMemo(() => data.resolve(choice().label));
	const resolvedInputLabel = createMemo(() => data.resolve(input().label));
	const resolveChoiceTitle = (content: MessageContent) => data.resolve(content);

	const [auto, setAuto] = createSignal(false);

	const onInputButtonClick = () => {
		if (input().error) return;

		const { resolve, cleanup } = input();

		cleanup?.();
		resolve?.();
	};

	const customs = () => Object.values(custom()).filter((value) => value !== undefined);

	const TextWriter = createTypewriter({
		resolve() {
			text().resolve?.();
		},
		ignore() {
			return props.context.meta.goingBack || Boolean(props.isPreview);
		},
		onComplete(reducedMotion, click) {
			if (!auto()) return;

			if (reducedMotion) {
				setAuto(false);
			} else {
				click();
			}
		},
	});

	const DialogWriter = createTypewriter({
		resolve() {
			dialog().resolve?.();
		},
		ignore() {
			return props.context.meta.goingBack || Boolean(props.isPreview);
		},
		onComplete(reducedMotion, click) {
			if (!auto()) return;

			if (reducedMotion) {
				setAuto(false);
			} else {
				click();
			}
		},
	});

	const controlPanelMenuID = createUniqueId();
	const [controlPanelMenuExpanded, setControlPanelMenuExpanded] = createSignal(false);

	createEffect(
		() => data.media.hyperWide(),
		(hyperWide) => {
			if (!hyperWide) {
				setControlPanelMenuExpanded(false);
			}
		},
	);

	const charactersCount = createMemo(() => {
		return Object.values(characters()).reduce((count, character) => {
			return character?.visible ? count + 1 : count;
		}, 0);
	});

	const [bg, setBg] = createSignal('');

	createEffect(
		() => background().background,
		(currentBackground) => {
			let cancelled = false;

			if (isCSSImage(currentBackground)) {
				createImage(currentBackground).then(() => {
					if (!cancelled) {
						setBg(`url(${JSON.stringify(currentBackground)})`);
					}
				});
			} else {
				setBg(currentBackground);
			}

			return () => {
				cancelled = true;
			};
		},
	);

	return (
		<div class={[props.className, 'game', { preview: props.isPreview }]}>
			<div
				class="background"
				style={{
					'background-color': bg().startsWith('url') ? undefined : bg(),
					'background-image': bg().startsWith('url') ? bg() : undefined,
				}}
			/>

			<div
				data-characters={true}
				class="characters"
				style={{
					'--shown-characters-count': charactersCount(),
				}}
			>
				<For each={Object.entries(characters())}>
					{([character, characterState]) => (
						<Show when={characterState && characterState.visible}>
							<Character character={character} characters={props.store.characters} />
						</Show>
					)}
				</For>
			</div>

			<div
				class={[
					'action-dialog',
					{
						'action-dialog--visible': dialog().visible,
						'action-dialog--hidden': !dialog().visible,
					},
				]}
			>
				<DialogName character={dialog().miniature.character} name={dialog().name} mood={mood()} />
				<div
					class="action-dialog-container"
					data-no-person={!(dialog().miniature.character && dialog().miniature.emotion)}
					aria-disabled={!resolvedDialog() ? 'true' : 'false'}
					role="button"
					tabindex={0}
					onClick={DialogWriter.click}
					onKeyPress={onKey(DialogWriter.click, 'Enter')}
					onKeyDown={onKey(DialogWriter.click, ' ')}
				>
					<Show when={dialog().miniature.emotion}>
						<div class="action-dialog-person">
							<Show when={dialog().miniature.emotion} keyed>
								{(emotion) => {
									const portrait = createMemo(() => {
										const character = dialog().miniature.character;

										if (!character) return null;

										if (
											!props.store.characters[character] ||
											!props.store.characters[character].emotions[emotion]
										) {
											props.context.character(character).emotion(emotion, false);
										}

										const image = props.store.characters[character].emotions[emotion];

										if ('src' in image) return image;

										const canvas = document.createElement('canvas');

										canvasDrawImages(canvas, undefined, Object.values(image));

										return canvas;
									});

									return <>{portrait()}</>;
								}}
							</Show>
						</div>
					</Show>

					<div class={['action-dialog-content', { 'action-dialog-content--disable-shadow': props.isPreview }]}>
						<DialogWriter.Typewriter content={resolvedDialog()} />
					</div>
				</div>
			</div>

			<Modal
				class="choice-dialog"
				isModal={false}
				inert={props.isPreview}
				isOpen={() => choice().visible}
				trapFocus={() => !props.isPreview && !exitPromptShown()}
			>
				<span
					class="dialog-label"
					data-used={Boolean(resolvedChoiceLabel())}
					aria-hidden={!resolvedChoiceLabel() ? 'true' : 'false'}
				>
					{resolvedChoiceLabel() || <>&#8197;</>}
				</span>

				<div class="choice-dialog__choices">
					<For each={choice().choices}>
						{([choiceText, activeStored, visibleStored, onSelect, image], index) => {
							const active = signalFromStored(activeStored);
							const visible = signalFromStored(visibleStored);
							const disabled = () => !active();

							return (
								<Show when={visible()}>
									<button
										type="button"
										class="button choice-dialog__choice"
										aria-disabled={disabled() ? 'true' : 'false'}
										onClick={() => {
											onSelect();

											if (disabled()) return;

											choice().resolve?.(index());
										}}
									>
										<span>{resolveChoiceTitle(choiceText)}</span>

										<Show when={image !== ''}>
											<Canvas
												class="choice-dialog__choice-image"
												resize={false}
												render={async (canvas, context) => {
													const loadedImage = await createImage(image);

													if (!loadedImage) return;

													canvas.width = loadedImage.width;
													canvas.height = loadedImage.height;
													context.drawImage(loadedImage, 0, 0, canvas.width, canvas.height);
												}}
											/>
										</Show>
									</button>
								</Show>
							);
						}}
					</For>
				</div>
			</Modal>

			<Modal
				class="input-dialog"
				isModal={false}
				inert={props.isPreview}
				isOpen={() => input().visible}
				trapFocus={() => !props.isPreview && !exitPromptShown()}
			>
				<label for="novely-input" class="input-dialog__text input-dialog__label">
					{resolvedInputLabel()}
				</label>

				{input().element}

				<span class="input-dialog__text input-dialog__error" aria-live="polite" aria-atomic="true">
					{input().error}
				</span>

				<button
					type="submit"
					class="button dialog-input__button"
					onClick={onInputButtonClick}
					aria-disabled={input().error ? 'true' : 'false'}
				>
					{data.t('novely-core-submit')}
				</button>
			</Modal>

			<Modal
				class="exit-dialog"
				isModal={true}
				isOpen={() => !props.isPreview && exitPromptShown()}
				trapFocus={() => !props.isPreview && exitPromptShown()}
			>
				<span class="dialog-label">{data.t('novely-core-exit-dialog-warning')}</span>

				<div class="exit-dialog-buttons">
					<button
						type="button"
						class="button"
						onClick={() => {
							data.$rendererState.setKey('exitPromptShown', false);
						}}
					>
						{data.t('novely-core-exit-dialog-back')}
					</button>

					<button
						type="button"
						class="button"
						onClick={() => {
							data.options.exit(true);
						}}
					>
						{data.t('novely-core-exit-dialog-exit')}
					</button>
				</div>
			</Modal>

			<div data-custom={true}>
				<For each={customs()}>{(value) => <>{value!.node}</>}</For>
			</div>

			<div
				class={['action-text', { 'action-text--shown': Boolean(resolvedText()) }]}
				aria-disabled={!resolvedText() ? 'true' : 'false'}
				role="button"
				tabindex={0}
				onClick={TextWriter.click}
				onKeyPress={onKey(TextWriter.click, 'Enter')}
				onKeyDown={onKey(TextWriter.click, ' ')}
			>
				<TextWriter.Typewriter content={resolvedText()} />
			</div>

			<Show when={!props.isPreview}>
				<div class="control-panel">
					<Show when={data.media.hyperWide()}>
						<Show when={!controlPanelMenuExpanded()}>
							<button
								type="button"
								class="button control-panel__button"
								title={data.t('novely-core-open-menu')}
								aria-controls={controlPanelMenuID}
								aria-expanded={controlPanelMenuExpanded() ? 'true' : 'false'}
								onClick={() => {
									setControlPanelMenuExpanded((previous) => !previous);
								}}
							>
								<Icon icon="#novely-list-icon" />
							</button>
						</Show>
					</Show>

					<Show when={data.media.hyperWide() && controlPanelMenuExpanded() && !exitPromptShown()}>
						<span class="control-panel-container-fix" aria-hidden="true">
							&#8203;
						</span>
						<div class="control-panel-container-backdrop" />
					</Show>

					<div
						role="menubar"
						id={controlPanelMenuID}
						class={[
							'control-panel-container',
							{
								'control-panel-container--center': props.controls === 'inside',
								'control-panel-container--wide-closed': data.media.hyperWide() && !controlPanelMenuExpanded(),
								'control-panel-container--wide-open': data.media.hyperWide() && controlPanelMenuExpanded(),
							},
						]}
						ref={clickOutside(() => {
							if (untrack(data.media.hyperWide) && untrack(controlPanelMenuExpanded)) {
								setControlPanelMenuExpanded(false);
							}
						})}
					>
						<ControlPanelButtons
							openSettings={() => {
								data.$rendererState.setKey('screen', 'settings');
							}}
							closeDropdown={() => {
								setControlPanelMenuExpanded(false);
							}}
							openDialogOverview={() => {
								props.$contextState.setKey('dialogOverviewShown', true);
							}}
							auto={auto()}
							setAuto={setAuto}
						/>
					</div>
				</div>
			</Show>

			<div class="action-image">
				<For each={images()} keyed={false}>
					{(image) => {
						const transitionState: {
							classesIn?: string[];
							classesOut?: string[];
							onIn?: () => void;
							onOut?: () => void;
						} = {};

						createEffect(
							() => {
								const current = image();

								return [
									current.classesIn ? markRaw([...current.classesIn]) : undefined,
									current.classesOut ? markRaw([...current.classesOut]) : undefined,
									current.onIn,
									current.onOut,
								] as const;
							},
							([classesIn, classesOut, onIn, onOut]) => {
								transitionState.classesIn = classesIn;
								transitionState.classesOut = classesOut;
								transitionState.onIn = onIn;
								transitionState.onOut = onOut;
							},
						);

						return (
							<Transition
								onEnter={(element, done) => {
									const classesIn = transitionState.classesIn;

									const onCompleted = () => {
										done();
										transitionState.onIn?.();
									};

									if (!classesIn || classesIn.length === 0) return onCompleted();

									element.classList.add(...classesIn);
									element.addEventListener('animationend', onCompleted, { once: true });
								}}
								onExit={(element, done) => {
									const classesOut = transitionState.classesOut;

									const onCompleted = () => {
										done();
										transitionState.onOut?.();
									};

									if (!classesOut || classesOut.length === 0) return onCompleted();

									element.classList.add(...classesOut);
									element.addEventListener('animationend', onCompleted, { once: true });
								}}
							>
								<Show when={image().visible}>
									<div class="action-image__image-container">{image().image}</div>
								</Show>
							</Transition>
						);
					}}
				</For>
			</div>

			<DialogOverview
				context={props.context}
				audio={audio}
				shown={Boolean(!props.isPreview && dialogOverviewShown())}
				close={() => {
					props.$contextState.setKey('dialogOverviewShown', false);
				}}
			/>

			<Show when={loading()}>
				<div class="loading overlay game">
					<div class="loading__animation">
						<div />
						<div />
						<div />
						<div />
					</div>
				</div>
			</Show>
		</div>
	);
};

export { Game };
