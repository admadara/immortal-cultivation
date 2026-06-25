import { ref, readonly } from 'vue'
import { resolveBgmSrc } from '../utils/bgmAssets.js'
import { isAudioUnlocked, setAudioUnlocked } from '../utils/authAssets.js'

const enabled = ref(localStorage.getItem('bgm-off') !== '1')
const volume = ref(Number(localStorage.getItem('bgm-volume') ?? 0.42) || 0.42)
const audioUnlockedRef = ref(isAudioUnlocked())

let routeTrack = null
let sceneTrack = null
let overlayTrack = null
let audio = null
let fadeTimer = null
let currentId = null

function effectiveTrack() {
  return overlayTrack ?? sceneTrack ?? routeTrack
}

function clearFade() {
  if (fadeTimer) {
    clearInterval(fadeTimer)
    fadeTimer = null
  }
}

function fadeTo(targetVol, ms, onDone) {
  clearFade()
  if (!audio) {
    onDone?.()
    return
  }
  const start = audio.volume
  const steps = Math.max(8, Math.floor(ms / 40))
  let i = 0
  fadeTimer = setInterval(() => {
    i += 1
    const t = i / steps
    audio.volume = start + (targetVol - start) * t
    if (i >= steps) {
      clearFade()
      audio.volume = targetVol
      onDone?.()
    }
  }, ms / steps)
}

function stopAudio() {
  clearFade()
  if (audio) {
    audio.pause()
    audio.src = ''
    audio = null
  }
  currentId = null
}

function start(trackId, src, vol) {
  audio = new Audio(src)
  audio.loop = true
  audio.volume = 0
  currentId = trackId
  const p = audio.play()
  if (p?.catch) p.catch(() => {})
  fadeTo(vol, 520)
}

function playTrack(trackId) {
  if (!enabled.value || !trackId) {
    stopAudio()
    return
  }
  if (!isAudioUnlocked()) return
  const src = resolveBgmSrc(trackId)
  if (!src) return
  if (currentId === trackId && audio && !audio.paused) return

  const vol = Math.max(0, Math.min(1, volume.value))
  if (audio && currentId !== trackId) {
    fadeTo(0, 280, () => {
      stopAudio()
      start(trackId, src, vol)
    })
    return
  }
  if (!audio) start(trackId, src, vol)
}

function refresh() {
  playTrack(effectiveTrack())
}

export function useGameBgm() {
  function unlockAudio() {
    setAudioUnlocked()
    audioUnlockedRef.value = true
  }

  /** 引导页点击：解锁浏览器音频并播放指定曲目 */
  function unlockAndPlay(trackId) {
    unlockAudio()
    enabled.value = true
    localStorage.setItem('bgm-off', '0')
    stopAudio()
    playTrack(trackId)
  }

  function setEnabled(on) {
    enabled.value = !!on
    localStorage.setItem('bgm-off', on ? '0' : '1')
    if (!on) stopAudio()
    else if (isAudioUnlocked()) refresh()
  }

  function setVolume(v) {
    volume.value = Math.max(0, Math.min(1, Number(v) || 0))
    localStorage.setItem('bgm-volume', String(volume.value))
    if (audio) audio.volume = volume.value
  }

  function setRoute(trackId) {
    routeTrack = trackId || null
    if (!overlayTrack) refresh()
  }

  function setScene(trackId) {
    sceneTrack = trackId || null
    if (!overlayTrack) refresh()
  }

  function clearScene() {
    sceneTrack = null
    if (!overlayTrack) refresh()
  }

  function setOverlay(trackId) {
    overlayTrack = trackId || null
    refresh()
  }

  function clearOverlay() {
    overlayTrack = null
    refresh()
  }

  function stopAll() {
    routeTrack = null
    sceneTrack = null
    overlayTrack = null
    stopAudio()
  }

  return {
    enabled: readonly(enabled),
    volume: readonly(volume),
    audioUnlocked: readonly(audioUnlockedRef),
    unlockAudio,
    unlockAndPlay,
    setEnabled,
    setVolume,
    setRoute,
    setScene,
    clearScene,
    setOverlay,
    clearOverlay,
    stopAll,
  }
}
