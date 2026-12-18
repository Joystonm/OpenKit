/**
 * Routing for files that arrive by paste.
 *
 * A paste has to land somewhere specific. This module keeps track of the drop
 * zones on the page and agrees on a single answer, so a tool's own drop zone
 * and the site-wide overlay never both act on the same paste.
 */

/** Every drop zone currently mounted, in mount order. */
const zones = new Set<HTMLElement>()

/** Register a drop zone. The returned function unregisters it. */
export function registerDropZone(element: HTMLElement): () => void {
  zones.add(element)
  return () => {
    zones.delete(element)
  }
}

/**
 * True when the element takes text, so a paste belongs to it rather than to
 * a file drop zone.
 */
export function isTextEntry(element: Element | null): boolean {
  if (!element) return false
  const tag = element.tagName
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag === 'INPUT') {
    const type = (element as HTMLInputElement).type
    return !['file', 'checkbox', 'radio', 'button', 'submit', 'reset', 'image'].includes(type)
  }
  return (element as HTMLElement).isContentEditable === true
}

/**
 * Who should take a pasted file.
 *
 * - `zone` — the named drop zone handles it.
 * - `overlay` — no tool wants it, so the site suggests tools for it.
 * - `null` — nobody acts; the clipboard holds text, or a text field has it.
 */
export type PasteOwner = { kind: 'zone'; zone: HTMLElement } | { kind: 'overlay' } | null

/**
 * Decide where a pasted file goes.
 *
 * A focused text field keeps its own paste. A drop zone holding the focus
 * takes the file. Otherwise a lone zone takes it, and with several zones on
 * the page the topmost one does — the first input is nearly always the
 * primary one. With no zone at all the site-wide overlay offers to suggest
 * tools.
 */
export function pasteOwner(): PasteOwner {
  if (isTextEntry(document.activeElement)) return null

  for (const zone of zones) {
    if (zone.contains(document.activeElement)) return { kind: 'zone', zone }
  }

  const first = [...zones].sort((a, b) =>
    // DOCUMENT_POSITION_FOLLOWING means `a` comes before `b` in the document.
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  )[0]

  if (first) return { kind: 'zone', zone: first }

  return { kind: 'overlay' }
}

/**
 * Read the files out of a clipboard payload.
 *
 * Browsers expose a pasted file either through `files` or through `items`,
 * and which one is populated varies, so both are read.
 */
export function filesFromClipboard(data: DataTransfer | null): File[] {
  if (!data) return []
  if (data.files && data.files.length > 0) return Array.from(data.files)

  const files: File[] = []
  for (const item of Array.from(data.items ?? [])) {
    if (item.kind !== 'file') continue
    const file = item.getAsFile()
    if (file) files.push(file)
  }
  return files
}
