import type { MessageContent } from '@novely/core';
import type { ContextImages } from './custom-actions/show-hide-image';
import { createContextStateRoot } from './state';

const { useContextState, removeContextState } = createContextStateRoot(() => {
	return {
		images: [] as ContextImages,
		dialogOverviewShown: false,
		mood: '' as MessageContent,
	};
});

type IContextState = ReturnType<typeof useContextState>;

export { useContextState, removeContextState };
export type { IContextState };
