import { useData } from '$context';
import { Game } from '$screens';
import { capitalize, createImage, createRetrieved, getDocumentStyles, once } from '$utils';
import type { Save as NovelySave } from '@novely/core';
import { Portal } from '@solidjs/web';
import type { VoidComponent } from 'solid-js';
import { Show, createEffect, createSignal, onCleanup, untrack } from 'solid-js';
import { Transition } from '../Transition';
import { removeContextState, useContextState } from '../context-state';
import { removeShared, useShared } from '../shared';

const CURRENT_YEAR = new Date().getFullYear();

const stylesheet = createRetrieved(getDocumentStyles);
const style = createRetrieved(() => {
	const element = document.createElement('style');

	element.innerHTML = stylesheet();

	return element;
});

interface SaveProps {
	save: NovelySave;
	language: string;
	observed: boolean;
	overlayShown: boolean;
	onPreviewDone: () => void;
}

const Save: VoidComponent<SaveProps> = (props) => {
	const { t, options, getContext, storageData, storageDataUpdate, removeContext } = useData();
	const [iframe, setIframe] = createSignal<HTMLIFrameElement>();
	const [iframeLoaded, setIframeLoaded] = createSignal(false);

	const save = createRetrieved(() => props.save);
	const [timestamp, type] = save()[2];
	const date = new Date(timestamp);
	const key = `save-${timestamp}-${type}`;
	const $contextState = useContextState(key);
	const context = getContext(key);
	const year = date.getFullYear();

	let previewStarted = false;
	let onPreviewDone: () => void = () => {};
	let previewTimeoutId: ReturnType<typeof setTimeout> | undefined;
	let previewDoneTimeoutId: ReturnType<typeof setTimeout> | undefined;

	let previewDoneCalled = false;

	const previewDone = (done: () => void) => {
		if (previewDoneCalled) return;

		previewDoneCalled = true;
		previewDoneTimeoutId = setTimeout(done, 150);
	};

	const stringDate = () =>
		capitalize(
			date.toLocaleDateString(props.language, {
				year: year === CURRENT_YEAR ? undefined : 'numeric',
				month: 'long',
				day: 'numeric',
				dayPeriod: 'narrow',
				hour: 'numeric',
				minute: 'numeric',
			}),
		);

	const stringType = () => t(type === 'auto' ? 'novely-core-automatic' : 'novely-core-manual');

	const cleanup = once(() => {
		try {
			options.clearCustomActionsAtContext(context);
			removeContextState(key);
			removeContext(key);
			options.removeContext(key);
			removeShared(key);
		} catch (error) {
			console.error(error);
		}
	});

	const loadSave = () => {
		cleanup();
		options.set(save());
	};

	const removeSave = (dateToRemove: number) => {
		storageDataUpdate((previous) => {
			previous.saves = untrack(storageData).saves.filter((storedSave) => storedSave[2][0] !== dateToRemove);

			return previous;
		});
	};

	const onIframeLoaded = () => {
		const iframeElement = iframe();
		const contentDocument = iframeElement?.contentDocument;

		if (!contentDocument) return;

		contentDocument.head.insertAdjacentHTML(
			'beforeend',
			`<style>:root { font-size: 30%; background: black; cursor: pointer; } * { pointer-events: none; } *, *::before, *::after { animation-play-state: paused !important; animation-fill-mode: forwards !important; animation-direction: reverse !important; }</style>`,
		);

		const styleClone = contentDocument.importNode(style(), true);

		contentDocument.head.appendChild(styleClone);
		context.root = contentDocument.body;
		setIframeLoaded(true);
	};

	createEffect(
		() => props.onPreviewDone,
		(callback) => {
			onPreviewDone = callback;
		},
	);

	createEffect(
		() => [props.observed, iframeLoaded(), save()] as const,
		([observed, loaded, currentSave]) => {
			if (!observed || !loaded || previewStarted) return;

			previewStarted = true;
			let cancelled = false;
			const done = onPreviewDone;

			previewTimeoutId = setTimeout(() => {
				if (!cancelled) previewDone(done);
			}, 1000);

			const runPreview = async () => {
				try {
					const { assets } = await options.preview(currentSave, key);

					if (cancelled) return;

					if (assets.length === 0) {
						previewDone(done);

						return;
					}

					const promises = assets.map(async (asset) => {
						const assetType = await options.getResourseType(asset);

						if (assetType === 'image') {
							await createImage(asset);
						}
					});

					await Promise.allSettled(promises);

					if (!cancelled) previewDone(done);
				} catch {
					if (!cancelled) previewDone(done);
				}
			};

			void runPreview();

			return () => {
				cancelled = true;
				clearTimeout(previewTimeoutId);
			};
		},
	);

	onCleanup(() => {
		cleanup();
		clearTimeout(previewTimeoutId);
		clearTimeout(previewDoneTimeoutId);
	});

	return (
		<li class="saves__list-item" data-timestamp={timestamp}>
			<div
				class="saves__list-item__load"
				role="button"
				tabindex="0"
				aria-label={t('novely-core-load-save-from', { date: stringDate() })}
				onClick={loadSave}
				onKeyDown={(event) => {
					if (event.code === 'Enter') loadSave();
				}}
				onKeyUp={(event) => {
					if (event.code === 'Space') loadSave();
				}}
			>
				<Transition name="saves__list-item__overlay">
					<Show when={props.overlayShown}>
						<div class="saves__list-item__overlay" />
					</Show>
				</Transition>

				<Show when={props.observed} fallback={<div class="saves__list-item__iframe" />}>
					<iframe
						loading={undefined}
						tabindex="-1"
						class="saves__list-item__iframe"
						ref={(element) => setIframe(element)}
						src="about:blank"
						onLoad={onIframeLoaded}
					/>

					<Show when={iframeLoaded()}>
						<Portal mount={context.root}>
							<Game
								controls="outside"
								$contextState={$contextState}
								context={context}
								store={useShared(key)}
								isPreview={true}
							/>
						</Portal>
					</Show>
				</Show>
			</div>

			<div class="saves__list-item__description">
				<div aria-hidden="true">{stringDate()}</div>
				<div>{stringType()}</div>
			</div>

			<button
				type="reset"
				class="button saves__button-reset"
				aria-label={t('novely-core-delete-save-from', { date: stringDate() })}
				onClick={[removeSave, timestamp]}
			>
				<span>{t('novely-core-remove')}</span>
			</button>
		</li>
	);
};

export { Save };
