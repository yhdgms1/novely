import { Icon } from '$components';
import { useData } from '$context';
import { simple } from '$utils';
import type { NovelyScreen } from '@novely/core';
import type { VoidComponent } from 'solid-js';
import { For, Show } from 'solid-js';

const MainMenu: VoidComponent = () => {
	const { t, storageData, coreData, options, $rendererState } = useData();
	const language = () => storageData().meta[0];

	const goto = simple((screen: NovelyScreen | (string & Record<never, never>)) => {
		if (!coreData().dataLoaded) return;

		$rendererState.setKey('screen', screen as NovelyScreen);
	});

	return (
		<div class="main-menu">
			<div class="main-menu__controls">
				<button
					type="button"
					class="button main-menu__button"
					onClick={() => {
						options.newGame();
					}}
				>
					<span class="main-menu__button__text">{t('novely-core-new-game')}</span>
					<Icon icon="#novely-file-plus-icon" />
				</button>
				<button
					type="button"
					class="button main-menu__button"
					onClick={() => {
						options.restore();
					}}
				>
					<span class="main-menu__button__text">{t('novely-core-load-save')}</span>
					<Icon icon="#novely-play-game-icon" />
				</button>
				<button
					type="button"
					class="button main-menu__button"
					onClick={() => {
						goto('saves');
					}}
				>
					<span class="main-menu__button__text">{t('novely-core-saves')}</span>
					<Icon icon="#novely-files-icon" />
				</button>
				<button
					type="button"
					class="button main-menu__button"
					onClick={() => {
						goto('settings');
					}}
				>
					<span class="main-menu__button__text">{t('novely-core-settings')}</span>
					<Icon icon="#novely-settings-icon" />
				</button>

				<Show when={language()} keyed>
					{/* In case developer needs an icon they could provide it in HTML as a `innerHTML` prop */}
					<For each={$rendererState.mainmenu}>{(item) => <button {...item(goto)} />}</For>
				</Show>
			</div>
		</div>
	);
};

export { MainMenu };
