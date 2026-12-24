import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cancelInteractionFeedback,
  HAPTIC_PRESET,
  INTERACTION_FEEDBACK_PRESET,
  isHapticFeedbackAvailable,
  type StorageAdapter,
  setInteractionFeedbackPreferences,
  triggerInteractionFeedback,
} from '../src/index'

const memory = (): StorageAdapter => {
  const store = new Map<string, string>()
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => void store.set(key, value),
  }
}

describe('on a server', () => {
  it('does nothing and reports no haptics', () => {
    vi.stubGlobal('window', undefined)
    expect(() => triggerInteractionFeedback()).not.toThrow()
    expect(() => cancelInteractionFeedback()).not.toThrow()
    expect(isHapticFeedbackAvailable()).toBe(false)
    vi.unstubAllGlobals()
  })
})

describe('with the Vibration API', () => {
  const vibrate = vi.fn()

  beforeEach(() => {
    vibrate.mockReset()
    vi.stubGlobal('window', {})
    vi.stubGlobal('navigator', { userAgent: 'Android', vibrate })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('reports haptics on a phone but not on a desktop', () => {
    expect(isHapticFeedbackAvailable()).toBe(true)
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/150.0',
      maxTouchPoints: 0,
      vibrate,
    })
    expect(isHapticFeedbackAvailable()).toBe(false)
  })

  it('plays the light pattern by default', () => {
    triggerInteractionFeedback({ storageAdapter: memory() })
    expect(vibrate.mock.calls).toEqual([[[20]]])
  })

  it('plays every preset', () => {
    for (const preset of Object.values(INTERACTION_FEEDBACK_PRESET))
      triggerInteractionFeedback({ preset, storageAdapter: memory() })
    expect(vibrate).toHaveBeenCalledTimes(
      Object.keys(INTERACTION_FEEDBACK_PRESET).length,
    )
    for (const [pattern] of vibrate.mock.calls)
      expect(Math.max(...pattern)).toBeGreaterThan(0)
  })

  it('lets hapticPreset override preset', () => {
    triggerInteractionFeedback({
      preset: INTERACTION_FEEDBACK_PRESET.LIGHT,
      hapticPreset: HAPTIC_PRESET.SUCCESS,
      storageAdapter: memory(),
    })
    expect(vibrate.mock.calls).toEqual([[[30, 80, 50]]])
  })

  it('stays still when the user turned haptics off, unless overridden', () => {
    const storageAdapter = memory()
    setInteractionFeedbackPreferences({ hapticEnabled: false }, storageAdapter)
    triggerInteractionFeedback({ storageAdapter })
    expect(vibrate).not.toHaveBeenCalled()
    triggerInteractionFeedback({ hapticEnabled: true, storageAdapter })
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('survives a browser that refuses to vibrate', () => {
    vibrate.mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() =>
      triggerInteractionFeedback({ storageAdapter: memory() }),
    ).not.toThrow()
  })

  it('cancels a pattern under way', () => {
    cancelInteractionFeedback()
    expect(vibrate.mock.calls).toEqual([[0]])
  })
})
