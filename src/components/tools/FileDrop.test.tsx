import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { FileDrop } from './FileDrop'

/**
 * Build a paste event carrying the given files.
 *
 * jsdom has no DataTransfer implementation, so the clipboard payload is
 * attached to a plain event by hand — the component only ever reads
 * `clipboardData.files` and `clipboardData.items`.
 */
function pasteEvent(files: File[]): Event {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: {
      files,
      items: files.map((file) => ({
        kind: 'file',
        getAsFile: () => file,
      })),
    },
  })
  return event
}

/** A paste carrying text only — no files. */
function textPasteEvent(text: string): Event {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: { files: [], items: [], getData: () => text },
  })
  return event
}

function makeFile(name: string, type = 'text/plain'): File {
  return new File(['hello'], name, { type })
}

describe('FileDrop paste support', () => {
  it('accepts a pasted file', () => {
    const onFiles = vi.fn()
    render(<FileDrop onFiles={onFiles} />)

    const file = makeFile('notes.txt')
    window.dispatchEvent(pasteEvent([file]))

    expect(onFiles).toHaveBeenCalledTimes(1)
    expect(onFiles.mock.calls[0][0]).toHaveLength(1)
    expect(onFiles.mock.calls[0][0][0].name).toBe('notes.txt')
  })

  it('ignores a paste that carries only text', () => {
    const onFiles = vi.fn()
    render(<FileDrop onFiles={onFiles} />)

    window.dispatchEvent(textPasteEvent('just some text'))

    expect(onFiles).not.toHaveBeenCalled()
  })

  it('keeps only the first file when multiple is off', () => {
    const onFiles = vi.fn()
    render(<FileDrop onFiles={onFiles} />)

    window.dispatchEvent(pasteEvent([makeFile('a.txt'), makeFile('b.txt')]))

    expect(onFiles.mock.calls[0][0]).toHaveLength(1)
    expect(onFiles.mock.calls[0][0][0].name).toBe('a.txt')
  })

  it('keeps every file when multiple is on', () => {
    const onFiles = vi.fn()
    render(<FileDrop onFiles={onFiles} multiple />)

    window.dispatchEvent(pasteEvent([makeFile('a.txt'), makeFile('b.txt')]))

    expect(onFiles.mock.calls[0][0]).toHaveLength(2)
  })

  it('stops listening once it unmounts', () => {
    const onFiles = vi.fn()
    const { unmount } = render(<FileDrop onFiles={onFiles} />)

    unmount()
    window.dispatchEvent(pasteEvent([makeFile('notes.txt')]))

    expect(onFiles).not.toHaveBeenCalled()
  })

  it('does not listen while disabled', () => {
    const onFiles = vi.fn()
    render(<FileDrop onFiles={onFiles} disabled />)

    window.dispatchEvent(pasteEvent([makeFile('notes.txt')]))

    expect(onFiles).not.toHaveBeenCalled()
  })

  it('gives the paste to the focused zone when a page has several', () => {
    const first = vi.fn()
    const second = vi.fn()

    const { container } = render(
      <>
        <FileDrop onFiles={first} label="First zone" />
        <FileDrop onFiles={second} label="Second zone" />
      </>,
    )

    // Focus a control inside the first zone.
    const zones = container.querySelectorAll('input[type="file"]')
    const firstZoneButton = zones[0].closest('div')!.querySelector('button')!
    firstZoneButton.focus()

    window.dispatchEvent(pasteEvent([makeFile('notes.txt')]))

    expect(first).toHaveBeenCalledTimes(1)
    expect(second).not.toHaveBeenCalled()
  })

  it('gives the paste to the focused zone even when it is not the first', () => {
    const first = vi.fn()
    const second = vi.fn()

    const { container } = render(
      <>
        <FileDrop onFiles={first} label="First zone" />
        <FileDrop onFiles={second} label="Second zone" />
      </>,
    )

    const zones = container.querySelectorAll('input[type="file"]')
    const secondZoneButton = zones[1].closest('div')!.querySelector('button')!
    secondZoneButton.focus()

    window.dispatchEvent(pasteEvent([makeFile('notes.txt')]))

    expect(second).toHaveBeenCalledTimes(1)
    expect(first).not.toHaveBeenCalled()
  })

  it('leaves a paste to a focused text field alone', () => {
    const onFiles = vi.fn()

    const { container } = render(
      <>
        <textarea data-testid="text" />
        <FileDrop onFiles={onFiles} />
      </>,
    )

    const textarea = container.querySelector('textarea')!
    textarea.focus()

    window.dispatchEvent(pasteEvent([makeFile('notes.txt')]))

    expect(onFiles).not.toHaveBeenCalled()
  })
})
