import { useData } from '$context';
import type { MessageContent } from '@novely/core';
import { Show } from 'solid-js';
import type { VoidComponent } from 'solid-js';

type DialogNameProps = {
	character?: string;
	name: MessageContent;
	mood: MessageContent;
};

const DialogName: VoidComponent<DialogNameProps> = (props) => {
	const data = useData();

	const color = () => {
		return props.character ? data.options.getCharacterColor(props.character) : '#000';
	};

	const name = () => data.resolve(props.name);
	const mood = () => data.resolve(props.mood);

	return (
		<div
			class="action-dialog-name"
			style={{
				color: color(),
				opacity: props.character ? 1 : 0,
				visibility: props.character ? 'visible' : 'hidden',
			}}
		>
			{name() || <>&#8197;</>}

			<Show when={mood()}>
				{(resolvedMood) => {
					return (
						<>
							&nbsp;
							<span class="action-dialog-mood-separator">&#10022;</span>
							&nbsp;
							{resolvedMood()}
						</>
					);
				}}
			</Show>
		</div>
	);
};

export { DialogName };
