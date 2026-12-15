import { Preferences } from '@capacitor/preferences'

export const KEYS = {
  PUSH_TOKEN: 'push_token',
} as const

export type StorageKey = (typeof KEYS)[keyof typeof KEYS]

export async function getPref(key: StorageKey): Promise<string | null> {
  const { value } = await Preferences.get({ key })
  return value
}

export async function setPref(key: StorageKey, value: string): Promise<void> {
  await Preferences.set({ key, value })
}
