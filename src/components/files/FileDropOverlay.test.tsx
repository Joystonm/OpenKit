import { describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { FileDropOverlay } from './FileDropOverlay'
import { FileDrop } from '@/components/tools/FileDrop'

/**
 * Build a paste event carrying the given files.
 *
 * jsdom has no DataTransfer implementation, so the clipboard payload is
 * attached to a plain event by hand.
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

function makeFile(name: string, type: string): File {
  return new File(['hello'], name, { type })
}

function renderOverlay() {
  return render(
    <MemoryRouter>
      <FileDropOverlay />
    </MemoryRouter>,
  )
}

describe('FileDropOverlay paste support', () => {
  it('suggests tools for a pasted file', () => {
    renderOverlay()

    // The overlay sets state from a native listener, so the update has to be
    // flushed inside act().
    act(() => {
      window.dispatchEvent(pasteEvent([makeFile('photo.png', 'image/png')]))
    })

    expect(screen.getByRole('dialog', { name: /suggested tools/i })).toBeInTheDocument()
    expect(screen.getByText('photo.png')).toBeInTheDocument()
  })

  it('leaves a text-only paste alone', () => {
    renderOverlay()

    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', {
      value: { files: [], items: [], getData: () => 'hello' },
    })
    window.dispatchEvent(event)

    expect(screen.queryByRole('dialog', { name: /suggested tools/i })).not.toBeInTheDocument()
  })

  it('leaves the paste to a tool that has its own drop zone', () => {
    let received: File[] = []

    render(
      <MemoryRouter>
        <FileDropOverlay />
        <FileDrop onFiles={(files) => (received = files)} />
      </MemoryRouter>,
    )

    window.dispatchEvent(pasteEvent([makeFile('photo.png', 'image/png')]))

    expect(received.map((f) => f.name)).toEqual(['photo.png'])
    expect(screen.queryByRole('dialog', { name: /suggested tools/i })).not.toBeInTheDocument()
  })
})
