import { Icon } from '$components';
import type { JSX } from '@solidjs/web';
import type { FlowComponent } from 'solid-js';
import { createUniqueId, omit } from 'solid-js';

type NativeSelectProps = Omit<JSX.SelectHTMLAttributes<HTMLSelectElement>, 'class' | 'id' | 'children'>;

type SelectProps = NativeSelectProps & {
	icon: string;
	label: string;
};

const Select: FlowComponent<SelectProps> = (props) => {
	const rest = omit(props, 'icon', 'label', 'children');
	const id = createUniqueId();

	return (
		<div class="select">
			<label class="select__label" for={id}>
				<span class="select__label__icon" aria-hidden="true">
					<Icon icon={props.icon} />
				</span>{' '}
				{props.label}
			</label>

			<div class="select__select-container">
				<select {...rest} class="select__select" id={id}>
					{props.children}
				</select>

				<Icon class="select__icon" aria-hidden="true" icon="#novely-caret-down-icon" />
			</div>
		</div>
	);
};

export { Select };
