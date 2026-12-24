import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { devices, expect, type Page, test } from '@playwright/test'
import {
  centerOf,
  expectNoAxeViolations,
  expectOnScreen,
  finger,
  settled,
  swipe,
} from './helpers'

type Recorded = { vibrated: unknown[]; sounds: number }

/** Records vibrations and sounds, in engines with or without a vibration API. */
async function record(page: Page) {
  await page.addInitScript(() => {
    const log: { vibrated: unknown[]; sounds: number } = {
      vibrated: [],
      sounds: 0,
    }
    Object.assign(window, { recorded: log })
    Object.defineProperty(Navigator.prototype, 'vibrate', {
      configurable: true,
      value: (pattern: unknown) => {
        log.vibrated.push(pattern)
        return true
      },
    })
    // Without a sound card, Firefox never resumes a context.
    AudioContext.prototype.resume = () => Promise.resolve()
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      log.sounds++
      return start.apply(this, args)
    }
  })
}

const recorded = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { recorded: Recorded }).recorded,
  )
const preset = (page: Page, name: string) =>
  page
    .locator('.preset-row')
    .filter({ has: page.getByText(name, { exact: true }) })
    .getByRole('button', { name: 'Both' })
const sheet = (page: Page) => page.locator('#sheet')
const height = (page: Page) =>
  sheet(page).evaluate((el: HTMLElement) => el.offsetHeight / innerHeight)

test.beforeEach(({ page }) => record(page))

test.describe('gesture', () => {
  test('a tap vibrates and clicks once', async ({ page }) => {
    await page.goto('/')
    await preset(page, 'Success').click()
    await expect
      .poll(() => recorded(page))
      .toEqual({ vibrated: [[30, 80, 50]], sounds: 1 })
  })

  test('the toggles silence each channel', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel('Sound', { exact: true }).uncheck()
    await preset(page, 'Light').click()
    await page.getByLabel('Haptics', { exact: true }).uncheck()
    await preset(page, 'Heavy').click()
    expect(await recorded(page)).toEqual({ vibrated: [[20]], sounds: 0 })
  })

  test('dragging the sheet lands on a stop and buzzes', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Open the sheet' }).click()
    await settled(sheet(page))
    const { x, y } = await centerOf(page.locator('.sheet-handle'))
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y - (page.viewportSize()?.height ?? 0) * 0.5, {
      steps: 8,
    })
    await page.mouse.up()
    await expect(sheet(page).locator('[data-readout]')).toHaveText('heavy')
    await settled(sheet(page))
    expect(await height(page)).toBeCloseTo(0.85, 1)
  })

  test('a swiped row stays swiped and buzzes', async ({ page }, { project }) => {
    test.skip(project.name !== 'touch')
    await page.goto('/')
    const row = page.locator('.swipe-row')
    const { x, y } = await centerOf(row)
    await swipe(page, { x: x + 60, y }, { x: x - 60, y })
    await expect(page.locator('#demo-swipe [data-readout]')).toHaveText(
      'medium',
    )
  })
})

test('the whole page works from the keyboard', async ({ page }) => {
  await page.goto('/')
  const open = page.getByRole('button', { name: 'Open the sheet' })
  await open.focus()
  await page.keyboard.press('Enter')
  await expect(sheet(page)).toBeVisible()
  const full = page.getByRole('button', { name: 'Full' })
  await full.focus()
  await page.keyboard.press('Space')
  await expect(full).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toBeHidden()
  await expect(open).toBeFocused()
  const before = (await recorded(page)).vibrated.length
  await preset(page, 'Error').focus()
  await page.keyboard.press('Enter')
  expect((await recorded(page)).vibrated).toHaveLength(before + 1)
  await expect(preset(page, 'Error')).toBeFocused()
})

test.describe('interrupting', () => {
  test('a new preset replaces the last, and cancel stops it', async ({
    page,
  }) => {
    await page.goto('/')
    await preset(page, 'Buzz').click()
    await preset(page, 'Light').click()
    await page.getByRole('button', { name: /^Cancel vibration/ }).click()
    expect((await recorded(page)).vibrated).toEqual([[300], [20], 0])
  })

  test('a finger takes over a sheet under way', async ({
    page,
  }, { project }) => {
    test.skip(project.name !== 'touch')
    await page.goto('/')
    await page.getByRole('button', { name: 'Open the sheet' }).tap()
    await settled(sheet(page))
    await page.addStyleTag({
      content: '.sheet { transition-duration: 4s !important }',
    })
    await page.getByRole('button', { name: 'Full' }).tap()
    await page.waitForTimeout(300)
    const touch = await finger(page)
    const at = await centerOf(page.locator('.sheet-handle'))
    await touch.down(at)
    await touch.move({ x: at.x, y: 700 })
    expect(await height(page)).toBeLessThan(0.5)
    await touch.up()
    await settled(sheet(page))
    expect(await height(page)).toBeCloseTo(0.3, 1)
  })
})

test('reduced motion keeps the feedback and drops the slide', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open the sheet' }).click()
  await page.getByRole('button', { name: 'Full' }).evaluate((el) => {
    ;(el as HTMLElement).click()
  })
  expect(await height(page)).toBeCloseTo(0.85, 1)
  expect((await recorded(page)).vibrated).toEqual([[20], [50]])
})

test('is usable on a 568x320 screen', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open the sheet' }).click()
  await settled(sheet(page))
  await expectOnScreen(page.locator('.sheet-handle'))
  const close = page.getByRole('button', { name: 'Close' })
  await close.scrollIntoViewIfNeeded()
  await expectOnScreen(close)
  await expectNoAxeViolations(page)
  await close.click()
  await expect(sheet(page)).toBeHidden()
})

test('nothing is cut off with text at 200%', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(1)
  await page.getByRole('button', { name: 'Open the sheet' }).click()
  await settled(sheet(page))
  const close = page.getByRole('button', { name: 'Close' })
  await close.scrollIntoViewIfNeeded()
  await expectOnScreen(close)
})

test.describe('semantics', () => {
  test('no axe violations on the page, in the sheet or with an error', async ({
    page,
  }) => {
    await page.goto('/')
    await expectNoAxeViolations(page)
    await page.getByRole('button', { name: 'Order' }).click()
    await expectNoAxeViolations(page)
    await page.getByRole('button', { name: 'Open the sheet' }).click()
    await settled(sheet(page))
    await expectNoAxeViolations(page)
  })

  test('the hidden iOS switch is invisible to assistive technology', async ({
    browser,
    baseURL,
  }, { project }) => {
    test.skip(project.name === 'touch' || project.name === 'firefox')
    const context = await browser.newContext({
      userAgent: devices['iPhone 15'].userAgent,
      baseURL,
    })
    const page = await context.newPage()
    await page.goto('/')
    const button = preset(page, 'Light')
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('input[switch]')).toBeAttached()
    await expect(button).toBeFocused()
    const switches = page.getByRole('switch').or(
      page.locator('body > label').getByRole('checkbox'),
    )
    await expect(switches).toHaveCount(0)
    await expectNoAxeViolations(page)
    await context.close()
  })
})

test.describe('beside the app', () => {
  test('the hidden iOS switch sends no events to the page', async ({
    browser,
    baseURL,
  }, { project }) => {
    test.skip(project.name === 'touch' || project.name === 'firefox')
    const context = await browser.newContext({
      userAgent: devices['iPhone 15'].userAgent,
      baseURL,
    })
    const page = await context.newPage()
    await page.goto('/')
    await page.evaluate(() => {
      const heard: string[] = []
      Object.assign(window, { heard })
      for (const type of ['click', 'input', 'change'])
        document.addEventListener(type, ({ target }) => {
          if (!(target as Element).closest('.preset-row')) heard.push(type)
        })
    })
    await preset(page, 'Light').click()
    await expect(page.locator('input[switch]')).toBeAttached()
    expect(
      await page.evaluate(
        () => (window as unknown as { heard: string[] }).heard,
      ),
    ).toEqual([])
    await context.close()
  })
})

test.describe('server rendering', () => {
  const run = (code: string) =>
    execFileSync('node', ['--input-type=module', '-e', code], {
      cwd: path.join(import.meta.dirname, '..'),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  const use = `lib.triggerInteractionFeedback(); lib.cancelInteractionFeedback()
    process.stdout.write(String(lib.isHapticFeedbackAvailable()))`

  test('loads in Node with import and does nothing', () => {
    expect(run(`const lib = await import('./dist/index.js'); ${use}`)).toBe(
      'false',
    )
  })

  test('loads in Node with require and does nothing', () => {
    expect(
      run(`import { createRequire } from 'node:module'
        const lib = createRequire(import.meta.url)('./dist/index.js'); ${use}`),
    ).toBe('false')
  })
})
