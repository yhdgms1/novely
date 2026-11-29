import type { Setter, VoidComponent } from 'solid-js';

import { useData } from '$context';
import { Show } from 'solid-js';
import { Icon } from './Icon';

type ControlPanelButtonsProps = {
	openSettings: () => void;
	closeDropdown: () => void;

	openDialogOverview: () => void;

	auto: boolean;
	setAuto: Setter<boolean>;
};

const ControlPanelButtons: VoidComponent<ControlPanelButtonsProps> = (props) => {
	const data = useData();

	return (
		<>
			<button
				role="menuitem"
				type="button"
				class="button control-panel__button"
				title={data.t('novely-core-go-back')}
				onClick={data.options.back}
			>
				<span class="control-panel__button__content">{data.t('novely-core-go-back')}</span>
				<Icon class="control-panel__button__icon" icon="#novely-back-icon" />
			</button>
			<button
				role="menuitem"
				type="button"
				class="button control-panel__button"
				title={data.t('novely-core-dialog-overview')}
				onClick={props.openDialogOverview}
				data-dialog-overview-button
			>
				<span class="control-panel__button__content">{data.t('novely-core-dialog-overview')}</span>
				<Icon class="control-panel__button__icon" icon="#novely-book-open-icon" />
			</button>
			<button
				role="menuitem"
				type="button"
				class="button control-panel__button"
				title={data.t('novely-core-do-save')}
				onClick={() => {
					data.options.save('manual');
				}}
			>
				<span class="control-panel__button__content">{data.t('novely-core-do-save')}</span>
				<Icon class="control-panel__button__icon" icon="#novely-save-icon" />
			</button>
			<button
				role="menuitem"
				type="button"
				class="button control-panel__button control-panel__button--auto-mode"
				title={data.t(props.auto ? 'novely-core-stop' : 'novely-core-auto')}
				onClick={() => {
					props.setAuto((prev) => !prev);
				}}
			>
				<span class="control-panel__button__content">
					{data.t(props.auto ? 'novely-core-stop' : 'novely-core-auto')}
				</span>
				<Icon class="control-panel__button__icon" icon={props.auto ? '#novely-stop-icon' : '#novely-play-icon'} />
			</button>
			<button
				role="menuitem"
				type="button"
				class="button control-panel__button"
				title={data.t('novely-core-settings')}
				onClick={() => {
					data.options.save('auto');
					data.options.exit(true);
					props.openSettings();
				}}
			>
				<span class="control-panel__button__content">{data.t('novely-core-settings')}</span>
				<Icon class="control-panel__button__icon" icon="#novely-settings-icon" />
			</button>
			<button
				role="menuitem"
				type="button"
				class="button control-panel__button"
				title={data.t('novely-core-exit')}
				onClick={() => {
					data.options.exit();
				}}
			>
				<span class="control-panel__button__content">{data.t('novely-core-exit')}</span>
				<Icon class="control-panel__button__icon" icon="#novely-x-icon" />
			</button>

			<Show when={data.media.hyperWide()}>
				<button
					role="menuitem"
					type="button"
					class="button control-panel__button"
					title={data.t('novely-core-close-menu')}
					onClick={() => {
						props.closeDropdown();
					}}
				>
					<Icon icon="#novely-x-icon" />
				</button>
			</Show>
		</>
	);
};

export { ControlPanelButtons };
