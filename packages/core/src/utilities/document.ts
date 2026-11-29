import type { Lang, TextDirection } from '../types';

const setDocumentLanguage = (language: Lang, direction: TextDirection) => {
	document.documentElement.lang = language;
	document.documentElement.dir = direction;
};

export { setDocumentLanguage };
