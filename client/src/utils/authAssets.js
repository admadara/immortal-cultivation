import { publicAssetUrl } from './publicAsset.js'

const AUTH_BASE = publicAssetUrl('/assets/ui/auth')

export const AUTH_ASSETS = {
  splashBg: `${AUTH_BASE}/splash-bg.png`,
  splashCard: `${AUTH_BASE}/splash-card.png`,
  loginBg: `${AUTH_BASE}/login-bg.png`,
  loginPanel: `${AUTH_BASE}/login-panel.png`,
  logoEmblem: `${AUTH_BASE}/logo-emblem.png`,
}

export const AUDIO_UNLOCK_KEY = 'xiuxian_audio_unlocked'

export function isAudioUnlocked() {
  return localStorage.getItem(AUDIO_UNLOCK_KEY) === '1'
}

export function setAudioUnlocked() {
  localStorage.setItem(AUDIO_UNLOCK_KEY, '1')
}
