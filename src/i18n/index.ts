import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import es from './locales/es.json'
import en from './locales/en.json'
import it from './locales/it.json'

export const LANGUAGES = ['es', 'en', 'it'] as const
export type Language = (typeof LANGUAGES)[number]
export const isLanguage = (v: unknown): v is Language => LANGUAGES.includes(v as Language)

/** Locale tags used for Intl date/number formatting. */
export const LOCALE_TAG: Record<Language, string> = { es: 'es-MX', en: 'en-US', it: 'it-IT' }

void i18n.use(initReactI18next).init({
  resources: { es: { translation: es }, en: { translation: en }, it: { translation: it } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
})

export default i18n
