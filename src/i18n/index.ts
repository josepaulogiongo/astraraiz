import ptBR from './locales/pt-BR.json';

export type Locale = 'pt-BR';

type NestedKeyOf<T> = {
  [K in keyof T & string]: T[K] extends Record<string, unknown>
    ? `${K}.${NestedKeyOf<T[K]>}`
    : K;
}[keyof T & string];

export type TranslationKey = NestedKeyOf<typeof ptBR>;
export type TranslationParams = Record<string, string | number>;

const dictionaries: Record<Locale, Record<string, unknown>> = {
  'pt-BR': ptBR,
};

let currentLocale: Locale = 'pt-BR';

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(locale: Locale): void {
  currentLocale = locale;
}

function resolveKey(dict: Record<string, unknown>, key: string): string | undefined {
  const parts = key.split('.');
  let current: unknown = dict;

  for (const part of parts) {
    if (current !== null && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }

  return typeof current === 'string' ? current : undefined;
}

export function t(key: TranslationKey, params?: TranslationParams): string {
  const template = resolveKey(dictionaries[currentLocale], key) ?? key;
  if (!params) {
    return template;
  }

  return template.replace(/\{\{(\w+)\}\}/g, (match, name: string) => {
    const value = params[name];
    return value !== undefined ? String(value) : match;
  });
}
