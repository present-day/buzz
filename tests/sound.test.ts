import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { triggerInteractionFeedback } from '../src/index'

const node = () => ({
  connect: vi.fn(),
  disconnect: vi.fn(),
  frequency: { value: 0 },
  Q: { value: 0 },
  gain: { value: 0 },
})

/** What the page's one AudioContext is doing, and the sounds it was given. */
const audio = {
  state: 'running',
  started: 0,
  resumes: [] as (() => void)[],
}

class FakeAudioContext {
  sampleRate = 8000
  destination = {}
  get state() {
    return audio.state
  }
  resume() {
    return new Promise<void>((resolve) => {
      audio.resumes.push(() => {
        audio.state = 'running'
        resolve()
      })
    })
  }
  createBuffer(_: number, length: number) {
    return { getChannelData: () => new Float32Array(length) }
  }
  createBiquadFilter = node
  createGain = node
  createBufferSource() {
    return { ...node(), start: () => audio.started++ }
  }
}

describe('sound', () => {
  let trigger: typeof triggerInteractionFeedback
  const play = () => trigger({ hapticEnabled: false, soundEnabled: true })
  const resume = async () => {
    for (const land of audio.resumes.splice(0)) land()
    await Promise.resolve()
    await Promise.resolve()
  }

  beforeEach(async () => {
    vi.useFakeTimers()
    Object.assign(audio, { state: 'running', started: 0, resumes: [] })
    vi.stubGlobal('window', {})
    vi.stubGlobal('navigator', { userAgent: 'Macintosh', maxTouchPoints: 0 })
    vi.stubGlobal('AudioContext', FakeAudioContext)
    vi.resetModules()
    trigger = (await import('../src/index')).triggerInteractionFeedback
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it.each(['suspended', 'interrupted'])(
    'resumes a context that is %s, then plays',
    async (state) => {
      audio.state = state
      play()
      expect(audio.started).toBe(0)
      await resume()
      expect(audio.started).toBe(1)
    },
  )

  it('drops sounds the browser held back until a later tap', async () => {
    audio.state = 'suspended'
    play()
    play()
    vi.advanceTimersByTime(5000)
    play()
    await resume()
    expect(audio.started).toBe(1)
  })
})
