import { LIVE_TOOLS } from '@/tools/registry'
import type { ToolMeta } from '@/types/tool'

export type FileKind = 'image' | 'pdf' | 'text' | 'data' | 'audio' | 'video' | 'archive' | 'unknown'

const EXTENSION_KINDS: Record<string, FileKind> = {
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  gif: 'image',
  webp: 'image',
  bmp: 'image',
  svg: 'image',
  ico: 'image',
  avif: 'image',
  heic: 'image',
  pdf: 'pdf',
  txt: 'text',
  md: 'text',
  rtf: 'text',
  doc: 'text',
  docx: 'text',
  odt: 'text',
  ppt: 'text',
  pptx: 'text',
  csv: 'data',
  tsv: 'data',
  json: 'data',
  xml: 'data',
  yaml: 'data',
  yml: 'data',
  xls: 'data',
  xlsx: 'data',
  sql: 'data',
  mp3: 'audio',
  wav: 'audio',
  ogg: 'audio',
  m4a: 'audio',
  flac: 'audio',
  aac: 'audio',
  mp4: 'video',
  mov: 'video',
  webm: 'video',
  avi: 'video',
  mkv: 'video',
  zip: 'archive',
  gz: 'archive',
  tar: 'archive',
  rar: 'archive',
  '7z': 'archive',
}

const MIME_KINDS: { match: RegExp; kind: FileKind }[] = [
  { match: /^image\//, kind: 'image' },
  { match: /^audio\//, kind: 'audio' },
  { match: /^video\//, kind: 'video' },
  { match: /pdf/, kind: 'pdf' },
  { match: /json/, kind: 'data' },
  { match: /csv/, kind: 'data' },
  { match: /spreadsheet|excel/, kind: 'data' },
  { match: /wordprocessing|msword/, kind: 'text' },
  { match: /zip|compressed|tar/, kind: 'archive' },
  { match: /^text\//, kind: 'text' },
]

/** Work out what kind of file this is from its extension and MIME type. */
export function detectFileKind(file: File): FileKind {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (EXTENSION_KINDS[extension]) return EXTENSION_KINDS[extension]
  for (const { match, kind } of MIME_KINDS) {
    if (file.type && match.test(file.type)) return kind
  }
  return 'unknown'
}

/**
 * Which capabilities are worth suggesting for each kind of file.
 *
 * Each entry is a group of interchangeable keywords — a tool matches the
 * group when its name, keywords or tags contain one of them. Suggestions are
 * resolved against the real registry, so a suggested tool always exists.
 */
const KIND_CAPABILITIES: Record<FileKind, { label: string; groups: string[][] }[]> = {
  image: [
    { label: 'Make it smaller', groups: [['compress', 'shrink', 'optimis', 'optimiz']] },
    { label: 'Resize it', groups: [['resize', 'scale', 'dimension']] },
    { label: 'Change format', groups: [['convert', 'format', 'converter', 'to-png', 'to-jpg']] },
    { label: 'Read its metadata', groups: [['metadata', 'exif']] },
  ],
  pdf: [
    { label: 'Merge PDFs', groups: [['merge', 'combine', 'join']] },
    { label: 'Split it', groups: [['split', 'extract page', 'separate']] },
    { label: 'Make it smaller', groups: [['compress', 'shrink']] },
    { label: 'Read the text', groups: [['extract text', 'text extract', 'ocr']] },
  ],
  text: [
    { label: 'Count words', groups: [['word count', 'counter', 'wordcount']] },
    { label: 'Change case', groups: [['case', 'uppercase', 'lowercase', 'title case']] },
    { label: 'Clean it up', groups: [['clean', 'whitespace', 'extra space', 'trim']] },
    { label: 'Change the format', groups: [['markdown', 'html', 'format']] },
  ],
  data: [
    { label: 'Pretty-print it', groups: [['json', 'format', 'beautif', 'pretty']] },
    { label: 'View it as a table', groups: [['table', 'view', 'grid', 'spreadsheet']] },
    { label: 'Convert it', groups: [['csv', 'convert', 'transform']] },
    { label: 'Validate it', groups: [['valid', 'schema', 'lint']] },
  ],
  audio: [
    { label: 'Change the format', groups: [['convert', 'format', 'mp3', 'wav']] },
    { label: 'Trim it', groups: [['trim', 'cut', 'split']] },
    { label: 'Change the volume', groups: [['volume', 'amplify', 'gain', 'normalize']] },
  ],
  video: [
    { label: 'Change the format', groups: [['convert', 'format', 'mp4', 'webm']] },
    { label: 'Compress it', groups: [['compress', 'shrink', 'optimis', 'optimiz']] },
    { label: 'Trim it', groups: [['trim', 'cut', 'split']] },
  ],
  archive: [
    { label: 'List the contents', groups: [['zip', 'archive', 'list', 'inspect']] },
    { label: 'Extract it', groups: [['extract', 'unzip']] },
  ],
  unknown: [
    { label: 'Inspect it', groups: [['file', 'info', 'analyse', 'analyze', 'metadata']] },
  ],
}

function toolHaystack(tool: ToolMeta): string {
  return [tool.name, tool.description, ...tool.keywords, ...tool.tags].join(' ').toLowerCase()
}

/**
 * Suggest the tools that can work with a given file.
 *
 * Only tools that actually exist in the registry are returned, and only tools
 * whose capability genuinely matches the file type are included.
 */
export function suggestToolsForFile(file: File, tools: ToolMeta[] = LIVE_TOOLS): ToolMeta[] {
  const kind = detectFileKind(file)
  const capabilities = KIND_CAPABILITIES[kind]
  const suggestions: ToolMeta[] = []
  const used = new Set<string>()

  for (const capability of capabilities) {
    let best: ToolMeta | null = null
    let bestScore = 0

    for (const tool of tools) {
      if (tool.status !== 'live' || used.has(tool.id)) continue
      const haystack = toolHaystack(tool)
      let score = 0
      for (const group of capability.groups) {
        for (const keyword of group) {
          if (haystack.includes(keyword)) {
            score = Math.max(score, keyword.length)
          }
        }
      }
      if (score === 0) continue
      if (tool.featured) score += 1
      if (tool.popular) score += 1
      if (score > bestScore) {
        bestScore = score
        best = tool
      }
    }

    if (best) {
      suggestions.push(best)
      used.add(best.id)
    }
  }

  return suggestions
}

/** A human label for the detected file kind. */
export const FILE_KIND_LABELS: Record<FileKind, string> = {
  image: 'Image',
  pdf: 'PDF',
  text: 'Text',
  data: 'Data',
  audio: 'Audio',
  video: 'Video',
  archive: 'Archive',
  unknown: 'File',
}
