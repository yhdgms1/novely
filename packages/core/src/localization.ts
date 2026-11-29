import {
	FluentBundle,
	FluentResource,
	FluentType,
	type FluentFunction,
	type FluentVariable,
} from '@fluent/bundle';
import { DEV } from 'esm-env';
import type { Data, Lang, State } from './types';

type MessageRef<$Id extends string = string> = {
	readonly type: 'novely-message';
	readonly id: $Id;
	readonly args?: MessageArgs;
};

type MessageContent = string | MessageRef;

type MessageArgsContext<$State extends State = State, $Data extends Data = Data> = {
	state: () => $State;
	data: $Data;
	localData?: Record<string, unknown>;
	lang: string;
};

type MessageArgs = Record<string, unknown> | ((context: MessageArgsContext) => Record<string, unknown>);

type LocalizationLocale = {
	resources: readonly (string | FluentResource)[];
	overrides?: readonly (string | FluentResource)[];
	nameOverride?: string;
};

type LocalizationOptions<$Language extends Lang = string> = {
	defaultLocale: Lang;
	locales: Record<$Language, LocalizationLocale>;
	functions?: Record<string, FluentFunction>;
	onError?: (error: Error) => void;
};

type LocalizationController<$Language extends Lang = string> = {
	languages: $Language[];
	defaultLocale: $Language;
	addResource: (language: $Language, resource: string | FluentResource, options?: { override?: boolean }) => void;
	hasMessage: (language: $Language, id: string) => boolean;
	format: (language: $Language, id: string, args?: Record<string, unknown>) => string;
};

const localize = <$Id extends string>(id: $Id, args?: MessageArgs): MessageRef<$Id> => ({
	type: 'novely-message',
	id,
	args,
});

const isMessageRef = (content: unknown): content is MessageRef => {
	return Boolean(
		content &&
		typeof content === 'object' &&
		'type' in content &&
		content.type === 'novely-message' &&
		'id' in content &&
		typeof content.id === 'string',
	);
};

const normalizeArgs = (args: Record<string, unknown> | undefined): Record<string, FluentVariable> => {
	if (!args) return {};

	const normalized: Record<string, FluentVariable> = {};

	for (const [key, value] of Object.entries(args)) {
		if (value === null || value === undefined) continue;

		if (typeof value === 'boolean' || typeof value === 'bigint') {
			normalized[key] = String(value);
			continue;
		}

		if (typeof value === 'object' && !(value instanceof Date) && !(value instanceof FluentType)) {
			if (DEV) {
				throw new Error(`Fluent argument "${key}" must be a string, number, Date, or Fluent value.`);
			}

			continue;
		}

		normalized[key] = value as FluentVariable;
	}

	return normalized;
};

const createLocalization = <$Language extends Lang>({
	defaultLocale,
	locales,
	functions,
	onError = (error) => console.error(error),
}: LocalizationOptions<$Language>): LocalizationController<$Language> => {
	const languages = Object.keys(locales) as $Language[];

	if (!languages.includes(defaultLocale as $Language)) {
		throw new Error(`Default localization language "${defaultLocale}" is not configured.`);
	}

	const fallbackLocale = defaultLocale as $Language;
	const bundles = new Map<$Language, FluentBundle>();

	const report = (error: Error) => {
		onError(error);

		if (DEV) throw error;
	};

	const addResource: LocalizationController<$Language>['addResource'] = (language, resource, options = {}) => {
		const bundle = bundles.get(language);

		if (!bundle) {
			if (DEV) throw new Error(`Attempted to add a resource to unsupported language "${language}".`);

			return;
		}

		const errors = bundle.addResource(typeof resource === 'string' ? new FluentResource(resource) : resource, {
			allowOverrides: options.override ?? false,
		});

		for (const error of errors) report(error);
	};

	for (const language of languages) {
		const bundle = new FluentBundle(language, {
			functions,
			useIsolating: true,
		});

		bundles.set(language, bundle);

		const locale = locales[language];

		for (const resource of locale.resources) {
			addResource(language, resource);
		}

		for (const resource of locale.overrides ?? []) {
			addResource(language, resource, { override: true });
		}
	}

	const hasMessage: LocalizationController<$Language>['hasMessage'] = (language, id) => {
		return Boolean(bundles.get(language)?.hasMessage(id) || bundles.get(fallbackLocale)?.hasMessage(id));
	};

	const format: LocalizationController<$Language>['format'] = (language, id, args) => {
		const bundle = bundles.get(language) ?? bundles.get(fallbackLocale)!;
		const fallback = bundles.get(fallbackLocale)!;
		const message = bundle.getMessage(id) ?? fallback.getMessage(id);
		const source = bundle.hasMessage(id) ? bundle : fallback;

		if (!message?.value) {
			const error = new Error(`Missing Fluent message "${id}" for language "${language}".`);

			report(error);

			return id;
		}

		const errors: Error[] = [];
		const value = source.formatPattern(message.value, normalizeArgs(args), errors);

		for (const error of errors) report(error);

		return value;
	};

	return {
		languages,
		defaultLocale: fallbackLocale,
		addResource,
		hasMessage,
		format,
	};
};

export { createLocalization, localize, isMessageRef, normalizeArgs };
export type {
	LocalizationController,
	LocalizationLocale,
	LocalizationOptions,
	MessageArgs,
	MessageArgsContext,
	MessageContent,
	MessageRef,
};
