import type { JSX } from '@solidjs/web';
import type { VoidComponent } from 'solid-js';
import { omit } from 'solid-js';

type SVGAttributes = JSX.SvgSVGAttributes<SVGSVGElement>;
type IconProps = {
	icon: string;
};

const Icon: VoidComponent<SVGAttributes & IconProps> = (props) => {
	const rest = omit(props, 'icon');

	return (
		<svg data-icon fill="currentColor" width="24" height="24" viewBox="0 0 256 256" {...rest}>
			<use href={props.icon} />
		</svg>
	);
};

export { Icon };
