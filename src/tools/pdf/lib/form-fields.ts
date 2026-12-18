import {
  PDFArray,
  PDFButton,
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFDropdown,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFOptionList,
  PDFRadioGroup,
  PDFRef,
  PDFString,
  PDFTextField,
  type PDFField,
} from 'pdf-lib'

/**
 * Read and write the interactive fields of a PDF form.
 *
 * Everything here works on the AcroForm dictionary of a loaded document, so
 * it runs entirely in the browser.
 */

/** The AcroForm field flags we care about. */
const FLAG_READ_ONLY = 1 << 0
const FLAG_REQUIRED = 1 << 1

/** What we know about one field. */
export interface PdfFieldInfo {
  name: string
  /** The field kind, e.g. `Text`, `CheckBox`, `Dropdown`. */
  type: string
  /** The current value, as a plain string. */
  value: string
  /** The choices, for a dropdown or a radio group. */
  options: string[]
  readOnly: boolean
  required: boolean
  /** The page the field sits on, counting from 1, or 0 when unknown. */
  page: number
}

/** The kinds of field a person can put a value into. */
export const FILLABLE_TYPES = ['Text', 'CheckBox', 'Dropdown', 'RadioGroup']

/** Find the page a field's widget sits on. */
export function fieldPageIndex(doc: PDFDocument, field: PDFField): number {
  const kids = field.acroField.Kids()
  if (!kids) return 0
  const pages = doc.getPages()
  const context = doc.context

  for (const kid of kids.asArray()) {
    if (!(kid instanceof PDFRef)) continue
    const widget = context.lookup(kid)
    if (!(widget instanceof PDFDict)) continue
    const pageRef = widget.get(PDFName.of('P'))
    if (!(pageRef instanceof PDFRef)) continue
    for (let index = 0; index < pages.length; index += 1) {
      const ref = pages[index].ref
      if (ref.objectNumber === pageRef.objectNumber) return index + 1
    }
  }
  return 0
}

/** The kind of a field, worked out from the class pdf-lib gives us. */
export function fieldKind(field: PDFField): string {
  if (field instanceof PDFTextField) return 'Text'
  if (field instanceof PDFCheckBox) return 'CheckBox'
  if (field instanceof PDFRadioGroup) return 'RadioGroup'
  if (field instanceof PDFDropdown) return 'Dropdown'
  if (field instanceof PDFOptionList) return 'OptionList'
  if (field instanceof PDFButton) return 'Button'
  return 'Unknown'
}

/** Read a PDF string object as text. */
function textOf(object: unknown): string {
  if (object instanceof PDFString || object instanceof PDFHexString) return object.decodeText()
  return object === undefined || object === null ? '' : String(object)
}

/** The current value of a field, as a string. */
function currentValue(field: PDFField): string {
  const type = fieldKind(field)
  try {
    if (type === 'CheckBox') {
      const value = textOf(field.acroField.V())
      return value === 'Yes' || value === 'On' || value === 'true' ? 'true' : 'false'
    }
    if (
      type === 'Text' ||
      type === 'RadioGroup' ||
      type === 'Dropdown' ||
      type === 'OptionList'
    ) {
      return textOf(field.acroField.V())
    }
  } catch {
    return ''
  }
  return ''
}

/** The choices of a dropdown, option list or radio group. */
function fieldOptions(field: PDFField): string[] {
  const type = fieldKind(field)
  try {
    if (type === 'Dropdown' || type === 'OptionList' || type === 'RadioGroup') {
      const opts = field.acroField.getInheritableAttribute(PDFName.of('Opt'))
      if (opts instanceof PDFArray) {
        return opts.asArray().map((option) => {
          if (option instanceof PDFArray) {
            return textOf(option.lookup(0))
          }
          return textOf(option)
        })
      }
    }
  } catch {
    return []
  }
  return []
}

/** Describe every field in a document. */
export function describeFields(doc: PDFDocument): PdfFieldInfo[] {
  let fields: PDFField[]
  try {
    fields = doc.getForm().getFields()
  } catch {
    return []
  }

  return fields.map((field) => {
    const flags = field.acroField.getFlags()
    return {
      name: field.getName(),
      type: fieldKind(field),
      value: currentValue(field),
      options: fieldOptions(field),
      readOnly: (flags & FLAG_READ_ONLY) !== 0,
      required: (flags & FLAG_REQUIRED) !== 0,
      page: fieldPageIndex(doc, field),
    }
  })
}

/** The values that mean "ticked" for a checkbox. */
const TRUTHY = new Set(['true', 'yes', 'on', '1', 'x', 'checked'])

/**
 * Write values into a document's form.
 *
 * Returns the problems that were found — a field that cannot take the value,
 * or a choice that is not on the list. Nothing is written for those fields.
 */
export function applyFieldValues(doc: PDFDocument, values: Record<string, string>): string[] {
  const problems: string[] = []
  const form = doc.getForm()

  for (const [name, value] of Object.entries(values)) {
    let field: PDFField
    try {
      field = form.getField(name)
    } catch {
      problems.push(`There is no field called "${name}".`)
      continue
    }

    const type = fieldKind(field)
    if (field.acroField.getFlags() & FLAG_READ_ONLY) {
      problems.push(`"${name}" is read-only and was left alone.`)
      continue
    }

    try {
      if (type === 'Text') {
        form.getTextField(name).setText(value)
      } else if (type === 'CheckBox') {
        const box = form.getCheckBox(name)
        if (TRUTHY.has(value.trim().toLowerCase())) box.check()
        else box.uncheck()
      } else if (type === 'Dropdown') {
        const dropdown = form.getDropdown(name)
        dropdown.select(value)
      } else if (type === 'RadioGroup') {
        form.getRadioGroup(name).select(value)
      } else if (type === 'OptionList') {
        form.getOptionList(name).select(value)
      } else {
        problems.push(`"${name}" is a ${type}, which this tool cannot fill in.`)
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'the value was rejected'
      problems.push(`"${name}" could not be set to "${value}" — ${reason}`)
    }
  }

  return problems
}

/**
 * Move every annotation on a page by the given amount.
 *
 * `page.scaleAnnotations` scales the annotation boxes but leaves them where
 * they were, so a page that is scaled and then centred needs this to keep
 * annotations lined up with the content.
 */
export function translateAnnotations(
  doc: PDFDocument,
  pageIndex: number,
  offsetX: number,
  offsetY: number,
): void {
  if (offsetX === 0 && offsetY === 0) return
  const page = doc.getPages()[pageIndex]
  if (!page) return

  const annots = page.node.Annots()
  if (!annots) return
  const context = doc.context

  for (let index = 0; index < annots.size(); index += 1) {
    const annot = annots.lookup(index)
    if (!(annot instanceof PDFDict)) continue
    const rect = annot.get(PDFName.of('Rect'))
    if (!(rect instanceof PDFArray)) continue
    for (let slot = 0; slot < rect.size(); slot += 1) {
      const value = rect.lookup(slot)
      if (!(value instanceof PDFNumber)) continue
      const delta = slot % 2 === 0 ? offsetX : offsetY
      rect.set(slot, context.obj(value.asNumber() + delta))
    }
  }
}
