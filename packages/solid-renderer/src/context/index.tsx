import { useMedia } from '$hooks';
import { signalFromStored } from '$utils';
import type {
	BaseTranslationStrings,
	Context,
	CoreData,
	Renderer,
	RendererInit,
	StorageData,
	Stored,
} from '@novely/core';
import type { Accessor, ParentComponent } from 'solid-js';
import { Show, createContext, useContext } from 'solid-js';
import type { createAudio } from '../audio';
import type { Emitter } from '../emitter';
import type { ReactiveStore, RendererStateStore } from '../state';
import type { EmitterEventsMap, RendererStoreExtension } from '../types';

type DataContext = {
	$rendererState: ReactiveStore<RendererStateStore<RendererStoreExtension>>;

	storageData: Accessor<StorageData>;
	storageDataUpdate: (fn: (prev: StorageData) => StorageData) => void;

	coreData: Accessor<CoreData>;
	coreDataUpdate: (fn: (prev: CoreData) => CoreData) => void;

	options: RendererInit<any, any>;
	renderer: Renderer;

	t: (key: BaseTranslationStrings | (string & Record<never, never>)) => string;

	emitter: Emitter<EmitterEventsMap>;

	media: {
		hyperWide: Accessor<boolean>;
	};

	getContext: (name: string) => Context;
	removeContext: (name: string) => void;

	audio: ReturnType<typeof createAudio>;
};

const Context = createContext<DataContext>();

type ProviderProps = {
	$rendererState: ReactiveStore<RendererStateStore<RendererStoreExtension>>;

	storageData: Stored<StorageData>;
	coreData: Stored<CoreData>;

	options: RendererInit<any, any>;
	renderer: Renderer;

	emitter: Emitter<EmitterEventsMap>;

	getContext: (name: string) => Context;
	removeContext: (name: string) => void;

	audio: ReturnType<typeof createAudio>;
};

const Provider: ParentComponent<ProviderProps> = (props) => {
	const storageData = signalFromStored(props.storageData);
	const coreData = signalFromStored(props.coreData);

	const value: DataContext = {
		$rendererState: props.$rendererState,
		storageData,
		storageDataUpdate: props.storageData.update,
		coreData,
		coreDataUpdate: props.coreData.update,
		options: props.options,
		renderer: props.renderer,
		t(key: BaseTranslationStrings | (string & Record<never, never>)) {
			return props.options.t(key as BaseTranslationStrings, storageData().meta[0]);
		},
		emitter: props.emitter,
		media: {
			hyperWide: useMedia('(max-aspect-ratio: 0.26)'),
		},
		getContext: props.getContext,
		removeContext: props.removeContext,
		audio: props.audio,
	};

	return (
		<Context value={value}>
			<Show when={storageData()}>{props.children}</Show>
		</Context>
	);
};

const useData = () => {
	return useContext(Context);
};

export { Provider, useData };
