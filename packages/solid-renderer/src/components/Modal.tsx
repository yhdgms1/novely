import type { JSX } from '@solidjs/web';
import type { Accessor, FlowComponent } from 'solid-js';
import { createEffect, omit, onSettled, untrack } from 'solid-js';

type NativeAttrs = JSX.DialogHtmlAttributes<HTMLDialogElement>;
type FinalNativeAttrs = Omit<NativeAttrs, 'open' | 'ref' | 'children'>;

type ModalProps = FinalNativeAttrs & {
	isOpen: Accessor<boolean>;
	setIsOpen?: (value: boolean) => void;
	trapFocus: Accessor<boolean>;
	isModal: boolean;
};

const Modal: FlowComponent<ModalProps> = (props) => {
	const rest = omit(props, 'isOpen', 'setIsOpen', 'trapFocus', 'isModal', 'class', 'children');

	let dialog: HTMLDialogElement | undefined;

	const handleKeydown = (event: KeyboardEvent) => {
		if (untrack(props.isOpen) && event.key === 'Tab') {
			if (!untrack(props.trapFocus) || !dialog) return;

			const tabbable = Array.from(dialog.querySelectorAll('*')).filter(
				(node) => (node as HTMLElement).tabIndex >= 0,
			);

			if (tabbable.length === 0) return;

			let index = tabbable.indexOf(document.activeElement!);

			if (index === -1 && event.shiftKey) index = 0;

			index += tabbable.length + (event.shiftKey ? -1 : 1);
			index %= tabbable.length;

			(tabbable[index] as HTMLElement).focus();
			event.preventDefault();
		}
	};

	onSettled(() => {
		window.addEventListener('keydown', handleKeydown);

		return () => window.removeEventListener('keydown', handleKeydown);
	});

	createEffect(
		() => [props.isOpen(), props.isModal] as const,
		([isOpen, isModal]) => {
			if (!dialog) return;

			dialog[isOpen ? (isModal ? 'showModal' : 'show') : 'close']();
		},
	);

	return (
		<dialog
			{...rest}
			class={['dialog', props.class]}
			ref={(element) => {
				dialog = element;
			}}
		>
			{props.children}
		</dialog>
	);
};

export { Modal };
