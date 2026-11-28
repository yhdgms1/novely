import { useData } from '$context';
import type { NovelyScreen } from '@novely/core';
import type { JSX } from '@solidjs/web';
import type { VoidComponent } from 'solid-js';
import { Show, createEffect, createSignal } from 'solid-js';
import { noop } from '../internal';

interface CustomScreenProps {
	name: string;
}

const CustomScreen: VoidComponent<CustomScreenProps> = (props) => {
	const { $rendererState } = useData();
	const [dom, setDOM] = createSignal<Element | JSX.Element | null>(null);

	let unmount = noop;

	createEffect(
		() => $rendererState.screens[props.name],
		(screen) => {
			if (!screen) {
				setDOM(null);

				return noop;
			}

			const current = screen();

			setDOM(current.mount());
			unmount = current.unmount || noop;

			return () => {
				unmount();
				unmount = noop;
			};
		},
	);

	const onClick: JSX.EventHandlerUnion<HTMLDivElement, MouseEvent> = ({ target }) => {
		if (target instanceof HTMLElement && target.dataset.novelyGoto) {
			$rendererState.setKey('screen', target.dataset.novelyGoto as NovelyScreen);
		}
	};

	return (
		<Show when={dom()}>
			<div class="custom" onClick={onClick}>
				{dom()}
			</div>
		</Show>
	);
};

export { CustomScreen };
