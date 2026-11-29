import { removeTagsFromHTML } from '$utils';
import type { Context } from '@novely/core';
import type { VoidComponent } from 'solid-js';
import { createSignal, createEffect, createMemo, For, Loading, Show } from 'solid-js';
import { Icon, Modal } from '$components';
import type { createAudio } from '../audio';
import { useData } from '$context';

type DialogOverviewProps = {
	context: Context;

	shown: boolean;
	audio: ReturnType<typeof createAudio>;

	/**
	 * Close dialog overview
	 */
	close: () => void;
};

const DialogOverview: VoidComponent<DialogOverviewProps> = (props) => {
	const data = useData();

	const [scrollArea, setScrollArea] = createSignal<HTMLTableElement>();

	const [currentlyPlayingSource, setCurrentlyPlayingSource] = createSignal<null | string>(null);
	const [currentlyPlaying, setCurrentlyPlaying] = createSignal<null | ReturnType<typeof props.audio.getAudio>>(
		null,
	);

	let playingId = 0;

	const entries = createMemo(() => (props.shown ? data.options.getDialogOverview() : []));

	createEffect(
		() => [props.shown, currentlyPlaying(), scrollArea()] as const,
		([shown, current, scrollAreaElement]) => {
			if (shown) {
				/**
				 * When I open dialog overview — stop currently playing voice
				 */
				props.context.audio.voiceStop();

				if (scrollAreaElement) {
					Promise.resolve().then(() => {
						scrollAreaElement.lastElementChild?.scrollIntoView();
					});
				}
			} else {
				/**
				 * When I close it, stop currently playing voice from dialog overview
				 */
				current?.stop();
				setCurrentlyPlaying(null);
			}

			return () => current?.stop();
		},
	);

	return (
		<Modal class="dialog-overview" isModal={true} isOpen={() => props.shown} trapFocus={() => props.shown}>
			<div class="dialog-overview__head">
				<span>{data.t('novely-core-dialog-overview')}</span>

				<button
					type="button"
					class="button"
					onClick={() => {
						props.close();
					}}
				>
					{data.t('novely-core-close')}
				</button>
			</div>

			<div class="dialog-overview__body">
				<table class="dialog-overview__list" ref={setScrollArea}>
					<Show when={props.shown} keyed>
						<Loading>
							<For each={entries()}>
								{(entry) => (
									<tr class="dialog-overview__list-item">
										<td class="dialog-overview__list-item__name">
											<span>{removeTagsFromHTML(entry.name)}</span>
										</td>

										<td>
											<Show when={entry.voice}>
												<button
													type="button"
													class="dialog-overview__button-audio-control"
													onClick={async () => {
														if (!entry.voice) return;

														const voice = props.audio.getAudio('voice', entry.voice);
														const source = currentlyPlayingSource();

														if (currentlyPlayingSource() === entry.voice) {
															await voice.stop();

															setCurrentlyPlaying(null);
															setCurrentlyPlayingSource('');
														} else {
															if (source) {
																const previous = props.audio.getAudio('voice', source);

																await previous.stop();
															}

															setCurrentlyPlaying(voice);
															setCurrentlyPlayingSource(entry.voice);

															await voice.reset();
															await voice.play();

															const currentPlayingId = ++playingId;

															voice.onEnded(() => {
																if (currentPlayingId === playingId) {
																	setCurrentlyPlaying(null);
																	setCurrentlyPlayingSource('');
																}
															});
														}
													}}
												>
													<Icon
														icon={
															currentlyPlayingSource() === entry.voice ? '#novely-stop-icon' : '#novely-play-icon'
														}
													/>
												</button>
											</Show>
										</td>

										<td class="dialog-overview__list-item__text">
											<span>{removeTagsFromHTML(entry.text)}</span>
										</td>
									</tr>
								)}
							</For>
						</Loading>
					</Show>
				</table>
			</div>
		</Modal>
	);
};

export { DialogOverview };
