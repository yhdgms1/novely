import { useMedia } from '$hooks';
import { signalFromStored } from '$utils';
import type {
	Context,
	CoreData,
	MessageArgs,
	MessageContent,
	Renderer,
	RendererInit,
	StorageData,
	Stored,
} from '@novely/core';
import type { Accessor, ParentComponent } from 'solid-js';
import { Show, createContext, createSignal, onCleanup, useContext } from 'solid-js';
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

	t: (id: string, args?: MessageArgs) => string;
	resolve: (content: MessageContent) => string;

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
	const [language, setLanguage] = createSignal(props.storageData.get().meta[0], { ownedWrite: true });

	onCleanup(
		props.storageData.subscribe((data) => {
			setLanguage(data.meta[0]);
		}),
	);

	const value: DataContext = {
		$rendererState: props.$rendererState,
		storageData,
		storageDataUpdate: props.storageData.update,
		coreData,
		coreDataUpdate: props.coreData.update,
		options: props.options,
		renderer: props.renderer,
		t(id, args) {
			return props.options.t(id, language(), args);
		},
		resolve(content) {
			language();

			return props.options.resolve(content);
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
