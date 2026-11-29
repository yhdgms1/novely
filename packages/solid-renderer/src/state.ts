import type { CustomHandler, MessageContent, NovelyScreen, Stored } from '@novely/core';
import type { Store } from 'solid-js';
import { createStore, flush } from 'solid-js';

type Disposable = {
	resolve?: () => void;
};

type WithActionVisibility = {
	visible: boolean;
};

type Labelled = {
	label: MessageContent;
};

type ContextStateBackground = {
	background: string;
	clear?: () => void;
};

type ContextStateCharacter = WithActionVisibility & {
	style: string | undefined;
	hideTimeoutId?: ReturnType<typeof setTimeout>;
};

type ContextStateCharacters = {
	[key: string]: ContextStateCharacter | undefined;
};

type ContextStateCustomHandler = {
	node: null | HTMLDivElement;
	fn: CustomHandler;
};

type ContextStateCustomHandlers = {
	[key: string]: ContextStateCustomHandler | undefined;
};

type ContextStateText = Disposable & {
	content: MessageContent[];
};

type ContextStateDialog = Disposable &
	WithActionVisibility & {
		content: MessageContent;
		name: MessageContent;
		miniature: {
			character?: string;
			emotion?: string;
		};
	};

type ContextStateInput = Disposable &
	WithActionVisibility &
	Labelled & {
		element: null | HTMLInputElement;
		error: string;
		cleanup?: () => void;
	};

type ContextStateChoice = WithActionVisibility &
	Labelled & {
		choices: [
			title: MessageContent,
			active: Stored<boolean>,
			visible: Stored<boolean>,
			onselect: () => void,
			image: string,
		][];
		resolve?: (selected: number) => void;
	};

type ContextStateMeta = {
	restoring: boolean;
	preview: boolean;
	goingBack: boolean;
};

type ContextState = {
	background: ContextStateBackground;
	characters: ContextStateCharacters;
	text: ContextStateText;
	dialog: ContextStateDialog;
	input: ContextStateInput;
	choice: ContextStateChoice;
	meta: ContextStateMeta;
	custom: ContextStateCustomHandlers;
	loading: boolean;
};

type RendererState = {
	screen: NovelyScreen;
	loadingShown: boolean;
	exitPromptShown: boolean;
};

type ContextStateStore<Extension extends object = Record<never, never>> = ContextState & Extension;
type RendererStateStore<Extension extends object = Record<never, never>> = RendererState & Extension;

type ValueSetter<T> = Exclude<T, Function> | ((previous: T) => T);

type ReactiveStore<T extends object> = Store<T> & {
	get(): T;
	setKey<K extends keyof T>(key: K, setter: ValueSetter<T[K]>): T[K];
	mutate<Value>(getPath: (state: T) => Value, setter: ValueSetter<Value>): Value;
};

const getDefaultContextState = (): ContextState => {
	return {
		background: {
			background: '#0000',
		},
		characters: {},
		choice: {
			label: '',
			visible: false,
			choices: [],
		},
		dialog: {
			content: '',
			name: '',
			visible: false,
			miniature: {},
		},
		input: {
			element: null,
			label: '',
			error: '',
			visible: false,
		},
		text: {
			content: [],
		},
		custom: {},
		meta: {
			restoring: false,
			goingBack: false,
			preview: false,
		},
		loading: false,
	};
};

/**
 * Creates a native Solid store with the small mutation API used by the renderer.
 * Property reads remain fine-grained; no external store library is involved.
 */
const createReactiveStore = <T extends object>(initialValue: T): ReactiveStore<T> => {
	type Storable<T> = T extends Function ? never : T;

	const [state, setState] = createStore(initialValue as Storable<T>);

	const store = new Proxy(state, {
		get(target, property, receiver) {
			if (property === 'get') {
				return () => target;
			}

			if (property === 'setKey') {
				return (key: keyof T, setter: ValueSetter<T[keyof T]>) => {
					let result!: T[keyof T];

					setState((draft) => {
						const previous = draft[key];
						const next =
							typeof setter === 'function' ? (setter as (value: T[keyof T]) => T[keyof T])(previous) : setter;

						result = next;

						if (next !== previous) {
							draft[key] = next;
						}
					});

					flush();

					return result;
				};
			}

			if (property === 'mutate') {
				return (getPath: (value: T) => unknown, setter: ValueSetter<unknown>) => {
					let result: unknown;

					setState((draft) => {
						const { path, value } = usePath(draft, getPath);
						const next = typeof setter === 'function' ? (setter as (value: unknown) => unknown)(value) : setter;

						result = next;

						if (next === value) return;

						let parent: any = draft;

						for (let index = 0; index < path.length - 1; index++) {
							parent = parent[path[index]];
						}

						parent[path[path.length - 1]] = next;
					});

					flush();

					return result;
				};
			}

			return Reflect.get(target, property, receiver);
		},
	});

	return store as unknown as ReactiveStore<T>;
};

const usePath = <T extends object, Value>(state: T, getPath: (value: T) => Value) => {
	const targets = new Set<object>();
	const path: PropertyKey[] = [];

	let current: unknown;

	const proxyHandler: ProxyHandler<any> = {
		get(target, property, receiver) {
			if (targets.has(target)) {
				throw new ReferenceError('Attempted to access a property on the same target multiple times.');
			}

			const value = Reflect.get(target, property, receiver);

			targets.add(target);
			path.push(property);
			current = value;

			if (value === undefined) {
				return new Proxy({}, proxyHandler);
			}

			if (value && typeof value === 'object') {
				return new Proxy(value, proxyHandler);
			}

			return value;
		},
	};

	getPath(new Proxy(state, proxyHandler));

	if (path.length === 0) {
		throw new Error('No valid path extracted from the provided getPath function.');
	}

	return {
		path,
		value: current as Value,
	};
};

const createRendererState = <Extension extends object = Record<never, never>>(
	extension: Extension = {} as Extension,
) => {
	return createReactiveStore<RendererStateStore<Extension>>({
		screen: 'mainmenu',
		loadingShown: false,
		exitPromptShown: false,
		...extension,
	});
};

const createContextStateRoot = <Extension extends object = Record<never, never>>(
	getExtension: () => Extension = () => ({}) as Extension,
) => {
	const cache = new Map<string, ReactiveStore<ContextStateStore<Extension>>>();

	const useContextState = (id: string) => {
		const cached = cache.get(id);

		if (cached) {
			return cached;
		}

		const contextState = createReactiveStore<ContextStateStore<Extension>>({
			...getDefaultContextState(),
			...getExtension(),
		});

		cache.set(id, contextState);

		return contextState;
	};

	const removeContextState = (id: string) => {
		cache.delete(id);
	};

	return {
		useContextState,
		removeContextState,
	};
};

export { createReactiveStore, createRendererState, createContextStateRoot };
export type {
	ReactiveStore,
	RendererState,
	RendererStateStore,
	ContextState,
	ContextStateStore,
	ContextStateCharacter,
	ContextStateCustomHandler,
};
