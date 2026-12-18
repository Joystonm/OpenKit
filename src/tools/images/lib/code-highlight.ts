/**
 * A small, self-contained syntax highlighter.
 *
 * It is not a full parser — it is a scanner that recognises the parts of code
 * that make a screenshot readable: comments, strings, numbers, keywords,
 * function names and punctuation. That is enough for a code image, and it
 * runs offline with no dependency on a highlighting library.
 */

export type Language =
  | 'javascript'
  | 'typescript'
  | 'python'
  | 'go'
  | 'rust'
  | 'shell'
  | 'json'
  | 'html'
  | 'css'
  | 'java'
  | 'csharp'
  | 'ruby'
  | 'php'
  | 'plain'

export const LANGUAGES: Array<{ value: Language; label: string }> = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'go', label: 'Go' },
  { value: 'rust', label: 'Rust' },
  { value: 'shell', label: 'Shell' },
  { value: 'json', label: 'JSON' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'java', label: 'Java' },
  { value: 'csharp', label: 'C#' },
  { value: 'ruby', label: 'Ruby' },
  { value: 'php', label: 'PHP' },
  { value: 'plain', label: 'Plain text' },
]

export type TokenKind =
  | 'text'
  | 'comment'
  | 'keyword'
  | 'string'
  | 'number'
  | 'function'
  | 'operator'
  | 'punctuation'

export interface Token {
  kind: TokenKind
  value: string
}

const JS_KEYWORDS = new Set([
  'as', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
  'debugger', 'default', 'delete', 'do', 'else', 'export', 'extends', 'finally',
  'for', 'from', 'function', 'get', 'if', 'implements', 'import', 'in',
  'instanceof', 'interface', 'let', 'new', 'of', 'return', 'set', 'static',
  'super', 'switch', 'this', 'throw', 'try', 'typeof', 'var', 'void', 'while',
  'with', 'yield',
])

const TS_EXTRA = new Set([
  'abstract', 'any', 'bigint', 'boolean', 'declare', 'enum', 'infer', 'keyof',
  'namespace', 'never', 'number', 'object', 'private', 'protected', 'public',
  'readonly', 'satisfies', 'string', 'symbol', 'type', 'unknown',
])

const PYTHON_KEYWORDS = new Set([
  'and', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del',
  'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import',
  'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return',
  'try', 'while', 'with', 'yield',
])

const GO_KEYWORDS = new Set([
  'break', 'case', 'chan', 'const', 'continue', 'default', 'defer', 'else',
  'fallthrough', 'for', 'func', 'go', 'goto', 'if', 'import', 'interface',
  'map', 'package', 'range', 'return', 'select', 'struct', 'switch', 'type',
  'var',
])

const RUST_KEYWORDS = new Set([
  'as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else',
  'enum', 'extern', 'fn', 'for', 'if', 'impl', 'in', 'let', 'loop', 'match',
  'mod', 'move', 'mut', 'pub', 'ref', 'return', 'self', 'static', 'struct',
  'super', 'trait', 'type', 'unsafe', 'use', 'where', 'while',
])

const SHELL_KEYWORDS = new Set([
  'case', 'cd', 'do', 'done', 'echo', 'elif', 'else', 'esac', 'exit', 'export',
  'fi', 'for', 'function', 'if', 'in', 'local', 'read', 'return', 'set', 'then',
  'unset', 'while',
])

const JAVA_KEYWORDS = new Set([
  'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char',
  'class', 'const', 'continue', 'default', 'do', 'double', 'else', 'enum',
  'extends', 'final', 'finally', 'float', 'for', 'if', 'implements', 'import',
  'instanceof', 'int', 'interface', 'long', 'native', 'new', 'package',
  'private', 'protected', 'public', 'return', 'short', 'static', 'super',
  'switch', 'this', 'throw', 'throws', 'try', 'void', 'while',
])

const CSHARP_KEYWORDS = new Set([
  'abstract', 'as', 'base', 'bool', 'break', 'byte', 'case', 'catch', 'char',
  'checked', 'class', 'const', 'continue', 'decimal', 'default', 'delegate',
  'do', 'double', 'else', 'enum', 'event', 'explicit', 'extern', 'false',
  'finally', 'fixed', 'float', 'for', 'foreach', 'goto', 'if', 'implicit',
  'in', 'int', 'interface', 'internal', 'is', 'lock', 'long', 'namespace',
  'new', 'null', 'object', 'operator', 'out', 'override', 'params',
  'private', 'protected', 'public', 'readonly', 'ref', 'return', 'sbyte',
  'sealed', 'short', 'sizeof', 'stackalloc', 'static', 'string', 'struct',
  'switch', 'this', 'throw', 'true', 'try', 'typeof', 'uint', 'ulong',
  'unchecked', 'unsafe', 'ushort', 'using', 'var', 'virtual', 'void',
  'volatile', 'while',
])

const RUBY_KEYWORDS = new Set([
  'alias', 'and', 'begin', 'break', 'case', 'class', 'def', 'defined?', 'do',
  'else', 'elsif', 'end', 'ensure', 'false', 'for', 'if', 'in', 'module',
  'next', 'nil', 'not', 'or', 'redo', 'rescue', 'retry', 'return', 'self',
  'super', 'then', 'true', 'undef', 'unless', 'until', 'when', 'while', 'yield',
])

const PHP_KEYWORDS = new Set([
  'abstract', 'and', 'array', 'as', 'break', 'callable', 'case', 'catch',
  'class', 'clone', 'const', 'continue', 'declare', 'default', 'do', 'echo',
  'else', 'elseif', 'empty', 'enddeclare', 'endfor', 'endforeach', 'endif',
  'endswitch', 'endwhile', 'extends', 'final', 'finally', 'fn', 'for',
  'foreach', 'function', 'global', 'goto', 'if', 'implements', 'include',
  'instanceof', 'insteadof', 'interface', 'isset', 'list', 'namespace', 'new',
  'or', 'private', 'protected', 'public', 'readonly', 'require', 'return',
  'static', 'switch', 'throw', 'trait', 'try', 'unset', 'use', 'var', 'while',
  'xor', 'yield',
])

const JSON_KEYWORDS = new Set(['true', 'false', 'null'])

/** The keyword set for a language. */
export function keywordsFor(language: Language): Set<string> {
  switch (language) {
    case 'javascript':
      return JS_KEYWORDS
    case 'typescript':
      return new Set([...JS_KEYWORDS, ...TS_EXTRA])
    case 'python':
      return PYTHON_KEYWORDS
    case 'go':
      return GO_KEYWORDS
    case 'rust':
      return RUST_KEYWORDS
    case 'shell':
      return SHELL_KEYWORDS
    case 'json':
      return JSON_KEYWORDS
    case 'html':
      return new Set(['DOCTYPE'])
    case 'css':
      return new Set(['important', 'media', 'import', 'keyframes', 'supports'])
    case 'java':
      return JAVA_KEYWORDS
    case 'csharp':
      return CSHARP_KEYWORDS
    case 'ruby':
      return RUBY_KEYWORDS
    case 'php':
      return PHP_KEYWORDS
    default:
      return new Set<string>()
  }
}

/** Languages whose comments start with `#`. */
const HASH_COMMENT = new Set<Language>(['python', 'shell', 'ruby', 'php'])

/** Languages whose comments start with `//`. */
const SLASH_COMMENT = new Set<Language>([
  'javascript',
  'typescript',
  'go',
  'rust',
  'java',
  'csharp',
  'php',
])

const OPERATORS = '+-*/%=<>!&|^~?:'

function isIdentStart(char: string): boolean {
  return /[A-Za-z_$]/.test(char)
}

function isIdentPart(char: string): boolean {
  return /[A-Za-z0-9_$]/.test(char)
}

/**
 * Split a piece of source into coloured tokens.
 *
 * The scanner walks the string once, left to right. Anything it does not
 * recognise becomes plain text, so no input is ever dropped.
 */
export function tokenize(source: string, language: Language): Token[] {
  const tokens: Token[] = []
  if (!source) return tokens

  const keywords = keywordsFor(language)
  const hashComment = HASH_COMMENT.has(language)
  const slashComment = SLASH_COMMENT.has(language)
  const blockComment =
    language === 'javascript' ||
    language === 'typescript' ||
    language === 'go' ||
    language === 'rust' ||
    language === 'java' ||
    language === 'csharp' ||
    language === 'php' ||
    language === 'css'

  let index = 0
  let plain = ''

  const flush = () => {
    if (plain) {
      tokens.push({ kind: 'text', value: plain })
      plain = ''
    }
  }

  const push = (kind: TokenKind, value: string) => {
    flush()
    tokens.push({ kind, value })
  }

  while (index < source.length) {
    const char = source[index]
    const next = source[index + 1] ?? ''

    // Comments.
    if (hashComment && char === '#') {
      const end = source.indexOf('\n', index)
      const stop = end === -1 ? source.length : end
      push('comment', source.slice(index, stop))
      index = stop
      continue
    }

    if (slashComment && char === '/' && next === '/') {
      const end = source.indexOf('\n', index)
      const stop = end === -1 ? source.length : end
      push('comment', source.slice(index, stop))
      index = stop
      continue
    }

    if (blockComment && char === '/' && next === '*') {
      const end = source.indexOf('*/', index + 2)
      const stop = end === -1 ? source.length : end + 2
      push('comment', source.slice(index, stop))
      index = stop
      continue
    }

    // Strings.
    if (char === '"' || char === "'" || char === '`') {
      let cursor = index + 1
      while (cursor < source.length) {
        if (source[cursor] === '\\') {
          cursor += 2
          continue
        }
        if (source[cursor] === char) break
        cursor += 1
      }
      const stop = Math.min(cursor + 1, source.length)
      push('string', source.slice(index, stop))
      index = stop
      continue
    }

    // Numbers.
    if (/[0-9]/.test(char)) {
      let cursor = index
      while (cursor < source.length && /[0-9a-fA-FxX._]/.test(source[cursor])) cursor += 1
      push('number', source.slice(index, cursor))
      index = cursor
      continue
    }

    // Identifiers, keywords and function names.
    if (isIdentStart(char)) {
      let cursor = index
      while (cursor < source.length && isIdentPart(source[cursor])) cursor += 1
      const word = source.slice(index, cursor)

      let after = cursor
      while (after < source.length && /[ \t]/.test(source[after])) after += 1
      const isCall = source[after] === '('

      if (keywords.has(word)) push('keyword', word)
      else if (isCall) push('function', word)
      else push('text', word)

      index = cursor
      continue
    }

    // Operators and punctuation.
    if (OPERATORS.includes(char)) {
      push('operator', char)
      index += 1
      continue
    }

    if ('{}[]()'.includes(char)) {
      push('punctuation', char)
      index += 1
      continue
    }

    plain += char
    index += 1
  }

  flush()
  return tokens
}

/** A colour theme for a code image. */
export interface CodeTheme {
  id: string
  label: string
  background: string
  chrome: string
  text: string
  comment: string
  keyword: string
  string: string
  number: string
  function: string
  operator: string
  punctuation: string
  accent: string
}

export const CODE_THEMES: CodeTheme[] = [
  {
    id: 'brutalist',
    label: 'Brutalist light',
    background: '#F7F5EF',
    chrome: '#FFFFFF',
    text: '#171717',
    comment: '#7A776E',
    keyword: '#B4451F',
    string: '#1F7A4D',
    number: '#2C5FBF',
    function: '#7A3FBF',
    operator: '#171717',
    punctuation: '#4A4842',
    accent: '#FFE45C',
  },
  {
    id: 'midnight',
    label: 'Midnight',
    background: '#12151C',
    chrome: '#1B2029',
    text: '#E6E8EE',
    comment: '#6C7689',
    keyword: '#FF9E64',
    string: '#9FE3BE',
    number: '#78A9FF',
    function: '#D9A2FF',
    operator: '#E6E8EE',
    punctuation: '#9AA3B2',
    accent: '#78A9FF',
  },
  {
    id: 'paper',
    label: 'Paper',
    background: '#FFFFFF',
    chrome: '#F1EFE8',
    text: '#1F2933',
    comment: '#8A94A0',
    keyword: '#0B6E99',
    string: '#A03E00',
    number: '#7A3FBF',
    function: '#1F7A4D',
    operator: '#1F2933',
    punctuation: '#52606D',
    accent: '#9FE3BE',
  },
  {
    id: 'synth',
    label: 'Synth',
    background: '#1B1035',
    chrome: '#261650',
    text: '#F4F0FF',
    comment: '#8F7FC4',
    keyword: '#FF8066',
    string: '#9FE3BE',
    number: '#FFE45C',
    function: '#78A9FF',
    operator: '#F4F0FF',
    punctuation: '#C3B6E8',
    accent: '#FF8066',
  },
]

/** Find a theme by id, falling back to the first one. */
export function themeById(id: string): CodeTheme {
  return CODE_THEMES.find((theme) => theme.id === id) ?? CODE_THEMES[0]
}

/** The colour a token is drawn in. */
export function tokenColour(theme: CodeTheme, kind: TokenKind): string {
  switch (kind) {
    case 'comment':
      return theme.comment
    case 'keyword':
      return theme.keyword
    case 'string':
      return theme.string
    case 'number':
      return theme.number
    case 'function':
      return theme.function
    case 'operator':
      return theme.operator
    case 'punctuation':
      return theme.punctuation
    default:
      return theme.text
  }
}

/** Guess the language of a snippet from its first few lines. */
export function detectLanguage(source: string): Language {
  const head = source.slice(0, 4000)
  const lines = head.split('\n')
  const trimmed = lines.map((line) => line.trim())

  if (trimmed.length && trimmed[0].startsWith('{') && /^\s*"[^"]+"\s*:/.test(head)) {
    return 'json'
  }
  if (/^#!.*\b(bash|sh|zsh)\b/.test(head)) return 'shell'
  if (/^#!.*\bpython/.test(head)) return 'python'
  if (/<\/?[a-zA-Z][\w-]*(\s|>)/.test(head) && !/^\s*[.#]/.test(head)) return 'html'
  if (/@(media|import|keyframes|font-face)\b/.test(head)) return 'css'

  const scores: Record<string, number> = {
    python: 0,
    go: 0,
    rust: 0,
    typescript: 0,
    javascript: 0,
    php: 0,
    ruby: 0,
    csharp: 0,
    java: 0,
  }

  const bump = (name: string, amount: number) => {
    scores[name] = (scores[name] ?? 0) + amount
  }

  for (const line of trimmed) {
    if (/^\s*def\s+\w+\s*\(/.test(line)) bump('python', 3)
    if (/^\s*(from\s+[\w.]+\s+)?import\s+\w+/.test(line)) bump('python', 2)
    if (/:\s*$/.test(line) && !/\{\s*$/.test(line)) bump('python', 1)
    if (/^\s*func\s+\w+\s*\(/.test(line)) bump('go', 4)
    if (/\bpackage\s+\w+/.test(line)) bump('go', 2)
    if (/:=|:=/.test(line)) bump('go', 2)
    if (/^\s*fn\s+\w+\s*[(<]/.test(line)) bump('rust', 4)
    if (/\blet\s+mut\b/.test(line)) bump('rust', 2)
    if (/^\s*(pub\s+)?(struct|enum|trait|impl)\b/.test(line)) bump('rust', 2)
    if (/^\s*interface\s+\w+/.test(line)) bump('typescript', 2)
    if (/\btype\s+\w+\s*=/.test(line)) bump('typescript', 2)
    if (/:\s*(string|number|boolean|void|any|unknown)\b/.test(line)) bump('typescript', 2)
    if (/=>|console\.log|require\(|module\.exports/.test(line)) bump('javascript', 2)
    if (/\bfunction\s+\w+\s*\(/.test(line)) bump('javascript', 2)
    if (/<\?php/.test(line)) bump('php', 5)
    if (/^\s*def\s+\w+/m.test(line) && /\bend\b/.test(line)) bump('ruby', 2)
    if (/\bputs\b|\brequire\b\s*['"]/.test(line)) bump('ruby', 2)
    if (/^\s*namespace\s+\w+/.test(line)) bump('csharp', 3)
    if (/\busing\s+System\b/.test(line)) bump('csharp', 2)
    if (/^\s*public\s+(static\s+)?(void|class|int|string)\b/.test(line)) bump('java', 2)
    if (/^\s*package\s+[\w.]+;/.test(line)) bump('java', 3)
  }

  let best: Language = 'javascript'
  let bestScore = 0
  for (const [name, score] of Object.entries(scores)) {
    if (score > bestScore) {
      best = name as Language
      bestScore = score
    }
  }
  return best
}
