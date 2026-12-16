import {
  INTERACTION_FEEDBACK_PRESET,
  type InteractionFeedbackPreset,
  triggerInteractionFeedback,
} from '../src/index'

const { SELECTION, LIGHT, MEDIUM, HEAVY, SUCCESS, WARNING, ERROR } =
  INTERACTION_FEEDBACK_PRESET

function find<T extends HTMLElement>(root: ParentNode, selector: string) {
  const el = root.querySelector<T>(selector)
  if (!el) throw new Error(`Missing ${selector}`)
  return el
}

/** Fires a preset and names it on the card, so it reads even where nothing can be felt. */
function createFeedback(card: HTMLElement) {
  const readout = find(card, '[data-readout]')
  return (preset: InteractionFeedbackPreset) => {
    triggerInteractionFeedback({ preset })
    readout.textContent = preset
    readout.getAnimations().forEach((animation) => animation.cancel())
    readout.animate(
      [{ color: 'var(--text)' }, { color: 'var(--muted)' }],
      { duration: 900, easing: 'ease-out' },
    )
  }
}

function setUpSwipe(card: HTMLElement) {
  const fire = createFeedback(card)
  const row = find(card, '.swipe-row')
  const archive = find(row, '.swipe-archive')
  const label = find(row, '.swipe-message')
  const status = find(card, '[data-status]')
  const initialText = label.textContent
  let position = 0
  let returning = false

  const center = (behavior: ScrollBehavior) =>
    row.scrollTo({ left: archive.offsetWidth, behavior })

  new ResizeObserver(() => {
    if (position === 0) center('instant')
  }).observe(row)

  row.addEventListener(
    'scroll',
    () => {
      const side = archive.offsetWidth
      const offset = (row.scrollLeft - side) / side
      const next = offset < -0.6 ? -1 : offset > 0.6 ? 1 : 0
      if (next === position) return
      position = next
      if (!returning) fire(next === 0 ? SELECTION : MEDIUM)
      returning = false
    },
    { passive: true },
  )

  const act = (text: string, preset: InteractionFeedbackPreset) => () => {
    fire(preset)
    returning = position !== 0
    center('smooth')
    label.textContent = text
    status.textContent = text
    setTimeout(() => {
      label.textContent = initialText
      status.textContent = ''
    }, 1600)
  }
  archive.addEventListener('click', act('Archived', SUCCESS))
  find(row, '.swipe-delete').addEventListener('click', act('Deleted', WARNING))
}

function setUpSheet(card: HTMLElement) {
  const fire = createFeedback(card)
  const sheet = find<HTMLDialogElement>(document, '#sheet')
  const handle = find(sheet, '.sheet-handle')
  const buttons = [...sheet.querySelectorAll<HTMLButtonElement>('[data-snap]')]
  const snaps = [
    { height: 0.3, preset: LIGHT },
    { height: 0.55, preset: MEDIUM },
    { height: 0.85, preset: HEAVY },
  ] as const
  let current = 0
  let drag: { y: number; height: number } | null = null

  const setHeight = (px: number) =>
    sheet.style.setProperty('--sheet-height', `${px}px`)

  const snapTo = (index: number, always = false) => {
    if (index !== current || always) fire(snaps[index].preset)
    current = index
    setHeight(snaps[index].height * window.innerHeight)
    buttons.forEach((button, i) =>
      button.setAttribute('aria-pressed', String(i === index)),
    )
  }

  find(card, '#sheet-open').addEventListener('click', () => {
    sheet.showModal()
    snapTo(0, true)
  })
  buttons.forEach((button, i) => button.addEventListener('click', () => snapTo(i)))
  find(sheet, '.sheet-close').addEventListener('click', () => sheet.close())
  sheet.addEventListener('click', (event) => {
    if (event.target === sheet) sheet.close()
  })

  handle.addEventListener('pointerdown', (event) => {
    drag = { y: event.clientY, height: sheet.offsetHeight }
    handle.setPointerCapture(event.pointerId)
    sheet.classList.add('is-dragging')
  })
  handle.addEventListener('pointermove', (event) => {
    if (!drag) return
    const height = drag.height + drag.y - event.clientY
    setHeight(Math.min(Math.max(height, 0), window.innerHeight * 0.9))
  })
  const release = () => {
    if (!drag) return
    drag = null
    // Measure before transitions come back, or this reads a height mid-animation.
    const ratio = sheet.offsetHeight / window.innerHeight
    sheet.classList.remove('is-dragging')
    if (ratio < snaps[0].height / 2) {
      sheet.close()
      return
    }
    const distances = snaps.map((snap) => Math.abs(snap.height - ratio))
    snapTo(distances.indexOf(Math.min(...distances)))
  }
  handle.addEventListener('pointerup', release)
  handle.addEventListener('pointercancel', release)
}

function setUpCopy(card: HTMLElement) {
  const fire = createFeedback(card)
  const value = find<HTMLButtonElement>(card, '.id-value')
  const copy = find<HTMLButtonElement>(card, '.id-copy')
  const full = value.dataset.full ?? ''
  const short = value.textContent ?? ''

  value.addEventListener('click', () => {
    const expanded = value.getAttribute('aria-expanded') !== 'true'
    value.setAttribute('aria-expanded', String(expanded))
    value.textContent = expanded ? full : short
    fire(SELECTION)
  })
  copy.addEventListener('click', async () => {
    const copied = await navigator.clipboard.writeText(full).then(
      () => true,
      () => false,
    )
    fire(copied ? SUCCESS : ERROR)
    copy.textContent = copied ? 'Copied' : 'Couldn’t copy'
    setTimeout(() => {
      copy.textContent = 'Copy'
    }, 1600)
  })
}

function setUpForm(card: HTMLElement) {
  const fire = createFeedback(card)
  const form = find<HTMLFormElement>(card, 'form')
  const message = find(card, '[data-status]')

  form.addEventListener('change', () => {
    message.textContent = ''
    form.classList.remove('is-invalid')
    fire(SELECTION)
  })
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    const count = form.querySelectorAll('input:checked').length
    form.classList.toggle('is-invalid', count === 0)
    message.textContent =
      count === 0 ? 'Pick at least one topping.' : `Ordered with ${count}.`
    fire(count === 0 ? ERROR : SUCCESS)
  })
}

export function setUpInContext() {
  setUpSwipe(find(document, '#demo-swipe'))
  setUpSheet(find(document, '#demo-sheet'))
  setUpCopy(find(document, '#demo-copy'))
  setUpForm(find(document, '#demo-form'))
}
