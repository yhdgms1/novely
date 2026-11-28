import type { Context } from '@novely/core';

const noop = () => {};

const escaped: Record<string, string> = {
	'"': '&quot;',
	"'": '&#39;',
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
};

const escapeHTML = (str: string) => {
	return String(str).replace(/["'&<>]/g, (match) => escaped[match]);
};

const createGetContext = () => {
	const cache = new Map<string, Context>();

	const getContextCached = (createContext: (key: string) => Context) => {
		return (key: string) => {
			const cached = cache.get(key);

			if (cached) {
				return cached;
			}

			const context = createContext(key);

			cache.set(key, context);

			return context;
		};
	};

	const removeContext = (key: string) => {
		cache.delete(key);
	};

	return {
		getContextCached,
		removeContext,
	};
};

const createRootSetter = (getContext: () => Context) => {
	let element: HTMLElement;

	return {
		root() {
			return element;
		},
		setRoot(root: HTMLElement) {
			element = root;

			const context = getContext();

			if (!context.root) {
				context.root = root;
			}
		},
	};
};

type MountFn = () => () => void;

const createStartFunction = (mount: MountFn) => {
	let unmount = noop;

	return () => {
		unmount();
		unmount = mount();

		return {
			unmount: () => {
				unmount();
				unmount = noop;
			},
		};
	};
};

const createShared = <T extends Record<PropertyKey, unknown>>(get: () => T) => {
	const cache = new Map<string, T>();

	const use = (id: string) => {
		const cached = cache.get(id);

		if (cached) {
			return cached;
		}

		const shared = get();

		cache.set(id, shared);

		return shared;
	};

	const remove = (id: string) => {
		cache.delete(id);
	};

	return {
		useShared: use,
		removeShared: remove,
	};
};

const useBackground = (backgrounds: Record<string, string>, set: (background: string) => void) => {
	const mediaQueries = Object.keys(backgrounds).map((media) => matchMedia(media));
	const allMedia = mediaQueries.find(({ media }) => media === 'all');

	const handle = () => {
		const last = mediaQueries.findLast(({ matches, media }) => matches && media !== 'all');
		const background = last ? backgrounds[last.media] : allMedia ? backgrounds['all'] : '';

		set(background);
	};

	for (const mediaQuery of mediaQueries) {
		mediaQuery.onchange = handle;
	}

	let disposed = false;

	Promise.resolve().then(() => {
		if (disposed) return;

		handle();
	});

	return {
		dispose() {
			for (const mediaQuery of mediaQueries) {
				mediaQuery.onchange = null;
			}

			disposed = true;
		},
	};
};

let vibrationPossible = false;
const enableVibration = () => {
	vibrationPossible = true;
};

document.addEventListener('pointerdown', enableVibration, { once: true });

const vibrate = (pattern: VibratePattern) => {
	if (vibrationPossible && 'vibrate' in navigator) {
		try {
			navigator.vibrate(pattern);
		} catch {}
	}
};

export {
	noop,
	escapeHTML,
	createGetContext,
	createRootSetter,
	createStartFunction,
	createShared,
	useBackground,
	vibrate,
};
