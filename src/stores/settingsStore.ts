import { create } from 'zustand'
import type { Settings } from '../domain/types'
import { defaultSettings } from '../data/seed'
import { repos } from '../data/repositories'
import i18n from '../i18n'

interface SettingsState {
  settings: Settings
  loaded: boolean
  load(): Promise<void>
  update(patch: Partial<Omit<Settings, 'id'>>): Promise<void>
}

const deviceLight = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: light)') : undefined
/** Colours of the page and the logo (index.css), and of the phone's bar above the app. */
const applyTheme = (theme: Settings['theme']) => {
  const shown = theme === 'auto' ? (deviceLight?.matches ? 'light' : 'dark') : theme
  document.documentElement.dataset.theme = shown
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', shown === 'light' ? '#fbfefe' : '#041214') // --bar
}

/** Applies settings that live outside React (language, theme attribute). */
const applySideEffects = (s: Settings) => {
  void i18n.changeLanguage(s.language)
  document.documentElement.lang = s.language
  applyTheme(s.theme)
}

export const useSettings = create<SettingsState>((set) => ({
  settings: defaultSettings(),
  loaded: false,
  async load() {
    const settings = await repos.settings.get()
    applySideEffects(settings)
    set({ settings, loaded: true })
  },
  async update(patch) {
    const settings = await repos.settings.update(patch)
    applySideEffects(settings)
    set({ settings })
  },
}))

// The device changes (at sunset, for example) with the app open.
deviceLight?.addEventListener?.('change', () => applyTheme(useSettings.getState().settings.theme))
