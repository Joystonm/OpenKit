/**
 * JSON Patch (RFC 6902).
 *
 * A patch is a list of operations — add, remove, replace, move, copy and
 * test — that is applied to a document in order. The implementation follows
 * the RFC, including the rule that `test` must not modify the document.
 */

export type JsonPatchOp = 'add' | 'remove' | 'replace' | 'move' | 'copy' | 'test'

export interface JsonPatchOperation {
  op: JsonPatchOp
  path: string
  value?: unknown
  from?: string
}

export interface JsonPatchResult {
  /** The patched document. Null when the patch failed. */
  document: unknown | null
  /** One line per operation, describing what happened. */
  log: string[]
  error: string | null
}

const OPS: JsonPatchOp[] = ['add', 'remove', 'replace', 'move', 'copy', 'test']

/** Validate the shape of a patch document. */
export function validatePatch(patch: unknown): { operations: JsonPatchOperation[]; error: string | null } {
  if (!Array.isArray(patch)) return { operations: [], error: 'A patch must be a JSON array.' }
  const operations: JsonPatchOperation[] = []
  for (let i = 0; i < patch.length; i++) {
    const entry = patch[i]
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return { operations: [], error: `Operation ${i + 1} is not an object.` }
    }
    const record = entry as Record<string, unknown>
    const op = record.op
    if (typeof op !== 'string' || !OPS.includes(op as JsonPatchOp)) {
      return { operations: [], error: `Operation ${i + 1} has an unknown op "${String(op)}".` }
    }
    if (typeof record.path !== 'string') {
      return { operations: [], error: `Operation ${i + 1} is missing a path.` }
    }
    const operation: JsonPatchOperation = {
      op: op as JsonPatchOp,
      path: record.path,
      value: record.value,
      from: typeof record.from === 'string' ? record.from : undefined,
    }
    if ((op === 'add' || op === 'replace' || op === 'test') && !('value' in record)) {
      return { operations: [], error: `Operation ${i + 1} (${op}) is missing a value.` }
    }
    if ((op === 'move' || op === 'copy') && typeof record.from !== 'string') {
      return { operations: [], error: `Operation ${i + 1} (${op}) is missing a from path.` }
    }
    operations.push(operation)
  }
  return { operations, error: null }
}

/**
 * Decode a JSON Pointer into its tokens.
 *
 * `~1` stands for `/` and `~0` for `~`, exactly as RFC 6901 requires.
 */
export function parsePointer(pointer: string): string[] {
  if (pointer === '') return []
  if (!pointer.startsWith('/')) {
    throw new Error(`"${pointer}" is not a valid JSON Pointer.`)
  }
  return pointer
    .slice(1)
    .split('/')
    .map((token) => token.replace(/~1/g, '/').replace(/~0/g, '~'))
}

function isArrayIndex(token: string): boolean {
  return /^(0|[1-9]\d*)$/.test(token)
}

/** Read the value at a pointer, or throw when the path does not exist. */
export function getAtPointer(document: unknown, pointer: string): unknown {
  const tokens = parsePointer(pointer)
  let current: unknown = document
  for (const token of tokens) {
    if (Array.isArray(current)) {
      if (!isArrayIndex(token)) {
        throw new Error(`"${token}" is not a valid array index in "${pointer}".`)
      }
      const index = Number(token)
      if (index >= current.length) {
        throw new Error(`"${pointer}" points past the end of the array.`)
      }
      current = current[index]
      continue
    }
    if (current && typeof current === 'object') {
      const record = current as Record<string, unknown>
      if (!(token in record)) {
        throw new Error(`"${pointer}" does not exist.`)
      }
      current = record[token]
      continue
    }
    throw new Error(`"${pointer}" does not exist.`)
  }
  return current
}

/**
 * Return a copy of the document with the value at the pointer written.
 *
 * `add` inserts into an array and sets or creates an object member, while
 * `replace` overwrites an existing member or array element. The two differ
 * for arrays, which is why the mode is passed in.
 */
function setAtPointer(
  document: unknown,
  pointer: string,
  value: unknown,
  mode: 'add' | 'replace',
): unknown {
  const tokens = parsePointer(pointer)
  if (tokens.length === 0) return value

  const root = clone(document)
  let current: unknown = root

  for (let i = 0; i < tokens.length - 1; i++) {
    const token = tokens[i]
    if (Array.isArray(current)) {
      if (!isArrayIndex(token)) throw new Error(`"${token}" is not a valid array index.`)
      const index = Number(token)
      if (index >= current.length) throw new Error(`"${pointer}" points past the end of the array.`)
      current = current[index]
    } else if (current && typeof current === 'object') {
      const record = current as Record<string, unknown>
      if (!(token in record) || record[token] === undefined || record[token] === null) {
        throw new Error(`"${pointer}" does not exist.`)
      }
      current = record[token]
    } else {
      throw new Error(`"${pointer}" does not exist.`)
    }
  }

  const last = tokens[tokens.length - 1]
  if (Array.isArray(current)) {
    if (last === '-') {
      current.push(value)
      return root
    }
    if (!isArrayIndex(last)) throw new Error(`"${last}" is not a valid array index.`)
    const index = Number(last)
    if (index >= current.length) {
      throw new Error(`"${pointer}" points past the end of the array.`)
    }
    if (mode === 'add') {
      current.splice(index, 0, value)
    } else {
      current[index] = value
    }
    return root
  }
  if (current && typeof current === 'object') {
    ;(current as Record<string, unknown>)[last] = value
    return root
  }
  throw new Error(`"${pointer}" does not exist.`)
}

/** Return a copy of the document with the value at the pointer removed. */
function removeAtPointer(document: unknown, pointer: string): unknown {
  const tokens = parsePointer(pointer)
  if (tokens.length === 0) {
    throw new Error('The whole document cannot be removed.')
  }
  const root = clone(document)
  let current: unknown = root

  for (let i = 0; i < tokens.length - 1; i++) {
    const token = tokens[i]
    if (Array.isArray(current)) {
      if (!isArrayIndex(token)) throw new Error(`"${token}" is not a valid array index.`)
      current = current[Number(token)]
    } else if (current && typeof current === 'object') {
      current = (current as Record<string, unknown>)[token]
    }
    if (current === undefined || current === null) {
      throw new Error(`"${pointer}" does not exist.`)
    }
  }

  const last = tokens[tokens.length - 1]
  if (Array.isArray(current)) {
    if (!isArrayIndex(last)) throw new Error(`"${last}" is not a valid array index.`)
    const index = Number(last)
    if (index >= current.length) throw new Error(`"${pointer}" points past the end of the array.`)
    current.splice(index, 1)
    return root
  }
  if (current && typeof current === 'object') {
    const record = current as Record<string, unknown>
    if (!(last in record)) throw new Error(`"${pointer}" does not exist.`)
    delete record[last]
    return root
  }
  throw new Error(`"${pointer}" does not exist.`)
}

/** Deep-clone a JSON value. */
function clone<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map((item) => clone(item)) as unknown as T
  const result: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    result[key] = clone(item)
  }
  return result as T
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeName(a) !== typeName(b)) return false
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false
    return a.every((item, index) => deepEqual(item, b[index]))
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const left = a as Record<string, unknown>
    const right = b as Record<string, unknown>
    const leftKeys = Object.keys(left)
    const rightKeys = Object.keys(right)
    if (leftKeys.length !== rightKeys.length) return false
    return leftKeys.every((key) => key in right && deepEqual(left[key], right[key]))
  }
  return false
}

function typeName(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  return typeof value
}

function describe(value: unknown): string {
  const text = typeof value === 'string' ? `"${value}"` : JSON.stringify(value)
  if (text === undefined) return 'undefined'
  return text.length > 60 ? `${text.slice(0, 59)}…` : text
}

/**
 * Apply a patch to a document.
 *
 * The operations run in order. The first failure stops the patch and the
 * original document is returned untouched, so a broken patch never leaves a
 * half-applied result behind.
 */
export function applyPatch(document: unknown, operations: JsonPatchOperation[]): JsonPatchResult {
  let current = clone(document)
  const log: string[] = []

  for (let i = 0; i < operations.length; i++) {
    const operation = operations[i]
    const label = `Operation ${i + 1} (${operation.op} ${operation.path})`
    try {
      switch (operation.op) {
        case 'add': {
          current = setAtPointer(current, operation.path, clone(operation.value), 'add')
          log.push(`${label}: added ${describe(operation.value)}.`)
          break
        }
        case 'remove': {
          const existing = getAtPointer(current, operation.path)
          current = removeAtPointer(current, operation.path)
          log.push(`${label}: removed ${describe(existing)}.`)
          break
        }
        case 'replace': {
          getAtPointer(current, operation.path)
          current = setAtPointer(current, operation.path, clone(operation.value), 'replace')
          log.push(`${label}: replaced the value with ${describe(operation.value)}.`)
          break
        }
        case 'move': {
          const from = operation.from as string
          const existing = getAtPointer(current, from)
          current = removeAtPointer(current, from)
          current = setAtPointer(current, operation.path, existing, 'add')
          log.push(`${label}: moved ${describe(existing)} from ${from}.`)
          break
        }
        case 'copy': {
          const from = operation.from as string
          const existing = clone(getAtPointer(current, from))
          current = setAtPointer(current, operation.path, existing, 'add')
          log.push(`${label}: copied ${describe(existing)} from ${from}.`)
          break
        }
        case 'test': {
          const existing = getAtPointer(current, operation.path)
          if (!deepEqual(existing, operation.value)) {
            return {
              document: null,
              log,
              error: `${label}: the value at that path is ${describe(existing)}, not ${describe(operation.value)}.`,
            }
          }
          log.push(`${label}: the value matched.`)
          break
        }
      }
    } catch (error) {
      return {
        document: null,
        log,
        error: `${label}: ${error instanceof Error ? error.message : 'the operation failed.'}`,
      }
    }
  }

  return { document: current, log, error: null }
}

/** Parse a patch from its JSON text. */
export function parsePatchText(source: string): {
  operations: JsonPatchOperation[]
  error: string | null
} {
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch (error) {
    return {
      operations: [],
      error: error instanceof Error ? error.message : 'The patch is not valid JSON.',
    }
  }
  return validatePatch(parsed)
}
