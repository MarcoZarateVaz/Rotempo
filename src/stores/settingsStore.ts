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

/** Applies settings that live outside React (language, theme attribute). */
const applySideEffects = (s: Settings) => {
  void i18n.changeLanguage(s.language)
  document.documentElement.lang = s.language
  document.documentElement.dataset.theme = s.theme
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
