import { negotiateLanguages } from '@fluent/langneg';
import { memoize } from 'es-toolkit/function';
import type { Lang, TextDirection } from '../types';

const RTL_LANGUAGES = new Set(['ar', 'dv', 'fa', 'he', 'ku', 'ps', 'sd', 'ug', 'ur', 'yi']);

const getLanguage = (languages: string[]) => {
	if (languages.length === 0) return '';

	return (
		negotiateLanguages(navigator.languages, languages, {
			strategy: 'matching',
			defaultLocale: languages[0],
		})[0] ?? languages[0]
	);
};

const getTextDirection = (language: Lang): TextDirection => {
	return RTL_LANGUAGES.has(language.split('-')[0]) ? 'rtl' : 'ltr';
};

const getIntlLanguageDisplayName = memoize((lang: Lang) => {
	/**
	 * When using Intl fails we just return language key.
	 */
	try {
		const intl = new Intl.DisplayNames([lang], {
			type: 'language',
		});

		return intl.of(lang) || lang;
	} catch {
		return lang;
	}
});

/**
 * Capitalizes the string
 * @param str String without emojis or complex graphemes
 */
const capitalize = (str: string) => {
	return str[0].toUpperCase() + str.slice(1);
};

export { getLanguage, getTextDirection, getIntlLanguageDisplayName, capitalize };
