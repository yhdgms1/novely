import { dequal } from 'dequal/lite';
import { memoize, throttle } from 'es-toolkit/function';
import { merge as deepmerge } from 'es-toolkit/object';
import { DEV } from 'esm-env';
import { klona } from 'klona/full';
import pLimit from 'p-limit';
import type {
	ActionChoiceChoice,
	ActionProxy,
	ChoiceCheckFunction,
	CustomHandler,
	OnForwardFnParams,
	Story,
	ValidAction,
	VirtualActions,
} from './action';
import type { Character } from './character';
import type { CleanupFn } from './custom-action';
import { DEFAULT_TYPEWRITER_SPEED, EMPTY_SET, MAIN_CONTEXT_KEY } from './constants';
import { getCustomActionInstances, cleanInstance, handleCustomAction } from './custom-action';
import { enqueueAssetForPreloading, handleAssetsPreloading, huntAssets } from './preloading';
import type { Context, RendererInitPreviewReturn } from './renderer';
import { PRELOADED_ASSETS, STACK_MAP } from './shared';
import { storageAdapterLocal } from './storage';
import type { Stored } from './store';
import { derive, store } from './store';
import { createLocalization, isMessageRef, localize, type MessageArgs, type MessageContent } from './localization';
import type {
	CoreData,
	Data,
	EngineTypes,
	Lang,
	NovelyInit,
	Save,
	State,
	StateFunction,
	StorageData,
} from './types';
import type { ControlledPromise } from './utilities';
import {
	isAction,
	isAudioAction,
	isBlockingAction,
	isEmpty,
	isFunction,
	isPromise,
	isString,
	isAsset,
	matchAction,
	createQueueProcessor,
	getActionsFromPath,
	createReferFunction,
	exitPath,
	collectActionsBeforeBlockingAction,
	nextPath,
	createControlledPromise,
	getResourseType,
	createUseStackFunction,
	flatStory,
	capitalize,
	getLanguage as defaultGetLanguage,
	getTextDirection,
	getCharactersData,
	getIntlLanguageDisplayName,
	getLanguageFromStore,
	getVolumeFromStore,
	noop,
	toArray,
	isUserRequiredAction,
} from './utilities';
import type { MatchActionHandlers } from './utilities';
import { buildActionObject } from './utilities/actions';
import { unwrapAsset, unwrapAudioAsset, unwrapImageAsset } from './asset';
import { getDialogOverview } from './utilities/dialog-overview';
import { setDocumentLanguage } from './utilities/document';
import { TickerFactory } from './ticker';

const novely = <
	$Language extends string,
	$Characters extends Record<string, Character<$Language>>,
	$State extends State,
	$Data extends Data,
	$Actions extends Record<string, (...args: any[]) => ValidAction>,
>({
	characters,
	characterAssetSizes = {},
	defaultEmotions = {},
	storage = storageAdapterLocal({ key: 'novely-game-storage' }),
	storageDelay = Promise.resolve(),
	renderer: createRenderer,
	initialScreen = 'mainmenu',
	localization,
	state: defaultState = {} as $State,
	data: defaultData = {} as $Data,
	autosaves = true,
	migrations = [],
	throttleTimeout = 850,
	getLanguage = defaultGetLanguage,
	overrideLanguage = false,
	askBeforeExit = true,
	preloadAssets = 'automatic',
	parallelAssetsDownloadLimit = 15,
	fetch: request = fetch,
	cloneFunction: clone = klona,
	saveOnUnload = true,
	startKey = 'start',
	defaultTypewriterSpeed = DEFAULT_TYPEWRITER_SPEED,
	storyOptions = { mode: 'static' },
	onLanguageChange,
}: NovelyInit<$Language, $Characters, $State, $Data, $Actions>) => {
	type $ActionProxy = ActionProxy<$Characters, $Language, $State>;
	type $VirtualActions = VirtualActions<$Characters, $Language, $State>;

	// All action functions
	type Actions = (string extends keyof $Actions ? Record<never, never> : $Actions) &
		$ActionProxy &
		$VirtualActions;

	const l10n = createLocalization(localization);
	const languages = l10n.languages;

	const limitScript = pLimit(1);
	const limitAssetsDownload = pLimit(parallelAssetsDownloadLimit);

	const story: Story = {};

	const times = new Set<number>();

	const dataLoaded = createControlledPromise();

	let initialScreenWasShown = false;
	let destroyed = false;

	if (storyOptions.mode === 'dynamic') {
		storyOptions.preloadSaves ??= 4;
	}

	const storyLoad = storyOptions.mode === 'static' ? noop : storyOptions.load;
	const onUnknownSceneHit = memoize(async (scene: string) => {
		const part = await storyLoad(scene);

		if (part) {
			await script(part);
		}
	});

	/**
	 * Saves timestamps created in this session
	 */
	const intime = (value: number) => {
		return (times.add(value), value);
	};

	const scriptBase = async (part: Story) => {
		// In case script was called after destroy
		if (destroyed) return;

		Object.assign(story, flatStory(part));

		// This is the first `script` call, likely data did not loaded yet
		if (!initialScreenWasShown) {
			renderer.ui.showLoading();
		}

		await dataLoaded.promise;

		renderer.ui.hideLoading();

		if (!initialScreenWasShown) {
			initialScreenWasShown = true;

			if (initialScreen === 'game') {
				restore(undefined);
			} else {
				renderer.ui.showScreen(initialScreen);
			}
		}
	};

	/**
	 * Setup your story here
	 *
	 * Call more than once to merge different story parts
	 *
	 * @example
	 *
	 * ```js
	 * engine.script({
	 *  start: [action.jump('another-part')]
	 * })
	 *
	 * engine.script({
	 *  'another-part': []
	 * })
	 * ```
	 */
	const script = (part: Story) => {
		return limitScript(() => scriptBase(part));
	};

	const getDefaultSave = (state: $State) => {
		return [
			[
				['jump', startKey],
				[null, 0],
			],
			state,
			[intime(Date.now()), 'auto'],
			[],
		] as Save<$State>;
	};

	/**
	 * Calls `getLanguage`, passes needed arguments
	 * @returns language
	 */
	const getLanguageWithoutParameters = () => {
		const language = getLanguage(languages, defaultGetLanguage);

		// This is valid language
		if (languages.includes(language as $Language)) {
			setDocumentLanguage(language, getTextDirection(language));

			return language as $Language;
		}

		if (DEV) {
			throw new Error(
				`Attempt to use unsupported language "${language}". Supported languages: ${languages.join(', ')}.`,
			);
		}

		throw 0;
	};

	/**
	 * 1) Novely rendered using the `initialData`, but you can't start new game or `load` an empty one - this is scary, imagine losing your progress
	 * 2) Actual stored data is loaded, language and etc is changed
	 */
	const initialData: StorageData<$Language, $Data> = {
		saves: [],
		data: clone(defaultData),
		meta: [getLanguageWithoutParameters(), DEFAULT_TYPEWRITER_SPEED, 1, 1, 1],
	};

	const storageData = store(initialData);
	const language = derive(storageData, (data) => data.meta[0]);
	const direction = derive(storageData, (data) => getTextDirection(data.meta[0]));
	const coreData = store<CoreData>({
		dataLoaded: false,
		paused: false,
		focused: document.visibilityState === 'visible',
	});

	const paused = derive(coreData, (s) => s.paused || !s.focused);

	const onDataLoadedPromise = async ({ cancelled }: Awaited<ControlledPromise<void>>) => {
		/**
		 * Promise cancelled? Re-subscribe
		 */
		if (cancelled) {
			dataLoaded.promise.then(onDataLoadedPromise);
			return;
		}

		const preload = () => {
			const saves = [...storageData.get().saves].reverse();
			const sliced = saves.slice(0, storyOptions.mode === 'dynamic' ? storyOptions.preloadSaves : 0);

			for (const [path] of sliced) {
				referGuarded(path);
			}
		};

		preload();

		/**
		 * When promise is resolved data is marked loaded
		 */
		coreData.update((data) => {
			data.dataLoaded = true;

			return data;
		});
	};

	dataLoaded.promise.then(onDataLoadedPromise);

	const onStorageDataChange = (value: StorageData) => {
		if (!coreData.get().dataLoaded) return;

		const data = clone(value);

		/**
		 * Empty out data snapshots
		 */
		for (const save of data.saves) {
			save[3] = [];
		}

		storage.set(data);
	};

	/**
	 * Short one is used in conditions like `beforeunload` when waiting for too long is not a case
	 * Another one relies on short one to prevent double saving
	 */
	const throttledShortOnStorageDataChange = throttle(() => onStorageDataChange(storageData.get()), 10);
	const throttledOnStorageDataChange = throttle(throttledShortOnStorageDataChange, throttleTimeout);

	storageData.subscribe(throttledOnStorageDataChange);

	if (saveOnUnload === true || (saveOnUnload === 'prod' && !DEV)) {
		addEventListener('beforeunload', throttledShortOnStorageDataChange);
	}

	const getStoredData = async () => {
		let stored = await storage.get();

		for (const migration of migrations) {
			stored = migration(stored) as StorageData;

			if (DEV && !stored) {
				throw new Error('Migrations should return a value.');
			}
		}

		if (overrideLanguage || !stored.meta[0]) {
			stored.meta[0] = getLanguageWithoutParameters();
		}

		/**
		 * Default `localStorageStorage` returns empty array
		 */
		stored.meta[1] ||= defaultTypewriterSpeed;

		/**
		 * Sound Volumes
		 */
		stored.meta[2] ??= 1;
		stored.meta[3] ??= 1;
		stored.meta[4] ??= 1;

		/**
		 * When data is empty replace it with `defaultData`
		 * It also might be empty (default to empty)
		 */
		if (isEmpty(stored.data)) {
			stored.data = defaultData as Data;
		}

		/**
		 * Now the next store updates will entail saving via storage.set
		 */
		dataLoaded.resolve();

		if (!languages.includes(stored.meta[0] as $Language)) {
			stored.meta[0] = getLanguageWithoutParameters();
		}

		storageData.set(stored as StorageData<$Language, $Data>);
		setDocumentLanguage(stored.meta[0], getTextDirection(stored.meta[0]));
	};

	/**
	 * By default this is resolved immediately, but also can be delayed.
	 * I.e. storage has not loaded yet
	 */
	storageDelay.then(getStoredData);

	const initial = getDefaultSave(clone(defaultState));

	// #region Save Function
	const save = (type: Save[2][1]) => {
		if (!coreData.get().dataLoaded) return;

		/**
		 * When autosaves diabled just return
		 */
		if (!autosaves && type === 'auto') return;

		/**
		 * Saves only possible in main context, so there is no reason for context to be used here
		 */
		const stack = useStack(MAIN_CONTEXT_KEY);
		const current = clone(stack.value);

		storageData.update((prev) => {
			const replace = () => {
				prev.saves[prev.saves.length - 1] = current;

				return prev;
			};

			const add = () => {
				prev.saves.push(current);

				return prev;
			};

			/**
			 * Get latest
			 */
			const last = prev.saves.at(-1);

			/**
			 * We cannot compare anything here, thus just reutrn
			 */
			if (!last) return add();

			/**
			 * Update type and time information
			 */
			current[2][0] = intime(Date.now());
			current[2][1] = type;

			/**
			 * Empty out state snapshots
			 */
			current[3] = [];

			const isIdentical = dequal(last[0], current[0]) && dequal(last[1], current[1]);
			const isLastMadeInCurrentSession = times.has(last[2][0]);

			/**
			 * Even if override is false, we will replace auto save with manual, because they are the same thing basically
			 */
			if (isLastMadeInCurrentSession && last[2][1] === 'auto' && type === 'manual') {
				return replace();
			}

			/**
			 * Player has made a manual save, novely decided to make an auto save
			 * But it is identical to previously created manual save so completely not wanted
			 */
			if (last[2][1] === 'manual' && type === 'auto' && isIdentical) {
				return prev;
			}

			if (isLastMadeInCurrentSession && last[2][1] === 'auto' && type === 'auto') {
				return replace();
			}

			return add();
		});
	};
	// #endregion

	// #region New Game
	const newGame = () => {
		if (!coreData.get().dataLoaded) return;

		const save = getDefaultSave(clone(defaultState));

		/**
		 * Initial save is automatic, and should be ignored when autosaves is turned off
		 */
		if (autosaves) {
			storageData.update((prev) => {
				return (prev.saves.push(save), prev);
			});
		}

		const context = renderer.getContext(MAIN_CONTEXT_KEY);
		const stack = useStack(context);

		stack.value = save;
		context.meta.restoring = context.meta.goingBack = false;

		renderer.ui.showScreen('game');

		render(context);
	};
	// #endregion

	/**
	 * Set's the save and restores onto it
	 */
	const set = (save: Save, ctx?: Context) => {
		const stack = useStack(ctx || MAIN_CONTEXT_KEY);

		stack.value = save;

		return restore(save);
	};

	let interacted = 0;

	// #region Restore Function
	/**
	 * Restore save or if none is passed then look for latest save, if there is no saves will create a new save
	 */
	const restore = async (save: Save | undefined) => {
		if (isEmpty(story)) {
			if (DEV) {
				throw new Error(
					'Story is empty. You should call an `enine.script` function [https://novely.pages.dev/guide/story.html]',
				);
			}

			return;
		}

		if (!coreData.get().dataLoaded) return;

		let latest = save || storageData.get().saves.at(-1);

		/**
		 * When there is no save, make a new save
		 */
		if (!latest) {
			latest = clone(initial);

			storageData.update((prev) => {
				prev.saves.push(latest!);

				return prev;
			});
		}

		const context = renderer.getContext(MAIN_CONTEXT_KEY);
		const stack = useStack(context);

		context.meta.restoring = true;

		const previous = stack.previous;

		const [path] = (stack.value = latest);

		renderer.ui.showScreen('game');

		const { found } = await refer(path);

		if (found) context.loading(true);

		const { queue, skip, skipPreserve } = await getActionsFromPath({
			story,
			path,
			filter: false,
			referGuarded,
		});

		const instances = getCustomActionInstances(context);

		if (previous) {
			const { queue: prevQueue } = await getActionsFromPath({
				story,
				path: previous[0],
				filter: false,
				referGuarded,
			});

			const futures: CustomHandler[] = [];

			const isFromDifferentBranches = previous[0][0][1] !== path[0][1];
			const end = isFromDifferentBranches ? 0 : queue.length - 1;

			for (let i = prevQueue.length - 1; i >= end; i--) {
				const [action, fn] = prevQueue[i];

				if (action === 'custom') {
					futures.push(fn);
				}
			}

			futures.reverse();

			const nodeCleanup = new Set<CleanupFn>();

			for (const future of futures) {
				inner: for (let i = instances.length - 1; i >= 0; i--) {
					const instance = instances[i];

					if (future === instance.fn) {
						cleanInstance(instance);
						nodeCleanup.add(instance.node);

						instances.splice(i, 1);

						break inner;
					}
				}
			}

			nodeCleanup.forEach((f) => f());

			for (const instance of instances.filter((i) => !i.disposed)) {
				instance.onBack();
			}
		}

		const {
			run,
			keep: { keep, characters, audio },
		} = createQueueProcessor(queue, {
			skip,
			skipPreserve,
		});

		if (context.meta.goingBack) {
			/**
			 * Context is cleared at exit, so it is dirty only when goingBack
			 */
			match('clear', [keep, characters, audio], {
				ctx: context,
				data: latest[1],
			});
		}

		context.loading(false);

		const lastQueueItem = queue.at(-1);
		const lastQueueItemRequiresUserAction = lastQueueItem && isBlockingAction(lastQueueItem);

		await run((item) => {
			if (!latest) return;

			/**
			 * Skip because last item will be ran again by `render(context)` call
			 */
			if (lastQueueItem === item && lastQueueItemRequiresUserAction) {
				return;
			}

			const [action, ...props] = item;

			if (action === 'custom') {
				/**
				 * We check if there's an existing cleanup function for this action.
				 * If found, it means the previous run hasn't been cleaned up yet.
				 * In that case, we avoid re-running.
				 */
				if (instances.some((instance) => instance.fn === props[0] && !instance.disposed)) {
					return;
				}
			}

			return match(action, props, {
				ctx: context,
				data: latest[1],
			});
		});

		if (!context.meta.goingBack) {
			/**
			 * When not goingBack setting restoring to false is required to go forward
			 * Because when restoring action do not call the resolve function which goes to next action but are controlled
			 */
			context.meta.restoring = false;
		}

		await render(context);

		context.meta.restoring = context.meta.goingBack = false;
	};
	// #endregion

	const { refer, referGuarded } = createReferFunction({
		story,
		onUnknownSceneHit,
	});

	// #region Exit Function
	/**
	 * @param force Force exit
	 */
	const exit = (force = false, saving = true) => {
		/**
		 * Exit only possible in main context
		 */
		const ctx = renderer.getContext(MAIN_CONTEXT_KEY);

		const stack = useStack(ctx);
		const current = stack.value;

		const isSaved = () => {
			const { saves } = storageData.get();
			const [currentPath, currentData] = stack.value;

			return saves.some(
				([path, data, [date, type]]) =>
					type === 'manual' && times.has(date) && dequal(path, currentPath) && dequal(data, currentData),
			);
		};

		if (interacted > 1 && !force && askBeforeExit && !isSaved()) {
			renderer.ui.showExitPrompt();
			return;
		}

		/**
		 * Imagine list of actions like
		 *
		 * [
		 *  ['input', ...args]
		 *  ['dialog', ...args]
		 * ]
		 *
		 * When you have done with input, you will go to the dialog
		 * And at that moment you exit the game
		 *
		 * What happens? Input was "enmemoried", but dialog not. So when you will open saves, you'll see input action.
		 * We cannot "enmemory" dialog when it's just started, because goingBack is going to last enmemoried item, which will be that dialog, so impossible to go back.
		 *
		 * What we do is enmemory on exit.
		 */
		if (interacted > 0 && saving) {
			save('auto');
		}

		stack.clear();
		clearCustomActionsAtContext(ctx);
		ctx.clear(EMPTY_SET, EMPTY_SET, { music: EMPTY_SET, sounds: EMPTY_SET }, noop);
		renderer.ui.showScreen('mainmenu');
		ctx.audio.destroy();

		const [time, type] = current[2];

		/**
		 * This is auto save and belongs to the current session
		 * Player did not interacted or did it once, so this is probably not-needed save
		 */
		if (type === 'auto' && interacted <= 1 && times.has(time)) {
			storageData.update((prev) => {
				prev.saves = prev.saves.filter((save) => save !== current);

				return prev;
			});
		}

		/**
		 * Reset interactive value
		 */
		interactivity(false);
		/**
		 * Reset session times
		 */
		times.clear();
	};
	// #endregion

	const back = async () => {
		/**
		 * Back also happens in main context only
		 */
		const stack = useStack(MAIN_CONTEXT_KEY);

		const valueBeforeBack = stack.value;

		stack.back();

		/**
		 * There was only one item in the stack so there is no `stack.previous`, also `ctx.meta.goingBack` did not changed
		 */
		if (dequal(valueBeforeBack, stack.value) && !stack.previous) {
			return;
		}

		await restore(stack.value);
	};

	const resolveMessageArgs = (
		args: MessageArgs | undefined,
		state: State,
		localData?: Record<string, unknown>,
	): Record<string, unknown> | undefined => {
		if (!args) return undefined;

		if (isFunction(args)) {
			return args({
				state: () => state,
				data: storageData.get().data,
				localData,
				lang: getLanguageFromStore(storageData),
			});
		}

		return args;
	};

	const formatContent = (
		content: MessageContent,
		args?: MessageArgs,
		state: State = storageData.get().data,
		localData?: Record<string, unknown>,
	): string => {
		if (!isMessageRef(content)) return content;

		return l10n.format(
			getLanguageFromStore(storageData),
			content.id,
			resolveMessageArgs(args ?? content.args, state, localData),
		);
	};

	const prepareContent = (content: MessageContent, state: State): MessageContent => {
		if (!isMessageRef(content)) return content;

		return {
			type: 'novely-message',
			id: content.id,
			args: resolveMessageArgs(content.args, state),
		};
	};

	const resolvePreparedContent = (content: MessageContent): string => {
		if (!isMessageRef(content)) return content;

		return l10n.format(getLanguageFromStore(storageData), content.id, content.args as Record<string, unknown>);
	};

	const t = (id: string, lang: string | $Language, args?: MessageArgs) => {
		const resolvedArgs = isFunction(args)
			? args({
					state: () => storageData.get().data,
					data: storageData.get().data,
					lang,
				})
			: args;

		return l10n.format(lang as $Language, id, resolvedArgs);
	};

	// #region Preview Function
	/**
	 * Execute save in context named `name`
	 * @param save Save
	 * @param name Context name
	 */
	const preview = async (save: Save, name: string): Promise<RendererInitPreviewReturn> => {
		if (isEmpty(story)) {
			return Promise.resolve({
				assets: [],
			});
		}

		const [path, data] = save;

		const ctx = renderer.getContext(name);

		const { found } = await refer(path);

		if (found) ctx.loading(true);

		const { queue } = await getActionsFromPath({
			story,
			path,
			filter: true,
			referGuarded,
		});

		ctx.loading(false);

		// Enter restoring mode in action
		ctx.meta.restoring = true;
		ctx.meta.preview = true;

		const processor = createQueueProcessor(queue, {
			skip: EMPTY_SET,
		});

		useStack(ctx).push(clone(save));

		const assets: string[] = [];
		const huntPromises: Promise<void>[] = [];

		await processor.run(([action, ...props]) => {
			if (isAudioAction(action)) return;
			if (action === 'vibrate') return;
			if (action === 'end') return;

			const huntPromise = huntAssets({
				action,
				props: props as any,

				characters,

				lang: getLanguageFromStore(storageData),
				volume: getVolumeFromStore(storageData),

				handle: assets.push.bind(assets),
				request,
			});

			huntPromises.push(huntPromise);

			return match(action, props, {
				ctx,
				data,
			});
		});

		await Promise.all(huntPromises);

		return {
			assets,
		};
	};
	// #endregion

	const removeContext = (name: string) => {
		STACK_MAP.delete(name);
	};

	const getStateAtCtx = (context: string | Context) => {
		return useStack(context).value[1];
	};

	const getStateFunction = (context: string | Context) => {
		const stack = useStack(context);

		const state = ((value) => {
			const _state = getStateAtCtx(context);

			if (!value) {
				return _state;
			}

			const prev = _state;
			const val = isFunction(value) ? value(prev) : deepmerge(prev, value);

			stack.value[1] = val;

			return undefined;
		}) as StateFunction<State>;

		return state;
	};

	const getLanguageDisplayName = (lang: Lang) => {
		const language = localization.locales[lang as $Language];

		if (DEV && !language) {
			throw new Error(
				`Attempt to use unsupported language "${lang}". Supported languages: ${languages.join(', ')}.`,
			);
		}

		return capitalize(language.nameOverride || getIntlLanguageDisplayName(lang));
	};

	const clearCustomActionsAtContext = (ctx: Context) => {
		const instances = getCustomActionInstances(ctx);
		const nodeCleanup = new Set<CleanupFn>();

		for (const instance of instances) {
			cleanInstance(instance);
			nodeCleanup.add(instance.node);
		}

		instances.length = 0;
		nodeCleanup.forEach((fn) => fn());
	};

	const getResourseTypeWrapper = (url: string) => {
		return getResourseType({
			url,
			request,
		});
	};

	const getCharacterColor = (c: keyof $Characters) => {
		return c in characters ? characters[c].color : '#000000';
	};

	const getCharacterAssets = (character: string, emotion: string) => {
		return toArray(characters[character].emotions[emotion]).map(unwrapImageAsset);
	};

	const getCharacterName = (character: keyof $Characters): MessageContent => {
		const c = character;
		const cs = characters;

		if (c && c in cs) {
			return cs[c].name;
		}

		return String(c);
	};

	const setLanguage = (lang: string) => {
		storageData.update((prev) => {
			if (languages.includes(lang as $Language)) {
				prev.meta[0] = lang as $Language;
			}

			if (lang === prev.meta[0]) {
				setDocumentLanguage(lang, getTextDirection(lang));
				onLanguageChange?.(lang as $Language);
			}

			return prev;
		});
	};

	// #region Renderer Creation
	const renderer = createRenderer({
		mainContextKey: MAIN_CONTEXT_KEY,

		characters: getCharactersData(characters),
		characterAssetSizes,
		set,
		restore,
		save,
		newGame,
		exit,
		back,
		t,
		resolve: resolvePreparedContent,
		preview,
		removeContext,
		getStateFunction,
		clearCustomActionsAtContext,
		languages,
		storageData: storageData as unknown as Stored<StorageData<string, Data>>,
		coreData,

		getLanguageDisplayName,
		getCharacterColor,
		getCharacterAssets,
		getDialogOverview: getDialogOverview.bind({
			referGuarded,
			story,
			getCharacterName,
			getLanguage: () => getLanguageFromStore(storageData),
			getStack: () => useStack(MAIN_CONTEXT_KEY),
			format: (content, state) => formatContent(content, undefined, state),
		}),

		getResourseType: getResourseTypeWrapper,

		setLanguage,
	});
	// #endregion

	const useStack = createUseStackFunction(renderer);

	/**
	 * Initiate
	 */
	useStack(MAIN_CONTEXT_KEY).push(initial);

	const UIInstance = renderer.ui.start();

	const enmemory = (ctx: Context) => {
		if (ctx.meta.restoring) return;

		const stack = useStack(ctx);

		const current = clone(stack.value);

		current[2][1] = 'auto';

		stack.push(current);

		save('auto');
	};

	const ticker = new TickerFactory(paused);

	const next = (ctx: Context) => {
		const stack = useStack(ctx);
		const path = stack.value[0];

		nextPath(path);
	};

	const matchActionHandlers: MatchActionHandlers = {
		getContext: renderer.getContext,
		async push(ctx) {
			if (ctx.meta.restoring) return;

			const stack = useStack(ctx);
			const instances = getCustomActionInstances(ctx).filter((i) => !i.disposed);

			next(ctx);

			if (stack.value && instances.length !== 0) {
				const action = await refer(stack.value[0]).then((r) => r.value);

				const params: OnForwardFnParams = {
					action,
					isBlockingAction: isBlockingAction(action),
					isUserRequiredAction: isUserRequiredAction(action),
				};

				for (const instance of instances) {
					instance.onForward(params);
				}
			}

			await render(ctx);
		},
		async forward(ctx) {
			if (!ctx.meta.preview) enmemory(ctx);

			await matchActionHandlers.push(ctx);

			if (!ctx.meta.preview) interactivity(true);
		},
		async onBeforeActionCall({ action, props, ctx }) {
			if (preloadAssets !== 'automatic') return;
			if (ctx.meta.preview || ctx.meta.restoring) return;
			if (!isBlockingAction([action, ...props] as unknown as Exclude<ValidAction, ValidAction[]>)) return;

			try {
				const collection = await collectActionsBeforeBlockingAction({
					path: nextPath(clone(useStack(ctx).value[0])),
					refer: referGuarded,
					clone,
				});

				const queue = collection.map(([action, ...props]) => {
					return huntAssets({
						action,
						props: props as any,

						characters,

						lang: getLanguageFromStore(storageData),
						volume: getVolumeFromStore(storageData),

						handle: enqueueAssetForPreloading,
						request,
					});
				});

				await Promise.all(queue);

				handleAssetsPreloading({
					...renderer.misc,
					request,
					limiter: limitAssetsDownload,
				});
			} catch (cause) {
				console.error(cause);
			}
		},
	};

	// #region Match Action
	const { match, nativeActions } = matchAction(matchActionHandlers, {
		wait({ ctx, data, push }, [time]) {
			if (ctx.meta.restoring) return;

			setTimeout(push, isFunction(time) ? time(data) : time);
		},
		showBackground({ ctx, push }, [background]) {
			if (isString(background) || isAsset(background)) {
				ctx.background({
					all: unwrapImageAsset(background),
				});
			} else {
				ctx.background(
					Object.fromEntries(Object.entries(background).map(([media, asset]) => [media, unwrapImageAsset(asset)])),
				);
			}

			push();
		},
		playMusic({ ctx, push }, [source]) {
			ctx.audio.music(unwrapAudioAsset(source), paused, 'music').play(true);
			push();
		},
		pauseMusic({ ctx, push }, [source]) {
			ctx.audio.music(unwrapAudioAsset(source), paused, 'music').pause();
			push();
		},
		stopMusic({ ctx, push }, [source]) {
			ctx.audio.music(unwrapAudioAsset(source), paused, 'music').stop();
			push();
		},
		playSound({ ctx, push }, [source, loop]) {
			ctx.audio.music(unwrapAudioAsset(source), paused, 'sound').play(loop || false);
			push();
		},
		pauseSound({ ctx, push }, [source]) {
			ctx.audio.music(unwrapAudioAsset(source), paused, 'sound').pause();
			push();
		},
		stopSound({ ctx, push }, [source]) {
			ctx.audio.music(unwrapAudioAsset(source), paused, 'sound').stop();
			push();
		},
		voice({ ctx, push }, [source]) {
			const lang = getLanguageFromStore(storageData);
			const audioSource = isString(source) ? source : isAsset(source) ? source : source[lang];

			/**
			 * We allow ignoring voice because it is okay to not have voiceover for certain languages
			 */
			if (!audioSource) {
				push();
				return;
			}

			ctx.audio.voice(unwrapAudioAsset(audioSource), paused);
			push();
		},
		stopVoice({ ctx, push }) {
			ctx.audio.voiceStop();
			push();
		},
		showCharacter({ ctx, push }, [character, emotion, className, style]) {
			emotion ??= defaultEmotions[character];

			if (DEV && !emotion) {
				throw new Error(`Attemp to show character "${character}" without emotion provided.`);
			}

			if (!emotion) return;

			if (DEV && !characters[character].emotions[emotion]) {
				throw new Error(`Attempt to show character "${character}" with unknown emotion "${emotion}"`);
			}

			const handle = ctx.character(character);

			handle.append(className, style, ctx.meta.restoring);
			handle.emotion(emotion, true);

			push();
		},
		hideCharacter({ ctx, push }, [character, className, style, duration]) {
			ctx.character(character).remove(className, style, duration, ctx.meta.restoring).then(push);
		},
		dialog({ ctx, data, forward }, [character, content, emotion]) {
			const name = getCharacterName(character);
			const stack = useStack(ctx);

			/**
			 * For each "dialog" we save copy of current game state
			 * It's used for dialog overview
			 */
			if (!ctx.meta.restoring && !ctx.meta.goingBack) {
				stack.value[3].push(clone(data));
			}

			ctx.clearBlockingActions('dialog');

			ctx.dialog(prepareContent(content, data), prepareContent(name, data), character, emotion, forward);
		},
		function({ ctx, push }, [fn]) {
			const { restoring, goingBack, preview } = ctx.meta;

			const result = fn({
				lang: getLanguageFromStore(storageData),
				goingBack,
				restoring,
				preview,
				state: getStateFunction(ctx),
			});

			if (!ctx.meta.restoring) {
				result ? result.then(push) : push();
			}

			return result;
		},
		choice({ ctx, data }, [question, ...choices]) {
			const isWithoutQuestion = Array.isArray(question);

			if (isWithoutQuestion) {
				/**
				 * Can be string or a choice
				 */
				choices.unshift(question as unknown as ActionChoiceChoice<string, State>);

				/**
				 * Omitted then
				 */
				question = '';
			}

			const transformedChoices = choices.map(([content, _children, active, visible, onSelect, image]) => {
				const active$ = store(false);
				const visible$ = store(false);

				const lang = getLanguageFromStore(storageData);

				const getCheckValue = (fn: ChoiceCheckFunction<string, State> | undefined) => {
					// If there is no explicit "no" choice will be active or visible, etc...
					if (!fn) {
						return true;
					}

					// Here we need to use "fresh" state instead of "data" parameter
					return fn({
						lang,
						state: getStateAtCtx(ctx),
					});
				};

				const update = () => {
					active$.set(getCheckValue(active));
					visible$.set(getCheckValue(visible));
				};

				update();

				const onSelectGuarded = onSelect || noop;
				const onSelectWrapped = () => {
					onSelectGuarded({
						recompute: update,
					});
				};

				const imageValue = image ? unwrapImageAsset(image) : '';

				return [prepareContent(content, data), active$, visible$, onSelectWrapped, imageValue] as [
					MessageContent,
					Stored<boolean>,
					Stored<boolean>,
					() => void,
					string,
				];
			});

			if (DEV && transformedChoices.length === 0) {
				throw new Error(
					`Running choice without variants to choose from, look at how to use Choice action properly [https://novely.pages.dev/guide/actions/choice#usage]`,
				);
			}

			ctx.clearBlockingActions('choice');

			ctx.choices(prepareContent(question, data), transformedChoices, (selected) => {
				if (!ctx.meta.preview) {
					enmemory(ctx);
				}

				const stack = useStack(ctx);

				/**
				 * If there is a question, then `index` should be shifted by `1`
				 */
				const offset = isWithoutQuestion ? 0 : 1;

				if (DEV && !transformedChoices[selected]) {
					throw new Error('Choice children is empty, either add content there or make item not selectable');
				}

				stack.value[0].push(['choice', selected + offset], [null, 0]);
				render(ctx);
				interactivity(true);
			});
		},
		jump({ ctx, data }, [scene]) {
			const stack = useStack(ctx);

			/**
			 * `-1` index is used here because `clear` will run `next` that will increase index to `0`
			 */
			stack.value[0] = [
				['jump', scene],
				[null, -1],
			];

			stack.value[3] = [];

			match('clear', [], {
				ctx,
				data,
			});
		},
		clear({ ctx, push }, [keep, characters, audio]) {
			/**
			 * Remove vibration
			 */
			ctx.vibrate(0);

			/**
			 * Call the actual `clear`
			 */
			ctx.clear(
				keep || EMPTY_SET,
				characters || EMPTY_SET,
				audio || { music: EMPTY_SET, sounds: EMPTY_SET },
				push,
			);
		},
		condition({ ctx, data }, [condition, variants]) {
			if (DEV && Object.values(variants).length === 0) {
				throw new Error(`Attempt to use Condition action with empty variants object`);
			}

			if (!ctx.meta.restoring) {
				const val = String(condition(data));

				if (DEV && !variants[val]) {
					throw new Error(`Attempt to go to unknown variant "${val}"`);
				}

				if (DEV && variants[val].length === 0) {
					throw new Error(`Attempt to go to empty variant "${val}"`);
				}

				const stack = useStack(ctx);

				stack.value[0].push(['condition', val], [null, 0]);

				render(ctx);
			}
		},
		end({ ctx }) {
			if (ctx.meta.preview) return;

			exit(true, false);
		},
		input({ ctx, data, forward }, [question, onInput, setup]) {
			ctx.clearBlockingActions('input');

			ctx.input(prepareContent(question, data), onInput, setup || noop, forward);
		},
		custom({ ctx, push }, [fn]) {
			if (fn.requireUserAction) {
				ctx.clearBlockingActions(undefined);
			}

			const state = getStateFunction(ctx);
			const lang = getLanguageFromStore(storageData);

			const result = handleCustomAction(ctx, fn, {
				...ctx.custom(fn),
				state,
				data,
				lang,
				language,
				direction,
				getStack: useStack,
				paused,
				ticker: ticker.fork(),
				format: (content, args) => formatContent(content, args, state()),
				localize,
				request,
			});

			const next = () => {
				if (fn.requireUserAction && !ctx.meta.preview) {
					enmemory(ctx);
					interactivity(true);
				}

				push();
			};

			if (!ctx.meta.restoring || ctx.meta.goingBack) {
				if (isPromise(result)) {
					result.then(next);
				} else {
					next();
				}
			}

			return result;
		},
		vibrate({ ctx, push }, pattern) {
			ctx.vibrate(pattern);
			push();
		},
		next({ push }) {
			push();
		},
		animateCharacter({ ctx, push }, [character, className]) {
			const classes = className.split(' ');

			if (DEV && classes.length === 0) {
				throw new Error(
					'Attempt to use AnimateCharacter without classes. Classes should be provided [https://novely.pages.dev/guide/actions/animateCharacter.html]',
				);
			}

			if (ctx.meta.preview) return;

			ctx.character(character).animate(classes);

			push();
		},
		text({ ctx, data, forward }, text) {
			const content = text.map((item) => prepareContent(item, data));
			const string = content.map(resolvePreparedContent).join(' ');

			if (DEV && string.length === 0) {
				throw new Error(`Action Text was called with empty string or array`);
			}

			ctx.clearBlockingActions('text');

			ctx.text(content, forward);
		},
		async exit({ ctx, data }) {
			if (ctx.meta.restoring) return;

			const { exitImpossible } = await exitPath({
				path: useStack(ctx).value[0],
				refer: referGuarded,
				onExitImpossible: () => {
					match('end', [], {
						ctx,
						data,
					});
				},
			});

			if (exitImpossible) {
				ctx.clearBlockingActions(undefined);
				return;
			}

			render(ctx);
		},
		preload({ ctx, push }, [source]) {
			if (DEV && preloadAssets !== 'lazy') {
				console.error(
					`You do not need a preload action because "preloadAssets" strategy was set to "${preloadAssets}"`,
				);

				push();
				return;
			}

			const src = unwrapAsset(source);

			if (!ctx.meta.goingBack && !ctx.meta.restoring && !PRELOADED_ASSETS.has(src)) {
				const process = async () => {
					const type = isAsset(source) ? source.type : await getResourseTypeWrapper(src);

					if (type === 'image') {
						renderer.misc.preloadAudioBlocking(src);
					} else if (type === 'audio') {
						renderer.misc.preloadImage(src);
					} else {
						if (DEV) {
							console.error(`Preload error: Unknown type of the following resource: `, source);
						}

						return;
					}

					// Add to preloaded before it was loaded to prevent downloading multiple times
					PRELOADED_ASSETS.add(src);
				};

				process();
			}

			push();
		},
		block({ ctx }, [scene]) {
			if (DEV && !story[scene]) {
				throw new Error(`Attempt to call Block action with unknown scene "${scene}"`);
			}

			if (DEV && story[scene].length === 0) {
				throw new Error(`Attempt to call Block action with empty scene "${scene}"`);
			}

			if (!ctx.meta.restoring) {
				const stack = useStack(ctx);

				stack.value[0].push(['block', scene], [null, 0]);

				render(ctx);
			}
		},
	});
	// #endregion

	// #region Action
	const action = buildActionObject({
		rendererActions: renderer.actions,
		nativeActions,
		characters,
	});
	// #endregion

	// #region Render Function
	const render = async (ctx: Context) => {
		const stack = useStack(ctx);
		const [path, state] = stack.value;

		const { found, value } = await refer(path);

		if (found) {
			ctx.loading(true);
		}

		const referred = await value;

		if (found) {
			ctx.loading(false);
		}

		if (isAction(referred)) {
			const [action, ...props] = referred;

			match(action, props, {
				ctx,
				data: state,
			});
		} else if (Object.values(story).some((branch) => branch === referred)) {
			/**
			 * Developer might not write the end action on their own, so we will catch situation when there are no other options than end the game.
			 *
			 * There are three options right now.
			 * - We've got to the action — gonna render it
			 * - We've got `undefined`. This means we are tried to go forward, but story array ended already, so we are gonna run exit
			 * - We've got branch of story object. This means we exitied from where it's possible to exit and now we can only end the game
			 */
			match('end', [], {
				ctx,
				data: state,
			});
		} else {
			match('exit', [], {
				ctx,
				data: state,
			});
		}
	};
	// #endregion

	const interactivity = (value = false) => {
		interacted = value ? interacted + 1 : 0;
	};

	const data = ((value) => {
		const _data = storageData.get().data;

		if (!value) return _data;

		const val = isFunction(value) ? value(_data) : deepmerge(_data, value as $Data);

		storageData.update((prev) => {
			prev.data = val;

			return prev;
		});

		return undefined;
	}) as StateFunction<$Data>;

	const getCurrentStorageData = () => {
		return coreData.get().dataLoaded ? clone(storageData.get()) : null;
	};

	const setStorageData = (data: StorageData<$Language, $Data>) => {
		if (destroyed) {
			if (DEV) {
				throw new Error(
					`function \`setStorageData\` was called after novely instance was destroyed. Data is not updater nor synced after destroy.`,
				);
			}

			return;
		}

		storageData.set(data);
	};

	// #region Function Return
	return {
		/**
		 * Function to set game script
		 *
		 * @example
		 * ```ts
		 * engine.script({
		 *   start: [
		 *     action.function(() => {})
		 *   ]
		 * })
		 * ```
		 */
		script,
		/**
		 * Get actions
		 *
		 * @example
		 * ```ts
		 * engine.script({
		 *   start: [
		 *     action.function(() => {})
		 *   ]
		 * })
		 * ```
		 */
		action: action as Actions,
		/**
		 * State bound to `$MAIN` game context
		 * @deprecated Use `state` function provided from action arguments
		 */
		state: getStateFunction(MAIN_CONTEXT_KEY),
		/**
		 * Store data between games
		 *
		 * @example
		 * ```ts
		 * engine.script({
		 *   start: [
		 *     action.function(() => {
		 *       // Paid content should be purchased only once
		 *       // So it will be available in any save
		 *       data({ paid_content_purchased: true })
		 *     })
		 *   ]
		 * })
		 * ```
		 */
		data,
		/**
		 * Used in combination with type utilities
		 * @example
		 * ```ts
		 * import type { TypesFromEngine, ConditionParams, StateFunction } from '@novely/core';
		 *
		 * type Types = TypesFromEngine<typeof engine>;
		 *
		 * const conditionCheck = (state: StateFunction<ConditionParams<Types>>) => {
		 *   return state.age >= 18;
		 * }
		 * ```
		 */
		types: null as EngineTypes<$Language, $State, $Data, $Characters> | null,
		/**
		 * Formats a message immediately using global data.
		 */
		format(content: MessageContent, args?: MessageArgs) {
			return formatContent(content, args);
		},
		/**
		 * Creates a message descriptor for reactive rendering.
		 */
		localize(id: string, args?: MessageArgs) {
			return localize(id, resolveMessageArgs(args, storageData.get().data));
		},
		/**
		 * Current language and text direction.
		 */
		language,
		direction,
		setLanguage,
		/**
		 * Cancel data loading, hide UI, ignore page change events
		 * Data updates still will work in case Novely already was loaded
		 */
		destroy() {
			if (destroyed) return;

			dataLoaded.cancel();

			UIInstance.unmount();

			ticker.destroy();

			removeEventListener('beforeunload', throttledShortOnStorageDataChange);

			destroyed = true;
		},
		/**
		 * Funtion to get current storage data
		 *
		 * @example
		 * ```ts
		 * const currentStorageData = engine.getCurrentStorageData();
		 * ```
		 */
		getCurrentStorageData,
		/**
		 * Function to set storage data. Using this function is not recommended.
		 *
		 * @deprecated
		 * @example
		 * ```ts
		 * const currentStorageData = engine.getCurrentStorageData();
		 *
		 * if (currentStorageData) {
		 *   // update music volume
		 *   currentStorageData.meta[2] = 1;
		 *
		 *   setStorageData(currentStorageData)
		 * }
		 * ```
		 */
		setStorageData,
		/**
		 * Function to control paused state. Custom Actions are provided with `paused` store they can subscribe to.
		 * This function will notify Custom Actions. Pause state can be used when showing ads.
		 * @example
		 * ```ts
		 * sdk.on('pause' () => engine.setPaused(true));
		 * sdk.on('resume', () => engine.setPaused(false));
		 * ```
		 */
		setPaused: (paused: boolean) => {
			coreData.update((prev) => {
				prev.paused = paused;

				return prev;
			});
		},
		/**
		 * Function to control focused state. It will affect `paused` store passed to Custom Actions.
		 * This function can be used to pause game when it's not focused.
		 * @example
		 * ```ts
		 * import { pauseOnBlur } from '@novely/core';
		 *
		 * // Will subscribe to blur/focus events and call `setFocused`
		 * pauseOnBlur(engine);
		 *
		 * // OR
		 *
		 * sdk.on('focus' () => engine.setFocused(true));
		 * sdk.on('blur', () => engine.setFocused(false));
		 * ```
		 */
		setFocused: (focused: boolean) => {
			coreData.update((prev) => {
				prev.focused = focused;

				return prev;
			});
		},
	};
	// #endregion
};

export { novely };
