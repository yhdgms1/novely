import type { CustomHandler, MessageContent, ValidAction } from '@novely/core';
import { useContextState } from '../context-state';

const SET_MOOD = Symbol();

const setMood = (mood: MessageContent) => {
	const handler: CustomHandler = ({ contextKey, localize, format, clear }) => {
		const ctx = useContextState(contextKey);
		const content = typeof mood === 'string' ? mood : localize(mood.id, mood.args);
		const resolvedMood = format(content);

		if (content === "''" || content === '""' || resolvedMood === '') ctx.setKey('mood', '');
		else ctx.setKey('mood', content);

		clear(() => {
			ctx.setKey('mood', '');
		});
	};

	handler.id = SET_MOOD;
	handler.key = 'set-mood';
	handler.callOnlyLatest = true;

	return ['custom', handler] as ValidAction;
};

export { setMood };
