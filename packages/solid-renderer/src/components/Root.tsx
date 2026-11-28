import { Provider } from '$context';
import { CustomScreen, Game, Loading, MainMenu, Saves, Settings } from '$screens';
import type { Context, Renderer, RendererInit } from '@novely/core';
import type { Component } from 'solid-js';
import { Match, Show, Switch, createEffect } from 'solid-js';
import type { createAudio } from '../audio';
import type { IContextState } from '../context-state';
import type { Emitter } from '../emitter';
import { useShared } from '../shared';
import type { ReactiveStore, RendererStateStore } from '../state';
import type { EmitterEventsMap, RendererStoreExtension } from '../types';

type CreateRootComponentOpts = {
	setRoot: (root: HTMLDivElement) => void;
	renderer: Renderer;
	fullscreen: boolean;
	emitter: Emitter<EmitterEventsMap>;
	controls: 'inside' | 'outside';
	showAudioSettings: boolean;
	rendererContext: Context;
	coreOptions: RendererInit<any, any>;
	$contextState: IContextState;
	$rendererState: ReactiveStore<RendererStateStore<RendererStoreExtension>>;
	audio: ReturnType<typeof createAudio>;
};

const createRootComponent = ({
	$rendererState,
	$contextState,
	coreOptions,
	setRoot,
	renderer,
	showAudioSettings,
	fullscreen,
	emitter,
	controls,
	rendererContext,
	audio,
}: CreateRootComponentOpts) => {
	const Root: Component = () => {
		const screen = () => $rendererState.screen;

		createEffect(
			() => screen(),
			(currentScreen) => {
				if (fullscreen && document.fullscreenEnabled) {
					if (currentScreen === 'game' && !document.fullscreenElement) {
						document.documentElement.requestFullscreen().catch(() => {});
					} else if (currentScreen === 'mainmenu' && document.fullscreenElement && 'exitFullscreen' in document) {
						document.exitFullscreen().catch(() => {});
					}
				}

				emitter.emit('screen:change', currentScreen);
			},
		);

		return (
			<div class="root" ref={setRoot}>
				<Provider
					$rendererState={$rendererState}
					storageData={coreOptions.storageData}
					coreData={coreOptions.coreData}
					options={coreOptions}
					renderer={renderer}
					emitter={emitter}
					getContext={renderer.getContext}
					removeContext={renderer.removeContext}
					audio={audio}
				>
					<Switch>
						<Match when={screen() === 'game'}>
							<Game
								$contextState={$contextState}
								context={rendererContext}
								controls={controls}
								store={useShared(coreOptions.mainContextKey)}
							/>
						</Match>
						<Match when={screen() === 'mainmenu'}>
							<MainMenu />
						</Match>
						<Match when={screen() === 'saves'}>
							<Saves />
						</Match>
						<Match when={screen() === 'settings'}>
							<Settings showAudioSettings={showAudioSettings} />
						</Match>
					</Switch>

					<Show when={$rendererState.loadingShown}>
						<Loading overlay />
					</Show>

					<CustomScreen name={screen()!} />
				</Provider>
			</div>
		);
	};

	return Root;
};

export { createRootComponent };
