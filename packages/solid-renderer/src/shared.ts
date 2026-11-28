import type { SolidRendererStore } from './types';
import { createShared } from './internal';

const { useShared, removeShared } = createShared<SolidRendererStore>(() => {
	return {
		characters: {},
	};
});

export { useShared, removeShared };
