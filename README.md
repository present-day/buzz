# @present-day/buzz

Cross-platform haptic and audio feedback library for web applications.

**[▶ Try the live playground](https://present-day.github.io/buzz/)**, with every preset and four real interactions: a swipe row, a snap sheet, copy to clipboard and form validation.

> **⚠️ iOS Safari note:** Apple has since disabled programmatic vibration on mobile Safari, so haptic feedback no longer fires there. Audio (WebAudio) feedback still works on iOS, and haptics continue to work on Android Chrome. The library degrades gracefully — calls are safe no-ops where haptics are unavailable.

## Features

- 🎵 **WebAudio-based click sounds** with configurable intensity and gain
- 📳 **Haptic feedback** for mobile devices (iOS and Android)
- 🔧 **Cross-platform compatibility** (iOS, Android, web browsers)
- 🎛️ **Multiple feedback presets** (light, heavy, success, error, etc.)
- 💾 **User preference management** with pluggable storage
- 🚀 **Framework-agnostic** (works with React, Vue, vanilla JS)
- 📱 **iOS special handling** for optimal haptic feedback

## Installation

```bash
bun add @present-day/buzz
# or
npm install @present-day/buzz
```

## Quick Start

```typescript
import { triggerInteractionFeedback, INTERACTION_FEEDBACK_PRESET } from '@present-day/buzz'

const button = document.createElement('button')
button.textContent = 'Save'
document.body.append(button)

// Browsers only allow sound and vibration once the user has tapped the page
button.addEventListener('click', () => {
  triggerInteractionFeedback({ preset: INTERACTION_FEEDBACK_PRESET.SUCCESS })
})
```

Every option has a default:

```typescript
// Trigger light feedback (default)
triggerInteractionFeedback()

// Trigger specific preset
triggerInteractionFeedback({ preset: INTERACTION_FEEDBACK_PRESET.SUCCESS })

// Override individual settings
triggerInteractionFeedback({
  hapticEnabled: true,
  soundEnabled: false,
  preset: INTERACTION_FEEDBACK_PRESET.ERROR
})
```

## API Reference

### Core Functions

#### `triggerInteractionFeedback(options?)`

Triggers haptic and/or audio feedback based on the provided options.

```typescript
type TriggerInteractionFeedbackOptions = {
  preset?: InteractionFeedbackPreset
  hapticPreset?: HapticFeedbackPreset  
  soundPreset?: SoundFeedbackPreset
  hapticEnabled?: boolean
  soundEnabled?: boolean
  storageAdapter?: StorageAdapter
}
```

#### `cancelInteractionFeedback()`

Cancels any ongoing haptic feedback (if supported by the platform).

#### `isHapticFeedbackAvailable()`

Returns whether the current device is likely to have haptics: a phone or tablet with the Vibration API, or any iOS device. It can't tell which iOS versions still allow them, so it returns `true` on iPhones where nothing is felt.

### Presets

Available presets for both haptic and sound feedback:

- `LIGHT` - Subtle feedback
- `MEDIUM` - Moderate feedback  
- `HEAVY` - Strong feedback
- `SUCCESS` - Positive action feedback
- `ERROR` - Error/failure feedback
- `WARNING` - Warning/caution feedback
- `SELECTION` - Item selection feedback
- `BUZZ` - Attention-grabbing feedback
- `NUDGE` - Gentle notification
- `SOFT` - Very light feedback
- `RIGID` - Sharp, precise feedback

### Preferences Management

```typescript
import { 
  getHapticFeedbackEnabled,
  setHapticFeedbackEnabled,
  getSoundFeedbackEnabled,
  setSoundFeedbackEnabled 
} from '@present-day/buzz'

// Get current preferences
const hapticEnabled = getHapticFeedbackEnabled()
const soundEnabled = getSoundFeedbackEnabled()

// Update preferences
setHapticFeedbackEnabled(false)
setSoundFeedbackEnabled(true)
```

### Custom Storage

By default, preferences are stored in `localStorage`. You can provide a custom storage adapter:

```typescript
import { LocalStorageAdapter, type StorageAdapter } from '@present-day/buzz'

class CustomStorageAdapter implements StorageAdapter {
  getItem(key: string): string | null {
    // Your custom storage logic
    return null
  }
  
  setItem(key: string, value: string): void {
    // Your custom storage logic
  }
}

const customStorage = new CustomStorageAdapter()

// Use with feedback
triggerInteractionFeedback({ 
  storageAdapter: customStorage 
})

// Use with preferences
getHapticFeedbackEnabled(true, customStorage)
setHapticFeedbackEnabled(true, customStorage)
```

## Platform Support

- **iOS Safari**: Haptics are no longer available — Apple has disabled programmatic vibration in mobile Safari (audio feedback still works)
- **Android Chrome**: Uses Vibration API
- **Desktop browsers**: Audio feedback only (no haptic support)
- **WebAudio**: Supported in all modern browsers

## Publishing (maintainers)

Commits on `main` that start with `fix:` or `feat:` keep a release pull request open, with the next version and `CHANGELOG.md`. Merging it tags the release and publishes it from the same `publish-npm.yml` run, through npm trusted publishing (OIDC, no token). The release pull request is opened by GitHub Actions, so CI does not run on it; `main` has already passed. A `vX.Y.Z` tag pushed by hand still publishes.

### Before a release

No automated test can feel a phone buzz or hear it. Before merging a release that touches `src/feedback.ts`, open the [playground](https://present-day.github.io/buzz/) on a real iPhone and check:

- Each haptic preset is felt, with the ring switch on and on silent.
- Each sound preset is heard on the first tap after the page loads.
- Sound still plays after the page was in the background, and after a phone call or Siri has taken the audio away.
- Turning haptics or sound off in the playground stops them, and the choice survives a reload.

## Made by Present Day

[Present Day](https://present.day) is a small New York studio that designs and builds apps that ship. See what else we've made, or hire us to build yours, at [present.day](https://present.day).

## License

MIT