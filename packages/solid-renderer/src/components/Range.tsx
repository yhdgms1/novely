import { Icon } from '$components';
import type { JSX } from '@solidjs/web';
import type { VoidComponent } from 'solid-js';
import { createUniqueId, omit } from 'solid-js';

type NativeInputProps = Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'class' | 'id' | 'type'>;

type RangeProps = NativeInputProps & {
	icon: string;
	label: string;
};

const Range: VoidComponent<RangeProps> = (props) => {
	const rest = omit(props, 'icon', 'label');
	const id = createUniqueId();

	return (
		<div class="range">
			<label class="range__label" for={id}>
				<span class="range__label__icon" aria-hidden="true">
					<Icon icon={props.icon} />
				</span>{' '}
				{props.label}
			</label>

			<input {...rest} class="range__range" type="range" id={id} />
		</div>
	);
};

export { Range };
