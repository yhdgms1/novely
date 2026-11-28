import { onSettled } from 'solid-js';

const clickOutside = (handler: () => void) => {
	let node: HTMLElement | undefined;

	onSettled(() => {
		if (!node) return;

		const handleClick = (event: MouseEvent) => {
			if (node && !node.contains(event.target as HTMLElement) && !event.defaultPrevented) {
				handler();
			}
		};

		document.addEventListener('click', handleClick, true);

		return () => document.removeEventListener('click', handleClick, true);
	});

	return (element: HTMLElement) => {
		node = element;
	};
};

export { clickOutside };
